// 편집 효과 사전 /edit/ — 페이지 동작 (2026-10-10)
//   카드 글자·견본 자리·기본 요청 문장은 build.mjs(7.58)가 정적으로 새겨 둔다(크롤러·JS 꺼짐 대비).
//   이 파일은 그 위에 ① 찾기·거르기 ② 견본 플레이어(전/후 영상 · 소리 이어 듣기 · 라이브) ③ 요청 문장(내 내용 넣기·복사)만 덧입힌다.
//   ⛔ 재생 기록은 남기지 않는다(통계 규칙이 새 종류를 거부) · 복사만 통계 조각이 data-nd-kind="edit:<코드>" 로 센다.
//   ④ 🔥 많이 쓰는 순위(10/10): 빌드가 새긴 글자를 열 때 한 번 최신으로 바꿈(공개 문서 edit_rank · 30분 넘게 다른 창에 있다 오면 다시).
import { compose } from './compose-edit.js';
import { parseRankDoc, rankModel, rankHtml } from './rank-view.js';

const $ = (id) => document.getElementById(id);
const BASE = new URL('./', import.meta.url);                 // /edit/ — 라이브 파일·글꼴 주소의 기준
const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const cards = [...document.querySelectorAll('article.ecard')];
const byCode = new Map(cards.map((c) => [c.id, c]));

// ---------- 알림·복사 ----------
const toast = $('toast');
let toastTimer = 0;
function say(msg) { if (!toast) return; toast.textContent = msg; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('on'), 2600); }
async function copyText(txt) {
  try { if (navigator.clipboard && window.isSecureContext !== false) { await navigator.clipboard.writeText(txt); return true; } } catch (e) { /* 아래 방법으로 */ }
  try {
    const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0';
    document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return !!ok;
  } catch (e) { return false; }
}
function selectText(el) { try { const s = window.getSelection(); s.removeAllRanges(); const r = document.createRange(); r.selectNodeContents(el); s.addRange(r); } catch (e) { /* 무시 */ } }

// ---------- 저장(이 브라우저에만 · 막혀 있어도 기본값으로 동작) ----------
const LS_KEY = (typeof window.__BL_UID === 'string' && /^[0-9a-f-]{36}$/.test(window.__BL_UID)) ? 'nd_edit_u:' + window.__BL_UID : null;   // 회원별 저장
const S = { f: {} };
try {
  const o = LS_KEY ? JSON.parse(localStorage.getItem(LS_KEY) || 'null') : null;
  if (o && typeof o === 'object' && o.f && typeof o.f === 'object') {
    for (const [code, v] of Object.entries(o.f)) if (byCode.has(code) && v && typeof v === 'object') S.f[code] = v;
  }
} catch (e) { /* 사생활 보호 창 등 — 저장 없이 */ }
let saveT = 0;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { if (LS_KEY) localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ } }, 200); };

// ---------- 요청 문장: compose-edit.js 한 곳의 규칙으로 다시 조립 ----------
function itemOf(card) {
  if (!card._item) {
    const ins = [...card.querySelectorAll('.ask-form input[data-f]')];
    card._item = { tpl: card.dataset.tpl || '', fields: ins.map((i) => [i.dataset.f + (i.dataset.opt === '1' ? '?' : ''), '', i.dataset.ex || '']) };
  }
  return card._item;
}
function renderAsk(card) {
  const el = card.querySelector('.ask-txt'); if (!el || !card.dataset.tpl) return;
  el.innerHTML = compose(itemOf(card), S.f[card.id] || {}).html;
}
cards.forEach((card) => {
  const vals = S.f[card.id]; if (!vals) return;
  card.querySelectorAll('.ask-form input[data-f]').forEach((i) => { if (typeof vals[i.dataset.f] === 'string') i.value = vals[i.dataset.f]; });
  renderAsk(card);
});
document.addEventListener('input', (e) => {
  const inp = e.target.closest && e.target.closest('.ask-form input[data-f]'); if (!inp) return;
  const card = inp.closest('.ecard'); if (!card) return;
  const v = (S.f[card.id] = S.f[card.id] || {});
  if (inp.value.trim()) v[inp.dataset.f] = inp.value; else delete v[inp.dataset.f];
  if (!Object.keys(v).length) delete S.f[card.id];
  renderAsk(card); save();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('button.edit-btn'); if (!b) return;
  const card = b.closest('.ecard'), form = card && card.querySelector('.ask-form'); if (!form) return;
  const open = form.hidden; form.hidden = !open; b.classList.toggle('on', open); b.setAttribute('aria-expanded', String(open));
  if (open) { const first = form.querySelector('input'); if (first) first.focus({ preventScroll: true }); }
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('button.copy-btn'); if (!b) return;
  const card = b.closest('.ecard'); if (!card || !card.dataset.tpl) return;
  const r = compose(itemOf(card), S.f[card.id] || {});
  const ok = await copyText(r.text);
  if (ok) {
    b.textContent = '복사됨 ✓'; b.classList.add('done'); setTimeout(() => { b.textContent = '📋 복사'; b.classList.remove('done'); }, 1500);
    say(r.ex ? '복사했어요 — 점선 예시 글자는 내 내용으로 바꿔 쓰세요' : '복사했어요 — 내 AI에게 붙여 넣으세요');
  } else {
    const t = card.querySelector('.ask-txt'); if (t) selectText(t);
    say('복사가 막혔어요 — 선택된 문장을 길게 눌러 직접 복사해 주세요');
  }
});

// ---------- 견본 플레이어: 전/후 영상 · 소리 이어 듣기 · «대신 듣기» 작은 영상 ----------
//   처음엔 포스터로 멈춰 있음 → ▶ 누를 때만 data-src → src(preload="none") · 한 카드가 재생되면 다른 카드는 멈춤
//   (data-role: before 전 · after 후 · alt 대신 듣기 — 개념 카드 아래 작은 영상, 예: G26)
const vidOf = (card, role) => card.querySelector(`.vf[data-role="${role}"] video`);
function attach(v) {
  if (!v || v.getAttribute('src') || !v.dataset.src) return;
  if (!v.getAttribute('poster') && v.dataset.poster) v.setAttribute('poster', v.dataset.poster);
  v.preload = 'auto';                                             // 누른 뒤엔 받아도 됨(같이 보기 때 둘이 준비되길 기다림)
  v.src = v.dataset.src; v.removeAttribute('tabindex'); v.load();
}
function safePlay(v) {
  attach(v);
  const p = v.play();
  if (p && p.catch) p.catch((err) => { if (err && err.name === 'NotAllowedError') say('브라우저가 재생을 막았어요 — ▶ 를 한 번 더 눌러 주세요'); });
}
function unmuteAfterTogether(card) {
  const b = vidOf(card, 'before');
  if (b && b.dataset.togMuted) { b.muted = false; delete b.dataset.togMuted; }
}
function endModes(card) { if (!card) return; card._tog = false; card._seq = false; unmuteAfterTogether(card); }
function stopOthers(card) {
  document.querySelectorAll('.ecard video').forEach((v) => { if (v.closest('.ecard') !== card && !v.paused) v.pause(); });
  for (const r of runners.values()) if (r.card !== card) pauseLive(r);
}
function playSolo(v) {
  const card = v.closest('.ecard'); endModes(card);
  card.querySelectorAll('.vf video').forEach((x) => { if (x !== v && !x.paused) x.pause(); });
  safePlay(v);
}
function whenReady(v, ms) {
  return new Promise((res) => {
    if (v.readyState >= 3) return res();
    const done = () => { clearTimeout(t); v.removeEventListener('canplay', done); res(); };
    const t = setTimeout(done, ms); v.addEventListener('canplay', done);
  });
}
async function together(card) {
  const b = vidOf(card, 'before'), a = vidOf(card, 'after'); if (!b || !a) return;
  stopOthers(card); endModes(card);
  attach(b); attach(a); b.pause(); a.pause();
  if (!b.muted) { b.muted = true; b.dataset.togMuted = '1'; }   // «전» 소리는 끄고
  await Promise.all([whenReady(b, 1500), whenReady(a, 1500)]);
  card._tog = true;
  try { b.currentTime = 0; a.currentTime = 0; } catch (e) { /* 아직 못 읽음 — 처음부터 재생됨 */ }
  safePlay(b); safePlay(a);
}
function sequence(card) {
  const b = vidOf(card, 'before'), a = vidOf(card, 'after'); if (!b || !a) return;
  stopOthers(card); endModes(card);
  attach(b); attach(a); a.pause();
  try { a.currentTime = 0; b.currentTime = 0; } catch (e) { /* 무시 */ }
  card._seq = true; safePlay(b);                                  // 전이 끝나면(ended) 후를 재생 — 아래 'ended'
}
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('button.vplay, button.both-btn, button.seq-btn'); if (!t) return;
  const card = t.closest('.ecard'); if (!card) return;
  if (t.classList.contains('vplay')) { const v = t.closest('.vw') && t.closest('.vw').querySelector('video'); if (v) { stopOthers(card); playSolo(v); } }
  else if (t.classList.contains('both-btn')) together(card);
  else sequence(card);
});
document.addEventListener('play', (e) => {
  const v = e.target; if (!(v instanceof HTMLVideoElement)) return;
  const card = v.closest('.ecard'); if (!card) return;
  if (!v.getAttribute('src') && v.dataset.src) { safePlay(v); return; }   // 견본 영상을 기본 재생 단추로 먼저 누른 경우(드묾)
  stopOthers(card);
  for (const r of runners.values()) if (r.card === card) pauseLive(r);   // 같은 카드의 라이브(개념 그림)도 멈춤 — 한 번에 하나만
  const fig = v.closest('.vf'); if (fig) fig.classList.add('playing', 'started');
  if (!card._tog && !card._seq) {                                 // 같이 보기가 아니면 한 칸씩만(소리 겹침 방지)
    card.querySelectorAll('.vf video').forEach((x) => { if (x !== v && !x.paused) x.pause(); });
  }
}, true);
document.addEventListener('pause', (e) => {
  const v = e.target; if (!(v instanceof HTMLVideoElement)) return;
  const card = v.closest('.ecard'); if (!card) return;
  const fig = v.closest('.vf'); if (fig) fig.classList.remove('playing');
  if (v.ended) return;                                            // 끝까지 간 것 — 'ended' 에서 처리
  if (card._tog) { card._tog = false; card.querySelectorAll('.vf video').forEach((x) => { if (x !== v && !x.paused) x.pause(); }); unmuteAfterTogether(card); }
  if (card._seq) card._seq = false;
}, true);
document.addEventListener('ended', (e) => {
  const v = e.target; if (!(v instanceof HTMLVideoElement)) return;
  const card = v.closest('.ecard'); if (!card) return;
  const fig = v.closest('.vf'); if (fig) fig.classList.remove('playing');
  const role = fig && fig.dataset.role;
  if (card._seq) {
    if (role === 'before') { const a = vidOf(card, 'after'); if (a) { try { a.currentTime = 0; } catch (err) { /* 무시 */ } safePlay(a); } }
    else card._seq = false;
  }
  if (card._tog && ![...card.querySelectorAll('.vf video')].some((x) => !x.paused && !x.ended)) { card._tog = false; unmuteAfterTogether(card); }
}, true);

// 포스터는 카드가 화면 가까이 올 때 붙임(196장 포스터를 한꺼번에 받지 않게) — 영상 파일은 ▶ 전엔 받지 않음
const posterIO = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((en) => {
  if (!en.isIntersecting) return;
  en.target.querySelectorAll('video[data-poster]').forEach((v) => { if (!v.getAttribute('poster')) v.setAttribute('poster', v.dataset.poster); });
  posterIO.unobserve(en.target);
}), { rootMargin: '900px 0px' }) : null;
document.querySelectorAll('.smp').forEach((s) => {
  if (!s.querySelector('video[data-poster]')) return;               // 전/후 영상 칸 + 라이브 카드 아래 «대신 듣기» 작은 영상
  if (posterIO) posterIO.observe(s);
  else s.querySelectorAll('video[data-poster]').forEach((v) => v.setAttribute('poster', v.dataset.poster));
});

// ---------- 라이브 견본 실행기 ----------
//   계약(견본 제작자용 · live/README.md): live/prev-<갈래>.js 가
//     export function register(P, H){ P['B07'] = { L: 4, still: 'media/still_….jpg', init(stage, H){ …; return (t) => { … } } } }
//     export const FONTS = [{ family:'EditBHS', src:'fonts/edit-bhs.woff', weight:'400' }]   (선택)
//   처음 ▶ 때 그 갈래 파일을 import() → FONTS 를 @font-face 로 한 번만 → register(P, H) → P[코드].init(무대, H) 가 돌려준 함수를
//   매 프레임 t(초, 0~L 반복)로 부른다. 다시 누르면 멈춤 · 다른 카드가 재생되면 멈춤 · 움직임 줄이기 설정이면 가운데(L/2) 장면 한 장만.
//   t 는 언제나 0 ≤ t < L (10/10: 화면 그리기 시각이 ▶ 누른 시각보다 몇 ms 앞설 때 첫 t 가 음수가 되어 C02·C21 이 멈추던 것 — tick 에서 막음).
//   재생 중엔 가운데 ❚❚ 원·«✨ 라이브» 꼬리표를 숨김(견본 글자를 가리지 않게 — 멈춤은 무대를 다시 누르면). 그리다 오류가 나면 다시 누를 때 처음부터 한 번 더.

// H — 라이브 견본이 쓰는 작은 도구 상자
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));          // x 를 a~b 사이로
const lerp = (a, b, t) => a + (b - a) * t;                              // a→b 사이 t(0~1) 지점
const ease = {                                                          // 0~1 → 0~1 (입력은 알아서 0~1로 자름)
  in: (x) => { x = clamp(x); return x * x * x; },                                              // 천천히 시작
  out: (x) => { x = clamp(x); return 1 - Math.pow(1 - x, 3); },                                 // 천천히 멈춤
  inOut: (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }, // 둘 다
  back: (x) => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }, // 살짝 넘쳤다 돌아옴(«팡»)
  elastic: (x) => { x = clamp(x); if (x === 0 || x === 1) return x; return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI) / 3) + 1; }, // 고무줄처럼 출렁
};
function setStyle(n, st) {
  if (st == null) return;
  if (typeof st === 'string') { n.style.cssText = st; return; }
  for (const [k, v] of Object.entries(st)) { if (k.startsWith('--')) n.style.setProperty(k, v); else n.style[k] = v; }
}
function setAttrs(n, attrs) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'style') setStyle(n, v);
    else if (k === 'text') n.textContent = String(v);
    else if (k === 'html') n.innerHTML = String(v);
    else if (k === 'class' || k === 'className') n.setAttribute('class', String(v));
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  return n;
}
// el('div', {class, style:'…'|{…}, text, html, 그 밖의 속성}, 부모?) → 만든 요소(부모가 있으면 붙임)
const el = (tag, attrs, parent) => { const n = setAttrs(document.createElement(tag), attrs); if (parent) parent.append(n); return n; };
// svg('circle', {cx:50, cy:50, r:10, fill:'#fff'}, 부모?) — SVG 요소(맨 바깥 svg 에는 viewBox 를 직접 줄 것)
const svg = (tag, attrs, parent) => { const n = setAttrs(document.createElementNS('http://www.w3.org/2000/svg', tag), attrs); if (parent) parent.append(n); return n; };
// text(부모, '글자', style) — 글자 한 덩어리(div). style 은 문자열 또는 객체
const text = (parent, str, style) => el('div', { style, text: str }, parent);
const FONT = "Pretendard, 'Pretendard Variable', -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
const win = (t, a, b) => clamp((t - a) / (b - a));                      // (덤) t 가 a~b 구간의 몇 % 인지 0~1
const H = { clamp, lerp, ease, el, svg, text, FONT, win };
// 라이브 파일마다 H 사본을 줌 — 한 갈래가 H 에 도우미를 더하거나 바꿔도 다른 갈래에 번지지 않게(얼려 두면 더하는 순간 오류가 남)
const hFor = () => ({ ...H, ease: { ...ease } });
const hOf = new Map();                // 코드 → 그 코드를 등록한 파일이 받은 H 사본(init 에도 같은 것을 줌)

const P = {};                         // 코드 → { L, still, init }
const modules = new Map();            // 라이브 파일 주소 → Promise<{ok, fonts}>
const fontSeen = new Set();
function fontFormat(u) { const m = /\.(woff2|woff|ttf|otf)(?:$|[?#])/i.exec(u); return m ? ({ woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype' })[m[1].toLowerCase()] : ''; }
function addFonts(list) {
  const waits = [];
  for (const f of Array.isArray(list) ? list : []) {
    if (!f || !f.family || !f.src) continue;
    const url = new URL(String(f.src), BASE).href;
    const weight = /^(normal|bold|\d{3}(\s+\d{3})?)$/.test(String(f.weight || '').trim()) ? String(f.weight).trim() : 'normal';
    const style = /^(normal|italic)$/.test(String(f.style || '')) ? f.style : 'normal';
    const key = `${f.family}|${url}|${weight}|${style}`;
    if (!fontSeen.has(key)) {
      fontSeen.add(key);
      const fmt = fontFormat(url);
      const css = `@font-face{font-family:${JSON.stringify(String(f.family))};src:url(${JSON.stringify(url)})${fmt ? ` format('${fmt}')` : ''};font-weight:${weight};font-style:${style};font-display:block}`;
      document.head.append(el('style', { 'data-edit-font': String(f.family), text: css }));
    }
    if (document.fonts && document.fonts.load) waits.push(document.fonts.load(`${weight.split(/\s+/)[0]} 16px ${JSON.stringify(String(f.family))}`).catch(() => {}));
  }
  return waits.length ? Promise.race([Promise.all(waits), new Promise((r) => setTimeout(r, 2000))]) : Promise.resolve();
}
function loadLive(src) {
  if (!modules.has(src)) {
    modules.set(src, import(new URL(src, BASE).href).then(async (m) => {
      await addFonts(m.FONTS);
      if (typeof m.register === 'function') {
        const hm = hFor(), had = new Map(Object.entries(P));
        m.register(P, hm);
        for (const [k, v] of Object.entries(P)) if (had.get(k) !== v) hOf.set(k, hm);
      }
      return true;
    }).catch((err) => { console.error('라이브 견본 파일을 불러오지 못했어요:', src, err); return false; }));
  }
  return modules.get(src);
}

const runners = new Map();            // 무대(.stage) → 실행 상태
function runnerOf(stage) {
  let r = runners.get(stage);
  if (!r) {
    r = { stage, card: stage.closest('.ecard'), key: stage.dataset.live, src: stage.dataset.src || '', btn: stage.querySelector('.lplay'), msg: stage.querySelector('.lmsg'),
      rn: null, fn: null, L: 4, at: 0, t0: 0, playing: false, shown: false, busy: false, dead: false, err: false };
    runners.set(stage, r);
  }
  return r;
}
function paintLive(r) {
  r.stage.classList.toggle('playing', r.playing);
  r.stage.classList.toggle('on', r.shown);
  r.stage.classList.toggle('rm', reduce && r.shown);              // 움직임 줄이기 한 장: ▶ 원을 숨겨 견본을 덮지 않게(안내는 무대 밖 한 줄)
  if (r.btn) {
    r.btn.setAttribute('aria-pressed', String(r.playing));
    const name = (r.card && r.card.dataset.name) || '';
    r.btn.setAttribute('aria-label', r.playing ? `${name} 움직임 멈추기` : `${name} 움직임 보기`);
  }
}
function note(r, msg) { if (!r.msg) return; r.msg.textContent = msg || ''; r.msg.hidden = !msg; }
// 무대 «밖» 한 줄 안내(움직임 줄이기 설정 때) — 무대 안 띠는 아래 자막·진행 막대 같은 견본 핵심을 가림
function outNote(r, msg) {
  if (!r.rn) { if (!msg) return; r.rn = el('p', { class: 'lnote' }); r.stage.after(r.rn); }
  r.rn.textContent = msg || ''; r.rn.hidden = !msg;
}
function draw(r, t) {
  try { r.fn(t); r.at = t; return true; }
  catch (err) {                                                    // 이 카드만 멈춤 — 다시 누르면 처음부터 한 번 더(새로고침 없이)
    console.error('라이브 견본 오류', r.key, err); r.err = true; r.playing = false;
    note(r, '미리보기를 그리지 못했어요 — 다시 누르면 처음부터 · 요청 문장은 바로 쓸 수 있어요'); paintLive(r); return false;
  }
}
let rafOn = false;
function tick(now) {
  let any = false;
  for (const r of runners.values()) {
    if (!r.playing) continue;
    // 화면 그리기 시각(now)이 ▶ 누른 시각(t0)보다 몇 ms 앞설 수 있음(10/10 점검: 60번 중 39번) → 음수는 0 으로. 계약: 0 ≤ t < L
    any = true; draw(r, (Math.max(0, now - r.t0) / 1000) % r.L);
  }
  rafOn = any; if (any) requestAnimationFrame(tick);
}
function pauseLive(r) {
  if (!r.playing) return; r.playing = false; paintLive(r);
  r.stage.querySelectorAll('video, audio').forEach((m) => { if (!m.paused) m.pause(); });   // 라이브 안에 넣은 영상·소리도 같이 멈춤
}
async function startLive(r) {
  if (r.busy || r.dead) return;
  stopOthers(r.card);
  r.card.querySelectorAll('video').forEach((v) => { if (!v.paused) v.pause(); });   // 같은 카드의 «대신 듣기» 영상도 멈춤
  if (r.err) { r.err = false; r.at = 0; note(r, ''); }              // 지난번 그리다 멈춤 → 처음부터 한 번 더
  if (!r.fn) {
    r.busy = true; r.stage.classList.add('loading');
    const ok = r.src ? await loadLive(r.src) : false;
    r.stage.classList.remove('loading'); r.busy = false;
    const def = ok && P[r.key];
    if (!def || typeof def.init !== 'function') { r.dead = true; note(r, '미리보기 준비 중 — 요청 문장은 바로 쓸 수 있어요'); paintLive(r); return; }
    if (!r.stage.dataset.still && def.still) {                       // 정지 그림이 데이터에 없으면 라이브 파일의 still 을 씀
      const im = r.stage.querySelector('img.still') || el('img', { class: 'still', alt: '', decoding: 'async' });
      im.src = new URL(def.still, BASE).href; if (!im.parentNode) r.stage.prepend(im);
    }
    r.L = Number(def.L) > 0 ? Number(def.L) : 4;
    const layer = el('div', { class: 'lv', 'aria-hidden': 'true' });
    r.stage.insertBefore(layer, r.btn || null);
    try { r.fn = def.init(layer, hOf.get(r.key) || hFor()); } catch (err) { r.fn = null; console.error('라이브 견본 준비 오류', r.key, err); }
    if (typeof r.fn !== 'function') { r.dead = true; layer.remove(); note(r, '미리보기를 불러오지 못했어요 — 요청 문장은 바로 쓸 수 있어요'); paintLive(r); return; }
  }
  if (reduce) {                                                    // 움직임 줄이기: 가운데 장면 한 장만(▶ 원은 숨기고 안내는 무대 밖)
    if (r.shown) { r.shown = false; outNote(r, ''); paintLive(r); return; }
    if (draw(r, r.L / 2)) { r.shown = true; outNote(r, '🐢 움직임 줄이기 설정이라 가운데 장면 한 장만 보여 드려요 · 무대를 다시 누르면 처음 그림으로'); }
    paintLive(r); return;
  }
  r.shown = true; r.playing = true; r.t0 = performance.now() - r.at * 1000;
  paintLive(r);
  if (!rafOn) { rafOn = true; requestAnimationFrame(tick); }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('button.lplay'); if (!b) return;
  const stage = b.closest('.stage'); if (!stage) return;
  const r = runnerOf(stage);
  if (r.playing) pauseLive(r); else startLive(r);
});
// 화면 밖으로 나간 라이브는 멈춤(배터리)
const liveIO = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((en) => {
  if (en.isIntersecting) return; const r = runners.get(en.target); if (r) pauseLive(r);
}), { rootMargin: '0px' }) : null;
if (liveIO) document.querySelectorAll('.stage[data-live]').forEach((s) => liveIO.observe(s));

// ---------- 찾기·거르기 ----------
const state = { cat: 'all', kind: 'all', no: false, q: '' };
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');
cards.forEach((c) => {
  const pick = (sel) => { const n = c.querySelector(sel); return n ? n.textContent : ''; };
  c._q = norm([c.id, c.dataset.name, c.dataset.en, pick('.alias'), pick('.easy')].join(' '));
});
const sections = [...document.querySelectorAll('section.sec')];
const countEl = $('count'), emptyEl = $('empty');
function stopCard(card) { card.querySelectorAll('video').forEach((v) => { if (!v.paused) v.pause(); }); for (const r of runners.values()) if (r.card === card) pauseLive(r); }
function apply() {
  const q = norm(state.q), kinds = state.kind === 'all' ? null : state.kind.split(' ');
  let n = 0;
  cards.forEach((c) => {
    const ok = (state.cat === 'all' || c.dataset.cat === state.cat)
      && (!kinds || kinds.includes(c.dataset.kind))
      && (!state.no || (c.dataset.hf === 'X' && c.dataset.ff === 'X'))
      && (!q || c._q.includes(q));
    if (!ok && !c.hidden) stopCard(c);
    c.hidden = !ok; if (ok) n++;
  });
  sections.forEach((s) => { s.hidden = !s.querySelector('.ecard:not([hidden])'); });
  if (countEl) countEl.textContent = n === cards.length ? `${cards.length}개 전부` : `${cards.length}개 중 ${n}개`;
  if (emptyEl) emptyEl.hidden = n > 0;
}
function bindChips(rowId, key) {
  const row = $(rowId); if (!row) return;
  row.addEventListener('click', (e) => {
    const b = e.target.closest('button.chip'); if (!b) return;
    state[key] = b.dataset[key] || 'all';
    row.querySelectorAll('button.chip').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
    apply();
  });
}
bindChips('catRow', 'cat'); bindChips('kindRow', 'kind');
const onlyNo = $('onlyNo');
function setNo(on) { state.no = !!on; if (onlyNo) { onlyNo.classList.toggle('on', state.no); onlyNo.setAttribute('aria-pressed', String(state.no)); } }
if (onlyNo) onlyNo.addEventListener('click', () => { setNo(!state.no); apply(); });
const qEl = $('q');
if (qEl) qEl.addEventListener('input', () => { state.q = qEl.value; apply(); });
function resetFilters() {
  state.cat = 'all'; state.kind = 'all'; state.no = false; state.q = ''; if (qEl) qEl.value = '';
  [['catRow', 'cat'], ['kindRow', 'kind']].forEach(([id, k]) => { const row = $(id); if (row) row.querySelectorAll('button.chip').forEach((x) => { const on = (x.dataset[k] || 'all') === 'all'; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); });
  setNo(false);
  apply();
}
// 머리 숫자 «둘 다 안 되는 것 N» → 다른 거르기를 풀고 «🚫 둘 다 안 되는 것만»을 켬(표로 가지 않음 — 표는 «AI가 필요한 것»까지 더 넓음)
const statNo = $('statNo');
if (statNo) statNo.addEventListener('click', () => {
  resetFilters(); setNo(true); apply();
  const first = sections.find((s) => !s.hidden);
  if (first) first.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  if (onlyNo) onlyNo.focus({ preventScroll: true });
  say(`🚫 둘 다 안 되는 것 ${cards.filter((c) => !c.hidden).length}개만 보여 드려요 — 위 «🚫» 단추를 다시 누르면 전부`);
});

// 찾기 줄 높이 → --fh (카드·갈래로 이동할 때 제목이 찾기 줄 밑에 숨지 않게)
const listEl = $('list');
function paintFh() { if (listEl) document.documentElement.style.setProperty('--fh', Math.round(listEl.getBoundingClientRect().height) + 'px'); }
paintFh(); if (window.ResizeObserver && listEl) new ResizeObserver(paintFh).observe(listEl);

// ---------- 바로가기: /edit/#C03 · 표의 코드 링크 → 그 카드로 ----------
function jump() {
  const id = decodeURIComponent((location.hash || '').slice(1));
  if (!/^[A-Z]\d{2}$/.test(id)) return;
  const c = byCode.get(id); if (!c) return;
  if (c.hidden) resetFilters();
  c.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 2200);
}
document.addEventListener('click', (e) => {   // 이미 같은 주소(#C03)면 hashchange 가 안 생기므로 직접
  const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
  const id = decodeURIComponent(a.getAttribute('href').slice(1));
  if (byCode.has(id) && location.hash === '#' + id) { e.preventDefault(); jump(); }
});
window.addEventListener('hashchange', jump);

// ---------- 🔥 많이 쓰는 순위 — 글자 만들기는 rank-view.js(→ 모션 사전과 같은 함수) 한 곳 ----------
//   빌드가 같은 함수로 검색 노출용 글자를 먼저 새겨 둠 → 못 읽어도(오프라인·문서 없음) 그대로 보임. 링크 #코드 이동은 위 jump() 가 맡음.
const rankStrip = $('rankStrip'), rankBox = $('rankBox');
const rankNames = Object.fromEntries(cards.map((c) => [c.id, c.dataset.name || c.id]));
const escR = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
let rankAt = 0;
async function loadRank() {
  const src = rankStrip && rankStrip.dataset.src; if (!src || !/^https:\/\//.test(src)) return;
  rankAt = Date.now();
  try {
    const r = await fetch(src, { cache: 'no-store' }); if (!r.ok) return;
    const data = parseRankDoc(await r.json()); if (!data) return;
    const h = rankHtml(rankModel(data, rankNames), escR);
    rankStrip.innerHTML = h.strip; if (rankBox) rankBox.innerHTML = h.rail;
  } catch (e) { /* 못 읽으면 빌드 때 새긴 글자 그대로 */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && rankAt && Date.now() - rankAt > 30 * 60 * 1000) loadRank(); });
loadRank();

// ---------- 견본 검토 모드(대표 검토용 · 내 컴퓨터에서만) ----------
//   주소에 ?review=1 이 있고 localhost·127.0.0.1·file: 일 때만 켜짐 → 공개 주소(web.app)에선 아무것도 만들지 않음.
//   카드마다 왼쪽 [통과/다시] 단추(기본 «통과» · 그 단추만 누르는 곳 — 카드 제목·본문을 눌러도 안 바뀜)
//   + 아래 고정 띠: 집계 · «결정 복사하기»(머리말 + 다시인 코드 목록 + sel= 한 줄, 복사가 막히면 긁어 갈 글 상자) · «닫기»
//   상태는 이 브라우저 localStorage(nd_edit_review_v1 — 막혀 있으면 이번 창에서만 기억).
const REVIEW_KEY = 'nd_edit_review_v1';
const REVIEW_HEAD = '[견본 검토 결정 2026-10-10]';
function reviewOn() {
  try {
    if (new URLSearchParams(location.search).get('review') !== '1') return false;
    const h = String(location.hostname || '').toLowerCase();
    return location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1';
  } catch (e) { return false; }
}
function setupReview() {
  const redo = new Set();
  try {
    const o = JSON.parse(localStorage.getItem(REVIEW_KEY) || 'null');
    if (o && Array.isArray(o.redo)) o.redo.forEach((c) => { if (byCode.has(c)) redo.add(c); });
  } catch (e) { /* 저장 막힘 — 이번 창에서만 */ }
  const store = () => { try { localStorage.setItem(REVIEW_KEY, JSON.stringify({ v: 1, redo: [...redo] })); } catch (e) { /* 무시 */ } };
  document.documentElement.classList.add('edit-review');

  const paintCard = (card) => {
    const b = card._rv, isRedo = redo.has(card.id);
    card.classList.toggle('rv-redo', isRedo);
    b.querySelector('.rv-ic').textContent = isRedo ? '🔁' : '✅';
    b.querySelector('.rv-t').textContent = isRedo ? '다시' : '통과';
    b.setAttribute('aria-label', `${card.id} ${card.dataset.name || ''} — 지금 «${isRedo ? '다시' : '통과'}» · 누르면 «${isRedo ? '통과' : '다시'}»`);
  };
  cards.forEach((card) => {
    const b = el('button', { type: 'button', class: 'rv-btn', 'data-code': card.id });
    const inner = el('span', { class: 'rv-in' }, b);
    el('span', { class: 'rv-ic', 'aria-hidden': 'true' }, inner);
    el('span', { class: 'rv-t', 'aria-hidden': 'true' }, inner);
    card._rv = b; card.prepend(b); paintCard(card);
  });

  const bar = el('div', { class: 'rv-bar', role: 'region', 'aria-label': '견본 검토' }, document.body);
  const sum = el('span', { class: 'rv-sum', 'aria-live': 'polite' }, bar);
  el('span', { class: 'rv-hint', text: '카드 왼쪽 단추로 «통과 / 다시» → 결정 복사하기 → 채팅에 붙여 넣기' }, bar);
  const copyB = el('button', { type: 'button', class: 'rv-copy', id: 'rvCopy', text: '결정 복사하기' }, bar);
  const closeB = el('button', { type: 'button', class: 'rv-close', id: 'rvClose', text: '닫기' }, bar);
  const cm = el('span', { class: 'rv-cm', text: '⌘W 로 닫아 주세요', hidden: true }, bar);
  const fb = el('textarea', { class: 'rv-fb', readonly: true, rows: '6', hidden: true, 'aria-label': '결정 글 — 직접 골라 복사하세요' }, bar);
  const paintSum = () => { sum.innerHTML = `견본 검토 · 통과 <b>${cards.length - redo.size}</b> · 다시 <b>${redo.size}</b> <small>/ 전체 ${cards.length}</small>`; };
  paintSum();

  const decision = () => {
    const rd = cards.filter((c) => redo.has(c.id));
    return [REVIEW_HEAD,
      `전체 ${cards.length} · 통과 ${cards.length - rd.length} · 다시 ${rd.length}`,
      rd.length ? `다시 (${rd.length}):\n` + rd.map((c) => `- ${c.id} ${c.dataset.name || ''}`).join('\n') : '다시: 없음(전부 통과)',
      'sel=' + cards.map((c) => `${c.id}:${redo.has(c.id) ? 0 : 1}`).join(',')].join('\n');
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button.rv-btn'); if (!b) return;
    const card = b.closest('.ecard'); if (!card) return;
    if (redo.has(card.id)) redo.delete(card.id); else redo.add(card.id);
    paintCard(card); paintSum(); store();
  });
  copyB.addEventListener('click', async () => {
    if (copyB.disabled) return;
    const t = decision(); copyB.disabled = true;
    const ok = await copyText(t);
    if (ok) { fb.hidden = true; copyB.textContent = '✅ 복사됨 — 채팅에 붙여 주세요'; }
    else { fb.value = t; fb.hidden = false; fb.focus(); fb.select(); copyB.textContent = '⚠️ 자동 복사 실패 — 아래 글을 긁어 가세요'; }
    setTimeout(() => { copyB.textContent = '결정 복사하기'; copyB.disabled = false; }, 2500);
  });
  closeB.addEventListener('click', () => {
    try { window.close(); } catch (e) { /* 막힘 */ }
    setTimeout(() => { if (!window.closed) cm.hidden = false; }, 300);   // 스크립트가 연 창이 아니면 브라우저가 닫기를 막음
  });
  return { redo, decision };
}
const review = reviewOn() ? setupReview() : null;

// ---------- 시작 ----------
apply();
jump();
// 검사용(사람이 쓸 일 없음)
window.__edit = { P, H, S, compose, runners, cards, itemOf, state, review };
