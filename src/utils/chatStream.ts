/** Consume SSE across arbitrary network boundaries, including a final line without LF. */
export async function readChatStream(body: ReadableStream<Uint8Array>, onText: (text:string) => void) {
  const reader=body.getReader(); const decoder=new TextDecoder();
  let buffer='';let text='';let completed=false;
  const consume=(line:string) => {
    if (!line.startsWith('data:')) return;
    const data=line.slice(5).trim();
    if (data==='[DONE]') { completed=true;return; }
    const event=JSON.parse(data);
    if (event.error) throw new Error('The assistant connection was interrupted.');
    if (typeof event.text==='string') { text+=event.text;onText(text); }
  };
  try {
    while (!completed) {
      const {value,done}=await reader.read();
      buffer+=decoder.decode(value,{stream:!done});
      const lines=buffer.split('\n'); buffer=lines.pop() || '';
      for (const line of lines) {consume(line.trim());if(completed) break;}
      if (done) { if(buffer.trim()) consume(buffer.trim());break; }
    }
    if (!completed || !text.trim()) throw new Error('The assistant response was incomplete.');
    return text;
  } finally { await reader.cancel().catch(() => {});reader.releaseLock(); }
}
