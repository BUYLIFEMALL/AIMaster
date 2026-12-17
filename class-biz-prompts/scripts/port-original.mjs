// © BUYLIFE (buylife.xyz). 주인님이 만든 원본 「업종별 자동화 사전」(edu.aiacademykim.co.kr/biz/) 공개판을
// 이 프로그램(AIMaster AI Class 바이브코딩 업종별 프롬프트) 화면으로 옮기는 변환 스크립트(2026-12-17 주인님 지시 「자세히 분석한 후 AI Class 쪽에 백업 복원」).
// 사용: node scripts/port-original.mjs <원본 사이트 수집 폴더>  (그 안에 biz/ · fonts/ · library/thumbs/)
// 결과: content/app.html · booking.html · ledger.html(로그인 뒤 내보낼 화면), public/(샘플 화면·그림·프롬프트·글꼴·메뉴 동작)
// 원본 스크립트는 실행하지 않고 글자로만 바꾼다. 바꿀 곳의 개수가 맞지 않으면 멈춘다(원본이 바뀌었는지 확인 필요).
// 뼈대는 영상효과 사전(class-video-effects/scripts/port-original.mjs)의 공용 정리 방식을 따른다.
import { readFileSync, writeFileSync, mkdirSync, cpSync, readdirSync, rmSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { MAP } from "./rebrand-map.mjs";
import { applyShell, SHELL_JS } from "./aim-shell.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [srcRoot] = process.argv.slice(2);
if (!srcRoot) { console.error("사용: node scripts/port-original.mjs <원본 사이트 수집 폴더>"); process.exit(1); }
const SRC = join(srcRoot, "biz");
const SELF = "https://class-biz-prompts.buylife.xyz";
const g = (s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");

/** 정확히 count 번 바뀌어야 하는 치환. 다르면 멈춘다. */
function makeSwap(label0) {
  return (doc, label, pattern, replacement, count = 1) => {
    let n = 0;
    const out = doc.replace(pattern, (...m) => { n++; return typeof replacement === "function" ? replacement(...m) : replacement; });
    if (n !== count && !(count === 0 && n === 0)) { console.error(`[멈춤] ${label0} · ${label}: ${count}번 바뀌어야 하는데 ${n}번`); if (!process.env.PORT_COUNT) process.exit(2); }
    return out;
  };
}
/** 개수가 정해지지 않은 바꾸기(상호·용어): 몇 번 바뀌었는지 센다 */
function countSwap(doc, from, to) { let n = 0; const out = doc.replace(g(from), () => { n++; return to; }); return [out, n]; }

/** 원본 상호 → BUYLIFE·AIMaster, 용어(지시서·주문서 → 프롬프트), 가입 안내 */
function texts(doc) {
  let total = 0, n;
  for (const [from, to] of MAP) { [doc, n] = countSwap(doc, from, to); total += n; }
  let terms = 0;
  for (const [from, to] of [["지시서", "프롬프트"], ["주문서", "프롬프트"]]) { [doc, n] = countSwap(doc, from, to); terms += n; }
  return { doc, brand: total, terms };
}

/** 원본 흔적 점검: 원본 사이트·원본 DB·설문 주소가 하나도 남으면 안 된다 */
function assertClean(label, doc) {
  const left = [...doc.matchAll(/nondev-thinking|firestore\.googleapis|aiacademy-36b79|kobec-apply|aiacademykim|googletagmanager|gtag\(|href="\/story"|modu-api|\/biz\/|\/library\//g)].map((m) => m[0]);
  if (left.length) { console.error(`[멈춤] ${label}: 원본 흔적이 남았습니다`, [...new Set(left)]); process.exit(3); }
}

const PAGE = {
  app: { file: "index.html", title: "바이브코딩 업종별 프롬프트 — 가게 스타일별 첫 화면 프롬프트", self: "/", ld: 1, rel: 0, biz: 3, lib: 2 },
  booking: { file: "booking/index.html", title: "예약·접수 — 여섯 스타일 샘플과 프롬프트 | 바이브코딩 업종별 프롬프트", self: "/booking", ld: 1, rel: 29, biz: 4, lib: 0 },
  ledger: { file: "ledger/index.html", title: "운영 대장(사장님 수첩) — 세 유형·여섯 스타일 샘플과 프롬프트 | 바이브코딩 업종별 프롬프트", self: "/ledger", ld: 1, rel: 41, biz: 3, lib: 0 },
};

const report = [];
for (const [id, p] of Object.entries(PAGE)) {
  const sw = makeSwap(id);
  let doc = readFileSync(join(SRC, p.file), "utf8").replace(/^\uFEFF/, "");
  // 1. 원본 주소 이동·의견함·방문 기록·GA·사연 보내기(원본 DB로 아무것도 보내지 않는다)
  doc = sw(doc, "원본 주소 이동", /<!--NDHOST:START-->[\s\S]*?<!--NDHOST:END-->/g, "");
  doc = sw(doc, "의견함·방문 기록·GA", /<!--NDFB:START-->[\s\S]*?<!--NDFB:END-->\n?/g, "");
  doc = sw(doc, "사연 보내기", /<!--NDSTORY:START-->[\s\S]*?<!--NDSTORY:END-->\n?/g, "");
  if (id === "app") {
    // 원본 사이트 공용 상단 경로 줄(홈 › 업종별 자동화 사전) — 좌측 메뉴가 대신한다
    doc = sw(doc, "상단 경로 줄 스타일", /<!--NDLIB-H:START-->[\s\S]*?<!--NDLIB-H:END-->/g, "");
    doc = sw(doc, "상단 경로 줄", /<!--NDLIB-B:START-->[\s\S]*?<!--NDLIB-B:END-->/g, "");
  }
  // 2. 검색·공유 정보: 로그인 뒤 화면이라 검색 제외, 대표 주소는 이 프로그램
  doc = sw(doc, "검색 허용", g('<meta name="robots" content="index,follow" />'), '<meta name="robots" content="noindex,nofollow" />');
  doc = sw(doc, "대표 주소", /<link rel="canonical"[^>]*>\n?/g, `<link rel="canonical" href="${SELF}${p.self}" />\n`);
  doc = sw(doc, "공유 정보", /<meta (property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n?/g, "", 9);
  doc = sw(doc, "구조화 정보", /<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, "", p.ld);
  doc = sw(doc, "제목", /<title>[^<]*<\/title>/g, `<title>${p.title} | AIMaster AI Class</title>`);
  // 3. 주소: 원본 /biz/… → 이 프로그램 주소, 샘플·그림·프롬프트 상대 주소 → 절대 주소(/booking 처럼 끝 / 없이 열리므로)
  doc = sw(doc, "묶음 주소", /\/biz\/(booking\/|ledger\/)?/g, (_m, sub) => (sub ? `/${sub.slice(0, -1)}` : "/"), p.biz);
  doc = sw(doc, "썸네일 주소", /\/library\/thumbs\//g, "/thumbs/", p.lib);
  if (p.rel) {
    // 원본 밖 외부 도구(모두 API)로 보내는 안내 → 내 AI에게 직접 만들게 하는 안내
    doc = sw(doc, "외부 프롬프트 도구 안내", /<a href="https:\/\/modu-api\.web\.app\/[^"]*"[^>]*>[^<]*<\/a>에[^<]*/g, "내 AI에게 우리 가게가 일을 받는 방식을 글로 설명하고, 위 프롬프트 하나를 본보기로 붙여 새로 만들어 달라고 하세요.");
  }
  if (p.rel) doc = sw(doc, "샘플·그림·프롬프트 주소", /(["'(])(demo|img|prompts)\//g, (_m, q, d) => `${q}/${id}/${d}/`, p.rel);
  doc = sw(doc, "가입 안내", g("가입 없이 무료입니다"), "AIMaster 회원이면 무료입니다");
  // 4. 상호·용어
  const t = texts(doc); doc = t.doc;
  // 5. 저장공간 위젯, AI Class 1안 좌측 메뉴
  doc = sw(doc, "위젯", /<\/body>/g, `<script src="https://www.buylife.xyz/storage-widget.js" defer></script>\n</body>`);
  doc = applyShell(doc, makeSwap(`좌측 메뉴(${id})`), { page: id });
  assertClean(id, doc);
  writeFileSync(join(root, "content", `${id}.html`), doc);
  report.push(`${id}: 상호 ${t.brand}곳 · 용어 ${t.terms}곳 · ${Buffer.byteLength(doc)}바이트`);
}

// 6. 샘플 화면·그림·프롬프트·글꼴·썸네일
const pub = join(root, "public");
for (const d of ["booking", "ledger", "fonts", "thumbs"]) if (existsSync(join(pub, d))) rmSync(join(pub, d), { recursive: true });
let demos = 0, txts = 0;
for (const bundle of ["booking", "ledger"]) {
  cpSync(join(SRC, bundle, "img"), join(pub, bundle, "img"), { recursive: true });
  mkdirSync(join(pub, bundle, "demo"), { recursive: true });
  for (const f of readdirSync(join(SRC, bundle, "demo"))) {
    let d = readFileSync(join(SRC, bundle, "demo", f), "utf8");
    if (f.endsWith(".html")) {
      const sw = makeSwap(`${bundle}/demo/${f}`);
      // 원본 호스트가 아니면 원본 사이트로 보내는 스크립트 — 지운다
      d = sw(d, "원본 주소 이동", /<script>\(function\(l\)\{if\(\/\^nondev-thinking[^<]*<\/script>/g, "");
      d = d.replace(/href="\.\.\/(#[^"]*)?"/g, (_m, h) => `href="/${bundle}${h ?? ""}"`);
      d = texts(d).doc;
      assertClean(`${bundle}/demo/${f}`, d);
      demos++;
    }
    writeFileSync(join(pub, bundle, "demo", f), d);
  }
  mkdirSync(join(pub, bundle, "prompts"), { recursive: true });
  for (const f of readdirSync(join(SRC, bundle, "prompts"))) {
    const d = texts(readFileSync(join(SRC, bundle, "prompts", f), "utf8")).doc;
    assertClean(`${bundle}/prompts/${f}`, d);
    writeFileSync(join(pub, bundle, "prompts", f), d); txts++;
  }
}
cpSync(join(srcRoot, "fonts"), join(pub, "fonts"), { recursive: true });
cpSync(join(srcRoot, "library", "thumbs"), join(pub, "thumbs"), { recursive: true });
if (demos !== 13 || txts !== 24) { console.error(`[멈춤] 샘플 13·프롬프트 24여야 하는데 ${demos}·${txts}`); process.exit(2); }
writeFileSync(join(pub, "aim-shell.js"), SHELL_JS);
console.log(report.join("\n"));
console.log(`완료: 샘플 화면 ${demos}개, 프롬프트 ${txts}개, 그림·글꼴·썸네일 복사`);
