const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
$('#theme').onclick=()=>{const flip=()=>{const d=document.documentElement.dataset;d.theme=d.theme==='dark'?'light':'dark';try{localStorage.theme=d.theme}catch(e){}};document.startViewTransition?document.startViewTransition(flip):flip()};
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const seen=new IntersectionObserver(list=>list.filter(x=>x.isIntersecting).forEach((x,i)=>{seen.unobserve(x.target);if(!still)x.target.animate([{opacity:0,transform:'translateY(40px) scale(.9)'},{opacity:1,transform:'none'}],{duration:700,delay:i*120,easing:'ease-out',fill:'backwards'})}));
const reveal=()=>document.querySelectorAll('section:not(.hero) h2,.tile,footer').forEach(el=>seen.observe(el));
const img=(f,alt)=>`<div class="shot">${f?`<img src="/${esc(f)}" alt="${esc(alt)}" loading="lazy">`:'Photo coming soon'}</div>`;
const shareBtn=path=>`<button type="button" class="btn" data-share="${esc(path)}">Share</button>`;
const maker=m=>`<article class="tile">${img(m.photo,m.title)}<h3>${esc(m.title)}</h3><p>Model by <b>${esc(m.creator)}</b>. Not our design; all credit to the creator.</p><a class="btn" href="${esc(m.link)}" target="_blank" rel="noopener">View on MakerWorld</a></article>`;
const productDetail=p=>`${img(p.photo,p.name)}<h2>${esc(p.name)}</h2><p>${esc(p.desc)}</p><ul><li>Price: ${esc(p.price||'coming soon')}</li><li>Colours: ${esc(p.colours||'to be confirmed')}</li><li>3D printed, in single colours or assembled from separate parts</li></ul><div class="dl"><a class="btn" href="mailto:alexprints3dworks@gmail.com?subject=${encodeURIComponent('About '+p.name)}">Ask about this</a>${shareBtn('/product/'+p.id)}</div>`;
function share(path){
  const url=location.origin+path.replace(/^\/project\//,'/'),d=document.body.appendChild(document.createElement('dialog'));d.className='share';
  d.innerHTML=`<h2>Share</h2><img src="/qr${esc(path)}" alt="QR code for this link"><input readonly value="${esc(url)}"><div class="dl"><button type="button" class="btn">Copy link</button>${navigator.share?'<button type="button" class="btn">Send…</button>':''}<a class="btn" href="/qr${esc(path)}" download="qr-code.svg">Save QR</a><button type="button">Close</button></div>`;
  const [copy,...rest]=d.querySelectorAll('button');
  copy.onclick=()=>navigator.clipboard.writeText(url).then(()=>copy.textContent='Copied',()=>d.querySelector('input').select());
  if(navigator.share)rest[0].onclick=()=>navigator.share({url}).catch(()=>{});
  rest.at(-1).onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();
}
const card=p=>`<article class="tile" data-product="${esc(p.id)}">${img(p.photo,p.name)}<h3>${esc(p.name)}</h3><p>${esc(p.desc)}</p><p><b>${esc(p.price||'Price coming soon')}</b><br>Colours: ${esc(p.colours||'to be confirmed')}</p><button type="button" class="btn">View details</button></article>`;
const products=new Map();
const downloads=p=>`<div class="dl"><a class="btn" href="/download/${p.slug}">Download STL</a><a class="btn" href="/download/${p.slug}?format=obj">Download OBJ</a>${shareBtn('/project/'+p.slug)}</div>`;
const project=p=>`<article class="tile" data-open="${p.slug}"><div class="shot" data-stl="/download/${p.slug}"><span>Tap to view</span></div><h3><a href="/${p.slug}">${esc(p.title)}</a></h3><p>${esc(p.desc)}</p>${downloads(p)}</article>`;
addEventListener('pointerover',e=>{const box=e.target.closest('[data-stl]');if(box&&!box.querySelector('canvas'))view(box,box.dataset.stl)});
const models=new Map();
const tick='<svg class="tick" viewBox="0 0 24 24" role="img" aria-label="Verified"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="m7 12.500 3.200 3.200L17 9" fill="none" stroke="var(--bg)" stroke-width="2.500"/></svg>';
const fullPage=p=>`<div class="single stage"><div class="shot" data-stl="/download/${p.slug}"><span>Loading preview…</span></div><div class="info">
<section class="tile"><h2>${esc(p.title)}</h2><p>${esc(p.desc)||'No description yet.'}</p><p class="by"><img src="/logo.png" alt=""><b>Alex</b>${tick}</p></section>
<section class="tile"><h3>Get this model</h3>${downloads(p)}</section>
<section class="tile"><h3>Details</h3><dl><dt>Size</dt><dd class="dims">Measuring…</dd><dt>File size</dt><dd>${p.size?(p.size/1048576).toFixed(2)+' MB':'Not recorded'}</dd><dt>Uploaded</dt><dd>${p.date?new Date(p.date).toLocaleDateString('en-GB'):'Not recorded'}</dd><dt>Formats</dt><dd>STL, OBJ</dd></dl></section>
${p.info?`<section class="tile"><h3>More info</h3><p style="white-space:pre-line">${esc(p.info)}</p></section>`:''}
<p><a href="/projects">← All models</a></p></div></div>`;
const detail=p=>`<div class="shot" data-stl="/download/${p.slug}"><span>Loading preview…</span></div><h2>${esc(p.title)}</h2><p>${esc(p.desc)}</p><p class="by"><img src="/logo.png" alt=""><b>Alex</b>${tick}</p><p>Uploaded ${p.date?new Date(p.date).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}):'date not recorded'}</p>${p.info?`<p style="white-space:pre-line">${esc(p.info)}</p>`:''}<p class="dims"></p><p>File size: ${p.size?(p.size/1048576).toFixed(2)+' MB':'not recorded'} · STL or OBJ · Drag the model to turn it 360°</p>${downloads(p)}`;
addEventListener('click',e=>{
  const s=e.target.closest('[data-share]');if(s){share(s.dataset.share);return}
  const full=$('#full');if(!full)return;
  if(e.target.closest('[data-close]')){full.close();return}
  const card=e.target.closest('[data-open],[data-product]');
  if(!card||e.target.closest('a.btn'))return;
  e.preventDefault();
  full.innerHTML='<button data-close>✕ Close</button>'+(card.dataset.open?detail(models.get(card.dataset.open)):productDetail(products.get(card.dataset.product)));
  full.onclose=()=>full.innerHTML='';
  full.showModal();
  const box=full.querySelector('[data-stl]');if(box)view(box,box.dataset.stl);
});
const grid=list=>`<div class="row models">${list.map(project).join('')}</div>`;
function library(el,all,full){
  all.forEach(p=>models.set(p.slug,p));
  el.innerHTML=`<h2>${full?'All models':'Models'}</h2><input type="search" placeholder="Search models…" aria-label="Search models"><div></div>`;
  const out=el.lastElementChild;
  const show=q=>{
    const found=[...all].reverse().filter(p=>`${p.title} ${p.desc}`.toLowerCase().includes(q.trim().toLowerCase()));
    if(!found.length)out.innerHTML=`<p>${q?'No models match that search.':'No models yet. Check back soon.'}</p>`;
    else if(q)out.innerHTML=grid(found);
    else if(!full)out.innerHTML='<h3>Recently uploaded</h3>'+grid(found.slice(0,4))+'<p><a href="/projects">Browse all models</a></p>';
    else out.innerHTML='<h3>Recently uploaded</h3>'+grid(found.slice(0,4))+'<h3>Everything</h3>'+grid(found);
  };
  const input=el.querySelector('input'),q=new URLSearchParams(location.search).get('q')||'';input.value=q;input.oninput=e=>show(e.target.value);show(q);
}
if($('#home')){
  // typing "admin" outside a form field opens the admin page
  let typed='';addEventListener('keydown',e=>{if(e.target.matches('input,textarea'))return;typed=(typed+e.key).slice(-5);if(typed==='admin')location='/admin'});
  fetch('/api/data').then(r=>r.json()).then(d=>{
    const path=location.pathname;
    d.products.forEach(p=>products.set(p.id,p));
    if(path==='/'){
      $('#makers').innerHTML=d.makerworld.map(maker).join('');
      $('#featured').innerHTML=d.products.filter(p=>p.featured).map(card).join('');
      $('#catalogue').innerHTML=d.products.map(card).join('');
      library($('#models'),d.projects);
      const show={...d.show},feat=d.products.some(p=>p.featured);
      const hide={featured:show.featured===false||!feat,products:show.products===false||!d.products.length,models:show.models===false,about:show.about===false,makerworld:show.makerworld===false||!d.makerworld.length};
      $('#featured').parentNode.hidden=hide.featured;
      for(const k of ['products','models','makerworld','about'])$('#'+k).hidden=hide[k];
      for(const k of ['products','makerworld','about'])$(`nav a[href="/#${k}"]`).hidden=hide[k];
      if(hide.products){const b=$('.hero .btn');b.href='#models';b.textContent='Browse models'}
      reveal();if(location.hash)$(location.hash)?.scrollIntoView();
      return;
    }
    $('#home').hidden=true;const lib=$('#library');lib.hidden=false;
    if(path==='/projects')library(lib,d.projects,true);
    else if(path==='/donation')tipPage(lib);
    else if(path==='/thank-you')thanks(lib);
    else if(path.startsWith('/product/')){const p=d.products.find(x=>path==='/product/'+x.id);lib.innerHTML=(p?`<div class="single">${productDetail(p)}</div>`:'<h2>Product not found</h2>')+'<p><a href="/#products">All products</a></p>';}
    else{
      const p=d.projects.find(x=>path==='/project/'+x.slug||path==='/'+x.slug);
      lib.innerHTML=p?fullPage(p):'<h2>Model not found</h2><p><a href="/projects">Browse all models</a></p>';
      document.body.classList.toggle('full3d',!!p);if(p)document.title=p.title+' · AlexPrints 3D';
      if(p)view(lib.querySelector('[data-stl]'),'/download/'+p.slug);
    }
    reveal();
  }).catch(()=>$('#catalogue').textContent='Couldn’t load products. Refresh to try again.');
}

// extra motion: headline words, scroll progress bar, card tilt
const title=$('h1');
if(title)title.innerHTML=title.textContent.split(' ').map((w,i)=>`<span style="--i:${i}">${esc(w)}</span>`).join(' ');
const bar=document.body.appendChild(Object.assign(document.createElement('div'),{id:'bar'}));
addEventListener('scroll',()=>bar.style.transform=`scaleX(${scrollY/(document.documentElement.scrollHeight-innerHeight||1)})`,{passive:true});
if(!still&&matchMedia('(hover:hover)').matches){
  const flat=el=>el&&(el.style.transform='');
  let last;
  addEventListener('pointermove',e=>{
    const c=e.target.closest('article.tile,a.tile');
    if(c!==last)flat(last);
    last=c;if(!c)return;
    const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
    c.style.transform=`perspective(700px) rotateX(${-y*4}deg) rotateY(${x*4}deg) translateY(-2px)`;
  });
}

// navbar search, effects switch, layered backdrop
const header=$('header'),find=$('.find input');
const size=()=>document.documentElement.style.setProperty('--top',header.offsetHeight+'px');
addEventListener('resize',size);size();
find.oninput=()=>{const box=$('#models input');if(!box||$('#models').hidden&&$('#library').hidden)return;const el=$('#library').hidden?box:$('#library input');el.value=find.value;el.dispatchEvent(new Event('input'));el.parentNode.scrollIntoView()};
$('.find').onsubmit=e=>{if($('#models input')&&!$('#models').hidden){e.preventDefault();find.oninput()}};
let effects=!still;try{if(localStorage.effects)effects=localStorage.effects==='on'}catch(e){}
const canvas=$('#slices'),film=$('.pin video'),still0=new Image();
let progress=0;
function peel(){
  if(!canvas)return;
  const r=$('.hero').getBoundingClientRect(),run=r.height-$('.pin').offsetHeight;
  progress=effects&&run>0?Math.min(1,Math.max(0,(header.offsetHeight-r.top)/run)):0;
  $('.copy').style.opacity=1-Math.min(1,progress*1.8);
}
// draws the video as thin layers that shrink to a line, top layer first
function paint(){
  requestAnimationFrame(paint);
  if(!effects||$('.hero').getBoundingClientRect().bottom<0)return;
  const src=film.readyState>1?film:still0,vw=src.videoWidth||src.naturalWidth,vh=src.videoHeight||src.naturalHeight;
  if(!vw)return;
  const d=Math.min(devicePixelRatio,1.5),W=Math.round(canvas.clientWidth*d),H=Math.round(canvas.clientHeight*d);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  const c=canvas.getContext('2d'),s=Math.max(W/vw,H/vh),sw=W/s,sh=H/s,sx=(vw-sw)/2,sy=(vh-sh)/2,N=48,h=H/N;
  c.clearRect(0,0,W,H);
  for(let i=0;i<N;i++){
    const g=Math.min(1,Math.max(0,(progress*1.7-i/N*.7)));
    if(g>=1)continue;
    const w=W*(1-g*g),t=Math.max(1,(h+1)*(1-Math.min(1,g*2.5)*.8)),x=(W-w)/2,y=i*h+(h+1-t)/2;
    c.drawImage(src,sx,sy+i*sh/N,sw,sh/N,x,y,w,t);
    c.fillStyle='#0006';c.fillRect(x,y,w,t);
  }
}
if(canvas){
  still0.src='/printer.jpg';film.muted=true;film.play().catch(()=>addEventListener('pointerdown',()=>film.play(),{once:true}));
  requestAnimationFrame(paint);
}
// loading screen: stays long enough to see the layers, never longer than 4s
const loading=$('#loading');
if(loading){
  const done=()=>setTimeout(()=>loading.classList.add('done'),Math.max(0,1300-performance.now()));
  if(!film||film.readyState>2)done();else film.addEventListener('canplay',done,{once:true});
  setTimeout(done,4000);
}
function apply(){document.documentElement.classList.toggle('noeffect',!effects);$('#fx').textContent='Effects: '+(effects?'on':'off');peel()}
$('#fx').onclick=()=>{effects=!effects;try{localStorage.effects=effects?'on':'off'}catch(e){}apply()};
addEventListener('scroll',peel,{passive:true});addEventListener('resize',peel);apply();
if(canvas){
  // model pictures that follow the mouse
  let shots=[],next=0,lx=0,ly=0;
  fetch('/api/data').then(r=>r.json()).then(async d=>{for(const m of d.projects.slice(-8)){try{shots.push(await view.snapshot('/download/'+m.slug))}catch(e){}}});
  const drop=e=>{
    if(!effects||!shots.length||e.target.closest('a,button')||Math.hypot(e.clientX-lx,e.clientY-ly)<190)return;
    lx=e.clientX;ly=e.clientY;
    const r=$('.pin').getBoundingClientRect(),img=new Image();
    img.src=shots[next++%shots.length];img.className='pop';img.alt='';
    img.style.left=e.clientX-r.left+'px';img.style.top=e.clientY-r.top+'px';
    img.onanimationend=()=>img.remove();$('.pin').append(img);
  };
  $('.pin').addEventListener('pointermove',drop);$('.pin').addEventListener('pointerdown',drop);
}

// phone sidebar: open, and close on a link, outside tap or Escape
const topbar=$('header'),menu=$('#menu');
const side=open=>{topbar.classList.toggle('open',open);menu.setAttribute('aria-expanded',open);menu.textContent=open?'✕':'☰'};
menu.onclick=()=>side(!topbar.classList.contains('open'));
addEventListener('click',e=>{if(e.target.closest('.menu a')||!e.target.closest('.menu,#menu'))side(false)});
addEventListener('keydown',e=>{if(e.key==='Escape')side(false)});

// tip page and thank-you page
function tipPage(el){
  el.innerHTML=`<form class="tip tile"><h2>Tip AlexPrints 3D</h2><p>Enjoyed the free models and videos? Leave a tip from £1 to £100.</p><p class="amount">£3</p><input type="range" name="amount" min="1" max="100" step="1" value="3" aria-label="Tip in pounds"><label class="check"><input type="checkbox" name="agree" required> I understand tips are non-refundable.</label><button class="btn">Pay with Stripe</button><p role="status"></p></form>`;
  const f=el.querySelector('form'),out=f.querySelector('[role=status]');
  f.amount.oninput=()=>f.querySelector('.amount').textContent='£'+f.amount.value;
  f.onsubmit=async e=>{e.preventDefault();out.textContent='Opening secure checkout…';
    try{const r=await fetch('/api/donate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({amount:+f.amount.value,agree:f.agree.checked})});
      if(!r.ok)throw Error(await r.text());location.href=(await r.json()).url}catch(err){out.textContent=err.message}};
}
async function thanks(el){
  el.innerHTML='<div class="tip"><h2>Checking your payment…</h2></div>';
  const id=new URLSearchParams(location.search).get('session_id')||'';
  const d=await fetch('/api/donation/'+encodeURIComponent(id)).then(r=>r.json()).catch(()=>({}));
  el.innerHTML=`<div class="tip">${d.paid?`<h2>Thank you!</h2><p>Your £${Number(d.amount).toFixed(2)} tip helps me keep making models and videos.</p>`:'<h2>Payment not confirmed</h2><p>If you were charged, email alexprints3dworks@gmail.com.</p>'}<p><a class="btn" href="/">Back to the site</a></p></div>`;
}
