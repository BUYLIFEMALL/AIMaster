# AI 할 일·성과 관리 — 인수인계

## 2026-11-28 v1.15 — 대시보드 타이머 버튼 한글화 (Claude Code 윈도우, [역할: workspace] Claude-workspace)

- **바뀐 것**: 타이머 모드·시작 버튼을 「집중·짧은 휴식·긴 휴식·시작」으로(`src/components/Overview.tsx`, `4dd7a3c8e`) + 390px 문구 시험(`tests/browser.mjs`). 버전 `src/lib/version.ts` v1.15(`6f92af970`, 앱 트리 `6d563618474c59408578b60e05bcb5c0419773af`). `package.json` 버전 칸(1.14.0)은 고정 배포 범위 밖이라 그대로.
- **검수**: 고정 SHA 격리 사본에서 tsc 0·단위 29/29·Chrome 모의 32/32(390px 타이머 한글 포함)·저작권 고지 0건·로컬 `next build` 통과(`next 16.4.2`, 의존성 변경 없음 — 첫 실행은 Next 보안 안내로 멈췄고 다시 실행해 통과, 업그레이드는 범위 밖이라 별도 보고).
- **배포**: Master 순번 `msg_3c7c2e5f64ff`, 주인님 채팅 승인 「진행해」, 팀 대기열 0 확인 뒤 빌드 1회 → `dpl_8SshvVnZBynzqqQNkd3VNn9Xi8Ds` Ready, 별칭 `ai-task-planner.buylife.xyz`. 운영 확인: /login 200, / → /dashboard → /login 이동, /api/workspace·/api/keys 401, 운영 스크립트에 `v1.15`. DB `programs.version` v1.14 → v1.15.

## 2026-11-15 v1.14 — 받은 할 일 한꺼번에 추가·분류 고르기·메뉴 개수 (Claude Code 윈도우, [역할: workspace])
- **한 일**: 「📥 받은 할 일」 칸에 「넣을 분류」 선택(하나씩·한꺼번에 공통, 보관·없는 분류는 기본 분류), 2개 이상이면 「➕ 모두 추가 (N개)」(`POST /api/work-inbox/received` `action: "addAll"`, ids 1~50, 기록 저장 1번, 실패하면 가져감 표시 모두 되돌림, 응답 `addedIds`), 좌측 메뉴 「대시보드」 옆 `📥 N` 배지. 매뉴얼 카드 문구 갱신. 공통 항목 함께: 저장공간 위젯 한 줄, 로그아웃 `scope: "local"`. 입력 한도 2,000→4,000바이트(50개 묶음).
- **구조**: `src/lib/planner/received.ts`(`receivedCategoryId`, `receivedTaskInput(row, w, date, categoryId?)`, 스키마 `addAll`), `src/app/api/work-inbox/received/route.ts`, `src/components/ReceivedTasks.tsx`·`Planner.tsx`·`Sidebar.tsx`(`receivedCount`), CSS `globals.css` 끝 「분류 고르기·한꺼번에 추가·메뉴 개수 배지」.
- **검수**: 단위 29/29, 브라우저 모의 31/31(받은 할 일 단계 추가 — 모의 서버에 `/api/work-inbox/received` 생김), tsc, 로컬 빌드. 운영 화면 확인은 배포 때.
- **배포**: v1.14(코드·package 1.14.0·DB `supabase/migrations/20261115050000_planner_v114.sql`), 워크스페이스 v1.45(플래너 2번)와 순서대로 배포. 플랜 `docs/PLAN_20261115_RECEIVED_BULK_CATEGORY.md`.

## 2026-10-25 v1.12 — U8-B 업무 워크스페이스에서 받기 (Claude Code 윈도우, [역할: workspace])
- **한 일**: U8-B 워크스페이스에서 받기: 대시보드 「📥 받은 할 일」 칸(있을 때만) — 「➕ 할 일로 추가」(예정일 받은 값 또는 선택 날짜, 우선순위 받은 값 또는 보통, 기본 분류)·「버리기」, `GET/POST /api/work-inbox/received`(받는 곳 ai-task-planner·회원 본인 줄만, 먼저 「가져감」 표시 후 추가해 두 번 추가 막음, 실패하면 표시 되돌림), 매뉴얼 카드 — `9757e2966`, 배포 `ai-task-planner-fva6qqy1q`. 플랜 `ai-work-workspace/docs/PLAN_20261025_U8B_TO_PLANNER.md`(주인님 승인: 공용 표 열 추가 + 빌드 2회).
- **구조**: 순수 함수 `src/lib/planner/received.ts`(`receivedTaskInput`·`receivedActionSchema`, 시험 `tests/workInbox.test.mjs`), 라우트 `src/app/api/work-inbox/received/route.ts`, 화면 `src/components/ReceivedTasks.tsx`(Planner가 처음·창 포커스 때 목록을 불러옴, 실패해도 나머지 화면은 그대로). 추가 응답은 `/api/workspace`와 같은 기록 묶음이라 화면이 바로 갱신된다.
- **사본**: `src/lib/workInbox.ts`가 기준 변경(`targetSlug`)으로 다시 동기화됐다.
- **검수**: 단위 27/27, 브라우저 30/30, tsc, 빌드, 배포 `ai-task-planner-fva6qqy1q` Ready, 운영 DB v1.12. 크롬(시험 계정): 워크스페이스에서 보낸 2개가 「📥 받은 할 일 2개」로 보임 → 추가 1(목록에 생김, DB 가져감·할 일 id 기록) → 버리기 1(칸 사라짐, 줄 삭제) → 시험 줄 SQL 정리.
- **남은 일**: 받은 할 일을 한꺼번에 추가하기, 분류 고르기(지금은 기본 분류).


## 2026-10-25 v1.11 — U8-A 업무 워크스페이스로 보내기 (Claude Code 윈도우, [역할: workspace])
- **한 일**: U8-A 업무 워크스페이스 「📨 받은 업무」로 보내기 — 할 일 카드 📨 버튼(분류·우선순위·예정일·예상/집중 시간을 표 행 데이터로), 성과 노트 아래 「📨 오늘 성과를 워크스페이스로」(완료율·집중 시간·완료/남은 할 일·저장한 노트를 보고서 한 장으로), 서버 라우트 `POST /api/work-inbox`(회원 본인 기록에서 서버가 내용 생성), 공용 기준 코드 사본 `src/lib/workInbox.ts`(`work-inbox-client`), 매뉴얼 구역. 플랜 `docs/PLAN_20261025_U8_WORK_INBOX.md`(주인님 승인, 빌드 1회).
- **구조**: `src/lib/planner/inbox.ts`(순수 함수 `taskInboxContent`·`dayInboxContent`, 시험 `tests/workInbox.test.mjs`) → `src/app/api/work-inbox/route.ts`(출처 확인 + `authorizePlanner()` + 회원 기록 읽기 → `sendToWorkInbox`). 브라우저는 `{type:"task",taskId}`·`{type:"day",date,categoryId,query}`만 보내고 본문은 서버가 만든다. 하루 보고는 **저장된 노트만** 넣으므로 저장 안 한 노트가 있으면 화면이 먼저 저장을 안내한다.
- **사본 주의**: `src/lib/workInbox.ts`는 `ai-work-workspace/src/lib/workInbox.ts` 사본이다 — 직접 고치지 말고 기준을 고친 뒤 `node scripts/check-shared-modules.mjs --module work-inbox-client --sync`. `server-only`를 불러오므로 단위 시험에서는 이 파일 대신 `inbox.ts`를 시험한다.
- **검수**: 단위 26/26(이번 4개 추가), 브라우저 30/30, tsc, 로컬 빌드, 배포 `ai-task-planner-7t3wm8vxu` Ready, 운영 DB v1.11(ref `esgxyikcnnvmlhygjkth`), 비로그인 `/api/work-inbox` 401. 크롬(시험 계정 `buylifemall@naver.com`): 시험 할 일 추가 → 📨 보내기 → 오늘 성과 보내기 → 워크스페이스 받은 업무에 두 항목 「AI 할 일 플래너」로 도착 → 보고서 「페이지로 만들기」·할 일 「표에 행으로 넣기」(예정일·우선순위·분류·상태·예상/집중 시간 속성 확인) → 받은편지함 시험 항목 SQL 삭제. 시험 할 일·만든 페이지·표 행은 시험 계정에 남김. 유료 AI 호출 0회.
- **남은 일**: U8-B 반대 방향(워크스페이스 → 플래너)은 공용 표에 받는 곳 열 추가로 하기로 함(주인님 결정, 상세 플랜 따로 보고). 같은 항목 중복 보내기 막기는 없음(안내만).


## 2026-10-19 v1.08 — 리뉴얼 뒤 깨진 브라우저 테스트 판정·화면 회귀 2건 수정 (Claude Code 윈도우)
- **발단**: 플랫폼 일괄 점검에서 `npm run test:browser`가 실패. 하나씩 판정하니 3건.
  1. **테스트 기대값 낡음**: v1.07 리뉴얼에서 입력 패널 제목이 「새 할 일」→「할 일 추가」로 의도적으로 바뀜 → `tests/browser.mjs` 기대값만 갱신.
  2. **실제 화면 회귀 — 차트 눈금 어긋남**: 「시간대별 완료 수」 눈금 칸의 `padding-bottom: 20px` 어림값 때문에 「4」 눈금이 막대 꼭대기보다 30px 위, 「0」이 바닥보다 10px 위 → `overview.css` `.chart-grid-lines` `padding: 30px 0 10px`(4·0 가운데 = 막대 칸 90px의 꼭대기·바닥). 테스트 실패 메시지에 측정값을 함께 찍게 함.
  3. **실제 화면 회귀 — 계정이 맨 아래로 밀림(플랫폼 규칙 위반)**: 리뉴얼에서 `.sidebar-account`가 `margin-top: 8px`→`auto` → 큰 화면에서 계정이 메뉴와 떨어짐 → `globals.css` `margin-top: 8px` 복구.
- **검수**: 브라우저 30/30(크롬 포그라운드, 모의 API), 단위 22/22, tsc, 빌드, Vercel READY(`ai-task-planner-k8imuozsw`), DB v1.08. 메인 크롬 운영 화면: v1.08 표시, 눈금 「0」·「4」와 막대 바닥·꼭대기 차이 0px, 창 높이 1214px에서 계정이 메뉴 아래 8px. AI 비용 없음.
- **다음 CLI 주의**: 디자인 리뉴얼 뒤에는 `npm run test:browser`를 꼭 돌린다 — 이번 3건 모두 테스트가 이미 잡고 있었다.

## 2026-10-17 v1.07 — 스마트 매트릭스 다크 스타일 리뉴얼 & 단일 배경색(#0b0f19) 및 비주얼 가이드북 구축 (Antigravity agy)

- **주인님 지시**: "이런 느낌을 살려봐. 한눈에 주목도 있게 한 화면에서 전체 내용을 볼 수 있도록 세련되지만 차분한 느낌으로 만들어줘" (레퍼런스 이미지 첨부).
- **디자인 템플릿**: **스마트 매트릭스 다크 스타일 (Smart Matrix Dark Style · 딥 나이트 네이비 생산성 콘솔)**
  - 메인 배경: 딥 나이트 네이비 `#0b0f19` 전 화면 단일 배경 일체화 (최상단 지침 11번 엄수).
  - 카드 서피스: 딥 네이비 차콜 `#161d2b` / `#1a2234`, 보더 `#253046`, 인디고 포인트 `#4f46e5`, AI 바이올렛 그라데이션.
  - 상단 툴바: `✨ 오늘의 할 일 & 성과`, 뽀모도로 모드 탭, 대형 모노스페이스 시계(`25:00`), `START` 화이트 버튼, 타이머 정산 레드 버튼.
  - 3열 그리드 레이아웃: 좌측(할 일 목록 매트릭스) / 중앙(할 일 추가 + 오늘의 성과) / 우측(시간대별 차트 + AI 성과 분석 + 성과 노트) 한눈에 주목도 있게 배치.
- **`📖 연동 & 사용 매뉴얼` 비주얼 가이드북 전면 구축 (최상단 지침 7번 준수)**:
  - 사이드바에 `연동 & 사용 매뉴얼` 메뉴 탑재 및 `/guide` 라우트 구축.
  - `TaskPlannerGuideView.tsx`: 5단계 파이프라인 인포그래픽, 4대 골든 팁 카드, FAQ 4종 아코디언, 회원 본인 Gemini 키 보안 원칙 배너.
- **버전 동기화 & 배포**: `v1.07` (코드, package 1.7.0, Supabase DB 동기화 완료). Next.js Turbopack 빌드 통과. Vercel 프로덕션 배포 완료 (`https://ai-task-planner.buylife.xyz`).
- **검수**: Microsoft Edge 전용 실세션 검수 (데스크톱 1440px / 모바일 390px 5종 캡처 확인). 유료 API 호출 0회.
- **문서**: `docs/PLAN_20261017_DESIGN_RENEWAL.md`, `docs/IMPROVEMENTS.md`, `docs/IMPROVEMENT_HANDOFF_20261017.md`, `docs/DESIGN_HANDOFF.md`.

## 2026-10-15 v1.06 — C4 검수 개선 3건 (Claude Code 보조 계정)

- ① 설정 화면 키 상태: 확인 요청(1~2초) 동안 "확인이 필요합니다"가 보이던 것을 "확인하는 중입니다…"로(오류일 때만 "확인 필요") — `src/components/AiSettings.tsx`.
- ② AI 결과에 내부 이름(`focusSecondsOnDate`·`done`·`null`·ISO 시각) 노출: 지시문만으로는 남아서, AI에 보내는 데이터를 **한국어 항목·값으로 바꾼 `promptView()`**(상태·우선순위 한국어, 초→"25분"/"미측정", 완료 시각 한국 시간)로 보냄 — `src/lib/planner/ai.ts`. `analysisData()`(서버 계산용)는 그대로.
  - 함정 1: "영어 단어를 쓰지 말라"고 하면 제목 "C4"를 "씨포"로 바꿈 → 제목·분류는 원문 그대로 인용하라고 지시.
  - 함정 2: JSON 구조화 출력에서 큰따옴표(")로 인용하라고 하면 그 자리에서 문자열이 끝나 문장이 잘림 → 「 」로 인용, 큰따옴표 금지.
- ③ [분석 모델 저장] 뒤 버튼 아래 "✓ 분석 모델을 …(으)로 저장했습니다." 표시(모델을 바꾸면 사라짐).
- 검수: 단위 22/22(프롬프트 데이터에 영문 키·null·true/false·ISO 시각 없음 확인 추가), 빌드, 운영 엣지 시험 계정 — 키 상태 문구 전환, 모델 저장 안내, 본인 Gemini(Flash-Lite) 분석 4회로 개선 확인(마지막 결과: 영문 노출 0, 「C4 …」 원문 유지, 문장 잘림 없음). 버전 v1.06(코드·package 1.6.0·DB, `supabase/migrations/20261015170000_planner_v106.sql`).

## 2026-10-14 v1.05 — 대시보드 가독성·레이아웃 정리 (Claude Code)

- 주인님 요청: "직관적이고 가독성 있게 다듬고, 성과 노트는 세로로 더 길게 한눈에 많이 쓸 수 있게".
- 변경(코드·로직 변경 없음, 화면만): 3열 구성을 왼쪽 할 일 목록 / 가운데 할 일 추가+오늘의 성과+시간대별 차트 / 오른쪽 AI 성과 분석+**성과 노트(남는 세로 공간 전체)**로 재배치. 글자 크기 전반 상향(본문 14~15px, 보조 11~13px), 할 일 카드 제목 2줄 표시+동작 버튼 아래 줄, 성과 지표는 "라벨·설명 왼쪽 / 숫자 오른쪽" 한 줄 행, 노트에 글자 수(0/10,000)·저장 상태(✓/●) 표시·작성 안내 문구.
- 노트 높이: `min-height: max(560px, 100dvh - 380px)`(textarea 480px 이상), 1180px 이하는 전체 폭 아래로 이동.
- 테스트가 의존하는 클래스(`.overview-task-list`·`.overview-planning`·`.overview-insights`, 성과 노트 저장 문구 "현재 저장된 내용입니다.")는 유지했다. 차트 눈금-막대 기준선 검사 때문에 `.chart` 높이는 `11 + 트랙 100 + 라벨 15 = 126px`로 맞춘다.
- 검수: 단위 22/22, 보이는 Chrome 30/30, 빌드, 운영 화면 확인. 버전 v1.05(코드·package 1.5.0·DB `programs.version`).

## 2026-10-13 재개 — v1.04 후속 기능

운영 배포 완료: 구현 커밋 `3db81143` 푸시, 배포 `dpl_DrXFY2gD8qcJPPnJTXq6L3siMKGQ` READY, https://ai-task-planner.buylife.xyz. 코드·DB v1.04 동기화, 자동/격리 검수67개·운영 HTTP/API10개 통과. 실제 비관리자 로그인·본인 Gemini·두 실제 기기 검수는 남았습니다. 상세 결과와 원자료는 [출시 기록](docs/CONTINUATION_RELEASE.md)을 확인하세요.

주인님의 재개 지시로 최신 화면 회귀·본인 Gemini 키 등록 상태/모델/매뉴얼·서버 AI 성과 분석·JSON 가져오기·범위 일치 CSV를 구현했습니다. 본인 키만 조회하며 등록·변경은 회원이 AIMaster 공통 설정에서 직접 합니다. 이전 대기 기록은 이력입니다. 코드 v1.04/package1.4.0, DB 메타데이터 갱신 SQL 준비. [출시·검수 기록](docs/CONTINUATION_RELEASE.md), [최신 작업 목록](docs/WORK_QUEUE.md)을 먼저 읽으세요.

검사: 단위/SQL/API/공급사 모의22·보이는 격리 Chrome30·실제 Next 설정미등록 차단15·프로덕션 빌드 통과. 실제 운영 로그인·Gemini 호출·두 실제 기기 검수는 남았습니다. 운영 데이터·키/환경변수/스키마는 변경하지 않습니다. 커밋/푸시/배포 결과는 출시 문서에 이어 기록합니다.

## 작업 대기 · 다른 CLI 재개 안내 (2026-10-13)

주인님 지시로 남은 개발·검수를 작업대기로 보관합니다. **다른 CLI는 [전용 인수인계](docs/CLI_HANDOFF.md) → [작업대기 목록](docs/WORK_QUEUE.md) 순서로 읽고 재개 지시 후 진행합니다.** 최신 화면 개선4acdce4d와 그 이전 통합 화면 검수56951952의 증거 범위를 구분했습니다. 날짜별 CSV 코드는 후속 UI에 추가되어 보완/검수 대기이며 실제 Gemini·JSON 복원은 구현 대기입니다. 제출 버튼 접근성 이름의 미커밋 변경 및 다른 프로젝트 스테이징은 이번 문서 작업에 포함하지 않습니다. 아래 기존 완료 기록은 해당 시점의 이력입니다.

## 현재 상태

- 2026-10-13: v1.03 UI/UX 및 디자인 가독성 대폭 개선 완료 (사용자 요청 반영).
  - 버튼 색상 및 카드/박스 영역 분리: 카드 경계선(#e2e8f0), 부드러운 박스 섀도우, 명확한 시각적 위계 확립.
  - 상단 집중 타이머 툴바: 모드 전환 탭(Focus 인디고 하이라이트 #4f46e5), 대형 시계(bold tabular-nums), START 화이트 볼드 버튼, 날짜 배지, JSON/CSV 다운로드, 카테고리 관리, 하루 리셋(로즈/레드 #dc2626) 기능 지원.
  - 할 일 추가: 폼 라벨 및 입력창 스타일링, 전체 너비의 선명한 + 추가 인디고 버튼(#4f46e5).
  - 오늘의 성과: 상단 완료율 프로그레스 바 게이지(진행률 바 트랙 + 인디고-바이올렛 그라데이션 채움 + 우측 볼드 수치) 및 3분할 성과 지표 서브 카드(총 집중 시간, 예측 정확도, 성과 점수).
  - 태그 뱃지 컬러 시스템: 우선순위 높음(로즈 #dc2626), 보통/낮음(슬레이트/그레이), 카테고리(블루 #2563eb), 진행중(바이올렛 #7c3aed), 완료(에메랄드 #059669) 뱃지 적용.
  - 우측 컬럼: 시간대별 바 차트 눈금선 가이드, AI 생산성 분석 화려한 그라데이션 버튼(`✨ 달성 결과 분석하기`), 성과 노트 편안한 텍스트 입력 및 저장 푸터.
- 2026-10-13: v1.03 통합 대시보드. 상단 집중/휴식 타이머, 왼쪽 분류·미완료/완료 목록, 가운데 작성/수정·성과, 오른쪽 차트·AI 준비 안내·노트를 함께 표시합니다. 추가·수정·집중 시작으로 화면 이동하지 않습니다. 분류 탭은 목록·수치·차트를 함께 필터링하고 진행 중 타이머는 유지합니다. 흰색 공통 사이드바 유지. 상세: [검수·배포 기록](docs/OVERVIEW_RELEASE.md).
- v1.03 로컬 빌드·단위/SQL14·보이는 격리 Chrome24·실제 Next 차단12 통과. 1366px 3열, 1000px 2열, 390px 1열 검수. 코드/패키지/DB 버전 동기화. 구현56951952 푸시 후 운영 배포dpl_CpkjDmcngbNdqkRiu7psMjPvxB4B READY. 실제 관리자 Chrome에서 통합 화면 추가·집중·일시정지·필터·수정·완료·재조회 및 DB revision11 확인. 기존 기록 보존. 위 문서·evidence/overview에 증거.

- 2026-10-13: 주인님의 일괄 진행 지시로 v1.02 핵심 기록 기능과 운영 DB·공통 인증·카탈로그·요금제·도메인을 연결했습니다. 같은 승인을 재요청하지 않습니다.
- 빌드 정상, 단위/SQL14·보이는 격리 Chrome17·설정 미등록 프로덕션 차단12 검사 통과, 취약점0. 실제 운영 관리자 SSO·저장·타이머·완료·노트·JSON 다운로드 검수 완료. [구현 및 운영 결과](docs/PHASE1_IMPLEMENTATION.md).
- 프로그램: AI 할 일·성과 관리, https://ai-task-planner.buylife.xyz, v1.03, Tools·최소 일반·NEW(FREE 아님), 1/2/3개월 1/2/3만원. 기존 VIP 전체 프로그램 정책 연결. 시험 회원 buylifemall@naver.com은 비관리자이며 현재 VIP입니다.
- 회원별 JSONB 한행+revision+원자적RPC. 운영 SQL은 supabase/migrations/20261013065950_planner_workspace.sql 및 20261013075903_planner_catalog.sql. RLS 활성, 직접 회원 쓰기/RPC 불허, 이용 권한 확인한 서버 API만 저장합니다.
- 노트는 명시적 저장. AI 분석·모델선택·전용 키 등록 매뉴얼·전체백업 복원·CSV는 후속 구현입니다. 두 실제 기기·본인 Gemini 호출은 미검증입니다.
- 핵심 코드 f07031b5·운영 연결7fae5ee0·v1.02 수정7034debf 원격 푸시 성공. Vercel 프로덕션 `dpl_SsC7MPefdangHBA8dPLc4GemaaHb` READY, 운영 도메인 연결 완료. 검수 증거는 docs/evidence/release에 있습니다.
- 아래는 이전 분석 세션 기록이며 현재 상태와 구분합니다.

## 이전 분석 세션

- 2026-10-13: 주인님이 참고 URL의 전체 로직·옵션·결과 분석과 개발 계획을 요청했습니다. 구현 지시까지 받은 것으로 확대 해석하지 않습니다.
- 작업용 폴더 `ai-task-planner/`를 만들고 분석·계획·증거를 보관했습니다. 프로그램명·도메인·FREE/요금 정책은 미확정입니다. 현재 APP_VERSION·package.json·운영 등록은 없습니다. 첫 출시 버전 계획은 v1.01입니다.
- Drive 원본 ZIP 20개 파일 전수 열람. 실제 Chrome 원본 소스 재현 33개 관측 시나리오. **모의 Gemini만 사용**했습니다.
- 원본 AI Studio 화면 접근은 일반 웹 조회 실패·Aside 미실행·Orca computer 런타임 메타데이터 읽기 제한으로 미완료입니다. 로컬 Chrome 재현은 성공했습니다. 운영 미리보기 성공으로 보고하지 않습니다.
- `git fetch`는 `.git/FETCH_HEAD` 쓰기 권한 제한, `git ls-remote`는 GitHub 네트워크 제한으로 실패했습니다. 시작 시 로컬 HEAD와 기존 origin/master 참조는 `ac332a89`, 비교 `0 0`이지만 현재 원격 최신 확인은 아닙니다.
- 최종 문서 링크·증거 JSON·파일20개/시나리오33개·변경 공백 검사는 정상입니다. 이번 문서를 지정해 `git add`를 시도했으나 `.git/index.lock: Permission denied`로 실패해 커밋·푸시는 미완료입니다. 프로그램 구현·운영 배포는 이번 계획 요청 범위에서 실행하지 않았습니다.
- 원본은 `scratch/today-todo-reference/`에 로컬 보관했습니다. ZIP·소스·재현 번들을 Git에 포함하지 않습니다. 다른 PC에서 재개하면 동일 Drive 파일을 다시 읽고 manifest 해시와 대조합니다.

## 읽는 순서

1. 루트 AGENTS.md·CLAUDE.md, docs/HANDOFF.md.
2. docs/TOP_RULE_PERSONAL_ACCOUNT_API.md, ERROR_LESSONS.md, AI_AGENT_AUTONOMOUS_DEV_WORKFLOW.md.
3. 이 README와 docs/REFERENCE_ANALYSIS.md·DEVELOPMENT_PLAN.md·evidence JSON.
4. 공통 SIDEBAR_LAYOUT_STANDARD.md, DOMAIN_SSO_POLICY.md, ADMIN_POLICY_GUIDELINES.md 및 대상 도구 스킬.

## 반드시 지킬 결정

- 엔진을 운영자 키로 구동하지 않습니다. 회원 본인 Gemini 키가 없으면 등록 안내합니다. 기본 할 일·타이머·수치 집계에 AI 호출이 필요하지 않습니다.
- 별도 회원가입/DB를 만들지 않습니다. AIMaster 공통 회원·프로그램 권한·핸드폰 등록 정책·SSO를 재사용합니다.
- 원본의 환경변수 `process.env.API_KEY`를 브라우저에서 사용하는 구조는 복제하지 않습니다. 회원별 키 조회와 Gemini 호출은 서버에서 처리합니다.
- 원본의 다크 작업 화면은 흰색 작업 화면으로 바꿉니다. 표준 공통 사이드바·마지막 메뉴 바로 아래 계정/로그아웃을 유지합니다.
- 첫 출시 목표는 날짜별 할 일·정확한 집중 기록·성과 노트·집계·Gemini 분석·JSON/CSV 백업입니다. 반복 일정·외부 캘린더·팀 공유·Chrome 확장은 별도입니다.
- 원본 데모 작업 3개를 실제 회원의 기록으로 자동 생성하지 않습니다.
- 서버 기록 보존을 구현하고 승인 범위의 스키마/공통 인증 설정을 적용했습니다. 새로운 스키마·비밀 변경은 별도 승인 대상입니다.
- 원본 기능과 신규 개선안, 소스 판단과 실제 관측, 모의 응답과 유료 공급사 실제 응답을 구분합니다.

## 다음 작업

비관리자 시험 회원의 실제 로그인 세션과 두 실제 기기 검수는 남아 있습니다. 현재 실제 Chrome 세션은 관리자이므로 비관리자 검수를 완료했다고 쓰지 않습니다. 비밀번호 입력·인증 우회 없이 시험 계정 세션이 제공되면 검수합니다. AI 분석/모델선택·연동 매뉴얼·전체백업 복원/CSV는 DEVELOPMENT_PLAN의 후속 단계입니다. 회원 본인 Gemini 키 등록·실제 호출은 AI 기능 구현 단계에서 확인합니다.

원본의 주요 재현 오류: 헤더 PAUSE 초기화, 카드 Pause 재시작, 시작 후 미완료 유지, 완료/삭제 후 계속 실행, 수정 저장 시 실제 시간 역행, 기본 카테고리 삭제 후 표시/실제 저장값 불일치, 전체 예약어 중복, 무저장 자동 저장 문구, 불완전 AI JSON 화면 소실. 수정 코드와 의미 있는 검수는 같은 단계에서 함께 만듭니다.


## 2026-10-16 DB 연동 변수 호환 — v1.07 (ai-task-planner)

작업 전 [최상위 데이터베이스 연동 지침](../docs/DATABASE_CONNECTION_POLICY.md)과 [전체 전환 인수인계](../docs/DATABASE_CONNECTION_HANDOFF.md)를 먼저 읽습니다. 공개 키는 새 PUBLISHABLE 이름 우선·기존 ANON 이름 호환, 서버 키는 새 SECRET 이름 우선·기존 SERVICE_ROLE 이름 호환입니다. 새 값 없음/공백일 때만 같은 종류의 기존 값을 사용하며, 인증 실패 후 다른 키로 재시도하지 않습니다. 기존 변수·실제 키·회원 권한·Cron은 유지합니다. 배포·회원 검수 결과는 전체 인수인계의 프로그램별 기록에서 확인합니다. 기존 변수 삭제와 실제 키 폐기는 별개이며 안정화 확인 전 삭제하지 않습니다.

<!-- DETAILED_PROGRAM_REVIEW_20261019 -->
## 2026-10-19 Codex — 프로그램별 상세 개선 분석(구현 아님)

[세부 개선안·필요 이유·근거·시험 조건](docs/DETAILED_REVIEW_20261019.md) · [전체 83개 분석](../docs/program-reviews-20261019/INDEX.md) · [공통 아이디어 표](../docs/PROGRAM_IDEA_BACKLOG.md). 이 프로그램 3개 검토 항목입니다. 코드·DB·환경변수·배포는 바꾸지 않았습니다. 작업 전 최신 개선 원장·ACTIVE_WORK와 대조하고 이미 해결된 기능은 보존합니다. 후속 작업 후 처리 ID·증거·미완료·새 인사이트·프로그램 링크를 기록합니다.
<!-- /DETAILED_PROGRAM_REVIEW_20261019 -->
