// محرك واحد للكتابة: Claude داخل claude.ai، ولا Gemini بمفتاح المستخدم، ولا نموذج فالجهاز.
// OpenRouter كيتربط بزر (OAuth PKCE)، والمفتاح كيبقى فالمتصفح.
// ما كاين حتى مفتاح فالكود، وما كيتصيفط والو حتى يورك المستخدم.
window.AI=(()=>{
const G='https://generativelanguage.googleapis.com/v1beta/',inClaude=!!window.claude,PREF='amadal-ai-engine',KEY='amadal-gemini-key',OKEY='amadal-openrouter-key',FIRST='amadal-ai-first',OR='https://openrouter.ai/api/v1/';
const get=k=>{try{return localStorage.getItem(k)||''}catch{return''}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const LOCAL=[['gemma-4-E2B-it','Gemma 4 E2B','https://ai.google.dev/gemma/terms']];
const ERR={busy:'النماذج الفابور عامرين دابا. داكشي اللي تكتب محفوظ. عاود من بعد دقيقة، ولا خدم بChatGPT من "بلا مفتاح" لتحت.',not_granted:'خاصك توافق باش Claude يخدم هنا. حدث الصفحة وعاود جرب.',rate_limited:'وصلتي للحد ديال الاستعمال دابا. داكشي اللي تكتب محفوظ. كمل من بعد شوية ولا غدا، ولا خدم بChatGPT من "بلا مفتاح" لتحت.',key:'المفتاح ما خدامش. تأكد منو فصفحة المفاتيح.',none:'محرك الكتابة غير متصل. حط مفتاح Gemini ولا OpenRouter فصفحة المفاتيح، ولا خدم بالنسخ واللصق.',no_search:'البحث فالويب ما متاحش بهاد المفتاح دابا. لصق المقالات بيدك فالمعلومات.',session_expired:'خاصك تعاود تدخل للحساب ديالك.',gpu:'هاد المتصفح ولا الكارط ما كيقدرش يخدم النموذج هنا.',blocked:'المحرك رفض يجاوب على هاد الطلب. بدل الزاوية وعاود.',net:'وقع مشكل فالاتصال. داكشي اللي تكتب محفوظ، عاود جرب.'};
const error=e=>e?.name==='AbortError'||e?.code==='cancelled'?'وقفنا. داكشي اللي تكتب باقي محفوظ.':ERR[e?.code]||ERR.net;
const engine=()=>{const p=get(PREF);if(p==='local'&&local.ready)return'local';if(inClaude)return'claude';return get(KEY)||get(OKEY)?'gemini':local.ready?'local':''};

// ---------- Claude ----------
async function claudeText(prompt,o){const s=await window.claude.use('sample');if(!s)throw{code:'not_granted'};
 let search=false;if(o.search){search=!!(await s.limits().catch(()=>null))?.webSearch;if(!search)throw{code:'no_search'}}
 const r=await s(prompt,{signal:o.signal,cache:false,...(search?{webSearch:true}:{}),onText:o.onText?({text})=>o.onText(text):undefined});
 return{text:r.text,cut:!!r.truncated,sources:(r.sources||[]).filter(x=>/^https:\/\//.test(x.url)),engine:'Claude'}}

// ---------- Gemini ----------
// قسنا 29 دجنبر 2026: النماذج الكبار كيقدرو يسكتو 90 ثانية، والصغار كيبداو فجوج ثواني.
// داكشي علاش الجواب كيجي سطر بسطر، واللي ما بداش فالوقت كنبداو واحد آخر معاه، واللول اللي هضر هو اللي كيكمل.
let models;const STEP=5000,IDLE=20000,AI_WAIT=6000,TIRED='amadal-ai-tired-v1';
const tired=(()=>{let m={};try{m=JSON.parse(get(TIRED))||{}}catch{}const put=()=>set(TIRED,JSON.stringify(m));return{on:n=>m[n]>Date.now(),set(n,ms){m[n]=Date.now()+ms;put()},off(n){delete m[n];put()}}})();
let good={n:'',t:0},last='';
const ver=n=>parseFloat((n.match(/gemini-(\d+(\.\d+)?)/)||[])[1]||0);
const flash=async signal=>{if(models)return models;const l=await fetch(G+'models?pageSize=1000',{headers:{'x-goog-api-key':get(KEY)},signal});
 if(!l.ok)throw{code:[400,401,403].includes(l.status)?'key':l.status===429?'rate_limited':'net'};
 models=((await l.json()).models||[]).filter(m=>m.supportedGenerationMethods?.includes('generateContent')).map(m=>m.name).filter(n=>/^models\/gemini-\d+(\.\d+)?-flash(-lite)?$/.test(n)&&ver(n)>=3).sort((a,b)=>ver(b)-ver(a)||a.length-b.length);
 if(!models.length){models=null;throw{code:'key'}}return models};
// طلب واحد لنموذج واحد. كيرجع النص شوية بشوية
function ask1(n,o,parts,on){const c=new AbortController(),stop=()=>c.abort();o.signal?.addEventListener('abort',stop,{once:true});let idle;const alive=ms=>{clearTimeout(idle);idle=setTimeout(stop,ms)};
 const v=ver(n),level=o.think===undefined?n.includes('lite')?'':v>=3.7?'low':'minimal':o.think;let text='',cut=false,blocked=false;
 const eat=j=>{if(j.error&&!j.choices)throw{status:+j.error.code||503};if(j.choices){const k=j.choices[0]||{},d=(k.delta||k.message)?.content;text+=Array.isArray(d)?d.filter(x=>x.type==='text').map(x=>x.text||'').join(''):d||'';if(['length','model_length'].includes(k.finish_reason))cut=true;return}const k=j.candidates?.[0];text+=(k?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join('');if(k?.finishReason==='MAX_TOKENS')cut=true;if(j.promptFeedback?.blockReason||k?.finishReason==='SAFETY')blocked=true};
 const or=n.endsWith(':free'),p=(async()=>{alive(o.max||35000);let r;const send=lv=>or?fetch(OR+'chat/completions',{method:'POST',headers:{authorization:'Bearer '+get(OKEY),'content-type':'application/json','X-Title':'Amadal Creators'},signal:c.signal,
   body:JSON.stringify({model:n,stream:true,messages:[{role:'user',content:parts.at(-1).text}],...(lv?{reasoning:{enabled:false}}:{})})})
  :fetch(`${G}${n}:streamGenerateContent?alt=sse`,{method:'POST',headers:{'x-goog-api-key':get(KEY),'content-type':'application/json'},signal:c.signal,
   body:JSON.stringify({contents:[{role:'user',parts}],generationConfig:{...(o.json?{responseMimeType:'application/json'}:{}),...(lv?{thinkingConfig:{thinkingLevel:lv}}:{})}})});
  try{r=await send(level);if(r.status===400&&level)r=await send('');
   if(!r.ok)throw{status:r.status,day:r.status===429&&/PerDay|per-day/.test(await r.text().catch(()=>''))};
   const rd=r.body.getReader(),d=new TextDecoder();let buf='',sse=false;
   for(;;){const{done,value}=await rd.read();if(done)break;buf+=d.decode(value,{stream:true});const L=buf.split(/\r?\n/);if(!sse&&!L.some(x=>x.startsWith('data:')))continue;sse=true;buf=L.pop();
    for(const x of L)if(x.startsWith('data:')&&!x.includes('[DONE]')){let j;try{j=JSON.parse(x.slice(5))}catch{}if(j)eat(j)}
    if(text){alive(IDLE);on(text)}}
   if(!sse&&buf.trim())[].concat(JSON.parse(buf)).forEach(eat);else if(buf.startsWith('data:'))try{eat(JSON.parse(buf.slice(5)))}catch{}
  }catch(e){if(o.signal?.aborted)throw{code:'cancelled'};if(e?.status)throw e;if(!text)throw{status:0,hung:c.signal.aborted};cut=true}
  finally{clearTimeout(idle);o.signal?.removeEventListener('abort',stop)}
  if(!text)throw blocked?{code:'blocked'}:{status:0};on(text);return{text,cut,sources:[],engine:n.replace(/^models\/|^.*\/(?=.*:free)|:free$/g,'')}})();
 return{p,stop}}
// OpenRouter: غير النماذج اللي سميتها كتسالي ب :free، باش ما يتخلص والو
let ors;const ORDER=[/^z-ai\/glm-[\d.]+:free$/,/^google\/gemma-\d+-31b/,/^nvidia\/nemotron-.*ultra/,/^google\/gemma/];
const orModels=async()=>{if(ors)return ors;let l=[];try{l=((await(await fetch(OR+'models',{signal:AbortSignal.timeout(6000)})).json()).data||[]).map(m=>m.id).filter(i=>/:free$/.test(i))}catch{}
 const out=[...new Set(ORDER.flatMap(x=>l.filter(i=>x.test(i)).slice(0,1)))];if(out.length)ors=out;return out.length?out:['google/gemma-4-31b-it:free']};
async function gemini(prompt,o){let names=[];const rout=get(OKEY)&&!o.parts?await orModels():[],mis=rout.length>0;if(get(KEY))try{names=await flash(o.signal)}catch(e){if(!mis||o.signal?.aborted)throw e}
 // جربناها 28 دجنبر 2026: المفتاح الفابور ما عندوش البحث ديال Google
 if(o.search)throw{code:'no_search'};
 const lite=n=>n.includes('lite'),gs=names.filter(lite).slice(0,3),gb=names.filter(n=>!lite(n)).slice(0,4),mb=rout.slice(0,2),mFirst=get(FIRST)==='or',small=[...gs,...rout.slice(2)],big=mFirst?[...mb,...gb]:mis?[...gb.slice(0,1),...mb,...gb.slice(1)]:gb,free=l=>l.filter(n=>!tired.on(n)),fast=Date.now()-good.t<9e5&&(names.includes(good.n)||rout.includes(good.n))?[good.n]:[];
 // الفابور كيعطي 20 طلب فالنهار لكل نموذج كبير: كنبداو باللي خدم آخر مرة، ومن بعد كبير، ومن بعد الصغار
 const list=[...new Set(o.light?[...free(small),...free(big)]:[...free(fast),...free(big).slice(0,mis?3:2),...free(small),...free(big).slice(mis?3:2)])];if(!list.length)list.push(...small,...big);
 const parts=[...(o.parts||[]),{text:prompt}],race=l=>new Promise((ok,no)=>{const live=new Map(),why=[];let i=0,won='',clock,over=false;
  const end=(f,v)=>{if(over)return;over=true;clearTimeout(clock);for(const x of live.values())x.stop();f(v)};
  const next=()=>{clearTimeout(clock);if(over||won)return;if(i>=l.length){if(!live.size)end(no,why);return}
   const n=l[i++],a=ask1(n,o,parts,t=>{if(over||!live.has(n))return;
    if(!won){won=n;clearTimeout(clock);for(const[m,x]of[...live])if(m!==n){live.delete(m);x.stop();if(Date.now()-x.at>=STEP-100)tired.set(m,3e5)}tired.off(n);if(!o.light)good={n,t:Date.now()}}
    last=n;o.onText?.(t)});
   live.set(n,{stop:a.stop,at:Date.now()});
   a.p.then(r=>{if(live.delete(n))end(ok,r)},e=>{if(!live.delete(n))return;if(e.code)return end(no,e);why.push(e.status);
    tired.set(n,e.day?36e5:e.hung?6e5:6e4);if(won===n)won='';next()});
   clock=setTimeout(next,o.step||STEP)};next()});
 let why=[];for(const l of[list,small]){try{return await race(l)}catch(e){if(!Array.isArray(e))throw e;why.push(...e);if(o.signal?.aborted)throw{code:'cancelled'}}
  if(l===small||!why.some(s=>s>=500||!s))break;await new Promise((ok,no)=>{const t=setTimeout(ok,AI_WAIT);o.signal?.addEventListener('abort',()=>{clearTimeout(t);no({code:'cancelled'})},{once:true})})}
 throw{code:why.includes(413)?'big':why.some(s=>s>=500||s===0&&navigator.onLine)?'busy':why.includes(429)?'rate_limited':why.some(s=>[400,401,403].includes(s))?'key':'net'}}

// ---------- نموذج فالجهاز (WebLLM)، كيتحمل غير إلا طلبو المستخدم ----------
const local={ready:false,busy:false,id:'',speed:'',
 async check(){if(!navigator.gpu)return null;const a=await navigator.gpu.requestAdapter().catch(()=>null);return a?{f16:a.features.has('shader-f16'),max:a.limits.maxBufferSize}:null},
 async load(base,on){if(this.busy)return;this.busy=true;try{const gpu=await this.check();if(!gpu)throw{code:'gpu'};const M=await import('./vendor/web-llm.min.mjs');
   this.id=`${base}-q4f${gpu.f16?16:32}_1-MLC`;this.worker=new Worker(new URL('assets/llm-worker.js',document.baseURI),{type:'module'});
   this.engine=await M.CreateWebWorkerMLCEngine(this.worker,this.id,{initProgressCallback:p=>on(p.progress,p.text)});this.ready=true;set(PREF,'local')}
  catch(e){this.worker?.terminate();this.ready=false;throw e?.code?e:{code:'gpu',detail:String(e?.message||e)}}finally{this.busy=false}},
 stop(){this.worker?.terminate();this.worker=null;this.engine=null;this.ready=false;this.busy=false;set(PREF,'')},
 async remove(base){const M=await import('./vendor/web-llm.min.mjs');for(const f of[16,32])await M.deleteModelAllInfoInCache(`${base}-q4f${f}_1-MLC`).catch(()=>{})}};
async function localText(prompt,o){if(o.search)throw{code:'no_search'};const halt=()=>local.engine?.interruptGenerate();o.signal?.addEventListener('abort',halt,{once:true});
 try{let text='',why='';const s=await local.engine.chat.completions.create({messages:[{role:'user',content:prompt}],stream:true,stream_options:{include_usage:true},temperature:.7,frequency_penalty:.4,max_tokens:1400});
  for await(const c of s){text+=c.choices[0]?.delta?.content||'';why=c.choices[0]?.finish_reason||why;if(c.usage?.extra)local.speed=c.usage.extra.decode_tokens_per_s?.toFixed(1);o.onText?.(text)}
  if(o.signal?.aborted)throw{code:'cancelled',text};return{text:text.trim(),cut:why==='length',sources:[],engine:local.id}}finally{o.signal?.removeEventListener('abort',halt)}}

const text=(prompt,o={})=>{const e=engine();if(!e)return Promise.reject({code:'none'});return({claude:claudeText,gemini,local:localText})[e](prompt,o)};
const parse=t=>{t=String(t).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'');const o=t.indexOf('{'),l=t.search(/\[\s*\{/),a=l>=0&&(o<0||l<o)?l:o,b=t.lastIndexOf(a===l?']':'}');if(a<0||b<a)throw{code:'invalid_json'};t=t.slice(a,b+1);try{return JSON.parse(t)}catch{try{return JSON.parse(t.replace(/,\s*([}\]])/g,'$1'))}catch{throw{code:'invalid_json'}}}};
ERR.invalid_json='الجواب جا مخربق. ورك مرة أخرى.';
// ربط OpenRouter: كنمشيو لعندهم، وكيرجعونا بكود كنبدلوه بمفتاح
const LINK='amadal-or-link',b64=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),rnd=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const connect=async back=>{const v=rnd(),state=rnd(),ch=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))));set(LINK,JSON.stringify({v,state,at:Date.now(),back}));
 location.href='https://openrouter.ai/auth?'+new URLSearchParams({callback_url:location.origin+location.pathname,code_challenge:ch,code_challenge_method:'S256',key_label:'Amadal Creators',limit:'0.01',state})};
const connected=async()=>{const q=new URLSearchParams(location.search),code=q.get('code');let l=null;try{l=JSON.parse(get(LINK))}catch{}if(!l||!location.search)return null;try{localStorage.removeItem(LINK)}catch{}
 history.replaceState(null,'',location.pathname+'#keys');if(!code||Date.now()-l.at>6e5||q.get('state')&&q.get('state')!==l.state)return{ok:false,back:l.back};
 try{const r=await fetch(OR+'auth/keys',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code,code_verifier:l.v,code_challenge_method:'S256'}),signal:AbortSignal.timeout(20000)}),k=r.ok&&(await r.json()).key;if(!k)return{ok:false,back:l.back};set(OKEY,k);good={n:'',t:0};return{ok:get(OKEY)===k,back:l.back}}catch{return{ok:false,back:l.back}}};
// 1 طلب من 50 ديال النهار، باش نتأكدو أن النماذج الفابور كيجاوبو
const orTest=async()=>{const h={authorization:'Bearer '+get(OKEY),'content-type':'application/json'},k=await fetch(OR+'key',{headers:h,signal:AbortSignal.timeout(15000)});if(!k.ok)throw k.status;
 let bad=0;for(const m of(await orModels()).slice(0,3)){const r=await fetch(OR+'chat/completions',{method:'POST',headers:h,signal:AbortSignal.timeout(30000),body:JSON.stringify({model:m,max_tokens:16,messages:[{role:'user',content:'hi'}]})}).catch(()=>({status:503}));if(r.ok)return;bad=r.status;if(bad===404)throw bad}throw bad};
return{text,connect,connected,orTest,json:async(p,o={})=>{let r,v;for(let k=0;;k++){r=await text(p,{...o,json:true});try{v=parse(r.text);break}catch(e){if(k||engine()!=='gemini')throw e}}if(Array.isArray(v)){const k=(p.match(/Reply with only this JSON: \{"(\w+)":\[/)||[])[1];if(!k)throw{code:'invalid_json'};v={[k]:v}}return{...r,value:v}},parse,engine,error,local,LOCAL,inClaude,key:()=>get(KEY),setKey(v){set(KEY,v.trim());models=null;good={n:'',t:0}},okey:()=>get(OKEY),setOkey(v){set(OKEY,v.trim());good={n:'',t:0}},first:()=>get(FIRST)||'gemini',setFirst(v){set(FIRST,v);good={n:'',t:0}},name:()=>({claude:'Claude',gemini:last.endsWith(':free')?'OpenRouter':last?'Gemini':[get(KEY)&&'Gemini',get(OKEY)&&'OpenRouter'].filter(Boolean).join(' و'),'local':local.id})[engine()]||''}})();
