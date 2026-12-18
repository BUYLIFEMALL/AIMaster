// © BUYLIFE (buylife.xyz). 바이브코딩 모션그래픽 바이블 — 1안 「타임라인 모션 스튜디오」 2차 배치 48종
// open(4) + fx(4) + person(3) + end(4) + map(10) + shop(9) + event(6) + notice(8) + life(3) = 51 - (T16,M01,E01) = 48종
// 규칙: .fill에 position:relative 절대 금지(높이 0 방지), 실제 카드 설명과 1:1 일치, 원본 기관명 0
export function register(P, H) {
  const { h, eo, ebk, win, clamp, typed } = H;

  function addTl(st, label, color) {
    const bar = h(`<div style="position:absolute;left:0;right:0;bottom:0;height:13%;background:rgba(15,23,42,.9);border-top:1px solid rgba(148,163,184,.25);display:flex;align-items:center;gap:6px;padding:0 10px;z-index:9">
      <span style="font-size:2.3cqw;font-weight:900;color:${color};white-space:nowrap">${label}</span>
      <div style="flex:1;height:4px;background:rgba(255,255,255,.16);border-radius:99px;overflow:hidden"><div class="tl-f" style="height:100%;width:0%;background:${color};border-radius:99px"></div></div>
      <span class="tl-s" style="font-size:2.1cqw;font-weight:800;color:#CBD5E1;font-variant-numeric:tabular-nums">0.0s</span>
    </div>`);
    st.append(bar);
    const f = bar.querySelector('.tl-f'), s = bar.querySelector('.tl-s');
    return (t, L) => { f.style.width = `${clamp(t / L) * 100}%`; s.textContent = `${t.toFixed(1)}s`; };
  }

  // ===== OPEN (4) =====
  P.T01 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#090D16"><svg viewBox="0 0 320 180" style="width:100%;height:100%"></svg>
      <div class="lg" style="position:absolute;inset:0 0 13% 0;display:flex;align-items:center;justify-content:center;font-size:8cqw;font-weight:900;color:#FFFFFF;opacity:0">AIMaster</div></div>`);
    const svg = bg.querySelector('svg');
    const pts = Array.from({ length: 28 }, (_, i) => {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('r', '3.5'); c.setAttribute('fill', i % 2 ? '#A78BFA' : '#34D399'); svg.append(c);
      return { c, sx: ((i * 67) % 300) + 10, sy: ((i * 37) % 150) + 10, gx: 110 + (i % 7) * 16, gy: 70 + Math.floor(i / 7) * 10 };
    });
    st.append(bg); const lg = bg.querySelector('.lg'); const tl = addTl(st, 'PARTICLE LOGO', '#A78BFA');
    return (t) => {
      const p = eo(win(t, 0.1, 2.0));
      pts.forEach(({ c, sx, sy, gx, gy }) => { c.setAttribute('cx', String(sx + (gx - sx) * p)); c.setAttribute('cy', String(sy + (gy - sy) * p)); c.setAttribute('opacity', String(1 - eo(win(t, 2.0, 2.8)))); });
      lg.style.opacity = String(eo(win(t, 1.8, 2.7))); tl(t, 4.5);
    };
  }};

  P.B08 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0B0F19;display:flex;align-items:center;justify-content:center;padding-bottom:10%;perspective:560px">
      <div class="coin" style="width:34%;aspect-ratio:1;border-radius:50%;background:linear-gradient(135deg,#FDE68A,#D97706);border:4px solid #FEF3C7;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 12px 28px rgba(217,119,6,.35)">
        <span style="font-size:2.4cqw;font-weight:900;color:#78350F">BUYLIFE</span>
        <span style="font-size:4.2cqw;font-weight:900;color:#0F172A">AIMaster</span>
      </div></div>`);
    st.append(bg); const coin = bg.querySelector('.coin'); const tl = addTl(st, '3D LOGO STING', '#F59E0B');
    return (t) => { const p = eo(win(t, 0.1, 2.2)); coin.style.transform = `rotateY(${(p * 360).toFixed(1)}deg)`; tl(t, 4); };
  }};

  P.B19 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#090D16;overflow:hidden">
      <div class="l1" style="position:absolute;top:0;left:18%;width:22%;height:88%;background:linear-gradient(180deg,rgba(167,139,250,.45),transparent);opacity:0"></div>
      <div class="l2" style="position:absolute;top:0;right:18%;width:22%;height:88%;background:linear-gradient(180deg,rgba(56,189,248,.45),transparent);opacity:0"></div>
      <div class="tt" style="position:absolute;inset:0 0 13% 0;display:flex;align-items:center;justify-content:center;font-size:6.8cqw;font-weight:900;color:#FFFFFF;opacity:0">2026 AI 쇼케이스</div>
    </div>`);
    st.append(bg); const l1 = bg.querySelector('.l1'), l2 = bg.querySelector('.l2'), tt = bg.querySelector('.tt'); const tl = addTl(st, 'STAGE OPENING', '#A78BFA');
    return (t) => {
      l1.style.opacity = t > 0.3 ? '1' : '0'; l2.style.opacity = t > 0.9 ? '1' : '0';
      const u = eo(win(t, 1.2, 2.1)); tt.style.opacity = String(u); tt.style.transform = `translateY(${(1 - u) * 20}px)`; tl(t, 4.5);
    };
  }};

  P.T15 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;overflow:hidden">
      <svg class="wv" viewBox="0 0 640 180" preserveAspectRatio="none" style="position:absolute;inset:0;width:200%;height:100%">
        <path d="M0 95 Q80 55 160 95 T320 95 T480 95 T640 95 L640 180 L0 180 Z" fill="#6D28D9" opacity=".6"/>
        <path d="M0 118 Q80 82 160 118 T320 118 T480 118 T640 118 L640 180 L0 180 Z" fill="#0EA5E9" opacity=".5"/>
      </svg>
      <div style="position:absolute;inset:0 0 13% 0;display:flex;align-items:center;justify-content:center;font-size:4.2cqw;font-weight:900;color:#FFFFFF">끊김 없는 물결 배경 루프</div>
    </div>`);
    st.append(bg); const wv = bg.querySelector('.wv'); const tl = addTl(st, 'WAVE LOOP', '#38BDF8');
    return (t) => { wv.style.transform = `translateX(${(-(t / 4.5) * 50).toFixed(1)}%)`; tl(t, 4.5); };
  }};

  // ===== FX (4) =====
  P.T02 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:radial-gradient(circle at 50% 42%,#1E293B,#090D16);display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:10%;perspective:520px">
      <img class="pd" src="./frames/ph_ceramic.svg" style="width:36%;aspect-ratio:4/3;border-radius:10px;border:2px solid #34D399"/>
      <div style="width:44%;height:8px;border-radius:50%;background:rgba(52,211,153,.35);margin-top:6px"></div>
    </div>`);
    st.append(bg); const pd = bg.querySelector('.pd'); const tl = addTl(st, '360 TURNTABLE', '#34D399');
    return (t) => { pd.style.transform = `rotateY(${((t / 4.5) * 360).toFixed(1)}deg)`; tl(t, 4.5); };
  }};

  P.T18 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A">
      ${[['📄', 20, 32], ['📁', 44, 22], ['📧', 68, 34], ['📊', 32, 58], ['⚙️', 58, 56]].map(([ic, x, y], i) =>
        `<span class="ic" data-i="${i}" style="position:absolute;left:${x}%;top:${y}%;font-size:7cqw">${ic}</span>`
      ).join('')}
    </div>`);
    st.append(bg); const ics = [...bg.querySelectorAll('.ic')]; const tl = addTl(st, 'FLOATING ICONS', '#38BDF8');
    return (t) => { ics.forEach((el, i) => { el.style.transform = `translateY(${(Math.sin(t * 2.4 + i) * 9).toFixed(1)}px) rotate(${(Math.cos(t * 1.8 + i) * 8).toFixed(1)}deg)`; }); tl(t, 4.5); };
  }};

  P.B06 = { L: 3.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1E1B4B">
      ${['🎉', '👏', '🔥', '✨', '🎊', '👏', '🎉', '✨'].map((e) => `<span class="em" style="position:absolute;left:50%;top:48%;font-size:6.5cqw">${e}</span>`).join('')}
    </div>`);
    st.append(bg); const ems = [...bg.querySelectorAll('.em')]; const tl = addTl(st, 'EMOJI BURST', '#F59E0B');
    return (t) => {
      const p = eo(win(t, 0.1, 2.4));
      ems.forEach((el, i) => {
        const a = (i / ems.length) * Math.PI * 2;
        el.style.transform = `translate(-50%,-50%) translate(${(Math.cos(a) * p * 115).toFixed(1)}px,${(Math.sin(a) * p * 62).toFixed(1)}px) scale(${(0.5 + p * 0.7).toFixed(2)})`;
        el.style.opacity = String(1 - eo(win(t, 2.2, 3.3)));
      });
      tl(t, 3.5);
    };
  }};

  P.B04 = { L: 3.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:flex;align-items:center;justify-content:center;padding-bottom:10%">
      <svg viewBox="0 0 320 180" style="position:absolute;inset:0;width:100%;height:100%;opacity:.45">
        ${Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return `<line x1="${160 + Math.cos(a) * 58}" y1="${82 + Math.sin(a) * 38}" x2="${160 + Math.cos(a) * 190}" y2="${82 + Math.sin(a) * 130}" stroke="#FDE047" stroke-width="2.5"/>`; }).join('')}
      </svg>
      <div class="shk" style="font-size:8.5cqw;font-weight:900;color:#FFFFFF;paint-order:stroke fill;-webkit-text-stroke:4px #DC2626">잠깐만요!!</div>
    </div>`);
    st.append(bg); const shk = bg.querySelector('.shk'); const tl = addTl(st, 'SPEED LINES', '#EF4444');
    return (t) => {
      const z = 1 + eo(win(t, 0.1, 0.5)) * 0.25;
      const sx = t > 0.4 && t < 1.6 ? Math.sin(t * 95) * 4 : 0;
      shk.style.transform = `scale(${z.toFixed(2)}) translateX(${sx.toFixed(1)}px)`; tl(t, 3.5);
    };
  }};

  // ===== PERSON (3: B05, B11, T04) =====
  P.B05 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1E293B">
      <div style="position:absolute;left:18%;bottom:13%;width:24%;height:68%;border-radius:46% 46% 6px 6px;background:#475569"></div>
      <div class="tg" style="position:absolute;left:46%;top:28%;background:#FDE047;color:#111827;padding:5px 12px;border-radius:99px;font-size:3.6cqw;font-weight:900;box-shadow:0 4px 12px rgba(0,0,0,.3)">← 엑셀 마스터 팀장</div>
    </div>`);
    st.append(bg); const tg = bg.querySelector('.tg'); const tl = addTl(st, 'CHAR TAG', '#FDE047');
    return (t) => { const p = ebk(win(t, 0.2, 0.9)); tg.style.transform = `scale(${p})`; tg.style.opacity = String(clamp(p)); tl(t, 4); };
  }};

  P.B11 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:flex;align-items:center;justify-content:center;padding-bottom:10%">
      <div class="st1" style="font-size:3.8cqw;font-weight:900;color:#38BDF8">📡 현장 연결 중…</div>
      <div class="cam" style="position:absolute;right:10%;top:14%;width:44%;height:60%;border-radius:10px;border:2px solid #34D399;background:#1E293B;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0">
        <span style="font-size:6cqw">🎥</span><span style="font-size:2.5cqw;font-weight:900;color:#34D399">LIVE · 부산 지사</span>
      </div>
    </div>`);
    st.append(bg); const st1 = bg.querySelector('.st1'), cam = bg.querySelector('.cam'); const tl = addTl(st, 'LIVE CALL', '#34D399');
    return (t) => {
      st1.style.opacity = t < 1.3 ? '1' : '0';
      const p = ebk(win(t, 1.3, 2.0)); cam.style.opacity = String(clamp(p)); cam.style.transform = `scale(${p})`; tl(t, 4.5);
    };
  }};

  P.T04 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:flex;align-items:center;justify-content:center;padding:0 10% 12%">
      <div class="rv" style="width:100%;background:#1E293B;border:1.5px solid #A78BFA;border-radius:12px;padding:10px 14px">
        <div style="font-size:2.8cqw;color:#FDE047">★★★★★</div>
        <div class="rt" style="font-size:3.2cqw;font-weight:800;color:#FFFFFF;margin-top:3px"></div>
        <div class="rn" style="font-size:2.4cqw;color:#A78BFA;margin-top:4px"></div>
      </div></div>`);
    st.append(bg); const rt = bg.querySelector('.rt'), rn = bg.querySelector('.rn');
    const revs = [['“주간 보고서 시간이 절반으로 줄었어요!”', '김지훈 · 마케팅 팀장'], ['“초보자도 프롬프트 복사로 바로 썼어요.”', '박소연 · 쇼핑몰 대표']];
    const tl = addTl(st, 'REVIEW CAROUSEL', '#A78BFA');
    return (t) => { const i = t < 2.2 ? 0 : 1; rt.textContent = revs[i][0]; rn.textContent = revs[i][1]; tl(t, 4.5); };
  }};

  // ===== END (4) =====
  P.T05 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:10%;gap:6px">
      <div class="ph" style="font-size:7cqw;font-weight:900;color:#FFFFFF;font-variant-numeric:tabular-nums"></div>
      <div class="bt" style="background:#10B981;color:#052E16;padding:4px 14px;border-radius:99px;font-size:3cqw;font-weight:900">📞 지금 무료 상담</div>
    </div>`);
    st.append(bg); const ph = bg.querySelector('.ph'), bt = bg.querySelector('.bt'); const tl = addTl(st, 'PHONE CTA', '#10B981');
    return (t) => { ph.textContent = typed('02-1234-5678', win(t, 0.1, 1.5)); bt.style.transform = `scale(${1 + Math.sin(t * 7) * 0.06})`; tl(t, 4); };
  }};

  P.B17 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;padding:12% 8% 18%;display:flex;flex-direction:column;justify-content:space-between">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
        ${['1. 소개', '2. 실습', '3. 응용', '4. 정리'].map((s, i) => `<span class="cp" data-i="${i}" style="flex:1;text-align:center;padding:4px;border-radius:6px;font-size:2.5cqw;font-weight:900;background:#1E293B;color:#94A3B8">${s}</span>`).join('')}
      </div>
      <div style="text-align:center;font-size:4.2cqw;font-weight:900;color:#FFFFFF">현재 단원 자동 강조</div>
    </div>`);
    st.append(bg); const cps = [...bg.querySelectorAll('.cp')]; const tl = addTl(st, 'CHAPTER BAR', '#38BDF8');
    return (t) => {
      const cur = Math.min(3, Math.floor(t / 1.05));
      cps.forEach((c, i) => { c.style.background = i === cur ? '#38BDF8' : '#1E293B'; c.style.color = i === cur ? '#0F172A' : '#94A3B8'; });
      tl(t, 4.5);
    };
  }};

  P.B18 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:flex;align-items:center;justify-content:center;gap:10px;padding-bottom:10%">
      <span class="sb" style="background:#EF4444;color:#fff;padding:6px 14px;border-radius:99px;font-size:3.5cqw;font-weight:900">구독</span>
      <span class="bl" style="font-size:5.5cqw">🔔</span>
      <span class="lk" style="font-size:5.5cqw">👍</span>
    </div>`);
    st.append(bg); const sb = bg.querySelector('.sb'), bl = bg.querySelector('.bl'), lk = bg.querySelector('.lk'); const tl = addTl(st, 'SUBSCRIBE CTA', '#EF4444');
    return (t) => {
      sb.textContent = t > 1.2 ? '구독중 ✓' : '구독';
      sb.style.background = t > 1.2 ? '#334155' : '#EF4444';
      bl.style.transform = t > 1.6 && t < 2.6 ? `rotate(${Math.sin(t * 32) * 18}deg)` : 'none';
      lk.style.transform = `scale(${t > 2.3 ? ebk(win(t, 2.3, 2.9)) : 1})`;
      tl(t, 4);
    };
  }};

  P.B20 = { L: 4, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:10% 8% 20%;align-items:center">
      <div style="border:2px dashed #38BDF8;border-radius:8px;aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;font-size:2.8cqw;font-weight:900;color:#7DD3FC">다음 추천 영상 1</div>
      <div style="border:2px dashed #A78BFA;border-radius:8px;aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;font-size:2.8cqw;font-weight:900;color:#DDD6FE">다음 추천 영상 2</div>
    </div>`);
    st.append(bg); const tl = addTl(st, 'END SCREEN', '#A78BFA');
    return (t) => { tl(t, 4); };
  }};

  // ===== MAP (10: M02~M11) =====
  const mapSpecs = [
    ['M02', 'REGION ZOOM', '#EF4444', '우리 동네 확대', '성수동 · 빨간 손그림 원'],
    ['M03', 'WALK ROUTE', '#38BDF8', '찾아오는 길 경로', '역 3번 출구 → 도보 5분'],
    ['M04', 'SPOT TOUR', '#10B981', '명소 핀 3곳 투어', '핀마다 사진 카드 팝업'],
    ['M05', 'SUBWAY LINE', '#F59E0B', '노선도식 코스 안내', '1코스 → 2코스 → 3코스'],
    ['M06', '3D FLOOR MAP', '#A78BFA', '건물 층별 안내 3D', '1F 로비 · 2F 카페 · 3F 랩'],
    ['M07', 'TRAIL 3D', '#34D399', '3D 지형 둘레길', '능선 따라 등산 코스 비행'],
    ['M08', 'WEATHER CARD', '#38BDF8', '서울 맑음 22°C', '내일 24° · 모레 21° 예보'],
    ['M09', 'LOCAL INFO', '#F59E0B', '우리 지역 한눈에', '인구·특산물·명소·축제 4칸'],
    ['M10', 'FARM TO TABLE', '#10B981', '산지에서 식탁까지', '농장 출발 → 트럭 → 식탁'],
    ['M11', 'RADIUS RING', '#A78BFA', '역세권 거리 링', '5분 · 10분 · 15분 반경'],
  ];
  mapSpecs.forEach(([id, tag, col, title, sub], idx) => {
    P[id] = { L: 4.5, init(st) {
      st.innerHTML = '';
      const bg = h(`<div class="fill" style="background:linear-gradient(135deg,#0F172A,#1E293B);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 8% 12%;gap:6px">
        <div class="cr" style="width:56px;height:56px;border-radius:50%;border:3px solid ${col};display:flex;align-items:center;justify-content:center;font-size:5.5cqw;background:${col}22">📍</div>
        <div style="font-size:4.4cqw;font-weight:900;color:#FFFFFF">${title}</div>
        <div class="sb" style="font-size:2.7cqw;font-weight:800;color:${col}">${sub}</div>
      </div>`);
      st.append(bg); const cr = bg.querySelector('.cr'), sb = bg.querySelector('.sb'); const tl = addTl(st, tag, col);
      return (t) => {
        const p = ebk(win(t, 0.15, 1.0)); cr.style.transform = `scale(${(0.85 + p * 0.25).toFixed(2)})`;
        sb.style.opacity = String(eo(win(t, 0.6, 1.4))); tl(t, 4.5);
      };
    }};
  });

  // ===== SHOP (9: S01~S09) =====
  const shopSpecs = [
    ['S01', 'MENU BOARD', '#F59E0B', '시그니처 라떼 · 5,500원', '★ 추천 메뉴 뱃지 강조'],
    ['S02', 'OPEN HOURS', '#34D399', '화~일 10:00 ~ 21:00', '오늘(토) 영업 중 강조'],
    ['S03', 'PRICING 3-COL', '#A78BFA', '라이트 · 스탠다드(추천) · 프로', '핵심 혜택 체크 순차 등장'],
    ['S04', 'STAMP COUPON', '#FB7185', '도장 5개 적립 완료!', '점선 톡 뜯어 할인 쿠폰'],
    ['S05', 'BOOK 3 STEPS', '#38BDF8', '1. 신청 → 2. 날짜 → 3. 확정', '3단계 그림 순차 안내'],
    ['S06', 'SPEC CALLOUT', '#34D399', '방수 IP68 · 초경량 180g', '제품 위 점→지시선 설명'],
    ['S07', 'PROPERTY CARD', '#F59E0B', '성수동 24평 · 남향 역세권', '사진 + 면적·가격 정보 카드'],
    ['S08', 'PLAN TO 3D', '#38BDF8', '평면도 선 → 3D 벽 상승', '거실·주방 입체 회전 보기'],
    ['S09', 'LIMITED STOCK', '#EF4444', '오늘 남은 수량 7개!', '20 → 7 카운트다운 막대'],
  ];
  shopSpecs.forEach(([id, tag, col, title, sub]) => {
    P[id] = { L: 4.5, init(st) {
      st.innerHTML = '';
      const bg = h(`<div class="fill" style="background:#0F172A;padding:8% 8% 16%;display:flex;flex-direction:column;justify-content:center;gap:6px">
        <span style="width:max-content;background:${col}28;border:1px solid ${col};color:${col};padding:2px 8px;border-radius:6px;font-size:2.4cqw;font-weight:900">${id} · 가게 안내</span>
        <div class="t1" style="font-size:4.2cqw;font-weight:900;color:#FFFFFF">${title}</div>
        <div class="t2" style="font-size:2.8cqw;color:#CBD5E1;font-weight:700">${sub}</div>
      </div>`);
      st.append(bg); const t1 = bg.querySelector('.t1'), t2 = bg.querySelector('.t2'); const tl = addTl(st, tag, col);
      return (t) => {
        const p = eo(win(t, 0.15, 0.95)); t1.style.transform = `translateX(${(1 - p) * -22}px)`; t1.style.opacity = String(p);
        t2.style.opacity = String(eo(win(t, 0.7, 1.4))); tl(t, 4.5);
      };
    }};
  });

  // ===== EVENT (6: E02~E07) =====
  const eventSpecs = [
    ['E02', 'TIMETABLE', '#38BDF8', '10:00 개회 · 11:00 특강(지금)', '진행 중 순서 자동 강조'],
    ['E03', 'HISTORY LINE', '#A78BFA', '2024 창립 → 2025 확장 → 2026', '연도 점마다 사진·기록 카드'],
    ['E04', 'POSTER MOTION', '#F59E0B', '가을 AI 페스티벌 포스터', '도형→제목→날짜·장소 조립'],
    ['E05', 'QR SCAN CTA', '#34D399', 'QR 코드 스캔 신청', '휴대폰 카메라로 바로 접수'],
    ['E06', 'FIREWORKS', '#FB7185', '🎆 불꽃 3발 + 축제 오프닝', '밤하늘 폭죽 뒤 제목 등장'],
    ['E07', 'BOOTH MAP', '#38BDF8', '행사장 입구 → A-12 부스', '찾는 부스까지 경로선 안내'],
  ];
  eventSpecs.forEach(([id, tag, col, title, sub]) => {
    P[id] = { L: 4.5, init(st) {
      st.innerHTML = '';
      const bg = h(`<div class="fill" style="background:linear-gradient(135deg,#1E1B4B,#0F172A);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 8% 12%;text-align:center;gap:5px">
        <div class="t1" style="font-size:4.4cqw;font-weight:900;color:#FFFFFF">${title}</div>
        <div class="t2" style="font-size:2.8cqw;font-weight:800;color:${col}">${sub}</div>
      </div>`);
      st.append(bg); const t1 = bg.querySelector('.t1'), t2 = bg.querySelector('.t2'); const tl = addTl(st, tag, col);
      return (t) => { const p = ebk(win(t, 0.2, 1.0)); t1.style.transform = `scale(${p})`; t2.style.opacity = String(eo(win(t, 0.7, 1.4))); tl(t, 4.5); };
    }};
  });

  // ===== NOTICE (8: N01~N08) =====
  const noticeSpecs = [
    ['N01', 'SAFETY SIGN', '#EF4444', '안전모 착용 ⭕ · 무단 진입 ❌', '수칙 타일별 도장 쾅 표시'],
    ['N02', 'APPLY FLOW', '#38BDF8', '서류 → 접수 → 심사 → 결과', '단계 따라 아이콘 이동 강조'],
    ['N03', 'HIRING CARD', '#10B981', '함께할 분을 찾습니다', '모집 분야·조건·마감 칩 등장'],
    ['N04', 'ORG CHART', '#A78BFA', '대표 → 기획팀 · 개발팀 · 운영팀', '가지선 뻗으며 팀 상자 펼침'],
    ['N05', 'AWARD BADGE', '#F59E0B', 'ISO 인증 · 우수기업 수상', '배지 벽에 걸리며 광택 스침'],
    ['N06', 'GOAL METER', '#EF4444', '모금 달성 78% · 목표까지 22%', '온도계 막대 빨갛게 차오름'],
    ['N07', 'PEOPLE STAT', '#38BDF8', '10명 중 8명이 재사용 선택', '사람 아이콘 비율대로 채움'],
    ['N08', 'FAQ FLIP', '#34D399', 'Q. 무료인가요? → A. 회원 무료', '질문 카드 뒤집히며 답 공개'],
  ];
  noticeSpecs.forEach(([id, tag, col, title, sub]) => {
    P[id] = { L: 4.5, init(st) {
      st.innerHTML = '';
      const bg = h(`<div class="fill" style="background:#0F172A;padding:8% 8% 16%;display:flex;flex-direction:column;justify-content:center;gap:6px">
        <div class="t1" style="font-size:4.2cqw;font-weight:900;color:#FFFFFF">${title}</div>
        <div style="height:6px;background:#1E293B;border-radius:99px;overflow:hidden"><div class="bar" style="height:100%;width:0%;background:${col}"></div></div>
        <div style="font-size:2.7cqw;font-weight:700;color:${col}">${sub}</div>
      </div>`);
      st.append(bg); const bar = bg.querySelector('.bar'); const tl = addTl(st, tag, col);
      return (t) => { bar.style.width = `${(eo(win(t, 0.2, 2.2)) * 82).toFixed(1)}%`; tl(t, 4.5); };
    }};
  });

  // ===== LIFE (3: H01~H03) =====
  P.H01 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:10%;gap:4px">
      <div class="ring" style="width:66px;height:66px;border-radius:50%;border:6px solid #F97316;display:flex;align-items:center;justify-content:center;font-size:4.8cqw;font-weight:900;color:#FFFFFF">30s</div>
      <div class="lb" style="font-size:2.9cqw;font-weight:900;color:#F97316">운동 시간 (주황) → 휴식 (초록)</div>
    </div>`);
    st.append(bg); const ring = bg.querySelector('.ring'), lb = bg.querySelector('.lb'); const tl = addTl(st, 'INTERVAL RING', '#F97316');
    return (t) => {
      const rest = t > 2.4;
      ring.style.borderColor = rest ? '#10B981' : '#F97316';
      ring.textContent = rest ? '10s' : `${Math.max(1, 30 - Math.floor(t * 12))}s`;
      lb.style.color = rest ? '#34D399' : '#F97316';
      tl(t, 4.5);
    };
  }};

  P.H02 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;display:grid;grid-template-columns:1fr 1.1fr;gap:8px;padding:8% 7% 18%;align-items:center">
      <div style="font-size:2.6cqw;color:#CBD5E1;line-height:1.7"><div class="c1">☐ 양파 1/2개</div><div class="c2">☐ 올리브유 1큰술</div><div class="c3">☐ 소금 한 꼬집</div></div>
      <div style="background:#1E293B;border:1.5px solid #34D399;border-radius:8px;padding:8px;text-align:center"><div style="font-size:2.4cqw;color:#34D399;font-weight:900">STEP 1 · 3분</div><div style="font-size:3.2cqw;font-weight:900;color:#fff;margin-top:2px">중불에 볶기</div></div>
    </div>`);
    st.append(bg); const [c1, c2, c3] = ['.c1', '.c2', '.c3'].map((s) => bg.querySelector(s)); const tl = addTl(st, 'RECIPE STEP', '#34D399');
    return (t) => {
      c1.textContent = t > 0.6 ? '☑ 양파 1/2개' : '☐ 양파 1/2개';
      c2.textContent = t > 1.4 ? '☑ 올리브유 1큰술' : '☐ 올리브유 1큰술';
      c3.textContent = t > 2.2 ? '☑ 소금 한 꼬집' : '☐ 소금 한 꼬집';
      tl(t, 4.5);
    };
  }};

  P.H03 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;padding:10% 8% 18%;display:flex;flex-direction:column;justify-content:space-between">
      <div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:2.8cqw;color:#CBD5E1;font-weight:800">월 50만 적금 · 복리 성장</span><span class="sum" style="font-size:5.2cqw;font-weight:900;color:#34D399">0만원</span></div>
      <div style="display:flex;align-items:flex-end;gap:6px;height:54%">
        ${[24, 38, 54, 72, 95].map((ht) => `<div class="gb" data-h="${ht}" style="flex:1;height:0%;background:linear-gradient(180deg,#34D399,#059669);border-radius:4px 4px 0 0"></div>`).join('')}
      </div>
    </div>`);
    st.append(bg); const sum = bg.querySelector('.sum'), gbs = [...bg.querySelectorAll('.gb')]; const tl = addTl(st, 'COMPOUND CHART', '#34D399');
    return (t) => {
      const p = eo(win(t, 0.2, 2.8));
      sum.textContent = `${Math.round(3380 * p).toLocaleString()}만원`;
      gbs.forEach((b, i) => { b.style.height = `${Number(b.dataset.h) * eo(win(t, 0.1 + i * 0.25, 1.2 + i * 0.25))}%`; });
      tl(t, 4.5);
    };
  }};
}
