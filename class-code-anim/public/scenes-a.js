// © BUYLIFE. 광고 카드 장면 A02~A07 (AIMaster 자체 그림). 세로 화면은 휴대폰 틀 안 90 × 160 좌표.
import { kit } from './scene-kit.js';
export function register(P, H) {
  const { clamp, eo, eio, ebk, win } = H;
  const { num, op, tf, T, MID, rise, draw, uid, pop, stamp, phone, cutOn } = kit(H);

  /* A02 할인가 — 새 가격이 떨어지는 순간 케이크와 딸기가 들썩 */
  P.A02 = { L: 4, init(st) {
    const berry = '<path d="M0 6Q-7-1-3.6-4.4Q0-6.4 3.6-4.4Q7-1 0 6Z" fill="#E11D48"/><path d="M-3.4-4.6L0-7.6L3.4-4.6L0-3.4Z" fill="#2F9E44"/><path d="M-1.6-1.4v.9M1.6-1.4v.9M0 1.6v.9" stroke="#FFD7DF" stroke-width=".8" stroke-linecap="round"/>';
    const b = phone(st, '#8E2440', `<rect width="90" height="160" fill="#FFF1EC"/><rect y="88" width="90" height="72" fill="#FFD9D3"/>
      <g class="all"><g class="nm1" ${MID}>${T(45, 18, 10, '딸기 생크림 케이크', '#5B1526', 900, 'textLength="80" lengthAdjust="spacingAndGlyphs"')}</g>
      <g class="cake"><ellipse cx="45" cy="83" rx="36" ry="6" fill="#fff"/><ellipse cx="45" cy="82" rx="30" ry="4" fill="#F3C6BE"/><path d="M19 50v28q26 8 52 0V50z" fill="#FFE3A6"/><path d="M19 60q26 8 52 0v6q-26 8-52 0z" fill="#E8607C"/><path d="M19 50v5q4 5 7.4 0q3.6 8 7.4 0q3.6 5 7.4 0q3.8 8 7.6 0q3.6 5 7.4 0q3.8 7 7.4 0q3.6 5 7.4 0V50z" fill="#fff"/><ellipse cx="45" cy="50" rx="26" ry="7" fill="#fff"/></g>
      ${[[29, 45], [45, 42], [61, 45], [37, 49], [53, 49]].map(([x, y]) => `<g class="by" data-x="${x}" data-y="${y}">${berry}</g>`).join('')}
      <g class="old" ${MID}>${T(45, 106, 11, '24,000원', '#8B6F73', 800)}<path class="ln" d="M17 106L73 99" stroke="#E11D48" stroke-width="2.8" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></g>
      <g class="new"><rect x="5" y="113" width="80" height="27" rx="6" fill="#E11D48"/>${T(45, 132.6, 17, '18,000원', '#fff', 900, `${MID} style="letter-spacing:-.04em"`)}</g>
      <g class="bd"><circle cx="77" cy="32" r="11.4" fill="#5B1526"/>${T(77, 35, 8.2, '-25%', '#FFE27A', 900, `${MID} style="letter-spacing:-.04em"`)}</g>
      <g class="un">${T(45, 152, 7.2, '이번 주 일요일까지', '#5B1526', 900, MID)}</g></g>`,
    [['<path d="M-7-5H3L8 0L3 5H-7Z" fill="#94A3B8"/><circle cx="3" r="1.4" fill="#fff"/>', '원래 가격'], ['<path d="M-8 3L8-3" stroke="#E11D48" stroke-width="3" stroke-linecap="round"/>', '줄 긋기'], ['<path d="M-3-8H3V0H7L0 8L-7 0H-3Z" fill="#E11D48"/>', '새 가격 쿵']]);
    const by = b.all('.by');
    return (t) => {
      cutOn(b, t < 0.9 ? 0 : t < 1.4 ? 1 : 2); op(b.q('.all'), 1 - win(t, 3.6, 3.95)); rise(b.q('.nm1'), t, 0, 0.4); op(b.q('.old'), win(t, 0.15, 0.5)); draw(b.q('.ln'), win(t, 0.9, 1.3)); op(b.q('.ln'), t > 0.9 ? 1 : 0);
      const f = win(t, 1.4, 1.66), n = b.q('.new'); op(n, f * 4); tf(n, `translate(0 ${-110 * (1 - f * f)})`);
      const j = t > 1.66 ? Math.exp(-(t - 1.66) * 6) : 0, s = Math.sin((t - 1.66) * 30) * j; tf(b.q('.scr'), `translate(0 ${s * 2})`);
      tf(b.q('.cake'), `translate(0 83) scale(${1 + s * 0.05} ${1 - s * 0.09}) translate(0 -83)`);
      by.forEach((e, i) => { const u = win(t, 1.66 + i * 0.03, 2.16 + i * 0.03); tf(e, `translate(${e.dataset.x} ${+e.dataset.y - Math.sin(u * Math.PI) * (13 + i % 3 * 4)}) rotate(${Math.sin(u * Math.PI * 2) * 24})`); });
      pop(b.q('.bd'), t, 1.8, 2.1, 77, 32); rise(b.q('.un'), t, 2.2, 2.5);
    };
  } };

  /* A03 별점 — 별이 차오르고, 강아지가 신나게 꼬리를 흔든다 */
  P.A03 = { L: 4.5, init(st) {
    const id = uid('a03'), S = 'M0-7.4L2.2-2.5L7.5-1.9L3.6 1.8L4.6 7L0 4.4L-4.6 7L-3.6 1.8L-7.5-1.9L-2.2-2.5Z';
    const b = phone(st, '#155E63', `<rect width="90" height="160" fill="#FFF8E7"/><rect y="136" width="90" height="24" fill="#8FCFA5"/><g class="all">
      ${[0, 1, 2, 3, 4].map((i) => `<g transform="translate(${12.6 + i * 16.2} 20)"><path d="${S}" fill="#E7DDC4"/><clipPath id="${id}${i}"><rect class="cl" x="-8" y="-8" width="0" height="16"/></clipPath><g class="s"><path d="${S}" fill="#F59E0B" clip-path="url(#${id}${i})"/></g></g>`).join('')}
      ${T(45, 56, 30, '0.0', '#123C3F', 900, `class="sc" ${MID} style="letter-spacing:-.05em;font-variant-numeric:tabular-nums"`)}${T(45, 69, 9, '후기 0개', '#123C3F', 900, `class="ct" ${MID} style="font-variant-numeric:tabular-nums"`)}
      <g class="sr">${T(45, 78.6, 5.6, '지도 앱 후기', '#55706F', 800, MID)}</g>
      <g class="bb"><path d="M10 84h70a5 5 0 0 1 5 5v15a5 5 0 0 1-5 5H54l-4 5-3-5H10a5 5 0 0 1-5-5V89a5 5 0 0 1 5-5z" fill="#155E63"/>${T(45, 95, 7.8, '강아지가 먼저', '#fff', 900, MID)}${T(45, 104.6, 7.8, '뛰어가요', '#FFE27A', 900, MID)}</g>
      <g class="dog"><g class="tail"><path d="M0 0Q11-3 10-14" fill="none" stroke="#B4692F" stroke-width="5" stroke-linecap="round"/></g><path d="M30 150Q28 128 45 127T60 150Z" fill="#C97B3D"/><path d="M39 150Q39 137 45 137T51 150Z" fill="#FFF1DC"/><ellipse cx="36" cy="150" rx="6" ry="3" fill="#FFF1DC"/><ellipse cx="54" cy="150" rx="6" ry="3" fill="#FFF1DC"/>
        <g class="hd"><path d="M32 119Q32 109 45 109T58 119Q58 131 45 131T32 119Z" fill="#C97B3D"/><path class="e1" d="M33 113Q25 113 26 125Q31 127 34 119Z" fill="#8A4B1E"/><path class="e2" d="M57 113Q65 113 64 125Q59 127 56 119Z" fill="#8A4B1E"/><ellipse cx="45" cy="124.4" rx="7" ry="5" fill="#FFF1DC"/><ellipse cx="45" cy="122" rx="2.4" ry="1.7" fill="#2B1A10"/><circle cx="39.6" cy="118" r="1.5" fill="#2B1A10"/><circle cx="50.4" cy="118" r="1.5" fill="#2B1A10"/><path d="M43 126.4Q45 133 47 126.4Z" fill="#EF6F82"/></g></g>
      ${[0, 1, 2].map((i) => `<g class="ht"><path d="M0 4C-6 0-4.6-5 0-2.4C4.6-5 6 0 0 4Z" fill="#EF476F"/></g>`).join('')}</g>`,
    [[`<path d="${S}" fill="#F59E0B"/>`, '별 채우기'], ['<path d="M-7-5H7V4H0L-4 8V4H-7Z" fill="#14B8A6"/><path d="M-4-1.4H4M-4 1H1" stroke="#fff" stroke-width="1.2"/>', '후기 세기'], ['<path d="M0 7C-11 0-8-8 0-4C8-8 11 0 0 7Z" fill="#EF476F"/>', '한 줄 후기']]);
    const cl = b.all('.cl'), s = b.all('.s'), ht = b.all('.ht');
    return (t) => {
      cutOn(b, t < 1.6 ? 0 : t < 2.6 ? 1 : 2); op(b.q('.all'), win(t, 0, 0.3) * (1 - win(t, 4.1, 4.45)));
      const v = 4.7 * eio(win(t, 0.4, 1.6)); cl.forEach((e, i) => { const a = clamp(v - i); e.setAttribute('width', 16 * a); tf(s[i], `scale(${1 + 0.25 * Math.sin(a * Math.PI)})`); });
      b.q('.sc').textContent = v.toFixed(1); b.q('.ct').textContent = `후기 ${num(862 * eo(win(t, 0.6, 2)))}개`; op(b.q('.sr'), win(t, 1.6, 2)); pop(b.q('.bb'), t, 2.6, 3, 50, 112);
      const joy = 0.35 + 0.65 * win(t, 2.4, 2.9); tf(b.q('.tail'), `translate(58 144) rotate(${Math.sin(t * (9 + joy * 7)) * 30 * joy + 12})`); tf(b.q('.dog'), `translate(0 ${-Math.abs(Math.sin(t * 8)) * 3.4 * win(t, 2.6, 2.9)})`); tf(b.q('.hd'), `rotate(${Math.sin(t * 3) * 5 * joy} 45 131)`);
      ht.forEach((e, i) => { const c = ((t - 2.7) * 0.8 + i * 0.33) % 1; op(e, t < 2.7 + i * 0.3 ? 0 : 1 - Math.abs(c * 2 - 1) ** 3); tf(e, `translate(${[18, 74, 12][i] + Math.sin(c * 6) * 2} ${148 - c * 24}) scale(${0.9 + i * 0.15})`); });
    };
  } };

  /* A04 비교표 — ✓가 찍힐 때마다 소파가 집 안으로 한 칸씩 더 들어간다 */
  P.A04 = { L: 6, init(st) {
    const R = ['집 안까지', '조립까지', '헌 가구 수거'];
    const b = phone(st, '#1F3A5F', `<rect width="90" height="160" fill="#EAF2FB"/><g class="all"><rect y="44" width="90" height="4" fill="#9DB6CF"/>
      <path d="M52 44V16L71 5L90 16V44Z" fill="#FFF6E6"/><path d="M48 18L71 4L94 18" fill="none" stroke="#D9573F" stroke-width="4" stroke-linejoin="round"/><path d="M57 44V24h28v20z" fill="#FFE1A8"/><circle class="lamp" cx="71" cy="27" r="3" fill="#FFB020"/>
      <g class="van"><path d="M-1 18h25v22H-1z" fill="#2F6FB0"/><path d="M24 25h7l5 7v8H24z" fill="#4E8FD0"/><path d="M26 27h4.4l3 4.6H26z" fill="#DDF0FF"/><circle cx="6" cy="41" r="4" fill="#1E293B"/><circle cx="28" cy="41" r="4" fill="#1E293B"/></g>
      <g class="sofa"><path d="M-9-9Q-9-13-5-13H5Q9-13 9-9V-3H-9Z" fill="#0F9C8C"/><rect x="-11.5" y="-8" width="5" height="8" rx="2.4" fill="#0B7A6E"/><rect x="6.5" y="-8" width="5" height="8" rx="2.4" fill="#0B7A6E"/><rect x="-7" y="-5.6" width="14" height="4.6" rx="1.6" fill="#36C2B0"/></g>
      <g class="hdr"><rect x="36" y="53" width="23" height="13" rx="4" fill="#CBD5E1"/>${T(47.5, 61.8, 6, '일반', '#334155', 900, MID)}<rect x="62" y="53" width="24" height="13" rx="4" fill="#0F766E"/>${T(74, 61.8, 6, '우리', '#fff', 900, MID)}</g>
      <rect class="col" x="62" y="69" width="24" height="86" rx="4" fill="#CFF3EA"/>
      ${R.map((r, i) => `<g class="row"><path d="M4 ${98 + i * 29}H86" stroke="#B9CCE0" stroke-width=".8"/>${r.split(' ').length > 2 || r.length > 6 ? T(4, 82 + i * 29, 7, '헌 가구', '#12304F', 900) + T(4, 91 + i * 29, 7, '수거', '#12304F', 900) : T(4, 86.4 + i * 29, 7, r, '#12304F', 900)}</g><g class="no"><path d="M-5-5L5 5M5-5L-5 5" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/></g><g class="ok"><circle r="9" fill="#0F766E"/><path d="M-4.4 0L-1 3.6L5-4" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></g>`).join('')}</g>`,
    [['<rect x="-8" y="-6" width="16" height="12" rx="2" fill="#94A3B8"/><path d="M-8-1H8M0-6V6" stroke="#fff" stroke-width="1.4"/>', '비교표'], ['<path d="M-5-5L5 5M5-5L-5 5" stroke="#94A3B8" stroke-width="3.2" stroke-linecap="round"/>', '일반은 ✕'], ['<circle r="8" fill="#0F9C8C"/><path d="M-4 0L-1 3L4.4-3.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>', '우리는 ✓']]);
    const no = b.all('.no'), ok = b.all('.ok'), row = b.all('.row');
    return (t) => {
      const k = (t - 0.8) % 0.8; cutOn(b, t < 0.8 ? 0 : t < 3.2 ? (k < 0.35 ? 1 : 2) : 2); op(b.q('.all'), 1 - win(t, 5.5, 5.95)); op(b.q('.hdr'), win(t, 0, 0.4)); op(b.q('.col'), win(t, 0.2, 0.5)); row.forEach((e, i) => op(e, win(t, 0.2 + i * 0.1, 0.5 + i * 0.1)));
      no.forEach((e, i) => stamp(e, t, 0.8 + i * 0.8, 47.5, 84 + i * 29)); ok.forEach((e, i) => stamp(e, t, 1.15 + i * 0.8, 74, 84 + i * 29));
      let x = 16; [26, 18, 11].forEach((d, i) => { x += d * eio(win(t, 1.15 + i * 0.8, 1.75 + i * 0.8)); }); const mv = t > 1.15 && t < 3.35;
      tf(b.q('.sofa'), `translate(${x} ${x < 38 ? 34 + 10 * win(x, 24, 38) : 44}) rotate(${mv ? Math.sin(t * 16) * 2 : 0})`); tf(b.q('.van'), `translate(${-44 * eio(win(t, 3.3, 4.6))} 0)`); b.q('.lamp').setAttribute('r', 3 + 1.4 * win(t, 2.8, 3.2));
    };
  } };

  /* A05 6초 범퍼 — 꽃봉오리 로고가 피고, 꽃다발이 되고, 연락처를 남긴다 */
  P.A05 = { L: 6, init(st) {
    const fl = (c, d) => `${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-5.6" rx="4.2" ry="5.8" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="3.2" fill="${d}"/>`;
    const F = [[45, 60, '#FF7A9A', '#FFE27A', 1.25], [29, 66, '#FFD166', '#C2410C', 1], [61, 66, '#B79CF5', '#FFE27A', 1], [36, 51, '#fff', '#F59E0B', 0.95], [55, 50, '#FF9F6B', '#7C2D12', 0.95]];
    const b = phone(st, '#0F4A3C', `<rect width="90" height="160" fill="#12392F"/><circle cx="45" cy="64" r="62" fill="#1B5143"/><g class="lg"><circle cx="45" cy="64" r="25" fill="#FFF4DC"/><g class="bl" transform="translate(45 60)">${fl('#FF7A9A', '#FFC83D')}</g>${T(45, 106, 13, '○○꽃집', '#fff', 900, MID)}</g>
      <g class="bq"><path d="M45 100L36 66M45 100V62M45 100L55 66" stroke="#5DB075" stroke-width="2"/><path d="M25 74L45 79L65 74L52 108H38Z" fill="#F3E3C3"/><path d="M45 79L65 74L52 108H45Z" fill="#E3CDA2"/>${F.map(([x, y, c, d, s]) => `<g class="f" data-p="${x},${y},${s}">${fl(c, d)}</g>`).join('')}<path d="M38 97h14v4H38z" fill="#E4572E"/><path d="M45 99l-7 7M45 99l7 7" stroke="#E4572E" stroke-width="2.4" stroke-linecap="round"/></g>
      <g class="tx" ${MID}>${T(45, 20, 12, '고백할 날,', '#fff', 900)}${T(45, 35, 10.6, '꽃은 준비됐어요', '#FFD9E2', 900)}</g>
      <g class="ct"><rect x="5" y="114" width="80" height="40" rx="6" fill="#FFF4DC"/><path transform="translate(14 126) scale(.62)" d="M-6-7L-2-8L0-3L-2.4-1Q-.6 3 3 4.4L5 2L9 4.4L8 8Q0 10-5 3T-6-7Z" fill="#12392F"/>${T(21, 129.4, 10, '031-000-0000', '#12392F', 900, 'textLength="60" lengthAdjust="spacingAndGlyphs"')}${T(45, 146, 8, '○○역 2번 출구', '#2B5A4C', 900, MID)}</g><rect class="bar" x="0" y="157" height="3" width="0" fill="#FFC83D"/>`,
    [[`<g transform="scale(.8)">${fl('#FF7A9A', '#FFC83D')}</g>`, '1.3초 이름'], ['<path d="M-8-5H8V4H1L-3 8V4H-8Z" fill="#FFC83D"/>', '한 문장'], ['<path d="M-6-7L-2-8L0-3L-2.4-1Q-.6 3 3 4.4L5 2L9 4.4L8 8Q0 10-5 3T-6-7Z" fill="#14B8A6" transform="scale(.85)"/>', '연락처']]);
    const f = b.all('.f');
    return (t) => {
      cutOn(b, t < 1.3 ? 0 : t < 4 ? 1 : 2); b.q('.bar').setAttribute('width', 90 * t / 6);
      const i = eo(win(t, 0.1, 0.8)), o = win(t, 1.2, 1.5); op(b.q('.lg'), i * (1 - o)); tf(b.q('.lg'), `translate(0 ${-10 * o})`); tf(b.q('.bl'), `translate(45 ${62}) rotate(${-90 + 90 * i}) scale(${0.3 + 1.2 * i})`);
      const c = win(t, 3.9, 4.3); op(b.q('.bq'), win(t, 1.35, 1.6)); f.forEach((e, k) => { const [x, y, s] = e.dataset.p.split(',').map(Number), p = Math.max(0, ebk(win(t, 1.5 + k * 0.22, 2.1 + k * 0.22))); tf(e, `translate(${x} ${y + Math.sin(t * 2 + k) * 0.8}) rotate(${(1 - p) * -80 + Math.sin(t * 1.5 + k) * 4}) scale(${s * p})`); });
      const q = b.q('.tx'); rise(q, t, 1.35, 1.75, 8); if (c > 0) op(q, 1 - 0.35 * c); const r = eo(win(t, 4, 4.5)); op(b.q('.ct'), r); tf(b.q('.ct'), `translate(0 ${46 * (1 - r)})`);
    };
  } };

  /* A06 상자 열림 — 리본이 풀리고 뚜껑이 날아가며 쿠키가 떠오른다 */
  P.A06 = { L: 5, init(st) {
    const id = uid('a06'), ck = (c, d) => `<circle r="11" fill="${c}"/><circle r="11" fill="none" stroke="${d}" stroke-width="1.4"/>${[[-4, -4], [3, -5], [5, 2], [-2, 3], [-6, 2], [1, 7]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9" fill="#4A2413"/>`).join('')}`;
    const star = `<path d="M0-12L3.4-4.6L11.5-3.7L5.5 1.8L7.1 9.8L0 5.7L-7.1 9.8L-5.5 1.8L-11.5-3.7L-3.4-4.6Z" fill="#E9B168" stroke="#B97B34" stroke-width="1.4" stroke-linejoin="round"/><path d="M-4-2Q0 1 4-2" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    const heart = `<path d="M0 10C-15 0-11-11 0-5C11-11 15 0 0 10Z" fill="#F3A6B8" stroke="#C9607A" stroke-width="1.4"/><path d="M-5-1h.1M0 2h.1M5-1h.1" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`;
    const b = phone(st, '#4A2545', `<radialGradient id="${id}"><stop offset="0" stop-color="#FFE9A8"/><stop offset="1" stop-color="#FFE9A8" stop-opacity="0"/></radialGradient><rect width="90" height="160" fill="#38203F"/><rect y="142" width="90" height="18" fill="#5E3A63"/>
      <g class="all"><g class="li"><circle cx="45" cy="98" r="62" fill="url(#${id})"/><path d="M25 112L4 30H86L65 112Z" fill="#FFE9A8" opacity=".28"/></g>
      <g class="pr">${[[ck('#D9A05B', '#A86F2F')], [star], [heart]].map((x, i) => `<g class="c">${x}</g>`).join('')}</g>
      <g class="bx"><path d="M19 112h52v34H19z" fill="#0F9C8C"/><path d="M19 112h52v6H19z" fill="#0B6F64"/><path d="M40 112h10v34H40z" fill="#FFD166"/>
      <g class="lid"><rect x="15" y="101" width="60" height="13" rx="2" fill="#14B8A6"/><path d="M40 101h10v13H40z" fill="#FFE08A"/><path d="M45 101Q30 99 31 90T45 101Q60 99 59 90T45 101Z" fill="#FFD166" stroke="#E0A92E" stroke-width="1"/></g></g>
      <g class="tg"><rect x="6" y="9" width="78" height="34" rx="6" fill="#fff"/>${T(45, 23.6, 9.4, '수제 쿠키 세트', '#4A2545', 900, MID)}${T(45, 37.6, 11.4, '28,000원', '#B42352', 900, MID)}</g></g>`,
    [['<path d="M-7-2H7V7H-7Z" fill="#14B8A6"/><path d="M-8-6H8V-2H-8Z" fill="#0F766E"/><path d="M-1.6-6H1.6V7H-1.6Z" fill="#FFD166"/>', '상자 흔들'], ['<path d="M-7 1H7V8H-7Z" fill="#14B8A6"/><path d="M-8-3L6-8L7-5L-7 0Z" fill="#0F766E"/>', '뚜껑 열림'], [`<g transform="scale(.72)">${ck('#D9A05B', '#A86F2F')}</g>`, '쿠키 등장']]);
    const c = b.all('.c');
    return (t) => {
      cutOn(b, t < 1 ? 0 : t < 1.7 ? 1 : 2); op(b.q('.all'), win(t, 0, 0.25) * (1 - win(t, 4.6, 4.95)));
      tf(b.q('.bx'), `rotate(${t < 1 ? Math.sin(t * 26) * 4 * win(t, 0.25, 0.6) * (1 - win(t, 0.85, 1)) : 0} 45 146)`);
      const l = win(t, 1, 1.6); tf(b.q('.lid'), `translate(${60 * l} ${-70 * l + 40 * l * l}) rotate(${110 * l} 45 107)`); op(b.q('.lid'), 1 - win(t, 1.45, 1.65));
      op(b.q('.li'), win(t, 1.2, 1.7) * (0.85 + 0.15 * Math.sin(t * 5)));
      const to = [[45, 66], [22, 84], [68, 84]]; c.forEach((e, i) => { const p = eo(win(t, 1.6 + i * 0.12, 2.7 + i * 0.12)), x = 45 + (to[i][0] - 45) * p, y = 122 + (to[i][1] - 122) * p + Math.sin(t * 2.4 + i * 2) * 1.6 * p; op(e, win(t, 1.45, 1.65)); tf(e, `translate(${x} ${y}) rotate(${540 * (p - 1) + Math.sin(t * 2 + i) * 6}) scale(${(0.5 + 0.9 * p) * (i ? 0.86 : 1.12)})`); });
      pop(b.q('.tg'), t, 2.8, 3.2, 45, 43);
    };
  } };

  /* A07 참여 3단계 — 한 단계를 마칠 때마다 영화표 조각이 하나씩 붙는다 */
  P.A07 = { L: 7, init(st) {
    const id = uid('a07'), R = [['계정 팔로우', '<circle cx="-1.6" cy="-3" r="3.2" fill="#fff"/><path d="M-7.4 6a5.8 6 0 0 1 11.6 0z" fill="#fff"/><path d="M6-5v6M3-2h6" stroke="#FFE27A" stroke-width="1.8" stroke-linecap="round"/>', '#4F46E5'], ['친구 이름 남기기', '<path d="M-7-6H7V3H0L-4 7V3H-7Z" fill="#fff"/><circle cx="-2.4" cy="-2.4" r="1.5" fill="#BE185D"/><circle cx="2.4" cy="-2.4" r="1.5" fill="#BE185D"/><path d="M-4.6 1.4a2.2 2 0 0 1 4.4 0M.2 1.4a2.2 2 0 0 1 4.4 0" fill="#BE185D"/>', '#BE185D'], ['글 공유하기', '<path d="M-8 0L8-7L3 7L-1 2Z" fill="#fff"/><path d="M-1 2L8-7" stroke="#0F766E" stroke-width="1"/>', '#0F766E']];
    const tk = `<path d="M0 0H78V10a4 4 0 0 0 0 8V28H0V18a4 4 0 0 0 0-8Z" fill="#FFC83D"/><path d="M0 0H78V5H0ZM0 23H78V28H0Z" fill="#E4572E"/>${Array.from({ length: 12 }, (_, i) => `<rect x="${3 + i * 6.3}" y="1.4" width="3" height="2.2" rx=".6" fill="#fff"/><rect x="${3 + i * 6.3}" y="24.4" width="3" height="2.2" rx=".6" fill="#fff"/>`).join('')}${T(39, 17.8, 11, '영화표 2장', '#5B2E12', 900, MID)}`;
    const b = phone(st, '#312E81', `<rect width="90" height="160" fill="#E7E9FF"/><g class="all"><g class="hd">${T(45, 15, 10, '영화표 받는 법', '#1E1B4B', 900, MID)}</g>
      <rect x="6" y="22" width="78" height="28" rx="3" fill="#fff" stroke="#A5B4FC" stroke-width="1" stroke-dasharray="3 2"/>
      ${[0, 1, 2].map((i) => `<clipPath id="${id}${i}"><rect x="${i * 26}" y="0" width="26" height="28"/></clipPath><g class="pc"><g clip-path="url(#${id}${i})">${tk}</g></g>`).join('')}
      ${R.map(([s, ic, c], i) => `<g class="rw"><rect x="6" y="${55 + i * 24}" width="78" height="21" rx="5" fill="#fff"/><path d="M11 ${55 + i * 24}h13v21h-13a5 5 0 0 1-5-5v-11a5 5 0 0 1 5-5z" fill="${c}"/><g transform="translate(15 ${65.5 + i * 24}) scale(.84)">${ic}</g>${T(28.5, 68.8 + i * 24, 7, `${i + 1}. ${s}`, '#1E1B4B', 900, i === 1 ? 'textLength="52" lengthAdjust="spacingAndGlyphs"' : '')}</g>`).join('')}
      <g class="un"><rect y="130" width="90" height="30" fill="#DC2626"/>${T(8, 149, 7, '마감', '#FFE27A', 900)}<g class="bk">${T(55, 142.6, 9, '11월 30일', '#fff', 900, MID)}${T(55, 154, 9, '밤 12시', '#fff', 900, MID)}</g></g></g>`,
    [['<circle cy="-3" r="3.4" fill="#4F46E5"/><path d="M-6 7a6 6 0 0 1 12 0z" fill="#4F46E5"/>', '세 단계'], ['<path d="M-8-5H8V-1.6a1.8 1.8 0 0 0 0 3.2V5H-8V1.6a1.8 1.8 0 0 0 0-3.2Z" fill="#F5B301"/>', '표 완성'], ['<circle r="7.4" fill="none" stroke="#DC2626" stroke-width="2"/><path d="M0-4V0L3 2" stroke="#DC2626" stroke-width="2" fill="none" stroke-linecap="round"/>', '마감 시각']]);
    const pc = b.all('.pc'), rw = b.all('.rw');
    return (t) => {
      cutOn(b, t < 2.3 ? 0 : t < 3 ? 1 : 2); op(b.q('.all'), 1 - win(t, 6.5, 6.95)); rise(b.q('.hd'), t, 0.1, 0.5);
      rw.forEach((e, i) => { const p = eo(win(t, 0.5 + i * 0.7, 0.95 + i * 0.7)); op(e, p * 2); tf(e, `translate(${90 * (1 - p)} 0)`); });
      pc.forEach((e, i) => { const p = eio(win(t, 0.85 + i * 0.7, 1.35 + i * 0.7)); op(e, p * 3); tf(e, `translate(${6 + [-20, 0, 20][i] * (1 - p)} ${22 + (1 - p) * 34}) rotate(${[-30, 18, 34][i] * (1 - p)} 39 14)`); });
      tf(b.q('.un'), `translate(0 ${32 * (1 - eo(win(t, 3, 3.4)))})`); const k = win(t, 3.4, 4.1); op(b.q('.bk'), k > 0 && k < 1 ? 0.5 + 0.5 * Math.cos(k * Math.PI * 6) : 1);
    };
  } };
}
