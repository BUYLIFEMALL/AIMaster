// 🏪 가게·서비스 S01~S09 — 메뉴판·영업시간·요금제·쿠폰·예약·제품 특징·매물·평면도 3D·한정 수량
// 규칙: previews.js 의 H(도구 상자)만 쓰고, 미리보기는 «시간 t의 순수 함수»로(같은 t면 같은 그림).
export function register(P, H) {
  const { THREE, clamp, eo, eio, ebk, win, rng, h, PAPER, INK, RED, YEL, gl, projectTo, imgURL, onImg } = H;

  /* ---------- S01 메뉴판 보드 🖼️ ---------- */
  P.S01 = { L: 6, init(st) {
    st.style.background = 'radial-gradient(circle at 28% 18%,#33443b,#141c18 70%)';
    st.append(h(`<div class="fill" style="border:1.1cqw solid #6b4a30;border-radius:13px;box-shadow:inset 0 0 0 .35cqw rgba(0,0,0,.35),inset 0 0 6cqw rgba(0,0,0,.45)"></div>`));
    const wrap = h(`<div class="fill" style="color:#f4efe2;line-height:1.2"></div>`); st.append(wrap);
    const title = h(`<div style="position:absolute;left:6.5cqw;top:5.6cqw;display:flex;align-items:baseline;gap:1.8cqw">
      <div style="font-size:5.6cqw;font-weight:900;letter-spacing:-.01em">오늘의 메뉴</div><div style="font-size:2.6cqw;font-weight:700;color:#b9c7bd">가격은 예시</div></div>`);
    const M = [['아메리카노', '4,000'], ['카페라테', '4,500'], ['유자차', '5,000'], ['수제 쿠키', '3,000']], BEST = 1;
    const list = h(`<div style="position:absolute;left:5.5cqw;top:15.5cqw;width:49cqw;display:grid;gap:1.6cqw"></div>`);
    const rows = M.map(([n, p], i) => {
      const r = h(`<div style="display:flex;align-items:baseline;gap:1.2cqw;font-size:3.7cqw;font-weight:800;padding:.7cqw 1.2cqw;border-radius:.9cqw">
        <span class="nm" style="white-space:nowrap">${i === BEST ? '★ ' : ''}${n}</span><span style="flex:1;border-bottom:.45cqw dotted rgba(244,239,226,.45);transform:translateY(-.7cqw)"></span><span style="white-space:nowrap;font-variant-numeric:tabular-nums">${p}</span></div>`);
      list.append(r); return r;
    });
    const card = h(`<div style="position:absolute;right:6.5cqw;top:11cqw;width:30cqw;background:#f4efe2;padding:1.2cqw 1.2cqw 1.4cqw;border-radius:1.2cqw;box-shadow:0 1.6cqw 3cqw rgba(0,0,0,.5);transform-origin:50% 60%">
      <div class="im" style="position:relative;width:100%;aspect-ratio:4/3;border-radius:.8cqw;background-size:cover;background-position:center;overflow:hidden"><div class="gs fill"></div></div>
      <div style="margin-top:1.1cqw;font-size:3.3cqw;font-weight:900;color:${INK};text-align:center;white-space:nowrap">카페라테 · 4,500</div></div>`);
    const badge = h(`<div style="position:absolute;right:3.4cqw;top:6.6cqw;width:11.5cqw;height:11.5cqw;border-radius:50%;background:${YEL};color:${INK};display:flex;align-items:center;justify-content:center;font-size:3.7cqw;font-weight:900;box-shadow:0 .6cqw 1.4cqw rgba(0,0,0,.4),inset 0 0 0 .5cqw rgba(22,19,14,.12)">추천</div>`);
    const spk = [[-2.2, 3.2, 3.2], [9.6, -1.6, 2.6], [11.4, 9.8, 2.2]].map(([x, y, s]) => { const e = h(`<div style="position:absolute;right:${3.4 + 11.5 - x}cqw;top:${6.6 + y}cqw;font-size:${s}cqw;color:${YEL};line-height:1">✦</div>`); return e; });
    wrap.append(title, list, card, badge, ...spk);
    const im = card.querySelector('.im'), gs = card.querySelector('.gs');
    const set = () => { im.style.backgroundImage = `url("${imgURL(2)}")`; }; set(); onImg(set);
    return (t) => {
      wrap.style.opacity = 1 - win(t, 5.4, 5.9);
      const tp = eo(win(t, 0.15, 0.55)); title.style.opacity = tp; title.style.transform = `translateY(${(1 - tp) * -2}cqw)`;
      rows.forEach((r, i) => { const p = eo(win(t, 0.5 + i * 0.28, 0.95 + i * 0.28)); r.style.opacity = p; r.style.transform = `translateX(${(1 - p) * -4}cqw)`; });
      const hl = win(t, 2.7, 3.0); rows[BEST].style.background = `rgba(255,212,0,${0.17 * hl})`; rows[BEST].style.color = hl > 0.5 ? YEL : '';
      const cs = ebk(win(t, 1.8, 2.3)); card.style.opacity = clamp(cs * 2); card.style.transform = `scale(${cs}) rotate(${2.5 - (1 - clamp(cs)) * 8}deg)`;
      const bs = ebk(win(t, 2.35, 2.7)); badge.style.opacity = clamp(bs * 2); badge.style.transform = `scale(${bs * (1 + 0.06 * Math.sin(t * 6))}) rotate(-12deg)`;
      spk.forEach((e, i) => { const on = t > 2.6 ? 0.5 + 0.5 * Math.sin(t * 7 + i * 2.1) : 0; e.style.opacity = on; e.style.transform = `scale(${0.6 + 0.6 * on}) rotate(${t * 40}deg)`; });
      const g = win(t, 3.0, 3.8) * 160 - 30; gs.style.background = t > 3.0 && t < 3.8 ? `linear-gradient(115deg,transparent ${g - 18}%,rgba(255,255,255,.55) ${g}%,transparent ${g + 18}%)` : 'none';
    };
  } };

  /* ---------- S02 영업시간·휴무 안내 ---------- */
  P.S02 = { L: 5, init(st) {
    st.style.background = PAPER;
    const wrap = h(`<div class="fill" style="color:${INK};line-height:1.2"></div>`); st.append(wrap);
    const head = h(`<div style="position:absolute;left:6cqw;top:4.2cqw;display:flex;align-items:center;gap:2cqw">
      <svg viewBox="0 0 40 40" style="width:8.4cqw;height:8.4cqw"><circle cx="20" cy="20" r="17" fill="#fff" stroke="${INK}" stroke-width="3"/>
      ${[...Array(12)].map((_, i) => `<line x1="20" y1="5.5" x2="20" y2="7.5" stroke="#9a9384" stroke-width="1.4" transform="rotate(${i * 30} 20 20)"/>`).join('')}
      <line class="hh" x1="20" y1="20" x2="20" y2="11.5" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><line class="mm" x1="20" y1="20" x2="20" y2="7.8" stroke="${RED}" stroke-width="2" stroke-linecap="round"/><circle cx="20" cy="20" r="2" fill="${INK}"/></svg>
      <div><div style="font-size:2.6cqw;font-weight:800;color:${RED};letter-spacing:.1em">○○의원 · 예시</div><div style="font-size:5.4cqw;font-weight:900">진료 시간 안내</div></div></div>`);
    const D = [['월', '09:00', '18:00'], ['화', '09:00', '18:00'], ['수', '09:00', '18:00'], ['목', '09:00', '18:00'], ['금', '09:00', '18:00'], ['토', '09:00', '13:00'], ['일', '', '']], TODAY = 2;
    const row = h(`<div style="position:absolute;left:6cqw;right:6cqw;top:19.5cqw;display:grid;grid-template-columns:repeat(7,1fr);gap:1.4cqw"></div>`);
    const tiles = D.map(([d, a, b], i) => {
      const off = !a, today = i === TODAY;
      const el = h(`<div style="position:relative;border-radius:1.4cqw;background:${today ? INK : off ? '#e6e1d6' : '#fff'};border:.35cqw solid ${today ? INK : off ? '#d6cfc0' : '#d9d3c5'};padding:1.3cqw 0 1.5cqw;text-align:center;color:${today ? PAPER : INK}">
        <div style="font-size:4cqw;font-weight:900;color:${off ? RED : 'inherit'}">${d}</div>
        ${off ? `<div style="margin-top:1cqw;height:${2.8 * 1.3 * 3}cqw;display:flex;align-items:center;justify-content:center;font-size:3.2cqw;font-weight:900;color:${RED}">휴무</div>`
          : `<div style="margin-top:1cqw;font-size:2.8cqw;font-weight:800;line-height:1.3;font-variant-numeric:tabular-nums;color:${today ? PAPER : '#3b3a36'}">${a}<br><span style="color:${today ? '#bdb6a8' : '#8a8475'}">~</span><br>${b}</div>`}
        ${today ? `<div class="tg" style="position:absolute;left:50%;top:-3.3cqw;transform:translateX(-50%);background:${RED};color:#fff;font-size:2.6cqw;font-weight:900;padding:.35cqw 1.3cqw;border-radius:99px;white-space:nowrap">오늘</div>` : ''}</div>`);
      row.append(el); return el;
    });
    const chips = h(`<div style="position:absolute;left:6cqw;right:6cqw;top:44.6cqw;display:flex;gap:1.4cqw;justify-content:center"></div>`);
    const CH = [['#16a34a', '평일 09:00~18:00'], ['#d97706', '점심 12:30~13:30'], [RED, '일요일·공휴일 휴무']].map(([c, s]) => {
      const e = h(`<div style="display:flex;align-items:center;gap:.9cqw;background:#fff;border:.3cqw solid #ddd6c8;border-radius:99px;padding:.7cqw 1.8cqw;font-size:2.8cqw;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums"><i style="width:1.6cqw;height:1.6cqw;border-radius:50%;background:${c}"></i>${s}</div>`);
      chips.append(e); return e;
    });
    wrap.append(head, row, chips);
    const hh = head.querySelector('.hh'), mm = head.querySelector('.mm'), tg = tiles[TODAY].querySelector('.tg');
    return (t) => {
      wrap.style.opacity = 1 - win(t, 4.5, 4.95);
      head.style.opacity = eo(win(t, 0.05, 0.4));
      mm.setAttribute('transform', `rotate(${(t / 5) * 720} 20 20)`); hh.setAttribute('transform', `rotate(${(t / 5) * 60} 20 20)`);
      tiles.forEach((el, i) => {
        const p = ebk(win(t, 0.3 + i * 0.13, 0.68 + i * 0.13));
        let s = 0.6 + 0.4 * p, sh = 'none';
        if (i === TODAY && t > 1.55) { const q = ((t - 1.55) * 1.4) % 1; s *= 1 + 0.045 * Math.sin(q * Math.PI); sh = `0 0 0 ${q * 2.4}cqw rgba(232,68,46,${0.5 * (1 - q)})`; }
        el.style.opacity = clamp(p * 2); el.style.transform = `translateY(${(1 - clamp(p)) * 3}cqw) scale(${s})`; el.style.boxShadow = sh;
      });
      const tp = ebk(win(t, 1.45, 1.8)); tg.style.transform = `translateX(-50%) scale(${tp})`;
      CH.forEach((e, i) => { const p = eo(win(t, 1.9 + i * 0.25, 2.3 + i * 0.25)); e.style.opacity = p; e.style.transform = `translateY(${(1 - p) * 2.5}cqw)`; });
    };
  } };

  /* ---------- S03 요금제 3단 비교 ---------- */
  P.S03 = { L: 5, init(st) {
    st.style.background = 'linear-gradient(160deg,#1c2b5e,#0b1022)';
    const wrap = h(`<div class="fill" style="line-height:1.25"></div>`); st.append(wrap);
    const title = h(`<div style="position:absolute;left:0;right:0;top:2.4cqw;text-align:center;color:#e0e7ff;font-size:3.6cqw;font-weight:900">수강료 안내 <span style="font-size:2.6cqw;color:#93a4d4;font-weight:700">· 금액은 예시</span></div>`);
    wrap.append(title);
    const PL = [
      { n: '기본', v: 30000, x: 8, w: 25, y: 12.5, f: [['주 2회 수업', 1], ['기본 교재', 1], ['개인 상담', 0]] },
      { n: '표준', v: 50000, x: 36, w: 28, y: 10.5, best: 1, f: [['주 3회 수업', 1], ['기본 교재', 1], ['개인 상담', 1]] },
      { n: '프리미엄', v: 80000, x: 67, w: 25, y: 12.5, f: [['매일 수업', 1], ['교재 전체', 1], ['1:1 코칭', 1]] },
    ];
    const cards = PL.map((p) => {
      const b = !!p.best, fg = b ? '#0f172a' : '#e0e7ff', sub = b ? '#64748b' : '#93a4d4';
      const c = h(`<div style="position:absolute;left:${p.x}cqw;top:${p.y}cqw;width:${p.w}cqw;box-sizing:border-box;border-radius:2cqw;background:${b ? '#fff' : '#1f2b52'};color:${fg};padding:2.4cqw 2.2cqw 2.4cqw;border:.3cqw solid ${b ? '#fff' : '#33437a'}">
        ${b ? `<div class="bd" style="position:absolute;left:50%;top:-2.4cqw;background:${RED};color:#fff;font-size:2.8cqw;font-weight:900;padding:.55cqw 2.2cqw;border-radius:99px;white-space:nowrap;box-shadow:0 .5cqw 1.4cqw rgba(232,68,46,.45)">★ 추천</div>` : ''}
        <div style="font-size:3.2cqw;font-weight:900">${p.n}</div>
        <div style="margin-top:.5cqw;display:flex;align-items:baseline;gap:.5cqw;white-space:nowrap"><span class="pv" style="font-size:${b ? 5.2 : 4.4}cqw;font-weight:900;font-variant-numeric:tabular-nums;letter-spacing:-.02em;color:${b ? '#1d4ed8' : '#fff'}">0</span><span style="font-size:2.7cqw;font-weight:800">원</span></div>
        <div style="font-size:2.6cqw;font-weight:700;color:${sub}">한 달 기준</div>
        <div style="height:.3cqw;background:${b ? '#e2e8f0' : '#33437a'};margin:1.3cqw 0 .4cqw"></div>
        ${p.f.map(([s, on]) => `<div class="ft" style="display:flex;align-items:center;gap:1cqw;font-size:2.7cqw;font-weight:800;margin-top:1cqw;white-space:nowrap;${on ? '' : `color:${sub};text-decoration:line-through`}">
          <span class="ck" style="flex:none;width:3.4cqw;height:3.4cqw;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:2.6cqw;font-weight:900;background:${on ? '#22c55e' : (b ? '#e2e8f0' : '#33437a')};color:${on ? '#fff' : sub}">${on ? '✓' : '–'}</span><span>${s}</span></div>`).join('')}</div>`);
      wrap.append(c); return c;
    });
    const pv = cards.map((c) => c.querySelector('.pv')), cks = cards.map((c) => [...c.querySelectorAll('.ck')]), fts = cards.map((c) => [...c.querySelectorAll('.ft')]), bd = cards[1].querySelector('.bd');
    return (t) => {
      wrap.style.opacity = 1 - win(t, 4.5, 4.95);
      title.style.opacity = eo(win(t, 0.05, 0.4));
      cards.forEach((c, i) => {
        const p = eo(win(t, 0.15 + i * 0.16, 0.75 + i * 0.16)), b = i === 1;
        const pulse = b && t > 2.4 ? 1 + 0.025 * Math.sin((t - 2.4) * 5) : 1;
        c.style.opacity = clamp(p * 1.6); c.style.transform = `translateY(${(1 - p) * 10}cqw) scale(${pulse})`;
        if (b) c.style.boxShadow = t > 2.3 ? `0 0 0 ${0.5 + 0.3 * Math.sin(t * 5)}cqw rgba(255,212,0,.75),0 2cqw 5cqw rgba(0,0,0,.45)` : '0 2cqw 5cqw rgba(0,0,0,.45)';
        const v = PL[i].v * eo(win(t, 0.7 + i * 0.15, 1.9 + i * 0.15)); pv[i].textContent = (Math.round(v / 100) * 100).toLocaleString('ko-KR');
        cks[i].forEach((k, j) => { const q = ebk(win(t, 1.35 + j * 0.3 + i * 0.1, 1.6 + j * 0.3 + i * 0.1)); k.style.transform = `scale(${q})`; fts[i][j].style.opacity = 0.35 + 0.65 * clamp(q); });
      });
      const bq = ebk(win(t, 2.2, 2.55)); bd.style.transform = `translateX(-50%) scale(${bq})`;
    };
  } };

  /* ---------- S04 쿠폰·도장 적립 ---------- */
  P.S04 = { L: 5, init(st) {
    const BG = '#fdebd9'; st.style.background = BG;
    const wrap = h(`<div class="fill" style="line-height:1.2"></div>`); st.append(wrap);
    const cp = h(`<div style="position:absolute;left:6cqw;top:14cqw;width:42cqw;height:28cqw">
      <div class="m" style="position:absolute;left:0;top:0;width:31cqw;height:100%;box-sizing:border-box;background:${RED};color:#fff;border-radius:1.6cqw 0 0 1.6cqw;padding:2.6cqw 2.6cqw;transform-origin:100% 100%;box-shadow:0 1.2cqw 2.4cqw rgba(120,40,20,.25)">
        <div style="font-size:2.7cqw;font-weight:800;color:#ffe3dc;white-space:nowrap">첫 방문 감사 쿠폰</div>
        <div style="margin-top:1cqw;font-size:5.4cqw;font-weight:900;line-height:1.12">음료 1잔<br><span style="color:${YEL}">무료</span></div>
        <div style="position:absolute;left:2.6cqw;bottom:2.4cqw;font-size:2.6cqw;font-weight:700;color:#ffd9d0;white-space:nowrap">10.31까지 · 예시</div></div>
      <div class="s" style="position:absolute;left:31cqw;top:0;width:11cqw;height:100%;background:#c3321e;border-radius:0 1.6cqw 1.6cqw 0;display:flex;align-items:center;justify-content:center;box-shadow:0 1.2cqw 2.4cqw rgba(120,40,20,.25)">
        <div style="position:absolute;left:-.2cqw;top:1.8cqw;bottom:1.8cqw;border-left:.45cqw dashed rgba(255,255,255,.85)"></div>
        <div style="color:#fff;font-size:3.4cqw;font-weight:900;line-height:1.3;text-align:center">쿠<br>폰</div></div>
      <i style="position:absolute;left:29.4cqw;top:-1.6cqw;width:3.2cqw;height:3.2cqw;border-radius:50%;background:${BG}"></i>
      <i style="position:absolute;left:29.4cqw;bottom:-1.6cqw;width:3.2cqw;height:3.2cqw;border-radius:50%;background:${BG}"></i>
      <div class="sc" style="position:absolute;left:29.2cqw;top:0;font-size:3.8cqw;color:${INK};line-height:1">✂</div></div>`);
    const N = 10, GOT = 9, R = rng(44);
    const sc = h(`<div style="position:absolute;left:51cqw;top:11.5cqw;width:44cqw;box-sizing:border-box;background:#fff;border-radius:2cqw;padding:2.2cqw 2.4cqw 2cqw;box-shadow:0 1.4cqw 3cqw rgba(120,60,20,.18);color:${INK}">
      <div style="display:flex;justify-content:space-between;align-items:baseline"><div style="font-size:3.4cqw;font-weight:900">적립 카드</div><div class="cnt" style="font-size:3.4cqw;font-weight:900;color:${RED};font-variant-numeric:tabular-nums">0 / 10</div></div>
      <div class="gd" style="margin-top:1.4cqw;display:grid;grid-template-columns:repeat(5,1fr);gap:1.3cqw"></div>
      <div style="margin-top:1.5cqw;font-size:2.8cqw;font-weight:800;color:#6b6457;white-space:nowrap">10개 모으면 <b style="color:${RED}">음료 1잔 무료</b></div></div>`);
    const gd = sc.querySelector('.gd');
    const cells = [...Array(N)].map((_, i) => {
      const last = i === N - 1;
      const c = h(`<div style="position:relative;aspect-ratio:1/1;border-radius:50%;border:.35cqw dashed ${last ? '#f0b429' : '#d8cfc0'};display:flex;align-items:center;justify-content:center;font-size:3.2cqw;color:#cfc6b6;font-weight:900;background:${last ? '#fff7db' : '#fff'}">${last ? '🎁' : i + 1}
        ${last ? '' : `<div class="sp" style="position:absolute;inset:-.2cqw;border-radius:50%;border:.55cqw solid ${RED};background:rgba(232,68,46,.1);display:flex;align-items:center;justify-content:center;color:${RED};font-size:3.6cqw;opacity:0">★</div>`}</div>`);
      c._r = -25 + R() * 50; c._sp = c.querySelector('.sp'); gd.append(c); return c;
    });
    wrap.append(cp, sc);
    const main = cp.querySelector('.m'), scis = cp.querySelector('.sc'), cnt = sc.querySelector('.cnt');
    const at = (k) => 1.2 + k * 0.28;
    return (t) => {
      wrap.style.opacity = 1 - win(t, 4.55, 4.95);
      const ci = eo(win(t, 0, 0.3)); cp.style.opacity = ci; sc.style.opacity = eo(win(t, 0.1, 0.4));
      const sp = win(t, 0.15, 0.62); scis.style.opacity = t > 0.12 && t < 0.7 ? 1 : 0; scis.style.transform = `translate(-50%,0) translateY(${-3 + sp * 29}cqw) rotate(90deg)`;
      const tr = eo(win(t, 0.62, 1.05)), pop = ebk(win(t, 0.62, 1.0));
      main.style.transform = `translate(${-tr * 1.6}cqw,${tr * 1.2}cqw) rotate(${-tr * 5}deg) scale(${0.96 + 0.04 * pop})`;
      let got = 0, lastHit = -9;
      cells.forEach((c, k) => {
        if (k >= GOT) return; const a = at(k), s = win(t, a, a + 0.14), e = c._sp;
        e.style.opacity = t >= a ? 1 : 0; e.style.transform = `rotate(${c._r}deg) scale(${1.7 - 0.7 * eo(s)})`;
        if (t >= a + 0.14) { got++; lastHit = a + 0.14; }
      });
      cnt.textContent = `${got} / ${N}`;
      const d = t - lastHit, shk = d >= 0 && d < 0.22 ? Math.sin(d * 95) * 0.45 * (1 - d / 0.22) : 0;
      sc.style.transform = `translate(${shk}cqw,${shk * 0.5}cqw)`;
      const gift = cells[N - 1]; const gp = t > at(GOT - 1) + 0.3 ? 1 + 0.12 * Math.abs(Math.sin((t - at(GOT - 1)) * 5)) : 1; gift.style.transform = `scale(${gp})`;
    };
  } };

  /* ---------- S05 예약 3단계 안내 ---------- */
  P.S05 = { L: 6, init(st) {
    st.style.background = '#eef3fa';
    const BL = '#2563eb';
    const wrap = h(`<div class="fill" style="color:#0f172a;line-height:1.25"></div>`); st.append(wrap);
    const title = h(`<div style="position:absolute;left:5cqw;top:2.6cqw;font-size:3.8cqw;font-weight:900">진료 예약 방법 <span style="font-size:2.6cqw;color:#64748b;font-weight:700">· 예시</span></div>`);
    const X = [20, 50, 80];
    const rail = h(`<div style="position:absolute;left:0;right:0;top:9.6cqw;height:5cqw">
      <div style="position:absolute;left:20cqw;width:60cqw;top:2.2cqw;height:.6cqw;border-radius:9px;background:#cbd5e1"></div>
      <div class="rf" style="position:absolute;left:20cqw;width:60cqw;top:2.2cqw;height:.6cqw;border-radius:9px;background:${BL};transform-origin:0 50%"></div>
      ${X.map((x, i) => `<div class="rd" style="position:absolute;left:${x}cqw;top:0;width:5cqw;height:5cqw;margin-left:-2.5cqw;border-radius:50%;background:#fff;border:.45cqw solid #cbd5e1;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:2.8cqw;font-weight:900;color:#94a3b8">${i + 1}</div>`).join('')}</div>`);
    const R = rng(9); let qr = '';
    const fin = (x, y) => (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
    for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
      const on = fin(x, y) ? !((x % 6 === 1 || x === 7) && (y % 6 === 1 || y === 7)) : R() < 0.5;
      if (on) qr += `<rect class="q" x="${37.4 + x * 2.8}" y="${11 + y * 2.8}" width="2.7" height="2.7" fill="#0f172a"/>`;
    }
    let cal = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) cal += `<rect class="cc" x="${17.2 + c * 9.6}" y="${20 + r * 9.6}" width="8" height="8" rx="1.6" fill="${c === 6 ? '#fee2e2' : '#e2e8f0'}"/>`;
    const ICON = [
      `<svg viewBox="0 0 100 64" style="width:100%;display:block"><rect x="33" y="2" width="34" height="60" rx="6" fill="#fff" stroke="#1e293b" stroke-width="2.4"/><rect x="44" y="5" width="12" height="2.4" rx="1.2" fill="#1e293b"/>
        ${qr}<rect class="scan" x="35.5" y="11" width="29" height="1.4" fill="${RED}" opacity=".85"/><rect x="39" y="50" width="22" height="7" rx="3.5" fill="${BL}"/>
        <path class="wv" d="M73 14 a7 7 0 0 1 0 12 M78 10 a12 12 0 0 1 0 20" stroke="${BL}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        <path d="M14 18c0-3 2-5 4-5l3 0 2 6-3 2c1 4 4 7 8 8l2-3 6 2 0 3c0 2-2 4-5 4-9 0-17-8-17-17z" fill="#1e293b" transform="translate(-4 4) scale(.9)"/></svg>`,
      `<svg viewBox="0 0 100 64" style="width:100%;display:block;overflow:visible"><rect x="14" y="3" width="72" height="58" rx="5" fill="#fff" stroke="#1e293b" stroke-width="2.4"/><path d="M14 17 V8 a5 5 0 0 1 5 -5 H81 a5 5 0 0 1 5 5 V17 z" fill="${BL}"/>
        <text x="50" y="14" text-anchor="middle" font-size="11" font-weight="900" fill="#fff">10월</text>${cal}
        <rect class="pick" x="${17.2 + 3 * 9.6}" y="${20 + 1 * 9.6}" width="8" height="8" rx="1.6" fill="${BL}"/><path class="pk" d="M${17.2 + 3 * 9.6 + 2} ${20 + 9.6 + 4.2} l1.8 1.8 3.4 -3.6" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/>
        <circle class="ring" cx="${17.2 + 3 * 9.6 + 4}" cy="${20 + 9.6 + 4}" r="7.4" fill="none" stroke="${RED}" stroke-width="2" pathLength="1" stroke-dasharray="1" transform="rotate(-90 ${17.2 + 3 * 9.6 + 4} ${20 + 9.6 + 4})"/>
        <path class="cur" d="M0 0l12 7-5.2 1.2L4 14z" fill="#fff" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
      `<div style="position:relative;height:15.4cqw"><div class="dots" style="position:absolute;left:1.6cqw;top:1cqw;background:#e2e8f0;border-radius:2cqw;padding:.6cqw 2cqw;font-size:3.4cqw;color:#64748b;letter-spacing:.2em">•••</div>
        <div class="bb" style="position:absolute;left:1cqw;right:1cqw;top:.6cqw;background:#e8f0fe;border:.3cqw solid #bfd3fb;border-radius:2cqw 2cqw 2cqw .6cqw;padding:1.2cqw 1.6cqw;transform-origin:0 100%">
        <div style="font-size:2.6cqw;color:#64748b;font-weight:800;white-space:nowrap">[○○의원] 문자</div>
        <div style="font-size:2.9cqw;font-weight:900;white-space:nowrap;font-variant-numeric:tabular-nums">10/15 14:00</div>
        <div style="font-size:3cqw;font-weight:900;color:#16a34a;white-space:nowrap">예약 확정 ✓</div></div></div>`,
    ];
    const LB = ['전화·QR로 신청', '날짜 고르기', '확정 문자 받기'];
    const panels = X.map((x, i) => {
      const p = h(`<div style="position:absolute;left:${x - 13}cqw;top:17.6cqw;width:26cqw;box-sizing:border-box;background:#fff;border-radius:2cqw;padding:1.6cqw 1.2cqw 1.4cqw;border:.4cqw solid #e2e8f0;box-shadow:0 1cqw 2.4cqw rgba(15,23,42,.08)">
        <div class="ic" style="height:15.4cqw">${ICON[i]}</div><div style="margin-top:1.2cqw;text-align:center;font-size:3cqw;font-weight:900;white-space:nowrap">${LB[i]}</div></div>`);
      wrap.append(p); return p;
    });
    const foot = h(`<div style="position:absolute;left:0;right:0;top:48.6cqw;text-align:center;font-size:2.8cqw;font-weight:800;color:#334155;white-space:nowrap">☎ 02-000-0000 또는 QR 코드로 신청</div>`);
    wrap.append(title, rail, foot);
    const rf = rail.querySelector('.rf'), rd = [...rail.querySelectorAll('.rd')];
    const qs = [...panels[0].querySelectorAll('.q')], scan = panels[0].querySelector('.scan'), wv = panels[0].querySelector('.wv');
    const ring = panels[1].querySelector('.ring'), pick = panels[1].querySelector('.pick'), pk = panels[1].querySelector('.pk'), cur = panels[1].querySelector('.cur');
    const dots = panels[2].querySelector('.dots'), bb = panels[2].querySelector('.bb');
    const A = [0.3, 1.5, 2.7];
    return (t) => {
      wrap.style.opacity = 1 - win(t, 5.4, 5.9);
      title.style.opacity = eo(win(t, 0.05, 0.4));
      const f1 = eio(win(t, 1.1, 1.5)), f2 = eio(win(t, 2.3, 2.7)); rf.style.transform = `scaleX(${(f1 + f2) / 2})`;
      const step = t < A[1] ? 0 : t < A[2] ? 1 : 2;
      rd.forEach((d, i) => {
        const on = t >= A[i], done = t >= A[i] + 1.0 || (i < step);
        d.style.background = on ? BL : '#fff'; d.style.borderColor = on ? BL : '#cbd5e1'; d.style.color = on ? '#fff' : '#94a3b8';
        d.textContent = done ? '✓' : String(i + 1);
        const pp = ebk(win(t, A[i], A[i] + 0.3)); d.style.transform = `scale(${on ? 0.85 + 0.15 * pp : 0.85})`;
      });
      panels.forEach((p, i) => {
        const q = ebk(win(t, A[i], A[i] + 0.45)); p.style.opacity = clamp(q * 2); p.style.transform = `translateY(${(1 - clamp(q)) * 5}cqw) scale(${0.9 + 0.1 * q})`;
        p.style.borderColor = i === step && t < 4.2 ? BL : '#e2e8f0';
      });
      qs.forEach((e, k) => { e.style.opacity = t > 0.45 + (k % 9) * 0.04 + Math.floor(k / 9) * 0.01 ? 1 : 0; });
      const sy = 11 + 23.6 * (0.5 - 0.5 * Math.cos(win(t, 0.9, 5.4) * Math.PI * 8)); scan.setAttribute('y', sy.toFixed(2)); scan.style.opacity = t > 0.9 ? 0.85 : 0;
      wv.style.opacity = t > 0.6 ? 0.35 + 0.65 * Math.abs(Math.sin(t * 3)) : 0;
      const m = eio(win(t, 1.7, 2.15)); cur.setAttribute('transform', `translate(${90 - (90 - 50) * m} ${66 - (66 - 36) * m})`); cur.style.opacity = t > 1.6 && t < 3.2 ? 1 : 0;
      ring.style.strokeDashoffset = 1 - eo(win(t, 2.15, 2.5)); const pc = t > 2.15 ? 1 : 0; pick.style.opacity = pc; pk.style.opacity = pc;
      dots.style.opacity = t > 2.75 && t < 3.05 ? 0.4 + 0.6 * Math.abs(Math.sin(t * 9)) : 0;
      const bq = ebk(win(t, 3.0, 3.4)); bb.style.opacity = clamp(bq * 2); bb.style.transform = `scale(${bq})`;
      foot.style.opacity = eo(win(t, 3.4, 3.8));
    };
  } };

  /* ---------- S06 제품 특징 콜아웃 🖼️ ---------- */
  P.S06 = { L: 5, init(st) {
    st.style.background = 'radial-gradient(circle at 50% 45%,#2d3340,#0d1016 75%)';
    const wrap = h(`<div class="fill" style="line-height:1.2"></div>`); st.append(wrap);
    const ph = h(`<div style="position:absolute;left:31cqw;top:10cqw;width:38cqw;height:38cqw;border-radius:2cqw;overflow:hidden;box-shadow:0 2cqw 5cqw rgba(0,0,0,.55),0 0 0 .4cqw rgba(255,255,255,.12)"><div class="im fill" style="background-size:cover;background-position:center"></div></div>`);
    const name = h(`<div style="position:absolute;left:0;right:0;top:2.8cqw;text-align:center;font-size:3.4cqw;font-weight:900;color:#f8fafc">○○ 텀블러</div>`);
    // [점 x,y] → [꺾이는 곳 x,y] → [끝 x] · 이름표(글자) · 방향
    const C = [
      { d: [44.6, 31], k: [27, 21], e: 5, big: '방수', sub: '생활 방수', side: 'L' },
      { d: [54, 23.2], k: [73, 14.5], e: 95, big: '무게 320g', sub: '가볍게 들고 다녀요', side: 'R' },
      { d: [56.6, 34], k: [73, 41], e: 95, big: '용량 500ml', sub: '넉넉한 한 병', side: 'R' },
    ];
    const svg = h(`<svg viewBox="0 0 100 56.25" class="fill" style="width:100%;height:100%;overflow:visible">
      ${C.map((c) => `<path class="ln" d="M${c.d[0]} ${c.d[1]} L${c.k[0]} ${c.k[1]} L${c.e} ${c.k[1]}" stroke="${YEL}" stroke-width=".35" fill="none" pathLength="1" stroke-dasharray="1" stroke-linejoin="round"/>
        <circle class="rp" cx="${c.d[0]}" cy="${c.d[1]}" r="1" fill="none" stroke="${YEL}" stroke-width=".3"/>
        <circle class="dt" cx="${c.d[0]}" cy="${c.d[1]}" r="1" fill="${YEL}" stroke="#16130E" stroke-width=".25"/>`).join('')}</svg>`);
    const labs = C.map((c) => {
      const L = c.side === 'L';
      const e = h(`<div style="position:absolute;${L ? `left:${c.e}cqw` : `right:${100 - c.e}cqw`};top:${c.k[1] - 5.6}cqw;text-align:${L ? 'left' : 'right'};white-space:nowrap">
        <div style="font-size:3.8cqw;font-weight:900;color:#fff">${c.big}</div></div>`);
      const s = h(`<div style="position:absolute;${L ? `left:${c.e}cqw` : `right:${100 - c.e}cqw`};top:${c.k[1] + 0.8}cqw;font-size:2.6cqw;font-weight:700;color:#cbd5e1;white-space:nowrap">${c.sub}</div>`);
      return [e, s];
    });
    wrap.append(ph, name, svg, ...labs.flat(), h(`<div class="cap" style="color:#94a3b8">예시 제품 · 수치</div>`));
    const im = ph.querySelector('.im');
    const set = () => { im.style.backgroundImage = `url("${imgURL(2)}")`; }; set(); onImg(set);
    const ln = [...svg.querySelectorAll('.ln')], dt = [...svg.querySelectorAll('.dt')], rp = [...svg.querySelectorAll('.rp')];
    return (t) => {
      wrap.style.opacity = 1 - win(t, 4.5, 4.95);
      const s = eo(win(t, 0.05, 0.55)); ph.style.opacity = s; ph.style.transform = `scale(${0.86 + 0.14 * s + 0.03 * win(t, 0.55, 5)})`;
      name.style.opacity = eo(win(t, 0.3, 0.7));
      C.forEach((c, k) => {
        const a = 0.75 + k * 0.5, L = c.side === 'L';
        const dp = ebk(win(t, a, a + 0.2)); dt[k].setAttribute('r', (1 * dp).toFixed(3)); dt[k].style.opacity = t > a ? 1 : 0;
        ln[k].style.strokeDashoffset = 1 - eo(win(t, a + 0.12, a + 0.5));
        const r = t > a + 0.2 ? ((t - a - 0.2) * 0.9) % 1 : 0; rp[k].setAttribute('r', (1 + r * 2.6).toFixed(3)); rp[k].style.opacity = t > a + 0.2 ? 1 - r : 0;
        const lp = eo(win(t, a + 0.38, a + 0.68)); labs[k].forEach((e, j) => { e.style.opacity = win(t, a + 0.38 + j * 0.1, a + 0.62 + j * 0.1); e.style.transform = `translateX(${(1 - lp) * (L ? -3 : 3)}cqw)`; });
      });
    };
  } };

  /* ---------- S07 매물 소개 카드 🖼️ ---------- */
  P.S07 = { L: 6, init(st) {
    st.style.background = '#0f172a';
    const wrap = h(`<div class="fill" style="line-height:1.2"></div>`); st.append(wrap);
    const box = h(`<div style="position:absolute;left:0;top:0;width:63cqw;height:100%;overflow:hidden;z-index:0"></div>`);
    const POS = ['35% 55%', '85% 40%', '50% 65%'];   // 2번(야경)은 85%: 60%면 왼쪽 끝에 달이 반쪽으로 잘려 보임
    const sl = [0, 1, 2].map((i) => { const e = h(`<div class="fill" style="background-size:cover;background-position:${POS[i]}"></div>`); box.append(e); return e; });
    box.append(h(`<div class="fill" style="background:linear-gradient(90deg,rgba(15,23,42,0) 70%,rgba(15,23,42,.85));pointer-events:none"></div>`));
    const tag = h(`<div style="position:absolute;left:3.4cqw;top:3.4cqw;background:rgba(15,23,42,.72);color:#fff;font-size:2.6cqw;font-weight:800;padding:.5cqw 1.5cqw;border-radius:99px;white-space:nowrap">매물 사진 · 예시</div>`);
    const dotsW = h(`<div style="position:absolute;left:3.4cqw;bottom:3.6cqw;display:flex;gap:1cqw">${[0, 1, 2].map(() => `<i style="display:block;height:1.4cqw;border-radius:99px;background:#fff"></i>`).join('')}</div>`);
    box.append(tag, dotsW);
    const card = h(`<div style="position:absolute;z-index:1;left:55cqw;top:5.4cqw;width:40cqw;box-sizing:border-box;background:#fff;border-radius:2cqw;padding:2.4cqw 2.6cqw;box-shadow:0 2cqw 5cqw rgba(0,0,0,.5);color:#0f172a">
      <div class="r0"><span style="background:#dbeafe;color:#1d4ed8;font-size:2.6cqw;font-weight:900;padding:.35cqw 1.4cqw;border-radius:99px">아파트 · 매매</span></div>
      <div class="r1" style="margin-top:1.1cqw;font-size:4cqw;font-weight:900;white-space:nowrap">○○동 ○○아파트</div>
      <div class="r2" style="margin-top:1.3cqw;display:grid;grid-template-columns:repeat(3,1fr);gap:1cqw">
        ${[['면적', '84㎡'], ['방', '3개'], ['욕실', '2개']].map(([a, b]) => `<div style="background:#f1f5f9;border-radius:1cqw;padding:.8cqw 0;text-align:center"><div style="font-size:2.6cqw;font-weight:700;color:#64748b">${a}</div><div style="font-size:3.4cqw;font-weight:900">${b}</div></div>`).join('')}</div>
      <div class="r3" style="margin-top:1.3cqw;display:flex;align-items:baseline;gap:1.2cqw;white-space:nowrap"><span style="font-size:2.6cqw;font-weight:800;color:#64748b">가격</span><span style="font-size:4cqw;font-weight:900;color:${RED}">○억 ○천만 원</span></div>
      <div class="r4" style="margin-top:1.3cqw;display:flex;align-items:center;gap:1.4cqw">
        <div style="position:relative;flex:none;width:10cqw;height:7cqw;border-radius:1cqw;overflow:hidden;background:#e8eef5;background-image:linear-gradient(#fff 0 0),linear-gradient(#fff 0 0),linear-gradient(#fff 0 0);background-size:100% .7cqw,.7cqw 100%,100% .5cqw;background-position:0 2.4cqw,6cqw 0,0 5.2cqw;background-repeat:no-repeat">
          <div style="position:absolute;left:1cqw;top:.6cqw;width:3.6cqw;height:1.4cqw;background:#bbf7d0;border-radius:.4cqw"></div>
          <svg class="pin" viewBox="0 0 20 26" style="position:absolute;left:3.4cqw;top:.6cqw;width:3cqw;height:3.9cqw;transform-origin:50% 100%"><path d="M10 25C10 25 2 15 2 9a8 8 0 0 1 16 0c0 6-8 16-8 16z" fill="${RED}" stroke="#fff" stroke-width="1.6"/><circle cx="10" cy="9" r="3" fill="#fff"/></svg></div>
        <div style="font-size:2.7cqw;font-weight:800;color:#334155;white-space:nowrap">○○역 도보 7분</div></div></div>`);
    wrap.append(box, card);
    const set = () => sl.forEach((e, i) => { e.style.backgroundImage = `url("${imgURL(i)}")`; }); set(); onImg(set);
    const rows = ['r0', 'r1', 'r2', 'r3', 'r4'].map((c) => card.querySelector('.' + c)), pin = card.querySelector('.pin'), dts = [...dotsW.children];
    return (t) => {
      const f = (t - 0.2) / 2, base = Math.floor(f), i = ((base % 3) + 3) % 3, fr = f - base, q = eio(win(fr, 0.8, 1)), nx = (i + 1) % 3;
      sl.forEach((e, k) => {
        e.style.opacity = k === i ? 1 : k === nx ? q : 0; e.style.zIndex = k === nx ? 2 : k === i ? 1 : 0;
        const age = k === i ? fr + 0.2 : k === nx ? fr - 0.8 : 0; e.style.transform = `scale(${1.06 + 0.06 * age})`;
      });
      dts.forEach((d, k) => { const on = k === (q > 0.5 ? nx : i); d.style.width = on ? '4cqw' : '1.4cqw'; d.style.opacity = on ? 1 : 0.5; });
      const ci = eo(win(t, 0.3, 0.9)), co = eio(win(t, 5.45, 5.95));
      card.style.transform = `translateX(${(1 - ci) * 50 + co * 50}cqw)`; card.style.opacity = clamp(ci * 1.5) * (1 - co);
      rows.forEach((r, k) => { const p = eo(win(t, 0.6 + k * 0.14, 0.95 + k * 0.14)); r.style.opacity = p; r.style.transform = `translateY(${(1 - p) * 1.6}cqw)`; });
      const pd = win(t, 1.35, 1.75); pin.style.opacity = t > 1.35 ? 1 : 0;
      pin.style.transform = `translateY(${(1 - eo(pd)) * -4}cqw) scale(${1 + 0.18 * Math.sin(win(t, 1.7, 2.0) * Math.PI)}, ${1 - 0.14 * Math.sin(win(t, 1.7, 2.0) * Math.PI)})`;
      tag.style.opacity = dotsW.style.opacity = 1 - co;
    };
  } };

  /* ---------- S08 평면도 → 3D 집 세우기 (3D) ---------- */
  P.S08 = { L: 6, init(st) {
    const BG = 0x0e1726; st.style.background = '#0e1726';
    const G = gl(st, { clear: BG }); const cvs = st.querySelector('canvas.gl');
    G.scene.add(new THREE.HemisphereLight(0xffffff, 0x3a4a6a, 1.3)); const dl = new THREE.DirectionalLight(0xffffff, 1.9); dl.position.set(5, 11, 7); G.scene.add(dl);
    const grid = new THREE.GridHelper(26, 52, 0x2b4a7a, 0x182a46); grid.position.y = -0.02; G.scene.add(grid);
    const ROOMS = [['방1', -2.25, -1.5, 3.5, 3, 0xeadfc8], ['방2', 1.75, -1.5, 4.5, 3, 0xe4d6bb], ['거실', -1.25, 1.5, 5.5, 3, 0xd8b98f], ['주방', 2.75, 1.5, 2.5, 3, 0xcdd6dc]];
    const floors = ROOMS.map(([, x, z, w, d, c]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, transparent: true, opacity: 0 })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.005, z); G.scene.add(m); return m; });
    const WALLS = [[[-4, -3], [4, -3]], [[4, -3], [4, 3]], [[4, 3], [-1, 3]], [[-2, 3], [-4, 3]], [[-4, 3], [-4, -3]],
      [[-4, 0], [-2.6, 0]], [[-1.6, 0], [1.1, 0]], [[2.1, 0], [4, 0]], [[-0.5, -3], [-0.5, 0]], [[1.5, 0], [1.5, 1.1]], [[1.5, 2.1], [1.5, 3]]];
    const wgeo = new THREE.BoxGeometry(1, 1, 1); wgeo.translate(0.5, 0.5, 0);
    const wmat = new THREE.MeshStandardMaterial({ color: 0x4fa3ff, roughness: 0.65 });
    const TH = 0.14, WH = 1.35;
    const walls = WALLS.map(([a, b]) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
      const m = new THREE.Mesh(wgeo, wmat); m.position.set(a[0] - ux * TH / 2, 0, a[1] - uz * TH / 2); m.rotation.y = -Math.atan2(dz, dx);
      m.userData.len = len + TH; m.scale.set(0.001, 0.04, TH); G.scene.add(m); return m;
    });
    const FUR = [[1.5, 0.4, 2, 0x93c5fd, -2.7, -1.7], [1.3, 0.55, 0.8, 0xd97706, 2.2, -1.9], [2.4, 0.5, 0.8, 0x64748b, -1.7, 2.45], [0.6, 0.85, 2.2, 0xf8fafc, 3.55, 1.55]]
      .map(([w, hh, d, c, x, z]) => { const g = new THREE.BoxGeometry(w, hh, d); g.translate(0, hh / 2, 0); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })); m.position.set(x, 0, z); m.scale.y = 0.001; G.scene.add(m); return m; });
    const BLUE = new THREE.Color(0x4fa3ff), CREAM = new THREE.Color(0xf5f1e8);
    const phase = h(`<div style="position:absolute;left:3.4cqw;top:3.2cqw;background:rgba(8,14,28,.78);border:.25cqw solid rgba(120,160,230,.35);color:#e6eeff;font-size:2.9cqw;font-weight:800;padding:.6cqw 1.8cqw;border-radius:99px;white-space:nowrap;line-height:1.3"></div>`);
    const labs = ROOMS.map(([s, x, z]) => { const e = h(`<div style="position:absolute;left:0;top:0;background:rgba(255,255,255,.95);color:#0f172a;font-size:2.9cqw;font-weight:900;padding:.4cqw 1.5cqw;border-radius:1cqw;white-space:nowrap;box-shadow:0 .4cqw 1.2cqw rgba(0,0,0,.3);line-height:1.3">${s}</div>`); st.append(e); return [e, new THREE.Vector3(x, 0.25, z)]; });
    const cap = h(`<div class="cap" style="color:#8fa3c8">예시 평면도</div>`);
    st.append(phase, cap);
    const PH = ['① 평면도 그리기', '② 벽 세우기', '③ 3D로 둘러보기'];
    return (t) => {
      const fade = win(t, 0, 0.25) * (1 - win(t, 5.5, 5.95)); cvs.style.opacity = fade; phase.style.opacity = fade; cap.style.opacity = fade;
      walls.forEach((m, i) => { m.scale.x = Math.max(0.001, m.userData.len * eo(win(t, 0.2 + i * 0.08, 0.6 + i * 0.08))); });
      const rise = eo(win(t, 1.75, 2.6)); walls.forEach((m) => { m.scale.y = 0.04 + (WH - 0.04) * rise; });
      wmat.color.copy(BLUE).lerp(CREAM, rise);
      floors.forEach((m, i) => { m.material.opacity = 0.92 * eo(win(t, 1.1 + i * 0.1, 1.6 + i * 0.1)); });
      FUR.forEach((m, i) => { const q = ebk(win(t, 2.4 + i * 0.1, 2.8 + i * 0.1)); m.visible = t > 2.4 + i * 0.1; m.scale.y = Math.max(0.001, q); });
      const k = eio(win(t, 1.6, 3.0)), r = 0.4 + 10.4 * k, y = 13 - 5.6 * k, az = -0.2 + 1.15 * eio(win(t, 1.6, 5.9));
      G.cam.position.set(Math.sin(az) * r, y, Math.cos(az) * r); G.cam.lookAt(0, 0.35 * k, 0.2 * k); G.cam.updateMatrixWorld(); G.draw();
      phase.textContent = PH[t < 1.7 ? 0 : t < 2.75 ? 1 : 2];
      const lo = win(t, 2.8, 3.1) * fade;
      labs.forEach(([e, v]) => { const [x, yy] = projectTo(st, G.cam, v); e.style.transform = `translate(${x}px,${yy}px) translate(-50%,-50%)`; e.style.opacity = lo; });
    };
  } };

  /* ---------- S09 오늘 한정 수량 카운터 ---------- */
  P.S09 = { L: 5, init(st) {
    st.style.background = 'linear-gradient(150deg,#fff7ed,#fde0cc)';
    const wrap = h(`<div class="fill" style="color:${INK};line-height:1.2"></div>`); st.append(wrap);
    const art = h(`<svg viewBox="0 0 100 100" style="position:absolute;left:5cqw;top:10cqw;width:32cqw;height:32cqw;overflow:visible">
      <ellipse cx="50" cy="94" rx="40" ry="5" fill="rgba(120,60,20,.15)"/>
      ${[[30, 44], [50, 40], [70, 44], [40, 34], [60, 34]].map(([x, y], i) => `<g class="ap" style="transform-origin:${x}px ${y + 8}px"><circle cx="${x}" cy="${y}" r="11" fill="${i % 2 ? '#dc2626' : '#ef4444'}"/><path d="M${x} ${y - 10} q2 -6 6 -7" stroke="#6b3f22" stroke-width="2" fill="none"/><ellipse cx="${x + 5}" cy="${y - 13}" rx="4" ry="2" fill="#16a34a" transform="rotate(-25 ${x + 5} ${y - 13})"/><circle cx="${x - 4}" cy="${y - 4}" r="2.5" fill="rgba(255,255,255,.55)"/></g>`).join('')}
      <path d="M12 50 H88 L82 92 H18 Z" fill="#c68a4e" stroke="#8a5a2c" stroke-width="2"/><path d="M15 64 H85 M17 78 H83" stroke="#8a5a2c" stroke-width="2"/>
      <rect x="34" y="58" width="32" height="14" rx="2" fill="#fff7ed" stroke="#8a5a2c" stroke-width="1.4"/><text x="50" y="68.5" text-anchor="middle" font-size="9" font-weight="900" fill="#8a5a2c">3kg</text></svg>`);
    const rt = h(`<div style="position:absolute;left:41cqw;top:6cqw;width:54cqw">
      <div style="display:flex;align-items:center;gap:1.4cqw"><span style="background:${RED};color:#fff;font-size:2.8cqw;font-weight:900;padding:.45cqw 1.6cqw;border-radius:99px;white-space:nowrap">오늘 한정</span><span style="font-size:2.6cqw;font-weight:700;color:#9a6b4b">예시</span></div>
      <div style="margin-top:1.2cqw;font-size:4.6cqw;font-weight:900;white-space:nowrap">햇사과 3kg 상자</div>
      <div style="margin-top:1.8cqw;font-size:3cqw;font-weight:800;color:#7a5236">오늘 남은 수량</div>
      <div style="display:flex;align-items:flex-end;gap:1.2cqw;margin-top:.4cqw">
        <div class="odo" style="position:relative;width:17cqw;height:15cqw;overflow:hidden;font-size:15cqw;line-height:15cqw;font-weight:900;font-variant-numeric:tabular-nums;color:${RED};letter-spacing:-.03em">
          <div class="na" style="position:absolute;right:0;top:0">20</div><div class="nb" style="position:absolute;right:0;top:0">19</div></div>
        <div style="padding-bottom:2cqw;white-space:nowrap"><span style="font-size:5cqw;font-weight:900">개</span><span style="font-size:3cqw;font-weight:800;color:#9a6b4b"> / 20개</span></div>
        <div class="hot" style="margin-left:auto;margin-bottom:2.4cqw;background:${INK};color:${YEL};font-size:2.8cqw;font-weight:900;padding:.6cqw 1.6cqw;border-radius:1cqw;white-space:nowrap">품절 임박!</div></div>
      <div style="margin-top:1.2cqw;height:3.4cqw;border-radius:99px;background:rgba(122,82,54,.18);overflow:hidden"><div class="bar" style="height:100%;border-radius:99px"></div></div></div>`);
    wrap.append(art, rt);
    const na = rt.querySelector('.na'), nb = rt.querySelector('.nb'), bar = rt.querySelector('.bar'), hot = rt.querySelector('.hot'), aps = [...art.querySelectorAll('.ap')];
    return (t) => {
      wrap.style.opacity = 1 - win(t, 4.5, 4.95);
      const ai = eo(win(t, 0, 0.4)); art.style.opacity = ai; art.style.transform = `translateY(${(1 - ai) * 3}cqw)`; rt.style.opacity = eo(win(t, 0.1, 0.45));
      const v = 20 - 13 * eio(win(t, 0.6, 2.8));
      const idx = 20 - v, b0 = Math.min(13, Math.floor(idx)), fr = eio(win(idx - b0, 0.4, 1));   // 굴러가는 숫자: 잠깐 멈췄다가 지금 숫자는 위로, 다음 숫자는 아래에서
      na.textContent = String(20 - b0); na.style.transform = `translateY(${-fr * 15}cqw)`;
      nb.textContent = String(19 - b0); nb.style.transform = `translateY(${(1 - fr) * 15}cqw)`; nb.style.visibility = fr > 0.001 ? 'visible' : 'hidden'; na.style.visibility = fr < 0.999 ? 'visible' : 'hidden';
      bar.style.width = `${(v / 20) * 100}%`; bar.style.background = `hsl(${Math.round(8 + 112 * (v - 7) / 13)},72%,46%)`;
      aps.forEach((a, i) => { const gone = i >= 5 - Math.round((20 - v) / 13 * 3); a.style.opacity = gone ? 0.18 : 1; a.style.transform = `translateY(${Math.sin(t * 3 + i) * 0.6}px)`; });
      const hp = ebk(win(t, 2.7, 3.0)); hot.style.opacity = clamp(hp * 2); hot.style.transform = `scale(${hp * (t > 3 ? 1 + 0.05 * Math.sin(t * 9) : 1)})`;
    };
  } };
}
