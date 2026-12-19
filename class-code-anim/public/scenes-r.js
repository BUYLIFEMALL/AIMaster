// © BUYLIFE. 보고 카드 장면 R02~R07 (AIMaster 자체 그림). 규칙은 scenes.js 머리말과 같다.
import { kit } from './scene-kit.js';
export function register(P, H) {
  const { clamp, eo, eio, ebk, win } = H;
  const { num, board, op, tf, T, MID, rise, tick, draw, uid } = kit(H);

  /* R02 목표 게이지 — 바늘이 오르는 만큼 붕어빵이 판에 채워진다 (410 / 500 = 82%) */
  P.R02 = { L: 5, init(st) {
    const fish = '<path d="M-5.6 0Q-3.4-3.9 1.4-3.4Q4-3 5 0Q4 3 1.4 3.4Q-3.4 3.9-5.6 0Z"/><path d="M-4.6 0L-8.4-3.2Q-7.4 0-8.4 3.2Z"/>';
    const b = board(st, '#FFF3DF', `<g class="all"><g class="hd">${T(8, 13, 6.2, '오늘 구운 붕어빵', '#5B2E12', 900)}</g>
      <path d="M14 66a36 36 0 0 1 72 0" fill="none" stroke="#EFD9B8" stroke-width="11" stroke-linecap="round"/>
      <path class="arc" d="M14 66a36 36 0 0 1 72 0" fill="none" stroke="#E07A1F" stroke-width="11" stroke-linecap="round" pathLength="100" stroke-dasharray="0 200"/>
      ${[0, 25, 50, 75, 100].map((v) => { const a = Math.PI * (1 - v / 100); return T(50 + 45.5 * Math.cos(a), 66 - 45.5 * Math.sin(a) + 1, 3, v, '#8A5A33', 800, MID); }).join('')}
      <g class="nd"><path d="M48.4 66L50 37L51.6 66Z" fill="#5B2E12"/></g><circle cx="50" cy="66" r="4" fill="#5B2E12"/>
      ${T(50, 82, 12, '0%', '#B4510B', 900, `class="pc" ${MID} style="font-variant-numeric:tabular-nums;letter-spacing:-.04em"`)}
      <rect x="99" y="20" width="53" height="44" rx="5" fill="#43474F"/><rect x="99" y="20" width="53" height="5" rx="2.5" fill="#5C626D"/>
      ${Array.from({ length: 10 }, (_, i) => `<g transform="translate(${106.5 + (i % 5) * 10} ${36 + (i > 4 ? 17 : 0)}) rotate(-90) scale(.82)"><g fill="#2E3138">${fish}</g><g class="f" fill="#E79A3C">${fish}<circle cx="2.4" cy="-.8" r=".7" fill="#5B2E12"/><path d="M-2.4-2v4M-.4-2.4v4.8" stroke="#B4681C" stroke-width=".8"/></g></g>`).join('')}
      ${T(125.5, 73.5, 5.4, '0 / 500개', '#5B2E12', 900, `class="ct" ${MID} style="font-variant-numeric:tabular-nums"`)}
      <g class="chip"><rect x="101" y="77" width="49" height="9" rx="4.5" fill="#5B2E12"/>${T(125.5, 83.2, 4.6, '목표까지 90개', '#FFE7BF', 900, MID)}</g></g>`);
    const arc = b.q('.arc'), nd = b.q('.nd'), f = b.all('.f');
    return (t) => {
      rise(b.q('.hd'), t, 0, 0.5); op(b.q('.all'), 1 - win(t, 4.5, 4.95));
      const p = eio(win(t, 0.6, 2.6)) * 82; arc.setAttribute('stroke-dasharray', `${p} 200`); op(arc, p * 2);
      const w = t > 2.6 ? Math.sin((t - 2.6) * 22) * 2.2 * Math.exp(-(t - 2.6) * 5) : 0; tf(nd, `rotate(${-90 + p * 1.8 + w} 50 66)`);
      b.q('.pc').textContent = `${Math.round(p)}%`; b.q('.ct').textContent = `${num(p * 5)} / 500개`;
      f.forEach((e, i) => { const a = clamp(p / 10 - i); op(e, a * 2); tf(e, `scale(${0.6 + 0.4 * eo(a)})`); });
      const c = ebk(win(t, 2.7, 3.1)), g = b.q('.chip'); op(g, win(t, 2.7, 2.85)); tf(g, `translate(${125.5 * (1 - c)} ${81.5 * (1 - c)}) scale(${c})`);
    };
  } };

  /* R03 꺾은선 — 등산객이 선을 따라 걸어 올라가 가장 높은 달에 깃발을 꽂는다 */
  P.R03 = { L: 6, init(st) {
    const id = uid('r03');
    const D = [['3월', 310], ['4월', 280], ['5월', 420], ['6월', 510], ['7월', 460], ['8월', 390], ['9월', 540], ['10월', 620]];
    const X = (i) => 13 + i * 17.6, Y = (v) => 76 - (v - 200) * 0.112, pt = D.map(([, v], i) => [X(i), Y(v)]);
    const line = pt.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('');
    const flag = (c, s, l) => `<path d="M0 0V-13" stroke="#2B3A35" stroke-width="1" stroke-linecap="round"/><path class="cl" d="M${l ? -15.4 : 0.4}-13h15v7.4h-15z" fill="${c}"/>${T(l ? -7.9 : 7.9, -7.7, 4, s, '#fff', 900, MID)}`;
    const b = board(st, '#DDF0F7', `<clipPath id="${id}"><rect class="cp" x="0" y="0" width="0" height="90"/></clipPath><g class="all">
      <circle cx="22" cy="31" r="7" fill="#FFD562"/><g class="cloud" fill="#fff"><ellipse cx="58" cy="28" rx="10" ry="3.4"/><ellipse cx="63" cy="25.6" rx="5.4" ry="3.4"/></g>
      <path d="M0 62L26 46L48 60L78 40L104 56L132 34L160 52V90H0Z" fill="#BFDDE4"/>
      <g clip-path="url(#${id})"><path d="${line}L${pt[7][0]} 81H${pt[0][0]}Z" fill="#5FAE84"/><path d="${line}" fill="none" stroke="#1F7A55" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></g>
      <rect y="81" width="160" height="9" fill="#F6FBFA"/>
      <g class="hd">${T(8, 13, 6.2, '월별 다녀간 손님', '#12392B', 900)}${T(57, 12.6, 3.8, '(명)', '#3F6457', 800)}</g>
      <g class="ax">${D.map(([m], i) => T(X(i), 87, 4, m, '#12392B', 800, MID)).join('')}</g>
      ${D.map(([, v], i) => `<g class="dot"><circle cx="${X(i)}" cy="${Y(v)}" r="1.9" fill="#fff" stroke="#1F7A55" stroke-width="1.2"/>${T(X(i), Y(v) + 7.4, 3.9, v, '#fff', 900, `${MID} stroke="#1F6B4B" stroke-width="1.1" paint-order="stroke" stroke-linejoin="round"`)}</g>`).join('')}
      <g transform="translate(${X(7)} ${Y(620)})"><g class="hi">${flag('#D9480F', '최고')}</g></g><g transform="translate(${X(1)} ${Y(280)})"><g class="lo">${flag('#4B5F9E', '최저', 1)}</g></g>
      <g class="man"><g class="bob"><path class="l1" d="M0-5V0" stroke="#27364B" stroke-width="1.7" stroke-linecap="round"/><path class="l2" d="M0-5V0" stroke="#27364B" stroke-width="1.7" stroke-linecap="round"/><rect x="-4.4" y="-11.4" width="3.6" height="5.6" rx="1.4" fill="#2F6FB0"/><rect x="-2.2" y="-11.6" width="4.4" height="7.2" rx="2" fill="#E4572E"/><circle cy="-13.8" r="2.4" fill="#F3C9A0"/><path d="M-2.7-14.2a2.7 2.6 0 0 1 5.4 0l1.6.5H-2.7z" fill="#12392B"/><path d="M1.6-9.4L4.6-7.2V.4" fill="none" stroke="#7C4A21" stroke-width=".9" stroke-linecap="round"/></g></g></g>`);
    const man = b.q('.man'), dots = b.all('.dot');
    return (t) => {
      op(b.q('.all'), 1 - win(t, 5.4, 5.95)); rise(b.q('.hd'), t, 0, 0.5); op(b.q('.ax'), win(t, 0.1, 0.5)); tf(b.q('.cloud'), `translate(${t * 2.4} 0)`);
      const k = clamp((t - 0.5) / 3) * 7, i = Math.min(6, Math.floor(k)), f = k - i, x = X(k), y = pt[i][1] + (pt[i + 1][1] - pt[i][1]) * f, walk = t > 0.5 && t < 3.5;
      b.q('.cp').setAttribute('width', x + (k >= 7 ? 3 : 0)); tf(man, `translate(${x - (k >= 7 ? 6 * eo(win(t, 3.5, 3.8)) : 0)} ${y + (k >= 7 ? 2.6 * eo(win(t, 3.5, 3.8)) : 0)})`); op(man, win(t, 0.3, 0.5));
      const s = walk ? Math.sin(t * 15) : 0; tf(b.q('.l1'), `rotate(${s * 28} 0 -5)`); tf(b.q('.l2'), `rotate(${-s * 28} 0 -5)`); tf(b.q('.bob'), `translate(0 ${-Math.abs(s) * 0.8})`);
      dots.forEach((e, j) => op(e, win(k, j - 0.2, j)));
      [['.hi', 3.6], ['.lo', 3.9]].forEach(([c, a]) => { const g = b.q(c), p = ebk(win(t, a, a + 0.3)); op(g, win(t, a, a + 0.08)); tf(g, `scale(1 ${Math.max(0, p)})`); tf(g.querySelector('.cl'), `skewY(${Math.sin(t * 9) * 3 * win(t, a, a + 0.3)})`); });
    };
  } };

  /* R04 구성비 — 진짜 도넛에 크림이 차례로 발린다 */
  P.R04 = { L: 5, init(st) {
    const K = [['아메리카노', 45, '#6B3F22', '#8A5633'], ['라테', 35, '#E9B27C', '#F4CDA2'], ['디저트', 20, '#EC7FA4', '#F7A9C2']];
    const C = [50, 51], R = 23, big = 0; let acc = 0;
    const ang = K.map(([, v]) => { const a = acc; acc += v; return [a, v]; });
    const spr = Array.from({ length: 34 }, (_, i) => { const a = (i * 0.618 % 1) * 100, r = R - 4.6 + (i * 37 % 10); return [a, r, ['#FFF3C4', '#7FD6C2', '#FFFFFF', '#FFC83D'][i % 4], i * 47 % 180]; });
    const pos = (a, r) => [C[0] + r * Math.sin(a * Math.PI / 50), C[1] - r * Math.cos(a * Math.PI / 50)];
    const b = board(st, '#FDEFE3', `<g class="all"><g class="hd">${T(8, 13, 6.2, '11월에 많이 팔린 것', '#4A2716', 900)}</g>
      <ellipse cx="50" cy="55" rx="38" ry="33" fill="#F3DCC8"/><ellipse cx="50" cy="53" rx="36" ry="32" fill="#fff"/>
      <circle cx="50" cy="51" r="${R}" fill="none" stroke="#C98644" stroke-width="18"/><circle cx="50" cy="51" r="${R}" fill="none" stroke="#DDA05E" stroke-width="15.5"/>
      ${K.map(([, v, c, hi], i) => `<g class="sl"><circle cx="50" cy="51" r="${R}" fill="none" stroke="${c}" stroke-width="13.5" pathLength="100" class="a" stroke-dasharray="0 200" transform="rotate(${-90 + ang[i][0] * 3.6} 50 51)"/><circle cx="50" cy="51" r="${R + 3.4}" fill="none" stroke="${hi}" stroke-width="1.6" stroke-linecap="round" pathLength="100" class="h" stroke-dasharray="0 200" transform="rotate(${-90 + (ang[i][0] + 2) * 3.6} 50 51)"/>${spr.filter(([a]) => a > ang[i][0] + 1.5 && a < ang[i][0] + v - 1.5).map(([a, r, sc, ro]) => { const [x, y] = pos(a, r); return `<rect class="sp" data-a="${a}" x="-1.6" y="-.55" width="3.2" height="1.1" rx=".55" fill="${sc}" transform="translate(${x} ${y}) rotate(${ro})"/>`; }).join('')}</g>`).join('')}
      <g class="mid" ${MID}>${T(50, 50, 4.3, '1위', '#8A5633', 900)}${T(50, 57.4, 7.4, '45%', '#4A2716', 900)}</g>
      ${K.map(([n, v, c], i) => `<g class="lg"><rect x="94" y="${23 + i * 19}" width="58" height="15.5" rx="4" fill="#fff"/><rect x="98" y="${27 + i * 19}" width="7.5" height="7.5" rx="2.4" fill="${c}"/>${T(109, 32.8 + i * 19, 5, n, '#4A2716', 800)}${T(149, 33.2 + i * 19, 6.4, `${v}%`, '#4A2716', 900, 'text-anchor="end"')}</g>`).join('')}</g>`);
    const sl = b.all('.sl'), lg = b.all('.lg');
    return (t) => {
      rise(b.q('.hd'), t, 0, 0.5); op(b.q('.all'), 1 - win(t, 4.5, 4.95));
      K.forEach(([, v], i) => { const p = eio(win(t, 0.5 + i * 0.7, 1.2 + i * 0.7)) * v, g = sl[i];
        g.querySelector('.a').setAttribute('stroke-dasharray', `${p} 200`); const h = g.querySelector('.h'); h.setAttribute('stroke-dasharray', `${Math.max(0, p - 4)} 200`); op(h, p - 4);
        g.querySelectorAll('.sp').forEach((e) => op(e, (p + ang[i][0] - e.dataset.a) / 3));
        const q = eo(win(t, 0.7 + i * 0.7, 1.1 + i * 0.7)); op(lg[i], q); tf(lg[i], `translate(${(1 - q) * 8} 0)`); });
      const p = ebk(win(t, 2.8, 3.2)), a = (ang[big][0] + K[big][1] / 2) * Math.PI / 50; tf(sl[big], `translate(${Math.sin(a) * 4 * p} ${-Math.cos(a) * 4 * p})`);
      const m = ebk(win(t, 3, 3.4)); op(b.q('.mid'), win(t, 3, 3.2)); tf(b.q('.mid'), `translate(${50 * (1 - m)} ${51 * (1 - m)}) scale(${m})`);
    };
  } };

  /* R05 증감 — 늘어난 만큼 열기구가 떠오른다 (112 → 128명, 14.3%) */
  P.R05 = { L: 4, init(st) {
    const id = uid('r05');
    const b = board(st, '#16305A', `<defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B2E63"/><stop offset="1" stop-color="#3E7FB1"/></linearGradient><clipPath id="${id}c"><path d="M0-15a15 15 0 0 1 15 15C15 8 7 13 5 18H-5C-7 13-15 8-15 0A15 15 0 0 1 0-15Z"/></clipPath></defs><rect width="160" height="90" fill="url(#${id}g)"/>
      <g class="far" fill="#fff" fill-opacity=".16"><ellipse cx="30" cy="20" rx="20" ry="4"/><ellipse cx="120" cy="74" rx="30" ry="5"/><ellipse cx="70" cy="84" rx="24" ry="4"/></g>
      <path d="M0 90V80Q20 72 44 80T92 78T160 82V90Z" fill="#1E5B57"/>
      <g class="bal"><g clip-path="url(#${id}c)"><rect x="-16" y="-16" width="32" height="36" fill="#FFC83D"/><path d="M-5-16h10v36H-5z" fill="#E4572E"/><path d="M-16-16h5v36h-5zM11-16h5v36h-5z" fill="#E4572E"/></g><path d="M-4.4 18L-3 25M4.4 18L3 25" stroke="#F4E1C1" stroke-width=".7"/><rect x="-4" y="25" width="8" height="5.6" rx="1.4" fill="#8A5633"/><path class="fl" d="M0 17.4Q2.6 21 0 24.4Q-2.6 21 0 17.4Z" fill="#FFE08A"/></g>
      <g class="cd"><rect x="60" y="20" width="90" height="50" rx="6" fill="#0B1B3A" opacity=".35" transform="translate(0 2.4)"/><rect x="60" y="20" width="90" height="50" rx="6" fill="#fff"/>${T(68, 32, 5.2, '이번 달 새 회원', '#3B4A63', 800)}${T(67, 52, 18, '128', '#0F1F3D', 900, 'style="letter-spacing:-.05em"')}${T(99, 51.6, 6.4, '명', '#0F1F3D', 900)}
      <g class="up"><rect x="109" y="38.6" width="35" height="14" rx="7" fill="#DDF5E7"/><g class="ar"><path d="M118 41.4l4.6 7.4h-9.2z" fill="#15803D"/></g>${T(125, 48, 6.2, '14.3%', '#14692F', 900, 'style="letter-spacing:-.03em"')}</g>
      ${T(68, 63, 4.4, '지난달 112명보다 16명 늘었어요', '#4B5B75', 800, 'class="bs"')}</g>`);
    return (t) => {
      const out = win(t, 3.55, 3.95), i = eo(win(t, 0, 0.5)), c = b.q('.cd'); op(c, Math.min(i, 1 - out)); tf(c, `translate(0 ${(1 - i) * 8})`);
      const y = 60 - 25 * eio(win(t, 0.8, 2.3)) + Math.sin(t * 2.2) * 1.1; tf(b.q('.bal'), `translate(31 ${y}) rotate(${Math.sin(t * 1.7) * 2.4})`); op(b.q('.bal'), 1 - out); tf(b.q('.fl'), `translate(0 17.4) scale(1 ${1 + 0.35 * Math.sin(t * 23)}) translate(0 -17.4)`);
      tf(b.q('.far'), `translate(${-t * 2} 0)`);
      const p = eo(win(t, 1, 1.5)), u = b.q('.up'); op(u, p); tf(u, `translate(${(1 - p) * 14} 0)`); const j = win(t, 1.5, 1.8); tf(b.q('.ar'), `translate(0 ${-3 * Math.sin(j * Math.PI)})`); op(b.q('.bs'), win(t, 1.6, 2));
    };
  } };

  /* R06 일정 막대 — 트럭이 오늘 자리까지 짐을 싣고 달린다 */
  P.R06 = { L: 7, init(st) {
    const J = [['장소 잡기', 1, 2, '#0F766E'], ['참가팀 모집', 2, 5, '#B45309'], ['물건 준비', 4, 7, '#4338CA'], ['행사 날', 8, 8, '#BE185D']];
    const X0 = 42, W = 13.7, x = (w) => X0 + (w - 1) * W, now = x(5) + W / 2;
    const b = board(st, '#F5F7EC', `<g class="all"><g class="hd">${T(8, 13, 6.2, '동네 벼룩시장 준비', '#25331A', 900)}</g>
      <g class="gr">${Array.from({ length: 8 }, (_, i) => `<rect x="${x(i + 1)}" y="26" width="${W}" height="47" fill="${i % 2 ? '#EBF0DB' : '#fff'}"/>${T(x(i + 1) + W / 2, 23.6, 3.8, `${i + 1}주`, '#4C5B3B', 800, MID)}`).join('')}${J.map(([n], i) => T(8, 34.4 + i * 11.4, 4.6, n, '#25331A', 800)).join('')}</g>
      ${J.map(([, a, z, c], i) => `<g transform="translate(${x(a) + 0.8} ${28.4 + i * 11.4})"><rect class="soft" height="8" rx="4" width="0" fill="${c}" opacity=".3"/><svg class="done" width="0" height="8" overflow="hidden"><rect width="${(z - a + 1) * W - 1.6}" height="8" rx="4" fill="${c}"/></svg></g>`).join('')}
      <g class="bt" transform="translate(${x(8) + W / 2} 62)"><path d="M-6.4 0h12.8v7.4H-6.4z" fill="#BE185D"/><path d="M-7.6-4.4h15.2L6.4 1.4H-6.4z" fill="#F9A8C9"/><path d="M-4.4-4.4h2.9v5.8h-2.9zM1.5-4.4h2.9v5.8H1.5z" fill="#fff"/></g>
      <path d="M0 81h160v9H0z" fill="#6E7A5B"/><path d="M4 85.6h152" stroke="#F5F7EC" stroke-width=".9" stroke-dasharray="6 5"/>
      <g class="tl"><path d="M0 25V76" stroke="#DC2626" stroke-width="1.3"/><rect x="-7.5" y="16.6" width="15" height="7.6" rx="3.8" fill="#DC2626"/>${T(0, 21.9, 4.2, '오늘', '#fff', 900, MID)}</g>
      <g class="tr"><path d="M-17-11.6h13.4V0H-17z" fill="#E7B15C"/><path d="M-13.8-16.4h6.6v4.8h-6.6z" fill="#C98644"/><path d="M-16.4-14.6h2.6v3h-2.6z" fill="#4338CA"/><path d="M-3-8.6h5.2L5.8-4.4V0H-3z" fill="#0F766E"/><path d="M-1.4-7.2h3l2.4 2.8h-5.4z" fill="#D6F3EC"/>${[-12.6, 0.8].map((c) => `<g transform="translate(${c} .6)"><circle r="2.6" fill="#1F2937"/><path class="wh" d="M-1.5 0h3M0-1.5v3" stroke="#E5E7EB" stroke-width=".8"/></g>`).join('')}</g></g>`);
    const soft = b.all('.soft'), done = b.all('.done'), wh = b.all('.wh');
    return (t) => {
      op(b.q('.all'), 1 - win(t, 6.4, 6.95)); rise(b.q('.hd'), t, 0, 0.5); op(b.q('.gr'), win(t, 0.1, 0.5));
      const p = eio(win(t, 3.4, 4.8)), cx = X0 + (now - X0) * p;
      J.forEach(([, a, z], i) => { const w = ((z - a + 1) * W - 1.6) * eo(win(t, 0.5 + i * 0.6, 1.3 + i * 0.6)); soft[i].setAttribute('width', w); done[i].setAttribute('width', t < 3.4 ? 0 : clamp((cx - x(a) - 0.8) / w) * w); });
      const l = b.q('.tl'); op(l, win(t, 3.3, 3.45)); tf(l, `translate(${cx} 0)`);
      const q = -6 + (now - 4 + 12) * eio(win(t, 2.9, 4.8)); tf(b.q('.tr'), `translate(${q} ${80.6 - (t > 2.9 && t < 4.8 ? Math.abs(Math.sin(t * 18)) * 0.5 : 0)})`); wh.forEach((e) => tf(e, `rotate(${q * 22})`));
      const k = ebk(win(t, 2.3, 2.8)); tf(b.q('.bt'), `translate(${x(8) + W / 2} ${66 - 3 * k}) scale(${Math.max(0, k) * 0.86})`);
    };
  } };

  /* R07 요약 세 줄 — 줄마다 그 내용을 뜻하는 물건이 함께 움직인다 */
  P.R07 = { L: 6, init(st) {
    const cup = (c) => `<path d="M-5-5h8.4v6.4a3.6 3.6 0 0 1-3.6 3.6h-1.2A3.6 3.6 0 0 1-5 1.4z" fill="${c}"/><path d="M3.4-3.4h1.4a2 2 0 0 1 0 4.4H3.4" fill="none" stroke="${c}" stroke-width="1.4"/>`;
    const L = [['포장 주문이 두 배로 늘었다', '<path d="M-5-3.6h10l-1 9.6h-8z" fill="#D69A55"/><path d="M-2.4-3.6v-1.6a2.4 2.4 0 0 1 4.8 0v1.6" fill="none" stroke="#8A5633" stroke-width="1.2"/><g class="b2"><path d="M-5-3.6h10l-1 9.6h-8z" fill="#E9B878"/><path d="M-2.4-3.6v-1.6a2.4 2.4 0 0 1 4.8 0v1.6" fill="none" stroke="#8A5633" stroke-width="1.2"/></g>', '#FFF0D9'],
      ['오후 3시가 가장 한가하다', '<circle r="6" fill="#fff" stroke="#3B5B8C" stroke-width="1.5"/><path d="M0 0V-4" stroke="#3B5B8C" stroke-width="1.2" stroke-linecap="round" class="mh"/><path d="M0 0V-2.8" stroke="#E4572E" stroke-width="1.6" stroke-linecap="round" class="hh"/>', '#E1ECFA'],
      ['딸기 케이크가 1위를 했다', '<path d="M-6 5.6V-.6L5.6-3V5.6z" fill="#FFF6EC"/><path d="M-6 1.6L5.6.4V2.8L-6 3.8z" fill="#EC7FA4"/><path d="M-6-.6L5.6-3V-1.2L-6 1z" fill="#fff"/><g class="sb"><path d="M0-2.4Q-3.6-5.6-2-7.4T0-7.4T2-7.4T0-2.4Z" fill="#DC2626"/><path d="M-1.6-7.6L0-9L1.6-7.6" fill="none" stroke="#15803D" stroke-width="1.1" stroke-linecap="round"/></g>', '#FDE4EC']];
    const b = board(st, '#FBF8F1', `<g class="all"><g class="hd">${T(10, 13, 6.2, '11월 요약', '#1F2A26', 900)}</g>
      ${L.map(([s, ic, bg], i) => `<g class="ln"><rect x="10" y="${19 + i * 16}" width="140" height="13.6" rx="4" fill="#fff"/><g transform="translate(18 ${25.8 + i * 16})"><rect x="-4" y="-4" width="8" height="8" rx="2" fill="#E4EFEA"/><rect class="bx" x="-4" y="-4" width="8" height="8" rx="2" fill="#0F766E"/><g transform="scale(.8)">${tick('#fff', 2.4)}</g></g>${T(27, 27.8 + i * 16, 6, s, '#1F2A26', 800)}<path d="M128 ${19 + i * 16}h18a4 4 0 0 1 4 4v5.6a4 4 0 0 1-4 4h-18z" fill="${bg}"/><g transform="translate(139 ${26.2 + i * 16}) scale(.82)">${ic}</g></g>`).join('')}
      <g class="nx"><rect y="68" width="160" height="22" fill="#12211F"/><rect x="10" y="73.4" width="27" height="11" rx="5.5" fill="#FFD34E"/>${T(23.5, 80.8, 4.8, '다음 할 일', '#12211F', 900, MID)}${T(42, 81.6, 7.4, '오후 3시 반값 커피', '#fff', 900)}<g transform="translate(140 80.4) scale(1.15)">${cup('#fff')}<g class="st" stroke="#FFD34E" stroke-width="1.1" stroke-linecap="round" fill="none"><path d="M-3-7q1.4-1.4 0-3"/><path d="M.6-7q1.4-1.4 0-3"/></g></g></g></g>`);
    const ln = b.all('.ln'), bx = b.all('.bx'), tk = b.all('.tk');
    return (t) => {
      rise(b.q('.hd'), t, 0, 0.5); op(b.q('.all'), 1 - win(t, 5.4, 5.95));
      ln.forEach((e, i) => { const a = 0.5 + i * 0.7, p = eo(win(t, a, a + 0.4)); op(e, p); tf(e, `translate(${(1 - p) * -14} 0)`); op(bx[i], win(t, a + 0.3, a + 0.4)); draw(tk[i], win(t, a + 0.35, a + 0.6), 10); op(tk[i], win(t, a + 0.35, a + 0.4)); });
      tf(b.q('.b2'), `translate(${6 * ebk(win(t, 0.9, 1.3))} 1)`); const h = eio(win(t, 1.3, 2)); tf(b.q('.mh'), `rotate(${1080 * h})`); tf(b.q('.hh'), `rotate(${90 * h})`);
      const s = win(t, 1.9, 2.3); op(b.q('.sb'), s * 4); tf(b.q('.sb'), `translate(0 ${-9 * (1 - ebk(s))})`);
      tf(b.q('.nx'), `translate(0 ${24 * (1 - eo(win(t, 3, 3.6)))})`); tf(b.q('.st'), `translate(0 ${Math.sin(t * 3) * 0.7})`);
    };
  } };
}
