// © BUYLIFE (buylife.xyz). 바이브코딩 모션그래픽 바이블 — 2차 배치 33종(지도 10 + 가게 9 + 행사 6 + 공지 8) 개별 그래픽·움직임
// 규칙: 공용 반복 금지, 글자를 가려도 물건·움직임이 보이게, 장면별 다양한 배경, 카드번호/영어 이름표 제거, .fill position:relative 금지
export function register(P, H) {
  const { h, eo, ebk, win, clamp } = H;
  const prog = (st, col) => {
    const b = h(`<div style="position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(0,0,0,.18);z-index:9"><div class="pf" style="height:100%;width:0%;background:${col}"></div></div>`);
    st.append(b); const f = b.querySelector('.pf');
    return (t, L) => { f.style.width = `${clamp(t / L) * 100}%`; };
  };

  // ==================== 지도 10종 (M02~M11) ====================
  // M02: 우리 지역으로 확대 + 빨간 손그림 동그라미
  P.M02 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#E6F0EC;overflow:hidden">
      <svg class="mp" viewBox="0 0 320 180" style="width:100%;height:100%;transform-origin:56% 52%">
        <path d="M0 120 Q100 95 200 112 T320 96 L320 140 Q210 155 110 135 T0 155 Z" fill="#93C5FD"/>
        <g stroke="#CBD5E1" stroke-width="5"><line x1="40" y1="0" x2="90" y2="180"/><line x1="175" y1="0" x2="185" y2="180"/><line x1="0" y1="62" x2="320" y2="70"/></g>
        <rect x="112" y="34" width="44" height="24" rx="4" fill="#D1FAE5"/><rect x="200" y="32" width="52" height="28" rx="4" fill="#D1FAE5"/>
        <ellipse class="rc" cx="180" cy="92" rx="36" ry="26" fill="none" stroke="#EF4444" stroke-width="4" stroke-dasharray="220" stroke-dashoffset="220"/>
        <g class="lb" opacity="0"><rect x="148" y="42" width="64" height="20" rx="10" fill="#EF4444"/><text x="180" y="55" text-anchor="middle" fill="#fff" font-size="10" font-weight="900">성수동</text></g>
      </svg></div>`);
    st.append(bg); const mp = bg.querySelector('.mp'), rc = bg.querySelector('.rc'), lb = bg.querySelector('.lb'); const pr = prog(st, '#EF4444');
    return (t) => {
      const z = eo(win(t, 0.1, 1.8)); mp.style.transform = `scale(${(1 + z * 0.55).toFixed(2)})`;
      rc.setAttribute('stroke-dashoffset', String(220 * (1 - eo(win(t, 1.4, 2.5)))));
      lb.setAttribute('opacity', String(eo(win(t, 2.1, 2.7)))); pr(t, 4.5);
    };
  }};

  // M03: 찾아오는 길 경로 그리기 (역 → 도로 따라 선 그려짐 + 도보 5분)
  P.M03 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F1F5F9">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <g stroke="#FFFFFF" stroke-width="14"><line x1="0" y1="130" x2="320" y2="130"/><line x1="150" y1="20" x2="150" y2="160"/><line x1="150" y1="54" x2="290" y2="54"/></g>
        <path class="rt" d="M54 130 L150 130 L150 54 L248 54" fill="none" stroke="#2563EB" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="300" stroke-dashoffset="300"/>
        <rect x="26" y="116" width="54" height="26" rx="13" fill="#0F766E"/><text x="53" y="133" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="900">2호선 역</text>
        <circle class="dst" cx="248" cy="54" r="12" fill="#EF4444" stroke="#fff" stroke-width="3"/>
        <g class="wk" opacity="0"><rect x="166" y="70" width="66" height="22" rx="11" fill="#1E293B"/><text x="199" y="84.5" text-anchor="middle" fill="#FDE047" font-size="9.5" font-weight="900">도보 5분</text></g>
      </svg></div>`);
    st.append(bg); const rt = bg.querySelector('.rt'), wk = bg.querySelector('.wk'); const pr = prog(st, '#2563EB');
    return (t) => {
      rt.setAttribute('stroke-dashoffset', String(300 * (1 - eo(win(t, 0.2, 2.4)))));
      wk.setAttribute('opacity', String(eo(win(t, 2.2, 2.8)))); pr(t, 4.5);
    };
  }};

  // M04: 명소 핀 투어 + 사진 카드 3곳 순차 팝업
  P.M04 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#ECFDF5">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <path d="M40 140 Q140 80 280 120" fill="none" stroke="#A7F3D0" stroke-width="18"/>
        <circle cx="72" cy="118" r="8" fill="#059669"/><circle cx="164" cy="82" r="8" fill="#059669"/><circle cx="250" cy="112" r="8" fill="#059669"/>
      </svg>
      <div class="c1" style="position:absolute;left:6%;top:14%;width:27%;background:#fff;border:1.5px solid #10B981;border-radius:8px;padding:3px;opacity:0"><img src="./frames/ph_ceramic.svg" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:5px"/><div style="font-size:2.3cqw;font-weight:900;color:#065F46;text-align:center">도예 공방</div></div>
      <div class="c2" style="position:absolute;left:36.5%;top:8%;width:27%;background:#fff;border:1.5px solid #10B981;border-radius:8px;padding:3px;opacity:0"><img src="./frames/ph_salad.svg" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:5px"/><div style="font-size:2.3cqw;font-weight:900;color:#065F46;text-align:center">브런치 카페</div></div>
      <div class="c3" style="position:absolute;right:6%;top:14%;width:27%;background:#fff;border:1.5px solid #10B981;border-radius:8px;padding:3px;opacity:0"><img src="./frames/ph_bag.svg" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:5px"/><div style="font-size:2.3cqw;font-weight:900;color:#065F46;text-align:center">편집숍</div></div>
    </div>`);
    st.append(bg); const cs = ['.c1', '.c2', '.c3'].map((s) => bg.querySelector(s)); const pr = prog(st, '#10B981');
    return (t) => {
      cs.forEach((c, i) => { const p = ebk(win(t, 0.2 + i * 1.0, 0.9 + i * 1.0)); c.style.opacity = String(clamp(p)); c.style.transform = `translateY(${((1 - p) * 18).toFixed(1)}px)`; });
      pr(t, 4.8);
    };
  }};

  // M05: 노선도식 코스 안내 (지하철 노선 + 열차 점 이동)
  P.M05 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFFFFF">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <path d="M36 90 L284 90" stroke="#E2E8F0" stroke-width="10" stroke-linecap="round"/>
        <path class="ln" d="M36 90 L284 90" stroke="#10B981" stroke-width="10" stroke-linecap="round" stroke-dasharray="250" stroke-dashoffset="250"/>
        ${[[54, '1코스 숲길'], [160, '2코스 전망대'], [266, '3코스 카페']].map(([x, n]) =>
          `<circle cx="${x}" cy="90" r="11" fill="#FFFFFF" stroke="#059669" stroke-width="4"/><text x="${x}" y="122" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="900">${n}</text>`
        ).join('')}
        <circle class="tr" cx="36" cy="90" r="7" fill="#EA580C"/>
      </svg></div>`);
    st.append(bg); const ln = bg.querySelector('.ln'), tr = bg.querySelector('.tr'); const pr = prog(st, '#10B981');
    return (t) => { const p = eo(win(t, 0.2, 3.6)); ln.setAttribute('stroke-dashoffset', String(250 * (1 - p))); tr.setAttribute('cx', String(36 + p * 248)); pr(t, 4.5); };
  }};

  // M06: 층별 안내 3D (건물 3개 층판이 위아래로 벌어지고 2층 강조 빛)
  P.M06 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <g class="f1"><polygon points="160,118 242,144 160,170 78,144" fill="#334155" stroke="#94A3B8" stroke-width="1.5"/><text x="256" y="147" fill="#94A3B8" font-size="10" font-weight="900">1F 로비</text></g>
        <g class="f2"><polygon points="160,82 242,108 160,134 78,108" fill="#0EA5E9" stroke="#7DD3FC" stroke-width="2"/><text x="256" y="111" fill="#38BDF8" font-size="10.5" font-weight="900">2F 스튜디오</text></g>
        <g class="f3"><polygon points="160,46 242,72 160,98 78,72" fill="#334155" stroke="#94A3B8" stroke-width="1.5"/><text x="256" y="75" fill="#94A3B8" font-size="10" font-weight="900">3F 라운지</text></g>
      </svg></div>`);
    st.append(bg); const [f1, f2, f3] = ['.f1', '.f2', '.f3'].map((s) => bg.querySelector(s)); const pr = prog(st, '#38BDF8');
    return (t) => {
      const p = eo(win(t, 0.2, 1.8));
      f1.setAttribute('transform', `translate(0,${(p * 8).toFixed(1)})`);
      f3.setAttribute('transform', `translate(0,${(-p * 16).toFixed(1)})`);
      f2.setAttribute('opacity', String(0.75 + Math.sin(t * 5) * 0.25)); pr(t, 4.5);
    };
  }};

  // M07: 3D 지형 둘레길·등산 코스 (산 봉우리 + 능선 등산 경로)
  P.M07 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(180deg,#0C4A6E,#064E3B)">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <polygon points="0,180 95,66 190,180" fill="#15803D"/><polygon points="110,180 225,44 320,180" fill="#166534"/>
        <path class="tr" d="M28 164 Q95 72 162 126 T225 48" fill="none" stroke="#FDE047" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="280" stroke-dashoffset="280"/>
        <circle cx="225" cy="48" r="6" fill="#EF4444"/><text x="225" y="34" text-anchor="middle" fill="#FEF08A" font-size="10" font-weight="900">정상 420m</text>
      </svg></div>`);
    st.append(bg); const tr = bg.querySelector('.tr'); const pr = prog(st, '#FDE047');
    return (t) => { tr.setAttribute('stroke-dashoffset', String(280 * (1 - eo(win(t, 0.2, 3.2))))); pr(t, 4.5); };
  }};

  // M08: 날씨 안내 카드 (맑은 하늘 + 해·구름 + 기온 상승 + 사흘 예보)
  P.M08 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(180deg,#0284C7,#38BDF8);padding:8% 8% 12%;display:flex;flex-direction:column;justify-content:space-between;color:#FFFFFF">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div><div style="font-size:3.2cqw;font-weight:800">서울 성수동</div><div class="dg" style="font-size:10.5cqw;font-weight:900;line-height:1">0°</div></div>
        <svg viewBox="0 0 90 70" style="width:28%"><circle class="sn" cx="54" cy="28" r="18" fill="#FDE047"/><path d="M18 56 H64 A12 12 0 0 0 64 34 A16 16 0 0 0 34 30 A12 12 0 0 0 18 56 Z" fill="#FFFFFF"/></svg>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">
        <div class="d1" style="background:rgba(255,255,255,.22);border-radius:8px;padding:4px;text-align:center;font-size:2.5cqw;font-weight:900">내일 ☀️ 23°</div>
        <div class="d2" style="background:rgba(255,255,255,.22);border-radius:8px;padding:4px;text-align:center;font-size:2.5cqw;font-weight:900">모레 ⛅ 21°</div>
        <div class="d3" style="background:rgba(255,255,255,.22);border-radius:8px;padding:4px;text-align:center;font-size:2.5cqw;font-weight:900">글피 ☀️ 24°</div>
      </div>
    </div>`);
    st.append(bg); const dg = bg.querySelector('.dg'), ds = ['.d1', '.d2', '.d3'].map((s) => bg.querySelector(s)); const pr = prog(st, '#FDE047');
    return (t) => {
      dg.textContent = `${Math.round(22 * eo(win(t, 0.1, 1.6)))}°`;
      ds.forEach((d, i) => { d.style.opacity = String(eo(win(t, 1.0 + i * 0.4, 1.6 + i * 0.4))); }); pr(t, 4.5);
    };
  }};

  // M09: 우리 지역 한눈에 카드 (4칸 그리드: 인구·특산물·명소·축제)
  P.M09 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FAF8F4;padding:6% 7% 10%;display:flex;flex-direction:column;gap:6px">
      <div style="font-size:4.4cqw;font-weight:900;color:#0F5132">강릉시 한눈에 보기</div>
      <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:6px">
        ${[['👥 인구', '21만 명'], ['☕ 특산물', '커피·순두부'], ['🏖️ 명소', '경포대 해변'], ['🎉 축제', '단오제·커피축제']].map(([k, v]) =>
          `<div class="it" style="background:#FFFFFF;border:1.5px solid #D1DBD5;border-radius:8px;padding:6px 8px;display:flex;flex-direction:column;justify-content:center"><span style="font-size:2.3cqw;color:#52605A;font-weight:800">${k}</span><b style="font-size:3.1cqw;color:#111827">${v}</b></div>`
        ).join('')}
      </div></div>`);
    st.append(bg); const its = [...bg.querySelectorAll('.it')]; const pr = prog(st, '#0F5132');
    return (t) => { its.forEach((el, i) => { const p = ebk(win(t, 0.2 + i * 0.45, 0.8 + i * 0.45)); el.style.transform = `scale(${p})`; el.style.opacity = String(clamp(p)); }); pr(t, 4.5); };
  }};

  // M10: 산지에서 식탁까지 (밭 → 트럭 이동 → 식탁 음식)
  P.M10 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#ECFDF5">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <path d="M40 120 Q160 66 280 120" fill="none" stroke="#94A3B8" stroke-width="10" stroke-dasharray="10 6"/>
        <text x="44" y="102" text-anchor="middle" font-size="24">🌾</text><text x="44" y="144" text-anchor="middle" fill="#065F46" font-size="9.5" font-weight="900">산지 농장</text>
        <text x="276" y="102" text-anchor="middle" font-size="24">🍽️</text><text x="276" y="144" text-anchor="middle" fill="#065F46" font-size="9.5" font-weight="900">오늘 식탁</text>
        <text class="tk" x="50" y="118" text-anchor="middle" font-size="26">🚚</text>
      </svg></div>`);
    st.append(bg); const tk = bg.querySelector('.tk'); const pr = prog(st, '#059669');
    return (t) => { const p = eo(win(t, 0.2, 3.4)); tk.setAttribute('x', String(50 + p * 210)); tk.setAttribute('y', String(118 - Math.sin(p * Math.PI) * 32)); pr(t, 4.5); };
  }};

  // M11: 역세권 거리 링 (가운데 핀에서 5분·10분·15분 동심원 퍼짐)
  P.M11 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#EFF6FF">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <circle class="r3" cx="160" cy="90" r="0" fill="#DBEAFE" stroke="#60A5FA" stroke-width="2" stroke-dasharray="4 3"/>
        <circle class="r2" cx="160" cy="90" r="0" fill="#BFDBFE" stroke="#3B82F6" stroke-width="2"/>
        <circle class="r1" cx="160" cy="90" r="0" fill="#93C5FD" stroke="#1D4ED8" stroke-width="2"/>
        <circle cx="160" cy="90" r="8" fill="#EF4444"/>
        <rect x="136" y="48" width="48" height="16" rx="8" fill="#FFFFFF"/><text x="160" y="59.5" text-anchor="middle" fill="#1E3A8A" font-size="8.5" font-weight="900">5분 역</text>
        <rect x="206" y="81" width="56" height="16" rx="8" fill="#FFFFFF"/><text x="234" y="92.5" text-anchor="middle" fill="#1E40AF" font-size="8.5" font-weight="900">10분 학교</text>
        <rect x="232" y="122" width="58" height="16" rx="8" fill="#FFFFFF"/><text x="261" y="133.5" text-anchor="middle" fill="#2563EB" font-size="8.5" font-weight="900">15분 공원</text>
      </svg></div>`);
    st.append(bg); const [r1, r2, r3] = ['.r1', '.r2', '.r3'].map((s) => bg.querySelector(s)); const pr = prog(st, '#2563EB');
    return (t) => {
      r1.setAttribute('r', String(30 * eo(win(t, 0.1, 1.0))));
      r2.setAttribute('r', String(56 * eo(win(t, 0.7, 1.7))));
      r3.setAttribute('r', String(80 * eo(win(t, 1.3, 2.4)))); pr(t, 4.5);
    };
  }};

  // ==================== 가게 9종 (S01~S09) ====================
  // S01: 메뉴판 보드 (어두운 칠판에 메뉴 4줄 + 추천 별표)
  P.S01 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1C2526;border:6px solid #78350F;padding:6% 8% 10%;display:flex;flex-direction:column;justify-content:center;gap:6px">
      <div style="font-size:3.6cqw;font-weight:900;color:#FDE68A;border-bottom:1.5px dashed #52525B;padding-bottom:3px">오늘의 카페 메뉴</div>
      ${[['아메리카노', '4,500원', 0], ['★ 바닐라빈 라떼', '5,800원', 1], ['수제 딸기 케이크', '6,500원', 0], ['말차 크림 라떼', '6,000원', 0]].map(([n, p, hot]) =>
        `<div class="mr" style="display:flex;justify-content:space-between;font-size:3cqw;font-weight:${hot ? '900' : '700'};color:${hot ? '#FDE047' : '#F4F4F5'}"><span>${n}</span><span>${p}</span></div>`
      ).join('')}
    </div>`);
    st.append(bg); const mrs = [...bg.querySelectorAll('.mr')]; const pr = prog(st, '#FDE047');
    return (t) => { mrs.forEach((m, i) => { const p = eo(win(t, 0.15 + i * 0.4, 0.7 + i * 0.4)); m.style.opacity = String(p); m.style.transform = `translateX(${((1 - p) * -18).toFixed(1)}px)`; }); pr(t, 4.5); };
  }};

  // S02: 영업시간·휴무 안내 (월~일 7요일 칸 + 오늘 요일 강조)
  P.S02 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FAF8F4;padding:7% 6% 10%;display:flex;flex-direction:column;justify-content:center;gap:8px">
      <div style="font-size:3.8cqw;font-weight:900;color:#111827;text-align:center">매장 영업시간 안내</div>
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">
        ${[['월', '휴무', 0], ['화', '10-21', 0], ['수', '10-21', 0], ['목', '10-21', 0], ['금', '10-22', 0], ['토', '10-22', 1], ['일', '11-20', 0]].map(([d, h0, td]) =>
          `<div class="dy" style="background:${td ? '#0F5132' : d === '월' ? '#FEE2E2' : '#FFFFFF'};color:${td ? '#FFFFFF' : d === '월' ? '#991B1B' : '#111827'};border:1.5px solid ${td ? '#0F5132' : '#D1DBD5'};border-radius:7px;padding:6px 2px;text-align:center"><div style="font-size:2.8cqw;font-weight:900">${d}</div><div style="font-size:1.9cqw;margin-top:2px;font-weight:700">${h0}</div></div>`
        ).join('')}
      </div>
      <div style="text-align:center;font-size:2.6cqw;font-weight:800;color:#0F5132">오늘(토) 밤 10시까지 열려 있어요</div>
    </div>`);
    st.append(bg); const dys = [...bg.querySelectorAll('.dy')]; const pr = prog(st, '#0F5132');
    return (t) => { dys.forEach((d, i) => { d.style.opacity = String(eo(win(t, 0.1 + i * 0.22, 0.5 + i * 0.22))); }); pr(t, 4.5); };
  }};

  // S03: 요금제 3단 비교 (3장 카드 + 가운데 추천 크게 강조)
  P.S03 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F8FAFC;display:grid;grid-template-columns:1fr 1.15fr 1fr;gap:6px;padding:8% 6% 12%;align-items:end">
      <div class="pl" style="background:#fff;border:1.5px solid #CBD5E1;border-radius:9px;padding:8px 6px;text-align:center"><div style="font-size:2.6cqw;font-weight:800;color:#475569">베이직</div><div style="font-size:3.6cqw;font-weight:900;color:#0F172A">1만원</div><div style="font-size:2.1cqw;color:#64748B;margin-top:4px">✓ 기본 기능</div></div>
      <div class="pl" style="background:#0F5132;border:2px solid #10B981;border-radius:10px;padding:11px 6px;text-align:center;color:#fff"><div style="font-size:2.1cqw;background:#FDE047;color:#111827;border-radius:99px;padding:1px 6px;display:inline-block;font-weight:900">추천</div><div style="font-size:2.9cqw;font-weight:900;margin-top:2px">스탠다드</div><div style="font-size:4.2cqw;font-weight:900">2만원</div><div style="font-size:2.1cqw;color:#A7F3D0;margin-top:4px">✓ 자동화 무제한</div></div>
      <div class="pl" style="background:#fff;border:1.5px solid #CBD5E1;border-radius:9px;padding:8px 6px;text-align:center"><div style="font-size:2.6cqw;font-weight:800;color:#475569">프로</div><div style="font-size:3.6cqw;font-weight:900;color:#0F172A">3만원</div><div style="font-size:2.1cqw;color:#64748B;margin-top:4px">✓ 팀 공유 포함</div></div>
    </div>`);
    st.append(bg); const pls = [...bg.querySelectorAll('.pl')]; const pr = prog(st, '#0F5132');
    return (t) => { pls.forEach((el, i) => { const p = ebk(win(t, 0.15 + i * 0.45, 0.8 + i * 0.45)); el.style.transform = `translateY(${((1 - p) * 28).toFixed(1)}px)`; el.style.opacity = String(clamp(p)); }); pr(t, 4.5); };
  }};

  // S04: 쿠폰·도장 적립 (점선 쿠폰 + 도장 5개 쾅쾅 찍힘!)
  P.S04 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFF7ED;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 8% 10%;gap:8px">
      <div style="width:100%;background:#FFFFFF;border:2px dashed #EA580C;border-radius:12px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center">
        <div><div style="font-size:2.4cqw;color:#EA580C;font-weight:900">단골 적립 쿠폰</div><div style="font-size:4cqw;font-weight:900;color:#111827">아메리카노 1잔 무료</div></div>
        <div style="display:flex;gap:4px">${[0, 1, 2, 3, 4].map(() => `<span class="stmp" style="width:22px;height:22px;border-radius:50%;border:2px solid #FDBA74;display:inline-flex;align-items:center;justify-content:center;font-size:2.6cqw;color:#EA580C;font-weight:900;opacity:.25">★</span>`).join('')}</div>
      </div>
    </div>`);
    st.append(bg); const stmps = [...bg.querySelectorAll('.stmp')]; const pr = prog(st, '#EA580C');
    return (t) => {
      stmps.forEach((s, i) => {
        const on = t > 0.3 + i * 0.55;
        s.style.opacity = on ? '1' : '0.25';
        s.style.background = on ? '#FEF3C7' : 'transparent';
        s.style.transform = `scale(${on ? ebk(win(t, 0.3 + i * 0.55, 0.65 + i * 0.55)) : 1})`;
      }); pr(t, 4.5);
    };
  }};

  // S05: 예약 3단계 안내 (1. 신청 → 2. 날짜 → 3. 확정 문자)
  P.S05 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F4F6F5;display:flex;align-items:center;justify-content:center;gap:6px;padding:0 6% 8%">
      ${[['1', '📱', 'QR 신청'], ['2', '📅', '날짜 고르기'], ['3', '💬', '확정 문자']].map(([n, ic, lb]) =>
        `<div class="st3" style="flex:1;background:#fff;border:1.5px solid #0F5132;border-radius:10px;padding:8px 4px;text-align:center"><div style="font-size:5.5cqw">${ic}</div><div style="font-size:2.7cqw;font-weight:900;color:#0F5132;margin-top:2px">${n}. ${lb}</div></div>`
      ).join('<span style="font-weight:900;color:#0F5132">→</span>')}
    </div>`);
    st.append(bg); const els = [...bg.querySelectorAll('.st3')]; const pr = prog(st, '#0F5132');
    return (t) => { els.forEach((el, i) => { const p = ebk(win(t, 0.2 + i * 0.7, 0.8 + i * 0.7)); el.style.transform = `scale(${p})`; el.style.opacity = String(clamp(p)); }); pr(t, 4.5); };
  }};

  // S06: 제품 특징 콜아웃 (가운데 제품 + 점과 지시선 3개 뻗어 나감)
  P.S06 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A">
      <img src="./frames/ph_bag.svg" style="position:absolute;left:28%;top:14%;width:44%;height:70%;object-fit:contain"/>
      <svg viewBox="0 0 320 180" style="position:absolute;inset:0;width:100%;height:100%">
        <g class="c1" opacity="0"><circle cx="145" cy="64" r="5" fill="#34D399"/><line x1="145" y1="64" x2="72" y2="42" stroke="#34D399" stroke-width="2"/><text x="68" y="45" text-anchor="end" fill="#ECFDF5" font-size="10" font-weight="900">생활 방수</text></g>
        <g class="c2" opacity="0"><circle cx="182" cy="96" r="5" fill="#38BDF8"/><line x1="182" y1="96" x2="252" y2="78" stroke="#38BDF8" stroke-width="2"/><text x="256" y="81" fill="#E0F2FE" font-size="10" font-weight="900">초경량 240g</text></g>
        <g class="c3" opacity="0"><circle cx="155" cy="126" r="5" fill="#FDE047"/><line x1="155" y1="126" x2="246" y2="140" stroke="#FDE047" stroke-width="2"/><text x="250" y="143" fill="#FEF08A" font-size="10" font-weight="900">넉넉한 수납</text></g>
      </svg></div>`);
    st.append(bg); const cs = ['.c1', '.c2', '.c3'].map((s) => bg.querySelector(s)); const pr = prog(st, '#34D399');
    return (t) => { cs.forEach((c, i) => { c.setAttribute('opacity', String(eo(win(t, 0.3 + i * 0.7, 0.9 + i * 0.7)))); }); pr(t, 4.5); };
  }};

  // S07: 매물 소개 카드 (왼쪽 따뜻한 거실 SVG + 오른쪽 면적·방·가격 정보)
  P.S07 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FAF8F4;display:grid;grid-template-columns:1.1fr 1fr;gap:8px;padding:7% 6% 10%;align-items:center">
      <div style="height:86%;border-radius:10px;overflow:hidden;border:1.5px solid #D1DBD5;background:#FFFDF9">
        <svg viewBox="0 0 160 120" style="width:100%;height:100%;display:block">
          <rect width="160" height="82" fill="#F1ECE2"/><rect y="82" width="160" height="38" fill="#D6C7B2"/>
          <rect x="18" y="14" width="66" height="44" rx="4" fill="#BAE6FD" stroke="#94A3B8" stroke-width="3"/>
          <line x1="51" y1="14" x2="51" y2="58" stroke="#94A3B8" stroke-width="2"/>
          <rect x="24" y="64" width="84" height="28" rx="7" fill="#0F766E"/><rect x="18" y="72" width="12" height="20" rx="4" fill="#115E59"/><rect x="102" y="72" width="12" height="20" rx="4" fill="#115E59"/>
          <rect x="122" y="48" width="24" height="44" rx="4" fill="#A16207"/>
          <circle cx="134" cy="36" r="10" fill="#FDE047"/>
        </svg>
      </div>
      <div class="info" style="display:flex;flex-direction:column;gap:5px">
        <span style="width:max-content;background:#E6F4EA;color:#0F5132;font-size:2.3cqw;font-weight:900;padding:2px 7px;border-radius:5px">성수동 역세권</span>
        <div style="font-size:4.2cqw;font-weight:900;color:#111827">전세 4억 2,000</div>
        <div style="font-size:2.6cqw;color:#52605A;font-weight:700">전용 59㎡ · 방 3 · 남향</div>
      </div></div>`);
    st.append(bg); const info = bg.querySelector('.info'); const pr = prog(st, '#0F5132');
    return (t) => { const p = eo(win(t, 0.2, 1.1)); info.style.transform = `translateX(${((1 - p) * 20).toFixed(1)}px)`; info.style.opacity = String(p); pr(t, 4.5); };
  }};

  // S08: 평면도 → 3D 집 세우기 (바닥 평면도 선 → 입체 벽이 쑥 올라옴!)
  P.S08 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <polygon points="160,72 260,116 160,160 60,116" fill="#1E293B" stroke="#38BDF8" stroke-width="2"/>
        <g class="walls" style="transform-origin:160px 116px">
          <polygon points="60,116 160,72 160,32 60,76" fill="#3B82F6" opacity=".75" stroke="#BAE6FD" stroke-width="1.5"/>
          <polygon points="260,116 160,72 160,32 260,76" fill="#1D4ED8" opacity=".85" stroke="#BAE6FD" stroke-width="1.5"/>
          <text x="120" y="122" fill="#E0F2FE" font-size="9.5" font-weight="900">거실</text>
          <text x="190" y="122" fill="#E0F2FE" font-size="9.5" font-weight="900">주방</text>
        </g>
      </svg></div>`);
    st.append(bg); const w = bg.querySelector('.walls'); const pr = prog(st, '#38BDF8');
    return (t) => { const p = eo(win(t, 0.5, 2.2)); w.style.transform = `scaleY(${p.toFixed(2)})`; w.style.opacity = String(p); pr(t, 4.5); };
  }};

  // S09: 오늘 한정 수량 카운터 (20 → 7 굴러 내려감 + 남은 막대 줄어듦)
  P.S09 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#18181B;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 12% 10%;gap:6px">
      <span style="font-size:2.8cqw;font-weight:900;color:#FCA5A5">오늘 한정 특가 · 남은 수량</span>
      <div class="cnt" style="font-size:12cqw;font-weight:900;color:#EF4444;line-height:1">20개</div>
      <div style="width:100%;height:10px;background:#3F3F46;border-radius:99px;overflow:hidden"><div class="bar" style="height:100%;width:100%;background:#EF4444"></div></div>
    </div>`);
    st.append(bg); const cnt = bg.querySelector('.cnt'), bar = bg.querySelector('.bar'); const pr = prog(st, '#EF4444');
    return (t) => { const p = eo(win(t, 0.2, 2.6)); const v = Math.round(20 - 13 * p); cnt.textContent = `${v}개`; bar.style.width = `${(v / 20) * 100}%`; pr(t, 4.5); };
  }};

  // ==================== 행사 6종 (E02~E07) ====================
  // E02: 행사 시간표 (3개 순서 + '지금' 표시 이동)
  P.E02 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FAF8F4;padding:8% 8% 10%;display:flex;flex-direction:column;justify-content:center;gap:6px">
      ${[['10:00', '개회 인사'], ['10:30', 'AI 실무 특강'], ['11:30', '현장 Q&A']].map(([tm, lb]) =>
        `<div class="rw" style="display:flex;align-items:center;gap:8px;background:#fff;border:1.5px solid #E2E8F0;border-radius:8px;padding:6px 10px"><b style="font-size:2.8cqw;color:#6D28D9">${tm}</b><span style="font-size:3cqw;font-weight:800;color:#111827;flex:1">${lb}</span><span class="now" style="font-size:2.2cqw;font-weight:900;background:#6D28D9;color:#fff;padding:2px 7px;border-radius:99px;opacity:0">지금</span></div>`
      ).join('')}
    </div>`);
    st.append(bg); const rws = [...bg.querySelectorAll('.rw')]; const pr = prog(st, '#6D28D9');
    return (t) => {
      const cur = Math.min(2, Math.floor(t / 1.4));
      rws.forEach((r, i) => { r.style.borderColor = i === cur ? '#6D28D9' : '#E2E8F0'; r.querySelector('.now').style.opacity = i === cur ? '1' : '0'; });
      pr(t, 4.5);
    };
  }};

  // E03: 연혁 타임라인 (가로선 + 연도 점 3개 톡톡)
  P.E03 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFFFFF">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <line x1="34" y1="92" x2="286" y2="92" stroke="#E2E8F0" stroke-width="5"/>
        <line class="hl" x1="34" y1="92" x2="34" y2="92" stroke="#6D28D9" stroke-width="5"/>
        ${[[66, '2024', '서비스 창립'], [160, '2025', '회원 1만 돌파'], [254, '2026', 'AI Class 오픈']].map(([x, y, t0], i) =>
          `<g class="yr" opacity="0"><circle cx="${x}" cy="92" r="9" fill="#6D28D9"/><text x="${x}" y="70" text-anchor="middle" fill="#4C1D95" font-size="11" font-weight="900">${y}</text><text x="${x}" y="120" text-anchor="middle" fill="#334155" font-size="9.5" font-weight="800">${t0}</text></g>`
        ).join('')}
      </svg></div>`);
    st.append(bg); const hl = bg.querySelector('.hl'), yrs = [...bg.querySelectorAll('.yr')]; const pr = prog(st, '#6D28D9');
    return (t) => {
      hl.setAttribute('x2', String(34 + 252 * eo(win(t, 0.1, 3.0))));
      yrs.forEach((y, i) => { y.setAttribute('opacity', String(eo(win(t, 0.3 + i * 0.9, 0.9 + i * 0.9)))); }); pr(t, 4.5);
    };
  }};

  // E04: 행사 포스터 모션 (도형→제목→날짜·장소 조립)
  P.E04 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FEF3C7;overflow:hidden">
      <div class="sp" style="position:absolute;right:-12%;top:-18%;width:52%;aspect-ratio:1;border-radius:50%;background:#EA580C"></div>
      <div class="tt" style="position:absolute;left:8%;top:22%;font-size:6.8cqw;font-weight:900;color:#111827;line-height:1.15">가을 AI<br/>페스티벌</div>
      <div class="dt" style="position:absolute;left:8%;bottom:18%;background:#111827;color:#FDE047;padding:4px 10px;border-radius:6px;font-size:2.8cqw;font-weight:900">10.24(토) · 코엑스 3층</div>
    </div>`);
    st.append(bg); const sp = bg.querySelector('.sp'), tt = bg.querySelector('.tt'), dt = bg.querySelector('.dt'); const pr = prog(st, '#EA580C');
    return (t) => {
      sp.style.transform = `scale(${ebk(win(t, 0.1, 0.9))})`;
      const p1 = eo(win(t, 0.5, 1.3)); tt.style.transform = `translateY(${(1 - p1) * 18}px)`; tt.style.opacity = String(p1);
      dt.style.opacity = String(eo(win(t, 1.1, 1.8))); pr(t, 4.5);
    };
  }};

  // E05: QR로 참가 신청 (실제 격자 QR 코드 + 위아래 스캔 빛!)
  P.E05 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:flex;align-items:center;justify-content:center;gap:14px;padding:0 10% 8%">
      <div style="width:86px;height:86px;background:#FFFFFF;border-radius:10px;padding:8px;position:relative;overflow:hidden">
        <svg viewBox="0 0 70 70" style="width:100%;height:100%">
          <rect x="2" y="2" width="20" height="20" fill="none" stroke="#111827" stroke-width="4"/><rect x="8" y="8" width="8" height="8" fill="#111827"/>
          <rect x="48" y="2" width="20" height="20" fill="none" stroke="#111827" stroke-width="4"/><rect x="54" y="8" width="8" height="8" fill="#111827"/>
          <rect x="2" y="48" width="20" height="20" fill="none" stroke="#111827" stroke-width="4"/><rect x="8" y="54" width="8" height="8" fill="#111827"/>
          <rect x="28" y="28" width="12" height="12" fill="#111827"/><rect x="46" y="34" width="10" height="10" fill="#111827"/><rect x="30" y="50" width="14" height="14" fill="#111827"/><rect x="52" y="52" width="12" height="12" fill="#111827"/>
        </svg>
        <div class="sc" style="position:absolute;left:0;right:0;height:4px;background:#10B981;box-shadow:0 0 10px #10B981;top:0"></div>
      </div>
      <div style="color:#FFFFFF"><div style="font-size:3.8cqw;font-weight:900">QR 참가 신청</div><div style="font-size:2.5cqw;color:#6EE7B7;margin-top:3px">카메라로 바로 찍으세요</div></div>
    </div>`);
    st.append(bg); const sc = bg.querySelector('.sc'); const pr = prog(st, '#10B981');
    return (t) => { sc.style.top = `${((Math.sin(t * 2.5) * 0.5 + 0.5) * 90).toFixed(1)}%`; pr(t, 4.5); };
  }};

  // E06: 축제 불꽃 오프닝 (밤하늘에 입체 불꽃 3발 터짐 + 축제 이름)
  P.E06 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#090D16">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        ${[[76, 56, '#F472B6'], [244, 52, '#38BDF8'], [160, 44, '#FDE047']].map(([cx, cy, c], idx) =>
          `<g class="fw${idx}">${Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<line x1="${cx}" y1="${cy}" x2="${cx + Math.cos(a) * 32}" y2="${cy + Math.sin(a) * 32}" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>`; }).join('')}</g>`
        ).join('')}
      </svg>
      <div class="tt" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:6.2cqw;font-weight:900;color:#FEF08A;opacity:0">한강 빛 축제</div>
    </div>`);
    st.append(bg); const fws = ['.fw0', '.fw1', '.fw2'].map((s) => bg.querySelector(s)), tt = bg.querySelector('.tt'); const pr = prog(st, '#FDE047');
    return (t) => {
      fws.forEach((f, i) => { const p = eo(win(t, 0.1 + i * 0.6, 1.1 + i * 0.6)); f.setAttribute('opacity', String(p * (1 - eo(win(t, 1.2 + i * 0.6, 2.2 + i * 0.6))))); });
      tt.style.opacity = String(eo(win(t, 1.5, 2.3))); pr(t, 4.5);
    };
  }};

  // E07: 행사장 부스 배치도 (부스 격자 + 입구에서 A-03 부스까지 경로선)
  P.E07 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F8FAFC">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <rect x="40" y="24" width="60" height="36" rx="5" fill="#E2E8F0"/><rect x="130" y="24" width="60" height="36" rx="5" fill="#E2E8F0"/>
        <rect class="tg" x="220" y="24" width="64" height="36" rx="5" fill="#DBEAFE" stroke="#2563EB" stroke-width="2.5"/><text x="252" y="46" text-anchor="middle" fill="#1E40AF" font-size="10" font-weight="900">A-03</text>
        <rect x="40" y="108" width="60" height="36" rx="5" fill="#E2E8F0"/><rect x="130" y="108" width="60" height="36" rx="5" fill="#E2E8F0"/>
        <path class="pth" d="M26 84 L252 84 L252 62" fill="none" stroke="#EA580C" stroke-width="4.5" stroke-dasharray="260" stroke-dashoffset="260"/>
        <text x="28" y="99" fill="#0F172A" font-size="9" font-weight="900">입구</text>
      </svg></div>`);
    st.append(bg); const pth = bg.querySelector('.pth'); const pr = prog(st, '#EA580C');
    return (t) => { pth.setAttribute('stroke-dashoffset', String(260 * (1 - eo(win(t, 0.2, 2.6))))); pr(t, 4.5); };
  }};

  // ==================== 공지 8종 (N01~N08) ====================
  // N01: 안전 수칙 픽토그램 (타일 2개 + ⭕/❌ 도장 쾅)
  P.N01 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FAF8F4;display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:10% 10% 12%">
      <div style="background:#ECFDF5;border:2px solid #10B981;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px">
        <span style="font-size:7cqw">⛑️</span><b style="font-size:2.9cqw;color:#065F46">안전모 착용</b><span class="o" style="font-size:4.5cqw;opacity:0">⭕</span>
      </div>
      <div style="background:#FEF2F2;border:2px solid #EF4444;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px">
        <span style="font-size:7cqw">🚭</span><b style="font-size:2.9cqw;color:#991B1B">현장 흡연 금지</b><span class="x" style="font-size:4.5cqw;opacity:0">❌</span>
      </div></div>`);
    st.append(bg); const o = bg.querySelector('.o'), x = bg.querySelector('.x'); const pr = prog(st, '#10B981');
    return (t) => { o.style.opacity = String(ebk(win(t, 0.4, 0.9))); x.style.opacity = String(ebk(win(t, 1.3, 1.8))); pr(t, 4.5); };
  }};

  // N02: 신청 절차 흐름도 (서류→접수→심사→결과 + 서류 아이콘 이동)
  P.N02 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFFFFF;display:flex;flex-direction:column;justify-content:center;padding:0 6% 8%;gap:10px">
      <div style="display:flex;align-items:center;gap:4px">
        ${['서류', '접수', '심사', '결과'].map((w) => `<div class="nd" style="flex:1;background:#EFF6FF;border:1.5px solid #3B82F6;border-radius:8px;padding:8px 2px;text-align:center;font-size:2.9cqw;font-weight:900;color:#1E40AF">${w}</div>`).join('<span style="color:#3B82F6;font-weight:900">→</span>')}
      </div>
      <div style="height:24px;position:relative"><span class="doc" style="position:absolute;left:8%;top:0;font-size:5cqw">📄</span></div>
    </div>`);
    st.append(bg); const doc = bg.querySelector('.doc'), nds = [...bg.querySelectorAll('.nd')]; const pr = prog(st, '#2563EB');
    return (t) => {
      const p = eo(win(t, 0.2, 3.6)); doc.style.left = `${(8 + p * 78).toFixed(1)}%`;
      const cur = Math.min(3, Math.floor(p * 4));
      nds.forEach((n, i) => { n.style.background = i === cur ? '#2563EB' : '#EFF6FF'; n.style.color = i === cur ? '#fff' : '#1E40AF'; }); pr(t, 4.5);
    };
  }};

  // N03: 채용 공고 카드 (제목 + 모집·조건·마감 칩 톡톡)
  P.N03 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F4F6F5;padding:8% 8% 10%;display:flex;flex-direction:column;justify-content:center;gap:7px">
      <div style="font-size:4.6cqw;font-weight:900;color:#0F5132">함께할 분을 찾습니다</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px">
        ${['기획·운영 1명', '주 4.5일 근무', '10월 31일 마감'].map((c) => `<span class="ch" style="background:#fff;border:1.5px solid #10B981;color:#065F46;padding:4px 9px;border-radius:99px;font-size:2.6cqw;font-weight:900">${c}</span>`).join('')}
      </div>
      <div style="width:max-content;background:#0F5132;color:#fff;padding:5px 12px;border-radius:8px;font-size:2.7cqw;font-weight:900">이메일 지원하기 →</div>
    </div>`);
    st.append(bg); const chs = [...bg.querySelectorAll('.ch')]; const pr = prog(st, '#0F5132');
    return (t) => { chs.forEach((c, i) => { const p = ebk(win(t, 0.2 + i * 0.5, 0.8 + i * 0.5)); c.style.transform = `scale(${p})`; c.style.opacity = String(clamp(p)); }); pr(t, 4.5); };
  }};

  // N04: 조직도 펼치기 (맨 위 상자에서 가지선 뻗어 3개 팀 상자 펼쳐짐!)
  P.N04 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFFFFF">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <rect x="118" y="18" width="84" height="30" rx="7" fill="#0F172A"/><text x="160" y="37" text-anchor="middle" fill="#fff" font-size="11" font-weight="900">총괄 대표</text>
        <path class="br" d="M160 48 L160 76 M62 76 L258 76 M62 76 L62 104 M160 76 L160 104 M258 76 L258 104" fill="none" stroke="#64748B" stroke-width="2.5" stroke-dasharray="320" stroke-dashoffset="320"/>
        ${[[22, '기획팀', '#2563EB'], [120, '개발팀', '#0F766E'], [218, '운영팀', '#6D28D9']].map(([x, n, c]) =>
          `<g class="tm" opacity="0"><rect x="${x}" y="104" width="80" height="32" rx="7" fill="${c}"/><text x="${x + 40}" y="124" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="900">${n}</text></g>`
        ).join('')}
      </svg></div>`);
    st.append(bg); const br = bg.querySelector('.br'), tms = [...bg.querySelectorAll('.tm')]; const pr = prog(st, '#2563EB');
    return (t) => {
      br.setAttribute('stroke-dashoffset', String(320 * (1 - eo(win(t, 0.2, 1.8)))));
      tms.forEach((m, i) => { m.setAttribute('opacity', String(eo(win(t, 1.4 + i * 0.4, 2.0 + i * 0.4)))); }); pr(t, 4.5);
    };
  }};

  // N05: 인증·수상 배지 벽 (둥근 배지·방패 배지 3개 + 광택)
  P.N05 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1E293B;display:flex;align-items:center;justify-content:center;gap:12px;padding:0 8% 8%">
      ${[['🏆', '우수기업'], ['🛡️', 'ISO 인증'], ['⭐', '고객만족']].map(([ic, lb]) =>
        `<div class="bd" style="width:74px;height:86px;border-radius:14px;background:linear-gradient(135deg,#FEF3C7,#F59E0B);border:2px solid #FDE68A;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px"><span style="font-size:6cqw">${ic}</span><b style="font-size:2.4cqw;color:#78350F">${lb}</b></div>`
      ).join('')}
    </div>`);
    st.append(bg); const bds = [...bg.querySelectorAll('.bd')]; const pr = prog(st, '#F59E0B');
    return (t) => { bds.forEach((b, i) => { const p = ebk(win(t, 0.2 + i * 0.5, 0.8 + i * 0.5)); b.style.transform = `scale(${p})`; b.style.opacity = String(clamp(p)); }); pr(t, 4.5); };
  }};

  // N06: 모금·목표 달성 온도계 (실시간 남은 % 함께 계산!)
  P.N06 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFF7ED;display:flex;align-items:center;justify-content:center;gap:18px;padding:0 10% 8%">
      <div style="width:26px;height:110px;background:#E2E8F0;border-radius:99px;padding:3px;display:flex;align-items:flex-end;overflow:hidden"><div class="hg" style="width:100%;height:0%;background:#EF4444;border-radius:99px"></div></div>
      <div><div style="font-size:2.8cqw;font-weight:800;color:#9A3412">목표 달성 현황</div><div class="pc" style="font-size:9cqw;font-weight:900;color:#DC2626;line-height:1.1">0%</div><div class="rm" style="font-size:2.5cqw;color:#78350F;font-weight:700">목표까지 100% 남음</div></div>
    </div>`);
    st.append(bg); const hg = bg.querySelector('.hg'), pc = bg.querySelector('.pc'), rm = bg.querySelector('.rm'); const pr = prog(st, '#EF4444');
    return (t) => { const p = eo(win(t, 0.2, 2.5)); const v = Math.round(78 * p); hg.style.height = `${(78 * p).toFixed(1)}%`; pc.textContent = `${v}%`; rm.textContent = `목표까지 ${100 - v}% 남음`; pr(t, 4.5); };
  }};

  // N07: 사람 아이콘 통계 (정확히 10명 중 8명 칠함!)
  P.N07 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F8FAFC;padding:7% 8% 10%;display:flex;flex-direction:column;justify-content:center;gap:10px">
      <div style="font-size:3.8cqw;font-weight:900;color:#0F172A;text-align:center">10명 중 <span style="color:#2563EB">8명</span>이 자동화 선택</div>
      <div style="display:grid;grid-template-columns:repeat(10,1fr);gap:4px;text-align:center">
        ${Array.from({ length: 10 }, (_, i) => `<span class="pp" style="font-size:5.2cqw;opacity:.22">👤</span>`).join('')}
      </div></div>`);
    st.append(bg); const pps = [...bg.querySelectorAll('.pp')]; const pr = prog(st, '#2563EB');
    return (t) => {
      const n = Math.round(8 * eo(win(t, 0.2, 2.6)));
      pps.forEach((p, i) => { p.style.opacity = i < n ? '1' : '0.2'; p.style.filter = i < n ? 'none' : 'grayscale(1)'; }); pr(t, 4.5);
    };
  }};

  // N08: FAQ 카드 넘기기 (질문 카드 뒤집혀 답 공개)
  P.N08 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#EEF2FF;display:flex;align-items:center;justify-content:center;padding:0 10% 8%;perspective:560px">
      <div class="fc" style="width:100%;height:68%;position:relative;transform-style:preserve-3d">
        <div style="position:absolute;inset:0;background:#FFFFFF;border:2px solid #4F46E5;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;backface-visibility:hidden"><b style="font-size:3.6cqw;color:#4F46E5">Q. 초보자도 쓸 수 있나요?</b></div>
        <div style="position:absolute;inset:0;background:#4F46E5;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;backface-visibility:hidden;transform:rotateY(180deg)"><b style="font-size:3.6cqw">A. 복사해서 붙이면 완성!</b></div>
      </div></div>`);
    st.append(bg); const fc = bg.querySelector('.fc'); const pr = prog(st, '#4F46E5');
    return (t) => { fc.style.transform = `rotateY(${(eo(win(t, 0.9, 2.2)) * 180).toFixed(1)}deg)`; pr(t, 4.5); };
  }};
}
