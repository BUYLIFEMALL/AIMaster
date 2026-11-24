# AI 블로그 작업실 자동화 (`blog-workroom`) — 개선 과제 대장 (IMPROVEMENTS.md)

> **⏳ 미배포 대기(2026-11-24, CC-BLOG-01 · 공통 로그인 정책 2-1·2-2, `docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md`)**: 로그아웃은 이 기기만(`src/app/api/auth/logout/route.ts` `signOut({ scope: "local" })`), 서버 Supabase 클라이언트가 브라우저 User-Agent를 넘긴다(`src/lib/supabase/server.ts`). 시험 `tests/login-policy.test.mjs` 2개(실패 먼저 확인)를 `npm test`에 포함, tsc 0. NOT_RUN: 빌드·브라우저 로그아웃 화면. 다음 배포 때 함께(저장공간 위젯 한 줄도 그때).

> **원칙**: 작업 중 발견한 모든 오류·기능·성능·편의성·디자인 개선사항을 즉시 기록한다.  
> 상태: `제안` | `진행중` | `완료` | `보류`

---

## 1. 개선 과제 목록

| ID | 구분 | 우선순위 | 상태 | 제목 및 핵심 내용 | 관련 파일 |
|:---:|:---:|:---:|:---:|---|---|
| IMP-01 | 디자인 | P1 | 완료 (`v1.05`) | **포커스 스튜디오 스타일(Focus Studio Style) 디자인 시스템 적용**: 단조로운 틸 톤에서 소프트 화이트/크림 + 딥 인디고 & 바이올렛 토큰으로 전면 리뉴얼 | `src/app/globals.css`, `src/components/layout/Sidebar.tsx` |
| IMP-02 | 매뉴얼 | P1 | 완료 (`v1.05`) | **사용 매뉴얼(/guide) 전면 시각화 비주얼 가이드북 개편**: 단순 텍스트 줄글 카드를 8단계 올인원 파이프라인 인포그래픽, 네이버 API 연동 가이드, 등급 치트시트, FAQ 아코디언으로 전면 개편 | `src/app/(workspace)/guide/page.tsx` |
| IMP-03 | 편의성 | P2 | 완료(⏳ 미배포 대기, 2026-11-24 CC-BLOG-01: 단계 화면 위 「← 이전 · n/8 현재 · 다음: ○○ →」 막대, 단계 목록은 `src/lib/steps.ts` 한 곳(좌측 메뉴와 공유), 휴대폰 767px 이하 줄바꿈. 시험 `tests/steps.test.mjs` 5개. 브라우저 화면 확인은 배포 뒤) | **작업 흐름 상단 프로그레스 네비게이터(Quick Jump) 추가**: 1~8단계 각 작업 화면 상단에 현재 단계 위치 및 다음 단계 바로가기 버튼 제공 | `src/components/layout/Shell.tsx` |
| IMP-04 | 기능 | P2 | 완료(⏳ 미배포 대기, 2026-11-24 CC-BLOG-01: 보관함 「CSV 내려받기」 — 등급 필터대로·BOM·특수문자 감싸기·수식 막기, `src/lib/keywordCsv.ts`·시험 `tests/keyword-csv.test.mjs` 5개, AI 0. 엑셀 .xlsx·탐색 결과 탭은 범위 밖) | **키워드 탐색 결과 CSV / 엑셀 다운로드 기능**: 발굴된 골드키워드 목록을 엑셀로 내려받아 엑셀 기반 블로그 캘린더에 활용할 수 있도록 지원 | `src/components/views/KeywordsView.tsx` |
| IMP-05 | 편의성 | P3 | 제안 | **작성 글 미리보기(네이버 블로그 에디터 뷰) 모드 지원**: 최종 검수 완료본을 실제 네이버 스마트에디터 ONE 레이아웃과 유사한 폭 720px 뷰어로 볼 수 있는 미리보기 모드 | `src/components/views/ReviewView.tsx` |
| IMP-06 | 성능 | P2 | 완료(⏳ 미배포 대기, 2026-11-24 CC-BLOG-01: 회원별 10분 서버 메모리 캐시 `src/lib/metricsCache.ts` — 같은 회원이 같은 검색어를 다시 물으면 검색광고·블로그 검색 API를 부르지 않음. 회원끼리 공유 0·DB 저장 0·실패값 기억 0, 연관어 조회는 검색광고 유지·문서수만 재사용. 탐색·직접 분석·연관어·트렌드·벤치마킹 5곳 연결. 시험 `tests/metrics-cache.test.mjs` 6개(가짜 fetch로 호출 수 확인). 서버 인스턴스가 바뀌면 캐시는 비어 다시 조회함. 화면 검수는 맥미니 CX-QA-01) | **키워드 대량 분석 시 클라이언트 메모리 캐싱**: 이미 조회한 검색어의 검색량/문서수를 세션 동안 캐싱하여 중복 API 호출 방지 | `src/lib/metrics.ts` |

## 2026-10-22 v1.12 (Claude Code 윈도우·웨일) — BC-05 회원 생성물 30일 자동 삭제
- **처리:** 위 AGENTS.md v1.12 항목. 운영 환경변수 `CRON_SECRET` 추가(주인님 승인, Sensitive라 값은 다시 받을 수 없음 — 수동 시험은 Vercel 대시보드 Cron Jobs 「Run」으로).
- **검수:** 시험 11 통과, tsc·빌드 통과, 배포 Ready, 비밀값 없는 호출 401, 대시보드 「Run」 200, 정리 뒤 행 12건 그대로(만든 지 30일 지난 데이터 0건), 웨일 화면 안내·v1.12 확인. 실제로 지우는 동작은 시험(날짜 기준·폴더 고르기)으로만 확인 — 첫 실제 삭제는 데이터가 30일을 넘는 시점부터.
- **남은 후보:** 이미지 작업의 노드를 다시 만들 때 옛 파일이 같은 폴더에 남음(작업을 지우거나 30일 정리 때 폴더째 지워짐) — 다시 만들 때 옛 파일 바로 삭제는 다음 작업 후보.

## 2026-10-23 (Claude Code 윈도우) — 30일 자동 정리 첫 실행 확인
- Vercel Cron이 03:20:21(한국 시간) `GET /api/cron/cleanup` 호출, 응답 200(`vercel logs --json` `responseStatusCode`). DB 확인: 설정·내 블로그를 뺀 생성물 중 30일 지난 행 0건(남은 전체 12행, 가장 오래된 생성물 2026-10-15 이미지 작업). 비용 없음.

## 2026-10-23 (Claude Code 윈도우, 블로그 전담 `claude-win-20261023-seo-bg`) — ⏳ 미배포 대기: 30일 정리 회원별 기록
- 매일 30일 정리 크론이 **실제로 지운 것만** 회원별로 세어 `usage_logs`(action `cleanup_expired`)에 한 줄씩 남김 — 메인 관리자 「30일 자동 정리」 표·「운영 상태」 진행률용. 공용 기준 `cleanup-usage-log`(기준 `four-cut-comics/src/lib/cleanupUsageLog.ts`) 사본을 `check-shared-modules.mjs --sync`로 받음(직접 고치지 않음). 미리 보기(`?dry=1`)는 기록 안 함, 기록 실패해도 정리는 계속. 다음 배포 때 함께(버전 +0.01).

## 2026-11-01 v1.16 이동 안내 띠 (맥미니 `claude-mac-20261101-blog`, ✅ 배포·맥 화면 검수 완료)
- 블로그 9→5 정리: 이 프로그램의 기능은 SEO 스튜디오·키워드(으)로 옮겨졌다는 띠를 화면 맨 위에 넣음(`src/components/MovedNotice.tsx`, 닫기 판단 `src/lib/movedNotice.ts`, 시험 `tests/moved-notice.test.mjs`). 닫으면 이 브라우저에서 7일 숨김. 원본은 계속 사용 가능(주소·저장 글 유지), 새 기능은 옮겨 간 곳에만. 이 프로그램은 주인님이 백업 카테고리로 옮길 예정.
- 검수: 맥 노드 단독 시험·tsc 통과. 전체 `npm test`·빌드·화면 검수는 배포 때.
- 화면 검수(맥 크롬·시험 계정): 띠 표시·버튼 이동(로그인 유지)·7일 닫기(새로고침 뒤에도 숨김) 정상. 폭 390px 틀에서 가로 밀림 없음. 후보: 「7일 동안 닫기」 버튼 높이 19px → 손가락 기준 24px 이상으로 키우기(다음에 이 프로그램을 고칠 때).
