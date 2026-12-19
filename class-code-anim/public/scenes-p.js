// © BUYLIFE. 알림 카드 장면 P02~P07 (AIMaster 자체 그림). 세로 화면은 휴대폰 틀 안 90 × 160 좌표.
import { kit } from './scene-kit.js';
export function register(P, H) {
  const { clamp, eo, eio, win } = H;
  const { num, op, tf, T, MID, rise, uid, pop, stamp, phone, cutOn } = kit(H);

  /* P02 공지 — 가게 문에 종이가 걸리고, 그 아래로 새 냉장고가 실려 온다 */
  P.P02 = { L: 5, init(st) {
    const b = phone(st, '#7A4A21', `<rect width="90" height="160" fill="#E9C9A0"/><rect x="5" y="4" width="80" height="140" rx="2" fill="#8A5A33"/><rect x="11" y="10" width="68" height="134" fill="#BFE0E6"/><path d="M11 40L41 10H56L11 55ZM60 144L79 125V136L71 144Z" fill="#fff" opacity=".35"/><rect y="144" width="90" height="16" fill="#C49A6C"/><g class="all">
      <g class="nt"><path d="M45 14L22 30M45 14L68 30" stroke="#5B3A1E" stroke-width="1.2"/><rect x="13" y="32" width="64" height="66" rx="2" fill="#5B3A1E" opacity=".25"/><rect x="13" y="29" width="64" height="66" rx="2" fill="#FFFDF6"/><rect x="13" y="29" width="64" height="5" fill="#E4572E"/>${T(45, 46, 10, '하루 쉽니다', '#2B1A10', 900, MID)}
        <g class="dt">${T(45, 63, 13, '12월 2일', '#D62828', 900, MID)}${T(45, 74, 8, '수요일', '#D62828', 900, MID)}</g>${T(45, 88, 6.4, '냉장고 들이는 날', '#5B3A1E', 800, MID)}</g><circle cx="45" cy="14" r="3" fill="#E4572E"/>
      <g class="fr"><path d="M-14-44H14V0H-14Z" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.2"/><path d="M-14-27H14" stroke="#94A3B8" stroke-width="1.2"/><path d="M9-38v6M9-22v9" stroke="#64748B" stroke-width="2" stroke-linecap="round"/><path d="M-14-16H14M-3-44V0" stroke="#F59E0B" stroke-width="1.6" opacity=".8"/><path d="M-20 3H16M-20 3L-27-36" stroke="#334155" stroke-width="2.4" stroke-linecap="round" fill="none"/><circle class="w" cx="-12" cy="6" r="4" fill="#334155"/><circle cx="10" cy="6" r="4" fill="#334155"/></g></g>`,
    [['<path d="M-6-4H6V8H-6Z" fill="#FFFDF6" stroke="#E4572E" stroke-width="1.6"/><path d="M0-8L-5-4M0-8L5-4" stroke="#E4572E" stroke-width="1.4"/>', '공지 걸기'], ['<path d="M-7-6H7V7H-7Z" fill="#fff" stroke="#D62828" stroke-width="1.6"/><path d="M-7-6H7V-2H-7Z" fill="#D62828"/><circle cy="2.4" r="2" fill="#D62828"/>', '날짜 깜빡'], ['<path d="M-5-8H5V7H-5Z" fill="#F8FAFC" stroke="#64748B" stroke-width="1.6"/><path d="M-5-2H5M2.4-5.6v1.6M2.4.4v3" stroke="#64748B" stroke-width="1.4"/>', '쉬는 까닭']]);
    return (t) => {
      cutOn(b, t < 1.4 ? 0 : t < 2.2 ? 1 : 2); op(b.q('.all'), 1 - win(t, 4.6, 4.95));
      const p = eo(win(t, 0.3, 0.9)), sw = t > 0.8 ? Math.sin((t - 0.8) * 9) * 7 * Math.exp(-(t - 0.8) * 2.6) : 0; tf(b.q('.nt'), `translate(0 ${-110 * (1 - p)}) rotate(${sw} 45 14)`);
      const k = win(t, 1.4, 1.9), s = 1 + 0.1 * Math.sin(k * Math.PI); tf(b.q('.dt'), `translate(45 66) scale(${s}) translate(-45 -66)`); op(b.q('.dt'), k > 0 && k < 1 ? 0.55 + 0.45 * Math.cos(k * Math.PI * 4) : 1);
      const x = 120 - 76 * eio(win(t, 2, 3.5)); tf(b.q('.fr'), `translate(${x} ${142 - (t > 2 && t < 3.5 ? Math.abs(Math.sin(t * 14)) * 0.9 : 0)})`);
    };
  } };

  /* P03 로고 벽 — 밤 건물의 창문에 불이 하나씩 켜지며 로고가 드러난다 */
  P.P03 = { L: 6, init(st) {
    const G = [['#E11D48', '<path d="M0 7C-11 0-8-8 0-4C8-8 11 0 0 7Z"/>'], ['#0F766E', '<path d="M-6 6Q-8-7 7-7Q8 7-6 6Z"/><path d="M-6 6L3-3" stroke="#FFE9B0" stroke-width="1.4"/>'], ['#B45309', '<path d="M-7-4H4V2Q4 6 0 6H-3Q-7 6-7 2Z"/><path d="M4-2.6h2a2.4 2.4 0 0 1 0 4.8H4" fill="none" stroke="#B45309" stroke-width="1.8"/>'],
      ['#4338CA', '<path d="M0-8L2.3-2.6L8-2L3.8 1.9L5 7.6L0 4.6L-5 7.6L-3.8 1.9L-8-2L-2.3-2.6Z"/>'], ['#0369A1', '<path d="M-8 0Q-2-8 5-1L9-5V5L5 1Q-2 8-8 0Z"/><circle cx="-4" cy="-1" r="1" fill="#FFE9B0"/>'], ['#7E22CE', '<circle cx="-4" cy="5" r="3"/><circle cx="5" cy="3" r="3"/><path d="M-1.6 5V-6L7.4-8V3" fill="none" stroke="#7E22CE" stroke-width="2"/>'],
      ['#BE185D', '<circle r="4"/><g stroke="#BE185D" stroke-width="2" stroke-linecap="round"><path d="M0-6.6V-8.4M0 6.6V8.4M-6.6 0H-8.4M6.6 0H8.4M-4.6-4.6L-6-6M4.6 4.6L6 6M-4.6 4.6L-6 6M4.6-4.6L6-6"/></g>'], ['#15803D', '<path d="M0-8L7 3H-7Z"/><path d="M-1.6 2H1.6V8H-1.6Z"/>'], ['#C2410C', '<path d="M-8 1L0-7L8 1H5V7H-5V1Z"/><path d="M-1.8 7V2.4H1.8V7" fill="#FFE9B0"/>']];
    const b = phone(st, '#131A3A', `<rect width="90" height="160" fill="#101733"/>${[[10, 12], [80, 20], [24, 30], [66, 8], [84, 44], [5, 50]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9" fill="#fff" opacity=".8"/>`).join('')}<path d="M79 5a6 6 0 1 0 6 8a5 5 0 0 1-6-8z" fill="#FFE9B0"/><g class="all"><g class="hd">${T(45, 24, 11.6, '함께한 곳', '#fff', 900, MID)}</g>
      <g class="bd"><path d="M6 42H84V160H6Z" fill="#33407A"/><path d="M3 38H87V44H3Z" fill="#4A5AA0"/>${G.map(([c, ic], i) => `<g transform="translate(${20 + (i % 3) * 25} ${59 + Math.floor(i / 3) * 27})"><rect x="-10.5" y="-11.5" width="21" height="23" rx="2" fill="#1B2450"/><g fill="#4A5AA0" opacity=".55">${ic.replace(/stroke="#[0-9A-F]{6}"/g, 'stroke="#4A5AA0"').replace(/fill="#FFE9B0"/g, 'fill="#1B2450"')}</g><g class="lt"><rect x="-10.5" y="-11.5" width="21" height="23" rx="2" fill="#FFE9B0"/><g fill="${c}" transform="scale(1.05)">${ic}</g></g></g>`).join('')}<path d="M6 130H84V134H6Z" fill="#4A5AA0"/><path d="M38 138H52V160H38Z" fill="#FFB84D"/><path d="M45 138V160" stroke="#33407A" stroke-width="1.4"/></g></g>`,
    [['<path d="M-7-7H7V7H-7Z" fill="#33407A" stroke="#8EA0EE" stroke-width="1.2"/><path d="M-7 0H7M0-7V7" stroke="#8EA0EE" stroke-width="1.2"/>', '불 꺼진 창'], ['<path d="M-7-7H7V7H-7Z" fill="#33407A"/><path d="M-7-7H0V0H-7Z" fill="#FFC83D"/><path d="M1 1H7V7H1Z" fill="#FFC83D"/>', '하나씩 켜짐'], ['<path d="M-7-7H7V7H-7Z" fill="#FFC83D"/><path d="M-7 0H7M0-7V7" stroke="#B45309" stroke-width="1.2"/>', '아홉 곳 모두']]);
    const on = b.all('.lt');
    return (t) => { cutOn(b, t < 0.6 ? 0 : t < 3 ? 1 : 2); op(b.q('.all'), 1 - win(t, 5.5, 5.95)); rise(b.q('.hd'), t, 0.1, 0.5);
      on.forEach((e, i) => { const a = 0.6 + i * 0.28, q = t - a; op(e, q < 0 ? 0 : q < 0.08 ? 1 : q < 0.14 ? 0.3 : 1); });
      tf(b.q('.bd'), `translate(45 90) scale(${1 + 0.05 * eio(win(t, 3, 5.5))}) translate(-45 -90)`); };
  } };

  /* P04 숫자로 보는 우리 — 나무가 자라고, 줄이 늘고, 사과가 찬다 */
  P.P04 = { L: 6, init(st) {
    const tree = (s) => `<g transform="scale(${s})"><path d="M-1.6 0V-9H1.6V0Z" fill="#7C4A21"/><circle cy="-15" r="8.4" fill="#2F9E44"/><circle cx="-5" cy="-11" r="5" fill="#2F9E44"/><circle cx="5" cy="-11" r="5" fill="#37B24D"/><g fill="#E03131"><circle cx="-3" cy="-16" r="1.5"/><circle cx="3.4" cy="-13" r="1.5"/><circle cx="1" cy="-19" r="1.5"/></g></g>`;
    const ap = 'M0-9C-5-13-14-9-13 1C-12 10-5 14 0 11C5 14 12 10 13 1C14-9 5-13 0-9Z', id = uid('p04');
    const row = (y, n, sz, v, cls) => `<g class="rw">${T(84, y, 5.8, n, '#4B5B2E', 800, 'text-anchor="end"')}${T(84, y + sz * 0.86, sz, `<tspan class="${cls}">0</tspan><tspan font-size="${sz * 0.56}" dx="1">${v}</tspan>`, '#21330F', 900, 'text-anchor="end" style="letter-spacing:-.05em;font-variant-numeric:tabular-nums"')}</g>`;
    const b = phone(st, '#3F6212', `<rect width="90" height="160" fill="#F1F8D8"/><g class="all"><path d="M0 48H90M0 92H90" stroke="#CFE0A2" stroke-width="1.2"/><path d="M0 44Q20 39 40 44V48H0ZM0 88Q22 82 46 88V92H0Z" fill="#B9D77A"/>
      <g class="t1" transform="translate(18 44)">${tree(1)}</g>${Array.from({ length: 12 }, (_, i) => `<g class="t2" transform="translate(${5 + (i % 4) * 6.6} ${70 + Math.floor(i / 4) * 9})">${tree(0.4)}</g>`).join('')}
      <g transform="translate(19 113)"><clipPath id="${id}"><rect class="ap" x="-16" y="14" width="32" height="0"/></clipPath><path d="${ap}" fill="#F3C9C0"/><path d="${ap}" fill="#E03131" clip-path="url(#${id})"/><path d="M0-9Q0-14 3-16" stroke="#7C4A21" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M1-12Q6-18 11-14Q6-9 1-12Z" fill="#2F9E44"/></g>
      ${row(16, '농사지은 지', 25, '년', 'v1')}${row(62, '가꾸는 나무', 13.4, '그루', 'v2')}${row(104, '다시 찾은 손님', 21, '%', 'v3')}
      <g class="un"><rect y="134" width="90" height="26" fill="#3F6212"/>${T(45, 151, 9, '숫자로 보는 농원', '#F1F8D8', 900, MID)}</g></g>`,
    [[`<g transform="translate(0 8) scale(.68)">${tree(1)}</g>`, '7년'], [`<g transform="translate(-5 6) scale(.4)">${tree(1)}</g><g transform="translate(5 6) scale(.4)">${tree(1)}</g><g transform="translate(0 9) scale(.44)">${tree(1)}</g>`, '3,200그루'], [`<path d="${ap}" fill="#E03131" transform="scale(.58)"/>`, '58%']]);
    const t2 = b.all('.t2'), base = t2.map((e) => e.getAttribute('transform'));
    return (t) => {
      cutOn(b, t < 1.1 ? 0 : t < 1.9 ? 1 : 2); op(b.q('.all'), 1 - win(t, 5.5, 5.95)); b.all('.rw').forEach((e, i) => rise(e, t, 0.2 + i * 0.8, 0.6 + i * 0.8, 6));
      const p = [0, 1, 2].map((i) => eo(win(t, 0.3 + i * 0.8, 1.7 + i * 0.8)));
      b.q('.v1').textContent = Math.round(7 * p[0]); b.q('.v2').textContent = num(3200 * p[1]); b.q('.v3').textContent = Math.round(58 * p[2]);
      tf(b.q('.t1'), `translate(18 44) scale(${0.15 + 1.35 * p[0]})`); t2.forEach((e, i) => { const a = clamp(p[1] * 12 - i); tf(e, `${base[i]} scale(${a})`); }); const h = 28 * 0.58 * p[2]; b.q('.ap').setAttribute('y', 13 - h - 1); b.q('.ap').setAttribute('height', h + 2);
      tf(b.q('.un'), `translate(0 ${28 * (1 - eo(win(t, 3.6, 4.1)))})`);
    };
  } };

  /* P05 감사 카드 — 만년필이 쓰고, 사진 세 장이 툭툭 놓인다 */
  P.P05 = { L: 6, init(st) {
    const id = uid('p05');
    const pic = ['<rect width="30" height="26" fill="#FDE3B5"/><path d="M2 20H28V23H2Z" fill="#8A5A33"/><path d="M4 8h4v12H4z" fill="#E4572E"/><path d="M9 5h4v15H9z" fill="#0F766E"/><path d="M14 9h3v11h-3z" fill="#F59E0B"/><path d="M19 20L24 7l3.4 1.2L23 20z" fill="#4338CA"/>', '<rect width="30" height="26" fill="#BFE3F2"/><path d="M15 0V26M0 12H30" stroke="#fff" stroke-width="2"/><path d="M0 20H30V26H0Z" fill="#A86F3A"/><path d="M8 20Q6 12 13 13L15 9L17 13Q22 13 21 20Z" fill="#F59E0B"/><path d="M21 19Q27 18 25 12" stroke="#F59E0B" stroke-width="2.2" fill="none" stroke-linecap="round"/>', '<rect width="30" height="26" fill="#F6C9D4"/><path d="M6 10H20V17Q20 22 15 22H11Q6 22 6 17Z" fill="#fff"/><path d="M20 12h2a3 3 0 0 1 0 6h-2" fill="none" stroke="#fff" stroke-width="2"/><path d="M10 7q-2-2 0-4M15 7q-2-2 0-4" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>'];
    const b = phone(st, '#6B2340', `<rect width="90" height="160" fill="#FFF6E4"/><path d="M6 6H84V154H6Z" fill="none" stroke="#E7C9A0" stroke-width="1.2"/><g class="all"><clipPath id="${id}"><rect class="cl" x="0" y="10" width="0" height="34"/></clipPath><g clip-path="url(#${id})">${T(45, 33, 15.6, '감사합니다', '#8B1E3F', 900, `${MID} textLength="66" lengthAdjust="spacingAndGlyphs" style="font-style:italic" transform="rotate(-4 45 30)"`)}<path d="M14 42Q40 36 76 37" stroke="#8B1E3F" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>
      <g class="pen"><path d="M0 0L3.4-7L8-4.4Z" fill="#334155"/><path d="M3.4-7L8-4.4L22-27L16-30Z" fill="#0F766E"/><path d="M16-30L22-27L24-31L18.4-34Z" fill="#FFC83D"/></g>
      <g class="ln" ${MID}>${T(45, 54, 6.6, '덕분에 올해도', '#5B3A2E', 800)}${T(45, 63, 6.6, '책방 문을 열었어요', '#5B3A2E', 800)}</g>
      ${pic.map((p) => `<g class="ph"><rect x="-18" y="-17" width="36" height="38" rx="1" fill="#5B3A2E" opacity=".22" transform="translate(1.4 2)"/><rect x="-18" y="-17" width="36" height="38" rx="1" fill="#fff"/><svg x="-15" y="-14" width="30" height="26">${p}</svg></g>`).join('')}
      <g class="fr">${T(80, 149, 7.4, '○○서점 드림', '#8B1E3F', 900, 'text-anchor="end"')}</g></g>`,
    [['<path d="M-7 7L-5 1L4-8L8-4L-1 5Z" fill="#0F9C8C"/><path d="M-7 7L-5 1L-1 5Z" fill="#334155"/>', '손글씨'], ['<path d="M-8-5H4V7H-8Z" fill="#fff" stroke="#8B1E3F" stroke-width="1.4"/><path d="M-3-8H8V4H-3Z" fill="#F6C9D4" stroke="#8B1E3F" stroke-width="1.4"/>', '사진 세 장'], ['<path d="M-8-5H8V6H-8Z" fill="#FFF6E4" stroke="#8B1E3F" stroke-width="1.4"/><path d="M-8-5L0 2L8-5" fill="none" stroke="#8B1E3F" stroke-width="1.4"/>', '보내는 이']]);
    const ph = b.all('.ph'), to = [[27, 90, -9], [62, 96, 7], [42, 118, -3]];
    return (t) => {
      cutOn(b, t < 2.4 ? 0 : t < 3.8 ? 1 : 2); op(b.q('.all'), 1 - win(t, 5.5, 5.95)); const p = win(t, 0.4, 2.4), x = 10 + 70 * p; b.q('.cl').setAttribute('width', x);
      const o = win(t, 2.4, 2.7); tf(b.q('.pen'), `translate(${x + 30 * o} ${32 - 5 * p + Math.sin(t * 17) * 5 * (p < 1 && p > 0 ? 1 : 0) - 30 * o})`); op(b.q('.pen'), win(t, 0.1, 0.4) * (1 - o)); rise(b.q('.ln'), t, 2.2, 2.6);
      ph.forEach((e, i) => { const q = win(t, 2.4 + i * 0.4, 2.75 + i * 0.4), k = 1 + 0.5 * (1 - q) * (1 - q); op(e, q * 3); tf(e, `translate(${to[i][0]} ${to[i][1] + 60 * (1 - q) * (1 - q)}) rotate(${to[i][2] + 24 * (1 - q)}) scale(${k})`); }); rise(b.q('.fr'), t, 3.8, 4.2);
    };
  } };

  /* P06 언론 소식 — 형광펜이 지나가면 신문 사진 속 책방에 불이 켜진다 */
  P.P06 = { L: 6, init(st) {
    const b = phone(st, '#27272F', `<rect width="90" height="160" fill="#3A3A46"/><g class="all"><g class="np"><path d="M9 10H85V138H9Z" fill="#000" opacity=".3"/><path d="M6 7H82V135H6Z" fill="#F3EEDF"/>${T(44, 19, 9, '○ ○ 신 문', '#24211B', 900, MID)}<path d="M11 23H77M11 25H77" stroke="#24211B" stroke-width="1"/>
      <g fill="#FFDE3B"><rect class="h1" x="9" y="30" height="13" width="0"/><rect class="h2" x="9" y="46" height="13" width="0"/></g>${T(11, 40.4, 10.4, '골목 책방, 밤마다', '#24211B', 900, 'textLength="66" lengthAdjust="spacingAndGlyphs"')}${T(11, 56.4, 10.4, '불 켜는 이유', '#24211B', 900)}
      <svg x="11" y="64" width="66" height="42" viewBox="0 0 66 42"><rect width="66" height="42" fill="#3E4350"/><path d="M8 42V12H58V42Z" fill="#5C5348"/><path d="M5 8H61V14H5Z" fill="#8B7A63"/><rect x="13" y="18" width="24" height="17" fill="#2C2F38"/><rect x="43" y="18" width="10" height="24" fill="#2C2F38"/><g class="lit"><rect x="13" y="18" width="24" height="17" fill="#FFD976"/><rect x="43" y="18" width="10" height="24" fill="#FFC94D"/><path d="M13 42L9 35H41L45 42Z" fill="#FFD976" opacity=".35"/></g><path d="M13 30H37M16 22v8M19.4 23v7M22.6 21v9M27 24v6M30 22v8M34 23v7" stroke="#6B3F22" stroke-width="2"/><circle cx="50" cy="31" r="1" fill="#5C5348"/><path class="lit" d="M33 14V16" stroke="#FFD976" stroke-width="2"/></svg>
      <g fill="#B9B2A0">${[112, 117, 122, 127].map((y, i) => `<rect x="11" y="${y}" width="${[30, 30, 28, 20][i]}" height="2"/><rect x="47" y="${y}" width="${[30, 28, 30, 24][i]}" height="2"/>`).join('')}</g></g>
      <g class="pen"><path d="M0 0L4-8L11-4Z" fill="#FFDE3B"/><path d="M4-8L11-4L22-24L14-29Z" fill="#22C3A6"/></g>
      <g class="lb"><rect x="4" y="140" width="82" height="15" rx="4" fill="#FFDE3B"/>${T(45, 150.6, 7.6, '○○신문 · 11월 12일', '#24211B', 900, MID)}</g></g>`,
    [['<path d="M-7-8H7V8H-7Z" fill="#F3EEDF"/><path d="M-5-5H5M-5-1.6H5M-5 1.6H0M-5 5H0" stroke="#24211B" stroke-width="1.5"/>', '신문 등장'], ['<path d="M-8 6H8" stroke="#FFDE3B" stroke-width="5"/><path d="M-3 4L-1-2L6-8L8-5L2 2Z" fill="#22C3A6"/>', '형광펜'], ['<path d="M-8-5H4L8 0L4 5H-8Z" fill="#F5B301"/><circle cx="-4.4" r="1.4" fill="#fff"/>', '출처·날짜']]);
    return (t) => {
      cutOn(b, t < 1.2 ? 0 : t < 2.4 ? 1 : 2); op(b.q('.all'), 1 - win(t, 5.5, 5.95)); const p = eo(win(t, 0.2, 0.8)); op(b.q('.np'), p * 2); tf(b.q('.np'), `translate(0 ${150 * (1 - p)}) rotate(${-3 + 9 * (1 - p)} 45 80)`);
      const a = eio(win(t, 1.2, 1.7)), c = eio(win(t, 1.75, 2.2)); b.q('.h1').setAttribute('width', 70 * a); b.q('.h2').setAttribute('width', 54 * c); const d = a < 1 || t < 1.72;
      tf(b.q('.pen'), d ? `translate(${10 + 70 * a} ${40 - 3 * a})` : `translate(${10 + 54 * c + 40 * win(t, 2.25, 2.5)} ${56 - 3 * c})`); op(b.q('.pen'), win(t, 1.05, 1.2) * (1 - win(t, 2.25, 2.5)));
      b.all('.lit').forEach((e) => op(e, t < 2.2 ? 0 : t < 2.3 ? 1 : t < 2.38 ? 0.3 : 1)); rise(b.q('.lb'), t, 2.4, 2.8, 16);
    };
  } };

  /* P07 신메뉴 — 도장이 쾅 찍히는 순간 꿀차가 출렁인다 */
  P.P07 = { L: 5, init(st) {
    const b = phone(st, '#A35A00', `<rect width="90" height="160" fill="#FFF3C9"/><circle cx="45" cy="54" r="42" fill="#FFD24A"/><g class="all"><g class="cp"><ellipse cx="45" cy="90" rx="28" ry="5" fill="#D98E04" opacity=".45"/><path d="M62 50h5a9 9 0 0 1 0 20h-6" fill="none" stroke="#fff" stroke-width="5"/><path d="M22 36H66L62 82Q61 88 55 88H33Q27 88 26 82Z" fill="#fff" opacity=".75"/><path class="tea" fill="#F08C00"/>
      <g class="yz"><g transform="translate(36 60)"><circle r="8" fill="#FFE066"/><circle r="6" fill="#FFF3BF"/><path d="M0-6V6M-5.2-3L5.2 3M-5.2 3L5.2-3" stroke="#FFD43B" stroke-width="1.4"/></g><g transform="translate(52 70)"><circle r="7" fill="#FFE066"/><circle r="5.2" fill="#FFF3BF"/><path d="M0-5V5M-4.4-2.6L4.4 2.6M-4.4 2.6L4.4-2.6" stroke="#FFD43B" stroke-width="1.3"/></g></g><path d="M22 36H66L62 82Q61 88 55 88H33Q27 88 26 82Z" fill="none" stroke="#fff" stroke-width="2"/></g>
      <g class="sm" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"><path d="M34 30q-5-5 0-10t0-10"/><path d="M52 30q-5-5 0-10t0-10"/></g>
      <g class="nw"><circle r="16" fill="#D62828"/><circle r="13" fill="none" stroke="#fff" stroke-width="1.2"/>${T(0, 4, 11, 'NEW', '#fff', 900, MID)}</g>
      <g class="ln">${T(8, 113, 12.6, '유자 꿀차', '#5C3200', 900)}</g><g class="ln">${T(8, 131, 14, '5,800원', '#C92A2A', 900, 'style="letter-spacing:-.03em"')}</g><g class="ln"><rect x="7" y="138" width="56" height="13" rx="6.5" fill="#5C3200"/>${T(35, 147.4, 7.6, '12월 10일부터', '#FFE8A3', 900, MID)}</g></g>`,
    [['<path d="M-6-5H4L3 7H-5Z" fill="#F59F00"/><path d="M4-3h2a2.6 2.6 0 0 1 0 6H3.6" fill="none" stroke="#F59F00" stroke-width="1.6"/>', '사진 크게'], ['<circle r="8" fill="#D62828"/><path d="M-4 0H4M0-4V4" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>', 'NEW 쾅'], ['<path d="M-7-5H7M-7 0H3M-7 5H6" stroke="#5C3200" stroke-width="3" stroke-linecap="round"/>', '가격·날짜']]);
    const ln = b.all('.ln');
    return (t) => {
      cutOn(b, t < 1 ? 0 : t < 1.5 ? 1 : 2); op(b.q('.all'), 1 - win(t, 4.6, 4.95)); const p = eo(win(t, 0.2, 0.8)), j = t > 1.2 ? Math.exp(-(t - 1.2) * 3) : 0, s = Math.sin((t - 1.2) * 18) * j; op(b.q('.cp'), p); tf(b.q('.cp'), `translate(45 88) scale(${0.7 + 0.3 * p}) translate(-45 -88)`);
      const l = 47 + s * 5, r = 47 - s * 5; b.q('.tea').setAttribute('d', `M23.2 ${l}Q34 ${47 + s * 3 + Math.sin(t * 3)} 44 47T64.8 ${r}L61.8 82Q61 87 55 87H33Q27 87 26.2 82Z`); tf(b.q('.yz'), `rotate(${s * 8} 44 62) translate(0 ${Math.sin(t * 2) * 0.8})`);
      stamp(b.q('.nw'), t, 1, 71, 26, -14); tf(b.q('.scr'), `translate(${s * 1.6} ${s * 1.2})`); op(b.q('.sm'), 0.85 * p); tf(b.q('.sm'), `translate(${Math.sin(t * 2) * 1.5} ${-Math.abs(Math.sin(t * 1.3)) * 2})`);
      ln.forEach((e, i) => { const q = eo(win(t, 1.5 + i * 0.3, 1.9 + i * 0.3)); op(e, q); tf(e, `translate(${-40 * (1 - q)} 0)`); });
    };
  } };
}
