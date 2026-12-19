// © BUYLIFE. card-overrides.json 의 예시 글·장면 순서를 cards.html · recipes.html · dx.json 에 새긴다(여러 번 돌려도 같은 결과).
//   node scripts/apply-cards.mjs          적용
import { readFileSync, writeFileSync } from 'node:fs';
import { makeResolve, simpleParts, composeParts, partsHtml, partsText, parseFields } from '../public/motion/compose.js';
import { PRE } from '../public/ca-common.js';
const at = (p) => new URL('../' + p, import.meta.url);
const read = (p) => readFileSync(at(p), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const die = (m) => { throw new Error(m); };
const OV = JSON.parse(read('scripts/card-overrides.json'));
const RE = /(<script type="application\/json" id="caData">)([\s\S]*?)(<\/script>)/;
let cards = read('content/pages/cards.html'), rec = read('content/pages/recipes.html');
const DATA = JSON.parse(cards.match(RE)[2]), DX = JSON.parse(read('public/dx.json'));
const g = (d) => ({ ratio: d.ratio || '가로 16:9', color: '', file: '' });
for (const [c, o] of Object.entries(OV)) {
  const d = DATA[c] || die('없는 카드 ' + c);
  for (const [k, v] of Object.entries(o.ex || {})) { const f = d.fields.find((x) => x[0].replace('?', '') === k) || die(`${c} 칸 없음 ${k}`); f[2] = v; }
  const { beats = {}, ...rest } = o.dx || {}; Object.assign(DX[c].dx, rest);
  for (const [i, s] of Object.entries(beats)) (DX[c].dx.beats[i] || die(`${c} 순서 없음 ${i}`)).s = s;
  const a = cards.indexOf(`<article class="ccard" id="${c}"`), z = cards.indexOf('</article>', a); if (a < 0) die('카드 자리 ' + c);
  let art = cards.slice(a, z);
  art = art.replace(/(<p class="ask-txt">)[\s\S]*?(<\/p>)/, (_, x, y) => x + partsHtml(simpleParts(PRE, d.tpl, makeResolve(parseFields(d), {}, g(d))), esc) + y);
  for (const [k, , ex] of d.fields) { const n = k.replace('?', ''); art = art.replace(new RegExp(`(data-f="${n}" placeholder=")[^"]*`), (_, x) => x + '예: ' + esc(ex)); }
  cards = cards.slice(0, a) + art + cards.slice(z);
}
const json = JSON.stringify(DATA).replace(/</g, '\\u003c');
cards = cards.replace(RE, (_, a, b, c) => a + json + c); rec = rec.replace(RE, (_, a, b, c) => a + json + c);
rec = rec.replace(/<article class="rcp"[\s\S]*?<\/article>/g, (r) => {
  const v = (k) => r.match(new RegExp(`data-${k}="([^"]*)"`))[1];
  let out = `${PRE} «${v('title')}» 영상 한 편(${v('len')} · 화면 비율 ${v('ratio')}) 만들어줘. 아래 장면을 순서대로 이어 붙이고, 장면 사이는 자연스럽게 넘겨줘. 가게·회사 이름과 색은 모든 장면에서 같게.`;
  v('steps').split(' ').forEach((c, i) => { const d = DATA[c]; out += `\n${i + 1}) [${c} ${d.name}] ` + partsText(composeParts(d.tpl, makeResolve(parseFields(d), {}, { ratio: '', color: '', file: '' }))); });
  return r.replace(/(<p class="rtxt">)[\s\S]*?(<\/p>)/, (_, a, b) => a + esc(out) + b);
});
writeFileSync(at('content/pages/cards.html'), cards); writeFileSync(at('content/pages/recipes.html'), rec); writeFileSync(at('public/dx.json'), JSON.stringify(DX));
console.log('반영한 카드', Object.keys(OV).length);
