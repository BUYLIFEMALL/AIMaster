// © BUYLIFE (buylife.xyz). 원본 공개 공부자료 「클로드 코드 정석」(s2/00)을 AI Class 화면(Claude Code(클로드 코드) 바이블)으로 옮기는 변환 스크립트.
// 사용: node scripts/port-original.mjs <원본 s2-00.html 경로>
// 결과: content/index.html(로그인 뒤 내보낼 한 화면). 글꼴은 public/fonts 에 이미 있음.
// 원본 스크립트는 실행하지 않고 글자로만 바꾼다. 바꿀 곳을 정해진 횟수만큼 못 찾거나 원본 흔적이 남으면 멈춘다.
// 지시(2026-12-17 주인님 채팅): 「https://edu.aiacademykim.co.kr/s2/00/」「원본 분석후 복제,복구해」「AI Class 카테고리」.
// 이름 「바이브코딩 클로드 코드 정석」, AI Class 「실전 활용」 칸(주인님 답).
// v1.02(2026-12-18): 주인님이 관리자 화면에서 이름을 「Claude Code(클로드 코드) 바이블」, 칸을 「바이브코딩 기본」으로 바꿔 화면 제목도 맞춤(주인님 채팅 「화면 제목도 맞춰서 v1.02로 진행해」).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [srcFile] = process.argv.slice(2);
if (!srcFile || !existsSync(srcFile)) {
  console.error("사용: node scripts/port-original.mjs <원본 s2-00.html>");
  process.exit(1);
}
const NAME = "Claude Code(클로드 코드) 바이블";
const SELF = "https://class-claude-code.buylife.xyz";
const CLASS_HOME = "https://www.buylife.xyz/class";

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const g = (s) => new RegExp(esc(s), "g");
function sw(text, label, pattern, replacement, count = 1) {
  let n = 0;
  const out = text.replace(pattern, (...m) => {
    n++;
    return typeof replacement === "function" ? replacement(...m) : replacement;
  });
  if (count === "+" ? n === 0 : n !== count) {
    console.error(`[멈춤] ${label}: ${count}번 바뀌어야 하는데 ${n}번`);
    process.exit(2);
  }
  return out;
}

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

let h = readFileSync(srcFile, "utf8").replace(/^\uFEFF/, "");
// 1. 원본 주소 이동·의견함과 방문 기록(원본 DB)·사연 보내기 제거 — 원본 서버로 아무것도 보내지 않는다
h = sw(h, "원본 주소 이동", /<!--NDHOST:START-->[\s\S]*?<!--NDHOST:END-->\n?/g, "");
h = sw(h, "의견함·방문 기록", /<!--NDFB:START-->[\s\S]*?<!--NDFB:END-->\n?/g, "");
h = sw(h, "사연 보내기", /<!--NDSTORY:START-->[\s\S]*?<!--NDSTORY:END-->\n?/g, "");
// 2. 검색·공유 정보(로그인 뒤 화면이므로 색인하지 않음)
h = sw(h, "대표 주소", /<link rel="canonical"[^>]*>/g, `<link rel="canonical" href="${SELF}/" />\n<meta name="robots" content="noindex,nofollow" />`);
h = sw(h, "공유 정보", /[ \t]*<meta (property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n?/g, "", "+");
h = sw(h, "구조화 정보", /[ \t]*<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, "", 2);
// 3. 위치 줄 → AIMaster 상단 줄, 떠 있는 강의 목록·홈 단추 제거(상단 줄의 AI Class 보기와 같은 일)
h = sw(h, "위치 줄 스타일", /<!--NDLIB-H:START-->[\s\S]*?<!--NDLIB-H:END-->/g, TOP_CSS);
h = sw(h, "위치 줄", /<!--NDLIB-B:START-->[\s\S]*?<!--NDLIB-B:END-->/g, TOP_NAV);
h = sw(h, "떠 있는 단추", /<!-- portal-nav:[\s\S]*?-->\n?<div id="portal-nav"[\s\S]*?<\/div>\n?/g, "");
// 4. 아직 옮기지 않은 자매편 링크는 글자만
// v1.02: 자매편이 class-codex(「Codex(코덱스) 바이블」)로 운영에 올라가 링크를 새 주소로 연결(Claude-dev msg_13ee0db13a85).
const CODEX = "https://class-codex.buylife.xyz/";
h = sw(h, "자매편 링크(을)", g('<a href="/s2/codex/">「코덱스 정석」</a>을'), '<a href="' + CODEX + '">「Codex(코덱스) 바이블」</a>를', 1);
h = sw(h, "자매편 링크", g('<a href="/s2/codex/">「코덱스 정석」</a>'), '<a href="' + CODEX + '">「Codex(코덱스) 바이블」</a>', 1);
// 5. 제목·첫 주석
h = sw(h, "제목", /<title>[^<]*<\/title>/g, `<title>📚 ${NAME} — 비개발자를 위한 공부자료 | AIMaster AI Class</title>`);
h = sw(h, "첫 주석", /^(<!DOCTYPE html>)/i, (m, a) => `${a}\n<!-- © BUYLIFE (buylife.xyz). AIMaster AI Class 「${NAME}」 화면. 원본 변환: scripts/port-original.mjs -->`);
h = sw(h, "본문 큰 제목", /(<h1[^>]*>)클로드 코드 정석(?= — 비개발자를 위한 공부자료)/g, (m, a) => `${a}${NAME}`);
// 6. AIMaster 공통 저장공간 위젯
// 7. 인쇄 때 접힌 칸도 모두 담고, 인쇄 뒤 회원이 열어 둔 상태로 되돌린다(2026-12-18 독립 검수 msg_55ea53770d84 지적: 접힌 채 인쇄하면 답이 빠짐)
const PRINT_FIX = `<script>(function(){var saved=null;addEventListener("beforeprint",function(){var ds=document.querySelectorAll("details");saved=[];ds.forEach(function(d){saved.push(d.open);d.open=true;});});addEventListener("afterprint",function(){if(!saved)return;document.querySelectorAll("details").forEach(function(d,i){d.open=!!saved[i];});saved=null;});})();</script>`;
h = sw(h, "위젯", /<\/body>/g, `${PRINT_FIX}\n<script src="https://www.buylife.xyz/storage-widget.js" defer></script>\n</body>`);

// 남은 원본 흔적 점검(하나라도 있으면 멈춤)
const BAD = /nondev|aiacademy|firestore|firebase|googleapis|AI ACADEMY|한국경영교육연구소|김지백|모두의 AI|workai|홍길동|gtag|googletagmanager|\/story["'/]|\/library\/|\/s2\/|NDLIB|NDFB|NDSTORY|NDHOST|portal-nav|property="og:|twitter:|href="\.\.\//g;
const left = [...h.matchAll(BAD)].map((m) => m[0]);
if (left.length) {
  console.error("[멈춤] 원본 흔적이 남았습니다:", [...new Set(left)]);
  process.exit(3);
}
const scripts = (h.match(/<script/g) || []).length;
mkdirSync(join(root, "content"), { recursive: true });
writeFileSync(join(root, "content", "index.html"), h);
console.log(`완료: 화면 1개, 남은 스크립트 ${scripts}개(인쇄 보완·저장공간 위젯)`);
