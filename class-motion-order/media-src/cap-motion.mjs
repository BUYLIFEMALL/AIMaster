import fs from 'node:fs';
const CARD='__CARD__', DIR='D:/PDS/_tmp/claude-class/R5-MEDIA/cap/'+CARD; fs.mkdirSync(DIR,{recursive:true});
const DSF=1.75;
const t=await claimTaskSpace('모션 사전 R5 영상 장면 캡처');const p=t.page('p1');await p.cdp('Page.bringToFront');
await p.cdp('Emulation.setDeviceMetricsOverride',{width:720,height:540,deviceScaleFactor:DSF,mobile:false});
await p.goto('http://127.0.0.1:4560/?r='+Date.now()+'#'+CARD); await new Promise(r=>setTimeout(r,2500));
const rect=await p.evaluate(async(id)=>{const st=document.getElementById(id).querySelector('.st');st.scrollIntoView({block:'center'});await new Promise(r=>setTimeout(r,1500));for(const e of document.querySelectorAll('body *')){if(st.contains(e))continue;const ps=getComputedStyle(e).position;if(ps==='sticky'||ps==='fixed')e.style.visibility='hidden';}await new Promise(r=>setTimeout(r,300));const b=st.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height}},CARD);
const t0=Date.now(); const list=[]; let i=0;
while(Date.now()-t0<8000){ const r=await p.cdp('Page.captureScreenshot',{format:'jpeg',quality:88}); const f=String(i++).padStart(4,'0')+'.jpg'; fs.writeFileSync(DIR+'/'+f,Buffer.from(r.data,'base64')); list.push([f,Date.now()-t0]); }
const crop={x:Math.round(rect.x*DSF),y:Math.round(rect.y*DSF),w:Math.round(rect.w*DSF),h:Math.round(rect.h*DSF)};
fs.writeFileSync(DIR+'/times.json',JSON.stringify({rect,crop,list}));
await p.cdp('Emulation.clearDeviceMetricsOverride');console.log(CARD,JSON.stringify(crop),'frames',list.length);
