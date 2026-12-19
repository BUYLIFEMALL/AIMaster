// © BUYLIFE. 글자·질감 카드 장면 B22 B24~B33 (AIMaster 자체 그림). 좌표는 가로 160 × 세로 90.
import { kit } from './scene-kit.js';
export function register(P, H) {
  const { clamp, eo, eio, ebk, win } = H;
  const { board, op, tf, T, MID, rise, uid, pop } = kit(H);
  const lerp = (a, b, p) => a + (b - a) * p, TAU = Math.PI * 2;

  /* B22 글자 바뀜 — 글자가 섞이는 동안 엉킨 실이 풀려 실타래가 된다 */
  P.B22 = { L: 3.6, init(st) {
    const A = [...'엉킨 실'], Z = [...'감은 실'], J = [...'강밤온길곰달은솔별'], N = 160;
    const b = board(st, '#FBEFE3', `<g class="all"><rect y="70" width="160" height="20" fill="#E7C9A6"/><ellipse class="sh" cx="38" cy="71" rx="26" ry="3.4" fill="#C9A27B"/><path class="yn" fill="none" stroke="#D6336C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      ${A.map((_, i) => `<text class="c" x="${[80, 100, 114, 130][i]}" y="50" font-size="22" font-weight="900" ${MID}></text>`).join('')}<g class="ba">${T(105, 25, 6, '이랬던 것이', '#8A5A33', 900, MID)}</g><g class="bz">${T(105, 25, 6, '이렇게 바뀌어요', '#0F766E', 900, MID)}</g><rect class="bar" x="70" y="58" height="2.4" rx="1.2" width="0" fill="#0F766E"/></g>`);
    const c = b.all('.c'), pts = Array.from({ length: N }, (_, i) => { const u = i / (N - 1), a = u * TAU; return { m: [38 + Math.sin(a * 7 + 1) * 17 + Math.sin(a * 13) * 9, 49 + Math.cos(a * 5 + 2) * 12 + Math.sin(a * 11 + 1) * 8], b: (() => { const k = i % 40 / 39, q = Math.floor(i / 40), r = 17, th = q * Math.PI / 4 + 0.3, x = Math.cos(k * TAU * 2.5) * r, y = Math.sin(k * TAU * 2.5) * r * (0.35 + k * 0.6); return [38 + x * Math.cos(th) - y * Math.sin(th), 52 + x * Math.sin(th) + y * Math.cos(th)]; })() }; });
    return (t) => {
      op(b.q('.all'), win(t, 0, 0.25) * (1 - win(t, 3.2, 3.58))); c.forEach((e, i) => { const on = 1 + i * 0.22, off = on + 0.5; e.textContent = t < on ? A[i] : t < off ? (A[i] === ' ' ? ' ' : J[(Math.floor(t * 18) + i * 3) % J.length]) : Z[i]; e.setAttribute('fill', t < on ? '#5B3A2E' : t < off ? '#C9A27B' : '#0F766E'); const p = win(t, off, off + 0.2); e.setAttribute('y', 50 - Math.sin(p * Math.PI) * 4); });
      const p = eio(win(t, 1, 2.2)); let s = ''; pts.forEach((q, i) => { const w = (1 - p) * Math.sin(t * 5 + i) * 0.5; s += `${i ? 'L' : 'M'}${(lerp(q.m[0], q.b[0], p) + w).toFixed(1)} ${lerp(q.m[1], q.b[1], p).toFixed(1)}`; }); b.q('.yn').setAttribute('d', s + (p > 0.9 ? 'Q62 70 74 69' : '')); b.q('.sh').setAttribute('rx', lerp(26, 19, p));
      op(b.q('.ba'), 1 - win(t, 1, 1.3)); op(b.q('.bz'), win(t, 1.9, 2.2)); b.q('.bar').setAttribute('width', 70 * p);
    };
  } };

  /* B24 시간 늘이기 — 물풍선이 터지는 순간만 아주 느리게 */
  P.B24 = { L: 4, init(st) {
    const V = (t) => 1 - 0.8 * eio(win(t, 1.1, 1.4)) * (1 - eio(win(t, 2.3, 2.6))), tab = []; let a = 0; for (let i = 0; i <= 400; i++) { tab.push(a); a += V(i / 100) / 100; } const S = (t) => { const i = clamp(t / 4) * 400, k = Math.min(399, Math.floor(i)); return lerp(tab[k], tab[k + 1], i - k); };
    const HIT = S(1.45), b = board(st, '#16213F', `<rect width="160" height="66" fill="#24386B"/><path d="M0 58H160V66H0Z" fill="#3A558F"/><g transform="translate(80 58)"><path d="M-7 0Q0-4 7 0Z" fill="#8B5E3C"/><path d="M-2.6-2L0-17L2.6-2Z" fill="#E2E8F0"/></g><g class="bl"><path d="M0 12C-12 12-13-2-9-8Q0-17 9-8C13-2 12 12 0 12Z" fill="#38BDF8"/><path d="M-2-13L2-13L3-17H-3Z" fill="#0EA5E9"/><path d="M-6-5Q-5-9-1-10" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></g>
      <path class="wt" fill="#7DD3FC"/><g class="dp" fill="#BAE6FD">${Array.from({ length: 22 }, (_, i) => `<ellipse rx="${1.2 + (i % 3) * 0.6}" ry="${1.5 + (i % 3) * 0.7}"/>`).join('')}</g><g class="sk" fill="#0EA5E9">${Array.from({ length: 6 }, () => '<path d="M-3-1Q0-4 3-1L2 2Q0 0-2 2Z"/>').join('')}</g>
      <rect y="66" width="160" height="24" fill="#0F172E"/><path class="cv" fill="none" stroke="#5EEAD4" stroke-width="1.8" stroke-linecap="round"/><circle class="dt" r="2.6" fill="#FFD166"/>${T(8, 73.4, 4.4, '빠르기', '#94A3B8', 900)}<g><rect x="6" y="6" width="36" height="13" rx="6.5" fill="#0F172E"/>${T(24, 15.2, 7, '1.0배', '#FFD166', 900, `${MID} class="vt" style="font-variant-numeric:tabular-nums"`)}</g><g class="sl">${T(154, 15, 7, '천천히', '#5EEAD4', 900, 'text-anchor="end"')}</g>`);
    let d = ''; for (let i = 0; i <= 100; i++) { const t = i / 25; d += `${i ? 'L' : 'M'}${28 + t * 31} ${86 - V(t) * 14}`; } b.q('.cv').setAttribute('d', d); const dp = [...b.q('.dp').children], sk = [...b.q('.sk').children];
    return (t) => {
      const s = S(t), q = Math.max(0, s - HIT), fall = Math.min(1, s / HIT), y = -16 + 47 * fall * fall; op(b.q('.bl'), q > 0 ? 0 : 1); tf(b.q('.bl'), `translate(80 ${y + Math.min(0, 0)}) scale(${1 - fall * 0.06} ${1 + fall * 0.1})`);
      const o = q > 0 ? 1 : 0; op(b.q('.wt'), o * (1 - win(q, 0.3, 0.6))); const r = 12 + q * 40, dy = q * q * 60; let w = ''; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, k = r * (1 + (i % 2 ? 0.28 : -0.12) * Math.min(1, q * 7)); w += `${i ? 'L' : 'M'}${80 + Math.cos(a) * k * 0.9} ${30 + dy + Math.sin(a) * k * 0.8}`; } b.q('.wt').setAttribute('d', w + 'Z');
      dp.forEach((e, i) => { const a = i / 22 * TAU + i, v = 46 + (i * 37) % 60; const yy = 30 + Math.sin(a) * (10 + v * q) + 130 * q * q; op(e, o * (yy > 66 ? 0 : 1)); tf(e, `translate(${80 + Math.cos(a) * (10 + v * q)} ${yy})`); }); sk.forEach((e, i) => { const a = i / 6 * TAU + 0.4; const yy = 30 + Math.sin(a) * (12 + 80 * q) + 90 * q * q; op(e, o * (yy > 64 ? 0 : 1)); tf(e, `translate(${80 + Math.cos(a) * (12 + 80 * q)} ${yy}) rotate(${a * 57 + q * 500})`); });
      const v = V(t); b.q('.dt').setAttribute('cx', 28 + t * 31); b.q('.dt').setAttribute('cy', 86 - v * 14); b.q('.vt').textContent = `${v.toFixed(1)}배`; op(b.q('.sl'), 1 - (v - 0.2) * 3);
    };
  } };

  /* B25 접힘 넘김 — 접은 산책 지도가 펼쳐지며 길이 이어진다 */
  P.B25 = { L: 3.6, init(st) {
    const id = uid('b25'), map = `<rect width="132" height="66" fill="#E8F2D5"/><path d="M0 44Q30 34 60 46T132 36V50Q100 62 60 60T0 58Z" fill="#8FD0EA"/><g fill="#A9D38B"><ellipse cx="20" cy="16" rx="16" ry="10"/><ellipse cx="112" cy="18" rx="16" ry="10"/></g><g stroke="#fff" stroke-width="4" fill="none"><path d="M0 30H132M44 0V66M88 0V66"/></g>${[[14, 14], [26, 17], [106, 16], [118, 19]].map(([x, y]) => `<path d="M${x} ${y - 8}l5 9h-10z" fill="#3B8C52"/><path d="M${x} ${y}v4" stroke="#7C4A21" stroke-width="1.6"/>`).join('')}<path d="M55 12h22v13H55z" fill="#F4A261"/><path d="M52 13L66 4L80 13Z" fill="#D9480F"/><path d="M63 18h6v7h-6z" fill="#7C2D12"/><path class="rt" d="M14 58Q18 34 40 32T66 38T96 32T118 50" fill="none" stroke="#E03131" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="100" stroke-dashoffset="100" pathLength="100"/>`;
    const face = (i) => `<svg width="44" height="66" viewBox="${i * 44} 0 44 66">${map}</svg>`;
    const b = board(st, '#B98455', `<path d="M0 24H160M0 60H160" stroke="#A97446" stroke-width="1"/><g class="all"><rect class="sd" y="14" height="66" rx="1" fill="#5B3314" opacity=".3"/><g class="p1">${face(0)}<rect class="k1" width="44" height="66" fill="#3B2314"/></g><g class="p3">${face(2)}<rect class="k3" width="44" height="66" fill="#3B2314"/></g><g transform="translate(58 12)">${face(1)}<g class="cv"><rect width="44" height="66" fill="#0F766E"/><rect x="3" y="3" width="38" height="60" fill="none" stroke="#A7F3E4" stroke-width="1"/>${T(22, 24, 8.4, '동네', '#fff', 900, MID)}${T(22, 35, 8.4, '산책 길', '#FFE066', 900, MID)}<path transform="translate(22 50)" d="M0 7C-8-2-5-8 0-8S8-2 0 7Z" fill="#E4572E"/><circle cx="22" cy="46.4" r="2" fill="#fff"/></g></g><g class="pn"><path d="M0 0C-7-8-5-14 0-14S7-8 0 0Z" fill="#E03131"/><circle cy="-9" r="2.2" fill="#fff"/></g></g>`);
    const rt = b.all('.rt');
    return (t) => {
      op(b.q('.all'), win(t, 0, 0.2)); const f1 = eio(win(t, 0.4, 1.3)), f3 = eio(win(t, 1.1, 2)), a1 = Math.cos(Math.PI * (1 - f1)), a3 = Math.cos(Math.PI * (1 - f3));
      tf(b.q('.p1'), `translate(58 12) matrix(${Math.abs(a1) < 0.001 ? 0.001 : a1} ${(1 - Math.abs(a1)) * 0.12} 0 1 0 0) translate(-44 0)`); tf(b.q('.p3'), `translate(102 12) matrix(${Math.abs(a3) < 0.001 ? 0.001 : a3} ${-(1 - Math.abs(a3)) * 0.12} 0 1 0 0)`); op(b.q('.p1'), a1 > 0 ? 1 : 0); op(b.q('.p3'), a3 > 0 ? 1 : 0); op(b.q('.k1'), 0.45 * (1 - a1)); op(b.q('.k3'), 0.45 * (1 - a3));
      const L = 58 - 44 * Math.max(0, a1), R = 102 + 44 * Math.max(0, a3); b.q('.sd').setAttribute('x', L + 1.6); b.q('.sd').setAttribute('width', R - L); const cv = eio(win(t, 0.5, 1.2)); op(b.q('.cv'), 1 - cv);
      const p = win(t, 2, 3.1); rt.forEach((e) => { e.setAttribute('stroke-dashoffset', 100 * (1 - p)); op(e, p > 0 ? 1 : 0); }); if (p > 0) { let q = null; try { q = rt[1].getPointAtLength(rt[1].getTotalLength() * p); } catch (e) { q = null; } if (q) tf(b.q('.pn'), `translate(${14 + q.x} ${12 + q.y - Math.abs(Math.sin(p * 14)) * 2})`); } op(b.q('.pn'), p > 0 ? 1 : 0);
    };
  } };

  /* B26 종이 질감 — 같은 그림에 한지 결이 왼쪽에서부터 입혀진다 */
  P.B26 = { L: 4, init(st) {
    const id = uid('b26'), art = `<rect width="160" height="90" fill="#FFF4D6"/><circle cx="80" cy="30" r="18" fill="#F76707"/><path d="M-10 74Q20 40 52 66T112 58T170 70V90H-10Z" fill="#2B8A3E"/><path d="M-10 82Q40 62 90 78T170 76V90H-10Z" fill="#5C940D"/><g fill="none" stroke="#1E293B" stroke-width="1.6" stroke-linecap="round"><path d="M30 24q4-4 7 0q3-4 7 0M112 18q4-4 7 0q3-4 7 0M50 14q3-3 5 0q2-3 5 0"/></g>${T(80, 56, 17, '가을 소풍', '#7C2D12', 900, `${MID} stroke="#FFF4D6" stroke-width="3" paint-order="stroke"`)}`;
    const fib = Array.from({ length: 70 }, (_, i) => { const x = (i * 53) % 164, y = (i * 37) % 92, a = (i * 67) % 180, l = 5 + (i * 11) % 9; return `<path d="M${x} ${y}q${l * 0.5} ${((i % 5) - 2) * 1.2} ${l} 0" transform="rotate(${a} ${x} ${y})" stroke="${i % 3 ? '#FFFDF2' : '#A07845'}" stroke-opacity="${i % 3 ? 0.75 : 0.5}" stroke-width="${0.35 + (i % 3) * 0.2}" fill="none"/>`; }).join('');
    const b = board(st, '#FFF4D6', `<filter id="${id}n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".035 .5" numOctaves="3" seed="8"/><feColorMatrix type="matrix" values="0 0 0 0 .45 0 0 0 0 .3 0 0 0 0 .12 0 0 0 1.1 -.56"/></filter><filter id="${id}e" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="3" result="q"/><feDisplacementMap in="SourceGraphic" in2="q" scale="1.2"/></filter><clipPath id="${id}c"><rect class="cp" width="160" height="90"/></clipPath>
      <g>${art}</g><g clip-path="url(#${id}c)"><g filter="url(#${id}e)">${art}</g><g class="jt"><rect x="-4" y="-4" width="168" height="98" filter="url(#${id}n)"/>${fib}</g></g><g class="ln"><path d="M0 0V90" stroke="#1E293B" stroke-width="1.4"/><circle cy="45" r="5" fill="#1E293B"/><path d="M-1-2.4L-3 0L-1 2.4M1-2.4L3 0L1 2.4" stroke="#fff" stroke-width="1.1" fill="none" stroke-linecap="round"/></g>
      <g class="ta"><rect x="5" y="5" width="32" height="9" rx="4.5" fill="#1E293B"/>${T(21, 11.5, 5, '매끈한 화면', '#fff', 900, MID)}</g><g class="tb"><rect x="123" y="5" width="32" height="9" rx="4.5" fill="#7C2D12"/>${T(139, 11.5, 5, '한지 결', '#fff', 900, MID)}</g>`);
    return (t) => { const x = 160 - 80 * eio(win(t, 0.3, 1.3)) + (t > 1.3 ? Math.sin((t - 1.3) * 1.9) * 26 * win(t, 1.3, 1.8) : 0); b.q('.cp').setAttribute('x', x); tf(b.q('.ln'), `translate(${x} 0)`); const j = Math.floor(t * 6) % 4; tf(b.q('.jt'), `translate(${[0, 0.4, -0.3, 0.2][j]} ${[0, -0.3, 0.3, 0.4][j]})`); op(b.q('.tb'), win(t, 0.8, 1.2)); op(b.q('.ta'), win(t, 0, 0.3)); };
  } };

  /* B27 입체 글자 — 두께 있는 글자가 반 바퀴 돌아 정면에 선다 */
  P.B27 = { L: 3.4, init(st) {
    const id = uid('b27'), N = 14, b = board(st, '#5C0F2B', `<radialGradient id="${id}" cx=".5" cy=".4"><stop offset="0" stop-color="#C2255C"/><stop offset="1" stop-color="#4A0A22"/></radialGradient><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF3BF"/><stop offset=".55" stop-color="#FFD43B"/><stop offset="1" stop-color="#F08C00"/></linearGradient><rect width="160" height="90" fill="url(#${id})"/><g class="ry" fill="#fff" opacity=".07">${Array.from({ length: 12 }, (_, i) => `<path d="M0 0L-9-110H9Z" transform="rotate(${i * 30})"/>`).join('')}</g><ellipse class="sh" cx="80" cy="76" rx="50" ry="5" fill="#2B0513" opacity=".6"/><g class="tx">${Array.from({ length: N }, (_, i) => `<g class="l">${T(0, 12, 38, '첫돌', i === N - 1 ? `url(#${id}g)` : '#A65B00', 900, MID)}</g>`).join('')}</g>
      <g class="cf">${Array.from({ length: 18 }, (_, i) => `<rect x="-1.4" y="-2" width="2.8" height="4" rx=".6" fill="${['#FFE066', '#63E6BE', '#fff', '#74C0FC'][i % 4]}"/>`).join('')}</g>${T(80, 86.4, 5.4, '축하합니다', '#FFE3EC', 900, `${MID} class="un"`)}`);
    const l = b.all('.l'), cf = [...b.q('.cf').children];
    return (t) => {
      const a = Math.PI * (1 - eo(win(t, 0.3, 1.9))), c = Math.cos(a), s = Math.sin(a), o = win(t, 0.1, 0.35) * (1 - win(t, 3, 3.38)), par = b.q('.tx'); op(par, o); const back = c < 0; l.forEach((e, i) => { const k = i - (N - 1) / 2; tf(e, `translate(${80 + k * s * 1.1 + k * 0.1 * (1 - s)} ${44 - k * 0.12}) scale(${Math.abs(c) < 0.02 ? 0.02 : c} 1)`); }); if (par.dataset.b !== String(back)) { par.dataset.b = back; (back ? [...l].reverse() : l).forEach((e) => par.append(e)); }
      b.q('.sh').setAttribute('rx', 14 + 36 * Math.abs(c)); op(b.q('.sh'), o * 0.6); tf(b.q('.ry'), `translate(80 40) rotate(${t * 8})`); op(b.q('.un'), win(t, 1.8, 2.1) * (1 - win(t, 3, 3.38)));
      cf.forEach((e, i) => { const q = Math.max(0, t - 1.85), g = i / 18 * TAU; op(e, q > 0 ? 1 - win(q, 0.9, 1.4) : 0); tf(e, `translate(${80 + Math.cos(g) * (26 + (i * 13) % 34) * eo(q * 1.6)} ${40 + Math.sin(g) * 26 * eo(q * 1.6) + q * q * 16}) rotate(${q * 400 + i * 40})`); });
    };
  } };

  /* B28 물결 — 처음과 끝이 이어지는 밤바다 */
  P.B28 = { L: 6, init(st) {
    const id = uid('b28'), W = [[46, 3.4, 1, '#1D6A8C'], [54, 4, -1, '#16587A'], [63, 4.6, 2, '#0F4666'], [73, 5, -2, '#0A3550']];
    const b = board(st, '#0B2545', `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B1B3B"/><stop offset="1" stop-color="#2F6690"/></linearGradient><rect width="160" height="60" fill="url(#${id})"/>${[[12, 10], [30, 22], [52, 8], [74, 18], [98, 7], [146, 12], [152, 28], [20, 34]].map(([x, y]) => `<circle class="sr" cx="${x}" cy="${y}" r=".9" fill="#fff"/>`).join('')}<circle cx="142" cy="15" r="9" fill="#FFF1B8"/><circle cx="139" cy="12" r="1.8" fill="#F0DC94"/><circle cx="145" cy="18" r="1.5" fill="#F0DC94"/>
      ${W.map(([, , , c], i) => `<path class="w" fill="${c}"/>${i === 1 ? '<g class="bt"><path d="M-12 0H12L8 6H-8Z" fill="#E4572E"/><path d="M0 0V-17" stroke="#F1E3C8" stroke-width="1.2"/><path d="M1-16Q12-10 10-2H1Z" fill="#fff"/><path d="M-1-13Q-9-8-8-2H-1Z" fill="#FFE3B3"/></g>' : ''}${i === 0 ? '<g class="gl" stroke="#FFF1B8" stroke-width="1.4" stroke-linecap="round" opacity=".7"></g>' : ''}`).join('')}<g>${T(82, 34, 11.5, '잠들기 전 파도 소리', '#fff', 900, `${MID} stroke="#0B1B3B" stroke-width="2" stroke-opacity=".45" paint-order="stroke"`)}</g>`);
    const w = b.all('.w'), sr = b.all('.sr'), gl = b.q('.gl'); gl.innerHTML = Array.from({ length: 5 }, () => '<path/>').join(''); const gk = [...gl.children], y = (i, x, u) => W[i][0] + Math.sin(x / 160 * TAU * (2 + i % 2) + u * TAU * W[i][2]) * W[i][1] + Math.sin(x / 160 * TAU * 5 - u * TAU * W[i][2] * 2) * W[i][1] * 0.25;
    return (t) => {
      const u = t / 6; w.forEach((e, i) => { let d = `M0 90`; for (let x = 0; x <= 160; x += 4) d += `L${x} ${y(i, x, u).toFixed(2)}`; e.setAttribute('d', d + 'L160 90Z'); }); sr.forEach((e, i) => op(e, 0.45 + 0.5 * Math.sin(u * TAU * 2 + i * 1.7))); const bx = 20, by = y(1, bx, u), sl = (y(1, bx + 4, u) - y(1, bx - 4, u)) / 8; tf(b.q('.bt'), `translate(${bx} ${by - 3}) rotate(${Math.atan(sl) * 57})`);
      gk.forEach((e, i) => { const x = 142 + Math.sin(u * TAU + i * 2) * 3, hw = 3 + (i * 5) % 6; e.setAttribute('d', `M${x - hw} ${51 + i * 3}H${x + hw}`); });
    };
  } };

  /* B29 나뭇결 판화 — 롤러가 지나간 자리부터 판화로 찍힌다 */
  P.B29 = { L: 4, init(st) {
    const inF = (x, y) => { const a = (x - 74) / 40, c = (y - 45) / 21; return a * a + c * c < 1; }, tail = (x, y) => x > 106 && x < 138 && Math.abs(y - 45) < (x - 102) * 0.62 && Math.abs(y - 45) > (x - 120) * 0.5, fin = (x, y) => y > 16 && y < 30 && x > 62 + (30 - y) * 0.5 && x < 96 - (30 - y) * 0.2;
    const dark = (x, y) => { if (Math.hypot(x - 50, y - 41) < 2.2) return 1; if (Math.hypot(x - 50, y - 41) < 5) return 0; if (inF(x, y)) { if (x < 60) return 0.45 + (y - 30) * 0.008; const sc = Math.sin((x + Math.sin(y * 0.9) * 2) * 0.95) * Math.cos(y * 0.72); return clamp(0.5 + sc * 0.4 + (y - 45) * 0.012); } if (tail(x, y) || fin(x, y)) return 0.82; const wv = Math.sin(x * 0.11 + Math.sin(y * 0.3) * 1.4) ; return y > 70 || y < 12 ? clamp(0.2 + wv * 0.18) : 0; };
    let lines = ''; for (let y = 5; y < 87; y += 1.75) { const up = [], dn = []; for (let x = 6; x <= 154; x += 1.6) { const gy = y + Math.sin(x * 0.05 + y * 0.12) * 0.9, w = dark(x, gy) * 0.98; up.push(`${x.toFixed(1)} ${(gy - w).toFixed(2)}`); dn.push(`${x.toFixed(1)} ${(gy + w).toFixed(2)}`); } lines += `M${up.join('L')}L${dn.reverse().join('L')}Z`; }
    const id = uid('b29'), b = board(st, '#EBD9B4', `<rect x="4" y="3" width="152" height="84" fill="#F7EBCF"/><clipPath id="${id}a"><rect class="ca" y="0" width="160" height="90"/></clipPath><clipPath id="${id}b"><rect class="cb" x="0" y="0" width="0" height="90"/></clipPath>
      <g clip-path="url(#${id}a)"><rect x="4" y="3" width="152" height="84" fill="#CDEBF5"/><path d="M104 45L138 26Q130 45 138 64Z" fill="#F08C00"/><path d="M64 30Q72 14 96 16L92 30Z" fill="#F08C00"/><ellipse cx="74" cy="45" rx="40" ry="21" fill="#FFA94D"/><path d="M60 26Q68 45 60 64" fill="none" stroke="#E8590C" stroke-width="2"/><g fill="none" stroke="#F08C00" stroke-width="1.6">${[[72, 36], [82, 36], [92, 38], [76, 46], [86, 46], [96, 47], [72, 56], [82, 56]].map(([x, y]) => `<path d="M${x} ${y - 4}q5 4 0 8"/>`).join('')}</g><circle cx="50" cy="41" r="4.6" fill="#fff"/><circle cx="50" cy="41" r="2.2" fill="#1E293B"/><path d="M36 50q4 3 8 1" stroke="#B4460A" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>
      <g clip-path="url(#${id}b)"><path d="${lines}" fill="#2B1A10"/></g><g class="rl"><rect x="-5" y="4" width="10" height="82" rx="4" fill="#2B1A10"/><rect x="-3" y="6" width="2" height="78" rx="1" fill="#6B4A2E"/><path d="M0 4V-4H14V45" fill="none" stroke="#94A3B8" stroke-width="2"/><path d="M14 38V62" stroke="#C2410C" stroke-width="6" stroke-linecap="round"/></g><g class="se"><rect x="138" y="72" width="11" height="11" rx="1.4" fill="#C92A2A"/><path d="M140 77.5Q143 74 146 77L148 75.4V79.6L146 78Q143 81 140 77.5Z" fill="#F7EBCF"/></g>`);
    return (t) => { const p = eio(win(t, 0.6, 2.2)), x = lerp(-10, 172, p); b.q('.ca').setAttribute('x', Math.max(0, x)); b.q('.cb').setAttribute('width', Math.max(0, x)); tf(b.q('.rl'), `translate(${x} 0)`); op(b.q('.rl'), p > 0 && p < 1 ? 1 : 0); const k = win(t, 2.4, 2.6); op(b.q('.se'), k); tf(b.q('.se'), `translate(143.5 77.5) scale(${1 + (1 - k)}) translate(-143.5 -77.5)`); };
  } };

  /* B30 점 전광판 — 첫차 시각이 켜지면 아래로 버스가 들어온다 */
  P.B30 = { L: 4.4, init(st) {
    const F = { 0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], 2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'], 3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'], 9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'], ':': ['0', '0', '1', '0', '1', '0', '0'] };
    const BUS = ['0111111111110', '1000100010001', '1000100010001', '1111111111111', '1111111111111', '1101111111011', '0011000001100'], C = 37, RW = 11, map = (s, ox) => { const g = {}; let x = ox; [...s].forEach((ch) => { F[ch].forEach((r, j) => [...r].forEach((v, i) => { if (v === '1') g[`${x + i},${j + 2}`] = 1; })); x += F[ch][0].length + 1; }); return g; };
    const A = map('7:29', 8), Z = map('7:30', 1); BUS.forEach((r, j) => [...r].forEach((v, i) => { if (v === '1') Z[`${23 + i},${j + 2}`] = 2; }));
    const D = []; for (let j = 0; j < RW; j++) for (let i = 0; i < C; i++) D.push([i, j]);
    const b = board(st, '#8FB8D8', `<circle cx="140" cy="66" r="9" fill="#FFD8A8"/><path d="M0 70V58H18V52H30V62H50V55H66V70ZM96 70V60H112V54H126V64H160V70Z" fill="#6E9BC0"/><rect y="70" width="160" height="20" fill="#4B5563"/><path d="M0 81H160" stroke="#FFE066" stroke-width="1.2" stroke-dasharray="8 6"/><path d="M22 50V72M138 50V72" stroke="#334155" stroke-width="3"/><rect x="5" y="4" width="150" height="48" rx="4" fill="#1F2937"/><rect x="8" y="7" width="144" height="42" rx="2" fill="#0B0F17"/>${D.map(([i, j]) => `<circle class="d" cx="${12.5 + i * 3.75}" cy="${9.4 + j * 3.72}" r="1.45" fill="#1F2733"/>`).join('')}
      <g class="bu"><rect x="-26" y="-20" width="52" height="19" rx="4" fill="#12B886"/><path d="M-22-17h9v8h-9zM-11-17h9v8h-9zM0-17h9v8H0zM11-17H24v8H11z" fill="#E3FAFC"/><path d="M-26-6H26" stroke="#fff" stroke-width="1.4"/><circle cx="-14" cy="-1" r="4" fill="#1F2937"/><circle cx="14" cy="-1" r="4" fill="#1F2937"/><circle cx="-14" cy="-1" r="1.4" fill="#CBD5E1"/><circle cx="14" cy="-1" r="1.4" fill="#CBD5E1"/></g>`);
    const d = b.all('.d');
    return (t) => {
      d.forEach((e, n) => { const [i, j] = D[n], k = `${i},${j}`, r = ((i * 7 + j * 13) % 17) / 17; let f = '#1F2733'; if (A[k] && t > 0.3 + r * 0.45 && t < 2 + r * 0.25) f = '#FF6B4A'; if (Z[k] && t > 2.3 + i / C * 0.55) f = Z[k] === 2 ? '#63E6BE' : '#FFC53D'; e.setAttribute('fill', f); });
      tf(b.q('.bu'), `translate(${lerp(-40, 80, eo(win(t, 2.4, 3.7)))} ${84 + Math.sin(t * 20) * 0.3})`);
    };
  } };

  /* B31 장시간 노출 — 관람차 불빛이 긴 꼬리를 남기며 돈다 */
  P.B31 = { L: 5, init(st) {
    const K = [[30, '#FF6B6B'], [30, '#FFD43B'], [30, '#63E6BE'], [30, '#74C0FC'], [30, '#FF6B6B'], [30, '#FFD43B'], [30, '#63E6BE'], [30, '#74C0FC']], C = [104, 40], M = 16;
    const b = board(st, '#0A0F26', `<path d="M0 78V62H12V54H24V66H36V58H46V78ZM140 78V60H150V52H160V78Z" fill="#1B2550"/><g fill="#FFE8A3">${[[4, 66], [16, 58], [16, 64], [28, 70], [40, 62], [144, 64], [154, 57], [154, 64]].map(([x, y]) => `<rect x="${x}" y="${y}" width="2.4" height="3"/>`).join('')}</g><rect y="78" width="160" height="12" fill="#111A3C"/><path d="M104 40L88 78M104 40L120 78" stroke="#3B4A86" stroke-width="3"/><circle cx="104" cy="40" r="30" fill="none" stroke="#2A3668" stroke-width="1.4"/><g class="sp">${Array.from({ length: 8 }, (_, i) => `<path d="M104 40L${104 + Math.cos(i * Math.PI / 4) * 30} ${40 + Math.sin(i * Math.PI / 4) * 30}" stroke="#2A3668" stroke-width="1"/>`).join('')}</g>
      <g fill="none" stroke-linecap="round">${K.map(([, c], i) => `<g class="tr" stroke="${c}">${Array.from({ length: M }, () => '<path/>').join('')}</g>`).join('')}</g>${K.map(([, c]) => `<g class="hd"><circle r="4.6" fill="${c}" opacity=".35"/><circle r="2.6" fill="#fff"/></g>`).join('')}<circle cx="104" cy="40" r="4" fill="#FFD43B"/><path class="rf" d="M74 82H134M82 86H126" stroke="#FFD43B" stroke-width="1.4" stroke-linecap="round" opacity=".35"/>${T(8, 24, 11, '밤이 되면', '#fff', 900)}${T(8, 38, 11, '더 예뻐요', '#FFD43B', 900)}`);
    const tr = b.all('.tr').map((g) => [...g.children]), hd = b.all('.hd'), pt = (a, r) => `${(C[0] + Math.cos(a) * r).toFixed(2)} ${(C[1] + Math.sin(a) * r).toFixed(2)}`;
    return (t) => { const a0 = t / 5 * TAU, len = 0.74 * win(t, -0.4, 0.8); tf(b.q('.sp'), `rotate(${a0 * 57.2958} 104 40)`); K.forEach(([r], i) => { const a = a0 + i * Math.PI / 4; tr[i].forEach((e, k) => { const x = a - len * k / M, y = a - len * (k + 1.2) / M; e.setAttribute('d', `M${pt(x, r)}A${r} ${r} 0 0 0 ${pt(y, r)}`); e.setAttribute('stroke-width', 3.8 * (1 - k / M) + 0.4); e.setAttribute('opacity', Math.pow(1 - k / M, 1.3)); }); tf(hd[i], `translate(${pt(a, r)})`); }); };
  } };

  /* B32 글꼴 윤곽 흔들기 — 손으로 다시 그린 것처럼 0.12초마다 결이 바뀐다 */
  P.B32 = { L: 3, init(st) {
    const id = uid('b32'), b = board(st, '#FFE66D', `${[1, 2, 3, 4].map((s) => `<filter id="${id}${s}" x="-8%" y="-12%" width="116%" height="124%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="${s * 7}"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter>`).join('')}
      <g class="w"><g stroke="#1E293B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M14 24L24 30M10 44H22M16 64L25 58M146 24L136 30M150 44H138M144 64L135 58" stroke="#E8590C" stroke-width="3"/></g>${T(80, 47, 34, '신난다!', '#FF6B4A', 900, `${MID} stroke="#1E293B" stroke-width="5" paint-order="stroke" stroke-linejoin="round"`)}
      <g transform="translate(80 70)" stroke="#1E293B" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><g class="jp"><path d="M-9 8Q-12-8 0-9T9 8Q0 12-9 8Z" fill="#fff"/><path d="M-7-7L-9-16Q-4-16-2-9M7-7L9-16Q4-16 2-9" fill="#fff"/><path d="M-4-1v.2M4-1v.2" stroke-width="2.6"/><path d="M-2.4 3Q0 5.4 2.4 3" fill="none"/><path d="M-10 1L-17-4M10 1L17-4" fill="none"/></g></g>
      ${[[36, 72], [122, 74]].map(([x, y]) => `<path d="M${x} ${y - 7}L${x + 2} ${y - 2}L${x + 7} ${y - 1.6}L${x + 3} ${y + 2}L${x + 4.4} ${y + 7}L${x} ${y + 4}L${x - 4.4} ${y + 7}L${x - 3} ${y + 2}L${x - 7} ${y - 1.6}L${x - 2} ${y - 2}Z" fill="#4DABF7" stroke="#1E293B" stroke-width="1.8" stroke-linejoin="round"/>`).join('')}</g>`);
    return (t) => { const k = Math.floor(t / 0.12 + 1e-6) % 4; b.q('.w').setAttribute('filter', `url(#${id}${k + 1})`); tf(b.q('.jp'), `translate(0 ${-Math.abs(Math.sin(t / 3 * TAU * 2)) * 5})`); };
  } };

  /* B33 글자 터널 — 낱말 벽 속으로 빨려 들어가 기차가 나온다 */
  P.B33 = { L: 4, init(st) {
    const W = ['바다', '기차', '여행', '하늘', '김밥', '사진'], R = 9, N = 10, col = ['#FFD43B', '#63E6BE', '#FF8787', '#74C0FC', '#FFFFFF', '#FFA94D'];
    const b = board(st, '#12103A', `<g class="tn">${Array.from({ length: R * N }, (_, i) => { const r = Math.floor(i / N), k = i % N; return `<text class="w" font-size="7" font-weight="900" ${MID} fill="${col[(r + k) % 6]}">${W[(r * 2 + k) % 6]}</text>`; }).join('')}</g><g class="lt"><circle r="10" fill="#FFF3BF"/></g>
      <g class="ti"><rect x="36" y="18" width="88" height="54" rx="8" fill="#FFF3BF"/>${T(80, 41, 19, '떠나자!', '#12103A', 900, MID)}<g transform="translate(80 60)"><path d="M-26-9H18Q28-8 28 4H-26Z" fill="#E4572E"/><path d="M-22-6h8v5h-8zM-11-6h8v5h-8zM0-6h8v5H0zM11-6h6q5 0 6 5H11z" fill="#E3FAFC"/><path d="M-30 5.4H32" stroke="#12103A" stroke-width="1.6"/></g></g>`);
    const w = b.all('.w');
    return (t) => {
      const go = win(t, 0.1, 2.8), z0 = 3.2 * go * go * 2.2, tw = go * 0.9, fade = 1 - win(t, 2.5, 3); op(b.q('.tn'), fade * win(t, 0, 0.3)); w.forEach((e, i) => { const r = Math.floor(i / N), k = i % N; let z = (r * 0.8 - z0) % (R * 0.8); if (z < 0) z += R * 0.8; z += 0.28; const s = 1 / z, a = k / N * TAU + r * 0.31 + tw; tf(e, `translate(${(80 + Math.cos(a) * 62 * s).toFixed(2)} ${(45 + Math.sin(a) * 40 * s).toFixed(2)}) rotate(${(a * 57.2958 + 90).toFixed(1)}) scale(${Math.min(5, s * 1.35).toFixed(3)})`); op(e, Math.min(1, (R * 0.8 - z) * 0.5) * Math.min(1, (z - 0.28) * 5)); });
      tf(b.q('.lt'), `translate(80 45) scale(${0.35 + 9 * Math.pow(win(t, 2.2, 2.75), 2)})`); op(b.q('.lt'), t < 2.75 ? 1 : 1 - win(t, 2.75, 3)); pop(b.q('.ti'), t, 2.6, 3.2, 80, 45); op(b.s, 1 - win(t, 3.65, 3.98));
    };
  } };
}
