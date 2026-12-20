import { describe,it,expect } from 'vitest';
import { readChatStream } from './chatStream';
const body=(parts:string[])=>new ReadableStream<Uint8Array>({start(c){for(const p of parts)c.enqueue(new TextEncoder().encode(p));c.close();}});
describe('chat streaming',()=>{
  it('reassembles split events and the final line without a newline',async()=>{
    const seen:string[]=[];
    expect(await readChatStream(body(['data: {"te','xt":"Howdy "}\n\n','data: {"text":"partner"}\n\ndata: [DO','NE]']),t=>seen.push(t))).toBe('Howdy partner');
    expect(seen).toEqual(['Howdy ','Howdy partner']);
  });
  it('surfaces server errors after partial output',async()=>{
    await expect(readChatStream(body(['data: {"text":"Partial"}\n\ndata: {"error":"secret provider payload"}\n\n']),()=>{})).rejects.toThrow('connection was interrupted');
  });
  it('does not report a truncated or empty reply as successful',async()=>{
    await expect(readChatStream(body(['data: {"text":"Partial"}\n']),()=>{})).rejects.toThrow('incomplete');
    await expect(readChatStream(body(['data: [DONE]\n']),()=>{})).rejects.toThrow('incomplete');
  });
  it('preserves multibyte text split between byte chunks',async()=>{
    const bytes=new TextEncoder().encode('data: {"text":"Howdy — Anton"}\n\ndata: [DONE]\n');
    const split=bytes.indexOf(226)+1;
    const stream=new ReadableStream<Uint8Array>({start(c){c.enqueue(bytes.slice(0,split));c.enqueue(bytes.slice(split));c.close();}});
    expect(await readChatStream(stream,()=>{})).toBe('Howdy — Anton');
  });
});
