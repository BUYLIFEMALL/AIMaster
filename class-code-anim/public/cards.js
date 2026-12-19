// 코드로 만드는 애니메이션 — 카드 동작(움직이는 미리보기 · 칸 채우기 · 간단/자세히 · 복사 · 묶음·찾기 · 레시피)
//   미리보기 그림은 scenes*.js(«시간 t의 순수 함수»). 요청 문장 조립 규칙은 compose.js 를 함께 씀.
import { makeResolve, simpleParts, detailParts, composeParts, partsHtml, partsText, parseFields } from '/motion/compose.js';
import { PRE } from './ca-common.js';
import { register as regScene } from './scenes.js';
import { register as regR } from './scenes-r.js';
import { register as regA } from './scenes-a.js';
import { register as regP } from './scenes-p.js';
import { register as regL } from './scenes-l.js';
import { register as regM } from './scenes-m.js';
import { register as regD } from './scenes-d.js';
import { register as regE } from './scenes-e.js';
import { register as regB } from './scenes-b.js';

const $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const eo = (x) => 1 - Math.pow(1 - clamp(x), 3);
const eio = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
let spring = 2, springUsed = false;   // 체험 무대를 그릴 때만 «튕김» 값으로 바꿔 쓴다
const ebk = (x) => { x = clamp(x); const c = spring; springUsed = true; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const win = (t, a, b) => clamp((t - a) / (b - a));
const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
const PAPER = '#F4F1EA', INK = '#16130E', RED = '#E8442E', YEL = '#FFD400';
// 예시 사진(사람 없는 그림) 세 장 — 내 사진 칸이 있는 카드용
const SAMPLE = [0, 1, 2].map((k) => { const c = document.createElement('canvas'); c.width = 640; c.height = 400; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 640, 400); g.addColorStop(0, ['#F6D7B0', '#BFE3F2', '#D9E8C8'][k]); g.addColorStop(1, ['#C98A5B', '#5E8FB8', '#7FA36A'][k]); x.fillStyle = g; x.fillRect(0, 0, 640, 400);
  x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.arc(180 + k * 120, 170, 90, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 300, 640, 100);
  return c.toDataURL('image/jpeg', 0.85); });
const H = { clamp, eo, eio, ebk, win, h, PAPER, INK, RED, YEL, imgURL: (i = 0) => SAMPLE[i % 3], onImg: (fn) => fn };
const P = {};
[regScene, regR, regA, regP, regL, regM, regD, regE, regB].forEach((r) => { try { r(P, H); } catch (e) { console.error('미리보기 등록 실패', e); } });

const DATA = JSON.parse(($('caData') || {}).textContent || '{}');
const escH = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const pz = $('pause'); const isPaused = () => pz && pz.getAttribute('aria-pressed') === 'true';

// ▶ 미리보기 — 화면에 들어온 카드만 그림
const runs = [];
document.querySelectorAll('.st[data-code]').forEach((st) => {
  const code = st.dataset.code, def = P[code];
  if (!def) { st.innerHTML = '<div class="wait">미리보기 준비 중</div>'; return; }
  runs.push({ st, def, f: null, vis: false, t0: 0 });
});
const io = new IntersectionObserver((es) => es.forEach((e) => { const r = runs.find((x) => x.st === e.target); if (!r) return;
  r.vis = e.isIntersecting; if (r.vis) { if (!r.f) { try { r.f = r.def.init(r.st); } catch (err) { console.error(err); r.st.innerHTML = '<div class="wait">미리보기를 못 띄웠어요</div>'; } } r.t0 = performance.now(); } }), { rootMargin: '150px 0px' });
runs.forEach((r) => io.observe(r.st));
(function loop(now) {
  runs.forEach((r) => { if (!r.vis || !r.f) return; const L = r.def.L || 5;
    const t = isPaused() ? Math.min(L * 0.55, 2.6) : Math.min(((now - r.t0) / 1000) % (L + 0.5), L - 0.001);
    try { r.f(t); } catch (e) { /* 한 장이 틀려도 나머지는 계속 */ } });
  requestAnimationFrame(loop);
})(performance.now());

// 📋 요청 문장
// 카드 페이지에서 채운 칸을 레시피 페이지도 쓴다 — 이 탭에만, 회원 계정별로(탭을 닫으면 사라짐)
const VKEY = 'ca_vals:' + ((document.querySelector('.aim-acc') || {}).textContent || '');
const vals = (() => { try { return JSON.parse(sessionStorage.getItem(VKEY)) || {}; } catch (e) { return {}; } })(), lvl = {};
const keep = () => { try { sessionStorage.setItem(VKEY, JSON.stringify(vals)); } catch (e) { /* 저장이 막혀도 이 화면에서는 그대로 씀 */ } };
let DX = null;
async function loadDx() { if (DX) return DX; try { DX = await (await fetch('dx.json')).json(); } catch (e) { DX = {}; } return DX; }
const gOf = (d) => ({ ratio: d.ratio || '가로 16:9', color: '', file: '' });
function partsOf(code) {
  const d = DATA[code]; const fs = parseFields(d);
  if (lvl[code] === 'd' && DX && DX[code]) return detailParts(PRE, { tpl: d.tpl, len: DX[code].len, dx: DX[code].dx }, fs, vals[code] || {}, gOf(d));
  return simpleParts(PRE, d.tpl, makeResolve(fs, vals[code] || {}, gOf(d)));
}
// 체험 화면에서 고른 빠르기·튕김을 요청 문장 끝에 붙인다(보통이면 붙이지 않음)
const SPRINGS = ['없음', '살짝', '보통', '세게', '아주 세게'], SPV = [0, 1, 2, 3.6, 5.5];
const tuneOf = (code) => ({ sp: 1, bk: 2, ...((vals[code] || {}).__tune || {}) });
function tuneText(code) { const u = tuneOf(code); let o = '';
  if (u.sp !== 1) o += ` 전체 빠르기: 보통의 ${u.sp}배로 ${u.sp > 1 ? '빠르게' : '느리게'}.`;
  if (u.bk !== 2) o += u.bk === 0 ? ' 튕기는 반동: 없이 부드럽게 멈춤.' : ` 튕기는 반동: ${SPRINGS[u.bk]}.`;
  return o; }
const fullParts = (code) => { const tt = tuneText(code); return tt ? [...partsOf(code), { s: tt, k: 'v' }] : partsOf(code); };
const codeOf = (root) => root.dataset.code || root.id;
const rootOf = (el) => el.closest('#play') || el.closest('.ccard');
function paint(root) { const el = root.querySelector('.ask-txt'); if (el) el.innerHTML = partsHtml(fullParts(codeOf(root)), escH); }
document.addEventListener('input', (e) => { const inp = e.target.closest && e.target.closest('.form input'); if (!inp) return;
  const card = rootOf(inp), code = codeOf(card); (vals[code] = vals[code] || {})[inp.dataset.f] = inp.value; keep(); paint(card); });
document.querySelectorAll('.ccard').forEach((card) => { const v = vals[card.id]; if (!v) return; card.querySelectorAll('.form input').forEach((i) => { if (v[i.dataset.f] != null) i.value = v[i.dataset.f]; }); paint(card); });
const toast = $('toast'); let tt = 0;
const say = (m) => { if (!toast) return; toast.textContent = m; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 2200); };
async function copyText(txt) { try { await navigator.clipboard.writeText(txt); return true; } catch (e) {
  try { const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e2) { return false; } } }
document.addEventListener('click', async (e) => {
  const t = e.target.closest && e.target.closest('button'); if (!t) return;
  const card = rootOf(t), code = card && codeOf(card);
  if (card && t.classList.contains('edit-c')) { const f = card.querySelector('.form'); f.hidden = !f.hidden; t.setAttribute('aria-expanded', String(!f.hidden)); if (!f.hidden) { const i = f.querySelector('input'); if (i) i.focus(); } return; }
  if (card && t.dataset.lvl) { if (t.dataset.lvl === 'd') await loadDx(); lvl[code] = t.dataset.lvl;
    card.querySelectorAll('.lvl button').forEach((b) => b.setAttribute('aria-pressed', String(b === t))); paint(card); return; }
  if (card && t.classList.contains('copy-c')) { if (lvl[code] === 'd') await loadDx(); const ok = await copyText(partsText(fullParts(code)));
    if (ok) { t.textContent = '복사됨 ✓'; setTimeout(() => { t.textContent = '📋 복사'; }, 1500); }
    say(ok ? `«${DATA[code].name}» 요청을 복사했어요 — AI 코딩 도구에 붙여 넣으세요` : '복사가 막혔어요 — 글자를 길게 눌러 직접 복사해 주세요'); return; }
  const rc = t.closest('.rcp');
  if (rc && t.classList.contains('rcopy')) { const txt = recipeText(rc); const pv = rc.querySelector('.rtxt'); if (pv) pv.textContent = txt;
    const ok = await copyText(txt); say(ok ? `«${rc.dataset.title}» 레시피를 복사했어요` : '복사가 막혔어요 — «합쳐진 문장 보기»에서 직접 복사해 주세요'); return; }
  if (t.closest('#toolRow')) { tool = t.dataset.tool; document.querySelectorAll('#toolRow button').forEach((b) => b.setAttribute('aria-pressed', String(b === t))); apply(); return; }
  if (t.closest('#catRow')) { cat = t.dataset.cat; document.querySelectorAll('#catRow button').forEach((b) => b.setAttribute('aria-pressed', String(b === t))); apply(); }
});

// 🍳 레시피 — 카드에 채운 내 값까지 넣어 한 문장으로
function recipeText(r) {
  const steps = (r.dataset.steps || '').split(/\s+/).filter((c) => DATA[c]);
  let out = `${PRE} «${r.dataset.title}» 영상 한 편(${r.dataset.len} · 화면 비율 ${r.dataset.ratio}) 만들어줘. 아래 장면을 순서대로 이어 붙이고, 장면 사이는 자연스럽게 넘겨줘. 가게·회사 이름과 색은 모든 장면에서 같게.`;
  steps.forEach((c, i) => { const d = DATA[c]; out += `\n${i + 1}) [${c} ${d.name}] ` + partsText(composeParts(d.tpl, makeResolve(parseFields(d), vals[c] || {}, { ratio: '', color: '', file: '' }))) + tuneText(c); });
  return out;
}

// 묶음·찾기
let cat = 'all', tool = 'all';
const q = $('q'), qn = $('qn');
function apply() {
  const s = (q && q.value || '').trim().toLowerCase().replace(/\s+/g, ''); let n = 0;
  document.querySelectorAll('.csec').forEach((sec) => { let m = 0;
    sec.querySelectorAll('.ccard').forEach((c) => { const ok = (cat === 'all' || c.dataset.cat === cat) && (tool === 'all' || (c.dataset.tools || '').split(' ').includes(tool)) && (!s || c.dataset.k.includes(s)); c.hidden = !ok; if (ok) m++; });
    sec.hidden = m === 0; n += m; });
  if (qn) qn.textContent = `${n}가지`;
}
if (q) q.addEventListener('input', apply);
apply();

// 🎛 체험 화면 — 왼쪽 무대에서 움직이고, 오른쪽에서 빠르기·튕김을 바꾸면 요청 문장까지 같이 바뀐다
const play = $('play');
let select = () => {};
if (play) {
  const stage = $('plStage'), info = $('plInfo'), ask = $('plAsk'), seek = $('plSeek'), out = $('plTime'), btn = $('plPlay'), sp = $('plSpeed'), bk = $('plSpring');
  let code = '', def = null, f = null, t = 0, last = 0, on = !matchMedia('(prefers-reduced-motion: reduce)').matches, seen = true;
  const cards = [...document.querySelectorAll('.ccard')];
  cards.forEach((c) => { const d = DATA[c.id]; c.append(h(`<button type="button" class="tile-open" aria-pressed="false"><span class="code">${c.id}</span><b>${escH(d.name)}</b></button>`)); });
  const draw = () => { if (!f) return; spring = SPV[tuneOf(code).bk]; try { f(t); } catch (e) { /* 한 장이 틀려도 화면은 계속 */ } spring = 2; seek.value = String(Math.round(t / def.L * 1000)); out.textContent = `${t.toFixed(1)}초 / ${def.L.toFixed(1)}초`; };
  const paintTune = () => { const u = tuneOf(code); sp.value = u.sp; bk.value = u.bk; $('plSpeedV').textContent = u.sp === 1 ? '보통' : `${u.sp}배`; $('plSpringV').textContent = bk.disabled ? '이 카드에는 없음' : SPRINGS[u.bk]; paint(play); };
  const setTune = (k, v) => { const u = tuneOf(code); u[k] = v; (vals[code] = vals[code] || {}).__tune = u; keep(); paintTune(); draw(); };
  const setOn = (v) => { on = v; btn.textContent = on ? '⏸ 멈추기' : '▶ 움직이기'; btn.setAttribute('aria-pressed', String(!on)); };
  select = (c, go) => {
    const card = $(c); if (!card || !P[c]) return;
    if (code) { const old = $(code), body = info.firstElementChild; body.append(ask.firstElementChild); old.append(body); old.classList.remove('is-on'); old.querySelector('.tile-open').setAttribute('aria-pressed', 'false'); }
    code = c; play.dataset.code = c; const body = card.querySelector('.cbody'); ask.append(body.querySelector('.ask')); info.append(body);
    card.classList.add('is-on'); card.querySelector('.tile-open').setAttribute('aria-pressed', 'true');
    def = P[c]; stage.replaceChildren(); stage.removeAttribute('style'); f = def.init(stage); springUsed = false; for (let k = 0; k <= 60; k++) { try { f(def.L * k / 60.01); } catch (e) { /* 넘어감 */ } } bk.disabled = !springUsed; bk.closest('label').hidden = !springUsed;
    t = 0; if (!on) t = Math.min(def.L * 0.55, def.L - 0.01); paintTune(); draw();
    if (go) { history.replaceState(null, '', '#' + c); play.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  };
  const step = (n) => { const v = cards.filter((c) => !c.hidden), i = v.findIndex((c) => c.id === code); if (v.length) select(v[(i + n + v.length) % v.length].id, true); };
  document.addEventListener('click', (e) => { const b = e.target.closest('.tile-open'); if (b) select(b.closest('.ccard').id, true); });
  btn.addEventListener('click', () => setOn(!on)); $('plPrev').addEventListener('click', () => step(-1)); $('plNext').addEventListener('click', () => step(1));
  seek.addEventListener('input', () => { setOn(false); t = Math.min(seek.value / 1000 * def.L, def.L - 0.001); draw(); });
  sp.addEventListener('input', () => setTune('sp', +sp.value)); bk.addEventListener('input', () => setTune('bk', +bk.value));
  new IntersectionObserver((es) => { seen = es[0].isIntersecting; }).observe(stage);
  (function tick(now) { const dt = Math.min(0.1, (now - last) / 1000); last = now; if (on && seen && f) { t += dt * tuneOf(code).sp; if (t > def.L + 0.4) t = 0; const k = t; t = Math.min(t, def.L - 0.001); draw(); t = k; } requestAnimationFrame(tick); })(performance.now());
  setOn(on); select('R01', false);
}
// 주소 끝 #코드 로 들어오면 그 카드를 체험 화면에 올린다
const goHash = () => { const id = decodeURIComponent(location.hash.slice(1)); if (DATA[id] && play) select(id, true); };
window.addEventListener('hashchange', goHash); if (location.hash) setTimeout(goHash, 50);
window.__codeAnim = { P, runs, DATA };
