import fs from 'node:fs';
let t; try { t=await claimTaskSpace('모션 사전 R5 장면 그림 캡처'); } catch(e) { t=await createTaskSpace('모션 사전 R5 장면 그림 캡처 2'); }
const p=t.pages ? (t.page('p1')) : t.page('p1');await p.cdp('Page.bringToFront');
const out={};
for (const [s,w,h] of [['talk',1920,1080],['hall',1920,1080],['bag',1344,768]]) {
  await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  await p.goto('file:///D:/PDS/_tmp/claude-class/R5-MEDIA/scenes.html?s='+s); await new Promise(r=>setTimeout(r,800));
  const r=await p.cdp('Page.captureScreenshot',{format:'png',clip:{x:0,y:0,width:w,height:h,scale:1}});
  fs.writeFileSync('D:/PDS/_tmp/claude-class/R5-MEDIA/scene-'+s+'.png',Buffer.from(r.data,'base64')); out[s]=r.data.length;
}
await p.cdp('Emulation.clearDeviceMetricsOverride');console.log(JSON.stringify(out));await t.finish({keep:[]});
