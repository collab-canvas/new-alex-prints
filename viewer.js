// Small STL viewer: one WebGL canvas, moved to whichever preview is active
const view=(()=>{
  const cv=Object.assign(document.createElement('canvas'),{width:1280,height:960,className:'viewer'});
  const gl=cv.getContext('webgl'),cache=new Map();
  const opts={plate:false,grid:false,dice:true};
  let model,bed,tone,locs,dice,host,lines=0;
  function use(buf){gl.bindBuffer(gl.ARRAY_BUFFER,buf);locs.forEach((at,i)=>gl.vertexAttribPointer(at,3,gl.FLOAT,false,24,i*12))}
  // the print plate sits under the model's lowest point
  function makeBed(z,h){
    const v=[],p=(x,y,z)=>v.push(x,y,z,0,0,1),low=z-.012,top=z-.006;
    for(const [x,y] of [[-h,-h],[h,-h],[h,h],[-h,-h],[h,h],[-h,h]])p(x,y,low);
    for(let i=0;i<=10;i++){const t=-h+i*h/5;p(t,-h,top);p(t,h,top);p(-h,t,top);p(h,t,top)}
    lines=v.length/6-6;use(bed);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);use(model);
  }
  // faces of the dice: label, right, down and outward directions in model space
  const faces=[['Front',[1,0,0],[0,0,-1],[0,-1,0]],['Back',[-1,0,0],[0,0,-1],[0,1,0]],['Right',[0,1,0],[0,0,-1],[1,0,0]],['Left',[0,-1,0],[0,0,-1],[-1,0,0]],['Top',[1,0,0],[0,-1,0],[0,0,1]],['Base',[1,0,0],[0,1,0],[0,0,-1]]];
  function turnDice(){
    const c=Math.cos(a),s=Math.sin(a),C=Math.cos(b),S=Math.sin(b);
    const m=[[1,0,0],[0,1,0],[0,0,1]].map(([x,y,z])=>{const X=c*x-s*y,Y=s*x+c*y;return [X,-(z*C+Y*S),-(Y*C-z*S),0]});
    dice.style.transform=`matrix3d(${[...m.flat(),0,0,0,1]})`;
  }
  function tools(box){
    host=box;dice=box.querySelector('.dice');
    if(!dice){
      box.classList.add('studio');
      box.insertAdjacentHTML('beforeend',`<div class="dicebox" aria-hidden="true"><div class="dice">${faces.map(([t,r,d,n])=>`<b style="transform:matrix3d(${[...r,0,...d,0,...n,0,...n.map(x=>x*22),1]})">${t}</b>`).join('')}</div></div><div class="views">${[['grid','Back grid'],['plate','Print plate'],['dice','Dice']].map(([k,t])=>`<button type="button" data-view="${k}">${t}</button>`).join('')}</div>`);
      dice=box.querySelector('.dice');
      box.querySelector('.views').onclick=e=>{e.stopPropagation();const k=e.target.dataset.view;if(k){opts[k]=!opts[k];mark()}};
    }
    mark();
  }
  function mark(){
    host.classList.toggle('gridded',opts.grid);host.querySelector('.dicebox').hidden=!opts.dice;
    host.querySelectorAll('[data-view]').forEach(x=>x.setAttribute('aria-pressed',opts[x.dataset.view]));
  }
  let cur,n=0,a=.6,b=.56,spin=true,lx,ly,frame,want;
  if(gl){
    const prog=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,`attribute vec3 p,m;uniform float a,b,k;varying float l;
      vec3 turn(vec3 v){float c=cos(a),s=sin(a);v.xy=mat2(c,s,-s,c)*v.xy;return vec3(v.x,v.z*cos(b)+v.y*sin(b),v.y*cos(b)-v.z*sin(b));}
      void main(){vec3 q=turn(p);l=abs(dot(turn(m),normalize(vec3(.4,.6,-.7))));gl_Position=vec4(q.x*.75,q.y,q.z*.5,1);}`],
      [gl.FRAGMENT_SHADER,'precision mediump float;uniform float k;varying float l;void main(){gl_FragColor=vec4(vec3(k>0.?k:.22+.6*l),1);}']]){
      const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);gl.attachShader(prog,sh);
    }
    gl.linkProgram(prog);gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);
    model=gl.createBuffer();bed=gl.createBuffer();tone=gl.getUniformLocation(prog,'k');
    locs=['p','m'].map(k=>{const at=gl.getAttribLocation(prog,k);gl.enableVertexAttribArray(at);return at});use(model);
    var angle=gl.getUniformLocation(prog,'a'),pitch=gl.getUniformLocation(prog,'b');
  }
  function parse(buf){
    const d=new DataView(buf),v=[],count=buf.byteLength>84?d.getUint32(80,true):0;
    if(count&&84+count*50===buf.byteLength){for(let t=0;t<count;t++)for(let j=0;j<9;j++)v.push(d.getFloat32(96+t*50+j*4,true));}
    else for(const x of new TextDecoder().decode(buf).matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g))v.push(+x[1],+x[2],+x[3]);
    if(v.length<9)throw Error('empty');
    const lo=[1/0,1/0,1/0],hi=[-1/0,-1/0,-1/0];
    v.forEach((x,i)=>{lo[i%3]=Math.min(lo[i%3],x);hi[i%3]=Math.max(hi[i%3],x)});
    const s=1.6/Math.hypot(...hi.map((x,i)=>x-lo[i])),out=new Float32Array(v.length*2);
    for(let t=0;t+8<v.length;t+=9){
      const P=[0,3,6].map(o=>[0,1,2].map(k=>(v[t+o+k]-(lo[k]+hi[k])/2)*s));
      const [u,w]=[P[1],P[2]].map(q=>q.map((x,k)=>x-P[0][k]));
      const c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],len=Math.hypot(...c)||1;
      P.forEach((q,i)=>out.set([...q,...c.map(x=>x/len)],(t/3+i)*6));
    }
    out.dims=hi.map((x,i)=>+(x-lo[i]).toFixed(1));
    out.floor=(lo[2]-hi[2])/2*s;out.half=Math.min(.75,Math.max(.35,Math.max(hi[0]-lo[0],hi[1]-lo[1])*s*.65));
    return out;
  }
  function draw(){
    if(!cv.isConnected)return;
    if(spin)a+=.008;gl.uniform1f(angle,a);gl.uniform1f(pitch,b);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1f(tone,0);gl.drawArrays(gl.TRIANGLES,0,n);
    if(opts.plate&&dice){use(bed);gl.uniform1f(tone,.3);gl.drawArrays(gl.TRIANGLES,0,6);gl.uniform1f(tone,.62);gl.drawArrays(gl.LINES,6,lines);use(model)}
    if(dice)turnDice();
    frame=requestAnimationFrame(draw);
  }
  cv.onpointerdown=e=>{spin=false;lx=e.clientX;ly=e.clientY;cv.setPointerCapture(e.pointerId)};
  cv.onpointermove=e=>{if(!cv.hasPointerCapture(e.pointerId))return;a+=(e.clientX-lx)*.012;b+=(e.clientY-ly)*.012;lx=e.clientX;ly=e.clientY};
  const load=url=>{if(!cache.has(url))cache.set(url,fetch(url).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()}).then(parse));return cache.get(url)};
  // still picture of a model, for the backdrop
  async function snapshot(url){
    const data=await load(url);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.uniform1f(angle,.6);gl.uniform1f(pitch,.56);gl.uniform1f(tone,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,data.length/6);
    const img=cv.toDataURL();
    if(cur)gl.bufferData(gl.ARRAY_BUFFER,cur,gl.STATIC_DRAW);
    return img;
  }
  const show=async(box,url)=>{
    const label=box.querySelector('span');
    if(!gl){label.textContent='3D preview not supported';return}
    want=url;cancelAnimationFrame(frame);cv.remove();label.innerHTML='<div class="layers small" role="img" aria-label="Loading"><i style="--n:0;--w:100%"></i><i style="--n:1;--w:82%"></i><i style="--n:2;--w:64%"></i><i style="--n:3;--w:46%"></i><i style="--n:4;--w:28%"></i></div>';
    try{
      const data=await load(url);
      if(want!==url)return;
      cur=data;gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);n=data.length/6;
      label.textContent='';spin=true;b=.56;box.append(cv);
      dice=null;if(box.closest('#full,.single')){makeBed(data.floor,data.half);tools(box)}
      const info=box.closest('#full,.single')?.querySelector('.dims');if(info)info.textContent=(info.tagName==='DD'?'':'Size: ')+data.dims.join(' × ')+' mm'+(info.tagName==='DD'?'':' (if the STL was saved in millimetres)');draw();
    }catch(e){cache.delete(url);label.textContent='Preview unavailable'}
  };
  show.snapshot=snapshot;return show;
})();
