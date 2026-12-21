import { GoogleGenAI } from '@google/genai';
import fs from 'node:fs';
import path from 'node:path';

interface Message { sender:'user'|'assistant'; text:string }
export function validateHistory(body:unknown):Message[] {
  const messages=(body as {messages?:unknown})?.messages;
  if(!Array.isArray(messages)||!messages.length||messages.length>10) throw new Error('Send between 1 and 10 messages.');
  if(messages.some(m=>!m || !['user','assistant'].includes(m.sender)||typeof m.text!=='string'||!m.text.trim()||m.text.length>(m.sender==='user'?500:16000))) throw new Error('Invalid conversation. User messages must contain 1â€“500 characters.');
  if(messages.at(-1).sender!=='user') throw new Error('The last message must be from the visitor.');
  return messages.map(({sender,text})=>({sender,text:text.trim()}));
}
export function systemInstruction() {
  let knowledge='Arsalan Qasim is an AI/ML engineer based in Islamabad. Contact: arsalanqasim400@gmail.com. Do not invent portfolio facts.';
  try {knowledge=fs.readFileSync(path.join(process.cwd(),'rango_knowledge.md'),'utf8');} catch { /* Safe minimal fallback. */ }
  return `${knowledge}\n\nYou are Anton, the sheriff chameleon and Arsalan's portfolio guide, in a Rango (2011) Western setting. Use light Western flavor and clear professional answers. Keep typical answers to 2-4 sentences. Use Markdown links when guiding visitors: [Projects](#work), [Experience](#experience), [Skills](#skills), [About](#about), [Contact](#footer). Output readable Markdown text only. Never emit animation commands, scene code, or claim to observe the visitor. No voice. When facts are absent, say so. Only the submitted conversation is available to you.`;
}
// High-risk factual mixups and the four starter questions work without a provider.
function portfolioAnswer(question: string) {
  const q = question.toLowerCase().replace(/[’]/g, "'").trim();
  if (/cod[ -]?guard/.test(q) && /customer|merchant|client|25|stores|revenue|savings|return rate/.test(q))
    return 'The 25+ Shopify stores were part of a paid listing automation engagement. [COD-Guard](#case/cod-guard) used four synthetic stores for its PostgreSQL recovery drill. No live merchant outcomes are reported.';
  if (/glyco[ -]?twin/.test(q) && /alone|solo|built|personally|sole|clinical|patients|deployed/.test(q))
    return 'Arsalan led backend and ML development for a two-person [GlycoTwin](#case/glycotwin) capstone and deployed the demo on Azure. He independently ran the [47-study lab](https://arsalanqasim.github.io/glycotwin-eval/). The app is an academic demo without clinical validation.';
  if (/saiq|ccri/.test(q) && /published|presented|paper|presentation|results/.test(q))
    return 'SAIQ 2026 accepted his poster abstract. At CCRI, he audited labels and designed paired tests across Urdu scripts. There is no reported full paper, presentation or completed experiment result.';
  if (/fine[- ]?tun|lora/.test(q) && /qwen|verity|gemini/.test(q))
    return 'Arsalan fine-tuned DistilBERT using LoRA for [Verity](#case/verity). The adapter missed all 42 contradicted claims and stayed offline. The Qwen models were evaluated with prompts, and Gemini powers the Slack agent.';
  switch (q) {
    case 'which project best shows his ai engineering?':
      return '[Verity](#case/verity) combines a Slack fact-checking agent with retrieval benchmarks, citation checks and cost monitoring. [TriageIQ](#case/triageiq) shows how he optimized inference on CPU.';
    case 'tell me about his automation experience':
      return 'Arsalan delivered 2,000+ listings across 25+ Shopify stores. His Python and Gemini workflow cut listing time from 45 to 5 minutes per product. [Client experience](#experience)';
    case 'what is his technical stack?':
      return 'He uses Python, PyTorch and Hugging Face Transformers for ML, FastAPI and PostgreSQL for backends, and Docker and Azure for deployment. [Technical skills](#skills)';
    case 'is he available to hire?':
      return 'Arsalan is open to roles in Pakistan and international remote work. [Contact Arsalan](#footer) to discuss availability and timelines.';
  }
}

interface ChatResponse {
  headersSent:boolean;
  status:(code:number)=>unknown;
  json:(data:unknown)=>unknown;
  writeHead:(code:number,headers:Record<string,string>)=>unknown;
  write:(text:string)=>unknown;
  end:()=>unknown;
  on?:(event:string,callback:()=>void)=>unknown;
}
let client:GoogleGenAI|undefined;
export async function handleAntonChat(req:{method?:string;body?:unknown},res:ChatResponse) {
  if(req.method!=='POST') {res.status(405);res.json({error:'Method Not Allowed. Use POST.'});return;}
  let history:Message[];
  try {history=validateHistory(req.body);} catch(e) {res.status(400);res.json({error:(e as Error).message});return;}
  let disconnected=false;
  const abort=new AbortController();
  res.on?.('close',()=>{disconnected=true;abort.abort();});
  try {
    const answer = portfolioAnswer(history[history.length - 1].text);
    if (answer) {
      res.writeHead(200, {'Content-Type':'text/event-stream', 'Cache-Control':'no-store'});
      res.write(`data: ${JSON.stringify({text: answer})}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }
    if(!process.env.GEMINI_API_KEY) {res.status(503);res.json({error:'Anton is temporarily unavailable. Please use the portfolio guide or contact links.'});return;}
    client ??= new GoogleGenAI({apiKey:process.env.GEMINI_API_KEY});
    // Keep the existing model integration, with an optional server-only override.
    const models=[...new Set([process.env.GEMINI_MODEL,'gemini-3.5-flash','gemini-2.0-flash','gemini-1.5-flash'].filter(Boolean))];
    let stream:Awaited<ReturnType<typeof client.models.generateContentStream>>|undefined;
    for(const model of models) {
      try {
        stream=await client.models.generateContentStream({model,contents:history.map(m=>({role:m.sender==='user'?'user':'model',parts:[{text:m.text}]})),config:{systemInstruction:systemInstruction(),temperature:.7,topP:.95,maxOutputTokens:1600,abortSignal:abort.signal}});
        break;
      } catch { if(disconnected)return; /* Never log provider payloads or credentials. */ }
    }
    if(!stream) throw new Error('unavailable');
    if(disconnected)return;
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
    let received=false;
    for await(const chunk of stream) {
      if(disconnected) break;
      if(chunk.text) {received=true;res.write(`data: ${JSON.stringify({text:chunk.text})}\n\n`);}
    }
    if(!disconnected) {
      if(!received) throw new Error('empty');
      res.write('data: [DONE]\n\n');res.end();
    }
  } catch {
    if(disconnected) return;
    if(res.headersSent) {res.write('data: {"error":"The dispatch line was interrupted. Please retry."}\n\n');res.end();}
    else {res.status(503);res.json({error:'Anton is temporarily unavailable. Please retry or use the contact links.'});}
  }
}
