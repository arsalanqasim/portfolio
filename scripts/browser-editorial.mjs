// Isolated local Chrome QA fallback when desktop browser tools cannot initialize.
import fs from 'node:fs/promises';
const base = process.env.QA_BASE_URL || 'http://localhost:3102';
const output = new URL('../assets/editorial/screenshots/', import.meta.url);
await fs.mkdir(output, {recursive:true});
const targets = await (await fetch('http://127.0.0.1:9337/json/list')).json();
const target = targets.find(t=>t.type==='page');
if(!target) throw new Error('No isolated QA tab');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
let id=0;const pending=new Map();const errors=[];
ws.addEventListener('message',e=>{const data=JSON.parse(e.data);if(data.id){const p=pending.get(data.id);if(!p)return;pending.delete(data.id);data.error?p.reject(data.error):p.resolve(data.result);}if(data.method==='Runtime.exceptionThrown') errors.push(data.params.exceptionDetails);});
const call=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const evaluate=async expression=>{const result=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(result.exceptionDetails)throw new Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
async function capture(name,full=false){const params={format:'png',captureBeyondViewport:full};if(full){const {cssContentSize}=await call('Page.getLayoutMetrics');params.clip={x:0,y:0,width:cssContentSize.width,height:cssContentSize.height,scale:1};}const result=await call('Page.captureScreenshot',params);await fs.writeFile(new URL(name+'.png',output),Buffer.from(result.data,'base64'));}
await call('Runtime.enable');await call('Page.enable');
const mode=process.argv[2]||'desktop';
await call('Emulation.setDeviceMetricsOverride',{width:mode==='mobile'||process.argv.includes('--mobile')?390:1440,height:mode==='mobile'||process.argv.includes('--mobile')?844:1000,deviceScaleFactor:1,mobile:mode==='mobile'||process.argv.includes('--mobile')});
await wait(1100);
if(mode==='desktop'){
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base});await wait(5000);
  await evaluate('document.fonts.ready');await capture('desktop-home');
  console.log(JSON.stringify(await evaluate('({title:document.title,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,body:document.body.innerText.slice(0,2000),images:[...document.images].map(i=>({src:i.getAttribute("src"),ok:i.complete&&i.naturalWidth>0})),renderer:document.querySelector("[data-renderer]")?.dataset.renderer})'),null,2));
}else if(mode==='mobile'){
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await call('Page.navigate',{url:base});await wait(2500);await capture('mobile-home');
  console.log(JSON.stringify(await evaluate('({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,renderer:document.querySelector("[data-renderer]")?.dataset.renderer})')));
}else if(mode==='audit'){
  const results=[];
  const check=(name,pass,detail)=>{results.push({name,pass,detail});if(!pass)console.error('FAIL: '+name);};
  await call('Page.navigate',{url:base});await wait(10000);
  check('Desktop width',await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  check('Anton WebGL loads',await evaluate('document.querySelector("[data-renderer]")?.getAttribute("data-renderer")==="webgl"'),await evaluate('({visibility:document.visibilityState,renderer:document.querySelector("[data-renderer]")?.outerHTML.slice(0,250)})'));
  await capture('desktop-home');
  await evaluate('document.querySelector(".project-image-link").click()');await wait(1500);
  check('Case study opens',await evaluate('document.querySelector(".case-hero h1")?.textContent.includes("glucose")'));
  await capture('glycotwin-case');
  await evaluate('document.querySelectorAll(".case-toc a")[2].click()');await wait(1000);
  check('Case section navigation',await evaluate('document.getElementById("results").getBoundingClientRect().top>=88 && document.getElementById("results").getBoundingClientRect().top<260'));
  await capture('case-results');
  await evaluate('document.querySelector(".back-link").click()');await wait(1200);
  await evaluate('[...document.querySelectorAll(".project-filters button")].find(b=>b.textContent.includes("Automation")).click()');
  check('Project filtering',await evaluate('document.querySelectorAll(".collection-row").length===1 && document.querySelector(".collection-row").textContent.includes("SafeX")'));
  await evaluate('[...document.querySelectorAll(".project-filters button")].find(b=>b.textContent.includes("All work")).click()');
  check('Reset project filter',await evaluate('document.querySelectorAll(".collection-row").length===5'));
  await evaluate('document.querySelector(".anton-launcher").click()');await wait(1200);
  check('Chat opens and focuses',await evaluate('document.activeElement.id==="anton-question"'));
  await capture('desktop-chat');
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await wait(400);
  check('Chat Escape and focus return',await evaluate('!document.querySelector("#anton-chat") && document.activeElement.classList.contains("anton-launcher")'));
  await evaluate('document.querySelector(".anton-options-toggle").click()');
  await evaluate('[...document.querySelectorAll(".anton-controls button")].find(b=>b.textContent.includes("Pause")).click()');await wait(300);
  check('Pause persists and stops WebGL',await evaluate('localStorage.getItem("anton_paused")==="true" && !document.querySelector(".anton-figure canvas")'));
  await evaluate('[...document.querySelectorAll(".anton-controls button")].find(b=>b.textContent.includes("Resume")).click()');
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.getAttribute("aria-label")==="Close Anton controls").click()');
  for(let y=0;y<await evaluate('document.body.scrollHeight');y+=700){await evaluate(`scrollTo(0,${y})`);await wait(160);}await evaluate('document.activeElement.blur();scrollTo({top:0,behavior:"instant"})');await wait(800);await capture('desktop-full',true);
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await call('Page.navigate',{url:base});await wait(2300);
  check('Mobile no horizontal overflow',await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  check('Mobile static initial character',await evaluate('!document.querySelector(".anton-figure canvas")'));
  await capture('mobile-home');
  await evaluate('document.querySelector(".mobile-menu").click()');await wait(200);
  check('Mobile navigation opens',await evaluate('document.querySelector(".mobile-menu").getAttribute("aria-expanded")==="true"'));
  await capture('mobile-menu');
  await evaluate('document.querySelector(".main-nav a").click()');await wait(1000);
  check('Mobile navigation closes',await evaluate('document.querySelector(".mobile-menu").getAttribute("aria-expanded")==="false"'));
  await capture('mobile-work');
  await evaluate('document.querySelector(".project-image-link").click()');await wait(1000);
  check('Mobile case no overflow',await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await capture('mobile-case');
  await evaluate('document.querySelector(".anton-launcher").click()');await wait(600);await capture('mobile-chat');
  check('Mobile chat fits',await evaluate('document.querySelector(".anton-chat").getBoundingClientRect().width<=innerWidth'));
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.getAttribute("aria-label")==="Close chat").click()');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await call('Page.navigate',{url:base});await wait(2500);
  check('Reduced motion uses static character',await evaluate('!document.querySelector(".anton-figure canvas")'));
  await capture('reduced-motion');
  await call('Emulation.setEmulatedMedia',{features:[]});
  await fs.writeFile(new URL('../verification.json',output),JSON.stringify({checkedAt:new Date().toISOString(),baseUrl:base,results,errors},null,2));
  console.log(JSON.stringify({results,errors},null,2));
}else if(mode==='chat'){
  await call('Page.navigate',{url:base});await wait(2500);
  await evaluate('document.querySelector(".anton-launcher").click()');await wait(500);
  await call('Input.insertText',{text:'What is Arsalan’s professional title, and which model earned TriageIQ’s 97.9% score? Link its case study.'});
  await evaluate('document.querySelector(".anton-chat-form button").click()');
  for(let i=0;i<48;i++){await wait(1000);if(!await evaluate('document.querySelector(".anton-chat-log").getAttribute("aria-busy")==="true"'))break;}
  const response=await evaluate('({response:[...document.querySelectorAll(".anton-message.assistant")].at(-1)?.innerText,error:!!document.querySelector(".anton-retry"),busy:document.querySelector(".anton-chat-log").getAttribute("aria-busy")})');
  await capture('live-chat');await fs.writeFile(new URL('../chat-verification.json',output),JSON.stringify(response,null,2));console.log(JSON.stringify(response));
}else if(mode==='motion'){
  await call('Page.navigate',{url:base+'/anton-review.html'});await wait(7000);
  const rect=await evaluate('(()=>{const r=document.querySelector(".review-figure").getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,scale:1}})()');
  const frames=new URL('../motion-frames/',output);await fs.mkdir(frames,{recursive:true});
  const times=[];
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent==="Greeting").click()');
  const start=Date.now();
  for(let i=0;i<45;i++){
    times.push(Date.now()-start);
    const shot=await call('Page.captureScreenshot',{format:'png',clip:rect});
    await fs.writeFile(new URL(`frame-${String(i).padStart(3,'0')}.png`,frames),Buffer.from(shot.data,'base64'));await wait(90);
  }
  const concat=times.map((t,i)=>`file 'frame-${String(i).padStart(3,'0')}.png'\nduration ${((times[i+1]??t+120)-t)/1000}`).join('\n')+"\nfile 'frame-044.png'\n";
  await fs.writeFile(new URL('frames.txt',frames),concat);console.log(JSON.stringify({frames:45,durationMs:Date.now()-start}));
}else if(mode==='idle'){
  await call('Page.addScriptToEvaluateOnNewDocument',{source:'Math.random = () => 0.25;'});
  await call('Page.navigate',{url:base});
  const states=[];
  for(let i=0;i<40;i++){await wait(1000);states.push(await evaluate('document.querySelector("[data-performance]")?.getAttribute("data-performance")'));}
  const result={states,pass:states.includes('lookaround')&&states.at(-1)==='idle'};
  await fs.writeFile(new URL('../idle-verification.json',output),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}else if(mode==='poses'){
  await call('Page.navigate',{url:base+'/anton-review.html'});await wait(7500);
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent==="Inspect peak pose").click()');
  for(const name of ['Idle','Greeting','Guide','Thinking','Acknowledge','LookAround','HatAdjust','Settle']){
    await evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent===${JSON.stringify(name)}).click()`);await wait(700);await capture('anton-'+name.toLowerCase());
  }
  console.log(await evaluate('({renderer:document.querySelector("[data-renderer]")?.getAttribute("data-renderer"),performance:document.querySelector("[data-performance]")?.getAttribute("data-performance")})'));
}else if(mode==='capture'){
  await capture(process.argv[3]||'current',process.argv[4]==='full');console.log(await evaluate('({title:document.title,url:location.href,scrollY})'));
}else if(mode==='eval') console.log(JSON.stringify(await evaluate(process.argv[3]),null,2));
console.log(JSON.stringify({errors}));ws.close();

