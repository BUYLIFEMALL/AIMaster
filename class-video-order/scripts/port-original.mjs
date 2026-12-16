// © BUYLIFE (buylife.xyz). 원본 「영상 편집 주문서」 공개판을 이 프로그램 화면으로 옮기는 변환 스크립트.
// 사용: node scripts/port-original.mjs <원본 insert.html> <원본 자원 폴더(insert-assets)> <원본 스크립트 폴더(insert-scrape)>
// 결과: content/app.html (로그인 뒤 내보낼 화면), public/ (데이터·틀 라이브러리·견본 미디어·폰트)
// 원본 스크립트는 실행하지 않고 글자로만 바꾼다. 바꿀 곳을 못 찾으면 멈춘다(원본이 바뀌었는지 확인 필요).
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// 내부 사전과 AIMaster 견본을 이전 원본으로 덮지 않도록 일괄 이식을 중지한다.
if (existsSync(join(root, "app", "effects", "route.ts"))) {
  console.error("필요한 변경만 검토한 뒤 내부 사전과 AIMaster 견본에 반영해 주세요.");
  process.exit(5);
}

const [srcHtml, assetDir, scriptDir] = process.argv.slice(2);
if (!srcHtml || !assetDir || !scriptDir) {
  console.error("사용: node scripts/port-original.mjs <insert.html> <insert-assets 폴더> <insert-scrape 폴더>");
  process.exit(1);
}

const ORIG = "https://edu.aiacademykim.co.kr";
const SELF = "https://class-video-order.buylife.xyz/";
let html = readFileSync(srcHtml, "utf8").replace(/^﻿/, "");

/** 정확히 count 번 바뀌어야 하는 치환. 다르면 멈춘다. */
function swap(label, pattern, replacement, count = 1) {
  let n = 0;
  html = html.replace(pattern, (...m) => {
    n++;
    return typeof replacement === "function" ? replacement(...m) : replacement;
  });
  if (n !== count) {
    console.error(`[멈춤] ${label}: ${count}번 바뀌어야 하는데 ${n}번`);
    process.exit(2);
  }
}
const g = (s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");

// 1. 원본 안내 주석·원본 주소로 돌려보내는 스크립트
swap("원본 주석", /<!-- 영상 편집 주문서\(공개판\)[^\n]*-->/g, "<!-- © BUYLIFE AIMaster AI Class — 영상 편집 주문서. 원본 공개판을 scripts/port-original.mjs 로 옮긴 화면 -->");
swap("원본 주소 이동", /<!--NDHOST:START-->[\s\S]*?<!--NDHOST:END-->/g, "");

// 2. 검색·공유 정보: 로그인 뒤 화면이므로 색인하지 않는다
swap("검색 허용", g('<meta name="robots" content="index,follow" />'), '<meta name="robots" content="noindex,nofollow" />');
swap("대표 주소", /<link rel="canonical"[^>]*>\n?/g, `<link rel="canonical" href="${SELF}" />\n`);
swap("공유 정보", /<meta (property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n?/g, "", 9);
swap("구조화 정보", /<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, "", 2);
swap("설명 문구", /(<meta name="description" content="[^"]*?)로그인 없이 무료, /g, (_m, a) => `${a}AIMaster 회원 무료, `);
swap("제목 문구", /<title>([^<]*)\| 무료<\/title>/g, (_m, a) => `<title>${a}| AIMaster AI Class</title>`);

// 3. 상단 경로 표시 → AIMaster 상단 줄(AI Class 복귀·다른 프로그램·버전·계정·로그아웃)
swap("상단 줄 스타일", /<!--NDLIB-H:START-->[\s\S]*?<!--NDLIB-H:END-->/g, `<style>
.bl-top{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;max-width:1100px;margin:0 auto;padding:12px 16px 0;font:600 13px/1.5 "Pretendard","Pretendard Variable",-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#5B6470;position:relative;z-index:2;word-break:keep-all}
.bl-top a{color:#2B5FB8;text-decoration:none;font-weight:800}.bl-top a:hover{text-decoration:underline}
.bl-top .bl-ver{font-size:11.5px;color:#8A93A0;font-weight:700}.bl-top .bl-sp{flex:1}
.bl-top .bl-me{font-size:12.5px;color:#5B6470}.bl-top form{display:inline;margin:0}
.bl-top button{font:inherit;font-size:12.5px;font-weight:800;color:#5B6470;background:#F1F3F6;border:1px solid #DDE1E7;border-radius:8px;padding:3px 10px;cursor:pointer}
@media (max-width:560px){.bl-top .bl-me{display:none}}
</style>`);
swap("상단 줄", /<!--NDLIB-B:START-->[\s\S]*?<!--NDLIB-B:END-->/g, `<nav class="bl-top" aria-label="AIMaster 메뉴"><a href="https://www.buylife.xyz/class">← AI Class 보기</a><a href="https://www.buylife.xyz/programs">← 다른 프로그램 보기</a><span class="bl-ver">영상 편집 주문서 {{version}}</span><span class="bl-sp"></span><span class="bl-me">{{email}}</span><form method="post" action="/logout"><button type="submit">로그아웃</button></form></nav>`);

// 4. 원본 설문(/story)으로 가는 「완성작 자랑하기」 제거
swap("자랑하기 단추", /\s*<a class="btn" href="\/story"[^>]*data-pub-only>[^<]*<\/a>/g, "");
swap("자랑하기 숨김 규칙", g(',#bar a.btn[href="/story"]'), "");
swap("자랑하기 안내", /\s*<p data-pub-only>🎉 다 만들었다면[\s\S]*?<\/p>/g, "");

// 5. 운영 방식에 맞춘 문구
swap("머리 문구", g("· 무료 · 로그인 없음 ·"), "· AIMaster 회원 무료 ·");
swap("요금 도움말", g("이 페이지는 로그인 없이 무료예요."), "AIMaster에 가입·로그인한 회원이면 무료로 쓸 수 있어요.");

// 6. 원본 사전(모션·편집 효과·설치 안내) 링크는 원본 공개 사전으로 새 탭에서 연다
swap("설치 안내 링크", g('<a href="/motion/#start">'), `<a href="${ORIG}/motion/#start" target="_blank" rel="noopener">`, 2);
swap("모션 사전 주소", g("const SITE_MOTION = PUB ? '/motion/'"), `const SITE_MOTION = PUB ? '${ORIG}/motion/'`);
swap("편집 사전 주소", g("const SITE_EDIT = PUB ? '/edit/'"), `const SITE_EDIT = PUB ? '${ORIG}/edit/'`);
swap(
  "자세히 링크",
  /const siteOf = \(it\) => \{[^\n]*\};/g,
  `const siteOf = (it) => { const u = String((it && it.site) || ''); return u.replace(/^https:\\/\\/nondev-thinking\\.web\\.app/, '${ORIG}').replace(/^\\//, '${ORIG}/'); };`,
);

// 7. 원본 Firebase 의견함·방문 기록, 사연 보내기 제거(원본 DB로 아무것도 보내지 않는다)
swap("의견함·방문 기록", /<!--NDFB:START-->[\s\S]*?<!--NDFB:END-->\n?/g, "");
swap("사연 보내기", /<!--NDSTORY:START-->[\s\S]*?<!--NDSTORY:END-->\n?/g, "");

// 7-1. 브라우저 자동 저장을 로그인 회원별로 나눈다(R3, Codex-classtest P1: 같은 브라우저에서 계정을 바꾸면 이전 계정 주문서가 보임).
//   - 서버(lib/render.ts)가 인증된 회원 id를 {{uid_json}} 자리에 넣는다.
//   - 새 저장 이름 = 'io1u:<회원 id>:' (원본 'io1:' 과 겹치지 않는 별도 이름). 회원 id가 없으면 저장·불러오기를 하지 않는다.
//   - 원본 이름('io1:<영상>|<크기>', 'io1:last')의 기존 저장값은 읽지도 지우지도 옮기지도 않는다(소유자를 알 수 없음 → 보존만).
//   - 'io1:tip1'·'io1:nxoff'(안내창을 다시 띄울지 기억하는 화면 설정, 회원 자료 아님)는 그대로 둔다.
swap("회원 id 전달", g('<script src="catalog.js"></script>'), `<script>window.__BL_UID = {{uid_json}};</script>\n<script src="catalog.js"></script>`);
swap("회원별 저장 이름", g("const STORE = 'io1:';"), "const STORE = (typeof window.__BL_UID === 'string' && /^[0-9a-f-]{36}$/.test(window.__BL_UID)) ? 'io1u:' + window.__BL_UID + ':' : null;   // 회원별 저장(R3)");
swap("저장 키", g("const keyOf = (v) => v ? STORE + v.name + '|' + v.size : null;"), "const keyOf = (v) => (v && STORE) ? STORE + v.name + '|' + v.size : null;");
swap("지난번 작성 읽기", g("const l = JSON.parse(localStorage.getItem(STORE + 'last') || 'null');"), "const l = STORE ? JSON.parse(localStorage.getItem(STORE + 'last') || 'null') : null;");

// 7-2. 자막 견본 안내를 실제 파일에 맞춘다(R4c, Codex-classtest: 견본은 13.6초·소리 없음인데 화면은 22초·소리 있음).
//   주의: 이 스크립트는 아래 「자원 복사」에서 원본 견본(강사 출연)을 public/에 다시 복사한다.
//   R4부터의 강사 없는 자원은 public/에 직접 넣은 것이므로, 다시 실행하면 R4c 묶음의 public/ 자원을 덮어써 되살려야 한다.
swap("자막 견본 설명 주석", g("견본은 같은 22초 영상에 버전만 바꿔 얹은 것"), "견본은 같은 13.6초 무음 화면에 느낌만 바꿔 얹은 것");
swap("자막 견본 설명", g("(같은 22초 영상에 느낌만 바꿔 얹음)"), "(같은 13.6초 무음 견본 화면에 느낌만 바꿔 얹음)");
swap("자막 견본 재생 단추 제목", g('title="견본 재생(소리 있음)"'), 'title="견본 재생(소리 없음)"');
swap("자막 견본 길이 표시", g("<span>▶ 견본 22초</span>"), "<span>▶ 견본 13.6초 · 소리 없음</span>");

// 8. AIMaster 공통 저장공간 위젯
swap("위젯", /<\/body>/g, `<script src="https://www.buylife.xyz/storage-widget.js" defer></script>\n</body>`);

// 남은 원본 흔적 점검(사전 링크 상수 ORIG 외에는 없어야 한다)
const left = [...html.matchAll(/nondev-thinking\.(web\.app|firebaseapp\.com)|firestore\.googleapis|aiacademy-36b79|\/story["']/g)].map((m) => m[0]);
const leftOk = left.every((s) => s.startsWith("nondev-thinking.web.app") || s.startsWith("nondev-thinking\\.web"));
if (!leftOk) {
  console.error("[멈춤] 원본 기록·설문 흔적이 남았습니다:", [...new Set(left)]);
  process.exit(3);
}

mkdirSync(join(root, "content"), { recursive: true });
writeFileSync(join(root, "content", "app.html"), html);

// 자원 복사: 데이터·틀 라이브러리·견본·예시·폰트
const pub = join(root, "public");
const copy = (from, to) => {
  if (!existsSync(from)) {
    console.error("[멈춤] 없는 자원:", from);
    process.exit(4);
  }
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true });
};
copy(join(scriptDir, "insert_catalog.js"), join(pub, "catalog.js"));
copy(join(scriptDir, "motion_frames_frames-lib.js"), join(pub, "motion/frames/frames-lib.js"));
copy(join(scriptDir, "motion_frames_frames-lib-2.js"), join(pub, "motion/frames/frames-lib-2.js"));
copy(join(scriptDir, "motion_frames_palette.js"), join(pub, "motion/frames/palette.js"));
for (const f of ["bg_talk.jpg", "bg_talk_person.webp", "bg_wood_person.webp"]) copy(join(assetDir, "motion/frames", f), join(pub, "motion/frames", f));
copy(join(assetDir, "insert/samples"), join(pub, "samples"));
copy(join(assetDir, "insert/demo"), join(pub, "demo"));
copy(join(assetDir, "edit/media"), join(pub, "edit/media"));
copy(join(assetDir, "fonts"), join(pub, "fonts"));

console.log(`완료: content/app.html ${Buffer.byteLength(html)}바이트, 자원 복사 끝`);
