// 편집 효과 사전 — G 갈래(사운드) 라이브 견본: G26 AI 작곡(개념) · G31 립싱크(개념)
// 계약: register(P, H) → P[코드] = { L, still, init(stage, H) → (t) => 그리기 }  · t(초)만으로 그림(되감기 가능)
// 네트워크·eval·외부 라이브러리 없음 · 글꼴 = 사이트 Pretendard(H.FONT) · 그림 = 같은 사이트 media/ 파일만
// 글자 크기: viewBox 854 기준 24 이상(= 2.8cqw · 휴대폰 무대 336px 에서 9.4px) — 10/10 점검 «휴대폰 9px 미만» 고침
export const FONTS = [];

const NS = 'http://www.w3.org/2000/svg';
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const W_ = 854, H_ = 480;

function kit(H) {
  const FONT = H.FONT || "Pretendard, 'Pretendard Variable', -apple-system, 'Apple SD Gothic Neo', sans-serif";
  const win = H.win || ((t, a, b) => clamp01((t - a) / (b - a)));
  const ease = H.ease || { out: (x) => 1 - Math.pow(1 - clamp01(x), 3), inOut: (x) => clamp01(x), back: (x) => clamp01(x) };
  const S = (tag, attrs, parent) => {
    if (H.svg) return H.svg(tag, attrs, parent);
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (k === 'text') n.textContent = v; else n.setAttribute(k, v); }
    if (parent) parent.append(n);
    return n;
  };
  return { FONT, win, ease, S };
}

function root(stage, S, bg) {
  const svg = S('svg', { viewBox: `0 0 ${W_} ${H_}`, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet', role: 'img' });
  svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  stage.append(svg);
  if (bg) S('rect', { x: 0, y: 0, width: W_, height: H_, fill: bg }, svg);
  return svg;
}

// ── G26 AI 작곡 — 개념 그림 + «대신 쓰는 방법» ─────────────────────
function initG26(stage, H) {
  const { FONT, win, ease, S } = kit(H);
  const svg = root(stage, S, '#121826');
  const tx = (p, x, y, str, size, fill, weight = 700, anchor = 'middle') =>
    S('text', { x, y, 'font-family': FONT, 'font-size': size, 'font-weight': weight, fill, 'text-anchor': anchor, text: str }, p);
  tx(svg, 427, 54, '글로 요청하면 AI가 새 곡을 만들어 줘요', 28, '#ffffff', 800);

  const BW = 236;
  const boxes = [
    { x: 22, emo: '📝', t1: '글로 요청', t2: '«밝은 여행 음악»' },
    { x: 309, emo: '🤖', t1: 'AI 작곡 서비스', t2: 'Suno·Udio 등(외부)' },
    { x: 596, emo: '🎵', t1: '새 곡', t2: '몇십 초 만에 완성' },
  ].map((b) => {
    const g = S('g', {}, svg);
    S('rect', { x: b.x, y: 82, width: BW, height: 180, rx: 18, fill: 'rgba(255,255,255,0.08)', stroke: 'rgba(255,255,255,0.28)', 'stroke-width': 2 }, g);
    tx(g, b.x + BW / 2, 138, b.emo, 44, '#fff', 400);
    tx(g, b.x + BW / 2, 190, b.t1, 26, '#ffffff', 800);
    tx(g, b.x + BW / 2, 232, b.t2, 24, '#c3cce0', 600);
    return g;
  });
  const arrows = [262, 549].map((x0) => {
    const g = S('g', {}, svg);
    const ln = S('line', { x1: x0, y1: 172, x2: x0 + 28, y2: 172, stroke: '#8fb4ff', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-dasharray': '9 9' }, g);
    S('path', { d: `M${x0 + 27},162 L${x0 + 41},172 L${x0 + 27},182 Z`, fill: '#8fb4ff' }, g);
    return { g, ln };
  });
  // 빨간 도장
  const stamp = S('g', {}, svg);
  S('rect', { x: -156, y: -36, width: 312, height: 72, rx: 12, fill: 'rgba(18,24,38,0.9)', stroke: '#ff4d4f', 'stroke-width': 5 }, stamp);
  tx(stamp, 0, 11, 'AIMaster 규칙상 안 씀', 30, '#ff5a5c', 900);
  // «대신» 판
  const alt = S('g', {}, svg);
  S('rect', { x: 22, y: 284, width: 810, height: 172, rx: 18, fill: 'rgba(255,212,59,0.12)', stroke: '#FFD43B', 'stroke-width': 2.5 }, alt);
  tx(alt, 46, 324, '대신 → 화음·리듬을 코드로 적어 직접 만든 «BGM 창고» 곡', 25, '#FFE58A', 800, 'start');
  const chips = [['A 밝은 마림바', 132], ['G 영화 예고', 112], ['J 따뜻한 어쿠스틱', 169]];   // 글자 폭(24px 실측)
  let cx = 46;
  for (const [label, tw] of chips) {
    const w = tw + 30;
    S('rect', { x: cx, y: 342, width: w, height: 44, rx: 22, fill: 'rgba(255,255,255,0.10)', stroke: 'rgba(255,255,255,0.35)' }, alt);
    tx(alt, cx + w / 2, 372, label, 24, '#ffffff', 700);
    cx += w + 14;
  }
  tx(alt, 46, 430, '저작권 걱정 없는 우리 음악 — AI 작곡 결과물은 이 견본에 없어요', 24, '#e2e7f1', 600, 'start');
  const bars = [0, 1, 2, 3, 4].map((i) => S('rect', { x: 742 + i * 15, y: 376, width: 10, height: 10, rx: 3, fill: '#FFD43B' }, alt));

  return (t) => {
    boxes.forEach((g, i) => {
      const k = ease.out(win(t, 0.15 + i * 0.45, 0.5 + i * 0.45));
      const dim = i > 0 ? 1 - 0.55 * win(t, 2.0, 2.3) : 1;
      g.setAttribute('opacity', (k * dim).toFixed(3));
      g.setAttribute('transform', `translate(0 ${(1 - k) * 18})`);
    });
    arrows.forEach((a, i) => {
      const k = win(t, 0.5 + i * 0.45, 0.8 + i * 0.45);
      a.g.setAttribute('opacity', (k * (1 - 0.55 * win(t, 2.0, 2.3))).toFixed(3));
      a.ln.setAttribute('stroke-dashoffset', String(-((t * 40) % 18)));
    });
    const s = win(t, 2.0, 2.28);
    const sc = s < 1 ? 1.8 - 0.8 * ease.out(s) : 1;
    stamp.setAttribute('opacity', s.toFixed(3));
    stamp.setAttribute('transform', `translate(427 172) rotate(-11) scale(${sc.toFixed(3)})`);
    const a = ease.out(win(t, 2.8, 3.2));
    alt.setAttribute('opacity', a.toFixed(3));
    alt.setAttribute('transform', `translate(0 ${(1 - a) * 28})`);
    bars.forEach((b, i) => {
      const h = 8 + 30 * Math.abs(Math.sin(t * (5 + i * 1.7) + i)) * win(t, 2.9, 3.3);
      b.setAttribute('y', (386 - h).toFixed(1));
      b.setAttribute('height', h.toFixed(1));
    });
  };
}

// ── G31 립싱크 — 개념 그림(실제 립싱크 아님) ─────────────────────────
function initG31(stage, H) {
  const { FONT, win, ease, S } = kit(H);
  const svg = root(stage, S, '#0d1117');
  S('image', { href: 'media/G31_bg_20261010.jpg', x: 0, y: 0, width: W_, height: H_, preserveAspectRatio: 'xMidYMid slice' }, svg);
  const defs = S('defs', {}, svg);
  const lg = S('linearGradient', { id: 'g31shade', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
  S('stop', { offset: '0', 'stop-color': '#000', 'stop-opacity': '0.6' }, lg);
  S('stop', { offset: '0.55', 'stop-color': '#000', 'stop-opacity': '0' }, lg);
  S('rect', { x: 0, y: 0, width: W_, height: H_, fill: 'url(#g31shade)' }, svg);
  const tx = (p, x, y, str, size, fill, weight = 700, anchor = 'start') =>
    S('text', { x, y, 'font-family': FONT, 'font-size': size, 'font-weight': weight, fill, 'text-anchor': anchor, text: str }, p);

  // 입 둘레 노란 점선 동그라미
  const ring = S('circle', { cx: 518, cy: 318, r: 58, fill: 'none', stroke: '#FFD43B', 'stroke-width': 4.5, 'stroke-dasharray': '12 9' }, svg);
  // AI 처리 표시(보라 훑기)
  const scan = S('g', {}, svg);
  S('ellipse', { cx: 518, cy: 318, rx: 54, ry: 42, fill: 'rgba(122,43,255,0.28)', stroke: '#B48CFF', 'stroke-width': 2 }, scan);
  const sline = S('line', { x1: 466, x2: 570, y1: 280, y2: 280, stroke: '#E9DDFF', 'stroke-width': 3 }, scan);

  // 말풍선(왼쪽 위) — 꼬리는 입 쪽(466,298)으로
  const bub = S('g', {}, svg);
  const tail = S('path', { d: 'M360,130 L466,298 L392,130 Z', fill: '#ffffff', stroke: '#d0d4dc', 'stroke-width': 2, 'stroke-linejoin': 'round' }, bub);
  const bubRect = S('rect', { x: 24, y: 18, width: 380, height: 124, rx: 20, fill: '#ffffff', stroke: '#d0d4dc', 'stroke-width': 2 }, bub);
  const cover = S('rect', { x: 367, y: 128, width: 32, height: 16, fill: '#ffffff' }, bub);   // 꼬리 이음매 가림(풍선 색을 따라감)
  const oldT = S('g', {}, bub);
  tx(oldT, 48, 58, '원래 말', 24, '#4b5563', 700);
  tx(oldT, 48, 112, '«어디 나가지 마세요»', 31, '#111827', 900);
  const newT = S('g', {}, bub);
  tx(newT, 48, 58, '바꾼 말', 24, '#6D28D9', 800);
  tx(newT, 48, 112, '«끝까지 봐 주세요»', 31, '#3B0764', 900);

  // AI 설명 꼬리표 + 화살표
  const tag = S('g', {}, svg);
  S('rect', { x: 24, y: 156, width: 404, height: 44, rx: 22, fill: '#7A2BFF' }, tag);
  tx(tag, 226, 186, 'AI가 입 모양을 새 말에 맞춰 다시 그려요', 24, '#ffffff', 800, 'middle');
  S('path', { d: 'M428,190 C452,200 458,262 466,296', fill: 'none', stroke: '#B48CFF', 'stroke-width': 3 }, tag);

  // 대신 쓰는 방법
  const alt = S('g', {}, svg);
  S('rect', { x: 24, y: 216, width: 380, height: 150, rx: 14, fill: 'rgba(17,24,39,0.86)' }, alt);
  tx(alt, 42, 248, '대신 쓰는 방법', 24, '#FFD43B', 800);
  tx(alt, 42, 282, '① 다른 화면으로 덮고 새 목소리', 24, '#ffffff', 600);
  tx(alt, 42, 315, '② 짧게 다시 찍기', 24, '#ffffff', 600);
  tx(alt, 42, 348, '③ 자막으로 바로잡기', 24, '#ffffff', 600);

  // 정직 표시(항상)
  const foot = S('g', {}, svg);
  S('rect', { x: 24, y: 418, width: 614, height: 44, rx: 22, fill: 'rgba(0,0,0,0.68)' }, foot);
  tx(foot, 40, 448, '개념 그림 — 실제 립싱크 아님 (HeyGen 등 유료 서비스 필요)', 24, '#ffffff', 700);

  return (t) => {
    ring.setAttribute('stroke-dashoffset', String(-((t * 30) % 21)));
    ring.setAttribute('r', (58 + 3 * Math.sin(t * 5)).toFixed(2));
    const sc = win(t, 1.45, 1.6) * (1 - win(t, 2.05, 2.25));
    scan.setAttribute('opacity', sc.toFixed(3));
    const sy = 280 + 76 * ((t - 1.5) / 0.25 % 1 + 1) % 1;
    sline.setAttribute('y1', sy.toFixed(1)); sline.setAttribute('y2', sy.toFixed(1));
    const b = ease.out(win(t, 0.1, 0.4));
    const sw = win(t, 1.85, 2.1);
    const bump = 1 + 0.05 * Math.sin(Math.PI * sw);
    bub.setAttribute('opacity', b.toFixed(3));
    bub.setAttribute('transform', `translate(214 80) scale(${(bump * (0.9 + 0.1 * b)).toFixed(3)}) translate(-214 -80)`);
    oldT.setAttribute('opacity', (1 - sw).toFixed(3));
    newT.setAttribute('opacity', sw.toFixed(3));
    const fillC = sw > 0.5 ? '#F5F0FF' : '#ffffff';
    const lineC = sw > 0.5 ? '#7A2BFF' : '#d0d4dc';
    bubRect.setAttribute('fill', fillC); bubRect.setAttribute('stroke', lineC);
    tail.setAttribute('fill', fillC); tail.setAttribute('stroke', lineC);
    cover.setAttribute('fill', fillC);
    const tg = ease.out(win(t, 1.45, 1.75));
    tag.setAttribute('opacity', tg.toFixed(3));
    tag.setAttribute('transform', `translate(${((1 - tg) * -20).toFixed(1)} 0)`);
    const a = ease.out(win(t, 2.6, 2.95));
    alt.setAttribute('opacity', a.toFixed(3));
    alt.setAttribute('transform', `translate(0 ${((1 - a) * 16).toFixed(1)})`);
  };
}

export function register(P, H) {
  P['G26'] = { L: 5, still: 'media/still_G_aicompose_20261010.jpg', init: (stage, h) => initG26(stage, h || H) };
  P['G31'] = { L: 4.5, still: 'media/still_G_lipsync_20261010.jpg', init: (stage, h) => initG31(stage, h || H) };
}
