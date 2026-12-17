// © BUYLIFE (buylife.xyz). 원본 공개 사전 「코드로 만드는 애니메이션」을 AI Class 화면(바이브코딩 애니메이션 프롬프트)으로 옮기는 변환 스크립트.
// 사용: node scripts/port-original.mjs <원본 수집 폴더(code-anim/index.html·*.js·dx.json·vendor/ · motion/compose.js)>
// 결과: content/index.html(로그인 뒤 내보낼 한 화면), public/ 맨 위에 화면 스크립트·데이터, public/motion/compose.js, public/vendor/
// 원본 스크립트는 실행하지 않고 글자로만 바꾼다. 바꿀 곳을 정해진 횟수만큼 못 찾으면 멈춘다(원본이 바뀌었는지 확인).
// 지시(2026-12-17 주인님 채팅): 「https://edu.aiacademykim.co.kr/code-anim/ 자세히 분석후 복제,복구해줘」「AI Class 안으로 넣어」.
// 이름 「바이브코딩 애니메이션 프롬프트」(주인님 답 「바이브코딩 애이메니션 프롬프트 로해」의 오타를 바로잡음), AI Class 「영상 편집」 칸.
// 용어는 3D 사전과 같이 「주문서 → 프롬프트」「주문 → 요청」(이 사전의 「주문」은 모두 AI에게 요청한다는 뜻).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [src] = process.argv.slice(2);
if (!src) {
  console.error("사용: node scripts/port-original.mjs <원본 수집 폴더>");
  process.exit(1);
}
const NAME = "바이브코딩 애니메이션 프롬프트";
const SELF = "https://class-code-anim.buylife.xyz";
const CLASS_HOME = "https://www.buylife.xyz/class";
const SCRIPTS = ["ca-common.js", "cards.js", "extreme.js", "layers.js", "prev-biz.js", "prev-craft.js", "scene.js", "dx.json"];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const g = (s) => new RegExp(esc(s), "g");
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
// 바꾸지 않을 실제 주문(식당·배달 견본 대사·예시 값). 2026-12-17 Claude-dev 전달 기준 「쇼핑·업무 주문은 그대로」.
const KEEP = ["혹시 아직 주문 되나요?", "전체 중 배달 주문"];
const terms = (s) => {
  KEEP.forEach((k, i) => (s = s.split(k).join(`\u0000${i}\u0000`)));
  s = s.split("주문서").join("프롬프트").replace(/주문/g, "요청").split("@workai_lab").join("@buylife");
  KEEP.forEach((k, i) => (s = s.split(`\u0000${i}\u0000`).join(k)));
  return s;
};

const TOP_CSS = `<style>
.bl-top{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;max-width:1100px;margin:0 auto;padding:12px 16px 0;font:600 13px/1.5 "Pretendard","Pretendard Variable",-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#5B6470;position:relative;z-index:2;word-break:keep-all}
.bl-top a{color:#2B5FB8;text-decoration:none;font-weight:800}.bl-top a:hover{text-decoration:underline}
.bl-top a:focus-visible,.bl-top button:focus-visible{outline:3px solid #93B4F5;outline-offset:2px;border-radius:4px}
.bl-top .bl-ver{font-size:11.5px;color:#8A93A0;font-weight:700}.bl-top .bl-sp{flex:1}
.bl-top .bl-me{font-size:12.5px;color:#5B6470}.bl-top form{display:inline;margin:0}
.bl-top button{font:inherit;font-size:12.5px;font-weight:800;color:#5B6470;background:#F1F3F6;border:1px solid #DDE1E7;border-radius:8px;padding:3px 10px;cursor:pointer}
@media (max-width:560px){.bl-top .bl-me{display:none}}
</style>`;
const TOP_NAV = `<nav class="bl-top" aria-label="AIMaster 메뉴"><a href="${CLASS_HOME}">← AI Class 보기</a><a href="https://www.buylife.xyz/programs">← 다른 프로그램 보기</a><span class="bl-ver">${NAME} {{version}}</span><span class="bl-sp"></span><span class="bl-me">{{email}}</span><form method="post" action="/logout"><button type="submit">로그아웃</button></form></nav>`;

// 화면
const sw = makeSwap("index");
let h = read("code-anim/index.html");
// 1. 원본 주소로 돌려보내는 스크립트·의견함/방문 기록(원본 DB)·사연 보내기 제거 — 원본 서버로 아무것도 보내지 않는다
h = sw(h, "원본 주소 이동", /<!--NDHOST:START-->[\s\S]*?<!--NDHOST:END-->\n?/g, "");
h = sw(h, "의견함·방문 기록", /<!--NDFB:START-->[\s\S]*?<!--NDFB:END-->\n?/g, "");
h = sw(h, "사연 보내기", /<!--NDSTORY:START-->[\s\S]*?<!--NDSTORY:END-->\n?/g, "");
// 2. 검색·공유 정보(로그인 뒤 화면이므로 색인하지 않음)
h = sw(h, "검색 허용", /<meta name="robots" content="index,follow"\s*\/?>/g, '<meta name="robots" content="noindex,nofollow" />');
h = sw(h, "대표 주소", /<link rel="canonical"[^>]*>/g, `<link rel="canonical" href="${SELF}/" />`);
h = sw(h, "공유 정보", /[ \t]*<meta (property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n?/g, "", "+");
h = sw(h, "구조화 정보", /<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, "", "+");
// 3. 위치 줄 → AIMaster 상단 줄, 원본 홈 링크 → AI Class
h = sw(h, "위치 줄 스타일", /<!--NDLIB-H:START-->[\s\S]*?<!--NDLIB-H:END-->/g, TOP_CSS);
h = sw(h, "위치 줄", /<!--NDLIB-B:START-->[\s\S]*?<!--NDLIB-B:END-->/g, TOP_NAV);
h = sw(h, "홈 링크", g('<a class="home" href="/">← 모두의 AI 교실</a>'), `<a class="home" href="${CLASS_HOME}">← AI Class</a>`);
// 4. 제목·이름
h = sw(h, "제목", /<title>[^<]*<\/title>/g, `<title>${NAME} — 그림 한 장을 코드로 움직이는 요청 사전 | AIMaster AI Class</title>`);
h = sw(h, "첫 주석", /^(<!doctype html>\n)/i, (m, a) => `${a}<!-- © BUYLIFE (buylife.xyz). AIMaster AI Class 「${NAME}」 화면. 원본 변환: scripts/port-original.mjs -->\n`);
h = h.split("코드로 만드는 애니메이션").join(NAME);
h = sw(h, "머리말", g('<span class="eyebrow">모두의 AI 교실 · 무료 · NEW · 계속 늘어나요</span>'), '<span class="eyebrow">AIMaster AI Class · NEW · 계속 늘어나요</span>');
h = sw(h, "예시 계정", g("@workai_lab"), "@buylife", 2); // 화면 안 2곳(스크립트는 terms에서)
h = h.replace(/로그인 없이 무료\./g, "AIMaster 회원 무료.").replace(/가입 없이 무료\./g, "AIMaster 회원 무료.");
// 5. 용어 + AIMaster 공통 저장공간 위젯
h = terms(h);
h = sw(h, "위젯", /<\/body>/g, `<script src="https://www.buylife.xyz/storage-widget.js" defer></script>\n</body>`);

// 스크립트·데이터(용어만, 3D 라이브러리 주소는 이 앱의 /vendor 로)
const files = {};
for (const f of SCRIPTS) {
  let s = terms(read(`code-anim/${f}`));
  if (f === "extreme.js") s = makeSwap(f)(s, "3D 라이브러리 주소", g("'/code-anim/vendor/three-r147.min.js'"), "'/vendor/three-r147.min.js'");
  files[f] = s;
}
files["motion/compose.js"] = terms(read("motion/compose.js"));
const three = read("code-anim/vendor/three-r147.min.js");

// 남은 원본 흔적 점검(하나라도 있으면 멈춤)
const BAD = /nondev|aiacademy|firestore|firebase|AI ACADEMY|한국경영교육연구소|김지백|모두의 AI|workai|홍길동|gtag|googletagmanager|\/story["'/]|\/library\/|\/s2\/|NDLIB|NDFB|NDSTORY|NDHOST|property="og:|twitter:|\/code-anim\/|주문서|주문 사전|주문 문장|주문할|주문하면|로그인 없이 무료|가입 없이/g;
for (const [k, v] of Object.entries({ index: h, ...files })) {
  const left = [...v.matchAll(BAD)].map((m) => m[0]);
  if (left.length) {
    console.error(`[멈춤] ${k}에 원본 흔적이 남았습니다:`, [...new Set(left)]);
    process.exit(3);
  }
}

// 쓰기
mkdirSync(join(root, "content"), { recursive: true });
writeFileSync(join(root, "content", "index.html"), h);
for (const [k, v] of Object.entries(files)) {
  mkdirSync(dirname(join(root, "public", k)), { recursive: true });
  writeFileSync(join(root, "public", k), v);
}
mkdirSync(join(root, "public", "vendor"), { recursive: true });
writeFileSync(join(root, "public", "vendor", "three-r147.min.js"), three);
console.log(`완료: 화면 1개, 스크립트·데이터 ${Object.keys(files).length}개, 3D 라이브러리 1개`);
