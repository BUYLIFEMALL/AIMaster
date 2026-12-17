import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const { INTRO, SETUP } = await import('file:///D:/PDS/_tmp/claude-class/R5-MEDIA/plan.mjs');
const D = 'D:/PDS/_tmp/claude-class/R5-MEDIA', C = D + '/cap', SEG = D + '/seg'; fs.mkdirSync(SEG, { recursive: true });
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
const ENC = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-r', '30', '-an'];
const fade = (d) => `fade=t=in:st=0:d=0.35,fade=t=out:st=${(d - 0.35).toFixed(2)}:d=0.35`;
function seg(kind, name, d, cap, out) {
  if (kind === 'slide') ff(['-loop', '1', '-t', String(d), '-i', `${C}/${name}.png`, '-vf', `scale=1280:720,${fade(d)}`, ...ENC, out]);
  else if (kind === 'still') ff(['-loop', '1', '-t', String(d), '-i', `${C}/${name}.png`, '-loop', '1', '-t', String(d), '-i', `${C}/${cap}.png`, '-filter_complex',
    `[0]scale=2560:1440,zoompan=z='1+0.05*on/${d * 30}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1280x720:fps=30[b];[b][1]overlay=0:0,${fade(d)}`, ...ENC, '-t', String(d), out]);
  else {
    const j = JSON.parse(fs.readFileSync(`${C}/${name}/times.json`, 'utf8')); const L = j.list; let txt = '';
    for (let i = 0; i < L.length; i++) { const nx = i + 1 < L.length ? L[i + 1][1] : L[i][1] + 130; txt += `file '${C}/${name}/${L[i][0]}'\nduration ${((nx - L[i][1]) / 1000).toFixed(3)}\n`; }
    txt += `file '${C}/${name}/${L[L.length - 1][0]}'\n`; fs.writeFileSync(`${SEG}/${name}.txt`, txt);
    const c = j.crop;
    ff(['-f', 'concat', '-safe', '0', '-i', `${SEG}/${name}.txt`, '-loop', '1', '-i', `${C}/${cap}.png`, '-filter_complex',
      `color=c=0xf6efe9:s=1280x720:r=30[bg];[0]crop=${c.w}:${c.h}:${c.x}:${c.y},scale=1040:585,fps=30,format=yuv420p[v];[bg][v]overlay=120:24:shortest=1[m];[m][1]overlay=0:0:shortest=1,trim=duration=${d},setpts=PTS-STARTPTS,${fade(d)}`, ...ENC, out]);
  }
}
for (const [label, plan] of [['intro', INTRO], ['setup', SETUP]]) {
  const parts = []; plan.forEach(([k, n, d, cap], i) => { const o = `${SEG}/${label}-${String(i).padStart(2, '0')}.mp4`; seg(k, n, d, cap, o); parts.push(o); });
  fs.writeFileSync(`${SEG}/${label}.txt`, parts.map((p) => `file '${p}'`).join('\n'));
  ff(['-f', 'concat', '-safe', '0', '-i', `${SEG}/${label}.txt`, '-c', 'copy', '-movflags', '+faststart', `${D}/${label}.mp4`]);
}
console.log('built');
