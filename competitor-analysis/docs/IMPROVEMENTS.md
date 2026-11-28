# 개선사항 기록 — 경쟁사 키워드분석 자동화 (`competitor-analysis`)

## 2026-11-27 ✅ v1.15 배포됨(2026-11-27 `competitor-analysis-21zg55btx`, 확장·ZIP·DB v1.15, 공통 3건 함께) — 회사 조사 일부 실패 안내 + 오류 원문 차단 ([역할: blog] Claude-blog `CC-BLOG-01`, Master `msg_896cac7c202e`)
- `00679423e`: 회사 조사(Perplexity)·회사명 추출 실패 때 로그에 원문·키·도메인 대신 고정 문구와 허용 코드만 남김(같은 sonar 요청·도메인별 1회·다른 도메인 저장 유지).
- `1784b2766`: 방금 실행에서 회사 조사 일부가 실패하면 결과 화면 분석 시각 줄 아래에 한 번만 고정 한국어 안내(실패 곳 수·원인 종류). 분석 버튼이 이 탭 sessionStorage에 작업별로 남기고 결과 화면이 한 번 읽고 지움. 도메인·원문·주소 쿼리·DB 저장·네트워크 없음, 실패가 없으면 응답 모양 그대로. Strict Mode 재실행·삭제/읽기/저장 실패·A→B→A 재표시 방지.
- 검수: `tests/perplexity-errors.test.mjs` 11/11, tsc 0, 실제 `next build` 통과, 비로그인 결과 화면 307 → `/login?redirect=…`·서버 오류 0(가짜 연결값, 운영 연결 없음). 맥미니 정적·Windows Codex-test 독립 검수 PASS. 근거 `docs/handoff-20261127-claude-blog/HANDOFF.md`.
- 남은 일: 다음 배포 때 버전 +0.01(코드·DB, 확장 코드 변경 없음 → manifest·ZIP·`extension_version`도 맞춤 — 지금 DB `version` v1.14·`extension_version` v1.13 불일치). 로그인 후 실제 화면(375px 포함)은 배포 뒤 시험 계정으로. 저장공간 위젯 한 줄 함께.

- 2026-11-11 v1.13 배포(U10 2차 「📨 업무 워크스페이스로 보내기」 함께 나감, 확장 manifest·ZIP·DB v1.13, check OK, [역할: workspace]).

## 2026-11-07 🟡 미배포 대기 — 분석 결과 「📨 업무 워크스페이스로 보내기」 (U10 2차, [역할: workspace] Claude Code 윈도우, 주인님 결정 1번 「버튼·라우트만」)
- 결과 화면(`app/(dashboard)/keywords/[id]/jobs/[jobId]/page.tsx`) 분석 리포트 아래 버튼(`components/keywords/SendToWorkspaceButton.tsx`) → `POST /api/work-inbox`(출처 확인 → `checkProgramAccessApi` → 회원 본인 `competitor_analyses`(30일 안)·키워드·검색결과 상위 10개 다시 읽기 → 공용 사본 `lib/workInbox.ts`(`work-inbox-client`, **직접 고치지 말 것** — 기준 `ai-work-workspace/src/lib/workInbox.ts` 수정 후 `--sync`)).
- 내용 `lib/workInboxContent.ts`: 제목 「경쟁사 분석 — 키워드 (분석일)」, 요약 + 상위 검색결과 링크(http(s)만), 구조 데이터 `{ 키워드, 분석일, 검색결과 수 }` — 캘린더 대상이 아니라 워크스페이스에서 「페이지로 만들기」. 형식 정의 `types/database.types.ts`에 `work_inbox` 추가. 유료 호출 없음.
- 같은 날 보탬 — 「🌱 키워드 확장」 결과 화면(`app/(dashboard)/expand/[id]/runs/[runId]/page.tsx`)에도 같은 버튼(`type: "expand"`): 라우트가 회원 본인 `longtail_runs`(30일 안)·씨드·연관(관련도)·롱테일을 읽어 「키워드 확장 — 씨드 (날짜)」 페이지 내용으로(`expandInboxContent`). 옛 `longtail-keyword-expander`는 병합돼 이동 안내만 보이므로 거기에는 넣지 않음.
- 검수: `npm run test:work-inbox` 4개, `test:expansion` 통과, tsc 0. 다음 배포 때 함께(버전 +0.01·DB·확장 ZIP 버전 맞춤 — 확장 코드는 바뀌지 않음).

## 2026-10-16 Claude Code(맥미니) — 디자인 리뉴얼 사전 분석 중 발견

| # | 내용 | 근거·영향 | 우선순위 | 상태 | 관련 파일 | 다음 첫 단계·검수 |
|---|---|---|---|---|---|---|
| 1 | 휴대폰 ☰ 전환 없음 | 원칙 19 미적용 | 높음 | **운영 검수 완료(v1.07)** | `components/layout/Sidebar.tsx` | 375px 검수 |
| 2 | 키워드 등록 후 폼 초기화 오류 | 롱테일 v1.06과 같은 코드(`e.currentTarget` await 후 null) | 높음 | **합성 검수 완료(v1.07), 실제 저장 미검수** | `components/keywords/KeywordForm.tsx` | 등록 후 입력창 비워짐 확인 |
| 3 | 분석 이력·키워드 삭제 확인 없음 | 실수로 결과 소실 | 중간 | **합성 삭제 취소 검수 완료(v1.07)** | `KeywordActions.tsx`, `JobListSidebar.tsx`, `AnalysisListItem.tsx` | 취소 시 삭제 0회 |
| 4 | 빈 목록에서 `"__none__"` UUID 조회 | 조회 오류가 빈 목록으로 숨음(롱테일 v1.06 발견) | 중간 | **운영 빈 목록·합성 조회 생략 검수 완료(v1.07)** — 빈 목록이면 조회 생략 + `user_id` 한정 | `analyses/page.tsx`, `competitors/page.tsx` | 빈 계정에서 정상 빈 화면 |
| 5 | 시각이 서버 UTC 기준 | 9시간 차이 가능 | 중간 | **합성 시각 검수 완료(v1.07)** — `Asia/Seoul` 고정 | `lib/format.ts` | 결과 시각 확인 |
| 6 | 대시보드·매뉴얼 없음 | 지침 9번 | 중간 | **운영 화면/FAQ 검수 완료(v1.07)** | `dashboard/`, `guide/` | 화면 |
| 7 | 이전 회차 대비 순위 변동 표시 | AGENTS Phase 2 예정 | 중간 | 미구현(기존 예정) | 결과 상세 | 같은 키워드 직전 회차와 도메인 순위 비교 칩 |
| 8 | 도메인별 노출 빈도(share of voice) 대시보드 | AGENTS Phase 2 예정 | 중간 | 부분 — 「내 경쟁사」에 노출 횟수 표시 | `competitors/page.tsx` | 표시 안 한 도메인까지 포함한 전체 순위 표 |
| 9 | 결과 CSV 내보내기 없음 | 엑셀 분석 불편 | 중간 | 미구현(제안) | 결과 상세 | 롱테일 v1.07 `CsvButton` 방식 재사용 |
| 10 | 정기 모니터링(Cron) | AGENTS Phase 2 예정 | 낮음 | 미구현(유료 호출 반복 → 사전 승인 필요) | — | 주기·호출량 안내 후 결정 |


## 2026-10-16 Codex(Windows) — 인수 검수 중 발견

- **#11 기존 의존성 보안 점검 (높음·미구현)**: npm audit가 15건(critical 1/high 12/moderate 2)을 보고했습니다. 직접 의존성 Next 14.2.35 및 eslint-config-next·Tailwind 전이 의존성을 별도 업그레이드 플랜에서 확인해야 합니다. critical 범위는 Windows 서버 및 AVIF 이미지 최적화 RCE 공지입니다. 이번 서비스는 Vercel이며 이미지 업로드/next/image 기능은 없지만 영향 범위를 축소 단정하지 않습니다. 로컬 검수 서버는 127.0.0.1에만 바인딩합니다. 이번 인수 마무리에서 major 자동 업그레이드나 audit fix --force를 하지 않습니다. 다음 첫 단계: 공식 보안 공지·배포 런타임·지원 버전 확인 후 async API/라우트 호환 플랜과 전체 회귀 검사.
- **#12 회원 생성 데이터 공유 금지·30일 보관 (높음·수정안 검수 완료/운영 승인 대기)**: 주인님이 전역 회사정보 캐시 자체를 금지했습니다. 관리자 승인 공용 캐시도 대안이 아닙니다. 회원 소유 조사 저장소·소유자/기한 조회·RLS·30일 Cron SQL과 롤백 검사를 준비했습니다. 실제 운영은 v1.07·옛 정책이므로 해결 완료로 표시하지 않습니다. 다음 첫 단계는 MEMBER_RETENTION_HANDOFF_20261016.md의 승인 상태 확인 후 DB→배포→라이브 검수입니다.

  - #11 공식 근거: [Windows RCE](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36), [AVIF 이미지 최적화 RCE](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4). 현재 설치 버전은 영향 범위에 포함됩니다. 실제 악용 검사는 하지 않았습니다.

- **#13 매뉴얼 SPA 전환 검수의 오판 가능성 (중간·검사 보완)**: 실제 /guide 클릭 후 일반적인 첫 heading만 기다리면 직전 /settings 제목이 조건을 만족해 설정 화면을 매뉴얼 캡처로 저장할 수 있었습니다. 제품 라우트 버그가 아니라 검사 대기 조건 문제입니다. tests/runtime.mjs에서 /guide URL·고유 제목을 확인하고 FAQ 열기/닫기도 검사하도록 보완했습니다. 로컬·운영 재검수 통과, 캡처 교체 완료(evidence/guide-captures.json). 다음 CLI도 메뉴 클릭 후 목표 경로/제목을 함께 기다립니다.
- **#14 375px 긴 제목 글자 일부 잘림(낮음·화면 개선 제안)**: 후보 검수 캡처 retention-v108-local-dashboard-mobile.png에서 PageHero 제목의 줄바꿈 경계 글자가 일부 잘려 보입니다. 문서 전체 가로 넘침 검사는 통과하지만 overflow-hidden 안쪽 글자까지 보장하지 않습니다. 다음 UI 작업에서 h1 줄바꿈·글자 폭과 실제 캡처를 함께 확인합니다. 이번 데이터 격리 작업의 범위에는 포함하지 않았습니다.

## 2026-11-13 전체 점검에서 발견 (정책 담당 세션 `claude-win-20261112-policy`)
### 1) 프로그램 로직·기능
- **분석·키워드 확장 30일 정리에 관리자·시험 계정 열외가 없음 (중간·제안)**: 저장소의 정리 함수 `supabase/migrations/20261016115339_member_owned_generated_data_retention.sql:99-113`(분석·검색결과·회사 조사)과 `20261023120000_merge_a_longtail_retention.sql:19-23`(롱테일 실행·확장)은 `retention_exempt`를 보지 않습니다. 제휴 채널 정리(`20261105140000_partner_channels.sql:91`)만 열외가 있습니다. 영향: 관리자·시험 계정과 저장 구독으로 연장된 회원의 분석 결과도 30일 뒤 지워집니다. 운영 DB 함수가 저장소와 같은지는 미확인입니다. 다음 첫 단계: 운영 DB 함수 정의 확인 → `competitor_retention_exempt()`를 두 정리 함수와 조회 정책에 넣는 마이그레이션(DB 변경이라 주인님 승인 필요). **상태: SQL 작성, 적용 대기 + 조회 코드 이번에 고침(미배포)**(2026-11-13) — `supabase/migrations/20261113120000_competitor_retention_exempt.sql`(두 정리 함수·30일 조회 차단 정책 4개에서 예외 회원 제외, 판정 함수 `competitor_retention_exempt` 재정의 포함, 운영 DB 미적용·로컬 도커 Postgres에서 동작 확인). 화면·서버 조회 20곳의 `retentionCutoff()`를 `lib/memberRetention.ts`의 `memberRetentionCutoff(회원 id)`로 바꿔 예외 회원은 30일 지난 자료도 보이게 함(`lib/retentionExempt.ts`, 미배포). 적용 전 운영 함수가 저장소와 같은지 확인 필요.

### 2) 화면·가독성·사용 편의
- **SerpApi는 메인 사이트 매뉴얼 글이 없음 (낮음·대기)**: 설정 화면 SerpApi 칸에는 공식 발급 링크만 있고 `/guides` 매뉴얼 글이 없습니다(매뉴얼 글 없음). 글이 생기면 `app/(dashboard)/settings/page.tsx`의 SerpApi 섹션 `guides`에 넣습니다.

### 3) 다른 자동화 프로그램과 연계
- 새로 찾은 것 없음(업무 워크스페이스 보내기 v1.13·네이버 검색 키 공용 사용은 이미 반영).

### 4) 매뉴얼과 실제 기능의 차이 (이번에 고친 것 / 남은 것)
- **이번에 고침(미배포)**: 매뉴얼에 v1.10~v1.12 「🤝 제휴 타깃 찾기」 설명이 없었습니다 → 사용 순서 5단계(네이버 키 → 처음 동의 → 매칭 기준 60/40/20점으로 찾기 → 확장 설치·스캔(30~45초 간격, 9시~22시, 하루 300곳, `extension/background.mjs:26-27`, `app/api/partners/extension/route.ts:12`) → 엑셀)와 화면 목록 2줄을 넣었습니다. FAQ에 기능별 필요한 키, 30일 보관(씨드·키는 남음), 확장 결과 → 경쟁사 분석 등록(한 번에 10개, `lib/actions/expandSeeds.ts:73`), 업무 워크스페이스로 보내기, 확장 업데이트 방법, PC 1곳 + 모바일 1곳 로그인을 보탰습니다.
- **이번에 고침(미배포)**: 설정 화면에 Perplexity·OpenAI·Anthropic·네이버 검색·네이버 검색광고 섹션별 발급 방법 버튼과 텔레그램 봇 만드는 방법 버튼을 넣었습니다.
- 남은 것: 매뉴얼의 보관 안내는 코드대로 「30일 뒤 자동 삭제」만 적었습니다(위 1번 열외 문제가 고쳐지기 전에는 저장 구독 연장을 안내하지 않음).

### 5) 정책 점검 (pending-check 결과)
- 저작권 고지: `NOTICE` 있음, 경고 없음.
- **저장공간 위젯 미적용 (중간·대기)**: `app/layout.tsx`에 `storage-widget.js` 한 줄이 없습니다. 다음 배포 때 함께 넣습니다(`docs/HANDOFF_20261111_STORAGE_WIDGET_ROLLOUT.md`).
- **로그아웃 범위 없음 (중간·대기)**: `lib/actions/auth.ts:36` `supabase.auth.signOut()` → `signOut({ scope: "local" })`로 바꿉니다(`docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md`).
- **서버 로그인 기기 정보 미전달 (중간·대기)**: `lib/supabase/server.ts:13` `createServerClient`에 `global.headers["User-Agent"]`가 없습니다(같은 안내 문서 2-2절).
- 30일 정리 예외 회원: 위 1번 참고(제휴 채널만 열외 적용) → 분석·키워드 확장도 SQL 작성, 적용 대기 + 조회 코드 이번에 고침(미배포).


## 마케팅 담당께 — 영상 신기술 공용 모듈 활용 제안 (2026-11-28 영상 담당 CC-MOVIE-01)

- 근거: [영상 자동화 신기술 플랜](../../docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md) §3 (2026-11-28 주인님 승인, 다른 분야 제안 남기기 포함)
- 상태: **제안만** — 공용 모듈은 영상 담당이 만드는 중이며(순서 M1 쉼 컷 → M2 소리 크기 → M4 개인정보 찾기 → M3 받아쓰기, N1 사이트 화면 녹화), 완성·등록(`docs/SHARED_MODULES.md`) 뒤 이 프로그램을 다음에 손댈 때 사본으로 가져다 쓰시면 됩니다. 일괄 수정·일괄 배포 없음.
- 공통 조건: 회원 브라우저 안에서만 처리(서버 전송 없음), 남의 사이트 캡처는 소개·참고용(복제 금지), 로그인·보안문자 우회 금지.
- **사이트 화면 녹화**(N1): 경쟁사 **공개** 페이지 변화 기록 캡처(분석 참고용, 복제 금지). 랜딩페이지 기획·웹 크롤링(수집 근거 화면)도 같은 확장으로.
