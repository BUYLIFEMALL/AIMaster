// © BUYLIFE (buylife.xyz). 원본 공개 사전 「바이브코딩 용어·통역 사전」을 AI Class 화면(바이브코딩 용어 프롬프트)으로 옮기는 변환 스크립트.
// 사용: node scripts/port-original.mjs <원본 수집 폴더(index.html · dict.b3a2fd4a.js · fonts/PretendardVariable.woff2)>
// 결과: content/index.html(로그인 뒤 내보낼 한 화면), content/dict.b3a2fd4a.js(용어 193개 데이터, 권한 확인 뒤 제공), public/fonts/PretendardVariable.woff2
// 원본 스크립트는 실행하지 않고 글자로만 바꾼다. 바꿀 곳을 정해진 횟수만큼 못 찾으면 멈춘다(원본이 바뀌었는지 확인).
// 지시(2026-12-17 주인님 채팅): 「https://edu.aiacademykim.co.kr/dictionary/ 원본 자세히 분석한 후에 복제,복구를 AI Class에 진행해」
//   「AIMaster 레이아웃 프레임으로 복원해」 → 선택 창 답: 이름 「바이브코딩 용어 프롬프트」, 왼쪽 메뉴 틀, 출처 표기는 「주인님이 저작자라 생략」.
// 용어: 이 사전의 「주문」「주문서」는 모두 식당 비유(API·서버·props 설명)이거나 실제 쇼핑 주문이라 그대로 둔다(AI에게 하는 요청 뜻 0곳, 2026-12-17 전수 확인).
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [src] = process.argv.slice(2);
if (!src) {
  console.error("사용: node scripts/port-original.mjs <원본 수집 폴더>");
  process.exit(1);
}
const NAME = "바이브코딩 용어 프롬프트";
const SELF = "https://class-vibe-terms.buylife.xyz";
const CLASS_HOME = "https://www.buylife.xyz/class";
const PROGRAMS = "https://www.buylife.xyz/programs";
const DATA = "dict.b3a2fd4a.js";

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
const need = (f) => {
  const p = join(src, f);
  if (!existsSync(p)) {
    console.error("[멈춤] 없는 원본 파일:", p);
    process.exit(4);
  }
  return p;
};
const read = (f) => readFileSync(need(f), "utf8").replace(/^\uFEFF/, "");

// ── AIMaster 왼쪽 메뉴 틀(docs/SIDEBAR_LAYOUT_STANDARD.md: 계정은 메뉴 바로 아래, 767px 이하는 위쪽 ☰ 메뉴) ──
const FRAME_CSS = `<style>
:root{--bl-w:256px}
.bl-side{position:fixed;left:0;top:0;bottom:0;width:var(--bl-w);display:flex;flex-direction:column;gap:12px;padding:18px 14px 16px;background:#FFFDF9;border-right:1.5px solid #E2DED5;font-family:'Pretendard','Pretendard Variable','Apple SD Gothic Neo','Malgun Gothic',-apple-system,system-ui,sans-serif;z-index:70;word-break:keep-all}
.bl-brand{display:flex;align-items:center;gap:10px;padding:2px 4px}
.bl-logo{flex:none;width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:21px;background:linear-gradient(135deg,#2563EB,#1D4ED8);box-shadow:0 4px 12px rgba(37,99,235,.28)}
.bl-name{font-size:15px;font-weight:900;color:#1A1A1A;line-height:1.3}
.bl-ver{font-size:11.5px;font-weight:700;color:#8A93A0;margin-top:2px}
.bl-links{display:flex;flex-direction:column;gap:2px;padding:0 2px}
.bl-links a{font-size:13px;font-weight:800;color:#2563EB;padding:5px 6px;border-radius:8px}
.bl-links a:hover{background:#EEF3FF}
.bl-menu-h{font-size:11.5px;font-weight:800;letter-spacing:.08em;color:#5B6470;padding:6px 8px 0;border-top:1px solid #E2DED5;padding-top:12px}
.bl-menu{flex:0 1 auto;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:2px;padding:2px}
.bl-menu button{display:flex;align-items:center;gap:9px;width:100%;text-align:left;font:inherit;font-size:14px;font-weight:700;color:#374151;background:none;border:0;border-radius:10px;padding:8px 10px;cursor:pointer;min-height:40px}
.bl-menu button:hover{background:#F3F0E8}
.bl-menu button.on{background:#EAF0FE;color:#1D4ED8;font-weight:900}
.bl-menu .em{flex:none;width:22px;text-align:center}
.bl-menu .lb{flex:1}
.bl-menu .n{flex:none;font-size:11.5px;font-weight:800;color:#8A93A0;background:#EFEBE2;border-radius:999px;padding:1px 8px}
.bl-menu button.on .n{background:#fff;color:#1D4ED8}
.bl-acct{flex:none;display:flex;align-items:center;gap:8px;border-top:1px solid #E2DED5;padding:12px 6px 0}
.bl-me{flex:1;min-width:0;font-size:12.5px;font-weight:700;color:#5B6470;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bl-acct form{margin:0}
.bl-acct button{font:inherit;font-size:12.5px;font-weight:800;color:#5B6470;background:#F1F3F6;border:1px solid #DDE1E7;border-radius:8px;padding:5px 11px;cursor:pointer;min-height:32px}
.bl-side a:focus-visible,.bl-side button:focus-visible,.bl-mtop button:focus-visible{outline:3px solid #93B4F5;outline-offset:2px}
.bl-mtop,.bl-scrim{display:none}
@media (min-width:768px){body{padding-left:var(--bl-w)}.pills-wrap{display:none}}
@media (max-width:767px){
  body{padding-top:54px}
  .bl-mtop{display:flex;align-items:center;gap:10px;position:fixed;top:0;left:0;right:0;height:54px;padding:0 12px;background:#FFFDF9;border-bottom:1.5px solid #E2DED5;z-index:72;font-family:'Pretendard','Pretendard Variable','Apple SD Gothic Neo','Malgun Gothic',sans-serif}
  .bl-mtop button{width:44px;height:44px;border:1px solid #DDE1E7;background:#fff;border-radius:10px;font-size:20px;cursor:pointer}
  .bl-mtop span{font-size:15px;font-weight:900;color:#1A1A1A}
  .bl-side{top:54px;width:min(86vw,300px);transform:translateX(-104%);transition:transform .2s ease;box-shadow:6px 0 24px rgba(15,23,42,.12)}
  body.bl-open .bl-side{transform:none}
  body.bl-open .bl-scrim{display:block;position:fixed;left:0;right:0;top:54px;bottom:0;background:rgba(15,23,42,.35);z-index:69}
}
</style>`;
const FRAME_HTML = `<header class="bl-mtop"><button type="button" id="blBurger" aria-label="메뉴 열기" aria-expanded="false" aria-controls="blSide">☰</button><span>${NAME}</span></header>
<div class="bl-scrim" id="blScrim"></div>
<aside class="bl-side" id="blSide" aria-label="AIMaster 메뉴">
  <div class="bl-brand"><div class="bl-logo" aria-hidden="true">📖</div><div><div class="bl-name">${NAME}</div><div class="bl-ver">AI Class · {{version}}</div></div></div>
  <div class="bl-links"><a href="${PROGRAMS}">← 다른 프로그램 보기</a><a href="${CLASS_HOME}">← AI Class 목록</a></div>
  <div class="bl-menu-h">분류</div>
  <nav class="bl-menu" id="blMenu" aria-label="용어 분류"></nav>
  <div class="bl-acct"><span class="bl-me" title="{{email}}">{{email}}</span><form method="post" action="/logout"><button type="submit">로그아웃</button></form></div>
</aside>`;
// 왼쪽 메뉴 동작: 원본 분류 칩(#pills button[data-sec])을 대신 눌러 원본 동작을 그대로 쓰고, 켜진 칩을 메뉴에 따라 표시한다.
const FRAME_JS = `<script>
(function(){
  var D=window.DICT||{}, S=D.sections||[], E=D.entries||[];
  var M=document.getElementById('blMenu'), pills=document.getElementById('pills');
  function h(s){return String(s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})}
  var items=[{key:'all',label:'전체 용어',emoji:'📚'}].concat(S);
  M.innerHTML=items.map(function(s){
    var n=s.key==='all'?E.length:E.filter(function(e){return e.section===s.key}).length;
    return '<button type="button" data-sec="'+h(s.key)+'"><span class="em" aria-hidden="true">'+h(s.emoji||'')+'</span><span class="lb">'+h(s.label)+'</span><span class="n">'+n+'</span></button>';
  }).join('');
  function sync(){
    var on=pills&&pills.querySelector('.pill.on'); var k=on?on.getAttribute('data-sec'):'all';
    M.querySelectorAll('button').forEach(function(b){var y=b.getAttribute('data-sec')===k;b.classList.toggle('on',y);if(y)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});
  }
  function close(){document.body.classList.remove('bl-open');document.getElementById('blBurger').setAttribute('aria-expanded','false')}
  M.addEventListener('click',function(ev){
    var b=ev.target.closest('button[data-sec]'); if(!b||!pills) return;
    var p=pills.querySelector('button[data-sec="'+b.getAttribute('data-sec')+'"]'); if(p) p.click();
    var k=b.getAttribute('data-sec'); if(k!=='all'){var first=document.querySelector('#rail .rail-term[data-sec="'+k+'"]'); if(first) first.click();}
    sync(); close();
    var sh=document.querySelector('.shell'); if(sh&&window.matchMedia('(max-width:767px)').matches) window.scrollTo({top:sh.getBoundingClientRect().top+window.scrollY-64,behavior:'smooth'});
  });
  if(pills) new MutationObserver(sync).observe(pills,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  sync();
  var bg=document.getElementById('blBurger');
  bg.addEventListener('click',function(){var o=document.body.classList.toggle('bl-open');bg.setAttribute('aria-expanded',o?'true':'false')});
  document.getElementById('blScrim').addEventListener('click',close);
  document.addEventListener('keydown',function(ev){if(ev.key==='Escape')close()});
})();
</script>`;

// ── 화면 ──
const sw = makeSwap("index");
let h = read("index.html");
// 1. 원본 서버로 아무것도 보내지 않는다: 원본 주소 이동·의견함/방문 기록(Firestore)·사연 보내기 제거
h = sw(h, "원본 주소 이동", /<!--NDHOST:START-->[\s\S]*?<!--NDHOST:END-->\n?/g, "");
h = sw(h, "의견함·방문 기록", /<!--NDFB:START-->[\s\S]*?<!--NDFB:END-->\n?/g, "");
h = sw(h, "사연 보내기", /<!--NDSTORY:START-->[\s\S]*?<!--NDSTORY:END-->\n?/g, "");
// 2. 검색·공유 정보(로그인 뒤 화면이므로 색인하지 않음), 검색엔진용 숨은 용어 목록
h = sw(h, "검색 허용", /<meta name="robots" content="index,follow"\s*\/?>/g, '<meta name="robots" content="noindex,nofollow" />');
h = sw(h, "대표 주소", /<link rel="canonical"[^>]*>/g, `<link rel="canonical" href="${SELF}/" />`);
h = sw(h, "공유 정보", /[ \t]*<meta (property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n?/g, "", "+");
h = sw(h, "구조화 정보", /<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, "", "+");
h = sw(h, "숨은 용어 목록", /<!-- 크롤러용 정적 콘텐츠 허브[^\n]*\n<nav class="seo-index"[\s\S]*?<\/nav>\n?/g, "");
h = sw(h, "설명", /<meta name="description" content="[^"]*"\s*\/?>/g, `<meta name="description" content="${NAME} — 개발 용어와 AI의 대답을 쉬운 우리말로 풀고, AI에게 무엇을 어떻게 말할지 예시와 다음 할 일까지 알려 주는 AIMaster AI Class 사전입니다." />`);
// 3. 위치 줄 → AIMaster 왼쪽 메뉴 틀, 원본 홈 버튼 제거(메뉴에 같은 링크가 있음)
h = sw(h, "위치 줄 스타일", /<!--NDLIB-H:START-->[\s\S]*?<!--NDLIB-H:END-->/g, FRAME_CSS);
h = sw(h, "위치 줄", /<!--NDLIB-B:START-->[\s\S]*?<!--NDLIB-B:END-->/g, FRAME_HTML);
h = sw(h, "홈 버튼", g('<div class="topnav"><a href="../" title="시연 교실 홈으로">🏠 홈</a></div>\n'), "");
// 4. 제목·이름·표기
h = sw(h, "제목", /<title>[^<]*<\/title>/g, `<title>${NAME} — AI 말 알아듣기 | AIMaster AI Class</title>`);
h = sw(h, "첫 주석", /^(<!doctype html>\r?\n)/i, (m, a) => `${a}<!-- © BUYLIFE (buylife.xyz). AIMaster AI Class 「${NAME}」 화면. 원본 변환: scripts/port-original.mjs -->\n`);
h = sw(h, "머리 표기", g('<p class="brand" id="brand">📖 한국경영교육연구소 AI ACADEMY · 용어·통역 사전</p>'), '<p class="brand" id="brand">📖 AIMaster AI Class · 용어 프롬프트</p>');
h = sw(h, "머리 표기 스크립트", g("' · 용어·통역 사전'"), "' · 용어 프롬프트'");
h = sw(h, "팁 창 이름", g('aria-label="김지백 강사의 현장 팁"'), 'aria-label="현장 팁"');
h = sw(h, "팁 창 제목", g('<p class="tip-h">💬 김지백 강사의 현장 팁</p>'), '<p class="tip-h">💬 현장 팁</p>');
h = sw(h, "바닥 표기", /<p class="foot">한국경영교육연구소[^\n]*\n<p class="foot" style="margin-top:6px;">[^\n]*\n/g, `<p class="foot">© BUYLIFE · AIMaster AI Class · <a href="${CLASS_HOME}">AI Class 목록</a></p>\n`);
h = h.split("용어·통역 사전").join("용어 프롬프트");
// 5. 왼쪽 메뉴 동작 + AIMaster 공통 저장공간 위젯
h = sw(h, "메뉴 동작·위젯", /<\/body>/g, `${FRAME_JS}\n<script src="https://www.buylife.xyz/storage-widget.js" defer></script>\n</body>`);

// ── 데이터(용어 193개) ──
const sd = makeSwap(DATA);
let d = read(DATA);
d = sd(d, "사전 이름", g('"title":"바이브코딩 용어·통역 사전"'), `"title":"${NAME}"`);
d = sd(d, "표기", g('"attribution":"외부강사 김지백 AI 교육자료"'), '"attribution":"AIMaster AI Class"');
d = sd(d, "예시 이름", g("김지백"), "김민준", 11);
d = sd(d, "DNS 예시 주소", g("aiacademykim.co.kr"), "buylife.xyz", 1);
d = sd(d, "DNS 예시 줄임 주소", g("aiacademy... .kr"), "buylife... .xyz", 1);

// 짧거나 옛 형식인 미리보기 20개를 표준 형식 그림으로 바꿈(scripts/preview-upgrades.mjs). 이름이 하나라도 안 맞으면 멈춤.
{
  const { PREVIEW_UPGRADES } = await import(new URL("./preview-upgrades.mjs", import.meta.url));
  const PRE = "window.DICT = ", SUF = ";";
  const body = d.trimEnd();
  if (!body.startsWith(PRE) || !body.endsWith(SUF)) { console.error("[멈춤] 데이터 모양이 예상과 다릅니다"); process.exit(4); }
  const obj = JSON.parse(body.slice(PRE.length, -SUF.length));
  if (PRE + JSON.stringify(obj) + SUF !== body) { console.error("[멈춤] 데이터를 다시 썼을 때 원본과 달라집니다"); process.exit(4); }
  const names = Object.keys(PREVIEW_UPGRADES);
  for (const n of names) {
    const hit = obj.entries.filter((x) => x.term === n);
    if (hit.length !== 1 || !hit[0].preview || hit[0].preview.kind !== "graphic") { console.error("[멈춤] 그림 바꿀 용어를 못 찾음:", n, hit.length); process.exit(4); }
    hit[0].preview.html = PREVIEW_UPGRADES[n];
  }
  d = PRE + JSON.stringify(obj) + SUF + d.slice(body.length);
  console.log("미리보기 보강", names.length, "개");
}

// 남은 원본 흔적 점검(하나라도 있으면 멈춤). 「firestore」는 데이터베이스 용어 설명이라 주소(firestore.googleapis)만 막는다.
const BAD = /nondev|aiacademy|AI ACADEMY|한국경영교육연구소|김지백|모두의 AI|시연 교실|firestore\.googleapis|firebaseio|gtag|googletagmanager|\/story["'/]|\/library\/|\/dictionary\/|NDLIB|NDFB|NDSTORY|NDHOST|property="og:|twitter:|creativecommons|CC BY|용어·통역 사전|href="\.\.\/"/g;
for (const [k, v] of Object.entries({ index: h, [DATA]: d })) {
  const left = [...v.matchAll(BAD)].map((m) => m[0]);
  if (left.length) {
    console.error(`[멈춤] ${k}에 원본 흔적이 남았습니다:`, [...new Set(left)]);
    process.exit(3);
  }
}

// 쓰기
mkdirSync(join(root, "content"), { recursive: true });
writeFileSync(join(root, "content", "index.html"), h);
writeFileSync(join(root, "content", DATA), d); // 데이터도 로그인·권한 확인 뒤에만 내보낸다(app/dict.b3a2fd4a.js/route.ts)
mkdirSync(join(root, "public", "fonts"), { recursive: true });
copyFileSync(need("fonts/PretendardVariable.woff2"), join(root, "public", "fonts", "PretendardVariable.woff2"));
console.log(`완료: 화면 1개(${h.length}자), 데이터 1개(${d.length}자), 글꼴 1개`);
