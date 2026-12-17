// 🚀 «코드로 이렇게까지» 극단 견본 5개 — 2026-11-09 대표 [코드 애니 극단 견본 결정] D1~D5 전부 적용
// 그림·영상 파일 없이 코드로 실시간 계산. 보이는 견본만 돌림. 3D(②)는 «켜기»를 눌러야 도구를 불러옴.
(()=>{
const $=id=>document.getElementById('x'+id);
const FONT=getComputedStyle(document.body).fontFamily||'sans-serif';
const DPR=Math.min(2,window.devicePixelRatio||1);
const demos={};
function fit(cv,w,h){cv.width=Math.round(w*DPR);cv.height=Math.round(h*DPR);}

/* ① 셰이더 */
(function(){
 const cv=$('c1'); const gl=cv.getContext('webgl',{antialias:false});
 if(!gl){$('m1').style.display='flex';return;}
 const VS='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
 const FS=`precision mediump float;
uniform vec2 R;uniform float T;uniform float N;uniform float RN;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p*=2.;a*=.5;}return v;}
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;
 vec3 dusk=mix(vec3(.98,.56,.36),vec3(.36,.25,.55),smoothstep(-.1,.45,uv.y));
 vec3 night=mix(vec3(.10,.11,.27),vec3(.02,.03,.09),smoothstep(-.1,.45,uv.y));
 vec3 col=mix(dusk,night,N);
 vec2 sg=floor(uv*60.);float sh=h1(sg);vec2 sf=fract(uv*60.)-.5;
 col+=step(.985,sh)*smoothstep(.13,0.,length(sf))*(.55+.45*sin(T*3.+sh*40.))*N*smoothstep(-.05,.2,uv.y);
 vec2 mp=uv-vec2(.55,.3);float md=length(mp);
 col=mix(col,vec3(1.,.95,.8)*(.55+.45*N),smoothstep(.08,.075,md));
 col+=vec3(.6,.6,.85)*.22*exp(-md*7.)*N;
 float bx=floor((uv.x+2.)*7.);float bh=.03+.27*h1(vec2(bx,3.));float bt=-.1+bh;
 if(uv.y<bt){col=mix(vec3(.30,.20,.32),vec3(.05,.06,.12),N);
  vec2 q=vec2((uv.x+2.)*28.,uv.y*28.);vec2 w=fract(q);vec2 wi=floor(q);
  float lit=step(.55,h1(wi+bx))*step(.25,w.x)*step(w.x,.75)*step(.3,w.y)*step(w.y,.75)*step(uv.y,bt-.025);
  col+=lit*vec3(1.,.78,.4)*(.8+.2*sin(T*(1.+h1(wi)*3.)+h1(wi)*9.))*(.25+.75*N);}
 if(uv.y<-.3){col=mix(vec3(.20,.17,.19),vec3(.045,.045,.065),N);
  col+=.12*step(.47,fract(uv.x*3.))*step(fract(uv.x*3.),.53)*step(-.42,uv.y)*step(uv.y,-.405);
  if(RN>.5)col+=vec3(.25,.3,.4)*.18*fbm(vec2(uv.x*30.,uv.y*4.+T))*N;}
 col=mix(col,vec3(.07),step(abs(uv.x-.32),.006)*step(uv.y,.12)*step(-.45,uv.y));
 col+=vec3(1.,.85,.5)*exp(-length(uv-vec2(.32,.12))*14.)*(.3+N)*1.1;
 col+=vec3(1.,.8,.45)*smoothstep(.06,0.,abs(uv.x-.32)-(.12-uv.y)*.5)*step(uv.y,.12)*step(-.5,uv.y)*.13*N;
 float stall=box(uv-vec2(-.18,-.25),vec2(.22,.09));
 if(stall<0.){col=vec3(.95,.55,.22)*(.55+.55*N);
  float ln=step(.5,fract((uv.y+.25)*40.))*.06;col-=ln;}
 col+=vec3(1.,.6,.25)*exp(-max(stall,0.)*16.)*.38*N;
 float awn=box(uv-vec2(-.18,-.125),vec2(.25,.04));
 if(awn<0.){float st=step(.5,fract((uv.x+.5)*14.));col=mix(vec3(.85,.16,.15),vec3(.98,.95,.9),st)*(.6+.45*N);}
 if(box(uv-vec2(-.2,-.18),vec2(.06,.022))<0.)col=vec3(.13);
 float sx=uv.x+.2;float sy=uv.y+.16;
 float stm=fbm(vec2(sx*9.,sy*5.-T*.9))*smoothstep(.09,0.,abs(sx+.025*sin(sy*12.-T*2.)))*smoothstep(0.,.05,sy)*smoothstep(.38,.05,sy);
 col+=vec3(.92)*stm*.6;
 if(RN>.5){vec2 rp=vec2(uv.x*70.+uv.y*7.,uv.y*5.+T*8.);float r=step(.9,h1(floor(rp)))*smoothstep(0.,.8,fract(rp.y))*step(fract(rp.x),.1);col=col*.9+r*.28;}
 col*=1.-.32*dot(uv*.8,uv*.8);
 gl_FragColor=vec4(col,1.);
}`;
 function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;}
 const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const lp=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
 const U={R:gl.getUniformLocation(pr,'R'),T:gl.getUniformLocation(pr,'T'),N:gl.getUniformLocation(pr,'N'),RN:gl.getUniformLocation(pr,'RN')};
 let rain=0;$('rain1').onclick=e=>{rain=1-rain;e.currentTarget.classList.toggle('on',!!rain);};
 const lines=FS.split('\n').length;
 $('h1').textContent=`그림 파일 0개 · 수식 코드 ${lines}줄`;
 demos.shader={frame(t){const r=cv.getBoundingClientRect();const w=Math.round(r.width*DPR*.75),h=Math.round(r.height*DPR*.75);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
  gl.viewport(0,0,w,h);gl.uniform2f(U.R,w,h);gl.uniform1f(U.T,t);gl.uniform1f(U.N,$('k1').value/100);gl.uniform1f(U.RN,rain);gl.drawArrays(gl.TRIANGLES,0,3);}, ok:true};
})();

/* ② 3D 운전 — 누르면 그때 3D 도구(약 600KB)를 불러옴 */
function initDrive(){
 const cv=$('c2');
 if(!window.THREE){$('m2').style.display='flex';return;}
 const T3=THREE;
 let renderer;try{renderer=new T3.WebGLRenderer({canvas:cv,antialias:true});}catch(e){$('m2').textContent='이 기기에서는 3D(WebGL)가 꺼져 있어요.';$('m2').style.display='flex';return;}
 renderer.setPixelRatio(DPR);
 const scene=new T3.Scene();const sky=0x0b1026;scene.background=new T3.Color(sky);scene.fog=new T3.Fog(sky,18,70);
 const cam=new T3.PerspectiveCamera(60,16/9,.1,200);
 scene.add(new T3.HemisphereLight(0x8899ff,0x221111,.55));
 const moon=new T3.DirectionalLight(0xaabbff,.35);moon.position.set(-10,20,5);scene.add(moon);
 const ground=new T3.Mesh(new T3.PlaneGeometry(200,220),new T3.MeshStandardMaterial({color:0x1b1b22,roughness:1}));ground.rotation.x=-Math.PI/2;scene.add(ground);
 const road=new T3.Mesh(new T3.PlaneGeometry(9,220),new T3.MeshStandardMaterial({color:0x2a2a31,roughness:.9}));road.rotation.x=-Math.PI/2;road.position.y=.01;scene.add(road);
 const stripeM=new T3.MeshBasicMaterial({color:0xd9c27a});
 for(let z=-100;z<100;z+=5){const s=new T3.Mesh(new T3.BoxGeometry(.18,.02,2),stripeM);s.position.set(0,.02,z);scene.add(s);}
 // 창문 질감
 const wc=document.createElement('canvas');wc.width=64;wc.height=128;const wx=wc.getContext('2d');
 wx.fillStyle='#1a1726';wx.fillRect(0,0,64,128);
 let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
 for(let y=6;y<124;y+=12)for(let x=5;x<60;x+=14){if(rnd()>.45){wx.fillStyle=rnd()>.5?'#ffcf7a':'#ffe9b0';wx.fillRect(x,y,8,7);}}
 const wt=new T3.CanvasTexture(wc);
 const bm=new T3.MeshStandardMaterial({color:0x2a2536,map:wt,emissive:0xffffff,emissiveMap:wt,emissiveIntensity:.85,roughness:.8});
 for(let z=-96;z<100;z+=7){for(const side of[-1,1]){const w=4+rnd()*3,h=5+rnd()*12,d=5+rnd()*1.5;const b=new T3.Mesh(new T3.BoxGeometry(w,h,d),bm);b.position.set(side*(7.5+w/2+rnd()*1.5),h/2,z);scene.add(b);}}
 const poleM=new T3.MeshStandardMaterial({color:0x333333});const bulbM=new T3.MeshBasicMaterial({color:0xffdd99});
 let nl=0;for(let z=-90;z<100;z+=14){const side=(nl%2?1:-1);const p=new T3.Mesh(new T3.CylinderGeometry(.08,.1,4.5),poleM);p.position.set(side*6.4,2.25,z);scene.add(p);
  const bulb=new T3.Mesh(new T3.SphereGeometry(.28,12,8),bulbM);bulb.position.set(side*5.9,4.5,z);scene.add(bulb);
  if(z>-50&&z<40){const L=new T3.PointLight(0xffc880,1.3,16,2);L.position.set(side*5.7,4.2,z);scene.add(L);}nl++;}
 // 포장마차
 const sc=document.createElement('canvas');sc.width=128;sc.height=32;const sx=sc.getContext('2d');for(let i=0;i<8;i++){sx.fillStyle=i%2?'#f5efe3':'#d6302a';sx.fillRect(i*16,0,16,32);}
 const stallG=new T3.Group();
 const body=new T3.Mesh(new T3.BoxGeometry(3,1.6,2),new T3.MeshStandardMaterial({color:0xf08a34,emissive:0xf08a34,emissiveIntensity:.5}));body.position.y=.8;stallG.add(body);
 const awn=new T3.Mesh(new T3.BoxGeometry(3.4,.15,2.6),new T3.MeshStandardMaterial({map:new T3.CanvasTexture(sc),emissive:0x552222,emissiveIntensity:.4}));awn.position.y=2.4;stallG.add(awn);
 const sL=new T3.PointLight(0xff9a50,1.6,10,2);sL.position.set(0,1.8,1.6);stallG.add(sL);
 stallG.position.set(-8.6,0,-14);scene.add(stallG);
 // 고깔
 const coneM=new T3.MeshStandardMaterial({color:0xff6a1a,emissive:0x401000});
 const cones=[];
 function placeCones(){for(const c of cones)scene.remove(c.m);cones.length=0;
  for(let i=0;i<14;i++){const m=new T3.Mesh(new T3.ConeGeometry(.35,.9,14),coneM);const p={x:(i%2?1.8:-1.8)+(i%3-1)*.6,z:-12-i*5.5};m.position.set(p.x,.45,p.z);scene.add(m);cones.push({m,vx:0,vy:0,vz:0,rx:0,rz:0,hit:false});}}
 placeCones();
 // 차
 const car=new T3.Group();
 const red=new T3.MeshStandardMaterial({color:0xd8262c,roughness:.4,metalness:.2});
 const cb=new T3.Mesh(new T3.BoxGeometry(1.6,.5,3),red);cb.position.y=.55;car.add(cb);
 const cab=new T3.Mesh(new T3.BoxGeometry(1.3,.45,1.4),new T3.MeshStandardMaterial({color:0x222a3a,roughness:.2}));cab.position.set(0,1.02,.2);car.add(cab);
 const wheels=[];const wm=new T3.MeshStandardMaterial({color:0x111111});
 for(const[x,z]of[[-.85,-1],[.85,-1],[-.85,1],[.85,1]]){const w=new T3.Mesh(new T3.CylinderGeometry(.33,.33,.28,16),wm);w.rotation.z=Math.PI/2;w.position.set(x,.33,z);car.add(w);wheels.push(w);}
 const hm=new T3.MeshBasicMaterial({color:0xfff4c0});for(const x of[-.5,.5]){const h=new T3.Mesh(new T3.BoxGeometry(.3,.15,.05),hm);h.position.set(x,.6,-1.52);car.add(h);}
 const spot=new T3.SpotLight(0xfff0c0,2.2,30,.5,.5,1.5);spot.position.set(0,.8,-1.4);const tgt=new T3.Object3D();tgt.position.set(0,0,-10);car.add(tgt);spot.target=tgt;car.add(spot);
 scene.add(car);
 const S={x:0,z:6,h:0,v:0};const K={u:0,d:0,l:0,r:0};let knocked=0;
 function reset(){S.x=0;S.z=6;S.h=0;S.v=0;knocked=0;placeCones();cam.position.set(0,3.4,12);}
 reset();
 const keymap={ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
 cv.addEventListener('keydown',e=>{const k=keymap[e.code];if(k){K[k]=1;e.preventDefault();}});
 cv.addEventListener('keyup',e=>{const k=keymap[e.code];if(k){K[k]=0;e.preventDefault();}});
 cv.addEventListener('pointerdown',()=>cv.focus());
 cv.addEventListener('blur',()=>{K.u=K.d=K.l=K.r=0;});
 document.querySelectorAll('#xd2 .pad button').forEach(b=>{const k=b.dataset.k;const on=e=>{e.preventDefault();K[k]=1;};const off=()=>{K[k]=0;};
  b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointerleave',off);b.addEventListener('pointercancel',off);});
 $('reset2').onclick=()=>{reset();cv.focus();};
 let last=0;
 demos.drive={frame(t){
  const dt=Math.min(.05,last?t-last:.016);last=t;
  const r=cv.getBoundingClientRect();if(r.width&&(cv._w!==r.width||cv._h!==r.height)){cv._w=r.width;cv._h=r.height;renderer.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix();}
  const acc=K.u?16:K.d?-12:0;S.v+=acc*dt;S.v*=Math.pow(.6,dt);S.v=Math.max(-8,Math.min(24,S.v));
  const st=(K.l?1:0)-(K.r?1:0);S.h+=st*dt*Math.max(-1,Math.min(1,S.v/6))*1.9;
  const fx=-Math.sin(S.h),fz=-Math.cos(S.h);S.x+=fx*S.v*dt;S.z+=fz*S.v*dt;
  if(Math.abs(S.x)>5.2){S.x=Math.sign(S.x)*5.2;S.v*=.5;}if(S.z<-98||S.z>98){S.z=Math.max(-98,Math.min(98,S.z));S.v*=-.3;}
  car.position.set(S.x,0,S.z);car.rotation.y=S.h;wheels.forEach(w=>w.rotation.x-=S.v*dt*3);
  for(const c of cones){const dx=c.m.position.x-S.x,dz=c.m.position.z-S.z;
   if(!c.hit&&dx*dx+dz*dz<1.6&&Math.abs(S.v)>1){c.hit=true;knocked++;const sp=Math.abs(S.v);c.vx=fx*S.v*1.1+dx*2;c.vz=fz*S.v*1.1+dz*2;c.vy=3+sp*.25;c.rx=(Math.random()-.5)*8;c.rz=(Math.random()-.5)*8;S.v*=.85;}
   if(c.hit){c.vy-=9.8*dt;c.m.position.x+=c.vx*dt;c.m.position.y+=c.vy*dt;c.m.position.z+=c.vz*dt;c.m.rotation.x+=c.rx*dt;c.m.rotation.z+=c.rz*dt;
    if(c.m.position.y<.3){c.m.position.y=.3;c.vy=-c.vy*.3;c.vx*=.7;c.vz*=.7;c.rx*=.7;c.rz*=.7;}}}
  const bx=S.x+Math.sin(S.h)*6.5,bz=S.z+Math.cos(S.h)*6.5;
  cam.position.x+=(bx-cam.position.x)*Math.min(1,dt*4);cam.position.z+=(bz-cam.position.z)*Math.min(1,dt*4);cam.position.y+=(3.3-cam.position.y)*Math.min(1,dt*4);
  cam.lookAt(S.x+fx*4,.8,S.z+fz*4);
  renderer.render(scene,cam);
  $('h2').textContent=`속도 ${Math.round(Math.abs(S.v)*4)} · 넘어뜨린 고깔 ${knocked}/14`;
 }, ok:true};
}
$('on2').onclick=()=>{const b=$('on2');b.disabled=true;b.textContent='불러오는 중…';const s=document.createElement('script');s.src='/vendor/three-r147.min.js';s.onload=()=>{b.remove();$('cover2').remove();initDrive();$('c2').focus();};s.onerror=()=>{b.textContent='불러오지 못했어요 — 다시 누르기';b.disabled=false;};document.head.appendChild(s);};

/* ③ 100편 */
(function(){
 const cv=$('c3');const ctx=cv.getContext('2d');
 const PRE=['골목','행복','해뜰','새봄','달빛','푸른','한빛','소담','정다운','바른'];
 const TY=[['분식','🍢',8],['카페','☕',28],['꽃집','💐',330],['세탁소','👔',205],['미용실','💇',280],['정육점','🥩',0],['빵집','🥐',38],['안경원','👓',190],['문구점','✏️',50],['반찬가게','🍱',130]];
 function hs(s){let h=2166136261;for(const c of s){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;}
 function mk(name,ti){const r=hs(name);const f=k=>((r>>>(k*5))%1000)/1000;return{name,type:TY[ti][0],emo:TY[ti][1],hue:TY[ti][2],guests:Math.round(80+f(1)*1420),rev:Math.round(12+f(2)*56),star:(3.6+f(3)*1.3).toFixed(1)};}
 const SHOPS=[];for(let i=0;i<10;i++)for(let j=0;j<10;j++)SHOPS.push(mk(PRE[i]+' '+TY[j][0],j));
 const sel=$('sel3');SHOPS.forEach((s,i)=>{const o=document.createElement('option');o.value=i;o.textContent=`${i+1}. ${s.emo} ${s.name}`;sel.appendChild(o);});
 let cur=SHOPS[0],grid=false,custom=null,t0=0;
 sel.onchange=()=>{custom=null;$('name3').value='';cur=SHOPS[+sel.value];t0=-1;};
 $('next3').onclick=()=>{sel.value=(+sel.value+1)%100;sel.onchange();};
 $('grid3').onclick=e=>{grid=!grid;e.currentTarget.classList.toggle('on',grid);e.currentTarget.textContent=grid?'↩ 한 편 크게':'🧮 100편 한꺼번에';t0=-1;};
 $('name3').oninput=e=>{const v=e.target.value.trim();if(!v){custom=null;return;}const ti=TY.findIndex(t=>v.includes(t[0]));custom=mk(v,ti<0?0:ti);custom.name=v;if(grid){grid=false;$('grid3').classList.remove('on');$('grid3').textContent='🧮 100편 한꺼번에';}t0=-1;};
 const ease=x=>1-Math.pow(1-Math.max(0,Math.min(1,x)),3);
 function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect?ctx.roundRect(x,y,w,h,r):ctx.rect(x,y,w,h);}
 function card(s,x,y,w,h,t,mini){
  const H=s.hue;ctx.save();ctx.translate(x,y);
  ctx.fillStyle=`hsl(${H},70%,96%)`;rr(0,0,w,h,w*.02);ctx.fill();
  const bandH=h*(mini?.34:.26);ctx.fillStyle=`hsl(${H},62%,${mini?46:44}%)`;rr(0,0,w,bandH,w*.02);ctx.fill();ctx.fillRect(0,bandH*.5,w,bandH*.5);
  const a=ease(t/.6);ctx.globalAlpha=a;ctx.fillStyle='#fff';ctx.textBaseline='middle';
  const F=(px,wt)=>`${wt||800} ${px}px ${FONT}`;
  if(mini){ctx.font=F(w*.13);ctx.fillText(s.emo,w*.05,bandH*.52);ctx.font=F(w*.085);let nm=s.name;ctx.fillText(nm,w*.24,bandH*.52,w*.72);
   ctx.globalAlpha=1;const g=Math.round(s.guests*ease((t-.4)/1.4));ctx.fillStyle=`hsl(${H},55%,28%)`;ctx.font=F(w*.17,900);const gs=g.toLocaleString();ctx.fillText(gs,w*.06,h*.6);const gw2=ctx.measureText(gs).width;
   ctx.font=F(w*.07,700);ctx.fillText('명',w*.06+gw2+2,h*.62);
   ctx.fillStyle=`hsl(${H},40%,86%)`;rr(w*.06,h*.8,w*.88,h*.08,h*.04);ctx.fill();ctx.fillStyle=`hsl(${H},62%,46%)`;rr(w*.06,h*.8,w*.88*s.rev/70*ease((t-1)/1.5),h*.08,h*.04);ctx.fill();
   ctx.restore();return;}
  ctx.font=F(h*.12);ctx.fillText(s.emo,w*.04-(1-a)*40,bandH*.52);
  ctx.font=F(h*.085);ctx.fillText(s.name,w*.15-(1-a)*40,bandH*.4,w*.62);
  ctx.font=F(h*.045,700);ctx.globalAlpha=a*.85;ctx.fillText('11월 성적표 · 가상 가게',w*.15-(1-a)*40,bandH*.76);
  ctx.globalAlpha=1;
  const cols=[['이번 달 손님',Math.round(s.guests*ease((t-.7)/1.4)).toLocaleString(),'명',ease((t-.6)/.5)],['다시 온 손님',Math.round(s.rev*ease((t-1.1)/1.4))+'',' %',ease((t-1)/.5)],['별점',(s.star*ease((t-1.5)/1.2)).toFixed(1),' / 5',ease((t-1.4)/.5)]];
  cols.forEach((c,i)=>{const cx=w*(.05+i*.315),cy=bandH+h*.07,cw=w*.28,ch=h*.42;ctx.globalAlpha=c[3];
   ctx.fillStyle='#fff';rr(cx,cy+(1-c[3])*30,cw,ch,h*.03);ctx.fill();ctx.strokeStyle=`hsl(${H},40%,85%)`;ctx.lineWidth=2;ctx.stroke();
   ctx.fillStyle=`hsl(${H},30%,40%)`;ctx.font=F(h*.045,700);ctx.fillText(c[0],cx+cw*.08,cy+ch*.22+(1-c[3])*30);
   ctx.fillStyle=`hsl(${H},60%,30%)`;ctx.font=F(h*.12,900);ctx.fillText(c[1],cx+cw*.08,cy+ch*.6+(1-c[3])*30,cw*.7);
   const vw=Math.min(ctx.measureText(c[1]).width,cw*.7);ctx.font=F(h*.045,700);ctx.fillText(c[2],cx+cw*.08+vw+4,cy+ch*.66+(1-c[3])*30);
   if(i===1){ctx.fillStyle=`hsl(${H},40%,90%)`;rr(cx+cw*.08,cy+ch*.82,cw*.84,ch*.07,ch*.035);ctx.fill();ctx.fillStyle=`hsl(${H},62%,46%)`;rr(cx+cw*.08,cy+ch*.82,cw*.84*s.rev/100*ease((t-1.1)/1.4),ch*.07,ch*.035);ctx.fill();}
   if(i===2){const k=s.star*ease((t-1.5)/1.2);ctx.font=F(h*.05);for(let j=0;j<5;j++){ctx.globalAlpha=c[3]*(k>=j+.5?1:.22);ctx.fillText('★',cx+cw*.08+j*h*.055,cy+ch*.86);}}
  });
  ctx.globalAlpha=1;
  const e=ease((t-3.2)/.5);if(e>0){const good=s.rev>=40;ctx.save();ctx.translate(w*.5,h*.86);ctx.rotate(-.04);ctx.scale(.6+.4*e,.6+.4*e);ctx.globalAlpha=e;
   ctx.fillStyle=good?`hsl(${H},62%,44%)`:'#555';rr(-w*.24,-h*.06,w*.48,h*.12,h*.06);ctx.fill();ctx.fillStyle='#fff';ctx.font=F(h*.06,900);ctx.textAlign='center';ctx.fillText(good?'단골이 늘고 있어요!':'다음 달엔 단골 만들기!',0,2);ctx.restore();}
  ctx.restore();}
 let tick=0;
 demos.batch={frame(t){
  const r=cv.getBoundingClientRect();const W=Math.round(r.width*DPR),Hh=Math.round(r.height*DPR);if(cv.width!==W||cv.height!==Hh){cv.width=W;cv.height=Hh;}
  if(t0<0)t0=t;const lt=(t-t0)%6.5;
  ctx.fillStyle='#1a1d2b';ctx.fillRect(0,0,W,Hh);
  if(!grid){const s=custom||cur;card(s,W*.04,Hh*.06,W*.92,Hh*.88,lt,false);$('h3').textContent=custom?'직접 친 이름 → 즉시 새 영상':`가게 ${(+sel.value)+1} / 100`;}
  else{const gw=W/10,gh=Hh/10;for(let i=0;i<100;i++){const c=i%10,rw=Math.floor(i/10);card(SHOPS[i],c*gw+2,rw*gh+2,gw-4,gh-4,Math.max(0,(t-t0)-(c+rw)*.06)%6.5,true);}$('h3').textContent='같은 틀 · 데이터 100줄 → 100편';}
 }, ok:true};
})();

/* ④ 입 모양 */
(function(){
 const cv=$('c4');const ctx=cv.getContext('2d');
 const V={A:[.95,.62,0],E:[.55,.78,0],I:[.26,.92,0],O:[.62,.36,1],U:[.3,.26,1],W:[.16,.82,0],M:[0,.5,0],R:[.05,.5,0]};
 const JV=['A','A','A','A','E','E','E','E','O','OA','OE','OE','O','U','UE','UE','UI','U','W','WI','I'];
 const CLOSE=new Set([16,17,18,26,10,11,14]);
 let seq=[],playStart=-1,dur=0,sylls=[],speaking=false,useVoice=true,syncOff=0;
 function build(text){seq=[];sylls=[];let t=0;const D=.2;
  [...text].forEach((ch,i)=>{const c=ch.charCodeAt(0);
   if(c>=0xAC00&&c<=0xD7A3){const k=c-0xAC00,jung=Math.floor((k%588)/28),jong=k%28;const v=JV[jung];const st=t;
    if(v.length===2){seq.push([t,t+D*.45,v[0]]);seq.push([t+D*.45,t+D,v[1]]);}else seq.push([t,t+D*(CLOSE.has(jong)?.68:1),v]);
    if(CLOSE.has(jong))seq.push([t+D*.68,t+D,'M']);sylls.push({i,st,en:t+D,v:v+(CLOSE.has(jong)?'·M':'')});t+=D;}
   else if(/[.!?…,~]/.test(ch)){seq.push([t,t+.32,'R']);t+=.32;}
   else if(ch===' '){seq.push([t,t+.07,'R']);t+=.07;}
  });dur=t;return t;}
 let text='';const subs=$('subs4'),vis=$('vis4');
 function renderSubs(){subs.innerHTML=[...text].map((c,i)=>`<span data-i="${i}">${c.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</span>`).join('');
  vis.textContent='입 모양 순서: '+sylls.map(s=>s.v).join(' ');}
 function say(tx){text=tx.trim()||'안녕하세요!';build(text);renderSubs();syncOff=0;speaking=true;playStart=-2;
  const brow=/[!?]/.test(text);cur.brow=brow?1:0;
  if(useVoice&&'speechSynthesis'in window){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='ko-KR';
   const ko=speechSynthesis.getVoices().find(v=>/^ko/i.test(v.lang));if(ko)u.voice=ko;u.rate=1;
   let started=false;u.onstart=()=>{started=true;playStart=-1;};
   u.onboundary=e=>{if(playStart<0)return;const s=sylls.find(s=>s.i>=e.charIndex);if(s)syncOff=(performance.now()/1000-playStart)-s.st;};
   speechSynthesis.speak(u);setTimeout(()=>{if(!started)playStart=-1;},450);return;}catch(e){}}
  playStart=-1;}
 document.querySelectorAll('.xpre4').forEach(b=>b.onclick=()=>{$('txt4').value=b.textContent;say(b.textContent);});
 $('say4').onclick=()=>say($('txt4').value);
 $('txt4').addEventListener('keydown',e=>{if(e.key==='Enter')say($('txt4').value);});
 $('voice4').onchange=e=>{useVoice=e.target.checked;if(!useVoice&&'speechSynthesis'in window)speechSynthesis.cancel();};
 text='어서 오세요! 오늘 떡볶이 맛있게 됐어요.';build(text);renderSubs();
 const cur={o:.05,w:.5,r:0,brow:0,blink:0};let nextBlink=2,lastT=0;
 function target(lt){for(const s of seq)if(lt>=s[0]&&lt<s[1])return V[s[2]];return V.R;}
 demos.talk={frame(t){
  const r=cv.getBoundingClientRect();const W=Math.round(r.width*DPR),H=Math.round(r.height*DPR);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
  const dt=Math.min(.05,lastT?t-lastT:.016);lastT=t;
  let lt=-1;if(speaking&&playStart===-1)playStart=performance.now()/1000;
  if(speaking&&playStart>0){lt=performance.now()/1000-playStart-syncOff;if(lt>dur+.3){speaking=false;}}
  const tg=lt>=0&&lt<=dur?target(lt):V.R;const k=Math.min(1,dt*22);cur.o+=(tg[0]-cur.o)*k;cur.w+=(tg[1]-cur.w)*k;cur.r+=(tg[2]-cur.r)*k;
  if(t>nextBlink){cur.blink=1;nextBlink=t+2.8+Math.random()*1.6;}cur.blink=Math.max(0,cur.blink-dt*7);
  subs.querySelectorAll('span').forEach(sp=>{const i=+sp.dataset.i;const s=sylls.find(s=>s.i===i);sp.classList.toggle('on',!!(s&&lt>=s.st&&lt<s.en));});
  // 장면
  const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#2b2140');g.addColorStop(1,'#120e1c');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  for(let i=0;i<9;i++){ctx.fillStyle=i%2?'#f2ebdc':'#c8352c';ctx.fillRect(i*W/9,0,W/9+1,H*.12);}
  ctx.fillStyle='rgba(255,170,90,.18)';ctx.beginPath();ctx.arc(W*.5,H*.55,H*.55,0,7);ctx.fill();
  const cx=W*.5,cy=H*.5+Math.sin(t*1.6)*H*.006-cur.o*H*.01,R=H*.27;
  ctx.fillStyle='#e8eef7';ctx.beginPath();ctx.ellipse(cx,H*1.02,R*1.5,R*.75,0,Math.PI,0);ctx.fill();
  ctx.fillStyle='#d63a33';ctx.beginPath();ctx.ellipse(cx,H*1.04,R*1.15,R*.55,0,Math.PI,0);ctx.fill();
  ctx.fillStyle='#f3c9a1';ctx.fillRect(cx-R*.22,cy+R*.8,R*.44,R*.35);
  ctx.beginPath();ctx.ellipse(cx,cy,R*.92,R,0,0,7);ctx.fill();
  ctx.fillStyle='#2a1d17';ctx.beginPath();ctx.ellipse(cx,cy-R*.5,R*.98,R*.6,0,Math.PI*1.02,Math.PI*1.98);ctx.fill();
  ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(cx,cy-R*.86,R*.78,R*.22,0,Math.PI,0);ctx.fill();ctx.fillRect(cx-R*.78,cy-R*.88,R*1.56,R*.12);
  ctx.fillStyle='rgba(240,120,110,.35)';[-1,1].forEach(s=>{ctx.beginPath();ctx.ellipse(cx+s*R*.55,cy+R*.28,R*.16,R*.1,0,0,7);ctx.fill();});
  const by=cy-R*.33-cur.brow*R*.08-(cur.o>.7?R*.03:0);ctx.strokeStyle='#2a1d17';ctx.lineWidth=R*.07;ctx.lineCap='round';
  [-1,1].forEach(s=>{ctx.beginPath();ctx.moveTo(cx+s*R*.2,by);ctx.quadraticCurveTo(cx+s*R*.36,by-R*.08,cx+s*R*.52,by+R*.02);ctx.stroke();});
  const eo=1-cur.blink;ctx.fillStyle='#2a1d17';[-1,1].forEach(s=>{ctx.beginPath();ctx.ellipse(cx+s*R*.36,cy-R*.08,R*.09,Math.max(R*.012,R*.13*eo),0,0,7);ctx.fill();
   if(eo>.4){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(cx+s*R*.36+R*.03,cy-R*.13,R*.03,0,7);ctx.fill();ctx.fillStyle='#2a1d17';}});
  ctx.strokeStyle='#d99a73';ctx.lineWidth=R*.04;ctx.beginPath();ctx.moveTo(cx,cy+R*.02);ctx.quadraticCurveTo(cx-R*.06,cy+R*.16,cx+R*.03,cy+R*.18);ctx.stroke();
  const my=cy+R*.5,mw=R*(.22+.32*cur.w)*(1-.35*cur.r),mh=R*(.02+.42*cur.o);
  if(cur.o<.07){ctx.strokeStyle='#8a3b32';ctx.lineWidth=R*.05;ctx.beginPath();ctx.moveTo(cx-mw,my);ctx.quadraticCurveTo(cx,my+R*.05,cx+mw,my);ctx.stroke();}
  else{ctx.fillStyle='#5a1a1d';ctx.beginPath();ctx.ellipse(cx,my,mw,mh*.5+R*.02,0,0,7);ctx.fill();
   if(cur.o>.3&&cur.r<.6){ctx.save();ctx.clip();ctx.fillStyle='#fff';ctx.fillRect(cx-mw,my-mh*.5-R*.02,mw*2,R*.07);ctx.restore();}
   if(cur.o>.4){ctx.fillStyle='#d9666b';ctx.beginPath();ctx.ellipse(cx,my+mh*.3,mw*.55,mh*.18,0,0,7);ctx.fill();}
   ctx.strokeStyle='#a2473f';ctx.lineWidth=R*.035;ctx.beginPath();ctx.ellipse(cx,my,mw,mh*.5+R*.02,0,0,7);ctx.stroke();}
  $('h4').textContent=speaking?'말하는 중 — 글자마다 입 모양 계산':'대사를 고르거나 써서 ▶';
 }, ok:true};
})();

/* ⑤ 갈톤 보드 */
(function(){
 const cv=$('c5');const ctx=cv.getContext('2d');
 const W=960,H=540,ROWS=12,SP=33,TOP=48,BR=4.2,PR=3.6,NB=13;const cx=W/2;
 const pegs=[];for(let r=0;r<ROWS;r++)for(let i=0;i<=r;i++)pegs.push([cx+(i-r/2)*SP,TOP+r*SP*.82]);
 const binTop=TOP+(ROWS-1)*SP*.82+22,binBot=H-12;
 let balls=[],counts=new Array(NB).fill(0),queue=0,total=0,curve=true,acc=0,phys=0;
 const C=(n,k)=>{let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r;};
 const P=[...Array(NB)].map((_,k)=>C(ROWS,k)/Math.pow(2,ROWS));
 function spawn(){balls.push({x:cx+(Math.random()-.5)*1.5,y:14,vx:0,vy:0});}
 $('one5').onclick=()=>spawn();$('many5').onclick=()=>{queue+=500;};$('reset5').onclick=()=>{balls=[];counts.fill(0);queue=0;total=0;};
 $('curve5').onclick=e=>{curve=!curve;e.currentTarget.classList.toggle('on',curve);};
 let last=0;
 demos.galton={frame(t){
  const r=cv.getBoundingClientRect();const pw=Math.round(r.width*DPR),ph=Math.round(r.height*DPR);if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph;}
  const dt=Math.min(.033,last?t-last:.016);last=t;
  acc+=dt;while(queue>0&&acc>.028){spawn();queue--;acc-=.028;}if(queue<=0)acc=0;
  phys+=dt;let steps=0;const h=1/240;
  while(phys>=h&&steps<40){phys-=h;steps++;for(const b of balls){b.vy+=980*h;b.vx*=Math.exp(-2*h);b.x+=b.vx*h;b.y+=b.vy*h;
   for(const p of pegs){const dx=b.x-p[0],dy=b.y-p[1];const d2=dx*dx+dy*dy,m=BR+PR;if(d2<m*m&&d2>0){const d=Math.sqrt(d2),nx=dx/d,ny=dy/d;b.x=p[0]+nx*m;b.y=p[1]+ny*m;
     const side=Math.abs(nx)>.5?Math.sign(nx):(Math.random()<.5?-1:1);b.vx=side*76*(.85+Math.random()*.3);b.vy=Math.min(b.vy*.2,60);}}
   if(b.y>binTop){const k=Math.max(0,Math.min(NB-1,Math.round((b.x-cx)/SP+6)));counts[k]++;total++;b.dead=1;}}
   balls=balls.filter(b=>!b.dead);}
  if(steps>=40)phys=0;
  ctx.setTransform(pw/W,0,0,ph/H,0,0);
  ctx.fillStyle='#0f1424';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#8ea2c8';for(const p of pegs){ctx.beginPath();ctx.arc(p[0],p[1],PR,0,7);ctx.fill();}
  ctx.strokeStyle='#33405e';ctx.lineWidth=2;for(let k=0;k<=NB;k++){const x=cx+(k-6.5)*SP;ctx.beginPath();ctx.moveTo(x,binTop);ctx.lineTo(x,binBot);ctx.stroke();}
  const maxH=binBot-binTop-4,mx=Math.max(1,...counts),per=Math.min(BR*2,maxH/mx);
  for(let k=0;k<NB;k++){const x=cx+(k-6)*SP;const hh=counts[k]*per;
   const g=ctx.createLinearGradient(0,binBot-hh,0,binBot);g.addColorStop(0,'#ffcf5a');g.addColorStop(1,'#f07a2a');ctx.fillStyle=g;ctx.fillRect(x-SP/2+3,binBot-hh,SP-6,hh);}
  if(curve&&total>0){ctx.strokeStyle='#7fe0ff';ctx.setLineDash([6,5]);ctx.lineWidth=2.5;ctx.beginPath();
   for(let k=0;k<NB;k++){const x=cx+(k-6)*SP,y=binBot-total*P[k]*per;k?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();ctx.setLineDash([]);}
  ctx.fillStyle='#fff';for(const b of balls){ctx.beginPath();ctx.arc(b.x,b.y,BR,0,7);ctx.fill();}
  $('h5').textContent=`떨어진 구슬 ${total}개 · 떨어지는 중 ${balls.length+queue}개`;window.__gc=()=>({counts:[...counts],P,total});
 }, ok:true};
})();

/* 보이는 것만 돌리기 */
const vis=new Set();
const io=new IntersectionObserver(es=>es.forEach(e=>{const k=e.target.dataset.demo;e.isIntersecting?vis.add(k):vis.delete(k);}),{threshold:.05});
document.querySelectorAll('[data-demo]').forEach(s=>io.observe(s));
const errs=[];
function loop(ms){const t=ms/1000;for(const k of vis){const d=demos[k];if(d&&d.ok){try{d.frame(t);}catch(e){d.ok=false;errs.push(k+': '+e.message);console.error(e);}}}requestAnimationFrame(loop);}
requestAnimationFrame(loop);
window.__demos={demos,vis,errs};window.__galton=()=>window.__gc&&window.__gc();

/* 복사 */
async function copyText(s){try{await navigator.clipboard.writeText(s);return true;}catch(e){return false;}}
document.querySelectorAll('#extreme .xask .cp').forEach(b=>b.onclick=async()=>{const ok=await copyText(b.previousElementSibling.textContent);b.textContent=ok?'복사됨 ✓':'길게 눌러 직접 복사';setTimeout(()=>b.textContent='복사',1500);});
})();
