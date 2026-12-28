{
const $=s=>document.querySelector(s), view=$('#view'), dlg=$('#dlg');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ICONS={search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',plus:'<path d="M12 4v16M4 12h16"/>',compass:'<circle cx="12" cy="12" r="10"/><path d="M16 8l-2.5 5.5L8 16l2.5-5.5z"/>',mark:'<path d="M6 3h12v18l-6-5-6 5z"/>',spark:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 2v5M16 2v5"/>',link:'<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',go:'<path d="M9 5l7 7-7 7"/>',x:'<path d="M5 5l14 14M19 5L5 19"/>',film:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 9l5 3-5 3z"/>',down:'<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',img:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 5 4"/>',copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H3V3h12v2"/>',bin:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>'};
$('#icons').innerHTML=Object.entries(ICONS).map(([k,v])=>`<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('');
const ic=n=>`<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;

// الحفظ كيبقى غير فهاد المتصفح
const KEY='amadal-creators-v1';
let st={saved:[],mine:[],plan:{}};
try{st={...st,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{}
let canSave=true;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch{canSave=false}};
save();

const MON=['يناير','فبراير','مارس','أبريل','ماي','يونيو','يوليوز','غشت','شتنبر','أكتوبر','نونبر','دجنبر'];
const DAY=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const D=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const nice=s=>{const d=D(s);return`${d.getDate()} ${MON[d.getMonth()]}`};
const num=n=>n>=1000?`${n>=1e5?Math.round(n/1000):(n/1000).toFixed(1).replace('.0','')} ${n>=11000?'ألف':'آلاف'}`:String(n);
const NAV=[['home','اكتشف','compass'],['saved','أفكاري','mark'],0,['week','أفكار الأسبوع','spark'],['plan','خطة الشهر','cal'],0,['studio','الصورة والعنوان','img'],0,['sources','المصادر','link']];
const STATUS=['فكرة','كنبحث','كنكتب','كنصور','كنمنطي','واجد','تنشر'];
let data, filter='all', q='', month;

const all=()=>[...data.ideas,...st.mine];
const find=id=>all().find(x=>x.id===id);
const art=x=>x.photo?`<img src="${esc(x.photo)}" alt="" loading="lazy">`:(SCENES[x.scene]||SCENES.mine);
const bm=x=>`<button class="bm" data-save="${esc(x.id)}" aria-pressed="${st.saved.includes(x.id)}" aria-label="حفظ: ${esc(x.title)}">${ic('mark')}</button>`;
const week=()=>{const t=iso(new Date());return[...data.weeks].filter(w=>w.start<=t).pop()||data.weeks[0]};
const pool=()=>{const w=week().ideas;return[...w,...data.ideas.map(x=>x.id).filter(i=>!w.includes(i))].map(find).filter(Boolean)};
const today=()=>{const t=new Date();t.setHours(0,0,0,0);const n=Math.round((t-D(week().start))/864e5),p=pool();return p[((n%p.length)+p.length)%p.length]};
const slots=()=>data.plan.map(s=>({...s,...st.plan[s.date]}));
const card=x=>`<article class="card"><div class="art">${art(x)}</div><div class="cap"><h3><a href="#idea-${esc(x.id)}">${esc(x.title)}</a><small>${week().ideas.includes(x.id)?'فكرة هاد الأسبوع':x.mine?'فكرتي':esc(x.kind)}</small></h3>${bm(x)}</div></article>`;
const evid=e=>`<div class="ev"><p><a href="${esc(e.url)}">${esc(e.title)}</a></p><p class="dim"><bdi>${esc(e.channel)}</bdi>${e.subs?`، ${esc(e.subs)} مشترك`:''}، ${esc(e.when)}</p>${e.median?(()=>{const m=Math.max(e.views,e.median);return`<div class="bar"><span>${num(e.views)}</span><i style="width:${e.views/m*100}%"></i></div><div class="bar"><span>العادة ${num(e.median)}</span><i class="m" style="width:${e.median/m*100}%"></i></div><p class="x">قد العادة ديال القناة ${e.views/e.median>=10?Math.round(e.views/e.median):(e.views/e.median).toFixed(1)} مرة</p>`})():`<p>${num(e.views)} مشاهدة</p>`}${e.note?`<p class="dim">${esc(e.note)}</p>`:''}</div>`;

const V={
studio(){if(view.firstChild!==STUDIO)view.replaceChildren(STUDIO)},
home(){const t=today();
 const list=pool().concat(st.mine).filter(x=>filter==='all'||x.tag===filter);
 view.innerHTML=`<h1>شنو نصوّرو اليوم؟</h1>
 <section class="hero"><div class="txt"><span class="badge">اختيار اليوم</span><h2>${esc(t.title)}</h2><p>${esc(t.kind)}، من الدار، ${esc(t.time)} ديال الخدمة</p><div class="row"><a class="btn" href="#idea-${esc(t.id)}">${ic('go')}طوّر الفكرة</a>${bm(t)}</div></div><div class="pic"></div></section>
 <div class="top"><h2>أفكار ليك</h2><div class="chips">${[['all','الكل'],['near','قريبة منك'],['new','مجال جديد']].map(([k,l])=>`<button data-filter="${k}" aria-pressed="${filter===k}">${l}</button>`).join('')}</div></div>
 <div class="grid">${list.map(card).join('')}</div>`},
search(){const n=s=>String(s).replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ًٌٍَُِّْ]/g,'').toLowerCase();
 const ws=n(q).split(/\s+/).map(w=>w.length>4?w.replace(/^ال/,''):w),r=all().filter(x=>{const t=n([x.title,x.question,x.kind,x.why].join(' '));return ws.every(w=>t.includes(w))});
 view.innerHTML=`<h1>نتائج البحث</h1><p class="lead">${r.length?`لقينا ${r.length} على "${esc(q)}"`:`ما لقينا والو على "${esc(q)}". جرب كلمة أخرى، ولا زيدها كفكرة جديدة.`}</p><div class="grid" style="margin-top:20px">${r.map(card).join('')}</div>`},
saved(){const r=[...st.mine,...st.saved.map(find).filter(x=>x&&!x.mine)];
 view.innerHTML=`<h1>أفكاري</h1><p class="lead">${canSave?'محفوظة غير فهاد المتصفح. إلا مسحتي البيانات ديالو غادي تمشي.':'هاد المتصفح ما كيخليناش نحفظو. الأفكار غادي تمشي ملي تسد الصفحة.'}</p>${r.length?`<div class="grid" style="margin-top:20px">${r.map(card).join('')}</div>`:`<div class="box empty" style="margin-top:20px"><h3>باقي ما حفظتي حتى فكرة</h3><p class="dim">ورك على العلامة اللي حدا أي فكرة، وغادي تلقاها هنا.</p><a class="btn" href="#home">شوف الأفكار</a></div>`}`},
week(){const w=week(),old=(new Date()-D(w.start))/864e5>=7;
 view.innerHTML=`<h1>أفكار الأسبوع</h1><p class="lead">الأسبوع ديال ${nice(w.start)}. ${old?'هادي آخر أفكار عندنا، باقي ما تزادو أفكار جداد.':'3 ديال الأفكار، ختار وحدة منهم.'} الشريط الأحمر هو مشاهدات الفيديو، والرمادي هو العادة ديال نفس القناة.</p>
 <div class="stack">${w.ideas.map(find).map(x=>`<article class="box wk"><div class="art">${art(x)}</div><div class="body"><h2 style="font-size:26px">${esc(x.title)}</h2><p>${esc(x.question)}</p>${x.evidence.slice(0,1).map(evid).join('')}<div class="row"><a class="btn" href="#idea-${x.id}">${ic('go')}طوّر الفكرة</a>${bm(x)}</div></div></article>`).join('')}
 ${w.dropped?`<div class="box"><h3>فكرة حيدناها: ${esc(w.dropped.title)}</h3><p>${esc(w.dropped.why)}</p><p class="dim">${w.dropped.links.map((l,i)=>`<a href="${esc(l)}">الفيديو ${i+1}</a>`).join('، ')}</p></div>`:''}</div>`},
plan(){const s=slots();if(!month){const n=s.find(x=>x.date>=iso(new Date()))||s[0];month=D(n.date);month.setDate(1)}
 const y=month.getFullYear(),m=month.getMonth(),off=(new Date(y,m,1).getDay()+6)%7,len=new Date(y,m+1,0).getDate(),t=iso(new Date());
 let c='';for(let i=0;i<off;i++)c+='<span></span>';
 for(let d=1;d<=len;d++){const k=iso(new Date(y,m,d)),z=s.find(x=>x.date===k),x=z&&find(z.idea);c+=`<div class="${z?'has':''} ${k===t?'now':''}">${x?`<a href="#idea-${esc(x.id)}" aria-label="${d}: ${esc(x.title)}">${d}<span><br>${esc(x.title)}</span></a>`:d}</div>`}
 view.innerHTML=`<h1>خطة الشهر</h1><p class="lead">فيديو واحد كل جمعة، 8 أسابيع. هادا اقتراح، بدل فيه كيف بغيتي.</p>
 <div class="stack"><section class="box"><div class="top" style="margin:0 0 14px"><h2>${MON[m]} <bdi>${y}</bdi></h2><div class="row"><button class="btn soft" data-mon="-1">اللي فات</button><button class="btn soft" data-mon="1">اللي جاي</button></div></div><div class="cal">${[1,2,3,4,5,6,0].map(i=>`<b>${DAY[i].replace('ال','').slice(0,6)}</b>`).join('')}${c}</div></section>
 <section class="box"><div class="top" style="margin:0 0 8px"><h2>الجدول</h2><button class="btn soft" id="copy">${ic('copy')}نسخ الخطة</button></div>
 ${s.map(z=>`<div class="slot"><p><b>${DAY[D(z.date).getDay()]}</b><br>${nice(z.date)}</p><div><select id="i${z.date}" data-slot="${z.date}" data-k="idea" aria-label="الفكرة ديال ${nice(z.date)}"><option value="">باقي ما اختارينا</option>${all().map(x=>`<option value="${esc(x.id)}" ${x.id===z.idea?'selected':''}>${esc(x.title)}</option>`).join('')}</select>${z.note&&!(st.plan[z.date]&&'idea'in st.plan[z.date])?`<p class="dim">${esc(z.note)}</p>`:''}</div><select id="s${z.date}" data-slot="${z.date}" data-k="status" aria-label="الحالة ديال ${nice(z.date)}">${STATUS.map((l,i)=>`<option value="${i}" ${i===+(z.status||0)?'selected':''}>${l}</option>`).join('')}</select>
 ${+z.status===6?`<div class="nums">${[['views','المشاهدات'],['ctr','CTR %'],['avd','مدة المشاهدة (دقايق)']].map(([k,l])=>`<label>${l}<input class="f" id="${k}${z.date}" inputmode="decimal" data-slot="${z.date}" data-k="${k}" value="${esc(z[k]||'')}"></label>`).join('')}</div>`:''}</div>`).join('')}</section></div>`},
sources(){view.innerHTML=`<h1>المصادر</h1><p class="lead">الأرقام تقراو من يوتيوب نهار ${nice(data.updated)} ${data.updated.slice(0,4)}. "العادة" هي المشاهدات اللي فالوسط ديال آخر الفيديوهات فالقناة. هادشي كيبين أن الموضوع مطلوب، وما كيضمنش النجاح.</p>
 <div class="stack">${data.ideas.map(x=>`<section class="box"><h3>${esc(x.title)}</h3><ul>${x.evidence.map(e=>`<li><a href="${esc(e.url)}">${esc(e.title)}</a> <span class="dim"><bdi>${esc(e.channel)}</bdi>، ${e.views.toLocaleString('en')} مشاهدة</span></li>`).join('')}${x.facts.map(f=>`<li><a href="${esc(f.url)}">${esc(f.title)}</a> <span class="dim">معلومة</span></li>`).join('')}</ul></section>`).join('')}</div>`}
};

const openIdea=x=>{const sec=(h,b)=>b?`<section><h3>${h}</h3>${b}</section>`:'';
 const free=slots().find(s=>s.idea===x.id);
 dlg.innerHTML=`<button class="bm close" data-close aria-label="سد">${ic('x')}</button><div class="art">${art(x)}</div><div class="in">
 <div><h2 id="dt">${esc(x.title)}</h2>${x.question?`<p class="lead" style="font-size:18px">${esc(x.question)}</p>`:''}</div>
 <div class="row"><button class="btn soft" data-save="${esc(x.id)}" aria-pressed="${st.saved.includes(x.id)}">${ic('mark')}<span>${st.saved.includes(x.id)?'محفوظة':'حفظ الفكرة'}</span></button><a class="btn soft" href="#plan">${ic('cal')}${free?`فالخطة: ${nice(free.date)}`:'حطها فالخطة'}</a>${x.mine?`<button class="btn soft" data-del="${esc(x.id)}">${ic('bin')}مسح</button>`:''}</div>
 ${x.next?`<div class="quote"><b>دير هادي اليوم:</b> ${esc(x.next)}</div>`:''}
 ${sec('علاش كتناسبك؟',x.why&&`<p>${esc(x.why)}</p>`)}
 ${sec('شنو الدليل على الطلب؟',x.evidence&&`<div class="stack" style="margin:0">${x.evidence.map(evid).join('')}</div>`)}
 ${sec('شنو باقي ما عارفينش؟',x.unknown&&`<p>${esc(x.unknown)}</p>`)}
 ${sec('معلومات تأكدنا من المصدر ديالها',x.facts&&`<ul>${x.facts.map(f=>`<li>${esc(f.fact)} <a href="${esc(f.url)}">${esc(f.title)}</a></li>`).join('')}</ul>`)}
 ${sec('اقتراحات ديال العنوان',x.titles&&`<ul>${x.titles.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`)}
 ${sec('باش تبدا الفيديو (مسودة، عاودها بهضرتك)',x.hook&&`<p>${esc(x.hook)}</p>`)}
 ${sec('الصورة المصغرة',x.thumb&&`<p>${esc(x.thumb)}</p>`)}
 ${sec('خطة التصوير',x.steps&&`<ol>${x.steps.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`)}
 ${sec('ملاحظات',x.note&&`<p style="white-space:pre-wrap">${esc(x.note)}</p>`)}</div>`;
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0};
const openNew=()=>{dlg.innerHTML=`<button class="bm close" data-close aria-label="سد">${ic('x')}</button><div class="in" style="padding-top:28px"><h2 id="dt">فكرة جديدة</h2><form id="nf"><label for="nt">العنوان ولا السؤال<input class="f" id="nt" required maxlength="120" placeholder="علاش..."></label><label for="nn">ملاحظات<textarea id="nn" placeholder="منين جاتك الفكرة؟ شكون تقدر تسول؟"></textarea></label><button class="btn">حفظ الفكرة</button></form></div>`;dlg.showModal();$('#nt').focus()};
let tt;const toast=s=>{const t=$('#toast');t.textContent=s;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2200)};

let page='home';
const render=()=>{(q?V.search:V[page])();
 $('#nav').innerHTML=NAV.map(n=>n?`<a href="#${n[0]}" ${n[0]===page&&!q?'aria-current="page"':''}>${ic(n[2])}${n[1]}${n[0]==='saved'&&st.saved.length+st.mine.length?`<small>${new Set([...st.saved,...st.mine.map(x=>x.id)]).size}</small>`:''}</a>`:'<div class="cut"></div>').join('')};
const route=()=>{const h=decodeURIComponent(location.hash.slice(1));
 if(h.startsWith('idea-')){const x=find(h.slice(5));render();if(x)openIdea(x);return}
 if(dlg.open)dlg.close();if(V[h]&&h!=='search'){page=h}else page='home';q='';$('#q').value='';render();scrollTo(0,0)};
addEventListener('hashchange',route);
dlg.addEventListener('close',()=>{if(location.hash.startsWith('#idea-')){history.replaceState(null,'','#'+page);render()}});
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
$('#add').onclick=openNew;
$('#q').oninput=e=>{q=e.target.value.trim();render()};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if('close'in d)dlg.close();
 if(d.save){const on=st.saved.includes(d.save);st.saved=on?st.saved.filter(i=>i!==d.save):[d.save,...st.saved];save();render();document.querySelectorAll('dialog [data-save]').forEach(n=>{n.setAttribute('aria-pressed',!on);n.querySelector('span').textContent=on?'حفظ الفكرة':'محفوظة'});if(!dlg.open)view.querySelector(`[data-save="${CSS.escape(d.save)}"]`)?.focus();toast(on?'حيدناها من أفكاري':'تحفظات فأفكاري')}
 if(d.filter){filter=d.filter;render();$(`[data-filter=${filter}]`).focus()}
 if(d.mon){month.setMonth(month.getMonth()+ +d.mon);render();$(`[data-mon="${d.mon}"]`).focus()}
 if(d.del){st.mine=st.mine.filter(x=>x.id!==d.del);st.saved=st.saved.filter(i=>i!==d.del);for(const k in st.plan)if(st.plan[k].idea===d.del)st.plan[k].idea='';save();dlg.close();render();toast('تمسحات')}
 if(b.id==='copy'){const s=slots().map(z=>`${nice(z.date)}: ${find(z.idea)?.title||'خاوية'} (${STATUS[z.status||0]})`).join('\n');navigator.clipboard.writeText(s).then(()=>toast('تنسخات الخطة'),()=>toast('ما قدرناش ننسخو'))}
});
document.addEventListener('change',e=>{const{slot,k}=e.target.dataset;if(!slot)return;st.plan[slot]={...st.plan[slot],[k]:e.target.value};save();if(k==='idea'||k==='status'){const id=e.target.id;render();document.getElementById(id)?.focus()}toast('تبدلات الخطة')});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id!=='nf')return;const t=$('#nt').value.trim();if(!t)return;st.mine=[{id:'my'+Date.now(),mine:true,title:t,question:'',kind:'فكرتي',time:'',tag:'near',note:$('#nn').value.trim()},...st.mine];save();dlg.close();location.hash='saved';page='saved';render();toast('تزادت الفكرة')});
fetch('data/ideas.json').then(r=>{if(!r.ok)throw r.status;return r.json()}).then(j=>{data=j;route()}).catch(()=>{view.innerHTML='<h1>شنو نصوّرو اليوم؟</h1><p class="lead">ما قدرناش نحملو الأفكار. عاود حل الصفحة.</p>'});
}
