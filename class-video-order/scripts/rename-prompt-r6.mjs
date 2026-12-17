// © BUYLIFE (buylife.xyz). R6(2026-12-17 밤 주인님 지시 「주문→요청, 주문서→프롬프트로 문맥에 맞게」「공식이름으로 적용」, Claude-dev 배정 msg_6a16f10f1428).
// 프로그램 이름 「(AIMaster) 영상 편집 사전」 → 공식 이름 「바이브코딩 영상편집 프롬프트」.
// R5에서 「주문서 → 사전」으로 바뀐 곳 가운데 «AI에게 붙여 넣는 글» 뜻만 「프롬프트」로 바꾼다.
// 그대로 두는 것: 효과 목록 뜻의 사전(편집 효과 사전·모션 사전·세 사전·전체 사전·사전 카드·↗ 사전), 저장 파일 형식 이름 'insert-order/1'.
// 사용: node scripts/rename-prompt-r6.mjs  (각 짝의 횟수가 다르면 아무것도 쓰지 않고 멈춘다)
import { readFileSync, writeFileSync } from "node:fs";

const NAME = "바이브코딩 영상편집 프롬프트";
const FILES = {
  "content/app.html": [
    ["AI Class — 영상 편집 사전. 원본", `AI Class — ${NAME}. 원본`, 1],
    ["<title>영상 편집 사전 — ", `<title>${NAME} — `, 1],
    ['<span class="bl-mbar-t">🎬 영상 편집 사전 ', `<span class="bl-mbar-t">🎬 ${NAME} `, 1],
    ['aria-label="영상 편집 사전 메뉴"', `aria-label="${NAME} 메뉴"`, 1],
    ["<span>영상 편집 사전</span>", `<span>${NAME}</span>`, 1],
    ["<span data-local-only>🎬 인서트 사전</span>", "<span data-local-only>🎬 인서트 프롬프트</span>", 1],
    ["<span data-pub-only>🎬 영상 편집 사전</span>", `<span data-pub-only>🎬 ${NAME}</span>`, 1],
    ['<a class="btn effect-home" href="/">영상 편집 사전</a>', `<a class="btn effect-home" href="/">${NAME}</a>`, 1],
    ["[인서트 사전 v1]", "[인서트 프롬프트 v1]", 1],
    ["이 글은 «영상 편집 사전»입니다.", "이 글은 «영상편집 프롬프트»입니다.", 2],
    ["`영상편집사전_${", "`영상편집프롬프트_${", 1],
    ["'AIMaster 효과 사전 | 영상 편집 사전'", `'AIMaster 효과 사전 | ${NAME}'`, 1],
    ["AI 대화창에 영상 편집 사전을 붙여 넣습니다.", "AI 대화창에 영상편집 프롬프트를 붙여 넣습니다.", 1],
    ['href="/">영상 편집 사전 열기</a>', `href="/">${NAME} 열기</a>`, 1],
    // «AI에게 붙여 넣는 글» 뜻의 사전 → 프롬프트(조사 함께)
    ["AI에게 줄 사전을 만들어요", "AI에게 줄 프롬프트를 만들어요", 1],
    ["AI에게 줄 사전이 완성돼요", "AI에게 줄 프롬프트가 완성돼요", 1],
    ["「사전 복사하기」", "「프롬프트 복사하기」", 2],
    ["사전 복사하기", "프롬프트 복사하기", 1],
    ["사전 복사해 내 AI에게", "프롬프트 복사해 내 AI에게", 1],
    ["사전 복사 → 내 AI에 붙여 넣", "프롬프트 복사 → 내 AI에 붙여 넣", 1],
    ["사전을 붙여 넣는 AI는", "프롬프트를 붙여 넣는 AI는", 1],
    ["«저장한 사전 불러오기»", "«저장한 프롬프트 불러오기»", 1],
    ["저장한 사전(.json) 불러오기", "저장한 프롬프트(.json) 불러오기", 1],
    ["하나를 고르면 사전에 «자막 느낌»으로", "하나를 고르면 프롬프트에 «자막 느낌»으로", 1],
    ["✅ 사전을 복사했어요", "✅ 프롬프트를 복사했어요", 1],
    ["— 사전 첫머리가 이 도구 말투로", "— 프롬프트 첫머리가 이 도구 말투로", 1],
    ["체크한 항목만 사전에 들어가요.", "체크한 항목만 프롬프트에 들어가요.", 1],
    ["'사전 파일이 아닙니다'", "'프롬프트 파일이 아닙니다'", 1],
    ["`사전을 불러왔습니다 (요청", "`프롬프트를 불러왔습니다 (요청", 1],
    ["`사전을 복사했습니다 (요청", "`프롬프트를 복사했습니다 (요청", 1],
    ["»을 사전에 넣었어요", "»을 프롬프트에 넣었어요", 1],
    ["바꿔 사전을 다시 복사합니다.", "바꿔 프롬프트를 다시 복사합니다.", 1],
    // 2차(Claude-dev msg_b254bfef0eb0): 이 앱 안 /effects 효과 목록을 뜻하는 «사전» → «효과 목록»(링크는 모두 같은 앱 /effects)
    ['href="/effects">전체 사전</a>', 'href="/effects">전체 효과 목록</a>', 1],
    ["편집 효과 사전 ${CAT.edit.length}가지", "편집 효과 목록 ${CAT.edit.length}가지", 1],
    ["— 사전 카드의 «필요한 AI»를", "— 효과 카드의 «필요한 AI»를", 1],
    ["↗ 사전에서 견본 보기", "↗ 효과 목록에서 견본 보기", 1],
    [">↗ 사전</a>", ">↗ 효과 목록</a>", 1],
    ["edit: '편집 효과 사전' }", "edit: '편집 효과' }", 1],
    ["찾기는 세 사전을 한꺼번에 찾아요", "찾기는 세 효과 목록을 한꺼번에 찾아요", 1],
    ["' | AIMaster 효과 사전'", `' | 효과 목록 · ${NAME}'`, 1],
    ["전체 사전에서 찾기</a>", "전체 효과 목록에서 찾기</a>", 1],
    ["<b>세 사전 전체</b>", "<b>세 효과 목록 전체</b>", 1],
    ["<b>↗</b> = 사전을 새 탭으로", "<b>↗</b> = 효과 목록을 새 탭으로", 1],
    ["'편집 효과 사전' : '모션 사전'", "'편집 효과 목록' : '모션 목록'", 1],
    [`'AIMaster 효과 사전 | ${NAME}'`, `'효과 목록 | ${NAME}'`, 1],
  ],
  "app/layout.tsx": [['title: "AIMaster 영상 편집 사전"', `title: "${NAME}"`, 1]],
  "app/login/page.tsx": [[">AIMaster 영상 편집 사전</h1>", `>${NAME}</h1>`, 1]],
  "lib/access.ts": [["AIMaster 영상 편집 사전(class-video-order)", `${NAME}(class-video-order)`, 1]],
  "lib/render.ts": [["회원에게만 영상 편집 사전 화면을", `회원에게만 ${NAME} 화면을`, 1]],
  "public/catalog.js": [
    ["AIMaster 영상 편집 사전 효과 목록", `${NAME} 효과 목록`, 1],
    // 견본 값: 196개는 「바이브코딩 영상효과 프롬프트」의 용어 수, «사전 복사» 버튼은 이 앱의 «프롬프트 복사하기» 버튼
    ['["설명","무엇의 숫자","편집 효과 사전"]', '["설명","무엇의 숫자","바이브코딩 영상효과 프롬프트"]', 1],
    ['"편집 효과 사전 196개 — 갈래별"', '"바이브코딩 영상효과 프롬프트 196개 — 갈래별"', 1],
    ['"«사전 복사» 버튼"', '"«프롬프트 복사» 버튼"', 1],
  ],
};

const count = (s, a) => s.split(a).length - 1;
const out = {};
let bad = 0;
for (const [f, pairs] of Object.entries(FILES)) {
  let s = readFileSync(f, "utf8");
  for (const [a, b, n] of pairs) {
    const c = count(s, a);
    if (c !== n) { console.log(`멈춤: ${f} «${a}» ${c}곳(예상 ${n})`); bad++; continue; }
    s = s.split(a).join(b);
  }
  out[f] = s;
}
if (bad) process.exit(1);
for (const [f, s] of Object.entries(out)) writeFileSync(f, s);
const left = out["content/app.html"].match(/영상 ?편집 사전|영상편집사전|인서트 사전/g);
if (left) { console.log("남은 옛 이름", left); process.exit(1); }
console.log("완료:", Object.values(FILES).reduce((a, p) => a + p.reduce((x, y) => x + y[2], 0), 0), "곳");
