// © BUYLIFE (buylife.xyz). 바이브코딩 모션그래픽 바이블 — 방송 2차 33종(tvframe 13종 F52~F67 + tvcap 자막 20종) 개별 그래픽·움직임
// 규칙: 공용 반복 금지, 글자를 가려도 물건·움직임이 보이게, 자막 20종은 인물/장면 배경 위 실제 방송 위치에 표시, 카드번호/영어이름표 금지, .fill position:relative 금지
export function register(P, H) {
  const { h, eo, ebk, win, clamp, typed } = H;
  const prog = (st, col) => {
    const b = h(`<div style="position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(0,0,0,.18);z-index:9"><div class="pf" style="height:100%;width:0%;background:${col}"></div></div>`);
    st.append(b);
    const f = b.querySelector('.pf');
    return (t, L) => { f.style.width = `${clamp(t / L) * 100}%`; };
  };
  const speakerSvg = (left = '6%', shirt = '#334155', hair = '#1E293B') =>
    `<svg viewBox="0 0 120 160" style="position:absolute;left:${left};bottom:0;width:36%;height:88%;pointer-events:none">
      <circle cx="60" cy="48" r="21" fill="#D4A383"/><path d="M39 43 C42 20 78 20 81 43 C71 33 49 33 39 43 Z" fill="${hair}"/>
      <path d="M18 160 C22 104 38 84 60 84 C82 84 98 104 102 160 Z" fill="${shirt}"/>
      <polygon points="51,84 60,104 69,84" fill="#F8FAFC"/>
    </svg>`;

  // ==================== tvframe 13종 (F52~F67) ====================

  // 1. F52: 뒤로 빠지며 규모 드러내기 (1개 → 20개 격자 줌아웃)
  P.F52 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const imgs = ['./frames/ph_bag.svg', './frames/ph_ceramic.svg', './frames/ph_salad.svg', './frames/ph_parcel.svg'];
    const tiles = Array.from({ length: 20 }, (_, i) =>
      `<div style="border-radius:4px;overflow:hidden;border:1px solid rgba(255,255,255,.25)"><img src="${imgs[i % 4]}" style="width:100%;height:100%;object-fit:cover;display:block"/></div>`
    ).join('');
    const bg = h(`<div class="fill" style="background:#0F172A;overflow:hidden">
      <div class="grd" style="position:absolute;inset:6%;display:grid;grid-template-columns:repeat(5,1fr);grid-template-rows:repeat(4,1fr);gap:4px;transform-origin:50% 50%;transform:scale(4.6)">${tiles}</div>
      <div class="cnt" style="position:absolute;left:50%;bottom:9%;transform:translateX(-50%);background:rgba(15,23,42,.9);border:1.5px solid #38BDF8;color:#fff;border-radius:999px;padding:1.6cqw 4cqw;font-size:3cqw;font-weight:900;opacity:0">한 번 설정으로 수십 장 자동 제작</div>
    </div>`);
    st.append(bg);
    const grd = bg.querySelector('.grd'), cnt = bg.querySelector('.cnt');
    const pr = prog(st, '#38BDF8');
    return (t) => {
      const p = eo(win(t, 0.5, 2.5));
      grd.style.transform = `scale(${(4.6 - p * 3.6).toFixed(2)})`;
      cnt.style.opacity = String(eo(win(t, 2.3, 3.0)));
      pr(t, 4.8);
    };
  }};

  // 2. F53: AI가 본 것 표시 — 인식 네모 (스캔 줄 + 인식 네모 + 확신도 칩 + 점선 확인 필요)
  P.F53 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0B1220;overflow:hidden">
      <img src="./frames/ph_salad.svg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.88)"/>
      <div class="scan" style="position:absolute;left:0;right:0;top:-6%;height:4px;background:linear-gradient(90deg,transparent,#22C55E,#86EFAC,#22C55E,transparent);box-shadow:0 0 14px #22C55E"></div>
      <div class="b1" style="position:absolute;left:18%;top:22%;width:40%;height:54%;border:2.5px solid #22C55E;border-radius:6px;opacity:0">
        <span style="position:absolute;left:-2px;top:-22px;background:#16A34A;color:#fff;font-size:2.4cqw;font-weight:900;padding:1px 7px;border-radius:4px;white-space:nowrap">샐러드 0.94</span>
      </div>
      <div class="b2" style="position:absolute;right:10%;top:30%;width:26%;height:38%;border:2.5px dashed #F59E0B;border-radius:6px;opacity:0">
        <span style="position:absolute;left:-2px;top:-22px;background:#D97706;color:#fff;font-size:2.3cqw;font-weight:900;padding:1px 6px;border-radius:4px;white-space:nowrap">확인 필요 0.42</span>
      </div>
    </div>`);
    st.append(bg);
    const scan = bg.querySelector('.scan'), b1 = bg.querySelector('.b1'), b2 = bg.querySelector('.b2');
    const pr = prog(st, '#22C55E');
    return (t) => {
      const sp = win(t, 0.1, 1.6);
      scan.style.top = `${(-6 + sp * 112).toFixed(1)}%`;
      scan.style.opacity = sp > 0 && sp < 1 ? '1' : '0';
      const p1 = ebk(win(t, 1.3, 1.9)); b1.style.opacity = String(clamp(p1)); b1.style.transform = `scale(${(0.9 + p1 * 0.1).toFixed(2)})`;
      const p2 = ebk(win(t, 2.0, 2.6)); b2.style.opacity = String(clamp(p2)); b2.style.transform = `scale(${(0.9 + p2 * 0.1).toFixed(2)})`;
      pr(t, 4.8);
    };
  }};

  // 3. F54: 빈칸 채우기 — 내 값 넣기
  P.F54 = { L: 4.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FAF7F2;overflow:hidden">
      <div style="position:absolute;left:7%;right:7%;top:16%;background:#FFFFFF;border:1.5px solid #E7E1D6;border-radius:12px;padding:4.2cqw;box-shadow:0 8px 20px rgba(0,0,0,.06);font-size:3.4cqw;font-weight:800;color:#78716C;line-height:1.95">
        <div>우리 가게 이름은 <span class="f1" style="display:inline-block;min-width:22cqw;text-align:center;color:#2563EB;border-bottom:2.5px dashed #93C5FD;padding:0 4px"></span> 이고,</div>
        <div>대표 메뉴는 <span class="f2" style="display:inline-block;min-width:24cqw;text-align:center;color:#059669;border-bottom:2.5px dashed #6EE7B7;padding:0 4px"></span> 입니다.</div>
      </div>
      <div class="ht" style="position:absolute;left:50%;bottom:12%;transform:translateX(-50%);background:#1E293B;color:#FDE047;border-radius:999px;padding:1.4cqw 3.4cqw;font-size:2.5cqw;font-weight:800;opacity:0">빈칸 2곳만 채우면 바로 완성!</div>
    </div>`);
    st.append(bg);
    const f1 = bg.querySelector('.f1'), f2 = bg.querySelector('.f2'), ht = bg.querySelector('.ht');
    const pr = prog(st, '#2563EB');
    return (t) => {
      const p1 = win(t, 0.3, 1.5), p2 = win(t, 1.7, 2.9);
      f1.textContent = typed('성수 브런치', p1);
      f1.style.borderBottomStyle = p1 >= 0.99 ? 'solid' : 'dashed';
      f1.style.borderBottomColor = p1 >= 0.99 ? '#2563EB' : '#93C5FD';
      f2.textContent = typed('수제 샐러드', p2);
      f2.style.borderBottomStyle = p2 >= 0.99 ? 'solid' : 'dashed';
      f2.style.borderBottomColor = p2 >= 0.99 ? '#059669' : '#6EE7B7';
      ht.style.opacity = String(eo(win(t, 2.9, 3.5)));
      pr(t, 4.6);
    };
  }};

  // 4. F55: 휴대폰 알림 도착 재구성
  P.F55 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;overflow:hidden">
      <img src="./frames/bg_hall.svg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(4px) brightness(.55);transform:scale(1.08)"/>
      <div class="n1" style="position:absolute;left:14%;right:14%;top:11%;background:rgba(255,255,255,.95);border-radius:12px;padding:2.2cqw 3cqw;display:flex;align-items:center;gap:2.4cqw;box-shadow:0 8px 20px rgba(0,0,0,.28);opacity:0">
        <span style="width:7cqw;height:7cqw;border-radius:8px;background:#22C55E;color:#fff;display:grid;place-items:center;font-size:3.6cqw;flex:none">✓</span>
        <div><div style="font-size:2.6cqw;font-weight:900;color:#0F172A">주문서 자동 정리 완료</div><div style="font-size:2.1cqw;color:#64748B">시트 14건 등록 · 방금 전</div></div>
      </div>
      <div class="n2" style="position:absolute;left:14%;right:14%;top:11%;background:rgba(255,255,255,.95);border-radius:12px;padding:2.2cqw 3cqw;display:flex;align-items:center;gap:2.4cqw;box-shadow:0 8px 20px rgba(0,0,0,.28);opacity:0">
        <span style="width:7cqw;height:7cqw;border-radius:8px;background:#3B82F6;color:#fff;display:grid;place-items:center;font-size:3.6cqw;flex:none">✉</span>
        <div><div style="font-size:2.6cqw;font-weight:900;color:#0F172A">고객 안내 메일 발송</div><div style="font-size:2.1cqw;color:#64748B">예약 확정 14명 · 방금 전</div></div>
      </div>
      <div class="n3" style="position:absolute;left:14%;right:14%;top:11%;background:rgba(255,255,255,.97);border-radius:12px;padding:2.2cqw 3cqw;display:flex;align-items:center;gap:2.4cqw;box-shadow:0 10px 24px rgba(0,0,0,.32);opacity:0">
        <span style="width:7cqw;height:7cqw;border-radius:8px;background:#8B5CF6;color:#fff;display:grid;place-items:center;font-size:3.6cqw;flex:none">📊</span>
        <div><div style="font-size:2.6cqw;font-weight:900;color:#0F172A">일일 요약 리포트 도착</div><div style="font-size:2.1cqw;color:#64748B">오늘 매출 248만원 · 지금</div></div>
      </div>
    </div>`);
    st.append(bg);
    const n1 = bg.querySelector('.n1'), n2 = bg.querySelector('.n2'), n3 = bg.querySelector('.n3');
    const pr = prog(st, '#8B5CF6');
    return (t) => {
      const p1 = ebk(win(t, 0.2, 0.8)), p2 = ebk(win(t, 1.4, 2.0)), p3 = ebk(win(t, 2.6, 3.2));
      const y1 = (1 - p1) * -28 + clamp(p2) * 34 + clamp(p3) * 34;
      const y2 = (1 - p2) * -28 + clamp(p3) * 34;
      const y3 = (1 - p3) * -28;
      n1.style.opacity = String(clamp(p1) * (1 - clamp(p3) * 0.25)); n1.style.transform = `translateY(${y1.toFixed(1)}px) scale(${(1 - clamp(p3) * 0.05).toFixed(2)})`;
      n2.style.opacity = String(clamp(p2) * (1 - clamp(p3) * 0.12)); n2.style.transform = `translateY(${y2.toFixed(1)}px) scale(${(1 - clamp(p3) * 0.02).toFixed(2)})`;
      n3.style.opacity = String(clamp(p3)); n3.style.transform = `translateY(${y3.toFixed(1)}px)`;
      pr(t, 4.8);
    };
  }};

  // 5. F56: 클릭 자국 + 누른 순서 요약
  P.F56 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F8FAFC;overflow:hidden">
      <div style="position:absolute;left:4%;top:8%;width:64%;height:82%;background:#FFFFFF;border:1.5px solid #CBD5E1;border-radius:9px">
        <div style="height:14%;background:#F1F5F9;border-bottom:1px solid #E2E8F0"></div>
        <div style="position:absolute;left:10%;top:26%;width:32%;height:18%;background:#E0E7FF;border-radius:6px"></div>
        <div style="position:absolute;left:48%;top:48%;width:36%;height:18%;background:#DCFCE7;border-radius:6px"></div>
        <div style="position:absolute;left:22%;top:74%;width:42%;height:16%;background:#FEF3C7;border-radius:6px"></div>
      </div>
      <div class="dim" style="position:absolute;inset:0;background:rgba(15,23,42,.35);opacity:0"></div>
      <svg viewBox="0 0 320 180" style="position:absolute;inset:0;width:100%;height:100%">
        <path class="pth" d="M68 62 L152 96 L112 138" fill="none" stroke="#F59E0B" stroke-width="3" stroke-dasharray="6 5" opacity="0"/>
        ${[[68, 62, '1'], [152, 96, '2'], [112, 138, '3']].map(([x, y, n], i) => `
          <circle class="r${i}" cx="${x}" cy="${y}" r="8" fill="none" stroke="#EF4444" stroke-width="2.5" opacity="0"/>
          <g class="d${i}" opacity="0"><circle cx="${x}" cy="${y}" r="11" fill="#EF4444" stroke="#fff" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" fill="#fff" font-size="11" font-weight="900">${n}</text></g>`).join('')}
      </svg>
      <div class="sum" style="position:absolute;right:4%;top:14%;width:27%;background:#0F172A;color:#fff;border-radius:9px;padding:2.5cqw 2.4cqw;opacity:0">
        <div style="font-size:2.3cqw;font-weight:900;color:#FACC15;margin-bottom:1.6cqw">누른 순서</div>
        <div style="font-size:2.2cqw;font-weight:700;margin-bottom:1cqw">1. 메뉴 열기</div>
        <div style="font-size:2.2cqw;font-weight:700;margin-bottom:1cqw">2. 파일 선택</div>
        <div style="font-size:2.2cqw;font-weight:700">3. 저장 확인</div>
      </div>
    </div>`);
    st.append(bg);
    const dim = bg.querySelector('.dim'), pth = bg.querySelector('.pth'), sum = bg.querySelector('.sum');
    const rs = [0, 1, 2].map((i) => bg.querySelector(`.r${i}`)), ds = [0, 1, 2].map((i) => bg.querySelector(`.d${i}`));
    const pr = prog(st, '#EF4444');
    return (t) => {
      [0, 1, 2].forEach((i) => {
        const st0 = 0.25 + i * 0.85;
        const rp = eo(win(t, st0, st0 + 0.65));
        rs[i].setAttribute('r', String((8 + rp * 20).toFixed(1))); rs[i].setAttribute('opacity', String((rp > 0 && rp < 1 ? 1 - rp : 0).toFixed(2)));
        ds[i].setAttribute('opacity', String(eo(win(t, st0, st0 + 0.3))));
      });
      const endP = eo(win(t, 2.9, 3.6));
      dim.style.opacity = String(endP); pth.setAttribute('opacity', String(endP)); sum.style.opacity = String(endP);
      pr(t, 4.8);
    };
  }};

  // 6. F57: 크레딧 한 장 — 출처·도움 주신 분
  P.F57 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(160deg,#1C1917,#292524);overflow:hidden">
      <div style="position:absolute;left:0;right:0;top:10%;text-align:center;font-size:3.5cqw;font-weight:900;color:#FDE68A">이 영상에 쓴 것들</div>
      <div class="c1" style="position:absolute;left:6%;top:27%;width:27%;background:rgba(255,255,255,.07);border-top:3px solid #F59E0B;border-radius:8px;padding:2.5cqw;opacity:0"><div style="font-size:2.2cqw;color:#FCD34D;font-weight:900">자료 출처</div><div style="font-size:2.5cqw;color:#F5F5F4;font-weight:700;margin-top:1cqw">공공데이터 포털<br>사내 통계 리포트</div></div>
      <div class="c2" style="position:absolute;left:36.5%;top:27%;width:27%;background:rgba(255,255,255,.07);border-top:3px solid #38BDF8;border-radius:8px;padding:2.5cqw;opacity:0"><div style="font-size:2.2cqw;color:#7DD3FC;font-weight:900">사용 도구</div><div style="font-size:2.5cqw;color:#F5F5F4;font-weight:700;margin-top:1cqw">하이퍼프레임<br>클로드 코드</div></div>
      <div class="c3" style="position:absolute;right:6%;top:27%;width:27%;background:rgba(255,255,255,.07);border-top:3px solid #34D399;border-radius:8px;padding:2.5cqw;opacity:0"><div style="font-size:2.2cqw;color:#6EE7B7;font-weight:900">배경 음악</div><div style="font-size:2.5cqw;color:#F5F5F4;font-weight:700;margin-top:1cqw">자체 제작 음원<br>효과음 라이브러리</div></div>
      <div class="thx" style="position:absolute;left:6%;right:6%;bottom:11%;text-align:center;border-top:1px solid rgba(255,255,255,.16);padding-top:2cqw;font-size:2.5cqw;color:#D6D3D1;font-weight:700;opacity:0">도움 주신 분 · 기획 김과장 · 감수 이팀장</div>
    </div>`);
    st.append(bg);
    const cs = ['.c1', '.c2', '.c3'].map((s) => bg.querySelector(s)), thx = bg.querySelector('.thx');
    const pr = prog(st, '#F59E0B');
    return (t) => {
      cs.forEach((c, i) => { const p = eo(win(t, 0.25 + i * 0.55, 0.9 + i * 0.55)); c.style.opacity = String(p); c.style.transform = `translateY(${((1 - p) * 16).toFixed(1)}px)`; });
      thx.style.opacity = String(eo(win(t, 2.2, 2.9)));
      pr(t, 4.5);
    };
  }};

  // 7. F58: 예/아니오 판단 나무
  P.F58 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFFFFF">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <path d="M92 58 L126 58" stroke="#CBD5E1" stroke-width="3"/><path d="M202 58 L236 58" stroke="#CBD5E1" stroke-width="3"/>
        <path d="M52 76 L52 122" stroke="#CBD5E1" stroke-width="3"/><path d="M164 76 L164 122" stroke="#CBD5E1" stroke-width="3"/>
        <path class="p1" d="M92 58 L126 58" stroke="#2563EB" stroke-width="4" stroke-dasharray="60" stroke-dashoffset="60"/>
        <path class="p2" d="M202 58 L236 58" stroke="#059669" stroke-width="4" stroke-dasharray="60" stroke-dashoffset="60"/>
        <rect class="q1" x="12" y="40" width="80" height="36" rx="8" fill="#EFF6FF" stroke="#2563EB" stroke-width="2"/><text x="52" y="61.5" text-anchor="middle" fill="#1E3A8A" font-size="10" font-weight="900">반복 업무?</text><rect class="q2" x="126" y="40" width="76" height="36" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/><text x="164" y="61.5" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="900">규칙 명확?</text><rect class="ans" x="236" y="40" width="76" height="36" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/><text x="274" y="61.5" text-anchor="middle" fill="#065F46" font-size="10" font-weight="900">바로 자동화!</text>
        <text x="109" y="50" text-anchor="middle" fill="#2563EB" font-size="9.5" font-weight="900">예 →</text><text x="219" y="50" text-anchor="middle" fill="#059669" font-size="9.5" font-weight="900">예 →</text><text x="74" y="103" text-anchor="middle" fill="#94A3B8" font-size="9.5" font-weight="900">아니오 ↓</text><text x="186" y="103" text-anchor="middle" fill="#94A3B8" font-size="9.5" font-weight="900">아니오 ↓</text>
        <rect class="n1" x="12" y="122" width="80" height="32" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/><text x="52" y="141.5" text-anchor="middle" fill="#94A3B8" font-size="9.5" font-weight="900">직접 처리</text><rect class="n2" x="122" y="122" width="84" height="32" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/><text x="164" y="141.5" text-anchor="middle" fill="#94A3B8" font-size="9.5" font-weight="900">규칙부터 정리</text>
        <g class="stp" opacity="0"><rect x="248" y="82" width="52" height="22" rx="6" fill="#059669"/><text x="274" y="97" text-anchor="middle" fill="#fff" font-size="10" font-weight="900">확정!</text></g>
      </svg></div>`);
    st.append(bg);
    const p1 = bg.querySelector('.p1'), p2 = bg.querySelector('.p2'), q2 = bg.querySelector('.q2'), ans = bg.querySelector('.ans'), stp = bg.querySelector('.stp');
    const pr = prog(st, '#059669');
    return (t) => {
      const a = eo(win(t, 0.3, 1.1)); p1.setAttribute('stroke-dashoffset', String(60 * (1 - a)));
      q2.setAttribute('stroke', a > 0.8 ? '#2563EB' : '#CBD5E1'); q2.setAttribute('fill', a > 0.8 ? '#EFF6FF' : '#F8FAFC');
      const b = eo(win(t, 1.4, 2.2)); p2.setAttribute('stroke-dashoffset', String(60 * (1 - b)));
      ans.setAttribute('stroke', b > 0.8 ? '#059669' : '#CBD5E1'); ans.setAttribute('fill', b > 0.8 ? '#DCFCE7' : '#F8FAFC');
      const c = ebk(win(t, 2.3, 2.9)); stp.setAttribute('opacity', String(clamp(c)));
      stp.setAttribute('transform', `translate(274,93) scale(${(1.6 - c * 0.6).toFixed(2)}) rotate(-8) translate(-274,-93)`);
      pr(t, 4.8);
    };
  }};

  // 8. F59: 정리 보드 — 쪽지 묶기
  P.F59 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const notes = [
      ['배송 지연', '#FEF08A', 12, 16, 8, 28], ['포장 파손', '#FEF08A', 56, 62, 8, 54], ['문의 누락', '#FEF08A', 40, 14, 27, 28],
      ['자동 알림', '#BFDBFE', 70, 18, 56, 28], ['양식 통일', '#BFDBFE', 22, 60, 56, 54], ['체크표', '#BFDBFE', 64, 58, 75, 28],
    ];
    const bg = h(`<div class="fill" style="background:#F5EFE6;overflow:hidden">
      <div class="g1" style="position:absolute;left:5%;top:12%;width:43%;height:74%;border:2px dashed #D97706;border-radius:10px;background:rgba(254,243,199,.35);opacity:0"><span style="position:absolute;left:8px;top:6px;background:#D97706;color:#fff;font-size:2.2cqw;font-weight:900;padding:1px 7px;border-radius:5px">문제점</span></div>
      <div class="g2" style="position:absolute;right:5%;top:12%;width:43%;height:74%;border:2px dashed #2563EB;border-radius:10px;background:rgba(219,234,254,.35);opacity:0"><span style="position:absolute;left:8px;top:6px;background:#2563EB;color:#fff;font-size:2.2cqw;font-weight:900;padding:1px 7px;border-radius:5px">해결안</span></div>
      ${notes.map(([txt, col, x0, y0], i) => `<div class="nt${i}" style="position:absolute;left:${x0}%;top:${y0}%;width:17%;height:20%;background:${col};border-radius:4px;box-shadow:0 4px 10px rgba(0,0,0,.14);display:grid;place-items:center;font-size:2.2cqw;font-weight:900;color:#1C1917">${txt}</div>`).join('')}
    </div>`);
    st.append(bg);
    const nts = notes.map((_, i) => bg.querySelector(`.nt${i}`)), g1 = bg.querySelector('.g1'), g2 = bg.querySelector('.g2');
    const pr = prog(st, '#D97706');
    return (t) => {
      const p = eo(win(t, 0.5, 2.2));
      notes.forEach(([, , x0, y0, x1, y1], i) => {
        nts[i].style.left = `${(x0 + (x1 - x0) * p).toFixed(1)}%`;
        nts[i].style.top = `${(y0 + (y1 - y0) * p).toFixed(1)}%`;
      });
      const gp = eo(win(t, 2.0, 2.7)); g1.style.opacity = String(gp); g2.style.opacity = String(gp);
      pr(t, 4.8);
    };
  }};

  // 9. F60: 화면 일부 가림 + 이유 안내
  P.F60 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#E2E8F0;overflow:hidden">
      <div style="position:absolute;left:8%;right:8%;top:10%;bottom:18%;background:#FFFFFF;border:1.5px solid #CBD5E1;border-radius:10px;padding:3.5cqw 4cqw">
        <div style="font-size:3.2cqw;font-weight:900;color:#0F172A;margin-bottom:2.4cqw">회원 주문 상세</div>
        <div style="display:flex;align-items:center;gap:2.5cqw;margin-bottom:2.4cqw;font-size:2.8cqw;font-weight:700;color:#475569">
          <span style="width:16cqw">이메일</span>
          <span style="display:inline-block;width:44cqw;height:5.5cqw;border-radius:4px;background:repeating-conic-gradient(#94A3B8 0% 25%,#CBD5E1 0% 50%) 50%/8px 8px"></span>
        </div>
        <div style="display:flex;align-items:center;gap:2.5cqw;font-size:2.8cqw;font-weight:700;color:#475569">
          <span style="width:16cqw">연락처</span>
          <span style="display:inline-block;width:36cqw;height:5.5cqw;border-radius:4px;background:repeating-conic-gradient(#94A3B8 0% 25%,#CBD5E1 0% 50%) 50%/8px 8px"></span>
        </div>
      </div>
      <div class="msg" style="position:absolute;left:50%;bottom:7%;transform:translateX(-50%);background:#0F172A;color:#F8FAFC;border-radius:999px;padding:1.4cqw 3.4cqw;font-size:2.5cqw;font-weight:800;white-space:nowrap;opacity:0">🔒 개인정보 보호를 위해 가렸습니다</div>
    </div>`);
    st.append(bg);
    const msg = bg.querySelector('.msg');
    const pr = prog(st, '#475569');
    return (t) => {
      const p = eo(win(t, 0.35, 1.1));
      msg.style.opacity = String(p); msg.style.transform = `translate(-50%,${((1 - p) * 12).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 10. F63: 표 행·열 짚기
  P.F63 = { L: 4.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFFFFF;overflow:hidden">
      <div style="position:absolute;left:7%;right:7%;top:13%;height:72%;display:grid;grid-template-columns:1.2fr 1fr 1fr 1fr;grid-template-rows:repeat(4,1fr);border:1.5px solid #CBD5E1;border-radius:8px;overflow:hidden;font-size:2.6cqw;font-weight:800;color:#334155">
        ${['구분', '1월', '2월', '3월', '방문자', '1,200', '1,540', '1,980', '전환율', '3.1%', '4.2%', '5.8%', '재구매', '24%', '29%', '38%'].map((v, i) =>
          `<div style="display:grid;place-items:center;border-right:1px solid #E2E8F0;border-bottom:1px solid #E2E8F0;background:${i < 4 ? '#F1F5F9' : '#fff'}">${v}</div>`
        ).join('')}
        <div class="col" style="position:absolute;top:0;bottom:0;left:76%;width:24%;background:rgba(59,130,246,.18);pointer-events:none;opacity:0"></div>
        <div class="row" style="position:absolute;left:0;right:0;top:50%;height:25%;background:rgba(250,204,21,.28);pointer-events:none;opacity:0"></div>
        <div class="hit" style="position:absolute;left:76%;top:50%;width:24%;height:25%;border:3px solid #2563EB;background:#FFFFFF;display:grid;place-items:center;color:#1D4ED8;font-size:3.6cqw;font-weight:900;pointer-events:none;opacity:0;box-sizing:border-box">5.8%</div>
      </div>
      <div class="tip" style="position:absolute;right:5%;top:3%;background:#2563EB;color:#fff;font-size:2.6cqw;font-weight:900;padding:1.2cqw 2.8cqw;border-radius:999px;opacity:0">3월 전환율 5.8% 최고!</div>
    </div>`);
    st.append(bg);
    const col = bg.querySelector('.col'), row = bg.querySelector('.row'), hit = bg.querySelector('.hit'), tip = bg.querySelector('.tip');
    const pr = prog(st, '#2563EB');
    return (t) => {
      col.style.opacity = String(eo(win(t, 0.25, 0.9)));
      row.style.opacity = String(eo(win(t, 1.1, 1.75)));
      hit.style.opacity = String(eo(win(t, 1.9, 2.4)));
      const p = ebk(win(t, 2.2, 2.8)); tip.style.opacity = String(clamp(p)); tip.style.transform = `translateY(${((1 - p) * 10).toFixed(1)}px)`;
      pr(t, 4.6);
    };
  }};

  // 11. F64: 중간 점검 — 정상 vs 흔한 오류
  P.F64 = { L: 4.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1E293B;overflow:hidden">
      <div style="position:absolute;left:0;right:0;top:7%;text-align:center;font-size:3.2cqw;font-weight:900;color:#F8FAFC">여기까지 이렇게 보이나요?</div>
      <div class="ok" style="position:absolute;left:6%;top:22%;width:41%;height:54%;background:#ECFDF5;border:2.5px solid #10B981;border-radius:10px;padding:2.5cqw;opacity:0">
        <div style="font-size:2.6cqw;font-weight:900;color:#059669">✓ 정상 화면</div>
        <div style="margin-top:2cqw;height:14%;width:80%;background:#A7F3D0;border-radius:4px"></div>
        <div style="margin-top:1.5cqw;height:36%;background:#FFFFFF;border:1px solid #6EE7B7;border-radius:6px;display:grid;place-items:center;font-size:2.4cqw;font-weight:900;color:#065F46">연결 완료 200 OK</div>
      </div>
      <div class="er" style="position:absolute;right:6%;top:22%;width:41%;height:54%;background:#FEF2F2;border:2.5px solid #EF4444;border-radius:10px;padding:2.5cqw;opacity:0">
        <div style="font-size:2.6cqw;font-weight:900;color:#DC2626">✖ 흔한 오류</div>
        <div style="margin-top:2cqw;height:14%;width:80%;background:#FECACA;border-radius:4px"></div>
        <div style="margin-top:1.5cqw;height:36%;background:#FFFFFF;border:1px solid #FCA5A5;border-radius:6px;display:grid;place-items:center;font-size:2.4cqw;font-weight:900;color:#B91C1C">키 누락 401</div>
      </div>
      <div class="fx" style="position:absolute;left:8%;right:8%;bottom:7%;background:#FEF08A;color:#713F12;border-radius:8px;padding:1.4cqw 2.8cqw;text-align:center;font-size:2.5cqw;font-weight:900;opacity:0">해결 · .env 파일 저장 후 서버 재시작</div>
    </div>`);
    st.append(bg);
    const ok = bg.querySelector('.ok'), er = bg.querySelector('.er'), fx = bg.querySelector('.fx');
    const pr = prog(st, '#10B981');
    return (t) => {
      ok.style.opacity = String(eo(win(t, 0.25, 0.9)));
      er.style.opacity = String(eo(win(t, 1.0, 1.65)));
      fx.style.opacity = String(eo(win(t, 1.9, 2.6)));
      pr(t, 4.6);
    };
  }};

  // 12. F65: 화면 구역 지도
  P.F65 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F1F5F9;overflow:hidden">
      <div style="position:absolute;left:4%;top:9%;width:58%;height:80%;background:#FFFFFF;border:1.5px solid #CBD5E1;border-radius:9px;overflow:hidden">
        <div style="height:16%;background:#E2E8F0"></div>
        <div style="position:absolute;left:0;top:16%;bottom:0;width:28%;background:#F8FAFC;border-right:1px solid #E2E8F0"></div>
        <div class="z1" style="position:absolute;left:2%;top:2%;right:2%;height:13%;border:2px dashed #2563EB;border-radius:4px;opacity:0"><span style="position:absolute;left:3px;top:1px;background:#2563EB;color:#fff;font-size:2cqw;font-weight:900;padding:0 5px;border-radius:999px">1</span></div>
        <div class="z2" style="position:absolute;left:2%;top:18%;width:25%;bottom:4%;border:2px dashed #059669;border-radius:4px;opacity:0"><span style="position:absolute;left:3px;top:3px;background:#059669;color:#fff;font-size:2cqw;font-weight:900;padding:0 5px;border-radius:999px">2</span></div>
        <div class="z3" style="position:absolute;left:31%;top:20%;right:4%;bottom:4%;border:2px dashed #D97706;border-radius:4px;opacity:0"><span style="position:absolute;left:3px;top:3px;background:#D97706;color:#fff;font-size:2cqw;font-weight:900;padding:0 5px;border-radius:999px">3</span></div>
      </div>
      ${[['#2563EB', '1 상단 도구줄'], ['#059669', '2 좌측 파일목록'], ['#D97706', '3 메인 작업창']].map(([c, lb], i) =>
        `<div class="m${i}" style="position:absolute;right:4%;top:${16 + i * 24}%;width:32%;background:#FFFFFF;border-left:4px solid ${c};border-radius:7px;padding:2cqw 2.4cqw;font-size:2.4cqw;font-weight:900;color:#0F172A;box-shadow:0 4px 10px rgba(0,0,0,.07);opacity:0">${lb}</div>`
      ).join('')}
    </div>`);
    st.append(bg);
    const zs = ['.z1', '.z2', '.z3'].map((s) => bg.querySelector(s)), ms = [0, 1, 2].map((i) => bg.querySelector(`.m${i}`));
    const pr = prog(st, '#2563EB');
    return (t) => {
      [0, 1, 2].forEach((i) => {
        const p = eo(win(t, 0.25 + i * 0.9, 0.95 + i * 0.9));
        zs[i].style.opacity = String(p); ms[i].style.opacity = String(p); ms[i].style.transform = `translateX(${((1 - p) * 18).toFixed(1)}px)`;
      });
      pr(t, 4.8);
    };
  }};

  // 13. F67: 돋보기 확대 렌즈
  P.F67 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1E293B;overflow:hidden">
      <img src="./frames/ph_ceramic.svg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.82)"/>
      <svg viewBox="0 0 320 180" style="position:absolute;inset:0;width:100%;height:100%">
        <line class="cn" x1="126" y1="84" x2="196" y2="86" stroke="#FFFFFF" stroke-width="2.5" stroke-dasharray="6 4" opacity="0"/>
        <circle class="sm" cx="106" cy="84" r="20" fill="rgba(255,255,255,.15)" stroke="#FDE047" stroke-width="3" opacity="0"/>
      </svg>
      <div class="lg" style="position:absolute;right:7%;top:11%;width:42%;aspect-ratio:1/1;border-radius:50%;border:4px solid #FDE047;overflow:hidden;box-shadow:0 12px 28px rgba(0,0,0,.45);opacity:0">
        <img src="./frames/ph_ceramic.svg" style="width:230%;height:230%;object-fit:cover;transform:translate(-18%,-18%)"/>
      </div>
    </div>`);
    st.append(bg);
    const sm = bg.querySelector('.sm'), cn = bg.querySelector('.cn'), lg = bg.querySelector('.lg');
    const pr = prog(st, '#FDE047');
    return (t) => {
      sm.setAttribute('opacity', String(eo(win(t, 0.25, 0.85))));
      cn.setAttribute('opacity', String(eo(win(t, 0.8, 1.3))));
      const p = ebk(win(t, 1.0, 1.8)); lg.style.opacity = String(clamp(p)); lg.style.transform = `scale(${(0.4 + p * 0.6).toFixed(2)})`;
      pr(t, 4.5);
    };
  }};

  // ==================== tvcap 자막 20종 (인물/장면 배경 위 실제 방송 위치) ====================

  // 14. F21: 인터뷰 자막
  P.F21 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#334155,#1E293B);overflow:hidden">
      ${speakerSvg('32%', '#1E3A8A', '#0F172A')}
      <div class="nm" style="position:absolute;left:7%;bottom:26%;background:#F59E0B;color:#1C1917;font-size:2.6cqw;font-weight:900;padding:1cqw 2.8cqw;border-radius:5px;opacity:0">박지민 대표 · 도예 공방</div>
      <div class="qt" style="position:absolute;left:7%;right:7%;bottom:8%;background:rgba(15,23,42,.88);color:#FFFFFF;border-left:4px solid #F59E0B;border-radius:6px;padding:2cqw 3cqw;font-size:3.1cqw;font-weight:800;opacity:0">“자동 주문 정리 덕분에 작업 시간이 배로 늘었어요”</div>
    </div>`);
    st.append(bg);
    const nm = bg.querySelector('.nm'), qt = bg.querySelector('.qt');
    const pr = prog(st, '#F59E0B');
    return (t) => {
      const p1 = eo(win(t, 0.2, 0.85)); nm.style.opacity = String(p1); nm.style.transform = `translateX(${((1 - p1) * -22).toFixed(1)}px)`;
      const p2 = eo(win(t, 0.8, 1.5)); qt.style.opacity = String(p2); qt.style.transform = `translateY(${((1 - p2) * 14).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 15. F28: 요점 한 줄 띠
  P.F28 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(150deg,#2D3A4B,#17202A);overflow:hidden">
      ${speakerSvg('10%', '#0F766E', '#1C1917')}
      <div style="position:absolute;right:8%;top:14%;width:40%;height:46%;background:rgba(255,255,255,.08);border-radius:8px;border:1px solid rgba(255,255,255,.14)"></div>
      <div class="bar" style="position:absolute;left:0;right:0;bottom:8%;height:19%;background:rgba(15,23,42,.92);display:flex;align-items:center;gap:2.5cqw;padding:0 5%;clip-path:inset(0 100% 0 0)">
        <span style="background:#EF4444;color:#fff;font-size:2.5cqw;font-weight:900;padding:1cqw 2.4cqw;border-radius:5px;flex:none">핵심</span>
        <span style="color:#FFFFFF;font-size:3cqw;font-weight:800;white-space:nowrap">질문은 짧게, 원하는 출력 형식은 구체적으로!</span>
      </div>
    </div>`);
    st.append(bg);
    const bar = bg.querySelector('.bar');
    const pr = prog(st, '#EF4444');
    return (t) => {
      bar.style.clipPath = `inset(0 ${(100 - eo(win(t, 0.25, 1.25)) * 100).toFixed(1)}% 0 0)`;
      pr(t, 4.5);
    };
  }};

  // 16. F31: 단어 강조 자막
  P.F31 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const words = ['오늘', '배울', '핵심은', '자동화', '설계입니다'];
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#3B4B5E,#1B2432);overflow:hidden">
      ${speakerSvg('32%', '#4F46E5', '#1C1917')}
      <div style="position:absolute;left:6%;right:6%;bottom:10%;background:rgba(15,23,42,.86);border-radius:10px;padding:2.2cqw 2.8cqw;display:flex;justify-content:center;gap:1.6cqw;flex-wrap:nowrap">
        ${words.map((w, i) => `<span class="w${i}" style="font-size:3.2cqw;font-weight:900;color:#F8FAFC;padding:0.6cqw 1.6cqw;border-radius:6px">${w}</span>`).join('')}
      </div>
    </div>`);
    st.append(bg);
    const ws = words.map((_, i) => bg.querySelector(`.w${i}`));
    const pr = prog(st, '#FACC15');
    return (t) => {
      const idx = Math.min(words.length - 1, Math.floor(win(t, 0.3, 3.8) * words.length));
      ws.forEach((el, i) => {
        const on = t >= 0.3 && i === idx;
        el.style.background = on ? '#FACC15' : 'transparent';
        el.style.color = on ? '#0F172A' : '#F8FAFC';
      });
      pr(t, 4.5);
    };
  }};

  // 17. F32: 소리 자막
  P.F32 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(145deg,#3F3F46,#18181B);overflow:hidden">
      ${speakerSvg('20%', '#B45309', '#1C1917')}
      <div class="s1" style="position:absolute;right:8%;top:16%;background:rgba(255,255,255,.94);color:#0F172A;border-radius:999px;padding:1.6cqw 3.4cqw;font-size:3cqw;font-weight:900;box-shadow:0 8px 18px rgba(0,0,0,.28);opacity:0">👏 [짝짝짝 박수]</div>
      <div class="s2" style="position:absolute;right:12%;top:40%;background:#FEF08A;color:#713F12;border-radius:999px;padding:1.6cqw 3.4cqw;font-size:3cqw;font-weight:900;box-shadow:0 8px 18px rgba(0,0,0,.28);opacity:0">😆 [함께 웃음]</div>
    </div>`);
    st.append(bg);
    const s1 = bg.querySelector('.s1'), s2 = bg.querySelector('.s2');
    const pr = prog(st, '#FEF08A');
    return (t) => {
      const p1 = ebk(win(t, 0.3, 1.0)); s1.style.opacity = String(clamp(p1)); s1.style.transform = `scale(${(0.6 + p1 * 0.4).toFixed(2)})`;
      const p2 = ebk(win(t, 1.6, 2.3)); s2.style.opacity = String(clamp(p2)); s2.style.transform = `scale(${(0.6 + p2 * 0.4).toFixed(2)})`;
      pr(t, 4.5);
    };
  }};

  // 18. F33: 기대 → 현실 반전 자막
  P.F33 = { L: 4.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#374151,#111827);overflow:hidden">
      ${speakerSvg('8%', '#475569', '#0F172A')}
      <div class="ex" style="position:absolute;left:42%;right:6%;top:22%;background:rgba(255,255,255,.92);color:#334155;border-radius:9px;padding:2.2cqw 3cqw;font-size:3.1cqw;font-weight:900;text-align:center;opacity:0">
        기대 · 5분이면 끝나겠지
        <span class="stk" style="position:absolute;left:8%;right:8%;top:50%;height:4px;background:#EF4444;transform-origin:left center;transform:scaleX(0)"></span>
      </div>
      <div class="rl" style="position:absolute;left:40%;right:5%;bottom:16%;background:#DC2626;color:#FEF08A;border:2.5px solid #fff;border-radius:10px;padding:2.6cqw 3cqw;font-size:3.4cqw;font-weight:900;text-align:center;box-shadow:0 10px 24px rgba(0,0,0,.4);opacity:0">현실 · 오류 수정만 2시간!</div>
    </div>`);
    st.append(bg);
    const ex = bg.querySelector('.ex'), stL = bg.querySelector('.stk'), rl = bg.querySelector('.rl');
    const pr = prog(st, '#EF4444');
    return (t) => {
      ex.style.opacity = String(eo(win(t, 0.15, 0.7)));
      stL.style.transform = `scaleX(${eo(win(t, 1.0, 1.7)).toFixed(2)})`;
      const p = ebk(win(t, 1.85, 2.45)); rl.style.opacity = String(clamp(p)); rl.style.transform = `scale(${(1.7 - p * 0.7).toFixed(2)}) rotate(-2deg)`;
      pr(t, 4.6);
    };
  }};

  // 19. F34: 정지 화면 해설
  P.F34 = { L: 4.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#111827;overflow:hidden">
      <div class="sc" style="position:absolute;inset:0">
        <img src="./frames/bg_hall.svg" style="width:100%;height:100%;object-fit:cover"/>
        ${speakerSvg('8%', '#2563EB', '#1C1917')}
      </div>
      <div class="ps" style="position:absolute;left:5%;top:9%;background:#EF4444;color:#fff;font-size:2.8cqw;font-weight:900;padding:1.2cqw 3cqw;border-radius:999px;opacity:0">❚❚ 잠깐!</div>
      <div class="cd" style="position:absolute;right:5%;top:22%;width:48%;background:#FFFFFF;border-left:5px solid #EF4444;border-radius:10px;padding:3cqw;box-shadow:0 12px 26px rgba(0,0,0,.35);opacity:0">
        <div style="font-size:2.4cqw;font-weight:900;color:#DC2626">놓치기 쉬운 포인트</div>
        <div style="font-size:2.9cqw;font-weight:800;color:#0F172A;margin-top:1.2cqw;line-height:1.45">방금 누른 저장 단추 옆의 체크박스를 꼭 켜야 합니다</div>
      </div>
    </div>`);
    st.append(bg);
    const sc = bg.querySelector('.sc'), ps = bg.querySelector('.ps'), cd = bg.querySelector('.cd');
    const pr = prog(st, '#EF4444');
    return (t) => {
      const fz = eo(win(t, 0.5, 1.1));
      sc.style.filter = `grayscale(${(fz * 92).toFixed(0)}%) brightness(${(1 - fz * 0.2).toFixed(2)})`;
      ps.style.opacity = String(fz);
      const p = eo(win(t, 1.0, 1.8)); cd.style.opacity = String(p); cd.style.transform = `translateX(${((1 - p) * 28).toFixed(1)}px)`;
      pr(t, 4.6);
    };
  }};

  // 20. F35: 시간·장소 자막
  P.F35 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;overflow:hidden">
      <img src="./frames/bg_hall.svg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.82)"/>
      <div class="tg" style="position:absolute;left:5%;top:10%;background:rgba(15,23,42,.88);border:1.5px solid #38BDF8;border-radius:10px;padding:1.8cqw 3cqw;display:flex;align-items:center;gap:2.2cqw;opacity:0">
        <svg viewBox="0 0 28 28" style="width:7cqw;height:7cqw;flex:none"><circle cx="14" cy="14" r="11" fill="none" stroke="#38BDF8" stroke-width="2.5"/><line x1="14" y1="14" x2="14" y2="8" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><line class="hd" x1="14" y1="14" x2="20" y2="14" stroke="#FACC15" stroke-width="2" stroke-linecap="round"/></svg>
        <div><div style="font-size:3cqw;font-weight:900;color:#FFFFFF">3시간 후</div><div style="font-size:2.2cqw;font-weight:700;color:#7DD3FC">2층 실습실</div></div>
      </div>
    </div>`);
    st.append(bg);
    const tg = bg.querySelector('.tg'), hd = bg.querySelector('.hd');
    const pr = prog(st, '#38BDF8');
    return (t) => {
      const p = eo(win(t, 0.2, 0.9)); tg.style.opacity = String(p); tg.style.transform = `translateX(${((1 - p) * -22).toFixed(1)}px)`;
      hd.setAttribute('transform', `rotate(${(eo(win(t, 0.4, 3.6)) * 360).toFixed(1)} 14 14)`);
      pr(t, 4.5);
    };
  }};

  // 21. F36: 빨리감기 표시 + 실제 걸린 시간
  P.F36 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1E293B;overflow:hidden">
      <div style="position:absolute;left:6%;right:6%;top:18%;bottom:14%;background:#FFFFFF;border-radius:9px;padding:3cqw;overflow:hidden">
        <div class="bar" style="height:100%;width:0%;background:linear-gradient(90deg,#DBEAFE,#93C5FD);border-radius:6px"></div>
      </div>
      <div style="position:absolute;right:5%;top:8%;background:#0F172A;border:1.5px solid #22C55E;border-radius:9px;padding:1.6cqw 2.8cqw;display:flex;align-items:center;gap:2cqw;box-shadow:0 8px 18px rgba(0,0,0,.3)">
        <span style="color:#FACC15;font-size:2.7cqw;font-weight:900">▶▶ ×8</span>
        <span class="tm" style="color:#FFFFFF;font-family:monospace;font-size:3cqw;font-weight:900">00:00</span>
        <span class="dn" style="background:#16A34A;color:#fff;font-size:2.2cqw;font-weight:900;padding:1px 6px;border-radius:4px;opacity:0">완료 ✓</span>
      </div>
    </div>`);
    st.append(bg);
    const bar = bg.querySelector('.bar'), tm = bg.querySelector('.tm'), dn = bg.querySelector('.dn');
    const pr = prog(st, '#22C55E');
    return (t) => {
      const p = eo(win(t, 0.2, 3.0));
      bar.style.width = `${(p * 100).toFixed(1)}%`;
      const sec = Math.round(p * (14 * 60 + 20));
      tm.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
      dn.style.opacity = String(eo(win(t, 3.0, 3.5)));
      pr(t, 4.5);
    };
  }};

  // 22. F37: 잠시 후 예고
  P.F37 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#334155,#1E293B);overflow:hidden">
      ${speakerSvg('8%', '#6D28D9', '#0F172A')}
      <div class="nx" style="position:absolute;right:5%;bottom:11%;width:44%;background:#0F172A;border:2px solid #A78BFA;border-radius:10px;overflow:hidden;box-shadow:0 12px 24px rgba(0,0,0,.4);opacity:0">
        <div style="background:#7C3AED;color:#fff;font-size:2.3cqw;font-weight:900;padding:1cqw 2.2cqw;display:flex;justify-content:space-between"><span>잠시 후</span><span>3분 뒤</span></div>
        <img src="./frames/ph_bag.svg" style="width:100%;height:19cqw;object-fit:cover;display:block"/>
        <div style="padding:1.4cqw 2.2cqw;font-size:2.4cqw;font-weight:800;color:#F8FAFC">실제 쇼핑몰 적용 결과 공개</div>
      </div>
    </div>`);
    st.append(bg);
    const nx = bg.querySelector('.nx');
    const pr = prog(st, '#A78BFA');
    return (t) => {
      const p = ebk(win(t, 0.4, 1.2)); nx.style.opacity = String(clamp(p)); nx.style.transform = `translateX(${((1 - p) * 34).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 23. F38: 편집자 주
  P.F38 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#2F3E46,#1B262C);overflow:hidden">
      <div style="position:absolute;inset:0;transform:translateY(20%)">${speakerSvg('32%', '#0F766E', '#1C1917')}</div>
      <div class="ed" style="position:absolute;left:10%;right:10%;top:7%;background:#FEFCE8;border:2px solid #EAB308;border-radius:10px;padding:2cqw 3cqw;box-shadow:0 10px 22px rgba(0,0,0,.28);opacity:0">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:2.4cqw;font-weight:900;color:#B45309">✏️ 편집자 주</span>
          <span style="font-size:2cqw;font-weight:700;color:#78716C">2026.12 공식 문서 확인</span>
        </div>
        <div style="font-size:2.7cqw;font-weight:800;color:#1C1917;margin-top:1cqw">현재 버전에서는 무료 요금제도 동일하게 지원합니다</div>
      </div>
    </div>`);
    st.append(bg);
    const ed = bg.querySelector('.ed');
    const pr = prog(st, '#EAB308');
    return (t) => {
      const p = ebk(win(t, 0.3, 1.1)); ed.style.opacity = String(clamp(p)); ed.style.transform = `translateY(${((1 - p) * -28).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 24. F39: 말 번역 자막
  P.F39 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#334155,#0F172A);overflow:hidden">
      ${speakerSvg('32%', '#2563EB', '#1E293B')}
      <div class="o1" style="position:absolute;left:12%;right:12%;bottom:27%;text-align:center;font-size:2.4cqw;font-weight:700;color:#CBD5E1;opacity:0">방금 말 · “레포지토리에 커밋하고 푸시하세요”</div>
      <div class="o2" style="position:absolute;left:8%;right:8%;bottom:8%;background:rgba(15,23,42,.92);border:1.5px solid #38BDF8;border-radius:9px;padding:2cqw 3cqw;text-align:center;font-size:3.2cqw;font-weight:900;color:#FFFFFF;opacity:0">
        쉽게 말하면 · <span style="position:relative;color:#7DD3FC">작업 기록 저장 후 서버에 올리기<span class="ul" style="position:absolute;left:0;right:0;bottom:-2px;height:3px;background:#38BDF8;transform-origin:left;transform:scaleX(0)"></span></span>
      </div>
    </div>`);
    st.append(bg);
    const o1 = bg.querySelector('.o1'), o2 = bg.querySelector('.o2'), ul = bg.querySelector('.ul');
    const pr = prog(st, '#38BDF8');
    return (t) => {
      o1.style.opacity = String(eo(win(t, 0.2, 0.8)));
      const p2 = eo(win(t, 0.9, 1.5)); o2.style.opacity = String(p2); o2.style.transform = `translateY(${((1 - p2) * 14).toFixed(1)}px)`;
      ul.style.transform = `scaleX(${eo(win(t, 1.6, 2.4)).toFixed(2)})`;
      pr(t, 4.5);
    };
  }};

  // 25. F40: 사실 확인 판정 자막
  P.F40 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#1E293B,#0F172A);overflow:hidden">
      ${speakerSvg('4%', '#334155', '#0F172A')}
      <div style="position:absolute;right:5%;top:11%;width:58%;background:#FFFFFF;border-radius:11px;padding:3cqw;box-shadow:0 12px 26px rgba(0,0,0,.35)">
        <div style="font-size:2.9cqw;font-weight:900;color:#0F172A">“코딩 없이도 웹앱 배포 가능?”</div>
        <div style="display:flex;height:10px;border-radius:999px;overflow:hidden;margin-top:2.6cqw">
          <span style="flex:1;background:#22C55E"></span><span style="flex:1;background:#F59E0B"></span><span style="flex:1;background:#EF4444"></span>
        </div>
        <div class="nd" style="position:relative;height:14px;margin-top:2px"><span style="position:absolute;left:50%;transform:translateX(-50%);font-size:3cqw;color:#0F172A">▲</span></div>
        <div style="display:flex;justify-content:space-between;font-size:2cqw;font-weight:800;color:#64748B"><span>사실</span><span>절반만</span><span>아님</span></div>
        <div class="stmp" style="position:absolute;right:5%;top:8%;background:#16A34A;color:#fff;font-size:3.2cqw;font-weight:900;padding:1cqw 2.6cqw;border-radius:7px;border:2px solid #fff;opacity:0">사실!</div>
      </div>
    </div>`);
    st.append(bg);
    const nd = bg.querySelector('.nd span'), stmp = bg.querySelector('.stmp');
    const pr = prog(st, '#22C55E');
    return (t) => {
      const p = eo(win(t, 0.5, 1.8)); nd.style.left = `${(50 - p * 34).toFixed(1)}%`;
      const s = ebk(win(t, 1.9, 2.5)); stmp.style.opacity = String(clamp(s)); stmp.style.transform = `scale(${(1.8 - s * 0.8).toFixed(2)}) rotate(-8deg)`;
      pr(t, 4.8);
    };
  }};

  // 26. F41: 화자별 대화 자막
  P.F41 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#312E81,#1E1B4B);overflow:hidden">
      ${speakerSvg('4%', '#2563EB', '#0F172A')}
      ${speakerSvg('60%', '#059669', '#292524')}
      <div class="m1" style="position:absolute;left:6%;bottom:26%;max-width:62%;background:#2563EB;color:#fff;border-radius:10px 10px 10px 2px;padding:1.8cqw 2.8cqw;font-size:2.6cqw;font-weight:800;opacity:0">진행자 · 처음 시작할 때 어렵지 않았나요?</div>
      <div class="m2" style="position:absolute;right:6%;bottom:9%;max-width:62%;background:#10B981;color:#fff;border-radius:10px 10px 2px 10px;padding:1.8cqw 2.8cqw;font-size:2.6cqw;font-weight:800;opacity:0">대표 · 예시 하나 따라 하니 바로 감이 왔어요!</div>
    </div>`);
    st.append(bg);
    const m1 = bg.querySelector('.m1'), m2 = bg.querySelector('.m2');
    const pr = prog(st, '#10B981');
    return (t) => {
      const p1 = eo(win(t, 0.25, 0.95)), p2 = eo(win(t, 1.6, 2.3));
      m1.style.opacity = String(p1 * (1 - p2 * 0.45)); m1.style.transform = `translateY(${((1 - p1) * 16 - p2 * 10).toFixed(1)}px)`;
      m2.style.opacity = String(p2); m2.style.transform = `translateY(${((1 - p2) * 16).toFixed(1)}px)`;
      pr(t, 4.8);
    };
  }};

  // 27. F42: 화면 속 글자 자막
  P.F42 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#E2E8F0;overflow:hidden">
      <div style="position:absolute;left:7%;right:7%;top:12%;bottom:14%;background:#1E293B;border-radius:10px;padding:3cqw">
        <div style="display:flex;gap:3cqw">
          <span style="background:#334155;color:#E2E8F0;font-size:2.8cqw;font-weight:800;padding:1.4cqw 3cqw;border-radius:6px">Settings</span>
          <span style="background:#2563EB;color:#fff;font-size:2.8cqw;font-weight:800;padding:1.4cqw 3cqw;border-radius:6px">Export</span>
        </div>
      </div>
      <svg viewBox="0 0 320 180" style="position:absolute;inset:0;width:100%;height:100%">
        <g class="k1" opacity="0"><line x1="68" y1="60" x2="68" y2="96" stroke="#FACC15" stroke-width="2"/><rect x="34" y="96" width="68" height="24" rx="12" fill="#FACC15"/><text x="68" y="112" text-anchor="middle" fill="#0F172A" font-size="11" font-weight="900">설정</text></g>
        <g class="k2" opacity="0"><line x1="158" y1="60" x2="184" y2="96" stroke="#38BDF8" stroke-width="2"/><rect x="142" y="96" width="84" height="24" rx="12" fill="#38BDF8"/><text x="184" y="112" text-anchor="middle" fill="#0F172A" font-size="11" font-weight="900">내보내기</text></g>
      </svg>
    </div>`);
    st.append(bg);
    const k1 = bg.querySelector('.k1'), k2 = bg.querySelector('.k2');
    const pr = prog(st, '#FACC15');
    return (t) => {
      k1.setAttribute('opacity', String(eo(win(t, 0.35, 1.0))));
      k2.setAttribute('opacity', String(eo(win(t, 1.35, 2.0))));
      pr(t, 4.5);
    };
  }};

  // 28. F43: 따라 하기 띠
  P.F43 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const steps = ['파일', '내보내기', 'PDF 저장'];
    const bg = h(`<div class="fill" style="background:#F1F5F9;overflow:hidden">
      <div style="position:absolute;left:5%;right:5%;top:8%;bottom:28%;background:#FFFFFF;border:1.5px solid #CBD5E1;border-radius:9px"></div>
      <div style="position:absolute;left:0;right:0;bottom:7%;height:20%;background:#0F172A;display:flex;align-items:center;justify-content:center;gap:2cqw;padding:0 4%">
        ${steps.map((s, i) => `${i > 0 ? '<span style="color:#64748B;font-size:3.2cqw;font-weight:900">›</span>' : ''}
          <span class="sp${i}" style="background:#1E293B;color:#CBD5E1;border:1.5px solid #334155;border-radius:999px;padding:1.2cqw 3cqw;font-size:2.6cqw;font-weight:900">${s}</span>`).join('')}
      </div>
    </div>`);
    st.append(bg);
    const sps = steps.map((_, i) => bg.querySelector(`.sp${i}`));
    const pr = prog(st, '#10B981');
    return (t) => {
      const p = win(t, 0.3, 3.6);
      sps.forEach((el, i) => {
        const done = p > (i + 1) / 3;
        const cur = !done && p >= i / 3;
        el.textContent = done ? `✓ ${steps[i]}` : steps[i];
        el.style.background = done ? '#059669' : cur ? '#2563EB' : '#1E293B';
        el.style.color = done || cur ? '#FFFFFF' : '#94A3B8';
        el.style.borderColor = done ? '#34D399' : cur ? '#60A5FA' : '#334155';
      });
      pr(t, 4.8);
    };
  }};

  // 29. F44: 미션 카드
  P.F44 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1E1B4B;overflow:hidden">
      <img src="./frames/bg_hall.svg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(4px) brightness(.45)"/>
      <div class="mc" style="position:absolute;left:14%;right:14%;top:12%;background:#FFFFFF;border-top:5px solid #F59E0B;border-radius:12px;padding:3cqw 3.8cqw;box-shadow:0 16px 32px rgba(0,0,0,.45);opacity:0">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="background:#FEF3C7;color:#B45309;font-size:2.3cqw;font-weight:900;padding:1px 8px;border-radius:999px">실습 미션</span>
          <span style="font-size:2.3cqw;font-weight:900;color:#DC2626">⏱ 제한 5분</span>
        </div>
        <div style="font-size:3.5cqw;font-weight:900;color:#0F172A;margin-top:1.8cqw">내 가게 안내 문구 3줄 만들기</div>
        <div style="font-size:2.4cqw;color:#64748B;font-weight:700;margin-top:1cqw">조건 · 대표 메뉴와 위치 꼭 포함</div>
      </div>
      <div class="go" style="position:absolute;left:50%;bottom:10%;transform:translateX(-50%) scale(0);background:#EF4444;color:#fff;font-size:3.4cqw;font-weight:900;padding:1.4cqw 5cqw;border-radius:999px;border:2.5px solid #fff;box-shadow:0 8px 18px rgba(239,68,68,.45)">시작!</div>
    </div>`);
    st.append(bg);
    const mc = bg.querySelector('.mc'), go = bg.querySelector('.go');
    const pr = prog(st, '#F59E0B');
    return (t) => {
      const p1 = ebk(win(t, 0.25, 1.1)); mc.style.opacity = String(clamp(p1)); mc.style.transform = `translateY(${((1 - p1) * 32).toFixed(1)}px)`;
      const p2 = ebk(win(t, 2.0, 2.6)); go.style.transform = `translateX(-50%) scale(${p2.toFixed(2)})`;
      pr(t, 4.8);
    };
  }};

  // 30. F45: 점수·횟수 배지
  P.F45 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#334155,#1E293B);overflow:hidden">
      ${speakerSvg('14%', '#0284C7', '#0F172A')}
      <div style="position:absolute;right:6%;top:10%;background:#0F172A;border:2px solid #38BDF8;border-radius:11px;padding:2cqw 3.4cqw;text-align:center;box-shadow:0 10px 22px rgba(0,0,0,.35)">
        <div style="font-size:2.2cqw;font-weight:800;color:#7DD3FC">도전 횟수</div>
        <div class="cnt" style="font-size:6.2cqw;font-weight:900;color:#FFFFFF;line-height:1.1">1회</div>
      </div>
      <div class="p1" style="position:absolute;right:8%;top:42%;color:#FACC15;font-size:3.6cqw;font-weight:900;opacity:0">+1</div>
      <div class="win" style="position:absolute;right:6%;bottom:14%;background:#16A34A;color:#fff;font-size:2.8cqw;font-weight:900;padding:1.6cqw 3.2cqw;border-radius:999px;opacity:0">🎉 3번 만에 성공!</div>
    </div>`);
    st.append(bg);
    const cnt = bg.querySelector('.cnt'), p1 = bg.querySelector('.p1'), wn = bg.querySelector('.win');
    const pr = prog(st, '#38BDF8');
    return (t) => {
      const n = t < 1.2 ? 1 : t < 2.4 ? 2 : 3;
      cnt.textContent = `${n}회`;
      const pulse = (t >= 1.2 && t < 1.8) ? win(t, 1.2, 1.8) : (t >= 2.4 && t < 3.0) ? win(t, 2.4, 3.0) : 0;
      p1.style.opacity = pulse > 0 ? String((1 - pulse).toFixed(2)) : '0';
      p1.style.transform = `translateY(${(-pulse * 18).toFixed(1)}px)`;
      wn.style.opacity = String(eo(win(t, 2.8, 3.4)));
      pr(t, 4.8);
    };
  }};

  // 31. F61: 인물 뒤 큰 제목 (뒤 초대형 글자 + 앞 인물 실루엣 레이어)
  P.F61 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#1E1B4B,#312E81);overflow:hidden">
      <div class="big" style="position:absolute;left:0;right:0;top:16%;text-align:center;font-size:21cqw;font-weight:900;letter-spacing:-.04em;color:#FACC15;line-height:1;opacity:0">자동화</div>
      <svg viewBox="0 0 160 180" style="position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:54%;height:92%;z-index:2;pointer-events:none">
        <circle cx="80" cy="54" r="26" fill="#D4A383"/><path d="M54 48 C58 20 102 20 106 48 C94 36 66 36 54 48 Z" fill="#0F172A"/>
        <path d="M22 180 C28 114 48 92 80 92 C112 92 132 114 138 180 Z" fill="#1E293B"/>
        <polygon points="68,92 80,118 92,92" fill="#F8FAFC"/>
      </svg>
    </div>`);
    st.append(bg);
    const big = bg.querySelector('.big');
    const pr = prog(st, '#FACC15');
    return (t) => {
      const p = eo(win(t, 0.25, 1.3));
      big.style.opacity = String(p); big.style.transform = `translateY(${((1 - p) * 32).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 32. F62: 갈림길 자막 — 건너뛰기 안내
  P.F62 = { L: 4.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#2C3E50,#1A252F);overflow:hidden">
      ${speakerSvg('4%', '#334155', '#0F172A')}
      <div class="sg" style="position:absolute;right:5%;top:10%;width:56%;background:#FFFFFF;border-radius:11px;padding:2.6cqw 3cqw;box-shadow:0 12px 26px rgba(0,0,0,.35);opacity:0">
        <div style="font-size:2.9cqw;font-weight:900;color:#0F172A;text-align:center">설치는 이미 하셨나요?</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:2cqw;margin-top:2.2cqw">
          <div class="a1" style="background:#EFF6FF;border:1.5px solid #3B82F6;border-radius:8px;padding:1.8cqw;text-align:center;opacity:0"><div style="font-size:2.3cqw;font-weight:900;color:#1D4ED8">← 처음부터</div><div style="font-size:2cqw;color:#64748B">00:30 설치</div></div>
          <div class="a2" style="background:#ECFDF5;border:1.5px solid #10B981;border-radius:8px;padding:1.8cqw;text-align:center;opacity:0"><div style="font-size:2.3cqw;font-weight:900;color:#059669">건너뛰기 →</div><div style="font-size:2cqw;color:#64748B">03:20 실습</div></div>
        </div>
      </div>
    </div>`);
    st.append(bg);
    const sg = bg.querySelector('.sg'), a1 = bg.querySelector('.a1'), a2 = bg.querySelector('.a2');
    const pr = prog(st, '#10B981');
    return (t) => {
      const p0 = ebk(win(t, 0.2, 0.9)); sg.style.opacity = String(clamp(p0)); sg.style.transform = `translateY(${((1 - p0) * -22).toFixed(1)}px)`;
      a1.style.opacity = String(eo(win(t, 1.0, 1.6)));
      a2.style.opacity = String(eo(win(t, 1.4, 2.0)));
      pr(t, 4.6);
    };
  }};

  // 33. F66: 현장 질문 카드 — Q 머리 자막
  P.F66 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#334155,#1E293B);overflow:hidden">
      <div style="position:absolute;inset:0;transform:translateY(20%)">${speakerSvg('32%', '#1D4ED8', '#0F172A')}</div>
      <div class="qb" style="position:absolute;left:5%;right:5%;top:8%;background:rgba(15,23,42,.92);border:1.5px solid #F59E0B;border-radius:999px;padding:1.6cqw 3cqw 1.6cqw 1.8cqw;display:flex;align-items:center;gap:2.2cqw;box-shadow:0 8px 20px rgba(0,0,0,.35);opacity:0">
        <span style="width:7cqw;height:7cqw;border-radius:50%;background:#F59E0B;color:#1C1917;display:grid;place-items:center;font-size:3.6cqw;font-weight:900;flex:none">Q</span>
        <span style="font-size:2.9cqw;font-weight:800;color:#FFFFFF">수강생 질문 · 무료 계정에서도 매일 자동 실행이 되나요?</span>
      </div>
    </div>`);
    st.append(bg);
    const qb = bg.querySelector('.qb');
    const pr = prog(st, '#F59E0B');
    return (t) => {
      const p = ebk(win(t, 0.2, 0.95)); qb.style.opacity = String(clamp(p)); qb.style.transform = `translateY(${((1 - p) * -24).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};
}
