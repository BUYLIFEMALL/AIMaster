const task=await useTaskSpace('UI사전 움직임 7개 눈 확인'); const p=task.page('p1'); const out={};
await p.cdp('Page.bringToFront');
await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
const D='D:/PDS/_tmp/claude-class/motion7/';
const sig=()=>p.evaluate(()=>{const r=document.querySelector('#frame .dm-root');const all=[...r.querySelectorAll('*')];return {cls:r.className+'|'+all.map(e=>e.className&&e.className.baseVal===undefined?e.className:'').join(','),tf:all.map(e=>{const c=getComputedStyle(e);return c.transform+c.opacity+c.filter}).join(';').length+':'+all.map(e=>getComputedStyle(e).transform).filter(t=>t!=='none').join(';'),txt:r.innerText.replace(/\s+/g,' ').slice(0,120),n:all.length};});
const target=async(sel)=>p.evaluate(s=>{const r=document.querySelector('#frame .dm-root');const e=(s?r.querySelector(s):null)||r.querySelector('[onclick],[onpointerdown],[data-act],button,.rp,.lf,a,[draggable]')||r;e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,tag:e.tagName,cls:e.className,txt:(e.innerText||'').slice(0,30)};},sel);
const plan={'press-feedback':{sel:'.ys'},'page-transition':{},'shared-element-transition':{},'ripple-effect':{sel:'.rp'},'count-up-number':{},'drag-to-dismiss':{drag:true},'reduced-motion-toggle':{}};
for(const [slug,o] of Object.entries(plan)){
 await p.goto('http://localhost:4815/u/'+slug); await p.waitForSelector('#frame .dm-root',{timeout:8000}); await p.waitForTimeout(400);
 const t=await target(o.sel||''); const before=await sig(); const r={target:t};
 await p.mouse.move(t.x,t.y); await p.mouse.down(); await p.waitForTimeout(o.drag?50:70);
 if(o.drag){ for(let k=1;k<=6;k++){ await p.mouse.move(t.x+k*25,t.y+k*5); await p.waitForTimeout(30);} }
 const during=await sig(); await p.screenshot({path:D+slug+'-1during.png'});
 await p.mouse.up(); await p.waitForTimeout(250); const mid=await sig(); await p.screenshot({path:D+slug+'-2after250.png'});
 await p.waitForTimeout(900); const end=await sig(); await p.screenshot({path:D+slug+'-3after1150.png'});
 const ch=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);
 r.changedDuring=ch(before,during); r.changedAt250=ch(before,mid); r.changedAt1150=ch(before,end);
 r.before=before.txt; r.at250=mid.txt; r.end=end.txt; r.tfDuring=during.tf.slice(0,200);
 out[slug]=r;
}
console.log(JSON.stringify(out)); await task.finish({keep:[]});
