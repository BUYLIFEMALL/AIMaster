// 바이브코딩 모션그래픽 프롬프트 — 카드 미리보기 40종 + 찾기·분류·복사
// 모든 미리보기는 "시간 t의 순수 함수"(같은 t면 같은 그림) — 하이퍼프레임 컴포지션으로 옮기기 쉽게 한 설계.
// 3D는 WebGL 창 하나(공유 렌더러)로 그려 각 카드 캔버스에 복사한다 → 휴대폰에서도 WebGL 개수 한도에 걸리지 않음.
import * as THREE from './vendor/three.module.min.js';
import { parseRankDoc, rankModel, rankHtml } from './rank-view.js';
import { TAIL, composeParts, makeResolve, simpleParts, detailParts, partsHtml, partsText } from './compose.js';
import { register as reg_map1 } from './prev-map1.js';
import { register as reg_map2 } from './prev-map2.js';
import { register as reg_shop } from './prev-shop.js';
import { register as reg_event } from './prev-event.js';
import { register as reg_notice } from './prev-notice.js';
import { register as reg_frames } from './prev-frames.js';   // 📺💬 방송 틀·자막 F코드(원본: kobec-tools/insert_order)
import { register as reg_studio6 } from './prev-studio-b1.js'; // 🎬 1안 타임라인 모션 스튜디오 1차 배치 38종 신규 미리보기
import { register as reg_studio_b2 } from './prev-studio-b2.js'; // 🎬 1안 타임라인 모션 스튜디오 2차 배치(open/fx/person/end/life)
import { register as reg_studio_b2v } from './prev-studio-b2-visual.js'; // 🎬 지도·가게·행사·공지 33종 개별 그래픽·움직임
import { register as reg_studio_b3a } from './prev-studio-b3a.js'; // 🎬 방송 틀 1차 30종(F02~F51) 개별 그래픽·움직임
import { register as reg_studio_b3b } from './prev-studio-b3b.js'; // 🎬 방송 2차 33종(F52~F67 13종 + tvcap 자막 20종) 개별 그래픽·움직임

// ---------- 공용 도구 ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const eo = (x) => 1 - Math.pow(1 - clamp(x), 3);
const eio = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const ebk = (x) => { x = clamp(x); const c = 2.0; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const win = (t, a, b) => clamp((t - a) / (b - a));
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
const typed = (s, p) => s.slice(0, Math.round(s.length * clamp(p)));
const PAPER = '#F4F1EA', INK = '#16130E', RED = '#E8442E', YEL = '#FFD400';
const FONT = "Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
const fontReady = (spec) => (document.fonts && document.fonts.load ? document.fonts.load(spec).catch(() => {}) : Promise.resolve());

// ---------- 공유 WebGL 렌더러 ----------
let SH = null;
const _sz = new THREE.Vector2();
function shared() {
  if (!SH) {
    const c = document.createElement('canvas');
    SH = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    SH.setPixelRatio(1);
  }
  return SH;
}
function gl(st, { clear = 0x05070d, alpha = false } = {}) {
  const out = document.createElement('canvas'); out.className = 'gl'; st.append(out);
  const ctx = out.getContext('2d');
  const cam = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 200), scene = new THREE.Scene();
  let last = null;   // 마지막으로 그린 장면 — 캔버스 크기가 바뀌면(=그림이 지워짐) 다시 그림 → «미리보기 멈춤»·창 크기 변경 때 빈칸 방지
  const fit = () => {
    const d = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(st.clientWidth * d)), hh = Math.max(1, Math.round(st.clientHeight * d));
    if (out.width !== w || out.height !== hh) { out.width = w; out.height = hh; cam.aspect = w / hh; cam.updateProjectionMatrix(); if (last) render(last[0], last[1]); }
  };
  fit(); new ResizeObserver(fit).observe(st);
  function render(sc = scene, cm = cam) {
    last = [sc, cm];
    const r = shared(), w = out.width, hh = out.height;
    r.getSize(_sz); if (_sz.x !== w || _sz.y !== hh) r.setSize(w, hh, false);
    r.setClearColor(alpha ? 0x000000 : clear, alpha ? 0 : 1);
    r.render(sc, cm);
    ctx.clearRect(0, 0, w, hh); ctx.drawImage(r.domElement, 0, 0);
  }
  return { cam, scene, draw: () => render(), render, aspect: () => out.width / out.height };
}
function projectTo(st, cam, v) {
  const p = v.clone().project(cam);
  return [(p.x * 0.5 + 0.5) * st.clientWidth, (-p.y * 0.5 + 0.5) * st.clientHeight];
}

// 가짜 강의 영상 화면 (사람 = 왼쪽, 얼굴 자리 비움 규칙 시연)
function video(st, tone = 0) {
  const bgs = ['linear-gradient(160deg,#3b4a5c,#1a2330)', 'linear-gradient(160deg,#4a3b36,#221917)', 'linear-gradient(160deg,#2f4a44,#15221f)'];
  const v = h(`<div class="fill" style="background:${bgs[tone]};transform-origin:40% 45%">
    <div style="position:absolute;left:52%;top:12%;width:40%;height:44%;background:rgba(255,255,255,.08);border:.4cqw solid rgba(255,255,255,.12);border-radius:1cqw"></div>
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" style="position:absolute;left:8%;bottom:0;width:44%;height:88%">
      <ellipse cx="50" cy="34" rx="15" ry="18" fill="#c9a58a"/><path d="M50 10c-14 0-19 9-18 20 4-6 10-9 18-9s14 3 18 9c1-11-4-20-18-20z" fill="#2a1f1a"/>
      <path d="M12 100c2-26 17-40 38-40s36 14 38 40z" fill="#26324a"/><path d="M42 60l8 12 8-12z" fill="#e8e1d4"/></svg></div>`);
  st.prepend(v); return v;
}
function sceneCanvas(kind) {
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const paint = () => {
    if (kind === 'A') {
      const g = c.createLinearGradient(0, 0, 640, 360); g.addColorStop(0, '#3b4a5c'); g.addColorStop(1, '#1a2330'); c.fillStyle = g; c.fillRect(0, 0, 640, 360);
      c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(330, 44, 256, 158);
      c.fillStyle = '#26324a'; c.beginPath(); c.ellipse(170, 400, 120, 130, 0, 0, 7); c.fill();
      c.fillStyle = '#c9a58a'; c.beginPath(); c.ellipse(170, 170, 46, 56, 0, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.font = `900 30px ${FONT}`; c.fillText('장면 A · 강의', 350, 300);
    } else {
      c.fillStyle = PAPER; c.fillRect(0, 0, 640, 360); c.fillStyle = RED; c.fillRect(48, 110, 70, 10);
      c.fillStyle = INK; c.font = `900 64px ${FONT}`; c.fillText('02', 48, 190);
      c.font = `900 44px ${FONT}`; c.fillText('장면 B · 실습', 48, 250);
    }
    tex.needsUpdate = true;
  };
  paint(); fontReady(`900 44px ${FONT}`).then(paint);
  return tex;
}

// ---------- 미리보기 40종 ----------
const P = {};

/* ===== 자막·글자 ===== */
P.T03 = { L: 3, init(st) {
  const el = h(`<div style="font-size:19cqw;font-weight:920;letter-spacing:-0.02em;will-change:transform"></div>`);
  const box = h(`<div class="center"></div>`); box.append(el); st.append(box);
  const W = [['이거', '#ffb45a', '#1b2336'], ['모르면', '#4fd6ff', '#0f1420'], ['손해', '#ff6b8b', '#1d1220']];
  return (t) => {
    const i = Math.min(2, Math.floor(t)), f = t - i, w = W[i];
    el.textContent = w[0]; el.style.color = w[1]; st.style.background = w[2];
    const s = 1 + 2 * (1 - eo(f / 0.16)), sh = f < 0.3 ? Math.sin(f * 95) * (0.3 - f) * 22 : 0;
    el.style.transform = `translateX(${sh}px) scale(${s})`; el.style.opacity = clamp(f / 0.04);
  };
} };

P.B01 = { L: 4, init(st) {
  video(st);
  const el = h(`<div class="yeah" style="position:absolute;left:54%;top:26%;font-size:12.5cqw;color:${YEL};text-shadow:0 1.1cqw 0 ${INK};white-space:nowrap;transform-origin:50% 80%"></div>`); st.append(el);
  const W = ['헉!', '실화?'];
  return (t) => {
    const i = Math.floor(t / 2), f = t % 2; el.textContent = W[i];
    const s = ebk(win(f, 0.15, 0.45)) * (1 - eio(win(f, 1.7, 1.9)));
    const sh = f > 0.45 && f < 0.9 ? Math.sin(f * 70) * 1.2 : 0;
    el.style.transform = `scale(${s}) rotate(${-6 + sh * 2}deg)`; el.style.opacity = clamp(s * 2);
  };
} };

P.B02 = { L: 4, init(st) {
  const v = video(st, 1), txt = '(나만 모르나…)';
  const el = h(`<div style="position:absolute;left:50%;top:28%;font-size:6cqw;font-weight:800;color:#ece8ff;text-shadow:0 0 .8cqw rgba(0,0,0,.9),0 .3cqw .6cqw rgba(0,0,0,.8);white-space:nowrap">${[...txt].map((c) => `<span style="display:inline-block">${c}</span>`).join('')}</div>`);
  st.append(el); const sp = el.querySelectorAll('span');
  return (t) => {
    sp.forEach((s, i) => { const p = eo(win(t, 0.3 + i * 0.09, 0.8 + i * 0.09)); s.style.opacity = p * (1 - win(t, 3.3, 3.8)); s.style.filter = `blur(${(1 - p) * 0.9}cqw)`; s.style.transform = `translateY(${(1 - p) * -2 + Math.sin(t * 2 + i) * 0.4}cqw)`; });
    v.style.filter = `saturate(${1 - 0.5 * win(t, 0.2, 0.8) * (1 - win(t, 3.3, 3.8))})`;
  };
} };

P.B03 = { L: 4, init(st) {
  const v = video(st, 2), R = rng(4);
  const s = h(`<div style="position:absolute;left:60%;top:22%;width:28cqw;height:28cqw;border:1.4cqw solid ${RED};border-radius:50%;display:flex;align-items:center;justify-content:center;color:${RED};font-size:8.5cqw;font-weight:920;background:rgba(244,241,234,.12);box-shadow:inset 0 0 0 .6cqw rgba(232,68,46,.35)"></div>`);
  const dots = [...Array(10)].map(() => { const d = h(`<i style="position:absolute;border-radius:50%;background:${RED}"></i>`); d._a = R() * 6.283; d._r = 12 + R() * 8; d._s = 0.8 + R() * 1.6; st.append(d); return d; });
  st.append(s);
  return (t) => {
    const k = t < 2 ? 0 : 1, f = t % 2; s.textContent = ['정답', '인정'][k];
    const p = win(f, 0.35, 0.52), sc = 2.6 - 1.6 * eo(p);
    s.style.transform = `rotate(${-14 + k * 22}deg) scale(${sc})`; s.style.opacity = f > 0.35 && f < 1.85 ? 1 : 0;
    const hit = f > 0.52 && f < 0.75 ? Math.sin(f * 120) * (0.75 - f) * 5 : 0; v.style.transform = `translate(${hit}cqw,${hit * 0.6}cqw)`;
    dots.forEach((d) => { const q = eo(win(f, 0.52, 0.8)); d.style.display = f > 0.52 && f < 1.85 ? 'block' : 'none'; d.style.width = d.style.height = d._s + 'cqw';
      d.style.left = `calc(74% + ${Math.cos(d._a) * d._r * q}cqw)`; d.style.top = `calc(38% + ${Math.sin(d._a) * d._r * q}cqw)`; d.style.opacity = 1 - win(f, 1.4, 1.85); });
  };
} };

P.B07 = { L: 6, init(st) {
  video(st);
  const b = h(`<div style="position:absolute;left:0;right:0;bottom:6.5cqw"><div style="display:flex;align-items:stretch;height:9cqw">
    <div class="k" style="background:${RED};color:#fff;font-size:4.2cqw;font-weight:900;padding:0 2.6cqw;display:flex;align-items:center">속보</div>
    <div class="t" style="flex:1;background:${PAPER};color:${INK};font-size:4.2cqw;font-weight:900;display:flex;align-items:center;padding:0 2.4cqw;white-space:nowrap;overflow:hidden">오늘의 핵심: 질문을 바꾸면 답이 바뀐다</div></div></div>`);
  const tk = h(`<div style="position:absolute;left:0;right:0;bottom:0;height:6.5cqw;background:${INK};overflow:hidden;display:flex;align-items:center"><div class="in" style="white-space:nowrap;font-size:3cqw;color:${PAPER};font-weight:700"></div></div>`);
  st.append(b, tk);
  const inn = tk.querySelector('.in'); inn.textContent = '● 다음 시간: 엑셀 자동화 실습   ● 자료는 고정 댓글에   ● 질문은 댓글로 남겨 주세요   '.repeat(4);
  const k = b.querySelector('.k'), tt = b.querySelector('.t');
  return (t) => {
    k.style.transform = `translateX(${(1 - eo(win(t, 0.2, 0.5))) * -100}%)`;
    tt.style.clipPath = `inset(0 ${100 - eo(win(t, 0.45, 0.9)) * 100}% 0 0)`;
    tk.style.transform = `translateY(${(1 - eo(win(t, 0.1, 0.4))) * 100}%)`;
    inn.style.transform = `translateX(${-(t / 6) * 50}%)`;
  };
} };

P.T20 = { L: 7, init(st) {
  st.style.background = 'radial-gradient(circle at 50% 45%,#2a2118,#0d0a07)';
  const words = '좋은 질문이 좋은 답을 만든다'.split(' ');
  const q = h(`<div class="center" style="gap:3cqw;padding:0 8cqw"><div style="font-size:9cqw;color:#ffb45a;line-height:.5;font-family:Georgia,serif">“</div>
    <div class="w" style="font-size:6.4cqw;font-weight:900;color:#f5e9d7;text-align:center;line-height:1.35">${words.map((w) => `<span style="display:inline-block;margin:0 .6cqw">${w}</span>`).join('')}</div>
    <div class="s" style="font-size:2.8cqw;color:#bfae93;font-weight:700">— 예시 문구 · 출처 표기 자리</div></div>`);
  const cv = document.createElement('canvas'); cv.width = 200; cv.height = 112; cv.className = 'gl'; cv.style.mixBlendMode = 'overlay'; cv.style.opacity = '.35'; cv.style.imageRendering = 'pixelated';
  st.append(q, cv); const c = cv.getContext('2d'), img = c.createImageData(200, 112), sp = q.querySelectorAll('.w span'), s = q.querySelector('.s');
  return (t) => {
    sp.forEach((el, i) => { const p = eo(win(t, 0.4 + i * 0.45, 0.9 + i * 0.45)); el.style.opacity = p; el.style.transform = `translateY(${(1 - p) * 2}cqw)`; el.style.filter = `blur(${(1 - p) * 0.8}cqw)`; });
    s.style.opacity = win(t, 3.2, 3.8); q.style.opacity = 1 - win(t, 6.4, 7);
    const R = rng(Math.floor(t * 24) + 1);
    for (let i = 0; i < img.data.length; i += 4) { const g = R() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = g; img.data[i + 3] = 255; }
    c.putImageData(img, 0, 0);
  };
} };

/* ===== 설명·교육 ===== */
P.T10 = { L: 5, init(st) {
  st.style.background = '#f5f7fb';
  st.append(h(`<svg viewBox="0 0 160 90" class="fill" style="font-family:Pretendard,sans-serif">
    <defs><marker id="mArrowT10" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1e3a8a"/></marker></defs>
    <path class="ln" d="M47 45 H61" stroke="#1e3a8a" stroke-width="1.4" fill="none" marker-end="url(#mArrowT10)" pathLength="1" stroke-dasharray="1" />
    <path class="ln" d="M99 45 H113" stroke="#1e3a8a" stroke-width="1.4" fill="none" marker-end="url(#mArrowT10)" pathLength="1" stroke-dasharray="1" />
    ${[['자료', 10, '#e0e7ff', '#1e3a8a'], ['AI', 62, '#1e3a8a', '#fff'], ['보고서', 114, '#fde68a', '#78350f']].map(([s, x, bg, fg]) =>
      `<g class="bx" style="transform-origin:${x + 18}px 45px"><rect x="${x}" y="33" width="36" height="24" rx="4" fill="${bg}"/><text x="${x + 18}" y="48.5" text-anchor="middle" font-size="8" font-weight="800" fill="${fg}">${s}</text></g>`).join('')}
    <text class="lb" x="80" y="75" text-anchor="middle" font-size="6.5" font-weight="700" fill="#475569">넣으면 → 생각하고 → 결과가 나온다</text></svg>`));
  const bx = st.querySelectorAll('.bx'), ln = st.querySelectorAll('.ln'), lb = st.querySelector('.lb');
  return (t) => {
    const out = 1 - win(t, 4.5, 4.95);
    [0.2, 1.1, 2.0].forEach((a, i) => { bx[i].style.transform = `scale(${ebk(win(t, a, a + 0.4)) * out})`; });
    [[0.6, 1.1], [1.5, 2.0]].forEach(([a, b], i) => { ln[i].style.strokeDashoffset = 1 - win(t, a, b); ln[i].style.opacity = out; });
    lb.style.opacity = win(t, 2.4, 2.8) * out;
  };
} };

P.T11 = { L: 7, init(st) {
  st.style.background = '#f4f6fa';
  const wrap = h(`<div class="fill"></div>`);
  const u = h(`<div style="position:absolute;right:5cqw;top:6cqw;max-width:60%;background:#2563eb;color:#fff;font-size:3.6cqw;font-weight:700;padding:2cqw 3cqw;border-radius:3cqw 3cqw .8cqw 3cqw"></div>`);
  const dots = h(`<div style="position:absolute;left:5cqw;top:20cqw;background:#fff;padding:2cqw 3cqw;border-radius:3cqw;font-size:4cqw;color:#94a3b8;letter-spacing:.3em">•••</div>`);
  const a = h(`<div style="position:absolute;left:5cqw;top:20cqw;width:68%;background:#fff;color:#1e293b;font-size:3.4cqw;font-weight:600;padding:2.2cqw 3cqw;border-radius:3cqw 3cqw 3cqw .8cqw;box-shadow:0 .5cqw 2cqw rgba(0,0,0,.06)"></div>`);
  const inp = h(`<div style="position:absolute;left:4cqw;right:4cqw;bottom:4cqw;height:8cqw;border-radius:4cqw;background:#fff;border:.3cqw solid #e2e8f0;display:flex;align-items:center;padding:0 3cqw;font-size:3.2cqw;color:#94a3b8">메시지를 입력하세요</div>`);
  wrap.append(u, dots, a, inp); st.append(wrap);
  const q = '회의록 3줄로 요약해줘', ans = ['① 예산은 다음 주에 확정', '② 담당은 기획팀', '③ 교육은 11월에 진행'];
  return (t) => {
    u.textContent = typed(q, win(t, 0.3, 1.4)); u.style.opacity = t > 0.3 ? 1 : 0;
    dots.style.opacity = t > 1.7 && t < 2.5 ? 0.4 + 0.6 * Math.abs(Math.sin(t * 6)) : 0;
    const s = typed(ans.join('\n'), win(t, 2.5, 5));
    a.style.opacity = t > 2.5 ? 1 : 0; a.innerHTML = s.split('\n').map((l) => `<div>${l}</div>`).join('');
    wrap.style.opacity = 1 - win(t, 6.6, 7);
  };
} };

P.T12 = { L: 6, init(st) {
  st.style.background = 'linear-gradient(135deg,#1e1b4b,#0f172a)';
  const w = h(`<div style="position:absolute;inset:6cqw 8cqw;border-radius:2cqw;background:#0b1020;box-shadow:0 2cqw 6cqw rgba(0,0,0,.5);overflow:hidden;font-family:ui-monospace,Menlo,monospace">
    <div style="height:5cqw;background:#1a2138;display:flex;gap:1cqw;align-items:center;padding:0 2cqw"><i style="width:1.6cqw;height:1.6cqw;border-radius:9px;background:#ff5f57"></i><i style="width:1.6cqw;height:1.6cqw;border-radius:9px;background:#febc2e"></i><i style="width:1.6cqw;height:1.6cqw;border-radius:9px;background:#28c840"></i></div>
    <div class="o" style="padding:2.5cqw 3cqw;font-size:3.2cqw;line-height:1.8;color:#cbd5e1"></div></div>`);
  st.append(w); const o = w.querySelector('.o');
  const L = [[1.2, "<span style='color:#94a3b8'>● 파일 읽는 중…</span>"], [2.2, "<span style='color:#3ddc97'>✓</span> 정리 완료"], [3.0, "<span style='color:#3ddc97'>✓</span> 결과 저장"], [3.8, "<span style='color:#ffb45a'>끝! 3단계를 마쳤어요</span>"]];
  return (t) => {
    const cur = t % 0.8 < 0.4 ? '▍' : '';
    o.innerHTML = `<div><span style="color:#4fd6ff">$</span> ${typed('npm run build', win(t, 0.2, 1.0))}${t < 1.1 ? cur : ''}</div>` + L.filter(([a]) => t > a).map(([, s]) => `<div>${s}</div>`).join('');
  };
} };

P.T13 = { L: 6, init(st) {
  const G = gl(st, { clear: 0x0f1424 });
  G.scene.add(new THREE.HemisphereLight(0xfff1dd, 0x223355, 1.2)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(4, 8, 5); G.scene.add(d);
  const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 });
  const box = (w, hh, dd, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, dd), M(c)); m.position.set(x, y + hh / 2, z); G.scene.add(m); return m; };
  box(8, 0.2, 5, 0xe9d8b8, 0, -0.2, 0); box(3.2, 1.4, 0.15, 0x8b5e3c, 1.3, 0, -2.4); box(0.15, 1.4, 4.8, 0x8b5e3c, 2.9, 0, 0);
  box(0.4, 0.9, 2.4, 0x475569, -0.4, 0, 0); box(1.6, 0.8, 0.9, 0x94a3b8, 1.9, 0, -1.5);
  box(0.9, 0.5, 0.9, 0xf59e0b, -2.6, 0, 1.0); box(0.9, 0.5, 0.9, 0xf59e0b, -2.6, 0, -1.0);
  const person = new THREE.Group(); const bd = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.7, 16), M(0x2563eb)); bd.position.y = 0.35;
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), M(0xffd7b5)); hd.position.y = 0.9; person.add(bd, hd); person.position.set(-2.1, 0, 1.1); G.scene.add(person);
  const chef = person.clone(); chef.children[0].material = M(0xffffff); chef.position.set(1.9, 0, -0.6); G.scene.add(chef);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), new THREE.MeshStandardMaterial({ color: 0xff6b8b, emissive: 0xff3366, emissiveIntensity: 1.2 })); G.scene.add(ball);
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-2.1, 1.3, 1.1), new THREE.Vector3(-0.4, 1.35, 0.5), new THREE.Vector3(1.9, 1.3, -0.6), new THREE.Vector3(-0.4, 1.35, -0.2), new THREE.Vector3(-2.1, 1.3, 1.1)]);
  const labs = [['손님 = 사용자', person.position, 1.75], ['주문 창구 = API', new THREE.Vector3(-0.4, 0, 1.25), 1.0], ['주방 = 백엔드', chef.position, 1.75]].map(([s, pos, y]) => {
    const el = h(`<div style="position:absolute;left:0;top:0;background:rgba(255,255,255,.93);color:#0f172a;font-size:2.9cqw;font-weight:800;padding:.6cqw 1.6cqw;border-radius:1.2cqw;white-space:nowrap;box-shadow:0 .4cqw 1.2cqw rgba(0,0,0,.25)">${s}</div>`);
    st.append(el); return [el, pos, y];
  });
  return (t) => {
    const a = 0.15 + Math.sin((t / 6) * 6.283) * 0.25; G.cam.position.set(Math.sin(a) * 11, 7, Math.cos(a) * 11); G.cam.lookAt(0, 0.3, 0); G.cam.updateMatrixWorld();
    ball.position.copy(path.getPoint((t / 3) % 1)); G.draw();
    labs.forEach(([el, pos, y]) => { const [x, yy] = projectTo(st, G.cam, pos.clone().setY(y)); el.style.transform = `translate(${x}px,${yy}px) translate(-50%,-100%)`; });
  };
} };

P.T14 = { L: 7, init(st) {
  st.style.background = 'linear-gradient(160deg,#fff7ed,#ffe4e6)';
  st.append(h(`<div class="center" style="gap:2cqw;color:#1f2937">
    <div style="font-size:3cqw;font-weight:800;color:#e11d48;letter-spacing:.15em">OX 퀴즈</div>
    <div style="font-size:5.2cqw;font-weight:900;text-align:center;padding:0 6cqw">비밀번호를 AI 채팅창에 넣어도 된다?</div>
    <div style="position:relative;width:16cqw;height:16cqw"><svg viewBox="0 0 40 40" style="width:100%;height:100%;transform:rotate(-90deg)"><circle cx="20" cy="20" r="17" fill="none" stroke="#fecdd3" stroke-width="4"/><circle class="rg" cx="20" cy="20" r="17" fill="none" stroke="#e11d48" stroke-width="4" pathLength="1" stroke-dasharray="1" stroke-linecap="round"/></svg>
    <div class="nm center" style="font-size:7cqw;font-weight:900"></div></div>
    <div class="an" style="font-size:3.4cqw;font-weight:800;color:#be123c">정답 X · 비밀번호는 절대 넣지 않아요</div></div>`));
  const X = h(`<div class="center" style="pointer-events:none"><div class="x" style="font-size:40cqw;font-weight:900;color:#e11d48;opacity:0">✕</div></div>`); st.append(X);
  const rg = st.querySelector('.rg'), nm = st.querySelector('.nm'), an = st.querySelector('.an'), x = X.querySelector('.x');
  return (t) => {
    rg.style.strokeDashoffset = win(t, 1, 6); nm.textContent = t < 6 ? Math.max(1, Math.ceil(5 - (t - 1))) : '0';
    const s = win(t, 6, 6.18); x.style.opacity = t > 6 ? 0.9 : 0; x.style.transform = `scale(${2.2 - 1.2 * eo(s)}) rotate(${-8 * (1 - s)}deg)`;
    an.style.opacity = win(t, 6.3, 6.6);
  };
} };

P.T17 = { L: 5, init(st) {
  st.style.background = 'linear-gradient(135deg,#0f172a,#1e1b4b)';
  const c = h(`<div class="center"><div class="cd" style="background:#fff;color:#0f172a;border-radius:3cqw;padding:3.5cqw 5cqw;min-width:56%;box-shadow:0 2cqw 6cqw rgba(0,0,0,.45)">
    <div style="font-size:2.6cqw;font-weight:800;color:#6366f1;letter-spacing:.15em">오늘의 용어</div>
    <div style="font-size:9cqw;font-weight:900;line-height:1.1">API</div>
    <div style="font-size:2.6cqw;color:#64748b;font-weight:700">Application Programming Interface</div>
    <div style="position:relative;display:inline-block;margin-top:2cqw"><div class="hl" style="position:absolute;left:-.5cqw;right:-.5cqw;bottom:.2cqw;height:45%;background:#fde68a;transform-origin:left"></div>
    <div class="m" style="position:relative;font-size:4.4cqw;font-weight:900"></div></div></div></div>`);
  st.append(c); const cd = c.querySelector('.cd'), hl = c.querySelector('.hl'), m = c.querySelector('.m');
  return (t) => {
    const s = ebk(win(t, 0.2, 0.6)) * (1 - eio(win(t, 4.4, 4.8))); cd.style.transform = `scale(${s}) rotate(${(1 - clamp(s)) * -6}deg)`; cd.style.opacity = clamp(s * 1.5);
    m.textContent = typed('= 식당의 주문 창구', win(t, 0.9, 1.9)); hl.style.transform = `scaleX(${eo(win(t, 2.1, 2.6))})`;
  };
} };

P.T19 = { L: 6, init(st) {
  st.style.background = '#e2e8f0';
  const ui = h(`<div class="fill" style="transform-origin:78% 78%">
    <div style="position:absolute;left:0;right:0;top:0;height:9%;background:#1e293b"></div>
    <div style="position:absolute;left:0;top:9%;bottom:0;width:20%;background:#cbd5e1"></div>
    ${[0, 1, 2].map((i) => `<div style="position:absolute;left:${25 + i * 24}%;top:18%;width:21%;height:34%;background:#fff;border-radius:1.2cqw"></div>`).join('')}
    <div style="position:absolute;left:25%;top:58%;width:45%;height:6%;background:#fff;border-radius:1cqw"></div>
    <div style="position:absolute;left:25%;top:68%;width:30%;height:6%;background:#fff;border-radius:1cqw"></div>
    <div style="position:absolute;left:72%;top:74%;width:14%;height:9%;background:#2563eb;border-radius:1.2cqw;color:#fff;font-size:2.6cqw;font-weight:800;display:flex;align-items:center;justify-content:center">보내기</div></div>`);
  const ov = h(`<div class="fill"></div>`), tip = h(`<div style="position:absolute;right:20%;top:44%;background:#ffb45a;color:#1a0f00;font-size:3.4cqw;font-weight:900;padding:1cqw 2.4cqw;border-radius:1.5cqw">여기를 누르세요 ↘</div>`);
  st.append(ui, ov, tip);
  return (t) => {
    const on = win(t, 0.8, 1.4) * (1 - win(t, 4.8, 5.6)), z = eio(win(t, 1.6, 2.8)) * (1 - eio(win(t, 4.6, 5.6)));
    ui.style.transform = `scale(${1 + z * 0.9})`;
    const r = 14 - z * 4;
    ov.style.background = `radial-gradient(circle at 79% 78.5%, transparent ${r}cqw, rgba(2,6,23,${0.7 * on}) ${r + 0.6}cqw)`;
    tip.style.opacity = win(t, 2.8, 3.1) * (1 - win(t, 4.5, 4.8)); tip.style.transform = `translateY(${(1 - eo(win(t, 2.8, 3.2))) * 2}cqw)`;
  };
} };

/* ===== 데이터·비교 ===== */
P.T06 = { L: 6, init(st) {
  const G = gl(st, { clear: 0x04060c }); const C = [12, 18, 15, 22, 19, 27, 24, 31, 28, 35, 33, 40]; // 예시 데이터
  G.scene.fog = new THREE.FogExp2(0x04060c, 0.03);
  G.scene.add(new THREE.HemisphereLight(0x5a78c8, 0x0a0c14, 1)); const dl = new THREE.DirectionalLight(0x9fb4ff, 1.5); dl.position.set(-5, 10, 6); G.scene.add(dl);
  G.scene.add(new THREE.GridHelper(60, 60, 0x1a3a66, 0x0e1c33));
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const n = C.length, bs = C.map((c, k) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x0d1526, emissive: k >= n - 2 ? 0x1c4a80 : 0xb86a1e, emissiveIntensity: 0.9, roughness: 0.4 }));
    const x = (k - (n - 1) / 2) * 1.5; m.position.set(x, 0, -0.012 * x * x); m.scale.set(0.9, 0.001, 0.9); G.scene.add(m); return m;
  });
  st.append(h(`<div class="cap">예시 데이터</div>`));
  return (t) => {
    bs.forEach((m, k) => { m.scale.y = 0.001 + C[k] * 0.15 * eo((t - 0.2 - k * 0.16) / 0.8); });
    const a = -0.25 + (t / 6) * 0.5; G.cam.position.set(Math.sin(a) * 20, 8, Math.cos(a) * 20); G.cam.lookAt(0, 2.4, -1); G.draw();
  };
} };

P.T07 = { L: 6, init(st) {
  const cv = document.createElement('canvas'); cv.className = 'gl'; st.append(cv); const c = cv.getContext('2d');
  const lab = h(`<div class="cap" style="color:#eef3ff;font-size:4cqw;font-weight:800"></div>`); st.append(lab);
  const R = rng(3), pins = [];
  const inMap = (x, y) => { const dx = (x - 0.52) / 0.2, dy = (y - 0.5) / 0.42; return dx * dx + dy * dy < 1 && !(x > 0.62 && y > 0.75); };
  while (pins.length < 14) { const x = R(), y = R(); if (inMap(x, y)) pins.push([x, y]); }
  return (t) => {
    const W = cv.width = Math.max(1, st.clientWidth * 2), H = cv.height = Math.max(1, st.clientHeight * 2);
    c.fillStyle = '#070b16'; c.fillRect(0, 0, W, H);
    for (let gx = 0; gx < 1; gx += 0.018) for (let gy = 0; gy < 1; gy += 0.032) {
      if (!inMap(gx, gy)) continue; c.fillStyle = '#1e3358'; c.beginPath(); c.arc(gx * W, gy * H, W * 0.0025, 0, 7); c.fill();
    }
    let shown = 0;
    pins.forEach(([x, y], i) => {
      const at = 0.3 + i * 0.28, p = eo((t - at) / 0.35); if (p <= 0) return; shown++;
      const r = ((t - at - 0.35) * 0.8) % 1;
      if (t > at + 0.35) { c.strokeStyle = `rgba(79,214,255,${1 - r})`; c.lineWidth = W * 0.002; c.beginPath(); c.arc(x * W, y * H, W * 0.04 * r, 0, 7); c.stroke(); }
      c.fillStyle = '#ffb45a'; c.beginPath(); c.arc(x * W, y * H - (1 - p) * H * 0.2, W * 0.008, 0, 7); c.fill();
    });
    lab.textContent = `매장 ${shown}곳 (예시)`;
  };
} };

P.T08 = { L: 6, init(st) {
  st.style.background = '#0d1322';
  const names = ['항목 A', '항목 B', '항목 C', '항목 D', '항목 E'], colors = ['#4fd6ff', '#ffb45a', '#ff6b8b', '#3ddc97', '#a78bfa'];
  const R = rng(11), base = names.map(() => 10 + R() * 20), grow = names.map(() => 6 + R() * 22), wig = names.map(() => R() * 6);
  const rows = names.map((n, i) => {
    const r = h(`<div style="position:absolute;left:4cqw;right:6cqw;height:9cqw;display:flex;align-items:center;gap:1.5cqw;transition:top .45s cubic-bezier(.3,.8,.3,1)">
      <div style="width:13cqw;font-size:3.2cqw;color:#c9d5ee;font-weight:700">${n}</div>
      <div class="b" style="height:6.5cqw;border-radius:1cqw;background:${colors[i]}"></div><div class="v" style="font-size:3.2cqw;font-weight:800;color:#eef3ff;font-variant-numeric:tabular-nums"></div></div>`);
    st.append(r); return r;
  });
  st.append(h(`<div class="cap" style="left:auto;right:3cqw;bottom:2cqw">예시 데이터</div>`));
  return (t) => {
    const v = names.map((_, i) => base[i] + grow[i] * eio(t / 5) + Math.sin(t * 1.3 + wig[i]) * 4 * eio(t / 5));
    const mx = Math.max(...v), order = v.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).map((a) => a[1]);
    order.forEach((i, rank) => { rows[i].style.top = `${5 + rank * 10.5}cqw`; rows[i].querySelector('.b').style.width = `${(v[i] / mx) * 56}cqw`; rows[i].querySelector('.v').textContent = Math.round(v[i]); });
  };
} };

P.T09 = { L: 4, init(st) {
  const mk = (bg, tag, title, icon) => h(`<div class="fill" style="background:${bg};display:flex;align-items:center;justify-content:center;flex-direction:column;gap:1.5cqw;color:#eef3ff">
    <div style="font-size:10cqw">${icon}</div><div style="font-size:3cqw;letter-spacing:.2em;color:#9fb0d0;font-weight:800">${tag}</div><div style="font-size:5.5cqw;font-weight:900">${title}</div></div>`);
  const a = mk('#1a1420', 'BEFORE', '하나하나 손으로', '📄📄📄'), b = mk('#0f2230', 'AFTER', 'AI와 함께 한 번에', '⚡');
  const line = h(`<div style="position:absolute;top:0;bottom:0;width:.5cqw;background:#fff;box-shadow:0 0 2cqw #4fd6ff"></div>`);
  st.append(a, b, line);
  return (t) => { const x = 50 + 32 * Math.sin((t / 4) * 6.283); b.style.clipPath = `inset(0 0 0 ${x}%)`; line.style.left = `calc(${x}% - .25cqw)`; };
} };

P.B10 = { L: 5, init(st) {
  st.style.background = PAPER;
  const box = h(`<div class="fill" style="padding:5cqw 7cqw;color:${INK}"><div style="font-size:2.8cqw;font-weight:800;color:${RED};letter-spacing:.15em">LIVE POLL · 예시</div>
    <div style="font-size:5.6cqw;font-weight:900;margin:.5cqw 0 3cqw">여러분의 선택은?</div><div class="rows" style="display:grid;gap:2.2cqw"></div></div>`);
  st.append(box); const D = [['A. 바로 써본다', 62], ['B. 좀 더 배운다', 27], ['C. 아직 모르겠다', 11]];
  const rows = D.map(([n, v], i) => { const r = h(`<div style="display:grid;grid-template-columns:30cqw 1fr 10cqw;align-items:center;gap:2cqw"><div style="font-size:3.4cqw;font-weight:800">${n}</div>
    <div style="height:5.6cqw;background:#e2ddd1;border-radius:.8cqw;overflow:hidden"><div class="b" style="height:100%;width:0;background:${i ? INK : RED}"></div></div><div class="v" style="font-size:4cqw;font-weight:900;text-align:right;font-variant-numeric:tabular-nums"></div></div>`); box.querySelector('.rows').append(r); return [r, v]; });
  return (t) => rows.forEach(([r, v], i) => { const p = eo(win(t, 0.5 + i * 0.25, 2 + i * 0.25)); r.querySelector('.b').style.width = v * p + '%'; r.querySelector('.v').textContent = Math.round(v * p) + '%'; });
} };

/* ===== 장면 전환 ===== */
P.B09 = { L: 3, init(st) {
  video(st, 1);
  const a = h(`<div class="fill" style="background:${RED};clip-path:polygon(0 0,0 0,0 100%,0 100%)"></div>`);
  const b = h(`<div class="fill" style="background:${INK};clip-path:polygon(0 0,0 0,0 100%,0 100%);display:flex;align-items:center;padding-left:8cqw;gap:3cqw">
    <div class="n" style="font-size:22cqw;font-weight:900;color:${RED};line-height:1">02</div><div><div style="font-size:2.8cqw;color:#bdb6a8;font-weight:800;letter-spacing:.2em">CORNER</div><div style="font-size:7cqw;font-weight:900;color:${PAPER}">실습 시간</div></div></div>`);
  st.append(a, b);
  const poly = (p) => { const x = p * 140; return `polygon(${x - 40}% 0,${x}% 0,${x - 20}% 100%,${x - 60}% 100%)`; };
  return (t) => {
    a.style.clipPath = poly(eio(win(t, 0.2, 0.7)) * 1.3);
    const pi = eo(win(t, 0.35, 0.7)), po = eio(win(t, 2.2, 2.6));
    b.style.clipPath = `polygon(${-60 + pi * 60 + po * 160}% 0,${pi * 160}% 0,${pi * 160 - 20}% 100%,${-80 + pi * 60 + po * 160}% 100%)`;
    b.querySelector('.n').style.transform = `translateX(${(1 - eo(win(t, 0.5, 0.9))) * -10}cqw)`;
  };
} };

P.B12 = { L: 3.5, init(st) {
  const G = gl(st, { clear: 0x06080e }); const A = sceneCanvas('A'), B = sceneCanvas('B');
  const side = new THREE.MeshBasicMaterial({ color: 0x111418 });
  const cube = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 16), [new THREE.MeshBasicMaterial({ map: B }), side, side, side, new THREE.MeshBasicMaterial({ map: A }), side]);
  G.scene.add(cube); const fit = 4.5 / Math.tan((38 * Math.PI) / 360);
  return (t) => {
    const p = eio(win(t, 1.0, 1.9)); cube.rotation.y = -p * Math.PI / 2;
    G.cam.position.set(0, 0, 8 + fit + Math.sin(p * Math.PI) * 9); G.cam.lookAt(0, 0, 0); G.draw();
  };
} };

P.B13 = { L: 4, init(st) {
  const G = gl(st); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const A = sceneCanvas('A'), B = sceneCanvas('B');
  const mat = new THREE.ShaderMaterial({ uniforms: { a: { value: A }, b: { value: B }, p: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform sampler2D a,b; uniform float p;
      float hs(vec2 q){ return fract(sin(dot(q, vec2(127.1,311.7)))*43758.5453); }
      float ns(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 q){ float s=0., w=.5; for(int i=0;i<5;i++){ s+=w*ns(q); q*=2.1; w*=.5; } return s; }
      void main(){ vec2 c = v - vec2(.3,.5); c.x *= 1.78; float d = length(c) + (fbm(v*5.)-.5)*.45;
        float r = p*1.9; float m = smoothstep(r, r-.03, d); float edge = smoothstep(r-.06, r-.02, d) * m;
        vec3 col = mix(texture2D(a,v).rgb, texture2D(b,v).rgb, m); col = mix(col, vec3(.086,.075,.055), edge*.9);
        gl_FragColor = vec4(col,1.); }` });
  const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  return (t) => { mat.uniforms.p.value = eio(win(t, 0.8, 2.4)); G.render(sc, cam); };
} };

P.B14 = { L: 3.5, init(st) {
  const a = video(st, 0);
  const b = h(`<div class="fill" style="background:${PAPER};display:flex;align-items:center;padding-left:8cqw;opacity:0"><div style="font-size:8cqw;font-weight:900;color:${INK}">장면 B</div></div>`); st.append(b);
  const lk = h(`<div class="fill" style="mix-blend-mode:screen;opacity:0"></div>`); st.append(lk);
  return (t) => {
    const p = win(t, 1.0, 2.0), pk = Math.sin(p * Math.PI);
    lk.style.opacity = pk; lk.style.background = `radial-gradient(circle at ${10 + p * 90}% ${30 + p * 30}%, rgba(255,240,210,1) 0%, rgba(255,140,60,.9) 18%, rgba(255,60,120,.6) 38%, rgba(0,0,0,0) 65%)`;
    b.style.opacity = win(t, 1.4, 1.55); a.style.filter = `brightness(${1 + pk * 0.8})`;
  };
} };

P.B15 = { L: 5, init(st) {
  const tones = ['linear-gradient(160deg,#3b4a5c,#1a2330)', 'linear-gradient(160deg,#4a3b36,#221917)', 'linear-gradient(160deg,#2f4a44,#15221f)', 'linear-gradient(160deg,#4a4536,#222017)'];
  const Pn = tones.map((bg, i) => { const p = h(`<div style="position:absolute;background:${bg};border:.4cqw solid ${INK};overflow:hidden"><div style="position:absolute;left:4%;top:6%;background:${RED};color:#fff;font-size:2.6cqw;font-weight:900;padding:.3cqw 1.2cqw">캠 ${i + 1}</div>
    <svg viewBox="0 0 100 60" style="position:absolute;inset:0;width:100%;height:100%"><ellipse cx="50" cy="26" rx="9" ry="11" fill="#c9a58a"/><path d="M28 60c2-15 11-22 22-22s20 7 22 22z" fill="#26324a"/></svg></div>`); st.append(p); return p; });
  const lay = (el, x, y, w, hh) => Object.assign(el.style, { left: x + '%', top: y + '%', width: w + '%', height: hh + '%' });
  return (t) => {
    const a = eio(win(t, 0.6, 1.2)), b = eio(win(t, 1.8, 2.4)), k = 1 - eio(win(t, 4.2, 4.8));
    const w0 = 100 - 50 * a * k, h1 = 100 - 50 * b * k;
    lay(Pn[0], 0, 0, w0, h1); lay(Pn[1], w0, 0, 100 - w0 + 0.001, h1); lay(Pn[2], 0, h1, 50, 100 - h1); lay(Pn[3], 50, h1, 50, 100 - h1);
    Pn[1].style.display = a * k > 0.001 ? 'block' : 'none'; Pn[2].style.display = Pn[3].style.display = b * k > 0.001 ? 'block' : 'none';
  };
} };

P.B16 = { L: 4, init(st) {
  const v = video(st, 1);
  const cv = document.createElement('canvas'); cv.className = 'gl'; cv.width = 160; cv.height = 90; cv.style.imageRendering = 'pixelated'; cv.style.mixBlendMode = 'screen'; st.append(cv); const c = cv.getContext('2d');
  const lab = h(`<div style="position:absolute;left:5cqw;top:4cqw;font-family:ui-monospace,Menlo,monospace;font-size:5cqw;font-weight:900;color:#fff;text-shadow:.35cqw 0 #ff2b55,-.35cqw 0 #22d3ee">◀◀ 10분 전</div>`);
  const tc = h(`<div style="position:absolute;right:5cqw;bottom:4cqw;font-family:ui-monospace,Menlo,monospace;font-size:3.6cqw;color:#fff;text-shadow:.3cqw 0 #ff2b55,-.3cqw 0 #22d3ee"></div>`); st.append(lab, tc);
  return (t) => {
    const on = t > 0.4 && t < 3.4; lab.style.opacity = on ? (t % 0.8 < 0.55 ? 1 : 0.2) : 0;
    const sec = Math.max(0, Math.round(15 * 60 - (t - 0.4) * 190)); tc.textContent = on ? `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}` : '';
    v.style.filter = on ? 'saturate(1.6) contrast(1.2) hue-rotate(-10deg)' : 'none';
    v.style.transform = on ? `translateX(${Math.sin(t * 50) * 0.6}cqw)` : 'none';
    c.clearRect(0, 0, 160, 90); if (!on) return;
    const R = rng(Math.floor(t * 20) + 1);
    for (let y = 0; y < 90; y += 2) { c.fillStyle = `rgba(255,255,255,${0.04 + R() * 0.03})`; c.fillRect(0, y, 160, 1); }
    for (let i = 0; i < 3; i++) { const y = (R() * 90) | 0, hh = 1 + ((R() * 5) | 0); c.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.4})`; c.fillRect(0, y, 160, hh); }
  };
} };

/* ===== 오프닝·로고 ===== */
P.T01 = { L: 6, init(st) {
  const G = gl(st); G.cam.position.set(0, 0, 7);
  const geo = new THREE.BufferGeometry();
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  G.scene.add(pts);
  let n = 0, tg = null, st0 = null, out = null, pos = null;
  const build = () => {
    const cv = document.createElement('canvas'); cv.width = 260; cv.height = 70;
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.font = `900 60px ${FONT}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('LOGO', 130, 38);
    const data = cx.getImageData(0, 0, 260, 70).data, T = [];
    for (let y = 0; y < 70; y += 2) for (let x = 0; x < 260; x += 2) if (data[(y * 260 + x) * 4 + 3] > 128) T.push((x - 130) / 30, -(y - 35) / 30, 0);
    n = T.length / 3; tg = T; const R = rng(7); st0 = new Float32Array(n * 3); out = new Float32Array(n * 3); const col = new Float32Array(n * 3); pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = R() * 6.283, ph = Math.acos(2 * R() - 1), rr = 4 + R() * 4;
      st0.set([rr * Math.sin(ph) * Math.cos(th), rr * Math.sin(ph) * Math.sin(th), rr * Math.cos(ph)], i * 3);
      out.set([T[i * 3] * 2.5 + (R() - 0.5) * 6, T[i * 3 + 1] * 2.5 + (R() - 0.5) * 6, (R() - 0.5) * 8], i * 3);
      const c = new THREE.Color().lerpColors(new THREE.Color(0x4fd6ff), new THREE.Color(0xffb45a), (T[i * 3] + 4.3) / 8.6);
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  };
  build(); fontReady(`900 60px ${FONT}`).then(build);
  return (t) => {
    const a = eio(t / 2.2), b = eio((t - 4.5) / 1.4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const j = i * 3 + k, wob = k === 2 ? Math.sin(t * 3 + i * 0.37) * 0.04 * (1 - b) : 0;
      pos[j] = (st0[j] + (tg[j] - st0[j]) * a) * (1 - b) + out[j] * b + wob;
    }
    geo.attributes.position.needsUpdate = true;
    pts.rotation.y = Math.sin((t / 6) * 6.283) * 0.25; G.draw();
  };
} };

P.B08 = { L: 3.5, init(st) {
  const G = gl(st, { clear: 0x0b0a09 }); G.cam.position.set(0, 0, 6);
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const paint = () => {
    c.clearRect(0, 0, 512, 512); c.fillStyle = PAPER; c.beginPath(); c.arc(256, 256, 256, 0, 7); c.fill(); c.fillStyle = RED; c.fillRect(160, 150, 16, 90);
    c.fillStyle = INK; c.textAlign = 'center'; c.font = `900 64px ${FONT}`; c.fillText('BUYLIFE', 256, 210); c.font = `900 84px ${FONT}`; c.fillText('AIMaster', 256, 320);
    tex.needsUpdate = true;
  };
  paint(); fontReady(`900 96px ${FONT}`).then(paint);
  const rim = new THREE.MeshStandardMaterial({ color: 0xd4a857, metalness: 1, roughness: 0.25 });
  const face = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.2, roughness: 0.35 });
  const g = new THREE.Group(); G.scene.add(g);
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.28, 96), rim); coin.rotation.x = Math.PI / 2; g.add(coin);
  const front = new THREE.Mesh(new THREE.CircleGeometry(1.52, 96), face); front.position.z = 0.142; g.add(front);
  const back = front.clone(); back.rotation.y = Math.PI; back.position.z = -0.142; g.add(back);
  g.add(new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.07, 16, 120), rim));
  G.scene.add(new THREE.HemisphereLight(0xffffff, 0x221a12, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 4, 5); G.scene.add(key);
  const sweep = new THREE.PointLight(0xfff2d0, 0, 8); G.scene.add(sweep);
  return (t) => {
    const p = eo(win(t, 0, 1.3)); g.rotation.y = (1 - p) * Math.PI * 3.2 + Math.sin(win(t, 1.3, 2) * Math.PI) * 0.06;
    g.scale.setScalar(0.6 + 0.4 * ebk(win(t, 0, 0.9)));
    const s = win(t, 1.5, 2.3); sweep.intensity = Math.sin(s * Math.PI) * 14; sweep.position.set(-3 + 6 * s, 1.5 - 3 * s, 2.6);
    G.draw();
  };
} };

P.B19 = { L: 5, init(st) {
  const G = gl(st, { clear: 0x050404 }); G.cam.position.set(0, 2.2, 9); G.cam.lookAt(0, 1.2, 0);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.35, metalness: 0.4 })); floor.rotation.x = -Math.PI / 2; G.scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), new THREE.MeshStandardMaterial({ color: 0x120e0c, roughness: 0.9 })); wall.position.set(0, 3, -4); G.scene.add(wall);
  G.scene.add(new THREE.AmbientLight(0xffffff, 0.04));
  const spots = [-3.2, -1.1, 1.1, 3.2].map((x) => {
    const s = new THREE.SpotLight(0xfff0d6, 0, 14, 0.35, 0.5, 1); s.position.set(x, 6.5, 1); s.target.position.set(x * 0.3, 0, 0); G.scene.add(s, s.target);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 6.5, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0d6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.set(x * 0.65, 3.25, 0.5); cone.rotation.z = Math.atan2(x - x * 0.3, 6.5) * 0.9; G.scene.add(cone); return [s, cone];
  });
  const red = new THREE.PointLight(0xE8442E, 0, 10); red.position.set(0, 1, -3); G.scene.add(red);
  const title = h(`<div class="center" style="pointer-events:none"><div class="k" style="font-size:3cqw;font-weight:800;color:${RED};letter-spacing:.3em">SEASON 2 · EP.01</div>
    <div class="t" style="font-size:9cqw;font-weight:900;color:${PAPER};text-shadow:0 .6cqw 3cqw rgba(0,0,0,.8)">AIMaster 교육</div></div>`);
  st.append(title); const k = title.querySelector('.k'), tt = title.querySelector('.t');
  return (t) => {
    spots.forEach(([s, c], i) => { const on = t > 0.4 + i * 0.35 ? 1 : 0, fl = on && t < 0.5 + i * 0.35 ? 0.4 : 1; s.intensity = on * 90 * fl; c.material.opacity = on * 0.07 * fl; });
    red.intensity = 30 * eo(win(t, 1.9, 2.6));
    const p = eo(win(t, 2.1, 2.8)); tt.style.opacity = p; tt.style.transform = `translateY(${(1 - p) * 4}cqw)`; k.style.opacity = win(t, 2.6, 3);
    title.style.opacity = 1 - win(t, 4.5, 4.9); G.draw();
  };
} };

P.T15 = { L: 8, init(st) {
  const G = gl(st); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({ uniforms: { u: { value: 0 }, asp: { value: 16 / 9 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position, 1.0); }',
    fragmentShader: `varying vec2 v; uniform float u; uniform float asp;
      void main(){ vec2 p = v; p.x *= asp;
        float w = sin(p.x*3.0 + sin(u)*2.0 + p.y*2.0) * 0.5 + sin(p.y*4.0 - cos(u)*2.0 + p.x*1.5) * 0.5;
        vec3 a = vec3(0.04,0.07,0.16), b = vec3(0.11,0.35,0.75), c = vec3(1.0,0.62,0.25);
        vec3 col = mix(a, b, smoothstep(-0.8, 0.9, w)); col = mix(col, c, smoothstep(0.75, 1.0, w) * 0.55);
        vec2 g = fract(p * 28.0) - 0.5; float dt = smoothstep(0.18, 0.1, length(g)) * (0.25 + 0.5 * smoothstep(0.2, 1.0, w));
        gl_FragColor = vec4(col + dt * 0.35, 1.0); }` });
  const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  st.append(h(`<div class="center" style="color:#fff"><div style="font-size:7cqw;font-weight:900;text-shadow:0 .5cqw 2cqw rgba(0,0,0,.4)">CHAPTER 03</div><div style="font-size:3.4cqw;color:#dbeafe;font-weight:700">자막 뒤에 깔리는 배경</div></div>`));
  return (t) => { mat.uniforms.u.value = (t / 8) * 6.283; mat.uniforms.asp.value = G.aspect(); G.render(sc, cam); };
} };

/* ===== 효과·오브젝트 ===== */
P.T02 = { L: 6, init(st) {
  const G = gl(st, { clear: 0x0a0e18 }); G.cam.position.set(0, 0.6, 5.2); G.cam.lookAt(0, 0.1, 0);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 716; const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const paint = () => {
    const gr = c.createLinearGradient(0, 0, 512, 716); gr.addColorStop(0, '#1e3a8a'); gr.addColorStop(1, '#0ea5e9');
    c.fillStyle = gr; c.fillRect(0, 0, 512, 716); c.fillStyle = '#ffb45a'; c.fillRect(48, 90, 90, 10);
    c.fillStyle = '#fff'; c.font = `900 88px ${FONT}`; c.fillText('나의 첫', 48, 220); c.fillText('AI 워크북', 48, 330);
    c.font = `700 30px ${FONT}`; c.fillStyle = '#dbeafe'; c.fillText('예시 표지', 48, 650);
    tex.needsUpdate = true;
  };
  paint(); fontReady(`900 88px ${FONT}`).then(paint);
  const paper = new THREE.MeshStandardMaterial({ color: 0xf3efe4, roughness: 0.8 });
  const mats = [paper, new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 }), paper, paper,
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.1 }), new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.5 })];
  const book = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.1, 0.26), mats); G.scene.add(book);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(2.4, 64), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.6 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.25; G.scene.add(floor);
  G.scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x111122, 0.8));
  const key = new THREE.SpotLight(0xffffff, 60, 20, 0.5, 0.6); key.position.set(3, 4, 4); G.scene.add(key);
  const rimL = new THREE.PointLight(0x4fd6ff, 25, 10); rimL.position.set(-3, 1, -2); G.scene.add(rimL);
  st.append(h(`<div class="cap">360° 제품샷</div>`));
  return (t) => { book.rotation.y = (t / 6) * 6.283; book.position.y = Math.sin((t / 6) * 6.283 * 2) * 0.05; book.rotation.x = 0.08; G.draw(); };
} };

P.T18 = { L: 6, init(st) {
  const G = gl(st, { clear: 0xe9eefb }); G.cam.position.set(0, 0, 9);
  G.scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c4e8, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 5, 6); G.scene.add(d);
  const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.05 });
  const grp = (...ms) => { const g = new THREE.Group(); ms.forEach((m) => g.add(m)); return g; };
  const mesh = (geo, c, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, M(c)); m.position.set(x, y, z); return m; };
  const doc = grp(mesh(new THREE.BoxGeometry(1.1, 1.45, 0.08), 0xffffff), ...[0.35, 0.1, -0.15, -0.4].map((y) => mesh(new THREE.BoxGeometry(0.7, 0.07, 0.02), 0x93c5fd, 0, y, 0.05)));
  const folder = grp(mesh(new THREE.BoxGeometry(1.5, 1.05, 0.14), 0xfbbf24), mesh(new THREE.BoxGeometry(0.6, 0.2, 0.14), 0xf59e0b, -0.45, 0.6, 0));
  const mail = grp(mesh(new THREE.BoxGeometry(1.4, 0.95, 0.12), 0x60a5fa), mesh(new THREE.ConeGeometry(0.72, 0.55, 4, 1), 0x3b82f6, 0, 0.16, 0.07));
  mail.children[1].rotation.set(Math.PI / 2, Math.PI / 4, 0); mail.children[1].scale.set(1.35, 1, 0.12);
  const chart = grp(...[[0.5, 0xf472b6], [0.9, 0xa78bfa], [1.3, 0x34d399]].map(([hh, c], i) => mesh(new THREE.BoxGeometry(0.32, hh, 0.32), c, (i - 1) * 0.42, hh / 2 - 0.6, 0)));
  const gear = grp(mesh(new THREE.TorusGeometry(0.5, 0.2, 16, 32), 0x94a3b8));
  for (let i = 0; i < 8; i++) { const tth = mesh(new THREE.BoxGeometry(0.22, 0.3, 0.36), 0x94a3b8); const a = (i / 8) * 6.283; tth.position.set(Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0); tth.rotation.z = a; gear.add(tth); }
  const items = [[doc, -3.6, 0.9], [folder, -1.3, -0.9], [mail, 1.1, 1.0], [chart, 3.4, -0.6], [gear, 0.0, 2.3]];
  items.forEach(([g]) => G.scene.add(g));
  return (t) => {
    const u = (t / 6) * 6.283;
    items.forEach(([g, x, y], i) => { g.position.set(x, y + Math.sin(u + i * 1.3) * 0.22, 0); g.rotation.set(Math.sin(u + i) * 0.25, Math.sin(u + i * 2) * 0.6, i === 4 ? u : Math.sin(u + i) * 0.1); });
    G.draw();
  };
} };

P.B06 = { L: 3, init(st) {
  video(st, 2); const G = gl(st, { alpha: true }); G.cam.position.set(0, 0, 10);
  const E = ['🎉', '👏', '✨', '💯', '😆', '🔥'].map((e) => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.font = '100px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, 64, 72); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; });
  const R = rng(8), Pt = [...Array(46)].map((_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: E[i % E.length], transparent: true })); G.scene.add(s);
    const a = R() * 6.283, sp = 3 + R() * 5; return { s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 + 3, vz: (R() - 0.5) * 6, rot: (R() - 0.5) * 6, sz: 0.6 + R() * 0.7, d: R() * 0.15 };
  });
  return (t) => {
    Pt.forEach((p) => { const u = Math.max(0, t - 0.3 - p.d); p.s.visible = t > 0.3 + p.d && u < 2.4;
      p.s.position.set(1.8 + p.vx * u, -0.5 + p.vy * u - 4.9 * u * u, p.vz * u); p.s.material.rotation = p.rot * u; p.s.scale.setScalar(p.sz * ebk(u / 0.25)); p.s.material.opacity = 1 - win(u, 1.6, 2.4); });
    G.draw();
  };
} };

P.B04 = { L: 3, init(st) {
  const v = video(st);
  const cv = document.createElement('canvas'); cv.className = 'gl'; st.append(cv); const c = cv.getContext('2d');
  const fl = h(`<div class="fill" style="background:#fff;opacity:0"></div>`); st.append(fl);
  const tx = h(`<div class="yeah" style="position:absolute;right:8%;top:14%;font-size:13cqw;color:#fff">!!</div>`); st.append(tx);
  return (t) => {
    const on = t > 0.6 && t < 2.4, W = cv.width = Math.max(1, st.clientWidth), H = cv.height = Math.max(1, st.clientHeight); c.clearRect(0, 0, W, H);
    const z = on ? 1 + 0.18 * eo(win(t, 0.6, 0.75)) : 1, sh = on && t < 1.1 ? Math.sin(t * 90) * 0.8 : 0;
    v.style.transform = `scale(${z}) translate(${sh}cqw, ${-sh * 0.5}cqw)`;
    fl.style.opacity = t > 0.6 ? 0.8 * (1 - win(t, 0.6, 0.8)) : 0;
    tx.style.opacity = on ? 1 : 0; tx.style.transform = `scale(${ebk(win(t, 0.65, 0.9))}) rotate(8deg)`;
    if (!on) return;
    const R = rng(Math.floor(t * 14) + 1); c.fillStyle = 'rgba(255,255,255,.9)';
    const cx = W * 0.3, cy = H * 0.42;
    for (let i = 0; i < 70; i++) {
      const a = R() * 6.283, r0 = Math.min(W, H) * (0.34 + R() * 0.12), r1 = Math.max(W, H), w = 0.004 + R() * 0.012;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      c.lineTo(cx + Math.cos(a - w) * r1, cy + Math.sin(a - w) * r1); c.lineTo(cx + Math.cos(a + w) * r1, cy + Math.sin(a + w) * r1); c.fill();
    }
  };
} };

/* ===== 인물·후기 ===== */
P.T16 = { L: 5, init(st) {
  st.style.background = 'linear-gradient(135deg,#334155,#1e293b)';
  st.append(h(`<div class="center" style="color:#64748b;font-size:3.4cqw;font-weight:700">영상 화면 위에 얹힙니다</div>`));
  const lt = h(`<div style="position:absolute;left:5cqw;bottom:9cqw">
    <div class="bar" style="position:absolute;left:0;top:0;bottom:0;width:1.2cqw;background:#ffb45a"></div>
    <div class="bg" style="background:rgba(8,12,24,.88);padding:2cqw 4cqw 2cqw 3.6cqw;margin-left:1.2cqw">
      <div class="n" style="font-size:5.2cqw;font-weight:900;color:#fff">BUYLIFE</div>
      <div class="r" style="font-size:3cqw;color:#9fb0d0;font-weight:700"></div></div></div>`);
  st.append(lt); const bar = lt.querySelector('.bar'), bg = lt.querySelector('.bg'), n = lt.querySelector('.n'), r = lt.querySelector('.r');
  return (t) => {
    const inn = eo(win(t, 0.3, 0.8)), out = eio(win(t, 4.1, 4.6));
    bar.style.transform = `scaleY(${eo(win(t, 0.2, 0.45)) * (1 - out)})`;
    bg.style.clipPath = `inset(0 ${100 - inn * 100 + out * 100}% 0 0)`;
    n.style.transform = `translateY(${(1 - eo(win(t, 0.6, 1))) * 3}cqw)`; n.style.opacity = win(t, 0.6, 0.9);
    r.style.transform = `translateY(${(1 - eo(win(t, 0.8, 1.2))) * 3}cqw)`; r.style.opacity = win(t, 0.8, 1.1);
  };
} };

P.B05 = { L: 4, init(st) {
  video(st);
  st.append(h(`<svg viewBox="0 0 160 90" class="fill"><path class="ar" d="M102 30 C 90 20, 78 22, 66 28" stroke="${YEL}" stroke-width="1.6" fill="none" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/>
    <path class="hd" d="M70 23 L65.5 28.3 L72 30" stroke="${YEL}" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`));
  const tag = h(`<div style="position:absolute;left:62%;top:22%;background:${YEL};color:${INK};border:.5cqw solid ${INK};border-radius:1.2cqw;padding:1cqw 2.2cqw;box-shadow:.8cqw .8cqw 0 ${INK};transform-origin:0 50%">
    <div style="font-size:2.5cqw;font-weight:800">등장인물</div><div style="font-size:4.3cqw;font-weight:920;white-space:nowrap">AI 초보 김대리</div></div>`); st.append(tag);
  const ar = st.querySelector('.ar'), hd = st.querySelector('.hd');
  return (t) => {
    const out = 1 - win(t, 3.4, 3.8); ar.style.strokeDashoffset = 1 - win(t, 0.3, 0.8); ar.style.opacity = out; hd.style.opacity = win(t, 0.75, 0.85) * out;
    tag.style.transform = `scale(${ebk(win(t, 0.8, 1.15)) * out}) rotate(${-3 + Math.sin(t * 3) * 1.2}deg)`;
  };
} };

P.B11 = { L: 5, init(st) {
  video(st);
  const w = h(`<div style="position:absolute;right:5cqw;top:6cqw;width:40%;aspect-ratio:16/10;border-radius:1.4cqw;overflow:hidden;border:.5cqw solid ${PAPER};box-shadow:0 1.5cqw 4cqw rgba(0,0,0,.5);transform-origin:100% 0">
    <div class="fill" style="background:linear-gradient(160deg,#5a6f5a,#233023)"><svg viewBox="0 0 100 62" style="position:absolute;inset:0;width:100%;height:100%"><ellipse cx="50" cy="26" rx="10" ry="12" fill="#b88c6e"/><path d="M26 62c2-16 12-24 24-24s22 8 24 24z" fill="#3a2c2c"/></svg></div>
    <div class="cn center" style="background:${INK};color:${PAPER};font-size:3.2cqw;font-weight:800;gap:1cqw"><div style="font-size:6cqw">📞</div><div class="dt">연결 중</div></div>
    <div style="position:absolute;left:0;bottom:0;background:${RED};color:#fff;font-size:2.4cqw;font-weight:900;padding:.4cqw 1.4cqw">LIVE · 게스트(예시)</div></div>`);
  st.append(w); const cn = w.querySelector('.cn'), dt = w.querySelector('.dt');
  return (t) => {
    w.style.transform = `scale(${ebk(win(t, 0.1, 0.5)) * (1 - eio(win(t, 4.4, 4.8)))})`;
    dt.textContent = '연결 중' + '.'.repeat(1 + (Math.floor(t * 3) % 3)); cn.style.opacity = 1 - win(t, 1.8, 2.1);
  };
} };

P.T04 = { L: 4.8, init(st) {
  st.style.background = 'linear-gradient(135deg,#101a30,#1a1030)';
  const cards = [0, 1, 2].map((i) => {
    const c = h(`<div style="position:absolute;top:50%;left:50%;width:56%;padding:4cqw;border-radius:2.5cqw;background:#fff;color:#1a2238;box-shadow:0 2cqw 5cqw rgba(0,0,0,.4)">
      <div style="color:#f59e0b;font-size:4cqw;letter-spacing:.2em">★★★★★</div>
      <div style="font-size:4.2cqw;font-weight:800;margin:1.5cqw 0">실제 후기 ${i + 1}이 들어갈 자리</div>
      <div style="font-size:3cqw;color:#64748b">— ○○ 고객님</div></div>`);
    st.append(c); return c;
  });
  return (t) => {
    const k = t / 1.6, base = Math.floor(k) + eio((k % 1) / 0.35);
    cards.forEach((c, i) => {
      let p = ((i - base) % 3 + 3) % 3; if (p > 1.5) p -= 3;
      c.style.transform = `translate(calc(-50% + ${p * 62}cqw), -50%) scale(${1 - 0.18 * Math.abs(p)})`;
      c.style.opacity = 1 - 0.55 * Math.abs(p); c.style.zIndex = 10 - Math.round(Math.abs(p) * 3);
    });
  };
} };

/* ===== 엔딩·구독 ===== */
P.T05 = { L: 5, init(st) {
  st.style.background = 'radial-gradient(circle at 50% 40%,#1c2b52,#070b14)';
  const box = h(`<div class="center" style="gap:2.2cqw;color:#eef3ff">
    <div class="k" style="font-size:3.6cqw;color:#9fb0d0;font-weight:700">예약 문의</div>
    <div class="n" style="font-size:9cqw;font-weight:900;letter-spacing:.02em;font-variant-numeric:tabular-nums"></div>
    <div style="position:relative"><div class="ring" style="position:absolute;inset:0;border-radius:99px;border:.5cqw solid #ffb45a"></div>
    <div class="b" style="position:relative;background:#ffb45a;color:#1a0f00;font-size:3.6cqw;font-weight:900;padding:1.6cqw 4.5cqw;border-radius:99px">지금 전화하기</div></div></div>`);
  st.append(box);
  const k = box.querySelector('.k'), n = box.querySelector('.n'), ring = box.querySelector('.ring'), b = box.querySelector('.b');
  return (t) => {
    k.style.opacity = eo(t / 0.5); n.textContent = typed('02-000-0000', win(t, 0.5, 1.8)) + (t % 0.6 < 0.3 && t < 2.2 ? '|' : '');
    const bp = ebk(win(t, 2.0, 2.5)); b.parentElement.style.transform = `scale(${bp})`; b.parentElement.style.opacity = clamp(bp);
    const r = ((t - 2.4) * 1.1) % 1; ring.style.transform = `scale(${1 + Math.max(0, r) * 0.5})`; ring.style.opacity = t > 2.4 ? 1 - r : 0;
  };
} };

P.B17 = { L: 6, init(st) {
  video(st);
  const names = ['도입', '개념', '실습', '주의', '정리'];
  const bar = h(`<div style="position:absolute;left:24%;right:5%;top:4.5cqw;height:7cqw;background:rgba(22,19,14,.82);border-radius:1.2cqw;padding:0 2.4cqw;display:flex;align-items:center">
    <div style="position:relative;flex:1;height:.6cqw;background:#4a4538;border-radius:9px"><div class="f" style="position:absolute;left:0;top:0;bottom:0;background:${RED};border-radius:9px"></div>
    ${names.map((n, i) => `<div class="d" style="position:absolute;left:${(i / 4) * 100}%;top:50%;transform:translate(-50%,-50%);width:2cqw;height:2cqw;border-radius:50%;background:#4a4538"></div>
      <div class="l" style="position:absolute;left:${(i / 4) * 100}%;top:1.3cqw;transform:translateX(-50%);font-size:2.3cqw;font-weight:800;color:#bdb6a8;white-space:nowrap">${n}</div>`).join('')}</div></div>`);
  st.append(bar); const f = bar.querySelector('.f'), ds = bar.querySelectorAll('.d'), ls = bar.querySelectorAll('.l');
  return (t) => {
    const p = clamp(t / 5.6); f.style.width = p * 100 + '%'; const cur = Math.min(4, Math.floor(p * 4 + 0.02));
    ds.forEach((d, i) => { d.style.background = i <= cur ? RED : '#4a4538'; d.style.boxShadow = i === cur ? '0 0 0 .6cqw rgba(232,68,46,.35)' : 'none'; });
    ls.forEach((l, i) => { l.style.color = i === cur ? PAPER : '#bdb6a8'; l.style.transform = `translateX(-50%) scale(${i === cur ? 1.15 : 1})`; });
  };
} };

P.B18 = { L: 4, init(st) {
  video(st, 2);
  const w = h(`<div style="position:absolute;left:50%;bottom:9cqw;transform:translateX(-50%);display:flex;align-items:center;gap:2cqw;background:rgba(22,19,14,.85);border-radius:99px;padding:1.6cqw 2.6cqw">
    <div class="lk" style="font-size:5cqw">👍</div><div class="btn" style="background:${RED};color:#fff;font-size:3.6cqw;font-weight:900;padding:1.2cqw 3.6cqw;border-radius:99px">구독</div><div class="bl" style="font-size:5cqw;transform-origin:50% 10%">🔔</div></div>`);
  const cur = h(`<svg viewBox="0 0 24 24" style="position:absolute;width:6cqw;height:6cqw;left:0;top:0"><path d="M3 2l16 9-7 1.6L9 20z" fill="#fff" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/></svg>`);
  const rip = h(`<div style="position:absolute;left:0;top:0;width:8cqw;height:8cqw;border-radius:50%;border:.5cqw solid #fff;opacity:0"></div>`);
  st.append(w, rip, cur); const btn = w.querySelector('.btn'), bl = w.querySelector('.bl'), lk = w.querySelector('.lk');
  return (t) => {
    w.style.opacity = eo(win(t, 0.1, 0.4));
    const W = st.clientWidth, H = st.clientHeight, bx = W * 0.5, by = H - W * 0.13;
    const m = eio(win(t, 0.4, 1.3)), x = W * 0.9 + (bx - W * 0.9) * m, y = H * 0.9 + (by - H * 0.9) * m - Math.sin(m * Math.PI) * 30;
    cur.style.transform = `translate(${x}px,${y}px) scale(${t > 1.35 && t < 1.5 ? 0.85 : 1})`; cur.style.opacity = 1 - win(t, 3.4, 3.7);
    const r = win(t, 1.4, 1.9); rip.style.opacity = t > 1.4 && t < 1.9 ? 1 - r : 0; rip.style.transform = `translate(${bx - W * 0.04}px,${by - W * 0.04}px) scale(${0.5 + r * 1.5})`;
    const on = t > 1.45; btn.textContent = on ? '구독중' : '구독'; btn.style.background = on ? '#6b6457' : RED;
    bl.style.transform = `rotate(${t > 1.8 && t < 2.6 ? Math.sin(t * 40) * 22 * (2.6 - t) : 0}deg)`;
    lk.style.transform = `scale(${1 + 0.6 * Math.sin(win(t, 2.4, 2.8) * Math.PI)})`;
  };
} };

P.B20 = { L: 5, init(st) {
  const v = video(st); v.style.filter = 'blur(1.2cqw) brightness(.55)';
  const box = h(`<div class="fill"><div class="tt" style="position:absolute;left:0;right:0;top:6cqw;text-align:center;font-size:5cqw;font-weight:900;color:${PAPER}">시청해 주셔서 감사합니다</div>
    <div class="a" style="position:absolute;left:8%;top:30%;width:38%;aspect-ratio:16/9;border:.5cqw dashed ${PAPER};border-radius:1.2cqw;display:flex;align-items:center;justify-content:center;font-size:3.2cqw;font-weight:800;color:${PAPER};background:rgba(22,19,14,.4)">다음 영상</div>
    <div class="b" style="position:absolute;left:54%;top:30%;width:38%;aspect-ratio:16/9;border:.5cqw dashed ${PAPER};border-radius:1.2cqw;display:flex;align-items:center;justify-content:center;font-size:3.2cqw;font-weight:800;color:${PAPER};background:rgba(22,19,14,.4)">추천 영상</div>
    <div class="s" style="position:absolute;left:50%;bottom:6cqw;width:13cqw;height:13cqw;margin-left:-6.5cqw;border-radius:50%;background:${RED};border:.6cqw solid ${PAPER};display:flex;align-items:center;justify-content:center;font-size:3cqw;font-weight:900;color:#fff">구독</div></div>`);
  st.append(box); const [tt, a, b, s] = ['tt', 'a', 'b', 's'].map((c) => box.querySelector('.' + c));
  return (t) => {
    tt.style.opacity = eo(win(t, 0.2, 0.6)); a.style.transform = `translateX(${(1 - eo(win(t, 0.4, 0.9))) * -30}cqw)`; b.style.transform = `translateX(${(1 - eo(win(t, 0.55, 1.05))) * 30}cqw)`;
    s.style.transform = `scale(${ebk(win(t, 1.0, 1.4)) * (1 + 0.05 * Math.sin(t * 5))})`;
  };
} };


// ---------- 🖼️ 내 이미지 넣기: 예시 사진(코드로 그림) + 내 사진(브라우저 안에서만) ----------
const IMG = { user: null, userURL: '', samples: [], sampleURLs: [], subs: new Set() };
function paintSample(kind) {
  const W = 960, H = 600, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'); const R = rng(kind * 97 + 11);
  if (kind === 0) {            // 노을 산과 호수
    let g = c.createLinearGradient(0, 0, 0, H * 0.62); g.addColorStop(0, '#2b1a4f'); g.addColorStop(0.55, '#e0607a'); g.addColorStop(1, '#ffc27a'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,236,190,.95)'; c.beginPath(); c.arc(W * 0.66, H * 0.5, 56, 0, 7); c.fill();
    [['#5b3a6e', 0.42, 90], ['#3a2750', 0.5, 70], ['#241838', 0.58, 55]].forEach(([col, base, amp], i) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 24) c.lineTo(x, H * base + Math.sin(x / (120 + i * 40) + i * 2) * amp * 0.5 - Math.abs(Math.sin(x / (260 - i * 30))) * amp);
      c.lineTo(W, H); c.fill();
    });
    g = c.createLinearGradient(0, H * 0.62, 0, H); g.addColorStop(0, '#f2a07a'); g.addColorStop(1, '#2a1c3f'); c.fillStyle = g; c.fillRect(0, H * 0.62, W, H * 0.38);
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,230,190,${0.15 + R() * 0.3})`; c.fillRect(W * 0.66 - 90 + R() * 180, H * 0.64 + R() * H * 0.3, 20 + R() * 60, 2); }
  } else if (kind === 1) {     // 도시 야경
    let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1230'); g.addColorStop(1, '#1f2f5e'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(255,255,255,${R() * 0.7})`; c.fillRect(R() * W, R() * H * 0.45, 1.5, 1.5); }
    c.fillStyle = '#f5f0d8'; c.beginPath(); c.arc(W * 0.18, H * 0.2, 34, 0, 7); c.fill();
    let x = 0; while (x < W) { const bw = 50 + R() * 80, bh = 140 + R() * 300; c.fillStyle = `hsl(225,30%,${10 + R() * 8}%)`; c.fillRect(x, H - bh, bw, bh);
      for (let wy = H - bh + 12; wy < H - 10; wy += 18) for (let wx = x + 8; wx < x + bw - 8; wx += 14) if (R() < 0.45) { c.fillStyle = R() < 0.8 ? '#ffd27a' : '#7fd4ff'; c.fillRect(wx, wy, 7, 9); }
      x += bw + 4; }
  } else {                     // 카페 테이블 위 컵
    let g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f3e3cf'); g.addColorStop(1, '#d9b48e'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#8a5a3c'; c.fillRect(0, H * 0.68, W, H * 0.32); c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(W * 0.5, H * 0.72, 190, 26, 0, 0, 7); c.fill();
    c.fillStyle = '#fbf7f2'; c.beginPath(); c.moveTo(W * 0.5 - 120, H * 0.36); c.lineTo(W * 0.5 + 120, H * 0.36); c.lineTo(W * 0.5 + 95, H * 0.7); c.lineTo(W * 0.5 - 95, H * 0.7); c.closePath(); c.fill();
    c.strokeStyle = '#fbf7f2'; c.lineWidth = 22; c.beginPath(); c.arc(W * 0.5 + 132, H * 0.5, 48, -1.2, 1.2); c.stroke();
    c.fillStyle = '#6b3f22'; c.beginPath(); c.ellipse(W * 0.5, H * 0.365, 116, 16, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 6; for (let i = 0; i < 3; i++) { c.beginPath(); const sx = W * 0.5 - 40 + i * 40; c.moveTo(sx, H * 0.3); c.bezierCurveTo(sx - 26, H * 0.24, sx + 26, H * 0.18, sx, H * 0.1); c.stroke(); }
    c.fillStyle = '#4f7d4a'; c.beginPath(); c.ellipse(W * 0.16, H * 0.6, 60, 26, -0.5, 0, 7); c.fill(); c.beginPath(); c.ellipse(W * 0.12, H * 0.5, 50, 20, 0.6, 0, 7); c.fill();
  }
  return cv;
}
for (let k = 0; k < 3; k++) { const cv = paintSample(k); IMG.samples.push(cv); IMG.sampleURLs.push(cv.toDataURL('image/jpeg', 0.86)); }
const imgEl = (i = 0) => IMG.user || IMG.samples[i % 3];            // 캔버스·텍스처용
const imgURL = (i = 0) => IMG.userURL || IMG.sampleURLs[i % 3];     // CSS 배경용
const onImg = (fn) => { IMG.subs.add(fn); return fn; };
function fitCover(c, src, W, H) {   // 원본 비율 유지하며 꽉 채우기
  const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height, s = Math.max(W / sw, H / sh);
  c.drawImage(src, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
}
function texFrom(i, W = 512, H = 320) {   // 사진 → WebGL 텍스처(사진이 바뀌면 다시 그림)
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const paint = () => { c.clearRect(0, 0, W, H); fitCover(c, imgEl(i), W, H); tex.needsUpdate = true; };
  paint(); onImg(paint); return tex;
}

P.I01 = { L: 6, init(st) {   // 켄 번스
  const ph = h(`<div class="fill" style="background-size:cover;background-position:center;transform-origin:30% 45%"></div>`);
  const vg = h(`<div class="fill" style="background:radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.45))"></div>`);
  st.append(ph, vg, h(`<div class="cap" style="color:#fff;text-shadow:0 .3cqw 1cqw rgba(0,0,0,.6)">켄 번스 줌</div>`));
  const set = () => { ph.style.backgroundImage = `url("${imgURL(0)}")`; }; set(); onImg(set);
  return (t) => { const p = t / 6; ph.style.transform = `scale(${1.05 + 0.22 * p}) translate(${-3 * p}%, ${-1.5 * p}%)`; };
} };

P.I02 = { L: 5, init(st) {   // 사진 배경 + 제목
  const ph = h(`<div class="fill" style="background-size:cover;background-position:center"></div>`);
  const sc = h(`<div class="fill" style="background:linear-gradient(180deg,rgba(5,8,20,.2),rgba(5,8,20,.75))"></div>`);
  const tt = h(`<div class="center" style="color:#fff;text-align:center;gap:1cqw"><div class="s" style="font-size:3cqw;font-weight:800;letter-spacing:.2em;color:#ffd27a">2026 가을 특강</div><div class="t" style="font-size:8.5cqw;font-weight:900;text-shadow:0 .6cqw 2cqw rgba(0,0,0,.5)">오늘의 주제</div></div>`);
  st.append(ph, sc, tt); const s = tt.querySelector('.s'), ti = tt.querySelector('.t');
  const set = () => { ph.style.backgroundImage = `url("${imgURL(1)}")`; }; set(); onImg(set);
  return (t) => {
    const k = eo(win(t, 0.4, 1.6)); ph.style.filter = `blur(${k * 0.9}cqw) brightness(${1 - 0.25 * k})`; ph.style.transform = `scale(${1.04 + 0.04 * (t / 5)})`; sc.style.opacity = k;
    const p = eo(win(t, 1.2, 2.0)); ti.style.opacity = p; ti.style.transform = `translateY(${(1 - p) * 4}cqw)`; s.style.opacity = win(t, 1.8, 2.4);
  };
} };

P.I03 = { L: 5, init(st) {   // 폴라로이드
  st.style.background = 'radial-gradient(circle at 50% 40%,#5b4636,#2a1f18)';
  const ps = [0, 1, 2].map((i) => { const el = h(`<div style="position:absolute;left:50%;top:50%;width:30cqw;padding:1.4cqw 1.4cqw 5cqw;background:#fdfcf8;box-shadow:0 1.6cqw 3cqw rgba(0,0,0,.45);border-radius:.4cqw">
      <div class="im" style="width:100%;aspect-ratio:1/1;background-size:cover;background-position:center"></div>
      <div style="position:absolute;left:0;right:0;bottom:1.2cqw;text-align:center;font-size:2.6cqw;font-weight:700;color:#4b3a2f">2026 봄 워크숍</div></div>`); st.append(el); return el; });
  const set = () => ps.forEach((el, i) => { el.querySelector('.im').style.backgroundImage = `url("${imgURL(i)}")`; }); set(); onImg(set);
  const pose = [[-24, -2, -9], [0, 3, 5], [24, -1, -3]];
  return (t) => ps.forEach((el, i) => {
    const a = 0.3 + i * 0.7, p = win(t, a, a + 0.5), b = ebk(p), [x, y, r] = pose[i];
    el.style.opacity = t > a ? 1 : 0;
    el.style.transform = `translate(calc(-50% + ${x}cqw), calc(-50% + ${y + (1 - b) * -45}cqw)) rotate(${r + (1 - p) * 20}deg) scale(${1 + (1 - p) * 0.25})`;
  });
} };

P.I04 = { L: 5, init(st) {   // 콜라주(벤토)
  st.style.background = '#111827';
  const g = h(`<div class="fill" style="padding:3cqw;display:grid;grid-template-columns:1.3fr 1fr 1fr;grid-template-rows:1fr 1fr;gap:1.6cqw;transform-origin:50% 50%"></div>`);
  const areas = [['1/1/3/2', 0], ['1/2/2/3', 1], ['1/3/2/4', 2], ['2/2/3/3', 1], ['2/3/3/4', 0]];
  const tiles = areas.map(([ga, i]) => { const d = h(`<div style="grid-area:${ga};border-radius:1.6cqw;background-size:cover;background-position:center;box-shadow:0 1cqw 2cqw rgba(0,0,0,.35)"></div>`); d._i = i; g.append(d); return d; });
  const lab = h(`<div class="center"><div style="background:rgba(17,24,39,.78);color:#fff;font-size:4.2cqw;font-weight:900;padding:1.2cqw 3cqw;border-radius:99px">우리 가게 대표 메뉴</div></div>`);
  st.append(g, lab);
  const set = () => tiles.forEach((d, k) => { d.style.backgroundImage = `url("${imgURL(d._i)}")`; d.style.backgroundPosition = `${20 + k * 15}% ${30 + k * 10}%`; }); set(); onImg(set);
  return (t) => {
    tiles.forEach((d, k) => { const p = ebk(win(t, 0.2 + k * 0.28, 0.6 + k * 0.28)); d.style.transform = `scale(${p})`; d.style.opacity = clamp(p * 1.5); });
    g.style.transform = `scale(${1 + 0.05 * win(t, 1.8, 5)})`; lab.style.opacity = win(t, 2.2, 2.7);
  };
} };

P.I05 = { L: 4, init(st) {   // 3D 사진 카드(CSS 3D)
  st.style.background = 'radial-gradient(circle at 50% 30%,#1e293b,#020617)'; st.style.perspective = '120cqw';
  const card = h(`<div style="position:absolute;left:50%;top:46%;width:52cqw;aspect-ratio:4/3;border-radius:2cqw;overflow:hidden;box-shadow:0 3cqw 6cqw rgba(0,0,0,.55);transform-style:preserve-3d">
    <div class="im fill" style="background-size:cover;background-position:center"></div><div class="gl fill"></div></div>`);
  const cap = h(`<div style="position:absolute;left:0;right:0;bottom:5cqw;text-align:center;color:#e2e8f0;font-size:3.6cqw;font-weight:800">신메뉴 출시</div>`);
  st.append(card, cap); const gl2 = card.querySelector('.gl');
  const set = () => { card.querySelector('.im').style.backgroundImage = `url("${imgURL(2)}")`; }; set(); onImg(set);
  return (t) => {
    const u = (t / 4) * 6.283, ry = Math.sin(u) * 18, rx = Math.cos(u) * 8;
    card.style.transform = `translate(-50%,-50%) rotateY(${ry}deg) rotateX(${rx}deg) translateZ(${Math.sin(u * 2) * 1.5}cqw)`;
    const gx = 50 + Math.sin(u) * 60; gl2.style.background = `linear-gradient(115deg, transparent ${gx - 25}%, rgba(255,255,255,.35) ${gx}%, transparent ${gx + 25}%)`;
  };
} };

P.I06 = { L: 8, init(st) {   // 3D 궤도 갤러리(WebGL)
  const G = gl(st, { clear: 0x0b1020 }); G.cam.position.set(0, 1.4, 7.6); G.cam.lookAt(0, 0.2, 0);
  G.scene.add(new THREE.HemisphereLight(0xffffff, 0x223355, 1.4));
  const N = 8, grp = new THREE.Group(); G.scene.add(grp);
  const texs = [0, 1, 2].map((i) => texFrom(i, 512, 384));
  const cardsM = [...Array(N)].map((_, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.35), new THREE.MeshBasicMaterial({ map: texs[i % 3], side: THREE.DoubleSide }));
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.45), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.FrontSide })); fr.position.z = -0.01;
    const g = new THREE.Group(); g.add(fr, m); grp.add(g); return g;
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshBasicMaterial({ color: 0x111a33 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.3; G.scene.add(floor);
  return (t) => {
    const base = (t / 8) * 6.283;
    cardsM.forEach((g, i) => { const a = base + (i / N) * 6.283; g.position.set(Math.sin(a) * 3.3, Math.sin(a * 2 + i) * 0.08, Math.cos(a) * 3.3); g.rotation.y = a; const f = (Math.cos(a) + 1) / 2; g.scale.setScalar(0.8 + 0.35 * f); });
    G.draw();
  };
} };

P.I07 = { L: 6, init(st) {   // 2.5D 패럴랙스
  const back = h(`<div class="fill" style="background-size:cover;background-position:center;filter:blur(.25cqw) brightness(.9)"></div>`);
  const front = h(`<div class="fill" style="background-size:cover;background-position:center;-webkit-mask-image:linear-gradient(180deg,transparent 42%,#000 62%);mask-image:linear-gradient(180deg,transparent 42%,#000 62%)"></div>`);
  const dust = h(`<div class="fill"></div>`); const R = rng(5);
  const dots = [...Array(18)].map(() => { const d = h(`<i style="position:absolute;border-radius:50%;background:rgba(255,240,220,.55);filter:blur(.15cqw)"></i>`); d._x = R() * 100; d._y = R() * 100; d._s = 0.4 + R() * 1.2; dust.append(d); return d; });
  st.append(back, front, dust);
  const set = () => { back.style.backgroundImage = front.style.backgroundImage = `url("${imgURL(0)}")`; }; set(); onImg(set);
  return (t) => {
    const p = t / 6;
    back.style.transform = `scale(${1.1 + 0.04 * p}) translateX(${-2 + 2 * p}%)`;
    front.style.transform = `scale(${1.12 + 0.16 * p}) translateX(${3 - 6 * p}%) translateY(${1 - 2 * p}%)`;
    dots.forEach((d, i) => { d.style.width = d.style.height = d._s + 'cqw'; d.style.left = `${(d._x - p * 12 * d._s) % 100}%`; d.style.top = `${d._y + Math.sin(t + i) * 2}%`; });
  };
} };

P.I08 = { L: 6, init(st) {   // 휴대폰 화면 목업
  st.style.background = 'linear-gradient(135deg,#312e81,#0f172a)'; st.style.perspective = '140cqw';
  const phone = h(`<div style="position:absolute;left:50%;top:50%;width:25cqw;aspect-ratio:9/19;border-radius:4cqw;background:#0b0b0f;padding:1.1cqw;box-shadow:0 3cqw 6cqw rgba(0,0,0,.55),inset 0 0 0 .35cqw #3f3f46">
    <div style="position:relative;width:100%;height:100%;border-radius:3cqw;overflow:hidden;background:#fff"><div class="scr" style="position:absolute;left:0;right:0;top:0;height:260%;background-size:100% auto;background-repeat:repeat-y"></div>
    <div style="position:absolute;left:50%;top:1cqw;width:8cqw;height:2.2cqw;margin-left:-4cqw;border-radius:99px;background:#0b0b0f"></div></div></div>`);
  const lab = h(`<div style="position:absolute;right:6cqw;top:50%;transform:translateY(-50%);color:#e0e7ff;font-size:3.6cqw;font-weight:900;line-height:1.4">내 화면이<br>휴대폰 속으로</div>`);
  st.append(phone, lab); const scr = phone.querySelector('.scr');
  const set = () => { scr.style.backgroundImage = `url("${imgURL(1)}")`; }; set(); onImg(set);
  return (t) => {
    const u = (t / 6) * 6.283; phone.style.transform = `translate(-60%,-50%) rotateY(${-16 + Math.sin(u) * 6}deg) rotateX(${4 + Math.cos(u) * 3}deg)`;
    scr.style.transform = `translateY(${-eio(win(t, 0.8, 5)) * 55}%)`;
  };
} };

P.I09 = { L: 5, init(st) {   // 글자 속 사진
  st.style.background = '#0b0b10';
  const full = h(`<div class="fill" style="background-size:cover;background-position:center;opacity:0"></div>`);
  const word = h(`<div class="center"><div class="w" style="font-size:22cqw;font-weight:920;letter-spacing:-.02em;line-height:1;color:transparent;-webkit-background-clip:text;background-clip:text;background-size:130% auto">SUMMER</div></div>`);
  st.append(full, word); const w = word.querySelector('.w');
  const set = () => { const u = `url("${imgURL(0)}")`; w.style.backgroundImage = u; full.style.backgroundImage = u; }; set(); onImg(set);
  return (t) => {
    w.style.backgroundPosition = `${20 + 60 * win(t, 0, 3)}% 50%`;
    const z = eio(win(t, 2.8, 4.2)); w.style.transform = `scale(${1 + z * 5})`; w.style.opacity = 1 - win(t, 3.6, 4.2);
    full.style.opacity = win(t, 3.4, 4.2); full.style.transform = `scale(${1.15 - 0.1 * win(t, 3.4, 5)})`;
  };
} };

P.I10 = { L: 5, init(st) {   // 입자로 사진 등장(WebGL)
  const G = gl(st, { clear: 0x05070d }); G.cam.position.set(0, 0, 6);
  const CW = 128, CH = 80, geo = new THREE.BufferGeometry();
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.075, vertexColors: true, transparent: true, depthWrite: false }));
  G.scene.add(pts);
  const planeTex = texFrom(0, 640, 400);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4), new THREE.MeshBasicMaterial({ map: planeTex, transparent: true, opacity: 0 })); plane.position.z = -0.01; G.scene.add(plane);
  let n = 0, tg, st0, pos;
  const build = () => {
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const c = cv.getContext('2d'); fitCover(c, imgEl(0), CW, CH);
    const data = c.getImageData(0, 0, CW, CH).data; n = CW * CH; const R = rng(21);
    tg = new Float32Array(n * 3); st0 = new Float32Array(n * 3); pos = new Float32Array(n * 3); const col = new Float32Array(n * 3);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const i = y * CW + x, j = i * 3, k = i * 4;
      tg[j] = (x / (CW - 1) - 0.5) * 6.4; tg[j + 1] = -(y / (CH - 1) - 0.5) * 4; tg[j + 2] = 0;
      const th = R() * 6.283, rr = 4 + R() * 5; st0[j] = Math.cos(th) * rr; st0[j + 1] = Math.sin(th) * rr * 0.6; st0[j + 2] = (R() - 0.5) * 8;
      const cc = new THREE.Color(data[k] / 255, data[k + 1] / 255, data[k + 2] / 255).convertSRGBToLinear(); col[j] = cc.r; col[j + 1] = cc.g; col[j + 2] = cc.b;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  };
  build(); onImg(build);
  return (t) => {
    const a = eio(win(t, 0.2, 2.6));
    for (let i = 0; i < n * 3; i++) { const w = i % 3 === 2 ? Math.sin(t * 2 + i * 0.01) * 0.05 * (1 - a) : 0; pos[i] = st0[i] + (tg[i] - st0[i]) * a + w; }
    geo.attributes.position.needsUpdate = true;
    const f = win(t, 2.9, 3.6); plane.material.opacity = f; pts.material.opacity = 1 - f * 0.9; G.draw();
  };
} };

// ---------- 🧩 묶음별 미리보기(따로 파일: prev-*.js) — 같은 도구 상자(H)를 받아 P에 등록 ----------
//   새 묶음을 늘릴 때: prev-<이름>.js 에 export function register(P, H) { P.X01 = { L, init(st){ … return (t) => {…}; } }; } → 위 import + 아래 목록에 추가
const H = { THREE, clamp, eo, eio, ebk, win, rng, h, typed, PAPER, INK, RED, YEL, FONT, fontReady, gl, projectTo, video, sceneCanvas, IMG, imgEl, imgURL, onImg, fitCover, texFrom };
[reg_map1, reg_map2, reg_shop, reg_event, reg_notice, reg_frames, reg_studio6, reg_studio_b2, reg_studio_b2v, reg_studio_b3a, reg_studio_b3b].forEach((reg) => { try { reg(P, H); } catch (e) { console.error('미리보기 묶음 등록 실패', e); } });

// ---------- 페이지 동작: 늦게 켜기 · 재생/멈춤 ----------
const $ = (id) => document.getElementById(id);
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let paused = !!reduce;
const runners = [];
const byStage = new Map();
document.querySelectorAll('.mcard .st[data-code]').forEach((st) => {
  const def = P[st.dataset.code];
  if (!def) { st.innerHTML = '<div class="wait">미리보기 준비 중 — 요청 문장은 바로 쓸 수 있어요</div>'; return; }   // 새 템플릿은 미리보기 없이도 먼저 올릴 수 있게
  st.innerHTML = '<div class="wait">미리보기 불러오는 중…</div>';
  const r = { st, def, run: null, vis: false, err: false };
  runners.push(r); byStage.set(st, r);
});
const FIX = new URLSearchParams(location.search).get('t');
const fixedAt = (r) => (FIX !== null && !isNaN(+FIX) ? (+FIX) % r.def.L : r.def.L * 0.62);
const still = (r) => { try { r.run(fixedAt(r)); } catch (e) { r.err = true; console.error(e); } };
function start(r) {
  if (r.run || r.err) return;
  r.st.innerHTML = '';
  try { r.run = r.def.init(r.st); if (paused) still(r); }
  catch (e) { r.err = true; console.error('미리보기 오류', r.st.dataset.code, e); r.st.innerHTML = '<div class="wait">미리보기를 불러오지 못했어요</div>'; }
}
const io = new IntersectionObserver((es) => es.forEach((e) => {
  const r = byStage.get(e.target); if (!r) return;
  r.vis = e.isIntersecting; if (r.vis) start(r);
}), { rootMargin: '200px 0px' });
runners.forEach((r) => io.observe(r.st));
const t0 = performance.now();
(function loop(now) {
  if (!paused) {
    const s = ((now || t0) - t0) / 1000;
    for (const r of runners) {
      if (!r.vis || !r.run || r.err) continue;
      try { r.run(s % r.def.L); } catch (e) { r.err = true; console.error(e); }
    }
  }
  requestAnimationFrame(loop);
})();
const pauseBtn = $('pause');
function paintPause() { if (!pauseBtn) return; pauseBtn.textContent = paused ? '▶ 미리보기 재생' : '⏸ 미리보기 멈춤'; pauseBtn.classList.toggle('on', paused); pauseBtn.setAttribute('aria-pressed', String(paused)); }
if (pauseBtn) pauseBtn.addEventListener('click', () => { paused = !paused; paintPause(); });
paintPause();

// ---------- 저장(이 브라우저에만 · 실패해도 기본값으로 동작) ----------
const LS_KEY = (typeof window.__BL_UID === 'string' && /^[0-9a-f-]{36}$/.test(window.__BL_UID)) ? 'nd_motion_u:' + window.__BL_UID : null;   // 회원별 저장
const S = { tool: 'auto', g: { ratio: 'auto', color: '', file: '' }, f: {}, order: [] };   // ratio 'auto' = 카드 기본값(광고·홍보는 세로 · 3판 Q10)
try {
  const o = LS_KEY ? JSON.parse(localStorage.getItem(LS_KEY) || 'null') : null;
  if (o && typeof o === 'object') {
    if (['auto', 'claude', 'codex'].includes(o.tool)) S.tool = o.tool;
    if (o.g && typeof o.g === 'object') ['ratio', 'color', 'file'].forEach((k) => { if (typeof o.g[k] === 'string') S.g[k] = o.g[k]; });
    if (o.f && typeof o.f === 'object') S.f = o.f;
    if (Array.isArray(o.order)) S.order = o.order.filter((x) => x && typeof x.code === 'string').slice(0, 20);
  }
} catch (e) { /* 저장 불가(사생활 보호 창 등) — 기본값 사용 */ }
let saveT = 0;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { if (LS_KEY) localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ } }, 150); };

// ---------- 요청 문장 조립 — 규칙은 compose.js 한 곳(build.mjs도 같은 파일을 씀) ----------
//   📋 간단 = 카드 tpl + 비율·색 꼬리 · 🔍 자세히 = 간단 본문 + 길이·장면 순서·볼거리·모양·움직임·하지 말 것(재료 dx.json, 처음 누를 때 1번 읽음)
const TOOLS = {
  auto: { pre: '하이퍼프레임(HyperFrames)으로', tag: '공통' },
  claude: { pre: '/hyperframes 로', tag: '클로드 코드용' },
  codex: { pre: '$hyperframes 로', tag: '코덱스용' },
};
const escH = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const toHtml = (parts) => partsHtml(parts, escH);
const toText = partsText;

const cards = [...document.querySelectorAll('.mcard')];
const byCode = new Map(cards.map((c) => [c.id, c]));
function fieldMeta(card) {
  if (!card._fm) card._fm = [...card.querySelectorAll('.ask-form input[data-f]')].map((i) => ({ k: i.dataset.f, opt: i.dataset.opt === '1', ex: i.dataset.ex || '', el: i }));
  return card._fm;
}
const RATIO_AUTO_LAB = '카드 기본 비율';
function gFor(card) { return S.g.ratio === 'auto' ? { ...S.g, ratio: (card && card.dataset.ratio) || '가로 16:9' } : S.g; }
function resolver(card, vals, opts = {}) { return makeResolve(fieldMeta(card), vals, gFor(card), opts); }
function cardParts(card, vals) { return simpleParts(TOOLS[S.tool].pre, card.dataset.tpl, resolver(card, vals)); }
// 🔍 자세히 재료 — 88장 분량이라 페이지에 넣지 않고 처음 누를 때 1번만 읽음(실패하면 간단으로 되돌림)
let DX = null, dxLoading = null;
function loadDx() {
  if (DX) return Promise.resolve(DX);
  if (!dxLoading) dxLoading = fetch('dx.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then((j) => (DX = j)).catch((e) => { dxLoading = null; throw e; });
  return dxLoading;
}
function detailOf(card, vals) {
  const d = DX && DX[card.id]; if (!d) return null;
  return detailParts(TOOLS[S.tool].pre, { tpl: card.dataset.tpl, len: d.len, dx: d.dx }, fieldMeta(card), vals, gFor(card));
}
const isDetail = (card) => card.dataset.lvl === 'd' && !!(DX && DX[card.id]);
function renderCard(card) {
  const el = card.querySelector('.ask-txt[data-lvl="s"]') || card.querySelector('.ask-txt'); if (!el || !card.dataset.tpl) return;
  const vals = S.f[card.id] || {};
  el.innerHTML = toHtml(cardParts(card, vals));
  const dEl = card.querySelector('.ask-txt[data-lvl="d"]');
  if (dEl) { const on = isDetail(card); if (on) dEl.innerHTML = toHtml(detailOf(card, vals)); dEl.hidden = !on; el.hidden = on; }
  const tag = card.querySelector('.ask-tool'); if (tag) tag.textContent = TOOLS[S.tool].tag;
  const cb = card.querySelector('button.copy-btn'); if (cb && !cb.classList.contains('done')) cb.textContent = isDetail(card) ? '📋 자세히 복사' : '📋 복사';
}
// 간단 ↔ 🔍 자세히 (카드마다 따로 · 복사는 보이는 쪽)
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('button.lvl-b'); if (!b) return;
  const card = b.closest('.mcard'); if (!card) return;
  const want = b.dataset.lvl === 'd' ? 'd' : 's';
  const paint = (lv) => { card.dataset.lvl = lv; card.querySelectorAll('button.lvl-b').forEach((x) => { const on = x.dataset.lvl === lv; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); renderCard(card); };
  if (want === 's') { paint('s'); return; }
  paint('d');
  if (!DX) {
    b.classList.add('wait');
    try { await loadDx(); } catch (err) { paint('s'); say('자세히 문장을 불러오지 못했어요 — 잠시 뒤 다시 눌러 주세요'); return; } finally { b.classList.remove('wait'); }
    if (card.dataset.lvl === 'd') renderCard(card);
  }
});

// 카드 입력칸: 저장값 채우기 → 입력하면 그 카드 문장만 다시 조립
cards.forEach((card) => { const vals = S.f[card.id] || {}; fieldMeta(card).forEach((f) => { if (vals[f.k]) f.el.value = vals[f.k]; }); });
document.addEventListener('input', (e) => {
  const inp = e.target.closest && e.target.closest('.ask-form input[data-f]'); if (!inp) return;
  const card = inp.closest('.mcard'); if (!card) return;
  const v = (S.f[card.id] = S.f[card.id] || {});
  if (inp.value.trim()) v[inp.dataset.f] = inp.value; else delete v[inp.dataset.f];
  if (!Object.keys(v).length) delete S.f[card.id];
  renderCard(card); save();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('button.edit-btn'); if (!b) return;
  const card = b.closest('.mcard'); const form = card && card.querySelector('.ask-form'); if (!form) return;
  const open = form.hidden; form.hidden = !open; b.classList.toggle('on', open); b.setAttribute('aria-expanded', String(open));
  if (open) { const first = form.querySelector('input'); if (first) first.focus({ preventScroll: true }); }
});

// 공통 설정: 내 AI 도구 · 화면 비율 · 색·분위기 · 내 영상 파일
const seg = $('toolSeg');
function paintTool() { if (!seg) return; seg.querySelectorAll('button[data-tool]').forEach((x) => { const on = x.dataset.tool === S.tool; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); }
if (seg) seg.addEventListener('click', (e) => { const b = e.target.closest('button[data-tool]'); if (!b) return; S.tool = b.dataset.tool; paintTool(); renderAll(); save(); });
[['ratio', 'gRatio'], ['color', 'gColor'], ['file', 'gFile']].forEach(([k, id]) => {
  const el = $(id); if (!el) return;
  el.value = S.g[k] || '';
  if (el.tagName === 'SELECT' && el.value !== (S.g[k] || '')) { S.g[k] = el.value; }   // 저장값이 목록에 없으면 목록 값으로 맞춤
  el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { S.g[k] = el.value; renderAll(); save(); });
});

// 휴대폰: 비율·색·파일 3칸은 접어 두고, 정해 둔 값은 버튼에 요약
const setupToggle = $('setupToggle'), setupMore = $('setupMore'), setupSum = $('setupSum');
function paintSetupSum() { if (!setupSum) return; const bits = [S.g.ratio === 'auto' ? RATIO_AUTO_LAB : S.g.ratio, S.g.color, S.g.file].map((x) => String(x || '').trim()).filter(Boolean); setupSum.textContent = bits.length ? '(' + bits.join(' · ') + ')' : ''; }
if (setupToggle && setupMore) setupToggle.addEventListener('click', () => { const open = !setupMore.classList.contains('open'); setupMore.classList.toggle('open', open); setupToggle.setAttribute('aria-expanded', String(open)); });
['gRatio', 'gColor', 'gFile'].forEach((id) => { const el = $(id); if (el) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', paintSetupSum); });
paintSetupSum();

// ---------- 🖼️ 내 사진으로 미리보기(파일은 이 브라우저 안에서만 — 어디에도 올리지 않음) ----------
const gImg = $('gImg'), gThumb = $('gImgThumb'), gReset = $('gImgReset');
function refreshImages() {
  IMG.subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  if (paused) runners.forEach((r) => { if (r.run && !r.err && /^(I|F)\d/.test(r.st.dataset.code)) still(r); });
}
function setUserImage(url) {
  if (!url) {
    IMG.user = null; IMG.userURL = ''; refreshImages();
    if (gThumb) gThumb.hidden = true; if (gReset) gReset.hidden = true; paintChip(); return;
  }
  const im = new Image();
  im.onload = () => {
    const s = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight));   // 큰 사진은 줄여서(미리보기 속도)
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.naturalWidth * s)); cv.height = Math.max(1, Math.round(im.naturalHeight * s));
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    IMG.user = cv; IMG.userURL = cv.toDataURL('image/jpeg', 0.88); refreshImages();
    if (gThumb) { gThumb.style.backgroundImage = `url("${IMG.userURL}")`; gThumb.hidden = false; }
    if (gReset) gReset.hidden = false;
    paintChip(); say('내 사진으로 바꿨어요 — 🖼️ 내 이미지 넣기 카드에서 확인하세요');
  };
  im.onerror = () => say('이 파일은 열 수 없어요 — JPG·PNG 사진을 골라 주세요');
  im.src = url;
}
if (gImg) gImg.addEventListener('change', () => {
  const f = gImg.files && gImg.files[0]; if (!f) return;
  if (!/^image\//.test(f.type)) { say('사진 파일만 고를 수 있어요'); return; }
  const fr = new FileReader(); fr.onload = () => setUserImage(String(fr.result || '')); fr.onerror = () => say('사진을 읽지 못했어요'); fr.readAsDataURL(f);
});
if (gReset) gReset.addEventListener('click', () => { setUserImage(''); if (gImg) gImg.value = ''; say('예시 사진으로 돌아왔어요'); });

// ---------- ⚙️ 공통 설정 따라다니기: 넓은 화면=왼쪽 레일(CSS sticky) / 좁은 화면=찾기 줄 «⚙️» 버튼으로 펼침 ----------
const setChip = $('setChip'), setChipSum = $('setChipSum'), setupEl = $('setup'), setupPh = $('setupPh'), setupClose = $('setupClose');
function paintChip() {
  if (!setChipSum) return;
  const bits = [TOOLS[S.tool].tag, (S.g.ratio === 'auto' ? RATIO_AUTO_LAB : String(S.g.ratio || '').trim()) || '비율 자유', IMG.user ? '📷 내 사진' : '', String(S.g.file || '').trim()].filter(Boolean);
  setChipSum.textContent = bits.join(' · ');
  if (setChip) setChip.setAttribute('aria-label', '공통 설정 (' + bits.join(' · ') + ')');
}
const wideMQ = window.matchMedia('(min-width:1200px)');
const popOpen = () => document.body.classList.contains('setup-pop');
const listEl = $('list'), mainEl = document.querySelector('.main');
// 찾기 줄 높이 → --fh (분류·카드로 이동할 때 제목이 찾기 줄 밑에 숨지 않게)
function paintFh() { if (listEl) document.documentElement.style.setProperty('--fh', Math.round(listEl.getBoundingClientRect().height) + 'px'); }
paintFh(); if (window.ResizeObserver && listEl) new ResizeObserver(paintFh).observe(listEl);
// 펼침 창 자리: 찾기 줄 바로 아래 ~ 아래쪽 프롬프트 띠·의견 버튼 위. 화면이 낮으면(가로 휴대폰) 찾기 줄 위로 덮어서라도 쓸 자리를 확보
function placePop() {
  const vh = window.innerHeight, root = document.documentElement.style;
  const need = Math.min(setupEl.scrollHeight, 360);
  let floor = vh - 8;
  [tray, document.getElementById('ndfb-btn')].forEach((el) => {
    if (!el) return; const r = el.getBoundingClientRect();
    if (r.height && r.top > vh * 0.45 && r.top < vh) floor = Math.min(floor, r.top - 8);
  });
  let top = Math.round(Math.max(8, listEl.getBoundingClientRect().bottom + 8));
  if (floor - top < need) top = 8;
  if (floor - top < need) floor = vh - 8;
  root.setProperty('--pop-top', top + 'px'); root.setProperty('--pop-max', Math.max(160, floor - top) + 'px');
}
function openPop() {
  if (!setupEl || popOpen()) return;
  if (listEl.getBoundingClientRect().top > 1) {   // 찾기 줄이 아직 위에 안 붙었음 = 공통 설정이 바로 위에 있음 → 그 자리로 이동
    setupEl.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
    setupEl.classList.add('flash'); setTimeout(() => setupEl.classList.remove('flash'), 1600);
    const b = setupEl.querySelector('#toolSeg button.on'); if (b) b.focus({ preventScroll: true });
    return;
  }
  if (setupPh) { setupPh.style.height = setupEl.offsetHeight + 'px'; setupPh.hidden = false; }   // 빠진 자리를 채워 화면이 튀지 않게
  document.body.classList.add('setup-pop'); if (setChip) setChip.setAttribute('aria-expanded', 'true');
  placePop(); setupEl.scrollTop = 0;
  const b = setupEl.querySelector('#toolSeg button.on'); if (b) b.focus({ preventScroll: true });   // 키보드: 창 안에서 바로 고를 수 있게
}
function closePop(back) {
  if (!popOpen()) return;
  const hadFocus = setupEl.contains(document.activeElement);
  const before = mainEl ? mainEl.getBoundingClientRect().top : 0;
  document.body.classList.remove('setup-pop'); if (setupPh) { setupPh.hidden = true; setupPh.style.height = ''; }
  if (setChip) setChip.setAttribute('aria-expanded', 'false');
  // 연 사이에 사진·파일 이름 등으로 설정 칸 높이가 바뀌었으면 그만큼 되돌려, 보던 카드가 제자리에 있게
  const diff = mainEl ? mainEl.getBoundingClientRect().top - before : 0;
  if (Math.abs(diff) > 0.5) window.scrollBy(0, diff);
  if (back !== false && hadFocus && setChip && !wideMQ.matches) setChip.focus({ preventScroll: true });
}
if (setChip) setChip.addEventListener('click', (e) => { e.stopPropagation(); popOpen() ? closePop() : openPop(); });
if (setupClose) setupClose.addEventListener('click', () => closePop());
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
document.addEventListener('pointerdown', (e) => { if (popOpen() && setupEl && !setupEl.contains(e.target) && !(setChip && setChip.contains(e.target))) closePop(false); });
document.addEventListener('focusin', (e) => { if (popOpen() && !setupEl.contains(e.target) && !(setChip && setChip.contains(e.target))) closePop(false); });   // Tab으로 창 밖에 나가면 닫기
if (setupEl) setupEl.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (a && popOpen()) closePop(false); });   // «카드 보기 ↓» 같은 바로가기는 창을 닫고 이동
window.addEventListener('resize', () => { if (!popOpen()) return; if (wideMQ.matches) closePop(false); else placePop(); });

// ---------- 🧾 프롬프트: 여러 카드를 한 덩어리 문장으로 ----------
const tray = $('tray'), trayN = $('trayN'), trayList = $('trayList'), trayText = $('trayText'), trayPanel = $('trayPanel'), trayToggle = $('trayToggle'), trayHint = $('trayHint');
const MAX_ORDER = 20;
function globalOnly(k) { if (k === 'ratio' && S.g.ratio === 'auto') return { has: false }; if (k in S.g) { const v = String(S.g[k] || '').trim(); return v ? { has: true, val: v, kind: 'v' } : { has: false }; } return { has: false }; }
function orderParts() {
  const list = S.order.filter((o) => byCode.has(o.code));
  const parts = [{ s: TOOLS[S.tool].pre, k: 'tool' }, { s: ` 아래 그래픽 ${list.length}개를 순서대로 만들어줘.`, k: 't' }, ...composeParts(TAIL, globalOnly), ...composeParts('[[ 넣을 영상: {file}.]]', globalOnly)];
  list.forEach((o, i) => {
    const card = byCode.get(o.code);
    parts.push({ s: `\n${i + 1}) [${o.code} ${card.dataset.name}] `, k: 't' });
    parts.push(...composeParts(card.dataset.tpl, resolver(card, o.vals, { noFile: true })));
  });
  return parts;
}
function renderTray() {
  if (!tray) return;
  S.order = S.order.filter((o) => byCode.has(o.code));
  const n = S.order.length; tray.hidden = n === 0; tray.classList.toggle('is-empty', n === 0); if (trayN) trayN.textContent = String(n);
  const allBtn = $('btn-copy-order'); if (allBtn) { allBtn.disabled = n === 0; allBtn.setAttribute('data-nd-kind', n ? ('order:' + [...new Set(S.order.map((o) => o.code))].slice(0, 8).join('.')) : 'btn-copy-order'); }
  if (!n) { trayPanel.hidden = true; trayHint.textContent = '펼치기 ▴'; trayList.innerHTML = ''; trayText.innerHTML = ''; paintTrayAria(); return; }
  trayList.innerHTML = S.order.map((o, i) => {
    const card = byCode.get(o.code);
    const body = toText(composeParts(card.dataset.tpl, resolver(card, o.vals, { noFile: true })));
    return `<li><div class="t"><b>${i + 1}) ${escH(o.code)} ${escH(card.dataset.name)}</b> — ${escH(body)}</div>`
      + `<div class="ops"><button type="button" data-op="up" data-i="${i}" aria-label="위로">▲</button><button type="button" data-op="down" data-i="${i}" aria-label="아래로">▼</button><button type="button" data-op="del" data-i="${i}" aria-label="빼기">✕</button></div></li>`;
  }).join('');
  trayText.innerHTML = toHtml(orderParts()); paintTrayAria();
}
// 넓은 화면(왼쪽 레일)에선 프롬프트가 늘 펼쳐져 있음 → 접기 버튼은 제목 역할만, 화면 읽기 프로그램에도 «펼침»으로
function paintTrayAria() {
  if (!trayToggle) return;
  const wide = wideMQ.matches, n = S.order.length;
  trayToggle.setAttribute('aria-expanded', String(n > 0 && (wide || !trayPanel.hidden)));
  trayToggle.setAttribute('aria-disabled', String(wide));
}
if (wideMQ.addEventListener) wideMQ.addEventListener('change', paintTrayAria);
function renderAll() { cards.forEach(renderCard); renderTray(); paintChip(); }
if (trayToggle) trayToggle.addEventListener('click', () => { if (wideMQ.matches) return; const open = trayPanel.hidden; trayPanel.hidden = !open; trayToggle.setAttribute('aria-expanded', String(open)); trayHint.textContent = open ? '접기 ▾' : '펼치기 ▴'; });
if (trayList) trayList.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-op]'); if (!b) return;
  const i = +b.dataset.i, op = b.dataset.op, L = S.order;
  if (op === 'del') L.splice(i, 1);
  else if (op === 'up' && i > 0) [L[i - 1], L[i]] = [L[i], L[i - 1]];
  else if (op === 'down' && i < L.length - 1) [L[i + 1], L[i]] = [L[i], L[i + 1]];
  renderTray(); save();
});
const clearBtn = $('trayClear');
if (clearBtn) clearBtn.addEventListener('click', () => { S.order = []; renderTray(); save(); say('프롬프트를 비웠어요'); });
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('button.add-btn'); if (!b) return;
  const card = b.closest('.mcard'); if (!card) return;
  if (S.order.length >= MAX_ORDER) { say(`프롬프트에는 ${MAX_ORDER}개까지 담을 수 있어요`); return; }
  S.order.push({ code: card.id, vals: { ...(S.f[card.id] || {}) } });   // 담는 순간의 칸 값을 함께 저장 → 같은 카드를 다른 내용으로 여러 번 담을 수 있음
  renderTray(); save();
  b.textContent = '담김 ✓'; b.classList.add('done'); setTimeout(() => { b.textContent = '➕ 프롬프트에 담기'; b.classList.remove('done'); }, 1300);
  say(`프롬프트에 담았어요 — 지금 ${S.order.length}개`);
});

// ---------- 찾기·분류 ----------
const state = { cat: 'all', ind: 'all', d3: false, q: '', pur: 'all', tech: '', weight: '', fit: '' };
const recipesEls = [...document.querySelectorAll('.rcp')];
const sections = [...document.querySelectorAll('.sec')];
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');
cards.forEach((c) => { c._text = norm(c.textContent + ' ' + (c.dataset.en || '')); });
const countEl = $('count'), emptyEl = $('empty');
function apply() {
  const q = norm(state.q); let n = 0;
  cards.forEach((c) => {
    const ok = (state.cat === 'all' || c.dataset.cat === state.cat)
      && (state.ind === 'all' || (' ' + c.dataset.ind + ' ').includes(' ' + state.ind + ' '))
      && (!state.d3 || c.dataset.d3 === '1')
      && (state.pur === 'all' || (' ' + (c.dataset.pur || '') + ' ').includes(' ' + state.pur + ' '))
      && (!state.tech || (' ' + (c.dataset.tech || '') + ' ').includes(' ' + state.tech + ' '))
      && (!state.weight || c.dataset.weight === state.weight)
      && (!state.fit || c.dataset.fit === state.fit)
      && (!q || c._text.includes(q));
    c.hidden = !ok; if (ok) n++;
  });
  sections.forEach((s) => { s.hidden = !s.querySelector('.mcard:not([hidden])'); });
  recipesEls.forEach((r) => { r.hidden = state.pur !== 'all' && r.dataset.pur !== state.pur; });   // 목적 칩을 누르면 그 목적의 레시피만
  const rbox = $('recipes'); if (rbox) rbox.hidden = !recipesEls.some((r) => !r.hidden) || !!q;
  if (countEl) countEl.textContent = `${cards.length}가지 중 ${n}가지`;
  if (emptyEl) emptyEl.style.display = n ? 'none' : 'block';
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
bindChips('catRow', 'cat'); bindChips('indRow', 'ind'); bindChips('purRow', 'pur');
const wayRow = $('wayRow');
const wayTog = $('wayTog');   // 칩 줄이 길어 찾기 줄이 화면을 가리지 않게 — 기본은 접힘(켜 둔 칩이 있으면 버튼에 표시)
if (wayTog && wayRow) wayTog.addEventListener('click', () => { const open = wayRow.hidden; wayRow.hidden = !open; wayTog.setAttribute('aria-expanded', String(open)); wayTog.classList.toggle('on', open || !!(state.tech || state.weight || state.fit)); });   // 만드는 방식 칩 3종 — 묶음마다 하나만 켜지고, 켜진 걸 다시 누르면 풀림
if (wayRow) wayRow.addEventListener('click', (e) => {
  const b = e.target.closest('button.chip.way'); if (!b) return;
  const g = b.dataset.g, on = state[g] !== b.dataset.v;
  state[g] = on ? b.dataset.v : '';
  if (wayTog) wayTog.classList.toggle('on', true);
  wayRow.querySelectorAll(`button.chip.way[data-g="${g}"]`).forEach((x) => { const o = on && x === b; x.classList.toggle('on', o); x.setAttribute('aria-pressed', String(o)); });
  apply();
});
// 🍳 레시피 «한 번에 복사» — 고른 도구 + 카드에 채워 둔 내 값으로 다시 조립
function recipeText(r) {
  // 이 페이지에 없는 카드(모션 사전 ↔ 코드 애니 사이)는 빌드가 새겨 둔 기본 문장(li data-line)을 그대로 씀 — 장면이 빠지지 않게(2026-11-09)
  const lis = Object.fromEntries([...r.querySelectorAll('li[data-c]')].map((li) => [li.dataset.c, li]));
  const steps = (r.dataset.steps || '').split(/\s+/).filter((c) => byCode.has(c) || (lis[c] && lis[c].dataset.line));
  let out = `${TOOLS[S.tool].pre} «${r.dataset.title}» 영상 한 편(${r.dataset.len} · 화면 비율 ${r.dataset.ratio}) 만들어줘. 아래 장면을 순서대로 이어 붙이고, 장면 사이는 자연스럽게 넘겨줘. 가게·회사 이름과 색은 모든 장면에서 같게.`;
  const col = String(S.g.color || '').trim(); if (col) out += ` 색·분위기: ${col}.`;
  steps.forEach((c, i) => { const card = byCode.get(c); if (!card) { out += `\n${i + 1}) [${c} ${lis[c].dataset.name}] ` + lis[c].dataset.line; return; } out += `\n${i + 1}) [${c} ${card.dataset.name}] ` + toText(composeParts(card.dataset.tpl, makeResolve(fieldMeta(card), S.f[c] || {}, { ...S.g, ratio: '' }, { noFile: true }))); });
  return out;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('button.rcp-copy'); if (!b) return;
  const r = b.closest('.rcp'); if (!r) return;
  const txt = recipeText(r); const pv = r.querySelector('.rcp-txt'); if (pv) pv.textContent = txt;
  const ok = await copyText(txt);
  if (ok) { b.textContent = '복사됨 ✓'; setTimeout(() => { b.textContent = '📋 한 번에 복사'; }, 1600); say(`«${r.dataset.title}» 레시피를 복사했어요 — AI 도구에 붙여 넣으세요`); }
  else say('복사가 막혔어요 — «합쳐진 요청 문장 보기»를 펼쳐 직접 복사해 주세요');
});
const only3d = $('only3d');
if (only3d) only3d.addEventListener('click', () => { state.d3 = !state.d3; only3d.classList.toggle('on', state.d3); only3d.setAttribute('aria-pressed', String(state.d3)); apply(); });
const qEl = $('q');
if (qEl) qEl.addEventListener('input', () => { state.q = qEl.value; apply(); });

// ---------- 복사 ----------
const toast = $('toast');
let toastTimer = 0;
function say(msg) { if (!toast) return; toast.textContent = msg; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('on'), 2400); }
async function copyText(txt) {
  try { await navigator.clipboard.writeText(txt); return true; }
  catch (err) {
    try { const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; }
    catch (e2) { return false; }
  }
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('button.copy-btn'); if (!b) return;
  let parts;
  if (b.id === 'btn-copy-order') { if (!S.order.length) return; parts = orderParts(); }
  else { const card = b.closest('.mcard'); if (!card || !card.dataset.tpl) return; parts = isDetail(card) ? detailOf(card, S.f[card.id] || {}) : cardParts(card, S.f[card.id] || {}); }
  const ok = await copyText(toText(parts));
  const card0 = b.closest('.mcard'), label = b.id === 'btn-copy-order' ? '📋 전체 복사' : (card0 && isDetail(card0) ? '📋 자세히 복사' : '📋 복사');
  if (ok) {
    b.textContent = '복사됨 ✓'; b.classList.add('done'); setTimeout(() => { b.textContent = label; b.classList.remove('done'); }, 1500);
    say(parts.some((p) => p.k === 'ex') ? '복사했어요 — 점선 예시 글자는 내 내용으로 바꿔 쓰세요' : '복사했어요 — AI 코딩 도구에 붙여 넣으세요');
  } else say('복사가 막혔어요 — 문장을 길게 눌러 직접 복사해 주세요');
});
// 설치 안내의 명령 «복사» 버튼(data-copy 글자 그대로)
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('button.cmd-copy[data-copy]'); if (!b) return;
  const ok = await copyText(b.dataset.copy);
  if (ok) { b.textContent = '복사됨 ✓'; setTimeout(() => { b.textContent = '복사'; }, 1500); say(b.id === 'btn-copy-setup-easy' ? '복사했어요 — AI 도구에 그대로 붙여 넣으세요' : '복사했어요 — 터미널에 붙여 넣고 Enter'); }
  else say('복사가 막혔어요 — 글자를 길게 눌러 직접 복사해 주세요');
});

// ---------- 🔥 많이 쓰는 순위: 서버가 6시간마다 집계한 공개 문서를 «열 때 1번» 읽음(실시간·폴링 안 함) ----------
//   글자 만들기는 rank-view.js 한 곳(빌드가 같은 함수로 검색 노출용 글자를 먼저 새겨 둠 → 못 읽어도 그대로 보임)
const rankStrip = $('rankStrip'), rankRail = $('rankRail');
const rankNames = Object.fromEntries(cards.map((c) => [c.id, c.dataset.name]));
let rankAt = 0;
async function loadRank() {
  const src = rankStrip && rankStrip.dataset.src; if (!src || !/^https:\/\//.test(src)) return;
  rankAt = Date.now();
  try {
    const r = await fetch(src, { cache: 'no-store' }); if (!r.ok) return;
    const data = parseRankDoc(await r.json()); if (!data) return;
    const h = rankHtml(rankModel(data, rankNames), escH);
    rankStrip.innerHTML = h.strip; if (rankRail) rankRail.innerHTML = h.rail;
  } catch (e) { /* 못 읽으면 빌드 때 새긴 글자 그대로 */ }
}
document.addEventListener('click', (e) => {   // 이미 같은 주소(#B01)면 hashchange가 안 생기므로 직접 이동
  const a = e.target.closest && e.target.closest('a[data-jump]'); if (!a) return;
  if (location.hash === '#' + a.dataset.jump) { e.preventDefault(); jump(); }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && rankAt && Date.now() - rankAt > 30 * 60 * 1000) loadRank(); });

// ---------- 바로가기(#B07 같은 주소로 들어오면 그 카드로) ----------
function jump() {
  const id = decodeURIComponent((location.hash || '').slice(1));
  if (!/^[A-Z]\d{2,3}$/.test(id)) return;
  const c = $(id); if (!c || !c.classList.contains('mcard')) return;
  if (c.hidden) { state.cat = 'all'; state.ind = 'all'; state.d3 = false; state.q = ''; if (qEl) qEl.value = ''; apply(); }
  c.scrollIntoView({ block: 'center' }); c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 2200);
}

// ---------- 시작 ----------
paintTool(); renderAll(); apply(); loadRank();
window.addEventListener('hashchange', jump);
jump();
// 멈춤 상태에서 글꼴이 늦게 도착하면 정지 화면을 한 번 더 그림(3D 표지·로고 글자가 기본 글꼴로 남지 않게)
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => { if (!paused) return; runners.forEach((r) => { if (r.run && !r.err) { try { r.run(fixedAt(r)); } catch (e) { r.err = true; console.error(e); } } }); });
}
// 검사용: ?t=초 로 모든 미리보기를 그 시각에 고정
if (FIX !== null && !isNaN(+FIX)) {
  paused = true; paintPause();
  runners.forEach((r) => { r.vis = true; start(r); try { r.run && r.run(fixedAt(r)); } catch (e) { r.err = true; console.error(e); } });
}
window.__motion = { runners, P, S, cards, IMG, setUserImage, orderParts: () => toText(orderParts()), cardText: (code) => toText(cardParts(byCode.get(code), S.f[code] || {})) };
