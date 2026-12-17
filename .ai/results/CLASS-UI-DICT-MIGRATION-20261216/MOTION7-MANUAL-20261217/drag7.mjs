const task=await createTaskSpace('UI사전 끌어서 닫기 확인'); const p=task.page('p1'); const D='D:/PDS/_tmp/claude-class/motion7/';
await p.goto('http://localhost:4815/u/drag-to-dismiss'); await p.waitForSelector('#frame .dm-root',{timeout:8000});
await p.click('#frame .dm-root > .b'); await p.waitForTimeout(500);
const st=()=>p.evaluate(()=>{const r=document.querySelector('#frame .dm-root'),s=r.querySelector('.sh');return {open:r.classList.contains('open'),tf:s.style.transform,shown:getComputedStyle(s).transform};});
const opened=await st();
const h=await p.evaluate(()=>{const e=document.querySelector('#frame .dm-root .hd');e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};});
await p.mouse.move(h.x,h.y); await p.mouse.down(); for(let k=1;k<=8;k++){ await p.mouse.move(h.x,h.y+k*20); await p.waitForTimeout(30); }
const during=await st(); await p.screenshot({path:D+'drag-to-dismiss-1during.png'});
await p.mouse.up(); await p.waitForTimeout(600); const after=await st(); await p.screenshot({path:D+'drag-to-dismiss-3after.png'});
console.log(JSON.stringify({opened,during,after})); await task.finish({keep:[]});
