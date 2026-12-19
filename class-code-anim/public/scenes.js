// © BUYLIFE. 카드 56가지의 움직이는 장면(AIMaster 자체 그림, 2026-12-19 라이브 플레이그라운드 개편).
// 규칙: 장면은 «시간 t의 순수 함수»(같은 t면 같은 그림). 글자를 가려도 물건의 움직임만으로 뜻이 보이게.
//   카드의 예시 글과 장면 순서(dx.json)는 scripts/card-overrides.json 한 곳에서 고치고 scripts/apply-cards.mjs 로 새긴다.
export function register(P, H) {
  const { clamp, eo, eio, ebk, win } = H;
  const NS = 'http://www.w3.org/2000/svg';
  const num = (n) => Math.round(n).toLocaleString('ko-KR');
  let uid = 0;
  // 무대 전체를 채우는 그림판. 좌표는 가로 160 × 세로 90.
  const board = (st, bg, inner) => {
    st.style.background = bg;
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 160 90'); s.setAttribute('class', 'fill'); s.style.cssText = 'width:100%;height:100%;font-family:inherit';
    s.innerHTML = inner; st.append(s);
    return { s, q: (k) => s.querySelector(k), all: (k) => [...s.querySelectorAll(k)] };
  };
  const op = (e, v) => e.setAttribute('opacity', clamp(v).toFixed(3));
  const tf = (e, v) => e.setAttribute('transform', v);
  const T = (x, y, size, txt, fill = '#12211F', w = 800, more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${w}" fill="${fill}" ${more}>${txt}</text>`;
  const MID = 'text-anchor="middle"';

  /* R01 핵심 숫자 4칸 — 숫자가 오르는 만큼 동전·사람·고리·영수증이 같이 자란다 */
  P.R01 = { L: 6, init(st) {
    const id = `r01${uid++}`;
    const K = [['매출', 4850, '만 원', '#0F766E', '#CFF3EA'], ['새 예약', 212, '건', '#B45309', '#FDE9C8'], ['다시 온 손님', 63, '%', '#4338CA', '#E0E2FD'], ['한 분 평균', 34000, '원', '#BE185D', '#FCE0EC']];
    const at = (i) => [6 + (i % 2) * 76, 18 + (i > 1 ? 35 : 0)];
    const pic = [
      [0, 1, 2, 3, 4, 5].map((k) => `<g class="p"><ellipse cx="13" cy="${24 - k * 3.1}" rx="8" ry="2.6" fill="#B7791F"/><ellipse cx="13" cy="${23 - k * 3.1}" rx="8" ry="2.6" fill="#F6C453"/></g>`).join(''),
      [0, 1, 2, 3, 4, 5].map((k) => `<g class="p" transform="translate(${5 + (k % 3) * 8} ${7.5 + (k > 2 ? 12 : 0)}) scale(.9)"><circle r="2.4" fill="#B45309"/><path d="M-3.6 8a3.6 4.6 0 0 1 7.2 0z" fill="#B45309"/></g>`).join(''),
      `<circle cx="13" cy="15.5" r="8.5" fill="none" stroke="#fff" stroke-width="4.6"/><circle class="ring" cx="13" cy="15.5" r="8.5" fill="none" stroke="#4338CA" stroke-width="4.6" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 13 15.5)"/><path d="M13 12.4v6.2M9.9 15.5h6.2" stroke="#4338CA" stroke-width="1.4" stroke-linecap="round"/>`,
      `<rect x="3" y="4" width="20" height="3" rx="1.5" fill="#831843"/><clipPath id="${id}"><rect class="clip" x="0" y="5.6" width="26" height="0"/></clipPath><g clip-path="url(#${id})"><path d="M5.5 5.5h15v21l-2.5-1.7-2.5 1.7-2.5-1.7-2.5 1.7-2.5-1.7-2.5 1.7z" fill="#fff"/><path d="M8 11h10M8 14.5h7M8 18h10" stroke="#F0A3C4" stroke-width="1.3" stroke-linecap="round"/><path d="M8 22h10" stroke="#BE185D" stroke-width="1.8" stroke-linecap="round"/></g>`,
    ];
    const b = board(st, '#EAF4F1', `<g class="all">${T(6, 11.5, 6.4, '11월 우리 매장 성적', '#0B3B36', 900, 'class="hd"')}
      ${K.map(([n, , u, c, bg], i) => { const [x, y] = at(i); return `<g class="tile"><rect x="${x}" y="${y}" width="72" height="31" rx="3.4" fill="#fff"/><g transform="translate(${x + 43} ${y})"><path d="M0 0h25.6a3.4 3.4 0 0 1 3.4 3.4v24.2a3.4 3.4 0 0 1-3.4 3.4H0z" fill="${bg}"/><g class="pic">${pic[i]}</g></g>${T(x + 4.5, y + 9.5, 4.1, n, '#4B5F5B', 800)}${T(x + 4.5, y + 21.4, 9.6, '0', c, 900, 'class="v" style="font-variant-numeric:tabular-nums;letter-spacing:-.04em"')}${T(x + 4.5, y + 27.8, 3.2, u, '#4B5F5B', 800)}</g>`; }).join('')}</g>`);
    const all = b.q('.all'), hd = b.q('.hd'), tile = b.all('.tile'), v = b.all('.v'), ring = b.q('.ring'), clip = b.q('.clip');
    const coins = [...tile[0].querySelectorAll('.p')], ppl = [...tile[1].querySelectorAll('.p')];
    return (t) => {
      op(all, 1 - win(t, 5.4, 5.9)); op(hd, win(t, 0.2, 0.6)); tf(hd, `translate(0 ${-3 * (1 - eo(win(t, 0.2, 0.7)))})`);
      tile.forEach((e, i) => { const p = eo(win(t, 0.6 + i * 0.25, 1 + i * 0.25)); op(e, p); tf(e, `translate(0 ${(1 - p) * 7})`); });
      const p = K.map((k, i) => eo(win(t, 0.9 + i * 0.25, 2.3 + i * 0.25)));
      v.forEach((e, i) => { e.textContent = num(K[i][1] * p[i]); });
      coins.forEach((e, k) => { const a = clamp(p[0] * 6 - k); op(e, a * 3); tf(e, `translate(0 ${(1 - a) * -9})`); });
      ppl.forEach((e, k) => { e.style.opacity = 0.18 + 0.82 * clamp(p[1] * 6 - k); });
      ring.setAttribute('stroke-dasharray', `${63 * p[2]} 100`); clip.setAttribute('height', 22 * p[3]);
    };
  } };

  /* 세로 영상용 틀 — 왼쪽에 휴대폰 화면, 오른쪽에 지금 몇 번째 장면인지 알려 주는 그림 띠 */
  const phone = (st, bg, inner, cuts) => board(st, bg, `<rect x="24.5" y="2" width="50" height="86" rx="5" fill="#0B1220"/><svg x="26.5" y="4" width="46" height="82" viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice"><g class="scr">${inner}</g></svg>
    ${cuts.map(([icon, name], i) => `<g class="cut" transform="translate(88 ${10 + i * 25})"><rect width="50" height="20" rx="4" fill="#fff" fill-opacity=".1"/><rect class="on" width="50" height="20" rx="4" fill="#fff"/><g transform="translate(11 10)">${icon}</g><text x="23" y="12" font-size="5.2" font-weight="900" class="nm">${name}</text></g>${i < cuts.length - 1 ? `<path d="M112 ${31.2 + i * 25}l3 2.6 3-2.6" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round" transform="translate(-4 0)"/>` : ''}`).join('')}`);
  const lightCut = (b, k) => b.all('.cut').forEach((e, i) => { const on = i === k; e.querySelector('.on').setAttribute('opacity', on ? 1 : 0); e.querySelector('.nm').setAttribute('fill', on ? '#0F172A' : '#CBD5E1'); });

  /* A01 불편 → 해결 → 결과 — 젖은 우산과 물웅덩이, 우산꽂이가 들어오고 바닥이 마른다 */
  P.A01 = { L: 8, init(st) {
    const umb = (c, d) => `<g class="u"><path d="M0 0V-47q0-6 5-6t5 5" fill="none" stroke="#7C4A21" stroke-width="2.2" stroke-linecap="round"/><path d="M0-1L-6.5-34Q0-39 6.5-34Z" fill="${c}"/><path d="M0-1L-1.5-35.8L1.5-35.8Z" fill="${d}"/></g>`;
    const drop = '<path d="M0-5.5Q4.2 0 0 3Q-4.2 0 0-5.5Z" fill="#3B82F6"/>';
    const b = phone(st, '#1E3A4C', `<rect width="90" height="160" fill="#F4E7D3"/><rect y="112" width="90" height="48" fill="#D9A875"/><path d="M0 128h90M0 144h90M22 112v16M60 112v16M40 128v16M78 128v16M20 144v16M58 144v16" stroke="#C4915D" stroke-width="1"/>
      <rect x="12" y="58" width="66" height="30" rx="2" fill="#A9C9DE" stroke="#fff" stroke-width="3"/><circle class="sun" cx="62" cy="72" r="7" fill="#FFD34E"/><g class="rain" stroke="#E6F2FA" stroke-width="1.3" stroke-linecap="round">${[0, 1, 2, 3, 4, 5, 6, 7].map((k) => `<path d="M${18 + k * 8} ${64 + (k * 7) % 15}l-1.6 5"/>`).join('')}</g>
      <ellipse class="pud" cx="45" cy="132" rx="38" ry="10" fill="#6FB0DC"/><ellipse class="pud2" cx="38" cy="130" rx="15" ry="3" fill="#B9DDF3"/>
      <g class="shine" fill="#fff">${[[16, 124], [74, 130], [60, 148]].map(([x, y]) => `<path transform="translate(${x} ${y})" d="M0-6L1.4-1.4L6 0L1.4 1.4L0 6L-1.4 1.4L-6 0L-1.4-1.4Z"/>`).join('')}</g>
      ${umb('#E4572E', '#B93C18')}${umb('#2F6FB0', '#1F4F82')}${umb('#5B8C3A', '#3F6826')}
      <g class="dr">${drop}</g><g class="dr">${drop}</g><g class="dr">${drop}</g>
      <g class="rack"><path d="M19 104h52l-4 34H23z" fill="#0F766E"/><path d="M19 104h52v5H19z" fill="#14B8A6"/><path d="M31 120q4-6 8 0t8 0 8 0" fill="none" stroke="#A7F3E4" stroke-width="2.4" stroke-linecap="round"/></g>
      <rect class="dark" width="90" height="160" fill="#14202B"/>
      <g class="t1" ${MID}>${T(45, 24, 11.5, '이런 적 있죠?', '#fff', 900)}${T(45, 40, 7, '비 오는 날 바닥이 흥건', '#D5DEE6', 800)}</g>
      <g class="t2" ${MID}>${T(45, 25, 10.5, '빗물받이', '#0B4F49', 900)}${T(45, 39, 10.5, '우산꽂이', '#0B4F49', 900)}</g>
      <g class="t3" ${MID}><rect x="4" y="9" width="82" height="42" rx="6" fill="#FFD34E"/>${T(45, 26, 12, '바닥이', '#12211F', 900)}${T(45, 42, 12, '보송해졌어요', '#12211F', 900)}</g>`,
    [['<path d="M0-7.5Q6.5 0 0 5Q-6.5 0 0-7.5Z" fill="#60A5FA"/>', '1 불편'], ['<path d="M-7-4H7L5 7H-5Z" fill="#14B8A6"/><path d="M-3-4v-5M3-4v-5" stroke="#E4572E" stroke-width="2" stroke-linecap="round"/>', '2 해결'], ['<path d="M0-8L2-2L8 0L2 2L0 8L-2 2L-8 0L-2-2Z" fill="#F5B301"/>', '3 결과']]);
    const g = (k) => b.q(k), u = b.all('.u'), dr = b.all('.dr'), scr = g('.scr');
    const from = [[19, 124, 9], [45, 122, -5], [70, 125, -11]], to = [[31, 126, 0], [45, 126, 0], [59, 126, 0]];
    return (t) => {
      lightCut(b, t < 2.5 ? 0 : t < 5 ? 1 : 2);
      const lit = win(t, 2.4, 2.8), dry = eio(win(t, 3.7, 4.9));
      op(scr, 1 - win(t, 7.6, 7.95)); op(g('.dark'), 0.56 * (1 - lit)); op(g('.rain'), 1 - win(t, 4.6, 5.1)); op(g('.sun'), win(t, 4.8, 5.3)); g('.sun').setAttribute('cy', 80 - 8 * eo(win(t, 4.8, 5.6)));
      [...g('.rain').children].forEach((e, k) => tf(e, `translate(0 ${((t * 26 + k * 5) % 16) - 6})`));
      const wet = (0.55 + 0.45 * eo(win(t, 0, 2))) * (1 - dry);
      g('.pud').setAttribute('rx', 38 * wet); g('.pud').setAttribute('ry', 10 * wet); g('.pud2').setAttribute('rx', 15 * wet); op(g('.pud2'), wet * 1.6);
      tf(g('.rack'), `translate(${(1 - ebk(win(t, 2.6, 3.2))) * 90} 0)`);
      u.forEach((e, i) => { const p = eio(win(t, 3.2 + i * 0.25, 3.8 + i * 0.25)), m = (a) => from[i][a] + (to[i][a] - from[i][a]) * p; tf(e, `translate(${m(0)} ${m(1) - Math.sin(p * Math.PI) * 24}) rotate(${m(2)})`); });
      dr.forEach((e, i) => { const c = (t * 0.9 + i * 0.37) % 1; tf(e, `translate(${from[i][0]} ${122 + c * 8}) scale(${1.1 - c * 0.7})`); op(e, (1 - c) * (1 - win(t, 3.1, 3.3))); });
      op(g('.shine'), win(t, 5, 5.3) * (0.65 + 0.35 * Math.sin(t * 6)));
      op(g('.t1'), win(t, 0.1, 0.4) * (1 - win(t, 2.3, 2.5))); op(g('.t2'), win(t, 2.7, 3) * (1 - win(t, 4.8, 5)));
      const r = eo(win(t, 5.1, 5.6)); op(g('.t3'), r); tf(g('.t3'), `translate(0 ${(1 - r) * 12})`);
    };
  } };

  /* P01 카드뉴스 넘기기 — 다섯 장을 넘기는 동안 시든 화분이 살아난다. 앞뒤 장이 양옆에 살짝 보인다 */
  P.P01 = { L: 10, init(st) {
    const plant = (v) => { const c = ['#A58A4A', '#9BA04C', '#6FA04A', '#3F9E55', '#1FA463'][Math.round(v * 4)];
      return `${[-1, 0, 1].map((s) => { const ex = s * (7 + (1 - v) * 7) + (s === 0 ? (1 - v) * 9 : 0), ey = -(s === 0 ? 27 : 20) * (0.35 + 0.65 * v); return `<path d="M0 0Q${s * 2} ${-18 - v * 6} ${ex} ${ey}" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/><g transform="translate(${ex} ${ey}) rotate(${(1 - v) * (s < 0 ? -120 : 120) + s * 35})"><path d="M0 2Q-6-4 0-12Q6-4 0 2Z" fill="${c}"/></g><g transform="translate(${ex * 0.5} ${ey * 0.62}) rotate(${s * 70 + (1 - v) * 60})"><path d="M0 1Q-4-3 0-9Q4-3 0 1Z" fill="${c}"/></g>`; }).join('')}<path d="M-11 0H11L8.5 15H-8.5Z" fill="#D9683C"/><rect x="-12.5" y="-2" width="25" height="5" rx="1.5" fill="#B94F27"/>`; };
    const C = [
      ['#12372A', '#fff', ['화분이 자꾸', '시드나요?'], 0, ''],
      ['#FFF4DC', '#12372A', ['흙부터', '만져 보기'], 0.25, '<path class="hand" d="M13 -3l11-9q3-2 5 0l5 6q2 3-1 5l-7 5q-4 2-7-1l-3 1q-3 0-3-3z" fill="#F2B48C" stroke="#C98155" stroke-width=".8"/>'],
      ['#DDF0FB', '#12372A', ['아침에', '물 주기'], 0.5, '<g class="can"><path d="M15-33h13v11H15zM15-29l-10-5M28-31q6 0 6 5t-6 4" fill="#4B8DB8" stroke="#2F6C94" stroke-width="1.8" stroke-linejoin="round"/></g><g class="wd" fill="#3B82F6"><circle r="1.1" cx="3" cy="-29"/><circle r="1.1" cx="0" cy="-24"/><circle r="1.1" cx="5" cy="-20"/><circle r="1.1" cx="1" cy="-15"/></g>'],
      ['#FFE9A8', '#12372A', ['햇빛 드는', '창가로'], 0.75, '<g class="ray"><circle cx="20" cy="-26" r="5.5" fill="#F59E0B"/><path d="M20-35v-3M28.5-26h3M26-32l2.2-2.2M26-20l2.2 2.2M14-32l-2.2-2.2" stroke="#F59E0B" stroke-width="1.5" stroke-linecap="round"/></g>'],
      ['#0F766E', '#fff', ['저장해 두고', '오늘 해 보세요'], 1, '<path class="bm" d="M18-38h9v13l-4.5-3.4L18-25z" fill="#FFD34E"/>'],
    ];
    const b = board(st, '#24413A', `<g class="row">${C.map(([bg, c, l, v, x], i) => `<g class="pg"><rect x="-31" y="-39" width="62" height="78" rx="3.5" fill="${bg}"/>${T(-25, -24, 7.4, l[0], c, 900)}${T(-25, -14.5, 7.4, l[1], c, 900)}<g transform="translate(0 23) scale(.8)">${plant(v)}${x}</g>${i && i < 4 ? `<circle cx="-22" cy="30" r="4.6" fill="${c}"/>${T(-22, 32, 5.6, i, bg, 900, MID)}` : ''}${T(26, 33, 3.6, `${i + 1}/5`, c, 800, 'text-anchor="end" fill-opacity=".7"')}</g>`).join('')}</g><g transform="translate(80 86.4)">${C.map((_, i) => `<circle class="dot" cx="${(i - 2) * 5}" r="1.2" fill="#fff"/>`).join('')}</g>`);
    const pg = b.all('.pg'), dot = b.all('.dot'), row = b.q('.row'), hand = b.q('.hand'), wd = [...b.q('.wd').children], ray = b.q('.ray'), bm = b.q('.bm');
    return (t) => {
      let x = 0; for (let i = 0; i < 4; i++) x += eio(win(t, 1.8 + i * 1.8, 2.3 + i * 1.8));
      op(row, win(t, 0, 0.3) * (1 - win(t, 9.6, 9.95)));
      pg.forEach((e, i) => { const d = i - x, a = Math.min(1, Math.abs(d)); tf(e, `translate(${80 + d * 63} 43) scale(${1 - a * 0.16}) rotate(${clamp(d, -1, 1) * 2})`); e.style.opacity = 1 - a * 0.5; });
      dot.forEach((e, i) => { const a = clamp(1 - Math.abs(i - x)); e.setAttribute('r', 1 + a * 0.8); e.style.opacity = 0.4 + a * 0.6; });
      tf(hand, `translate(${-Math.abs(Math.sin(t * 3)) * 3} ${Math.abs(Math.sin(t * 3)) * 2})`);
      wd.forEach((e, k) => { const c = (t * 1.3 + k * 0.25) % 1; e.setAttribute('cy', -31 + c * 26); e.style.opacity = 1 - c * 0.6; });
      tf(ray, `rotate(${Math.sin(t * 1.5) * 5} 20 -26)`); tf(bm, `translate(0 ${-Math.abs(Math.sin(Math.max(0, t - 7.7) * 3)) * 2.5})`);
    };
  } };

  /* L06 오늘의 학습 목표 — 체크가 하나 찰 때마다 왼쪽 잔의 하트가 완성된다 */
  P.L06 = { L: 6, init(st) {
    const G = [['우유 거품을 곱게 낼 수 있다', '#F97316'], ['하트 모양을 부을 수 있다', '#E11D48'], ['잔을 따뜻하게 준비할 수 있다', '#7C3AED']];
    const heart = 'M0 15C-20 2-18-13-8-13C-3-13 0-9 0-6C0-9 3-13 8-13C18-13 20 2 0 15Z';
    const b = board(st, '#F6E7D6', `<g class="all"><rect width="58" height="90" fill="#C98F5E"/><path d="M0 22h58M0 46h58M0 70h58" stroke="#B57B4B" stroke-width=".8"/>
      <ellipse cx="30" cy="49" rx="25" ry="25" fill="#8F5A33" opacity=".35"/><circle cx="29" cy="46" r="24" fill="#fff"/><circle cx="29" cy="46" r="19" fill="#F3F4F6"/><path d="M45 34q9-3 9 4t-9 5" fill="none" stroke="#fff" stroke-width="4.4"/><circle cx="29" cy="46" r="17" fill="#7A4322"/><circle class="crema" cx="29" cy="46" r="16" fill="none" stroke="#A8663A" stroke-width="2"/><g class="ht"><path d="${heart}" fill="#FFF3DF"/><path class="in" d="${heart}" transform="scale(.55)" fill="none" stroke="#C98F5E" stroke-width="1.6"/></g>
      <g class="hd">${T(66, 14, 4.2, '라테 아트 첫 시간', '#9A3412', 900)}${T(66, 24, 8, '끝나면 할 수 있어요', '#3B2314', 900)}</g>
      ${G.map(([g, c], i) => `<g class="rw"><g transform="translate(66 ${32 + i * 18})"><rect width="88" height="14.5" rx="3" fill="#fff"/><rect class="bx" x="3" y="2.8" width="9" height="9" rx="2" fill="#fff" stroke="#3B2314" stroke-width="1.1"/><path class="ck" d="M5 7.4l2 2.2 3.4-4.4" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" pathLength="10" stroke-dasharray="10" stroke-dashoffset="10"/>${T(16, 9.2, 5.1, g, '#3B2314', 800)}</g></g>`).join('')}</g>`);
    const all = b.q('.all'), ht = b.q('.ht'), hd = b.q('.hd'), rw = b.all('.rw'), bx = b.all('.bx'), ck = b.all('.ck'), inn = b.q('.in');
    return (t) => {
      op(all, 1 - win(t, 5.5, 5.95)); const h0 = eo(win(t, 0.2, 0.6)); op(hd, h0); tf(hd, `translate(0 ${(h0 - 1) * 3})`);
      rw.forEach((e, i) => { const p = eo(win(t, 0.6 + i * 0.4, 1 + i * 0.4)); op(e, p); tf(e, `translate(${(p - 1) * 9} 0)`); });
      const k = G.map((_, i) => win(t, 3.4 + i * 0.4, 3.65 + i * 0.4));
      bx.forEach((e, i) => { e.setAttribute('fill', k[i] ? G[i][1] : '#fff'); e.setAttribute('stroke', k[i] ? G[i][1] : '#3B2314'); ck[i].setAttribute('stroke-dashoffset', 10 * (1 - k[i])); });
      const f = (eo(k[0]) + eo(k[1]) + eo(k[2])) / 3;
      tf(ht, `translate(29 ${46 + (1 - f) * 5}) scale(${0.12 + 0.72 * f})`); op(ht, f * 5); op(inn, win(t, 4.2, 4.5));
    };
  } };

  /* N10 신규 직원 첫 주 — 벽걸이 달력이 한 장씩 젖혀지고, 새 직원이 그 앞으로 걸어간다 */
  P.N10 = { L: 8, init(st) {
    const D = [['월', '매장 한 바퀴', 0, '#E4572E'], ['화', '음료 외우기', 0, '#D97706'], ['수', '계산 연습', 1, '#0F766E'], ['목', '마감 청소', 1, '#2563EB'], ['금', '혼자 문 열기', 1, '#7C3AED']];
    const W = ['이 점장', '한 매니저'];
    const ic = ['<path d="M0 9C-9-1-6-9 0-9S9-1 0 9Z" fill="#E4572E"/><circle cy="-2.6" r="2.7" fill="#fff"/>',
      '<path d="M-6-5H6L4.4 9H-4.4Z" fill="#F6C453"/><path d="M-5.4 0H5.4L4.4 9H-4.4Z" fill="#9A5B25"/><path d="M1-5L4-11" stroke="#12211F" stroke-width="1.4"/>',
      '<rect x="-8" y="-7" width="16" height="12" rx="2" fill="#0F766E"/><path d="M-8-3h16" stroke="#0B3B36" stroke-width="2.6"/><rect x="-3" y="1" width="9" height="9" rx="1" fill="#fff" stroke="#0F766E"/><path d="M-1 4h5M-1 7h3" stroke="#0F766E"/>',
      '<path d="M4-10L-1 2" stroke="#8A5A33" stroke-width="2" stroke-linecap="round"/><path d="M-5 1L3 4L1 10L-9 8Z" fill="#2563EB"/><circle cx="7" cy="7" r="1" fill="#93C5FD"/><circle cx="9" cy="3" r="1.4" fill="#93C5FD"/>',
      '<circle cx="-4" cy="-4" r="4.6" fill="none" stroke="#7C3AED" stroke-width="2.6"/><path d="M-.6-.6L8 8M4.6 4.6l2.6-2.6M7 7l2-2" stroke="#7C3AED" stroke-width="2.6" stroke-linecap="round"/>'];
    const X = (i) => 8 + i * 29.2, TOP = 18;
    const b = board(st, '#CFE4F5', `<g class="all"><rect y="78" width="160" height="12" fill="#8FB3CE"/>${T(8, 11.5, 6.2, '첫 주 안내', '#12324A', 900, 'class="hd"')}
      ${D.map(([d, a, w, c], i) => `<g class="cell"><rect x="${X(i)}" y="${TOP}" width="27" height="42" rx="2" fill="#fff"/><g transform="translate(${X(i) + 13.5} ${TOP + 15})">${ic[i]}</g>${T(X(i) + 13.5, TOP + 32, 4, a, '#12211F', 900, MID)}<rect x="${X(i) + 4.5}" y="${TOP + 34.6}" width="18" height="5.4" rx="2.7" fill="${w ? '#CCFBF1' : '#FFEDD5'}"/>${T(X(i) + 13.5, TOP + 38.5, 3, W[w], w ? '#0F5F57' : '#9A3412', 800, MID)}
        <g class="sh"><rect x="${X(i)}" width="27" height="42" rx="2" fill="${c}"/>${T(X(i) + 13.5, 28, 16, d, '#fff', 900, MID)}</g><path d="M${X(i) + 7} ${TOP - 3}v6M${X(i) + 20} ${TOP - 3}v6" stroke="#334155" stroke-width="1.8" stroke-linecap="round"/></g>`).join('')}
      <g class="man"><path class="l1" stroke="#1E293B" stroke-width="2.4" stroke-linecap="round"/><path class="l2" stroke="#1E293B" stroke-width="2.4" stroke-linecap="round"/><path d="M-3.6-5Q-4-13 0-13T3.6-5Z" fill="#F97316"/><circle cy="-15.6" r="3.2" fill="#F2B48C"/><path d="M-3.4-16.2Q-3-20 .5-19.4T3.4-16.6Z" fill="#3B2314"/></g></g>`);
    const all = b.q('.all'), hd = b.q('.hd'), cell = b.all('.cell'), sh = b.all('.sh'), man = b.q('.man'), l1 = b.q('.l1'), l2 = b.q('.l2');
    return (t) => {
      op(all, 1 - win(t, 7.4, 7.9)); op(hd, win(t, 0.1, 0.5)); cell.forEach((e) => op(e, win(t, 0.3, 0.6)));
      let x = -8, go = 0; const stops = D.map((_, i) => X(i) + 13.5);
      stops.forEach((s, i) => { const a = i === 0 ? 0.1 : 0.35 + i * 0.9, p = win(t, a, a + 0.5); if (p > 0) { x += (s - (i ? stops[i - 1] : -8)) * eio(p); } if (p > 0 && p < 1) go = 1; });
      const s = go ? Math.sin(t * 18) * 3.2 : 1.4; tf(man, `translate(${x} ${85 - (go ? Math.abs(Math.sin(t * 18)) * 0.8 : 0)})`); l1.setAttribute('d', `M-1-5L${-s} 0`); l2.setAttribute('d', `M1-5L${s} 0`);
      sh.forEach((e, i) => { const a = Math.PI * eio(win(t, 0.7 + i * 0.9, 1.3 + i * 0.9)); tf(e, `translate(0 ${TOP}) scale(1 ${Math.cos(a).toFixed(4)})`); op(e, a < 1.6 ? 1 : 1 - (a - 1.6) / 1.2); });
    };
  } };

  /* D02 눌림·늘어남 — 젤리가 방석 사이를 폴짝. 점선은 원래 모양, 넓이는 늘 같다 */
  P.D02 = { L: 2.6, init(st) {
    const jelly = 'M-12 0Q-14-20 0-22Q14-20 12 0Q0 2.4-12 0Z';
    const cush = (x, c, d) => `<g class="cu" data-x="${x}"><ellipse cx="${x}" cy="76" rx="25" ry="7" fill="${d}"/><path class="top" fill="${c}"/></g>`;
    const b = board(st, '#FCE7D6', `<rect y="66" width="160" height="24" fill="#EDC9A8"/>${cush(40, '#3FA796', '#2B7A6D')}${cush(120, '#6C7BD9', '#4C59AE')}
      <path class="arc" d="M40 60Q80-22 120 60" fill="none" stroke="#C98F5E" stroke-width=".9" stroke-dasharray="1.5 3" stroke-linecap="round"/>
      <g class="gh"><path d="${jelly}" fill="none" stroke="#B4532A" stroke-width=".8" stroke-dasharray="2 1.6"/></g>
      <g class="bd"><path d="${jelly}" fill="#FF8A4C"/><path d="M-7-15Q-5-19.5 0-19.5" fill="none" stroke="#FFD2B5" stroke-width="2" stroke-linecap="round"/><circle cx="-4" cy="-10" r="1.5" fill="#3B2314"/><circle cx="4" cy="-10" r="1.5" fill="#3B2314"/><path d="M-2-6.5Q0-4.6 2-6.5" fill="none" stroke="#3B2314" stroke-width="1" stroke-linecap="round"/></g>
      <g class="tg">${['납작', '길쭉'].map((w, i) => `<g class="tag"><rect x="6" y="${6 + i * 12}" width="20" height="9" rx="4.5" fill="#fff"/>${T(16, 12.4 + i * 12, 5, w, '#7C2D12', 900, MID)}</g>`).join('')}</g>`);
    const bd = b.q('.bd'), gh = b.q('.gh'), top = b.all('.top'), tag = b.all('.tag');
    return (t) => {
      const n = Math.floor(t / 1.3) % 2, u = (t % 1.3) / 1.3, air = u > 0.2 && u < 0.8, a = air ? (u - 0.2) / 0.6 : u <= 0.2 ? 0 : 1;
      const sy = u <= 0.2 ? 1 - 0.32 * Math.sin(u / 0.2 * Math.PI) : air ? 1 + 0.2 * Math.abs(Math.cos(a * Math.PI)) * Math.min(1, Math.min(a, 1 - a) * 12) : 1 - 0.36 * Math.sin((u - 0.8) / 0.2 * Math.PI);
      const A = n ? 120 : 40, B = n ? 40 : 120, x = A + (B - A) * a, press = Math.max(0, 1 - sy) * 14, y = 69 + press * 0.5 - Math.sin(a * Math.PI) * 41;
      const tilt = air ? (B > A ? 1 : -1) * (a - 0.5) * 34 * Math.sin(a * Math.PI) : 0;
      tf(bd, `translate(${x} ${y}) rotate(${tilt}) scale(${(1 / sy).toFixed(4)} ${sy.toFixed(4)})`); tf(gh, `translate(${x} ${y}) rotate(${tilt})`); op(gh, Math.abs(1 - sy) * 8);
      top.forEach((e, i) => { const cx = i ? 120 : 40, on = Math.abs(x - cx) < 1 && !air ? press : 0; e.setAttribute('d', `M${cx - 25} 74Q${cx - 24} 66 ${cx - 14} 67Q${cx} ${67 + on * 1.4} ${cx + 14} 67Q${cx + 24} 66 ${cx + 25} 74Q${cx} 82 ${cx - 25} 74Z`); });
      tag[0].style.opacity = sy < 0.95 ? 1 : 0.3; tag[1].style.opacity = sy > 1.05 ? 1 : 0.3;
    };
  } };

  /* B21 한글 타자 — 실제 자판이 눌리는 순서대로 자음·모음이 붙는다 */
  P.B21 = { L: 4.6, init(st) {
    const R = ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'];
    const K = [['⇧ㅂ', 'ㅃ'], ['ㅏ', '빠'], ['ㅇ', '빵'], ['␣', '빵 '], ['ㄴ', '빵 ㄴ'], ['ㅏ', '빵 나'], ['ㅇ', '빵 낭'], ['ㅗ', '빵 나오'], ['ㅏ', '빵 나와'], ['⇧ㅅ', '빵 나왔'], ['ㅇ', '빵 나왔ㅇ'], ['ㅓ', '빵 나왔어'], ['ㅇ', '빵 나왔엉'], ['ㅛ', '빵 나왔어요']];
    const key = (k, x, y, w) => `<g class="k" data-k="${k}"><rect x="${x}" y="${y + 1}" width="${w}" height="10" rx="2" fill="#0B1220"/><g class="cap"><rect class="kb" x="${x}" y="${y}" width="${w}" height="9.6" rx="2" fill="#E2E8F0"/>${T(x + w / 2, y + 6.9, 5.4, k === '␣' ? '' : k, '#1E293B', 800, MID)}</g></g>`;
    const b = board(st, '#33415C', `<path d="M18 6h124a5 5 0 0 1 5 5v19a5 5 0 0 1-5 5H34l-9 7 1-7h-8a5 5 0 0 1-5-5V11a5 5 0 0 1 5-5z" fill="#fff"/><text class="t" x="22" y="26" font-size="14" font-weight="900" fill="#12211F"></text><rect class="cur" y="12" width="1.4" height="17" fill="#0F9C8C"/>
      <g class="br" transform="translate(128 22)"><path d="M-12 4Q-14-7 0-7T12 4Q12 8 8 8H-8Q-12 8-12 4Z" fill="#D98B45"/><path d="M-5-3l3 5M1-4l3 5M6-3l2 4" stroke="#FFE2B8" stroke-width="1.6" stroke-linecap="round"/><path class="sm" d="M-4-10q-2-2 0-4M3-10q-2-2 0-4" fill="none" stroke="#F0A868" stroke-width="1.2" stroke-linecap="round"/></g>
      <rect x="10" y="45" width="140" height="43" rx="5" fill="#1B2740"/>${[...R[0]].map((c, i) => key(c, 15 + i * 13.1, 48, 12)).join('')}${[...R[1]].map((c, i) => key(c, 21 + i * 13.1, 58.4, 12)).join('')}${key('⇧', 15, 68.8, 17)}${[...R[2]].map((c, i) => key(c, 34 + i * 13.1, 68.8, 12)).join('')}${key('␣', 47, 79.2, 66).replace(/height="10"/, 'height="7.6"').replace(/height="9.6"/, 'height="7"')}`);
    const tx = b.q('.t'), cur = b.q('.cur'), br = b.q('.br'), ks = b.all('.k'), step = 2.8 / K.length; let wide = [];
    return (t) => {
      const r = (t - 0.4) / step, n = Math.min(K.length, Math.max(0, Math.floor(r) + (r >= 0 ? 1 : 0))), cur1 = n ? K[n - 1] : null, hold = cur1 && t < 3.2 && r % 1 < 0.62;
      tx.textContent = cur1 ? cur1[1] : '';
      ks.forEach((e) => { const on = hold && cur1[0].includes(e.dataset.k); tf(e.querySelector('.cap'), `translate(0 ${on ? 0.9 : 0})`); e.querySelector('.kb').setAttribute('fill', on ? '#5EEAD4' : '#E2E8F0'); });
      if (wide[n] == null) { let w = 0; try { w = tx.getComputedTextLength(); } catch (e) { w = 0; } if (w || !n) wide[n] = w + (cur1 && cur1[1].endsWith(' ') ? 4 : 0); }
      cur.setAttribute('x', 23.5 + (wide[n] || 0)); op(cur, (t > 0.4 && t < 3.2) || Math.floor(t * 2.4) % 2 === 0 ? 1 : 0);
      const p = ebk(win(t, 3.25, 3.7)); tf(br, `translate(128 22) scale(${Math.max(0, p)})`); op(br, p * 3); tf(b.q('.sm'), `translate(0 ${-Math.abs(Math.sin(t * 4)) * 1.5})`);
      op(b.s, 1 - win(t, 4.25, 4.55));
    };
  } };
}
