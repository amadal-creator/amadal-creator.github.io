const K=process.env.GEMINI_API_KEY,G='https://generativelanguage.googleapis.com/v1beta/',h={'x-goog-api-key':K,'content-type':'application/json'};
const l=await(await fetch(G+'models?pageSize=1000',{headers:h})).json();
const v=n=>parseFloat((n.match(/gemini-(\d+(\.\d+)?)/)||[])[1]||0);
const names=(l.models||[]).filter(m=>m.supportedGenerationMethods?.includes('generateContent')).map(m=>m.name).filter(n=>/^models\/gemini-\d+(\.\d+)?-flash(-lite)?$/.test(n)&&v(n)>=3).sort((a,b)=>v(b)-v(a)||a.length-b.length);
console.log(names.join(' '));
const P='كتب بالدارجة المغربية 130 كلمة بداية ديال فيديو على إكودار، المخازن القديمة ديال سوس. غير الهضرة.';
const go=async(n,lvl)=>{const t=Date.now(),s=()=>((Date.now()-t)/1000).toFixed(1);try{const r=await fetch(`${G}${n}:streamGenerateContent?alt=sse`,{method:'POST',headers:h,signal:AbortSignal.timeout(90000),body:JSON.stringify({contents:[{role:'user',parts:[{text:P}]}],...(lvl?{generationConfig:{thinkingConfig:{thinkingLevel:lvl}}}:{})})});
 if(!r.ok)return console.log(n,lvl,r.status,s(),(await r.text()).replace(/\s+/g,' ').slice(0,260));let first='',txt='';const d=new TextDecoder();for await(const c of r.body){const x=d.decode(c,{stream:true});for(const m of x.matchAll(/"text": ?"((?:[^"\\]|\\.)*)"/g)){first||=s();txt+=m[1]}}console.log(n,lvl||'default','headers+first',first,'end',s(),'words',txt.split(/\s+/).length)}catch(e){console.log(n,lvl,'ERR',e.name,s())}};
for(const n of names){await go(n,n.includes('lite')?'':'low');if(!n.includes('lite'))await go(n,'minimal')}
