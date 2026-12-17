// 📢 공지·절차 N01~N08 — 안전 수칙·신청 절차·채용 공고·조직도·인증 배지·모금 온도계·사람 아이콘 통계·FAQ 카드
// 규칙: previews.js 의 H(도구 상자)만 쓰고, 미리보기는 «시간 t의 순수 함수»로. 모든 크기는 cqw(칸 폭 100 = 100cqw, 높이 = 56.25cqw).
export function register(P, H) {
  const { clamp, eo, eio, ebk, win, h, RED, imgURL, onImg } = H;
  const lerp = (a, b, p) => a + (b - a) * p;
  const setT = (el, s) => { if (el.textContent !== s) el.textContent = s; };

  /* ===== N01 안전 수칙 픽토그램 ===== */
  const FIG = '#1f2937';
  const runner = (c) => `<circle cx="60" cy="19" r="9" fill="${c}"/>
    <g fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round">
      <path d="M56 35 L47 57" stroke-width="13"/>
      <path d="M55 38 L67 47 L77 42" stroke-width="7"/><path d="M54 38 L41 42 L34 52" stroke-width="7"/>
      <path d="M47 58 L61 70 L59 88" stroke-width="8"/><path d="M47 58 L39 73 L24 76" stroke-width="8"/></g>`;
  const PIC = [
    // 안전모 쓰기
    `<circle cx="50" cy="38" r="10.5" fill="${FIG}"/>
     <path d="M35.5 33.5 A14.5 14.5 0 0 1 64.5 33.5 Z" fill="#f59e0b"/><rect x="31" y="31" width="38" height="5" rx="2.5" fill="#f59e0b"/>
     <g stroke="${FIG}" stroke-linecap="round" fill="none"><path d="M50 58 V73" stroke-width="15"/>
     <path d="M43 57 L34 71 M57 57 L66 71" stroke-width="7.5"/><path d="M46 79 L43 94 M54 79 L57 94" stroke-width="8"/></g>`,
    // 뛰지 않기
    `<g class="bob">${runner(FIG)}</g><path d="M10 36 H25 M6 48 H23 M12 60 H25" stroke="#9ca3af" stroke-width="4" stroke-linecap="round"/>`,
    // 손 씻기
    `<rect x="16" y="10" width="44" height="9" rx="3" fill="${FIG}"/><rect x="52" y="10" width="10" height="19" rx="3" fill="${FIG}"/><rect x="26" y="4" width="10" height="8" rx="2" fill="${FIG}"/>
     <g class="drops" fill="#38bdf8"><ellipse cx="57" cy="36" rx="2.2" ry="3.3"/><ellipse cx="57" cy="42" rx="2.2" ry="3.3"/><ellipse cx="57" cy="48" rx="2.2" ry="3.3"/></g>
     <path d="M14 85 H86 C84 93 72 97 50 97 C28 97 16 93 14 85 Z" fill="#94a3b8"/>
     <g transform="translate(42 67) rotate(24)" fill="${FIG}"><path d="M-7.5 15 V-7.5 A7.5 7.5 0 0 1 7.5 -7.5 V15 Z"/><rect x="-14" y="-4" width="7" height="13" rx="3.5" transform="rotate(-28 -10.5 9)"/></g>
     <g transform="translate(58 67) rotate(-24)" fill="${FIG}" stroke="#fff" stroke-width="2.4"><path d="M-7.5 15 V-7.5 A7.5 7.5 0 0 1 7.5 -7.5 V15 Z"/><rect x="7" y="-4" width="7" height="13" rx="3.5" transform="rotate(28 10.5 9)"/></g>
     <g fill="none" stroke="#38bdf8" stroke-width="2.4"><circle cx="25" cy="55" r="4"/><circle cx="77" cy="50" r="3.2"/><circle cx="80" cy="66" r="2.6"/><circle cx="21" cy="70" r="2.8"/></g>`,
    // 비상구 확인
    `<rect x="4" y="8" width="92" height="84" rx="8" fill="#16a34a"/>
     <rect x="61" y="18" width="25" height="62" fill="#bbf7d0" fill-opacity=".3" stroke="#fff" stroke-width="5"/>
     <g class="run2" transform="translate(6 17) scale(.7)">${runner('#fff')}</g>
     <path d="M14 84 H42 M35 78.5 L42 84 L35 89.5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  ];
  P.N01 = { L: 6, init(st) {
    st.style.background = '#eef0ec';
    const w = h(`<div class="fill"></div>`); st.append(w);
    w.append(h(`<div style="position:absolute;left:0;right:0;top:0;height:1.3cqw;background:repeating-linear-gradient(-45deg,#facc15 0 1.5cqw,#1f2937 1.5cqw 3cqw)"></div>`));
    const title = h(`<div style="position:absolute;left:4.1cqw;top:3.8cqw;display:flex;align-items:center;gap:1.4cqw">
      <svg viewBox="0 0 24 24" style="width:5.2cqw;height:5.2cqw"><path d="M12 2.5 L22.5 21 H1.5 Z" fill="#facc15" stroke="#1f2937" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 9 V14.5" stroke="#1f2937" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.8" r="1.3" fill="#1f2937"/></svg>
      <div style="font-size:4.8cqw;font-weight:900;color:#111827;letter-spacing:-.01em;white-space:nowrap">현장 안전 수칙</div></div>`);
    w.append(title);
    const R = [['안전모 쓰기', 1], ['뛰지 않기', 0], ['손 씻기', 1], ['비상구 확인', 1]];
    const tiles = R.map(([name, ok], i) => {
      const col = ok ? '#16a34a' : '#dc2626';
      const el = h(`<div style="position:absolute;left:${4.1 + i * 23.6}cqw;top:13.8cqw;width:21cqw;height:27.5cqw;box-sizing:border-box;background:#fff;border-radius:1.8cqw;border-top:1cqw solid ${col};box-shadow:0 .6cqw 1.8cqw rgba(15,23,42,.13)">
        <svg viewBox="0 0 100 100" style="position:absolute;left:2cqw;top:1.3cqw;width:17cqw;height:17cqw">${PIC[i]}</svg>
        <div style="position:absolute;left:0;right:0;bottom:1.7cqw;text-align:center;font-size:3.1cqw;font-weight:800;color:#111827;white-space:nowrap">${name}</div>
        <div class="sp" style="position:absolute;right:-1.6cqw;top:-2.6cqw;width:9cqw;height:9cqw;opacity:0"><svg viewBox="0 0 100 100" style="width:100%;height:100%;filter:drop-shadow(0 .3cqw .5cqw rgba(0,0,0,.22))">
          <circle cx="50" cy="50" r="46" fill="#fff"/><circle cx="50" cy="50" r="41" fill="none" stroke="${col}" stroke-width="3" stroke-dasharray="5 3"/>
          ${ok ? `<circle cx="50" cy="50" r="23" fill="none" stroke="${col}" stroke-width="12"/>` : `<path d="M32 32 L68 68 M68 32 L32 68" stroke="${col}" stroke-width="12" stroke-linecap="round"/>`}</svg></div></div>`);
      w.append(el); return el;
    });
    const leg = h(`<div style="position:absolute;left:4.1cqw;top:45cqw;display:flex;align-items:center;gap:1.2cqw;font-size:3cqw;font-weight:800;color:#374151;white-space:nowrap">
      <svg viewBox="0 0 20 20" style="width:3.4cqw;height:3.4cqw"><circle cx="10" cy="10" r="6.5" fill="none" stroke="#16a34a" stroke-width="3.2"/></svg><span>꼭 지켜요</span>
      <svg viewBox="0 0 20 20" style="width:3.4cqw;height:3.4cqw;margin-left:2.4cqw"><path d="M4.5 4.5 L15.5 15.5 M15.5 4.5 L4.5 15.5" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/></svg><span>하지 마세요</span></div>`);
    w.append(leg, h(`<div class="cap" style="left:auto;right:4.1cqw;bottom:3.4cqw;color:#6b7280">예시</div>`));
    const sps = tiles.map((el) => el.querySelector('.sp'));
    const bob = st.querySelector('.bob'), run2 = st.querySelector('.run2'), drops = [...st.querySelectorAll('.drops ellipse')];
    return (t) => {
      w.style.opacity = 1 - win(t, 5.5, 5.95);
      const tp = win(t, 0.05, 0.4); title.style.opacity = clamp(tp * 2); title.style.transform = `translateY(${(1 - eo(tp)) * -2}cqw)`;
      tiles.forEach((el, i) => {
        const a = 0.25 + i * 0.3, p = win(t, a, a + 0.42), s = 1.75 + i * 0.42, hit = t - s - 0.16;
        const sh = hit > 0 && hit < 0.32 ? Math.sin(hit * 75) * 0.55 * (1 - hit / 0.32) : 0;
        el.style.opacity = clamp(p * 3);
        el.style.transform = `translate(${sh}cqw, ${(1 - eo(p)) * 5}cqw) scale(${0.7 + 0.3 * ebk(p)})`;
        const q = win(t, s, s + 0.16);
        sps[i].style.opacity = t > s ? 1 : 0;
        sps[i].style.transform = `rotate(${-14 + i * 7}deg) scale(${2.6 - 1.6 * eo(q)})`;
      });
      bob.setAttribute('transform', `translate(0 ${-Math.abs(Math.sin(t * 7)) * 3})`);
      run2.setAttribute('transform', `translate(${6 + Math.sin(t * 3) * 1.5} ${17 - Math.abs(Math.sin(t * 7)) * 2}) scale(.7)`);
      drops.forEach((d, k) => { const f = (t * 1.6 + k / 3) % 1; d.setAttribute('cy', (33 + f * 19).toFixed(2)); d.setAttribute('opacity', (1 - f * 0.7).toFixed(2)); });
      leg.style.opacity = win(t, 3.3, 3.7);
    };
  } };

  /* ===== N02 신청 절차 흐름도 ===== */
  const ICON = {
    doc: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 17h5"/>',
    tray: '<path d="M3 15l2.5-6h13l2.5 6v5H3z"/><path d="M3 15h5l1.5 2h5l1.5-2h5"/><path d="M12 2.5v6M9.5 6l2.5 2.5L14.5 6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M7.5 12.5l3 3 6-6.5"/>',
  };
  P.N02 = { L: 6, init(st) {
    st.style.background = 'linear-gradient(180deg,#f1f5fb,#e4ebf5)';
    const NAV = '#1e3a8a', GR = '#94a3b8';
    const S = [['서류 준비', ICON.doc], ['접수', ICON.tray], ['심사', ICON.search], ['결과 안내', ICON.check]];
    const X = [5, 30, 55, 80], BW = 15, BT = 21, BH = 17, CY = BT + BH / 2;
    const w = h(`<div class="fill"></div>`); st.append(w);
    const title = h(`<div style="position:absolute;left:5cqw;top:3.4cqw;font-size:4.2cqw;font-weight:900;color:${NAV};white-space:nowrap">○○ 지원금 신청 절차</div>`);
    const svg = h(`<svg viewBox="0 0 100 56.25" class="fill" fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${[0, 1, 2].map((i) => { const x1 = X[i] + BW + 1, x2 = X[i + 1] - 1.3;
        return `<path class="ar" d="M${x1} ${CY} H${x2}" stroke="${GR}" stroke-width=".6" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/><path class="ah" d="M${x2 - 1.5} ${CY - 1.5} L${x2} ${CY} L${x2 - 1.5} ${CY + 1.5}" stroke="${GR}" stroke-width=".6" opacity="0"/>`; }).join('')}</svg>`);
    w.append(title, svg);
    const boxes = S.map(([name, ic], i) => {
      const el = h(`<div style="position:absolute;left:${X[i]}cqw;top:${BT}cqw;width:${BW}cqw;height:${BH}cqw;box-sizing:border-box;border-radius:2cqw;border:.35cqw solid #cbd5e1;background:#fff;color:#475569;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1cqw">
        <svg viewBox="0 0 24 24" style="width:6.4cqw;height:6.4cqw" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ic}</svg>
        <div style="font-size:3.1cqw;font-weight:800;white-space:nowrap">${name}</div>
        <div class="no" style="position:absolute;left:-1.4cqw;top:-1.4cqw;width:4.6cqw;height:4.6cqw;border-radius:50%;background:${NAV};color:#fff;font-size:2.8cqw;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 .4cqw #fff">${i + 1}</div>
        <div class="ok" style="position:absolute;right:-1.2cqw;top:-1.2cqw;width:4.2cqw;height:4.2cqw;border-radius:50%;background:#16a34a;display:flex;align-items:center;justify-content:center;opacity:0;box-shadow:0 0 0 .4cqw #fff"><svg viewBox="0 0 24 24" style="width:2.8cqw;height:2.8cqw" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div></div>`);
      w.append(el); return el;
    });
    const chips = ['1일', '3일', '7일'].map((s, i) => {
      const el = h(`<div style="position:absolute;left:${(X[i] + BW + X[i + 1]) / 2}cqw;top:31.4cqw;background:#fef3c7;color:#92400e;border:.25cqw solid #fcd34d;font-size:2.7cqw;font-weight:900;padding:.3cqw 1cqw;border-radius:99px;white-space:nowrap;opacity:0">${s}</div>`);
      w.append(el); return el;
    });
    const doc = h(`<div style="position:absolute;left:0;top:0;width:5.6cqw;height:7cqw;filter:drop-shadow(0 .5cqw .6cqw rgba(30,58,138,.3));opacity:0"><svg viewBox="0 0 20 25" style="width:100%;height:100%"><path d="M2 1.5h11l5 5v17H2z" fill="#fff" stroke="${NAV}" stroke-width="1.4" stroke-linejoin="round"/><path d="M13 1.5v5h5" fill="#dbeafe" stroke="${NAV}" stroke-width="1.4" stroke-linejoin="round"/><path d="M5.5 11h9M5.5 14.5h9M5.5 18h6" stroke="${NAV}" stroke-width="1.3" stroke-linecap="round"/></svg></div>`);
    const stat = h(`<div style="position:absolute;left:50%;top:43.4cqw;display:flex;align-items:center;gap:1.2cqw;background:#fff;border-radius:99px;padding:1cqw 2.6cqw;box-shadow:0 .4cqw 1.2cqw rgba(30,58,138,.12);font-size:3.2cqw;font-weight:800;color:${NAV};white-space:nowrap;transform:translateX(-50%)"><span class="d" style="width:1.8cqw;height:1.8cqw;border-radius:50%;background:#f59e0b"></span><span class="s"></span></div>`);
    w.append(doc, stat, h(`<div class="cap" style="color:#94a3b8">예시</div>`));
    const ars = [...svg.querySelectorAll('.ar')], ahs = [...svg.querySelectorAll('.ah')];
    const sTxt = stat.querySelector('.s'), dot = stat.querySelector('.d');
    const cxs = X.map((x) => x + BW / 2), MV = [1.9, 2.9, 3.9];
    const TXT = ['지금 1단계 · 서류 준비', '지금 2단계 · 접수', '지금 3단계 · 심사 중', '4단계 결과 안내 · 완료'];
    return (t) => {
      w.style.opacity = 1 - win(t, 5.5, 5.95);
      title.style.opacity = win(t, 0.05, 0.35);
      const cur = t < 1.45 ? -1 : MV.filter((m) => t >= m + 0.5).length;
      boxes.forEach((el, i) => {
        const a = 0.15 + i * 0.16, p = win(t, a, a + 0.35);
        el.style.opacity = clamp(p * 3); el.style.transform = `scale(${0.6 + 0.4 * ebk(p)})`;
        const on = i === cur, done = i < cur;
        el.style.background = on ? NAV : done ? '#dbeafe' : '#fff';
        el.style.color = on ? '#fff' : done ? NAV : '#475569';
        el.style.borderColor = on || done ? NAV : '#cbd5e1';
        el.style.boxShadow = on ? `0 0 0 ${(0.8 + 0.5 * Math.sin(t * 8)).toFixed(2)}cqw rgba(59,130,246,.28), 0 1cqw 2.4cqw rgba(30,58,138,.3)` : '0 .4cqw 1cqw rgba(15,23,42,.08)';
        el.querySelector('.no').style.background = on ? '#f59e0b' : NAV;
        el.querySelector('.ok').style.opacity = done || (i === 3 && cur === 3) ? 1 : 0;
      });
      ars.forEach((el, i) => { const b = 0.55 + i * 0.16; el.style.strokeDashoffset = 1 - win(t, b, b + 0.3); el.style.stroke = i < cur ? NAV : GR; });
      ahs.forEach((el, i) => { const b = 0.55 + i * 0.16; el.style.opacity = win(t, b + 0.24, b + 0.32); el.style.stroke = i < cur ? NAV : GR; });
      chips.forEach((el, i) => { const c = 0.85 + i * 0.16, p = win(t, c, c + 0.3); el.style.opacity = clamp(p * 3); el.style.transform = `translateX(-50%) scale(${ebk(p)})`; });
      let pos = 0; MV.forEach((m) => { pos += eio(win(t, m, m + 0.5)); });
      const k = Math.min(2, Math.floor(pos)), f = pos - k;
      const x = lerp(cxs[k], cxs[k + 1], f), lift = Math.sin(f * Math.PI) * 2.6 + Math.sin(t * 5) * 0.35, dp = win(t, 1.2, 1.5);
      doc.style.opacity = dp;
      doc.style.transform = `translate(${(x - 2.8).toFixed(2)}cqw, ${(12.6 - lift - (1 - eo(dp)) * 4).toFixed(2)}cqw) rotate(${(Math.sin(f * Math.PI) * 10).toFixed(1)}deg)`;
      setT(sTxt, cur < 0 ? '신청 순서를 알려 드려요' : TXT[cur]);
      dot.style.background = cur === 3 ? '#16a34a' : '#f59e0b';
      stat.style.opacity = win(t, 1.1, 1.45);
    };
  } };

  /* ===== N03 채용 공고 카드 ===== */
  P.N03 = { L: 6, init(st) {
    st.style.background = 'linear-gradient(135deg,#fffaf0,#fdebd3)';
    const TL = '#0f766e';
    const w = h(`<div class="fill"></div>`); st.append(w);
    const kick = h(`<div style="position:absolute;left:6cqw;top:5.4cqw;background:${TL};color:#fff;font-size:2.8cqw;font-weight:800;padding:.6cqw 1.8cqw;border-radius:99px;white-space:nowrap">○○복지관 · 채용 공고</div>`);
    const hl = h(`<div style="position:absolute;left:5.6cqw;top:23.4cqw;width:28.4cqw;height:2.6cqw;background:#fcd34d;border-radius:.4cqw;transform-origin:0 50%;transform:scaleX(0)"></div>`);
    const tl = ['함께할 분을', '찾습니다'].map((s, i) => h(`<div style="position:absolute;left:6cqw;top:${11.6 + i * 7.6}cqw;font-size:6.8cqw;font-weight:900;color:#1c1917;letter-spacing:-.02em;white-space:nowrap;line-height:1.1">${s}</div>`));
    const C = [['모집 분야', '사회복지사 1명'], ['근무 조건', '주 5일 · 9시~18시'], ['마감일', '10월 31일까지']];
    const chips = C.map(([k, v], i) => h(`<div style="position:absolute;left:6cqw;top:${29 + i * 5.9}cqw;display:flex;align-items:center;gap:1.4cqw;background:#fff;border-radius:1.4cqw;padding:.8cqw 1.8cqw;box-shadow:0 .4cqw 1.2cqw rgba(120,53,15,.12);font-size:3cqw;white-space:nowrap;transform-origin:0 50%;opacity:0">
      <span style="color:${TL};font-weight:900">${k}</span><span style="width:.3cqw;height:2.6cqw;background:#e7e5e4"></span><span style="color:#1c1917;font-weight:800">${v}</span></div>`));
    const person = `<circle cx="50" cy="38" r="15"/><path d="M16 106 C16 76 31 63 50 63 C69 63 84 76 84 106 Z"/>`;
    const fig = h(`<div style="position:absolute;left:63cqw;top:5.5cqw;width:31cqw;height:31cqw;opacity:0">
      <svg viewBox="0 0 100 100" style="width:100%;height:100%;overflow:visible">
        <defs><clipPath id="n03c"><circle cx="50" cy="50" r="48"/></clipPath></defs>
        <circle cx="50" cy="50" r="48" fill="#ccfbf1"/>
        <g clip-path="url(#n03c)"><g class="pf" fill="#14b8a6" opacity="0">${person}</g>
        <g class="po" fill="#99f6e4" stroke="${TL}" stroke-width="2.6" stroke-dasharray="6 4.5">${person}</g></g>
        <circle cx="50" cy="50" r="48" fill="none" stroke="#fff" stroke-width="2.4"/>
        <g class="plus" transform="translate(77 73) scale(0)"><circle r="11" fill="#f59e0b" stroke="#fff" stroke-width="3"/><path d="M-5 0 H5 M0 -5 V5" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></g></svg></div>`);
    const flab = h(`<div style="position:absolute;left:78.5cqw;top:37.8cqw;font-size:3.4cqw;font-weight:900;color:${TL};white-space:nowrap;transform:translateX(-50%);opacity:0">당신의 자리</div>`);
    const band = h(`<div style="position:absolute;left:0;right:0;bottom:0;height:8.6cqw;background:#134e4a;display:flex;align-items:center;gap:2cqw;padding:0 6cqw;white-space:nowrap">
      <span style="background:#fcd34d;color:#422006;font-size:3cqw;font-weight:900;padding:.5cqw 1.6cqw;border-radius:99px">지원 방법</span>
      <span style="color:#f0fdfa;font-size:3cqw;font-weight:700">이메일·방문 접수 · 문의 02-000-0000</span></div>`);
    w.append(hl, kick, ...tl, ...chips, fig, flab, band, h(`<div class="cap" style="left:auto;right:3.6cqw;bottom:auto;top:3.4cqw;color:#a8a29e">예시</div>`));
    const po = fig.querySelector('.po'), pf = fig.querySelector('.pf'), plus = fig.querySelector('.plus');
    return (t) => {
      w.style.opacity = 1 - win(t, 5.5, 5.95);
      const kp = win(t, 0.15, 0.45); kick.style.opacity = kp; kick.style.transform = `translateY(${(1 - eo(kp)) * -2}cqw)`;
      tl.forEach((el, i) => { const p = win(t, 0.3 + i * 0.18, 0.8 + i * 0.18); el.style.opacity = clamp(p * 2); el.style.transform = `translateY(${(1 - eo(p)) * 4}cqw)`; });
      hl.style.transform = `scaleX(${eo(win(t, 0.9, 1.3))})`;
      chips.forEach((el, i) => { const p = win(t, 1.25 + i * 0.28, 1.6 + i * 0.28); el.style.opacity = clamp(p * 3); el.style.transform = `translateX(${(1 - eo(p)) * -6}cqw) scale(${0.85 + 0.15 * ebk(p)})`; });
      const fp = win(t, 0.5, 0.95); fig.style.opacity = clamp(fp * 2); fig.style.transform = `translateY(${(Math.sin(t * 2.2) * 0.5).toFixed(2)}cqw) scale(${0.7 + 0.3 * ebk(fp)})`;
      po.style.strokeDashoffset = (-t * 12).toFixed(2);
      const fl = win(t, 1.7, 2.1); pf.setAttribute('opacity', fl.toFixed(3)); po.setAttribute('opacity', (1 - 0.75 * fl).toFixed(3));
      plus.setAttribute('transform', `translate(77 73) scale(${ebk(win(t, 2.0, 2.35)).toFixed(3)})`);
      flab.style.opacity = win(t, 2.0, 2.4);
      const bp = eo(win(t, 2.35, 2.8)); band.style.clipPath = `inset(0 ${((1 - bp) * 100).toFixed(2)}% 0 0)`; band.style.opacity = bp > 0 ? 1 : 0;
    };
  } };

  /* ===== N04 조직도 펼치기 ===== */
  P.N04 = { L: 6, init(st) {
    st.style.background = 'linear-gradient(180deg,#f8fafc,#eaeff6)';
    const w = h(`<div class="fill"></div>`); st.append(w);
    const inner = h(`<div class="fill" style="transform-origin:50% 12%"></div>`); w.append(inner);
    const TEAMS = [['사업팀', '#0f766e', ['사례관리', '일자리']], ['교육팀', '#4338ca', ['직업교육', '상담']], ['행정팀', '#b45309', ['회계', '시설']]];
    const TX = [18, 50, 82];
    const ln = (d) => `<path d="${d}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`;
    const svg = h(`<svg viewBox="0 0 100 56.25" class="fill" fill="none" stroke="#94a3b8" stroke-width=".45" stroke-linecap="round">
      <g>${ln('M50 12.5 V16.25')}</g>
      <g>${ln('M50 16.25 H18')}${ln('M50 16.25 H82')}</g>
      <g>${TX.map((x) => ln(`M${x} 16.25 V20`)).join('')}</g>
      <g>${TX.map((x) => ln(`M${x} 27 V31.5`)).join('')}</g>
      <g>${TX.map((x) => ln(`M${x} 31.5 H${x - 7.5}`) + ln(`M${x} 31.5 H${x + 7.5}`)).join('')}</g>
      <g>${TX.map((x) => ln(`M${x - 7.5} 31.5 V36`) + ln(`M${x + 7.5} 31.5 V36`)).join('')}</g></svg>`);
    inner.append(svg);
    const box = (x, y, bw, bh, html, style) => { const el = h(`<div style="position:absolute;left:${x - bw / 2}cqw;top:${y}cqw;width:${bw}cqw;height:${bh}cqw;box-sizing:border-box;border-radius:1.4cqw;display:flex;flex-direction:column;align-items:center;justify-content:center;white-space:nowrap;opacity:0;${style}">${html}</div>`); inner.append(el); return el; };
    const b1 = box(50, 5.5, 20, 7, `<div style="font-size:3.4cqw;font-weight:900">센터장</div>`, 'background:#1e293b;color:#fff;box-shadow:0 .6cqw 1.6cqw rgba(15,23,42,.25)');
    const b2 = TEAMS.map(([n, c], i) => box(TX[i], 20, 22, 7, `<div style="font-size:3.2cqw;font-weight:900">${n}</div>`, `background:${c};color:#fff;box-shadow:0 .5cqw 1.4cqw rgba(15,23,42,.18)`));
    const b3 = [];
    TEAMS.forEach(([, c, rs], i) => rs.forEach((r, j) => b3.push(box(TX[i] + (j ? 7.5 : -7.5), 36, 13.5, 10,
      `<div style="font-size:2.8cqw;font-weight:800;color:#0f172a">${r}</div><div style="font-size:2.6cqw;font-weight:700;color:#64748b;margin-top:.3cqw">담당</div>`,
      `background:#fff;border-top:.7cqw solid ${c};box-shadow:0 .4cqw 1.2cqw rgba(15,23,42,.1)`))));
    const title = h(`<div style="position:absolute;left:4cqw;top:3.6cqw;font-size:3.2cqw;font-weight:900;color:#334155;white-space:nowrap">○○센터 조직도</div>`);
    w.append(title, h(`<div class="cap" style="color:#94a3b8">예시 · 직함만 표시</div>`));
    const G = [...svg.querySelectorAll('g')].map((g) => [...g.querySelectorAll('path')]);
    const GT = [[0.5, 0.7], [0.7, 1.0], [0.98, 1.12], [1.55, 1.7], [1.7, 1.95], [1.93, 2.07]];
    return (t) => {
      w.style.opacity = 1 - win(t, 5.5, 5.95);
      inner.style.transform = `scale(${(1.05 - 0.05 * eo(win(t, 0, 3))).toFixed(4)})`;
      title.style.opacity = win(t, 0.05, 0.35);
      G.forEach((ps, i) => { const v = 1 - win(t, GT[i][0], GT[i][1]); ps.forEach((p) => { p.style.strokeDashoffset = v; }); });
      const pop = (el, a) => { const p = win(t, a, a + 0.35); el.style.opacity = clamp(p * 3); el.style.transform = `scale(${0.5 + 0.5 * ebk(p)})`; };
      pop(b1, 0.15); b2.forEach((el, i) => pop(el, 1.05 + i * 0.1)); b3.forEach((el, i) => pop(el, 2.05 + i * 0.08));
    };
  } };

  /* ===== N05 인증·수상 배지 벽 (🖼️ 한 칸은 사진 액자) ===== */
  const glossRect = (id) => `<g clip-path="url(#${id})"><rect class="gl" x="-40" y="-10" width="18" height="120" fill="#fff" fill-opacity=".6" transform="skewX(-20)"/></g>`;
  const shieldD = 'M50 6 L86 18 V44 C86 68 70 84 50 94 C30 84 14 68 14 44 V18 Z';
  const shieldIn = 'M50 14 L78 23.5 V44 C78 63 66 76 50 85 C34 76 22 63 22 44 V23.5 Z';
  const grad = (id, a, b, c) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  let leaves = '';
  for (let k = 0; k < 9; k++) {
    const th = (110 + k * 17) * Math.PI / 180, x = 50 + Math.cos(th) * 37, y = 46 - Math.sin(th) * 37, r = -(th * 180 / Math.PI + 90);
    const c = k % 2 ? '#f59e0b' : '#fbbf24';
    leaves += `<ellipse cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" rx="7" ry="3" fill="${c}" transform="rotate(${r.toFixed(1)} ${x.toFixed(2)} ${y.toFixed(2)})"/>`;
    leaves += `<ellipse cx="${(100 - x).toFixed(2)}" cy="${y.toFixed(2)}" rx="7" ry="3" fill="${c}" transform="rotate(${(-r).toFixed(1)} ${(100 - x).toFixed(2)} ${y.toFixed(2)})"/>`;
  }
  let scallop = '';
  for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2, rr = k % 2 ? 31 : 36; scallop += `${k ? 'L' : 'M'}${(50 + Math.cos(a) * rr).toFixed(2)} ${(44 + Math.sin(a) * rr).toFixed(2)} `; }
  scallop += 'Z';
  const BADGE = [
    // 우수기관 인증 — 금메달 + 별
    `<defs>${grad('n05g1', '#fde68a', '#f59e0b', '#b45309')}<clipPath id="n05c1"><circle cx="50" cy="42" r="33"/></clipPath></defs>
     <path d="M36 64 L28 96 L39 90 L45 98 L51 68 Z" fill="#dc2626"/><path d="M64 64 L72 96 L61 90 L55 98 L49 68 Z" fill="#b91c1c"/>
     <circle cx="50" cy="42" r="33" fill="url(#n05g1)"/><circle cx="50" cy="42" r="26" fill="none" stroke="#fff7ed" stroke-opacity=".75" stroke-width="1.6" stroke-dasharray="3 2.4"/>
     <path d="M50 26 L54.7 36.5 L66 37.6 L57.5 45.2 L60 56.4 L50 50.6 L40 56.4 L42.5 45.2 L34 37.6 L45.3 36.5 Z" fill="#fffbeb"/>${glossRect('n05c1')}`,
    null, // 사진 액자
    // 안전 인증 — 파란 방패 + 체크
    `<defs>${grad('n05g3', '#bfdbfe', '#3b82f6', '#1e3a8a')}<clipPath id="n05c3"><path d="${shieldD}"/></clipPath></defs>
     <path d="${shieldD}" fill="url(#n05g3)"/><path d="${shieldIn}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-dasharray="3 2.4"/>
     <path d="M34 49 L45.5 60.5 L67 37" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>${glossRect('n05c3')}`,
    // 고객만족 대상 — 월계관 + 트로피
    `<defs>${grad('n05g4', '#86efac', '#16a34a', '#14532d')}<clipPath id="n05c4"><circle cx="50" cy="46" r="28.5"/></clipPath></defs>
     ${leaves}<circle cx="50" cy="46" r="28.5" fill="url(#n05g4)"/><circle cx="50" cy="46" r="23" fill="none" stroke="#f0fdf4" stroke-opacity=".7" stroke-width="1.6" stroke-dasharray="3 2.4"/>
     <path d="M39 31 H61 V39 C61 48 56 54 50 54 C44 54 39 48 39 39 Z" fill="#fef3c7"/>
     <path d="M39 34 H33.5 C33.5 42 36.5 45 41 45 M61 34 H66.5 C66.5 42 63.5 45 59 45" fill="none" stroke="#fef3c7" stroke-width="2.6" stroke-linecap="round"/>
     <rect x="47" y="54" width="6" height="6" fill="#fef3c7"/><rect x="41" y="60" width="18" height="5" rx="1.5" fill="#fef3c7"/>${glossRect('n05c4')}`,
    // 품질 인증 — 톱니 로제트 + 보석
    `<defs>${grad('n05g5', '#c7d2fe', '#6366f1', '#312e81')}<clipPath id="n05c5"><path d="${scallop}"/></clipPath></defs>
     <path d="M38 70 L31 97 L41 91 L46 98 L51 72 Z" fill="#7c3aed"/><path d="M62 70 L69 97 L59 91 L54 98 L49 72 Z" fill="#6d28d9"/>
     <path d="${scallop}" fill="url(#n05g5)"/><circle cx="50" cy="44" r="24" fill="none" stroke="#eef2ff" stroke-opacity=".75" stroke-width="1.6" stroke-dasharray="3 2.4"/>
     <path d="M39 38 L44.5 30.5 H55.5 L61 38 L50 55 Z" fill="#eef2ff"/><path d="M39 38 H61 M44.5 30.5 L50 38 L55.5 30.5 M50 38 V55" fill="none" stroke="#a5b4fc" stroke-width="1.3" stroke-linejoin="round"/>${glossRect('n05c5')}`,
    // 지역 공헌상 — 금빛 방패 + 하트
    `<defs>${grad('n05g6', '#fef3c7', '#f59e0b', '#92400e')}<clipPath id="n05c6"><path d="${shieldD}"/></clipPath></defs>
     <path d="${shieldD}" fill="url(#n05g6)"/><path d="${shieldIn}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-dasharray="3 2.4"/>
     <path d="M50 66 C36 56 30 49 30 41 C30 34 35.5 30 41 30 C45 30 48 32.5 50 35.5 C52 32.5 55 30 59 30 C64.5 30 70 34 70 41 C70 49 64 56 50 66 Z" fill="#fff7ed"/>${glossRect('n05c6')}`,
  ];
  P.N05 = { L: 5, init(st) {
    st.style.background = 'radial-gradient(ellipse at 50% 0%,#24375f,#0b1226 72%)';
    const w = h(`<div class="fill"></div>`); st.append(w);
    w.append(h(`<div class="fill" style="background:repeating-linear-gradient(90deg,rgba(255,255,255,.028) 0 .25cqw,transparent .25cqw 8cqw)"></div>`));
    const head = h(`<div style="position:absolute;left:0;right:0;top:3cqw;display:flex;align-items:center;justify-content:center;gap:2cqw;white-space:nowrap">
      <i style="width:9cqw;height:.3cqw;background:linear-gradient(90deg,transparent,#fcd34d)"></i><span style="font-size:3.4cqw;font-weight:900;color:#fcd34d;letter-spacing:.08em">인증 · 수상</span><i style="width:9cqw;height:.3cqw;background:linear-gradient(90deg,#fcd34d,transparent)"></i></div>`);
    w.append(head);
    const NAMES = ['우수기관 인증', '시상식 사진', '안전 인증', '고객만족 대상', '품질 인증', '지역 공헌상'];
    const CX = [20, 50, 80], TOPS = [10, 30.6];
    let photo = null, pgl = null;
    const cells = NAMES.map((nm, k) => {
      const cx = CX[k % 3], top = TOPS[(k / 3) | 0];
      let b;
      if (BADGE[k]) {
        b = h(`<div style="position:absolute;left:${cx - 7}cqw;top:${top}cqw;width:14cqw;height:14cqw;transform-origin:50% 0;opacity:0;filter:drop-shadow(0 .8cqw 1cqw rgba(0,0,0,.45))"><svg viewBox="0 0 100 100" style="width:100%;height:100%">${BADGE[k]}</svg></div>`);
      } else {
        b = h(`<div style="position:absolute;left:${cx - 10.5}cqw;top:${top + 0.5}cqw;width:21cqw;height:13.5cqw;box-sizing:border-box;padding:.8cqw;border-radius:.6cqw;background:linear-gradient(135deg,#fde68a,#b45309 55%,#fcd34d);transform-origin:50% 0;opacity:0;box-shadow:0 .8cqw 1.6cqw rgba(0,0,0,.5)">
          <div style="position:relative;width:100%;height:100%;overflow:hidden;border-radius:.2cqw;box-shadow:inset 0 0 0 .25cqw rgba(0,0,0,.35)"><div class="ph fill" style="background-size:cover;background-position:center"></div>
          <div class="pg fill" style="background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.5) 50%,transparent 65%);transform:translateX(-120%)"></div></div></div>`);
        photo = b.querySelector('.ph'); pgl = b.querySelector('.pg');
      }
      const lb = h(`<div style="position:absolute;left:${cx - 15}cqw;width:30cqw;top:${top + 14.6}cqw;text-align:center;font-size:2.8cqw;font-weight:800;color:#e2e8f0;white-space:nowrap;opacity:0">${nm}</div>`);
      w.append(b, lb);
      return { b, lb, g: b.querySelector('.gl') };
    });
    w.append(h(`<div class="cap" style="left:auto;right:3.5cqw;color:#94a3b8">예시</div>`));
    const set = () => { photo.style.backgroundImage = `url("${imgURL(0)}")`; }; set(); onImg(set);
    return (t) => {
      w.style.opacity = 1 - win(t, 4.5, 4.95);
      head.style.opacity = win(t, 0.05, 0.35);
      cells.forEach(({ b, lb, g }, i) => {
        const a = 0.2 + i * 0.22, p = win(t, a, a + 0.35), u = t - a;
        const sw = u > 0 ? Math.sin(u * 11) * 9 * Math.exp(-u * 3.2) : 0;
        b.style.opacity = clamp(p * 4);
        b.style.transform = `translateY(${((1 - eo(p)) * -7).toFixed(2)}cqw) rotate(${sw.toFixed(2)}deg)`;
        lb.style.opacity = win(t, a + 0.3, a + 0.6);
        const gs = win(t, 1.75 + i * 0.18, 2.3 + i * 0.18);
        if (g) g.setAttribute('x', (-40 + gs * 180).toFixed(1));
        else pgl.style.transform = `translateX(${(-120 + gs * 240).toFixed(1)}%)`;
      });
    };
  } };

  /* ===== N06 모금·목표 달성 온도계 ===== */
  P.N06 = { L: 6, init(st) {
    st.style.background = 'linear-gradient(135deg,#fff7f7,#ffe1e6)';
    const w = h(`<div class="fill"></div>`); st.append(w);
    const TOP = 7, BOT = 43;
    const spk = 'M0 -2.2 L.55 -.55 L2.2 0 L.55 .55 L0 2.2 L-.55 .55 L-2.2 0 L-.55 -.55 Z';
    const svg = h(`<svg viewBox="0 0 100 56.25" class="fill">
      <rect x="19.5" y="3.5" width="9" height="43" rx="4.5" fill="#fff" stroke="#fecdd3" stroke-width=".6"/>
      <circle cx="24" cy="47.5" r="7" fill="#fff" stroke="#fecdd3" stroke-width=".6"/>
      <rect x="21.4" y="5.4" width="5.2" height="40" rx="2.6" fill="#ffe4e6"/>
      <rect class="liq" x="21.4" y="43" width="5.2" height="4" rx="2.6" fill="${RED}"/>
      <circle cx="24" cy="47.5" r="5.3" fill="${RED}"/><circle cx="22.2" cy="45.8" r="1.4" fill="#fff" opacity=".45"/>
      <rect x="22.1" y="7" width="1" height="34" rx=".5" fill="#fff" opacity=".5"/>
      ${[0, 0.25, 0.5, 0.75, 1].map((p) => { const y = BOT - p * (BOT - TOP); return `<path d="M29.4 ${y} H31.8" stroke="#fb7185" stroke-width=".45"/><text x="32.8" y="${(y + 0.95).toFixed(2)}" font-size="2.7" font-weight="800" fill="#9f1239">${Math.round(p * 100)}${p === 1 ? '%' : ''}</text>`; }).join('')}
      <g class="sp1">${[...Array(7)].map(() => `<path d="${spk}" fill="#f59e0b"/>`).join('')}</g>
      <g class="sp2">${[[43, 36], [69.8, 36.2], [68.5, 44.6], [46.5, 44.8]].map(([x, y]) => `<path d="${spk}" fill="#f59e0b" data-x="${x}" data-y="${y}"/>`).join('')}</g></svg>`);
    const bub = h(`<div style="position:absolute;left:6.4cqw;top:0;display:flex;align-items:center;white-space:nowrap;opacity:0">
      <span class="pc" style="background:${RED};color:#fff;font-size:3.2cqw;font-weight:900;padding:.6cqw 1.4cqw;border-radius:1cqw;font-variant-numeric:tabular-nums">0%</span>
      <i style="width:0;height:0;border-top:1.2cqw solid transparent;border-bottom:1.2cqw solid transparent;border-left:1.4cqw solid ${RED}"></i></div>`);
    const tx = h(`<div style="position:absolute;left:44cqw;top:8.5cqw;right:4cqw;color:#1c1917;white-space:nowrap">
      <div style="font-size:3.2cqw;font-weight:900;color:#be123c">이웃 사랑 나눔 모금</div>
      <div style="display:flex;align-items:baseline;gap:1cqw;margin-top:1cqw"><span class="n" style="font-size:12cqw;font-weight:900;line-height:1;font-variant-numeric:tabular-nums;color:${RED}">0</span><span style="font-size:5cqw;font-weight:900">만 원</span></div>
      <div style="font-size:3.4cqw;font-weight:700;color:#57534e;margin-top:1.6cqw">목표 1,000만 원</div>
      <div class="ch" style="display:inline-block;margin-top:2.4cqw;background:#fbbf24;color:#451a03;font-size:3.4cqw;font-weight:900;padding:1cqw 2.4cqw;border-radius:99px;transform-origin:0 50%;opacity:0">목표까지 22%</div></div>`);
    w.append(svg, bub, tx, h(`<div class="cap" style="left:auto;right:4cqw;color:#9f1239;opacity:.6">예시 금액</div>`));
    const liq = svg.querySelector('.liq'), s1 = [...svg.querySelectorAll('.sp1 path')], s2 = [...svg.querySelectorAll('.sp2 path')];
    const n = tx.querySelector('.n'), ch = tx.querySelector('.ch'), pc = bub.querySelector('.pc');
    return (t) => {
      w.style.opacity = 1 - win(t, 5.5, 5.95);
      tx.style.opacity = win(t, 0.1, 0.45);
      const p = 0.78 * eio(win(t, 0.5, 3.2)), y = BOT - p * (BOT - TOP);
      liq.setAttribute('y', y.toFixed(2)); liq.setAttribute('height', (47 - y).toFixed(2));
      setT(n, String(Math.round(p * 1000)));
      setT(pc, Math.round(p * 100) + '%');
      bub.style.opacity = win(t, 0.5, 0.8); bub.style.transform = `translateY(${(y - 2.5).toFixed(2)}cqw)`;
      const cp = win(t, 3.2, 3.55); ch.style.opacity = clamp(cp * 3); ch.style.transform = `scale(${ebk(cp).toFixed(3)})`;
      const sp = win(t, 3.2, 4.2);
      s1.forEach((el, i) => { const a = -Math.PI / 2 + (i - 3) * 0.36, r = 2 + 6 * eo(sp), s = Math.sin(sp * Math.PI) * (0.8 + (i % 3) * 0.25);
        el.setAttribute('transform', `translate(${(24 + Math.cos(a) * r).toFixed(2)} ${(y + Math.sin(a) * r).toFixed(2)}) scale(${s.toFixed(3)})`); });
      s2.forEach((el, i) => { const q = win(t, 3.4 + i * 0.12, 4.3 + i * 0.12), s = Math.sin(q * Math.PI) * 1.1;
        el.setAttribute('transform', `translate(${el.dataset.x} ${el.dataset.y}) rotate(${(q * 90).toFixed(1)}) scale(${s.toFixed(3)})`); });
    };
  } };

  /* ===== N07 사람 아이콘 통계 ===== */
  P.N07 = { L: 5, init(st) {
    st.style.background = '#f8fafc';
    const w = h(`<div class="fill"></div>`); st.append(w);
    const N = 23;
    let uses = '';
    for (let i = 0; i < 100; i++) uses += `<use href="#n07p" x="${(i % 10) * 10}" y="${((i / 10) | 0) * 10}" fill="#cbd5e1" opacity="0"/>`;
    const grid = h(`<svg viewBox="0 0 100 100" style="position:absolute;left:5cqw;top:6.1cqw;width:44cqw;height:44cqw;overflow:visible">
      <defs><symbol id="n07p" viewBox="0 0 10 10" width="10" height="10"><circle cx="5" cy="2.6" r="1.75"/><path d="M2.3 9.3 V6.7 C2.3 5.2 3.4 4.6 5 4.6 C6.6 4.6 7.7 5.2 7.7 6.7 V9.3 Z"/></symbol></defs>${uses}</svg>`);
    const R = h(`<div style="position:absolute;left:55cqw;top:9cqw;right:3cqw;white-space:nowrap">
      <div class="k" style="font-size:3.2cqw;font-weight:800;color:#475569">교육 뒤 취업한 참여자</div>
      <div class="n" style="font-size:14cqw;font-weight:900;color:${RED};line-height:1.05;font-variant-numeric:tabular-nums;margin-top:.6cqw">0%</div>
      <div class="a" style="font-size:4.6cqw;font-weight:900;color:#0f172a;margin-top:.8cqw">10명 중 약 2명</div>
      <div class="b" style="font-size:3cqw;font-weight:700;color:#64748b;margin-top:.8cqw">100명 중 23명</div>
      <div class="c" style="font-size:2.6cqw;font-weight:700;color:#94a3b8;margin-top:3cqw">예시 통계 · 출처 표기 자리</div></div>`);
    w.append(grid, R);
    const us = [...grid.querySelectorAll('use')];
    const [k, nn, a, b, c] = ['k', 'n', 'a', 'b', 'c'].map((s) => R.querySelector('.' + s));
    return (t) => {
      w.style.opacity = 1 - win(t, 4.5, 4.95);
      us.forEach((u, i) => {
        const col = i % 10, row = (i / 10) | 0, base = win(t, 0.05 + row * 0.04, 0.3 + row * 0.04);
        let s = 0.6 + 0.4 * eo(base), fill = '#cbd5e1';
        if (i < N) { const at = 0.6 + i * 0.065, q = win(t, at, at + 0.22); if (t >= at) { fill = RED; s = 1 + 0.45 * Math.sin(q * Math.PI); } }
        const cx = col * 10 + 5, cy = row * 10 + 5;
        u.setAttribute('opacity', base.toFixed(3)); u.setAttribute('fill', fill);
        u.setAttribute('transform', `translate(${cx} ${cy}) scale(${s.toFixed(3)}) translate(${-cx} ${-cy})`);
      });
      const cnt = t < 0.6 ? 0 : Math.min(N, Math.floor((t - 0.6) / 0.065) + 1);
      setT(nn, cnt + '%');
      k.style.opacity = win(t, 0.1, 0.4); nn.style.opacity = win(t, 0.3, 0.6);
      a.style.opacity = win(t, 2.1, 2.4); a.style.transform = `translateY(${((1 - eo(win(t, 2.1, 2.5))) * 2).toFixed(2)}cqw)`;
      b.style.opacity = win(t, 2.25, 2.55); c.style.opacity = win(t, 2.4, 2.7);
    };
  } };

  /* ===== N08 FAQ 카드 넘기기 ===== */
  P.N08 = { L: 7, init(st) {
    st.style.background = 'linear-gradient(135deg,#eef2ff,#dfe5ff)';
    const IND = '#4338ca';
    const w = h(`<div class="fill"></div>`); st.append(w);
    const left = h(`<div style="position:absolute;left:5.5cqw;top:11cqw;white-space:nowrap">
      <div style="font-size:3cqw;font-weight:900;color:${IND};letter-spacing:.25em">FAQ</div>
      <div style="font-size:6.4cqw;font-weight:900;color:#1e1b4b;line-height:1.15;margin-top:1cqw">자주 묻는<br>질문</div>
      <div style="font-size:2.8cqw;font-weight:700;color:#6366f1;margin-top:2cqw;line-height:1.45">궁금한 점을<br>한 장씩 풀어 드려요</div>
      <div class="pg" style="display:flex;gap:1cqw;margin-top:3cqw"><i style="height:1.2cqw;border-radius:99px"></i><i style="height:1.2cqw;border-radius:99px"></i></div></div>`);
    const deco = (dx, dy, r, o) => h(`<div style="position:absolute;left:39cqw;top:12cqw;width:54cqw;height:34cqw;box-sizing:border-box;border-radius:2.4cqw;background:${o};border:.3cqw solid #818cf8;transform:translate(${dx}cqw,${dy}cqw) rotate(${r}deg)"></div>`);
    w.append(left, deco(3.4, 2.8, 5, '#b4bff9'), deco(1.7, 1.4, 2.5, '#d4dbff'));
    const QA = [['신청은 어디서<br>하나요?', '신청은 어디서 하나요?', '가까운 주민센터나<br>온라인으로 신청해요.'], ['준비 서류는<br>뭔가요?', '준비 서류는 뭔가요?', '신분증과 신청서<br>한 장이면 돼요.']];
    const cards = QA.map(([qb, q, a], i) => {
      const el = h(`<div style="position:absolute;left:39cqw;top:12cqw;width:54cqw;height:34cqw">
        <div class="fill" style="border-radius:2.4cqw;background:linear-gradient(135deg,#4f46e5,#3730a3);box-shadow:0 1.4cqw 3cqw rgba(49,46,129,.35);display:flex;flex-direction:column;justify-content:center;gap:2cqw;padding:0 5cqw;color:#fff">
          <div style="display:flex;align-items:center;gap:1.6cqw;white-space:nowrap"><span style="width:7cqw;height:7cqw;border-radius:50%;background:#fff;color:${IND};font-size:4.4cqw;font-weight:900;display:flex;align-items:center;justify-content:center">Q</span><span style="font-size:3cqw;font-weight:800;color:#c7d2fe">질문 ${i + 1}</span></div>
          <div style="font-size:4.8cqw;font-weight:900;line-height:1.3;white-space:nowrap">${qb}</div></div>
        <div class="fill" style="border-radius:2.4cqw;background:#fff;box-shadow:0 1.4cqw 3cqw rgba(49,46,129,.3);padding:3.4cqw 4.4cqw;transform:scaleX(-1);visibility:hidden">
          <div style="font-size:2.8cqw;font-weight:800;color:#6366f1;white-space:nowrap">Q${i + 1}. ${q}</div>
          <div style="height:.3cqw;background:#e0e7ff;margin:1.8cqw 0"></div>
          <div style="display:flex;gap:1.6cqw;align-items:flex-start"><span style="flex:none;width:6cqw;height:6cqw;border-radius:50%;background:#f59e0b;color:#fff;font-size:3.6cqw;font-weight:900;display:flex;align-items:center;justify-content:center">A</span>
            <div style="font-size:3.6cqw;font-weight:800;color:#1e1b4b;line-height:1.4;white-space:nowrap">${a}</div></div>
          <div style="position:absolute;left:4.4cqw;bottom:3cqw;font-size:2.6cqw;font-weight:700;color:#94a3b8;white-space:nowrap">더 궁금하면 02-000-0000</div></div></div>`);
      w.append(el); return el;
    });
    w.append(h(`<div class="cap" style="color:#818cf8">예시</div>`));
    const dots = [...left.querySelectorAll('.pg i')];
    const OFF = [-0.6, 2.9];
    const place = (el, u) => {
      const fr = el.children[0], bk = el.children[1];
      let ang = 0, tx = 0, ty = 0, rot = 0, op = 1, z = 3;
      if (u < 0.8) ang = 0;
      else if (u < 1.25) ang = 180 * eio((u - 0.8) / 0.45);
      else if (u < 3.1) ang = 180;
      else if (u < 3.5) { const p = eio((u - 3.1) / 0.4); ang = 180; tx = p * 40; ty = -p * 3; rot = p * 14; op = 1 - p; z = 4; }
      else if (u < 6.6) op = 0;
      else { const p = eo((u - 6.6) / 0.4); tx = (1 - p) * 1.7; ty = (1 - p) * 1.4; rot = (1 - p) * 2.5; z = 2; }
      el.style.opacity = op; el.style.visibility = op > 0 ? 'visible' : 'hidden'; el.style.zIndex = z;
      el.style.transform = `translate(${tx.toFixed(2)}cqw,${ty.toFixed(2)}cqw) rotate(${rot.toFixed(2)}deg) perspective(${Math.round(st.clientWidth * 1.3)}px) rotateY(${ang.toFixed(2)}deg)`;
      fr.style.visibility = ang < 90 ? 'inherit' : 'hidden'; bk.style.visibility = ang >= 90 ? 'inherit' : 'hidden';
    };
    return (t) => {
      const us = OFF.map((o) => (((t - o) % 7) + 7) % 7);
      cards.forEach((el, i) => place(el, us[i]));
      const top = us[1] < 3.1 || us[1] >= 6.6 ? 1 : 0;
      dots.forEach((d, i) => { d.style.width = i === top ? '4cqw' : '1.2cqw'; d.style.background = i === top ? IND : '#a5b4fc'; });
    };
  } };
}
