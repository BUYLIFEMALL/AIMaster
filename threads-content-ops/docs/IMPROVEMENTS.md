# Threads 콘텐츠 운영 자동화 — 개선사항 백로그 및 제안 (IMPROVEMENTS.md)

> **🧪 쓰레드(design·sns) 담당께 — v2.31 접근성 남은 2건 (2026-12-10, Claude-mactest `CC-QA-MAC-01`, 정적 검수, 미구현 제안)**: IMP-04~08 버튼·탭·날짜 칸·토글은 44px·ARIA 통과. 남은 것 ① 보관함 글 카드 「카테고리 변경」 칩(`app/threads-content-ops/DraftComposer.tsx:311`, `py-0.5 text-xs`) 누르는 높이 약 22px — 칩에 `min-h-11`만 더하면 덮고 있는 투명 select도 함께 커짐 ② 이미지 미리보기 창 2곳(`DraftComposer.tsx:525`, `AttentionComposer.tsx:641`)이 열릴 때 창 안으로, 닫힐 때 여는 버튼으로 포커스를 옮기지 않음 — 카테고리 관리 창과 같은 `ref` + `requestAnimationFrame(...focus())` 방식 제안. 근거: `.ai/results/THREADS-IMP04-08-CC-QA-MAC-01.md`. 브라우저 실측(Tab 포커스 가두기)은 미실행.

> **검수 대기 · 미배포 (2026-11-26, Codex(Blog), Master `msg_3f8f590ce593`·`msg_762b62bdd693`)** — 웹 「떡상 콘텐츠 수집」의 Perplexity 수동 검색에 Sonar Pro 기본 방식, Search API, Search API + 선택 모델을 연결했습니다. 브라우저에서 같은 회원을 확인한 뒤 글감과 카테고리를 표시합니다. 설정 링크로 이동하면 같은 탭에서 주제와 저장 카테고리를 한 번 복원하고, 회원이 다시 눌러야 수집합니다. 모델 목록은 설정 버튼을 눌러 회원 본인 키로 확인합니다. 모의·회귀 52/52, TypeScript, 0번 규칙 고지 확인. 맥미니 검수 대기.

> **🗓️ 보관 규칙 「발행 1년 · 생성만 30일」 적용 요청 — 쓰레드(design) 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시)**: 발행 글이 지금 무기한 → 발행 1년 뒤 삭제 추가, 미디어(`lib/mediaCleanup.ts`)는 발행 글 것을 1년 제외. 관리자·시험 계정(`retention_exempt`) 열외 유지. 다음에 이 프로그램을 손댈 때 적용하고, 끝나면 `docs/TOP_RULE_PERSONAL_ACCOUNT_API.md` §8 「모든 발행형 프로그램 공통」 줄 비고에 「적용: threads-content-ops vX.YY(날짜)」를 적어 주세요. 전체 표·공통 주의: `docs/HANDOFF_20261111_RETENTION_PUBLISH_1Y.md`
> **❌ 위 「발행 1년」 요청 취소 (2026-11-11 주인님 최종 결정, 세션 `claude-win-rea`)**: 일반 회원은 **발행 여부와 상관없이 30일**, 연장은 **저장 구독·등급·관리자 지정**으로 DB가 자동 처리한다(연장 회원은 `profiles.retention_exempt`가 매일 자동으로 켜짐, 기간 초과 파일은 메인 사이트 중앙 정리). **이 프로그램의 30일 정리 코드는 지금처럼 「`retention_exempt` 회원 제외」만 유지하면 되고 발행 1년 조건을 넣지 않는다.** 근거: `docs/TOP_RULE_PERSONAL_ACCOUNT_API.md` §0 ⚠️ 최종 개정, `docs/PLAN_20261111_MEMBER_STORAGE_QUOTA.md`.

> **📨 운영 담당께 — 쿠팡 여러 경로 검색 함수가 공용 사본에 들어왔습니다 (2026-11-16, Claud(ecommerce) `claude-win-sdp`)**: 공용 기준 `affiliate-clients/coupangApi.ts`(기준 쇼핑제휴)에 `getCoupangGoldbox`·`getCoupangBestCategory`·`getCoupangPl`이 추가돼 `lib/affiliate-clients/coupangApi.ts` 사본에 `--sync`로 반영됐습니다(기존 `searchCoupangProducts` 결과 모양은 그대로, 운영 동작 변화 없음, tsc 통과). 운영 화면에서도 골드박스·카테고리 베스트·쿠팡 PL을 쓰려면 쇼핑제휴의 `src/lib/coupang/productSelection.ts`(threads-auto MIT 이식, 합치기·로켓 필터·등록 상품 제외)와 `searchCoupangMultiSourceAction`(`src/lib/actions/products.ts`)를 참고해 붙여 주세요. 사본 배포는 운영의 다음 배포 때 함께 나가면 됩니다.
> **✅ 로컬 반영 완료 (2026-12-01, `agy-design` `AG-UI-01`, 미배포 대기)**: `lib/coupang/catalog.ts`·`lib/coupang/productSelection.ts`(MIT 출처 유지), `web-actions.ts` `searchCoupangMultiSourceForSources`(기존 `searchCoupangForSources` 유지), `SourceQueue.tsx` 쿠팡 4경로 토글(키워드·골드박스·카테고리 베스트·쿠팡 PL)·로켓/이미 등록 상품 제외·44px 터치 영역 UI, `tests/coupang-selection.test.mjs` 반영 완료. `npm test` **52/52 PASS**, `tsc --noEmit` **0**, 0번 규칙 고지 누락 0. (타 세션 미커밋 `ViralCategoryManager.tsx`·`ViralCollector.tsx` 미접촉, 실 API 호출·배포 0)

> **관리 지침**: [`docs/IMPROVEMENT_HANDOFF_POLICY.md`](../../docs/IMPROVEMENT_HANDOFF_POLICY.md) 준수  
> **최초 작성일**: 2026-10-16  
> **작성 에이전트**: Antigravity CLI (`agy`)  
> **프로그램**: `threads-content-ops` (현행 `v1.97`)  
> **목적**: 작업 중 발견된 오류, UX 불편점, 기능/성능 개선사항을 체계적으로 누적 관리하여 모든 CLI(Antigravity, Codex, Claude Code)가 단절 없이 이어받아 개발할 수 있도록 함.

> **✅ 배포됨(v2.25, 2026-11-07 디자인 역할 리뉴얼 배포에 함께 나감) — 받은 업무 제목에서 「(광고)」 줄 건너뛰기 (2026-11-06, 커밋 `fcf2dc894`)**: U10 운영 확인에서 쇼핑제휴 글의 첫 줄 「(광고)쿠팡파트너스…」가 워크스페이스 받은 업무·콘텐츠 캘린더 제목이 되는 것을 발견 → `lib/workInboxContent.ts`가 그 줄을 건너뛰고 다음 줄을 제목으로(본문은 그대로, 「(광고)」만 있는 글은 그대로). 시험 4개·tsc. 다음 배포 때 함께(v2.24).

> **✅ v2.23으로 배포됨(2026-11-06, ego 시험 계정: 발행 글 → 워크스페이스 콘텐츠 캘린더 행 확인) (예전 표시: 미배포 대기, 운영 v2.22) — U10 「📨 업무 워크스페이스로 보내기」 (2026-11-06, [역할: workspace] Claude Code 윈도우, 커밋 `7caa31152`, 주인님 허락 「다른 역할 폴더에 보내기 버튼·라우트만」)**
> - 보관함(`?tab=manage`) 글 카드 발행 상태 아래 버튼 → `POST /api/threads-content-ops/work-inbox`(새 `lib/access/checkProgramAccessApi.ts` — 기존 `checkProgramAccess`를 감싼 API용 판, redirect 없음 → 회원 본인 `tco_posts` 행을 서버가 다시 읽음) → 공용 표 `work_inbox`에 `kind: document` + 구조 데이터 `{채널: Threads, 상태, 예약일|발행일(한국 시간), 발행 주소}` → 워크스페이스 「받은 업무」에서 「📅 콘텐츠 캘린더에 넣기」. 제목은 본문 첫 줄 60자. 독립 설치본(`IS_STANDALONE`)은 버튼 숨김·라우트 404.
> - 새 파일: `lib/workInbox.ts`(공용 기준 코드 `work-inbox-client` **사본 — 직접 고치지 말고** 기준 `ai-work-workspace/src/lib/workInbox.ts` 수정 후 `node scripts/check-shared-modules.mjs --sync`), `lib/supabase/admin.ts`(사본이 쓰는 이름 → `service.ts` 재내보내기), `lib/workInboxContent.ts`(순수), `app/threads-content-ops/SendToWorkspaceButton.tsx`, `tests/work-inbox-content.test.cjs`(`npm test`에 포함, 3개 통과). tsc 0.
> - **다음 배포자**: 버전 +0.01(v2.23)·DB `programs.version`, 배포 뒤 시험 계정으로 글 하나 보내기 → 워크스페이스 받은 업무 → 캘린더에 넣기까지 확인(AI 호출 없음). 초안은 날짜가 없어 캘린더 버튼은 안 뜨고 문서로만 받음(설계). 플랜: `ai-work-workspace/docs/PLAN_20261106_U10_CONTENT_CALENDAR.md`.

---

## 1. 개선 과제 총괄 요약표

| ID | 과제명 | 구분 | 우선순위 | 상태 | 관련 핵심 파일 |
|:---:|---|:---:|:---:|:---:|---|
| **IMP-01** | 연동 & 사용 매뉴얼(`/guide`) 메뉴 및 페이지 부재 | UX/기능 | **P0 (긴급)** | ✅ **완료 (v1.96)** | `ContentOpsSidebar.tsx`, `page.tsx`, `UsageGuide.tsx` |
| **IMP-02** | 모바일(375~390px) 뷰포트에서 사이드바 소멸 및 햄버거 메뉴 부재 | UI/반응형 | **P0 (긴급)** | ✅ **완료 (v1.96)** | `ContentOpsSidebar.tsx`, `page.tsx`, `MobileNav.tsx` |
| **IMP-03** | 라이트 테마 내 잔여 다크 텍스트(`text-white`) 및 CSS 덮어쓰기 충돌 | UI/버그 | **P0 (긴급)** | ✅ **완료 (v1.96)** | `page.tsx`, `UsageGuide.tsx`, `ContentOpsSidebar.tsx` |
| **IMP-09** | 사이드바 대시보드 메뉴 검은색 직사각형 바 및 텍스트 묻힘 버그 | UI/버그 | **P0 (긴급)** | ✅ **완료 (v1.97)** | `ContentOpsSidebar.tsx` |
| **IMP-04** | 5단계 파이프라인(수집➔생성➔보관➔계정➔제휴) 프로세스 맵 위젯 부재 | UX/기능 | **P1 (높음)** | 🔄 로컬 완료 (2026-11-27 · 미배포) | `OperationsDashboard.tsx` |
| **IMP-05** | 글 생성 시 실시간 500자 프로그레스 바 및 훅/본문/CTA 가이드 강화 | 기능/편의성 | **P1 (높음)** | 🔄 로컬 완료 (2026-11-27 · 미배포) | `AttentionComposer.tsx` |
| **IMP-06** | 콘텐츠 보관함 내 드래그앤드롭 다중 이미지 업로더 및 카드 미리보기 | 기능/UX | **P1 (높음)** | 🔄 로컬 완료 (2026-11-27 · 미배포) | `DraftComposer.tsx`, `lib/media.ts` |
| **IMP-07** | 예약 발행 캘린더 뷰(월간/주간 타임테이블) 기능 신설 | 기능확장 | **P2 (보통)** | 🔄 로컬 완료 (2026-11-27 · 미배포) | `DraftComposer.tsx`, `ScheduleCalendarView.tsx`, `lib/scheduleCalendar.ts` |
| **IMP-08** | 계정 토큰 만료일 실시간 알림 뱃지 및 원클릭 갱신 가이드 | 편의성/안정성 | **P2 (보통)** | 🔄 로컬 완료 (2026-11-27 · 미배포) | `OperationsDashboard.tsx`, `AccountOperations.tsx`, `TokenExpiryAlert.tsx`, `lib/tokenStatus.ts` |

---

## 2. 세부 과제별 상세 명세

### [IMP-01] 연동 & 사용 매뉴얼(`/guide`) 메뉴 및 페이지 신설
- **발견 근거**:
  - `DESIGN.md` 및 `docs/PROGRAM_DESIGN_STANDARD.md` 불변 지침상 모든 웹 서브프로그램은 좌측 메뉴바에 `📖 연동 & 사용 매뉴얼`을 필수 배치해야 함.
  - 현재 사이드바(`ContentOpsSidebar.tsx`)에는 API키 등록 메뉴만 있고 사용 매뉴얼이 전혀 없었음.
- **영향**: 신규 사용자가 Meta Threads API 앱 연동 방법, 콜백 URL 등록, 6종 페르소나 활용 팁을 전혀 알 수 없어 서비스 이탈 유발.
- **우선순위**: **P0 (즉시 구현)**
- **처리 상태**: ✅ **완료 (v1.96 배포 및 Edge 검수 완료)**
- **관련 파일**:
  - `threads-content-ops/app/threads-content-ops/ContentOpsSidebar.tsx`
  - `threads-content-ops/app/threads-content-ops/page.tsx`
  - `threads-content-ops/app/threads-content-ops/UsageGuide.tsx` (신규 구축)
- **완료 내용**:
  1. `UsageGuide.tsx` 신설: 5대 인터랙티브 탭(파이프라인 흐름, Meta 앱 연동 매뉴얼, 페르소나 공략법, 제휴수익화 팁, FAQ).
  2. `page.tsx`에 `searchParams.tab === "guide"` 라우팅 분기 추가.
  3. `ContentOpsSidebar.tsx`에 `📖 연동 & 사용 매뉴얼` 메뉴 추가 및 계정 밀착 배치.
- **검수 결과**: Edge 브라우저로 `https://threads-content-ops.buylife.xyz/?tab=guide` 접속하여 5개 탭 정상 작동 확인 (`edge_threads_ops_guide_v196.png`).

---

### [IMP-02] 모바일(375~390px) 뷰포트에서 사이드바 소멸 및 햄버거 메뉴 부재
- **발견 근거**:
  - `ContentOpsSidebar.tsx`가 `hidden md:flex`로만 선언되어 있어 768px 이하 모바일 화면에서 사이드바가 완전히 숨겨짐.
  - 상단 햄버거 버튼(`☰`)이나 서랍식 네비게이션 드로어가 없어 스마트폰 접속 시 메뉴 간 이동이 불가함.
- **영향**: 모바일 반응형 검수 기준(iPhone 14/15 375~390px) 미달 및 모바일 이용자 조작 불가.
- **우선순위**: **P0 (즉시 구현)**
- **처리 상태**: 대기
- **관련 파일**:
  - `threads-content-ops/app/threads-content-ops/page.tsx`
  - `threads-content-ops/app/threads-content-ops/ContentOpsSidebar.tsx`
- **남은 작업**:
  1. `page.tsx` 최상단에 모바일 전용 헤더 바(`md:hidden`) 추가 (앱 로고 + 햄버거 버튼).
  2. 모바일용 슬라이드 오버레이 네비게이션 드로어 구현.
- **검수 방법**: Edge 브라우저 F12 디바이스 툴바(375px~390px)에서 햄버거 버튼 터치 시 메뉴 오픈 및 탭 이동 정상 동작 확인.

---

### [IMP-03] 라이트 테마 내 잔여 다크 텍스트(`text-white`) 및 CSS 덮어쓰기 충돌
- **발견 근거**:
  - 과거 다크 테마에서 라이트 테마로 전환되는 과정에서 `text-white`가 남아 흰색 배경 위에서 글자가 안 보이는 현상이 발생했음.
  - `globals.css`의 `.threads-content-ops-light`로 강제 오버라이드했으나 여전히 `page.tsx` 라인 82에 `text-white`, `text-subtext`, `text-gold` 등이 남아 시각적 일관성을 저해함.
- **영향**: 브라우저에 따라 텍스트가 사라지거나 대비가 무너져 가독성이 저하됨.
- **우선순위**: **P0 (즉시 수정)**
- **처리 상태**: 대기
- **관련 파일**:
  - `threads-content-ops/app/threads-content-ops/page.tsx`
  - `threads-content-ops/app/globals.css`
- **남은 작업**:
  - `page.tsx` 헤더 및 공용 UI에서 하드코딩된 다크 클래스를 표준 명암비 토큰(`text-neutral-900`, `text-neutral-600`)으로 일괄 리팩터링.
- **검수 방법**: Edge 브라우저에서 화면 전체 텍스트 콘트라스트 검수.

---

### [IMP-04] 5단계 파이프라인 프로세스 맵 위젯 부재
- **발견 근거**:
  - 대시보드(`OperationsDashboard.tsx`)에 단순히 통계 숫자 4개만 나열되어 있어, 1단계(수집) ➔ 2단계(생성) ➔ 3단계(보관함) ➔ 4단계(계정설정) ➔ 5단계(제휴상품)의 연결된 오퍼레이션 흐름이 직관적으로 느껴지지 않음.
- **영향**: 사용자가 다음 행동으로 무엇을 해야 할지 인지하기 어려움.
- **우선순위**: **P1 (높음)**
- **처리 상태**: 대기
- **관련 파일**:
  - `threads-content-ops/app/threads-content-ops/OperationsDashboard.tsx`
- **남은 작업**:
  - 대시보드 중앙에 5단계 가로형 프로세스 파이프라인 카드 맵 구축 (각 단계별 실시간 데이터 건수 및 원클릭 이동 버튼 제공).

---

### [IMP-05] 글 생성 시 실시간 500자 프로그레스 바 및 훅/본문/CTA 가이드 강화
- **발견 근거**:
  - Threads는 500자 초과 시 포스팅이 차단되므로 매우 민감한 제약 조건임.
  - 현재 단순 텍스트 숫자로만 글자 수가 표시되어 있어 긴박한 시각적 피드백이 부족함.
- **영향**: 글 작성 중 500자 초과로 인한 발행 실패 발생 가능.
- **우선순위**: **P1 (높음)**
- **처리 상태**: 대기
- **관련 파일**:
  - `threads-content-ops/app/threads-content-ops/AttentionComposer.tsx`
- **남은 작업**:
  - 450자 도달 시 노란색 경고 바, 500자 도달 시 붉은색 맥스 경고 바 애니메이션 적용.
  - 훅(Hook, 1~2줄) / 가치 전달(3~5줄) / CTA(마지막 1줄) 템플릿 가이드라인 블록 추가.

---

### [IMP-06] 콘텐츠 보관함 내 드래그앤드롭 다중 이미지 업로더 및 카드 미리보기
- **발견 근거**:
  - 이미지 첨부 시 파일 선택 대화상자 위주로 되어 있어 여러 장의 카드뉴스나 상품 사진을 신속하게 올리기 불편함.
- **영향**: 비주얼 미디어 중심의 스레드 포스팅 작성 속도 저하.
- **우선순위**: **P1 (높음)**
- **처리 상태**: 🔄 **로컬 완료 (2026-11-27 · 미배포)**
- **관련 파일**:
  - `threads-content-ops/app/threads-content-ops/DraftComposer.tsx`
  - `threads-content-ops/lib/media.ts`
  - `threads-content-ops/tests/draft-actions.test.cjs`
- **완료 내용**:
  - `lib/media.ts`에 다중 이미지 검증 유틸(`partitionImageUploadFiles`, `imageExtensionForFile`, `formatMediaSize`, `SUPPORTED_IMAGE_MIME_TYPES`) 추가 — JPEG/PNG, 8MB, 최대 20개 제한을 기존 정책 그대로 유지하며 거절 사유별 분류.
  - `DraftComposer.tsx` 초안 수정 모드에 점선 드래그앤드롭 다중 이미지 업로더(클릭·드롭 병행, 기존 `MEDIA_BUCKET`·`memberMediaFolder(user.id, "up")` 재사용), 업로드 진행 중 **「업로드 취소」** 버튼, 용량 초과·미지원 형식·업로드 실패 시 항목별 **「취소」** 및 **「전체 닫기」**가 가능한 사용자 취소형 알림 UI 구현.
  - 첨부 미디어 카드 그리드 미리보기(순서 번호·용량 표시·수정 모드 `◀`/`▶` 순서 변경·개별 삭제) 및 클릭 확대 카드 미리보기 모달(좌우 탐색·ESC 닫기) 추가.
  - `tests/draft-actions.test.cjs`에 `partitionImageUploadFiles` 경계·예외 단위 회귀 테스트 추가.

---

### [IMP-07] 예약 발행 캘린더 뷰(월간/주간 타임테이블) 기능 신설
- **처리 상태**: 🔄 **로컬 완료 (2026-11-27 · 미배포)**
- **관련 파일**:
  - `threads-content-ops/lib/scheduleCalendar.ts` (신규)
  - `threads-content-ops/app/threads-content-ops/ScheduleCalendarView.tsx` (신규)
  - `threads-content-ops/app/threads-content-ops/DraftComposer.tsx`
  - `threads-content-ops/tests/schedule-calendar.test.cjs` (신규)
- **완료 내용**:
  - KST(`Asia/Seoul`) 기준 날짜 키·월간 35/42칸 그리드·주간 7일 타임테이블·상태별 시간순 그룹화 유틸(`lib/scheduleCalendar.ts`) 신설.
  - 콘텐츠 보관함(`DraftComposer.tsx`) 상단에 「목록 보기 / 예약 캘린더」 전환 토글 추가(`min-h-11`, `aria-pressed`).
  - 월간 캘린더(일별 건수 배지·최대 2건 미리보기 칩·날짜 선택 상세 패널) 및 주간 타임테이블(요일별 시간순 카드·포스팅완료 포함 토글·캘린더 내 즉시 예약 취소·목록 보기 이동) 구현.
  - `tests/schedule-calendar.test.cjs` 단위 테스트 추가 및 `npm test` 등록.

---

### [IMP-08] 계정 토큰 만료일 실시간 알림 뱃지 및 원클릭 갱신 가이드
- **처리 상태**: 🔄 **로컬 완료 (2026-11-27 · 미배포)**
- **관련 파일**:
  - `threads-content-ops/lib/tokenStatus.ts` (신규)
  - `threads-content-ops/app/threads-content-ops/TokenExpiryAlert.tsx` (신규)
  - `threads-content-ops/app/threads-content-ops/OperationsDashboard.tsx`
  - `threads-content-ops/app/threads-content-ops/AccountOperations.tsx`
  - `threads-content-ops/tests/token-status.test.cjs` (신규)
- **완료 내용**:
  - 토큰 만료일 상태 판정 유틸(`getThreadsTokenStatus`: 만료됨 / D-3 임박 / D-7 권장 / 정상 / 미확인) 및 다중 계정 요약(`summarizeAccountsTokenStatus`) 신설.
  - 대시보드(`OperationsDashboard.tsx`) 헤더 계정 카드에 실시간 `TokenStatusBadge` 표시, 상단 `TokenRenewalGuidePanel`(접이식 3단계 갱신 가이드 + `/threads-content-ops?tab=settings` 원클릭 재연결 이동) 배치, KPI 「연결 계정」 카드에 실제 갱신 필요 건수 반영.
  - 계정 설정(`AccountOperations.tsx`)에도 선택 계정의 실시간 토큰 배지와 콤팩트 갱신 알림 바 연동.
  - `tests/token-status.test.cjs` 단위 테스트 추가 및 `npm test` 등록.

---

## 3. 작업 이관 및 다음 CLI 첫 착수 단계 (First Step)
1. `threads-content-ops/docs/PLAN_20261016_DESIGN_RENEWAL.md`를 필독한다.
2. **첫 착수 작업**: `IMP-01` 및 `IMP-02` 해결:
   - `threads-content-ops/app/threads-content-ops/UsageGuide.tsx` 신설.
   - `ContentOpsSidebar.tsx`에 `📖 연동 & 사용 매뉴얼` 메뉴 추가.
   - `page.tsx`에 `tab === "guide"` 라우팅 및 모바일 햄버거 토글 추가.
3. 로컬 빌드 및 Edge 브라우저로 화면 검수 후 Vercel 프로덕션 배포.

## 2026-10-23 ✅ v2.15로 배포됨(정리 기록) — Claude Code(윈도우), 커밋 `4cafe5eb3`
- 30일 정리(`cleanup-media`)가 회원별 `usage_logs` `cleanup_expired`(images=지운 이미지·영상, posts=보관함 글, ideas=글감) 기록. 메인 관리자 「🛠️ 운영 상태」의 「30일 정리 기록」 진행률(23곳 중)에 들어가고, 정리 결과가 「30일 자동 정리」 표에 회원 수·지운 개수로 나온다. 기록 실패해도 정리는 계속(오류 로그만).
- 작은 소스 수정이라 배포하지 않음 — **다음에 이 프로그램을 배포하는 CLI가 함께 내보내고 버전 +0.01**, 이 항목을 「배포됨(버전)」으로 바꿀 것(`docs/PENDING_DEPLOYS.md` 줄도 정리).

## 2026-10-23 연계 제안 — 작성 탭 첨부 미디어에 무료 사진 (Claude Code 윈도우, 조사만·구현 아님)
- [ ] 「작성」 탭 첨부 미디어(`AttentionComposer.tsx` 약 320행 업로드 옆)에 「📷 무료 사진」 — 공용 기준 코드 `free-photo-search`(기준 `insta_auto_poster/src/lib/cardnews/photoSearch.ts`) 사본 + 회원 본인 Pixabay·Pexels 키(공용 `user_api_keys`). 고르면 서버가 받아 `ai-image-generations`의 회원 폴더(`memberMediaFolder(userId, "up")`)에 **JPEG**로 저장(Threads는 webp·gif 불가) → 30일 정리 그대로. 키 형식 `lib/apiKeys.ts:9-23`에 추가, 설정 키 칸. 작성 화면에는 `<form>`이 없어 Enter 위험 낮음. 상품 글(쿠팡)은 상품 사진 우선이라 정보·감성 글 위주. 예상 빌드 1회, AI 0.


## 2026-10-23 v2.15 기획 앱 기능 합치기 — 남은 점 (Claude Code 윈도우)
- [ ] 사진 첨부 실제 생성 시험(시험 회원, GPT-4.1 1회)에서 「설거지 귀찮아서 프라이팬 하나만 썼는데」처럼 약한 1인칭 경험 표현이 한 줄 섞임 — 사진 안내 문구는 「경험담처럼 꾸미지 말라」고 하지만 모델이 가끔 넘음. 반복되면 사진 첨부 시 사실 원칙 문구를 더 세게(예: 「써 봤다·만들어 봤다」 금지 예시 추가).
- [ ] 생성 글 길이가 목표(450~480자)보다 짧게 나온 글이 있었음(347자) — 기존 동작(길이 보정 1회 뒤 짧으면 그대로 둠).
- [ ] 좁은 화면(모바일 폭) 실검수 안 함 — 새 칸은 줄바꿈(flex-wrap)이라 깨질 가능성은 낮음.

## 2026-10-23 v2.17 후속 (Claude Code 윈도우)
- [ ] 작성 탭 「📷 무료 사진」 실제 화면·사진 추가 검수(결과 카드가 AI 글 생성 뒤에만 나와 미검수). 다음 글 생성 때 함께 확인.
- [x] 보관함 초안 「수정」 중 「📷 무료 사진」 추가·사진 빼기(✕) — 저장·발행·예약 때 본문과 함께 저장(`saveDraft` media 선택값, `sanitizeMedia`로 본인 폴더만). **미배포 대기**(2026-10-23, Claude Code 윈도우). 다음 배포 뒤 검수: 보관함 초안 수정 → 무료 사진 1장 추가 → 저장 → 썸네일·`ai-image-generations/<회원>/threads-content-ops/up/` 확인(이 화면은 AI 생성 없이 열려, 위 작성 탭 미확인 항목인 `addFreePhoto` 경로도 함께 확인됨).

## 2026-10-23 v2.19 후속 (Claude Code 윈도우)
- [x] 미디어 저장소를 전용 공개 버킷 `threads-content-ops-media`로(옛 `ai-image-generations` 비공개 전환으로 사진이 깨지던 문제) — v2.19 배포·크롬 확인.
- [x] 작성 탭 무료 사진 저장 경로(`addFreePhoto`) 확인 — 보관함 초안 화면으로 대신 확인(같은 함수).
- [ ] **미배포 대기**: 저장 직후 뺀 사진이 몇 초 다시 보이던 문제 수정(`DraftComposer.tsx` `editingRef`) — 다음 배포 v2.20.
- [ ] 작성 탭 PC 업로드(브라우저 직접 업로드 → 새 버킷 정책 `tco_media_insert_own`) 실제 화면 확인.

## 2026-10-23 (Claude Code 윈도우) — v2.19 새 버킷 정책 실제 확인 + 쿠팡 임시 사진 삭제 수정 (**✅ v2.20으로 배포됨**)
- 확인(크롬, 시험 회원, 비용 없음): 작성 탭 「🖼️ 내 이미지 추가」(`uploadOwn`)와 같은 요청 — 회원 세션으로 `threads-content-ops-media/<본인id>/threads-content-ops/up/…png` 업로드 → **200**, 공개 주소 이미지 표시(100px). 다른 회원 폴더(`0000…/…`) 업로드 → **403 RLS 거부**. 정책 `tco_media_insert_own`이 의도대로 동작. (버튼은 AI 결과 카드 뒤에만 나와, 유료 생성 없이 같은 저장 요청을 화면 안에서 직접 보냄.) 시험 파일은 서버 키로 삭제.
- 발견: 회원 세션 삭제 요청은 200이지만 **실제로 지워진 파일 0개** — Supabase 저장소 삭제는 조회(SELECT) 권한도 필요한데 새 버킷엔 회원 조회 정책이 없음. 회원 세션으로 지우는 곳은 `web-actions.ts` 쿠팡 수동 등록 실패 시 임시 상품 사진 정리 1곳뿐이라, 파일이 30일 정리 때까지 남는 정도(회원 피해 없음).
- 수정: 그 정리를 `createServiceClient()`로(서버가 이 회원 폴더에 직접 만든 경로만). DB 정책은 늘리지 않음. 시험 모의에 `createServiceClient` 추가. tsc 0, `npm test` 36 통과.

## 2026-10-23 v2.20 — 모아 둔 수정 배포 (Claude Code 윈도우, 세션 `claude-win-20261023-tco-v220`)
- 함께 나감: 보관함 초안 저장 직후 뺀 사진이 몇 초 다시 보이던 화면 문제(`editingRef`, `f92acc076`) · 쿠팡 수동 등록 실패 때 임시 상품 사진을 서버 키로 삭제(`6b44abdc8`) · 공용 사본 `member-scheduler`·`openai-request-params`(동작 같음). 버전 커밋 `c790a9539`, SQL `supabase/migrations/20261023260000_tco_v2_20_pending_batch.sql`.
- 검수: tsc 0, `npm test` 36, 로컬 build, `deploy.mjs --go` 배포 Ready, DB v2.20. 크롬: 메뉴 v2.20 · `/api/threads-content-ops/dispatch-member` 가짜 토큰 → 401 · 시험 회원(buylifemall@naver.com)으로 시험 초안(서버 키로 만든 1px PNG 1장, 새 버킷) → 수정 → ✕ → 저장 → 저장 직후 0.3·1·2·4초 모두 사진 0장(전에는 몇 초 다시 보였음), DB media `[]`. 시험 초안·사진 삭제.
- 참고: 검수 중 크롬이 관리자 계정으로 바뀌어 있어 주인님이 시험 회원으로 다시 로그인해 주심. 옛 버킷 시절 발행된 글의 보관함 이미지는 대체 글자로 보임(이미 발행됨, 30일 정리 대상).
