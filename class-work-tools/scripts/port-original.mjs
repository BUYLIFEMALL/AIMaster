// © BUYLIFE (buylife.xyz). 원본 공개 사전 「업무 도구 주문 사전」을 AI Class 화면(바이브코딩 업무 도구 프롬프트)으로 옮기는 변환 스크립트.
// 사용: node scripts/port-original.mjs <원본 수집 폴더(portal.*.css · tools/index.html · tools/<도구>/index.html · tools/runtime.* · tools/apps/ · tools/previews/)>
// 결과: content/index.html + content/<도구>.html 105개(로그인 뒤 내보낼 화면), lib/pages.ts, public/t/(공용 스크립트·스타일·도구별 파일·미리보기 그림)
// 원본 스크립트는 실행하지 않고 글자로만 바꾼다. 바꿀 곳을 정해진 횟수만큼 못 찾으면 멈춘다(원본이 바뀌었는지 확인).
// 지시(2026-12-17 주인님 채팅): 「https://edu.aiacademykim.co.kr/tools/ 이 작업을 하자」「자세히 원본 분석후 AI Class 안에 복원해」.
// 이름 「바이브코딩 업무 도구 프롬프트」, AI Class 「업무자동화」 칸(같은 날 주인님 선택). 용어 「주문서 → 프롬프트」는 이 사전 이름에만 적용하고,
// 도구 안의 실제 업무 말 「주문서(발주서)」「주문할 양」은 뜻이 달라 그대로 둔다.
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [src] = process.argv.slice(2);
if (!src) {
  console.error("사용: node scripts/port-original.mjs <원본 수집 폴더>");
  process.exit(1);
}
const NAME = "바이브코딩 업무 도구 프롬프트";
const SELF = "https://class-work-tools.buylife.xyz";
const CLASS_HOME = "https://www.buylife.xyz/class";
const RUNTIME_JS = "runtime.341cbd4a.js";
const RUNTIME_CSS = "runtime.9b71b70e.css";
const PORTAL_CSS = "portal.123749c0.css";

const TD = join(src, "tools");
const TOOLS = readdirSync(TD)
  .filter((d) => d !== "apps" && d !== "previews" && statSync(join(TD, d)).isDirectory())
  .sort();
if (TOOLS.length !== 105) {
  console.error(`[멈춤] 도구 폴더가 105개가 아니라 ${TOOLS.length}개입니다`);
  process.exit(4);
}
for (const t of TOOLS) {
  if (!/^[a-z0-9-]+$/.test(t) || ["login", "logout", "t", "fonts"].includes(t)) {
    console.error("[멈춤] 쓸 수 없는 도구 이름:", t);
    process.exit(4);
  }
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const g = (s) => new RegExp(esc(s), "g");
function makeSwap(label0) {
  return (text, label, pattern, replacement, count = 1) => {
    let n = 0;
    const out = text.replace(pattern, (...m) => {
      n++;
      return typeof replacement === "function" ? replacement(...m) : replacement;
    });
    const ok = count === "+" ? n > 0 : count === "*" ? true : n === count;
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

// AIMaster 상단 줄(모든 화면). 원본의 「홈 › 바로 쓰는 자료실 › …」 위치 줄 자리에 넣는다.
const TOP_CSS = `<style>
.bl-top{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;max-width:1100px;margin:0 auto;padding:12px 16px 0;font:600 13px/1.5 "Pretendard","Pretendard Variable",-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#5B6470;position:relative;z-index:2;word-break:keep-all}
.bl-top a{color:#2B5FB8;text-decoration:none;font-weight:800}.bl-top a:hover{text-decoration:underline}
.bl-top a:focus-visible,.bl-top button:focus-visible{outline:3px solid #93B4F5;outline-offset:2px;border-radius:4px}
.bl-top .bl-ver{font-size:11.5px;color:#8A93A0;font-weight:700}.bl-top .bl-sp{flex:1}
.bl-top .bl-me{font-size:12.5px;color:#5B6470}.bl-top form{display:inline;margin:0}
.bl-top button{font:inherit;font-size:12.5px;font-weight:800;color:#5B6470;background:#F1F3F6;border:1px solid #DDE1E7;border-radius:8px;padding:3px 10px;cursor:pointer}
@media (max-width:560px){.bl-top .bl-me{display:none}}
</style>`;
const topNav = (isIndex) =>
  `<nav class="bl-top" aria-label="AIMaster 메뉴"><a href="${CLASS_HOME}">← AI Class 보기</a>${
    isIndex ? `<a href="https://www.buylife.xyz/programs">← 다른 프로그램 보기</a>` : `<a href="/">← 업무 도구 105가지</a>`
  }<span class="bl-ver">${NAME} {{version}}</span><span class="bl-sp"></span><span class="bl-me">{{email}}</span><form method="post" action="/logout"><button type="submit">로그아웃</button></form></nav>`;

// 공통 글자 바꾸기(모든 화면)
function common(h, sw) {
  // 1. 원본 주소로 돌려보내는 스크립트·의견함/방문 기록(원본 DB)·사연 보내기 제거 — 원본 서버로 아무것도 보내지 않는다
  h = sw(h, "원본 주소 이동", /<!--NDHOST:START-->[\s\S]*?<!--NDHOST:END-->\n?/g, "");
  h = sw(h, "의견함·방문 기록", /<!--NDFB:START-->[\s\S]*?<!--NDFB:END-->\n?/g, "");
  h = sw(h, "사연 보내기", /<!--NDSTORY:START-->[\s\S]*?<!--NDSTORY:END-->\n?/g, "");
  // 2. 검색·공유 정보(로그인 뒤 화면이므로 색인하지 않음)
  h = sw(h, "검색 허용", /<meta name="robots" content="index,follow"\s*\/?>/g, '<meta name="robots" content="noindex,nofollow" />');
  h = sw(h, "공유 정보", /[ \t]*<meta (property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n?/g, "", "+");
  h = sw(h, "구조화 정보", /<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, "", "+");
  // 3. 파일 주소: 원본 /tools/… · /portal… → 이 앱의 /t/…
  h = sw(h, "공용 스크립트", g(`/tools/${RUNTIME_JS}`), `/t/${RUNTIME_JS}`);
  h = sw(h, "공용 스타일", g(`/tools/${RUNTIME_CSS}`), `/t/${RUNTIME_CSS}`);
  h = sw(h, "포털 스타일", g(`/${PORTAL_CSS}`), `/t/${PORTAL_CSS}`);
  h = h.replace(/\/tools\/apps\//g, "/t/apps/").replace(/\/tools\/previews\//g, "/t/previews/");
  // 4. 도구 주소: /tools/<도구>/ → /<도구>, /tools/ → /
  h = h.replace(/(["'])\/tools\/([a-z0-9-]+)\/(["'#])/g, (m, a, t, b) => (TOOLS.includes(t) ? `${a}/${t}${b === "#" ? "#" : b}` : m));
  h = h.replace(/(["'])\/tools\/(["'#])/g, "$1/$2");
  // 5. 회원별 저장(공용 스크립트가 저장 이름에 회원 id를 쓴다)
  h = sw(h, "회원 id 전달", /<head>/g, "<head>\n<script>window.__BL_UID = {{uid_json}};</script>");
  // 6. 이름·상호·용어
  h = h
    .split("업무 도구 주문 사전").join(NAME)
    .split("업무 도구 주문서").join("업무 도구 프롬프트")
    .split("한국경영교육연구소 AI ACADEMY").join("AIMaster AI Class")
    .split("한국경영교육연구소 · AI ACADEMY").join("AIMaster · AI Class")
    .split(" | AI ACADEMY</title>").join(" | AIMaster AI Class</title>")
    .split(" · AI ACADEMY</title>").join(" · AIMaster AI Class</title>")
    .split("홍길동").join("BUYLIFE");
  h = h.replace(/로그인 없이 무료\./g, "AIMaster 회원 무료.").replace(/로그인 없이 무료예요/g, "AIMaster 회원이면 추가 비용 없이 쓸 수 있어요").replace(/로그인 없이 이 페이지에서 바로 쓰고/g, "이 페이지에서 바로 쓰고");
  // 7. AIMaster 공통 저장공간 위젯
  h = sw(h, "위젯", /<\/body>/g, `<script src="https://www.buylife.xyz/storage-widget.js" defer></script>\n</body>`);
  return h;
}

const out = {};
// 목록 화면
{
  const sw = makeSwap("index");
  let h = read("tools/index.html");
  h = sw(h, "대표 주소", /<link rel="canonical"[^>]*>/g, `<link rel="canonical" href="${SELF}/" />`);
  h = sw(h, "위치 줄 스타일", /<!--NDLIB-H:START-->[\s\S]*?<!--NDLIB-H:END-->/g, TOP_CSS);
  h = sw(h, "위치 줄", /<!--NDLIB-B:START-->[\s\S]*?<!--NDLIB-B:END-->/g, topNav(true));
  // 「많이 쓰는 도구」 순위 띠는 원본 서버의 이용 순위를 읽어 오고, 박혀 있는 순위도 원본 이용자 기준이라 뺀다
  h = sw(h, "순위 띠", /[ \t]*<nav class="rank-strip" id="tlRankStrip"[\s\S]*?<\/nav>\n?/g, "");
  h = sw(h, "순위 옆 칸", /[ \t]*<[a-z]+ [^>]*id="tlRankRail"[\s\S]*?<\/(aside|nav|div)>\n?/g, "");
  h = sw(h, "의견 안내", g("오른쪽 아래 「질문·의견」으로 알려 주세요. 많이 찾는 도구부터 만들어요."), "아래 「내 상황에 맞게 다시 만들기」 프롬프트로 비슷한 도구에서 시작해 내 AI에게 원하는 도구를 만들어 달라고 해 보세요.", 2);
  h = sw(h, "강사 표기", g(" 한국경영교육연구소 AI ACADEMY(외부강사 김지백)."), " AIMaster AI Class.");
  h = sw(h, "자료실 링크", g('<p><a href="/library/">← 바로 쓰는 자료실</a></p>'), `<p><a href="${CLASS_HOME}">← AI Class 보기</a></p>`);
  h = sw(h, "첫 주석", /^(<!doctype html>\n)/i, (m, a) => `${a}<!-- © BUYLIFE (buylife.xyz). AIMaster AI Class 「${NAME}」 목록 화면. 원본 변환: scripts/port-original.mjs -->\n`);
  out.index = common(h, sw);
}
// 도구 화면 105개
for (const t of TOOLS) {
  const sw = makeSwap(t);
  let h = read(`tools/${t}/index.html`);
  h = sw(h, "대표 주소", /<link rel="canonical"[^>]*>/g, `<link rel="canonical" href="${SELF}/${t}" />`);
  h = sw(h, "위치 줄", /[ \t]*<nav class="tl-crumb"[\s\S]*?<\/nav>/g, `${TOP_CSS}\n${topNav(false)}`);
  h = sw(h, "첫 주석", /^(<!doctype html>\n)/i, (m, a) => `${a}<!-- © BUYLIFE (buylife.xyz). AIMaster AI Class 「${NAME}」 /${t} 화면. 원본 변환: scripts/port-original.mjs -->\n`);
  out[t] = common(h, sw);
}

// 공용 스크립트: 목록 카드 링크 주소, 저장 이름을 회원별로(회원 id가 없으면 저장·불러오기 안 함). 원본 이름 'ndt:<도구>:v1' 저장값은 읽지도 지우지도 않는다.
let runtimeJs;
{
  const sw = makeSwap("runtime.js");
  let s = read(`tools/${RUNTIME_JS}`);
  s = sw(s, "순위 주석", /\n   데이터: 서버가 6시간마다 쓰는 공개 문서 nondev_public[^\n]*/g, "\n   데이터: 이 앱에서는 순위 띠를 빼서 쓰지 않는다(원본 서버 데이터).");
  s = sw(s, "런타임 주석", g("/* 업무 도구 주문 사전 — 공통 런타임"), `/* ${NAME} — 공통 런타임`);
  s = sw(s, "옛 주소 이동", g("location.replace('/tools/' + h + '/');"), "location.replace('/' + h);");
  s = sw(s, "카드 링크", g(`'<a href="/tools/' + esc(it.id) + '/">'`), `'<a href="/' + esc(it.id) + '">'`);
  s = sw(
    s,
    "저장 이름",
    g("var k = 'ndt:' + id + ':v1';"),
    "var k = (typeof window.__BL_UID === 'string' && /^[0-9a-f-]{36}$/.test(window.__BL_UID)) ? 'ndt_u:' + window.__BL_UID + ':' + id : null; // 회원별 저장",
  );
  s = sw(s, "불러오기", g("get: function(def){ try { var v = localStorage.getItem(k);"), "get: function(def){ try { if (!k) return def; var v = localStorage.getItem(k);");
  s = sw(s, "저장하기", g("set: function(v){ try { localStorage.setItem(k,"), "set: function(v){ try { if (!k) return false; localStorage.setItem(k,");
  s = sw(s, "지우기", g("clear: function(){ try { localStorage.removeItem(k);"), "clear: function(){ try { if (k) localStorage.removeItem(k);");
  runtimeJs = `/* © BUYLIFE (buylife.xyz) AIMaster AI Class 「${NAME}」 공용 스크립트. 원본 변환: scripts/port-original.mjs */\n` + s;
}

// 남은 원본 흔적 점검(하나라도 있으면 멈춤)
const BAD = /nondev|aiacademy|firestore|firebase|AI ACADEMY|한국경영교육연구소|김지백|모두의 AI|workai|홍길동|gtag|googletagmanager|\/story["'/]|\/library\/|\/s2\/|NDLIB|NDFB|NDSTORY|NDHOST|property="og:|twitter:|"\/tools\/|'\/tools\/|주문 사전|업무 도구 주문서|로그인 없이 무료|로그인 없이 이 페이지|가입 없이|질문·의견/g;
const appsDir = join(TD, "apps");
const appFiles = readdirSync(appsDir);
// 스타일·도구별 파일: 주석의 옛 사전 이름, 예시 사람 이름(홍길동 → BUYLIFE)만 바꾼다
const asset = (t) =>
  t.replace(/^\uFEFF/, "")
    .split("업무 도구 주문 사전").join(NAME)
    .split("모션 주문 사전 배너").join("모션 사전 배너")
    .split("바로 쓰는 자료실(/library/)").join("바로 쓰는 자료실")
    .split("홍길동").join("BUYLIFE");
const assets = { [RUNTIME_CSS]: asset(read(`tools/${RUNTIME_CSS}`)), [PORTAL_CSS]: asset(read(PORTAL_CSS)) };
for (const f of appFiles) assets[`apps/${f}`] = asset(readFileSync(join(appsDir, f), "utf8"));
const checks = { ...out, [RUNTIME_JS]: runtimeJs, ...assets };
for (const [k, v] of Object.entries(checks)) {
  const left = [...v.matchAll(BAD)].map((m) => m[0]);
  if (left.length) {
    console.error(`[멈춤] ${k}에 원본 흔적이 남았습니다:`, [...new Set(left)]);
    process.exit(3);
  }
}

// 쓰기
mkdirSync(join(root, "content"), { recursive: true });
for (const [k, v] of Object.entries(out)) writeFileSync(join(root, "content", `${k}.html`), v);
writeFileSync(
  join(root, "lib", "pages.ts"),
  `// © BUYLIFE (buylife.xyz). ${NAME}의 화면 목록(scripts/port-original.mjs 가 만듦). 주소 /<이름> 은 content/<이름>.html 을 내보낸다(목록 밖 주소는 404).\nexport const PAGES = new Set([\n${TOOLS.map((t) => `  "${t}",`).join("\n")}\n]);\n`,
);
const T = join(root, "public", "t");
mkdirSync(join(T, "apps"), { recursive: true });
mkdirSync(join(T, "previews"), { recursive: true });
writeFileSync(join(T, RUNTIME_JS), runtimeJs);
for (const [k, v] of Object.entries(assets)) writeFileSync(join(T, k), v);
for (const f of readdirSync(join(TD, "previews"))) copyFileSync(join(TD, "previews", f), join(T, "previews", f));
console.log(`완료: 화면 ${Object.keys(out).length}개(목록 1 + 도구 ${TOOLS.length}), 공용 3개, 도구별 파일 ${appFiles.length}개, 미리보기 그림 복사`);
