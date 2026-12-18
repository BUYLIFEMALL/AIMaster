// © BUYLIFE (buylife.xyz). 바이브코딩 모션그래픽 바이블 — 방송 틀 1차 30종(F02~F51) 개별 그래픽·움직임
// 규칙: 공용 반복 금지, 글자를 가려도 물건·움직임이 보이게, 장면별 다양한 배경, 카드번호/영어 이름표 금지, .fill에 position:relative 금지
export function register(P, H) {
  const { h, eo, ebk, win, clamp } = H;
  const prog = (st, col) => {
    const b = h(`<div style="position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(0,0,0,.16);z-index:9"><div class="pf" style="height:100%;width:0%;background:${col}"></div></div>`);
    st.append(b);
    const f = b.querySelector('.pf');
    return (t, L) => { f.style.width = `${clamp(t / L) * 100}%`; };
  };

  // 1. F02: 왼쪽 사진 · 오른쪽 설명
  P.F02 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FAF7F2;overflow:hidden">
      <div class="ph" style="position:absolute;left:5%;top:11%;width:42%;height:76%;border-radius:10px;overflow:hidden;border:2px solid #E7E1D6;box-shadow:0 8px 20px rgba(0,0,0,.09);opacity:0">
        <img src="./frames/ph_ceramic.svg" style="width:100%;height:100%;object-fit:cover"/>
      </div>
      <div class="hd" style="position:absolute;left:52%;top:13%;right:5%;opacity:0">
        <div style="width:28%;height:4px;border-radius:2px;background:#D97706;margin-bottom:4px"></div>
        <div style="font-size:4.2cqw;font-weight:900;color:#1C1917">수공예 도자기 제작</div>
      </div>
      <div class="l1" style="position:absolute;left:52%;top:36%;right:5%;display:flex;align-items:center;gap:2cqw;opacity:0"><span style="width:5.5cqw;height:5.5cqw;border-radius:50%;background:#D97706;color:#fff;font-size:2.8cqw;font-weight:900;display:grid;place-items:center;flex:none">1</span><span style="font-size:2.9cqw;font-weight:700;color:#44403C">천연 백토 반죽·성형</span></div>
      <div class="l2" style="position:absolute;left:52%;top:53%;right:5%;display:flex;align-items:center;gap:2cqw;opacity:0"><span style="width:5.5cqw;height:5.5cqw;border-radius:50%;background:#D97706;color:#fff;font-size:2.8cqw;font-weight:900;display:grid;place-items:center;flex:none">2</span><span style="font-size:2.9cqw;font-weight:700;color:#44403C">1250도 가마 초벌 구이</span></div>
      <div class="l3" style="position:absolute;left:52%;top:70%;right:5%;display:flex;align-items:center;gap:2cqw;opacity:0"><span style="width:5.5cqw;height:5.5cqw;border-radius:50%;background:#D97706;color:#fff;font-size:2.8cqw;font-weight:900;display:grid;place-items:center;flex:none">3</span><span style="font-size:2.9cqw;font-weight:700;color:#44403C">무광 유약 마감 완성</span></div>
    </div>`);
    st.append(bg);
    const ph = bg.querySelector('.ph'), hd = bg.querySelector('.hd');
    const ls = ['.l1', '.l2', '.l3'].map((s) => bg.querySelector(s));
    const pr = prog(st, '#D97706');
    return (t) => {
      const p0 = eo(win(t, 0.1, 0.8));
      ph.style.opacity = String(p0); ph.style.transform = `translateX(${((1 - p0) * -28).toFixed(1)}px)`;
      const p1 = eo(win(t, 0.6, 1.2));
      hd.style.opacity = String(p1); hd.style.transform = `translateY(${((1 - p1) * 12).toFixed(1)}px)`;
      ls.forEach((el, i) => {
        const q = eo(win(t, 1.1 + i * 0.55, 1.7 + i * 0.55));
        el.style.opacity = String(q); el.style.transform = `translateX(${((1 - q) * 18).toFixed(1)}px)`;
      });
      pr(t, 4.5);
    };
  }};

  // 2. F03: 전·후 사진 2장 비교
  P.F03 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F1F5F9;overflow:hidden">
      <div class="c1" style="position:absolute;left:5%;top:11%;width:41%;height:64%;border-radius:10px;overflow:hidden;border:2px solid #CBD5E1;opacity:0">
        <img src="./frames/ph_bag.svg" style="width:100%;height:100%;object-fit:cover;filter:grayscale(92%) brightness(.82) contrast(.86)"/>
        <span style="position:absolute;left:6%;top:7%;background:#475569;color:#fff;font-size:2.6cqw;font-weight:900;padding:2px 8px;border-radius:999px">보정 전</span>
      </div>
      <div class="c2" style="position:absolute;right:5%;top:11%;width:41%;height:64%;border-radius:10px;overflow:hidden;border:2.5px solid #10B981;box-shadow:0 8px 20px rgba(16,185,129,.2);opacity:0">
        <img src="./frames/ph_bag.svg" style="width:100%;height:100%;object-fit:cover;filter:saturate(1.22) contrast(1.06)"/>
        <span style="position:absolute;left:6%;top:7%;background:#059669;color:#fff;font-size:2.6cqw;font-weight:900;padding:2px 8px;border-radius:999px">보정 후</span>
      </div>
      <div class="ar" style="position:absolute;left:50%;top:43%;transform:translate(-50%,-50%) scale(0);width:8cqw;height:8cqw;border-radius:50%;background:#0F172A;color:#34D399;display:grid;place-items:center;font-size:4.2cqw;font-weight:900">→</div>
      <div class="sum" style="position:absolute;left:10%;right:10%;bottom:8%;background:#FFFFFF;border:1.5px solid #CBD5E1;border-radius:999px;padding:4px 12px;text-align:center;font-size:2.9cqw;font-weight:800;color:#0F172A;opacity:0">같은 상품 사진도 색감·조명 보정만으로 클릭률 상승</div>
    </div>`);
    st.append(bg);
    const c1 = bg.querySelector('.c1'), c2 = bg.querySelector('.c2'), ar = bg.querySelector('.ar'), sum = bg.querySelector('.sum');
    const pr = prog(st, '#10B981');
    return (t) => {
      const p1 = eo(win(t, 0.1, 0.9)); c1.style.opacity = String(p1); c1.style.transform = `translateX(${((1 - p1) * -32).toFixed(1)}px)`;
      const p2 = eo(win(t, 0.7, 1.5)); c2.style.opacity = String(p2); c2.style.transform = `translateX(${((1 - p2) * 32).toFixed(1)}px)`;
      const p3 = ebk(win(t, 1.4, 2.0)); ar.style.transform = `translate(-50%,-50%) scale(${p3.toFixed(2)})`;
      const p4 = eo(win(t, 2.0, 2.7)); sum.style.opacity = String(p4); sum.style.transform = `translateY(${((1 - p4) * 12).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 3. F04: 사진 격자 + 이름표
  P.F04 = { L: 4.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFFDF7;overflow:hidden">
      <div class="g1" style="position:absolute;left:6%;top:8%;width:42%;height:39%;border-radius:9px;overflow:hidden;border:1.5px solid #E5E7EB;opacity:0"><img src="./frames/ph_ceramic.svg" style="width:100%;height:100%;object-fit:cover"/><span style="position:absolute;left:5%;bottom:7%;background:rgba(15,23,42,.82);color:#fff;font-size:2.4cqw;font-weight:800;padding:2px 7px;border-radius:5px">공방 작업</span></div>
      <div class="g2" style="position:absolute;right:6%;top:8%;width:42%;height:39%;border-radius:9px;overflow:hidden;border:1.5px solid #E5E7EB;opacity:0"><img src="./frames/ph_salad.svg" style="width:100%;height:100%;object-fit:cover"/><span style="position:absolute;left:5%;bottom:7%;background:rgba(15,23,42,.82);color:#fff;font-size:2.4cqw;font-weight:800;padding:2px 7px;border-radius:5px">식단 메뉴</span></div>
      <div class="g3" style="position:absolute;left:6%;bottom:10%;width:42%;height:39%;border-radius:9px;overflow:hidden;border:1.5px solid #E5E7EB;opacity:0"><img src="./frames/ph_bag.svg" style="width:100%;height:100%;object-fit:cover"/><span style="position:absolute;left:5%;bottom:7%;background:rgba(15,23,42,.82);color:#fff;font-size:2.4cqw;font-weight:800;padding:2px 7px;border-radius:5px">매장 진열</span></div>
      <div class="g4" style="position:absolute;right:6%;bottom:10%;width:42%;height:39%;border-radius:9px;overflow:hidden;border:1.5px solid #E5E7EB;opacity:0"><img src="./frames/ph_parcel.svg" style="width:100%;height:100%;object-fit:cover"/><span style="position:absolute;left:5%;bottom:7%;background:rgba(15,23,42,.82);color:#fff;font-size:2.4cqw;font-weight:800;padding:2px 7px;border-radius:5px">배송 포장</span></div>
    </div>`);
    st.append(bg);
    const gs = ['.g1', '.g2', '.g3', '.g4'].map((s) => bg.querySelector(s));
    const pr = prog(st, '#2563EB');
    return (t) => {
      gs.forEach((g, i) => {
        const p = ebk(win(t, 0.15 + i * 0.55, 0.8 + i * 0.55));
        g.style.opacity = String(clamp(p)); g.style.transform = `scale(${(0.75 + p * 0.25).toFixed(2)})`;
      });
      pr(t, 4.6);
    };
  }};

  // 4. F05: 사진 액자 + 캡션 상자
  P.F05 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:radial-gradient(circle at 30% 30%,#E0E7FF,#CBD5E1);overflow:hidden">
      <div class="fr" style="position:absolute;left:18%;top:10%;width:56%;height:74%;background:#FFFFFF;padding:2.5cqw 2.5cqw 5cqw;border-radius:6px;box-shadow:0 14px 28px rgba(15,23,42,.22);opacity:0">
        <img src="./frames/ph_salad.svg" style="width:100%;height:100%;object-fit:cover;border-radius:3px"/>
      </div>
      <div class="cp" style="position:absolute;right:7%;bottom:12%;width:46%;background:#1E293B;color:#fff;border-left:4px solid #F59E0B;border-radius:7px;padding:2.2cqw 3cqw;box-shadow:0 10px 22px rgba(0,0,0,.28);opacity:0">
        <div style="font-size:3cqw;font-weight:900">제철 채소 브런치</div>
        <div style="font-size:2.2cqw;color:#CBD5E1;margin-top:2px">자료 제공 · 사내 촬영팀</div>
      </div>
    </div>`);
    st.append(bg);
    const fr = bg.querySelector('.fr'), cp = bg.querySelector('.cp');
    const pr = prog(st, '#F59E0B');
    return (t) => {
      const p1 = ebk(win(t, 0.15, 1.0));
      fr.style.opacity = String(clamp(p1));
      fr.style.transform = `translateY(${((1 - p1) * -22).toFixed(1)}px) rotate(${(-5 + p1 * 3).toFixed(1)}deg)`;
      const p2 = eo(win(t, 1.2, 2.0));
      cp.style.opacity = String(p2); cp.style.transform = `translateX(${((1 - p2) * 28).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 5. F06: 그림 용어 카드
  P.F06 = { L: 4.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(135deg,#E2E8F0,#CBD5E1);overflow:hidden">
      <svg viewBox="0 0 120 180" style="position:absolute;left:2%;bottom:0;width:36%;height:92%">
        <circle cx="56" cy="54" r="22" fill="#D4A383"/><path d="M35 46 C38 24 76 24 77 48 C68 38 44 38 35 46 Z" fill="#1E293B"/>
        <path d="M16 180 C18 118 34 94 56 94 C78 94 94 118 96 180 Z" fill="#334155"/>
        <polygon points="48,94 56,112 64,94" fill="#F8FAFC"/>
      </svg>
      <div class="cd" style="position:absolute;right:5%;top:10%;width:57%;height:78%;background:#FFFFFF;border-radius:12px;border:1.5px solid #CBD5E1;padding:3cqw 3.5cqw;box-shadow:0 12px 26px rgba(15,23,42,.14);opacity:0">
        <div style="display:flex;align-items:center;gap:2.2cqw;margin-bottom:2cqw">
          <svg viewBox="0 0 36 36" style="width:9cqw;height:9cqw;flex:none"><rect width="36" height="36" rx="9" fill="#EEF2FF"/><circle cx="18" cy="18" r="9" fill="none" stroke="#4F46E5" stroke-width="3"/><circle cx="18" cy="18" r="3" fill="#4F46E5"/></svg>
          <div style="font-size:3.8cqw;font-weight:900;color:#1E1B4B">API 연동</div>
        </div>
        <div style="position:relative;font-size:2.7cqw;font-weight:700;color:#334155;line-height:1.45;padding:2px 4px">
          <span class="hl" style="position:absolute;left:0;top:0;bottom:0;width:0%;background:#FEF08A;border-radius:4px;z-index:0"></span>
          <span style="position:relative;z-index:1">프로그램끼리 주문을 주고받는 창구</span>
        </div>
        <div class="an" style="margin-top:2.5cqw;background:#F0FDF4;border:1px solid #BBF7D0;border-radius:8px;padding:1.8cqw 2.4cqw;font-size:2.4cqw;font-weight:800;color:#166534;opacity:0">비유 · 식당 홀과 주방의 주문서</div>
      </div>
    </div>`);
    st.append(bg);
    const cd = bg.querySelector('.cd'), hl = bg.querySelector('.hl'), an = bg.querySelector('.an');
    const pr = prog(st, '#4F46E5');
    return (t) => {
      const p1 = eo(win(t, 0.15, 0.85)); cd.style.opacity = String(p1); cd.style.transform = `translateY(${((1 - p1) * 24).toFixed(1)}px)`;
      hl.style.width = `${(eo(win(t, 1.0, 2.0)) * 100).toFixed(1)}%`;
      const p3 = eo(win(t, 2.2, 2.9)); an.style.opacity = String(p3); an.style.transform = `translateY(${((1 - p3) * 8).toFixed(1)}px)`;
      pr(t, 4.6);
    };
  }};

  // 6. F07: 단계 도해 1→2→3
  P.F07 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFFFFF">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <path class="a1" d="M84 82 L126 82" stroke="#94A3B8" stroke-width="4" stroke-linecap="round" stroke-dasharray="46" stroke-dashoffset="46"/>
        <polygon class="ah1" points="124,76 134,82 124,88" fill="#94A3B8" opacity="0"/>
        <path class="a2" d="M186 82 L228 82" stroke="#7C3AED" stroke-width="4" stroke-linecap="round" stroke-dasharray="46" stroke-dashoffset="46"/>
        <polygon class="ah2" points="226,76 236,82 226,88" fill="#7C3AED" opacity="0"/>
        <g class="n1" opacity="0"><circle cx="58" cy="82" r="24" fill="#F1F5F9" stroke="#64748B" stroke-width="3"/><text x="58" y="88" text-anchor="middle" fill="#0F172A" font-size="16" font-weight="900">1</text><text x="58" y="124" text-anchor="middle" fill="#475569" font-size="10.5" font-weight="800">자료 수집</text></g>
        <g class="n2" opacity="0"><circle cx="160" cy="82" r="24" fill="#EFF6FF" stroke="#3B82F6" stroke-width="3"/><text x="160" y="88" text-anchor="middle" fill="#1D4ED8" font-size="16" font-weight="900">2</text><text x="160" y="124" text-anchor="middle" fill="#1E40AF" font-size="10.5" font-weight="800">핵심 정리</text></g>
        <g class="n3" opacity="0"><circle class="ring" cx="262" cy="82" r="27" fill="#7C3AED" stroke="#DDD6FE" stroke-width="4"/><text x="262" y="88" text-anchor="middle" fill="#FFFFFF" font-size="17" font-weight="900">3</text><text x="262" y="126" text-anchor="middle" fill="#6D28D9" font-size="11" font-weight="900">자동 발행</text></g>
      </svg></div>`);
    st.append(bg);
    const n1 = bg.querySelector('.n1'), n2 = bg.querySelector('.n2'), n3 = bg.querySelector('.n3');
    const a1 = bg.querySelector('.a1'), ah1 = bg.querySelector('.ah1'), a2 = bg.querySelector('.a2'), ah2 = bg.querySelector('.ah2');
    const pr = prog(st, '#7C3AED');
    return (t) => {
      n1.setAttribute('opacity', String(eo(win(t, 0.1, 0.6))));
      const p1 = eo(win(t, 0.6, 1.2)); a1.setAttribute('stroke-dashoffset', String(46 * (1 - p1))); ah1.setAttribute('opacity', String(p1 > 0.8 ? 1 : 0));
      n2.setAttribute('opacity', String(eo(win(t, 1.2, 1.7))));
      const p2 = eo(win(t, 1.7, 2.3)); a2.setAttribute('stroke-dashoffset', String(46 * (1 - p2))); ah2.setAttribute('opacity', String(p2 > 0.8 ? 1 : 0));
      const p3 = ebk(win(t, 2.3, 3.0)); n3.setAttribute('opacity', String(clamp(p3)));
      n3.setAttribute('transform', `translate(262,82) scale(${(0.75 + p3 * 0.25).toFixed(2)}) translate(-262,-82)`);
      pr(t, 4.5);
    };
  }};

  // 7. F08: 핵심 3칸 요약
  P.F08 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F5F3FF;overflow:hidden">
      <div style="position:absolute;left:0;right:0;top:10%;text-align:center;font-size:3.5cqw;font-weight:900;color:#4C1D95">오늘의 핵심 3가지</div>
      <div class="k1" style="position:absolute;left:5%;top:26%;width:28%;height:60%;background:#FFFFFF;border-radius:11px;border-top:4px solid #7C3AED;box-shadow:0 8px 18px rgba(76,29,149,.09);padding:3cqw 2cqw;text-align:center;opacity:0"><div style="font-size:6cqw">🎯</div><div style="font-size:3.2cqw;font-weight:900;color:#1E1B4B;margin-top:2cqw">목표 명확히</div><div style="font-size:2.3cqw;color:#64748B;margin-top:1cqw">한 문장 정의</div></div>
      <div class="k2" style="position:absolute;left:36%;top:26%;width:28%;height:60%;background:#FFFFFF;border-radius:11px;border-top:4px solid #2563EB;box-shadow:0 8px 18px rgba(37,99,235,.09);padding:3cqw 2cqw;text-align:center;opacity:0"><div style="font-size:6cqw">🧩</div><div style="font-size:3.2cqw;font-weight:900;color:#1E1B4B;margin-top:2cqw">단계 나누기</div><div style="font-size:2.3cqw;color:#64748B;margin-top:1cqw">하나씩 검증</div></div>
      <div class="k3" style="position:absolute;right:5%;top:26%;width:28%;height:60%;background:#FFFFFF;border-radius:11px;border-top:4px solid #059669;box-shadow:0 8px 18px rgba(5,150,105,.09);padding:3cqw 2cqw;text-align:center;opacity:0"><div style="font-size:6cqw">🚀</div><div style="font-size:3.2cqw;font-weight:900;color:#1E1B4B;margin-top:2cqw">바로 실행</div><div style="font-size:2.3cqw;color:#64748B;margin-top:1cqw">결과로 개선</div></div>
    </div>`);
    st.append(bg);
    const ks = ['.k1', '.k2', '.k3'].map((s) => bg.querySelector(s));
    const pr = prog(st, '#7C3AED');
    return (t) => {
      ks.forEach((k, i) => {
        const p = ebk(win(t, 0.25 + i * 0.7, 1.0 + i * 0.7));
        k.style.opacity = String(clamp(p)); k.style.transform = `translateY(${((1 - p) * 28).toFixed(1)}px)`;
      });
      pr(t, 4.5);
    };
  }};

  // 8. F09: 관계도·마인드맵
  P.F09 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F0FDF4">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <path class="e1" d="M160 90 Q110 88 74 44" fill="none" stroke="#10B981" stroke-width="3" stroke-dasharray="110" stroke-dashoffset="110"/>
        <path class="e2" d="M160 90 Q210 88 246 44" fill="none" stroke="#0EA5E9" stroke-width="3" stroke-dasharray="110" stroke-dashoffset="110"/>
        <path class="e3" d="M160 90 Q110 92 74 138" fill="none" stroke="#F59E0B" stroke-width="3" stroke-dasharray="110" stroke-dashoffset="110"/>
        <path class="e4" d="M160 90 Q210 92 246 138" fill="none" stroke="#8B5CF6" stroke-width="3" stroke-dasharray="110" stroke-dashoffset="110"/>
        <g class="c0"><rect x="118" y="68" width="84" height="44" rx="22" fill="#065F46"/><text x="160" y="94" text-anchor="middle" fill="#fff" font-size="12" font-weight="900">영상 기획</text></g>
        <g class="b1" opacity="0"><rect x="26" y="24" width="76" height="30" rx="8" fill="#fff" stroke="#10B981" stroke-width="2"/><text x="64" y="43" text-anchor="middle" fill="#065F46" font-size="10.5" font-weight="800">대본 작성</text></g>
        <g class="b2" opacity="0"><rect x="218" y="24" width="76" height="30" rx="8" fill="#fff" stroke="#0EA5E9" stroke-width="2"/><text x="256" y="43" text-anchor="middle" fill="#0369A1" font-size="10.5" font-weight="800">자료 수집</text></g>
        <g class="b3" opacity="0"><rect x="26" y="124" width="76" height="30" rx="8" fill="#fff" stroke="#F59E0B" stroke-width="2"/><text x="64" y="143" text-anchor="middle" fill="#B45309" font-size="10.5" font-weight="800">자막 편집</text></g>
        <g class="b4" opacity="0"><rect x="218" y="124" width="76" height="30" rx="8" fill="#fff" stroke="#8B5CF6" stroke-width="2"/><text x="256" y="143" text-anchor="middle" fill="#6D28D9" font-size="10.5" font-weight="800">썸네일</text></g>
      </svg></div>`);
    st.append(bg);
    const es = ['.e1', '.e2', '.e3', '.e4'].map((s) => bg.querySelector(s));
    const bs = ['.b1', '.b2', '.b3', '.b4'].map((s) => bg.querySelector(s));
    const pr = prog(st, '#10B981');
    return (t) => {
      es.forEach((e, i) => {
        const p = eo(win(t, 0.25 + i * 0.65, 1.0 + i * 0.65));
        e.setAttribute('stroke-dashoffset', String(110 * (1 - p)));
        bs[i].setAttribute('opacity', String(eo(win(t, 0.75 + i * 0.65, 1.25 + i * 0.65))));
      });
      pr(t, 4.8);
    };
  }};

  // 9. F10: 체크리스트
  P.F10 = { L: 4.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(145deg,#DBEAFE,#EFF6FF);overflow:hidden">
      <svg viewBox="0 0 110 180" style="position:absolute;left:3%;bottom:0;width:33%;height:90%">
        <circle cx="52" cy="56" r="21" fill="#D8A788"/><path d="M31 50 C34 26 72 26 73 50 C64 40 40 40 31 50 Z" fill="#1E293B"/>
        <path d="M12 180 C16 118 30 96 52 96 C74 96 88 118 92 180 Z" fill="#1D4ED8"/>
      </svg>
      <div class="board" style="position:absolute;right:6%;top:10%;width:56%;height:78%;background:#FFFFFF;border-radius:12px;border:1.5px solid #BFDBFE;padding:3cqw 3.5cqw;box-shadow:0 10px 24px rgba(37,99,235,.12);opacity:0">
        <div style="font-size:3.2cqw;font-weight:900;color:#1E3A8A;margin-bottom:2.4cqw">촬영 전 확인표</div>
        ${['마이크 녹음 확인', '배경 조명 점검', '대본 프롬프터'].map((txt, i) => `
          <div style="display:flex;align-items:center;gap:2.2cqw;margin-bottom:2.2cqw">
            <svg viewBox="0 0 24 24" style="width:6.2cqw;height:6.2cqw;flex:none"><rect x="2" y="2" width="20" height="20" rx="5" fill="#ECFDF5" stroke="#10B981" stroke-width="2"/><path class="ck${i}" d="M6.5 12.5 L10.5 16.5 L17.5 8" fill="none" stroke="#059669" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="22" stroke-dashoffset="22"/></svg>
            <span style="font-size:2.9cqw;font-weight:800;color:#1E293B">${txt}</span>
          </div>`).join('')}
      </div>
    </div>`);
    st.append(bg);
    const board = bg.querySelector('.board');
    const cks = [0, 1, 2].map((i) => bg.querySelector(`.ck${i}`));
    const pr = prog(st, '#10B981');
    return (t) => {
      const p0 = eo(win(t, 0.1, 0.75));
      board.style.opacity = String(p0); board.style.transform = `translateX(${((1 - p0) * 26).toFixed(1)}px)`;
      cks.forEach((ck, i) => { ck.setAttribute('stroke-dashoffset', String(22 * (1 - eo(win(t, 0.9 + i * 0.85, 1.55 + i * 0.85))))); });
      pr(t, 4.6);
    };
  }};

  // 10. F11: 강사 작게 + 자료 크게
  P.F11 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFFFFF;overflow:hidden">
      <div style="position:absolute;left:4%;top:7%;right:4%;bottom:10%;background:#F8FAFC;border:1.5px solid #CBD5E1;border-radius:10px;padding:3cqw">
        <div style="font-size:3.4cqw;font-weight:900;color:#0F172A">월별 전환율 추이</div>
        <svg viewBox="0 0 280 100" style="width:76%;height:70%;margin-top:1cqw">
          <line x1="16" y1="86" x2="266" y2="86" stroke="#CBD5E1" stroke-width="2"/>
          <path class="ln" d="M24 74 L84 62 L144 46 L204 34 L256 16" fill="none" stroke="#2563EB" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="280" stroke-dashoffset="280"/>
          <circle cx="256" cy="16" r="5" fill="#EF4444"/>
        </svg>
      </div>
      <div class="pip" style="position:absolute;right:5%;bottom:11%;width:30%;aspect-ratio:16/10;border-radius:9px;overflow:hidden;border:2.5px solid #2563EB;background:linear-gradient(160deg,#334155,#0F172A);box-shadow:0 8px 18px rgba(0,0,0,.28);opacity:0">
        <svg viewBox="0 0 100 64" style="width:100%;height:100%">
          <circle cx="50" cy="23" r="11" fill="#D4A383"/><path d="M39 20 C41 10 60 10 61 20 Z" fill="#1E293B"/>
          <path d="M28 64 C30 43 39 36 50 36 C61 36 70 43 72 64 Z" fill="#3B82F6"/>
          <circle cx="88" cy="10" r="3.5" fill="#EF4444"/>
        </svg>
      </div>
    </div>`);
    st.append(bg);
    const ln = bg.querySelector('.ln'), pip = bg.querySelector('.pip');
    const pr = prog(st, '#2563EB');
    return (t) => {
      ln.setAttribute('stroke-dashoffset', String(280 * (1 - eo(win(t, 0.2, 2.2)))));
      const p = ebk(win(t, 0.6, 1.3)); pip.style.opacity = String(clamp(p)); pip.style.transform = `scale(${(0.7 + p * 0.3).toFixed(2)})`;
      pr(t, 4.5);
    };
  }};

  // 11. F12: 기사·문서 확대 + 형광펜
  P.F12 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#EAE4D8;overflow:hidden">
      <div class="doc" style="position:absolute;left:12%;top:8%;width:76%;height:84%;background:#FFFDF9;border:1px solid #D6CFC2;border-radius:6px;padding:3.5cqw 4.5cqw;box-shadow:0 8px 22px rgba(0,0,0,.12);transform-origin:50% 54%">
        <div style="font-size:3.6cqw;font-weight:900;color:#1C1917;border-bottom:2px solid #1C1917;padding-bottom:1.2cqw;margin-bottom:2.2cqw">2026 산업 동향 보고서</div>
        <div style="height:2cqw;width:92%;background:#E7E1D6;border-radius:2px;margin-bottom:1.6cqw"></div>
        <div style="height:2cqw;width:85%;background:#E7E1D6;border-radius:2px;margin-bottom:2.2cqw"></div>
        <div style="position:relative;font-size:2.9cqw;font-weight:800;color:#1C1917;line-height:1.4;padding:2px 4px">
          <span class="mk" style="position:absolute;left:0;top:0;bottom:0;width:0%;background:rgba(250,204,21,.75);border-radius:3px;z-index:0"></span>
          <span style="position:relative;z-index:1">자동화 도입 기업 생산성 2.4배 증가</span>
        </div>
        <div style="height:2cqw;width:88%;background:#E7E1D6;border-radius:2px;margin-top:2.2cqw"></div>
        <div style="height:2cqw;width:72%;background:#E7E1D6;border-radius:2px;margin-top:1.6cqw"></div>
      </div>
    </div>`);
    st.append(bg);
    const doc = bg.querySelector('.doc'), mk = bg.querySelector('.mk');
    const pr = prog(st, '#EAB308');
    return (t) => {
      const z = eo(win(t, 0.25, 1.8)); doc.style.transform = `scale(${(1 + z * 0.34).toFixed(2)})`;
      mk.style.width = `${(eo(win(t, 1.6, 2.8)) * 100).toFixed(1)}%`;
      pr(t, 4.8);
    };
  }};

  // 12. F13: 웹·앱 화면 캡처 + 강조 원
  P.F13 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#E2E8F0;overflow:hidden">
      <div style="position:absolute;left:6%;top:9%;right:6%;bottom:10%;background:#FFFFFF;border-radius:10px;border:1.5px solid #CBD5E1;overflow:hidden;box-shadow:0 10px 24px rgba(15,23,42,.12)">
        <div style="height:15%;background:#F1F5F9;border-bottom:1px solid #E2E8F0;display:flex;align-items:center;gap:5px;padding:0 10px">
          <span style="width:7px;height:7px;border-radius:50%;background:#F87171"></span><span style="width:7px;height:7px;border-radius:50%;background:#FBBF24"></span><span style="width:7px;height:7px;border-radius:50%;background:#34D399"></span>
        </div>
        <div style="position:absolute;left:0;top:15%;bottom:0;width:24%;background:#F8FAFC;border-right:1px solid #E2E8F0"></div>
        <div style="position:absolute;left:30%;top:28%;width:40%;height:14%;background:#E2E8F0;border-radius:6px"></div>
        <div style="position:absolute;right:12%;top:46%;background:#2563EB;color:#fff;font-size:2.8cqw;font-weight:900;padding:1.8cqw 4cqw;border-radius:7px">저장하기</div>
      </div>
      <svg viewBox="0 0 320 180" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">
        <ellipse class="rc" cx="232" cy="96" rx="44" ry="22" fill="none" stroke="#EF4444" stroke-width="4" stroke-dasharray="230" stroke-dashoffset="230"/>
        <g class="tip" opacity="0"><rect x="136" y="34" width="122" height="26" rx="13" fill="#EF4444"/><text x="197" y="51" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="900">여기를 누르세요!</text></g>
      </svg>
    </div>`);
    st.append(bg);
    const rc = bg.querySelector('.rc'), tip = bg.querySelector('.tip');
    const pr = prog(st, '#EF4444');
    return (t) => {
      rc.setAttribute('stroke-dashoffset', String(230 * (1 - eo(win(t, 0.4, 1.5)))));
      tip.setAttribute('opacity', String(eo(win(t, 1.4, 2.0))));
      pr(t, 4.5);
    };
  }};

  // 13. F14: 발언 인용 카드
  P.F14 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#18181B,#27272A);overflow:hidden">
      <div class="qm" style="position:absolute;left:9%;top:10%;font-size:18cqw;line-height:.8;font-weight:900;color:#F59E0B;opacity:0">“</div>
      <div class="qt" style="position:absolute;left:14%;right:10%;top:31%;font-size:4.4cqw;font-weight:900;color:#FAFAFA;line-height:1.4;clip-path:inset(0 100% 0 0)">작은 자동화 하나가<br>하루 두 시간을 돌려줍니다</div>
      <div class="au" style="position:absolute;left:14%;bottom:15%;display:flex;align-items:center;gap:2.5cqw;opacity:0">
        <span style="width:9cqw;height:2px;background:#F59E0B"></span>
        <span style="font-size:2.9cqw;font-weight:700;color:#D4D4D8">김대표 · 운영 총괄</span>
      </div>
    </div>`);
    st.append(bg);
    const qm = bg.querySelector('.qm'), qt = bg.querySelector('.qt'), au = bg.querySelector('.au');
    const pr = prog(st, '#F59E0B');
    return (t) => {
      const p1 = ebk(win(t, 0.1, 0.7)); qm.style.opacity = String(clamp(p1)); qm.style.transform = `scale(${(0.6 + p1 * 0.4).toFixed(2)})`;
      const p2 = eo(win(t, 0.7, 2.1)); qt.style.clipPath = `inset(0 ${(100 - p2 * 100).toFixed(1)}% 0 0)`;
      const p3 = eo(win(t, 2.1, 2.8)); au.style.opacity = String(p3); au.style.transform = `translateY(${((1 - p3) * 10).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 14. F15: 자료 출처·표기 라벨
  P.F15 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;overflow:hidden">
      <img src="./frames/ph_fire.svg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"/>
      <div class="lb1" style="position:absolute;left:5%;top:9%;background:rgba(15,23,42,.84);color:#FDE047;border:1.5px solid rgba(253,224,71,.65);border-radius:999px;padding:1.4cqw 3.2cqw;font-size:2.7cqw;font-weight:900;opacity:0">✨ AI 생성 이미지</div>
      <div class="lb2" style="position:absolute;right:5%;bottom:11%;background:rgba(15,23,42,.86);color:#E2E8F0;border:1px solid rgba(255,255,255,.25);border-radius:7px;padding:1.4cqw 3cqw;font-size:2.4cqw;font-weight:700;opacity:0">출처 · BUYLIFE 자료실</div>
    </div>`);
    st.append(bg);
    const lb1 = bg.querySelector('.lb1'), lb2 = bg.querySelector('.lb2');
    const pr = prog(st, '#FDE047');
    return (t) => {
      const p1 = ebk(win(t, 0.3, 1.0)); lb1.style.opacity = String(clamp(p1)); lb1.style.transform = `translateY(${((1 - p1) * -14).toFixed(1)}px)`;
      const p2 = eo(win(t, 1.2, 1.9)); lb2.style.opacity = String(p2); lb2.style.transform = `translateX(${((1 - p2) * 18).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 15. F16: 큰 숫자 + 작은 막대
  P.F16 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(135deg,#334155,#1E293B);overflow:hidden">
      <svg viewBox="0 0 110 180" style="position:absolute;left:2%;bottom:0;width:36%;height:92%">
        <circle cx="52" cy="54" r="22" fill="#D4A383"/><path d="M31 46 C34 24 72 24 73 48 Z" fill="#0F172A"/>
        <path d="M12 180 C16 118 32 94 52 94 C72 94 88 118 92 180 Z" fill="#475569"/>
      </svg>
      <div class="dc" style="position:absolute;right:5%;top:10%;width:57%;height:78%;background:#0F172A;border:1.5px solid #38BDF8;border-radius:12px;padding:3cqw 3.8cqw;box-shadow:0 12px 26px rgba(0,0,0,.35);opacity:0">
        <div style="font-size:2.5cqw;font-weight:800;color:#7DD3FC">업무 시간 단축</div>
        <div class="num" style="font-size:10cqw;font-weight:900;color:#FFFFFF;line-height:1.1;margin:1cqw 0 2.2cqw">0%</div>
        ${[['자동화', '#38BDF8', 84], ['기존', '#64748B', 32]].map(([lb, col, pct], i) => `
          <div style="margin-bottom:1.8cqw"><div style="display:flex;justify-content:space-between;font-size:2.2cqw;color:#CBD5E1;font-weight:700"><span>${lb}</span><span>${pct}%</span></div>
          <div style="height:2.4cqw;background:#1E293B;border-radius:999px;overflow:hidden;margin-top:2px"><div class="br${i}" style="height:100%;width:0%;background:${col};border-radius:999px"></div></div></div>`).join('')}
      </div>
    </div>`);
    st.append(bg);
    const dc = bg.querySelector('.dc'), num = bg.querySelector('.num'), br0 = bg.querySelector('.br0'), br1 = bg.querySelector('.br1');
    const pr = prog(st, '#38BDF8');
    return (t) => {
      const p0 = eo(win(t, 0.1, 0.7)); dc.style.opacity = String(p0); dc.style.transform = `translateX(${((1 - p0) * 28).toFixed(1)}px)`;
      num.textContent = `${Math.round(eo(win(t, 0.6, 2.2)) * 84)}%`;
      br0.style.width = `${(eo(win(t, 1.1, 2.3)) * 84).toFixed(1)}%`;
      br1.style.width = `${(eo(win(t, 1.4, 2.5)) * 32).toFixed(1)}%`;
      pr(t, 4.5);
    };
  }};

  // 16. F17: 막대그래프 한 장
  P.F17 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const vals = [[38, '1분기', '#94A3B8'], [56, '2분기', '#94A3B8'], [72, '3분기', '#94A3B8'], [96, '4분기', '#7C3AED']];
    const bg = h(`<div class="fill" style="background:#FFFFFF">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <g stroke="#E2E8F0" stroke-width="1"><line x1="34" y1="40" x2="286" y2="40"/><line x1="34" y1="78" x2="286" y2="78"/><line x1="34" y1="116" x2="286" y2="116"/></g>
        <line x1="34" y1="146" x2="286" y2="146" stroke="#64748B" stroke-width="2"/>
        ${vals.map(([v, lb, col], i) => {
          const x = 52 + i * 60;
          return `<rect class="b${i}" x="${x}" y="146" width="36" height="0" rx="5" fill="${col}"/>
            <text class="v${i}" x="${x + 18}" y="140" text-anchor="middle" fill="${i === 3 ? '#6D28D9' : '#475569'}" font-size="11" font-weight="900">0</text>
            <text x="${x + 18}" y="164" text-anchor="middle" fill="#475569" font-size="10" font-weight="800">${lb}</text>`;
        }).join('')}
      </svg></div>`);
    st.append(bg);
    const bs = [0, 1, 2, 3].map((i) => bg.querySelector(`.b${i}`));
    const vs = [0, 1, 2, 3].map((i) => bg.querySelector(`.v${i}`));
    const pr = prog(st, '#7C3AED');
    return (t) => {
      vals.forEach(([v], i) => {
        const p = eo(win(t, 0.2 + i * 0.45, 1.3 + i * 0.45));
        const bh = Math.round(v * 1.12 * p);
        bs[i].setAttribute('y', String(146 - bh)); bs[i].setAttribute('height', String(bh));
        vs[i].setAttribute('y', String(140 - bh)); vs[i].textContent = String(Math.round(v * p));
      });
      pr(t, 4.5);
    };
  }};

  // 17. F19: 지도 + 장소 설명
  P.F19 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#EAF4F4;overflow:hidden">
      <svg viewBox="0 0 320 180" style="width:100%;height:100%">
        <path d="M0 132 Q110 110 220 128 T320 112 L320 180 L0 180 Z" fill="#BAE6FD"/>
        <g stroke="#FFFFFF" stroke-width="10"><line x1="0" y1="68" x2="320" y2="74"/><line x1="108" y1="0" x2="116" y2="180"/></g>
        <circle class="rg" cx="112" cy="86" r="8" fill="none" stroke="#EF4444" stroke-width="3" opacity="0"/>
        <g class="pn" opacity="0"><path d="M112 86 C100 70 96 58 96 50 A16 16 0 1 1 128 50 C128 58 124 70 112 86 Z" fill="#EF4444" stroke="#fff" stroke-width="2"/><circle cx="112" cy="50" r="6" fill="#fff"/></g>
      </svg>
      <div class="info" style="position:absolute;right:5%;top:18%;width:45%;background:#FFFFFF;border-radius:11px;border:1.5px solid #CBD5E1;padding:3cqw 3.4cqw;box-shadow:0 10px 22px rgba(15,23,42,.12);opacity:0">
        <div style="font-size:2.3cqw;font-weight:900;color:#EF4444">위치 안내</div>
        <div style="font-size:3.5cqw;font-weight:900;color:#0F172A;margin-top:1cqw">성수 스튜디오</div>
        <div style="font-size:2.4cqw;color:#64748B;margin-top:1.5cqw">서울 성동구 연무장길 42</div>
      </div>
    </div>`);
    st.append(bg);
    const pn = bg.querySelector('.pn'), rg = bg.querySelector('.rg'), info = bg.querySelector('.info');
    const pr = prog(st, '#EF4444');
    return (t) => {
      const p1 = ebk(win(t, 0.2, 0.9));
      pn.setAttribute('opacity', String(clamp(p1)));
      pn.setAttribute('transform', `translate(0,${((1 - p1) * -42).toFixed(1)})`);
      const p2 = eo(win(t, 0.85, 1.9));
      rg.setAttribute('r', String((8 + p2 * 26).toFixed(1))); rg.setAttribute('opacity', String((1 - p2).toFixed(2)));
      const p3 = eo(win(t, 1.1, 1.9));
      info.style.opacity = String(p3); info.style.transform = `translateX(${((1 - p3) * 28).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 18. F22: L자 화면
  P.F22 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#1E293B;overflow:hidden">
      <div class="lf" style="position:absolute;left:0;top:0;bottom:22%;width:28%;background:#0F172A;border-right:1.5px solid #334155;padding:3cqw 2.4cqw;opacity:0">
        <div style="font-size:2.4cqw;font-weight:900;color:#38BDF8;margin-bottom:2.2cqw">진행 순서</div>
        <div style="font-size:2.3cqw;font-weight:800;color:#fff;background:#2563EB;border-radius:5px;padding:1.2cqw 1.8cqw;margin-bottom:1.4cqw">1. 기본 설정</div>
        <div style="font-size:2.3cqw;font-weight:700;color:#94A3B8;padding:1.2cqw 1.8cqw;margin-bottom:1.4cqw">2. 실습 적용</div>
        <div style="font-size:2.3cqw;font-weight:700;color:#94A3B8;padding:1.2cqw 1.8cqw">3. 결과 점검</div>
      </div>
      <div class="bt" style="position:absolute;left:0;right:0;bottom:0;height:22%;background:#1E40AF;color:#fff;display:flex;align-items:center;padding:0 4%;font-size:2.8cqw;font-weight:800;opacity:0">공지 · 실습 자료는 설명란 링크에서 바로 받으실 수 있습니다</div>
      <div class="vid" style="position:absolute;right:0;top:0;width:100%;height:100%;overflow:hidden;border-radius:0">
        <img src="./frames/bg_hall.svg" style="width:100%;height:100%;object-fit:cover"/>
      </div>
    </div>`);
    st.append(bg);
    const vid = bg.querySelector('.vid'), lf = bg.querySelector('.lf'), bt = bg.querySelector('.bt');
    const pr = prog(st, '#38BDF8');
    return (t) => {
      const p = eo(win(t, 0.35, 1.5));
      vid.style.width = `${(100 - p * 28).toFixed(1)}%`;
      vid.style.height = `${(100 - p * 22).toFixed(1)}%`;
      lf.style.opacity = String(p); lf.style.transform = `translateX(${((1 - p) * -24).toFixed(1)}px)`;
      bt.style.opacity = String(p); bt.style.transform = `translateY(${((1 - p) * 20).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 19. F23: 2인 대담 화면
  P.F23 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(135deg,#1E1B4B,#312E81);overflow:hidden">
      <div class="p1" style="position:absolute;left:5%;top:12%;width:43%;height:74%;border-radius:10px;overflow:hidden;border:2px solid #818CF8;background:#1E293B;opacity:0">
        <svg viewBox="0 0 120 110" style="width:100%;height:100%"><circle cx="60" cy="40" r="19" fill="#D4A383"/><path d="M41 36 C44 16 76 16 79 36 Z" fill="#0F172A"/><path d="M24 110 C28 74 42 62 60 62 C78 62 92 74 96 110 Z" fill="#3B82F6"/></svg>
        <div style="position:absolute;left:6%;bottom:7%;background:rgba(15,23,42,.86);color:#fff;font-size:2.5cqw;font-weight:900;padding:2px 8px;border-radius:5px">진행자</div>
      </div>
      <div class="p2" style="position:absolute;right:5%;top:12%;width:43%;height:74%;border-radius:10px;overflow:hidden;border:2px solid #34D399;background:#1E293B;opacity:0">
        <svg viewBox="0 0 120 110" style="width:100%;height:100%"><circle cx="60" cy="40" r="19" fill="#E2B497"/><path d="M40 42 C40 16 80 16 80 42 L82 60 L38 60 Z" fill="#292524"/><path d="M24 110 C28 74 42 62 60 62 C78 62 92 74 96 110 Z" fill="#10B981"/></svg>
        <div style="position:absolute;left:6%;bottom:7%;background:rgba(15,23,42,.86);color:#fff;font-size:2.5cqw;font-weight:900;padding:2px 8px;border-radius:5px">현장 전문가</div>
      </div>
    </div>`);
    st.append(bg);
    const p1 = bg.querySelector('.p1'), p2 = bg.querySelector('.p2');
    const pr = prog(st, '#818CF8');
    return (t) => {
      const a = eo(win(t, 0.15, 1.0)); p1.style.opacity = String(a); p1.style.transform = `translateX(${((1 - a) * -36).toFixed(1)}px)`;
      const b = eo(win(t, 0.45, 1.3)); p2.style.opacity = String(b); p2.style.transform = `translateX(${((1 - b) * 36).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 20. F24: 퀴즈·질문 화면
  P.F24 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FEFCE8;overflow:hidden">
      <div style="position:absolute;left:6%;right:6%;top:9%;display:flex;align-items:center;gap:2.5cqw">
        <span style="background:#EA580C;color:#fff;font-size:4.2cqw;font-weight:900;padding:1cqw 2.6cqw;border-radius:8px">Q.</span>
        <span style="font-size:3.5cqw;font-weight:900;color:#1C1917">AI에게 일을 시킬 때 가장 먼저 할 일은?</span>
      </div>
      <div style="position:absolute;left:6%;right:6%;top:28%;height:6px;background:#FDE68A;border-radius:999px;overflow:hidden"><div class="tm" style="height:100%;width:100%;background:#EA580C"></div></div>
      <div class="o1" style="position:absolute;left:6%;top:39%;width:27%;height:42%;background:#fff;border:1.5px solid #E5E7EB;border-radius:10px;display:grid;place-items:center;font-size:2.9cqw;font-weight:800;color:#44403C;opacity:0">1. 길게 쓰기</div>
      <div class="o2" style="position:absolute;left:36.5%;top:39%;width:27%;height:42%;background:#fff;border:2px solid #E5E7EB;border-radius:10px;display:grid;place-items:center;font-size:2.9cqw;font-weight:900;color:#1C1917;opacity:0">2. 계획 먼저</div>
      <div class="o3" style="position:absolute;right:6%;top:39%;width:27%;height:42%;background:#fff;border:1.5px solid #E5E7EB;border-radius:10px;display:grid;place-items:center;font-size:2.9cqw;font-weight:800;color:#44403C;opacity:0">3. 영어 번역</div>
      <div class="ok" style="position:absolute;left:43%;top:33%;background:#DC2626;color:#fff;font-size:3.4cqw;font-weight:900;padding:1.2cqw 3.2cqw;border-radius:8px;border:2.5px solid #fff;box-shadow:0 6px 14px rgba(220,38,38,.35);opacity:0">정답!</div>
    </div>`);
    st.append(bg);
    const tm = bg.querySelector('.tm'), os = ['.o1', '.o2', '.o3'].map((s) => bg.querySelector(s)), ok = bg.querySelector('.ok');
    const pr = prog(st, '#EA580C');
    return (t) => {
      os.forEach((o, i) => { const p = eo(win(t, 0.2 + i * 0.35, 0.7 + i * 0.35)); o.style.opacity = String(p); o.style.transform = `translateY(${((1 - p) * 14).toFixed(1)}px)`; });
      tm.style.width = `${((1 - win(t, 1.0, 2.8)) * 100).toFixed(1)}%`;
      const s = ebk(win(t, 2.8, 3.35));
      ok.style.opacity = String(clamp(s)); ok.style.transform = `scale(${(2.1 - s * 1.1).toFixed(2)}) rotate(-8deg)`;
      os[1].style.borderColor = s > 0.2 ? '#DC2626' : '#E5E7EB';
      os[1].style.background = s > 0.2 ? '#FEF2F2' : '#FFFFFF';
      pr(t, 4.8);
    };
  }};

  // 21. F25: 챕터 소제목 카드
  P.F25 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(155deg,#0B1D1E,#134E4A);overflow:hidden">
      <div class="pt" style="position:absolute;left:10%;top:28%;font-size:3cqw;font-weight:900;letter-spacing:.14em;color:#5EEAD4;opacity:0">PART 02</div>
      <div style="position:absolute;left:10%;top:40%;overflow:hidden"><div class="tt" style="font-size:7.2cqw;font-weight:900;color:#FFFFFF;transform:translateY(110%)">실전 자동화 적용</div></div>
      <div class="ul" style="position:absolute;left:10%;top:64%;height:5px;width:0%;background:#2DD4BF;border-radius:3px"></div>
    </div>`);
    st.append(bg);
    const pt = bg.querySelector('.pt'), tt = bg.querySelector('.tt'), ul = bg.querySelector('.ul');
    const pr = prog(st, '#2DD4BF');
    return (t) => {
      pt.style.opacity = String(eo(win(t, 0.15, 0.7)));
      tt.style.transform = `translateY(${((1 - eo(win(t, 0.5, 1.4))) * 110).toFixed(1)}%)`;
      ul.style.width = `${(eo(win(t, 1.3, 2.3)) * 52).toFixed(1)}%`;
      pr(t, 4.5);
    };
  }};

  // 22. F27: 어깨 옆 그림 창
  P.F27 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:linear-gradient(150deg,#2C3E50,#1A252F);overflow:hidden">
      <svg viewBox="0 0 150 180" style="position:absolute;left:4%;bottom:0;width:46%;height:94%">
        <circle cx="68" cy="54" r="24" fill="#D4A383"/><path d="M44 48 C48 22 90 22 92 48 C82 38 56 38 44 48 Z" fill="#1C1917"/>
        <path d="M18 180 C22 118 42 94 68 94 C94 94 114 118 118 180 Z" fill="#1E293B"/><polygon points="58,94 68,116 78,94" fill="#F8FAFC"/>
      </svg>
      <div class="ots" style="position:absolute;right:6%;top:13%;width:42%;height:56%;background:#FFFFFF;border-radius:10px;border:3px solid #F8FAFC;overflow:hidden;box-shadow:0 12px 26px rgba(0,0,0,.38);opacity:0">
        <img src="./frames/ph_parcel.svg" style="width:100%;height:76%;object-fit:cover;display:block"/>
        <div style="height:24%;display:grid;place-items:center;font-size:2.5cqw;font-weight:900;color:#0F172A">당일 출고 시스템</div>
      </div>
    </div>`);
    st.append(bg);
    const ots = bg.querySelector('.ots');
    const pr = prog(st, '#38BDF8');
    return (t) => {
      const p = ebk(win(t, 0.3, 1.2));
      ots.style.opacity = String(clamp(p)); ots.style.transform = `translateX(${((1 - p) * 34).toFixed(1)}px)`;
      pr(t, 4.5);
    };
  }};

  // 23. F29: 비교표
  P.F29 = { L: 4.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F8FAFC;overflow:hidden">
      <div style="position:absolute;left:6%;right:6%;top:11%;display:flex;flex-direction:column;gap:4px">
        <div style="display:grid;grid-template-columns:1.1fr 1fr 1.1fr;gap:4px;font-size:2.7cqw;font-weight:900;text-align:center">
          <div style="background:#E2E8F0;color:#334155;padding:1.8cqw;border-radius:6px">구분</div>
          <div style="background:#E2E8F0;color:#475569;padding:1.8cqw;border-radius:6px">수작업</div>
          <div style="background:#2563EB;color:#fff;padding:1.8cqw;border-radius:6px">AI 자동화</div>
        </div>
        ${[['소요 시간', '3시간', '5분'], ['오타 위험', '높음', '자동 검수'], ['반복 비용', '매번 증가', '고정']].map(([a, b, c], i) => `
          <div class="r${i}" style="display:grid;grid-template-columns:1.1fr 1fr 1.1fr;gap:4px;font-size:2.6cqw;font-weight:800;text-align:center;opacity:0">
            <div style="background:#fff;border:1px solid #E2E8F0;color:#0F172A;padding:2cqw;border-radius:6px">${a}</div>
            <div style="background:#fff;border:1px solid #E2E8F0;color:#64748B;padding:2cqw;border-radius:6px">${b}</div>
            <div style="background:#EFF6FF;border:1.5px solid #3B82F6;color:#1D4ED8;padding:2cqw;border-radius:6px">${c}</div>
          </div>`).join('')}
        <div class="hi" style="position:absolute;right:-3px;top:-3px;bottom:-3px;width:calc(34.375% + 4px);border:2.5px solid #2563EB;border-radius:9px;pointer-events:none;opacity:0"></div>
      </div>
    </div>`);
    st.append(bg);
    const rs = [0, 1, 2].map((i) => bg.querySelector(`.r${i}`)), hi = bg.querySelector('.hi');
    const pr = prog(st, '#2563EB');
    return (t) => {
      rs.forEach((r, i) => { const p = eo(win(t, 0.3 + i * 0.6, 0.9 + i * 0.6)); r.style.opacity = String(p); r.style.transform = `translateY(${((1 - p) * 14).toFixed(1)}px)`; });
      hi.style.opacity = String(eo(win(t, 2.1, 2.7)));
      pr(t, 4.6);
    };
  }};

  // 24. F30: 화면녹화 단계 배지
  P.F30 = { L: 4.5, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F1F5F9;overflow:hidden">
      <div style="position:absolute;inset:0;background:linear-gradient(180deg,#E2E8F0 0%,#E2E8F0 14%,#FFFFFF 14%,#FFFFFF 100%)"></div>
      <div style="position:absolute;left:7%;top:22%;width:52%;height:44%;border:1.5px dashed #CBD5E1;border-radius:8px;background:#F8FAFC"></div>
      <div style="position:absolute;right:7%;top:22%;width:28%;height:44%;border-radius:8px;background:#EEF2FF"></div>
      <div class="bd" style="position:absolute;left:4%;top:6%;background:#0F172A;color:#fff;border-left:4px solid #10B981;border-radius:8px;padding:1.8cqw 3.2cqw;font-size:2.8cqw;font-weight:900;box-shadow:0 8px 18px rgba(0,0,0,.22);opacity:0"><span style="color:#34D399">STEP 2</span> · 프로젝트 저장</div>
      <div class="ky" style="position:absolute;left:50%;bottom:12%;transform:translateX(-50%);display:flex;align-items:center;gap:2cqw;opacity:0">
        <span class="k1" style="background:#FFFFFF;border:2px solid #94A3B8;border-bottom-width:5px;border-radius:7px;padding:1.6cqw 3.2cqw;font-size:3.2cqw;font-weight:900;color:#0F172A">Ctrl</span>
        <span style="font-size:3.5cqw;font-weight:900;color:#64748B">+</span>
        <span class="k2" style="background:#FFFFFF;border:2px solid #94A3B8;border-bottom-width:5px;border-radius:7px;padding:1.6cqw 3.6cqw;font-size:3.2cqw;font-weight:900;color:#0F172A">S</span>
      </div>
    </div>`);
    st.append(bg);
    const bd = bg.querySelector('.bd'), ky = bg.querySelector('.ky'), k1 = bg.querySelector('.k1'), k2 = bg.querySelector('.k2');
    const pr = prog(st, '#10B981');
    return (t) => {
      const p1 = eo(win(t, 0.15, 0.85)); bd.style.opacity = String(p1); bd.style.transform = `translateX(${((1 - p1) * -32).toFixed(1)}px)`;
      const p2 = ebk(win(t, 0.9, 1.5)); ky.style.opacity = String(clamp(p2)); ky.style.transform = `translate(-50%,${((1 - p2) * 16).toFixed(1)}px)`;
      const press = Math.sin(clamp((t - 1.8) / 0.5) * Math.PI);
      k1.style.transform = `translateY(${(press * 3).toFixed(1)}px)`; k2.style.transform = `translateY(${(press * 3).toFixed(1)}px)`;
      k2.style.background = press > 0.3 ? '#DCFCE7' : '#FFFFFF';
      pr(t, 4.5);
    };
  }};

  // 25. F46: 현장 스크린 바꿔 끼우기
  P.F46 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#111827;overflow:hidden">
      <div class="cam" style="position:absolute;inset:0;transform-origin:50% 38%">
        <img src="./frames/bg_hall.svg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.75)"/>
        <div class="scr" style="position:absolute;left:22%;top:13%;width:56%;height:48%;background:#FFFFFF;border:2px solid #38BDF8;border-radius:4px;padding:2.4cqw 3cqw;box-shadow:0 0 24px rgba(56,189,248,.45);opacity:0">
          <div style="font-size:2.6cqw;font-weight:900;color:#2563EB">발표 슬라이드 핵심</div>
          <div style="font-size:3.6cqw;font-weight:900;color:#0F172A;margin-top:1cqw">분기 매출 182% 성장</div>
          <div style="display:flex;align-items:flex-end;gap:4px;height:36%;margin-top:2cqw">
            <span style="flex:1;height:40%;background:#CBD5E1;border-radius:2px"></span><span style="flex:1;height:62%;background:#93C5FD;border-radius:2px"></span><span style="flex:1;height:100%;background:#2563EB;border-radius:2px"></span>
          </div>
        </div>
      </div>
    </div>`);
    st.append(bg);
    const cam = bg.querySelector('.cam'), scr = bg.querySelector('.scr');
    const pr = prog(st, '#38BDF8');
    return (t) => {
      scr.style.opacity = String(eo(win(t, 0.25, 1.0)));
      const z = eo(win(t, 1.2, 3.0));
      cam.style.transform = `scale(${(1 + z * 0.72).toFixed(2)})`;
      pr(t, 4.8);
    };
  }};

  // 26. F47: 긴 화면 훑기 + 강조 띠
  P.F47 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#E2E8F0;overflow:hidden">
      <div style="position:absolute;left:8%;top:8%;right:28%;bottom:9%;background:#FFFFFF;border-radius:9px;border:1.5px solid #CBD5E1;overflow:hidden">
        <div class="pg" style="position:absolute;left:0;right:0;top:0;padding:3cqw">
          ${[0, 1, 2, 3].map(() => `<div style="height:2.4cqw;width:85%;background:#E2E8F0;border-radius:3px;margin-bottom:2.4cqw"></div><div style="height:2.4cqw;width:68%;background:#F1F5F9;border-radius:3px;margin-bottom:4cqw"></div>`).join('')}
          <div class="band" style="padding:2.2cqw;border-radius:6px;background:transparent;font-size:2.7cqw;font-weight:900;color:#0F172A">핵심 조항 · 30일 이내 무료 환불 가능</div>
          ${[0, 1].map(() => `<div style="height:2.4cqw;width:82%;background:#E2E8F0;border-radius:3px;margin-top:3cqw"></div>`).join('')}
        </div>
      </div>
      <div class="mm" style="position:absolute;right:5%;top:36%;width:21%;background:#FEF08A;border:1.5px solid #EAB308;border-radius:8px;padding:2cqw;font-size:2.3cqw;font-weight:900;color:#713F12;box-shadow:0 6px 14px rgba(0,0,0,.12);opacity:0">이 줄만 확인!</div>
    </div>`);
    st.append(bg);
    const pg = bg.querySelector('.pg'), band = bg.querySelector('.band'), mm = bg.querySelector('.mm');
    const pr = prog(st, '#EAB308');
    return (t) => {
      const s = eo(win(t, 0.2, 1.9)); pg.style.transform = `translateY(${(-s * 48).toFixed(1)}%)`;
      const h1 = eo(win(t, 2.0, 2.6));
      band.style.background = `rgba(254,240,138,${(h1 * 0.95).toFixed(2)})`;
      mm.style.opacity = String(eo(win(t, 2.4, 3.0))); mm.style.transform = `translateX(${((1 - eo(win(t, 2.4, 3.0))) * 16).toFixed(1)}px)`;
      pr(t, 4.8);
    };
  }};

  // 27. F48: 프롬프트·명령어 해부도
  P.F48 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#F8FAFC;overflow:hidden">
      <div style="position:absolute;left:5%;right:5%;top:16%;display:flex;flex-wrap:wrap;gap:2.2cqw;align-items:flex-end">
        ${[
          ['역할', '마케터처럼', '#DBEAFE', '#1D4ED8'],
          ['할 일', '홍보 문구 3개 써줘', '#DCFCE7', '#15803D'],
          ['맥락', '초보 창업자 대상', '#FEF3C7', '#B45309'],
          ['형식', '표로 정리', '#F3E8FF', '#7E22CE'],
        ].map(([lb, txt, b, c], i) => `
          <div class="ch${i}" style="display:flex;flex-direction:column;gap:3px;opacity:0">
            <span style="align-self:flex-start;background:${c};color:#fff;font-size:2cqw;font-weight:900;padding:1px 6px;border-radius:4px">${lb}</span>
            <span style="background:${b};color:${c};border:1.5px solid ${c};font-size:2.9cqw;font-weight:900;padding:1.4cqw 2.4cqw;border-radius:7px">${txt}</span>
          </div>`).join('')}
      </div>
      <div class="cl" style="position:absolute;left:5%;right:5%;bottom:11%;background:#0F172A;color:#F8FAFC;border-radius:8px;padding:2cqw 3cqw;font-size:2.6cqw;font-weight:800;text-align:center;opacity:0">4조각만 갖추면 첫 시도부터 원하는 결과가 나옵니다</div>
    </div>`);
    st.append(bg);
    const chs = [0, 1, 2, 3].map((i) => bg.querySelector(`.ch${i}`)), cl = bg.querySelector('.cl');
    const pr = prog(st, '#7E22CE');
    return (t) => {
      chs.forEach((el, i) => { const p = ebk(win(t, 0.2 + i * 0.6, 0.8 + i * 0.6)); el.style.opacity = String(clamp(p)); el.style.transform = `translateY(${((1 - p) * 14).toFixed(1)}px)`; });
      cl.style.opacity = String(eo(win(t, 2.8, 3.4)));
      pr(t, 4.8);
    };
  }};

  // 28. F49: 오류 메시지 통역 카드
  P.F49 = { L: 4.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFF7ED;overflow:hidden">
      <div style="position:absolute;left:6%;right:6%;top:9%;background:#18181B;color:#FCA5A5;border-radius:9px;padding:2.4cqw 3.2cqw;font-family:monospace;font-size:2.7cqw;font-weight:700">✖ Error: ECONNREFUSED 127.0.0.1:3000</div>
      <div class="t1" style="position:absolute;left:6%;right:6%;top:35%;background:#FFFFFF;border-left:4px solid #F97316;border-radius:8px;padding:2.2cqw 3cqw;opacity:0">
        <div style="font-size:2.2cqw;font-weight:900;color:#EA580C">쉬운 뜻</div>
        <div style="font-size:2.9cqw;font-weight:800;color:#1C1917">로컬 서버가 아직 켜지지 않았어요</div>
      </div>
      <div class="t2" style="position:absolute;left:6%;right:30%;bottom:11%;background:#ECFDF5;border:1.5px solid #10B981;border-radius:8px;padding:2cqw 3cqw;font-size:2.6cqw;font-weight:900;color:#065F46;opacity:0">할 일 · npm run dev 실행</div>
      <div class="lv" style="position:absolute;right:6%;bottom:12%;background:#F59E0B;color:#fff;font-size:2.7cqw;font-weight:900;padding:2cqw 3cqw;border-radius:8px;opacity:0">가벼움</div>
    </div>`);
    st.append(bg);
    const t1 = bg.querySelector('.t1'), t2 = bg.querySelector('.t2'), lv = bg.querySelector('.lv');
    const pr = prog(st, '#F97316');
    return (t) => {
      const p1 = eo(win(t, 0.4, 1.1)); t1.style.opacity = String(p1); t1.style.transform = `translateY(${((1 - p1) * 14).toFixed(1)}px)`;
      const p2 = eo(win(t, 1.3, 2.0)); t2.style.opacity = String(p2); t2.style.transform = `translateY(${((1 - p2) * 14).toFixed(1)}px)`;
      const p3 = ebk(win(t, 2.1, 2.7)); lv.style.opacity = String(clamp(p3)); lv.style.transform = `scale(${(1.6 - p3 * 0.6).toFixed(2)})`;
      pr(t, 4.6);
    };
  }};

  // 29. F50: 고친 부분 표시
  P.F50 = { L: 4.6, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#FFFFFF;overflow:hidden">
      <div style="position:absolute;left:7%;right:7%;top:13%;font-size:2.5cqw;font-weight:900;color:#64748B">문장 교정 전·후</div>
      <div style="position:absolute;left:7%;right:7%;top:28%;background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:11px;padding:4cqw 4.2cqw;font-size:3.5cqw;font-weight:800;color:#0F172A;line-height:1.75">
        <div>
          <span style="position:relative;color:#94A3B8">빠르게 처리<span class="s1" style="position:absolute;left:0;top:52%;height:2.5px;width:0%;background:#EF4444"></span></span>
          <span class="g1" style="margin-left:6px;color:#059669;border-bottom:3px solid #10B981;opacity:0">3초 안에 완료</span>합니다.
        </div>
        <div style="margin-top:2cqw">
          <span style="position:relative;color:#94A3B8">문의하세요<span class="s2" style="position:absolute;left:0;top:52%;height:2.5px;width:0%;background:#EF4444"></span></span>
          <span class="g2" style="margin-left:6px;color:#059669;border-bottom:3px solid #10B981;opacity:0">지금 무료 체험</span>하세요.
        </div>
      </div>
    </div>`);
    st.append(bg);
    const s1 = bg.querySelector('.s1'), g1 = bg.querySelector('.g1'), s2 = bg.querySelector('.s2'), g2 = bg.querySelector('.g2');
    const pr = prog(st, '#10B981');
    return (t) => {
      s1.style.width = `${(eo(win(t, 0.3, 1.0)) * 100).toFixed(1)}%`;
      g1.style.opacity = String(eo(win(t, 1.0, 1.5)));
      s2.style.width = `${(eo(win(t, 1.8, 2.5)) * 100).toFixed(1)}%`;
      g2.style.opacity = String(eo(win(t, 2.5, 3.0)));
      pr(t, 4.6);
    };
  }};

  // 30. F51: 펜 판서
  P.F51 = { L: 4.8, init(st) {
    st.innerHTML = '';
    const bg = h(`<div class="fill" style="background:#0F172A;overflow:hidden">
      <img src="./frames/ph_ceramic.svg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.9)"/>
      <svg viewBox="0 0 320 180" style="position:absolute;inset:0;width:100%;height:100%">
        <circle class="c1" cx="118" cy="86" r="36" fill="none" stroke="#EF4444" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="230" stroke-dashoffset="230"/>
        <path class="ar" d="M156 80 Q196 54 224 72" fill="none" stroke="#FACC15" stroke-width="4" stroke-linecap="round" stroke-dasharray="90" stroke-dashoffset="90"/>
        <path class="ul" d="M188 122 L286 118" fill="none" stroke="#FACC15" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="105" stroke-dashoffset="105"/>
        <g class="nt" opacity="0"><rect x="184" y="88" width="108" height="26" rx="6" fill="rgba(15,23,42,.82)"/><text x="238" y="105" text-anchor="middle" fill="#FEF08A" font-size="11.5" font-weight="900">1. 질감 포인트!</text></g>
        <g class="pen"><polygon points="0,0 14,-8 10,-14 -4,-6" fill="#EF4444"/><polygon points="0,0 -4,-6 -8,4" fill="#FEF08A"/></g>
      </svg></div>`);
    st.append(bg);
    const c1 = bg.querySelector('.c1'), ar = bg.querySelector('.ar'), ul = bg.querySelector('.ul'), nt = bg.querySelector('.nt'), pen = bg.querySelector('.pen');
    const pr = prog(st, '#FACC15');
    return (t) => {
      const p1 = eo(win(t, 0.2, 1.4)); c1.setAttribute('stroke-dashoffset', String(230 * (1 - p1)));
      const p2 = eo(win(t, 1.5, 2.3)); ar.setAttribute('stroke-dashoffset', String(90 * (1 - p2)));
      const p3 = eo(win(t, 2.4, 3.2)); ul.setAttribute('stroke-dashoffset', String(105 * (1 - p3)));
      nt.setAttribute('opacity', String(eo(win(t, 2.2, 2.8))));
      const px = t < 1.5 ? 118 + Math.cos(p1 * Math.PI * 2) * 36 : t < 2.4 ? 156 + p2 * 68 : 188 + p3 * 98;
      const py = t < 1.5 ? 86 + Math.sin(p1 * Math.PI * 2) * 36 : t < 2.4 ? 80 - Math.sin(p2 * Math.PI) * 18 : 122 - p3 * 4;
      pen.setAttribute('transform', `translate(${px.toFixed(1)},${py.toFixed(1)})`);
      pr(t, 4.8);
    };
  }};
}
