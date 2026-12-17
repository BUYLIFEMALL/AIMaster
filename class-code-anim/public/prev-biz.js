// 📊📣🌸🎓📢 실무 28 — 보고 R01~R07 · 광고 A01~A07 · 홍보 P01~P07 · 직무 교육 L06~L10 · 공지 N10·N11 (2026-11-09 코드 애니 3판)
// 규칙: previews.js 의 H(도구 상자)만 쓰고, 미리보기는 «시간 t의 순수 함수»로(같은 t면 같은 그림).
//   motion.json 의 dx(🔍 자세히 장면 순서)는 여기 타이밍을 그대로 옮긴 것 — 고치면 둘 다(결정 N3).
//   숫자·이름은 전부 예시(카드 칸 예시와 같게). 광고·홍보는 기본 세로라 가운데 세로 화면(9:16)에 그림.
import { draw as sceneDraw } from './scene.js';
export function register(P, H) {
  const { clamp, eo, eio, ebk, win, h, PAPER, INK, RED, YEL, imgURL, onImg } = H;
  const GRN = '#1E9E5A', BLU = '#2563EB', SOFT = '#6B6458';
  const fmt = (n) => Math.round(n).toLocaleString('ko-KR');
  const fadeOut = (el, t, a, b) => { el.style.opacity = 1 - win(t, a, b); };
  const rise = (el, p, d = 3) => { el.style.opacity = clamp(p); el.style.transform = `translateY(${(1 - clamp(p)) * d}cqw)`; };
  const pop = (el, p, r = 0) => { el.style.opacity = clamp(p * 2); el.style.transform = `scale(${p}) rotate(${r}deg)`; };
  const shake = (t, a, len = 0.3, amp = 0.8) => { if (t < a || t > a + len) return ''; const d = 1 - (t - a) / len; return `translate(${Math.sin(t * 90) * amp * d}cqw,${Math.cos(t * 75) * amp * 0.6 * d}cqw)`; };
  // 세로 화면(9:16) 틀 — 광고·홍보 카드는 기본 세로
  const vbox = (st, bg) => { st.style.background = '#1d1b18'; const b = h(`<div style="position:absolute;left:50%;top:3%;height:94%;aspect-ratio:9/16;transform:translateX(-50%);border-radius:2cqw;overflow:hidden;background:${bg};box-shadow:0 1.5cqw 4cqw rgba(0,0,0,.5);container-type:inline-size;color:${INK};line-height:1.25"></div>`); st.append(b); return b; };
  const fbox = (st, bg, ratio = '4/5') => { st.style.background = '#1d1b18'; const b = h(`<div style="position:absolute;left:50%;top:3%;height:94%;aspect-ratio:${ratio};transform:translateX(-50%);border-radius:1.6cqw;overflow:hidden;background:${bg};box-shadow:0 1.5cqw 4cqw rgba(0,0,0,.5);container-type:inline-size;color:${INK};line-height:1.25"></div>`); st.append(b); return b; };

  /* ---------- R01 핵심 숫자 4칸 ---------- */
  P.R01 = { L: 6, init(st) {
    st.style.background = PAPER;
    const w = h(`<div class="fill" style="color:${INK}"></div>`); st.append(w);
    const title = h(`<div style="position:absolute;left:6cqw;top:4.5cqw;font-size:4.6cqw;font-weight:900">10월 운영 보고 <span style="font-size:2.4cqw;color:${SOFT};font-weight:700">숫자는 예시</span></div>`);
    const K = [['매출', 3200, '만 원'], ['신규 고객', 148, '명'], ['재방문율', 41, '%'], ['객단가', 21000, '원']];
    const grid = h(`<div style="position:absolute;left:6cqw;right:6cqw;top:13cqw;bottom:5cqw;display:grid;grid-template-columns:1fr 1fr;gap:2.2cqw"></div>`);
    const tiles = K.map(([n, v, u]) => { const e = h(`<div style="background:#fff;border:.35cqw solid #e2dccf;border-radius:1.6cqw;padding:2cqw 2.6cqw;display:flex;flex-direction:column;justify-content:center">
      <div style="font-size:2.8cqw;font-weight:800;color:${SOFT}">${n}</div><div style="font-size:7cqw;font-weight:900;font-variant-numeric:tabular-nums;letter-spacing:-.02em"><span class="v">0</span><span style="font-size:3.2cqw;margin-left:.6cqw">${u}</span></div></div>`); grid.append(e); return e; });
    w.append(title, grid);
    return (t) => {
      fadeOut(w, t, 5.4, 5.9); rise(title, eo(win(t, 0.2, 0.7)), -2);
      tiles.forEach((e, i) => { rise(e, eo(win(t, 0.6 + i * 0.25, 1.0 + i * 0.25))); e.querySelector('.v').textContent = fmt(K[i][1] * eo(win(t, 0.9 + i * 0.25, 2.3 + i * 0.25))); });
    };
  } };

  /* ---------- R02 목표 대비 달성 게이지 ---------- */
  P.R02 = { L: 5, init(st) {
    st.style.background = PAPER;
    const w = h(`<div class="fill" style="color:${INK}"></div>`); st.append(w);
    const lab = h(`<div style="position:absolute;left:0;right:0;top:5cqw;text-align:center;font-size:3.6cqw;font-weight:900">4분기 신규 회원 <span style="color:${SOFT};font-weight:700;font-size:2.6cqw">목표 300명</span></div>`);
    const R = 40, C = Math.PI * R;
    const svg = h(`<svg viewBox="0 0 100 58" style="position:absolute;left:50%;top:12cqw;width:56cqw;transform:translateX(-50%)"><path d="M10 52 A40 40 0 0 1 90 52" fill="none" stroke="#e2dccf" stroke-width="9" stroke-linecap="round"/><path class="fg" d="M10 52 A40 40 0 0 1 90 52" fill="none" stroke="${GRN}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>`);
    const num = h(`<div style="position:absolute;left:0;right:0;top:30cqw;text-align:center;font-size:9cqw;font-weight:900;font-variant-numeric:tabular-nums">0%</div>`);
    const sub = h(`<div style="position:absolute;left:0;right:0;top:41.5cqw;text-align:center;font-size:3cqw;font-weight:800;color:${SOFT}">246 / 300명</div>`);
    const chip = h(`<div style="position:absolute;left:50%;top:47.5cqw;transform:translateX(-50%);background:${INK};color:#fff;font-size:3cqw;font-weight:900;padding:.7cqw 2.4cqw;border-radius:99cqw;white-space:nowrap">목표의 82%</div>`);
    w.append(lab, svg, num, sub, chip); const fg = svg.querySelector('.fg');
    return (t) => {
      fadeOut(w, t, 4.5, 4.95); rise(lab, eo(win(t, 0.1, 0.5)), -2);
      const p = eio(win(t, 0.6, 2.6)) * 0.82; fg.setAttribute('stroke-dashoffset', String(C * (1 - p)));
      num.textContent = Math.round(p * 100) + '%'; sub.style.opacity = win(t, 0.6, 1);
      const c = ebk(win(t, 2.7, 3.1)); chip.style.opacity = clamp(c * 2); chip.style.transform = `translateX(-50%) scale(${c})`;
    };
  } };

  /* ---------- R03 월별 추이 꺾은선 ---------- */
  P.R03 = { L: 6, init(st) {
    st.style.background = PAPER;
    const V = [820, 760, 940, 1120, 1010, 880, 1180, 1260], M = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월'];
    const X = (i) => 10 + i * 11.4, Y = (v) => 50 - (v - 700) / 600 * 32;   // 맨 위 «최고» 깃발 자리를 남김
    const pts = V.map((v, i) => `${X(i)},${Y(v)}`).join(' ');
    const svg = h(`<svg viewBox="0 0 100 60" class="fill" style="width:100%;height:100%">
      <text x="6" y="6.5" font-size="3.6" font-weight="900" fill="${INK}">월 매출(만 원) · 예시</text>
      ${[0, 1, 2, 3].map((k) => `<line x1="8" x2="94" y1="${10 + k * 13.3}" y2="${10 + k * 13.3}" stroke="#e2dccf" stroke-width=".3"/>`).join('')}
      ${M.map((m, i) => `<text x="${X(i)}" y="57" font-size="2.4" text-anchor="middle" fill="${SOFT}">${m}</text>`).join('')}
      <polyline class="ln" points="${pts}" fill="none" stroke="${BLU}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
      ${V.map((v, i) => `<g class="d" opacity="0"><circle cx="${X(i)}" cy="${Y(v)}" r="1.1" fill="${BLU}"/><text x="${X(i)}" y="${Y(v) - 2.4}" font-size="2.3" text-anchor="middle" fill="${INK}" font-weight="800">${fmt(v)}</text></g>`).join('')}
      <g class="fmax" opacity="0"><line x1="${X(7)}" x2="${X(7)}" y1="${Y(1260) - 4}" y2="${Y(1260) - 11}" stroke="${INK}" stroke-width=".5"/><path d="M${X(7)} ${Y(1260) - 11} l6 1.6 -6 1.6z" fill="${GRN}"/><text x="${X(7) - 1}" y="${Y(1260) - 12}" font-size="2.4" text-anchor="end" font-weight="900" fill="${GRN}">최고</text></g>
      <g class="fmin" opacity="0"><line x1="${X(1)}" x2="${X(1)}" y1="${Y(760) + 1.6}" y2="${Y(760) + 7}" stroke="${INK}" stroke-width=".5"/><path d="M${X(1)} ${Y(760) + 7} l6 1.6 -6 1.6z" fill="${RED}"/><text x="${X(1) + 7}" y="${Y(760) + 9.2}" font-size="2.4" font-weight="900" fill="${RED}">최저</text></g></svg>`);
    st.append(svg); const ln = svg.querySelector('.ln'), dots = [...svg.querySelectorAll('.d')], fmax = svg.querySelector('.fmax'), fmin = svg.querySelector('.fmin');
    return (t) => {
      svg.style.opacity = 1 - win(t, 5.4, 5.9);
      const p = eio(win(t, 0.5, 3.5)); ln.setAttribute('stroke-dashoffset', String(100 * (1 - p)));
      dots.forEach((d, i) => d.setAttribute('opacity', String(win(p * 7, i - 0.2, i + 0.1))));
      fmax.setAttribute('opacity', String(eo(win(t, 3.6, 4.0)))); fmin.setAttribute('opacity', String(eo(win(t, 3.8, 4.2))));
    };
  } };

  /* ---------- R04 구성비 도넛 ---------- */
  P.R04 = { L: 5, init(st) {
    st.style.background = PAPER;
    const D = [['배달', 46, RED], ['매장', 38, BLU], ['포장', 16, YEL]];
    const R = 15.9, C = 2 * Math.PI * R; let acc = 0;
    const segs = D.map(([n, v, c]) => { const s = { n, v, c, start: acc }; acc += v; return s; });
    const svg = h(`<svg viewBox="0 0 100 56.25" class="fill" style="width:100%;height:100%">
      <text x="6" y="7" font-size="3.6" font-weight="900" fill="${INK}">10월 매출 구성 · 예시</text>
      <g transform="translate(38 31)">${segs.map((s, i) => `<circle class="sg" data-i="${i}" r="${R}" cx="0" cy="0" fill="none" stroke="${s.c}" stroke-width="7" stroke-dasharray="0 ${C}" transform="rotate(${-90 + s.start * 3.6})"/>`).join('')}
      <text class="ct" x="0" y="1.4" font-size="4.6" font-weight="900" text-anchor="middle" fill="${INK}" opacity="0">배달 46%</text></g>
      ${segs.map((s, i) => `<g class="lg" opacity="0" transform="translate(64 ${22 + i * 8})"><rect width="3.4" height="3.4" rx=".8" fill="${s.c}"/><text x="5" y="3" font-size="3.4" font-weight="800" fill="${INK}">${s.n} ${s.v}%</text></g>`).join('')}</svg>`);
    st.append(svg); const sg = [...svg.querySelectorAll('.sg')], lg = [...svg.querySelectorAll('.lg')], ct = svg.querySelector('.ct');
    return (t) => {
      svg.style.opacity = 1 - win(t, 4.5, 4.95);
      sg.forEach((e, i) => { const s = segs[i], p = eio(win(t, 0.5 + i * 0.7, 1.2 + i * 0.7)); e.setAttribute('stroke-dasharray', `${C * s.v / 100 * p} ${C}`);
        const out = i === 0 ? ebk(win(t, 2.8, 3.2)) * 1.6 : 0, mid = (-90 + (s.start + s.v / 2) * 3.6) * Math.PI / 180;
        e.style.transform = `translate(${Math.cos(mid) * out}px,${Math.sin(mid) * out}px)`; lg[i].setAttribute('opacity', String(eo(win(t, 0.8 + i * 0.7, 1.2 + i * 0.7)))); });
      ct.setAttribute('opacity', String(eo(win(t, 3.0, 3.4))));
    };
  } };

  /* ---------- R05 전월 대비 증감 카드 ---------- */
  P.R05 = { L: 4, init(st) {
    st.style.background = 'radial-gradient(circle at 30% 20%,#2a3346,#11151f 70%)';
    const card = h(`<div style="position:absolute;left:50%;top:50%;width:62cqw;transform:translate(-50%,-50%);background:#fff;border-radius:2cqw;padding:3.4cqw 4cqw;color:${INK};box-shadow:0 2cqw 5cqw rgba(0,0,0,.4)">
      <div style="font-size:3.2cqw;font-weight:800;color:${SOFT}">이번 달 매출 · 예시</div>
      <div style="display:flex;align-items:baseline;gap:2.4cqw;margin-top:1cqw"><div class="v" style="font-size:9cqw;font-weight:900;font-variant-numeric:tabular-nums;letter-spacing:-.02em">3,200<span style="font-size:4cqw">만 원</span></div>
      <div class="ch" style="font-size:5cqw;font-weight:900;color:${GRN};white-space:nowrap">▲ +7.1%</div></div>
      <div class="b" style="font-size:2.8cqw;font-weight:700;color:${SOFT};margin-top:.6cqw">지난달 대비</div></div>`);
    st.append(card); const ch = card.querySelector('.ch'), b = card.querySelector('.b');
    return (t) => {
      card.style.opacity = eo(win(t, 0.1, 0.5)) * (1 - win(t, 3.55, 3.95));
      const p = eo(win(t, 1.0, 1.5)); ch.style.opacity = p; ch.style.transform = `translateX(${(1 - p) * 6}cqw) translateY(${-Math.sin(win(t, 1.5, 1.8) * Math.PI) * 1.2}cqw)`;
      b.style.opacity = win(t, 1.6, 2.0);
    };
  } };

  /* ---------- R06 일정 막대(간트) ---------- */
  P.R06 = { L: 7, init(st) {
    st.style.background = PAPER;
    const T = [['기획', 0, 2], ['디자인', 1, 4], ['제작', 3, 7], ['오픈', 7, 8]], WK = 8, TODAY = 5;
    const L0 = 22, Wd = 72, X = (w) => L0 + w / WK * Wd;
    const svg = h(`<svg viewBox="0 0 100 56.25" class="fill" style="width:100%;height:100%">
      <text x="6" y="7" font-size="3.6" font-weight="900" fill="${INK}">새 지점 오픈 준비 · 예시</text>
      ${[...Array(WK + 1)].map((_, i) => `<line x1="${X(i)}" x2="${X(i)}" y1="12" y2="50" stroke="#e2dccf" stroke-width=".25"/>${i < WK ? `<text x="${X(i + 0.5)}" y="53.5" font-size="2.2" text-anchor="middle" fill="${SOFT}">${i + 1}주</text>` : ''}`).join('')}
      ${T.map(([n, a, b], i) => `<text x="6" y="${18.5 + i * 9}" font-size="3" font-weight="800" fill="${INK}">${n}</text><rect class="bar" data-i="${i}" x="${X(a)}" y="${15 + i * 9}" height="5" width="0" rx="1.2" fill="${b <= TODAY ? INK : '#b8b0a0'}"/>`).join('')}
      <g class="td" opacity="0"><line class="tl" x1="${X(0)}" x2="${X(0)}" y1="11" y2="50" stroke="${RED}" stroke-width=".7"/><text class="tt" x="${X(0)}" y="10" font-size="2.4" font-weight="900" text-anchor="middle" fill="${RED}">오늘</text></g></svg>`);
    st.append(svg); const bars = [...svg.querySelectorAll('.bar')], td = svg.querySelector('.td'), tl = svg.querySelector('.tl'), tt = svg.querySelector('.tt');
    return (t) => {
      svg.style.opacity = 1 - win(t, 6.4, 6.9);
      bars.forEach((e, i) => { const [, a, b] = T[i]; e.setAttribute('width', String((X(b) - X(a)) * eio(win(t, 0.5 + i * 0.6, 1.3 + i * 0.6)))); });
      td.setAttribute('opacity', String(win(t, 3.4, 3.6))); const x = X(TODAY * eio(win(t, 3.6, 4.8)) + 0.5 * win(t, 3.6, 4.8)); tl.setAttribute('x1', x); tl.setAttribute('x2', x); tt.setAttribute('x', x);
    };
  } };

  /* ---------- R07 보고 요약 3줄 + 다음 할 일 ---------- */
  P.R07 = { L: 6, init(st) {
    st.style.background = PAPER;
    const S = ['배달 매출이 매장을 앞질렀다', '평일 저녁 손님이 줄었다', '신메뉴 반응이 좋다'];
    const w = h(`<div class="fill" style="color:${INK}"></div>`); st.append(w);
    const hd = h(`<div style="position:absolute;left:7cqw;top:5cqw;font-size:3cqw;font-weight:900;color:${RED};letter-spacing:.08em">이번 달 요약</div>`);
    const rows = S.map((s, i) => h(`<div style="position:absolute;left:7cqw;right:7cqw;top:${11 + i * 8.5}cqw;display:flex;align-items:center;gap:2cqw;font-size:4.4cqw;font-weight:800"><span class="ck" style="flex:0 0 auto;width:5cqw;height:5cqw;border-radius:1cqw;border:.5cqw solid ${INK};display:flex;align-items:center;justify-content:center;font-size:3.6cqw;color:${GRN}"></span>${s}</div>`));
    const band = h(`<div style="position:absolute;left:0;right:0;bottom:0;height:15cqw;background:${INK};color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 7cqw"><div style="font-size:2.6cqw;font-weight:800;color:${YEL}">다음 할 일</div><div style="font-size:4.8cqw;font-weight:900">평일 저녁 세트 메뉴 시험</div></div>`);
    w.append(hd, ...rows, band);
    return (t) => {
      fadeOut(w, t, 5.4, 5.9); rise(hd, eo(win(t, 0.2, 0.5)), -1);
      rows.forEach((r, i) => { const a = 0.5 + i * 0.7; rise(r, eo(win(t, a, a + 0.4)), 0); r.style.transform = `translateX(${(1 - eo(win(t, a, a + 0.4))) * -4}cqw)`; r.querySelector('.ck').textContent = t > a + 0.45 ? '✓' : ''; });
      const p = eo(win(t, 3.0, 3.6)); band.style.transform = `translateY(${(1 - p) * 100}%)`;
    };
  } };

  /* ---------- N10 신규 직원 첫 주 안내 ---------- */
  P.N10 = { L: 8, init(st) {
    st.style.background = PAPER;
    const D = [['월', '매장 둘러보기', '김 실장'], ['화', '계산대 연습', '김 실장'], ['수', '주방 보조', '박 매니저'], ['목', '마감 연습', '박 매니저'], ['금', '혼자 오픈', '박 매니저']];
    const w = h(`<div class="fill" style="color:${INK}"></div>`); st.append(w);
    const hd = h(`<div style="position:absolute;left:6cqw;top:4.5cqw;font-size:4.6cqw;font-weight:900">첫 주 안내 <span style="font-size:2.4cqw;color:${SOFT};font-weight:700">예시</span></div>`);
    const row = h(`<div style="position:absolute;left:6cqw;right:6cqw;top:14cqw;bottom:7cqw;display:grid;grid-template-columns:repeat(5,1fr);gap:1.6cqw;perspective:60cqw"></div>`);
    const tiles = D.map(([d, a, b]) => { const e = h(`<div style="position:relative;transform-style:preserve-3d"><div class="bk" style="position:absolute;inset:0;border-radius:1.4cqw;background:${INK};color:#fff;display:flex;align-items:center;justify-content:center;font-size:6cqw;font-weight:900;backface-visibility:hidden">${d}</div>
      <div class="fr" style="position:absolute;inset:0;border-radius:1.4cqw;background:#fff;border:.35cqw solid #e2dccf;padding:1.6cqw 1.2cqw;transform:rotateY(180deg);backface-visibility:hidden;display:flex;flex-direction:column;gap:1cqw"><div style="font-size:3.4cqw;font-weight:900;color:${RED}">${d}요일</div><div style="font-size:3cqw;font-weight:800;line-height:1.3">${a}</div><div style="margin-top:auto;font-size:2.4cqw;font-weight:700;color:${SOFT}">담당 ${b}</div></div></div>`); row.append(e); return e; });
    w.append(hd, row);
    return (t) => {
      fadeOut(w, t, 7.4, 7.9); rise(hd, eo(win(t, 0.2, 0.5)), -1);
      tiles.forEach((e, i) => { const a = 0.6 + i * 0.9; e.style.transform = `rotateY(${180 * eio(win(t, a, a + 0.6))}deg)`; e.style.opacity = eo(win(t, 0.3, 0.6)); });
    };
  } };

  /* ---------- N11 회의 결정 요약 카드 ---------- */
  P.N11 = { L: 6, init(st) {
    st.style.background = 'linear-gradient(160deg,#e9e4d8,#d9d2c2)';
    const card = h(`<div style="position:absolute;left:50%;top:50%;width:70cqw;transform:translate(-50%,-50%);background:#fff;border-radius:1.8cqw;padding:3cqw 3.6cqw;color:${INK};box-shadow:0 1.6cqw 4cqw rgba(0,0,0,.18);line-height:1.3"></div>`);
    const hd = h(`<div style="font-size:3.8cqw;font-weight:900">11월 2주 운영 회의 <span style="font-size:2.4cqw;color:${SOFT};font-weight:700">예시</span></div>`);
    const dec = ['12월 휴무 24~26일', '신메뉴 2종', '배달 앱 1곳 추가'].map((s) => h(`<div style="display:flex;align-items:center;gap:1.6cqw;margin-top:1.4cqw;font-size:3.3cqw;font-weight:800"><span class="sp" style="flex:0 0 auto;font-size:2.2cqw;font-weight:900;color:${RED};border:.35cqw solid ${RED};border-radius:.6cqw;padding:.2cqw .8cqw;transform:rotate(-8deg)">결정</span>${s}</div>`));
    const todo = h(`<div style="margin-top:2cqw;padding-top:1.6cqw;border-top:.3cqw dashed #ddd6c8;font-size:2.9cqw;font-weight:700"><b>할 일</b> · 휴무 공지 — 김 실장 · 메뉴 사진 — 박 매니저</div>`);
    const due = h(`<div style="margin-top:1.4cqw;display:inline-block;background:${RED};color:#fff;font-size:3cqw;font-weight:900;padding:.5cqw 1.8cqw;border-radius:.8cqw">기한 11월 20일</div>`);
    card.append(hd, ...dec, todo, due); st.append(card);
    return (t) => {
      card.style.opacity = eo(win(t, 0.1, 0.4)) * (1 - win(t, 5.4, 5.9));
      dec.forEach((e, i) => { const a = 0.8 + i * 0.5; e.style.opacity = eo(win(t, a - 0.2, a)); const sp = e.querySelector('.sp'); const s = 1 + 1.4 * (1 - ebk(win(t, a, a + 0.25))); sp.style.transform = `rotate(-8deg) scale(${s})`; sp.style.opacity = win(t, a - 0.05, a + 0.1); });
      rise(todo, eo(win(t, 2.6, 3.0)), 2); due.style.opacity = eo(win(t, 3.4, 3.6)); due.style.transform = shake(t, 3.6, 0.3, 0.5);
    };
  } };

  const photo = (el, i) => { const set = () => { el.style.backgroundImage = `url("${imgURL(i)}")`; }; set(); onImg(set); };

  /* ---------- A01 불편 → 해결 → 결과 3컷 ---------- */
  P.A01 = { L: 8, init(st) {
    const b = vbox(st, '#222');
    const c1 = h(`<div class="fill" style="background:#3b3d44;color:#e7e3da;display:flex;flex-direction:column;justify-content:center;padding:0 9cqw;gap:4cqw"><div style="font-size:10cqw;font-weight:900">이런 적<br>있죠?</div><div style="font-size:7cqw;font-weight:800;color:#b9b4a8">아침마다 머리 말리는 데 20분</div></div>`);
    const c2 = h(`<div class="fill" style="background:#FFF6E6;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:5cqw;padding:0 8cqw;text-align:center"><div class="im" style="width:70cqw;aspect-ratio:1/1;border-radius:6cqw;background-size:cover;background-position:center;box-shadow:0 4cqw 10cqw rgba(0,0,0,.25)"></div><div style="font-size:7.4cqw;font-weight:900">30분 드라이<br>예약 코스</div></div>`);
    const c3 = h(`<div class="fill" style="background:${YEL};display:flex;flex-direction:column;justify-content:center;padding:0 9cqw;gap:4cqw"><div style="font-size:11cqw;font-weight:900;line-height:1.15">출근 준비가<br>10분 줄었어요</div><div style="font-size:6cqw;font-weight:900;color:${INK};opacity:.7">○○헤어</div></div>`);
    b.append(c1, c2, c3); photo(c2.querySelector('.im'), 0);
    return (t) => {
      c1.style.opacity = 1 - win(t, 2.4, 2.7); c1.style.transform = `scale(${1 + t * 0.01})`;
      c2.style.opacity = win(t, 2.4, 2.7) * (1 - win(t, 4.9, 5.2)); const p = ebk(win(t, 2.6, 3.2)); c2.querySelector('.im').style.transform = `translateX(${(1 - p) * 60}cqw)`;
      c3.style.opacity = win(t, 4.9, 5.2) * (1 - win(t, 7.6, 7.95)); rise(c3.firstElementChild, eo(win(t, 5.1, 5.6)), 6);
    };
  } };

  /* ---------- A02 정가 줄긋고 할인가 ---------- */
  P.A02 = { L: 4, init(st) {
    const b = vbox(st, '#FFF8EE');
    const w = h(`<div class="fill" style="display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4cqw;text-align:center"></div>`); b.append(w);
    const nm = h(`<div style="font-size:8cqw;font-weight:900">시그니처<br>김밥 세트</div>`);
    const old = h(`<div style="position:relative;font-size:10cqw;font-weight:800;color:#8d877b;font-variant-numeric:tabular-nums">12,000원<div class="sl" style="position:absolute;left:-4%;top:52%;height:1.6cqw;width:0;background:${RED};transform:rotate(-8deg);transform-origin:left;border-radius:1cqw"></div></div>`);
    const nw = h(`<div style="font-size:19cqw;font-weight:900;color:${RED};font-variant-numeric:tabular-nums;letter-spacing:-.02em">9,000원</div>`);
    const stp = h(`<div style="position:absolute;right:8cqw;top:18cqw;width:24cqw;height:24cqw;border-radius:50%;background:${RED};color:#fff;display:flex;align-items:center;justify-content:center;font-size:8cqw;font-weight:900">-25%</div>`);
    const until = h(`<div style="font-size:5.4cqw;font-weight:800;color:${SOFT}">11월 30일까지</div>`);
    w.append(nm, old, nw, until); b.append(stp); const sl = old.querySelector('.sl');
    return (t) => {
      w.style.opacity = 1 - win(t, 3.6, 3.95);
      rise(nm, eo(win(t, 0.1, 0.5)), -3); old.style.opacity = win(t, 0.3, 0.6);
      sl.style.width = `${108 * eio(win(t, 0.9, 1.3))}%`;
      const d = win(t, 1.4, 1.7); nw.style.opacity = clamp(d * 3); nw.style.transform = `translateY(${(1 - d * d) * -30}cqw) ` + shake(t, 1.7, 0.3, 1.5);
      const s = ebk(win(t, 1.8, 2.1)); stp.style.opacity = clamp(s * 2) * (1 - win(t, 3.6, 3.95)); stp.style.transform = `scale(${s}) rotate(-12deg)`;
      until.style.opacity = win(t, 2.2, 2.5);
    };
  } };

  /* ---------- A03 별점·후기 수 세기 ---------- */
  P.A03 = { L: 4.5, init(st) {
    const b = vbox(st, '#fff');
    const w = h(`<div class="fill" style="display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4cqw;text-align:center"></div>`); b.append(w);
    const stars = h(`<div style="display:flex;gap:1.6cqw">${[...Array(5)].map(() => `<div style="position:relative;font-size:14cqw;line-height:1;color:#e5e0d4">★<div class="f" style="position:absolute;left:0;top:0;width:0;overflow:hidden;color:#F5B301">★</div></div>`).join('')}</div>`);
    const sc = h(`<div style="font-size:20cqw;font-weight:900;font-variant-numeric:tabular-nums">0.0</div>`);
    const cnt = h(`<div style="font-size:7cqw;font-weight:800">후기 <span class="n">0</span>개</div>`);
    const src = h(`<div style="font-size:4.4cqw;color:${SOFT};font-weight:700">네이버 플레이스 · 예시</div>`);
    const q = h(`<div style="margin-top:3cqw;background:#F4F1EA;border-radius:5cqw;padding:3cqw 5cqw;font-size:5.6cqw;font-weight:800">“직원분들이 친절해요”</div>`);
    w.append(stars, sc, cnt, src, q); const fs = [...stars.querySelectorAll('.f')];
    return (t) => {
      w.style.opacity = 1 - win(t, 4.1, 4.45);
      const p = eio(win(t, 0.4, 1.6)) * 4.8; fs.forEach((f, i) => { f.style.width = `${clamp(p - i) * 100}%`; });
      sc.textContent = p.toFixed(1); cnt.querySelector('.n').textContent = fmt(1234 * eo(win(t, 0.6, 2.0))); src.style.opacity = win(t, 1.6, 2.0);
      const s = ebk(win(t, 2.6, 3.0)); q.style.opacity = clamp(s * 2); q.style.transform = `scale(${s})`;
    };
  } };

  /* ---------- A04 우리 방식 vs 일반 방식 표 ---------- */
  P.A04 = { L: 6, init(st) {
    const b = vbox(st, '#fff');
    const R = ['당일 수리', '출장비 없음', '1년 보증'];
    const tb = h(`<div style="position:absolute;left:6cqw;right:6cqw;top:22%;display:grid;grid-template-columns:1.4fr 1fr 1fr;row-gap:5cqw;align-items:center;font-size:6cqw;font-weight:800;text-align:center">
      <div></div><div style="color:${SOFT};font-size:5cqw">일반 방식</div><div style="color:#fff;background:${BLU};border-radius:3cqw;padding:1.6cqw 0;font-size:5cqw">우리 방식</div>
      ${R.map((r) => `<div style="text-align:left">${r}</div><div class="o" style="font-size:10cqw;color:#a39d90;opacity:0">✕</div><div class="u" style="font-size:10cqw;color:${BLU};opacity:0">✓</div>`).join('')}</div>`);
    const note = h(`<div style="position:absolute;left:0;right:0;bottom:8%;text-align:center;font-size:4.4cqw;color:${SOFT};font-weight:700">비교 항목은 예시 · 다른 업체 이름 없이</div>`);
    b.append(tb, note); const os = [...tb.querySelectorAll('.o')], us = [...tb.querySelectorAll('.u')];
    return (t) => {
      tb.style.opacity = eo(win(t, 0.1, 0.5)) * (1 - win(t, 5.5, 5.95)); note.style.opacity = tb.style.opacity;
      R.forEach((_, i) => { const a = 0.8 + i * 0.8; const so = ebk(win(t, a, a + 0.2)), su = ebk(win(t, a + 0.35, a + 0.55));
        os[i].style.opacity = clamp(so * 2); os[i].style.transform = `scale(${1 + (1 - so)})`; us[i].style.opacity = clamp(su * 2); us[i].style.transform = `scale(${1 + (1 - su)})`; });
    };
  } };

  /* ---------- A05 6초 범퍼 광고 ---------- */
  P.A05 = { L: 6, init(st) {
    const b = vbox(st, INK);
    const logo = h(`<div class="fill" style="display:flex;align-items:center;justify-content:center"><div style="width:44cqw;height:44cqw;border-radius:50%;background:${YEL};color:${INK};display:flex;align-items:center;justify-content:center;font-size:8cqw;font-weight:900;text-align:center;line-height:1.1">○○<br>베이커리</div></div>`);
    const line = h(`<div class="fill" style="display:flex;align-items:center;padding:0 9cqw;color:#fff;font-size:11cqw;font-weight:900;line-height:1.2">매일 아침 7시,<br>갓 구운 빵</div>`);
    const ct = h(`<div style="position:absolute;left:0;right:0;bottom:12%;text-align:center;color:#fff"><div style="font-size:7.6cqw;font-weight:900;font-variant-numeric:tabular-nums">031-000-0000</div><div style="font-size:5cqw;font-weight:700;color:#cfc8ba;margin-top:1.4cqw">○○동 ○○로 12</div></div>`);
    b.append(logo, line, ct);
    return (t) => {
      const lp = eo(win(t, 0.1, 0.8)); logo.style.opacity = lp * (1 - win(t, 1.3, 1.6)); logo.style.filter = `blur(${(1 - lp) * 2}cqw)`;
      line.style.opacity = win(t, 1.5, 1.8) * (t < 4 ? 1 : 1 - win(t, 3.9, 4.1) * 0.65); line.style.transform = `translateY(${t >= 4 ? -18 * eio(win(t, 3.9, 4.3)) : 0}cqw)`;
      rise(ct, eo(win(t, 4.0, 4.5)), 8);
    };
  } };

  /* ---------- A06 상자 열림 → 제품 등장 ---------- */
  P.A06 = { L: 5, init(st) {
    const b = vbox(st, 'radial-gradient(circle at 50% 40%,#3a2f4f,#141019 75%)');
    const glow = h(`<div style="position:absolute;left:50%;top:44%;width:90cqw;height:90cqw;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,rgba(255,226,140,.75),rgba(255,226,140,0) 65%);opacity:0"></div>`);
    const item = h(`<div style="position:absolute;left:50%;top:52%;width:46cqw;aspect-ratio:1/1;border-radius:4cqw;background-size:cover;background-position:center;box-shadow:0 3cqw 8cqw rgba(0,0,0,.45)"></div>`);
    const box = h(`<div style="position:absolute;left:50%;top:62%;width:60cqw;height:34cqw;transform:translateX(-50%);background:#C2294A;border-radius:2cqw;box-shadow:inset 0 -3cqw 0 rgba(0,0,0,.15)"><div style="position:absolute;left:50%;top:0;bottom:0;width:6cqw;transform:translateX(-50%);background:${YEL}"></div></div>`);
    const lid = h(`<div style="position:absolute;left:50%;top:57%;width:66cqw;height:9cqw;transform:translateX(-50%);background:#D8385B;border-radius:2cqw;transform-origin:10% 100%"><div style="position:absolute;left:50%;top:0;bottom:0;width:6cqw;transform:translateX(-50%);background:${YEL}"></div></div>`);
    const tag = h(`<div style="position:absolute;left:50%;top:13%;transform:translateX(-50%);background:#fff;color:${INK};font-size:6.4cqw;font-weight:900;padding:2cqw 4cqw;border-radius:3cqw;white-space:nowrap">한우 선물 세트 · 89,000원</div>`);
    b.append(glow, item, box, lid, tag); photo(item, 2);
    return (t) => {
      const sh = t > 0.3 && t < 1.0 ? Math.sin(t * 40) * 1.6 * (1 - win(t, 0.3, 1.0)) : 0;
      box.style.transform = `translateX(-50%) rotate(${sh}deg)`;
      const o = eio(win(t, 1.0, 1.6)); lid.style.transform = `translateX(-50%) translateY(${-o * 12}cqw) rotate(${-o * 28}deg)`; lid.style.opacity = 1 - win(t, 1.4, 1.7);
      const r = eio(win(t, 1.6, 2.8)); item.style.transform = `translate(-50%,-50%) translateY(${(1 - r) * 22 - r * 14}cqw) rotateY(${r * 540}deg) scale(${0.6 + 0.4 * r})`; item.style.opacity = win(t, 1.5, 1.8);
      glow.style.opacity = win(t, 1.4, 2.0) * (0.75 + 0.25 * Math.sin(t * 3)); pop(tag, ebk(win(t, 2.8, 3.2)));
      b.style.opacity = 1 - win(t, 4.6, 4.95);
    };
  } };

  /* ---------- A07 이벤트 참여 방법 3단계 ---------- */
  P.A07 = { L: 7, init(st) {
    const b = vbox(st, '#F1F6FF');
    const hd = h(`<div style="position:absolute;left:0;right:0;top:8%;text-align:center;font-size:9cqw;font-weight:900">참여 방법</div>`);
    const S = ['계정 팔로우', '댓글에 친구 태그', '게시물 공유'];
    const cards = S.map((s, i) => h(`<div style="position:absolute;left:9cqw;right:9cqw;top:${24 + i * 17}%;background:#fff;border-radius:4cqw;padding:3.6cqw 4cqw;display:flex;align-items:center;gap:4cqw;box-shadow:0 2cqw 5cqw rgba(37,99,235,.12)"><div style="flex:0 0 auto;width:12cqw;height:12cqw;border-radius:50%;background:${BLU};color:#fff;display:flex;align-items:center;justify-content:center;font-size:7cqw;font-weight:900">${i + 1}</div><div style="font-size:6.6cqw;font-weight:800">${s}</div></div>`));
    const due = h(`<div style="position:absolute;left:0;right:0;bottom:0;height:17%;background:${RED};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center"><div style="font-size:4.6cqw;font-weight:800">마감</div><div class="d" style="font-size:7.4cqw;font-weight:900">11월 20일 밤 12시</div></div>`);
    b.append(hd, ...cards, due);
    return (t) => {
      b.style.opacity = 1 - win(t, 6.5, 6.95); rise(hd, eo(win(t, 0.1, 0.5)), -3);
      cards.forEach((c, i) => { const p = eo(win(t, 0.5 + i * 0.7, 1.0 + i * 0.7)); c.style.opacity = p; c.style.transform = `translateX(${(1 - p) * 80}cqw)`; });
      due.style.transform = `translateY(${(1 - eo(win(t, 3.0, 3.4))) * 100}%)`; due.querySelector('.d').style.opacity = t > 3.4 && t < 3.9 ? (Math.sin((t - 3.4) * 25) > 0 ? 1 : 0.25) : 1;
    };
  } };

  /* ---------- P01 카드뉴스 넘기기(4:5) ---------- */
  P.P01 = { L: 10, init(st) {
    const b = fbox(st, '#fff');
    const C = [['사장님, 리뷰 답글<br>아직 손으로 쓰세요?', INK, '#fff'], ['1', '답글 틀 만들기'], ['2', 'AI에 붙여 넣기'], ['3', '말투만 고치기'], ['저장해 두고<br>내일 써 보세요', '#fff', BLU]];
    const strip = h(`<div style="position:absolute;inset:0;display:flex;width:500%"></div>`);
    C.forEach((c, i) => { const first = i === 0, last = i === 4;
      strip.append(h(`<div style="flex:0 0 20%;height:100%;position:relative;background:${first ? INK : last ? BLU : '#FFF9EC'};color:${first || last ? '#fff' : INK};display:flex;flex-direction:column;justify-content:center;padding:0 9cqw;gap:4cqw">
        ${first || last ? `<div style="font-size:9.6cqw;font-weight:900;line-height:1.25">${c[0]}</div>` : `<div style="font-size:16cqw;font-weight:900;color:${RED}">${c[0]}</div><div style="font-size:9cqw;font-weight:900">${c[1]}</div>`}
        <div style="position:absolute;right:5cqw;bottom:4cqw;font-size:4cqw;font-weight:800;opacity:.6">${i + 1}/5</div>${first ? `<div style="position:absolute;left:9cqw;bottom:4cqw;font-size:4cqw;font-weight:800;opacity:.7">@buylife</div>` : ''}</div>`)); });
    b.append(strip);
    return (t) => {
      let x = 0; for (let i = 0; i < 4; i++) x += eio(win(t, 1.8 + i * 1.8, 2.3 + i * 1.8));
      strip.style.transform = `translateX(${-x * 20}%)`; b.style.opacity = eo(win(t, 0, 0.3)) * (1 - win(t, 9.6, 9.95));
    };
  } };

  /* ---------- P02 세로 공지 한 장 ---------- */
  P.P02 = { L: 5, init(st) {
    const b = vbox(st, '#E8E1D2');
    const paper = h(`<div style="position:absolute;left:9cqw;right:9cqw;top:14%;bottom:14%;background:#fff;border-radius:2cqw;box-shadow:0 3cqw 8cqw rgba(0,0,0,.2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5cqw;text-align:center;transform-origin:50% 0">
      <div style="position:absolute;top:-3cqw;left:50%;width:8cqw;height:8cqw;border-radius:50%;background:${RED};transform:translateX(-50%)"></div>
      <div style="font-size:8.4cqw;font-weight:900">임시 휴무 안내</div><div class="d" style="font-size:12cqw;font-weight:900;color:${RED}">11월 15일(토)</div>
      <div style="font-size:5.4cqw;font-weight:700;color:${SOFT}">가족 행사로 하루 쉽니다</div><div style="font-size:5cqw;font-weight:800">춘식이네 분식</div></div>`);
    b.append(paper); const d = paper.querySelector('.d');
    return (t) => {
      const p = win(t, 0.3, 0.9); paper.style.transform = `translateY(${(1 - eo(p)) * -110}%) rotate(${Math.sin(t * 5) * 3 * (1 - win(t, 0.9, 1.6))}deg)`;
      d.style.opacity = t > 1.4 && t < 1.9 ? (Math.sin((t - 1.4) * 22) > 0 ? 1 : 0.2) : 1; d.style.transform = `scale(${1 + 0.08 * Math.sin(win(t, 1.4, 1.9) * Math.PI)})`;
      b.style.opacity = 1 - win(t, 4.6, 4.95);
    };
  } };

  /* ---------- P03 함께한 곳 로고 벽 ---------- */
  P.P03 = { L: 6, init(st) {
    const b = vbox(st, '#F7F6F2');
    const hd = h(`<div style="position:absolute;left:0;right:0;top:9%;text-align:center;font-size:8.6cqw;font-weight:900">함께한 곳</div>`);
    const N = ['가', '나', '다', '라', '마', '바', '사', '아', '자'];
    const g = h(`<div style="position:absolute;left:8cqw;right:8cqw;top:24%;display:grid;grid-template-columns:repeat(3,1fr);gap:4cqw"></div>`);
    const L = N.map((n, i) => { const e = h(`<div style="aspect-ratio:1/1;border-radius:3cqw;background:#fff;border:.6cqw solid #e2dccf;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:900;color:${['#C2294A', '#2563EB', '#1E9E5A', '#B45309', '#7A62A8'][i % 5]}"><div style="font-size:9cqw">${n}</div><div style="font-size:3.6cqw;color:${SOFT}">로고 ${i + 1}</div></div>`); g.append(e); return e; });
    const note = h(`<div style="position:absolute;left:0;right:0;bottom:7%;text-align:center;font-size:4.4cqw;font-weight:700;color:${SOFT}">로고는 허락받은 곳만 · 예시</div>`);
    b.append(hd, g, note);
    return (t) => {
      b.style.opacity = 1 - win(t, 5.5, 5.95); rise(hd, eo(win(t, 0.1, 0.5)), -3);
      L.forEach((e, i) => { const p = win(t, 0.6 + i * 0.25, 0.95 + i * 0.25); e.style.filter = `grayscale(${1 - p}) opacity(${0.35 + 0.65 * p})`; });
      g.style.transform = `scale(${1 + 0.05 * eio(win(t, 3.0, 5.5))})`;
    };
  } };

  /* ---------- P04 숫자로 보는 우리 ---------- */
  P.P04 = { L: 6, init(st) {
    const b = vbox(st, INK);
    const K = [['운영', 5, '년'], ['손님', 12000, '명'], ['재방문율', 40, '%']];
    const rows = K.map(([n, v, u], i) => h(`<div style="position:absolute;left:9cqw;right:9cqw;top:${14 + i * 22}%;color:#fff"><div style="font-size:5.6cqw;font-weight:800;color:#bdb6a8">${n}</div><div style="font-size:16cqw;font-weight:900;font-variant-numeric:tabular-nums;letter-spacing:-.02em;color:${i === 1 ? YEL : '#fff'}"><span class="v">0</span><span style="font-size:7cqw;margin-left:1cqw">${u}</span></div></div>`));
    const title = h(`<div style="position:absolute;left:0;right:0;bottom:8%;text-align:center;color:#fff;font-size:7cqw;font-weight:900">숫자로 보는 우리 가게</div>`);
    b.append(...rows, title);
    return (t) => {
      b.style.opacity = 1 - win(t, 5.5, 5.95);
      rows.forEach((r, i) => { const a = 0.3 + i * 0.8; rise(r, eo(win(t, a, a + 0.4)), 4); r.querySelector('.v').textContent = fmt(K[i][1] * eo(win(t, a + 0.1, a + 1.3))); });
      rise(title, eo(win(t, 3.6, 4.1)), 3);
    };
  } };

  /* ---------- P05 감사 인사 카드 ---------- */
  P.P05 = { L: 6, init(st) {
    const b = vbox(st, '#FBF6EC');
    const hand = h(`<div style="position:absolute;left:0;right:0;top:12%;text-align:center"><div class="w" style="display:inline-block;overflow:hidden;white-space:nowrap;font-size:12cqw;font-weight:800;color:#8A1C33;font-style:italic;letter-spacing:.02em;width:0">감사합니다</div><div style="font-size:5.4cqw;font-weight:700;color:${SOFT};margin-top:2cqw">함께해 주셔서 감사합니다</div></div>`);
    const ph = [0, 1, 2].map((i) => { const e = h(`<div style="position:absolute;left:${16 + i * 12}cqw;top:${42 + i * 6}%;width:44cqw;aspect-ratio:4/3;background:#fff;padding:2cqw 2cqw 6cqw;box-shadow:0 2cqw 5cqw rgba(0,0,0,.18)"><div class="im" style="width:100%;height:100%;background-size:cover;background-position:center"></div></div>`); photo(e.querySelector('.im'), i); return e; });
    const from = h(`<div style="position:absolute;right:8cqw;bottom:5%;font-size:5cqw;font-weight:800">춘식이네 분식 드림</div>`);
    b.append(hand, ...ph, from); const wd = hand.querySelector('.w');
    return (t) => {
      b.style.opacity = 1 - win(t, 5.5, 5.95);
      wd.style.width = `${eio(win(t, 0.4, 2.4)) * 62}cqw`; hand.lastElementChild.style.opacity = win(t, 2.2, 2.6);
      ph.forEach((e, i) => { const a = 2.4 + i * 0.4, p = win(t, a, a + 0.35); e.style.opacity = clamp(p * 3); e.style.transform = `translateY(${(1 - eo(p)) * -40}cqw) rotate(${[-8, 4, -3][i]}deg)`; });
      from.style.opacity = win(t, 3.8, 4.2);
    };
  } };

  /* ---------- P06 언론·수상 소식 모음 ---------- */
  P.P06 = { L: 6, init(st) {
    const b = vbox(st, '#2B2A27');
    const np = h(`<div style="position:absolute;left:6cqw;right:6cqw;top:16%;background:#F3EFE4;padding:5cqw;border-radius:1cqw;box-shadow:0 3cqw 8cqw rgba(0,0,0,.4);color:${INK}">
      <div style="font-size:4cqw;font-weight:900;border-bottom:.6cqw solid ${INK};padding-bottom:1.4cqw;letter-spacing:.06em">○○일보 · 예시</div>
      <div style="position:relative;margin-top:4cqw;font-size:8cqw;font-weight:900;line-height:1.3"><span class="hl" style="background:linear-gradient(transparent 55%,rgba(255,212,0,.85) 55%);background-size:0% 100%;background-repeat:no-repeat">동네 분식집, AI로 메뉴판 바꾼 사연</span></div>
      ${[...Array(6)].map((_, i) => `<div style="height:2cqw;margin-top:2.6cqw;background:#d6d0c2;border-radius:1cqw;width:${[100, 92, 97, 85, 95, 60][i]}%"></div>`).join('')}</div>`);
    const lab = h(`<div style="position:absolute;left:6cqw;bottom:9%;background:${YEL};color:${INK};font-size:4.6cqw;font-weight:900;padding:1.6cqw 3cqw;border-radius:2cqw">출처 ○○일보 · 2026년 11월 3일</div>`);
    b.append(np, lab); const hl = np.querySelector('.hl');
    return (t) => {
      b.style.opacity = 1 - win(t, 5.5, 5.95);
      const p = eo(win(t, 0.2, 0.8)); np.style.opacity = p; np.style.transform = `translateY(${(1 - p) * 20}cqw) rotate(${-4 + p * 2}deg)`;
      hl.style.backgroundSize = `${eio(win(t, 1.2, 2.2)) * 100}% 100%`; rise(lab, eo(win(t, 2.4, 2.8)), 4);
    };
  } };

  /* ---------- P07 신메뉴·신상품 출시 알림 ---------- */
  P.P07 = { L: 5, init(st) {
    const b = vbox(st, '#FFF4E0');
    const im = h(`<div style="position:absolute;left:8cqw;right:8cqw;top:9%;aspect-ratio:1/1;border-radius:5cqw;background-size:cover;background-position:center;box-shadow:0 3cqw 8cqw rgba(0,0,0,.2)"></div>`);
    const stp = h(`<div style="position:absolute;right:6cqw;top:6%;width:30cqw;height:30cqw;border-radius:50%;border:1.6cqw solid ${RED};color:${RED};display:flex;align-items:center;justify-content:center;font-size:10cqw;font-weight:900;background:rgba(255,255,255,.85)">NEW</div>`);
    const L = [['겨울 한정 어묵 우동', 8.4, INK], ['7,500원', 7.6, RED], ['12월 1일부터', 5.6, SOFT]].map(([s, f, c], i) => h(`<div style="position:absolute;left:8cqw;right:8cqw;top:${66 + i * 9}%;font-size:${f}cqw;font-weight:900;color:${c}">${s}</div>`));
    b.append(im, stp, ...L); photo(im, 1);
    return (t) => {
      b.style.opacity = 1 - win(t, 4.6, 4.95);
      const p = eo(win(t, 0.2, 0.8)); im.style.opacity = p; im.style.transform = `scale(${0.9 + 0.1 * p}) ` + shake(t, 1.25, 0.3, 1.4);
      const s = win(t, 1.0, 1.25); stp.style.opacity = clamp(s * 3); stp.style.transform = `scale(${2.2 - 1.2 * eo(s)}) rotate(-14deg)`;
      L.forEach((e, i) => { const q = eo(win(t, 1.5 + i * 0.3, 1.9 + i * 0.3)); e.style.opacity = q; e.style.transform = `translateX(${(1 - q) * -20}cqw)`; });
    };
  } };

  /* ---------- L06 오늘의 학습 목표 3가지 ---------- */
  P.L06 = { L: 6, init(st) {
    st.style.background = '#EEF4F0';
    const G = ['리뷰 답글 틀을 만들 수 있다', 'AI에 붙여 넣어 초안을 받을 수 있다', '말투를 우리 가게답게 고칠 수 있다'];
    const hd = h(`<div style="position:absolute;left:7cqw;top:5cqw;color:${INK}"><div style="font-size:2.8cqw;font-weight:800;color:${GRN}">리뷰 답글 30분 만에 끝내기</div><div style="font-size:5.2cqw;font-weight:900">끝나면 할 수 있어요</div></div>`);
    const rows = G.map((g, i) => h(`<div style="position:absolute;left:7cqw;right:7cqw;top:${19 + i * 10}cqw;display:flex;align-items:center;gap:2.4cqw;font-size:4.2cqw;font-weight:800;color:${INK}"><span class="bx" style="flex:0 0 auto;width:5.4cqw;height:5.4cqw;border-radius:1cqw;border:.55cqw solid ${INK};background:#fff;display:flex;align-items:center;justify-content:center;color:#fff;font-size:4cqw"></span>${g}</div>`));
    const tag = h(`<div style="position:absolute;right:5cqw;bottom:4cqw;font-size:2.6cqw;font-weight:800;color:${SOFT}">끝에 같은 틀로 «마무리판»</div>`);
    st.append(hd, ...rows, tag);
    return (t) => {
      const o = 1 - win(t, 5.5, 5.95); rise(hd, eo(win(t, 0.2, 0.6)) * o, -2); tag.style.opacity = win(t, 3.4, 3.8) * o;
      rows.forEach((r, i) => { const p = eo(win(t, 0.6 + i * 0.4, 1.0 + i * 0.4)); r.style.opacity = p * o; r.style.transform = `translateX(${(1 - p) * -5}cqw)`;
        const c = win(t, 3.4 + i * 0.4, 3.6 + i * 0.4), bx = r.querySelector('.bx'); bx.style.background = c > 0.5 ? GRN : '#fff'; bx.style.borderColor = c > 0.5 ? GRN : INK; bx.textContent = c > 0.5 ? '✓' : ''; });
    };
  } };

  /* ---------- L07 상황 고르기 A·B·C ---------- */
  P.L07 = { L: 10, init(st) {
    st.style.background = '#101827';
    const q = h(`<div style="position:absolute;left:6cqw;right:6cqw;top:4cqw;color:#fff;font-size:4cqw;font-weight:900;line-height:1.35"><span style="color:${YEL}">상황</span> 손님이 사진 속 다른 손님 얼굴을 지워 달라고 한다</div>`);
    const O = [['A', '바로 지워 준다'], ['B', '원본을 보관하고 지운 사본을 준다'], ['C', '안 된다고 한다']], ANS = 1;
    const opts = O.map(([k, s], i) => h(`<div style="position:absolute;left:6cqw;width:56cqw;top:${17 + i * 10}cqw;height:8cqw;border-radius:1.6cqw;background:#1f2a40;color:#fff;display:flex;align-items:center;gap:2cqw;padding:0 2.4cqw;font-size:3.4cqw;font-weight:800"><span style="flex:0 0 auto;width:5cqw;height:5cqw;border-radius:50%;background:#33415f;display:flex;align-items:center;justify-content:center;font-weight:900">${k}</span>${s}</div>`));
    const cd = h(`<div style="position:absolute;right:8cqw;top:20cqw;width:22cqw;height:22cqw;border-radius:50%;border:1cqw solid ${YEL};color:${YEL};display:flex;align-items:center;justify-content:center;font-size:12cqw;font-weight:900;font-variant-numeric:tabular-nums"></div>`);
    const why = h(`<div style="position:absolute;left:6cqw;right:6cqw;bottom:3.4cqw;color:${YEL};font-size:3.4cqw;font-weight:800">정답 B · 원본은 기록용, 공유는 사본으로</div>`);
    st.append(q, ...opts, cd, why);
    return (t) => {
      const o = 1 - win(t, 9.5, 9.95); q.style.opacity = eo(win(t, 0.3, 0.7)) * o;
      opts.forEach((e, i) => { const p = eo(win(t, 1.0 + i * 0.4, 1.4 + i * 0.4)); e.style.opacity = p * o * (t > 6.2 && i !== ANS ? 0.35 : 1); e.style.transform = `translateX(${(1 - p) * -6}cqw) scale(${t > 6.2 && i === ANS ? 1 + 0.04 * ebk(win(t, 6.2, 6.5)) : 1})`;
        e.style.background = t > 6.2 && i === ANS ? GRN : '#1f2a40'; e.style.boxShadow = t > 6.2 && i === ANS ? `0 0 3cqw rgba(30,158,90,.7)` : 'none'; });
      const n = t >= 3 && t < 6 ? 3 - Math.floor(t - 3) : 0; cd.textContent = n ? String(n) : ''; cd.style.opacity = (t >= 3 && t < 6.1 ? 1 : 0) * o;
      cd.style.transform = n ? `scale(${1 + 0.18 * (1 - ((t - 3) % 1))})` : 'none';
      rise(why, eo(win(t, 6.6, 7.0)) * o, 2);
    };
  } };

  /* ---------- L08 맞는 예 ✓ · 틀린 예 ✕ ---------- */
  P.L08 = { L: 6, init(st) {
    st.style.background = PAPER;
    const pane = (x, lab, txt) => h(`<div style="position:absolute;left:${x}cqw;top:7cqw;width:41cqw;height:30cqw;background:#fff;border:.35cqw solid #e2dccf;border-radius:1.6cqw;padding:2.4cqw;color:${INK}"><div style="font-size:2.6cqw;font-weight:800;color:${SOFT}">${lab}</div><div style="margin-top:2cqw;background:#FEE500;border-radius:1.6cqw;padding:2cqw 2.4cqw;font-size:3.3cqw;font-weight:800;line-height:1.35;display:inline-block">${txt}</div></div>`);
    const bad = pane(6, '틀린 예', '네 알겠습니다'), good = pane(53, '맞는 예', '네, 내일 오전 10시까지<br>보내 드릴게요');
    const ring = h(`<svg viewBox="0 0 100 60" style="position:absolute;left:6cqw;top:7cqw;width:41cqw;height:30cqw;overflow:visible"><ellipse cx="38" cy="30" rx="34" ry="16" fill="none" stroke="${RED}" stroke-width="2.4" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-6 38 30)"/></svg>`);
    const x = h(`<div style="position:absolute;left:36cqw;top:3cqw;font-size:11cqw;font-weight:900;color:${RED}">✕</div>`);
    const ok = h(`<div style="position:absolute;left:83cqw;top:3cqw;font-size:11cqw;font-weight:900;color:${GRN}">✓</div>`);
    const why = h(`<div style="position:absolute;left:6cqw;right:6cqw;top:42cqw;text-align:center;font-size:3.8cqw;font-weight:800;color:${INK}">«언제까지»를 함께 말하면 다시 묻지 않아요</div>`);
    st.append(bad, good, ring, x, ok, why); const el = ring.querySelector('ellipse');
    return (t) => {
      const o = 1 - win(t, 5.5, 5.95); bad.style.opacity = good.style.opacity = eo(win(t, 0.3, 0.7)) * o;
      el.setAttribute('stroke-dashoffset', String(100 * (1 - eio(win(t, 1.2, 1.8))))); ring.style.opacity = o;
      const sx = ebk(win(t, 1.9, 2.15)), so = ebk(win(t, 2.6, 2.85)); x.style.opacity = clamp(sx * 2) * o; x.style.transform = `scale(${1 + (1 - sx)})`; ok.style.opacity = clamp(so * 2) * o; ok.style.transform = `scale(${1 + (1 - so)})`;
      rise(why, eo(win(t, 3.3, 3.7)) * o, 2);
    };
  } };

  /* ---------- L09 사례 재연 짧은 장면 — 7겹 장면 엔진(걷기·탄력·박자·시선·카메라) 재사용 ---------- */
  P.L09 = { L: 8, init(st) {
    const cv = document.createElement('canvas'); cv.className = 'fill'; cv.style.width = '100%'; cv.style.height = '100%'; st.append(cv);
    const cap = h(`<div style="position:absolute;left:3cqw;top:3cqw;background:rgba(0,0,0,.62);color:#fff;font-size:2.8cqw;font-weight:800;padding:.8cqw 1.8cqw;border-radius:1cqw">상황 · 마감 5분 전에 손님이 들어온다</div>`); st.append(cap);
    const L = { light: false, depth: true, cam: true, bounce: true, walk: true, focus: true, beat: true };
    return (t) => {
      const d = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(st.clientWidth * d)), hh = Math.max(1, Math.round(st.clientHeight * d));
      if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
      sceneDraw(cv.getContext('2d'), w, hh, t, L); cap.style.opacity = 1 - win(t, 5.6, 6.0);
    };
  } };

  /* ---------- L10 3줄 정리 + 내일 해 볼 것 ---------- */
  P.L10 = { L: 7, init(st) {
    st.style.background = '#F3F0FA';
    const S = ['답글은 틀부터', 'AI 초안은 그대로 쓰지 않기', '말투는 사장님 말투로'];
    const rows = S.map((s, i) => h(`<div style="position:absolute;left:7cqw;top:${6 + i * 8}cqw;display:flex;align-items:center;gap:2cqw;font-size:4cqw;font-weight:800;color:${INK}"><span style="flex:0 0 auto;width:5cqw;height:5cqw;border-radius:50%;background:#7A62A8;color:#fff;display:flex;align-items:center;justify-content:center;font-size:3cqw;font-weight:900">${i + 1}</span>${s}</div>`));
    const one = h(`<div style="position:absolute;left:50%;top:32cqw;transform:translate(-50%,-50%);width:70cqw;background:#fff;border:.6cqw solid #7A62A8;border-radius:2cqw;padding:2.4cqw 3cqw;text-align:center;color:${INK}"><div style="font-size:2.8cqw;font-weight:900;color:#7A62A8">내일 딱 하나</div><div style="font-size:5cqw;font-weight:900">리뷰 3개에 답글 달아 보기</div></div>`);
    const nx = h(`<div style="position:absolute;left:0;right:0;bottom:0;height:8cqw;background:${INK};color:#fff;display:flex;align-items:center;justify-content:center;font-size:3.2cqw;font-weight:800">다음 시간 · 메뉴판 사진 고치기</div>`);
    st.append(...rows, one, nx);
    return (t) => {
      const o = 1 - win(t, 6.5, 6.95);
      rows.forEach((r, i) => { const p = eo(win(t, 0.4 + i * 0.5, 0.8 + i * 0.5)); r.style.opacity = p * o * (1 - 0.6 * win(t, 2.4, 2.8)); r.style.transform = `translateX(${(1 - p) * -5}cqw)`; });
      const s = ebk(win(t, 2.6, 3.2)); one.style.opacity = clamp(s * 2) * o; one.style.transform = `translate(-50%,-50%) scale(${0.6 + 0.4 * s})`;
      nx.style.transform = `translateY(${(1 - eo(win(t, 4.2, 4.6))) * 100}%)`; nx.style.opacity = o;
    };
  } };
}
