// © BUYLIFE (buylife.xyz). BUYLIFE(주인님) 소유 원본 공개 사전 「모션그래픽 주문 사전」을 AI Class 화면으로 옮기는 변환 스크립트.
// 사용: node scripts/port-original.mjs <원본 수집 폴더(index.html·previews.js·…·frames/)>
// 결과: content/app.html (로그인 뒤 내보낼 화면), public/ (미리보기 모듈·자세히 자료·방송 틀·3D 라이브러리)
// 원본 스크립트는 실행하지 않고 글자로만 바꾼다. 바꿀 곳을 정해진 횟수만큼 못 찾으면 멈춘다(원본이 바뀌었는지 확인).
// 승인(2026-12-17 주인님): 원본 그대로 이식, 이름 「모션그래픽 주문 사전」, 인기 순위 제외, 배지 FREE·NEW.
// 소개·설치 영상과 인물 배경 사진 3장은 BUYLIFE 자체 제작본(사람·목소리 없음)으로 바꿔 넣는다(2026-12-17 주인님 「7영상은 새로 생성해서 넣어」 + 무료 자체 제작 선택, R5).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [src] = process.argv.slice(2);
if (!src) {
  console.error("사용: node scripts/port-original.mjs <원본 수집 폴더>");
  process.exit(1);
}
const SELF = "https://class-motion-order.buylife.xyz/";
const NAME_FROM = "홍길동";
const NAME_TO = "BUYLIFE"; // 학습용 예시 사람 이름(2026-12-17 주인님 채팅 직접 지시: 「예시 사람이름은 BUYLIFE 로 수정해서 바꿔놔」)

function makeSwap(label0) {
  return (text, label, pattern, replacement, count = 1) => {
    let n = 0;
    const out = text.replace(pattern, (...m) => {
      n++;
      return typeof replacement === "function" ? replacement(...m) : replacement;
    });
    if (n !== count) {
      console.error(`[멈춤] ${label0} ${label}: ${count}번 바뀌어야 하는데 ${n}번`);
      process.exit(2);
    }
    return out;
  };
}
const g = (s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
const read = (f) => {
  const p = join(src, f);
  if (!existsSync(p)) {
    console.error("[멈춤] 없는 원본 파일:", p);
    process.exit(4);
  }
  return readFileSync(p, "utf8").replace(/^\uFEFF/, "");
};

// ───────── 화면(HTML) ─────────
const once = (t, a, b, label) => { if (t.split(a).length !== 2) { console.error("[멈춤] " + label); process.exit(5); } return t.replace(a, b); };
const sw = makeSwap("화면");
let html = read("index.html");

// 1. 원본 주소로 돌려보내는 스크립트·검색 공유 정보(로그인 뒤 화면이므로 색인하지 않음)
html = sw(html, "원본 주소 이동", /<!--NDHOST:START-->[\s\S]*?<!--NDHOST:END-->/g, "");
html = sw(html, "검색 허용", g('<meta name="robots" content="index,follow" />'), '<meta name="robots" content="noindex,nofollow" />');
html = sw(html, "대표 주소", /<link rel="canonical"[^>]*>/g, `<link rel="canonical" href="${SELF}" />`);
html = sw(html, "구조화 정보", /<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, "", 4);
html = sw(html, "설명 문구 개수", g("모션그래픽 208가지"), "모션그래픽 152가지", 3);

// 2. 상단 경로 표시 → AIMaster 상단 줄(AI Class 복귀·다른 프로그램·버전·계정·로그아웃)
html = sw(html, "상단 줄 스타일", /<!--NDLIB-H:START-->[\s\S]*?<!--NDLIB-H:END-->/g, `<style>
.bl-top{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;max-width:1100px;margin:0 auto;padding:12px 16px 0;font:600 13px/1.5 "Pretendard","Pretendard Variable",-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#5B6470;position:relative;z-index:2;word-break:keep-all}
.bl-top a{color:#2B5FB8;text-decoration:none;font-weight:800}.bl-top a:hover{text-decoration:underline}
.bl-top a:focus-visible,.bl-top button:focus-visible{outline:3px solid #93B4F5;outline-offset:2px;border-radius:4px}
.bl-top .bl-ver{font-size:11.5px;color:#8A93A0;font-weight:700}.bl-top .bl-sp{flex:1}
.bl-top .bl-me{font-size:12.5px;color:#5B6470}.bl-top form{display:inline;margin:0}
.bl-top button{font:inherit;font-size:12.5px;font-weight:800;color:#5B6470;background:#F1F3F6;border:1px solid #DDE1E7;border-radius:8px;padding:3px 10px;cursor:pointer}
@media (max-width:560px){.bl-top .bl-me{display:none}}
</style>`);
html = sw(html, "공유 정보", /<meta (property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n?/g, "", 9);
html = sw(html, "상단 줄", /<!--NDLIB-B:START-->[\s\S]*?<!--NDLIB-B:END-->/g, `<nav class="bl-top" aria-label="AIMaster 메뉴"><a href="https://www.buylife.xyz/class">← AI Class 보기</a><a href="https://www.buylife.xyz/programs">← 다른 프로그램 보기</a><span class="bl-ver">모션그래픽 주문 사전 {{version}}</span><span class="bl-sp"></span><span class="bl-me">{{email}}</span><form method="post" action="/logout"><button type="submit">로그아웃</button></form></nav>`);

// 3. 원본 사이트 안 링크·표기 → AIMaster
html = sw(html, "위쪽 홈 링크", g('<a class="home" href="/">← 모두의 AI 교실</a>'), '<a class="home" href="https://www.buylife.xyz/class">← AIMaster 교실</a>');
html = sw(html, "편집 효과 사전 링크", g('<a href="/edit/">✂️ 편집 효과 사전</a>'), "");
html = sw(html, "B19 예시 제목", g("모두의 AI교육"), "AIMaster 교육", 3);
html = sw(html, "머리 표기", g("모두의 AI 교실 · 무료 보충 자료"), "AIMaster 교실 · 회원 무료 자료");
html = sw(
  html,
  "바닥글",
  /<footer class="foot">[\s\S]*?<\/footer>/g,
  `<footer class="foot">
    <p>© BUYLIFE · AIMaster AI Class 교육 자료</p>
    <p><a href="https://www.buylife.xyz/class">🎓 AI Class 홈</a> · <a href="https://www.buylife.xyz/programs">🧰 다른 프로그램 보기</a></p>
  </footer>`,
);

// 4·5. 소개·설치 영상 → BUYLIFE 자체 제작본(R5, 사람·목소리 없음, 자막 영상). 칸·재생 단추·작게 접기는 원본 그대로
html = sw(html, "소개 영상 파일", g("media/motion-intro-2026-09-26.mp4"), "media/motion-intro.mp4", 2);
html = sw(html, "설치 영상 파일", g("media/install-guide-2026-09-25.mp4"), "media/install-guide.mp4", 2);
html = sw(html, "소개 영상 길이", g("1분 42초"), "56초", 5);
html = sw(html, "설치 영상 길이", g("2분 8초"), "1분 7초", 3);
html = sw(html, "영상 배지", g("▶ 2분 영상"), "▶ 1분 영상", 1);
html = sw(html, "영상 소리 안내", g("자막이 영상에 들어 있어요."), "소리 없이 자막으로 보여 드려요.", 1);

// 6. 인기 순위(원본 외부 DB) 제외
html = sw(html, "순위 띠", /<nav class="rank-strip" id="rankStrip"[\s\S]*?<\/nav>/g, "");
html = sw(html, "순위 칸", /<aside class="rank-rail" id="rankRail"[\s\S]*?<\/aside>/g, "");

// 7. 원본 의견함·방문 기록·사연 보내기 제거(원본 DB로 아무것도 보내지 않는다)
html = sw(html, "의견함·방문 기록", /<!--NDFB:START-->[\s\S]*?<!--NDFB:END-->\n?/g, "");
html = sw(html, "사연 보내기", /<!--NDSTORY:START-->[\s\S]*?<!--NDSTORY:END-->\n?/g, "");

// 8. 예시 사람 이름
html = sw(html, "예시 이름", g(NAME_FROM), NAME_TO, 10);

// 9. 브라우저 저장을 회원별로 나누기 위해 회원 id 전달 + AIMaster 공통 저장공간 위젯
html = sw(html, "회원 id 전달", g('<script type="module" src="./previews.js"></script>'), `<script>window.__BL_UID = {{uid_json}};</script>\n<script type="module" src="./previews.js"></script>`);
html = sw(html, "위젯", /<\/body>/g, `<script src="https://www.buylife.xyz/storage-widget.js" defer></script>\n</body>`);

// ───────── 미리보기 모듈 ─────────
const swj = makeSwap("미리보기");
let pv = read("previews.js");
// 회원별 저장 이름(같은 브라우저에서 계정을 바꾸면 이전 계정 설정·프롬프트가 보이지 않게). 회원 id가 없으면 저장·불러오기 안 함.
// 원본 이름 'nd_motion_v1'의 기존 저장값은 읽지도 지우지도 않는다(소유자를 알 수 없음).
pv = swj(pv, "저장 이름", g("const LS_KEY = 'nd_motion_v1';"), "const LS_KEY = (typeof window.__BL_UID === 'string' && /^[0-9a-f-]{36}$/.test(window.__BL_UID)) ? 'nd_motion_u:' + window.__BL_UID : null;   // 회원별 저장");
pv = swj(pv, "불러오기", g("const o = JSON.parse(localStorage.getItem(LS_KEY) || 'null');"), "const o = LS_KEY ? JSON.parse(localStorage.getItem(LS_KEY) || 'null') : null;");
pv = swj(pv, "저장하기", g("try { localStorage.setItem(LS_KEY, JSON.stringify(S)); }"), "try { if (LS_KEY) localStorage.setItem(LS_KEY, JSON.stringify(S)); }");
pv = swj(pv, "예시 채널 이름", g("모두의 AI교육"), "AIMaster 교육");
pv = swj(pv, "예시 이름", g(NAME_FROM), NAME_TO, 1);

// ───────── 방송 틀(공용 정의) ─────────
const swf = makeSwap("방송 틀");
let fl = read("frames/frames-lib.js");
fl = swf(fl, "머리 주석", g("인서트컷 양식표 · nondev-thinking 모션 사전이 같이 씀"), "인서트컷 양식표 · AIMaster 모션그래픽 주문 사전이 같이 씀");
fl = swf(fl, "예시 이름", g(NAME_FROM), NAME_TO, 3);
let fl2 = read("frames/frames-lib-2.js");
fl2 = swf(fl2, "예시 이름", g(NAME_FROM), NAME_TO, 1);
let rv = read("rank-view.js");
rv = makeSwap("순위 보기")(rv, "주석", /\/\/   데이터: 서버가 6시간마다 쓰는 공개 문서[^\n]*/g, "//   데이터: AIMaster 판은 순위를 쓰지 않는다(첫 판 제외). 모듈은 미리보기가 불러오므로 남겨 둔다.");

// 주인님 지시(2026-12-17 채팅 「모두의 AI 는 AIMaster로 바꿔」「전부 찾아내서 바꿔」): 위에서 못 바꾼 「모두의 AI」가 남아 있으면 멈춘다(아래 점검).
// 남은 원본 흔적 점검
const all = { html, pv, fl, fl2, rv };
for (const [k, v] of Object.entries(all)) {
  const left = [...v.matchAll(/nondev|aiacademy|firestore\.googleapis|AI ACADEMY|김지백|모두의 AI|workai_lab|\/story["']|홍길동/g)].map((m) => m[0]);
  if (left.length) {
    console.error(`[멈춤] ${k}에 원본 흔적이 남았습니다:`, [...new Set(left)]);
    process.exit(3);
  }
}

// 쓰기
const pub = join(root, "public");
const put = (rel, text) => {
  // text 가 Buffer(사진)이면 그대로 쓴다
  const p = join(rel.startsWith("content/") ? root : pub, rel.replace(/^content\//, "content/"));
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text);
};
// 주인님 지시(2026-12-17 「대표는 빼」, Classmaster msg_7d979449fe1a): 예시 이름 BUYLIFE 에 직함을 붙이지 않는다.
const noTitle = (t, label) => {
  const before = t;
  t = t.split("BUYLIFE · ○○센터장").join("BUYLIFE").split("BUYLIFE · ○○센터").join("BUYLIFE")
       .split("BUYLIFE 강사").join("BUYLIFE").split("○○카페 대표").join("○○카페").split("hong@example.com").join("buylife@example.com");
  if (/BUYLIFE (강사|대표|센터장)|BUYLIFE · (?!AIMaster)|○○카페 대표/.test(t)) { console.error("[멈춤] 직함이 남았습니다: " + label); process.exit(4); }
  return t;
};
fl = fl.split("(1차 · 대표 10/4 전부 적용)").join("(1차)");
fl2 = fl2.split(" · 대표 «나머지 다 완성된 거 보여 줘»로 제작)").join(")");
// R2(2026-12-17, Classmaster msg_4f8d69c44ae6): 빼 둔 인물 사진을 부르지 않게 — 가방 작업자 → 택배·상자 사진, 강사·강연장 배경 → 자체 제작 배경(사람 없음), 사람 오린 층 없음
fl = once(fl, "  const img = (k) => (", "  const SCENE = { bg_wood: 'bg_studio.svg' }; // 나무 벽 배경만 자체 그림, bg_talk·bg_hall 은 자체 제작 사진(R5)\n  const img = (k0) => { const k = SCENE[k0] || k0; return (");
fl = once(fl, "url(${BASE}${k}.jpg)`);", "url(${BASE}${k}.jpg)`); };", "그림 주소 함수 끝");
fl = once(fl, "/\\.(webp|png|jpe?g)$/i.test(String(k))", "/\\.(webp|png|jpe?g|svg)$/i.test(String(k))", "그림 확장자");
fl2 = once(fl2, "const CUT61 = { bg_talk: 'bg_talk_person.webp', bg_wood: 'bg_wood_person.webp' };", "const CUT61 = {}; // 사람 오린 그림 층은 인물 사진이라 넣지 않음", "F61 오린 층");
html = noTitle(html, "화면"); pv = noTitle(pv, "미리보기"); fl = noTitle(fl, "방송 틀 1"); fl2 = noTitle(fl2, "방송 틀 2");
// R3(2026-12-17, Classmaster msg_41feaad57aeb): 예시 이름 BUYLIFE 옆 직함 기본값을 비운다 — 직함 칸은 선택 칸으로 남겨 회원이 직접 넣을 수 있게 유지
html = once(html, '이름: 「{name}」. 직함: 「{role}」.[[', '이름: 「{name}」.[[ 직함: 「{role}」.]][[', "T16 문장 틀");
html = once(html, '」. 직함: 「<mark class="ex">○○카페</mark>」.', '」.', "T16 기본 문장");
html = once(html, '<span class="lab">직함</span><input type="text" data-f="role" data-ex="○○카페" placeholder="예: ○○카페"', '<span class="lab">직함 <em>선택</em></span><input type="text" data-f="role" data-opt="1" data-ex="" placeholder="비워 두면 이름만 나옵니다"', "T16 직함 칸");
html = once(html, '이름: 「BUYLIFE」. 직함: 「○○카페」. 넣을', '이름: 「BUYLIFE」. 넣을', "안내 예문");
fl = once(fl, "D: { name: 'BUYLIFE', title: '○○카페' },", "D: { name: 'BUYLIFE', title: '' },", "F20 기본값");
fl = once(fl, '<div style="font-size:30px;color:var(--panel-sub);margin-top:8px">${esc(d.title)}</div></div></div>` },', '${d.title ? `<div style="font-size:30px;color:var(--panel-sub);margin-top:8px">${esc(d.title)}</div>` : ""}</div></div>` },', "F20 직함 줄");
pv = once(pv, '<div class="r" style="font-size:3cqw;color:#9fb0d0;font-weight:700">○○카페</div>', '<div class="r" style="font-size:3cqw;color:#9fb0d0;font-weight:700"></div>', "T16 미리보기");
// R4(2026-12-17, Classmaster msg_4e51c9d5dfb2): 직함이 비면 직함 관련 연출·설명을 모두 빼고 이름만 — 값이 있으면 기존 문장 그대로
html = once(html, '화면 왼쪽 아래에 이름과 직함 띠가 스르륵 들어와 머물다 나가게. 이름: 「{name}」.', '화면 왼쪽 아래에 이름[[?role:과 직함]] 띠가 스르륵 들어와 머물다 나가게. 이름: 「{name}」.', "T16 문장 틀 띠");
html = once(html, '화면 왼쪽 아래에 이름과 직함 띠가 스르륵 들어와 머물다 나가게. 이름: 「<mark', '화면 왼쪽 아래에 이름 띠가 스르륵 들어와 머물다 나가게. 이름: 「<mark', "T16 기본 문장 띠");
html = once(html, '화면 아래에 이름과 직함 띠가 스르륵 들어왔다 나갑니다.', '화면 아래에 이름 띠(직함을 적으면 이름 아래 한 줄 더)가 스르륵 들어왔다 나갑니다.', "T16 설명");
put("content/app.html", html);
put("previews.js", pv);
put("frames/frames-lib.js", fl);
put("frames/frames-lib-2.js", fl2);
put("rank-view.js", rv.split("//   대표 결정(2026-09-25): ").join("//   "));
// 원본 회사 내부 기록 주석(대표 지시·고객사 작업 이름) 정리 — 동작 코드는 그대로
let pal = read("frames/palette.js");
pal = once(pal, " *  대표 요구(2026-10-04): «중요한 건 영상 배경·옷에 맞게 색깔 조정».\n", " *  요구: «중요한 건 영상 배경·옷에 맞게 색깔 조정».\n", "색 규칙 주석 1");
pal = once(pal, " *  규칙 = 10/1 병원협회 때 대표가 승인한 방식(kha-edit1 cutlist.py SCENES):\n", " *  규칙:\n", "색 규칙 주석 2");
put("frames/palette.js", pal.replaceAll("연구소 기본색", "AIMaster 기본색"));
put("prev-frames.js", once(read("prev-frames.js").split("// 대표 10/4: ").join("// "), "im.src = BASE + key + '.jpg';", "im.src = BASE + ({ bg_wood: 'bg_studio.svg' }[key] || key + '.jpg');", "색 뽑기 배경"));
// 자체 제작 배경(BUYLIFE, 사람 없음): 나무 벽 bg_wood 대신 bg_studio.svg
put("frames/bg_studio.svg", `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080"><defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8e2d8"/><stop offset="1" stop-color="#cfc5b6"/></linearGradient><radialGradient id="l" cx="0.55" cy="0.35" r="0.6"><stop offset="0" stop-color="#fff8ec" stop-opacity=".7"/><stop offset="1" stop-color="#fff8ec" stop-opacity="0"/></radialGradient><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a7550"/><stop offset="1" stop-color="#6e5136"/></linearGradient></defs><rect width="1920" height="1080" fill="url(#w)"/><rect x="0" y="0" width="300" height="1080" fill="#b88a5c" opacity=".55"/><rect x="1660" y="0" width="260" height="1080" fill="#b88a5c" opacity=".55"/><rect width="1920" height="1080" fill="url(#l)"/><rect x="0" y="880" width="1920" height="200" fill="url(#d)"/></svg>`);
for (const f of ["compose.js", "prev-map1.js", "prev-map2.js", "prev-shop.js", "prev-event.js", "prev-notice.js", "dx.json", "vendor/three.module.min.js", "vendor/three.core.min.js",
  // 방송 틀 상품 사진: 원본 중 사람이 없는 5장(사람이 나오는 ph_bag·bg_talk·bg_hall·*_person.webp 는 아래 R5 자체 제작본으로 대체·제외)
  "frames/ph_salad.jpg", "frames/ph_parcel.jpg", "frames/ph_ceramic.jpg", "frames/ph_fire.jpg", "frames/ph_box.jpg"]) {
  put(f, /\.(jpg|png|webp)$/.test(f) ? readFileSync(join(src, f)) : read(f));
}
// R4: 요청 문장 조립 — [[?칸:…]] 은 그 칸이 비면 통째로 빠짐, 비어서 빠진 장면 줄은 건너뜀 / T16 자세히 자료의 직함 장면 줄·모양 설명을 선택으로
{
  let cp = read("compose.js");
  cp = once(cp, "const str = String(tpl || '').replace(/\\[\\[([\\s\\S]*?)\\]\\]/g, (m, seg) => {\n    const ks = [...seg.matchAll(/\\{(\\w+)\\}/g)].map((x) => x[1]);", "const str = String(tpl || '').replace(/\\[\\[(?:\\?(\\w+):)?([\\s\\S]*?)\\]\\]/g, (m, need, seg) => {\n    const ks = [...seg.matchAll(/\\{(\\w+)\\}/g)].map((x) => x[1]); if (need) ks.push(need); // [[?칸:…]] = 그 칸이 있을 때만", "조립 선택 구절");
  cp = once(cp, "  for (const b of dx.beats || []) {\n    T('\\n· ');", "  for (const b of dx.beats || []) {\n    const bs = composeParts(b.s, r); if (!partsText(bs).trim()) continue; // 선택 칸이 비어 통째로 빠진 장면 줄\n    T('\\n· ');", "장면 줄 건너뛰기");
  cp = once(cp, "    T(': '); out.push(...composeParts(b.s, r));", "    T(': '); out.push(...bs);", "장면 줄 재사용");
  put("compose.js", cp);
  let dxs = read("dx.json");
  dxs = once(dxs, '"s":"그 아래 「{role}」 작은 회청색 글씨가 조금 늦게 같은 방식으로"', '"s":"[[그 아래 「{role}」 작은 회청색 글씨가 조금 늦게 같은 방식으로]]"', "T16 직함 장면");
  dxs = once(dxs, '이름은 흰 아주 굵은 큰 글씨, 직함은 그 아래 작은 회청색 #9FB0D0, 화면 왼쪽 아래', '이름은 흰 아주 굵은 큰 글씨[[?role:, 직함은 그 아래 작은 회청색 #9FB0D0]], 화면 왼쪽 아래', "T16 모양");
  JSON.parse(dxs);
  put("dx.json", dxs);
}
// R5(2026-12-17 주인님 「새로 생성해서 넣어」, 무료 자체 제작): 사람 없는 장면 그림 3장·자막 영상 2개. 만든 방법·원천: docs/MEDIA-R5.md
{
  const MEDIA = process.env.R5_MEDIA || "D:/PDS/_tmp/claude-class/R5-MEDIA";
  for (const [from, to] of [["bg_talk.jpg", "frames/bg_talk.jpg"], ["bg_hall.jpg", "frames/bg_hall.jpg"], ["ph_bag.jpg", "frames/ph_bag.jpg"],
    ["intro.mp4", "media/motion-intro.mp4"], ["intro-poster.jpg", "media/motion-intro-poster.jpg"], ["setup.mp4", "media/install-guide.mp4"], ["setup-poster.jpg", "media/install-guide-poster.jpg"]]) {
    const pth = join(MEDIA, from);
    if (!existsSync(pth)) { console.error("[멈춤] 없는 자체 제작 파일:", pth); process.exit(4); }
    put(to, readFileSync(pth));
  }
}
console.log(`완료: content/app.html ${Buffer.byteLength(html)}바이트, 미리보기 모듈·자료 복사 끝`);
