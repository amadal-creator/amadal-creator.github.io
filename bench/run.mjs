import {chromium} from 'playwright-core';import {spawn} from 'child_process';
spawn('python3',['-m','http.server','8124'],{stdio:'ignore',detached:true}).unref();await new Promise(r=>setTimeout(r,1500));
const b=await chromium.launch({channel:'chrome'});const words=t=>(t.match(/[\p{L}\p{N}]+/gu)||[]).length;
for(const id of['cham','w2026-12-28-malaysia-live']){const c=await b.newContext({viewport:{width:1536,height:695}});const p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.message));
 p.on('response',r=>{const m=r.url().match(/models\/([^:?]+):/);if(m)console.log('  ',((Date.now()-t)/1000).toFixed(1),m[1],r.status())});let t=Date.now();
 await p.addInitScript(k=>localStorage.setItem('amadal-gemini-key',k),process.env.GEMINI_API_KEY);await p.goto('http://127.0.0.1:8124/#idea-'+id);t=Date.now();await p.click('dialog [data-script]');
 const s=()=>((Date.now()-t)/1000).toFixed(1);let last='';const iv=setInterval(async()=>{const m=await p.textContent('#wst').catch(()=>'');const k=(m||'').replace(/\d+ كلمة/,'');if(k!==last){last=k;console.log(s(),m)}},500);
 await p.waitForFunction(()=>document.querySelector('#ch0')?.value.length>20,null,{timeout:150000}).then(()=>console.log('FIRST WORDS',s()),()=>console.log('NO WORDS',s()));
 await p.waitForFunction(()=>!document.querySelector('.wbar [data-w=stop]'),null,{timeout:240000}).catch(()=>console.log('STILL BUSY'));clearInterval(iv);console.log('END',s(),await p.textContent('#wst'));
 const z=(await p.evaluate(()=>new Promise(r=>setTimeout(()=>r(SCRIPT.all()),700))))[0];console.log('facts',z.facts.length,'chapters',z.chapters.map(c=>c.state+words(c.text)+c.engine).join(' '));for(const c of z.chapters)console.log('## '+c.name+'\n'+c.text);await c.close()}
await b.close();process.exit(0);
