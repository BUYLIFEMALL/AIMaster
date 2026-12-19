// © BUYLIFE. 강의 카드 장면 L01~L05 (AIMaster 자체 그림). 좌표는 가로 160 × 세로 90.
import { kit } from './scene-kit.js';
export function register(P, H) {
  const { clamp, eo, eio, ebk, win } = H;
  const { num, board, op, tf, T, MID, rise, uid, pop } = kit(H);
  const lerp = (a, b, p) => a + (b - a) * p;
  const apple = '<path d="M0-2.6C-1.6-3.8-4-2.6-3.8 .4C-3.6 3-1.6 4 0 3.2C1.6 4 3.6 3 3.8 .4C4-2.6 1.6-3.8 0-2.6Z" fill="#E03131"/><path d="M0-2.8Q0-4.4 1-5" stroke="#7C4A21" stroke-width=".8" fill="none" stroke-linecap="round"/><path d="M.6-4Q2.4-5.6 3.6-4.4Q2.2-3 .6-4Z" fill="#2F9E44"/>';

  /* L01 수식 — 위에서 글자가 자리를 옮길 때 아래 저울의 사과도 똑같이 빠진다 (2x + 3 = 11, x = 4) */
  P.L01 = { L: 7.4, init(st) {
    const bag = `<path d="M-6-9Q-8 0-6.6 4.4Q0 6.4 6.6 4.4Q8 0 6-9Q0-7 -6-9Z" fill="#F59F00"/><path d="M-6-9Q-3-12.6 0-9.4Q3-12.6 6-9Q0-6.8-6-9Z" fill="#D9480F"/>${T(0, 2.4, 8, 'x', '#fff', 900, MID)}`;
    const R = [[-14, 0], [-7, 0], [0, 0], [7, 0], [14, 0], [-10.5, -6.6], [-3.5, -6.6], [3.5, -6.6], [10.5, -6.6], [-3.5, -13.2], [3.5, -13.2]];
    const b = board(st, '#E6F4EA', `<g class="all"><g class="eq" font-size="19" font-weight="900" text-anchor="middle"><text class="e" x="38" y="27" fill="#1B4332">2x</text><text class="pl" fill="#D9480F">+ 3</text><text class="e" x="93" y="27" fill="#1B4332">=</text><text class="el" y="27" fill="#1B4332">11</text><text class="mi" y="27" fill="#D6336C">− 3</text><text class="ei" x="112" y="27" fill="#1C7ED6">8</text></g>
      <g class="an"><rect x="50" y="8" width="60" height="26" rx="8" fill="#1B4332"/>${T(80, 27.6, 19, 'x = 4', '#FFE066', 900, MID)}</g>
      <path d="M80 48V82" stroke="#7C4A21" stroke-width="3.4"/><path d="M66 84Q80 76 94 84Z" fill="#7C4A21"/><g class="bm"><path d="M34 48H126" stroke="#9A5B25" stroke-width="3.4" stroke-linecap="round"/><circle cx="80" cy="48" r="3.6" fill="#FFD43B"/></g>
      <g class="lp"><path d="M-18 0L0-23L18 0" fill="none" stroke="#9A5B25" stroke-width=".8"/><path d="M-20 0H20Q18 6 0 6T-20 0Z" fill="#40916C"/><g class="b1">${bag}</g><g class="b2">${bag}</g>${[0, 1, 2].map((i) => `<g class="al">${apple}</g>`).join('')}</g>
      <g class="rp"><path d="M-20 0L0-23L20 0" fill="none" stroke="#9A5B25" stroke-width=".8"/><path d="M-22 0H22Q20 6 0 6T-22 0Z" fill="#40916C"/>${R.map(([x, y]) => `<g class="ar" data-x="${x}" data-y="${y - 3.6}">${apple}</g>`).join('')}</g></g>`);
    const ar = b.all('.ar'), al = b.all('.al'), e = b.all('.e');
    return (t) => {
      op(b.q('.all'), 1 - win(t, 6.9, 7.35)); e.forEach((x, i) => rise(x, t, 0.2 + i * 0.6, 0.6 + i * 0.6, 8)); const pl = b.q('.pl'), el = b.q('.el'), mi = b.q('.mi');
      const h = eio(win(t, 2.2, 3.4)), x = lerp(67, 131, h), y = 27 - Math.pow(Math.sin(h * Math.PI), 0.45) * 16, past = x > 93, gone = win(t, 4, 4.3); pl.setAttribute('x', x); pl.setAttribute('y', y); mi.setAttribute('x', x); mi.setAttribute('y', y); op(pl, past ? 0 : win(t, 0.5, 0.9)); op(mi, past ? 1 - gone : 0);
      el.setAttribute('x', 112 ); op(el, win(t, 1.1, 1.5) * (1 - gone)); op(b.q('.ei'), win(t, 4.1, 4.5)); const k = Math.max(0, ebk(win(t, 5.3, 5.8))); e.forEach((q) => { if (t > 5) op(q, 1 - win(t, 5.2, 5.4)); }); if (t > 5) op(b.q('.ei'), 1 - win(t, 5.2, 5.4)); op(b.q('.an'), win(t, 5.3, 5.4)); tf(b.q('.an'), `translate(${80 * (1 - k)} ${21 * (1 - k)}) scale(${k})`);
      const a = t > 2.2 && t < 4.6 ? Math.sin((t - 2.2) * 5) * 2.2 * (1 - win(t, 3.6, 4.6)) : 0, s = Math.sin(a * Math.PI / 180) * 44; tf(b.q('.bm'), `rotate(${a} 80 48)`); tf(b.q('.lp'), `translate(36 ${72 - s})`); tf(b.q('.rp'), `translate(124 ${72 + s})`);
      const sp = eio(win(t, 5.2, 5.8)), o = eo(win(t, 0.3, 0.8)); op(b.q('.lp'), o); op(b.q('.rp'), win(t, 1, 1.5)); tf(b.q('.b1'), `translate(-11 -4.6)`); tf(b.q('.b2'), `translate(${lerp(3, 6, sp)} -4.6)`);
      const out = eio(win(t, 2.7, 3.5)); al.forEach((q, i) => { op(q, 1 - win(out, 0.6, 1)); tf(q, `translate(${[12, 18, 15][i]} ${[-3.6, -3.6, -10][i] - out * 26})`); }); ar.forEach((q, i) => { const r = i >= 8; op(q, r ? 1 - win(out, 0.6, 1) : 1); const xx = +q.dataset.x, gx = (i % 4) * 6.6 - (i < 4 ? 0 : 0), L = [-18, -11.4, -18, -11.4, 5, 11.6, 5, 11.6][i], Y = [-3.6, -3.6, -10.2, -10.2, -3.6, -3.6, -10.2, -10.2][i]; tf(q, r ? `translate(${xx} ${+q.dataset.y - out * 26})` : `translate(${lerp(xx, L, sp)} ${lerp(+q.dataset.y, Y, sp)})`); });
    };
  } };

  /* L02 그래프 — 농구공이 날아간 길이 곧 곡선이 된다 (y = −0.2x² + 2x + 1) */
  P.L02 = { L: 6, init(st) {
    const f = (x) => -0.2 * x * x + 2 * x + 1, X = (x) => 24 + x * 13, Y = (y) => 78 - y * 9.6;
    const b = board(st, '#EAF1FB', `<g class="all"><g class="gr">${Array.from({ length: 11 }, (_, i) => `<path d="M${X(i)} 14V78" stroke="#C9D8EE" stroke-width=".6"/>`).join('')}${[3, 4, 5, 6].map((v) => `<path d="M24 ${Y(v)}H154" stroke="#C9D8EE" stroke-width=".6"/>${T(20, Y(v) + 1.6, 4.2, v, '#4A5F80', 800, 'text-anchor="end"')}`).join('')}<path d="M24 12V78H156" fill="none" stroke="#1E2F4D" stroke-width="1.4"/>${[0, 2, 4, 6, 8, 10].map((v) => T(X(v), 84.6, 4.2, v, '#4A5F80', 800, MID)).join('')}${T(28, 11, 4.6, '공 높이', '#1E2F4D', 900)}${T(X(7.6), 75.4, 4.6, '가로 거리', '#1E2F4D', 900, MID)}</g>
      <g class="hp"><path d="M${X(10) + 2} 78V28" stroke="#475569" stroke-width="2"/><rect x="${X(9) + 9}" y="30" width="3" height="20" rx="1" fill="#fff" stroke="#475569" stroke-width=".8"/><path d="M${X(9) - 6} ${Y(f(9))}H${X(9) + 9}" stroke="#E8590C" stroke-width="2" stroke-linecap="round"/><path class="net" d="M${X(9) - 5} ${Y(f(9))}l2 9h7l2-9M${X(9) - 2} ${Y(f(9))}l1.4 9M${X(9) + 3} ${Y(f(9))}l-1.4 9" fill="none" stroke="#94A3B8" stroke-width=".8"/></g>
      <path class="cv" fill="none" stroke="#1C7ED6" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <g class="tp"><path d="M${X(5)} ${Y(6)}V78" stroke="#2F9E44" stroke-width="1" stroke-dasharray="2 2"/><circle cx="${X(5)}" cy="${Y(6)}" r="2.6" fill="#2F9E44"/><rect x="${X(5) - 21}" y="${Y(6) + 5}" width="42" height="9" rx="4.5" fill="#2F9E44"/>${T(X(5), Y(6) + 11.4, 5, '가장 높은 점', '#fff', 900, MID)}</g>
      <g class="bl"><circle r="5" fill="#F76707"/><path d="M-5 0H5M0-5V5M-3.6-3.5Q0 0-3.6 3.5M3.6-3.5Q0 0 3.6 3.5" fill="none" stroke="#7C2D12" stroke-width=".7"/></g>
      <g class="kid" transform="translate(-2 0)"><circle cx="12" cy="61" r="4" fill="#F2B48C"/><path d="M8 60.6q0-5 4-5t4 4z" fill="#3B2314"/><path d="M12 66V74" stroke="#4338CA" stroke-width="6" stroke-linecap="round"/><path class="am" stroke="#F2B48C" stroke-width="2.2" stroke-linecap="round"/><path d="M11 75l-2 8M13 75l2 8" stroke="#1E2F4D" stroke-width="2.6" stroke-linecap="round"/></g></g>`);
    return (t) => {
      op(b.q('.all'), 1 - win(t, 5.5, 5.95)); op(b.q('.gr'), win(t, 0, 0.5)); op(b.q('.hp'), win(t, 0.1, 0.5)); const k = win(t, 0.5, 3.8) * 9, d = t > 3.8 ? win(t, 3.8, 4.5) : 0; let s = ''; for (let i = 0; i <= 60 * k / 9; i++) { const x = i * 9 / 60; s += `${i ? 'L' : 'M'}${X(x).toFixed(2)} ${Y(f(x)).toFixed(2)}`; } if (k > 0) s += `L${X(k)} ${Y(f(k))}`; b.q('.cv').setAttribute('d', s || 'M0 0'); op(b.q('.cv'), k > 0 ? 1 : 0);
      const y = d ? Y(f(9)) + (73 - Y(f(9))) * d * d : Y(f(k)), bn = t > 4.5 ? Math.abs(Math.sin((t - 4.5) * 6)) * 9 * Math.exp(-(t - 4.5) * 2.4) : 0; tf(b.q('.bl'), `translate(${X(k)} ${y - bn}) rotate(${k * 70})`); pop(b.q('.tp'), t, 2.35, 2.75, X(5), Y(6)); tf(b.q('.net'), `translate(0 ${Math.sin(win(t, 3.8, 4.2) * Math.PI) * 1.6})`);
      const up = t < 0.5 ? 0 : 1; b.q('.am').setAttribute('d', up ? 'M12 67L21 60' : 'M12 67L19 68');
    };
  } };

  /* L03 비율 막대 — 화단 다섯 칸 가운데 세 칸에 꽃이 핀다 */
  P.L03 = { L: 5, init(st) {
    const X = (i) => 12 + i * 27.2, fl = (c) => `<path d="M0 0V-11" stroke="#2F9E44" stroke-width="1.6"/><path d="M0-3Q5-7 6-2Q3 0 0-3Z" fill="#40C057"/><g transform="translate(0 -13)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-3" rx="2.3" ry="3.2" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="1.8" fill="#FFE066"/></g>`;
    const b = board(st, '#E3F4FF', `<g class="all"><rect y="66" width="160" height="24" fill="#A9D97C"/><g class="hd">${T(80, 14, 7.2, '화단 다섯 칸 중 꽃이 핀 칸', '#1B4332', 900, MID)}</g>
      <rect x="10" y="42" width="140" height="26" rx="3" fill="#7C4A21"/><rect x="12" y="46" width="136" height="20" fill="#A0693B"/>
      ${[0, 1, 2].map((i) => `<g class="c"><rect x="${X(i)}" y="46" width="27.2" height="20" fill="#FFD43B"/>${[5, 13.6, 22].map((d, k) => `<g transform="translate(${X(i) + d} 62)"><g class="f">${fl(['#F06595', '#E8590C', '#7950F2'][(i + k) % 3])}</g></g>`).join('')}</g>`).join('')}
      ${[1, 2, 3, 4].map((i) => `<rect class="dv" x="${X(i) - 1}" y="42" width="2" height="26" fill="#5B3314"/>`).join('')}
      <g class="fr"><rect x="36" y="72.4" width="88" height="15" rx="7.5" fill="#1B4332"/>${T(80, 83.2, 9.6, '0/5', '#FFE066', 900, `${MID} class="tx" style="font-variant-numeric:tabular-nums"`)}</g></g>`);
    const c = b.all('.c'), dv = b.all('.dv');
    return (t) => {
      op(b.q('.all'), 1 - win(t, 4.6, 4.95)); rise(b.q('.hd'), t, 0.1, 0.5); dv.forEach((e, i) => { const p = eo(win(t, 0.6 + i * 0.17, 0.8 + i * 0.17)); op(e, p); tf(e, `translate(0 ${-12 * (1 - p)})`); });
      let n = 0; c.forEach((e, i) => { const a = 1.4 + i * 0.5; if (t >= a + 0.2) n = i + 1; op(e.firstElementChild, win(t, a, a + 0.25)); e.querySelectorAll('.f').forEach((f, k) => { const p = Math.max(0, ebk(win(t, a + 0.05 + k * 0.09, a + 0.45 + k * 0.09))); tf(f, `scale(${p}) rotate(${Math.sin(t * 2 + i + k) * 3})`); }); });
      const p = eo(win(t, 3.1, 3.7)); b.q('.tx').textContent = p >= 1 ? '3/5 = 60%' : p > 0 ? `${Math.round(60 * p)}%` : `${n}/5`;
    };
  } };

  /* L04 동전 확률 — 던진 동전이 앞·뒤 유리 통에 쌓인다 (예시 결과 앞 53 · 뒤 47) */
  P.L04 = { L: 6, init(st) {
    const seq = []; let a = 0, z = 0, s = 7; for (let i = 0; i < 100; i++) { s = (s * 1103515245 + 12345) % 2147483648; let v = s / 2147483648 < 0.53 ? 1 : 0; if (a >= 53) v = 0; if (z >= 47) v = 1; v ? a++ : z++; seq.push(a); }
    const jar = (x, n, c) => `<g><rect x="${x}" y="24" width="30" height="56" rx="3" fill="#fff" opacity=".55"/><g class="pl" transform="translate(${x} 0)"></g><path d="M${x} 22V77a3 3 0 0 0 3 3h24a3 3 0 0 0 3-3V22" fill="none" stroke="#5C7CFA" stroke-width="1.8" stroke-linecap="round"/>${T(x + 15, 87.4, 6, n, '#1E2A5A', 900, MID)}</g>`;
    const b = board(st, '#E5EAFF', `<g class="all">${T(6, 13, 6.4, '동전 100번 던지기', '#1E2A5A', 900, 'class="hd"')}${jar(62, '앞면')}${jar(110, '뒷면')}${T(77, 20, 8, '0', '#C2410C', 900, `class="na" ${MID} style="font-variant-numeric:tabular-nums"`)}${T(125, 20, 8, '0', '#0F766E', 900, `class="nz" ${MID} style="font-variant-numeric:tabular-nums"`)}
      <g class="hf"><path d="M56 27.6H146" stroke="#E03131" stroke-width="1.4" stroke-dasharray="3 2"/>${T(154, 29.4, 5, '50', '#E03131', 900, MID)}</g>
      <path d="M14 76Q16 62 28 62H40Q44 66 38 68H30" fill="none" stroke="#F2B48C" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 90V80Q8 74 18 74L24 90Z" fill="#4338CA"/><g class="cn"><ellipse class="e1" rx="7" fill="#F59F00"/><ellipse class="e2" rx="5.4" fill="#FFD43B"/></g>
      <g class="tm"><rect x="10" y="20" width="34" height="11" rx="5.5" fill="#1E2A5A"/>${T(27, 28, 6, '0번', '#fff', 900, `class="tt" ${MID} style="font-variant-numeric:tabular-nums"`)}</g></g>`);
    const pl = b.all('.pl'); pl.forEach((g, j) => { g.innerHTML = Array.from({ length: 60 }, (_, i) => `<ellipse cx="${8 + (i % 2) * 14}" cy="${77 - Math.floor(i / 2) * 2}" rx="6.4" ry="1.9" fill="${j ? '#20A48C' : '#F08C00'}" stroke="${j ? '#0B6F64' : '#B45309'}" stroke-width=".5"/>`).join(''); }); const kids = pl.map((g) => [...g.children]);
    return (t) => {
      op(b.q('.all'), win(t, 0, 0.4) * (1 - win(t, 5.5, 5.95))); const n = Math.floor(100 * Math.pow(win(t, 0.6, 3.6), 1.5) + 1e-6), A = n ? seq[n - 1] : 0, Z = n - A; kids[0].forEach((e, i) => op(e, i < A ? 1 : 0)); kids[1].forEach((e, i) => op(e, i < Z ? 1 : 0));
      b.q('.na').textContent = A; b.q('.nz').textContent = Z; b.q('.tt').textContent = `${n}번`; const go = t > 0.6 && t < 3.6, c = go ? (t - 0.6) * 3 % 1 : 0, y = 56 - Math.sin(c * Math.PI) * 22, k = go ? Math.cos(t * 26) : 0.35; tf(b.q('.cn'), `translate(40 ${y})`); b.q('.e1').setAttribute('ry', Math.max(0.8, Math.abs(k) * 7)); b.q('.e2').setAttribute('ry', Math.max(0.3, Math.abs(k) * 5.4)); op(b.q('.hf'), win(t, 3.7, 4.1));
    };
  } };

  /* L05 칠판 손글씨 — 자음·모음을 진짜 획 순서대로 쓴다 «봄이 온다» */
  P.L05 = { L: 5.4, init(st) {
    const J = { ㅂ: ['M0 0V1', 'M1 0V1', 'M0 .46H1', 'M0 1H1'], ㅗ: ['M.5 0V.8', 'M-.25 1H1.25'], ㅁ: ['M0 0V1', 'M0 0H1V1', 'M0 1H1'], ㅇ: ['M.5 0C-.18 0-.18 1 .5 1C1.18 1 1.18 0 .5 0'], ㅣ: ['M0 0V1'], ㄴ: ['M0 0V1H1'], ㄷ: ['M0 0H1', 'M0 0V1H1'], ㅏ: ['M0 0V1', 'M0 .48H.5'] };
    const W = [['ㅂ', 22, 20, 14, 10], ['ㅗ', 22, 33, 14, 7], ['ㅁ', 22, 45, 14, 10], ['ㅇ', 49, 25, 14, 18], ['ㅣ', 69, 19, 1, 36], ['ㅇ', 93, 19, 13, 11], ['ㅗ', 92, 32, 15, 7], ['ㄴ', 92, 45, 15, 9], ['ㄷ', 119, 25, 13, 18], ['ㅏ', 138, 19, 12, 36]];
    const S = W.flatMap(([j, x, y, w, h]) => J[j].map((d) => { let k = 0; const ab = d.replace(/([MLHVC])([^MLHVC]*)/g, (_, c, n) => { const v = (n.match(/-?\d*\.?\d+/g) || []).map(Number); if (c === 'H') return `H${x + v[0] * w}`; if (c === 'V') return `V${y + v[0] * h}`; return c + v.map((q, i) => (i % 2 ? y + q * h : x + q * w)).join(' '); }); return ab; }));
    const id = uid('l05');
    const b = board(st, '#7C4A21', `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 -3.2 2.35" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter><rect x="5" y="5" width="150" height="72" rx="2" fill="#1F5B46"/><ellipse cx="50" cy="60" rx="40" ry="9" fill="#2A6B54" opacity=".6"/><ellipse cx="118" cy="18" rx="30" ry="7" fill="#2A6B54" opacity=".5"/><g class="all"><g filter="url(#${id})">${S.map((d) => `<path class="k" d="${d}" fill="none" stroke="#FFFDF2" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>`).join('')}<g class="fl" fill="none" stroke="#FFC9DE" stroke-width="1.8" stroke-linecap="round">${[[30, 67], [70, 67], [110, 67]].map(([x, y], i) => `<g class="bl" data-p="${x} ${y}"><path d="M0-4C-3-8-7-3-3-1C-8 1-4 6 0 3C4 6 8 1 3-1C7-3 3-8 0-4Z" stroke="${['#FFC9DE', '#FFE066', '#A5D8FF'][i]}"/><path d="M0-1V0" stroke="#fff"/></g>`).join('')}</g></g>
      <g class="ck"><path d="M0 0L3-7L7.4-5L4.4 1.6Q1 2.6 0 0Z" fill="#fff"/><path d="M3-7L7.4-5L8-6.6L3.6-8.6Z" fill="#E7E5DA"/></g></g><rect x="5" y="77" width="150" height="6" rx="1" fill="#A86F3A"/><rect x="18" y="75" width="12" height="2.6" rx="1.3" fill="#FFC9DE"/><rect x="34" y="75" width="9" height="2.6" rx="1.3" fill="#fff"/><rect x="124" y="72.4" width="18" height="5" rx="1" fill="#334155"/>`);
    const k = b.all('.k'), bl = b.all('.bl'); let len = null;
    return (t) => {
      if (!len) { len = k.map((e) => { try { return e.getTotalLength(); } catch (x) { return 20; } }); } const gap = 5, sum = len.reduce((a, c) => a + c + gap, 0); let u = win(t, 0.4, 3.7) * sum, pt = null; k.forEach((e, i) => { const p = clamp(u / len[i]); e.setAttribute('stroke-dashoffset', 100 * (1 - p)); op(e, p > 0 ? 1 : 0); if (u > 0 && u <= len[i] + gap) { try { pt = e.getPointAtLength(p * len[i]); } catch (x) { pt = null; } } u -= len[i] + gap; });
      const c = b.q('.ck'); op(c, t > 0.2 && t < 3.75 ? 1 : 0); tf(c, pt ? `translate(${pt.x} ${pt.y})` : 'translate(22 20)'); bl.forEach((e, i) => { const p = Math.max(0, ebk(win(t, 3.7 + i * 0.15, 4.1 + i * 0.15))); op(e, p); tf(e, `translate(${e.dataset.p}) scale(${p * 1.1})`); }); op(b.q('.all'), 1 - win(t, 5, 5.35));
    };
  } };
}
