const express=require('express'),fs=require('fs'),path=require('path'),crypto=require('crypto'),QR=require('qrcode');
const {ADMIN_PASSWORD:PASS,GITHUB_TOKEN:TOKEN,GITHUB_REPO:REPO,GITHUB_BRANCH:BRANCH='data',PORT=3000}=process.env;
const app=express(),at=f=>path.join(__dirname,f);
app.set('trust proxy',1);
const gh=(f,o={})=>fetch(`https://api.github.com/repos/${REPO}/contents/${f}${o.method?'':'?ref='+BRANCH}`,{...o,headers:{Authorization:'Bearer '+TOKEN,Accept:o.raw?'application/vnd.github.raw':o.object?'application/vnd.github.object':'application/vnd.github+json'}});
async function load(f){
  if(fs.existsSync(at(f)))return true;
  if(!TOKEN||!REPO)return false;
  const r=await gh(f,{raw:true});
  if(r.status===404)return false;
  if(!r.ok)throw Error('GitHub read failed: '+r.status);
  fs.writeFileSync(at(f),Buffer.from(await r.arrayBuffer()));return true;
}
async function save(f,buf){
  if(TOKEN&&REPO){
    const old=await gh(f);
    const sha=old.ok?(await old.json()).sha:undefined;
    const r=await gh(f,{method:'PUT',body:JSON.stringify({message:'Upload '+f,branch:BRANCH,sha,content:buf.toString('base64')})});
    if(!r.ok)throw Error('GitHub save failed: '+r.status);
  }
  fs.writeFileSync(at(f),buf);
}
async function setup(){
  if(!TOKEN||!REPO)return;
  const api=(p,o={})=>fetch(`https://api.github.com/repos/${REPO}${p}`,{...o,headers:{Authorization:'Bearer '+TOKEN}});
  const json=async p=>{const r=await api(p);if(!r.ok)throw Error('GitHub setup failed: '+r.status);return r.json()};
  const r=await api('/git/ref/heads/'+BRANCH);
  if(r.ok)return;
  if(r.status!==404)throw Error('GitHub setup failed: '+r.status);
  const base=(await json('')).default_branch,sha=(await json('/git/ref/heads/'+base)).object.sha;
  const made=await api('/git/refs',{method:'POST',body:JSON.stringify({ref:'refs/heads/'+BRANCH,sha})});
  if(!made.ok)throw Error('Could not create the storage branch: '+made.status);
}
async function remove(f){
  try{
    if(TOKEN&&REPO){
      const old=await gh(f,{object:true});
      if(old.ok)await gh(f,{method:'DELETE',body:JSON.stringify({message:'Delete '+f,branch:BRANCH,sha:(await old.json()).sha})});
    }
    fs.rmSync(at(f),{force:true});
  }catch(e){console.error(e)}
}
let db;
const persist=()=>save('db.json',Buffer.from(JSON.stringify(db)));
const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50)||'item';
const hash=s=>crypto.createHash('sha256').update(String(s)).digest();
// remembered login: the cookie holds only an expiry date signed with the password, never the password itself
const WEEK=6048e5,sign=t=>crypto.createHmac('sha256',PASS).update(t).digest('hex');
function remembered(req){
  const m=/(?:^|; )admin=(\d+)\.([a-f0-9]{64})/.exec(req.headers.cookie||'');
  return !!m&&+m[1]>Date.now()&&crypto.timingSafeEqual(Buffer.from(m[2]),Buffer.from(sign(m[1])));
}
const cookie=(req,res,value,age)=>res.set('Set-Cookie',`admin=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${age}${req.secure?'; Secure':''}`);
let fails=0;setInterval(()=>fails=0,6e5).unref();
function auth(req,res,next){
  if(!PASS)return res.status(503).send('Set ADMIN_PASSWORD in Render first.');
  if(remembered(req))return next();
  if(fails>20)return res.status(429).send('Too many attempts. Wait 10 minutes.');
  if(!crypto.timingSafeEqual(hash(req.get('x-password')),hash(PASS))){fails++;return res.status(401).send('Wrong password.');}
  next();
}
let queue=Promise.resolve();
const write=fn=>(req,res)=>{queue=queue.then(async()=>{const before=JSON.stringify(db);try{await fn(req);await persist();res.json(db)}catch(e){db=JSON.parse(before);res.status(400).send(e.message)}})};
app.get('/api/data',(q,res)=>res.json({...db,persistent:!!(TOKEN&&REPO)}));
app.get('/api/check',auth,(req,res)=>{
  if(req.get('x-password')){const t=String(Date.now()+WEEK);cookie(req,res,t+'.'+sign(t),WEEK/1000);}
  res.send('ok');
});
app.post('/api/logout',(req,res)=>{cookie(req,res,'',0);res.send('ok')});
app.post('/api/product',auth,express.json(),write(({body:b})=>{
  if(!b.name)throw Error('Add a product name.');
  let p=db.products.find(x=>x.id===b.id);
  if(!p)db.products.push(p={id:slug(b.name)+'-'+Date.now().toString(36),photo:''});
  for(const k of ['name','desc','price','colours','featured'])p[k]=b[k];
}));
app.post('/api/upload',auth,express.raw({type:'*/*',limit:'25mb'}),write(async({query:q,body})=>{
  if(process.env.RENDER&&!(TOKEN&&REPO))throw Error('Not saved: add GITHUB_TOKEN and GITHUB_REPO in Render so files survive restarts.');
  if(!Buffer.isBuffer(body)||!body.length)throw Error('Choose a file.');
  const ext=path.extname(String(q.file)).toLowerCase(),stl=q.kind==='stl';
  if(!(stl?['.stl']:['.jpg','.jpeg','.png','.webp']).includes(ext))throw Error(stl?'Choose an .stl file.':'Choose a JPG, PNG or WebP.');
  const file='u-'+Date.now()+ext;
  const product=db.products.find(x=>x.id===q.target);
  const maker=q.kind==='maker';
  if(maker&&!(q.title&&q.creator&&/^https:\/\/(www\.)?makerworld\.com\//.test(q.link)))throw Error('Add a title, the creator and a https://makerworld.com/ link.');
  if(!stl&&!maker&&q.target!=='hero'&&!product)throw Error('Choose where the photo goes.');
  if(stl&&!q.title)throw Error('Add a title.');
  await save(file,body);
  if(stl){const taken=['admin','projects','donation','thank-you','project','product','api','download','qr'];
    let s=slug(q.title),n=2;while(taken.includes(s)||db.projects.some(p=>p.slug===s))s=slug(q.title)+'-'+n++;
    db.projects.push({slug:s,title:String(q.title),desc:String(q.desc||''),info:String(q.info||''),file,size:body.length,date:Date.now()});}
  else if(maker)db.makerworld.push({id:file.slice(0,-ext.length),title:String(q.title),creator:String(q.creator),link:String(q.link),photo:file});
  else if(product)product.photo=file;else db.hero=file;
}));
app.post('/api/settings',auth,express.json(),write(({body:b})=>{
  if(b.clearProducts)db.products=[];
  if(b.show)db.show=Object.fromEntries(['featured','products','models','makerworld','about'].map(k=>[k,!!b.show[k]]));
}));
app.delete('/api/:type/:id',auth,write(async({params:{type,id}})=>{
  if(type==='product'){db.products=db.products.filter(p=>p.id!==id);return;}
  if(type==='maker'){const m=db.makerworld.find(x=>x.id===id);db.makerworld=db.makerworld.filter(x=>x!==m);if(m){await persist();await remove(m.photo);}return;}
  const gone=db.projects.find(p=>p.slug===id);
  db.projects=db.projects.filter(p=>p.slug!==id);
  if(gone){await persist();await remove(gone.file);}
}));
// Makes an OBJ from an STL (binary or text), sharing identical corner points
function toObj(buf){
  const v=[],f=[],seen=new Map(),face=[];
  const point=(x,y,z)=>{
    const line=`v ${+x.toPrecision(9)} ${+y.toPrecision(9)} ${+z.toPrecision(9)}`;
    let i=seen.get(line);
    if(!i){v.push(line);seen.set(line,i=v.length)}
    face.push(i);
    if(face.length===3){if(new Set(face).size===3)f.push('f '+face.join(' '));face.length=0}
  };
  const count=buf.length>=84?buf.readUInt32LE(80):0,end=84+count*50;
  if(count&&(buf.length===end||buf.length>end&&buf.toString('latin1',0,5)!=='solid')){
    for(let t=0;t<count;t++)for(let j=0;j<3;j++){const o=96+t*50+j*12;point(buf.readFloatLE(o),buf.readFloatLE(o+4),buf.readFloatLE(o+8));}
  }else for(const m of buf.toString().matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g))point(+m[1],+m[2],+m[3]);
  if(!f.length)throw Error('No triangles found in the STL.');
  return v.join('\n')+'\n'+f.join('\n')+'\n';
}
// tips through Stripe Checkout; card details never touch this server
const {STRIPE_SECRET_KEY:SK,STRIPE_WEBHOOK_SECRET:WH}=process.env;
async function stripe(url,body){
  const r=await fetch('https://api.stripe.com/v1/'+url,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+SK},body:body&&new URLSearchParams(body)});
  const d=await r.json();if(!r.ok)throw Error(d.error?.message);return d;
}
app.post('/api/donate',express.json(),async(req,res)=>{
  const {amount,agree}=req.body||{};
  if(!SK)return res.status(503).send('Tips are not set up yet.');
  if(!Number.isInteger(amount)||amount<1||amount>100||agree!==true)return res.status(400).send('Choose £1 to £100 and tick the box.');
  const site=`${req.protocol}://${req.get('host')}`;
  try{
    const s=await stripe('checkout/sessions',{mode:'payment',success_url:site+'/thank-you?session_id={CHECKOUT_SESSION_ID}',cancel_url:site+'/donation',
      'line_items[0][quantity]':1,'line_items[0][price_data][currency]':'gbp','line_items[0][price_data][unit_amount]':amount*100,
      'line_items[0][price_data][product_data][name]':'Tip for AlexPrints 3D free models and videos','custom_text[submit][message]':'Tips are non-refundable.'});
    res.json({url:s.url});
  }catch(e){console.error('Stripe:',e.message);res.status(502).send('Payment could not start. Try again later.')}
});
app.get('/api/donation/:id',async(req,res)=>{
  if(!SK||!/^cs_\w+$/.test(req.params.id))return res.json({paid:false});
  try{const s=await stripe('checkout/sessions/'+req.params.id);res.json({paid:s.payment_status==='paid',amount:s.amount_total/100})}catch(e){res.json({paid:false})}
});
app.post('/api/stripe-webhook',express.raw({type:'application/json',limit:'1mb'}),(req,res)=>{
  const parts=String(req.get('stripe-signature')||'').split(',').map(x=>x.split('='));
  const t=parts.find(x=>x[0]==='t')?.[1];
  if(!WH||!t||!Buffer.isBuffer(req.body)||Math.abs(Date.now()/1000-t)>300)return res.sendStatus(400);
  const want=Buffer.from(crypto.createHmac('sha256',WH).update(t+'.').update(req.body).digest('hex'));
  if(!parts.some(([k,v])=>k==='v1'&&v&&v.length===want.length&&crypto.timingSafeEqual(Buffer.from(v),want)))return res.sendStatus(400);
  const event=JSON.parse(req.body),s=event.data?.object;
  if(event.type==='checkout.session.completed'&&s.payment_status==='paid')console.log(`Tip received: £${(s.amount_total/100).toFixed(2)} (${s.id})`);
  res.sendStatus(200);
});
app.get('/qr/:type/:id',async(req,res)=>{
  const {type,id}=req.params;
  if(!(type==='project'?db.projects.some(p=>p.slug===id):type==='product'&&db.products.some(p=>p.id===id)))return res.sendStatus(404);
  // high error correction lets the code still scan with the logo covering its middle
  const svg=await QR.toString(`${req.protocol}://${req.get('host')}/${type==='project'?id:type+'/'+id}`,{type:'svg',margin:2,width:600,errorCorrectionLevel:'H'});
  const n=+svg.match(/viewBox="0 0 (\d+)/)[1],w=n*.22,x=(n-w)/2;
  const logo=fs.readFileSync(at('qrlogo.png')).toString('base64');
  res.type('svg').send(svg.replace('</svg>',`<rect x="${x-.7}" y="${x-.7}" width="${w+1.4}" height="${w+1.4}" fill="#fff"/><image x="${x}" y="${x}" width="${w}" height="${w}" href="data:image/png;base64,${logo}" shape-rendering="auto"/></svg>`));
});
app.get('/download/:slug',async(req,res)=>{
  const p=db.projects.find(x=>x.slug===req.params.slug);
  try{if(p&&await load(p.file)){
    if(req.query.format!=='obj')return res.download(at(p.file),p.slug+'.stl');
    return res.attachment(p.slug+'.obj').type('text/plain').send(toObj(fs.readFileSync(at(p.file))));
  }}catch(e){console.error(e)}
  res.status(404).send('File not found.');
});
app.get(/^\/(u-\d+\.(jpe?g|png|webp))$/,async(req,res)=>{
  try{if(await load(req.params[0]))return res.sendFile(at(req.params[0]));}catch(e){console.error(e)}
  res.sendStatus(404);
});
// Only these files are public
for(const f of ['style.css','app.js','admin.js','viewer.js','logo.png','printer.mp4','printer.jpg','gmail.png','tiktok.png'])app.get('/'+f,(q,res)=>res.sendFile(at(f)));
app.get(['/','/projects','/project/:slug','/product/:id','/donation','/thank-you'],(q,res)=>res.sendFile(at('index.html')));
app.get('/admin',(q,res)=>res.set('X-Robots-Tag','noindex').sendFile(at('admin.html')));
// direct model links such as /cylinder (kept last so real pages win)
app.get('/:slug',(req,res,next)=>db.projects.some(p=>p.slug===req.params.slug)?res.sendFile(at('index.html')):next());
(async()=>{
  await setup();
  db=await load('db.json')?JSON.parse(fs.readFileSync(at('db.json'))):{hero:'',projects:[],products:JSON.parse(fs.readFileSync(at('products.json')))};
  db.makerworld=db.makerworld||[];
  app.listen(PORT,()=>console.log('Running on '+PORT));
})().catch(e=>{console.error(e);process.exit(1)});
