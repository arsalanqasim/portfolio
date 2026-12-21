import { describe,it,expect,vi,afterEach } from 'vitest';
const generate=vi.hoisted(()=>vi.fn());
vi.mock('@google/genai',()=>({GoogleGenAI:class{models={generateContentStream:generate};}}));
import { handleAntonChat,validateHistory,systemInstruction } from './antonChat';
const response=()=>({headersSent:false,status:vi.fn(),json:vi.fn(),writeHead:vi.fn(),write:vi.fn(),end:vi.fn()});
const user={sender:'user',text:'Tell me about GlycoTwin'};
afterEach(()=>{vi.unstubAllEnvs();generate.mockReset();});
describe('Anton shared API',()=>{
  it('validates every history item and bounds the conversation',()=>{
    expect(()=>validateHistory({messages:[{sender:'assistant',text:{}},user]})).toThrow('Invalid conversation');
    expect(()=>validateHistory({messages:Array(11).fill(user)})).toThrow('1 and 10');
    expect(()=>validateHistory({messages:[{...user,text:'x'.repeat(501)}]})).toThrow('500');
    expect(()=>validateHistory({messages:[{sender:'assistant',text:'Hi'}]})).toThrow('visitor');
    expect(validateHistory({messages:[user]})).toEqual([user]);
  });
  it('retains portfolio knowledge with an Anton identity and local section links',()=>{
    const text=systemInstruction();expect(text).toContain('You are Anton');expect(text).toContain('GlycoTwin');expect(text).toContain('#work');expect(text).toContain('Never emit animation commands');
  });
  it('returns useful errors for method, body and missing configuration',async()=>{
    const res=response();await handleAntonChat({method:'GET'},res);expect(res.status).toHaveBeenCalledWith(405);
    await handleAntonChat({method:'POST',body:{}},res);expect(res.status).toHaveBeenCalledWith(400);
    vi.stubEnv('GEMINI_API_KEY','');await handleAntonChat({method:'POST',body:{messages:[user]}},res);expect(res.status).toHaveBeenCalledWith(503);
  });
  it('streams text and uses the same bounded conversation for the provider',async()=>{
    vi.stubEnv('GEMINI_API_KEY','test-only');
    generate.mockResolvedValue((async function*(){yield {text:'GlycoTwin uses '};yield {text:'physics-informed models.'};})());
    const res=response();await handleAntonChat({method:'POST',body:{messages:[user]}},res);
    expect(res.writeHead).toHaveBeenCalledWith(200,expect.objectContaining({'Content-Type':'text/event-stream'}));
    expect(res.write).toHaveBeenLastCalledWith('data: [DONE]\n\n');
    expect(generate.mock.calls[0][0].contents[0].parts).toEqual([{text:user.text}]);
  });
  it('never exposes provider error payloads',async()=>{
    vi.stubEnv('GEMINI_API_KEY','test-only');generate.mockRejectedValue(new Error('credential=private'));
    const res=response();await handleAntonChat({method:'POST',body:{messages:[user]}},res);
    expect(res.status).toHaveBeenCalledWith(503);expect(JSON.stringify(res.json.mock.calls)).not.toContain('credential');
  });
});

describe('verified portfolio answers', () => {
  it.each([
    ['How much revenue did the 25 COD-Guard merchant stores generate?', 'four synthetic stores'],
    ['Did he build GlycoTwin alone?', 'two-person'],
    ['Was the SAIQ paper published?', 'accepted his poster abstract'],
    ['Did he fine-tune Qwen in Verity?', 'fine-tuned DistilBERT'],
    ['Which project best shows his AI engineering?', '#case/verity'],
    ['Tell me about his automation experience', '45 to 5 minutes'],
    ['What is his technical stack?', '#skills'],
    ['Is he available to hire?', '#footer'],
  ])('answers without accepting an unsupported premise: %s', async (text, expected) => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const res = response();
    await handleAntonChat({method:'POST', body:{messages:[{sender:'user',text}]}},res);
    expect(res.write.mock.calls[0][0]).toContain(expected);
    expect(res.write).toHaveBeenLastCalledWith('data: [DONE]\n\n');
    expect(res.end).toHaveBeenCalledOnce();
    expect(generate).not.toHaveBeenCalled();
  });
  it('grounds provider prompts in the updated experiments', () => {
    const knowledge = systemInstruction();
    for (const fact of ['25+ Shopify stores', '5,183 SciFact', 'OpenTelemetry', '211 to 88 ms',
                        '40 unique orders', 'stranmous.github.io/GlycoTwin-Showcase/']) {
      expect(knowledge).toContain(fact);
    }
  });
});
