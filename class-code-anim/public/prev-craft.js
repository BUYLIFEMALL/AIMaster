// 🎭🧮✨ 남은 28 — 드라마 D01~D10 · 수학 L01~L05 · 질감 B21~B33 (2026-11-09 코드 애니)
// 규칙: previews.js 의 H(도구 상자)만 쓰고, 미리보기는 «시간 t의 순수 함수»(같은 t면 같은 그림 · Math.random 없음).
//   motion.json 의 dx(🔍 자세히)는 여기 타이밍을 그대로 옮긴 것 — 고치면 둘 다.
//   드라마 D01·D05~D08 은 표현법 7겹 장면(scene.js)을 그 겹만 켜서 다시 씀.
import { draw as sceneDraw } from './scene.js';
export function register(P, H) {
  const { clamp, eo, eio, ebk, win, h, PAPER, INK, RED, YEL } = H;
  const SOFT = '#6B6458', GRN = '#1E9E5A', BLU = '#2563EB';
  const FONT = "'Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };   // 같은 n → 같은 값
  // 캔버스 하나 — 크기를 무대에 맞추고 (ctx, w, h) 를 돌려줌
  const canvasOf = (st) => {
    const cv = document.createElement('canvas'); cv.className = 'fill'; cv.style.width = '100%'; cv.style.height = '100%'; st.append(cv);
    return () => { const d = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(st.clientWidth * d)), hh = Math.max(1, Math.round(st.clientHeight * d));
      if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; } return [cv.getContext('2d'), w, hh]; };
  };
  const chip = (txt, pos = 'left:3cqw;top:3cqw') => h(`<div style="position:absolute;${pos};background:rgba(0,0,0,.66);color:#fff;font-size:2.7cqw;font-weight:800;padding:.8cqw 1.8cqw;border-radius:1cqw;white-space:nowrap">${txt}</div>`);
  // 7겹 장면 재사용 — on: 켤 겹, map: 미리보기 t → 장면 t, view: [cx, cy, 배율]
  const sceneCard = (L, on, map, label, view) => ({ L, init(st) {
    const get = canvasOf(st); const c = chip(label); st.append(c);
    const LL = { light: false, depth: false, cam: false, bounce: false, walk: false, focus: false, beat: false, ...on, view };
    return (t) => { const [ctx, w, hh] = get(); sceneDraw(ctx, w, hh, map(t), LL); c.style.opacity = 1 - win(t, L - 0.5, L - 0.1); };
  } });

  /* ================= 🎭 드라마 ================= */
  P.D01 = sceneCard(4.6, { walk: true, depth: true }, (t) => Math.min(t, 4.2), '발 고정 · 땅에 닿은 발은 그대로', [300, 360, 1.7]);

  /* D02 눌림·늘어남 — 말랑한 떡 인형이 두 번 폴짝 */
  P.D02 = { L: 2.6, init(st) {
    st.style.background = '#FFF6E6';
    const floor = h(`<div style="position:absolute;left:0;right:0;top:44cqw;bottom:0;background:#E9D9BC"></div>`);
    const shadow = h(`<div style="position:absolute;left:50%;top:43cqw;width:16cqw;height:2.4cqw;margin-left:-8cqw;border-radius:50%;background:rgba(0,0,0,.18)"></div>`);
    const body = h(`<div style="position:absolute;left:50%;top:44cqw;width:16cqw;height:16cqw;margin-left:-8cqw;transform-origin:50% 100%"><div style="position:absolute;inset:0;border-radius:48% 48% 40% 40%;background:#fff;border:.5cqw solid ${INK}"></div>
      <div style="position:absolute;left:32%;top:40%;width:1.4cqw;height:1.4cqw;border-radius:50%;background:${INK}"></div><div style="position:absolute;right:32%;top:40%;width:1.4cqw;height:1.4cqw;border-radius:50%;background:${INK}"></div>
      <div style="position:absolute;left:20%;top:55%;width:2.2cqw;height:1.2cqw;border-radius:50%;background:#F5A3A3"></div><div style="position:absolute;right:20%;top:55%;width:2.2cqw;height:1.2cqw;border-radius:50%;background:#F5A3A3"></div></div>`);
    const lab = chip('닿을 때 납작 · 뜰 때 길쭉 · 부피는 그대로'); st.append(floor, shadow, body, lab);
    return (t) => {
      const u = (t % 1.3) / 1.3;                     // 한 번 뛰기 = 1.3초
      const air = u > 0.2 && u < 0.8 ? Math.sin((u - 0.2) / 0.6 * Math.PI) : 0;
      let sy = 1; if (u < 0.2) sy = 1 - 0.28 * Math.sin(u / 0.2 * Math.PI); else if (u < 0.8) sy = 1 + 0.18 * Math.max(0, 1 - Math.abs((u - 0.3) / 0.12)) + 0.14 * Math.max(0, 1 - Math.abs((u - 0.72) / 0.1)); else sy = 1 - 0.3 * Math.sin((u - 0.8) / 0.2 * Math.PI);
      const sx = 1 / Math.sqrt(sy);
      body.style.transform = `translateY(${-100 - air * 90}%) scale(${sx},${sy})`;
      shadow.style.transform = `scale(${1 - air * 0.5})`; shadow.style.opacity = 1 - air * 0.6;
      lab.style.opacity = 1 - win(t, 2.2, 2.55);
    };
  } };

  /* D03 타격 멈춤 — 그릇이 «탁», 0.14초 멈춤 + 흔들림 */
  P.D03 = { L: 2.2, init(st) {
    st.style.background = '#F4EBDD';
    const wall = h(`<div style="position:absolute;left:0;right:0;top:0;height:34cqw;background:linear-gradient(#EADFCB,#E2D3B8)"></div>`);
    const counter = h(`<div style="position:absolute;left:12cqw;right:12cqw;top:34cqw;height:20cqw;background:#9A6B47;border-top:1.4cqw solid #7A5233;border-radius:.6cqw"></div>`);
    const bowl = h(`<div style="position:absolute;left:50%;top:0;width:18cqw;height:8cqw;margin-left:-9cqw"><div style="position:absolute;left:0;right:0;top:0;height:3cqw;border-radius:50%;background:#E8432E;border:.4cqw solid #8E2414"></div><div style="position:absolute;left:1cqw;right:1cqw;top:1.6cqw;bottom:0;border-radius:0 0 9cqw 9cqw;background:#fff;border:.4cqw solid ${INK};border-top:none"></div></div>`);
    const tak = h(`<div style="position:absolute;left:62%;top:16cqw;font-size:7cqw;font-weight:900;color:${RED};transform:rotate(-8deg);opacity:0">탁!</div>`);
    const lab = chip('닿는 순간 0.14초 멈춤 + 작은 흔들림'); const all = h(`<div class="fill"></div>`); all.append(wall, counter, bowl, tak); st.append(all, lab);
    const HIT = 0.7, HOLD = 0.14;
    return (t) => {
      const tt = t < HIT ? t : t < HIT + HOLD ? HIT : t - HOLD;     // 시간을 다시 매김
      const fall = clamp(tt / HIT), y = -10 + 36 * fall * fall;    // 떨어지는 높이(cqw)
      bowl.style.transform = `translateY(${Math.min(y, 26)}cqw)`;
      const s = t > HIT && t < HIT + 0.36 ? (1 - (t - HIT) / 0.36) : 0;
      all.style.transform = s ? `translate(${Math.sin(t * 95) * 0.9 * s}cqw,${Math.cos(t * 80) * 0.6 * s}cqw)` : '';
      const k = win(t, HIT, HIT + 0.08) * (1 - win(t, 1.4, 1.8)); tak.style.opacity = k; tak.style.transform = `rotate(-8deg) scale(${0.6 + 0.4 * ebk(win(t, HIT, HIT + 0.25))})`;
      lab.style.opacity = 1 - win(t, 1.85, 2.15);
    };
  } };

  /* D04 따라가는 카메라 — 인물은 가운데, 배경이 흐름(부드럽게 출발·정지) */
  P.D04 = { L: 6, init(st) {
    const get = canvasOf(st); const lab = chip('인물은 가운데 · 배경이 뒤로 · 부드럽게 출발·정지'); st.append(lab);
    const D = 520;                                         // 총 이동 거리(논리 px)
    const pos = (t) => D * eio(win(t, 0.4, 5.2));
    return (t) => {
      const [c, w, hh] = get(); const k = w / 960; c.setTransform(k, 0, 0, k, 0, 0); const HH = hh / k;
      const x = pos(t), v = (pos(t + 0.02) - pos(t)) / 0.02;
      const g = c.createLinearGradient(0, 0, 0, HH); g.addColorStop(0, '#9FD0EE'); g.addColorStop(1, '#E6F3FA'); c.fillStyle = g; c.fillRect(0, 0, 960, HH);
      for (let i = -2; i < 14; i++) { const bx = i * 150 - (x * 0.5) % 150 - ((x * 0.5) / 150 | 0) * 0; const n = i + Math.floor(x * 0.5 / 150);   // 먼 산·집(느리게)
        const X = n * 150 - x * 0.5; c.fillStyle = '#9DB59A'; c.beginPath(); c.moveTo(X - 40, 330); c.lineTo(X + 60, 230 + hash(n) * 40); c.lineTo(X + 160, 330); c.fill(); }
      for (let n = Math.floor(x / 190) - 1; n < Math.floor(x / 190) + 7; n++) { const X = n * 190 - x; const hgt = 90 + hash(n + 9) * 70;   // 가게들(같은 빠르기)
        c.fillStyle = ['#E9D5B5', '#DCC8A8', '#EFDCC0'][((n % 3) + 3) % 3]; c.fillRect(X, 410 - hgt, 160, hgt); c.fillStyle = '#B5523B'; c.fillRect(X - 6, 410 - hgt - 14, 172, 16);
        c.fillStyle = '#7FA7C2'; c.fillRect(X + 20, 410 - hgt + 26, 40, 36); c.fillRect(X + 96, 410 - hgt + 26, 40, 36); }
      c.fillStyle = '#C9B89C'; c.fillRect(0, 410, 960, HH - 410);
      for (let n = Math.floor(x / 60) - 1; n < Math.floor(x / 60) + 18; n++) { c.fillStyle = '#B3A283'; c.fillRect(n * 60 - x, 440, 30, 6); }
      // 인물(가운데 고정) — 걷는 빠르기에 맞춰 다리
      const ph = x / 38, sw = Math.min(1, v / 90), cx = 480, gy = 452;
      c.strokeStyle = INK; c.lineWidth = 7; c.lineCap = 'round';
      for (const s of [1, -1]) { const a = Math.sin(ph + (s > 0 ? 0 : Math.PI)) * 0.5 * sw; c.beginPath(); c.moveTo(cx, gy - 62); c.lineTo(cx + Math.sin(a) * 62, gy - 62 + Math.cos(a) * 62); c.stroke(); }
      c.fillStyle = '#2E6FD8'; c.beginPath(); c.roundRect(cx - 24, gy - 140, 48, 82, 14); c.fill();
      c.fillStyle = '#F2C9A0'; c.beginPath(); c.arc(cx, gy - 160, 22, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
      c.setTransform(1, 0, 0, 1, 0, 0); lab.style.opacity = 1 - win(t, 5.5, 5.9);
    };
  } };

  P.D05 = sceneCard(3.2, { cam: true, beat: true }, (t) => Math.min(5.0 + t * 1.0, 8), '중요한 대사 동안 1.0배 → 1.15배로 천천히');
  P.D06 = sceneCard(4.6, { depth: true, walk: true, cam: true }, (t) => Math.min(t, 4.2), '앞·가운데·뒤가 다른 빠르기 = 공간');
  P.D07 = sceneCard(8, { light: true }, (t) => t, '그림은 한 장 · 빛만 낮 → 노을 → 밤');
  P.D08 = sceneCard(3.4, { focus: true, beat: true }, (t) => Math.min(5.2 + t, 8), '말하는 사람만 밝게 · 나머지는 살짝 어둡게');

  /* D09 종이 인형 접힘 — 팔 세 마디가 뿌리부터 한 박자씩 늦게 */
  P.D09 = { L: 3, init(st) {
    const get = canvasOf(st); const lab = chip('뿌리부터 끝까지 한 박자씩 늦게 따라옴'); st.append(lab);
    return (t) => {
      const [c, w, hh] = get(); const k = w / 960; c.setTransform(k, 0, 0, k, 0, 0);
      c.fillStyle = '#F5F0FF'; c.fillRect(0, 0, 960, 540);
      const drawArm = (ox, oy, delay, col, txt) => {
        const ang = (d) => { const tt = t - d; return -0.9 * Math.sin(Math.max(0, tt) * Math.PI * 2 / 1.5) * eo(win(tt, 0, 0.3)); };
        let x = ox, y = oy, a = 0; const seg = [110, 90, 70];
        c.lineCap = 'round';
        seg.forEach((L, i) => { a += ang(i * delay); const nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L;
          c.strokeStyle = col; c.lineWidth = 30 - i * 6; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke();
          c.fillStyle = INK; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); x = nx; y = ny; });
        c.fillStyle = col; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill();
        c.fillStyle = INK; c.font = `800 26px ${FONT}`; c.fillText(txt, ox - 20, oy - 70);
        c.fillStyle = '#C7B9E6'; c.beginPath(); c.roundRect(ox - 60, oy - 40, 60, 140, 18); c.fill();
      };
      drawArm(160, 230, 0, '#B9A6E0', '✕ 한꺼번에 꺾임');
      drawArm(560, 230, 0.12, '#7A62A8', '✓ 한 박자씩 늦게');
      c.setTransform(1, 0, 0, 1, 0, 0); lab.style.opacity = 1 - win(t, 2.6, 2.95);
    };
  } };

  /* D10 장소·시간 넘김 — 기차가 지나가며 «가게 앞 · 낮» → «집 · 밤» */
  P.D10 = { L: 3.2, init(st) {
    const A = h(`<div class="fill" style="background:linear-gradient(#9FD0EE,#E6F3FA 60%,#C9B89C 60%)"><div style="position:absolute;left:28cqw;top:14cqw;width:44cqw;height:20cqw;background:#EFDCC0;border-top:2cqw solid #B5523B"></div><div style="position:absolute;left:3cqw;bottom:3cqw;font-size:3.4cqw;font-weight:900;color:${INK};background:#fff;padding:.6cqw 1.6cqw;border-radius:1cqw">골목 가게 앞 · 오후 3시</div></div>`);
    const B = h(`<div class="fill" style="background:linear-gradient(#1B2450,#3A3E6C 60%,#2A2A3A 60%)"><div style="position:absolute;left:34cqw;top:12cqw;width:32cqw;height:22cqw;background:#4A4A64;border-top:2cqw solid #2C2C40"><div style="position:absolute;left:4cqw;top:5cqw;width:7cqw;height:7cqw;background:#FFD66B"></div><div style="position:absolute;right:4cqw;top:5cqw;width:7cqw;height:7cqw;background:#FFD66B"></div></div><div style="position:absolute;right:12cqw;top:6cqw;width:5cqw;height:5cqw;border-radius:50%;background:#F4EFD0"></div><div style="position:absolute;left:3cqw;bottom:3cqw;font-size:3.4cqw;font-weight:900;color:${INK};background:#fff;padding:.6cqw 1.6cqw;border-radius:1cqw">그날 밤 · 집</div></div>`);
    const cars = Array.from({ length: 5 }, (_, i) => `<div style="flex:0 0 30cqw;height:100%;margin-right:1cqw;background:${i ? '#3E7C5A' : '#2F5E45'};border-radius:${i ? '1cqw' : '6cqw 1cqw 1cqw 1cqw'};position:relative"><div style="position:absolute;left:3cqw;right:3cqw;top:3cqw;height:5cqw;background:repeating-linear-gradient(90deg,#CFE7F5 0 5cqw,transparent 5cqw 7cqw)"></div><div style="position:absolute;left:0;right:0;bottom:2cqw;height:1.2cqw;background:#F2C14E"></div></div>`).join('');
    const train = h(`<div style="position:absolute;top:22cqw;height:20cqw;left:0;display:flex;width:160cqw">${cars}</div>`);
    st.append(A, B, train);
    return (t) => {
      const p = eio(win(t, 0.5, 2.5)); train.style.transform = `translateX(${100 - p * 260}cqw)`;
      const cut = win(t, 1.45, 1.5); A.style.opacity = 1 - cut; B.style.opacity = cut;    // 기차가 화면을 다 가린 순간 바꿈
    };
  } };

  /* ================= 🧮 수학 ================= */
  /* L01 수식 자라남 — 2x + 3 = 11 → 2x = 11 − 3 → 2x = 8 → x = 4 */
  P.L01 = { L: 7.4, init(st) {
    st.style.background = '#FBFAF6';
    const box = h(`<div style="position:absolute;left:0;right:0;top:20cqw;height:12cqw;font-size:9cqw;font-weight:800;color:${INK};font-variant-numeric:tabular-nums"></div>`);
    const mk = (s, x, col = INK) => { const e = h(`<span style="position:absolute;left:${x}cqw;top:0;color:${col};white-space:nowrap">${s}</span>`); box.append(e); return e; };
    const a = mk('2x', 22), p3 = mk('+ 3', 36), eq = mk('=', 54), b = mk('11', 62), r8 = mk('8', 62, BLU), ans = mk('x = 4', 36, GRN);
    const hint = h(`<div style="position:absolute;left:0;right:0;top:38cqw;text-align:center;font-size:3.2cqw;font-weight:800;color:${SOFT}"></div>`);
    st.append(box, hint);
    return (t) => {
      const o = 1 - win(t, 6.9, 7.3);
      [a, p3, eq, b].forEach((e, i) => { const k = eo(win(t, 0.2 + i * 0.35, 0.6 + i * 0.35)); e.style.opacity = k * o; e.style.transform = `translateY(${(1 - k) * 3}cqw)`; });
      // 이항: +3 이 = 를 넘어 오른쪽 끝으로, 넘는 순간 −3 으로
      const m = eio(win(t, 2.2, 3.4)); const x = 36 + m * 40; p3.style.left = x + 'cqw'; p3.textContent = m > 0.5 ? '− 3' : '+ 3'; p3.style.color = m > 0.5 ? RED : INK;
      p3.style.transform = `translateY(${-Math.sin(m * Math.PI) * 11}cqw)`;
      const merge = win(t, 4.0, 4.6); b.style.opacity = (1 - merge) * o; p3.style.opacity = (t < 4 ? 1 : 1 - merge) * o * (t > 0.9 ? 1 : 0);
      if (t < 0.9) p3.style.opacity = eo(win(t, 0.55, 0.95)) * o;
      r8.style.opacity = merge * (1 - win(t, 5.2, 5.6)) * o;
      const fin = win(t, 5.2, 5.6); a.style.opacity = (t > 5.2 ? 1 - fin : a.style.opacity) ; eq.style.opacity = t > 5.2 ? (1 - fin) * o : eq.style.opacity;
      ans.style.opacity = fin * o; ans.style.transform = `scale(${0.8 + 0.2 * ebk(win(t, 5.2, 5.8))})`;
      hint.textContent = t < 2.1 ? '식이 한 항씩 나타나요' : t < 4.0 ? '+3 이 = 를 건너가면 −3' : t < 5.2 ? '11 − 3 = 8' : '양쪽을 2로 나누면';
      hint.style.opacity = o;
    };
  } };

  /* L02 그래프 그려지기 — y = 0.5x² 비슷한 곡선이 펜처럼 자라고 점에 이름 */
  P.L02 = { L: 6, init(st) {
    st.style.background = '#FBFAF6';
    const X = (x) => 14 + x * 8, Y = (y) => 48 - y * 4;
    const f = (x) => 0.12 * (x - 5) * (x - 5) + 1.2;
    let d = ''; for (let i = 0; i <= 100; i++) { const x = i / 10; d += (i ? 'L' : 'M') + X(x).toFixed(2) + ' ' + Y(f(x)).toFixed(2); }
    const grid = Array.from({ length: 11 }, (_, i) => `<line x1="${X(i)}" y1="${Y(0)}" x2="${X(i)}" y2="${Y(10)}" stroke="#ECE6D8" stroke-width=".3"/>`).join('') + Array.from({ length: 11 }, (_, i) => `<line x1="${X(0)}" y1="${Y(i)}" x2="${X(10)}" y2="${Y(i)}" stroke="#ECE6D8" stroke-width=".3"/>`).join('');
    const svg = h(`<svg viewBox="0 0 100 56.25" class="fill" style="width:100%;height:100%">${grid}
      <line x1="${X(0)}" y1="${Y(0)}" x2="${X(10.4)}" y2="${Y(0)}" stroke="${INK}" stroke-width=".6"/><line x1="${X(0)}" y1="${Y(0)}" x2="${X(0)}" y2="${Y(10.2)}" stroke="${INK}" stroke-width=".6"/>
      <text x="${X(10.4)}" y="${Y(0) + 3.4}" font-size="2.6" font-weight="800" fill="${INK}">x</text><text x="${X(0) - 3}" y="${Y(10)}" font-size="2.6" font-weight="800" fill="${INK}">y</text>
      <path class="cv" d="${d}" fill="none" stroke="${BLU}" stroke-width="1" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
      <circle class="pen" r="1.1" fill="${RED}"/>
      <g class="pt" opacity="0"><circle cx="${X(5)}" cy="${Y(f(5))}" r="1.1" fill="${GRN}"/><text x="${X(5) - 6}" y="${Y(f(5)) + 5}" font-size="2.8" font-weight="900" fill="${GRN}">가장 낮은 점 (5, 1.2)</text></g>
      <text x="6" y="6" font-size="3.4" font-weight="900" fill="${INK}">이차함수 그래프 · 예시</text></svg>`);
    st.append(svg); const cv = svg.querySelector('.cv'), pen = svg.querySelector('.pen'), pt = svg.querySelector('.pt');
    return (t) => {
      const p = eio(win(t, 0.5, 3.8)); cv.setAttribute('stroke-dashoffset', String(1 - p));
      const x = p * 10; pen.setAttribute('cx', X(x)); pen.setAttribute('cy', Y(f(x))); pen.setAttribute('opacity', p > 0 && p < 1 ? 1 : 0);
      pt.setAttribute('opacity', String(eo(win(t, 2.3, 2.7)))); svg.style.opacity = 1 - win(t, 5.5, 5.95);
    };
  } };

  /* L03 비율 막대 — 막대가 5칸으로 나뉘고 3칸 채움 → 3/5 = 60% */
  P.L03 = { L: 5, init(st) {
    st.style.background = '#FBFAF6';
    const bar = h(`<div style="position:absolute;left:12cqw;right:12cqw;top:18cqw;height:12cqw;border:.6cqw solid ${INK};border-radius:1cqw;overflow:hidden;display:flex"></div>`);
    const cells = Array.from({ length: 5 }, (_, i) => { const e = h(`<div style="flex:1;position:relative;border-left:${i ? '.5cqw' : '0'} solid ${INK};background:transparent"><div class="f" style="position:absolute;inset:0;background:${YEL};transform-origin:0 50%;transform:scaleX(0)"></div></div>`); bar.append(e); return e; });
    const lab = h(`<div style="position:absolute;left:0;right:0;top:35cqw;text-align:center;font-size:7cqw;font-weight:900;color:${INK};font-variant-numeric:tabular-nums"></div>`);
    const tt = h(`<div style="position:absolute;left:12cqw;top:9cqw;font-size:3.4cqw;font-weight:900;color:${INK}">반 학생 5명 중 3명이 «예»</div>`);
    st.append(tt, bar, lab);
    return (t) => {
      const o = 1 - win(t, 4.6, 4.95);
      cells.forEach((c, i) => { c.style.borderLeftColor = `rgba(26,26,26,${win(t, 0.6 + i * 0.1, 0.9 + i * 0.1)})`; if (i < 3) c.querySelector('.f').style.transform = `scaleX(${eo(win(t, 1.4 + i * 0.35, 1.8 + i * 0.35))})`; });
      const k = win(t, 1.4, 2.85); lab.textContent = t < 1.3 ? '' : `${Math.min(3, Math.floor(k * 3 + 0.0001) + (k > 0.99 ? 0 : 0))}/5`;
      const n = t < 1.4 ? 0 : t < 1.8 ? 1 : t < 2.15 ? 2 : 3; lab.textContent = t < 1.3 ? '' : t < 3.1 ? `${n}/5` : `3/5 = ${Math.round(60 * eo(win(t, 3.1, 3.7)))}%`;
      [bar, lab, tt].forEach((e) => e.style.opacity = o); tt.style.opacity = eo(win(t, 0.1, 0.5)) * o;
    };
  } };

  /* L04 동전 100번 — 앞·뒤 막대가 쌓이며 반반에 가까워짐 */
  P.L04 = { L: 6, init(st) {
    st.style.background = '#FBFAF6';
    const toss = Array.from({ length: 100 }, (_, i) => hash(i + 7) < 0.5);   // 정해진 결과(같은 순서)
    const cum = []; let a = 0; toss.forEach((v) => { a += v ? 1 : 0; cum.push(a); });
    const ttl = h(`<div style="position:absolute;left:6cqw;top:4cqw;font-size:3.6cqw;font-weight:900;color:${INK}">동전을 100번 던지면? <span style="font-size:2.5cqw;color:${SOFT}">예시 결과</span></div>`);
    const cnt = h(`<div style="position:absolute;right:6cqw;top:4cqw;font-size:3.6cqw;font-weight:900;color:${SOFT};font-variant-numeric:tabular-nums"></div>`);
    const mkBar = (x, col, name) => { const e = h(`<div style="position:absolute;left:${x}cqw;bottom:9cqw;width:18cqw;height:0;background:${col};border-radius:1cqw 1cqw 0 0"></div>`); const l = h(`<div style="position:absolute;left:${x}cqw;width:18cqw;bottom:3cqw;text-align:center;font-size:3.4cqw;font-weight:900;color:${INK}">${name}</div>`); const v = h(`<div style="position:absolute;left:${x}cqw;width:18cqw;text-align:center;font-size:3.6cqw;font-weight:900;color:${INK};font-variant-numeric:tabular-nums"></div>`); st.append(e, l, v); return [e, v]; };
    const half = h(`<div style="position:absolute;left:20cqw;right:20cqw;border-top:.4cqw dashed ${RED}"><span style="position:absolute;right:0;top:-3.6cqw;font-size:2.6cqw;font-weight:800;color:${RED}">50번</span></div>`);
    st.append(ttl, cnt, half);
    const [b1, v1] = mkBar(26, BLU, '앞'), [b2, v2] = mkBar(56, '#F28C38', '뒤');
    const MAX = 60, HMAX = 34;   // 막대 최대 높이(cqw)
    return (t) => {
      const n = Math.round(100 * eio(win(t, 0.6, 3.6))); const f = n ? cum[n - 1] : 0, b = n - f;
      const H1 = f / MAX * HMAX, H2 = b / MAX * HMAX; b1.style.height = H1 + 'cqw'; b2.style.height = H2 + 'cqw';
      v1.style.bottom = (9 + H1 + 0.8) + 'cqw'; v2.style.bottom = (9 + H2 + 0.8) + 'cqw'; v1.textContent = f; v2.textContent = b;
      cnt.textContent = `${n} / 100번`; half.style.bottom = (9 + 50 / MAX * HMAX) + 'cqw'; half.style.opacity = win(t, 3.7, 4.1);
      st.style.opacity = 1 - win(t, 5.5, 5.95);
    };
  } };

  /* L05 칠판 손글씨 — 분필 글씨가 한 글자씩(글자 안은 위→아래·왼→오른 순) */
  P.L05 = { L: 5.4, init(st) {
    st.style.background = '#2F4A3A';
    const S = '생각부터 정리하기';
    const line = h(`<div style="position:absolute;left:0;right:0;top:20cqw;text-align:center;font-size:8.4cqw;font-weight:700;letter-spacing:.04em;color:#F3F1E6;font-family:${FONT}"></div>`);
    const chars = [...S].map((ch) => { const e = h(`<span style="display:inline-block;position:relative;filter:url(#chalk)">${ch === ' ' ? '&nbsp;' : ch}</span>`); line.append(e); return e; });
    const defs = h(`<svg width="0" height="0" style="position:absolute"><filter id="chalk"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -2.2 1.5" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter></svg>`);
    const tray = h(`<div style="position:absolute;left:0;right:0;bottom:0;height:5cqw;background:#7A5A3A"></div>`);
    const stick = h(`<div style="position:absolute;width:4cqw;height:1.2cqw;background:#fff;border-radius:.4cqw;transform:rotate(-30deg)"></div>`);
    st.append(defs, line, tray, stick);
    const T0 = 0.4, PER = 0.42;
    return (t) => {
      chars.forEach((e, i) => { const p = clamp((t - T0 - i * PER) / PER);
        e.style.clipPath = p >= 1 ? 'none' : `polygon(0 0, ${p * 130}% 0, ${p * 130 - 30}% 100%, 0 100%)`; e.style.opacity = p > 0 ? 1 : 0; });
      const i = Math.min(chars.length - 1, Math.max(0, Math.floor((t - T0) / PER))), e = chars[i], r = e.getBoundingClientRect(), sr = st.getBoundingClientRect();
      const p = clamp((t - T0 - i * PER) / PER); stick.style.left = (r.left - sr.left + r.width * p) + 'px'; stick.style.top = (r.top - sr.top + r.height * (0.3 + 0.5 * Math.abs(Math.sin(p * 6)))) + 'px';
      stick.style.opacity = t > T0 && t < T0 + chars.length * PER ? 1 : 0;
      line.style.opacity = 1 - win(t, 5.0, 5.35);
    };
  } };

  /* ================= ✨ 질감·글자 ================= */
  // 한글 조합: 초성·중성·종성 → 글자
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
  const steps = (s) => { const out = []; let done = ''; for (const ch of s) { const c = ch.charCodeAt(0) - 0xAC00; if (c < 0 || c > 11171) { done += ch; out.push(done); continue; }
    const ci = Math.floor(c / 588), vi = Math.floor((c % 588) / 28), ti = c % 28; out.push(done + CHO[ci]); out.push(done + String.fromCharCode(0xAC00 + ci * 588 + vi * 28)); if (ti) out.push(done + ch); done += ch; } return out; };

  /* B21 한글 타자 치기 */
  P.B21 = { L: 4.6, init(st) {
    st.style.background = '#111827';
    const S = steps('오늘도 수고했어요'); const line = h(`<div style="position:absolute;left:8cqw;top:22cqw;font-size:7.4cqw;font-weight:800;color:#F9FAFB;white-space:nowrap"><span class="t"></span><span class="cur" style="display:inline-block;width:.6cqw;height:7cqw;margin-left:.6cqw;vertical-align:-1cqw;background:#60A5FA"></span></div>`);
    st.append(line); const tx = line.querySelector('.t'), cur = line.querySelector('.cur');
    return (t) => { const n = Math.floor(clamp((t - 0.4) / 2.8) * S.length); tx.textContent = n ? S[Math.min(S.length, n) - 1] : '';
      cur.style.opacity = (t > 0.4 && t < 3.2) || Math.floor(t * 2.4) % 2 === 0 ? 1 : 0; line.style.opacity = 1 - win(t, 4.2, 4.55); };
  } };

  /* B22 글자 바뀜 — «문제» → «해결» 조각이 섞이며 */
  P.B22 = { L: 3.6, init(st) {
    st.style.background = PAPER;
    const POOL = '가나다라마바사아자차카타파하문제해결빛길꿈힘';
    const A = '문제가 생기면', B = '해결부터 찾기';
    const el = h(`<div style="position:absolute;left:0;right:0;top:20cqw;text-align:center;font-size:8cqw;font-weight:900;color:${INK};font-variant-numeric:tabular-nums"></div>`);
    const tag = h(`<div style="position:absolute;left:0;right:0;top:34cqw;text-align:center;font-size:3cqw;font-weight:800;color:${SOFT}">전 → 후 를 한 자리에서</div>`);
    st.append(el, tag);
    return (t) => { const p = win(t, 1.0, 2.2); const out = [...A].map((ch, i) => { const s = clamp(p * 1.6 - i * 0.09); if (ch === ' ' || B[i] === ' ') return s > 0.5 ? B[i] : ch;
        if (s <= 0) return ch; if (s >= 1) return B[i]; return POOL[Math.floor(hash(i * 13 + Math.floor(t * 18)) * POOL.length)]; }).join('');
      el.innerHTML = [...out].map((c, i) => `<span style="color:${p > 0 && out[i] === B[i] && p * 1.6 - i * 0.09 >= 1 ? RED : INK}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
      el.style.opacity = 1 - win(t, 3.2, 3.55); tag.style.opacity = el.style.opacity; };
  } };

  /* B23 주행거리계 — 자리마다 바퀴, 오른쪽 자리가 가장 빨리 */
  P.B23 = { L: 4, init(st) {
    st.style.background = '#1F2937';
    const N = 6, TARGET = 128450;
    const row = h(`<div style="position:absolute;left:50%;top:15cqw;transform:translateX(-50%);display:flex;gap:1cqw"></div>`);
    const col = Array.from({ length: N }, () => { const w = h(`<div style="width:10cqw;height:15cqw;overflow:hidden;background:#F9FAFB;border-radius:1.2cqw;box-shadow:inset 0 1.2cqw 1.6cqw rgba(0,0,0,.35),inset 0 -1.2cqw 1.6cqw rgba(0,0,0,.35)"><div class="s" style="font-size:11cqw;font-weight:900;line-height:15cqw;text-align:center;color:${INK};font-variant-numeric:tabular-nums">${Array.from({ length: 11 }, (_, k) => `<div>${k % 10}</div>`).join('')}</div></div>`); row.append(w); return w.querySelector('.s'); });
    const lab = h(`<div style="position:absolute;left:0;right:0;top:34cqw;text-align:center;font-size:3.4cqw;font-weight:800;color:#E5E7EB">누적 이용 고객(예시) · 명</div>`);
    st.append(row, lab);
    return (t) => { const v = TARGET * eo(win(t, 0.3, 3.0));
      col.forEach((s, i) => { const place = Math.pow(10, N - 1 - i); const d = (v / place) % 10;   // 오른쪽 자리는 연속 회전
        const shown = i === N - 1 ? d : Math.floor(d) + clamp((v % place) / place * 10 - 9);   // 왼쪽 자리는 아래 자리가 9→0 넘을 때만 굴러감
        s.style.transform = `translateY(${-shown * 15}cqw)`; });
      row.style.opacity = 1 - win(t, 3.6, 3.95); lab.style.opacity = row.style.opacity; };
  } };

  /* B24 시간 늘이기·줄이기 — 공이 가운데에서만 느려짐(아래 빠르기 막대) */
  P.B24 = { L: 4, init(st) {
    const get = canvasOf(st);
    const speed = (t) => 1 - 0.8 * Math.exp(-Math.pow((t - 1.9) / 0.45, 2));    // 1배 → 0.2배 → 1배
    const pos = []; let x = 0; for (let i = 0; i <= 400; i++) { pos.push(x); x += speed(i / 100) / 100; }
    const total = pos[400];
    return (t) => { const [c, w, hh] = get(); const k = w / 960; c.setTransform(k, 0, 0, k, 0, 0);
      c.fillStyle = '#0F172A'; c.fillRect(0, 0, 960, 540);
      const p = pos[Math.min(400, Math.max(0, Math.round(t * 100)))] / total, bx = 80 + p * 800, s = speed(t);
      for (let j = 1; j < 8; j++) { const q = pos[Math.max(0, Math.round((t - j * 0.04) * 100))] / total; c.fillStyle = `rgba(250,204,21,${0.12 * (8 - j) / 8})`; c.beginPath(); c.arc(80 + q * 800, 220, 40, 0, 7); c.fill(); }
      c.fillStyle = '#FACC15'; c.beginPath(); c.arc(bx, 220, 40, 0, 7); c.fill();
      c.strokeStyle = '#334155'; c.lineWidth = 4; c.beginPath(); c.moveTo(80, 440); c.lineTo(880, 440); c.stroke();
      c.strokeStyle = '#60A5FA'; c.lineWidth = 6; c.beginPath(); for (let i = 0; i <= 100; i++) { const tt = i / 25, X = 80 + i * 8, Y = 440 - speed(tt) * 120; i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke();
      c.fillStyle = '#F43F5E'; c.beginPath(); c.arc(80 + t * 200, 440 - s * 120, 10, 0, 7); c.fill();
      c.fillStyle = '#E2E8F0'; c.font = `900 44px ${FONT}`; c.fillText(`${s.toFixed(2)}배`, 80, 90); c.font = `700 26px ${FONT}`; c.fillStyle = '#94A3B8'; c.fillText('빠르기 — 중요한 순간만 느리게', 80, 300 + 210);
      c.setTransform(1, 0, 0, 1, 0, 0); };
  } };

  /* B25 접힘 넘김 — 3단 전단이 착착 펼쳐짐 */
  P.B25 = { L: 3.6, init(st) {
    st.style.background = '#E7E2D8'; st.style.perspective = '120cqw';
    const pane = (bg, txt) => `<div style="position:absolute;inset:0;background:${bg};display:flex;align-items:center;justify-content:center;font-size:4cqw;font-weight:900;color:${INK};backface-visibility:hidden;border:.3cqw solid rgba(0,0,0,.12)">${txt}</div>`;
    const wrap = h(`<div style="position:absolute;left:50%;top:7cqw;width:24cqw;height:40cqw;margin-left:-12cqw;transform-style:preserve-3d"></div>`);
    const mid = h(`<div style="position:absolute;inset:0">${pane('#FFF8EC', '오늘의<br>메뉴')}</div>`);
    const L = h(`<div style="position:absolute;inset:0;transform-origin:0 50%;transform-style:preserve-3d">${pane('#FDE7C7', '떡볶이<br>4,000')}</div>`);
    const R = h(`<div style="position:absolute;inset:0;transform-origin:100% 50%;transform-style:preserve-3d">${pane('#FCD9A8', '김밥<br>3,500')}</div>`);
    wrap.append(mid, L, R); const lab = chip('접힌 전단이 착착 펼쳐지며 다음 장면'); st.append(wrap, lab);
    return (t) => { const a = eio(win(t, 0.4, 1.3)), b = eio(win(t, 1.1, 2.0));
      L.style.transform = `translateX(-100%) rotateY(${(1 - a) * 178}deg)`; L.style.transformOrigin = '100% 50%';
      R.style.transform = `translateX(100%) rotateY(${-(1 - b) * 178}deg)`; R.style.transformOrigin = '0 50%';
      L.style.zIndex = a > 0.5 ? 1 : 3; R.style.zIndex = b > 0.5 ? 1 : 2; lab.style.opacity = 1 - win(t, 3.1, 3.45); };
  } };

  /* B26 종이·캔버스 질감 — 반은 매끈, 반은 종이 결 */
  P.B26 = { L: 4, init(st) {
    st.style.background = '#F7F3EA';
    const title = (x, tex) => h(`<div style="position:absolute;left:${x}%;top:0;width:50%;height:100%;overflow:hidden;background:${tex ? '#F3ECDD' : '#F7F7F7'}"><div style="position:absolute;left:0;right:0;top:16cqw;text-align:center;font-size:6cqw;font-weight:900;color:#B5523B">우리 동네<br>빵집</div>${tex ? `<svg class="fill" style="width:100%;height:100%;mix-blend-mode:multiply;opacity:.55"><filter id="papr"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="8"/><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .48  0 0 0 0 .38  0 0 0 .6 0"/></filter><rect width="100%" height="100%" filter="url(#papr)"/></svg>` : ''}<div style="position:absolute;left:0;right:0;bottom:3cqw;text-align:center;font-size:2.8cqw;font-weight:800;color:${SOFT}">${tex ? '✓ 종이 결을 옅게' : '✕ 매끈한 화면'}</div></div>`);
    const a = title(0, false), b = title(50, true); st.append(a, b);
    return (t) => { const p = eo(win(t, 0.3, 1.3)); b.style.clipPath = `inset(0 0 0 ${(1 - p) * 100}%)`; b.querySelector('svg').style.transform = `translate(${Math.floor(t * 8) % 2}px,0)`; };
  } };

  /* B27 입체 글자 돌리기 — 두께 있는 글자가 반 바퀴 돌아 정면에서 멈춤 */
  P.B27 = { L: 3.4, init(st) {
    st.style.background = 'radial-gradient(circle at 50% 40%,#2B3A67,#0E1424)'; st.style.perspective = '90cqw';
    const D = 14, word = 'OPEN';
    const g = h(`<div style="position:absolute;left:50%;top:50%;transform-style:preserve-3d"></div>`);
    for (let i = D; i >= 0; i--) g.append(h(`<div style="position:absolute;left:0;top:0;transform:translate(-50%,-50%) translateZ(${-i * 0.35}cqw);font-size:16cqw;font-weight:900;letter-spacing:.04em;color:${i ? `hsl(40,90%,${30 + (D - i) * 1.4}%)` : '#FFE08A'};white-space:nowrap">${word}</div>`));
    st.append(g);
    return (t) => { const p = eio(win(t, 0.3, 1.9)); g.style.transform = `rotateY(${(1 - p) * -180}deg) rotateX(${(1 - p) * 12}deg) scale(${0.8 + 0.2 * p})`; g.style.opacity = 1 - win(t, 3.0, 3.35); };
  } };

  /* B28 물결·연기 질감 — 끝없이 흐르는 무늬 위 글자 */
  P.B28 = { L: 6, init(st) {
    const get = canvasOf(st); const tt = h(`<div style="position:absolute;left:0;right:0;top:21cqw;text-align:center;font-size:6.4cqw;font-weight:900;color:#fff;text-shadow:0 .4cqw 1.6cqw rgba(0,0,0,.35)">조용한 밤의 음악</div>`); st.append(tt);
    return (t) => { const [c, w, hh] = get(); const k = w / 960; c.setTransform(k, 0, 0, k, 0, 0); const HH = hh / k;
      const g = c.createLinearGradient(0, 0, 960, HH); g.addColorStop(0, '#1E3A8A'); g.addColorStop(1, '#6D28D9'); c.fillStyle = g; c.fillRect(0, 0, 960, HH);
      for (let j = 0; j < 14; j++) { c.beginPath(); for (let x = 0; x <= 960; x += 12) { const y = 40 + j * 36 + Math.sin(x / 140 + t * 0.9 + j * 0.7) * 18 + Math.sin(x / 61 - t * 1.3 + j) * 7; x ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.strokeStyle = `rgba(255,255,255,${0.05 + 0.05 * Math.sin(j + t)})`; c.lineWidth = 10 + 6 * Math.sin(j * 1.7); c.stroke(); }
      c.setTransform(1, 0, 0, 1, 0, 0); };
  } };

  /* B29 나뭇결 판화 — 그림이 굵은 결 판화로 바뀜 */
  P.B29 = { L: 4, init(st) {
    const get = canvasOf(st);
    const lum = (x, y) => { const sun = Math.exp(-((x - 700) ** 2 + (y - 150) ** 2) / 9000); const m1 = y > 330 - 90 * Math.exp(-((x - 300) ** 2) / 40000) ? 0.25 : 0; const m2 = y > 400 - 60 * Math.exp(-((x - 650) ** 2) / 30000) ? 0.2 : 0; const house = x > 160 && x < 300 && y > 360 ? 0.5 : 0;
      return clamp(0.85 - y / 900 + sun * 0.6 - m1 - m2 - house); };
    return (t) => { const [c, w, hh] = get(); const k = w / 960; c.setTransform(k, 0, 0, k, 0, 0);
      const p = eio(win(t, 0.6, 2.2));
      c.fillStyle = '#F2E6CF'; c.fillRect(0, 0, 960, 540);
      for (let y = 0; y < 540; y += 12) for (let x = 0; x < 960; x += 8) { const L = lum(x, y);
        c.fillStyle = `rgba(${Math.round(60 + L * 180)},${Math.round(80 + L * 150)},${Math.round(110 + L * 110)},${1 - p})`; c.fillRect(x, y, 8, 12);
        const th = (1 - L) * 11 * p; if (th > 0.3) { c.fillStyle = '#2A1E14'; c.fillRect(x, y + 6 - th / 2 + Math.sin(x / 40 + y / 25) * 1.5, 8, th); } }
      c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(24, 24, 300, 46); c.fillStyle = '#fff'; c.font = `800 26px ${FONT}`; c.fillText(p < 0.5 ? '그림 그대로' : '나무판에 새긴 결', 40, 56);
      c.setTransform(1, 0, 0, 1, 0, 0); };
  } };

  /* B30 점 격자 숫자 — 전광판처럼 «2026» → «OPEN» */
  P.B30 = { L: 4.4, init(st) {
    const get = canvasOf(st); const COLS = 48, ROWS = 16;
    const mask = (txt) => { const o = document.createElement('canvas'); o.width = COLS; o.height = ROWS; const c = o.getContext('2d'); c.fillStyle = '#fff'; c.font = `900 15px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, COLS / 2, ROWS / 2 + 1);
      const d = c.getImageData(0, 0, COLS, ROWS).data; return Array.from({ length: COLS * ROWS }, (_, i) => d[i * 4] > 110); };
    let A = null, B = null;
    return (t) => { if (!A) { A = mask('2026'); B = mask('OPEN'); }
      const [c, w, hh] = get(); const k = w / 960; c.setTransform(k, 0, 0, k, 0, 0);
      c.fillStyle = '#0B0B0F'; c.fillRect(0, 0, 960, 540); const cs = 18, ox = (960 - COLS * cs) / 2, oy = (540 - ROWS * cs) / 2;
      for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) { const i = r * COLS + q, d = hash(i) * 0.5;
        const onA = A[i] && t > 0.3 + d && t < 2.0 + d * 0.4, onB = B[i] && t > 2.3 + (q / COLS) * 0.6;
        c.fillStyle = onA ? '#FF5A3C' : onB ? '#FFC93C' : '#22222A'; c.beginPath(); c.arc(ox + q * cs + cs / 2, oy + r * cs + cs / 2, cs * 0.38, 0, 7); c.fill(); }
      c.setTransform(1, 0, 0, 1, 0, 0); };
  } };

  /* B31 장시간 노출 흐름 — 빛이 긴 꼬리를 남기며 */
  P.B31 = { L: 5, init(st) {
    const get = canvasOf(st);
    const path = (u, j) => [u * 1200 - 120, 300 + j * 34 - Math.sin(u * 2.4 + j) * 50 - u * 60];
    return (t) => { const [c, w, hh] = get(); const k = w / 960; c.setTransform(k, 0, 0, k, 0, 0);
      c.fillStyle = '#05070F'; c.fillRect(0, 0, 960, 540);
      c.fillStyle = '#121a33'; for (let i = 0; i < 9; i++) c.fillRect(i * 110 + 10, 120 + hash(i) * 80, 80, 300);
      c.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 6; j++) { const col = j < 3 ? [255, 70, 70] : [255, 240, 200]; const sp = 0.32 + hash(j + 3) * 0.12;
        for (let m = 0; m < 3; m++) { const u0 = ((t * sp + m / 3 + hash(j) ) % 1);
          c.beginPath(); for (let s = 0; s <= 30; s++) { const u = u0 - s * 0.012; const [x, y] = path(u, j); s ? c.lineTo(x, y) : c.moveTo(x, y); }
          const [hx, hy] = path(u0, j), [tx, ty] = path(u0 - 0.36, j); const g = c.createLinearGradient(hx, hy, tx, ty); g.addColorStop(0, `rgba(${col},0.95)`); g.addColorStop(1, `rgba(${col},0)`);
          c.strokeStyle = g; c.lineWidth = 6; c.lineCap = 'round'; c.stroke(); } }
      c.globalCompositeOperation = 'source-over'; c.fillStyle = '#fff'; c.font = `900 50px ${FONT}`; c.fillText('밤에도 달립니다', 60, 100);
      c.setTransform(1, 0, 0, 1, 0, 0); };
  } };

  /* B32 글꼴 윤곽 흔들기 — 0.12초마다 결이 바뀌는 손그림 테두리 */
  P.B32 = { L: 3, init(st) {
    st.style.background = '#FFF7D6';
    const svg = h(`<svg viewBox="0 0 100 56.25" class="fill" style="width:100%;height:100%"><filter id="boil" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence class="tb" type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="1"/><feDisplacementMap in="SourceGraphic" scale="1.2"/></filter>
      <g filter="url(#boil)"><text x="50" y="33" text-anchor="middle" font-size="15" font-weight="900" fill="#FFB020" stroke="${INK}" stroke-width="1" paint-order="stroke" font-family="${FONT.replace(/"/g, '')}">두근두근</text></g>
      <text x="50" y="48" text-anchor="middle" font-size="2.8" font-weight="800" fill="${SOFT}">테두리가 손으로 그린 듯 살짝살짝</text></svg>`);
    st.append(svg); const tb = svg.querySelector('.tb');
    return (t) => { tb.setAttribute('seed', String(1 + (Math.floor(t / 0.12) % 6))); };
  } };

  /* B33 글자 터널 — 둘러싼 글자 벽 안으로 빨려 들어감 → 제목 */
  P.B33 = { L: 4, init(st) {
    st.style.background = '#000'; st.style.perspective = '40cqw';
    const W = ['AI', '자동화', '보고서', '광고', '교육', '드라마', '코드', '애니'];
    const tun = h(`<div style="position:absolute;left:50%;top:50%;transform-style:preserve-3d"></div>`);
    const R = 22, RINGS = 9, PER = 10;
    for (let r = 0; r < RINGS; r++) for (let i = 0; i < PER; i++) { const a = i / PER * 360 + r * 18;
      tun.append(h(`<div style="position:absolute;left:0;top:0;transform:translate(-50%,-50%) rotateZ(${a}deg) translateY(${-R}cqw) translateZ(${-r * 16}cqw) rotateX(90deg);font-size:3.6cqw;font-weight:900;color:hsl(${200 + r * 12},90%,${70 - r * 4}%);white-space:nowrap">${W[(r + i) % W.length]}</div>`)); }
    const title = h(`<div style="position:absolute;left:0;right:0;top:20cqw;text-align:center;font-size:9cqw;font-weight:900;color:#fff">코드 애니</div>`);
    st.append(tun, title);
    return (t) => { const p = eio(win(t, 0.2, 2.8)); tun.style.transform = `translateZ(${p * 140}cqw) rotateZ(${p * 40}deg)`; tun.style.opacity = 1 - win(t, 2.5, 3.0);
      const q = ebk(win(t, 2.6, 3.2)); title.style.opacity = clamp(q * 2) * (1 - win(t, 3.65, 3.95)); title.style.transform = `scale(${0.4 + 0.6 * q})`; };
  } };
}
