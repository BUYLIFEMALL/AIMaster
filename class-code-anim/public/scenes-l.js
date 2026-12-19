// © BUYLIFE. 교육·회의 카드 장면 L07 L08 L10 N11 B23 (AIMaster 자체 그림). 좌표는 가로 160 × 세로 90.
import { kit } from './scene-kit.js';
export function register(P, H) {
  const { clamp, eo, eio, ebk, win } = H;
  const { num, board, op, tf, T, MID, rise, uid, pop, stamp } = kit(H);
  const lerp = (a, b, p) => a + (b - a) * p;
  const box = (w, h) => `<rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" rx=".8" fill="#D69A55"/><path d="M${-w / 2} ${-h * 0.62}H${w / 2}" stroke="#B4762F" stroke-width=".7"/><rect x="-1.6" y="${-h}" width="3.2" height="${h * 0.38}" fill="#F3D7A6"/>`;

  /* L07 상황 고르기 — 쏟은 음료가 번지는 동안 3·2·1, 정답이 켜지면 걸레가 지나가며 닦인다 */
  P.L07 = { L: 10, init(st) {
    const O = [['A', '휴지만 건넨다', 0], ['B', '괜찮은지 묻고 함께 닦는다', 1], ['C', '못 본 척한다', 0]];
    const b = board(st, '#14213D', `<g class="all"><g class="q"><rect x="6" y="5" width="19" height="9" rx="4.5" fill="#FFD166"/>${T(15.5, 11.4, 5, '상황', '#14213D', 900, MID)}${T(29, 12, 6.6, '손님이 음료를 쏟았다', '#fff', 900)}</g>
      <g class="sc"><rect x="6" y="19" width="54" height="56" rx="4" fill="#25365F"/><ellipse cx="33" cy="58" rx="24" ry="12" fill="#B97B45"/><ellipse cx="33" cy="56" rx="24" ry="12" fill="#E0A869"/><path class="pud" fill="#8C4A1E"/><g class="cup"><path d="M4-5q7-1 6 4t-7 4" fill="none" stroke="#fff" stroke-width="2"/><path d="M-6.4-8H6.4L4.6 7Q0 9-4.6 7Z" fill="#fff"/><path d="M-6-4.4H6L5.2 2.4H-5.2Z" fill="#E4572E"/><ellipse cy="-8" rx="6.4" ry="2.4" fill="#C9D6EA"/><ellipse cy="-8" rx="4.8" ry="1.5" fill="#8C4A1E"/></g><g class="rag"><path d="M-8-3Q-5-6 0-4T8-3L7 4Q2 2-2 4T-8 3Z" fill="#7DD3FC"/><path d="M-5-1Q0 1 5-1" stroke="#fff" stroke-width="1" fill="none"/><path d="M4-4L13-16L18-12L9-1Z" fill="#F2B48C"/><path d="M12-18L20-24L26-19L18-10Z" fill="#E4572E"/></g>
      <g class="spk" fill="#FFF3BF">${[[22, 52], [40, 58], [32, 64]].map(([x, y]) => `<path transform="translate(${x} ${y})" d="M0-4L1-1L4 0L1 1L0 4L-1 1L-4 0L-1-1Z"/>`).join('')}</g></g>
      <g class="cd"><circle cx="48" cy="31" r="9" fill="#14213D"/><circle class="ring" cx="48" cy="31" r="9" fill="none" stroke="#FFD166" stroke-width="2.4" pathLength="100" stroke-dasharray="100" transform="rotate(-90 48 31)"/><g class="n">${T(48, 35.2, 12, '3', '#fff', 900, `${MID} class="nn"`)}</g></g>
      ${O.map(([k, s], i) => `<g class="o"><g class="oi"><rect x="66" y="${19 + i * 19.4}" width="88" height="17" rx="4" fill="#2E4374"/><rect class="gd" x="66" y="${19 + i * 19.4}" width="88" height="17" rx="4" fill="#12B886"/><circle cx="76" cy="${27.5 + i * 19.4}" r="5.6" fill="#fff"/>${T(76, 30 + i * 19.4, 7, k, '#14213D', 900, MID)}${T(86, 29.8 + i * 19.4, 5.6, s, '#fff', 800)}</g></g>`).join('')}
      <g class="why">${T(80, 85, 5.8, '사람을 먼저 살피고, 바닥은 그다음', '#FFD166', 900, MID)}</g></g>`);
    const o = b.all('.o'), gd = b.all('.gd');
    return (t) => {
      op(b.q('.all'), 1 - win(t, 9.5, 9.95)); rise(b.q('.q'), t, 0.3, 0.7); op(b.q('.sc'), win(t, 0.1, 0.5));
      const f = eo(win(t, 0.8, 1.2)); tf(b.q('.cup'), `translate(${lerp(30, 24, f)} ${lerp(46, 51, f)}) rotate(${-96 * f})`);
      const w = eo(win(t, 1, 3)), dry = eio(win(t, 6.6, 8)), x1 = lerp(26, 52, w), x0 = lerp(20, 53, dry), r = 7.6 * w * (1 - dry * 0.4);
      b.q('.pud').setAttribute('d', x1 - x0 < 1 ? 'M0 0' : `M${x0} 56Q${(x0 + x1) / 2} ${56 - r * 1.6} ${x1} ${56 - r * 0.3}Q${x1 + 3} 59 ${(x0 + x1) / 2} ${56 + r}Q${x0 - 2} ${56 + r} ${x0} 56Z`);
      op(b.q('.rag'), win(t, 6.4, 6.6) * (1 - win(t, 8.1, 8.4))); tf(b.q('.rag'), `translate(${lerp(16, 48, dry)} ${57 + Math.sin(t * 16) * 2})`); op(b.q('.spk'), win(t, 7.9, 8.2) * (0.6 + 0.4 * Math.sin(t * 6)));
      const c = t - 3, on = c >= 0 && c < 3; op(b.q('.cd'), win(t, 2.8, 3) * (1 - win(t, 6, 6.15))); if (on || t < 3) { const u = on ? c % 1 : 0; b.q('.nn').textContent = String(3 - Math.floor(clamp(c, 0, 2.99))); const s = 1 + 0.35 * (1 - eo(u * 2)); tf(b.q('.n'), `translate(48 31) scale(${s}) translate(-48 -31)`); b.q('.ring').setAttribute('stroke-dasharray', `${100 * (1 - clamp(c / 3))} 200`); }
      const k = win(t, 6.2, 6.5); o.forEach((e, i) => { const p = eo(win(t, 1 + i * 0.4, 1.4 + i * 0.4)), y = O[i][2]; op(e, p * (y ? 1 : 1 - 0.65 * k)); tf(e, `translate(${-18 * (1 - p)} 0)`); op(gd[i], y ? k : 0); const s = y ? 1 + 0.05 * ebk(k) : 1; tf(e.firstElementChild, `translate(110 ${27.5 + i * 19.4}) scale(${s}) translate(-110 ${-27.5 - i * 19.4})`); });
      rise(b.q('.why'), t, 6.6, 7);
    };
  } };

  /* L08 맞는 예·틀린 예 — 같은 상자를 허리로 들 때와 무릎으로 들 때 */
  P.L08 = { L: 6, init(st) {
    const man = (c) => `<g class="m"><path class="leg" fill="none" stroke="#26324A" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/><path class="bod" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/><circle class="hd" r="4" fill="#F2B48C"/><path class="cap" d="M-4.3-.6A4.3 4.2 0 0 1 4.3-.6L7 0H-4.3Z" fill="${c}"/><g class="bx">${box(13, 10)}</g><path class="arm" fill="none" stroke="#F2B48C" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    const pane = (x, n, c, bg) => `<g class="pn" ><rect x="${x}" y="16" width="70" height="56" rx="4" fill="${bg}"/><path d="M${x} 62h70v6a4 4 0 0 1-4 4h-62a4 4 0 0 1-4-4z" fill="${c}" opacity=".25"/><rect x="${x + 35 - (n.length * 4.6 + 6) / 2}" y="62.4" width="${n.length * 4.6 + 6}" height="8" rx="4" fill="${c}"/>${T(x + 35, 68.2, 4.8, n, '#fff', 900, MID)}</g>`;
    const b = board(st, '#F4EFE2', `<g class="all"><g class="tt">${T(80, 11.4, 6.6, '무거운 상자, 어떻게 들까요?', '#26324A', 900, MID)}</g>${pane(7, '허리 굽혀 들기', '#D6336C', '#FDE7EE')}${pane(83, '무릎 굽혀 들기', '#0F8A5F', '#DFF5EA')}
      <g class="a" transform="translate(36 61.5)">${man('#D6336C')}<path class="pain" d="M-13-22l-5-3M-12.6-17l-6 .4M-11-26l-3-5" stroke="#E03131" stroke-width="1.8" stroke-linecap="round"/></g><g class="b" transform="translate(112 61.5)">${man('#0F8A5F')}</g>
      <path class="cir" transform="translate(0 -4.4)" d="M42 33C66 32 72 46 67 57C61 70 22 72 13 58C6 44 18 33 46 34" fill="none" stroke="#E03131" stroke-width="2" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
      <g class="no"><circle r="8" fill="#E03131"/><path d="M-3.4-3.4L3.4 3.4M3.4-3.4L-3.4 3.4" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></g><g class="ok"><circle r="8" fill="#0F8A5F"/><path d="M-4 0L-1 3.2L4.4-3.6" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>
      <g class="why">${T(80, 83, 6.4, '다리 힘으로 들면 허리가 덜 아파요', '#26324A', 900, MID)}</g></g>`);
    const pose = (g, hip, kn, sh, hand, hdA) => { const q = (k) => g.querySelector(k); q('.leg').setAttribute('d', `M${hip}L${kn}L0-1M${hip}L${kn[0] + 2} ${kn[1]}L4-1`); q('.bod').setAttribute('d', `M${hip}L${sh}`); const dx = sh[0] - hip[0], dy = sh[1] - hip[1], l = Math.hypot(dx, dy), hx = sh[0] + dx / l * 7, hy = sh[1] + dy / l * 7; tf(q('.hd'), `translate(${hx} ${hy})`); tf(q('.cap'), `translate(${hx} ${hy}) rotate(${hdA})`); q('.arm').setAttribute('d', `M${sh}L${hand[0] - 5} ${hand[1]}`); tf(q('.bx'), `translate(${hand[0]} ${hand[1] + 5})`); };
    const A = b.q('.a'), B = b.q('.b');
    return (t) => {
      op(b.q('.all'), 1 - win(t, 5.5, 5.95)); rise(b.q('.tt'), t, 0, 0.4); b.all('.pn').forEach((e) => op(e, win(t, 0.2, 0.6))); op(A, win(t, 0.3, 0.7)); op(B, win(t, 0.3, 0.7));
      const up = (s) => { const c = ((t - s) % 2.6 + 2.6) % 2.6; return t < s ? 0 : c < 1.1 ? eio(c / 1.1) : c < 1.7 ? 1 : 1 - eio((c - 1.7) / 0.9); };
      const u = up(0.9) * 0.45, sk = Math.sin(t * 34) * 0.4 * (u > 0.05 ? 1 : 0), an = lerp(1.75, 1.15, u); pose(A, [-3, -19], [0, -10], [-3 + Math.sin(an) * 15, -19 - Math.cos(an) * 15], [17 + sk, lerp(-5, -13, u)], lerp(70, 40, u));
      const v = up(0.9); pose(B, [lerp(-8, -1, v), lerp(-9, -19, v)], [lerp(7, 1, v), lerp(-11, -10, v)], [lerp(-3, 1, v), lerp(-23, -34, v)], [lerp(13, 11, v), lerp(-6, -22, v)], 8);
      op(b.q('.pain'), (0.5 + 0.5 * Math.sin(t * 12)) * win(t, 1.2, 1.5)); b.q('.cir').setAttribute('stroke-dashoffset', 100 * (1 - eio(win(t, 1.2, 1.8)))); op(b.q('.cir'), t > 1.2 ? 1 : 0);
      stamp(b.q('.no'), t, 1.9, 69, 24); stamp(b.q('.ok'), t, 2.6, 145, 24); rise(b.q('.why'), t, 3.3, 3.7);
    };
  } };

  /* L10 3줄 정리 + 내일 해 볼 것 — 카드 속 상자가 다섯 개 쌓인다 */
  P.L10 = { L: 7, init(st) {
    const R = ['무릎부터 굽히기', '상자는 몸 가까이', '무거우면 둘이서'], IC = ['<circle cx="-1" cy="-5" r="2.3" fill="#F2B48A"/><path d="M-3.2-5.6a2.3 2.3 0 0 1 4.4 0Z" fill="#3B2417"/><path d="M-1.6-2.4L-3.4 2.4" stroke="#6D28D9" stroke-width="3" stroke-linecap="round"/><path d="M-3.4 2.6L2.2 2L.6 7" stroke="#2E1065" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M-1.6-1.6L4.4 0" stroke="#F2B48A" stroke-width="1.6" stroke-linecap="round"/>','<circle cx="-3" cy="-6" r="2.3" fill="#F2B48A"/><path d="M-5.2 -6.6a2.3 2.3 0 0 1 4.4 0Z" fill="#3B2417"/><path d="M-3 -3.4V1.6" stroke="#6D28D9" stroke-width="3" stroke-linecap="round"/><path d="M-3 2V7" stroke="#2E1065" stroke-width="2.4" stroke-linecap="round"/><rect x="-1" y="-3" width="6.4" height="5.4" rx=".8" fill="#D69A55"/><path d="M1.4000000000000001 -3h1.6v1.8h-1.6Z" fill="#FDE7C8"/><path d="M-3-1.6L2.4 1.4" stroke="#F2B48A" stroke-width="1.7" stroke-linecap="round"/>','<circle cx="-7.4" cy="-6" r="2.3" fill="#F2B48A"/><path d="M-9.600000000000001 -6.6a2.3 2.3 0 0 1 4.4 0Z" fill="#3B2417"/><path d="M-7.4 -3.4V1.6" stroke="#6D28D9" stroke-width="3" stroke-linecap="round"/><path d="M-7.4 2V7" stroke="#2E1065" stroke-width="2.4" stroke-linecap="round"/><circle cx="7.4" cy="-6" r="2.3" fill="#F2B48A"/><path d="M5.2 -6.6a2.3 2.3 0 0 1 4.4 0Z" fill="#3B2417"/><path d="M7.4 -3.4V1.6" stroke="#6D28D9" stroke-width="3" stroke-linecap="round"/><path d="M7.4 2V7" stroke="#2E1065" stroke-width="2.4" stroke-linecap="round"/><rect x="-4.4" y="-3" width="8.8" height="5.4" rx=".8" fill="#D69A55"/><path d="M-0.8 -3h1.6v1.8h-1.6Z" fill="#FDE7C8"/><path d="M-7.4-1.4L-3.4 1M7.4-1.4L3.4 1" stroke="#F2B48A" stroke-width="1.6" stroke-linecap="round"/>'];
    const b = board(st, '#E9E3FB', `<g class="all"><g class="pt">${R.map((s, i) => `<g class="r"><rect x="8" y="${7 + i * 22}" width="144" height="18" rx="5" fill="#fff"/><circle cx="19" cy="${16 + i * 22}" r="6" fill="#6D28D9"/>${T(19, 18.6 + i * 22, 7, i + 1, '#fff', 900, MID)}${T(31, 18.8 + i * 22, 7.6, s, '#2E1065', 900)}<g transform="translate(138 ${16 + i * 22})">${IC[i]}</g></g>`).join('')}</g>
      <g class="cd"><rect x="14" y="14" width="132" height="52" rx="7" fill="#2E1065" opacity=".25" transform="translate(0 2.4)"/><rect x="14" y="14" width="132" height="52" rx="7" fill="#fff" stroke="#6D28D9" stroke-width="2.4"/><rect x="22" y="20" width="40" height="11" rx="5.5" fill="#6D28D9"/>${T(42, 27.6, 5.8, '내일 딱 하나', '#fff', 900, MID)}${T(22, 45, 8.6, '가벼운 상자로', '#2E1065', 900)}${T(22, 57, 8.6, '다섯 번 들어 보기', '#2E1065', 900)}<path d="M104 60H140" stroke="#C4B5FD" stroke-width="2" stroke-linecap="round"/>${[0, 1, 2, 3, 4].map(() => `<g class="bx">${box(11, 9)}</g>`).join('')}<g class="ct">${T(134, 30, 8, '0번', '#6D28D9', 900, `${MID} class="cn"`)}</g></g>
      <g class="nx"><rect y="73" width="160" height="17" fill="#1E1147"/><g transform="translate(14 81.5)" stroke="#FFD166" stroke-width="1.5" stroke-linecap="round"><path d="M-3.6-6L-5 6M3.6-6L5 6M-3.4-3.4H3.4M-3.9 0H3.9M-4.4 3.4H4.4"/></g>${T(25, 84, 6.8, '다음 시간: 사다리 안전하게 오르기', '#fff', 900)}</g></g>`);
    const r = b.all('.r'), bx = b.all('.bx'), to = [[111, 59], [122.6, 59], [134, 59], [116.8, 49.6], [128.4, 49.6]];
    return (t) => {
      op(b.q('.all'), 1 - win(t, 6.5, 6.95)); r.forEach((e, i) => { const p = eo(win(t, 0.4 + i * 0.5, 0.8 + i * 0.5)); op(e, p); tf(e, `translate(${-20 * (1 - p)} 0)`); }); op(b.q('.pt'), 1 - 0.75 * win(t, 2.4, 2.8));
      pop(b.q('.cd'), t, 2.6, 3.2, 80, 40); let n = 0; bx.forEach((e, i) => { const p = win(t, 3.2 + i * 0.28, 3.5 + i * 0.28); if (p >= 1) n++; op(e, p * 4); tf(e, `translate(${to[i][0]} ${to[i][1] - 14 * (1 - p * p)})`); }); b.q('.cn').textContent = `${n}번`;
      tf(b.q('.nx'), `translate(0 ${18 * (1 - eo(win(t, 4.2, 4.6)))})`);
    };
  } };

  /* N11 회의 결정 — 진짜 도장이 내려와 줄마다 찍고 간다 */
  P.N11 = { L: 6, init(st) {
    const D = [['겨울 메뉴 두 가지', '<path d="M-6-1H6V3Q6 6 3 6H-3Q-6 6-6 3Z" fill="#C2410C"/><path d="M-8-1H8" stroke="#7C2D12" stroke-width="1.6" stroke-linecap="round"/><path d="M-2-4q-1.6-1.4 0-3M2-4q-1.6-1.4 0-3" stroke="#C2410C" stroke-width="1.2" fill="none" stroke-linecap="round"/>'], ['월요일은 쉬기', '<rect x="-6" y="-5" width="12" height="11" rx="1.4" fill="#fff" stroke="#1D4ED8" stroke-width="1.4"/><path d="M-6-2H6" stroke="#1D4ED8" stroke-width="2"/><circle cy="2" r="1.6" fill="#1D4ED8"/>'], ['배달 시작하기', '<circle cx="-4.6" cy="4" r="2.4" fill="none" stroke="#0F766E" stroke-width="1.4"/><circle cx="5" cy="4" r="2.4" fill="none" stroke="#0F766E" stroke-width="1.4"/><path d="M-4.6 4H2L4-4H6" fill="none" stroke="#0F766E" stroke-width="1.8" stroke-linecap="round"/><rect x="-7" y="-4.6" width="6" height="5" rx="1" fill="#0F766E"/>']];
    const b = board(st, '#CFA77A', `<path d="M0 22H160M0 52H160M0 78H160" stroke="#BD9264" stroke-width="1"/><g class="all"><g class="cd"><rect x="18" y="6" width="112" height="80" rx="2" fill="#5B3A1E" opacity=".28" transform="translate(1.6 2.4)"/><rect x="18" y="6" width="112" height="80" rx="2" fill="#FFFDF6"/><path d="M18 6h112v11H18z" fill="#24324F"/>${T(24, 13.6, 5.4, '12월 준비 회의', '#fff', 900)}</g>
      ${D.map(([s, ic], i) => `<g class="r"><g transform="translate(30 ${25 + i * 12.6})">${ic}</g>${T(41, 27.4 + i * 12.6, 6.4, s, '#24324F', 900)}</g><g class="mk"><circle r="5.6" fill="none" stroke="#D62828" stroke-width="1.3"/>${T(0, 1.7, 4.4, '결정', '#D62828', 900, MID)}</g>`).join('')}
      <path class="dl" d="M24 59.6H124" stroke="#B8AD97" stroke-width=".9" stroke-dasharray="2.4 2"/><g class="td">${T(25, 69, 4.6, '할 일', '#7A6A4C', 900)}${T(41, 69.2, 5.4, '메뉴판 새로 뽑기 — 박 매니저', '#24324F', 800)}</g>
      <g class="du"><rect x="40" y="73" width="62" height="10" rx="5" fill="#D62828"/>${T(71, 80, 5.6, '기한 12월 5일 토요일', '#fff', 900, MID)}</g>
      <g class="st"><ellipse cy="2" rx="8" ry="2.4" fill="#5B3A1E" opacity=".25"/><rect x="-6.6" y="-4" width="13.2" height="5" rx="1.4" fill="#D62828"/><path d="M-5.6-4Q-5.6-8-2.6-9V-16H2.6V-9Q5.6-8 5.6-4Z" fill="#7C4A21"/><circle cy="-18" r="4.6" fill="#9A5B25"/><circle cx="-1.4" cy="-19.4" r="1.2" fill="#D69A55"/></g></g>`);
    const r = b.all('.r'), mk = b.all('.mk'), at = [0.95, 1.45, 1.95];
    return (t) => {
      const o = 1 - win(t, 5.4, 5.95); op(b.q('.all'), o); op(b.q('.cd'), win(t, 0, 0.4)); r.forEach((e, i) => { const p = eo(win(t, 0.45 + i * 0.5, 0.75 + i * 0.5)); op(e, p); tf(e, `translate(${-10 * (1 - p)} 0)`); });
      mk.forEach((e, i) => { op(e, t >= at[i] ? 1 : 0); tf(e, `translate(114 ${25.4 + i * 12.6}) rotate(${[-12, 8, -6][i]})`); });
      let x = 148, y = 40; at.forEach((a, i) => { const go = eio(win(t, a - 0.36, a - 0.08)); x = lerp(x, 114, go); y = lerp(y, 14 + i * 12.6, go); const dn = t < a ? win(t, a - 0.08, a) : 1 - win(t, a + 0.05, a + 0.14); y += 11.4 * dn; }); const back = eio(win(t, 2.15, 2.5)); x = lerp(x, 146, back); y = lerp(y, 60, back);
      tf(b.q('.st'), `translate(${x} ${y})`); op(b.q('.dl'), win(t, 2.4, 2.7)); rise(b.q('.td'), t, 2.6, 3); const p = win(t, 3.4, 3.6), s = t > 3.5 ? Math.sin((t - 3.5) * 30) * 2 * Math.exp(-(t - 3.5) * 6) : 0; op(b.q('.du'), p); tf(b.q('.du'), `translate(${s} 0)`);
    };
  } };

  /* B23 주행거리계 — 바퀴 숫자가 구르는 만큼 오토바이와 길이 달린다 */
  P.B23 = { L: 4, init(st) {
    const h = 20, strip = Array.from({ length: 11 }, (_, i) => T(9, 16 + i * h, 17, i % 10, '#fff', 900, MID)).join(''), A = 48120, B = 48650, X = [22, 42, 66, 86, 106];
    const b = board(st, '#25304A', `<rect width="160" height="56" fill="#FFB84D"/><circle cx="132" cy="20" r="10" fill="#FFE27A"/><g class="far"><path d="${Array.from({ length: 9 }, (_, i) => `M${i * 40} 56V${42 - (i * 7) % 9}h14V${36 + (i * 5) % 8}h12V56Z`).join('')}" fill="#E8913A"/></g><rect y="56" width="160" height="14" fill="#4A5573"/><g class="rd"><path d="M0 63H400" stroke="#FFE27A" stroke-width="1.4" stroke-dasharray="10 8"/></g>
      <g class="cl"><rect x="12" y="3" width="136" height="26" rx="5" fill="#141B2D"/>${X.map((x, i) => `<svg x="${x}" y="6" width="18" height="${h}" overflow="hidden"><rect width="18" height="${h}" rx="2" fill="${i === 4 ? '#C2410C' : '#2E3A58'}"/><g class="w">${strip}</g><rect width="18" height="5" fill="#000" opacity=".35"/><rect y="${h - 5}" width="18" height="5" fill="#000" opacity=".35"/></svg>`).join('')}${T(63, 23, 10, ',', '#fff', 900, MID)}${T(128, 21, 8, 'km', '#FFB84D', 900)}</g>
      <g class="bk"><g class="wh"><circle r="5.4" fill="#141B2D"/><circle r="2.2" fill="#CBD5E1"/><path d="M-4 0H4M0-4V4" stroke="#CBD5E1" stroke-width=".8"/></g><g class="wh"><circle r="5.4" fill="#141B2D"/><circle r="2.2" fill="#CBD5E1"/><path d="M-4 0H4M0-4V4" stroke="#CBD5E1" stroke-width=".8"/></g><path d="M-12-2Q-11-9-2-8L4-2H12L17-15" fill="none" stroke="#0F9C8C" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M14-16h6" stroke="#141B2D" stroke-width="2" stroke-linecap="round"/><rect x="-17" y="-21" width="13" height="12" rx="1.6" fill="#E4572E"/><path d="M-17-17H-4" stroke="#fff" stroke-width="1.4"/><path d="M-1-9L1-20" stroke="#4338CA" stroke-width="6" stroke-linecap="round"/><path d="M1-18L14-15" stroke="#4338CA" stroke-width="2.8" stroke-linecap="round"/><path d="M0-9L6-6L5-1" fill="none" stroke="#26324A" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="2.6" cy="-26" r="4.4" fill="#fff"/><path d="M2.6-27.4h4.6v3H3.4z" fill="#26324A"/></g>
      ${T(80, 83.6, 7.4, '이번 달까지 달린 배달 거리', '#fff', 900, MID)}`);
    const w = b.all('.w'), wh = b.all('.wh');
    return (t) => {
      op(b.s, 1 - win(t, 3.6, 3.95)); const p = eio(win(t, 0.3, 3)), v = A + (B - A) * p;
      w.forEach((e, i) => { const k = 4 - i, q = 10 ** k, c = v % q, d = Math.floor(v / q + 1e-9) % 10 + (k ? Math.max(0, c - (q - 1)) : 0); tf(e, `translate(0 ${-(k ? d : v % 10) * h})`); });
      const go = p * 190; tf(b.q('.rd'), `translate(${-go} 0)`); tf(b.q('.far'), `translate(${-go * 0.25} 0)`); const run = t > 0.3 && t < 3 ? 1 : 0; tf(b.q('.bk'), `translate(${72 + 8 * p} ${64 + Math.sin(t * 24) * 0.4 * run})`); wh.forEach((e, i) => tf(e, `translate(${i ? 13 : -12} 0) rotate(${go * 11})`));
    };
  } };
}
