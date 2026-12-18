/* 공중파식 인서트 틀 — 공용 정의 (로컬 엔진 · 인서트컷 양식표 · AIMaster 바이브코딩 모션그래픽 프롬프트이 같이 씀)
 *
 *  NDFRAMES.render(stage, code, data, opts) → 1920×1080 무대(stage, class="ndf")에 틀을 그림
 *     data = 칸 내용(FR[code].D 와 같은 이름) · opts = { pal(색 — NDPALETTE), base(그림 폴더, 기본 'assets/'),
 *                                                     bg(겹치기 틀 배경: 'none'=투명 · 그림 주소/data URL · 없으면 bg_talk), noEx(«예시» 표시 끔) }
 *  NDFRAMES.seek(stage, t) → t초 시점으로 고정(결정적 — 캡처·렌더·사이트 미리보기 공용)
 *  NDFRAMES.CSS → 무대 안에서 쓰는 스타일(사이트에선 그림자 영역 안에 넣음)
 *
 *  규칙: 등장 1회(2.5초 안) 후 정지 · 색은 전부 CSS 변수(--navy 판 · --acc 강조 · --paper 종이 · --card 카드 …) → 장면 색에 맞춰 바뀜
 *  ⛔ 방송사 로고·이름·프로그램명 금지 · 예시 내용은 가짜·일반 값
 *  일반 스크립트·ES 모듈 양쪽에서 쓸 수 있게 globalThis.NDFRAMES 에 붙인다(import/export 없음).
 */
(function (G) {
  'use strict';
  const CSS = `
.ndf{position:absolute;left:0;top:0;width:1920px;height:1080px;overflow:hidden;font-family:var(--ff,P,'Pretendard Variable',Pretendard,'Apple SD Gothic Neo',sans-serif);
  color:var(--ink);font-weight:700;word-break:keep-all;overflow-wrap:break-word;line-height:1.3;text-align:left;letter-spacing:0;
  --navy:#0f1d3a;--navy2:#16294f;--deep:#0b1224;--panel-mid:#3a5185;--panel-ink:#fff;--panel-sub:#c9d3ea;--acc:#ffb020;--acc-ink:#1b1300;--acc2:#2f6bff;
  --acc-soft1:#fff7e6;--acc-soft2:#ffe7b8;--paper:#f6f4ef;--paper-deep:#e7e3d9;--card:#fff;--ink:#15171d;--ink2:#30343c;--sub:#6b7280;--line:#cfd4dc;--ok:#1f9d6b;--no:#e5484d;--warn:#e9a400;
  --scene-ink:var(--navy)}
.ndf *{box-sizing:border-box}
.ndf .a{position:absolute}
.ndf .bg{position:absolute;inset:0;background-size:cover;background-position:center}
.ndf .ph{position:absolute;background-size:cover;background-position:center}
.ndf .ex{position:absolute;right:26px;top:22px;font-size:20px;color:#fff;background:rgba(0,0,0,.5);padding:4px 12px;border-radius:8px;z-index:50}
.ndf .src{font-size:22px;font-weight:700}
.ndf .card{background:var(--card);border-radius:22px;box-shadow:0 22px 50px rgba(0,0,0,.35)}
.ndf .chip{display:inline-block;background:var(--acc);color:var(--acc-ink);font-weight:900;border-radius:999px;padding:6px 20px;font-size:28px}
.ndf .hlb{background:linear-gradient(transparent 58%,color-mix(in srgb,var(--acc) 85%,transparent) 58%) no-repeat;background-size:0% 100%}
.ndf .pan{background:color-mix(in srgb,var(--navy) 86%,transparent);color:var(--panel-ink)}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes upIn{from{opacity:0;transform:translateY(46px)}to{opacity:1;transform:none}}
@keyframes downIn{from{opacity:0;transform:translateY(-46px)}to{opacity:1;transform:none}}
@keyframes leftIn{from{opacity:0;transform:translateX(-90px)}to{opacity:1;transform:none}}
@keyframes rightIn{from{opacity:0;transform:translateX(90px)}to{opacity:1;transform:none}}
@keyframes popIn{0%{opacity:0;transform:scale(.82)}70%{opacity:1;transform:scale(1.03)}100%{opacity:1;transform:scale(1)}}
@keyframes stampIn{0%{opacity:0;transform:scale(1.9) rotate(-14deg)}70%{opacity:1;transform:scale(.95) rotate(-6deg)}100%{opacity:1;transform:scale(1) rotate(-6deg)}}
@keyframes wipeR{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes wipeD{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes barUp{from{transform:translateY(100%)}to{transform:none}}
@keyframes growX{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes growY{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes draw{from{stroke-dashoffset:var(--len,2000)}to{stroke-dashoffset:0}}
@keyframes hl{to{background-size:100% 100%}}
@keyframes zoomSlow{from{transform:scale(1)}to{transform:scale(1.04)}}
@keyframes zoomDoc{from{transform:scale(1)}to{transform:scale(1.22) translate(-40px,-60px)}}
@keyframes shrinkTR{from{left:0;top:0;width:1920px;height:1080px}to{left:470px;top:24px;width:1426px;height:802px}}
@keyframes tick{0%{opacity:0;transform:scale(.3)}70%{opacity:1;transform:scale(1.2)}100%{opacity:1;transform:scale(1)}}
@keyframes drop{0%{opacity:0;transform:translateY(-120px)}70%{opacity:1;transform:translateY(8px)}100%{opacity:1;transform:none}}
@keyframes timer{from{transform:scaleX(1)}to{transform:scaleX(0)}}
@keyframes freezeFx{from{filter:none}to{filter:saturate(.3) brightness(.85)}}
@keyframes strike{to{background-size:100% 5px}}
@keyframes scrollY{from{transform:translateY(0)}to{transform:translateY(var(--sy))}}
@keyframes camPush{from{transform:none}to{transform:var(--cam)}}
@keyframes needle{from{left:var(--n0)}to{left:var(--n1)}}
`;
  let BASE = 'assets/';
  const E = 'cubic-bezier(.2,.8,.2,1)';
  const a = (...list) => 'animation:' + list.map(([n, d = 0, l = 0.5, e = E]) => `${n} ${l}s ${d}s ${e} both`).join(',') + ';';
  // 그림 주소: 속성 안(style="…")에 들어가므로 작은따옴표로 감싼다(큰따옴표면 속성이 끊겨 배경이 빠짐 — 10/4 미리보기에서 발견)
  // 확장자가 붙은 이름(bg_talk_person.webp 등 투명 그림)은 그대로, 없으면 .jpg
  const SCENE = { bg_wood: 'bg_studio.svg', bg_hall: 'bg_hall.svg', bg_talk: 'bg_talk.svg', ph_bag: 'ph_bag.svg', ph_box: 'ph_box.svg', ph_ceramic: 'ph_ceramic.svg', ph_fire: 'ph_fire.svg', ph_parcel: 'ph_parcel.svg', ph_salad: 'ph_salad.svg' }; // 나무 벽 배경만 자체 그림, bg_talk·bg_hall 은 자체 제작 사진(R5)
  const img = (k0) => { const k = SCENE[k0] || k0; return (/^(data:|https?:|\/|\.)/.test(String(k)) ? `url('${k}')` : /\.(webp|png|jpe?g|svg)$/i.test(String(k)) ? `url(${BASE}${k})` : `url(${BASE}${k}.jpg)`); };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cnt = (to, at, dur = 1.1, suf = '') => `<span data-count="${to}" data-at="${at}" data-dur="${dur}" data-suf="${esc(suf)}">0${esc(suf)}</span>`;
  const PAN = (o = 86) => `background:color-mix(in srgb,var(--navy) ${o}%,transparent)`;

  // 공통 모형(실제 화면 흉내 — 무채색 고정): 슬라이드·브라우저·문서
  const slideMock = (t, items) => `<div style="position:absolute;inset:0;background:var(--card);border-radius:14px;padding:70px 80px">
  <div style="font-size:30px;color:var(--acc2);font-weight:800">PART 2 · 예시 자료</div>
  <div style="font-size:64px;font-weight:900;margin-top:12px;letter-spacing:-1px">${esc(t)}</div>
  <div style="height:6px;width:120px;background:var(--acc);margin:26px 0 34px"></div>
  ${items.map((x, i) => `<div style="font-size:40px;margin:18px 0;${a(['upIn', 0.5 + i * 0.3])}">● ${esc(x)}</div>`).join('')}</div>`;
  const browserMock = () => `<div style="position:absolute;inset:0;background:#fff;color:#15171d;border-radius:16px;overflow:hidden;box-shadow:0 30px 70px rgba(0,0,0,.45)">
  <div style="height:64px;background:#eef0f4;display:flex;align-items:center;gap:12px;padding:0 24px">
    <i style="width:16px;height:16px;border-radius:50%;background:#ff5f57"></i><i style="width:16px;height:16px;border-radius:50%;background:#febc2e"></i><i style="width:16px;height:16px;border-radius:50%;background:#28c840"></i>
    <div style="margin-left:24px;flex:1;height:38px;background:#fff;border-radius:10px;font-size:22px;color:#8a8f9c;display:flex;align-items:center;padding:0 18px">example.com/inbox (예시 화면)</div></div>
  <div style="display:flex;height:calc(100% - 64px)">
    <div style="width:280px;background:#f7f8fa;padding:28px 22px;font-size:26px;color:#4b5563;line-height:2.2">받은 문의<br>분류 결과<br>답변 초안<br>설정</div>
    <div style="flex:1;padding:34px 40px">
      <div style="display:flex;justify-content:space-between;align-items:center"><div style="font-size:40px;font-weight:900">받은 문의 40건</div>
        <div id="hotBtn" style="background:#2f6bff;color:#fff;font-size:28px;font-weight:800;padding:14px 28px;border-radius:12px">자동 분류</div></div>
      ${[0, 1, 2, 3, 4].map((i) => `<div style="margin-top:22px;height:74px;border:2px solid #e5e7eb;border-radius:12px;display:flex;align-items:center;gap:18px;padding:0 22px">
        <i style="width:14px;height:14px;border-radius:50%;background:${['#e5484d', '#ffb020', '#1f9d6b', '#ffb020', '#1f9d6b'][i]}"></i>
        <div style="height:16px;width:${[520, 420, 600, 380, 480][i]}px;background:#e5e7eb;border-radius:8px"></div></div>`).join('')}
    </div></div></div>`;
  const docLines = (n, w0 = 1000) => Array.from({ length: n }, (_, i) => `<div style="height:20px;width:${w0 - ((i * 137) % 260)}px;background:#d9dce2;border-radius:6px;margin:22px 0"></div>`).join('');
  // 네 꼭짓점(왼위·오위·오아래·왼아래)에 w×h 판을 원근 그대로 끼우는 CSS matrix3d (현장 스크린 바꿔 끼우기)
  function solve8(A, B) {
    const n = 8, M = A.map((r, i) => [...r, B[i]]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]];
      for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  function quadMatrix(w, h, q) {
    const src = [[0, 0], [w, 0], [w, h], [0, h]], A = [], B = [];
    for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v); }
    const [a1, b1, c1, d1, e1, f1, g1, h1] = solve8(A, B);
    return `matrix3d(${a1},${d1},0,${g1},${b1},${e1},0,${h1},0,0,1,0,${c1},${f1},0,1)`;
  }

  // ───────── 틀 30가지 (1차) ─────────
  const FR = {
F01: { name: '사진 크게 + 아래 설명 띠', len: 4.5, D: { image: 'ph_bag', title: '포장 작업장', body: '주문이 몰리는 오전, 손으로 하던 포장 순서를 AI가 정리해 줍니다', source: '이미지: AI 생성(예시)' },
  html: (d) => `<div class="ph" style="inset:0;background-image:${img(d.image)};${a(['fadeIn', 0, 0.4], ['zoomSlow', 0, 6, 'linear'])}"></div>
  <div class="a" style="left:0;top:808px;width:1920px;height:272px;${PAN(80)};border-top:5px solid var(--acc);${a(['barUp', 0.35, 0.5])}">
    <div class="a" style="left:120px;top:30px;font-size:54px;font-weight:900;color:var(--panel-ink);${a(['fadeIn', 0.75, 0.35])}">${esc(d.title)}</div>
    <div class="a" style="left:120px;top:104px;width:1500px;font-size:34px;color:var(--panel-sub);${a(['fadeIn', 1.0, 0.35])}">${esc(d.body)}</div>
    <div class="a src" style="right:120px;top:182px;color:var(--panel-sub);opacity:.8;${a(['fadeIn', 1.2, 0.3])}">${esc(d.source)}</div></div>` },
F02: { name: '왼쪽 사진 · 오른쪽 설명', len: 4.5, D: { image: 'ph_salad', kicker: '사례', title: '메뉴판 정리', items: ['메뉴 사진을 찍으면', 'AI가 이름·가격을 표로', '손님 안내문까지 한 번에'], source: '이미지: AI 생성(예시)' },
  html: (d) => `<div class="a" style="inset:0;background:var(--paper)"></div>
  <div class="ph" style="left:80px;top:140px;width:1040px;height:800px;border-radius:20px;background-image:${img(d.image)};box-shadow:0 20px 50px rgba(0,0,0,.18);${a(['leftIn', 0.1, 0.6])}"></div>
  <div class="a" style="left:1190px;top:190px;width:650px">
    <span class="chip" style="${a(['fadeIn', 0.5, 0.3])}">${esc(d.kicker)}</span>
    <div style="font-size:72px;font-weight:900;margin:22px 0 14px;letter-spacing:-1.5px;${a(['upIn', 0.65])}">${esc(d.title)}</div>
    <div style="height:6px;width:110px;background:var(--navy);transform-origin:left;${a(['growX', 0.9, 0.4])}"></div>
    ${d.items.map((x, i) => `<div style="font-size:38px;margin-top:30px;color:var(--ink2);${a(['upIn', 1.1 + i * 0.3])}"><b style="color:var(--acc2)">${i + 1}</b>&nbsp; ${esc(x)}</div>`).join('')}
    <div class="src" style="margin-top:60px;color:var(--sub);${a(['fadeIn', 2.1, 0.3])}">${esc(d.source)}</div></div>` },
F03: { name: '전·후 비교 2장', len: 4.5, D: { before: 'ph_box', after: 'ph_parcel', l1: '이전 · 손으로 하나씩 포장', l2: '이후 · 순서대로 묶음 출고', caption: '같은 일, 순서만 바꿨습니다' },
  html: (d) => `<div class="a" style="inset:0;background:var(--deep)"></div>
  <div class="ph" style="left:60px;top:120px;width:880px;height:700px;border-radius:16px;background-image:${img(d.before)};filter:saturate(.6);${a(['leftIn', 0.1, 0.55])}"></div>
  <div class="ph" style="left:980px;top:120px;width:880px;height:700px;border-radius:16px;background-image:${img(d.after)};${a(['rightIn', 0.5, 0.55])}"></div>
  <div class="a" style="left:956px;top:120px;width:8px;height:700px;background:var(--acc);transform-origin:top;${a(['growY', 0.9, 0.4])}"></div>
  <div class="a pan" style="left:90px;top:150px;font-size:34px;padding:10px 22px;border-radius:10px;${a(['fadeIn', 0.6, 0.3])}">${esc(d.l1)}</div>
  <div class="a" style="left:1010px;top:150px;background:var(--acc);color:var(--acc-ink);font-size:34px;font-weight:900;padding:10px 22px;border-radius:10px;${a(['fadeIn', 1.0, 0.3])}">${esc(d.l2)}</div>
  <div class="a" style="left:0;width:1920px;top:860px;text-align:center;font-size:52px;font-weight:900;color:var(--panel-ink);${a(['upIn', 1.4])}">${esc(d.caption)}</div>` },
F04: { name: '사진 여러 장 격자', len: 4.5, D: { title: '현장 사진 모음', images: ['ph_bag', 'ph_ceramic', 'ph_parcel', 'ph_salad'], labels: ['포장', '세척', '배송', '조리'] },
  html: (d) => `<div class="a" style="inset:0;background:var(--navy)"></div>
  <div class="a" style="left:100px;top:56px;font-size:58px;font-weight:900;color:var(--panel-ink);${a(['downIn', 0.05])}">${esc(d.title)}</div>
  ${d.images.map((k, i) => `<div class="ph" style="left:${100 + (i % 2) * 870}px;top:${160 + Math.floor(i / 2) * 430}px;width:850px;height:410px;border-radius:14px;background-image:${img(k)};${a(['popIn', 0.3 + i * 0.25, 0.5])}">
    <span class="a pan" style="left:18px;bottom:16px;font-size:28px;padding:6px 16px;border-radius:8px">${esc(d.labels[i])}</span></div>`).join('')}` },
F05: { name: '사진 액자 + 캡션 박스 + 출처', len: 4.5, D: { image: 'ph_ceramic', caption: '그릇을 닦는 손 — 반복 작업의 대표 장면', source: '이미지: AI 생성(예시)' },
  html: (d) => `<div class="ph" style="inset:-40px;background-image:${img(d.image)};filter:blur(28px) brightness(.55)"></div>
  <div class="a" style="left:300px;top:110px;width:1000px;height:700px;background:var(--card);padding:22px;box-shadow:0 30px 70px rgba(0,0,0,.5);transform:rotate(-2deg);${a(['popIn', 0.15, 0.6])}">
    <div class="ph" style="position:relative;width:100%;height:100%;background-image:${img(d.image)}"></div></div>
  <div class="a" style="left:1080px;top:690px;width:640px;background:var(--navy);color:var(--panel-ink);padding:28px 34px;border-left:8px solid var(--acc);${a(['rightIn', 0.8, 0.5])}">
    <div style="font-size:38px;font-weight:800;line-height:1.35">${esc(d.caption)}</div>
    <div class="src" style="margin-top:14px;color:var(--panel-sub)">${esc(d.source)}</div></div>` },
F06: { name: '용어 카드 (용어+뜻+그림)', len: 4.5, overlay: true, D: { image: 'ph_fire', term: 'API', eq: '= 프로그램끼리 주고받는 창구', sub: '식당으로 치면 주문서' },
  html: (d) => `<div class="a card" style="left:1250px;top:110px;width:560px;overflow:hidden;${a(['upIn', 0.1, 0.55])}">
    <div class="ph" style="position:relative;height:300px;background-image:${img(d.image)}"></div>
    <span class="a" style="left:18px;top:18px;background:var(--navy);color:var(--panel-ink);font-size:26px;padding:6px 16px;border-radius:30px">용어</span>
    <div style="padding:26px 32px 34px"><div style="font-size:84px;font-weight:900;letter-spacing:-1.5px;line-height:1">${esc(d.term)}</div>
      <div style="margin-top:18px;font-size:42px;font-weight:900;line-height:1.25"><span class="hlb" style="${a(['hl', 1.1, 0.5])}">${esc(d.eq)}</span></div>
      <div style="margin-top:14px;font-size:30px;color:var(--sub);${a(['fadeIn', 1.5, 0.4])}">${esc(d.sub)}</div></div></div>` },
F07: { name: '단계 도해 1→2→3', len: 4.5, D: { title: '자동화의 3단계', steps: [['모으기', '흩어진 문의를 한곳에'], ['정리하기', 'AI가 종류별로 분류'], ['보내기', '사람이 확인 후 발송']] },
  html: (d) => `<div class="a" style="inset:0;background:linear-gradient(160deg,var(--navy),var(--navy2))"></div>
  <div class="a" style="left:0;width:1920px;top:110px;text-align:center;font-size:66px;font-weight:900;color:var(--panel-ink);${a(['downIn', 0.05])}">${esc(d.title)}</div>
  ${d.steps.map(([h, s], i) => `<div class="a" style="left:${190 + i * 560}px;top:330px;width:420px;text-align:center;${a(['popIn', 0.4 + i * 0.55, 0.5])}">
     <div style="margin:0 auto;width:220px;height:220px;border-radius:50%;background:${i === 2 ? 'var(--acc)' : 'var(--card)'};color:${i === 2 ? 'var(--acc-ink)' : 'var(--navy)'};font-size:110px;font-weight:900;display:flex;align-items:center;justify-content:center">${i + 1}</div>
     <div style="margin-top:34px;font-size:56px;font-weight:900;color:var(--panel-ink)">${esc(h)}</div>
     <div style="margin-top:12px;font-size:32px;color:var(--panel-sub)">${esc(s)}</div></div>`).join('')}
  ${[0, 1].map((i) => `<div class="a" style="left:${640 + i * 560}px;top:425px;width:110px;height:30px;transform-origin:left;${a(['growX', 0.75 + i * 0.55, 0.35])}">
     <svg width="110" height="30"><path d="M0 15 H92 M78 3 L96 15 L78 27" style="stroke:var(--acc)" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`).join('')}` },
F08: { name: '핵심 3칸 요약', len: 4.5, D: { title: '오늘의 핵심 세 가지', cols: [['묻지 말고', '맡긴다'], ['작게', '시작한다'], ['마지막은', '사람이 확인']] },
  html: (d) => `<div class="a" style="inset:0;background:var(--paper)"></div>
  <div class="a" style="left:120px;top:96px;font-size:64px;font-weight:900;${a(['leftIn', 0.05])}">${esc(d.title)}</div>
  <div class="a" style="left:120px;top:186px;width:140px;height:8px;background:var(--acc);transform-origin:left;${a(['growX', 0.3, 0.4])}"></div>
  ${d.cols.map(([s, b], i) => `<div class="a card" style="left:${120 + i * 570}px;top:290px;width:530px;height:560px;box-shadow:0 14px 30px rgba(0,0,0,.08);border-top:12px solid ${['var(--acc2)', 'var(--navy)', 'var(--acc)'][i]};padding:50px 46px;${a(['upIn', 0.5 + i * 0.35, 0.55])}">
     <div style="font-size:120px;font-weight:900;color:var(--paper-deep);line-height:1">0${i + 1}</div>
     <div style="font-size:44px;margin-top:40px;color:var(--sub)">${esc(s)}</div>
     <div style="font-size:72px;font-weight:900;letter-spacing:-1.5px;line-height:1.15;margin-top:6px">${esc(b)}</div></div>`).join('')}` },
F09: { name: '관계도·마인드맵', len: 4.5, D: { center: 'AI 비서', nodes: ['메일 분류', '일정 정리', '문서 초안', '자료 찾기', '알림 보내기'] },
  html: (d) => { const cx = 960, cy = 560, R = 360; const P = d.nodes.map((_, i) => { const t = -Math.PI / 2 + i * 2 * Math.PI / d.nodes.length; return [cx + R * 1.35 * Math.cos(t), cy + R * Math.sin(t)]; });
    return `<div class="a" style="inset:0;background:var(--deep)"></div>
    <svg class="a" style="left:0;top:0" width="1920" height="1080">${P.map(([x, y], i) => `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" style="stroke:var(--acc);--len:700;${a(['draw', 0.5 + i * 0.15, 0.5])}" stroke-width="5" stroke-dasharray="700"/>`).join('')}</svg>
    <div class="a" style="left:${cx - 170}px;top:${cy - 90}px;width:340px;height:180px;border-radius:90px;background:var(--acc);color:var(--acc-ink);font-size:58px;font-weight:900;display:flex;align-items:center;justify-content:center;${a(['popIn', 0.1, 0.5])}">${esc(d.center)}</div>
    ${P.map(([x, y], i) => `<div class="a" style="left:${x - 160}px;top:${y - 52}px;width:320px;height:104px;border-radius:18px;background:var(--card);font-size:40px;font-weight:800;display:flex;align-items:center;justify-content:center;${a(['popIn', 0.8 + i * 0.15, 0.45])}">${esc(d.nodes[i])}</div>`).join('')}`; } },
F10: { name: '체크리스트', len: 4.5, overlay: true, D: { title: '보내기 전 확인', items: ['받는 사람 이름', '날짜·시간', '금액 숫자', '첨부 파일'] },
  html: (d) => `<div class="a card" style="left:1230px;top:120px;width:600px;padding:40px 44px;${a(['rightIn', 0.1, 0.5])}">
    <div style="font-size:50px;font-weight:900">${esc(d.title)}</div>
    <div style="height:6px;width:90px;background:var(--acc);margin:18px 0 10px"></div>
    ${d.items.map((x, i) => `<div style="display:flex;align-items:center;gap:22px;margin-top:26px;font-size:40px">
      <span style="width:54px;height:54px;border-radius:12px;border:4px solid var(--line);display:flex;align-items:center;justify-content:center;flex:none">
        <span style="color:var(--ok);font-size:46px;font-weight:900;${a(['tick', 0.7 + i * 0.4, 0.35])}">✓</span></span><span>${esc(x)}</span></div>`).join('')}</div>` },
F11: { name: '강사 작게 + 자료 크게 (구석 창)', len: 4.5, D: { title: '문의 분류 흐름', items: ['밤사이 문의 40건', 'AI가 급한 순서로 분류', '사람은 확인만'], name: 'BUYLIFE', scene: 'bg_talk' },
  html: (d) => `<div class="a" style="inset:0;background:var(--deep)"></div>
  <div class="a" style="left:50px;top:50px;width:1400px;height:980px;${a(['popIn', 0.05, 0.5])}">${slideMock(d.title, d.items)}</div>
  <div class="a" style="left:1480px;top:730px;width:410px;height:300px;border-radius:14px;overflow:hidden;border:4px solid var(--card);box-shadow:0 14px 34px rgba(0,0,0,.5);${a(['rightIn', 0.4, 0.5])}">
    <div class="ph" style="inset:0;background-image:${img(d.scene)};background-size:220%;background-position:50% 22%"></div>
    <span class="a pan" style="left:0;bottom:0;right:0;font-size:24px;padding:6px 12px">${esc(d.name)}</span></div>` },
F12: { name: '기사·문서 확대 + 형광펜', len: 4.5, D: { masthead: '○○신문 (예시)', head: '중소기관, 반복 업무부터 AI에 맡긴다', mark: '“가장 먼저 바뀐 것은 문서와 행정 업무였다”', source: '예시 기사 화면 — 실제 기사 아님' },
  html: (d) => `<div class="a" style="inset:0;background:var(--deep)"></div>
  <div class="a" style="left:360px;top:50px;width:1200px;height:1000px;transform-origin:50% 55%;${a(['fadeIn', 0, 0.4], ['zoomDoc', 0.6, 1.6, 'cubic-bezier(.4,0,.2,1)'])}">
    <div style="position:absolute;inset:0;background:#fdfcf8;color:#15171d;box-shadow:0 30px 60px rgba(0,0,0,.5);padding:56px 80px">
      <div style="font-size:30px;letter-spacing:6px;color:#555;border-bottom:3px solid #222;padding-bottom:12px">${esc(d.masthead)}</div>
      <div style="font-size:58px;font-weight:900;margin:34px 0 20px;line-height:1.2">${esc(d.head)}</div>
      ${docLines(4)}
      <div style="font-size:40px;font-weight:800;line-height:1.4;margin:26px 0"><span class="hlb" style="${a(['hl', 1.9, 0.6])}">${esc(d.mark)}</span></div>
      ${docLines(5)}</div></div>
  <div class="a src pan" style="left:40px;bottom:30px;padding:6px 14px;border-radius:8px;${a(['fadeIn', 0.5, 0.3])}">${esc(d.source)}</div>` },
F13: { name: '웹·앱 화면 캡처 + 강조 원', len: 4.5, D: { callout: '여기를 누르면 자동 분류' },
  post: (d, st) => { const sr = st.getBoundingClientRect(), k = sr.width / 1920 || 1, b0 = st.querySelector('#hotBtn').getBoundingClientRect(), r = st.querySelector('#ring'), c = st.querySelector('#callout');
    const L = (b0.left - sr.left) / k, T = (b0.top - sr.top) / k, W = b0.width / k, Hh = b0.height / k;
    r.style.left = (L + W / 2 - 180) + 'px'; r.style.top = (T + Hh / 2 - 75) + 'px';
    c.style.left = (L + W - c.offsetWidth) + 'px'; c.style.top = (T + Hh + 70) + 'px'; },
  html: (d) => `<div class="a" style="inset:0;background:var(--deep)"></div>
  <div class="a" style="left:110px;top:70px;width:1700px;height:940px;${a(['popIn', 0.05, 0.5])}">${browserMock()}</div>
  <svg id="ring" class="a" style="left:1420px;top:176px" width="360" height="150"><ellipse cx="180" cy="75" rx="168" ry="62" fill="none" style="stroke:var(--no);--len:760;${a(['draw', 0.9, 0.7])}" stroke-width="9" stroke-dasharray="760"/></svg>
  <div id="callout" class="a" style="left:1240px;top:340px;background:var(--no);color:#fff;font-size:36px;font-weight:900;padding:14px 26px;border-radius:14px;${a(['popIn', 1.5, 0.4])}">${esc(d.callout)}</div>` },
F14: { name: '인용문(발언) 카드', len: 4.5, D: { quote: '도구보다 먼저, 내 일의 순서를 적어 보세요', speaker: '발언자 이름 · 직함 (예시)', source: '예시 문구' },
  html: (d) => `<div class="a" style="inset:0;background:linear-gradient(135deg,var(--deep),var(--navy))"></div>
  <div class="a" style="left:180px;top:150px;font-size:300px;line-height:1;color:var(--acc);font-weight:900;${a(['fadeIn', 0.05, 0.4])}">“</div>
  <div class="a" style="left:300px;top:360px;width:1320px;font-size:84px;font-weight:900;color:var(--panel-ink);line-height:1.3;letter-spacing:-1.5px;${a(['wipeR', 0.4, 0.9, 'cubic-bezier(.4,0,.2,1)'])}">${esc(d.quote)}</div>
  <div class="a" style="left:300px;top:680px;font-size:38px;color:var(--panel-sub);${a(['upIn', 1.4])}">— ${esc(d.speaker)}</div>
  <div class="a src" style="right:80px;bottom:50px;color:var(--panel-sub);opacity:.6;${a(['fadeIn', 1.6, 0.3])}">${esc(d.source)}</div>` },
F15: { name: '자료 출처 바 / 표기 라벨', len: 4.5, D: { image: 'ph_parcel', label: 'AI 생성 이미지', source: '출처: ○○기관 보도자료 (예시)' },
  html: (d) => `<div class="ph" style="inset:0;background-image:${img(d.image)}"></div>
  <div class="a pan" style="right:40px;top:80px;font-size:28px;padding:8px 18px;border-radius:8px;${a(['fadeIn', 0.4, 0.3])}">${esc(d.label)}</div>
  <div class="a pan" style="left:40px;bottom:40px;font-size:26px;padding:8px 18px;border-radius:8px;${a(['leftIn', 0.6, 0.4])}">${esc(d.source)}</div>` },
F16: { name: '큰 숫자 + 그림', len: 4.5, overlay: true, D: { num: 6, unit: '시간', label: '매주 아낀 시간', note: '반복 업무 3가지 기준 (예시)' },
  html: (d) => `<div class="a card" style="left:1220px;top:130px;width:600px;height:620px;background:var(--navy);color:var(--panel-ink);padding:50px 50px;${a(['rightIn', 0.05, 0.5])}">
    <div style="font-size:40px;color:var(--panel-sub)">${esc(d.label)}</div>
    <div style="font-size:250px;font-weight:900;line-height:1;margin-top:20px;color:var(--acc)">${cnt(d.num, 0.5, 1.2)}<span style="font-size:90px;color:var(--panel-ink);margin-left:10px">${esc(d.unit)}</span></div>
    <div style="display:flex;gap:16px;align-items:flex-end;height:120px;margin-top:30px">${[40, 62, 80, 110].map((h, i) => `<div style="width:70px;height:${h}px;background:${i === 3 ? 'var(--acc)' : 'var(--panel-mid)'};border-radius:8px 8px 0 0;transform-origin:bottom;${a(['growY', 0.7 + i * 0.15, 0.4])}"></div>`).join('')}</div>
    <div style="font-size:26px;color:var(--panel-sub);margin-top:22px">${esc(d.note)}</div></div>` },
F17: { name: '그래프 한 장 (막대)', len: 4.5, D: { title: '업무별 걸린 시간 (분)', bars: [['메일 정리', 90], ['일정 조율', 60], ['보고서 초안', 120], ['자료 찾기', 45]], source: '예시 수치' },
  html: (d) => { const mx = Math.max(...d.bars.map((b) => b[1]));
    return `<div class="a" style="inset:0;background:var(--paper)"></div>
    <div class="a" style="left:140px;top:90px;font-size:60px;font-weight:900;${a(['leftIn', 0.05])}">${esc(d.title)}</div>
    <div class="a" style="left:140px;top:880px;width:1640px;height:4px;background:var(--ink)"></div>
    ${d.bars.map(([l, v], i) => { const h = Math.round(v / mx * 560), top = v === mx; return `<div class="a" style="left:${220 + i * 400}px;top:${880 - h}px;width:220px;height:${h}px;background:${top ? 'var(--acc)' : 'var(--navy)'};border-radius:10px 10px 0 0;transform-origin:bottom;${a(['growY', 0.4 + i * 0.2, 0.7])}"></div>
      <div class="a" style="left:${220 + i * 400}px;width:220px;top:${880 - h - 76}px;text-align:center;font-size:52px;font-weight:900">${cnt(v, 0.4 + i * 0.2, 0.9)}</div>
      <div class="a" style="left:${190 + i * 400}px;width:280px;top:900px;text-align:center;font-size:36px">${esc(l)}</div>`; }).join('')}
    <div class="a src" style="right:140px;top:110px;color:var(--sub)">${esc(d.source)}</div>`; } },
F18: { name: '연표·타임라인', len: 4.5, D: { title: 'AI 도입 일정 (예시)', points: [['1월', '시범 운영'], ['3월', '한 부서 확대'], ['6월', '전 부서'], ['9월', '점검·보완'], ['12월', '정착']] },
  html: (d) => `<div class="a" style="inset:0;background:linear-gradient(180deg,var(--navy),var(--deep))"></div>
  <div class="a" style="left:140px;top:110px;font-size:60px;font-weight:900;color:var(--panel-ink);${a(['leftIn', 0.05])}">${esc(d.title)}</div>
  <div class="a" style="left:160px;top:560px;width:1600px;height:8px;background:var(--panel-mid);transform-origin:left;${a(['growX', 0.3, 1.2, 'cubic-bezier(.4,0,.2,1)'])}"></div>
  ${d.points.map(([t, l], i) => `<div class="a" style="left:${160 + i * 400 - 24}px;top:540px;width:48px;height:48px;border-radius:50%;background:${i === 2 ? 'var(--acc)' : 'var(--card)'};${a(['popIn', 0.45 + i * 0.25, 0.35])}"></div>
    <div class="a" style="left:${160 + i * 400 - 150}px;width:300px;top:${i % 2 ? 640 : 340}px;text-align:center;color:var(--panel-ink);${a([i % 2 ? 'upIn' : 'downIn', 0.55 + i * 0.25, 0.45])}">
      <div style="font-size:56px;font-weight:900;color:${i === 2 ? 'var(--acc)' : 'var(--panel-ink)'}">${esc(t)}</div><div style="font-size:36px;color:var(--panel-sub);margin-top:8px">${esc(l)}</div></div>`).join('')}` },
F19: { name: '지도 + 장소 설명', len: 4.5, D: { place: '○○센터 (예시)', addr: '○○구 ○○로 12', note: '지하철역에서 걸어서 5분' },
  html: (d) => `<div class="a" style="inset:0;background:#e9efe6"></div>
  <svg class="a" style="left:0;top:0;${a(['fadeIn', 0, 0.4])}" width="1920" height="1080">
    <path d="M-20 620 C 400 560, 700 700, 1100 600 S 1700 520, 1960 600" stroke="#fff" stroke-width="60" fill="none"/>
    <path d="M760 -20 L 820 1100" stroke="#fff" stroke-width="44"/><path d="M1350 -20 L 1250 1100" stroke="#fff" stroke-width="36"/>
    <path d="M-20 300 L 1960 260" stroke="#fff" stroke-width="30"/>
    <path d="M0 900 C 500 860, 900 980, 1920 880 L1920 1080 L0 1080Z" fill="#cfe3f3"/>
    ${[[120, 380, 260, 150], [430, 380, 240, 170], [900, 380, 300, 160], [1450, 340, 330, 200], [120, 700, 300, 150], [900, 690, 260, 160], [1450, 680, 300, 170]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="#d6dccf"/>`).join('')}
  </svg>
  <div class="a" style="left:1000px;top:420px;width:120px;height:160px;${a(['drop', 0.4, 0.6])}"><svg width="120" height="160"><path d="M60 156 C 60 156, 6 92, 6 56 A54 54 0 1 1 114 56 C 114 92, 60 156, 60 156Z" style="fill:var(--no)"/><circle cx="60" cy="56" r="22" fill="#fff"/></svg></div>
  <div class="a card" style="left:1180px;top:430px;width:560px;padding:30px 36px;${a(['rightIn', 0.9, 0.5])}">
    <div style="font-size:50px;font-weight:900">${esc(d.place)}</div><div style="font-size:32px;color:var(--sub);margin-top:10px">${esc(d.addr)}</div>
    <div style="font-size:32px;margin-top:16px;color:var(--acc2)">${esc(d.note)}</div></div>
  <div class="a src" style="left:40px;bottom:30px;color:#4b5563">예시 지도 — 실제 위치 아님</div>` },
F20: { name: '이름 자막 (로어서드)', len: 4.5, overlay: true, D: { name: 'BUYLIFE', title: '' },
  html: (d) => `<div class="a" style="left:120px;top:700px;display:flex;align-items:stretch;${a(['fadeIn', 0.1, 0.2])}">
    <div style="width:14px;background:var(--acc);transform-origin:bottom;${a(['growY', 0.1, 0.35])}"></div>
    <div style="${PAN(90)};padding:18px 34px 20px;${a(['wipeR', 0.3, 0.5])}">
      <div style="font-size:58px;font-weight:900;color:var(--panel-ink);line-height:1.1">${esc(d.name)}</div>
      ${d.title ? `<div style="font-size:30px;color:var(--panel-sub);margin-top:8px">${esc(d.title)}</div>` : ""}</div></div>` },
F21: { name: '인터뷰 자막 (발언 + 화자)', len: 4.5, overlay: true, D: { who: '참가자 A (예시)', line: '“처음엔 어려울 줄 알았는데, 순서만 적으니 되더라고요”' },
  html: (d) => `<div class="a" style="left:0;width:1920px;top:742px;text-align:center">
    <span style="display:inline-block;background:var(--acc);color:var(--acc-ink);font-size:28px;font-weight:900;padding:6px 18px;border-radius:6px;${a(['fadeIn', 0.1, 0.3])}">${esc(d.who)}</span></div>
  <div class="a" style="left:160px;width:1600px;top:800px;text-align:center;font-size:52px;font-weight:900;color:#fff;-webkit-text-stroke:8px color-mix(in srgb,var(--deep) 88%,#000);paint-order:stroke fill;${a(['fadeIn', 0.35, 0.4])}">${esc(d.line)}</div>` },
F22: { name: 'L자 화면', len: 4.5, D: { side: ['오늘의 순서', '1. 문제 고르기', '2. 순서 적기', '3. AI에 맡기기'], ticker: '자료 받기: 설명란 링크 · 질문은 댓글로 (예시)', scene: 'bg_talk' },
  html: (d) => `<div class="a" style="inset:0;background:var(--navy)"></div>
  <div class="a" style="overflow:hidden;border-radius:6px;${a(['shrinkTR', 0.2, 0.8, 'cubic-bezier(.4,0,.2,1)'])}"><div class="ph" style="inset:0;background-image:${img(d.scene)}"></div></div>
  <div class="a" style="left:40px;top:60px;width:400px;color:var(--panel-ink);${a(['leftIn', 0.9, 0.5])}">
    <div style="font-size:42px;font-weight:900;color:var(--acc)">${esc(d.side[0])}</div>
    ${d.side.slice(1).map((x, i) => `<div style="font-size:36px;margin-top:30px;${a(['upIn', 1.1 + i * 0.25])}">${esc(x)}</div>`).join('')}</div>
  <div class="a" style="left:0;top:850px;width:1920px;height:230px;background:var(--deep);border-top:6px solid var(--acc);${a(['barUp', 1.0, 0.5])}">
    <div style="position:absolute;left:60px;top:70px;font-size:46px;font-weight:800;color:var(--panel-ink)">${esc(d.ticker)}</div></div>` },
F23: { name: '화면 분할 2인', len: 4.5, D: { l: '강사', r: '참가자 (예시)', scene: 'bg_talk' },
  html: (d) => `<div class="a" style="inset:0;background:var(--deep)"></div>
  ${[0, 1].map((i) => `<div class="a" style="left:${40 + i * 940}px;top:150px;width:900px;height:680px;border-radius:14px;overflow:hidden;border:4px solid ${i ? 'var(--acc)' : 'var(--card)'};${a([i ? 'rightIn' : 'leftIn', 0.1 + i * 0.3, 0.55])}">
    <div class="ph" style="inset:0;background-image:${img(d.scene)};background-size:${i ? 230 : 180}%;background-position:${i ? '52% 25%' : '50% 30%'};${i ? 'filter:hue-rotate(40deg) saturate(.7)' : ''}"></div>
    <span class="a" style="left:0;bottom:0;background:${i ? 'var(--acc)' : 'var(--card)'};color:${i ? 'var(--acc-ink)' : 'var(--ink)'};font-size:36px;font-weight:900;padding:10px 26px">${esc(i ? d.r : d.l)}</span></div>`).join('')}` },
F24: { name: '퀴즈·질문 화면', len: 4.5, D: { q: '밤사이 문의 40건, 무엇부터 답할까?', opts: ['먼저 온 순서대로', '급한 내용부터'], ans: 1 },
  html: (d) => `<div class="a" style="inset:0;background:linear-gradient(160deg,var(--acc-soft1),var(--acc-soft2))"></div>
  <div class="a" style="left:140px;top:110px;font-size:150px;font-weight:900;color:var(--acc);line-height:1;-webkit-text-stroke:3px color-mix(in srgb,var(--acc) 70%,#000);${a(['popIn', 0.05, 0.45])}">Q.</div>
  <div class="a" style="left:330px;top:130px;width:1450px;font-size:70px;font-weight:900;line-height:1.25;letter-spacing:-1px;${a(['upIn', 0.3])}">${esc(d.q)}</div>
  ${d.opts.map((o, i) => `<div class="a card" style="left:${200 + i * 800}px;top:470px;width:720px;height:250px;box-shadow:0 14px 30px rgba(0,0,0,.1);display:flex;align-items:center;gap:30px;padding:0 50px;font-size:54px;font-weight:900;${a(['upIn', 0.8 + i * 0.3, 0.5])}">
     <span style="width:100px;height:100px;border-radius:50%;background:${i ? 'var(--acc2)' : 'var(--navy)'};color:#fff;display:flex;align-items:center;justify-content:center;flex:none">${i + 1}</span>${esc(o)}</div>`).join('')}
  <div class="a" style="left:200px;top:820px;width:1520px;height:22px;border-radius:11px;background:rgba(0,0,0,.08)"><div style="height:100%;border-radius:11px;background:var(--acc);transform-origin:left;${a(['timer', 1.4, 1.8, 'linear'])}"></div></div>
  ${d.ans == null ? '' : `<div class="a" style="left:${200 + d.ans * 800 - 10}px;top:460px;width:740px;height:270px;border-radius:26px;border:8px solid var(--no);${a(['fadeIn', 3.3, 0.25])}"></div>
  <div class="a" style="left:${200 + d.ans * 800 + 560}px;top:400px;width:190px;height:190px;border-radius:50%;border:9px solid var(--no);color:var(--no);background:rgba(255,255,255,.92);font-size:58px;font-weight:900;display:flex;align-items:center;justify-content:center;${a(['stampIn', 3.3, 0.4])}">정답</div>`}` },
F25: { name: '소제목(챕터) 카드', len: 4.5, D: { part: 'PART 2', title: '맡길 일을 고르는 법', total: 5, cur: 2 },
  html: (d) => `<div class="a" style="inset:0;background:linear-gradient(135deg,var(--navy),var(--navy2))"></div>
  <div class="a" style="left:180px;top:330px;font-size:48px;font-weight:900;color:var(--acc);letter-spacing:6px;${a(['leftIn', 0.1])}">${esc(d.part)}</div>
  <div class="a" style="left:180px;top:410px;font-size:120px;font-weight:900;color:var(--panel-ink);letter-spacing:-3px;${a(['wipeR', 0.35, 0.7, 'cubic-bezier(.4,0,.2,1)'])}">${esc(d.title)}</div>
  <div class="a" style="left:180px;top:590px;width:300px;height:10px;background:var(--acc);transform-origin:left;${a(['growX', 1.0, 0.5])}"></div>
  <div class="a" style="left:180px;top:680px;display:flex;gap:18px;${a(['fadeIn', 1.3, 0.4])}">${Array.from({ length: d.total }, (_, i) => `<i style="width:${i + 1 === d.cur ? 60 : 22}px;height:22px;border-radius:11px;background:${i + 1 <= d.cur ? 'var(--acc)' : 'color-mix(in srgb,var(--panel-ink) 25%,transparent)'}"></i>`).join('')}</div>` },
F26: { name: '예능식 상황 자막 (상황 박스 + 말풍선)', len: 4.5, overlay: true, D: { situation: '상황: 처음 써 보는 자동 분류', bubble: '이게 된다고?' },
  html: (d) => `<div class="a" style="left:60px;top:70px;background:var(--card);border:5px solid var(--ink);border-radius:14px;padding:12px 24px;font-size:36px;font-weight:900;${a(['downIn', 0.1, 0.4])}">${esc(d.situation)}</div>
  <div class="a" style="left:1240px;top:180px;background:var(--card);border-radius:46px;padding:30px 44px;font-size:64px;font-weight:900;box-shadow:0 14px 30px rgba(0,0,0,.3);${a(['popIn', 0.7, 0.45])}">${esc(d.bubble)}
    <span style="position:absolute;left:-34px;top:70px;border:22px solid transparent;border-right:40px solid var(--card)"></span></div>` },
F27: { name: '어깨 옆 그림 창 (OTS)', len: 4.5, overlay: true, D: { image: 'ph_parcel', label: '택배 묶음 출고' },
  html: (d) => `<div class="a" style="left:70px;top:120px;width:560px;${a(['leftIn', 0.1, 0.55])}">
    <div class="ph" style="position:relative;height:360px;border-radius:14px 14px 0 0;background-image:${img(d.image)};box-shadow:0 18px 40px rgba(0,0,0,.4)"></div>
    <div style="background:var(--navy);color:var(--panel-ink);font-size:38px;font-weight:900;padding:16px 26px;border-radius:0 0 14px 14px;border-left:10px solid var(--acc)">${esc(d.label)}</div></div>` },
F28: { name: '요점 한 줄 띠 (헤드라인 자막)', len: 4.5, overlay: true, D: { tag: '핵심', text: '묻지 말고, 맡기세요 — 확인은 사람이' },
  html: (d) => `<div class="a" style="left:120px;top:752px;display:flex;height:96px;box-shadow:0 10px 26px rgba(0,0,0,.35);${a(['fadeIn', 0.1, 0.2])}">
    <div style="background:var(--acc);color:var(--acc-ink);font-size:40px;font-weight:900;padding:0 30px;display:flex;align-items:center;${a(['leftIn', 0.1, 0.35])}">${esc(d.tag)}</div>
    <div style="background:var(--card);font-size:46px;font-weight:900;padding:0 40px;display:flex;align-items:center;${a(['wipeR', 0.35, 0.6])}">${esc(d.text)}</div></div>` },
F29: { name: '비교표 (2~3열)', len: 4.5, D: { title: '직접 하기 vs AI에게 맡기기 (예시)', head: ['', '직접 하기', 'AI에게 맡기기'], rows: [['걸리는 시간', '하루 2시간', '20분 + 확인'], ['실수', '피곤하면 늘어남', '규칙대로 일정'], ['마지막 확인', '나', '나']] },
  html: (d) => `<div class="a" style="inset:0;background:var(--paper)"></div>
  <div class="a" style="left:140px;top:90px;font-size:58px;font-weight:900;${a(['leftIn', 0.05])}">${esc(d.title)}</div>
  <div class="a" style="left:140px;top:220px;width:1640px">
    <div style="display:grid;grid-template-columns:420px 1fr 1fr;gap:10px;${a(['fadeIn', 0.3, 0.4])}">${d.head.map((h, i) => `<div style="height:96px;border-radius:12px;background:${i === 0 ? 'transparent' : i === 2 ? 'var(--navy)' : 'var(--line)'};color:${i === 2 ? 'var(--panel-ink)' : 'var(--ink)'};font-size:42px;font-weight:900;display:flex;align-items:center;justify-content:center">${esc(h)}</div>`).join('')}</div>
    ${d.rows.map((r, j) => `<div style="display:grid;grid-template-columns:420px 1fr 1fr;gap:10px;margin-top:10px;${a(['upIn', 0.6 + j * 0.35, 0.45])}">${r.map((c, i) => `<div style="height:150px;border-radius:12px;background:${i === 0 ? 'var(--paper-deep)' : 'var(--card)'};font-size:${i ? 44 : 40}px;font-weight:${i ? 800 : 900};display:flex;align-items:center;justify-content:center;${i === 2 ? 'outline:4px solid var(--acc);outline-offset:-4px' : ''}">${esc(c)}</div>`).join('')}</div>`).join('')}</div>` },
F30: { name: '화면녹화 단계 배지 (STEP + 할 일 + 키)', len: 4.5, D: { step: 'STEP 2', todo: '설정 열기', key: ['⌘', ','] },
  html: (d) => `<div class="a" style="inset:0;background:var(--deep)"></div>
  <div class="a" style="left:0;top:0;width:1920px;height:1080px;opacity:.92">${browserMock()}</div>
  <div class="a" style="left:40px;top:96px;display:flex;align-items:center;gap:0;box-shadow:0 14px 30px rgba(0,0,0,.4);border-radius:14px;overflow:hidden;${a(['leftIn', 0.2, 0.45])}">
    <div style="background:var(--acc);color:var(--acc-ink);font-size:34px;font-weight:900;padding:18px 24px">${esc(d.step)}</div>
    <div style="background:var(--navy);color:var(--panel-ink);font-size:40px;font-weight:900;padding:16px 28px;display:flex;gap:18px;align-items:center">${esc(d.todo)}
      ${d.key.map((k, i) => `<span style="background:#fff;color:#111;border-radius:10px;padding:2px 16px;font-size:36px;box-shadow:0 4px 0 #9aa0aa;${a(['popIn', 0.7 + i * 0.2, 0.3])}">${esc(k)}</span>`).join('')}</div></div>` },
  // ───────── 심화(2차) F31~F60 — 10/4 워크플로 최종 선정(research/broadcast_frames2.json). F66·F67 = 검증에서 밀렸지만 이미 만든 보너스 ─────────
F34: { name: '정지 화면 해설', len: 5, overlay: true,
  D: { chip: '❚❚ 잠깐', kicker: '잠깐!', text: '작은 핀 마이크 하나로 소리가 확 달라집니다', mark: [905, 835], r: 95, side: 'right' },
  bgStyle: () => a(['freezeFx', 0, 0.3]),
  html: (d) => { const right = d.side !== 'left', cx = right ? 1144 : 96, mk = d.mark;
    const ax = right ? cx : cx + 680, ay = 760;
    return `<div class="a" style="inset:0;background:radial-gradient(ellipse at center,transparent 50%,rgba(0,0,0,.55));${a(['fadeIn', 0, 0.3])}"></div>
    <div class="a pan" style="left:96px;top:80px;height:64px;padding:0 26px;border-radius:12px;font-size:30px;font-weight:900;display:flex;align-items:center;${a(['popIn', 0.3, 0.3])}">${esc(d.chip)}</div>
    ${mk ? `<svg class="a" style="left:0;top:0" width="1920" height="1080">
      <circle cx="${mk[0]}" cy="${mk[1]}" r="${d.r}" fill="none" style="stroke:var(--acc);--len:640;${a(['draw', 1.1, 0.4])}" stroke-width="7" stroke-dasharray="640"/>
      <path d="M${ax} ${ay} L${mk[0] + (right ? 1 : -1) * d.r * 0.95} ${mk[1] - d.r * 0.3}" style="stroke:var(--acc);--len:600;${a(['draw', 1.35, 0.3])}" stroke-width="6" fill="none" stroke-dasharray="600" stroke-linecap="round"/></svg>` : ''}
    <div class="a card" style="left:${cx}px;top:600px;width:680px;min-height:240px;padding:34px 40px;${a([right ? 'rightIn' : 'leftIn', 0.6, 0.5])}">
      <div style="font-size:32px;font-weight:900;color:var(--acc)">${esc(d.kicker)}</div>
      <div style="font-size:42px;font-weight:900;line-height:1.3;margin-top:10px">${esc(d.text)}</div></div>`; } },
F38: { name: '편집자 주 (정정·보충)', len: 5, overlay: true,
  D: { mode: 'update', said: '월 ○만 원', text: '요금은 바뀔 수 있어요 — 공식 페이지에서 다시 확인해 주세요', checked_on: '2026.10.4', source: '○○ 공식 요금 안내 (예시)' },
  html: (d) => { const lab = { fix: '정정', add: '보충', update: '업데이트' }[d.mode] || '';
    return `<div class="a" style="left:410px;top:64px;width:1100px;display:flex;border-radius:16px;overflow:hidden;box-shadow:0 14px 34px rgba(0,0,0,.3);${a(['downIn', 0, 0.35])}">
      <div style="width:120px;flex:none;background:var(--acc);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px">
        <svg width="54" height="54" viewBox="0 0 24 24"><path d="M4 20l3.6-.9L18.4 8.3l-2.7-2.7L4.9 16.4 4 20z M14.6 6.7l2.7 2.7" style="stroke:var(--acc-ink)" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>
        <div style="height:4px;width:60px;background:var(--acc-ink);transform-origin:left;${a(['growX', 0.35, 0.35])}"></div></div>
      <div style="flex:1;background:var(--card);padding:18px 28px 16px">
        <div style="font-size:28px;font-weight:900;color:var(--sub)">편집자 주${lab ? ' · ' + esc(lab) : ''}</div>
        <div style="font-size:36px;font-weight:800;line-height:1.35;margin-top:6px;${a(['fadeIn', 0.7, 0.3])}">${d.mode === 'fix' && d.said ? `<s style="color:var(--sub);font-weight:700">${esc(d.said)}</s> → ` : ''}${esc(d.text)}</div>
        <div style="text-align:right;font-size:22px;color:var(--sub);margin-top:8px;${a(['fadeIn', 0.9, 0.3])}">${esc(d.checked_on)} 확인 · ${esc(d.source)}</div></div></div>`; } },
F39: { name: '말 번역 자막 (어려운 말 → 쉬운 말)', len: 4.5, overlay: true,
  D: { said: 'API 키를 발급받으세요', plain: '프로그램 출입증 번호를 받으세요', keyword: '출입증 번호', said_label: '원래 말', plain_label: '쉬운 말' },
  html: (d) => { const parts = d.keyword && d.plain.includes(d.keyword) ? d.plain.split(d.keyword) : null;
    const plainHtml = parts ? `${esc(parts[0])}<span style="background:linear-gradient(transparent 84%,var(--acc) 84%) no-repeat;background-size:0% 100%;${a(['hl', 0.6, 0.3])}">${esc(d.keyword)}</span>${esc(parts.slice(1).join(d.keyword))}` : esc(d.plain);
    const stroke = (w) => `-webkit-text-stroke:${w}px color-mix(in srgb,var(--deep) 88%,#000);paint-order:stroke fill`;
    return `<div class="a" style="left:0;width:1920px;top:690px;text-align:center;${a(['fadeIn', 0, 0.2])}">
      <span style="display:inline-block;background:var(--line);color:var(--ink);font-size:24px;font-weight:800;padding:4px 14px;border-radius:8px;vertical-align:middle">${esc(d.said_label)}</span>
      <span style="font-size:34px;font-weight:700;color:#e4e5ea;${stroke(6)};vertical-align:middle;margin-left:12px">${esc(d.said)}</span></div>
    <div class="a" style="left:0;width:1920px;top:742px;text-align:center;font-size:30px;color:#fff;${stroke(5)};${a(['fadeIn', 0.2, 0.2])}">↓</div>
    <div class="a" style="left:0;width:1920px;top:784px;text-align:center;${a(['wipeR', 0.2, 0.4])}">
      <span style="display:inline-block;background:var(--acc);color:var(--acc-ink);font-size:26px;font-weight:900;padding:6px 16px;border-radius:8px;vertical-align:middle">${esc(d.plain_label)}</span>
      <span style="font-size:56px;font-weight:900;color:#fff;${stroke(10)};vertical-align:middle;margin-left:14px">${plainHtml}</span></div>`; } },
F40: { name: '사실 확인 판정 자막', len: 5.5, overlay: true,
  D: { claim: '○○ 기능은 무료로 무제한이다?', verdict: 'false', scale: ['사실', '절반만 사실', '사실 아님'], reason: '무료 사용량에 한도가 있습니다 (예시)', source: '○○ 공식 요금 안내 (예시)', checked_on: '2026.10.4', side: 'right' },
  html: (d) => { const vi = { true: 0, half: 1, false: 2 }[d.verdict] ?? 2, col = ['var(--ok)', 'var(--warn)', 'var(--no)'], sym = ['✓', '△', '✕'];
    const left = d.side === 'left', x0 = left ? 96 : 1064;
    return `<div class="a" style="left:${x0}px;top:150px;width:760px;background:var(--navy);border-radius:22px;box-shadow:0 22px 50px rgba(0,0,0,.4);padding:36px 40px;color:var(--panel-ink);${a([left ? 'leftIn' : 'rightIn', 0, 0.4])}">
      <span class="chip" style="font-size:24px">주장</span>
      <div style="margin-top:14px;background:var(--card);color:var(--ink);border-radius:14px;padding:22px 26px;font-size:40px;font-weight:900;line-height:1.3;${a(['fadeIn', 0.4, 0.5])}">“${esc(d.claim)}”</div>
      <div style="position:relative;margin-top:40px;height:110px;${a(['fadeIn', 1.0, 0.3])}">
        <div style="display:flex;height:64px;border-radius:12px;overflow:hidden">${d.scale.map((s, i) => `<div style="flex:1;background:${col[i]};${i === vi ? '' : 'opacity:.35;'}color:#fff;font-size:26px;font-weight:900;display:flex;align-items:center;justify-content:center">${sym[i]} ${esc(s)}</div>`).join('')}</div>
        <div style="position:absolute;top:66px;width:40px;margin-left:-20px;text-align:center;font-size:38px;color:var(--panel-ink);--n0:3%;--n1:${[16.7, 50, 83.3][vi]}%;${a(['needle', 1.0, 0.8, 'cubic-bezier(.3,.7,.2,1)'])}">▲</div></div>
      <div style="display:flex;gap:26px;align-items:center;margin-top:8px">
        <div style="flex:none;width:200px;height:200px;border-radius:50%;border:10px solid ${col[vi]};color:${col[vi]};background:rgba(255,255,255,.95);display:flex;align-items:center;justify-content:center;text-align:center;font-size:${d.scale[vi].length > 4 ? 36 : 48}px;font-weight:900;line-height:1.1;${a(['stampIn', 1.8, 0.4])}">${esc(d.scale[vi])}</div>
        <div style="${a(['fadeIn', 2.2, 0.4])}"><div style="font-size:30px;font-weight:800;line-height:1.35">${esc(d.reason)}</div>
          <div style="font-size:22px;color:var(--panel-sub);margin-top:12px">${esc(d.source)} · ${esc(d.checked_on)} 확인</div></div></div></div>`; } },
F66: { name: '(보너스) 현장 질문 카드 (Q 머리 자막)', len: 5, overlay: true,
  D: { q: '무료 버전으로도 이 실습이 되나요?', asker: '수강생 질문', q_no: 'Q3', show_a: true },
  html: (d) => `<div class="a" style="left:96px;top:60px;width:1728px;height:130px;background:color-mix(in srgb,var(--card) 95%,transparent);border-radius:20px;box-shadow:0 14px 30px rgba(0,0,0,.25);display:flex;align-items:center;gap:28px;padding:0 30px 0 16px;${a(['downIn', 0, 0.3])}">
      <div style="flex:none;width:100px;height:100px;border-radius:50%;background:var(--acc);color:var(--acc-ink);font-size:56px;font-weight:900;display:flex;align-items:center;justify-content:center;${a(['popIn', 0.3, 0.3])}">Q</div>
      <div style="flex:1;font-size:46px;font-weight:900;line-height:1.2;${a(['fadeIn', 0.6, 0.3])}">${d.q_no ? `<span style="color:var(--acc)">${esc(d.q_no)}</span>&nbsp; ` : ''}${esc(d.q)}</div>
      <span class="pan" style="flex:none;font-size:26px;font-weight:800;padding:8px 18px;border-radius:999px;${a(['fadeIn', 0.8, 0.3])}">${esc(d.asker)}</span></div>
    ${d.show_a ? `<div class="a pan" style="left:96px;top:850px;width:64px;height:64px;border-radius:14px;font-size:40px;font-weight:900;display:flex;align-items:center;justify-content:center;${a(['popIn', 1.6, 0.3])}">A</div>` : ''}` },
F46: { name: '현장 스크린 바꿔 끼우기 (원근 맞춤 → 확대)', len: 5,
  D: { scene: 'bg_hall', corners: [[784, 176], [1586, 176], [1586, 658], [784, 658]], title: '오늘 실습 순서', items: ['1. 문의 모으기', '2. AI로 분류', '3. 사람이 확인'], label: '스크린 화면', push: true },
  html: (d) => { const q = d.corners, xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
    const bx = Math.min(...xs), by = Math.min(...ys), bw = Math.max(...xs) - bx, bh = Math.max(...ys) - by;
    const s = Math.max(1920 / bw, 1080 / bh), tx = 960 - s * (bx + bw / 2), ty = 540 - s * (by + bh / 2);
    return `<div class="a" style="left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;--cam:translate(${tx}px,${ty}px) scale(${s});${d.push ? a(['camPush', 0.5, 1.2, 'cubic-bezier(.45,0,.25,1)']) : ''}">
      <div class="ph" style="inset:0;background-image:${img(d.scene)}"></div>
      <div class="a" style="left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;transform:${quadMatrix(1920, 1080, q)};${a(['fadeIn', 0, 0.5])}">
        ${slideMock(d.title, d.items)}<div style="position:absolute;inset:0;border-radius:14px;background:linear-gradient(135deg,rgba(255,255,255,.10),transparent 45%)"></div></div></div>
    <div class="a pan" style="left:40px;top:36px;font-size:26px;padding:8px 18px;border-radius:10px;${a(['fadeIn', 1.7, 0.3])}">${esc(d.label)}</div>`; } },
F47: { name: '긴 화면 훑어 내려가 멈춤 + 강조 띠', len: 5,
  D: { window_title: 'AI 답변 (예시)', note: '여기가 핵심', target: 9, paras: 14, key: '핵심: 반복 업무부터 맡기세요' },
  html: (d) => { const PH = 210, top0 = 70, ti = d.target, Y = 330, sy = -(top0 + ti * PH - Y), H0 = top0 + d.paras * PH;
    const heads = ['준비', '도구 고르기', '자료 모으기', '첫 요청', '결과 확인', '고쳐 달라기', '저장', '공유', '점검', '정리', '다음 단계', '주의할 점', '자주 묻는 질문', '마무리'];
    const paras = Array.from({ length: d.paras }, (_, i) => `<div style="position:absolute;left:60px;right:60px;top:${top0 + i * PH}px">
      <div style="font-size:30px;font-weight:900">${i === ti ? esc(d.key) : `${i + 1}. ${heads[i % heads.length]}`}</div>${docLines(3, 1000).replace(/margin:22px 0/g, 'margin:16px 0')}</div>`).join('');
    const dim = 'background:rgba(10,12,20,.42);' + a(['fadeIn', 1.9, 0.4]);
    return `<div class="a" style="inset:0;background:var(--deep)"></div>
    <div class="a" style="left:340px;top:90px;width:1240px;height:900px;background:#fff;color:#15171d;border-radius:16px;overflow:hidden;box-shadow:0 30px 70px rgba(0,0,0,.45);${a(['fadeIn', 0, 0.3])}">
      <div style="height:44px;background:#eef0f4;display:flex;align-items:center;gap:10px;padding:0 18px;font-size:20px;color:#6b7280"><i style="width:12px;height:12px;border-radius:50%;background:#ff5f57"></i><i style="width:12px;height:12px;border-radius:50%;background:#febc2e"></i><i style="width:12px;height:12px;border-radius:50%;background:#28c840"></i><span style="margin-left:12px">${esc(d.window_title)}</span></div>
      <div style="position:absolute;left:0;top:44px;right:0;bottom:0;overflow:hidden">
        <div style="position:absolute;left:0;top:0;right:24px;height:${H0}px;--sy:${sy}px;${a(['scrollY', 0.6, 1.3, 'cubic-bezier(.5,0,.2,1)'])}">${paras}</div>
        <div style="position:absolute;left:0;right:24px;top:0;height:${Y - 20}px;${dim}"></div>
        <div style="position:absolute;left:0;right:24px;top:${Y - 20 + PH}px;bottom:0;${dim}"></div>
        <div style="position:absolute;left:0;right:24px;top:${Y - 20}px;height:${PH}px;background:color-mix(in srgb,var(--acc) 25%,transparent);border-left:8px solid var(--acc);transform-origin:left;${a(['growX', 1.9, 0.4])}"></div>
        <div style="position:absolute;right:6px;top:10px;width:12px;height:820px;border-radius:6px;background:#e5e7eb"></div>
        <div style="position:absolute;right:6px;top:10px;width:12px;height:120px;border-radius:6px;background:var(--acc);--sy:${Math.round(-sy / H0 * 820)}px;${a(['scrollY', 0.6, 1.3, 'cubic-bezier(.5,0,.2,1)'])}"></div></div></div>
    <div class="a pan" style="left:1606px;top:${90 + 44 + Y + 10}px;width:290px;padding:22px 24px;border-radius:18px;font-size:32px;font-weight:900;line-height:1.3;${a(['popIn', 2.3, 0.3])}">${esc(d.note)}</div>`; } },
F67: { name: '(보너스) 돋보기 확대 렌즈', len: 4.5,
  D: { image: 'ph_salad', target: [1230, 810], r: 150, zoom: 2.5, bubble: [430, 360], label: '면은 한 번에 삶아 둡니다 (예시)' },
  html: (d) => { const [tx, ty] = d.target, [bx, by] = d.bubble, R = 260, z = d.zoom, r = d.r, B = 8;
    const ang = Math.atan2(by - ty, bx - tx), nx = -Math.sin(ang), ny = Math.cos(ang);
    const L = (k) => `M${tx + nx * r * k} ${ty + ny * r * k} L${bx + nx * R * k} ${by + ny * R * k}`;
    return `<div class="ph" style="inset:0;background-image:${img(d.image)}"></div>
    <div class="a" style="inset:0;background:rgba(0,0,0,.2);${a(['fadeIn', 0, 0.3])}"></div>
    <svg class="a" style="left:0;top:0" width="1920" height="1080">${[1, -1].map((k) => `<path d="${L(k)}" style="stroke:color-mix(in srgb,var(--acc) 70%,transparent);--len:1400;${a(['draw', 0.8, 0.5])}" stroke-width="5" fill="none" stroke-dasharray="1400"/>`).join('')}</svg>
    <div class="a" style="left:${tx - r}px;top:${ty - r}px;width:${2 * r}px;height:${2 * r}px;border-radius:50%;border:6px solid var(--card);box-shadow:0 10px 30px rgba(0,0,0,.4);${a(['popIn', 0.3, 0.5])}"></div>
    <div class="a" style="left:${bx - R}px;top:${by - R}px;width:${2 * R}px;height:${2 * R}px;border-radius:50%;overflow:hidden;border:${B}px solid var(--acc);box-shadow:0 20px 50px rgba(0,0,0,.5);${a(['popIn', 0.8, 0.6])}">
      <div class="ph" style="left:${R - B - tx * z}px;top:${R - B - ty * z}px;width:${1920 * z}px;height:${1080 * z}px;background-image:${img(d.image)}"></div></div>
    <div class="a pan" style="left:${bx - R}px;width:${2 * R}px;top:${by + R + 24}px;text-align:center;font-size:34px;font-weight:900;padding:12px 18px;border-radius:14px;${a(['fadeIn', 1.4, 0.3])}">${esc(d.label)}</div>`; } },
F50: { name: '고친 부분 표시 (변경 추적)', len: 5.5,
  D: { title: '원문 → AI가 다듬은 안내문 (예시)', lines: [
      ['행사에 ', ['-', '참석하여 주시기 바랍니다'], ['+', '참석해 주세요'], '.'],
      ['장소는 ○○센터 3층 ', ['-', '대회의실이며'], ['+', '대회의실이에요'], '.'],
      [['+', '주차는 2시간 무료예요.']],
      ['문의는 ', ['-', '담당 부서로 연락 주시기 바랍니다'], ['+', '02-000-0000으로 연락 주세요'], '.']] },
  html: (d) => { let k = 0;
    const seg = (x) => { if (typeof x === 'string') return esc(x); const t = 0.4 + (k++) * 0.4;
      return x[0] === '-' ? `<span style="color:var(--no);opacity:.6;background:linear-gradient(var(--no),var(--no)) no-repeat 0 58%;background-size:0% 5px;${a(['strike', t, 0.35])}">${esc(x[1])}</span>`
        : ` <span style="color:var(--ok);background:color-mix(in srgb,var(--ok) 14%,transparent);border-bottom:4px solid var(--ok);border-radius:4px;padding:0 4px;${a(['fadeIn', t, 0.3])}">${esc(x[1])}</span>`; };
    return `<div class="a" style="inset:0;background:var(--paper)"></div>
    <div class="a" style="left:260px;top:56px;width:1400px;display:flex;justify-content:space-between;align-items:baseline;${a(['fadeIn', 0, 0.4])}">
      <div style="font-size:40px;font-weight:900">${esc(d.title)}</div>
      <div style="font-size:22px;color:var(--sub)"><s style="color:var(--no)">취소선</s> = 지움 · <u style="color:var(--ok);text-decoration-thickness:3px">밑줄</u> = 더함</div></div>
    <div class="a card" style="left:260px;top:150px;width:1400px;min-height:700px;padding:60px 70px;box-shadow:0 14px 30px rgba(0,0,0,.08);${a(['fadeIn', 0, 0.4])}">
      ${d.lines.map((ln) => `<div style="position:relative;font-size:38px;line-height:1.6;margin:18px 0;padding-left:26px"><i style="position:absolute;left:0;top:10px;bottom:10px;width:6px;border-radius:3px;background:var(--line)"></i>${ln.map(seg).join('')}</div>`).join('')}</div>`; } },
F60: { name: '화면 일부 가림 + 이유 안내 (모자이크·흐림)', len: 5,
  D: { method: 'mosaic', notice: '개인정보 보호를 위해 일부를 가렸습니다', title: '신청자 명단 (예시 화면)', hide: ['email', 'phone'] },
  html: (d) => { const rows = [['BUYLIFE', 'buylife@example.com', '010-0000-0000'], ['김○○', 'kim@example.com', '010-0000-0001'], ['이○○', 'lee@example.com', '010-0000-0002'], ['박○○', 'park@example.com', '010-0000-0003']];
    const fx = d.method === 'bar' ? 'background:var(--navy)' : d.method === 'blur' ? 'backdrop-filter:blur(14px);background:rgba(255,255,255,.12)'
      : 'backdrop-filter:blur(9px) saturate(.6);background:repeating-linear-gradient(0deg,rgba(0,0,0,.10) 0 2px,transparent 2px 20px),repeating-linear-gradient(90deg,rgba(0,0,0,.10) 0 2px,transparent 2px 20px)';
    const cell = (txt, col, i) => d.hide.includes(col) ? `<span style="position:relative">${esc(txt)}<i style="position:absolute;inset:-8px -12px;border-radius:8px;${fx}"></i>${i === 0 ? `<b class="pan" style="position:absolute;left:-12px;top:-46px;font-size:20px;padding:3px 10px;border-radius:6px;white-space:nowrap">${col === 'email' ? '이메일 가림' : '전화 가림'}</b>` : ''}</span>` : esc(txt);
    const grid = 'display:grid;grid-template-columns:200px 1fr 520px 340px';
    return `<div class="a" style="inset:0;background:var(--deep)"></div>
    <div class="a" style="left:110px;top:110px;width:1700px;height:840px;background:#fff;color:#15171d;border-radius:16px;overflow:hidden;box-shadow:0 30px 70px rgba(0,0,0,.45)">
      <div style="height:64px;background:#eef0f4;display:flex;align-items:center;padding:0 24px;font-size:22px;color:#8a8f9c">${esc(d.title)}</div>
      <div style="padding:40px 50px">
        <div style="${grid};font-size:30px;font-weight:900;color:#6b7280;border-bottom:2px solid #e5e7eb;padding-bottom:16px"><span>번호</span><span>이름</span><span>이메일</span><span>전화</span></div>
        ${rows.map((r, i) => `<div style="${grid};font-size:34px;padding:26px 0;border-bottom:1px solid #eef0f4"><span>${i + 1}</span><span>${esc(r[0])}</span><span>${cell(r[1], 'email', i)}</span><span>${cell(r[2], 'phone', i)}</span></div>`).join('')}</div></div>
    <div class="a pan" style="left:96px;top:980px;font-size:26px;padding:8px 18px;border-radius:10px;${a(['fadeIn', 0, 0.3])}">🔒 ${esc(d.notice)}</div>`; } },
  };

  // ───────── 그리기 · 시각 고정 ─────────
  function render(stage, code, data, opts) {
    data = data || {}; opts = opts || {};
    BASE = opts.base != null ? opts.base : 'assets/';
    const f = FR[code];
    if (!f) { stage.innerHTML = `<div class="ex">없는 코드 ${esc(code)}</div>`; return null; }
    const d = Object.assign({}, f.D, data);
    // 겹치기 틀의 영상 장면 층 — 틀이 장면 자체에 효과를 줄 땐(회상 흑백·정지 화면 확대 등) f.bgStyle(d) 로 스타일·움직임을 더함
    const bgx = typeof f.bgStyle === 'function' ? f.bgStyle(d) : (f.bgStyle || '');
    const bg = !f.overlay || opts.bg === 'none' ? '' : `<div class="bg" style="background-image:${img(opts.bg || d.scene || 'bg_talk')};${bgx}"></div>`;
    stage.classList.add('ndf');
    if (opts.pal && G.NDPALETTE) G.NDPALETTE.apply(stage, opts.pal);
    stage.innerHTML = bg + f.html(d, opts) + (opts.noEx ? '' : '<div class="ex">예시</div>');
    void stage.offsetWidth;
    if (f.post) { seek(stage, f.len); try { f.post(d, stage); } catch (e) { /* 위치 계산 실패 — 기본 자리 그대로 */ } }
    seek(stage, 0);
    return f;
  }
  function seek(stage, t) {
    stage.getAnimations({ subtree: true }).forEach((an) => { an.pause(); an.currentTime = t * 1000; });
    stage.querySelectorAll('[data-count]').forEach((el) => {
      const to = +el.dataset.count, at = +el.dataset.at, du = +el.dataset.dur;
      const k = Math.min(1, Math.max(0, (t - at) / du)), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(to * e).toLocaleString('ko-KR') + (el.dataset.suf || '');
    });
  }
  G.NDFRAMES = { CSS, FR, render, seek, list: () => Object.keys(FR), helpers: { a, img, esc, cnt, PAN, slideMock, browserMock, docLines, quadMatrix } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
