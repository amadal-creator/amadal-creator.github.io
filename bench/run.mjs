const K=process.env.GEMINI_API_KEY,G='https://generativelanguage.googleapis.com/v1beta/',h={'x-goog-api-key':K,'content-type':'application/json'};
const l=await(await fetch(G+'models?pageSize=1000',{headers:h})).json();const all=(l.models||[]).filter(m=>m.supportedGenerationMethods?.includes('generateContent')).map(m=>m.name.slice(7));console.log(all.join(' '));
const P=`You write the words a Moroccan creator will say on camera, in natural Moroccan Darija in Arabic script, the way a friend talks. No formal Arabic, no greeting, no lesson, no invented memory of the speaker.
Facts: إكودار مخازن جماعية فسوس. الصحافة عدات 554 موقع. إكودار ديال إيد عيسى فيه 73 بيت، والأمين كيتختار من القبيلة.
Write the opening chapter, about 130 spoken words, for "علاش جدودنا كانو كيخبيو فلوسهم فأكادير ماشي فالدار؟". Use exactly this layout:
[[SAY]]
the spoken words
[[END]]`;
const go=async(n,cfg)=>{const t=Date.now(),s=()=>((Date.now()-t)/1000).toFixed(1);try{const r=await fetch(`${G}models/${n}:streamGenerateContent?alt=sse`,{method:'POST',headers:h,signal:AbortSignal.timeout(80000),body:JSON.stringify({contents:[{role:'user',parts:[{text:P}]}],...(cfg?{generationConfig:cfg}:{})})});
 if(!r.ok)return console.log('\n==',n,r.status,s(),(await r.text()).replace(/\s+/g,' ').slice(0,300));let first='',txt='',buf='';const d=new TextDecoder();for await(const c of r.body){buf+=d.decode(c,{stream:true});const L=buf.split(/\r?\n/);buf=L.pop();for(const x of L)if(x.startsWith('data:'))try{for(const p of JSON.parse(x.slice(5)).candidates?.[0]?.content?.parts||[])if(!p.thought&&p.text){first||=s();txt+=p.text}}catch{}}console.log('\n==',n,'first',first,'end',s(),'\n'+txt)}catch(e){console.log('\n==',n,'ERR',e.name,s())}};
const g=all.filter(n=>/^gemma/.test(n)||/^gemini-(4|flash)/.test(n)&&!/image|tts|live|audio/.test(n)).slice(0,8);for(const n of g){await go(n);if(/^gemma-4/.test(n))await go(n,{thinkingConfig:{thinkingLevel:'minimal'}})}
await go('gemini-3.5-flash-lite');
const hk=async(u)=>{const r=await fetch(u,{method:'OPTIONS',headers:{origin:'https://amadal-creator.github.io','access-control-request-method':'POST','access-control-request-headers':'authorization,content-type'}});console.log(u,r.status,r.headers.get('access-control-allow-origin'),r.headers.get('access-control-allow-headers'))};
for(const u of['https://openrouter.ai/api/v1/chat/completions','https://api.groq.com/openai/v1/chat/completions','https://api.cohere.com/v2/chat'])await hk(u).catch(e=>console.log(u,e.message));
