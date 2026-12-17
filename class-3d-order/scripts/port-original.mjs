// © BUYLIFE (buylife.xyz). BUYLIFE(주인님) 소유 원본 공개 사전 「3D 주문 사전」을 AI Class 화면(바이브코딩 3D 프롬프트)으로 옮기는 변환 스크립트.
// 사용: node scripts/port-original.mjs <원본 수집 폴더(index.html·<견본>/index.html·kit/·vendor/·thumb/)>
// 결과: content/<화면>.html 15개(로그인 뒤 내보낼 화면), public/kit·vendor·thumb
// 원본 스크립트는 실행하지 않고 글자로만 바꾼다. 바꿀 곳을 정해진 횟수만큼 못 찾으면 멈춘다(원본이 바뀌었는지 확인).
// 지시(2026-12-17 주인님 채팅): 「자세히 원본 분석후 AI Class 안에 복구해」. 같은 날 AI Class 용어 지시
// 「주문서 → 프롬프트」「주문 → 요청」을 처음부터 적용한다(다른 프로그램 이름 「바이브코딩 모션그래픽 프롬프트」은 실제 이름이라 그대로 둔다).
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [src] = process.argv.slice(2);
if (!src) {
  console.error("사용: node scripts/port-original.mjs <원본 수집 폴더>");
  process.exit(1);
}
const SELF = "https://class-3d-order.buylife.xyz";
const MOTION = "https://class-motion-order.buylife.xyz/";
const CLASS_HOME = "https://www.buylife.xyz/class";
const SAMPLES = ["assembly", "engine", "heart", "magnet", "multitap", "nerve", "pump", "room", "seasons", "skeleton", "spine", "switch", "tumbler"];
const PAGES = ["index", "order", ...SAMPLES];

const g = (s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
function makeSwap(label0) {
  return (text, label, pattern, replacement, count = 1) => {
    let n = 0;
    const out = text.replace(pattern, (...m) => {
      n++;
      return typeof replacement === "function" ? replacement(...m) : replacement;
    });
    const ok = count === "+" ? n > 0 : n === count;
    if (!ok) {
      console.error(`[멈춤] ${label0} ${label}: ${count}번 바뀌어야 하는데 ${n}번`);
      process.exit(2);
    }
    return out;
  };
}
const read = (f) => {
  const p = join(src, f);
  if (!existsSync(p)) {
    console.error("[멈춤] 없는 원본 파일:", p);
    process.exit(4);
  }
  return readFileSync(p, "utf8").replace(/^\uFEFF/, "");
};

// AIMaster 상단 줄(목록·주문서 화면). 견본 화면은 화면 전체를 3D가 쓰므로 원본의 위쪽 띠(목록·프롬프트 복사)를 그대로 둔다.
const TOP_CSS = `<style>
.bl-top{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;max-width:1100px;margin:0 auto;padding:12px 16px 0;font:600 13px/1.5 "Pretendard","Pretendard Variable",-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#5B6470;position:relative;z-index:2;word-break:keep-all}
.bl-top a{color:#2B5FB8;text-decoration:none;font-weight:800}.bl-top a:hover{text-decoration:underline}
.bl-top a:focus-visible,.bl-top button:focus-visible{outline:3px solid #93B4F5;outline-offset:2px;border-radius:4px}
.bl-top .bl-ver{font-size:11.5px;color:#8A93A0;font-weight:700}.bl-top .bl-sp{flex:1}
.bl-top .bl-me{font-size:12.5px;color:#5B6470}.bl-top form{display:inline;margin:0}
.bl-top button{font:inherit;font-size:12.5px;font-weight:800;color:#5B6470;background:#F1F3F6;border:1px solid #DDE1E7;border-radius:8px;padding:3px 10px;cursor:pointer}
@media (max-width:560px){.bl-top .bl-me{display:none}}
</style>`;
const TOP_NAV = `<nav class="bl-top" aria-label="AIMaster 메뉴"><a href="${CLASS_HOME}">← AI Class 보기</a><a href="https://www.buylife.xyz/programs">← 다른 프로그램 보기</a><span class="bl-ver">바이브코딩 3D 프롬프트 {{version}}</span><span class="bl-sp"></span><span class="bl-me">{{email}}</span><form method="post" action="/logout"><button type="submit">로그아웃</button></form></nav>`;

// 용어(2026-12-17 주인님): 3D 주문 사전 → 바이브코딩 3D 프롬프트, 주문서 → 프롬프트(또는 요청 사전), 주문 → 요청. 실제 다른 프로그램 이름은 보존.
const KEEP = ["바이브코딩 모션그래픽 프롬프트"];
function terms(s) {
  KEEP.forEach((k, i) => (s = s.split(k).join(`\u0000${i}\u0000`)));
  s = s
    .split("3D 주문 사전").join("바이브코딩 3D 프롬프트")
    .split("3D 주문서").join("3D 프롬프트")
    .split("주문서").join("프롬프트")
    .replace(/주문/g, "요청");
  KEEP.forEach((k, i) => (s = s.split(`\u0000${i}\u0000`).join(k)));
  return s;
}

const out = {};
for (const name of PAGES) {
  const file = name === "index" ? "index.html" : `${name}/index.html`;
  const sw = makeSwap(name);
  let h = read(file);
  const path = name === "index" ? "/" : `/${name}`;

  // 1. 원본 주소로 돌려보내는 스크립트·의견함/방문 기록(원본 DB)·사연 보내기 제거 — 원본 서버로 아무것도 보내지 않는다
  h = sw(h, "원본 주소 이동", /<!--NDHOST:START-->[\s\S]*?<!--NDHOST:END-->/g, "");
  h = sw(h, "의견함·방문 기록", /<!--NDFB:START-->[\s\S]*?<!--NDFB:END-->\n?/g, "");
  h = sw(h, "사연 보내기", /<!--NDSTORY:START-->[\s\S]*?<!--NDSTORY:END-->\n?/g, "");
  // 2. 첫 주석(원본 빌드 도구 설명)
  if (name === "index" || name === "order") h = sw(h, "첫 주석", /^(<!doctype html>\n)<!--[\s\S]*?-->\n/i, (m, a) => `${a}<!-- © BUYLIFE (buylife.xyz). AIMaster AI Class 「바이브코딩 3D 프롬프트」 ${path} 화면. 원본 변환: scripts/port-original.mjs -->\n`);
  // 3. 검색·공유 정보(로그인 뒤 화면이므로 색인하지 않음)
  h = sw(h, "검색 허용", /<meta name="robots" content="index,follow"\s*\/?>/g, '<meta name="robots" content="noindex,nofollow" />');
  h = sw(h, "대표 주소", /<link rel="canonical"[^>]*>/g, `<link rel="canonical" href="${SELF}${path}" />`);
  h = sw(h, "공유 정보", /[ \t]*<meta (property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n?/g, "", "+");
  h = sw(h, "구조화 정보", /<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, "", "+");
  h = h.replace(/가입 없이 무료\./g, "AIMaster 회원 무료.");
  // 4. 주소: /3d/… → 이 앱의 맨 위(/kit·/vendor·/thumb·/<견본>)
  h = h.replace(/\/3d\/(kit|vendor|thumb)\//g, "/$1/");
  for (const p of ["order", ...SAMPLES]) h = h.split(`/3d/${p}/`).join(`/${p}`);
  h = h.replace(/(["'])\/3d\/(["'#])/g, "$1/$2");
  // 5. 화면별 링크·상단 줄
  if (name === "index") {
    h = sw(h, "상단 줄 스타일", /<!--NDLIB-H:START-->[\s\S]*?<!--NDLIB-H:END-->/g, TOP_CSS);
    h = sw(h, "상단 줄", /<!--NDLIB-B:START-->[\s\S]*?<!--NDLIB-B:END-->/g, TOP_NAV);
    h = sw(h, "모션 사전 링크", g('<a href="/motion/">'), `<a href="${MOTION}">`);
    h = sw(h, "설치 안내 링크", g('(설치는 <a href="/s2/00/">클로드 코드 정석</a>)'), `(설치 안내는 <a href="${CLASS_HOME}">AI Class</a>)`);
  }
  if (name === "order") {
    h = sw(h, "상단 줄 스타일", /<\/head>/g, `${TOP_CSS}\n</head>`);
    h = sw(h, "상단 줄", /<body>\n/g, `<body>\n${TOP_NAV}\n`);
    h = sw(h, "자료실 링크", g('<a href="/library/">바로 쓰는 자료실</a>'), `<a href="${CLASS_HOME}">AI Class 홈</a>`);
    // 내 상품 프롬프트 자동 저장을 회원별로(같은 브라우저에서 계정을 바꾸면 이전 계정 입력이 보이지 않게). 회원 id가 없으면 저장·불러오기 안 함.
    // 원본 이름 'order3d_v1'의 기존 저장값은 읽지도 지우지도 않는다(소유자를 알 수 없음).
    h = sw(h, "저장 이름", g("var KEY = 'order3d_v1';"), "var KEY = (typeof window.__BL_UID === 'string' && /^[0-9a-f-]{36}$/.test(window.__BL_UID)) ? 'order3d_u:' + window.__BL_UID : null; // 회원별 저장");
    h = sw(h, "저장하기", g("function save() { try { localStorage.setItem(KEY,"), "function save() { try { if (KEY) localStorage.setItem(KEY,");
    h = sw(h, "불러오기", g("var d = JSON.parse(localStorage.getItem(KEY) || 'null');"), "var d = KEY ? JSON.parse(localStorage.getItem(KEY) || 'null') : null;");
    h = sw(h, "회원 id 전달", /<head>/g, "<head>\n<script>window.__BL_UID = {{uid_json}};</script>");
  }
  // 6. 용어 + AIMaster 공통 저장공간 위젯
  if (name === "order") h = sw(h, "생성 프롬프트 제목", g("주문서로 만든 프롬프트"), "내 상품 정보로 만든 프롬프트"); // 바꾸면 「프롬프트로 만든 프롬프트」가 되므로 먼저
  h = terms(h);
  // 저장공간 위젯은 왼쪽 아래 고정이라, 화면 전체를 3D가 쓰고 아래에 조작 단추 띠가 깔린 견본 13개에서는 단추를 가린다 → 목록·주문서에만 넣는다.
  if (name === "index" || name === "order") h = sw(h, "위젯", /<\/body>/g, `<script src="https://www.buylife.xyz/storage-widget.js" defer></script>\n</body>`);
  out[name] = h;
}

// 공용 3D 틀 스크립트·스타일(원본 흔적 없음, 그대로)
const kit = { "kit/common-v1.js": read("kit/common-v1.js"), "kit/common-v1.css": read("kit/common-v1.css") };

// 남은 원본 흔적 점검(하나라도 있으면 멈춤)
for (const [k, v] of Object.entries({ ...out, ...kit })) {
  const left = [...v.matchAll(/nondev|aiacademy|firestore|AI ACADEMY|한국경영교육연구소|김지백|모두의 AI|workai|홍길동|gtag|\/story["'/]|\/library\/|\/s2\/|\/motion\/"|build\.mjs|catalog\.json|NDLIB|NDFB|NDSTORY|NDHOST|og:|twitter:|"\/3d\/|'\/3d\/|주문서/g)].map((m) => m[0]);
  if (left.length) {
    console.error(`[멈춤] ${k}에 원본 흔적이 남았습니다:`, [...new Set(left)]);
    process.exit(3);
  }
}

// 쓰기
mkdirSync(join(root, "content"), { recursive: true });
for (const [k, v] of Object.entries(out)) writeFileSync(join(root, "content", `${k}.html`), v);
for (const [k, v] of Object.entries(kit)) {
  mkdirSync(join(root, "public", dirname(k)), { recursive: true });
  writeFileSync(join(root, "public", k), v);
}
for (const d of ["vendor", "thumb"]) {
  mkdirSync(join(root, "public", d), { recursive: true });
  for (const f of readdirSync(join(src, d))) copyFileSync(join(src, d, f), join(root, "public", d, f));
}
console.log(`완료: 화면 ${Object.keys(out).length}개, 공용 2개, 라이브러리·썸네일 복사`);
