// © BUYLIFE (buylife.xyz). 원본 미리보기 중 내용이 짧거나 옛 형식(#101922 배경·system-ui 글꼴)인 20개를
// 다른 용어들과 같은 표준 형식(Pretendard · #0F172A 배경 · 단계 카드 · 아래 설명 한 줄)으로 다시 그린 그림.
// port-original.mjs가 원본을 옮긴 뒤 용어 이름으로 찾아 preview.html만 바꾼다(라벨·종류는 원본 유지).
const HEAD = `<!doctype html><meta charset="utf-8"><body style="margin:0;height:100vh;font-family:Pretendard,system-ui,'Apple SD Gothic Neo',sans-serif;background:#0F172A;color:#E2E8F0">`;
const wrap = (top, inner, foot) =>
  `${HEAD}<div style="height:100%;display:grid;place-items:center;padding:12px;box-sizing:border-box"><div style="text-align:center;width:100%;max-width:460px">` +
  `<div style="font-size:13px;color:#94A3B8;margin-bottom:14px">${top}</div>${inner}` +
  (foot ? `<div style="font-size:11px;color:#94A3B8;margin-top:12px;line-height:1.5">${foot}</div>` : "") +
  `</div></div></body>`;
const card = ({ i, t, s, c = "#334155", sc = "#94A3B8", w = 100 }) =>
  `<div style="border:1.5px solid ${c};border-radius:12px;padding:10px 6px;flex:1 1 0;min-width:0;max-width:${w}px;background:#0B1220;box-sizing:border-box"><div style="font-size:22px">${i}</div><div style="font-size:11px;font-weight:800;margin-top:4px">${t}</div><div style="font-size:10px;color:${sc};margin-top:2px;line-height:1.4">${s}</div></div>`;
const arrow = (a = "➜") => `<div style="align-self:center;color:#FBBF24;flex:none">${a}</div>`;
const row = (items, gap = 8) =>
  `<div style="display:flex;gap:${gap}px;justify-content:center;align-items:stretch">${items.join("")}</div>`;
const flow = (cards) => row(cards.flatMap((c, k) => (k ? [arrow(), card(c)] : [card(c)])));
const OK = "#34D399", PUR = "#A78BFA", SKY = "#7DD3FC", AMB = "#FBBF24", RED = "#F87171";
const chip = (txt, c) => `<span style="display:inline-block;border:1px solid ${c};color:${c};border-radius:999px;padding:3px 9px;font-size:10px;font-weight:700">${txt}</span>`;

export const PREVIEW_UPGRADES = {
  "AI 채팅앱 vs 코딩 에이전트": wrap(
    "💬 회의실 vs 🛠 작업대",
    row([
      card({ i: "💬", t: "대화 앱", s: "아이디어 회의실<br>질문·정리·초안", w: 150 }),
      `<div style="align-self:center;color:#FBBF24;font-weight:800;font-size:12px">vs</div>`,
      card({ i: "🛠", t: "코딩 에이전트", s: "폴더 속 작업대<br>파일 읽기·고치기·실행", c: SKY, sc: SKY, w: 150 }),
    ], 10),
    "이름보다 <b style='color:#E2E8F0'>맡길 일과 권한</b>으로 고르기"
  ),
  "커넥터": wrap(
    "🚪 커넥터 = 가게와 배달앱 사이 전용 문",
    flow([
      { i: "🤖", t: "AI", s: "부탁을 받음" },
      { i: "🚪", t: "커넥터", s: "연결 통로", c: AMB, sc: AMB },
      { i: "📧", t: "Gmail·Notion", s: "내 서비스", c: OK, sc: OK },
    ]),
    "🔐 연결할 때 <b style='color:#E2E8F0'>읽기·쓰기 권한</b>을 확인 · 허락한 범위 안에서만"
  ),
  "웹 검색": wrap(
    "🔎 작년 메뉴판 말고 오늘 메뉴판",
    flow([
      { i: "📚", t: "기억 속 메뉴판", s: "지난 자료", c: "#475569" },
      { i: "🔎", t: "웹 검색", s: "지금 찾아봄", c: AMB, sc: AMB },
      { i: "🧾", t: "오늘 메뉴판", s: "출처 링크 함께", c: OK, sc: OK },
    ]),
    "가격·일정·규정처럼 <b style='color:#E2E8F0'>바뀌는 정보</b>는 검색 켜고 출처 확인"
  ),
  "도구 호출": wrap(
    "🔧 “확인해 볼게요” 하고 창고에 다녀오기",
    flow([
      { i: "💬", t: "질문", s: "내일 일정은?" },
      { i: "🔧", t: "도구 호출", s: "달력·검색·파일 열기", c: AMB, sc: AMB },
      { i: "✅", t: "확인된 답", s: "실제 값으로 답함", c: OK, sc: OK },
    ]),
    "말로 짐작하는 대신 <b style='color:#E2E8F0'>실제로 한 번 확인하는 행동</b>"
  ),
  "지식 마감일": wrap(
    "📅 AI 기억의 달력",
    `<div style="display:flex;height:30px;border-radius:10px;overflow:hidden;font-size:11px;font-weight:800;width:100%;max-width:380px;margin:0 auto">` +
      `<div style="flex:3;background:#1E3A5F;display:grid;place-items:center">🧠 기본 기억으로 앎</div>` +
      `<div style="width:4px;background:#FBBF24"></div>` +
      `<div style="flex:2;background:repeating-linear-gradient(45deg,#1F2937 0 8px,#111827 8px 16px);display:grid;place-items:center;color:#FBBF24">❓ 모를 수 있음</div></div>` +
      `<div style="display:flex;justify-content:space-between;width:100%;max-width:380px;margin:6px auto 0;font-size:10px;color:#94A3B8"><span>과거</span><span style="color:#FBBF24">● 기준일</span><span>오늘</span></div>`,
    "기준일 뒤 소식은 🔎 <b style='color:#E2E8F0'>검색</b>이나 📎 <b style='color:#E2E8F0'>자료 붙여넣기</b>로 알려 주기"
  ),
  "작업 디렉터리": wrap(
    "📁 지금 작업하는 책상",
    `<div style="border:1.5px dashed #475569;border-radius:14px;padding:12px;width:100%;max-width:360px;margin:0 auto;box-sizing:border-box"><div style="font-size:11px;color:#94A3B8;text-align:left;margin-bottom:8px">🖥 컴퓨터 전체</div>` +
      row([
        card({ i: "📂", t: "프로젝트 A", s: "← 지금 여기<br>이 안 파일이 기준", c: SKY, sc: SKY, w: 150 }),
        card({ i: "📁", t: "프로젝트 B", s: "같은 이름 파일이<br>있어도 다른 파일", w: 150 }),
      ]) +
      `</div>`,
    "시작 전 <b style='color:#E2E8F0'>어느 폴더에 서 있는지</b> 먼저 확인"
  ),
  "워크트리": wrap(
    "🍳 같은 레시피로 만든 옆 조리대",
    card({ i: "📦", t: "원본 프로젝트", s: "같은 레시피", w: 150 }) +
      `<div style="color:#FBBF24;margin:6px 0">↙　　↘</div>` +
      row([
        card({ i: "🍳", t: "메인 작업대", s: "기능 A 만드는 중", w: 140 }),
        card({ i: "🍳", t: "옆 작업대", s: "기능 B 만드는 중", c: PUR, sc: PUR, w: 140 }),
      ], 12),
    "서로 안 밟고 동시에 → 끝나면 <b style='color:#E2E8F0'>합치기</b>"
  ),
  "플러그인": wrap(
    "🧩 커피머신에 우유 거품기 달기",
    row([
      card({ i: "☕", t: "AI 본체", s: "기본 기능" }),
      arrow("＋"),
      card({ i: "🧩", t: "플러그인", s: "추가 부품", c: PUR, sc: PUR }),
      arrow("＝"),
      card({ i: "✨", t: "새 기능", s: "특정 서비스 연결", c: OK, sc: OK }),
    ]),
    "필요한 부품만 끼우기 · <b style='color:#E2E8F0'>출처가 확인된 것</b>만"
  ),
  "완료 조건": wrap(
    "☑️ 주문표처럼 확인하기",
    `<div style="border:1.5px solid #334155;border-radius:12px;padding:12px 16px;background:#0B1220;text-align:left;width:240px;margin:0 auto;font-size:12px;line-height:2">` +
      `<div>✅ 휴대폰에서도 잘 보임</div><div>✅ 신청 버튼이 작동함</div><div>✅ 오타 없음</div>` +
      `<div style="margin-top:6px;height:6px;border-radius:3px;background:#34D399"></div><div style="font-size:10px;color:#34D399;text-align:right;line-height:1.6">3 / 3 → 완료</div></div>`,
    "AI에게 <b style='color:#E2E8F0'>끝난 모습의 기준</b>을 먼저 알려 주기"
  ),
  "근거 대조": wrap(
    "🧾 영수증 대조하듯 맞춰 보기",
    flow([
      { i: "🤖", t: "AI 답", s: "“지원금 100만 원”", c: "#475569" },
      { i: "📄", t: "공식 공고", s: "원문 · 링크 · 날짜", c: AMB, sc: AMB },
      { i: "✅", t: "일치 확인", s: "그다음에 사용", c: OK, sc: OK },
    ]),
    "<b style='color:#E2E8F0'>숫자·규정·최신 정보</b>는 꼭 원문과 대조"
  ),
  "출력 형식": wrap(
    "🍱 같은 재료, 다른 그릇",
    row([
      card({ i: "📋", t: "목록", s: "빠르게 훑기" }),
      card({ i: "📊", t: "표", s: "비교할 때", c: SKY, sc: SKY }),
      card({ i: "✉️", t: "이메일 초안", s: "바로 보내기" }),
    ]),
    "“<b style='color:#E2E8F0'>표로, 3열로</b>”처럼 결과 모양을 먼저 정하기"
  ),
  "모델": wrap(
    "🧑‍🍳 AI 모델 = 주방장 고르기",
    row([
      card({ i: "⚡", t: "빠른 모델", s: "짧은 초안<br>저렴함" }),
      card({ i: "⚖️", t: "균형 모델", s: "대부분의 일", c: SKY, sc: SKY }),
      card({ i: "🧠", t: "깊은 모델", s: "어려운 검토<br>느리고 비쌈", c: PUR, sc: PUR }),
    ]),
    "속도·비용·글쓰기·코딩 강점이 다름 → <b style='color:#E2E8F0'>일에 맞춰</b> 고르기"
  ),
  "추론 강도": wrap(
    "🎛 생각 다이얼",
    `<div style="display:flex;width:100%;max-width:360px;margin:0 auto;border-radius:999px;overflow:hidden;font-size:11px;font-weight:800">` +
      `<div style="flex:1;background:#1E293B;padding:8px 0">낮음</div><div style="flex:1;background:#4C1D95;padding:8px 0">중간</div><div style="flex:1;background:#7C3AED;padding:8px 0">높음</div></div>` +
      `<div style="display:flex;width:100%;max-width:360px;margin:8px auto 0;font-size:10px;color:#94A3B8"><div style="flex:1">🍜 메뉴 추천</div><div style="flex:1">✍️ 글 다듬기</div><div style="flex:1">🐞 버그 원인 찾기</div></div>`,
    "어려운 일일수록 오른쪽 · 대신 <b style='color:#E2E8F0'>느리고 비쌈</b>"
  ),
  "컨텍스트 압축": wrap(
    "🗜 긴 회의록을 한 장으로",
    flow([
      { i: "📜", t: "긴 대화", s: "100쪽 분량", c: "#475569" },
      { i: "🗜", t: "압축", s: "핵심만 남기기", c: AMB, sc: AMB },
      { i: "📝", t: "한 장 메모", s: "목표·결정·할 일", c: OK, sc: OK },
    ]),
    "새 대화에 <b style='color:#E2E8F0'>메모를 붙여</b> 이어 가기"
  ),
  "로컬 실행과 클라우드 실행": wrap(
    "🏠 내 주방 vs 🏢 외부 주방",
    row([
      card({ i: "💻", t: "로컬 실행", s: "내 컴퓨터에서<br>내 파일 바로 사용<br>끄면 멈춤", w: 150 }),
      `<div style="align-self:center;color:#FBBF24;font-weight:800;font-size:12px">vs</div>`,
      card({ i: "☁️", t: "클라우드 실행", s: "인터넷의 다른 컴퓨터<br>켜 두지 않아도 됨<br>필요한 파일은 연결해 줌", c: "#2DD4BF", sc: "#2DD4BF", w: 150 }),
    ], 10),
    "어디서 돌든 <b style='color:#E2E8F0'>파일·권한 범위</b>를 먼저 확인"
  ),
  "쿼리 파라미터": wrap(
    "🔗 주소 뒤에 붙인 조건 메모",
    `<div style="border:1.5px solid #334155;border-radius:10px;padding:10px 12px;background:#0B1220;font-size:13px;font-weight:700;display:inline-block;max-width:100%;box-sizing:border-box;word-break:break-all">/자료실<span style="color:#FBBF24">?</span><span style="color:${SKY}">주제=AI</span><span style="color:#FBBF24">&amp;</span><span style="color:${OK}">정렬=최신</span><span style="color:#FBBF24">&amp;</span><span style="color:${PUR}">개수=10</span></div>` +
      `<div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:10px">${chip("무엇을: AI", SKY)}${chip("어떻게: 최신순", OK)}${chip("몇 개: 10", PUR)}</div>`,
    "<b style='color:#FBBF24'>?</b> 뒤부터 조건 시작 · 조건끼리는 <b style='color:#FBBF24'>&amp;</b>로 이어 붙임"
  ),
  "빠른 전진 / 비빠른 전진": wrap(
    "🌿 한 줄이냐, 갈림길이냐",
    row([
      `<div style="border:1.5px solid ${OK};border-radius:12px;padding:10px 6px;flex:1 1 0;min-width:0;max-width:170px;background:#0B1220"><div style="font-size:11px;font-weight:800;color:${OK}">빠른 전진</div>` +
        `<svg style="width:100%;max-width:140px" height="44" viewBox="0 0 140 44"><line x1="10" y1="22" x2="130" y2="22" stroke="${OK}" stroke-width="3"/><circle cx="15" cy="22" r="6" fill="${OK}"/><circle cx="55" cy="22" r="6" fill="${OK}"/><circle cx="95" cy="22" r="6" fill="${OK}"/><circle cx="128" cy="22" r="6" fill="#FBBF24"/></svg>` +
        `<div style="font-size:10px;color:#94A3B8">갈림길 없음 → 책갈피만 앞으로</div></div>`,
      `<div style="border:1.5px solid ${AMB};border-radius:12px;padding:10px 6px;flex:1 1 0;min-width:0;max-width:170px;background:#0B1220"><div style="font-size:11px;font-weight:800;color:${AMB}">비빠른 전진</div>` +
        `<svg style="width:100%;max-width:140px" height="44" viewBox="0 0 140 44"><path d="M15 12 L55 12 L95 12 M55 12 L95 34" stroke="${SKY}" stroke-width="3" fill="none"/><path d="M95 12 L128 22 M95 34 L128 22" stroke="#FBBF24" stroke-width="3" fill="none"/><circle cx="15" cy="12" r="6" fill="${SKY}"/><circle cx="55" cy="12" r="6" fill="${SKY}"/><circle cx="95" cy="12" r="6" fill="${SKY}"/><circle cx="95" cy="34" r="6" fill="${PUR}"/><circle cx="128" cy="22" r="7" fill="#FBBF24"/></svg>` +
        `<div style="font-size:10px;color:#94A3B8">두 갈래 → 합치기 기록 추가</div></div>`,
    ], 12),
    "갈라진 작업이 있으면 <b style='color:#E2E8F0'>두 기록을 함께 남기는 합치기</b>가 필요"
  ),
  "MIME": wrap(
    "🏷 메일 속 물건마다 붙는 포장 라벨",
    row([
      card({ i: "✉️", t: "본문", s: "text/html<br>→ 글로 열기", c: SKY, sc: SKY }),
      card({ i: "🖼", t: "사진", s: "image/png<br>→ 그림으로 보기", c: PUR, sc: PUR }),
      card({ i: "📎", t: "첨부", s: "application/pdf<br>→ PDF로 열기", c: AMB, sc: AMB }),
    ]),
    "라벨 덕분에 받는 쪽이 <b style='color:#E2E8F0'>알맞은 방법으로</b> 연다"
  ),
  "타임아웃과 재시도": wrap(
    "📞 너무 오래면 끊고, 잠시 뒤 다시",
    flow([
      { i: "📞", t: "요청", s: "주문 전화" },
      { i: "⏱", t: "타임아웃", s: "10초 지나도<br>응답 없음", c: RED, sc: RED },
      { i: "🔁", t: "재시도", s: "잠시 뒤 1번 더", c: OK, sc: OK },
    ]),
    "⚠️ 무작정 반복하면 <b style='color:#E2E8F0'>같은 주문이 두 번</b> — 중복 방지 표시와 함께"
  ),
  "예약 실행": wrap(
    "⏰ 알람시계 자동화",
    flow([
      { i: "⏰", t: "정해진 시각", s: "매주 월 09:00", c: AMB, sc: AMB },
      { i: "▶️", t: "자동 시작", s: "사람 클릭 없이" },
      { i: "📊", t: "결과 + 알림", s: "보고서·점검 완료", c: OK, sc: OK },
    ]),
    "사람이 잊어도 <b style='color:#E2E8F0'>정해진 시간에 꼬박꼬박</b>"
  ),
};
