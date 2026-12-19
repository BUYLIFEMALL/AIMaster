// © BUYLIFE. 사람이 움직이는 카드 장면 L09 D01 D03 D04 D05 (AIMaster 자체 그림). 좌표는 가로 160 × 세로 90.
import { kit } from './scene-kit.js';
export function register(P, H) {
  const { eo, eio, ebk, win } = H;
  const { board, op, tf, T, MID, rise, person, feet, pose, walk, pop } = kit(H);
  const lerp = (a, b, p) => a + (b - a) * p, tag = (x, y, w, s, bg, fg = '#fff') => `<rect x="${x}" y="${y}" width="${w}" height="9" rx="4.5" fill="${bg}"/>${T(x + w / 2, y + 6.5, 5, s, fg, 900, MID)}`;
  const bubble = (x, y, w, h, tx, fill = '#fff') => `<path d="M${x + 4} ${y}h${w - 8}a4 4 0 0 1 4 4v${h - 8}a4 4 0 0 1-4 4H${tx + 4}l-5 5 1-5H${x + 4}a4 4 0 0 1-4-4v-${h - 8}a4 4 0 0 1 4-4z" fill="${fill}"/>`;

  /* L09 사례 재연 — 비 맞은 손님이 들어오면 수건부터 건넨다 */
  P.L09 = { L: 8, init(st) {
    const books = (y, k) => Array.from({ length: 13 }, (_, i) => `<rect x="${95 + i * 4.6}" y="${y + (i * k) % 4}" width="3.6" height="${12 - (i * k) % 4}" fill="${['#E4572E', '#0F766E', '#F59F00', '#4338CA', '#BE185D'][(i + k) % 5]}"/>`).join('');
    const b = board(st, '#2B4C5C', `<g class="cam"><rect x="-10" y="-10" width="180" height="110" fill="#F3DFC1"/><g class="far"><rect x="-6" y="18" width="60" height="58" fill="#5B7C8D"/><g class="rn" stroke="#CFE6F2" stroke-width="1" stroke-linecap="round">${Array.from({ length: 16 }, (_, i) => `<path d="M${(i * 13) % 56 - 2} ${28 + (i * 17) % 36}l-1.6 6"/>`).join('')}</g><path d="M24 18V76M-6 46H54" stroke="#8A5A33" stroke-width="3"/><rect x="-6" y="18" width="60" height="58" fill="none" stroke="#8A5A33" stroke-width="4"/></g>
      <g class="mid"><rect x="92" y="16" width="66" height="32" fill="#8A5A33"/>${books(18, 5)}${books(34, 3)}</g><rect x="-10" y="74" width="180" height="26" fill="#B98455"/>
      <g transform="translate(226 0) scale(-1 1)" class="sf">${person({ coat: '#0F766E', pants: '#26324A', shoe: '#1E293B', hair: '#3B2314', mid: '<path d="M-4-9H4V2H-4Z" fill="#FFF1DC"/>' })}</g>
      <path d="M86 56h36v22H86z" fill="#9A5B25"/><path d="M83 52h42v5H83z" fill="#C98644"/><g class="tw"><rect x="-7" y="-5" width="14" height="5" rx="2" fill="#38BDF8"/><path d="M-7-2.6H7" stroke="#fff" stroke-width="1"/></g>
      <g class="gs">${person({ coat: '#E4572E', pants: '#334155', shoe: '#1E293B', hair: '#241811' })}<g class="dr" fill="#3B82F6">${'<path d="M0-2.6Q2 0 0 1.4Q-2 0 0-2.6Z"/>'.repeat(3)}</g></g><g class="b1">${bubble(28, 19, 54, 17, 60)}${T(55, 26.4, 5.6, '잠깐 비 좀', '#14202B', 900, MID)}${T(55, 33, 5.6, '피해도 될까요?', '#14202B', 900, MID)}</g></g>
      <g class="hd"><rect x="5" y="3.4" width="18" height="10" rx="5" fill="#FFD166"/>${T(14, 10.2, 4.8, '상황', '#14202B', 900, MID)}<rect x="25" y="3.4" width="80" height="10" rx="5" fill="#14202B"/>${T(65, 10.4, 5.2, '비 맞은 손님이 뛰어 들어온다', '#fff', 900, MID)}</g><g class="b2"><rect x="18" y="79" width="124" height="10" rx="5" fill="#0F766E"/>${T(80, 86.2, 5.8, '답: 그럼요, 수건부터 드릴게요', '#fff', 900, MID)}</g>`);
    const gs = b.q('.gs .pp'), sf = b.q('.sf .pp'), dr = [...b.q('.dr').children], rn = [...b.q('.rn').children];
    return (t) => {
      op(b.s, 1 - win(t, 7.7, 7.98)); const p = win(t, 0, 4), x = -8 + 72 * p, hop = win(t, 4.2, 4.8), j = Math.sin(hop * Math.PI), talk = t > 5.6;
      if (t < 4) walk(gs, x, 80, 10, { lean: 7 }); else pose(gs, { x: 64, y: 80 - j * 5, f: feet(64, 10), hip: 15 - (hop > 0.85 && hop < 1 ? 2 : 0), lean: 2, h1: [74 + Math.sin(t * 5) * (talk ? 1 : 0), talk ? 60 : 66], h2: [62, 66] });
      tf(b.q('.far'), `translate(${-6 * p} 0)`); tf(b.q('.mid'), `translate(${10 - 10 * p} 0)`); rn.forEach((e, i) => tf(e, `translate(0 ${((t * 34 + i * 7) % 18) - 9})`));
      const d = win(t, 5.0, 5.3), hold = t > 5.3 && t < 5.44, sh = t > 5.44 ? Math.sin((t - 5.44) * 50) * Math.exp(-(t - 5.44) * 9) * 0.8 : 0; op(b.q('.tw'), win(t, 4.7, 4.85)); tf(b.q('.tw'), `translate(${lerp(106, 95, d)} ${lerp(42, 52, d * d)}) scale(${hold ? 1.15 : 1} ${hold ? 0.7 : 1})`);
      pose(sf, { x: 108, y: 80, hip: 15, f: [[106, 0], [111, 0]], h1: [lerp(118, 128, d), lerp(58, 50, win(t, 4.6, 4.9))], h2: [112, 66] });
      const hx = t < 4 ? x : 64; dr.forEach((e, i) => { const c = (t * 1.2 + i * 0.33) % 1; tf(e, `translate(${hx - 8 + i * 7} ${48 + c * 24})`); op(e, (1 - c) * (1 - win(t, 5.6, 6.4))); });
      const z = 1 + 0.15 * eio(win(t, 5.8, 7.6)); tf(b.q('.cam'), `translate(${68 + sh} ${52 + sh}) scale(${z}) translate(-68 -52)`); pop(b.q('.b1'), t, 5.7, 6, 62, 40); rise(b.q('.hd'), t, 0.1, 0.5); rise(b.q('.b2'), t, 6.6, 7, 12);
    };
  } };

  /* D01 발 고정 걷기 — 눈밭에 찍힌 발자국이 그 증거다 */
  P.D01 = { L: 4.6, init(st) {
    const S = 12, house = (x, c) => `<g transform="translate(${x} 70)"><rect x="-13" y="-22" width="26" height="24" fill="${c}"/><path d="M-16-21L0-34L16-21Z" fill="#6D4C41"/><path d="M-16-21L0-34L16-21H12Q6-26 0-28Q-6-26-12-21Z" fill="#fff"/><rect x="-5" y="-12" width="9" height="14" fill="#5D4037"/><circle cx="8" cy="-13" r="2.4" fill="#FFE08A"/></g>`;
    const b = board(st, '#CFE6F5', `<g class="m1"><path d="M-10 62L20 30L44 54L76 24L110 56L140 34L190 66V90H-10Z" fill="#A9CBE2"/><path d="M14 36L20 30L27 37L22 36L19 39ZM69 31L76 24L84 32L78 31L74 35ZM134 39L140 34L148 40L142 39Z" fill="#fff"/></g><g class="m2">${[10, 66, 122, 178].map((x, i) => house(x, ['#E8A87C', '#85B79D', '#D98880', '#E8A87C'][i])).join('')}</g><rect y="70" width="160" height="20" fill="#F8FCFF"/>
      ${Array.from({ length: 14 }, (_, k) => `<ellipse class="fp" cx="${k * S + S / 2 + 1.4 - 12}" cy="${80.2 + (k % 2) * 1.2}" rx="4" ry="1.5" fill="#9DBFD6"/>`).join('')}<g class="pn"><path d="M0 0L-3 4.4H3Z" fill="#E03131"/></g>${person({ coat: '#1D4ED8', pants: '#1E293B', shoe: '#7C2D12', hair: '#5B3A1E', hat: '<path d="M-5.6-22.6Q-5-29 1-29T7-23.4L9.4-22.4H-5.6Z" fill="#1E3A8A"/>', mid: '<path d="M-5-13L5-1" stroke="#7C4A21" stroke-width="1.6"/><rect x="-9" y="-4" width="9" height="8" rx="1.4" fill="#B4762F"/>' })}
      ${tag(6, 6, 34, '발은 그대로', '#E03131')}`);
    const g = b.q('.pp'), fp = b.all('.fp');
    return (t) => {
      const x = -8 + 104 * Math.min(1, t / 4.2), f = walk(g, x, 80, S, { lean: 3 }); fp.forEach((e) => op(e, +e.getAttribute('cx') - 1.4 < x + S / 2 - 1 ? 1 : 0)); const s = f[0][2] ? f[0] : f[1]; tf(b.q('.pn'), `translate(${s[0] + 1.4} 83.4)`);
      tf(b.q('.m1'), `translate(${-x * 0.06} 0)`); tf(b.q('.m2'), `translate(${-x * 0.22} 0)`); op(b.s, win(t, 0, 0.15));
    };
  } };

  /* D03 타격 멈춤 — 떡메가 닿는 순간 한 박자 멈춘다 */
  P.D03 = { L: 2.2, init(st) {
    const b = board(st, '#7A2E1D', `<g class="cam"><rect x="-10" y="-10" width="180" height="110" fill="#F2C078"/><rect x="-10" y="72" width="180" height="30" fill="#C98644"/><circle cx="30" cy="24" r="12" fill="#FFE8B8"/>
      <path d="M82 62H126L120 82H88Z" fill="#8A5A33"/><ellipse cx="104" cy="62" rx="24" ry="5" fill="#6B3F22"/><path class="ck" fill="#FFFDF5"/><g class="kd">${person({ coat: '#2F6FB0', pants: '#F1F3F5', pants2: '#CED4DA', shoe: '#5B3314', hair: '#241811', hat: '<path d="M-5.4-23Q0-26 6.4-23.4" stroke="#fff" stroke-width="2.4" fill="none"/>' })}</g><g class="ml"><path d="M-46 0H0" stroke="#A86F3A" stroke-width="3.6" stroke-linecap="round"/><rect x="-6" y="-12" width="13" height="24" rx="3" fill="#D69A55"/><path d="M-6-7H7M-6 7H7" stroke="#A86F3A" stroke-width="1.4"/></g><g class="bt" stroke="#fff" stroke-width="2.4" stroke-linecap="round">${[-76, -50, 50, 76].map((a) => `<path d="M0-24V-32" transform="rotate(${a})"/>`).join('')}</g></g><g class="kw">${T(0, 8, 24, '쿵!', '#C92A2A', 900, `${MID} stroke="#fff" stroke-width="3" paint-order="stroke"`)}</g>
      <g class="ps"><rect x="118" y="6" width="36" height="11" rx="5.5" fill="#7A2E1D"/><path d="M125 9v5M128.4 9v5" stroke="#FFE066" stroke-width="1.8"/>${T(142, 13.8, 5, '멈춤', '#fff', 900, MID)}</g>`);
    const kd = b.q('.kd .pp');
    return (t) => {
      const u = t < 0.7 ? t : t < 0.84 ? 0.7 : t - 0.14, p = u < 0.7 ? Math.pow(u / 0.7, 2.6) : 1 - eio(win(u, 0.95, 1.95)), a = lerp(-66, 4, p), hit = u >= 0.7, v = u - 0.7, sq = hit ? Math.exp(-v * 5) * Math.cos(v * 16) : 0, sh = t > 0.84 ? Math.sin((t - 0.84) * 60) * Math.exp(-(t - 0.84) * 12) * 3 : 0;
      tf(b.q('.cam'), `translate(${sh * 0.5} ${sh})`); const hx = 59, hy = 45, r = a * Math.PI / 180, hd = (d) => [hx + Math.cos(r) * d, hy + Math.sin(r) * d]; tf(b.q('.ml'), `translate(${hx} ${hy}) rotate(${a}) translate(46 0)`);
      pose(kd, { x: 50, y: 84, hip: 15.6, lean: lerp(-8, 12, p), f: [[45, 0], [57, 0]], h1: hd(1), h2: hd(6) });
      const h = 10 - 5 * Math.max(0, sq) + 2 * Math.max(0, -sq), w = 17 + 5 * Math.max(0, sq); b.q('.ck').setAttribute('d', `M${104 - w} 62Q${104 - w} ${62 - h} 104 ${62 - h}T${104 + w} 62Q104 67 ${104 - w} 62Z`);
      op(b.q('.bt'), hit ? 1 - win(v, 0.05, 0.35) : 0); tf(b.q('.bt'), `translate(104 60) scale(${1 + 0.4 * win(v, 0, 0.3)})`); const k = t > 0.84 ? Math.max(0, ebk(win(t, 0.84, 1.06))) : 0; op(b.q('.kw'), k ? 1 - win(t, 1.7, 2) : 0); tf(b.q('.kw'), `translate(134 40) rotate(-8) scale(${k})`); op(b.q('.ps'), t >= 0.7 && t < 1.0 ? 1 : 0);
    };
  } };

  /* D04 따라가는 카메라 — 자전거는 가운데, 강변이 뒤로 흐른다 */
  P.D04 = { L: 6, init(st) {
    const mill = (x) => `<g transform="translate(${x} 60)"><path d="M-4 0L-2.4-22H2.4L4 0Z" fill="#fff"/><g class="vn">${[0, 90, 180, 270].map((a) => `<path d="M-.8 0V-13H3V0Z" fill="#E4572E" transform="rotate(${a})"/>`).join('')}</g></g>`, wh = '<g class="wh"><circle r="8" fill="none" stroke="#1E293B" stroke-width="1.8"/><path d="M-7 0H7M0-7V7M-5-5L5 5M-5 5L5-5" stroke="#64748B" stroke-width=".7"/></g>';
    const b = board(st, '#AEE0F2', `<circle cx="130" cy="16" r="8" fill="#FFE27A"/><g class="a">${[0, 70, 140, 210, 280].map((x) => `<path d="M${x - 30} 60Q${x} 22 ${x + 40} 60Z" fill="#8BC6A0"/>`).join('')}</g><g class="m"><path d="M0 60H400V70H0Z" fill="#4DA3D9"/>${[20, 110, 200, 290].map(mill).join('')}${[60, 150, 240, 330].map((x) => `<path d="M${x} 64h14" stroke="#fff" stroke-width="1" stroke-linecap="round"/>`).join('')}</g><rect y="68" width="160" height="22" fill="#6FB36B"/><g class="n">${Array.from({ length: 22 }, (_, i) => `<g transform="translate(${i * 22} 75)"><path d="M0 0V-6" stroke="#2F7D3A" stroke-width="1"/><circle cy="-7" r="2" fill="${['#F06595', '#FFD43B', '#fff'][i % 3]}"/></g>`).join('')}</g><rect y="75" width="160" height="11" fill="#E9D3A6"/><g class="n" stroke="#C9AE7A" stroke-width="1" stroke-linecap="round">${Array.from({ length: 22 }, (_, i) => `<path d="M${i * 22} 83.6h8"/>`).join('')}</g>
      <g transform="translate(64 74)">${wh}</g><g transform="translate(92 74)">${wh}</g><path d="M64 74L72 60H86L92 74M72 60L78 74H64M86 60L78 74" fill="none" stroke="#E4572E" stroke-width="2" stroke-linejoin="round"/>${person({ coat: '#F08C00', pants: '#2F6FB0', shoe: '#1E293B', hair: '#3B2314', hat: '<path d="M-5.4-22Q-5-29.4 1.4-29.2T7.4-22.4Z" fill="#0F9C8C"/>' })}<path d="M86 60L84 54H89M69 59H75" stroke="#1E293B" stroke-width="2" stroke-linecap="round" fill="none"/>
      <g fill="none" stroke="#12211F" stroke-width="1.6" stroke-linecap="round"><path d="M50 27V20H58M102 20H110V27M110 81V88H102M58 88H50V81"/></g>${tag(6, 6, 46, '자전거는 가운데', '#12211F')}`);
    const g = b.q('.pp'), wl = b.all('.wh'), vn = b.all('.vn'), n = b.all('.n'), A = 0.28;
    return (t) => {
      const q = win(t, 0.4, 5.2), d = (q < A ? q * q / (2 * A) : q > 1 - A ? 1 - A - (1 - q) * (1 - q) / (2 * A) : q - A / 2) / (1 - A), x = d * 260; tf(b.q('.a'), `translate(${-x * 0.12} 0)`); tf(b.q('.m'), `translate(${-x * 0.45} 0)`); n.forEach((e) => tf(e, `translate(${-x} 0)`)); wl.forEach((e) => tf(e, `rotate(${x * 7.2})`)); vn.forEach((e) => tf(e, `translate(0 -22) rotate(${t * 40})`));
      const a = x * 0.07; pose(g, { x: 72, y: 75.4, hip: 18.4 + Math.sin(x * 0.3) * 0.25, lean: 16, f: [[77 + Math.cos(a) * 4, Math.sin(a) * 4], [77 - Math.cos(a) * 4, -Math.sin(a) * 4]], h1: [85, 54.6], h2: [86, 54.6] }); op(b.s, win(t, 0, 0.2) * (1 - win(t, 5.8, 5.98)));
    };
  } };

  /* D05 다가가는 카메라 — 편지를 읽는 순간 천천히 가까이 */
  P.D05 = { L: 3.2, init(st) {
    const b = board(st, '#3E2A47', `<g class="cam"><rect x="-10" y="-10" width="180" height="110" fill="#E9D5C3"/><rect x="108" y="8" width="42" height="34" fill="#8FC1DB"/><path d="M129 8V42M108 25H150" stroke="#fff" stroke-width="2.4"/><rect x="108" y="8" width="42" height="34" fill="none" stroke="#8A5A33" stroke-width="3"/><rect x="16" y="22" width="22" height="26" fill="#fff" stroke="#B98455" stroke-width="2"/><path d="M19 44l5-9 4 5 3-3 4 7z" fill="#85B79D"/>
      <path d="M48 100V58Q48 32 80 32T112 58V100Z" fill="#B23A48"/><path d="M58 100Q56 64 80 62T102 100Z" fill="#7950A8"/><path d="M71 60Q80 70 89 60L87 56H73Z" fill="#E5A57C"/><circle cx="80" cy="28" r="6" fill="#E5E7EB"/><circle cx="80" cy="46" r="14" fill="#F2B48C"/><path d="M65.6 47Q62 30 80 29.6T94.4 47Q92 38 80 37.6T65.6 47Z" fill="#E5E7EB"/><g class="ey"><circle cx="74.6" cy="46" r="1.5" fill="#241811"/><circle cx="85.4" cy="46" r="1.5" fill="#241811"/></g><g fill="none" stroke="#6B4A2E" stroke-width="1"><circle cx="74.6" cy="46" r="4.2"/><circle cx="85.4" cy="46" r="4.2"/><path d="M78.8 46h2.4"/></g><circle cx="69.6" cy="52" r="2.4" fill="#EF8B8B" opacity=".6"/><circle cx="90.4" cy="52" r="2.4" fill="#EF8B8B" opacity=".6"/><path class="mo" fill="#8C2F39"/><path class="tr" d="M0-2.4Q2 0 0 1.4Q-2 0 0-2.4Z" fill="#4DABF7"/>
      <g class="lt"><path d="M62 70H98V92H62Z" fill="#fff"/><path d="M67 76H93M67 80H90M67 84H93" stroke="#CBD5E1" stroke-width="1.4"/><path d="M62 70l18 4 18-4" fill="none" stroke="#E4572E" stroke-width="1.2"/><circle cx="62" cy="80" r="4" fill="#F2B48C"/><circle cx="98" cy="80" r="4" fill="#F2B48C"/></g></g><g class="bb">${bubble(104, 48, 50, 15, 110)}${T(129, 58, 7, '붙었대요!', '#3E2A47', 900, MID)}</g>
      <rect x="6" y="6" width="46" height="11" rx="5.5" fill="#3E2A47"/><circle cx="13" cy="11" r="2.6" fill="none" stroke="#FFD166" stroke-width="1.3"/><path d="M15 13l2 2" stroke="#FFD166" stroke-width="1.5" stroke-linecap="round"/>${T(34, 13.6, 5.8, '1.00배', '#fff', 900, `${MID} class="zt" style="font-variant-numeric:tabular-nums"`)}`);
    return (t) => {
      const z = 1 + 0.15 * eio(win(t, 1.1, 3)); tf(b.q('.cam'), `translate(80 46) scale(${z}) translate(-80 -46)`); b.q('.zt').textContent = `${z.toFixed(2)}배`; const s = win(t, 1, 1.3); b.q('.mo').setAttribute('d', `M75.6 52.6Q80 ${54.4 + s * (4.4 + Math.sin(t * 16) * 1.2)} 84.4 52.6Q80 ${53.6 - s * 0.6} 75.6 52.6Z`);
      tf(b.q('.lt'), `translate(0 ${6 * (1 - eo(win(t, 0, 0.6)))})`); pop(b.q('.bb'), t, 1.1, 1.45, 106, 66); const c = win(t, 2, 3); op(b.q('.tr'), c > 0 ? 1 : 0); tf(b.q('.tr'), `translate(90.4 ${50 + c * 8})`); tf(b.q('.ey'), `translate(0 46) scale(1 ${t > 0.7 && t < 0.82 ? 0.1 : 1}) translate(0 -46)`);
    };
  } };
}
