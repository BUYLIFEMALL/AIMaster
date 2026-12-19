// 🚀 «코드로 이렇게까지» 극단 견본 5개 — 2026-11-09 대표 [코드 애니 극단 견본 결정] D1~D5 전부 적용
// 그림·영상 파일 없이 코드로 실시간 계산. 보이는 견본만 돌림. 3D(2번)는 «켜기»를, 소리(4번)는 단추를 눌러야 도구를 불러옴.
(()=>{
const $=id=>document.getElementById('x'+id);
const FONT=getComputedStyle(document.body).fontFamily||'sans-serif';
const DPR=Math.min(2,window.devicePixelRatio||1);
const demos={};
function fit(cv,w,h){cv.width=Math.round(w*DPR);cv.height=Math.round(h*DPR);}

/* 1. 셰이더 — 바닷가 등대의 하루 */
(function(){
 const cv=$('c1'); const gl=cv.getContext('webgl',{antialias:false});
 if(!gl){$('m1').style.display='flex';return;}
 const VS='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
 const FS=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 R;uniform float T;uniform float N;uniform float F;
const vec2 LAMP=vec2(.46,.262);
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*7.13);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.+7.3;a*=.5;}return v;}
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float px(){return 1.5/R.y;}
float fill(float d){return smoothstep(px(),-px(),d);}
// 아침(0) → 한낮(.35) → 노을(.68) → 밤(1) 색을 이어 준다
vec3 day(vec3 a,vec3 b,vec3 c,vec3 d){return N<.35?mix(a,b,N/.35):N<.68?mix(b,c,(N-.35)/.33):mix(c,d,smoothstep(.68,.94,N));}
float DISC=1.;
vec2 sunPos(){float k=N/.74;return vec2(mix(-.82,.12,k),-.16+.5*sin(k*3.14159));}
vec3 sky(vec2 p){
 float y=clamp((p.y+.1)/.6,0.,1.);
 vec3 lo=day(vec3(1.,.80,.66),vec3(.78,.92,.98),vec3(1.,.55,.30),vec3(.09,.15,.27));
 vec3 hi=day(vec3(.47,.67,.86),vec3(.20,.53,.86),vec3(.36,.26,.52),vec3(.015,.03,.09));
 vec3 c=mix(lo,hi,pow(y,.72));
 vec2 s=sunPos();float d=length(p-s);float up=1.-smoothstep(.70,.80,N);
 c+=day(vec3(.5,.25,.1),vec3(.25,.22,.12),vec3(.65,.25,.05),vec3(0.))*exp(-d*4.5)*up;
 c=min(c,1.);
 c=mix(c,vec3(1.32,1.14,.86),fill(d-.05)*up*DISC);
 float nt=smoothstep(.74,.95,N);
 vec2 g=floor(p*52.);vec2 q=fract(p*52.)-.5;float h=h1(g+3.);
 c+=step(.965,h)*smoothstep(.16,0.,length(q))*(.55+.45*sin(T*2.+h*900.))*nt*smoothstep(-.04,.16,p.y);
 float m=max(length(p-vec2(-.58,.33))-.045,.045-length(p-vec2(-.558,.343)));
 c=mix(c,vec3(1.,.96,.82),fill(m)*nt);
 float cl=smoothstep(.50,.74,fbm(vec2(p.x*2.2-T*.02,p.y*7.+2.)))*smoothstep(-.02,.14,p.y);
 return mix(c,day(vec3(1.,.90,.84),vec3(1.),vec3(1.,.66,.48),vec3(.12,.15,.24)),cl*.62);
}
// 불빛 두 줄기가 실제로 빙 돈다: 옆을 볼 때 길고, 우리 쪽을 볼 때 짧고 밝다
float beam(vec2 p){
 float a=T*.75;vec2 d=p-LAMP;float s=0.;
 for(int i=0;i<2;i++){float c=cos(a+float(i)*3.14159);float l=d.x*sign(c);
  float w=.006+abs(d.x)*.10/max(abs(c),.18);
  s+=step(0.,l)*smoothstep(w,0.,abs(d.y+abs(d.x)*.04))*exp(-abs(d.x)*(.5+1.3*(1.-abs(c))))*abs(c);}
 return s;}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;
 float nt=smoothstep(.62,.92,N);
 float HZ=-.10;
 vec3 col;
 if(uv.y>HZ){col=sky(uv);
  float isl=HZ+.035*smoothstep(.22,0.,abs(uv.x+.42))+.018*smoothstep(.16,0.,abs(uv.x+.2));
  col=mix(col,mix(sky(vec2(uv.x,HZ+.02)),vec3(.16,.28,.36)*(1.-.75*nt),.55),fill(uv.y-isl));
 }else{
  float z=.085/(HZ-uv.y+.012);
  vec2 w=vec2(uv.x*z*2.2,z*3.+T*.55);
  float n=fbm(w*1.5)+.5*noise(w*5.+T*.6);
  DISC=0.;vec3 ref=sky(vec2(uv.x+(n-.7)*.05,HZ+(HZ-uv.y)*.9+(n-.7)*.08));
  vec3 deep=day(vec3(.18,.42,.50),vec3(.03,.40,.56),vec3(.18,.16,.32),vec3(.02,.06,.13));
  col=mix(deep,ref,.34+.25*exp(-(HZ-uv.y)*7.));
  float up=1.-smoothstep(.70,.80,N);vec2 s=sunPos();
  col+=vec3(1.,.82,.55)*smoothstep(.78,1.05,n)*exp(-abs(uv.x-s.x)*8.)*up*.85;
  col+=vec3(.8,.85,1.)*smoothstep(.80,1.05,n)*exp(-abs(uv.x+.58)*11.)*nt*.5;
  col+=vec3(1.,.80,.42)*smoothstep(.62,1.,n)*exp(-abs(uv.x-LAMP.x+.05)*9.)*nt*.55;
  col+=.22*smoothstep(1.02,1.14,n)*(1.-.7*nt);
 }
 // 돛단배
 float bx=mod(T*.018,1.9)-1.15;vec2 b=uv-vec2(bx,HZ-.03+.004*sin(T*1.6));
 vec3 hull=vec3(.42,.20,.14)*(1.-.78*nt);
 col=mix(col,hull,fill(max(box(b,vec2(.055,.012)),abs(b.x)-.052-b.y*1.1)));
 float sail=max(max(-b.x+.004,b.y-.115+b.x*2.1),.018-b.y);
 col=mix(col,vec3(1.,.97,.90)*(1.-.72*nt),fill(sail*.45));
 float jib=max(max(b.x+.003,b.y-.095-b.x*2.4),.018-b.y);
 col=mix(col,vec3(.95,.45,.36)*(1.-.72*nt),fill(jib*.4));
 col+=vec3(1.,.75,.35)*exp(-length(b-vec2(.03,.02))*75.)*nt;
 // 절벽과 잔디
 float edge=-.115+.10*smoothstep(.16,.36,uv.x)+.018*fbm(vec2(uv.x*9.,1.));
 float left=.15+.06*fbm(vec2(uv.y*11.,4.))-uv.y*.22-.05;
 float cliff=max(uv.y-edge,left-uv.x);
 float gr=smoothstep(.028,.02,edge-uv.y+.012*noise(vec2(uv.x*70.,2.)));
 vec3 rock=mix(vec3(.42,.36,.34),vec3(.66,.57,.50),fbm(vec2(uv.x*7.,uv.y*20.)));
 vec3 land=mix(rock,vec3(.36,.60,.32),gr)*day(vec3(.95,.86,.80),vec3(1.06),vec3(.95,.62,.52),vec3(.25,.33,.48));
 col=mix(col,land,fill(cliff));
 float foam=smoothstep(.030+.012*sin(T*1.3+uv.y*30.),0.,abs(cliff))*step(uv.y,HZ-.02)*smoothstep(.35,.7,noise(vec2(uv.x*40.,uv.y*40.-T*1.5)));
 col=mix(col,vec3(1.)*(1.-.6*nt),foam*.8);
 // 등대지기 집
 vec3 amb=day(vec3(1.,.93,.88),vec3(1.05),vec3(1.,.72,.58),vec3(.31,.38,.54));
 vec2 q=uv-vec2(.645,.012);
 col=mix(col,vec3(.96,.92,.84)*amb,fill(box(q,vec2(.072,.036))));
 float roof=max(abs(q.x)-.092+(q.y-.034)*1.15,max(.034-q.y,q.y-.082));
 col=mix(col,vec3(.25,.42,.52)*amb,fill(roof*.7));
 float win=min(box(q-vec2(-.035,.002),vec2(.013,.014)),box(q-vec2(.035,.002),vec2(.013,.014)));
 col=mix(col,mix(vec3(.34,.52,.60),vec3(1.,.78,.38),nt),fill(win));
 // 등대: 위로 갈수록 좁아지는 탑, 빨간 띠
 vec2 t=uv-vec2(LAMP.x,0.);float hw=mix(.052,.034,clamp((t.y+.04)/.27,0.,1.));
 float tw=max(abs(t.x)-hw,max(-.045-t.y,t.y-.225));
 float round_=.62+.38*sqrt(max(0.,1.-pow(t.x/hw*.96+.25,2.)));
 vec3 tc=mix(vec3(.98,.96,.92),vec3(.86,.24,.20),step(.5,fract((t.y+.045)/.108)))*round_;
 col=mix(col,tc*amb,fill(tw));
 col=mix(col,vec3(.22,.20,.24)*amb,fill(box(t-vec2(0.,-.022),vec2(.011,.022))));
 col=mix(col,mix(vec3(.3,.42,.5),vec3(1.,.8,.4),nt),fill(box(t-vec2(0.,.115),vec2(.007,.011))));
 col=mix(col,vec3(.17,.20,.27)*amb,fill(box(t-vec2(0.,.229),vec2(.048,.006))));
 col=mix(col,mix(vec3(.72,.86,.90)*amb,vec3(1.,.90,.58),nt),fill(box(t-vec2(0.,.260),vec2(.024,.026))));
 col=mix(col,vec3(.17,.20,.27)*amb,fill(min(box(vec2(abs(t.x)-.024,t.y-.260),vec2(.002,.026)),box(t-vec2(0.,.26),vec2(.0015,.026)))));
 float cap=max(abs(t.x)-.034+(t.y-.286)*.95,max(.286-t.y,t.y-.320));
 col=mix(col,vec3(.80,.21,.18)*amb,fill(cap*.7));
 // 안개: 멀수록·낮을수록 짙고 천천히 흐른다
 float fg=F*(.38+.72*fbm(vec2(uv.x*1.9-T*.05,uv.y*4.2+T*.015)))*smoothstep(.46,-.12,uv.y);
 vec3 fc=day(vec3(.97,.90,.87),vec3(.90,.94,.96),vec3(.93,.70,.62),vec3(.17,.21,.30));
 col=mix(col,fc,clamp(fg,0.,.86));
 // 불빛: 안개가 끼면 더 뚜렷해진다
 float on=max(nt,F*.55);
 col+=vec3(1.,.86,.52)*beam(uv)*on*(.56+.24*F);
 col+=vec3(1.,.84,.50)*exp(-length(uv-LAMP)*mix(17.,9.,F))*on*(.55+.45*pow(abs(sin(T*.75)),6.));
 col*=1.-.26*dot(uv*.75,uv*.75);
 gl_FragColor=vec4(col,1.);
}`;
 function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;}
 const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const lp=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
 const U={};for(const k of ['R','T','N','F'])U[k]=gl.getUniformLocation(pr,k);
 let fog=0,fogNow=0,last=0;
 $('fog1').onclick=e=>{fog=1-fog;e.currentTarget.classList.toggle('on',!!fog);e.currentTarget.setAttribute('aria-pressed',String(!!fog));};
 const lines=FS.split('\n').length;
 const when=n=>n<.2?'아침':n<.52?'한낮':n<.8?'해 질 녘':'밤';
 demos.shader={frame(t){const r=cv.getBoundingClientRect();const w=Math.round(r.width*DPR*.75),h=Math.round(r.height*DPR*.75);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
  const dt=Math.min(.05,last?t-last:0);last=t;fogNow+=(fog-fogNow)*Math.min(1,dt*1.8);
  const n=$('k1').value/100,s=`${when(n)} · 그림 파일 0개 · 수식 코드 ${lines}줄`;if($('h1').textContent!==s)$('h1').textContent=s;
  gl.viewport(0,0,w,h);gl.uniform2f(U.R,w,h);gl.uniform1f(U.T,t);gl.uniform1f(U.N,n);gl.uniform1f(U.F,fogNow);gl.drawArrays(gl.TRIANGLES,0,3);}, ok:true};
})();

/* 2. 작은 집 둘러보기 — 누르면 그때 3D 도구(약 600KB)를 불러옴 */
function initHouse(){
 const cv=$('c2');
 if(!window.THREE){$('m2').style.display='flex';return;}
 const T3=THREE;
 let renderer;try{renderer=new T3.WebGLRenderer({canvas:cv,antialias:true});}catch(e){$('m2').textContent='이 기기에서는 3D(WebGL)가 꺼져 있어 볼 수 없어요.';$('m2').style.display='flex';return;}
 renderer.setPixelRatio(DPR);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T3.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 const scene=new T3.Scene();const cam=new T3.PerspectiveCamera(68,16/9,.05,80);cam.rotation.order='YXZ';
 const M=(c,o)=>new T3.MeshStandardMaterial(Object.assign({color:c,roughness:.85},o));
 const wall=M(0xf3e3c8),trim=M(0xffffff),wood=M(0xc08a55),dark=M(0x7a4f2e),sofa=M(0x2f8f83),sofa2=M(0x2f8f83),white=M(0xfaf7f0),leaf=M(0x4e9a51),pot=M(0xd9744a);
 const box=(w,h,d,m,x,y,z,g)=>{const b=new T3.Mesh(new T3.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.castShadow=b.receiveShadow=true;(g||scene).add(b);return b;};
 const ball=(r,m,x,y,z,g,sx,sy,sz)=>{const b=new T3.Mesh(new T3.SphereGeometry(r,20,14),m);b.position.set(x,y,z);b.scale.set(sx||1,sy||1,sz||1);b.castShadow=true;(g||scene).add(b);return b;};
 const cyl=(a,b,h,m,x,y,z,g)=>{const c=new T3.Mesh(new T3.CylinderGeometry(a,b,h,20),m);c.position.set(x,y,z);c.castShadow=true;(g||scene).add(c);return c;};
 const tex=(w,h,fn,rx,ry)=>{const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new T3.CanvasTexture(c);if(rx){t.wrapS=t.wrapT=T3.RepeatWrapping;t.repeat.set(rx,ry);}return t;};
 const H=2.6,solid=[]; // solid: 지나갈 수 없는 네모 [x0,x1,z0,z1]
 const block=(x0,x1,z0,z1)=>solid.push([x0,x1,z0,z1]);
 // 벽: 구멍(창·문)을 뺀 조각으로 세운다. ax='x'면 가로 벽, 'z'면 세로 벽
 function wallAt(ax,at,a,b,holes){
  const put=(p,q,y0,y1)=>{if(q-p<.01||y1-y0<.01)return;const l=q-p,c=(p+q)/2;ax==='x'?box(l,y1-y0,.12,wall,c,(y0+y1)/2,at):box(.12,y1-y0,l,wall,at,(y0+y1)/2,c);
   if(y0===0){ax==='x'?box(l,.1,.16,trim,c,.05,at):box(.16,.1,l,trim,at,.05,c);ax==='x'?block(p,q,at-.06,at+.06):block(at-.06,at+.06,p,q);}};
  let s=a;for(const [p,q,y0,y1] of holes){put(s,p,0,H);put(p,q,0,y0);put(p,q,y1,H);s=q;}put(s,b,0,H);
  for(const [p,q,y0,y1,win] of holes){if(!win)continue;const l=q-p,c=(p+q)/2,y=(y0+y1)/2,h=y1-y0;const f=(w,hh,o,yy)=>ax==='x'?box(w,hh,.16,trim,c+o,yy,at):box(.16,hh,w,trim,at,yy,c+o);
   f(l+.1,.07,0,y0);f(l+.1,.07,0,y1);f(.07,h,-l/2,y);f(.07,h,l/2,y);f(.04,h,0,y);f(l,.04,0,y);}
 }
 wallAt('x',-3,-4,4,[[-2.7,-.5,.95,2.15,1]]);
 wallAt('x',3,-4,4,[]);
 wallAt('z',-4,-3,3,[[.4,1.9,.95,2.1,1]]);
 wallAt('z',4,-3,3,[[-1.2,.5,.95,2.1,1]]);
 wallAt('z',1.2,-3,3,[[.7,1.75,0,2.1,0]]);
 box(.2,.08,1.21,trim,1.2,2.12,1.225);box(.2,2.1,.08,trim,1.2,1.05,.68);box(.2,2.1,.08,trim,1.2,1.05,1.77);
 // 바닥·천장·바깥
 const plank=tex(256,256,(c,w,h)=>{c.fillStyle='#c99a66';c.fillRect(0,0,w,h);for(let i=0;i<8;i++){c.fillStyle=['#cda06c','#c4935d','#d2a673','#be8c57'][i%4];c.fillRect(0,i*32,w,31);c.fillStyle='rgba(90,50,20,.35)';c.fillRect(0,i*32+31,w,1);c.fillRect((i*97)%256,i*32,1.5,32);}},4,3);
 const floor=new T3.Mesh(new T3.PlaneGeometry(8,6),new T3.MeshStandardMaterial({map:plank,roughness:.7}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 const ceil=new T3.Mesh(new T3.PlaneGeometry(8,6),M(0xfffaf0));ceil.rotation.x=Math.PI/2;ceil.position.y=H;scene.add(ceil);
 const yard=new T3.Mesh(new T3.PlaneGeometry(70,70),M(0x86c06c));yard.rotation.x=-Math.PI/2;yard.position.y=-.06;scene.add(yard);
 for(const [x,z,s] of [[-3.2,-8,1.2],[.3,-9.5,1.6],[-6,-11,1.8],[-1.6,-13,1.5],[9,-2.6,1.3],[10,1.2,1.5],[8.5,3,1],[-9,-.5,1.5],[-10,3,1.7],[-8,1.6,1]]){cyl(.12*s,.16*s,1.6*s,dark,x,.8*s,z);ball(.95*s,leaf,x,2.1*s,z);ball(.65*s,leaf,x+.5*s,1.7*s,z+.3);}
 for(let i=0;i<14;i++)box(.1,.8,.05,white,-6+i*.7,.35,-6);box(9.6,.07,.04,white,-1.4,.5,-6);
 const moon=new T3.Mesh(new T3.CircleGeometry(1.3,32),new T3.MeshBasicMaterial({color:0xfff3c4,transparent:true,opacity:0,fog:false}));moon.position.set(-3.4,9,-32);scene.add(moon);
 // 거실: 소파·고양이·탁자·책장·등·화분·액자
 const sg=new T3.Group();sg.position.set(-1.6,0,-2.35);scene.add(sg);
 box(2.3,.28,.95,sofa,0,.28,0,sg);box(2.3,.5,.24,sofa,0,.62,-.36,sg);box(.24,.36,.95,sofa,-1.15,.54,0,sg);box(.24,.36,.95,sofa,1.15,.54,0,sg);
 box(.98,.16,.7,sofa2,-.5,.49,.08,sg);box(.98,.16,.7,sofa2,.5,.49,.08,sg);for(const x of[-1.05,1.05])for(const z of[-.38,.38])box(.07,.14,.07,dark,x,.07,z,sg);
 const cu=box(.42,.42,.14,M(0xffd166),-.78,.76,-.14,sg);cu.rotation.set(-.25,.2,.15);
 const cat=new T3.Group();cat.position.set(.55,.57,.1);sg.add(cat);const cm=M(0xf0a04b);const cb=ball(.2,cm,0,.13,0,cat,1.45,.75,1);ball(.12,cm,.26,.16,.1,cat);
 for(const z of[.05,.16]){const e=new T3.Mesh(new T3.ConeGeometry(.045,.09,4),cm);e.position.set(.26,.29,z);cat.add(e);}
 const tail=new T3.Mesh(new T3.TorusGeometry(.17,.035,8,16,2.4),cm);tail.rotation.set(Math.PI/2,0,1.4);tail.position.set(-.12,.06,.12);cat.add(tail);
 block(-2.9,-.3,-3,-1.85);
 const rug=new T3.Mesh(new T3.CircleGeometry(1.25,40),new T3.MeshStandardMaterial({map:tex(256,256,(c)=>{['#e4572e','#ffe8c7','#2a9d8f','#ffe8c7','#f4a261'].forEach((k,i)=>{c.fillStyle=k;c.beginPath();c.arc(128,128,128-i*25,0,7);c.fill();});}),roughness:1}));rug.rotation.x=-Math.PI/2;rug.position.set(-1.6,.012,-.75);rug.receiveShadow=true;scene.add(rug);
 cyl(.48,.48,.05,wood,-1.6,.42,-.8);for(let i=0;i<3;i++)cyl(.025,.025,.4,dark,-1.6+Math.cos(i*2.1)*.33,.2,-.8+Math.sin(i*2.1)*.33);
 cyl(.055,.045,.1,white,-1.45,.5,-.7);box(.26,.035,.18,M(0x4d7cc7),-1.75,.46,-.88).rotation.y=.4;block(-2.05,-1.15,-1.25,-.35);
 const bs=new T3.Group();bs.position.set(-3.74,0,-1.3);scene.add(bs);box(.34,1.9,1.3,wood,0,.95,0,bs);
 const bc=[0xe4572e,0x2a9d8f,0xf4a261,0x457b9d,0xe9c46a,0x9b5de5,0x6a994e];for(let r=0;r<4;r++){box(.28,.36,1.16,dark,.05,.3+r*.45,0,bs);let z=-.52;for(let i=0;i<9&&z<.5;i++){const w=.05+((i*7+r*3)%4)*.014,h=.22+((i*5+r)%4)*.03;if((i+r*2)%7!==5)box(.2,h,w,M(bc[(i*3+r)%7]),.12,.13+r*.45+h/2,z+w/2,bs);z+=w+.012;}}block(-4,-3.5,-2,-.6);
 cyl(.17,.19,.04,dark,.45,.02,-2.5);cyl(.018,.018,1.5,dark,.45,.77,-2.5);const shadeM=new T3.MeshStandardMaterial({color:0xfff0cf,emissive:0xffc46b,emissiveIntensity:0,side:T3.DoubleSide});cyl(.15,.25,.3,shadeM,.45,1.6,-2.5);block(.2,.7,-2.75,-2.25);
 cyl(.2,.15,.34,pot,-3.5,.17,2.45);for(let i=0;i<9;i++){const l=new T3.Mesh(new T3.SphereGeometry(.3,10,8),leaf);l.scale.set(.28,1,.1);const a=i*.7;l.position.set(-3.5+Math.cos(a)*.17,.68+(i%3)*.12,2.45+Math.sin(a)*.17);l.rotation.set(Math.sin(a)*.5,-a,-Math.cos(a)*.5);l.castShadow=true;scene.add(l);}block(-3.8,-3.2,2.15,2.8);
 const pic=(x,y,z,w,h,ry,fn)=>{const g=new T3.Group();g.position.set(x,y,z);g.rotation.y=ry;scene.add(g);box(w+.08,h+.08,.04,wood,0,0,0,g);const p=new T3.Mesh(new T3.PlaneGeometry(w,h),new T3.MeshStandardMaterial({map:tex(256,Math.round(256*h/w),fn),roughness:1}));p.position.z=.025;g.add(p);};
 const hill=(c,w,h)=>{c.fillStyle='#ffe0b5';c.fillRect(0,0,w,h);c.fillStyle='#e4572e';c.beginPath();c.arc(w*.65,h*.38,h*.17,0,7);c.fill();c.fillStyle='#2a9d8f';c.beginPath();c.ellipse(w*.25,h*1.05,w*.5,h*.45,0,0,7);c.fill();c.fillStyle='#1d5c63';c.beginPath();c.ellipse(w*.85,h*1.1,w*.5,h*.4,0,0,7);c.fill();};
 const fish=(c,w,h)=>{c.fillStyle='#d7eef2';c.fillRect(0,0,w,h);for(const [x,y,k] of [[.35,.35,'#f4a261'],[.65,.62,'#457b9d']]){c.fillStyle=k;c.beginPath();c.ellipse(w*x,h*y,w*.17,h*.11,0,0,7);c.fill();c.beginPath();c.moveTo(w*(x+.14),h*y);c.lineTo(w*(x+.26),h*(y-.1));c.lineTo(w*(x+.26),h*(y+.1));c.fill();c.fillStyle='#fff';c.beginPath();c.arc(w*(x-.09),h*(y-.02),5,0,7);c.fill();}};
 pic(.35,1.6,-2.92,.62,.5,0,hill);pic(-1.6,1.55,2.92,1,.7,Math.PI,fish);
 // 부엌 쪽(남쪽 벽): 낮은 찬장과 주전자
 box(1.5,.8,.5,white,.3,.4,2.68);box(1.56,.05,.56,wood,.3,.82,2.67);for(const x of[-.05,.65])box(.16,.025,.03,dark,x,.6,2.42);ball(.13,M(0x457b9d),.05,.96,2.65);cyl(.05,.04,.1,white,.45,.9,2.6);cyl(.05,.04,.1,white,.62,.9,2.7);block(-.5,1.2,2.35,3);
 // 침실: 침대·협탁·책상
 box(1.5,.3,2.05,wood,3.1,.2,-1.95);box(1.42,.2,1.95,white,3.1,.44,-1.95);box(1.46,.1,1.25,M(0x7aa6d8),3.1,.55,-1.5);box(1.5,.9,.1,wood,3.1,.55,-2.9);for(const x of[2.75,3.45]){const p=box(.56,.14,.36,white,x,.62,-2.6);p.rotation.x=.25;}block(2.3,4,-3,-.85);
 box(.42,.46,.4,wood,2.02,.23,-2.7);const sh2=cyl(.08,.13,.16,shadeM,2.02,.72,-2.7);cyl(.02,.05,.18,dark,2.02,.55,-2.7);block(1.8,2.25,-3,-2.45);
 box(1.3,.05,.6,wood,3.1,.74,2.55);for(const x of[2.52,3.68])for(const z of[2.32,2.78])box(.05,.72,.05,dark,x,.36,z);box(.42,.05,.42,sofa2,3.1,.45,1.95);box(.42,.45,.05,sofa2,3.1,.7,1.74);for(const x of[2.94,3.26])for(const z of[1.8,2.1])box(.04,.43,.04,dark,x,.22,z);
 box(.3,.04,.22,M(0xe4572e),2.8,.79,2.55);cyl(.05,.05,.12,M(0x2a9d8f),3.45,.82,2.6);block(2.4,3.8,1.65,3);
 pic(3.1,1.6,2.92,.7,.52,Math.PI,hill);
 // 빛
 const hemi=new T3.HemisphereLight(0xffffff,0xf0dcc0,.8),sun=new T3.DirectionalLight(0xfff0d0,1),lamp=new T3.PointLight(0xffb866,0,9,1.6),lamp2=new T3.PointLight(0xffb866,0,6,1.6);
 sun.position.set(-4.5,6.5,-9);sun.target.position.set(-1,0,0);scene.add(hemi,sun,sun.target,lamp,lamp2);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-7,right:7,top:6,bottom:-6,near:1,far:24});sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;
 ceil.castShadow=true;ceil.material.side=T3.DoubleSide;
 lamp.position.set(.4,1.62,-2.3);lamp2.position.set(2.05,.95,-2.5);renderer.shadowMap.needsUpdate=true;
 const dayC=new T3.Color(0xa9dcf5),nightC=new T3.Color(0x111a38),yardD=new T3.Color(0x86c06c),yardN=new T3.Color(0x27453d);scene.background=dayC.clone();
 const S={x:0,z:0,h:0,p:0,v:0,w:0};let night=0,nt=0,walked=0;const K={u:0,d:0,l:0,r:0};
 function reset(){S.x=-.3;S.z=1.75;S.h=.42;S.p=-.1;S.v=S.w=0;walked=0;}reset();
 const keymap={ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
 cv.addEventListener('keydown',e=>{const k=keymap[e.code];if(k){K[k]=1;e.preventDefault();}});
 cv.addEventListener('keyup',e=>{const k=keymap[e.code];if(k){K[k]=0;e.preventDefault();}});
 cv.addEventListener('blur',()=>{K.u=K.d=K.l=K.r=0;});
 let drag=null;cv.style.touchAction='pan-y';
 cv.addEventListener('pointerdown',e=>{cv.focus({preventScroll:true});drag=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId);});
 cv.addEventListener('pointermove',e=>{if(!drag)return;S.h+=(e.clientX-drag[0])*.005;S.p=Math.max(-.6,Math.min(.5,S.p+(e.clientY-drag[1])*.003));drag=[e.clientX,e.clientY];});
 for(const n of['pointerup','pointercancel'])cv.addEventListener(n,()=>{drag=null;});
 document.querySelectorAll('#xd2 .pad button').forEach(b=>{const k=b.dataset.k,on=e=>{e.preventDefault();K[k]=1;},off=()=>{K[k]=0;};
  b.addEventListener('pointerdown',on);for(const n of['pointerup','pointerleave','pointercancel'])b.addEventListener(n,off);b.addEventListener('contextmenu',e=>e.preventDefault());
  b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')on(e);});b.addEventListener('keyup',off);b.addEventListener('blur',off);});
 const pick=(box,fn)=>document.querySelectorAll(box+' button').forEach(b=>b.onclick=()=>{document.querySelectorAll(box+' button').forEach(o=>o.setAttribute('aria-pressed',String(o===b)));fn(b.dataset.c);});
 const want={wall:wall.color.clone(),sofa:sofa.color.clone()};pick('#xwall2',c=>want.wall.set(c));pick('#xsofa2',c=>want.sofa.set(c));
 $('night2').onclick=e=>{night=1-night;e.currentTarget.textContent=night?'☀️ 낮으로':'🌙 밤으로';e.currentTarget.setAttribute('aria-pressed',String(!!night));};
 $('reset2').onclick=()=>{reset();cv.focus({preventScroll:true});};
 document.querySelectorAll('#xd2 .xc [disabled]').forEach(b=>b.disabled=false);
 const hit=(x,z)=>{const r=.24;return solid.some(([a,b,c,d])=>x>a-r&&x<b+r&&z>c-r&&z<d+r);};
 let last=0;
 demos.house={frame(t){
  const dt=Math.min(.05,last?t-last:.016);last=t;
  const r=cv.getBoundingClientRect();if(r.width&&(cv._w!==r.width||cv._h!==r.height)){cv._w=r.width;cv._h=r.height;renderer.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix();}
  const e=Math.min(1,dt*9);S.v+=((K.u-K.d)*1.9-S.v)*e;S.w+=((K.l-K.r)*1.7-S.w)*e;S.h+=S.w*dt;
  const nx=S.x-Math.sin(S.h)*S.v*dt,nz=S.z-Math.cos(S.h)*S.v*dt,ox=S.x,oz=S.z;if(!hit(nx,S.z))S.x=nx;if(!hit(S.x,nz))S.z=nz;walked+=Math.hypot(S.x-ox,S.z-oz);
  cam.position.set(S.x,1.5+Math.sin(walked*7)*.018,S.z);cam.rotation.set(S.p,S.h,0);
  nt+=(night-nt)*Math.min(1,dt*2);const d=1-nt;sun.intensity=1.15*d;hemi.intensity=.3+.6*d;hemi.color.setRGB(.62+.38*d,.7+.3*d,1);lamp.intensity=1.5*nt;lamp2.intensity=1.1*nt;shadeM.emissiveIntensity=1.1*nt;moon.material.opacity=nt;scene.background.copy(dayC).lerp(nightC,nt);yard.material.color.copy(yardD).lerp(yardN,nt);
  const c=Math.min(1,dt*5);wall.color.lerp(want.wall,c);sofa.color.lerp(want.sofa,c);sofa2.color.copy(sofa.color).offsetHSL(0,0,.05);
  cb.scale.y=.75+Math.sin(t*1.8)*.035;
  renderer.render(scene,cam);
  const m=`${S.x>1.2?'침실':S.z>1.9&&S.x>-.8?'찬장 앞':'거실'} · ${night?'밤':'낮'} · 걸은 거리 ${walked.toFixed(1)}m`;if($('h2').textContent!==m)$('h2').textContent=m;
 }, ok:true,S,hit,K};
}
$('on2').onclick=()=>{const b=$('on2');b.disabled=true;b.textContent='불러오는 중…';const s=document.createElement('script');s.src='/vendor/three-r147.min.js';s.onload=()=>{b.remove();$('cover2').remove();initHouse();$('c2').focus({preventScroll:true});};s.onerror=()=>{s.remove();b.textContent='불러오지 못했어요 — 다시 누르기';b.disabled=false;};document.head.appendChild(s);};

/* 3. 이름마다 다른 수료 축하 영상 — 틀 하나, 이름 100개 */
(function(){
 const cv=$('c3');const ctx=cv.getContext('2d');
 const FA=['김','이','박','최','정','강','조','윤','장','한'],GI=['하늘','도윤','서아','지호','은별','민재','가람','유나','태오','소미'];
 const CO=[['도자기 빚기','🏺',18],['목공 첫걸음','🪚',32],['집에서 빵 굽기','🥖',40],['수채화','🎨',200],['우쿨렐레','🎸',150],['필름 사진','📷',250],['베란다 텃밭','🌱',110],['손뜨개','🧶',335],['커피 내리기','☕',22],['생활 수영','🏊',190]];
 function hs(s){let h=2166136261;for(const c of s){h^=c.codePointAt(0);h=Math.imul(h,16777619);}h^=h>>>15;h=Math.imul(h,2246822519);return (h^h>>>13)>>>0;}
 const mk=(name,ci)=>{const h=hs(name);return{name,co:CO[ci][0],emo:CO[ci][1],hue:CO[ci][2],att:84+h%17,seed:h};};
 const P=[];for(let i=0;i<10;i++)for(let j=0;j<10;j++)P.push(mk(FA[i]+GI[j],(i+j*3)%10));
 const sel=$('sel3');P.forEach((s,i)=>{const o=document.createElement('option');o.value=i;o.textContent=`${i+1}. ${s.name} · ${s.co}`;sel.appendChild(o);});
 let cur=P[0],grid=false,custom=null,t0=-1;
 const setGrid=g=>{grid=g;$('grid3').classList.toggle('on',g);$('grid3').setAttribute('aria-pressed',String(g));$('h3').style.visibility=g?'hidden':'';$('grid3').textContent=g?'↩ 한 편 크게':'🧮 100편 한꺼번에';t0=-1;};
 sel.onchange=()=>{custom=null;$('name3').value='';cur=P[+sel.value];setGrid(false);};
 $('next3').onclick=()=>{sel.value=(+sel.value+1)%100;sel.onchange();};
 $('grid3').onclick=()=>setGrid(!grid);
 $('name3').oninput=e=>{const v=e.target.value.trim();custom=v?mk(v,hs(v)%10):null;setGrid(false);};
 const cl=x=>Math.max(0,Math.min(1,x)),ease=x=>1-Math.pow(1-cl(x),3),back=x=>{x=cl(x)-1;return 1+2.4*x*x*x+1.4*x*x;};
 const rr=(x,y,w,h,r)=>{ctx.beginPath();ctx.roundRect?ctx.roundRect(x,y,w,h,r):ctx.rect(x,y,w,h);};
 const F=(px,wt)=>`${wt||800} ${px}px ${FONT}`;
 const cap=(x,y,s,a)=>{ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(s,s);ctx.fillStyle='#1f2a44';ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(34,-2);ctx.lineTo(0,12);ctx.lineTo(-34,-2);ctx.closePath();ctx.fill();ctx.fillStyle='#2d3b5e';ctx.beginPath();ctx.moveTo(-17,6);ctx.lineTo(0,13);ctx.lineTo(17,6);ctx.lineTo(17,18);ctx.quadraticCurveTo(0,28,-17,18);ctx.closePath();ctx.fill();ctx.strokeStyle='#ffd166';ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(26,4);ctx.lineTo(26,20);ctx.stroke();ctx.restore();};
 function big(s,t){ // 960×540 한 편, 7초
  const H=s.hue;ctx.fillStyle=`hsl(${H} 58% 34%)`;ctx.fillRect(0,0,960,540);
  ctx.save();ctx.translate(480,300);ctx.rotate(t*.05);ctx.fillStyle=`hsl(${H} 60% 40%)`;for(let i=0;i<14;i++){ctx.rotate(Math.PI/7);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-70,-720);ctx.lineTo(70,-720);ctx.fill();}ctx.restore();
  for(let i=0;i<11;i++){const x=i*96,y=26+Math.sin((i%11)/10*Math.PI)*26,q=back((t-i*.05)/.5);ctx.save();ctx.translate(x,y);ctx.scale(q,q);ctx.fillStyle=['#ffd166','#ff8fa3','#8ce0d0','#fff'][i%4];ctx.beginPath();ctx.moveTo(-26,0);ctx.lineTo(26,0);ctx.lineTo(0,46);ctx.fill();ctx.restore();}
  // 두루마리가 아래로 펼쳐진다
  const k=ease((t-.4)/1),hh=350*k,X=150,Y=108;ctx.fillStyle='rgba(0,0,0,.25)';rr(X+10,Y+12,660,hh+12,10);ctx.fill();ctx.save();ctx.beginPath();ctx.rect(X,Y,660,hh);ctx.clip();ctx.fillStyle='#fff8e7';ctx.fillRect(X,Y,660,350);ctx.strokeStyle=`hsl(${H} 45% 62%)`;ctx.lineWidth=3;ctx.strokeRect(X+16,Y+22,628,306);ctx.lineWidth=1;ctx.strokeRect(X+22,Y+28,616,294);
  ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fillStyle=`hsl(${H} 50% 34%)`;ctx.font=F(25,900);ctx.fillText('수 료 증',X+52,Y+76);ctx.font=F(21,700);ctx.fillStyle='#5b5346';ctx.fillText(`「${s.co}」 과정`,X+52,Y+206,330);
  ctx.globalAlpha=ease((t-2.4)/.5);ctx.fillText('끝까지 해낸 당신을 축하합니다',X+52,Y+240,330);ctx.globalAlpha=1;
  let x=X+52;ctx.font=F(62,900);const full=ctx.measureText(s.name).width,sc=Math.min(1,330/full);[...s.name].forEach((c,i)=>{const q=back((t-1.25-i*.16)/.35),w=ctx.measureText(c).width*sc;if(t>1.25+i*.16){ctx.save();ctx.translate(x+w/2,Y+158);ctx.scale(sc*q,sc*q);ctx.textAlign='center';ctx.fillStyle='#23201a';ctx.fillText(c,0,0);ctx.restore();}x+=w;});
  // 출석률 고리
  const a=s.att*ease((t-2.1)/1.3),cx=X+506,cy=Y+146;ctx.lineWidth=20;ctx.strokeStyle='#eadfc6';ctx.beginPath();ctx.arc(cx,cy,74,0,7);ctx.stroke();ctx.strokeStyle=`hsl(${H} 62% 44%)`;ctx.lineCap='round';if(a>.5){ctx.beginPath();ctx.arc(cx,cy,74,-Math.PI/2,-Math.PI/2+a/100*Math.PI*2);ctx.stroke();}ctx.textAlign='center';ctx.fillStyle='#23201a';ctx.font=F(40,900);ctx.fillText(Math.round(a)+'%',cx,cy+10);ctx.font=F(17,800);ctx.fillStyle='#6b6251';ctx.fillText('출석률',cx,cy+34);
  ctx.font='76px sans-serif';const eq=back((t-1.9)/.5);if(eq>0){ctx.save();ctx.translate(X+98,Y+290);ctx.scale(eq,eq);ctx.rotate(Math.sin(t*2.4)*.08);ctx.textBaseline='middle';ctx.fillText(s.emo,0,-4);ctx.restore();}
  ctx.font=F(15,700);ctx.fillStyle='#857a66';ctx.textAlign='left';ctx.fillText('이름·과정·출석률은 모두 가상입니다',X+152,Y+304);ctx.restore();
  ctx.fillStyle=`hsl(${H} 45% 26%)`;rr(X-18,Y-14,696,24,12);ctx.fill();rr(X-18,Y+hh-10,696,24,12);ctx.fill();
  // 도장 쿵
  const st=cl((t-3.5)/.16);if(t>3.5){ctx.save();ctx.translate(X+572,Y+278);ctx.rotate(-.16);const q=1+(1-st)*1.6;ctx.scale(q,q);ctx.globalAlpha=st;ctx.fillStyle='#d23b2f';ctx.beginPath();for(let i=0;i<32;i++){const r=i%2?46:52,g=i/16*Math.PI;ctx.lineTo(Math.cos(g)*r,Math.sin(g)*r);}ctx.fill();ctx.strokeStyle='#fff3d6';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,38,0,7);ctx.stroke();ctx.fillStyle='#fff3d6';ctx.textAlign='center';ctx.font=F(28,900);ctx.fillText('수료',0,10);ctx.restore();}
  // 학사모와 색종이: 이름마다 흩날리는 모양이 다르다
  const u=t-3.7;if(u>0){for(let i=0;i<5;i++){const g=((s.seed>>i*3)%100)/100,vx=(i-2)*88+(g-.5)*70,vy=-620-g*160;cap(480+vx*u,560+vy*u+430*u*u,1.25,u*(1.5+g*3)*(i%2?1:-1));}
   for(let i=0;i<70;i++){const g=hs(s.name+i),f=g%1000/1000,x=(g>>>10)%960,v=(g>>>20)%1000/1000,y=-30-f*300+u*(170+v*210);ctx.save();ctx.translate(x+Math.sin(u*3+f*9)*18,y);ctx.rotate(u*4+f*9);ctx.fillStyle=['#ffd166','#ff8fa3','#8ce0d0','#ffffff','#9ec5ff'][g%5];ctx.fillRect(-6,-4*Math.abs(Math.cos(u*6+f*8)),12,8*Math.abs(Math.cos(u*6+f*8))+1);ctx.restore();}}
 }
 function mini(s,x,y,w,h,t){const H=s.hue,k=ease(t/.5);if(k<=0)return;ctx.save();ctx.translate(x+w/2,y+h/2);ctx.scale(k,k);ctx.translate(-w/2,-h/2);ctx.fillStyle=`hsl(${H} 56% 38%)`;rr(0,0,w,h,w*.05);ctx.fill();ctx.fillStyle='#fff8e7';ctx.fillRect(w*.08,h*.12,w*.84,h*.76);
  ctx.textAlign='left';ctx.textBaseline='middle';ctx.font=`${h*.3}px sans-serif`;ctx.fillText(s.emo,w*.12,h*.34);ctx.fillStyle='#23201a';ctx.font=F(h*.23,900);ctx.fillText(s.name,w*.42,h*.35,w*.48);const a=s.att*ease((t-.5)/1.2);ctx.fillStyle='#eadfc6';rr(w*.13,h*.64,w*.5,h*.1,h*.05);ctx.fill();ctx.fillStyle=`hsl(${H} 62% 44%)`;rr(w*.13,h*.64,w*.5*a/100,h*.1,h*.05);ctx.fill();ctx.fillStyle='#23201a';ctx.font=F(h*.15,800);ctx.fillText(Math.round(a)+'%',w*.67,h*.7);ctx.restore();}
 demos.class={frame(t){
  const r=cv.getBoundingClientRect(),W=Math.round(r.width*DPR),Hh=Math.round(r.height*DPR);if(cv.width!==W||cv.height!==Hh){cv.width=W;cv.height=Hh;}
  if(t0<0)t0=t;const s=custom||cur;ctx.setTransform(W/960,0,0,Hh/540,0,0);
  if(!grid)big(s,(t-t0)%7.4);else{ctx.fillStyle='#16203a';ctx.fillRect(0,0,960,540);for(let i=0;i<100;i++){const c=i%10,q=Math.floor(i/10);mini(P[i],c*96+3,q*54+2,90,50,(t-t0)%8-(c+q)*.07);}}
  const m=grid?'같은 틀 · 이름 100개 → 100편':custom?'직접 친 이름 → 바로 새 영상':`${(+sel.value)+1} / 100편`;if($('h3').textContent!==m)$('h3').textContent=m;
 }, ok:true};
})();

/* 4. 동물 악단 — 소리는 브라우저가 직접 만들고, 그 소리 시간에 맞춰 움직인다 */
(function(){
 const cv=$('c4');const ctx=cv.getContext('2d');
 const NAME=['도','레','미','파','솔','라','시','도'],COL=['#ef5350','#ff9f43','#ffd54f','#7bc86c','#4db6ac','#4f9de8','#8e7cf0','#ef6fa8'],HZ=[523.25,587.33,659.26,698.46,783.99,880,987.77,1046.5];
 // 「작은 별」(오래된 프랑스 민요 가락): [건반, 박]
 const A=[[0,1],[0,1],[4,1],[4,1],[5,1],[5,1],[4,2],[3,1],[3,1],[2,1],[2,1],[1,1],[1,1],[0,2]],B=[[4,1],[4,1],[3,1],[3,1],[2,1],[2,1],[1,2]];
 const song=[];let b=0;for(const [n,l] of [...A,...B,...B,...A]){song.push({b,w:'r',n,l});b+=l;}const END=b;
 const BASS='CCFCFCGCCFCGCFCGCCFCFCGC',BH={C:130.81,F:174.61,G:98};[...BASS].forEach((c,i)=>song.push({b:i*2,w:'c',n:c,l:2}));
 for(let i=0;i<END;i++){song.push({b:i,w:'b',n:i%2,l:1});song.push({b:i+.5,w:'f',n:0,l:.5});}song.sort((p,q)=>p.b-q.b);
 let ac=null,out=null,noise=null,bpm=110,playing=false,a0=0,b0=0,idx=0,timer=0;const hits={r:[],c:[],b:[],f:[]},fly=[];
 const now=()=>ac?ac.currentTime-Math.min(.2,ac.outputLatency||0):performance.now()/1000;
 const clock=()=>ac?ac.currentTime:performance.now()/1000,beat=t=>b0+(t-a0)*bpm/60,at=x=>a0+(x-b0)*60/bpm;
 function audio(){if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ac=new C();out=ac.createGain();out.gain.value=$('mute4').checked?.5:0;const lim=ac.createDynamicsCompressor();out.connect(lim);lim.connect(ac.destination);
   noise=ac.createBuffer(1,ac.sampleRate*.3,ac.sampleRate);const d=noise.getChannelData(0);let s=9;for(let i=0;i<d.length;i++){s=(s*16807)%2147483647;d[i]=s/1073741823-1;}}
  if(ac.state==='suspended')ac.resume();}
 function tone(f,t,dur,type,vol,f2){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.004);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g);g.connect(out);o.start(t);o.stop(t+dur+.02);}
 function hiss(t,dur,vol,hz){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;f.type='highpass';f.frequency.value=hz;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(f);f.connect(g);g.connect(out);s.start(t);s.stop(t+dur);}
 function sound(e,t){if(!ac)return;
  if(e.w==='r'){tone(HZ[e.n],t,.9,'sine',.5);tone(HZ[e.n]*3.93,t,.16,'sine',.12);}
  else if(e.w==='c')tone(BH[e.n],t,.75,'triangle',.55);
  else if(e.w==='b'){if(e.n)hiss(t,.14,.22,1400);else tone(130,t,.22,'sine',.8,48);}
  else hiss(t,.06,.1,6000);}
 const mark=(e,t)=>{const L=hits[e.w];L.push({t,n:e.n});if(L.length>12)L.shift();if(e.w==='r'){fly.push({t,n:e.n});if(fly.length>24)fly.shift();}};
 const label=()=>{$('play4').textContent=playing?'■ 멈추기':'▶ 「작은 별」 연주';$('play4').classList.toggle('on',playing);};
 function stop(){playing=false;clearInterval(timer);label();}
 function tick(){if(document.hidden||!vis.has('band')){stop();return;}const t=clock();
  while(idx<song.length&&at(song[idx].b)<t+.12){const e=song[idx++],w=Math.max(t,at(e.b));sound(e,w);mark(e,w);}
  if(beat(t)>END+.6)stop();}
 function start(){audio();a0=clock()+.35;b0=0;idx=0;playing=true;for(const k in hits)hits[k].length=0;label();timer=setInterval(tick,25);}
 $('play4').onclick=()=>playing?stop():start();
 $('bpm4').oninput=e=>{const t=clock(),x=beat(t);bpm=+e.target.value;a0=t;b0=x;$('bpmv4').textContent=bpm;};
 $('mute4').onchange=e=>{if(out)out.gain.value=e.target.checked?.5:0;};
 const keys=[...document.querySelectorAll('#xkeys4 button')];let pressed=0;
 function hit(n){audio();const e={w:'r',n};pressed++;sound(e,clock());mark(e,now());const k=keys[n];k.classList.add('hit');setTimeout(()=>k.classList.remove('hit'),140);}
 keys.forEach((k,i)=>{k.addEventListener('pointerdown',e=>{e.preventDefault();k.focus({preventScroll:true});hit(i);});k.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();hit(i);}});});
 const byNum=e=>{const n=+e.key;if(n>=1&&n<=8&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();hit(n-1);}};
 cv.addEventListener('keydown',byNum);$('keys4').addEventListener('keydown',byNum);
 cv.addEventListener('pointerdown',e=>{const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*960,y=(e.clientY-r.top)/r.height*540,n=Math.floor((x-BX)/BW);if(n>=0&&n<8&&y>370&&y<500)hit(n);});

 const BX=304,BW=44,barX=n=>BX+n*BW+BW/2,barTop=n=>398+n*3;
 const E=(x,y,a,q,c,r)=>{ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,a,q,r||0,0,7);ctx.fill();},L=(pts,w,c)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap=ctx.lineJoin='round';ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke();},R=(x,y,w,h,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.roundRect?ctx.roundRect(x,y,w,h,r):ctx.rect(x,y,w,h);ctx.fill();};
 const ago=(w,t)=>{let m=9;for(const h of hits[w])if(h.t<=t)m=Math.min(m,t-h.t);return m;},lastN=(w,t)=>{let n=null;for(const h of hits[w])if(h.t<=t)n=h.n;return n;};
 const kick=a=>Math.exp(-a*9);
 const next=(w,t,f)=>{if(!playing)return null;const x=beat(t);for(const e of song)if(e.w===w&&e.b>x&&(!f||f(e)))return{t:at(e.b),n:e.n};return null;};
 function face(x,y,s,o,sing,t,ph){const bl=((t+ph)%3.4)<.12?.12:1;for(const k of[-1,1]){E(x+k*s*.36,y-s*.05,s*.085,s*.12*bl,'#2b1d16');if(bl===1)E(x+k*s*.36+s*.03,y-s*.1,s*.03,s*.035,'#fff');E(x+k*s*.56,y+s*.2,s*.12,s*.075,o.cheek);}
  if(o.snout)E(x,y+s*.24,s*.3,s*.22,o.snout);E(x,y+s*.13,s*.09,s*.06,o.nose);if(sing>.08)E(x,y+s*.36,s*.12,s*(.05+.16*sing),'#8c2f39');else{ctx.strokeStyle='#2b1d16';ctx.lineWidth=s*.045;ctx.beginPath();ctx.arc(x,y+s*.24,s*.12,.3,2.84);ctx.stroke();}}
 // 팔 끝이 다음에 칠 곳으로 미리 옮겨 가고, 소리 나는 순간에 닿는다
 function mallet(side,t){const on=n=>side<0?n<4:n>3;let p={t:-9,n:side<0?1:6};for(const h of hits.r)if(h.t<=t&&on(h.n))p=h;const q=next('r',t,e=>on(e.n)),a=t-p.t;let x=barX(p.n),y=barTop(p.n),up=Math.min(1,a/.13);if(q&&q.t-t<.3){const span=Math.min(.3,Math.max(.05,q.t-p.t)),k=Math.max(0,1-(q.t-t)/span);const m=k*k*(3-2*k);x+=(barX(q.n)-x)*m;y+=(barTop(q.n)-y)*m;up=Math.min(up,1-Math.pow(k,4));}return[x,y-3-up*34];}
 demos.band={frame(){
  const r=cv.getBoundingClientRect(),pw=Math.round(r.width*DPR),ph=Math.round(r.height*DPR);if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph;}
  const t=now();ctx.setTransform(pw/960,0,0,ph/540,0,0);const sw=playing?Math.sin(beat(t)*Math.PI)*5:Math.sin(t*1.6)*2;
  const g=ctx.createLinearGradient(0,0,0,400);g.addColorStop(0,'#1f4e79');g.addColorStop(1,'#f7b27a');ctx.fillStyle=g;ctx.fillRect(0,0,960,540);E(770,250,70,70,'#ffe2a8');
  for(const [x,h,c] of [[40,250,'#2c5d5c'],[150,200,'#356f66'],[270,230,'#2c5d5c'],[400,180,'#356f66'],[560,215,'#2c5d5c'],[690,170,'#356f66'],[840,240,'#2c5d5c'],[930,190,'#356f66']]){ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(x,400-h);ctx.lineTo(x+78,410);ctx.lineTo(x-78,410);ctx.fill();}
  E(480,470,700,100,'#5f9a56');ctx.fillStyle='#b97c4b';ctx.beginPath();ctx.moveTo(60,392);ctx.lineTo(900,392);ctx.lineTo(960,500);ctx.lineTo(0,500);ctx.fill();ctx.fillStyle='#8d5a34';ctx.fillRect(0,500,960,40);for(let i=0;i<9;i++)L([[60+i*105,393],[i*120,500]],1.5,'rgba(90,50,24,.35)');
  L(Array.from({length:21},(_,i)=>[i*48,40+Math.sin(i/20*Math.PI)*58]),2.5,'#21344a');for(let i=1;i<20;i++){const x=i*48,y=48+Math.sin(i/20*Math.PI)*58,on=kick(ago('r',t))*(lastN('r',t)===i%8?1:0);E(x,y,10+on*10,12+on*10,on>.05?`rgba(255,236,150,${.4+on*.5})`:'rgba(255,220,140,.25)');E(x,y,6,8,COL[i%8]);}
  // 곰 — 북
  const kb=kick(ago('b',t)),nb=lastN('b',t);{const x=150,y=268+sw*.6;E(x,y+88,66,74,'#96643e');E(x-42,y-46,20,20,'#96643e');E(x+42,y-46,20,20,'#96643e');E(x-42,y-46,11,11,'#e8b98f');E(x+42,y-46,11,11,'#e8b98f');E(x,y,62,56,'#a8744a');face(x,y,58,{cheek:'rgba(230,110,90,.35)',snout:'#ecc9a2',nose:'#2b1d16'},kb*.7,t,0);
   R(84,384,132,78,12,'#d9453d');ctx.fillStyle='#ffe3b0';for(let i=0;i<6;i++){ctx.beginPath();ctx.moveTo(86+i*22,460);ctx.lineTo(97+i*22,388);ctx.lineTo(108+i*22,460);ctx.fill();}E(150,384+kb*3,70,17,'#fff6e2');ctx.strokeStyle='#8d2b25';ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(150,384,70,17,0,0,7);ctx.stroke();
   const nx=next('b',t);for(const k of[0,1]){const me=nb===k?ago('b',t):9,q=nx&&nx.n===k?Math.max(0,1-(nx.t-t)/.22):0,up=Math.min(Math.min(1,me/.12),1-q*q*q),hx=150+(k?26:-26),hy=380-up*46;L([[x+(k?54:-54),y+62],[x+(k?72:-72),y+88-up*14]],22,'#a8744a');L([[x+(k?72:-72),y+88-up*14],[hx,hy]],7,'#f2d3a0');E(hx,hy,8,8,'#fff');}}
  // 고양이 — 콘트라베이스
  const kc=kick(ago('c',t));{const x=800,y=250-sw*.6;E(x+14,y+108,52,82,'#e8963e');for(const k of[-1,1]){ctx.fillStyle='#f0a652';ctx.beginPath();ctx.moveTo(x+k*52,y-12);ctx.lineTo(x+k*48,y-74);ctx.lineTo(x+k*10,y-44);ctx.fill();}E(x,y,58,52,'#f0a652');for(const k of[-1,0,1])L([[x+k*14,y-48],[x+k*11,y-32]],6,'#c8742a');face(x,y,54,{cheek:'rgba(230,100,90,.4)',nose:'#d8586a'},kc*.8,t,1.3);for(const k of[-1,1])for(const j of[0,1])L([[x+k*30,y+12+j*7],[x+k*62,y+8+j*13]],2,'#fff');
   ctx.save();ctx.translate(722,352);ctx.rotate(-.08+kc*.02);E(0,74,52,46,'#8a4b2a');E(0,14,40,36,'#8a4b2a');E(0,74,44,38,'#b5683c');E(0,14,32,28,'#b5683c');R(-9,-120,18,150,6,'#4a2a1a');E(0,-124,13,12,'#8a4b2a');const v=Math.sin(t*70)*kc*5;for(const k of[-5,0,5]){ctx.strokeStyle='#fff3d6';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(k,-112);ctx.quadraticCurveTo(k+(k?0:v*1.6),0,k,84);ctx.stroke();}R(-18,80,36,7,3,'#4a2a1a');ctx.restore();
   L([[x-34,y+70],[738,y+40],[718,264]],18,'#f0a652');L([[x-24,y+104],[768,390],[728+kc*13,378]],18,'#f0a652');E(728+kc*13,378,11,10,'#fff');E(718,264,11,10,'#fff');}
  // 개구리 — 흔들이
  const kf=kick(ago('f',t));{const x=612,y=316-kf*8;E(x,y+64,36,40,'#5fae4e');E(x,y+68,24,30,'#cfe8a9');for(const k of[-1,1]){E(x+k*20,y-28,14,14,'#6fc05c');E(x+k*20,y-29,9,9,'#fff');E(x+k*20,y-28,5,6,'#2b1d16');E(x+k*28,y+104,20,8,'#5fae4e');}E(x,y,40,32,'#6fc05c');ctx.strokeStyle='#2f5e28';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y-4,20,.35,2.8);ctx.stroke();
   for(const k of[-1,1]){const hx=x+k*50,hy=y+30-kf*24;L([[x+k*28,y+48],[hx,hy]],10,'#5fae4e');ctx.save();ctx.translate(hx,hy-16);ctx.rotate(k*(.3+kf*.5));E(0,0,11,15,k>0?'#ef6fa8':'#4f9de8');R(-2.5,12,5,12,2,'#8a4b2a');ctx.restore();}}
  // 토끼 — 실로폰
  const kr=kick(ago('r',t));{const x=480,y=244+sw;for(const k of[-1,1]){ctx.save();ctx.translate(x+k*24,y-44);ctx.rotate(k*(.14+kr*.14)+sw*.012);E(0,-46,15,52,'#f7f2ec');E(0,-44,7,38,'#f4b6bd');ctx.restore();}E(x,y+92,50,62,'#ece4da');R(x-17,y+46,34,14,6,'#e4572e');E(x,y,60,52,'#f7f2ec');face(x,y,56,{cheek:'rgba(240,130,140,.5)',nose:'#e58a96'},kr,t,2.2);
   R(BX-14,424,BW*8+28,14,6,'#7a4a2a');R(BX-6,470,BW*8+12,12,6,'#7a4a2a');R(BX+4,430,12,78,4,'#7a4a2a');R(BX+BW*8-16,430,12,78,4,'#7a4a2a');
   for(let n=0;n<8;n++){let a=9;for(const h of hits.r)if(h.n===n&&h.t<=t)a=Math.min(a,t-h.t);const q=kick(a),top=barTop(n)+q*5;if(q>.04)R(BX+n*BW-3,top-5,BW-0,500-top-n*5+4,11,`rgba(255,255,220,${q*.8})`);R(BX+n*BW+3,top,BW-6,92-n*6,8,COL[n]);ctx.fillStyle='rgba(255,255,255,.35)';ctx.fillRect(BX+n*BW+8,top+6,5,74-n*6);E(barX(n),top+10,2.6,2.6,'#fff');ctx.fillStyle='#22304a';ctx.textAlign='center';ctx.font=`900 17px ${FONT}`;ctx.fillText(NAME[n],barX(n),top+42);}
   for(const k of[-1,1]){const [mx,my]=mallet(k,t),hx=x+k*62+(mx-x)*.35,hy=my-22;L([[x+k*40,y+66],[hx,hy]],16,'#f7f2ec');L([[hx,hy],[mx,my]],5,'#f2d3a0');E(mx,my,9,9,'#fff');ctx.strokeStyle='#e4572e';ctx.lineWidth=3;ctx.beginPath();ctx.arc(mx,my,8,0,7);ctx.stroke();E(hx,hy,10,10,'#fff');}}
  for(const f of fly){const a=t-f.t;if(a<0||a>1.8)continue;const x=barX(f.n)+Math.sin(a*4+f.n)*14,y=380-a*150;ctx.globalAlpha=1-a/1.8;E(x,y,11,8.5,COL[f.n],-.35);L([[x+10,y-3],[x+10,y-36],[x+22,y-28]],3.6,COL[f.n]);ctx.globalAlpha=1;}
  const n=lastN('r',t),m=playing?`연주 중 · ${Math.max(0,Math.min(END,Math.ceil(beat(t))))}/${END}박 · ${n===null?'시작!':NAME[n]}`:pressed?`내가 친 음 ${pressed}개 · ${NAME[n===null?0:n]}`:'연주를 누르거나 건반을 쳐 보세요';if($('h4').textContent!==m)$('h4').textContent=m;
 }, ok:true,song,hits,stop,now,playing:()=>playing,mallet,barX,barTop};
})();

/* 5. 도미노 줄 — 넘어짐·부딪힘을 실제로 계산 */
(function(){
 const cv=$('c5');const ctx=cv.getContext('2d');
 const W=960,H=540,HT=4.8,TH=.75,G=981,SLOW=4,STEP=1/2400; // 길이 cm, 시간 초. 화면은 4배 느리게
 const FLOOR=430,INERTIA=(HT*HT+TH*TH)/3;
 let gap=2,count=24,th=[],om=[],run=false,done=false,time=0,acc=0,last=0,cam=0,bell=-9,front=0,still=0,log=[];
 const pitch=()=>gap+TH;
 function reset(){th=new Array(count).fill(0);om=new Array(count).fill(0);run=done=false;time=acc=0;front=0;still=0;bell=-9;cam=0;}
 function step(h){
  for(let i=0;i<count;i++){ // 무게가 앞 모서리를 축으로 돌리는 힘
   om[i]+=G/2*(HT*Math.sin(th[i])-TH*Math.cos(th[i]))/INERTIA*h;
   th[i]+=om[i]*h;
   if(th[i]<0){th[i]=0;om[i]=Math.max(0,om[i]);}
   if(th[i]>Math.PI/2){th[i]=Math.PI/2;om[i]=0;}
  }
  const p=pitch();
  for(let k=0;k<6;k++)for(let i=count-2;i>=0;i--){ // 앞 도미노 윗모서리가 다음 도미노 뒷면을 뚫지 못하게
   const a=th[i],b=th[i+1],dist=p*Math.cos(b)-HT*Math.sin(a-b)-TH;
   if(dist>=0)continue;
   const ja=-HT*Math.cos(a-b),jb=HT*Math.cos(a-b)-p*Math.sin(b),m=ja*ja+jb*jb;if(m<1e-6)continue;
   const v=ja*om[i]+jb*om[i+1];
   if(v<0){om[i]-=ja*v/m;om[i+1]-=jb*v/m;}
   th[i]-=ja*dist/m;th[i+1]=Math.min(Math.PI/2,th[i+1]-jb*dist/m);
  }
 }
 function finish(all){
  done=true;run=false;
  const far=(count-1)*pitch();
  log.unshift({gap,count,all,fell:front,time,speed:all?far/time:0});log=log.slice(0,4);showLog();
  if(all)bell=last;
 }
 function showLog(){
  const top=Math.max(1,...log.map(l=>l.speed));
  $('log5').innerHTML=log.length?log.map(l=>`<li><span>간격 ${l.gap.toFixed(1)}cm · ${l.count}개</span>`+(l.all?`<i style="width:${(l.speed/top*45).toFixed(1)}%"></i><b>1초에 ${Math.round(l.speed)}cm</b>`:`<b class="no">${l.fell}개에서 멈춤</b>`)+'</li>').join(''):'<li class="em">첫 도미노를 밀면 넘어지는 빠르기를 재서 여기에 적습니다.</li>';
 }
 showLog();
 function push(){reset();run=true;om[0]=7;}
 $('push5').onclick=push;$('reset5').onclick=reset;
 const read=()=>{gap=+$('gap5').value/10;count=+$('num5').value;$('gapv5').textContent=gap.toFixed(1)+'cm';$('numv5').textContent=count+'개';reset();};
 $('gap5').oninput=read;$('num5').oninput=read;read();
 function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
 demos.domino={frame(t){
  const r=cv.getBoundingClientRect();const pw=Math.round(r.width*DPR),ph=Math.round(r.height*DPR);if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph;}
  const dt=Math.min(.04,last?t-last:.016);last=t;
  if(run){acc+=dt/SLOW;
   while(acc>=STEP&&run){acc-=STEP;step(STEP);time+=STEP;
    while(front<count&&th[front]>.5)front++;
    if(front===count)finish(true);
    else{still=om.every(o=>Math.abs(o)<.02)?still+STEP:0;if(still>.05||time>6)finish(false);}
   }
  }else if(done){let n=Math.round(dt/SLOW/STEP);while(n-->0)step(STEP);}
  // 화면 배율: 줄이 길면 넘어지는 곳을 따라간다
  const len=count*pitch(),s=Math.max(24,Math.min(40,820/(len+HT))),span=(len+HT)*s;
  const max=Math.max(0,span-820),want=Math.min(max,Math.max(0,front*pitch()*s-420));
  cam+=((run||done?want:0)-cam)*Math.min(1,dt*4);
  const ox=(span<=820?(W-span)/2+20:70)-cam;
  ctx.setTransform(pw/W,0,0,ph/H,0,0);
  ctx.fillStyle='#fbe9cf';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#f5dcb6';for(let i=0;i<9;i++)ctx.fillRect(i*120-((cam*.3)%120),0,60,FLOOR);
  for(let k=0;k<6;k++){const x=150+k*560-cam*.5;if(x>W+20||x<-260)continue; // 벽에 걸린 창문
   ctx.fillStyle='#fffaf0';rr(x-12,78,244,164,10);ctx.fill();ctx.save();rr(x,90,220,140,4);ctx.clip();ctx.fillStyle='#a9dcf0';ctx.fillRect(x,90,220,140);
   ctx.fillStyle='#fff';for(const [dx,dy,q] of [[60,130,16],[80,124,20],[102,132,15]]){ctx.beginPath();ctx.arc(x+dx+(t*5+k*40)%150-40,dy,q,0,7);ctx.fill();}
   ctx.fillStyle='#79b86a';ctx.beginPath();ctx.ellipse(x+60,240,120,48,0,0,7);ctx.ellipse(x+190,244,110,60,0,0,7);ctx.fill();ctx.restore();
   ctx.fillStyle='#fffaf0';ctx.fillRect(x+106,90,8,140);ctx.fillRect(x,156,220,8);}
  ctx.fillStyle='#b8764a';ctx.fillRect(0,FLOOR,W,H-FLOOR);
  ctx.fillStyle='#d0905f';ctx.fillRect(0,FLOOR,W,12);
  ctx.strokeStyle='rgba(92,48,24,.25)';ctx.lineWidth=2;for(let i=-1;i<9;i++){const x=i*150-(cam%150);ctx.beginPath();ctx.moveTo(x,FLOOR+12);ctx.lineTo(x-50,H);ctx.stroke();}
  for(let i=0;i<count;i++){
   const x=ox+(i*pitch()+TH)*s,hue=8+i/Math.max(1,count-1)*190;
   ctx.save();ctx.translate(x,FLOOR);
   ctx.fillStyle='rgba(80,40,20,.20)';ctx.beginPath();ctx.ellipse(HT*s*Math.sin(th[i])/2,5,HT*s*(.12+.42*Math.sin(th[i])),4,0,0,7);ctx.fill();
   ctx.rotate(th[i]);
   rr(-TH*s,-HT*s,TH*s,HT*s,Math.min(4,TH*s*.25));ctx.fillStyle=`hsl(${hue} 68% 50%)`;ctx.fill();
   ctx.fillStyle='rgba(255,255,255,.34)';ctx.fillRect(-TH*s*.82,-HT*s*.94,TH*s*.2,HT*s*.88);
   ctx.restore();
  }
  // 끝에 있는 종
  const bx=ox+((count-1)*pitch()+TH+HT*.95)*s,age=t-bell,sw=age<2.4?Math.sin(age*16)*.45*Math.exp(-age*1.6):0,by=FLOOR-HT*s-66;
  ctx.strokeStyle='#6b4630';ctx.lineWidth=7;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(bx+46,FLOOR);ctx.lineTo(bx+46,by);ctx.lineTo(bx,by);ctx.stroke();
  ctx.save();ctx.translate(bx,by);ctx.rotate(sw);ctx.fillStyle='#f0b429';ctx.beginPath();ctx.moveTo(-8,8);ctx.quadraticCurveTo(-24,14,-26,46);ctx.lineTo(26,46);ctx.quadraticCurveTo(24,14,8,8);ctx.closePath();ctx.fill();
  ctx.fillStyle='#8a5a12';ctx.beginPath();ctx.arc(sw*18,51,7,0,7);ctx.fill();ctx.restore();
  if(age<1.4){ctx.strokeStyle=`rgba(214,106,32,${1-age/1.4})`;ctx.lineWidth=4;for(const k of [-1,1])for(let j=0;j<2;j++){ctx.beginPath();ctx.arc(bx,by+30,44+j*16+age*14,k>0?-.5:Math.PI-.5,k>0?.5:Math.PI+.5);ctx.stroke();}}
  const msg=run?`넘어지는 중 · ${front}/${count}개 · 실제 시간 ${time.toFixed(2)}초`:done?(log[0].all?`${count}개 모두 넘어짐 · 실제로는 ${log[0].time.toFixed(2)}초`:`${log[0].fell}개에서 멈춤 · 간격을 좁혀 보세요`):`도미노 ${count}개 · 간격 ${gap.toFixed(1)}cm · 4배 느리게 보기`;
  if($('h5').textContent!==msg)$('h5').textContent=msg;
 }, ok:true,log:()=>log,set:(g,n)=>{$('gap5').value=g*10;$('num5').value=n;read();push();}};
})();

/* 보이는 것만 돌리기 */
const vis=new Set();
const io=new IntersectionObserver(es=>es.forEach(e=>{const k=e.target.dataset.demo;e.isIntersecting?vis.add(k):vis.delete(k);}),{threshold:.05});
document.querySelectorAll('[data-demo]').forEach(s=>io.observe(s));
const errs=[];
function loop(ms){const t=ms/1000;for(const k of vis){const d=demos[k];if(d&&d.ok){try{d.frame(t);}catch(e){d.ok=false;errs.push(k+': '+e.message);console.error(e);}}}requestAnimationFrame(loop);}
requestAnimationFrame(loop);
window.__demos={demos,vis,errs};

/* 복사 */
async function copyText(s){try{await navigator.clipboard.writeText(s);return true;}catch(e){return false;}}
document.querySelectorAll('#extreme .xask .cp').forEach(b=>b.onclick=async()=>{const ok=await copyText(b.previousElementSibling.textContent);b.textContent=ok?'복사됨 ✓':'길게 눌러 직접 복사';setTimeout(()=>b.textContent='복사',1500);});
})();
