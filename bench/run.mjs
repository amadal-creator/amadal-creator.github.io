import {chromium} from 'playwright-core';
const b=await chromium.launch({channel:'chrome'});const p=await b.newPage();await p.goto('https://amadal-creator.github.io/');
const t=(u,o)=>p.evaluate(async([u,o])=>{try{const r=await fetch(u,o);return r.status+' '+(await r.text()).slice(0,200)}catch(e){return'BLOCKED '+e.message}},[u,o]);
const h={authorization:'Bearer invalid-test','content-type':'application/json'};
console.log('models',await t('https://api.mistral.ai/v1/models',{headers:h}));
console.log('chat',await t('https://api.mistral.ai/v1/chat/completions',{method:'POST',headers:h,body:JSON.stringify({model:'mistral-large-latest',stream:true,messages:[{role:'user',content:'x'}]})}));
for(const m of['GET','POST']){const r=await fetch('https://api.mistral.ai/v1/'+(m==='GET'?'models':'chat/completions'),{method:'OPTIONS',headers:{origin:'https://amadal-creator.github.io','access-control-request-method':m,'access-control-request-headers':'authorization,content-type'}});console.log(m,r.status,JSON.stringify(Object.fromEntries([...r.headers].filter(x=>x[0].startsWith('access')))))}
await b.close();
