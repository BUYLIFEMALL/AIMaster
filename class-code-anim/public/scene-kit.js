// © BUYLIFE. 카드 장면이 함께 쓰는 그리기 도구. 좌표는 가로 160 × 세로 90.
let n = 0;
export function kit(H) {
  // 그림 안에서 쓰는 이름표는 매번 다르게(같은 장면이 목록과 체험 화면에 함께 있을 때 섞이지 않게)
  const uid = (k) => `${k}-${n++}`;
  const { clamp, eo, ebk, win } = H;
  const NS = 'http://www.w3.org/2000/svg';
  const num = (n) => Math.round(n).toLocaleString('ko-KR');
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
  // 제목처럼 살짝 내려오며 나타나기
  const rise = (e, t, a, b, d = 4) => { const p = eo(win(t, a, b)); op(e, p); tf(e, `translate(0 ${((1 - p) * d).toFixed(2)})`); };
  const tick = (c, w = 2) => `<path class="tk" d="M-3 0L-.8 2.4L3.4-2.8" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" pathLength="10" stroke-dasharray="10" stroke-dashoffset="10"/>`;
  const draw = (e, p, len = 100) => e.setAttribute('stroke-dashoffset', (len * (1 - clamp(p))).toFixed(2));
  // 제자리(x,y)에서 톡 튀어나오기
  const pop = (e, t, a, b, x, y) => { const c = Math.max(0, ebk(win(t, a, b))); op(e, win(t, a, a + (b - a) * 0.3)); tf(e, `translate(${(x * (1 - c)).toFixed(2)} ${(y * (1 - c)).toFixed(2)}) scale(${c.toFixed(4)})`); };
  // 도장: 크게서 작게 «쾅»
  const stamp = (e, t, a, x, y, r = 0) => { const p = win(t, a, a + 0.22), k = 1 + 1.6 * (1 - p) * (1 - p); op(e, p * 2.5); tf(e, `translate(${x} ${y}) rotate(${r}) scale(${k.toFixed(4)})`); };
  // 세로 영상용 틀: 왼쪽 휴대폰(안쪽 좌표 90 × 160), 오른쪽 장면 순서 띠
  const phone = (st, bg, inner, cuts) => board(st, bg, `<rect x="24.5" y="2" width="50" height="86" rx="5" fill="#0B1220"/><svg x="26.5" y="4" width="46" height="82" viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice"><g class="scr">${inner}</g></svg>
    ${cuts.map(([icon, name], i) => `<g class="cut" transform="translate(88 ${10 + i * 25})"><rect width="50" height="20" rx="4" fill="#fff" fill-opacity=".1"/><rect class="on" width="50" height="20" rx="4" fill="#fff"/><g transform="translate(11 10)">${icon}</g><text x="22" y="12" font-size="5" font-weight="900" class="nm">${name}</text></g>${i < cuts.length - 1 ? `<path d="M108 ${31.2 + i * 25}l3 2.6 3-2.6" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round"/>` : ''}`).join('')}`);
  const cutOn = (b, k) => b.all('.cut').forEach((e, i) => { const on = i === k; e.querySelector('.on').setAttribute('opacity', on ? 1 : 0); e.querySelector('.nm').setAttribute('fill', on ? '#0F172A' : '#CBD5E1'); });
  // 그림 인물: 엉덩이(0,0) 기준 키 약 42. 다리·팔은 관절 두 개짜리로 매번 계산한다.
  const person = (c) => `<g class="pp"><path class="a2" fill="none" stroke="${c.arm2 || c.coat}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path class="g2" fill="none" stroke="${c.pants2 || c.pants}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/><ellipse class="s2" rx="3.6" ry="1.7" fill="${c.shoe}"/><path class="g1" fill="none" stroke="${c.pants}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/><ellipse class="s1" rx="3.6" ry="1.7" fill="${c.shoe}"/><g class="bd">${c.back || ''}<path d="M-5.4 2Q-6.6-14 0-15.4Q6.6-14 5.4 2Z" fill="${c.coat}"/>${c.mid || ''}<circle cx=".6" cy="-21" r="5.6" fill="${c.skin || '#F2B48C'}"/><path d="M-5.2-20Q-6-27.6 1-27.4Q6.6-27 6.2-22.4Q2-21.6 0-24Q-2-21-5.2-20Z" fill="${c.hair}"/><circle cx="3.4" cy="-20.6" r=".8" fill="#241811"/><path class="mo" d="M2.6-18.2Q3.8-17.2 5-18.2" fill="none" stroke="#241811" stroke-width=".8" stroke-linecap="round"/>${c.hat || ''}</g><path class="a1" fill="none" stroke="${c.arm || c.coat}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><circle class="h1" r="1.9" fill="${c.skin || '#F2B48C'}"/></g>`;
  const knee = (a, b, l, s) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.01, Math.hypot(dx, dy)), h = Math.sqrt(Math.max(0, l * l - d * d / 4)); return [(a[0] + b[0]) / 2 + s * h * dy / d, (a[1] + b[1]) / 2 - s * h * dx / d]; };
  const limb = (a, b, l, s) => { const k = knee(a, b, l, s); return `M${a[0].toFixed(2)} ${a[1].toFixed(2)}L${k[0].toFixed(2)} ${k[1].toFixed(2)}L${b[0].toFixed(2)} ${b[1].toFixed(2)}`; };
  // 발 고정 걷기: 몸의 위치 x 만으로 두 발의 자리를 정한다(딛은 발은 땅에 그대로). S = 한 걸음
  const feet = (x, S) => [0, 1].map((i) => { const u = (x - i * S) / (2 * S), k = Math.floor(u), f = u - k, at = k * 2 * S + i * S + S / 2; if (f < 0.5) return [at, 0, 1]; const q = (f - 0.5) * 2, e = q * q * (3 - 2 * q); return [at + 2 * S * e, -Math.sin(q * Math.PI) * 3.6, 0]; });
  // o: { x, y(땅), f:[[x,y],[x,y]], hip, lean, h1:[손], h2:[손], sx, sy }
  const pose = (g, o) => { const q = (k) => g.querySelector(k), hip = [o.x, o.y - (o.hip ?? 15)], L = 7.5, f = o.f || [[o.x - 2.6, 0], [o.x + 2.6, 0]], sh = [o.x + (o.lean || 0) * 0.2, hip[1] - 12];
    ['1', '2'].forEach((n, i) => { const p = [f[i][0], o.y + f[i][1] - 1.4]; q('.g' + n).setAttribute('d', limb(hip, p, L, 1)); tf(q('.s' + n), `translate(${(p[0] + 1.2).toFixed(2)} ${(p[1] + 0.4).toFixed(2)})`); });
    tf(q('.bd'), `translate(${o.x} ${hip[1]}) rotate(${o.lean || 0})`); const a = o.h1 || [o.x + 2, hip[1] + 1], b = o.h2 || [o.x - 2, hip[1] + 1]; q('.a1').setAttribute('d', limb(sh, a, 6.8, -1)); q('.a2').setAttribute('d', limb(sh, b, 6.8, -1)); tf(q('.h1'), `translate(${a[0]} ${a[1]})`); };
  const walk = (g, x, y, S = 9, more = {}) => { const f = feet(x, S), s = (f[1][0] - f[0][0]) / S, hy = y - 15; pose(g, { x, y, f, hip: 15 - Math.abs(s) * 0.7, lean: 3, h1: [x + s * 6 + 1, hy + 0.4 - Math.abs(s)], h2: [x - s * 6 + 1, hy + 0.4 - Math.abs(s)], ...more }); return f; };
  return { num, board, op, tf, T, MID, rise, tick, draw, uid, person, feet, pose, walk, limb, pop, stamp, phone, cutOn };
}
