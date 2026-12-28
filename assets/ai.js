// محرك واحد للكتابة: Claude داخل claude.ai، ولا Gemini بمفتاح المستخدم، ولا نموذج فالجهاز.
// ما كاين حتى مفتاح فالكود، وما كيتصيفط والو حتى يورك المستخدم.
window.AI=(()=>{
const G='https://generativelanguage.googleapis.com/v1beta/',inClaude=!!window.claude,PREF='amadal-ai-engine',KEY='amadal-gemini-key';
const get=k=>{try{return localStorage.getItem(k)||''}catch{return''}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const LOCAL=[['gemma-4-E2B-it','Gemma 4 E2B','https://ai.google.dev/gemma/terms']];
const ERR={busy:'Gemini عامر بزاف دابا. داكشي اللي تكتب محفوظ. عاود من بعد دقيقة.',not_granted:'خاصك توافق باش Claude يخدم هنا. حدث الصفحة وعاود جرب.',rate_limited:'وصلتي للحد ديال الاستعمال دابا. داكشي اللي تكتب محفوظ، كمل من بعد شوية.',key:'المفتاح ديال Gemini ما خدامش. تأكد منو وعاود حطو.',none:'محرك الكتابة غير متصل. اختار واحد من "محرك الكتابة"، ولا خدم بالنسخ واللصق.',no_search:'البحث فالويب ما متاحش بهاد المفتاح دابا. لصق المقالات بيدك فالمعلومات.',session_expired:'خاصك تعاود تدخل للحساب ديالك.',gpu:'هاد المتصفح ولا الكارط ما كيقدرش يخدم النموذج هنا.',blocked:'المحرك رفض يجاوب على هاد الطلب. بدل الزاوية وعاود.',net:'وقع مشكل فالاتصال. داكشي اللي تكتب محفوظ، عاود جرب.'};
const error=e=>e?.name==='AbortError'||e?.code==='cancelled'?'وقفنا. داكشي اللي تكتب باقي محفوظ.':ERR[e?.code]||ERR.net;
const engine=()=>{const p=get(PREF);if(p==='local'&&local.ready)return'local';if(inClaude)return'claude';return get(KEY)?'gemini':local.ready?'local':''};

// ---------- Claude ----------
async function claudeText(prompt,o){const s=await window.claude.use('sample');if(!s)throw{code:'not_granted'};
 let search=false;if(o.search){search=!!(await s.limits().catch(()=>null))?.webSearch;if(!search)throw{code:'no_search'}}
 const r=await s(prompt,{signal:o.signal,cache:false,...(search?{webSearch:true}:{}),onText:o.onText?({text})=>o.onText(text):undefined});
 return{text:r.text,cut:!!r.truncated,sources:(r.sources||[]).filter(x=>/^https:\/\//.test(x.url)),engine:'Claude'}}

// ---------- Gemini ----------
let models;const AI_WAIT=6000,AI_MAX=75000,tired=new Map();
const flash=async signal=>{if(models)return models;const l=await fetch(G+'models?pageSize=1000',{headers:{'x-goog-api-key':get(KEY)},signal});
 if(!l.ok)throw{code:[400,401,403].includes(l.status)?'key':l.status===429?'rate_limited':'net'};
 const v=n=>parseFloat((n.match(/gemini-(\d+(\.\d+)?)/)||[])[1]||0);
 models=((await l.json()).models||[]).filter(m=>m.supportedGenerationMethods?.includes('generateContent')).map(m=>m.name).filter(n=>/^models\/gemini-\d+(\.\d+)?-flash(-lite)?$/.test(n)&&v(n)>=3).sort((a,b)=>v(b)-v(a)||a.length-b.length);
 if(!models.length){models=null;throw{code:'key'}}return models};
async function gemini(prompt,o){let names=await flash(o.signal);
 // جربناها 28 دجنبر 2026: المفتاح الفابور ما عندوش البحث ديال Google، ولكن يقدر يقرا روابط (url_context)
 if(o.search)throw{code:'no_search'};
 // الفابور كيعطي 20 طلب فالنهار لكل نموذج كبير (28 دجنبر 2026)، وحتى الطلب اللي فشل كيتحسب.
 // داكشي علاش كل نموذج كبير كنجربوه مرة وحدة، ومن بعد الصغار، والعامر كيرتاح. الخدمة الخفيفة (o.light) كتبدا بالصغار.
 const fresh=n=>!(tired.get(n)>Date.now()),lite=n=>n.includes('lite'),big=names.filter(n=>!lite(n)).slice(0,4),up=big.filter(fresh),small=names.filter(lite).slice(0,3),order=o.light?[...small,...up]:[...up,...small,'wait',...small],gone=new Set();
 let last=0,why='';for(const n of order){if(n==='wait'){if(!why.includes('50'))break;await new Promise((ok,no)=>{const t=setTimeout(ok,AI_WAIT);o.signal?.addEventListener('abort',()=>{clearTimeout(t);no({code:'cancelled'})},{once:true})});continue}
  if(gone.has(n))continue;
  const limit=new AbortController(),stop=()=>limit.abort(),clock=setTimeout(stop,AI_MAX);o.signal?.addEventListener('abort',stop,{once:true});let r,j;
  try{r=await fetch(`${G}${n}:generateContent`,{method:'POST',headers:{'x-goog-api-key':get(KEY),'content-type':'application/json'},signal:limit.signal,
   body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],...(o.links?{tools:[{url_context:{}}]}:{}),...(o.json&&!o.links?{generationConfig:{responseMimeType:'application/json'}}:{})})});
  if(r.ok)j=await r.json()}catch(e){if(o.signal?.aborted||!limit.signal.aborted)throw o.signal?.aborted?{code:'cancelled'}:e;last=503;why+='503 ';for(const m of lite(n)?[n]:big){tired.set(m,Date.now()+3e5);gone.add(m)}continue}finally{clearTimeout(clock);o.signal?.removeEventListener('abort',stop)}
  if(r.ok){tired.delete(n);const c=j.candidates?.[0],text=(c?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join('');
   if(!text)throw{code:j.promptFeedback?.blockReason||c?.finishReason==='SAFETY'?'blocked':'net'};
   o.onText?.(text);return{text,cut:c.finishReason==='MAX_TOKENS',sources:(c.urlContextMetadata?.urlMetadata||[]).filter(x=>x.urlRetrievalStatus==='URL_RETRIEVAL_STATUS_SUCCESS').map(x=>({url:x.retrievedUrl,title:''})),engine:n.replace('models/','')}}
  last=r.status;why+=last+' ';if([429,500,503].includes(last)){const day=last===429&&/PerDay/.test(await r.text().catch(()=>''));tired.set(n,Date.now()+(day?36e5:12e4))}if(![500,503].includes(last))gone.add(n);if(![400,403,404,429,500,503].includes(last))break}
 throw{code:why.includes('429')?'rate_limited':/50[03]/.test(why)?'busy':[400,401,403].includes(last)?'key':'net'}}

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
return{text,json:async(p,o={})=>{const r=await text(p,{...o,json:true});let v=parse(r.text);if(Array.isArray(v)){const k=(p.match(/Reply with only this JSON: \{"(\w+)":\[/)||[])[1];if(!k)throw{code:'invalid_json'};v={[k]:v}}return{...r,value:v}},parse,engine,error,local,LOCAL,inClaude,key:()=>get(KEY),setKey(v){set(KEY,v.trim());models=null},name:()=>({claude:'Claude',gemini:'Gemini','local':local.id})[engine()]||''}})();
