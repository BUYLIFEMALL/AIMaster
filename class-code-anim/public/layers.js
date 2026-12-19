// 표현법 7겹 페이지 동작 — 카드 전·후 재생 · 시계 바늘 띠 · 겹 켜고 끄기 · 요청 복사
import { draw, LEN, LAYERS } from './scene.js';
import { PRE } from './ca-common.js';
const $ = (id) => document.getElementById(id);
const OFF = Object.fromEntries(LAYERS.map((k) => [k, false]));
const ALL = Object.fromEntries(LAYERS.map((k) => [k, true]));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let paused = reduce;

function fit(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
}
// 재생할 캔버스: { cv, L, from, to, vis }
const players = [];
document.querySelectorAll('canvas[data-layer]').forEach((cv) => {
  const k = cv.dataset.layer, from = +cv.dataset.from || 0, to = +cv.dataset.to || LEN;
  const L = cv.dataset.side === 'after' ? { ...OFF, [k]: true } : { ...OFF };
  if (cv.dataset.view) L.view = cv.dataset.view.split(',').map(Number);
  players.push({ cv, L, from, to, vis: false });
});
const big = $('allCv'); const bigL = { ...ALL };
if (big) players.push({ cv: big, L: bigL, from: 0, to: LEN, vis: false });
const io = new IntersectionObserver((es) => es.forEach((e) => { const p = players.find((x) => x.cv === e.target); if (p) p.vis = e.isIntersecting; }), { rootMargin: '120px 0px' });
players.forEach((p) => io.observe(p.cv));
const tAt = (p, s) => { const span = p.to - p.from + 0.6; const u = s % span; return p.from + Math.min(u, p.to - p.from - 0.001); };
function frame(p, s) { fit(p.cv); draw(p.cv.getContext('2d'), p.cv.width, p.cv.height, tAt(p, s), p.L); }
const t0 = performance.now(); let still = 2.4;
(function loop(now) {
  const s = paused ? still : ((now || t0) - t0) / 1000;
  players.forEach((p) => { if (p.vis) frame(p, s); });
  requestAnimationFrame(loop);
})();
const pz = $('pause');
function paintPause() { if (!pz) return; pz.textContent = paused ? '▶ 움직여 보기' : '⏸ 멈추기'; pz.setAttribute('aria-pressed', String(paused)); }
if (pz) pz.addEventListener('click', () => { paused = !paused; paintPause(); });
paintPause();

// ⏰ 시계 바늘 띠 — 바늘(t)을 놓은 자리의 그림은 이미 정해져 있다
const clock = $('clockCv'), stage = $('tCv'), slider = $('tRange'), tOut = $('tOut'), again = $('tAgain'), same = $('tSame');
function drawClock(t) {
  if (!clock) return; fit(clock); const c = clock.getContext('2d'), w = clock.width, h = clock.height, r = Math.min(w, h) / 2 - 6 * (w / 160);
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.translate(w / 2, h / 2);
  const css = getComputedStyle(document.documentElement);
  c.fillStyle = css.getPropertyValue('--paper').trim() || '#fff'; c.strokeStyle = css.getPropertyValue('--ink').trim() || '#111'; c.lineWidth = w / 60;
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke();
  c.fillStyle = c.strokeStyle; c.font = `800 ${Math.round(w / 11)}px 'Pretendard',sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < LEN; i++) { const a = i / LEN * Math.PI * 2 - Math.PI / 2; c.fillText(String(i), Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74); }
  const a = t / LEN * Math.PI * 2 - Math.PI / 2;
  c.strokeStyle = css.getPropertyValue('--rose').trim() || '#c22'; c.lineWidth = w / 34; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); c.stroke();
  c.beginPath(); c.arc(0, 0, w / 28, 0, 7); c.fillStyle = c.strokeStyle; c.fill();
}
if (stage) stage.getContext('2d', { willReadFrequently: true });   // 그리는 방식을 처음부터 고정 — 다시 그린 그림을 점 단위로 비교하므로
function renderT() {
  if (!slider) return; const t = +slider.value;
  if (tOut) tOut.textContent = t.toFixed(1) + '초';
  drawClock(t); if (stage) { fit(stage); draw(stage.getContext('2d'), stage.width, stage.height, t, ALL); }
  if (same) same.textContent = '';
}
if (slider) { slider.addEventListener('input', renderT); window.addEventListener('resize', renderT); renderT(); }
if (again && stage) again.addEventListener('click', () => {   // 같은 바늘 자리로 다시 그려 두 그림을 비교
  const before = stage.toDataURL(); let ok = true;
  for (let i = 0; i < 5; i++) { draw(stage.getContext('2d'), stage.width, stage.height, +slider.value, ALL); if (stage.toDataURL() !== before) ok = false; }
  if (same) same.textContent = ok ? '✓ 다섯 번 다시 그려도 점 하나 다르지 않아요' : '다르게 나왔어요 — 알려 주세요';
});

// 🧥 전부 입힌 장면 — 겹 켜고 끄기
const tog = $('allTog');
if (tog) tog.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const k = b.dataset.k; bigL[k] = !bigL[k]; b.setAttribute('aria-pressed', String(bigL[k]));
  paintAllPrompt();
});
const NAME = { light: '조명', depth: '깊이', cam: '카메라', bounce: '탄력', walk: '걷기', focus: '시선', beat: '박자' };
function allPrompt() {
  const on = LAYERS.filter((k) => bigL[k]);
  const lines = on.map((k, i) => `${i + 1}) ${NAME[k]} — ${(document.querySelector(`.layer[data-k="${k}"] .order-txt`) || {}).textContent || ''}`);
  return `${PRE} 이 그림 한 장(배경·인물 그림 파일)에 아래 표현법 ${on.length}겹을 입혀 8초 장면을 만들어줘. 그림은 다시 그리지 말고 움직임·빛·카메라만 코드로.\n` + lines.join('\n');
}
function paintAllPrompt() { const el = $('allTxt'); if (el) el.textContent = allPrompt(); const n = $('allN'); if (n) n.textContent = String(LAYERS.filter((k) => bigL[k]).length); }
paintAllPrompt();

// 📋 복사
const toast = $('toast'); let tt = 0;
function say(m) { if (!toast) return; toast.textContent = m; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 2200); }
async function copyText(txt) {
  try { await navigator.clipboard.writeText(txt); return true; } catch (e) {
    try { const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e2) { return false; }
  }
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('button.copy'); if (!b || b.closest('.ccard')) return;
  const one = ((b.closest('.layer') || document).querySelector('.order-txt') || {}).textContent || '';
  const txt = b.dataset.src === 'all' ? allPrompt() : PRE + ' ' + one;
  const ok = await copyText(txt);
  say(ok ? '복사했어요 — AI 도구에 붙여 넣으세요' : '복사가 막혔어요 — 글자를 길게 눌러 직접 복사해 주세요');
});
