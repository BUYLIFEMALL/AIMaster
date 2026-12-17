// © BUYLIFE (buylife.xyz). 주인님이 만든 원본 「편집 효과 사전」(/edit/)과 「저거, 뭐라고 시키지?」(/follow/) 공개판을
// 이 프로그램(AIMaster AI Class 영상효과 사전) 화면으로 옮기는 변환 스크립트.
// 사용: node scripts/port-original.mjs <원본 edit 폴더> <원본 follow 폴더>
//   edit 폴더: index.html · edit.js · compose-edit.js · rank-view.js · live/ · fonts/ · media/ · ../motion/rank-view.js
//   follow 폴더: index.html · demo/ · media/ · vendor/
// 결과: content/app.html · content/follow.html (로그인 뒤 내보낼 화면), public/ (스크립트·글꼴·데모·three.js)
// 견본 미디어(public/media, public/follow/media)는 사람 없는 AIMaster 애니메이션 견본을 따로 넣으므로 이 스크립트가 복사하지 않는다.
// 원본 스크립트는 실행하지 않고 글자로만 바꾼다. 바꿀 곳의 개수가 맞지 않으면 멈춘다(원본이 바뀌었는지 확인 필요).
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, readdirSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [editDir, followDir] = process.argv.slice(2);
if (!editDir || !followDir) {
  console.error("사용: node scripts/port-original.mjs <원본 edit 폴더> <원본 follow 폴더>");
  process.exit(1);
}

const SELF = "https://class-video-effects.buylife.xyz/";
const EDITOR = "https://class-video-order.buylife.xyz"; // 영상편집 사전(주문 도구) — 코드는 건드리지 않고 주소로만 보낸다
const CLASS = "https://www.buylife.xyz/class";
const g = (s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");

/** 정확히 count 번 바뀌어야 하는 치환. 다르면 멈춘다. */
function makeSwap(label0) {
  return (doc, label, pattern, replacement, count = 1) => {
    let n = 0;
    const out = doc.replace(pattern, (...m) => {
      n++;
      return typeof replacement === "function" ? replacement(...m) : replacement;
    });
    if (n !== count) {
      console.error(`[멈춤] ${label0} · ${label}: ${count}번 바뀌어야 하는데 ${n}번`);
      process.exit(2);
    }
    return out;
  };
}

/** 두 화면이 함께 쓰는 바꾸기: 원본 주소 이동·검색 정보·상단 줄·의견함·사연 보내기·위젯 */
function common(doc, swap, { title, ogCount, ldCount, selfPath, verLabel }) {
  doc = swap(doc, "원본 주소 이동", /<!--NDHOST:START-->[\s\S]*?<!--NDHOST:END-->/g, "");
  // 원본 Firestore 의견함·방문 기록·GA, 강의 신청 설문으로 가는 「사연 보내기」 — 원본 DB로 아무것도 보내지 않는다
  doc = swap(doc, "의견함·방문 기록·GA", /<!--NDFB:START-->[\s\S]*?<!--NDFB:END-->\n?/g, "");
  doc = swap(doc, "사연 보내기", /<!--NDSTORY:START-->[\s\S]*?<!--NDSTORY:END-->\n?/g, "");
  doc = swap(doc, "상단 줄 스타일", /<!--NDLIB-H:START-->[\s\S]*?<!--NDLIB-H:END-->/g, `<style>
.bl-top{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;max-width:1100px;margin:0 auto;padding:12px 16px 0;font:600 13px/1.5 "Pretendard","Pretendard Variable",-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#5B6470;position:relative;z-index:2;word-break:keep-all}
.bl-top a{color:#2B5FB8;text-decoration:none;font-weight:800}.bl-top a:hover{text-decoration:underline}
.bl-top .bl-ver{font-size:11.5px;color:#8A93A0;font-weight:700}.bl-top .bl-sp{flex:1}
.bl-top .bl-me{font-size:12.5px;color:#5B6470}.bl-top form{display:inline;margin:0}
.bl-top button{font:inherit;font-size:12.5px;font-weight:800;color:#5B6470;background:#F1F3F6;border:1px solid #DDE1E7;border-radius:8px;padding:3px 10px;cursor:pointer}
@media (max-width:560px){.bl-top .bl-me{display:none}}
</style>`);
  doc = swap(doc, "상단 줄", /<!--NDLIB-B:START-->[\s\S]*?<!--NDLIB-B:END-->/g, `<nav class="bl-top" aria-label="AIMaster 메뉴"><a href="${CLASS}">← AI Class 보기</a><a href="https://www.buylife.xyz/programs">← 다른 프로그램 보기</a><span class="bl-ver">${verLabel} {{version}}</span><span class="bl-sp"></span><span class="bl-me">{{email}}</span><form method="post" action="/logout"><button type="submit">로그아웃</button></form></nav>`);
  doc = swap(doc, "검색 허용", g('<meta name="robots" content="index,follow" />'), '<meta name="robots" content="noindex,nofollow" />');
  doc = swap(doc, "대표 주소", /<link rel="canonical"[^>]*>\n?/g, `<link rel="canonical" href="${SELF}${selfPath}" />\n`);
  doc = swap(doc, "공유 정보", /<meta (property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n?/g, "", ogCount);
  doc = swap(doc, "구조화 정보", /<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, "", ldCount);
  doc = swap(doc, "제목", /<title>[^<]*<\/title>/g, `<title>${title} | AIMaster AI Class</title>`);
  doc = swap(doc, "위젯", /<\/body>/g, `<script src="https://www.buylife.xyz/storage-widget.js" defer></script>\n</body>`);
  return doc;
}

/** 원본 흔적 점검: 원본 사이트·원본 DB·설문 주소가 하나도 남으면 안 된다 */
function assertClean(label, doc) {
  const left = [...doc.matchAll(/nondev-thinking|firestore\.googleapis|aiacademy-36b79|kobec-apply|aiacademykim|googletagmanager|gtag\(|href="\/story"/g)].map((m) => m[0]);
  if (left.length) {
    console.error(`[멈춤] ${label}: 원본 흔적이 남았습니다`, [...new Set(left)]);
    process.exit(3);
  }
}

// ───────────────────────── 1. 영상효과 사전(/edit/ → /) ─────────────────────────
let html = readFileSync(join(editDir, "index.html"), "utf8").replace(/^﻿/, "");
const sw = makeSwap("영상효과 사전");
html = common(html, sw, { title: "영상효과 사전 — 편집 용어 196개, 견본으로 보고 AI에게 주문하기", ogCount: 9, ldCount: 1, selfPath: "", verLabel: "영상효과 사전" });
// 많이 쓰는 순위: 원본 Firestore 주소를 빼면 edit.js 가 「빌드 때 새긴 순위 글자」를 그대로 보여 준다(원본 동작 그대로)
html = sw(html, "순위 원본 주소", / data-src="https:\/\/firestore\.googleapis\.com\/[^"]*"/g, "");
// 원본 안의 다른 사전 링크: 모션 사전 → 영상편집 사전 효과 사전, 주문서 → 영상편집 사전, 따라 만들기 → 앱 안 /follow, 홈 → AI Class
html = sw(html, "모션 사전 효과 링크", /href="\/motion\/#([A-Z])(\d+)"/g, (_m, c, n) => `href="${EDITOR}/effects?effect=${c === "F" ? "frames" : "motion"}%3A${c}${n}" target="_blank" rel="noopener"`, 43);
html = sw(html, "모션 사전 처음", /href="\/motion\/(#start)?"/g, `href="${EDITOR}/effects" target="_blank" rel="noopener"`, 4);
html = sw(html, "주문서 링크", g('href="/insert/"'), `href="${EDITOR}/" target="_blank" rel="noopener"`, 4);
html = sw(html, "따라 만들기 링크", g('href="/follow/"'), 'href="/follow"');
html = sw(html, "홈 링크", g('href="/"'), `href="${CLASS}"`, 1);
// E30 QR 카드 예시 주소(원본 주소 → 이 프로그램 주소)
html = sw(html, "QR 예시 주소", g("https://edu.aiacademykim.co.kr/edit/"), SELF, 3);
// 카드마다: 배운 용어를 영상편집 사전 주문서로 바로 넘기는 단추(중복 대신 연결 — 영상편집 사전 코드는 그대로)
html = sw(
  html,
  "내 영상에 넣기 단추",
  /(<button type="button" class="btn copy-btn" id="btn-copy-ed-([A-G]\d+)" data-nd-kind="edit:\2">📋 복사<\/button>)/g,
  (_m, btn, code) => `${btn}\n<a class="btn" href="${EDITOR}/effects?effect=edit%3A${code}" target="_blank" rel="noopener" title="영상편집 사전에서 내 영상의 시간표에 이 효과를 넣어요">🎬 내 영상에 넣기</a>`,
  196,
);
// 내 내용 넣기 저장을 로그인 회원별로 나눈다(영상편집 사전 R3과 같은 이유: 같은 브라우저에서 계정을 바꾸면 이전 계정 내용이 보임)
html = sw(html, "회원 id 전달", /(<script type="module" src="\.\/edit\.js")/g, (m) => `<script>window.__BL_UID = {{uid_json}};</script>\n${m}`); // sw는 함수로 바꾸므로 $1을 쓰지 않는다(12-17 「$1」 글자 그대로 들어간 사고)
// R4(12-17 R3 재검수): A06은 원래 촬영(얼굴·1.55배)과 지금 견본(동그란 시계·2.4배)을 나눠 적는다
html = sw(html, "A06 후 설명 기준", g("<figcaption><b>후</b> — 2.0초에 피렌체의 얼굴이"), "<figcaption><b>후</b> — (원래 촬영 기준) 2.0초에 피렌체의 얼굴이");
html = sw(
  html,
  "A06 정직 표시",
  g("컷 순간 얼굴 크기를 맞추려고 시에나 장면을 1.55배로 확대해 두었다가, 1초에 걸쳐 원래 크기로 되돌렸어요."),
  "원래 촬영 기준: 컷 순간 얼굴 크기를 맞추려고 시에나 장면을 1.55배로 확대해 두었다가, 1초에 걸쳐 원래 크기로 되돌렸어요. 지금 견본: 얼굴 대신 같은 «동그란 시계» 소품을 맞추려고 다음 장면을 2.4배로 확대해 두었다가, 0.4초 뒤 1초에 걸쳐 원래 크기로 되돌려요(사람·목소리 없음).",
);
// R2(12-17 독립 검수): 견본은 사람·목소리 없이 다시 만들었으므로 «후» 설명마다 견본이 무엇인지 밝힌다
const NOTE_V = "이 견본: 사람·목소리 없이 비슷한 사진·그림으로 다시 만들었어요(소리 없음). 효과가 들어가는 시점은 설명과 같고, 설명 속 장소·말·표정은 원래 촬영 기준이에요.";
const NOTE_G = "이 견본: 목소리 없이 합성한 효과음으로 다시 만들었어요. 효과의 종류만 들려주며, 설명 속 시각·dB 같은 숫자와 말·목소리는 원래 촬영 기준이라 견본과 다를 수 있어요.";
// R3(12-17 재검수): 카드마다 견본이 실제로 재현한 범위를 밝힌다 — scripts/sample-notes.json(FULL=설명대로 재현)
const SAMPLE_NOTES = JSON.parse(readFileSync(join(root, "scripts", "sample-notes.json"), "utf8"));
const noteOf = (code) => {
  const n = SAMPLE_NOTES[code];
  if (!n) { console.error(`[멈춤] 견본 표시 없음: ${code}`); process.exit(2); }
  return n === "FULL" ? NOTE_V : n;
};
let notes = 0;
html = sw(
  html,
  "카드 단위",
  /<article class="ecard" id="(([A-G])\d\d)"[\s\S]*?<\/article>/g,
  (card, code, cat) =>
    card.replace(/(<figure class="vf" data-role="after">[\s\S]*?<figcaption>[\s\S]*?)(<\/figcaption>)/g, (_m, head, end) => {
      notes++;
      return `${head}<span class="smp-note" style="display:block;margin-top:4px;font-size:12px;color:#64748b">ℹ️ ${cat === "G" ? NOTE_G : noteOf(code)}</span>${end}`;
    }),
  196,
);
if (notes !== 142) { // data-role="after" 143곳 중 1곳은 CSS 글자
  console.error(`[멈춤] 견본 표시: 142곳이어야 하는데 ${notes}곳`);
  process.exit(2);
}
// R5(12-17 카드별 재현): 공용 「전」 영상으로는 효과가 보이지 않는 두 카드는 전용 「전」을 쓴다
//   C23 좌우 반전 — 그림 인물이 좌우 대칭이라 반전이 안 보임 → 운하 장면 / A26 자동 리프레임 — 원본이 움직이지 않음 → 좌우로 움직이는 인물
html = sw(html, "C23 전 영상", g('data-poster="media/TFD_before_20261010.jpg" data-src="media/TFD_before_20261010.mp4" aria-label="좌우 반전 — 전'), 'data-poster="media/C23_before_20261217.jpg" data-src="media/C23_before_20261217.mp4" aria-label="좌우 반전 — 전');
html = sw(html, "A26 전 영상", g('data-poster="media/src_A_tf12_20261010.jpg" data-src="media/src_A_tf12_20261010.mp4" aria-label="자동 리프레임(얼굴 따라 자르기) — 전'), 'data-poster="media/A26_before_20261217.jpg" data-src="media/A26_before_20261217.mp4" aria-label="자동 리프레임(얼굴 따라 자르기) — 전');
// R2: 영상을 불러오지 못하면 그 칸에 안내·«다시 시도»(public/media-fallback.js)
html = sw(html, "실패 안내 스크립트", g("</head>"), '<script src="./media-fallback.js"></script>\n</head>');
assertClean("영상효과 사전", html);

// edit.js: 원본 저장 이름 'nd_edit_v1'은 읽지도 지우지도 않는다(소유자를 알 수 없음 → 보존만). 회원 id가 없으면 저장하지 않는다.
let js = readFileSync(join(editDir, "edit.js"), "utf8");
const swj = makeSwap("edit.js");
js = swj(js, "회원별 저장 이름", g("const LS_KEY = 'nd_edit_v1';"), "const LS_KEY = (typeof window.__BL_UID === 'string' && /^[0-9a-f-]{36}$/.test(window.__BL_UID)) ? 'nd_edit_u:' + window.__BL_UID : null;   // 회원별 저장");
js = swj(js, "저장 읽기", g("const o = JSON.parse(localStorage.getItem(LS_KEY) || 'null');\n  if (o && typeof o === 'object' && o.f"), "const o = LS_KEY ? JSON.parse(localStorage.getItem(LS_KEY) || 'null') : null;\n  if (o && typeof o === 'object' && o.f");
js = swj(js, "저장 쓰기", g("try { localStorage.setItem(LS_KEY, JSON.stringify(S)); }"), "try { if (LS_KEY) localStorage.setItem(LS_KEY, JSON.stringify(S)); }");
assertClean("edit.js", js);

// ───────────────────────── 2. 따라 만들기(/follow/ → /follow) ─────────────────────────
let fol = readFileSync(join(followDir, "index.html"), "utf8").replace(/^﻿/, "");
const swf = makeSwap("따라 만들기");
fol = common(fol, swf, { title: "저거, 뭐라고 시키지? — 영상효과 사전 따라 만들기", ogCount: 9, ldCount: 1, selfPath: "follow", verLabel: "영상효과 사전 · 따라 만들기" });
fol = swf(fol, "사전 링크", g('href="/edit/"'), 'href="/"');
fol = swf(fol, "다섯 겹 견본 표시", g("같은 말 한마디를 다섯 번 되풀이하며 효과를 한 겹씩 얹습니다."), "같은 말 한마디를 다섯 번 되풀이하며 효과를 한 겹씩 얹습니다. (이 견본은 사람·목소리 없이 그림과 합성음으로 다시 만들었어요.)");
fol = swf(fol, "실패 안내 스크립트", g("</head>"), '<script src="/media-fallback.js"></script>\n</head>');
// 잠금 칸 → 새로 쓴 프롬프트 3개 (2026-12-17 주인님 「너가 프로그램의 내용,흐름,로직을 파악해서 너가 만들어서 넣어」)
//   원본 프롬프트는 잠금 단어로 암호화돼 있어 옮기지 않는다(암호문도 싣지 않음). 세 견본·다섯 단계를 보고 새로 쓴 글: scripts/follow-prompts.html
const PROMPTS = readFileSync(join(root, "scripts", "follow-prompts.html"), "utf8");
fol = swf(fol, "프롬프트 바로가기", g('<a class="go" href="#lock">🔒 프롬프트 3개 열기</a>'), '<a class="go" href="#prompts">📋 프롬프트 3개</a>');
fol = swf(fol, "잠금 칸 → 프롬프트 3개", /<!-- 6\. 잠금 칸[\s\S]*?<script type="application\/json" id="fl-vault">[\s\S]*?<\/script>/g, () => `<!-- 6·7. 프롬프트 3개 — 잠금 없이 바로 보임(영상효과 사전이 새로 씀) -->\n  <div id="open">\n${PROMPTS}  </div>`);
fol = swf(fol, "빈칸 잇기 바로 켜기", g("if (!vaultEl) { if (btn) btn.disabled = true; if (inp) inp.disabled = true; }"), "if (!vaultEl) { if (open && !open.hidden) { try { initFill(open); } catch (e) { /* 빈칸 잇기가 안 돼도 프롬프트는 그대로 복사됨 */ } } }");
assertClean("따라 만들기", fol);

mkdirSync(join(root, "content"), { recursive: true });
writeFileSync(join(root, "content", "app.html"), html);
writeFileSync(join(root, "content", "follow.html"), fol);

// ───────────────────────── 3. 자원 복사(스크립트·글꼴·데모·three.js) ─────────────────────────
const pub = join(root, "public");
const copy = (from, to) => {
  if (!existsSync(from)) {
    console.error("[멈춤] 없는 자원:", from);
    process.exit(4);
  }
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true });
};
writeFileSync(join(pub, "edit.js"), js);
for (const f of ["compose-edit.js", "rank-view.js", "live", "fonts"]) copy(join(editDir, f), join(pub, f));
copy(join(editDir, "..", "motion", "rank-view.js"), join(pub, "motion", "rank-view.js"));
copy(join(editDir, "pretendard.woff2"), join(pub, "fonts", "PretendardVariable.woff2"));
for (const f of ["demo", "vendor"]) copy(join(followDir, f), join(pub, "follow", f));
// E30 QR 미리보기: 원본 주소로 만든 진짜 QR을 이 프로그램 주소의 QR(같은 33칸·M 단계, scripts/qr-path.txt — python qrcode로 생성)로 바꾼다
{
  const p = join(pub, "live", "prev-E.js");
  const qr = readFileSync(join(root, "scripts", "qr-path.txt"), "utf8").trim();
  const swq = makeSwap("prev-E.js");
  let d = readFileSync(p, "utf8");
  d = swq(d, "QR 주석", g("'https://nondev-thinking.web.app/edit/' 를"), `'${SELF}' 를`);
  d = swq(d, "QR 그림", /const QR_PATH = '[^']*';/g, `const QR_PATH = '${qr}';`);
  d = swq(d, "QR 주소 글자", g("'nondev-thinking.web.app/edit/')"), "'class-video-effects.buylife.xyz')");
  assertClean("prev-E.js", d);
  writeFileSync(p, d);
}

for (const f of ["demo/p1.html", "demo/p2.html"]) {
  const p = join(pub, "follow", f);
  let d = readFileSync(p, "utf8");
  d = makeSwap(f)(d, "원본 주소 이동", /<!--NDHOST:START-->[\s\S]*?<!--NDHOST:END-->/g, "");
  assertClean(f, d);
  writeFileSync(p, d);
}

// ───────────────────────── 4. 원본 회사·사람 표시 → BUYLIFE·AIMaster (2026-12-17 주인님 지시, 규칙: scripts/rebrand-map.mjs) ─────────────────────────
{
  const { MAP } = await import(new URL("./rebrand-map.mjs", import.meta.url));
  const targets = [join(root, "content", "app.html"), join(root, "content", "follow.html")];
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) { if (!/^(media|fonts|vendor)$/.test(e.name)) walk(p); } else if (/\.(html|js|css|json)$/i.test(e.name) && !/^(media-fallback\.js)$/.test(e.name)) targets.push(p); } };
  walk(pub);
  let total = 0;
  for (const p of targets) {
    let s = readFileSync(p, "utf8"), n = 0;
    for (const [a, b] of MAP) { const c = s.split(a).length - 1; if (c) { s = s.split(a).join(b); n += c; } }
    if (n) { writeFileSync(p, s); total += n; console.log(`  표시 교체 ${relative(root, p)} ${n}곳`); }
  }
  console.log(`표시 교체 합계 ${total}곳`);
}

// ───────────────────────── 5. AI에게 하는 «주문» → «요청·프롬프트» (2026-12-17 주인님 지시, 쇼핑 주문 용어는 그대로, 규칙: scripts/term-map.json) ─────────────────────────
{
  const pairs = JSON.parse(readFileSync(join(root, "scripts", "term-map.json"), "utf8"));
  const byFile = new Map();
  for (const [f, a, b] of pairs) { if (!byFile.has(f)) byFile.set(f, []); byFile.get(f).push([a, b]); }
  let total = 0;
  for (const [f, list] of byFile) {
    const p = join(root, f);
    let s = readFileSync(p, "utf8");
    for (const [a, b] of list) {
      const c = s.split(a).length - 1;
      if (c !== 1) { console.error(`[멈춤] 용어 교체 ${f}: «${a}»가 ${c}곳 (1곳이어야 함)`); process.exit(6); }
      s = s.replace(a, () => b);
    }
    writeFileSync(p, s); total += list.length;
  }
  console.log(`용어 교체 합계 ${total}곳`);
}

console.log(`완료: content/app.html ${Buffer.byteLength(html)}바이트, content/follow.html ${Buffer.byteLength(fol)}바이트, 자원 복사 끝`);
