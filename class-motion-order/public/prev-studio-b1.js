// © BUYLIFE (buylife.xyz). 바이브코딩 모션그래픽 바이블 — 1안 「타임라인 모션 스튜디오」 1차 배치 38종
// 사진(I01~I10) + 자막(T03,B01,B02,B03,B07,T20) + 설명(T10,T11,T12,T13,T14,T17,T19)
// + 데이터(T06,T07,T08,T09,B10) + 전환(B09,B12,B13,B14,B15,B16) + 대표 교정(T16,M01,E01,F01)
export function register(P, H) {
  const { h, eo, ebk, win, clamp, typed } = H;

  function addTl(st, label, color) {
    const bar = h(`<div style="position:absolute;left:0;right:0;bottom:0;height:13%;background:rgba(15,23,42,.9);border-top:1px solid rgba(148,163,184,.25);display:flex;align-items:center;gap:6px;padding:0 10px;z-index:9">
      <span style="font-size:2.3cqw;font-weight:900;color:${color};white-space:nowrap">${label}</span>
      <div style="flex:1;height:4px;background:rgba(255,255,255,.16);border-radius:99px;overflow:hidden">
        <div class="tl-f" style="height:100%;width:0%;background:${color};border-radius:99px"></div>
      </div>
      <span class="tl-s" style="font-size:2.1cqw;font-weight:800;color:#CBD5E1;font-variant-numeric:tabular-nums">0.0s</span>
    </div>`);
    st.append(bar);
    const f = bar.querySelector('.tl-f'), s = bar.querySelector('.tl-s');
    return (t, L) => { f.style.width = `${clamp(t / L) * 100}%`; s.textContent = `${t.toFixed(1)}s`; };
  }

  // ==================== 사진 10종 (I01~I10) ====================
  // I01: 켄 번스 줌 배경 (자체 ph_salad.svg 천천히 확대+이동)
  P.I01 = { L: 5, init(st) {
    st.innerHTML = '';
    const im = h(`<img src="./frames/ph_salad.svg" alt="매장 사진" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform-origin:35% 45%"/>`);
    st.append(im);
    const tl = addTl(st, 'KEN BURNS', '#34D399');
    return (t) => { const p = eo(win(t, 0, 4.5)); im.style.transform = `scale(${1 + p * 0.22}) translate(${-p * 5}%,${-p * 3}%)`; tl(t, 5); };
  }};

  // I02: 사진 배경 + 제목 (사진 어두워지며 흐림 + 가운데 제목 올라옴)
  P.I02 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const im = h(`<img src="./frames/bg_hall.svg" alt="행사장" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"/>`);
    const ov = h(`<div class="fill" style="background:#0F172A;opacity:0"></div>`);
    const tx = h(`<div style="position:absolute;inset:0 0 13% 0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
      <div style="font-size:6.2cqw;font-weight:900;color:#FFFFFF">2026 가을 특강</div>
      <div style="font-size:2.9cqw;font-weight:700;color:#A78BFA;margin-top:4px">현장 사례로 배우는 업무 자동화</div>
    </div>`);
    st.append(im, ov, tx);
    const tl = addTl(st, 'PHOTO TITLE', '#A78BFA');
    return (t) => {
      const b = eo(win(t, 0.2, 1.4));
      im.style.filter = `blur(${(b * 4).toFixed(1)}px)`;
      ov.style.opacity = String(b * 0.55);
      const u = eo(win(t, 0.7, 1.6));
      tx.style.opacity = String(u); tx.style.transform = `translateY(${(1 - u) * 18}px)`;
      tl(t, 4.5);
    };
  }};

  // I03: 폴라로이드 떨어뜨리기 (3장 흰 테두리 사진이 기울어져 쌓임)
  P.I03 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1E293B"></div>`);
    const photos = [
      ['./frames/ph_bag.svg', '봄 워크숍', -10, 20, 14],
      ['./frames/ph_ceramic.svg', '공방 체험', 7, 38, 18],
      ['./frames/ph_salad.svg', '신메뉴 시식', -4, 52, 12],
    ];
    const els = photos.map(([src, cap, rot, lx, ty]) => {
      const el = h(`<div style="position:absolute;left:${lx}%;top:${ty}%;width:32%;background:#FFFFFF;padding:2% 2% 6%;border-radius:4px;box-shadow:0 8px 20px rgba(0,0,0,.45);transform:translateY(-140%) rotate(${rot}deg)">
        <img src="${src}" style="width:100%;aspect-ratio:4/3;object-fit:cover;display:block"/>
        <div style="font-size:2.4cqw;font-weight:800;color:#1E293B;text-align:center;margin-top:3px">${cap}</div>
      </div>`);
      bg.append(el); return { el, rot };
    });
    st.append(bg);
    const tl = addTl(st, 'POLAROID DROP', '#F59E0B');
    return (t) => {
      els.forEach(({ el, rot }, i) => {
        const p = ebk(win(t, 0.2 + i * 0.75, 0.85 + i * 0.75));
        el.style.transform = `translateY(${(1 - p) * -140}%) rotate(${rot}deg)`;
        el.style.opacity = String(clamp(p * 1.4));
      });
      tl(t, 4.5);
    };
  }};

  // I04: 사진 콜라주 그리드 (다른 크기 칸에 4장 차례로 톡톡 + 전체 확대)
  P.I04 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const g = h(`<div class="fill" style="background:#0F172A;padding:4% 4% 16%;display:grid;grid-template-columns:1.3fr 1fr;grid-template-rows:1fr 1fr;gap:6px">
      <div class="ci" style="grid-row:1/3;border-radius:8px;overflow:hidden"><img src="./frames/ph_ceramic.svg" style="width:100%;height:100%;object-fit:cover"/></div>
      <div class="ci" style="border-radius:8px;overflow:hidden"><img src="./frames/ph_bag.svg" style="width:100%;height:100%;object-fit:cover"/></div>
      <div class="ci" style="border-radius:8px;overflow:hidden"><img src="./frames/ph_salad.svg" style="width:100%;height:100%;object-fit:cover"/></div>
    </div>`);
    const cap = h(`<div style="position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);background:rgba(15,23,42,.86);border:1.5px solid #34D399;color:#FFFFFF;padding:4px 12px;border-radius:99px;font-size:3.2cqw;font-weight:900">우리 가게 대표 모음</div>`);
    st.append(g, cap);
    const cells = [...g.querySelectorAll('.ci')];
    const tl = addTl(st, 'BENTO COLLAGE', '#34D399');
    return (t) => {
      cells.forEach((c, i) => { const p = ebk(win(t, 0.1 + i * 0.4, 0.7 + i * 0.4)); c.style.transform = `scale(${p})`; c.style.opacity = String(clamp(p)); });
      const z = eo(win(t, 1.5, 4.2));
      g.style.transform = `scale(${1 + z * 0.06})`;
      cap.style.opacity = String(eo(win(t, 1.4, 2.0)));
      tl(t, 4.5);
    };
  }};

  // I05: 3D 사진 카드 기울이기 (둥근 카드가 공중에서 기울고 흰 빛줄기 스침)
  P.I05 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:12%;perspective:600px">
      <div class="tc" style="width:52%;aspect-ratio:4/3;border-radius:12px;overflow:hidden;border:2px solid #A78BFA;position:relative;box-shadow:0 16px 34px rgba(0,0,0,.55)">
        <img src="./frames/ph_box.svg" style="width:100%;height:100%;object-fit:cover"/>
        <div class="sh" style="position:absolute;inset:-20%;background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.55) 50%,transparent 60%)"></div>
      </div>
      <div style="font-size:2.9cqw;font-weight:900;color:#E2E8F0;margin-top:6px">신상품 패키지 출시</div>
    </div>`);
    st.append(bg);
    const tc = bg.querySelector('.tc'), sh = bg.querySelector('.sh');
    const tl = addTl(st, '3D TILT CARD', '#A78BFA');
    return (t) => {
      const ang = Math.sin(t * 1.6) * 18;
      const pit = Math.cos(t * 1.2) * 8;
      tc.style.transform = `rotateY(${ang.toFixed(1)}deg) rotateX(${pit.toFixed(1)}deg)`;
      sh.style.transform = `translateX(${((t / 4) * 220 - 110).toFixed(1)}%)`;
      tl(t, 4);
    };
  }};

  // I06: 3D 궤도 갤러리 (4장이 원 궤도로 돌며 앞 카드 확대)
  P.I06 = { L: 5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:radial-gradient(circle at 50% 45%,#1E1B4B,#0F172A)"></div>`);
    const srcs = ['./frames/ph_bag.svg', './frames/ph_ceramic.svg', './frames/ph_box.svg', './frames/ph_salad.svg'];
    const cards = srcs.map((s) => {
      const c = h(`<div style="position:absolute;left:50%;top:43%;width:28%;aspect-ratio:4/3;border-radius:8px;overflow:hidden;border:2px solid #38BDF8;box-shadow:0 10px 24px rgba(0,0,0,.5)"><img src="${s}" style="width:100%;height:100%;object-fit:cover"/></div>`);
      bg.append(c); return c;
    });
    st.append(bg);
    const tl = addTl(st, '3D ORBIT', '#38BDF8');
    return (t) => {
      cards.forEach((c, i) => {
        const a = (t / 5) * Math.PI * 2 + (i * Math.PI) / 2;
        const x = Math.sin(a) * 105;
        const z = Math.cos(a);
        const sc = 0.65 + (z + 1) * 0.28;
        c.style.transform = `translate(-50%,-50%) translateX(${x.toFixed(1)}%) scale(${sc.toFixed(2)})`;
        c.style.zIndex = String(Math.round((z + 1) * 10));
        c.style.opacity = String((0.45 + (z + 1) * 0.275).toFixed(2));
      });
      tl(t, 5);
    };
  }};

  // I07: 2.5D 패럴랙스 사진 (통과한 해안 등대 3층 깊이 유지!)
  P.I07 = { L: 5, init(st) {
    st.innerHTML = '';
    const wrap = h(`<div class="fill" style="background:linear-gradient(180deg,#0C4A6E 0%,#0369A1 48%,#0F172A 100%);overflow:hidden">
      <div class="ly-sky" style="position:absolute;inset:-8%;background:radial-gradient(circle at 72% 28%,rgba(253,224,71,.38),transparent 36%)"></div>
      <svg class="ly-sea" viewBox="0 0 320 180" preserveAspectRatio="none" style="position:absolute;inset:-6%;width:112%;height:112%">
        <path d="M0 104 Q80 96 160 104 T320 104 L320 180 L0 180 Z" fill="#0E7490" opacity="0.8"/>
        <path d="M0 122 Q90 114 180 124 T320 120 L320 180 L0 180 Z" fill="#155E75" opacity="0.9"/>
      </svg>
      <svg class="ly-fg" viewBox="0 0 320 180" style="position:absolute;inset:0;width:100%;height:100%">
        <polygon points="0,152 135,126 165,180 0,180" fill="#1E293B"/>
        <rect x="78" y="64" width="22" height="66" rx="3" fill="#F8FAFC"/>
        <rect x="78" y="84" width="22" height="12" fill="#EF4444"/><rect x="78" y="106" width="22" height="10" fill="#EF4444"/>
        <polygon points="74,64 104,64 89,48" fill="#EF4444"/>
        <polygon points="100,58 290,26 290,82" fill="rgba(254,240,138,.22)"/>
      </svg>
      <div style="position:absolute;top:8%;left:6%;background:rgba(15,23,42,.75);border:1px solid rgba(56,189,248,.4);border-radius:6px;padding:3px 8px;font-size:2.6cqw;font-weight:900;color:#E0F2FE">3층 깊이 분리 · 2.5D 줌</div>
    </div>`);
    st.append(wrap);
    const sky = wrap.querySelector('.ly-sky'), sea = wrap.querySelector('.ly-sea'), fg = wrap.querySelector('.ly-fg');
    const tl = addTl(st, '2.5D PARALLAX', '#38BDF8');
    return (t) => {
      const p = eo(win(t, 0, 4.2));
      sky.style.transform = `scale(${1 + p * 0.04})`;
      sea.style.transform = `scale(${1 + p * 0.1}) translateX(${-p * 4}%)`;
      fg.style.transform = `scale(${1 + p * 0.2}) translateX(${p * 3}%)`;
      tl(t, 5);
    };
  }};

  // I08: 휴대폰 화면 목업 (스마트폰 안 앱 화면 천천히 스크롤)
  P.I08 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(135deg,#0F172A,#312E81);display:flex;align-items:center;justify-content:center;padding-bottom:10%">
      <div style="width:30%;height:78%;background:#111827;border-radius:14px;padding:4px;border:2px solid #A78BFA;box-shadow:0 12px 26px rgba(0,0,0,.5)">
        <div style="width:100%;height:100%;background:#FFFFFF;border-radius:10px;overflow:hidden;position:relative">
          <div class="sc" style="padding:8px 6px;display:flex;flex-direction:column;gap:5px">
            <div style="background:#6D28D9;color:#fff;border-radius:6px;padding:6px;font-size:2.2cqw;font-weight:900">매장 예약 앱</div>
            <div style="background:#F1F5F9;border-radius:5px;padding:6px;font-size:2cqw;font-weight:800;color:#0F172A">1. 날짜 선택 · 10/24</div>
            <div style="background:#ECFDF5;border-radius:5px;padding:6px;font-size:2cqw;font-weight:800;color:#065F46">2. 오후 2시 (2자리)</div>
            <div style="background:#F1F5F9;border-radius:5px;padding:6px;font-size:2cqw;font-weight:800;color:#0F172A">3. 인원 · 2명</div>
            <div style="background:#10B981;color:#fff;border-radius:5px;padding:6px;font-size:2.1cqw;font-weight:900;text-align:center">예약 확정하기</div>
          </div>
        </div>
      </div>
    </div>`);
    st.append(bg);
    const sc = bg.querySelector('.sc');
    const tl = addTl(st, 'PHONE SCROLL', '#A78BFA');
    return (t) => { const p = eo(win(t, 0.3, 3.8)); sc.style.transform = `translateY(${-p * 36}%)`; tl(t, 4.5); };
  }};

  // I09: 글자 속 사진 (밝은 ph_salad.svg + 선명한 글자 윤곽선)
  P.I09 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const wrap = h(`<div class="fill" style="background:#0F172A">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <defs>
          <clipPath id="cp-i09"><text class="mt" x="160" y="106" text-anchor="middle" font-size="70" font-weight="900">SEOUL</text></clipPath>
        </defs>
        <image href="./frames/ph_salad.svg" width="320" height="180" preserveAspectRatio="xMidYMid slice" clip-path="url(#cp-i09)"/>
        <text class="ol" x="160" y="106" text-anchor="middle" font-size="70" font-weight="900" fill="none" stroke="#38BDF8" stroke-width="2">SEOUL</text>
        <image class="fullim" href="./frames/ph_salad.svg" width="320" height="180" preserveAspectRatio="xMidYMid slice" opacity="0"/>
      </svg>
    </div>`);
    st.append(wrap);
    const mt = wrap.querySelector('.mt'), ol = wrap.querySelector('.ol'), full = wrap.querySelector('.fullim');
    const tl = addTl(st, 'TEXT MASK', '#38BDF8');
    return (t) => {
      const p = eo(win(t, 0.4, 2.8));
      mt.setAttribute('font-size', String(70 + p * 180));
      ol.setAttribute('font-size', String(70 + p * 180));
      ol.setAttribute('opacity', String(1 - eo(win(t, 1.8, 2.6))));
      full.setAttribute('opacity', String(eo(win(t, 2.2, 3.2))));
      tl(t, 4.5);
    };
  }};

  // I10: 입자로 사진 등장 (흩어진 빛 알갱이들이 모여 사진이 선명해짐)
  P.I10 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0B1220">
      <img class="im" src="./frames/ph_fire.svg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0"/>
      <svg class="pts" viewBox="0 0 320 180" style="position:absolute;inset:0;width:100%;height:100%"></svg>
    </div>`);
    const ptsSvg = bg.querySelector('.pts');
    const dots = Array.from({ length: 36 }, (_, i) => {
      const gx = 70 + (i % 9) * 22, gy = 34 + Math.floor(i / 9) * 28;
      const sx = ((i * 73) % 300) + 10, sy = ((i * 41) % 150) + 10;
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('r', '4'); c.setAttribute('fill', i % 2 ? '#F97316' : '#FDE047');
      ptsSvg.append(c);
      return { c, gx, gy, sx, sy };
    });
    st.append(bg);
    const im = bg.querySelector('.im');
    const tl = addTl(st, 'PARTICLE PHOTO', '#F97316');
    return (t) => {
      const p = eo(win(t, 0.1, 2.2));
      dots.forEach(({ c, gx, gy, sx, sy }) => {
        c.setAttribute('cx', String(sx + (gx - sx) * p));
        c.setAttribute('cy', String(sy + (gy - sy) * p));
        c.setAttribute('opacity', String(1 - eo(win(t, 2.2, 3.0))));
      });
      im.style.opacity = String(eo(win(t, 2.0, 3.0)));
      tl(t, 4.5);
    };
  }};

  // ==================== 자막 6종 (T03, B01, B02, B03, B07, T20) ====================
  // T03: 키네틱 타이포 — 쇼츠 3초 훅 (큰 글자가 한 단어씩 쾅 박히고 배경색 전환!)
  P.T03 = { L: 3.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="display:flex;align-items:center;justify-content:center;padding-bottom:10%">
      <div class="kw" style="font-size:12cqw;font-weight:900;letter-spacing:-1px">지금</div>
    </div>`);
    st.append(bg);
    const kw = bg.querySelector('.kw');
    const beats = [
      ['지금', '#0F172A', '#34D399'],
      ['바로', '#4C1D95', '#FDE047'],
      ['자동화', '#0F5132', '#FFFFFF'],
      ['시작!', '#EA580C', '#FFFFFF'],
    ];
    const tl = addTl(st, 'KINETIC TYPO', '#FDE047');
    return (t) => {
      const idx = Math.min(3, Math.floor(t / 0.85));
      const local = (t % 0.85) / 0.85;
      const [word, bcol, tcol] = beats[idx];
      bg.style.background = bcol;
      kw.textContent = word;
      kw.style.color = tcol;
      const sc = 1.6 - 0.6 * eo(clamp(local * 3.5));
      const sh = local < 0.22 ? Math.sin(local * 90) * 5 : 0;
      kw.style.transform = `scale(${sc.toFixed(2)}) translateX(${sh.toFixed(1)}px)`;
      tl(t, 3.6);
    };
  }};

  // B01: 예능 효과 자막 (paint-order:stroke fill로 외곽선이 글자 안쪽을 덮지 않게!)
  P.B01 = { L: 3.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(135deg,#1E293B,#334155);display:flex;align-items:center;justify-content:center;padding-bottom:10%">
      <div class="sub" style="font-size:9.5cqw;font-weight:900;color:#FDE047;paint-order:stroke fill;-webkit-text-stroke:4px #111827;text-shadow:0 4px 0 #111827">진짜 대박!!</div>
    </div>`);
    st.append(bg);
    const sub = bg.querySelector('.sub');
    const tl = addTl(st, 'VARIETY CAPTION', '#FDE047');
    return (t) => {
      const pop = ebk(win(t, 0.1, 0.65));
      const wig = t > 0.65 && t < 2.4 ? Math.sin((t - 0.65) * 26) * 4 : 0;
      sub.style.transform = `scale(${pop.toFixed(2)}) rotate(${wig.toFixed(1)}deg)`;
      tl(t, 3.5);
    };
  }};

  // B02: 속마음 자막 (괄호·말줄임표로 흐릿하게 떠오름)
  P.B02 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(135deg,#1E1B4B,#0F172A);display:flex;align-items:center;justify-content:center;padding-bottom:10%">
      <div class="in" style="font-size:5.2cqw;font-weight:700;color:#CBD5E1;font-style:italic">( 사실 저도 처음엔 몰랐어요… )</div>
    </div>`);
    st.append(bg);
    const el = bg.querySelector('.in');
    const tl = addTl(st, 'INNER THOUGHT', '#CBD5E1');
    return (t) => {
      const p = eo(win(t, 0.3, 1.4));
      el.style.opacity = String((p * 0.85).toFixed(2));
      el.style.transform = `translateY(${(1 - p) * 14}px)`;
      tl(t, 4);
    };
  }};

  // B03: 효과 도장 (「정답!」 도장이 쾅 찍히고 화면 살짝 흔들림)
  P.B03 = { L: 3.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:flex;align-items:center;justify-content:center;padding-bottom:10%">
      <div class="stp" style="border:4px solid #EF4444;color:#EF4444;padding:6px 18px;border-radius:10px;font-size:9cqw;font-weight:900;background:rgba(239,68,68,.12)">정답!</div>
    </div>`);
    st.append(bg);
    const stp = bg.querySelector('.stp');
    const tl = addTl(st, 'STAMP IMPACT', '#EF4444');
    return (t) => {
      const p = eo(win(t, 0.3, 0.65));
      const sc = 2.6 - 1.6 * p;
      const sh = t > 0.65 && t < 0.95 ? Math.sin(t * 95) * 4 : 0;
      stp.style.opacity = String(clamp(p * 2));
      stp.style.transform = `rotate(-8deg) scale(${sc.toFixed(2)})`;
      bg.style.transform = `translate(${sh.toFixed(1)}px,${(sh * 0.6).toFixed(1)}px)`;
      tl(t, 3.5);
    };
  }};

  // B07: 뉴스 속보 띠 + 흐르는 자막
  P.B07 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1E293B">
      <div style="position:absolute;left:0;right:0;bottom:22%;background:#0F172A;border-top:3px solid #EF4444;padding:6px 12px;display:flex;align-items:center;gap:8px">
        <span style="background:#EF4444;color:#fff;font-size:2.8cqw;font-weight:900;padding:2px 7px;border-radius:4px">속보</span>
        <span style="color:#FFFFFF;font-size:3.5cqw;font-weight:900">AI 업무자동화 도입 기업 2배 증가</span>
      </div>
      <div style="position:absolute;left:0;right:0;bottom:13%;height:9%;background:#111827;overflow:hidden;display:flex;align-items:center">
        <div class="tk" style="white-space:nowrap;font-size:2.4cqw;color:#CBD5E1;font-weight:700">· 매일 30분 반복 엑셀 자동 정리 · 회의록 할 일 자동 추출 · 견적서 1분 완성 ·</div>
      </div>
    </div>`);
    st.append(bg);
    const tk = bg.querySelector('.tk');
    const tl = addTl(st, 'NEWS TICKER', '#EF4444');
    return (t) => { tk.style.transform = `translateX(${(30 - (t / 4.5) * 95).toFixed(1)}%)`; tl(t, 4.5); };
  }};

  // T20: 인용문 카드 + 필름 그레인
  P.T20 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#18181B;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8% 10% 16%;text-align:center">
      <div class="q" style="font-size:4.6cqw;font-weight:800;color:#FEF3C7;line-height:1.45"></div>
      <div style="font-size:2.6cqw;color:#A1A1AA;margin-top:8px">— 실무 자동화 노트</div>
    </div>`);
    st.append(bg);
    const q = bg.querySelector('.q');
    const txt = '“반복되는 일은 기계에게, 판단은 사람에게.”';
    const tl = addTl(st, 'QUOTE + GRAIN', '#FDE68A');
    return (t) => { q.textContent = typed(txt, win(t, 0.2, 2.8)); tl(t, 4.5); };
  }};

  // ==================== 설명·교육 7종 (T10, T11, T12, T13, T14, T17, T19) ====================
  P.T10 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:flex;align-items:center;justify-content:center;gap:6px;padding:0 6% 10%">
      <div class="bx" style="background:#1E293B;border:1.5px solid #38BDF8;color:#E0F2FE;padding:7px 10px;border-radius:8px;font-size:3cqw;font-weight:900">1. 접수</div>
      <span class="ar" style="color:#38BDF8;font-weight:900;font-size:4cqw">→</span>
      <div class="bx" style="background:#1E293B;border:1.5px solid #A78BFA;color:#EDE9FE;padding:7px 10px;border-radius:8px;font-size:3cqw;font-weight:900">2. 자동 분류</div>
      <span class="ar" style="color:#34D399;font-weight:900;font-size:4cqw">→</span>
      <div class="bx" style="background:#064E3B;border:1.5px solid #34D399;color:#ECFDF5;padding:7px 10px;border-radius:8px;font-size:3cqw;font-weight:900">3. 알림 발송</div>
    </div>`);
    st.append(bg);
    const bxs = [...bg.querySelectorAll('.bx')], ars = [...bg.querySelectorAll('.ar')];
    const tl = addTl(st, 'FLOW DIAGRAM', '#38BDF8');
    return (t) => {
      bxs.forEach((b, i) => { const p = ebk(win(t, 0.1 + i * 0.7, 0.65 + i * 0.7)); b.style.transform = `scale(${p})`; b.style.opacity = String(clamp(p)); });
      ars.forEach((a, i) => { a.style.opacity = String(eo(win(t, 0.55 + i * 0.7, 0.9 + i * 0.7))); });
      tl(t, 4.5);
    };
  }};

  P.T11 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;padding:7% 7% 16%;display:flex;flex-direction:column;gap:8px;justify-content:center">
      <div class="u" style="align-self:flex-end;background:#6D28D9;color:#fff;padding:6px 11px;border-radius:10px 10px 2px 10px;font-size:3cqw;font-weight:800"></div>
      <div class="a" style="align-self:flex-start;background:#1E293B;border:1px solid #334155;color:#E2E8F0;padding:7px 11px;border-radius:10px 10px 10px 2px;font-size:2.9cqw;font-weight:700"></div>
    </div>`);
    st.append(bg);
    const u = bg.querySelector('.u'), a = bg.querySelector('.a');
    const tl = addTl(st, 'AI CHAT UI', '#A78BFA');
    return (t) => {
      u.textContent = typed('매출 표에서 상위 3곳만 뽑아 줘', win(t, 0.1, 1.0));
      a.textContent = typed('완료했습니다! 한빛·바른·소담 3곳이 전체의 78%입니다.', win(t, 1.2, 2.7));
      a.style.opacity = t > 1.15 ? '1' : '0';
      tl(t, 4.5);
    };
  }};

  P.T12 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#090D16;padding:7% 7% 16%;font-family:monospace;font-size:2.8cqw;color:#34D399;line-height:1.6">
      <div class="l1"></div><div class="l2" style="color:#94A3B8"></div><div class="l3" style="color:#38BDF8"></div>
    </div>`);
    st.append(bg);
    const [l1, l2, l3] = ['.l1', '.l2', '.l3'].map((s) => bg.querySelector(s));
    const tl = addTl(st, 'TERMINAL RUN', '#34D399');
    return (t) => {
      l1.textContent = typed('$ node report-auto.mjs --month=12', win(t, 0.1, 1.4));
      l2.textContent = t > 1.7 ? '✓ 124건 매출 합산 완료 (0.3s)' : '';
      l3.textContent = t > 2.4 ? '✓ 보고서 PDF 저장됨 → /out/12월.pdf' : '';
      tl(t, 4.5);
    };
  }};

  P.T13 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <polygon points="160,38 272,88 160,138 48,88" fill="#1E293B" stroke="#6366F1" stroke-width="2"/>
        <rect x="86" y="68" width="44" height="28" rx="5" fill="#312E81" stroke="#A78BFA"/>
        <text x="108" y="86" text-anchor="middle" fill="#E0E7FF" font-size="8.5" font-weight="900">주문</text>
        <rect x="190" y="68" width="44" height="28" rx="5" fill="#064E3B" stroke="#34D399"/>
        <text x="212" y="86" text-anchor="middle" fill="#ECFDF5" font-size="8.5" font-weight="900">완성</text>
        <circle class="ball" cx="108" cy="82" r="7" fill="#FDE047"/>
      </svg>
    </div>`);
    st.append(bg);
    const ball = bg.querySelector('.ball');
    const tl = addTl(st, '3D DIORAMA', '#FDE047');
    return (t) => {
      const p = eo(win(t, 0.3, 3.6));
      ball.setAttribute('cx', String(108 + p * 104));
      ball.setAttribute('cy', String(82 - Math.sin(p * Math.PI) * 28));
      tl(t, 4.5);
    };
  }};

  P.T14 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1E1B4B;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:12%;gap:6px">
      <div style="font-size:3.5cqw;font-weight:900;color:#FFFFFF">Q. AI 도구로 코딩 없이 앱을 만들 수 있다?</div>
      <div style="display:flex;align-items:center;gap:14px">
        <span class="tm" style="font-size:7cqw;font-weight:900;color:#38BDF8">3</span>
        <span class="ok" style="font-size:7cqw;font-weight:900;color:#34D399;border:3px solid #34D399;padding:2px 12px;border-radius:10px;opacity:0">정답 O</span>
      </div>
    </div>`);
    st.append(bg);
    const tm = bg.querySelector('.tm'), ok = bg.querySelector('.ok');
    const tl = addTl(st, 'OX QUIZ TIMER', '#34D399');
    return (t) => {
      const left = Math.max(0, 3 - Math.floor(t * 1.1));
      tm.textContent = left > 0 ? String(left) : '0';
      const show = ebk(win(t, 2.7, 3.2));
      ok.style.opacity = String(clamp(show)); ok.style.transform = `scale(${show})`;
      tl(t, 4.5);
    };
  }};

  P.T17 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:flex;align-items:center;justify-content:center;padding:0 10% 10%">
      <div class="pop" style="background:#1E293B;border:1.5px solid #38BDF8;border-radius:12px;padding:10px 14px;width:100%">
        <div style="font-size:3.4cqw;font-weight:900;color:#38BDF8">💡 용어: 파레토 법칙 (ABC)</div>
        <div style="font-size:2.7cqw;color:#E2E8F0;margin-top:4px">상위 20% 핵심 거래처가 전체 매출의 80%를 만드는 원리예요.</div>
      </div>
    </div>`);
    st.append(bg);
    const pop = bg.querySelector('.pop');
    const tl = addTl(st, 'TERM POPUP', '#38BDF8');
    return (t) => { const p = ebk(win(t, 0.2, 0.85)); pop.style.transform = `scale(${p})`; pop.style.opacity = String(clamp(p)); tl(t, 4); };
  }};

  P.T19 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1E293B;overflow:hidden">
      <div class="ui" style="position:absolute;inset:8% 8% 18%;background:#F8FAFC;border-radius:8px;padding:10px;transform-origin:78% 34%">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:2.8cqw;font-weight:900;color:#0F172A">주문 관리 화면</span>
          <span style="background:#EA580C;color:#fff;padding:3px 8px;border-radius:6px;font-size:2.5cqw;font-weight:900;box-shadow:0 0 0 4px rgba(234,88,12,.35)">여기를 클릭!</span>
        </div>
      </div>
    </div>`);
    st.append(bg);
    const ui = bg.querySelector('.ui');
    const tl = addTl(st, 'ZOOM SPOTLIGHT', '#EA580C');
    return (t) => { const p = eo(win(t, 0.4, 2.2)); ui.style.transform = `scale(${1 + p * 0.45})`; tl(t, 4.5); };
  }};

  // ==================== 데이터 5종 (T06, T07, T08, T09, B10) ====================
  P.T06 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(180deg,#090D16,#1E1B4B);display:flex;align-items:flex-end;justify-content:center;gap:10px;padding:0 12% 18%">
      ${[['서울', 78, '#38BDF8'], ['부산', 54, '#A78BFA'], ['대구', 42, '#34D399'], ['대전', 64, '#F59E0B']].map(([n, ht, c]) =>
        `<div style="flex:1;display:flex;flex-direction:column;align-items:center;height:100%;justify-content:flex-end">
          <div class="bd" data-h="${ht}" style="width:100%;height:0%;background:${c};border-radius:4px 4px 0 0;box-shadow:0 0 14px ${c}66"></div>
          <span style="font-size:2.4cqw;font-weight:800;color:#CBD5E1;margin-top:4px">${n}</span>
        </div>`
      ).join('')}
    </div>`);
    st.append(bg);
    const bds = [...bg.querySelectorAll('.bd')];
    const tl = addTl(st, '3D DATA CITY', '#38BDF8');
    return (t) => { bds.forEach((b, i) => { b.style.height = `${Number(b.dataset.h) * eo(win(t, 0.1 + i * 0.3, 1.1 + i * 0.3))}%`; }); tl(t, 4.5); };
  }};

  // T07: 지도 핀 드롭 (실제 지도 핀 떨어짐 + 물결 퍼짐!)
  P.T07 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <g stroke="#1E293B" stroke-width="8"><line x1="0" y1="60" x2="320" y2="60"/><line x1="0" y1="115" x2="320" y2="115"/><line x1="95" y1="0" x2="95" y2="180"/><line x1="215" y1="0" x2="215" y2="180"/></g>
        <g class="p1"><circle class="r" cx="95" cy="115" r="4" fill="none" stroke="#38BDF8" stroke-width="2"/><circle cx="95" cy="115" r="7" fill="#38BDF8"/><text x="95" y="134" text-anchor="middle" fill="#E0F2FE" font-size="9" font-weight="800">강남점</text></g>
        <g class="p2"><circle class="r" cx="215" cy="60" r="4" fill="none" stroke="#10B981" stroke-width="2"/><circle cx="215" cy="60" r="7" fill="#10B981"/><text x="215" y="45" text-anchor="middle" fill="#D1FAE5" font-size="9" font-weight="800">성수 본점</text></g>
      </svg>
    </div>`);
    st.append(bg);
    const p1 = bg.querySelector('.p1'), p2 = bg.querySelector('.p2');
    const r1 = p1.querySelector('.r'), r2 = p2.querySelector('.r');
    const tl = addTl(st, 'MAP PIN DROP', '#10B981');
    return (t) => {
      const a = ebk(win(t, 0.2, 0.9)), b = ebk(win(t, 1.1, 1.8));
      p1.setAttribute('opacity', String(clamp(a))); p2.setAttribute('opacity', String(clamp(b)));
      r1.setAttribute('r', String(7 + eo(win(t, 0.6, 1.8)) * 18));
      r2.setAttribute('r', String(7 + eo(win(t, 1.5, 2.7)) * 18));
      tl(t, 4.5);
    };
  }};

  P.T08 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;padding:8% 8% 18%;display:flex;flex-direction:column;justify-content:center;gap:8px">
      <div style="display:flex;align-items:center;gap:6px"><span style="width:22%;font-size:2.6cqw;font-weight:800;color:#E2E8F0">한빛푸드</span><div class="br1" style="height:14px;background:#34D399;border-radius:4px"></div></div>
      <div style="display:flex;align-items:center;gap:6px"><span style="width:22%;font-size:2.6cqw;font-weight:800;color:#E2E8F0">바른식자재</span><div class="br2" style="height:14px;background:#38BDF8;border-radius:4px"></div></div>
      <div style="display:flex;align-items:center;gap:6px"><span style="width:22%;font-size:2.6cqw;font-weight:800;color:#E2E8F0">소담마트</span><div class="br3" style="height:14px;background:#A78BFA;border-radius:4px"></div></div>
    </div>`);
    st.append(bg);
    const [b1, b2, b3] = ['.br1', '.br2', '.br3'].map((s) => bg.querySelector(s));
    const tl = addTl(st, 'BAR CHART RACE', '#34D399');
    return (t) => {
      const p = eo(win(t, 0.1, 3.6));
      b1.style.width = `${(18 + 56 * p).toFixed(1)}%`;
      b2.style.width = `${(26 + 38 * p).toFixed(1)}%`;
      b3.style.width = `${(12 + 30 * p).toFixed(1)}%`;
      tl(t, 4.5);
    };
  }};

  P.T09 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A">
      <div style="position:absolute;inset:0;background:#334155;display:flex;align-items:center;justify-content:flex-start;padding-left:10%;font-size:4.2cqw;font-weight:900;color:#CBD5E1">적용 전 · 수작업</div>
      <div class="af" style="position:absolute;inset:0;background:#065F46;display:flex;align-items:center;justify-content:flex-end;padding-right:10%;font-size:4.2cqw;font-weight:900;color:#ECFDF5">적용 후 · 자동화</div>
      <div class="ln" style="position:absolute;top:0;bottom:13%;width:3px;background:#FDE047;left:50%"></div>
    </div>`);
    st.append(bg);
    const af = bg.querySelector('.af'), ln = bg.querySelector('.ln');
    const tl = addTl(st, 'BEFORE / AFTER', '#FDE047');
    return (t) => {
      const x = 20 + (Math.sin(t * 1.4) * 0.5 + 0.5) * 60;
      af.style.clipPath = `inset(0 0 0 ${x.toFixed(1)}%)`;
      ln.style.left = `${x.toFixed(1)}%`;
      tl(t, 4.5);
    };
  }};

  P.B10 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;padding:8% 8% 16%;display:flex;flex-direction:column;justify-content:center;gap:8px">
      <div style="font-size:3cqw;font-weight:900;color:#FFFFFF">여러분의 선택은?</div>
      <div style="background:#1E293B;border-radius:6px;overflow:hidden;height:20px;position:relative"><div class="v1" style="height:100%;background:#10B981"></div><span style="position:absolute;left:8px;top:2px;font-size:2.4cqw;font-weight:900;color:#fff">A. 바로 자동화 74%</span></div>
      <div style="background:#1E293B;border-radius:6px;overflow:hidden;height:20px;position:relative"><div class="v2" style="height:100%;background:#6366F1"></div><span style="position:absolute;left:8px;top:2px;font-size:2.4cqw;font-weight:900;color:#fff">B. 엑셀 유지 26%</span></div>
    </div>`);
    st.append(bg);
    const v1 = bg.querySelector('.v1'), v2 = bg.querySelector('.v2');
    const tl = addTl(st, 'POLL GRAPH', '#10B981');
    return (t) => { const p = eo(win(t, 0.2, 2.0)); v1.style.width = `${74 * p}%`; v2.style.width = `${26 * p}%`; tl(t, 4); };
  }};

  // ==================== 장면 전환 6종 (B09, B12, B13, B14, B15, B16) ====================
  P.B09 = { L: 3.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;overflow:hidden">
      <div class="sl" style="position:absolute;inset:-20%;background:linear-gradient(120deg,#EF4444 48%,#111827 52%);transform:translateX(-110%)"></div>
      <div class="tx" style="position:absolute;inset:0 0 13% 0;display:flex;align-items:center;justify-content:center;font-size:5.5cqw;font-weight:900;color:#FFFFFF;opacity:0">PART 2 · 실전 활용</div>
    </div>`);
    st.append(bg);
    const sl = bg.querySelector('.sl'), tx = bg.querySelector('.tx');
    const tl = addTl(st, 'CORNER WIPE', '#EF4444');
    return (t) => {
      const p = eo(win(t, 0.1, 1.4));
      sl.style.transform = `translateX(${(-110 + p * 110).toFixed(1)}%)`;
      tx.style.opacity = String(eo(win(t, 1.0, 1.7)));
      tl(t, 3.5);
    };
  }};

  P.B12 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:flex;align-items:center;justify-content:center;padding-bottom:10%;perspective:560px">
      <div class="cb" style="width:62%;height:62%;position:relative;transform-style:preserve-3d">
        <div style="position:absolute;inset:0;border-radius:10px;background:linear-gradient(135deg,#6D28D9,#4C1D95);display:flex;align-items:center;justify-content:center;font-size:5cqw;font-weight:900;color:#FFFFFF;backface-visibility:hidden">장면 1</div>
        <div style="position:absolute;inset:0;border-radius:10px;background:linear-gradient(135deg,#0EA5E9,#0F766E);display:flex;align-items:center;justify-content:center;font-size:5cqw;font-weight:900;color:#FFFFFF;backface-visibility:hidden;transform:rotateY(180deg)">장면 2</div>
      </div>
    </div>`);
    st.append(bg);
    const cb = bg.querySelector('.cb');
    const tl = addTl(st, '3D CUBE TURN', '#0EA5E9');
    return (t) => { const p = eo(win(t, 0.3, 2.5)); cb.style.transform = `rotateY(${(p * 180).toFixed(1)}deg)`; tl(t, 4); };
  }};

  P.B13 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F8FAFC;overflow:hidden">
      <div class="ink" style="position:absolute;left:50%;top:45%;width:20px;height:20px;border-radius:42% 58% 48% 52%;background:#111827;transform:translate(-50%,-50%) scale(0)"></div>
      <div class="tx" style="position:absolute;inset:0 0 13% 0;display:flex;align-items:center;justify-content:center;font-size:4.5cqw;font-weight:900;color:#FFFFFF;opacity:0">다음 챕터로 전환</div>
    </div>`);
    st.append(bg);
    const ink = bg.querySelector('.ink'), tx = bg.querySelector('.tx');
    const tl = addTl(st, 'INK BLEED', '#CBD5E1');
    return (t) => {
      const p = eo(win(t, 0.2, 2.2));
      ink.style.transform = `translate(-50%,-50%) scale(${(p * 22).toFixed(2)})`;
      tx.style.opacity = String(eo(win(t, 1.5, 2.3)));
      tl(t, 4);
    };
  }};

  P.B14 = { L: 3.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A">
      <div class="fl" style="position:absolute;inset:0;background:radial-gradient(circle at 30% 40%,rgba(249,115,22,.9),rgba(236,72,153,.7),transparent 70%);opacity:0"></div>
      <div style="position:absolute;inset:0 0 13% 0;display:flex;align-items:center;justify-content:center;font-size:4.5cqw;font-weight:900;color:#FFFFFF">필름 빛 샘 전환</div>
    </div>`);
    st.append(bg);
    const fl = bg.querySelector('.fl');
    const tl = addTl(st, 'LIGHT LEAK', '#F97316');
    return (t) => { fl.style.opacity = String(Math.sin(clamp(t / 3.5) * Math.PI).toFixed(2)); tl(t, 3.5); };
  }};

  P.B15 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4% 4% 16%">
      <div class="p1" style="background:#1E40AF;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:3.5cqw;font-weight:900;color:#fff">화면 1</div>
      <div class="p2" style="background:#0F766E;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:3.5cqw;font-weight:900;color:#fff">화면 2</div>
    </div>`);
    st.append(bg);
    const p1 = bg.querySelector('.p1'), p2 = bg.querySelector('.p2');
    const tl = addTl(st, 'SPLIT SCREEN', '#38BDF8');
    return (t) => {
      const a = eo(win(t, 0.1, 1.0)), b = eo(win(t, 0.5, 1.4));
      p1.style.transform = `translateX(${(1 - a) * -100}%)`;
      p2.style.transform = `translateX(${(1 - b) * 100}%)`;
      tl(t, 4);
    };
  }};

  P.B16 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#090D16;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:10%;background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.04) 0 2px,transparent 2px 5px)">
      <div class="rw" style="font-size:6.5cqw;font-weight:900;color:#38BDF8;text-shadow:-2px 0 #EF4444,2px 0 #10B981">◀◀ 10분 전</div>
      <div style="font-size:2.6cqw;color:#94A3B8;margin-top:4px;font-family:monospace">REW 00:09:42</div>
    </div>`);
    st.append(bg);
    const rw = bg.querySelector('.rw');
    const tl = addTl(st, 'VHS REWIND', '#38BDF8');
    return (t) => { rw.style.transform = `translateX(${(Math.sin(t * 40) * 2.5).toFixed(1)}px)`; tl(t, 4); };
  }};

  // ==================== 대표 교정 4종 (T16, M01, E01, F01) ====================
  // T16: 방송형 이름 자막 (김서연 대표 에메랄드 이름 띠!)
  P.T16 = { L: 4, init(st) {
    st.innerHTML = '';
    const wrap = h(`<div class="fill" style="background:linear-gradient(135deg,#1E1B4B,#0F172A)">
      <div style="position:absolute;right:10%;bottom:13%;width:32%;height:74%;border-radius:48% 48% 8px 8px;background:linear-gradient(180deg,#334155,#1E293B);opacity:.65"></div>
      <div style="position:absolute;left:7%;bottom:21%;display:flex;align-items:stretch;overflow:hidden">
        <div class="lt-bar" style="width:5px;background:#10B981;border-radius:3px;transform-origin:bottom"></div>
        <div class="lt-txt" style="background:rgba(15,23,42,.92);border:1px solid rgba(16,185,129,.45);border-left:0;border-radius:0 10px 10px 0;padding:7px 14px">
          <div style="font-size:4.2cqw;font-weight:900;color:#FFFFFF;line-height:1.2">김서연 대표</div>
          <div style="font-size:2.7cqw;font-weight:700;color:#6EE7B7;margin-top:2px">바이라이프 디자인 연구소</div>
        </div>
      </div>
    </div>`);
    st.append(wrap);
    const bar = wrap.querySelector('.lt-bar'), txt = wrap.querySelector('.lt-txt');
    const tl = addTl(st, 'LOWER THIRD', '#10B981');
    return (t) => {
      const b = eo(win(t, 0.1, 0.6)), tx = eo(win(t, 0.45, 1.15)), out = win(t, 3.2, 3.8);
      bar.style.transform = `scaleY(${b * (1 - out)})`;
      txt.style.transform = `translateX(${(1 - tx) * -105}%)`;
      txt.style.opacity = String(clamp(tx) * (1 - out));
      tl(t, 4);
    };
  }};

  // M01: 도시 소개 3D 비행 (입체 도시 위 곡선 비행 + 명소 이름표!)
  P.M01 = { L: 5, init(st) {
    st.innerHTML = '';
    const wrap = h(`<div class="fill" style="background:linear-gradient(180deg,#090D16,#1E1B4B);overflow:hidden">
      <svg class="city" viewBox="0 0 360 200" style="position:absolute;inset:-8%;width:116%;height:116%">
        <polygon points="180,52 340,124 180,196 20,124" fill="#1E293B" stroke="#334155"/>
        <!-- 입체 빌딩들 -->
        <polygon points="106,118 130,106 130,58 106,70" fill="#3B82F6"/><polygon points="130,106 154,118 154,70 130,58" fill="#1D4ED8"/>
        <polygon points="172,132 198,120 198,44 172,56" fill="#8B5CF6"/><polygon points="198,120 224,132 224,56 198,44" fill="#6D28D9"/>
        <polygon points="240,118 262,108 262,74 240,84" fill="#10B981"/><polygon points="262,108 284,118 284,84 262,74" fill="#047857"/>
        <!-- 비행 곡선 -->
        <path d="M52 138 Q165 56 294 94" fill="none" stroke="#FDE047" stroke-width="2.5" stroke-dasharray="6 4"/>
        <g class="tag1" opacity="0"><rect x="76" y="34" width="76" height="18" rx="5" fill="#0EA5E9"/><text x="114" y="46" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="900">성수 스튜디오</text></g>
        <g class="tag2" opacity="0"><rect x="166" y="20" width="66" height="18" rx="5" fill="#A78BFA"/><text x="199" y="32" text-anchor="middle" fill="#0F172A" font-size="8.5" font-weight="900">서울숲 공원</text></g>
        <g class="tag3" opacity="0"><rect x="234" y="50" width="62" height="18" rx="5" fill="#34D399"/><text x="265" y="62" text-anchor="middle" fill="#052E16" font-size="8.5" font-weight="900">한강 전망</text></g>
      </svg>
    </div>`);
    st.append(wrap);
    const city = wrap.querySelector('.city');
    const [t1, t2, t3] = ['.tag1', '.tag2', '.tag3'].map((s) => wrap.querySelector(s));
    const tl = addTl(st, '3D CITY FLYOVER', '#38BDF8');
    return (t) => {
      const p = eo(win(t, 0, 4.4));
      city.style.transform = `scale(${(1 + p * 0.16).toFixed(2)}) translate(${(-p * 6).toFixed(1)}%,${(p * 3).toFixed(1)}%)`;
      t1.setAttribute('opacity', String(eo(win(t, 0.5, 1.1))));
      t2.setAttribute('opacity', String(eo(win(t, 1.5, 2.1))));
      t3.setAttribute('opacity', String(eo(win(t, 2.5, 3.1))));
      tl(t, 5);
    };
  }};

  // E01: D-day 카운트다운 (D-7 → D-3 → D-1 → D-DAY! + 폭죽 축하 효과!)
  P.E01 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const wrap = h(`<div class="fill" style="background:linear-gradient(135deg,#312E81,#1E1B4B 60%,#0F172A);display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:12%;gap:4px">
      <span style="font-size:2.5cqw;font-weight:900;color:#A78BFA;background:rgba(167,139,250,.18);padding:2px 9px;border-radius:99px">가을 AI 실무 컨퍼런스</span>
      <div class="dd" style="font-size:12cqw;font-weight:900;color:#34D399;line-height:1">D-7</div>
      <div class="cf" style="font-size:4.2cqw;opacity:0">🎉 오늘 행사 시작! 🎊</div>
    </div>`);
    st.append(wrap);
    const dd = wrap.querySelector('.dd'), cf = wrap.querySelector('.cf');
    const stages = ['D-7', 'D-3', 'D-1', 'D-DAY!'];
    const tl = addTl(st, 'D-DAY COUNT', '#F59E0B');
    return (t) => {
      const idx = t < 0.9 ? 0 : t < 1.8 ? 1 : t < 2.6 ? 2 : 3;
      dd.textContent = stages[idx];
      dd.style.color = idx === 3 ? '#FDE047' : '#34D399';
      const pop = idx === 3 ? ebk(win(t, 2.6, 3.1)) : 1;
      dd.style.transform = `scale(${pop.toFixed(2)})`;
      cf.style.opacity = String(eo(win(t, 2.7, 3.2)));
      tl(t, 4.5);
    };
  }};

  // F01: 사진 크게 + 아래 설명 띠 (사진이 화면 전체를 채우고 아래 띠가 올라옴!)
  P.F01 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const wrap = h(`<div class="fill" style="overflow:hidden;background:#0F172A">
      <img src="./frames/ph_ceramic.svg" alt="백자 화병" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"/>
      <div class="band" style="position:absolute;left:0;right:0;bottom:13%;background:rgba(15,23,42,.9);border-top:3px solid #34D399;padding:7px 14px;display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-size:3.6cqw;font-weight:900;color:#FFFFFF">핸드메이드 백자 화병</div>
          <div style="font-size:2.4cqw;color:#A7F3D0;font-weight:700">1,250도 가마 소성 · 오늘의 공방 추천</div>
        </div>
        <span style="background:#34D399;color:#052E16;font-size:2.4cqw;font-weight:900;padding:3px 8px;border-radius:6px">F01</span>
      </div>
    </div>`);
    st.append(wrap);
    const band = wrap.querySelector('.band');
    const tl = addTl(st, 'FULL PHOTO + BAND', '#34D399');
    return (t) => {
      const p = eo(win(t, 0.25, 1.0));
      band.style.transform = `translateY(${(1 - p) * 110}%)`;
      tl(t, 4.5);
    };
  }};
}
