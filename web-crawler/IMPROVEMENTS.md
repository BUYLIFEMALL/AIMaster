# 개선사항 원장 — 웹 크롤링 자동화 (web-crawler, 웹앱 `webapp/`)

- **2026-11-26 · 한 페이지 수동 AI 목록 분석 보완 · 맥미니 검수 대기 · 미배포** (Codex(Blog), Master `msg_c19e1773db0c`·`msg_e9d0a5ce9c22`). 같은 회원을 확인한 뒤 등록된 제공자 이름을 조회합니다. 수동 분석은 이용 권한과 회원을 다시 확인한 뒤 본인 키를 사용합니다. 설정 왕복 뒤 같은 탭에서 URL과 모델을 한 번 복원합니다. 페이지나 영역을 다시 선택해 직접 실행해야 합니다. 기존 Sonar·Sonar Pro와 다른 제공자의 요청 본문, HTML 한도, 결과 표와 CSV를 모의로 대조했습니다.

- **2026-11-20 ✅ 배포됨 v1.14(`dpl_CKuY8JCitRjD8ffWfirv37ePPs55`, 주인님 「진행해」 a~d) — 운영 SQL 함수 `web_crawler_purge_candidates` 적용(정의: security definer·stable·search_path=public·returns (id uuid, user_id uuid), ACL postgres·service_role만, 공개 키 호출 42501 거부, 서버 키 호출 후보 0건) · 웹앱 배포 Ready·DB v1.14 · 다음 크론(매일 03:17 KST) 결과 확인 남음 — 이전 표기: 미배포 대기 — 30일 정리 보관 예외 보호 `8bc705280`** ([역할: blog] CC-BLOG-01, Master msg_b48a5bbf1695, CX-QA-01 검수 대기): `webapp/src/app/api/cron/purge-expired/route.ts`가 30일 지난 작업을 회원 구분 없이 지우던 기존 문제(관리자·시험 계정 `profiles.retention_exempt` 열외 규칙 위반, 다운로드·미리보기와 불일치) 수정 — 예외 회원 목록을 먼저 빼고 고르고(예외 작업이 500개 처리 묶음을 차지해 일반 정리가 막히지 않게), 후보 회원을 `retention_exempt === false`로 다시 확인한 회원의 기록·파일만 삭제, 어떤 조회든 실패·모양 이상이면 삭제 0. 응답에 `protectedJobs` 추가. 시험 `npm run test:purge-expired` 13개. 보완 `927eac201`(Master msg_3ac8292ab000): 프로필 없음·판정 불명 작업이 앞쪽 500개를 차지해도 일반 정리가 진행되도록 id 오름차순 커서로 한 실행에 최대 5묶음(2,500행) 훑기 — 한계: 그보다 많은 보호 행이 앞에 있으면 그 실행은 일반 행에 못 닿음, 예외 회원 300명 초과 시 삭제 0, 확인~삭제 사이 예외 전환은 막지 못함. 비배열 조회 실패 처리 `451199b00`. **가안 `0868a3b8f`(주인님 「가부터 해」)**: 고르기를 DB 함수 `web_crawler_purge_candidates`(마이그레이션 `webapp/supabase/migrations/20261120_web_crawler_purge_candidates.sql`, 운영 미적용 — 일반 회원 join·30일·id 순·최대 1000, 읽기 전용, service_role만 실행)로 옮겨 커서·예외 목록 상한 제거 → 보호 작업이 몇 개든 밀림 없음. 재확인·파일→기록 순서·실패 시 삭제 0 유지, 시험 11개. **운영 순서: 마이그레이션 적용(운영 SQL 승인) → 웹앱 배포(Vercel 빌드 승인)** — 코드만 먼저 나가면 함수 없음 오류로 정리가 멈춤(삭제 0, 안전). 보완: UUID 형식 검사 `06477ed2b`, 소문자 표준 UUID만 `057b8731f`. **확정 범위(Mac 독립 수락 기준)**: SQL `webapp/supabase/migrations/20261120_web_crawler_purge_candidates.sql`(마지막 변경 `0868a3b8f`) + 라우트 `webapp/src/app/api/cron/purge-expired/route.ts`(마지막 `057b8731f`) + 시험 `webapp/tests/purge-expired.test.cjs` 13개. **적용 순서(각 승인)**: 1) 운영 SQL 적용 → 함수·revoke/grant 확인 읽기 1회 2) 서버 키 rpc 1회 읽기로 응답이 소문자 uuid 두 칸인지 확인(삭제 없음) 3) 웹앱 Vercel 빌드 1회 4) 다음 크론 결과(deletedJobs·protectedJobs) 확인. 남은 한계: 재확인~삭제 사이 예외 전환 경쟁(나안). 다음 web-crawler 배포 때 함께(T03 2단계 30일 정리 확장과 같은 배포 가능).

- 2026-11-11 v1.12 배포(U10 2차 「📨 워크스페이스로」 `21ba04b80` 함께 나감, [역할: workspace]).

## 2026-11-07 🟡 미배포 대기 — 완료 작업 「📨 워크스페이스로」 (U10 2차, [역할: workspace] Claude Code 윈도우, 주인님 결정 1번 「버튼·라우트만」)
- 작업 목록(`webapp/src/components/jobs/JobsList.tsx`) 완료 작업마다 버튼(`SendToWorkspaceButton.tsx`) → `POST /api/work-inbox`(출처 확인 → `checkProgramAccessApi` → 회원 본인 `web_crawler_jobs` 다시 읽기, 완료 상태만 → 공용 사본 `src/lib/workInbox.ts`(`work-inbox-client`, **직접 고치지 말 것** — 기준 `ai-work-workspace/src/lib/workInbox.ts` 수정 후 `--sync`)). 종류 `link`(워크스페이스에서 「표에 행으로 넣기」), 구조 데이터 `{ 주소, 행 수, 수집 항목, 완료일 }`.
- 결과 엑셀은 비공개 저장소의 10분 임시 주소라 받은 업무에 넣지 않고 작업 목록 주소로 안내(`src/lib/workInboxContent.ts`). 개인정보 경고가 있는 작업은 본문에 경고 문구.
- 형식 정의 `src/types/database.types.ts`에 `work_inbox` 추가. 검수: `npm run test:work-inbox` 3개(새 `tests/` 폴더), tsc 0. 다음 배포 때 함께(버전 +0.01·DB).

> ※ `web-crawler/.gitignore`가 `docs/`를 제외하므로 이 원장은 폴더 최상위에 둔다.
> 2026-10-17 Claude Code(맥미니)가 `naver-blog-seo-studio` v1.69 작업 중 타 프로그램 탐색(원칙 ⑫)으로 선제 기록. 2026-10-17 디자인 리뉴얼 v1.07(스마트 매트릭스 다크)에서 #1·#2 구현, 현황판 폴더 표기 정정 완료.

| # | 발견일 | 구분 | 내용 | 근거 | 우선순위 | 상태 |
|---|---|---|---|---|---|---|
| 1 | 2026-10-17 | ② UI·편의성 | 휴대폰 ☰ 메뉴 없음(원칙 19) | `webapp/src/components/layout/Sidebar.tsx` | 높음 | ✅ 구현(v1.07, 배포 대기) |
| 2 | 2026-10-17 | ② UI·편의성 | 📖 매뉴얼·`/guide` 없음(원칙 ⑦), 기본 흰 화면(Next 기본 globals) — 현황판 권장 스마트 매트릭스 다크(차콜) | `webapp/src/app/globals.css` | 중간 | ✅ 구현(v1.07, 배포 대기) |
| 3 | 2026-10-17 | ① 로직·기능 | 크롤링 실행은 별도 파이썬 서비스(`service/`, Docker) — 웹 화면에서 작업 상태(대기·진행·실패)를 더 잘 보여 주는 대시보드 필요 | `service/pipeline.py`, `jobs/` | 중간 | 제안 |
| 4 | 2026-10-17 | ③ 타 프로그램 연계 | 수집 결과를 `website-scraper`·`ghost-scraper`와 같은 스마트 매트릭스 표/카드 부품으로 보여 주고, 결과를 블로그 도구(`naver-blog-seo-studio` 기존 글 최적화)로 넘기는 연결 제안 | 같은 계열 프로그램 | 낮음 | 제안 |
| 5 | 2026-10-17 | ① 로직·기능 | **최상위 규칙(생성 데이터 30일 자동 삭제) 미적용** — `web_crawler_jobs`·결과 파일을 지우는 예약 작업(cron)·정리 코드가 없음(DB `cron.job` 조회 0건). 매뉴얼에는 30일 문구를 넣지 않음 | `webapp/src/lib/actions/jobs.ts`, Supabase `cron.job` | 높음 | ✅ 구현(v1.08, 2026-10-17 주인님 승인) — `webapp/src/app/api/cron/purge-expired/route.ts` + `vercel.json` 매일 03:17(KST). **배포·`CRON_SECRET` 설정 대기** |
| 6 | 2026-10-17 | ② UI·편의성 | 수집 중 작업이 있을 때 대시보드·작업 목록이 자동으로 새로 고쳐지지 않음 — 수십 초마다 상태 다시 읽기 제안 | `webapp/src/app/(dashboard)/jobs/page.tsx` | 중간 | 제안 |
| 7 | 2026-10-17 | ③ 타 프로그램 연계 | 완료된 엑셀을 `website-scraper` 결과 화면처럼 미리보기 표로 보여 주고, 블로그 키워드·SEO 스튜디오로 넘기는 버튼 | 같은 계열 프로그램 | 낮음 | 제안 |
| 8 | 2026-10-17 | ① 로직·기능 | **최상위 규칙 충돌 검토 필요** — `web_crawler_domain_profiles`는 회원 구분 없이 모두가 함께 쓰는 「도메인 구조 캐시」(셀렉터만 저장, 수집 데이터 아님, 현재 0건). 최상위 규칙은 「비용 절감을 이유로 전역 생성 캐시 예외를 만들지 않는다」라서, 회원별로 나누거나(`user_id` 추가) 캐시를 끄는 방향을 주인님이 정해야 함 | `service/domain_cache.py`, `webapp/supabase/migrations/0002_*.sql` | 높음 | 제안(주인님 결정 필요) |
| 9 | 2026-10-17 | ① 로직·기능 | 결과 버킷 `web-crawler-results`가 **공개(public)** — 주소를 알면 로그인 없이 엑셀을 받을 수 있음(경로에 추측 어려운 uuid가 들어가긴 함). 비공개 버킷 + 서명 주소(일정 시간만 유효)로 바꾸는 것 제안 | `service/pipeline.py` 252~263행 | 중간 | ✅ 완료 2026-10-23 v1.10(주인님 승인) — 비공개 버킷 + `/api/jobs/[id]/download` 본인 확인 뒤 10분 임시 주소 |
