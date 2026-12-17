// 📅 일정·행사 E01~E07 + 💪 생활 H01~H03 — 카드 미리보기
// 규칙: previews.js 의 H(도구 상자)만 쓰고, 미리보기는 «시간 t의 순수 함수»로(같은 t면 같은 그림).
export function register(P, H) {
  const { THREE, clamp, eo, eio, ebk, win, rng, h, PAPER, INK, RED, YEL, gl, projectTo, video, imgURL, onImg } = H;

  /* ===== E01 D-day 카운트다운 — 넘기는 숫자판 D-7 → D-3 → D-1 → D-DAY + 축하 ===== */
  P.E01 = { L: 5, init(st) {
    st.style.background = 'radial-gradient(circle at 50% 42%,#2e2166,#0b0820 72%)';
    const R = rng(31);
    const all = h(`<div class="fill"></div>`); st.append(all);
    // 축하 효과(빛살 + 색종이) — 숫자판 뒤
    const burst = h(`<div class="fill" style="pointer-events:none"></div>`); all.append(burst);
    const rays = [...Array(20)].map((_, i) => {
      const d = h(`<i style="position:absolute;left:50%;top:24cqw;width:.8cqw;height:6cqw;margin:-3cqw 0 0 -.4cqw;border-radius:9px;background:linear-gradient(to top,rgba(255,212,0,0),${i % 2 ? YEL : '#ff7aa2'})"></i>`);
      d._a = (i < 10 ? 55 : 235) + (i % 10) * 7.8; const r = (d._a * Math.PI) / 180; d._e = Math.min(25 / Math.max(0.01, Math.abs(Math.sin(r))), 11 / Math.max(0.01, Math.abs(Math.cos(r)))) + 2; burst.append(d); return d;
    });
    const conf = [...Array(34)].map(() => {
      const d = h(`<i style="position:absolute;left:50%;top:24cqw;width:1.3cqw;height:.7cqw;border-radius:.2cqw"></i>`);
      d.style.background = ['#FFD400', '#ff6b8b', '#4fd6ff', '#3ddc97'][Math.floor(R() * 4)];
      d._a = (R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 1.1; d._r = 27 + R() * 18; d._s = (R() - 0.5) * 900; d._g = 5 + R() * 6; burst.append(d); return d;
    });
    const lab = h(`<div style="position:absolute;left:0;right:0;top:6.5cqw;text-align:center;font-size:3.4cqw;font-weight:800;letter-spacing:.12em"></div>`);
    const HALF = (top) => h(`<div style="position:absolute;left:0;right:0;height:50%;top:${top ? 0 : '50%'};overflow:hidden;border-radius:${top ? '2.2cqw 2.2cqw 0 0' : '0 0 2.2cqw 2.2cqw'};backface-visibility:hidden;transform-origin:50% ${top ? '100%' : '0'}">
      <div class="in" style="position:absolute;left:0;right:0;height:200%;top:${top ? 0 : '-100%'};display:flex;align-items:center;justify-content:center;font-size:13cqw;font-weight:900;letter-spacing:-.02em;line-height:1;font-variant-numeric:tabular-nums"></div></div>`);
    const card = h(`<div style="position:absolute;left:50%;top:13cqw;width:50cqw;height:22cqw;margin-left:-25cqw;perspective:70cqw;filter:drop-shadow(0 1.4cqw 2.4cqw rgba(0,0,0,.45))"></div>`);
    const sTop = HALF(true), sBot = HALF(false), fTop = HALF(true), fBot = HALF(false);
    card.append(sTop, sBot, fTop, fBot, h(`<div style="position:absolute;left:0;right:0;top:50%;height:.35cqw;margin-top:-.175cqw;background:rgba(10,8,32,.55)"></div>`));
    const name = h(`<div style="position:absolute;left:0;right:0;top:38.5cqw;text-align:center;font-size:5.6cqw;font-weight:900;color:#fff">○○시 가을 축제</div>`);
    const chip = h(`<div style="position:absolute;left:50%;top:47cqw;transform:translateX(-50%);white-space:nowrap;font-size:3cqw;font-weight:800;color:#1b1446;background:${YEL};padding:.7cqw 2.4cqw;border-radius:99px">10월 3일(토) · ○○체육관</div>`);
    all.append(lab, card, name, chip);
    const paint = (el, s, shade) => {
      const dd = s === 'D-DAY'; el._s = s; el.querySelector('.in').textContent = s;
      el.style.background = dd ? (shade ? '#d63a26' : RED) : (shade ? '#ecebf4' : '#ffffff');
      el.querySelector('.in').style.color = dd ? '#fff' : INK;
    };
    const SEQ = ['D-7', 'D-3', 'D-1', 'D-DAY'], FT = [0.7, 1.45, 2.2], FD = 0.36;
    return (t) => {
      let j = -1; FT.forEach((a, i) => { if (t >= a && t < a + FD) j = i; });
      const done = FT.filter((a) => t >= a + FD).length;
      if (j >= 0) {
        const p = (t - FT[j]) / FD, cur = SEQ[j], nx = SEQ[j + 1];
        paint(sTop, nx, false); paint(sBot, cur, true); paint(fTop, cur, false); paint(fBot, nx, true);
        fTop.style.display = p < 0.5 ? 'block' : 'none'; fTop.style.transform = `rotateX(${-180 * Math.min(p, 0.5)}deg)`; fTop.style.filter = `brightness(${1 - p * 0.5})`;
        fBot.style.display = p >= 0.5 ? 'block' : 'none'; fBot.style.transform = `rotateX(${90 * (1 - (p - 0.5) * 2)}deg)`;
      } else {
        const v = SEQ[done]; paint(sTop, v, false); paint(sBot, v, true); fTop.style.display = fBot.style.display = 'none';
      }
      const dday = t >= FT[2] + FD, pop = dday ? ebk(win(t, FT[2] + FD, FT[2] + FD + 0.35)) : 1;
      card.style.transform = `scale(${dday ? 0.9 + 0.1 * pop : 1})`;
      lab.textContent = dday ? '드디어 오늘!' : '행사까지'; lab.style.color = dday ? YEL : '#b9b3e6';
      lab.style.transform = `scale(${dday ? 0.8 + 0.2 * ebk(win(t, FT[2] + FD, FT[2] + FD + 0.3)) : 1})`;
      name.style.opacity = eo(win(t, 0.15, 0.55)); name.style.transform = `translateY(${(1 - eo(win(t, 0.15, 0.55))) * 2}cqw)`;
      chip.style.opacity = eo(win(t, 0.35, 0.75));
      const q = win(t, FT[2] + FD, FT[2] + FD + 1.3), on = q > 0 && q < 1;
      rays.forEach((d) => { d.style.display = on ? 'block' : 'none'; d.style.opacity = 1 - q; d.style.transform = `rotate(${d._a}deg) translateY(${-(d._e + 12 * eo(q))}cqw) scaleY(${1.3 - 0.8 * q})`; });
      conf.forEach((d) => {
        d.style.display = on ? 'block' : 'none'; const e = eo(q);
        d.style.opacity = 1 - win(q, 0.6, 1);
        d.style.transform = `translate(${Math.cos(d._a) * d._r * e}cqw, ${Math.sin(d._a) * d._r * 0.45 * e + d._g * q * q}cqw) rotate(${d._s * q}deg)`;
      });
      all.style.opacity = 1 - win(t, 4.6, 4.98);
    };
  } };

  /* ===== E02 행사 시간표 — 줄이 켜지고 «지금» 막대가 진행 중인 줄로 ===== */
  P.E02 = { L: 6, init(st) {
    st.style.background = '#f6f3ec';
    const D = [['10:00', '등록', '1층 로비'], ['10:30', '개회식', '대강당'], ['11:00', '특강', '대강당'], ['12:00', '점심', '구내식당']];
    const all = h(`<div class="fill" style="color:${INK}">
      <div style="position:absolute;left:12cqw;top:3.6cqw;font-size:2.7cqw;font-weight:800;color:${RED};letter-spacing:.14em">TIMETABLE · 예시</div>
      <div style="position:absolute;left:12cqw;top:7cqw;font-size:4.6cqw;font-weight:900">○○센터 가을 행사</div>
      <div class="clk" style="position:absolute;right:6cqw;top:6.6cqw;font-size:3cqw;font-weight:800;background:${INK};color:#fff;border-radius:99px;padding:.7cqw 2.2cqw;font-variant-numeric:tabular-nums"></div></div>`);
    st.append(all); const clk = all.querySelector('.clk');
    const Y = (i) => 15 + i * 9.4;
    const rows = D.map(([tm, nm, pl], i) => {
      const r = h(`<div style="position:absolute;left:12cqw;right:6cqw;top:${Y(i)}cqw;height:8cqw;display:flex;align-items:center;gap:2.4cqw;background:#fff;border-radius:1.6cqw;padding:0 2.6cqw;box-shadow:0 .4cqw 1.2cqw rgba(60,40,10,.08)">
        <div class="tm" style="width:12cqw;font-size:4cqw;font-weight:900;font-variant-numeric:tabular-nums">${tm}</div>
        <div class="nm" style="flex:1;font-size:4cqw;font-weight:800;white-space:nowrap">${nm}</div>
        <div class="pl" style="font-size:2.8cqw;font-weight:700;color:#6b6457;background:#efe9dc;border-radius:99px;padding:.5cqw 1.8cqw;white-space:nowrap">${pl}</div></div>`);
      all.append(r); return r;
    });
    const bar = h(`<div style="position:absolute;left:12cqw;right:6cqw;top:0;height:8cqw;border:.55cqw solid ${RED};border-radius:1.6cqw;box-shadow:0 0 0 .8cqw rgba(232,68,46,.14);box-sizing:border-box;pointer-events:none"></div>`);
    const tag = h(`<div style="position:absolute;left:2.4cqw;top:0;height:8cqw;display:flex;align-items:center"><div style="position:relative;background:${RED};color:#fff;font-size:2.8cqw;font-weight:900;padding:.7cqw 1.4cqw;border-radius:1cqw;white-space:nowrap">지금<i style="position:absolute;right:-1.2cqw;top:50%;margin-top:-.9cqw;border:.9cqw solid transparent;border-left:1.2cqw solid ${RED};border-right:0"></i></div></div>`);
    all.append(bar, tag);
    return (t) => {
      rows.forEach((r, i) => { const p = eo(win(t, 0.2 + i * 0.25, 0.6 + i * 0.25)); r.style.opacity = p; r.style.transform = `translateX(${(1 - p) * 8}cqw)`; });
      const mv = eio(win(t, 2.8, 3.3)), y = Y(1) + (Y(2) - Y(1)) * mv, cur = mv > 0.5 ? 2 : 1;
      const bp = ebk(win(t, 1.6, 1.95));
      bar.style.top = tag.style.top = y + 'cqw'; bar.style.opacity = clamp(bp); bar.style.transform = `scale(${0.96 + 0.04 * bp})`;
      tag.style.opacity = clamp(bp); tag.style.transform = `translateX(${(1 - clamp(bp)) * -3}cqw)`;
      rows.forEach((r, i) => {
        const past = i < cur && t > 1.7, isCur = i === cur && t > 1.7;
        r.style.filter = past ? 'grayscale(1)' : 'none'; if (past) r.style.opacity = String(Math.min(+r.style.opacity, 0.42));
        r.querySelector('.nm').style.color = isCur ? RED : INK; r.style.background = isCur ? '#fff6f3' : '#fff';
      });
      clk.textContent = t < 3.05 ? '지금 10:40' : '지금 11:10';
      all.style.opacity = 1 - win(t, 5.5, 5.95);
    };
  } };

  /* ===== E03 연혁 타임라인 🖼️ — 가로선 + 연도 점 + 작은 사진 카드 ===== */
  P.E03 = { L: 7, init(st) {
    st.style.background = 'linear-gradient(180deg,#1f2636,#0f131c)';
    const D = [['2010', '○○센터 개소'], ['2016', '제2사업장'], ['2020', '우수기관 선정'], ['2024', '이용자 1만 명']], XS = [17, 39, 61, 83];
    const all = h(`<div class="fill">
      <div style="position:absolute;left:5cqw;top:3cqw;font-size:3.4cqw;font-weight:900;color:#fff">우리의 발자취</div>
      <div style="position:absolute;right:5cqw;top:3.4cqw;font-size:2.6cqw;font-weight:700;color:#8e9ab2">연도·기록은 예시</div>
      <div style="position:absolute;left:6cqw;right:6cqw;top:31cqw;height:.6cqw;margin-top:-.3cqw;border-radius:9px;background:#34405a"></div>
      <div class="ln" style="position:absolute;left:6cqw;right:6cqw;top:31cqw;height:.6cqw;margin-top:-.3cqw;border-radius:9px;background:linear-gradient(90deg,#ffb45a,${RED});transform-origin:0 50%"></div>
      <div class="ar" style="position:absolute;left:94cqw;top:31cqw;margin:-1.4cqw 0 0 -.6cqw;border:1.4cqw solid transparent;border-left:2cqw solid ${RED};border-right:0"></div></div>`);
    st.append(all); const ln = all.querySelector('.ln'), ar = all.querySelector('.ar');
    const items = D.map(([y, s], i) => {
      const card = h(`<div style="position:absolute;left:${XS[i]}cqw;top:9.2cqw;width:17cqw;margin-left:-8.5cqw;background:#fdfcf8;padding:.8cqw;border-radius:.6cqw;box-shadow:0 1cqw 2cqw rgba(0,0,0,.45);transform-origin:50% 100%">
        <div class="im" style="width:100%;aspect-ratio:3/2;background-size:cover;background-position:center;border-radius:.3cqw"></div></div>`);
      const stem = h(`<div style="position:absolute;left:${XS[i]}cqw;top:22.4cqw;height:7.4cqw;margin-left:-.15cqw;border-left:.3cqw dashed rgba(255,255,255,.35);transform-origin:50% 100%"></div>`);
      const dot = h(`<div style="position:absolute;left:${XS[i]}cqw;top:31cqw;width:3.2cqw;height:3.2cqw;margin:-1.6cqw 0 0 -1.6cqw;border-radius:50%;background:#fff;border:.8cqw solid ${RED};box-sizing:border-box"></div>`);
      const ring = h(`<div style="position:absolute;left:${XS[i]}cqw;top:31cqw;width:3.2cqw;height:3.2cqw;margin:-1.6cqw 0 0 -1.6cqw;border-radius:50%;border:.4cqw solid ${RED}"></div>`);
      const yr = h(`<div style="position:absolute;left:${XS[i]}cqw;top:34.6cqw;transform:translateX(-50%);font-size:5cqw;font-weight:900;color:#ffd27a;font-variant-numeric:tabular-nums">${y}</div>`);
      const tx = h(`<div style="position:absolute;left:${XS[i]}cqw;top:41.6cqw;width:21cqw;margin-left:-10.5cqw;text-align:center;font-size:2.9cqw;font-weight:700;color:#d6dcea;white-space:nowrap">${s}</div>`);
      all.append(stem, ring, dot, card, yr, tx);
      return { card, stem, dot, ring, yr, tx, at: 0.1 + ((XS[i] - 6) / 88) * 3.6, rot: [-3, 2, -2, 3][i] };
    });
    const set = () => items.forEach((it, i) => { it.card.querySelector('.im').style.backgroundImage = `url("${imgURL(i % 3)}")`; }); set(); onImg(set);
    return (t) => {
      const p = win(t, 0.1, 3.7); ln.style.transform = `scaleX(${p})`; ar.style.opacity = win(t, 3.6, 3.8);
      items.forEach((it) => {
        const u = t - it.at, d = ebk(win(u, 0, 0.3)), c = ebk(win(u, 0.12, 0.5)), s = eo(win(u, 0.05, 0.3));
        it.dot.style.transform = `scale(${d})`; it.dot.style.opacity = u > 0 ? 1 : 0;
        const r = u > 0.3 ? ((u - 0.3) * 0.7) % 1 : 0; it.ring.style.opacity = u > 0.3 ? 0.8 * (1 - r) : 0; it.ring.style.transform = `scale(${1 + r * 1.6})`;
        it.stem.style.transform = `scaleY(${s})`; it.stem.style.opacity = u > 0 ? 1 : 0;
        it.card.style.opacity = clamp(c * 1.5); it.card.style.transform = `translateY(${(1 - c) * 2}cqw) rotate(${it.rot}deg) scale(${0.6 + 0.4 * c})`;
        const tp = eo(win(u, 0.1, 0.45)); it.yr.style.opacity = tp; it.tx.style.opacity = eo(win(u, 0.25, 0.6));
        it.yr.style.transform = `translate(-50%, ${(1 - tp) * 1.5}cqw)`;
      });
      all.style.opacity = 1 - win(t, 6.45, 6.95);
    };
  } };

  /* ===== E04 행사 포스터 모션 — 16:9 칸 가운데 9:16 포스터가 조립됨 ===== */
  P.E04 = { L: 6, init(st) {
    st.style.background = '#161a28';
    const blobs = h(`<div class="fill"><div class="b1" style="position:absolute;left:8%;top:10%;width:34cqw;height:34cqw;border-radius:50%;background:radial-gradient(circle,rgba(255,122,69,.35),rgba(255,122,69,0) 70%)"></div>
      <div class="b2" style="position:absolute;right:6%;bottom:4%;width:30cqw;height:30cqw;border-radius:50%;background:radial-gradient(circle,rgba(31,168,138,.3),rgba(31,168,138,0) 70%)"></div></div>`);
    const poster = h(`<div style="position:absolute;left:50%;top:4.1cqw;width:27cqw;height:48cqw;margin-left:-13.5cqw;border-radius:1.2cqw;overflow:hidden;background:#fff3de;box-shadow:0 2cqw 5cqw rgba(0,0,0,.55);color:${INK}">
      <div class="c1" style="position:absolute;left:9cqw;top:-9cqw;width:28cqw;height:28cqw;border-radius:50%;background:#ff7a45"></div>
      <div class="c2" style="position:absolute;left:19cqw;top:19.5cqw;width:14cqw;height:14cqw;border-radius:50%;background:#1fa88a"></div>
      <div class="c3" style="position:absolute;left:18.5cqw;top:6cqw;width:3cqw;height:3cqw;border-radius:50%;background:${YEL};border:.4cqw solid ${INK};box-sizing:border-box"></div>
      <div class="k" style="position:absolute;left:2.4cqw;top:2.4cqw;font-size:2.6cqw;font-weight:800;letter-spacing:.12em">2026 ○○시</div>
      <div style="position:absolute;left:2.4cqw;top:6.6cqw;font-size:5.2cqw;font-weight:900;line-height:1.12;letter-spacing:-.02em">
        <div style="overflow:hidden"><div class="t1">가을</div></div><div style="overflow:hidden"><div class="t2">나눔 장터</div></div></div>
      <div class="db" style="position:absolute;left:2.4cqw;top:20.5cqw;width:15cqw;padding:1.2cqw 0 1.3cqw;background:${INK};color:#fff;border-radius:.8cqw;text-align:center">
        <div style="font-size:4.6cqw;font-weight:900;line-height:1;font-variant-numeric:tabular-nums">10.17</div><div style="font-size:2.6cqw;font-weight:900;color:${YEL};letter-spacing:.2em;margin-top:.6cqw">SAT</div></div>
      <div class="tm" style="position:absolute;left:2.4cqw;top:32.2cqw;font-size:2.8cqw;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap">10:00 ~ 16:00</div>
      <div class="pl" style="position:absolute;left:2.4cqw;top:36.4cqw;font-size:2.7cqw;font-weight:800;white-space:nowrap;display:flex;align-items:center;gap:.6cqw">
        <svg viewBox="0 0 10 14" style="width:2cqw;height:2.8cqw"><path d="M5 0C2.2 0 0 2.2 0 5c0 3.8 5 9 5 9s5-5.2 5-9c0-2.8-2.2-5-5-5z" fill="${RED}"/><circle cx="5" cy="5" r="1.9" fill="#fff"/></svg>○○시청 광장</div>
      <div class="ct" style="position:absolute;left:0;right:0;bottom:0;height:5.6cqw;background:${INK};color:#fff;display:flex;align-items:center;justify-content:center;font-size:2.6cqw;font-weight:800;white-space:nowrap">문의 <span style="color:${YEL};margin-left:.8cqw;font-variant-numeric:tabular-nums">02-000-0000</span></div></div>`);
    const tag = h(`<div style="position:absolute;left:calc(50% + 15.5cqw);top:5cqw;font-size:2.6cqw;font-weight:800;color:#cbd5e1;border:.3cqw dashed rgba(203,213,225,.5);border-radius:.8cqw;padding:.5cqw 1.4cqw;white-space:nowrap">세로 9:16</div>`);
    st.append(blobs, poster, tag, h(`<div class="cap">예시 포스터</div>`));
    const q = (s) => poster.querySelector(s);
    const [c1, c2, c3, k, t1, t2, db, tm, pl, ct] = ['.c1', '.c2', '.c3', '.k', '.t1', '.t2', '.db', '.tm', '.pl', '.ct'].map(q);
    const b1 = blobs.querySelector('.b1'), b2 = blobs.querySelector('.b2');
    return (t) => {
      const out = eio(win(t, 5.4, 5.9)), pp = eo(win(t, 0.1, 0.55));
      poster.style.opacity = pp * (1 - out); poster.style.transform = `translateY(${(1 - pp) * 3 + out * 2}cqw) scale(${0.9 + 0.1 * pp - out * 0.05})`;
      tag.style.opacity = win(t, 0.5, 0.9) * (1 - out);
      c1.style.transform = `scale(${ebk(win(t, 0.45, 0.95))})`; c2.style.transform = `scale(${ebk(win(t, 0.75, 1.15))})`;
      c3.style.transform = `scale(${ebk(win(t, 1.0, 1.3))}) rotate(${t * 40}deg)`;
      const kp = eo(win(t, 0.95, 1.35)); k.style.opacity = kp; k.style.transform = `translateX(${(1 - kp) * -3}cqw)`;
      t1.style.transform = `translateY(${(1 - eo(win(t, 1.15, 1.6))) * 110}%)`; t2.style.transform = `translateY(${(1 - eo(win(t, 1.35, 1.8))) * 110}%)`;
      db.style.transform = `translateX(${(1 - eo(win(t, 1.95, 2.4))) * -140}%)`;
      tm.style.opacity = eo(win(t, 2.35, 2.7)); tm.style.transform = `translateY(${(1 - eo(win(t, 2.35, 2.7))) * 1.5}cqw)`;
      const pq = ebk(win(t, 2.6, 2.95)); pl.style.opacity = clamp(pq * 1.5); pl.style.transform = `scale(${0.7 + 0.3 * pq})`; pl.style.transformOrigin = '0 50%';
      const cq = eo(win(t, 2.9, 3.3)); ct.style.display = cq > 0 ? 'flex' : 'none'; ct.style.transform = `translateY(${(1 - cq) * 100}%)`;
      const u = (t / 6) * 6.283; b1.style.transform = `translate(${Math.sin(u) * 3}cqw, ${Math.cos(u) * 2}cqw)`; b2.style.transform = `translate(${Math.cos(u) * -3}cqw, ${Math.sin(u) * 2}cqw)`;
    };
  } };

  /* ===== E05 QR로 참가 신청 — 예시 무늬 QR + 스캔 빛 + 조여 오는 모서리 괄호 ===== */
  P.E05 = { L: 5, init(st) {
    st.style.background = 'radial-gradient(circle at 30% 50%,#1b2a4a,#0a0f1c 70%)';
    // 모양만 QR(아무 데도 연결되지 않는 예시 무늬) — 위치 표시 3개 + 무작위 칸
    const N = 25, Rq = rng(505), M = [...Array(N)].map(() => [...Array(N)].map(() => (Rq() < 0.47 ? 1 : 0)));
    const finder = (ox, oy) => { for (let y = -1; y <= 7; y++) for (let x = -1; x <= 7; x++) { const X = ox + x, Y = oy + y; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; M[Y][X] = x >= 0 && x <= 6 && y >= 0 && y <= 6 && (x === 0 || x === 6 || y === 0 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4)) ? 1 : 0; } };
    finder(0, 0); finder(N - 7, 0); finder(0, N - 7);
    for (let y = 9; y <= 15; y++) for (let x = 9; x <= 15; x++) M[y][x] = 0;   // 가운데 로고 자리
    let rects = ''; for (let y = 0; y < N; y++) { let x = 0; while (x < N) { if (M[y][x]) { let x2 = x; while (x2 < N && M[y][x2]) x2++; rects += `<rect x="${x}" y="${y}" width="${x2 - x}" height="1.03"/>`; x = x2; } else x++; } }
    const qr = h(`<div style="position:absolute;left:14cqw;top:12cqw;width:32cqw;height:32cqw;background:#fff;border-radius:2.2cqw;padding:2.6cqw;box-sizing:border-box">
      <div style="position:relative;width:100%;height:100%;overflow:hidden">
        <svg viewBox="0 0 ${N} ${N}" style="position:absolute;inset:0;width:100%;height:100%" shape-rendering="crispEdges"><g fill="#101521">${rects}</g>
          <rect x="10" y="10" width="5" height="5" rx="1.2" fill="${RED}"/><path d="M11.3 12.6l1 1 1.5-2" stroke="#fff" stroke-width=".55" fill="none" stroke-linecap="round" stroke-linejoin="round" shape-rendering="auto"/></svg>
        <div class="sc" style="position:absolute;left:0;right:0;top:0;height:3cqw;margin-top:-1.5cqw;background:linear-gradient(180deg,rgba(79,214,255,0),rgba(79,214,255,.55) 45%,rgba(200,245,255,.95) 50%,rgba(79,214,255,.55) 55%,rgba(79,214,255,0))"></div></div></div>`);
    const edge = h(`<svg viewBox="0 0 100 100" style="position:absolute;left:12.8cqw;top:10.8cqw;width:34.4cqw;height:34.4cqw;overflow:visible;filter:drop-shadow(0 0 .8cqw rgba(79,214,255,.9))">
      <rect x="1" y="1" width="98" height="98" rx="8" fill="none" stroke="rgba(79,214,255,.18)" stroke-width="1"/>
      <rect class="run" x="1" y="1" width="98" height="98" rx="8" fill="none" stroke="#8be9ff" stroke-width="1.6" stroke-linecap="round" pathLength="1" stroke-dasharray=".14 .86"/></svg>`);
    const run = edge.querySelector('.run');
    const C = [[14, 12, 'top', 'left'], [46, 12, 'top', 'right'], [14, 44, 'bottom', 'left'], [46, 44, 'bottom', 'right']];
    const br = C.map(([x, y, v, s]) => { const d = h(`<div style="position:absolute;width:6.5cqw;height:6.5cqw;border-${v}:1cqw solid ${YEL};border-${s}:1cqw solid ${YEL};border-${v}-${s}-radius:2cqw;box-sizing:border-box"></div>`); d._c = [x, y, v === 'top' ? -1 : 1, s === 'left' ? -1 : 1]; return d; });
    const txt = h(`<div style="position:absolute;left:55cqw;top:0;right:3cqw;bottom:0;color:#fff">
      <div class="a" style="position:absolute;top:11.5cqw;font-size:7cqw;font-weight:900;letter-spacing:-.01em">참가 신청</div>
      <div class="b" style="position:absolute;top:21.6cqw;font-size:3.2cqw;font-weight:700;color:#cbd5e1;white-space:nowrap">휴대폰 카메라로 찍으세요</div>
      <div class="c" style="position:absolute;top:27.4cqw;display:flex;align-items:center;gap:1.4cqw;font-size:2.8cqw;font-weight:800;color:#8be9ff;white-space:nowrap">
        <svg viewBox="0 0 20 32" style="width:3.4cqw;height:5.4cqw"><rect x="1" y="1" width="18" height="30" rx="3.5" fill="none" stroke="#8be9ff" stroke-width="1.8"/><path d="M6 11V9h2M12 9h2v2M14 19v2h-2M8 21H6v-2" stroke="#fff" stroke-width="1.6" fill="none"/></svg>
        찍으면 신청 화면으로</div>
      <div class="d" style="position:absolute;top:36.4cqw;background:${RED};color:#fff;font-size:3.2cqw;font-weight:900;padding:.9cqw 2.4cqw;border-radius:99px;white-space:nowrap;transform-origin:0 50%">마감 10월 10일</div></div>`);
    st.append(qr, edge, ...br, txt, h(`<div style="position:absolute;left:30cqw;top:46.6cqw;transform:translateX(-50%);font-size:2.6cqw;font-weight:700;color:#8e9ab2;white-space:nowrap">QR 무늬는 예시</div>`));
    const sc = qr.querySelector('.sc'), [a, b, c, d] = ['.a', '.b', '.c', '.d'].map((s) => txt.querySelector(s));
    return (t) => {
      const fade = 1 - win(t, 4.6, 4.97), qp = ebk(win(t, 0.05, 0.45));
      qr.style.transform = `scale(${qp})`; qr.style.opacity = clamp(qp * 1.4) * fade;
      edge.style.opacity = win(t, 0.4, 0.7) * fade; run.style.strokeDashoffset = -((t / 1.25) % 1);
      sc.style.top = `${(0.5 - 0.5 * Math.cos((t / 1.6) * 6.283)) * 100}%`; sc.style.opacity = t > 0.45 ? 1 : 0;
      const k = 1 - eo(win(t, 0.3, 1.05)), pulse = t > 1.05 ? Math.sin((t - 1.05) * 5) * 0.35 : 0, off = 1.8 + 5 * k + pulse;
      br.forEach((el) => { const [x, y, vy, sx] = el._c; el.style.left = `${x + sx * off - (sx < 0 ? 6.5 : 0)}cqw`; el.style.top = `${y + vy * off - (vy < 0 ? 6.5 : 0)}cqw`; el.style.opacity = win(t, 0.25, 0.5) * fade; });
      [[a, 0.5], [b, 0.8], [c, 1.1]].forEach(([el, s]) => { const p = eo(win(t, s, s + 0.4)); el.style.opacity = p * fade; el.style.transform = `translateX(${(1 - p) * 4}cqw)`; });
      const dp = ebk(win(t, 1.5, 1.85)); d.style.opacity = clamp(dp * 1.5) * fade; d.style.transform = `scale(${dp * (1 + (t > 2 ? 0.04 * Math.sin(t * 6) : 0))})`;
    };
  } };

  /* ===== E06 축제 불꽃 오프닝 (3D) — 입자 불꽃 3번 + 빛나는 축제 이름 ===== */
  P.E06 = { L: 5, init(st) {
    const G = gl(st, { clear: 0x05071a });
    const R = rng(66);
    const spr = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,.9)'); g.addColorStop(0.45, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
    const sN = 150, sPos = new Float32Array(sN * 3);
    for (let i = 0; i < sN; i++) sPos.set([(R() - 0.5) * 34, -1 + R() * 13, -9 - R() * 4], i * 3);
    const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    G.scene.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.1, color: 0xaab8ff, map: spr, transparent: true, depthWrite: false, opacity: 0.8 })));
    const BU = [
      { at: 0.45, c: new THREE.Vector3(-3.4, 3.0, -1.0), col: [1, 0.66, 0.2] },
      { at: 1.3, c: new THREE.Vector3(3.5, 3.4, -1.8), col: [1, 0.28, 0.58] },
      { at: 2.35, c: new THREE.Vector3(0.1, 3.2, 0), col: [0.35, 0.82, 1] },
    ];
    const NP = 380, TL = 3, TR = 16, NB = BU.length * NP;
    const TAILK = [1, 0.5, 0.25], WHITE = [1, 0.95, 0.82];   // TL = 꼬리(지난 위치) 점 개수 → 불꽃이 선처럼 흐름
    const N = NB * TL + BU.length * TR;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), PT = [];
    BU.forEach((b, bi) => { for (let i = 0; i < NP; i++) { const u = R() * 2 - 1, th = R() * 6.283, r = Math.sqrt(1 - u * u); PT.push({ b: bi, d: [r * Math.cos(th), u, r * Math.sin(th)], s: 3.6 + R() * 0.7, life: 1.5 + R() * 1.1, tw: R() * 6.283, w: R() < 0.25 }); } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    G.scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.3, map: spr, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })));
    const fl = h(`<div class="fill" style="pointer-events:none;mix-blend-mode:screen"></div>`);
    const city = h(`<svg viewBox="0 0 160 12.8" style="position:absolute;left:0;right:0;bottom:0;width:100%;height:8cqw" preserveAspectRatio="none">
      <path d="M0 12.8V7c10-3 22-4 34-1.5 8-2.5 18-3 26 .5l4-.5V4h5v2.5h3V2.5h6v4h4V5h5v3c10-3 24-4 36-.8 12-3 22-2 37 .8V12.8z" fill="#03040c"/>
      <g fill="#ffd27a" opacity=".75"><rect x="65.5" y="5.2" width=".9" height=".9"/><rect x="73.4" y="3.8" width=".9" height=".9"/><rect x="75.6" y="6" width=".9" height=".9"/><rect x="83.2" y="6.4" width=".9" height=".9"/><rect x="87.6" y="7" width=".9" height=".9"/></g></svg>`);
    const title = h(`<div style="position:absolute;left:0;right:0;top:51%;text-align:center;pointer-events:none">
      <div class="k" style="font-size:2.8cqw;font-weight:800;letter-spacing:.35em;color:#ffd9a0">FESTIVAL · 예시</div>
      <div class="t" style="font-size:8.6cqw;font-weight:900;color:#fff7e6;line-height:1.15;text-shadow:0 0 1.2cqw rgba(255,190,90,.95),0 0 4cqw rgba(255,120,60,.65)">○○시 빛 축제</div>
      <div class="d" style="font-size:3.4cqw;font-weight:800;color:#ffe2b0;margin-top:.4cqw;font-variant-numeric:tabular-nums">10.3 — 10.5</div></div>`);
    st.append(fl, city, title);
    const [k, tt, dd] = ['.k', '.t', '.d'].map((s) => title.querySelector(s));
    return (t) => {
      const fade = 1 - win(t, 4.5, 4.95);
      for (let i = 0; i < NB; i++) {
        const p = PT[i], b = BU[p.b];
        for (let q = 0; q < TL; q++) {
          const u = t - b.at - q * 0.05, j = (i * TL + q) * 3;
          if (u < 0 || u > p.life + 0.2) { col[j] = col[j + 1] = col[j + 2] = 0; pos[j] = b.c.x; pos[j + 1] = b.c.y; pos[j + 2] = b.c.z; continue; }
          const rr = (p.s * (1 - Math.exp(-1.8 * u))) / 1.8;
          pos[j] = b.c.x + p.d[0] * rr; pos[j + 1] = b.c.y + p.d[1] * rr - 0.42 * u * u; pos[j + 2] = b.c.z + p.d[2] * rr;
          const br = 1.35 * Math.pow(1 - win(u, 0.1, p.life), 1.3) * (1 + 0.5 * (1 - win(u, 0, 0.2))) * (0.35 + 0.65 * win(u, 0, 0.12)) * (0.75 + 0.25 * Math.sin(u * 26 + p.tw)) * TAILK[q] * fade;
          const cc = p.w ? WHITE : b.col; col[j] = cc[0] * br; col[j + 1] = cc[1] * br; col[j + 2] = cc[2] * br;
        }
      }
      BU.forEach((b, bi) => {
        for (let kk = 0; kk < TR; kk++) {
          const j = (NB * TL + bi * TR + kk) * 3, q = (t - kk * 0.022 - (b.at - 0.55)) / 0.55;
          if (q < 0 || q > 1 || t > b.at) { col[j] = col[j + 1] = col[j + 2] = 0; continue; }
          const e = eo(q), x0 = b.c.x * 0.85; pos[j] = x0 + (b.c.x - x0) * e; pos[j + 1] = -2.8 + (b.c.y + 2.8) * e; pos[j + 2] = b.c.z;
          const br = (1 - kk / TR) * 1.1; col[j] = br; col[j + 1] = 0.8 * br; col[j + 2] = 0.5 * br;
        }
      });
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      const a = Math.sin((t / 5) * 6.283) * 0.12; G.cam.position.set(Math.sin(a) * 11, 0.8, Math.cos(a) * 11); G.cam.lookAt(0, 1.7, 0); G.cam.updateMatrixWorld();
      G.draw();
      let bg = ''; BU.forEach((b) => { const u = t - b.at; if (u < 0 || u > 0.6) return; const [x, y] = projectTo(st, G.cam, b.c); const o = 0.36 * (1 - u / 0.6);
        bg += (bg ? ',' : '') + `radial-gradient(circle at ${x}px ${y}px, rgba(${Math.round(b.col[0] * 255)},${Math.round(b.col[1] * 255)},${Math.round(b.col[2] * 255)},${o}) 0, rgba(0,0,0,0) 40cqw)`; });
      fl.style.background = bg || 'none';
      const p = eo(win(t, 2.45, 3.0));
      tt.style.opacity = p * fade; tt.style.transform = `translateY(${(1 - p) * 3}cqw) scale(${0.94 + 0.06 * p})`; tt.style.letterSpacing = `${(1 - p) * 0.25}em`; tt.style.filter = `blur(${(1 - p) * 0.6}cqw)`;
      k.style.opacity = win(t, 2.7, 3.0) * fade; dd.style.opacity = win(t, 2.8, 3.05) * fade;
    };
  } };

  /* ===== E07 행사장 부스 배치도 — 위에서 본 행사장 + 부스 켜짐 + 입구에서 길 + 핀 ===== */
  P.E07 = { L: 6, init(st) {
    st.style.background = '#e7e1d3';
    const X = [14, 41.5, 69, 96.5, 124], Y = [27, 50], EX = 93.75, PX = 107.5;   // EX = 입구(부스 사이 통로) · PX = 안내할 부스 가운데
    const B = [['먹거리', '#f59e0b'], ['먹거리', '#f59e0b'], ['체험', '#10b981'], ['상담', '#3b82f6'], ['체험', '#10b981'],
      ['판매', '#8b5cf6'], ['판매', '#8b5cf6'], ['홍보', '#64748b'], ['판매', '#8b5cf6'], ['쉼터', '#14b8a6']];
    const ord = [0, 1, 2, 3, 4, 9, 8, 7, 6, 5];
    const PATH = `M${EX} 76V45H${PX}V40.6`;
    const svg = h(`<svg viewBox="0 0 160 90" class="fill" style="font-family:Pretendard,'Apple SD Gothic Neo',sans-serif">
      <defs><pattern id="gE07" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M6 0H0V6" fill="none" stroke="#ebe5d6" stroke-width=".4"/></pattern>
        <mask id="mE07" maskUnits="userSpaceOnUse" x="0" y="0" width="160" height="90"><path class="pm" d="${PATH}" fill="none" stroke="#fff" stroke-width="3" pathLength="1" stroke-dasharray="1"/></mask></defs>
      <rect x="8" y="6" width="144" height="70" rx="3" fill="#f8f5ee"/><rect x="8" y="6" width="144" height="70" rx="3" fill="url(#gE07)" stroke="#c9c0ad" stroke-width=".7"/>
      <g class="stg"><rect x="14" y="10" width="48" height="11" rx="1.6" fill="${INK}"/><text x="38" y="17.2" text-anchor="middle" font-size="4.6" font-weight="800" fill="#fff">무대</text></g>
      ${B.map(([n, c], i) => { const x = X[i % 5], y = Y[Math.floor(i / 5)]; return `<g class="bo" style="transform-origin:${x + 11}px ${y + 6.5}px">
        <rect class="o" x="${x}" y="${y}" width="22" height="13" rx="1.6" fill="none" stroke="#b7ad98" stroke-width=".6" stroke-dasharray="1.6 1.2"/>
        <rect class="f" x="${x}" y="${y}" width="22" height="13" rx="1.6" fill="${c}"/>
        <text class="l" x="${x + 11}" y="${y + 8.1}" text-anchor="middle" font-size="4.4" font-weight="800" fill="#fff">${n}</text></g>`; }).join('')}
      <rect class="hl" x="95.3" y="25.8" width="24.4" height="15.4" rx="2.4" fill="none" stroke="${YEL}" stroke-width="1.4"/>
      <path d="${PATH}" fill="none" stroke="${RED}" stroke-width="1.3" stroke-dasharray="2 1.5" stroke-linecap="round" mask="url(#mE07)"/>
      <circle class="wk" r="1.8" fill="${RED}" stroke="#fff" stroke-width=".7"/>
      <g class="ent"><rect x="${EX - 8}" y="74.6" width="16" height="2.8" rx="1" fill="${RED}"/><text x="${EX}" y="86" text-anchor="middle" font-size="4.6" font-weight="900" fill="${RED}">▲ 입구</text></g>
      <text x="10" y="86" font-size="4.2" font-weight="700" fill="#8a8272">행사장 배치도 (예시)</text>
      <g class="pin" style="transform-origin:${PX}px 26.4px"><circle class="pr" cx="${PX}" cy="26.4" r="3" fill="none" stroke="${RED}" stroke-width=".8"/>
        <path d="M${PX} 26.4c-1.3-2.8-4.3-5-4.3-8a4.3 4.3 0 0 1 8.6 0c0 3-3 5.2-4.3 8z" fill="${RED}" stroke="#fff" stroke-width=".6"/><circle cx="${PX}" cy="18.4" r="1.6" fill="#fff"/></g>
      <g class="co" style="transform-origin:${PX}px 13px"><rect x="${PX - 19.25}" y="2.2" width="38.5" height="9.2" rx="2.2" fill="${INK}"/><path d="M${PX - 2.4} 11.2h4.8l-2.4 2.4z" fill="${INK}"/>
        <text x="${PX}" y="8.3" text-anchor="middle" font-size="4.6" font-weight="800" fill="#fff">여기가 <tspan fill="${YEL}">상담 부스</tspan></text></g></svg>`);
    st.append(svg);
    const bo = [...svg.querySelectorAll('.bo')], pm = svg.querySelector('.pm'), wk = svg.querySelector('.wk'), pin = svg.querySelector('.pin'), pr = svg.querySelector('.pr'), co = svg.querySelector('.co'), hl = svg.querySelector('.hl'), stg = svg.querySelector('.stg'), ent = svg.querySelector('.ent');
    const SEG = [[EX, 76, EX, 45], [EX, 45, PX, 45], [PX, 45, PX, 40.6]], LEN = SEG.map(([a, b, c, d]) => Math.hypot(c - a, d - b)), TOT = LEN.reduce((s, x) => s + x, 0);
    const along = (q) => { let d = q * TOT; for (let i = 0; i < SEG.length; i++) { if (d <= LEN[i] || i === SEG.length - 1) { const f = clamp(d / LEN[i]), [a, b, c, e] = SEG[i]; return [a + (c - a) * f, b + (e - b) * f]; } d -= LEN[i]; } return [0, 0]; };
    return (t) => {
      svg.style.opacity = eo(win(t, 0, 0.3)) * (1 - win(t, 5.5, 5.95));
      stg.style.opacity = win(t, 0.2, 0.5); ent.style.opacity = win(t, 0.25, 0.55) * (0.75 + 0.25 * Math.sin(t * 5));
      ord.forEach((bi, k) => { const a = 0.4 + k * 0.17, p = ebk(win(t, a, a + 0.3)), g = bo[bi];
        g.querySelector('.f').style.opacity = clamp(p); g.querySelector('.l').style.opacity = clamp(p); g.querySelector('.o').style.opacity = 1 - clamp(p);
        g.style.transform = `scale(${bi === 3 && t > 3.1 ? 1 + 0.05 * ebk(win(t, 3.1, 3.4)) : 0.85 + 0.15 * clamp(p)})`; });
      const q = eio(win(t, 2.2, 3.0)); pm.style.strokeDashoffset = 1 - q;
      const [wx, wy] = along(q); wk.setAttribute('cx', wx); wk.setAttribute('cy', wy); wk.style.opacity = t > 2.2 && t < 3.15 ? 1 : 0;
      const pp = ebk(win(t, 2.95, 3.3)); pin.style.opacity = clamp(pp * 2); pin.style.transform = `translateY(${(1 - clamp(pp)) * -14}px) scale(${0.8 + 0.2 * pp})`;
      const r = t > 3.3 ? ((t - 3.3) * 0.9) % 1 : 0; pr.style.opacity = t > 3.3 ? 1 - r : 0; pr.setAttribute('r', 1.5 + r * 4);
      hl.style.opacity = win(t, 3.1, 3.35) * (0.6 + 0.4 * Math.sin(t * 6));
      const cp = ebk(win(t, 3.2, 3.55)); co.style.opacity = clamp(cp * 2); co.style.transform = `scale(${0.4 + 0.6 * cp})`;
    };
  } };

  /* ===== H01 운동 인터벌 타이머 — 가짜 영상 위 원형 링(휴식 초록 → 운동 주황) ===== */
  P.H01 = { L: 6, init(st) {
    video(st, 2);
    const ov = h(`<div class="fill">
      <div class="rs" style="position:absolute;right:7cqw;top:3.4cqw;display:flex;gap:.9cqw;align-items:center"></div>
      <div class="rg" style="position:absolute;right:7cqw;top:9cqw;width:30cqw;height:30cqw">
        <svg viewBox="0 0 100 100" style="position:absolute;inset:0;width:100%;height:100%"><circle cx="50" cy="50" r="48" fill="rgba(8,10,18,.78)"/>
          <circle cx="50" cy="50" r="41" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="7"/>
          <circle class="pc" cx="50" cy="50" r="41" fill="none" stroke-width="7" stroke-linecap="round" pathLength="1" stroke-dasharray="1" transform="rotate(-90 50 50)"/></svg>
        <div class="center" style="gap:.2cqw;color:#fff"><div class="ph" style="font-size:3.4cqw;font-weight:900;letter-spacing:.1em"></div>
          <div class="tm" style="font-size:8.6cqw;font-weight:900;line-height:1.05;font-variant-numeric:tabular-nums"></div>
          <div class="rd" style="font-size:2.8cqw;font-weight:700;color:#cbd5e1;font-variant-numeric:tabular-nums"></div></div></div>
      <div class="mv" style="position:absolute;right:7cqw;top:41.5cqw;width:30cqw;display:flex;justify-content:center">
        <div style="display:flex;align-items:center;gap:1.2cqw;background:rgba(8,10,18,.8);border-radius:99px;padding:.9cqw 2.6cqw;white-space:nowrap"><i class="dt" style="width:1.8cqw;height:1.8cqw;border-radius:50%"></i><span class="nm" style="font-size:3.6cqw;font-weight:900;color:#fff"></span></div></div></div>`);
    st.append(ov);
    const rs = ov.querySelector('.rs'), segs = [...Array(5)].map(() => { const s = h(`<i style="width:4.6cqw;height:1.4cqw;border-radius:9px;background:rgba(255,255,255,.25)"></i>`); rs.append(s); return s; });
    const rg = ov.querySelector('.rg'), pc = ov.querySelector('.pc'), ph = ov.querySelector('.ph'), tm = ov.querySelector('.tm'), rd = ov.querySelector('.rd'), dt = ov.querySelector('.dt'), nm = ov.querySelector('.nm');
    const OR = '#ff8a1f', GR = '#22c55e';
    return (t) => {
      ov.style.opacity = eo(win(t, 0, 0.25)) * (1 - win(t, 5.72, 5.98));
      const work = t >= 2.0, c = work ? OR : GR;
      const frac = work ? 1 - win(t, 2.0, 5.6) : 1 - win(t, 0.1, 2.0), total = work ? 20 : 10, sec = Math.ceil(frac * total - 1e-6);
      pc.style.stroke = c; pc.style.strokeDashoffset = 1 - frac;
      ph.textContent = work ? '운동' : '휴식'; ph.style.color = c;
      tm.textContent = `0:${String(sec).padStart(2, '0')}`;
      tm.style.transform = `scale(${work && sec <= 3 && sec > 0 ? 1 + 0.08 * Math.max(0, Math.sin(((t - 2.0) / 3.6) * 20 * Math.PI)) : 1})`;
      rd.textContent = `라운드 ${work ? 2 : 1}/5`;
      const sw = win(t, 2.0, 2.35); rg.style.transform = `scale(${work ? 1 + 0.1 * (1 - ebk(sw)) * (sw < 1 ? 1 : 0) : 1})`;
      nm.textContent = work ? '스쿼트' : '다음 동작 · 스쿼트'; dt.style.background = c;
      segs.forEach((s, i) => { const done = i < 1, curr = i === 1 && work; s.style.background = done ? GR : curr ? OR : 'rgba(255,255,255,.25)'; s.style.boxShadow = curr ? `0 0 .8cqw ${OR}` : 'none'; });
    };
  } };

  /* ===== H02 레시피 단계 카드 🖼️ — 재료 체크 + 1·2·3 단계 카드(사진 + 시간 칩) ===== */
  P.H02 = { L: 7, init(st) {
    st.style.background = '#fbf6ee';
    const ING = ['두부 1모', '대파 1대', '간장 2큰술', '고춧가루 1큰술'];
    const STEP = [['두부 노릇하게 굽기', '5분', '50% 55%', 110], ['양념장 부어 끓이기', '3분', '35% 40%', 135], ['약불로 졸이기', '10분', '62% 50%', 160]];
    const all = h(`<div class="fill" style="color:${INK}">
      <div style="position:absolute;left:5cqw;top:3.4cqw;font-size:4.6cqw;font-weight:900">두부조림 만들기</div>
      <div style="position:absolute;right:5cqw;top:4.6cqw;font-size:2.6cqw;font-weight:700;color:#9a8f7c">레시피 · 예시</div>
      <div class="ig" style="position:absolute;left:5cqw;top:12.5cqw;width:34cqw;height:39.5cqw;background:#fff;border-radius:2cqw;box-shadow:0 .6cqw 2cqw rgba(80,50,10,.1);padding:2.4cqw 2.4cqw;box-sizing:border-box">
        <div style="font-size:3cqw;font-weight:900;color:${RED};margin-bottom:1.6cqw">재료 · 2인분</div></div>
      <div style="position:absolute;left:43cqw;top:13.5cqw;width:52cqw;height:38.5cqw;border-radius:2cqw;background:#efe6d6;transform:rotate(2.4deg)"></div>
      <div style="position:absolute;left:43cqw;top:13cqw;width:52cqw;height:38.5cqw;border-radius:2cqw;background:#f5eee2;transform:rotate(-1.4deg)"></div></div>`);
    st.append(all); const ig = all.querySelector('.ig');
    const rows = ING.map((s) => { const r = h(`<div style="display:flex;align-items:center;gap:1.6cqw;height:7.4cqw;border-top:.25cqw dashed #eadfcc">
      <div class="bx" style="position:relative;width:3.2cqw;height:3.2cqw;border:.4cqw solid #c9bda8;border-radius:.7cqw;box-sizing:border-box;flex:none">
        <svg class="ck" viewBox="0 0 10 10" style="position:absolute;inset:-.4cqw;width:3.2cqw;height:3.2cqw"><rect width="10" height="10" rx="2.2" fill="${RED}"/><path d="M2.6 5.2l1.7 1.7 3.2-3.6" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
      <div class="tx" style="font-size:3cqw;font-weight:800;white-space:nowrap">${s}</div></div>`); ig.append(r); return r; });
    const cards = STEP.map(([s, m], i) => { const c = h(`<div style="position:absolute;left:43cqw;top:13cqw;width:52cqw;height:38.5cqw;border-radius:2cqw;background:#fff;overflow:hidden;box-shadow:0 1cqw 3cqw rgba(80,50,10,.18)">
      <div class="im" style="position:absolute;left:0;right:0;top:0;height:24cqw;background-size:cover"></div>
      <div style="position:absolute;left:2.4cqw;top:2cqw;width:6cqw;height:6cqw;border-radius:50%;background:${RED};color:#fff;display:flex;align-items:center;justify-content:center;font-size:3.6cqw;font-weight:900;box-shadow:0 .4cqw 1cqw rgba(0,0,0,.25)">${i + 1}</div>
      <div class="tc" style="position:absolute;right:2.4cqw;top:18.8cqw;background:${YEL};color:${INK};font-size:3cqw;font-weight:900;padding:.6cqw 1.8cqw;border-radius:99px;white-space:nowrap;box-shadow:0 .4cqw 1cqw rgba(0,0,0,.2)">⏱ ${m}</div>
      <div style="position:absolute;left:3cqw;right:3cqw;top:27cqw;font-size:3.6cqw;font-weight:900;white-space:nowrap">${s}</div>
      <div style="position:absolute;left:3cqw;top:33.4cqw;display:flex;gap:1cqw">${[0, 1, 2].map((k) => `<i style="width:${k === i ? 4 : 1.6}cqw;height:1.6cqw;border-radius:9px;background:${k === i ? RED : '#e2d9c8'}"></i>`).join('')}</div></div>`); all.append(c); return c; });
    const set = () => cards.forEach((c, i) => { const im = c.querySelector('.im'); im.style.backgroundImage = `url("${imgURL(2)}")`; im.style.backgroundPosition = STEP[i][2]; im.style.backgroundSize = `${STEP[i][3]}% auto`; }); set(); onImg(set);
    const S = [0.4, 1.9, 3.4];
    return (t) => {
      rows.forEach((r, i) => { const a = 0.3 + i * 0.4, p = ebk(win(t, a, a + 0.25)); const ck = r.querySelector('.ck'); ck.style.transform = `scale(${p})`; ck.style.opacity = clamp(p * 2); r.querySelector('.tx').style.color = t > a ? INK : '#9a8f7c'; });
      cards.forEach((c, i) => {
        const pin = eo(win(t, S[i], S[i] + 0.4)), pout = i < 2 ? eio(win(t, S[i + 1], S[i + 1] + 0.4)) : 0;
        c.style.display = t < S[i] || pout >= 1 ? 'none' : 'block'; c.style.opacity = clamp(pin * 1.5) * (1 - pout);
        c.style.transform = `translateX(${(1 - pin) * 26 - pout * 18}cqw) rotate(${(1 - pin) * 7 - pout * 5}deg)`;
        c.style.zIndex = String(10 + i);
        c.querySelector('.tc').style.transform = `scale(${ebk(win(t, S[i] + 0.35, S[i] + 0.6))})`;
      });
      all.style.opacity = 1 - win(t, 6.5, 6.95);
    };
  } };

  /* ===== H03 적금·복리 성장 그래프 — 넣은 돈 막대 + 이자 포함 곡선 + 합계(예시 계산) ===== */
  P.H03 = { L: 6, init(st) {
    st.style.background = '#f5f7fb';
    const MON = 10, R_ = 0.03 / 12, YRS = 10;              // 예시: 매달 10만 원 · 연 3% · 10년(월복리, 세전)
    const tot = (m) => (m <= 0 ? 0 : (MON * (Math.pow(1 + R_, m) - 1)) / R_);
    const x0 = 22, x1 = 152, yb = 78, yt = 26, VMAX = 1400, sy = (v) => yb - (v / VMAX) * (yb - yt), sx = (m) => x0 + (m / (YRS * 12)) * (x1 - x0);
    const NM = YRS * 12;
    let d = ''; for (let m = 0; m <= NM; m++) d += (m ? 'L' : 'M') + sx(m).toFixed(2) + ' ' + sy(tot(m)).toFixed(2);
    const area = d + `L${sx(NM)} ${sy(MON * NM)}L${x0} ${yb}Z`;     // 곡선과 «넣은 돈» 직선 사이 = 이자
    const fmt = (v) => Math.round(v).toLocaleString('ko-KR');
    const T10 = tot(NM), P10 = MON * NM;
    const svg = h(`<svg viewBox="0 0 160 90" class="fill" style="font-family:Pretendard,'Apple SD Gothic Neo',sans-serif">
      <defs><clipPath id="cH03"><rect class="cr" x="0" y="0" width="0" height="90"/></clipPath></defs>
      ${[500, 1000].map((v) => `<line x1="${x0}" x2="${x1}" y1="${sy(v)}" y2="${sy(v)}" stroke="#dde3ee" stroke-width=".5"/><text x="${x0 - 2}" y="${sy(v) + 1.5}" text-anchor="end" font-size="4.2" font-weight="700" fill="#8792a8">${fmt(v)}만</text>`).join('')}
      <line x1="${x0}" x2="${x1}" y1="${yb}" y2="${yb}" stroke="#b8c2d4" stroke-width=".6"/>
      ${[...Array(YRS)].map((_, i) => `<rect class="bar" x="${x0 + i * 13 + 2.5}" y="${sy(MON * 12 * (i + 1))}" width="8" height="${yb - sy(MON * 12 * (i + 1))}" rx="1" fill="#93c5fd" style="transform-origin:0 ${yb}px"/>
        <text x="${x0 + i * 13 + 6.5}" y="84.4" text-anchor="middle" font-size="4.2" font-weight="700" fill="#64708a">${i + 1}년</text>`).join('')}
      <g clip-path="url(#cH03)"><path d="${area}" fill="rgba(245,158,11,.22)"/>
        <line x1="${x0}" y1="${yb}" x2="${sx(NM)}" y2="${sy(MON * NM)}" stroke="#3b82f6" stroke-width=".8" stroke-dasharray="1.6 1.2"/></g>
      <path class="cv" d="${d}" fill="none" stroke="${RED}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1"/>
      <circle class="hd" r="2" fill="${RED}" stroke="#fff" stroke-width=".8"/></svg>`);
    const hud = h(`<div class="fill" style="color:${INK}">
      <div style="position:absolute;left:5cqw;top:3.2cqw;font-size:3.4cqw;font-weight:900">매달 10만 원 · 연 3% · 10년</div>
      <div style="position:absolute;left:5cqw;top:8.4cqw;display:flex;gap:2.2cqw;font-size:2.7cqw;font-weight:700;color:#64708a;white-space:nowrap">
        <span><i style="display:inline-block;width:2cqw;height:2cqw;border-radius:.4cqw;background:#93c5fd;vertical-align:-.3cqw;margin-right:.6cqw"></i>넣은 돈</span>
        <span><i style="display:inline-block;width:2cqw;height:2cqw;border-radius:.4cqw;background:rgba(245,158,11,.35);vertical-align:-.3cqw;margin-right:.6cqw"></i>이자</span>
        <span><i style="display:inline-block;width:3cqw;height:.6cqw;border-radius:9px;background:${RED};vertical-align:.4cqw;margin-right:.6cqw"></i>합계</span><span style="color:#9aa4b8">예시 계산 · 세전</span></div>
      <div style="position:absolute;right:5cqw;top:2.6cqw;text-align:right">
        <div style="font-size:2.7cqw;font-weight:800;color:#64708a">합계</div>
        <div class="tv" style="font-size:6.2cqw;font-weight:900;color:${RED};line-height:1.05;font-variant-numeric:tabular-nums;white-space:nowrap"></div></div>
      <div class="ch" style="position:absolute;left:15cqw;top:16.4cqw;font-size:2.8cqw;font-weight:800;background:#fff;border:.25cqw solid #e2e8f0;border-radius:1.2cqw;padding:.7cqw 1.8cqw;white-space:nowrap;box-shadow:0 .4cqw 1.2cqw rgba(15,23,42,.08);transform-origin:0 50%">
        <span style="color:#2563eb">넣은 돈 ${fmt(P10)}만</span> <span style="color:#94a3b8">+</span> <span style="color:#d97706">이자 ${fmt(T10 - P10)}만</span></div></div>`);
    st.append(svg, hud);
    const bars = [...svg.querySelectorAll('.bar')], cv = svg.querySelector('.cv'), hd = svg.querySelector('.hd'), cr = svg.querySelector('.cr'), tv = hud.querySelector('.tv'), ch = hud.querySelector('.ch');
    return (t) => {
      const p = win(t, 0.4, 3.3), m = p * NM, out = 1 - win(t, 5.5, 5.95);
      bars.forEach((b, i) => { const g = eo(win(m / 12, i, i + 1)); b.style.transform = `scaleY(${g})`; });
      cv.style.strokeDashoffset = 1 - p; hd.setAttribute('cx', sx(m)); hd.setAttribute('cy', sy(tot(m))); hd.style.opacity = t > 0.3 ? 1 : 0;
      cr.setAttribute('width', sx(m));
      tv.textContent = `${fmt(tot(m))}만 원`;
      const cp = ebk(win(t, 3.3, 3.6)); ch.style.opacity = clamp(cp * 2); ch.style.transform = `scale(${0.6 + 0.4 * cp})`;
      svg.style.opacity = hud.style.opacity = out;
    };
  } };
}
