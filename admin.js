const q=x=>document.querySelector(x),F=id=>q('#'+id).elements;
let pass='',db;
const say=t=>{q('#msg').textContent=t;scrollTo(0,0)};
async function api(url,method='GET',body,type){
  const r=await fetch(url,{method,body,headers:{...(pass&&{'x-password':pass}),...(type&&{'Content-Type':type})}});
  if(!r.ok)throw Error(r.status===413?'File is over 25 MB.':await r.text());
  return r;
}
const row=(title,sub,buttons)=>`<li><span><b>${esc(title)}</b><br><small>${esc(sub)}</small></span><span>${buttons}</span></li>`;
const mb=n=>(n/1048576).toFixed(2)+' MB';
const when=t=>t?new Date(t).toLocaleDateString('en-GB'):'';
function fill(){
  const opts=(el,list)=>{el.innerHTML='';for(const [v,t] of list)el.add(new Option(t,v))};
  const ps=db.products.map(p=>[p.id,p.name]),models=[...db.projects].reverse();
  opts(F('product').id,[['','New product'],...ps]);
  opts(F('photo').target,[...ps]);
  F('product').price.value='Price coming soon';
  q('#stats').innerHTML=[['Models',models.length],['Products',db.products.length],['Featured',db.products.filter(p=>p.featured).length],['STL storage',mb(models.reduce((n,p)=>n+(p.size||0),0))]].map(([t,n])=>`<div class="tile"><b>${n}</b>${t}</div>`).join('');
  q('#storage').textContent=db.persistent?'● Connected to GitHub. Files stay until you delete them.':'○ Not connected. Add GITHUB_TOKEN and GITHUB_REPO in Render.';
  const info=p=>[p.size&&mb(p.size),when(p.date)].filter(Boolean).join(' · ');
  q('#latest').innerHTML=models.slice(0,4).map(p=>row(p.title,info(p),`<a href="/project/${p.slug}">View</a>`)).join('')||'<li>Nothing uploaded yet.</li>';
  q('#list').innerHTML=models.map(p=>row(p.title,info(p),`<a href="/project/${p.slug}">View</a> <button data-share="/project/${p.slug}">Share</button> <button data-del="/api/project/${p.slug}">Delete</button>`)).join('')||'<li>Nothing uploaded yet.</li>';
  q('#plist').innerHTML=db.products.map(p=>row(p.name,`${p.price}${p.featured?' · ★ Featured':''}${p.photo?'':' · no photo'}`,`<button data-share="/product/${p.id}">Share</button> <button data-feat="${p.id}">${p.featured?'Unfeature':'Feature'}</button> <button data-edit="${p.id}">Edit</button> <button data-del="/api/product/${p.id}">Delete</button>`)).join('')||'<li>No products. Add one with the form.</li>';
  q('#mlist').innerHTML=(db.makerworld||[]).map(m=>row(m.title,'by '+m.creator,`<button data-del="/api/maker/${m.id}">Delete</button>`)).join('')||'<li>Nothing added yet.</li>';
  for(const k of ['featured','products','models','makerworld','about'])F('site')[k].checked=db.show?.[k]!==false;
}
async function enter(){
  await api('/api/check');db=await(await fetch('/api/data')).json();fill();q('#login').hidden=true;q('#panel').hidden=false;q('#logout').hidden=false;
  say(db.persistent?'Logged in.':'Logged in. Warning: GitHub storage is not set up, so uploads will be lost when Render restarts.');
}
q('#login').onsubmit=e=>{e.preventDefault();pass=F('login').password.value;enter().catch(err=>say(err.message))};
q('#logout').onclick=async()=>{await fetch('/api/logout',{method:'POST'});location.reload()};
enter().catch(()=>{});
async function send(form,url,method,body,type){
  const b=[...form.querySelectorAll('button')];b.forEach(x=>x.disabled=true);say('Saving…');
  try{db={...db,...await(await api(url,method,body,type)).json()};form.reset?.();fill();say('Saved.');b.forEach(x=>x.disabled=false);return true}catch(e){say(e.message)}
  b.forEach(x=>x.disabled=false);
}
q('#product').onsubmit=e=>{e.preventDefault();const f=e.target.elements;send(e.target,'/api/product','POST',JSON.stringify({id:f.id.value,name:f.name.value,desc:f.desc.value,price:f.price.value,colours:f.colours.value,featured:f.featured.checked}),'application/json')};
for(const id of ['photo','stl','maker'])q('#'+id).onsubmit=async e=>{e.preventDefault();const data=new FormData(e.target),file=data.get('f');data.delete('f');const p=new URLSearchParams(data);p.set('file',file.name);p.set('kind',id);if(await send(e.target,'/api/upload?'+p,'POST',file,'application/octet-stream')&&id==='stl')share('/project/'+db.projects.at(-1).slug)};
const json=(form,url,data)=>send(form,url,'POST',JSON.stringify(data),'application/json');
const sure=b=>{if(b.dataset.sure)return true;b.dataset.sure=1;b.textContent='Confirm';return false};
function edit(id){const p=db.products.find(x=>x.id===id)||{price:'Price coming soon'},f=F('product');f.id.value=id;for(const k of ['name','desc','price','colours'])f[k].value=p[k]||'';f.featured.checked=!!p.featured}
F('product').id.onchange=e=>edit(e.target.value);
q('#panel').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.del&&sure(b))send(b.parentNode,d.del,'DELETE');
  if(d.edit){edit(d.edit);q('#product').scrollIntoView()}
  if(d.feat){const p=db.products.find(x=>x.id===d.feat);json(b.parentNode,'/api/product',{...p,featured:!p.featured})}
  if(b.id==='clear'&&sure(b)){json(b.parentNode,'/api/settings',{clearProducts:true});delete d.sure;b.textContent='Delete all products'}
  if(d.tab)tab(d.tab);
});
q('#site').onsubmit=e=>{e.preventDefault();const f=e.target.elements;const show=Object.fromEntries(['featured','products','models','makerworld','about'].map(k=>[k,f[k].checked]));send({querySelectorAll:()=>e.target.querySelectorAll('button')},'/api/settings','POST',JSON.stringify({show}),'application/json')};
F('stl').f.onchange=e=>{const f=e.target.files[0];if(f)view(q('#pre'),URL.createObjectURL(f))};
function tab(t){document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('btn',x.dataset.tab===t));document.querySelectorAll('[data-page]').forEach(x=>x.hidden=x.dataset.page!==t)}
tab('home');
