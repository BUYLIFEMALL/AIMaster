
## 2026-10-16 시험 계정 Instagram 연결 "Invalid platform app" (Claude Code 윈도우 발견)
- 근거: v1.08 검수 중 시험 계정(buylifemall@naver.com)으로 [계정 연결하기]·[새 주소로 연결] 모두 instagram.com 오류 "요청 매개변수가 유효하지 않습니다: Invalid platform app".
- 영향: 시험 계정으로 실제 연결 검수 불가(회원 기능 자체 문제인지 미확인). 우선순위: 중간. 상태: 미처리.
- 추정 원인: 등록된 meta_app_id가 "Instagram API(Instagram 로그인)" 제품의 앱 ID가 아니라 Facebook 앱 ID일 가능성.
- 다음 첫 단계: 주인님과 시험 계정 Meta 앱의 Instagram 앱 ID 확인 → 재등록 후 연결 재시험. 관련 파일: `lib/instagram/client.ts`, 설정 화면 안내 문구.
- **2026-10-16 갱신(처리됨)**: 원인 확인 — 시험 계정의 Instagram 앱 ID 칸에 Facebook 앱 ID가 들어 있었음(코드 문제 아님). v1.09에서 설정 화면 안내 상자 추가(instagram-dm-reply v1.08·insta_auto_poster v1.10 동일). 남은 일: 주인님이 시험 계정에 올바른 Instagram 앱 ID/시크릿 재등록 후 연결 재시험.

## 2026-10-17 타 프로그램 탐색 선제 기록 (Claude Code 맥미니, `threads-comment-reply` v1.10 작업 중 — 원칙 ⑫)
| # | 구분 | 내용 | 근거 | 우선순위 | 상태 |
|---|---|---|---|---|---|
| A | ② UI·편의성 | 휴대폰 ☰ 메뉴 없음(사이드바가 휴대폰에서 위로 쌓임, 원칙 19) | `components/layout/Sidebar.tsx` | 높음 | **구현(v1.14, 배포 대기)** |
| B | ② UI·편의성 | 📖 매뉴얼·`/guide`·대시보드 없음(`/`→`/media`), 밝은 테마 | 라우트·`next.config.mjs` | 높음 | **구현(v1.14, 배포 대기)** |
| C | ① 로직·기능 | 구조가 `threads-comment-reply`와 같음(media·comments·history·settings) → v1.10의 대기 배지·댓글 모양·대시보드·매뉴얼을 거의 그대로 이식 가능. 색은 인스타 라이트(흰 바탕 + 인스타 그라데이션 포인트) 권장(현황판 47번 라이트) | 두 폴더 비교 | 중간 | 제안 |
| D | ③ 타 프로그램 연계 | 쓰레드·인스타·유튜브 댓글자동화 3종 「통합 댓글 받은편지함」 | 3개 폴더 | 낮음 | 제안 |
| E | ① 로직·기능 | 답글 이력 최근 50건만 — youtube-auto-reply의 검색·페이지 나눔 이식 가능 | `history/page.tsx` | 낮음 | 제안 |
| F | ② UI·편의성 | 댓글 검토 카드에 게시물 썸네일(`ig_media.thumbnail_url`)을 함께 보여 주면 어떤 게시물 댓글인지 바로 앎 | `comments/page.tsx` | 낮음 | 제안 |

## 2026-10-20 병합 B·v1.24 이후 개선 제안 (Claude Code 윈도우) — 인수인계 [`IMPROVEMENT_HANDOFF_20261020.md`](IMPROVEMENT_HANDOFF_20261020.md)
| # | 구분 | 내용 | 근거 | 우선순위 | 상태 |
|---|---|---|---|---|---|
| G | ① 로직·기능 | 실제 고객 DM 왕복 시험(웹훅 → 초안 → 텔레그램 DM 봇) | 병합 후 관리자 웹훅·봇 재등록만 확인 | 높음 | 대기(주인님 협조) |
| H | ① 로직·기능 | 텔레그램 연동 코드 공용 모듈화 — 9개 프로그램에 같은 파일, `allowed_updates` 수정을 한 번에 전파 | `docs/SHARED_FEATURE_MAP.md` 10절 | 중간 | 제안 |
| I | ② UI·가독성 | 다크 전환 뒤 검토·로그인 화면 대비 점검(직접 색 잔존 여부) | v1.24 토큰 전환, 일부 화면 미열람 | 높음 | 대기 |
| J | ② UI·편의성 | 대시보드에 DM 대기 목록, 검토 카드 버튼 하단 고정(휴대폰) | v1.24 대시보드 | 중간 | 제안 |
| K | ③ 타 프로그램 연계 | INSTA 포스팅 게시 글 → 자동으로 댓글 모니터링 대상(같은 템플릿·같은 Meta 앱) | 두 프로그램 같은 「플로우 위저드 스타일」·같은 연결 | 중간 | 제안 |
| E·F·D | (기존) | 이력 검색·페이지 나눔 / 검토 카드 썸네일 / 통합 받은편지함 | 위 2026-10-17 표 | — | 백로그로 이동 |

### 타 프로그램 탐색 메모 (원칙 ⑫)
- threads-comment-reply·youtube-auto-reply: 같은 「검토 후 승인 + 텔레그램」 구조라 통합 매뉴얼 형식(5단계·복사 상자·봇 FAQ)을 그대로 이식하면 좋음. 두 프로그램 모두 「메시지를 못 찾아요」 FAQ가 없음.
- booking-reminder·crm-google-form 등 텔레그램 알림만 쓰는 5개: v1.21과 같은 수정이 코드에만 있고 미배포 — 다음 배포 때 반드시 포함.

## 2026-10-23 v1.36 댓글 자동 수집 회원 선택 — 처리 결과와 다음 제안 (Claude Code 윈도우 · 세션 `claude-win-20261023-insta-autocollect`)
- ✅ 처리: 예약 모니터링이 실제로 동작(실행 방식 회원 선택 · 5분 예약 등록) · 시작 시각 9시간 밀림 · AI 지시문 유튜브 문구 · 중지 직후 화면. 상세는 `AGENTS.md` v1.36.
- ⏳ 미확인(검수 한계): 시험 회원으로 시작·중지·실행 방식 바꾸기 실제 조작 — 다음에 시험 회원으로 로그인된 크롬에서 확인(같은 코드는 쓰레드 v1.27에서 확인됨). 「내 cron-job.org」 실제 작업 생성은 회원 본인 키가 있어야 해 미시험.

### 다음 개선 제안 (승인 전 — 구현 아님)
1. **프로그램 로직·기능**: 설정 상태 줄에 「다음 확인 예정 시각」(`last_run_at` + 주기) 표시 — 지금은 마지막 확인만 보여 12시간 주기 회원은 언제 도는지 알기 어렵다. 쓰레드·유튜브 댓글 앱도 같은 구조라 함께 넣을 수 있음. 근거: 관리자 계정 12시간 주기 운영 중(2026-10-23 DB).
2. **UI·사용 편의**: 「⏱ 예약 모니터링」과 「⏰ 예약 실행 방식」이 두 칸으로 떨어져 있어, 처음 쓰는 회원은 방식 칸을 못 보고 지나칠 수 있다 → 모니터링 칸 안에 「실행 방식: AIMaster 기본(바꾸기)」 한 줄 링크. 세 댓글 앱 공통.
3. **다른 프로그램과 연계**: 통합 받은편지함(`comment-inbox`)에서 「세 댓글 앱의 자동 수집 켜짐/꺼짐·마지막 확인 시각」을 한눈에 보여 주기 — 지금은 앱마다 설정 화면에 들어가야 안다.

## 2026-10-23 미배포 대기 — 자동 수집 상태 보기 (Claude Code 윈도우 · 세션 `claude-win-20261023-collect-status`)
- 주인님 승인(INSTA v1.36 보고 「추가 개선 제안」 3개, 「진행, 전부 미배포 대기」). 플랜: `comment-inbox/docs/PLAN_20261023_AUTO_COLLECT_STATUS.md`.
- 설정 「⏱ 예약 모니터링」에 「다음 확인 예정 약 ○월 ○일 ○○:○○」(마지막 확인 + 주기, 처음·지났으면 「곧(5분 안)」, 일시정지·키 없음·Vercel 꺼짐이면 「없음 — 위 실행 상태를 확인해 주세요」) — `lib/schedule.ts` `nextMonitoringAt`, `MonitoringSettingsForm.tsx` `runnable`(설정 화면이 실행 상태로 넘김).
- 「⏰ 실행 상태」 줄 아래에 늘 「실행 방식 바꾸기 ↓」 바로가기(`SchedulePublishingControl.tsx`, 키 없음·Vercel 꺼짐이면 기존처럼 「아래 … 에서 설정 ↓」).
- 검수: tsc·로컬 build 통과. **배포: 미배포 대기(작은 화면 수정)** — 다음 배포 때 버전 +0.01과 함께, 크롬에서 표시 확인 후 이 항목을 「배포됨(버전)」으로.

## 2026-11-06 v1.37 배포 (`claude-win-20261106-ytreply`)
- 미배포 대기였던 설정 「다음 확인 예정」·바로가기(`24562d6aa`)와 모델 교체 B(`3de8c5d73`) 운영 반영 완료.

## 2026-12-11 미배포 대기 — 공통 적용 3가지 (Claude Code 윈도우 · [역할: sns] Claude-sns)
- 무엇: 저장공간 위젯 한 줄(`app/layout.tsx`의 `<Script src="https://www.buylife.xyz/storage-widget.js" strategy="afterInteractive" />`), 로그아웃 「이 브라우저만」(`lib/actions/auth.ts` `signOut({ scope: "local" })`), 서버 로그인 기기 정보 전달(`lib/supabase/server.ts` `global.headers["User-Agent"]`).
- 근거: `node scripts/pending-check.mjs` 「[공통]」 3줄, 안내 `docs/HANDOFF_20261111_STORAGE_WIDGET_ROLLOUT.md`·`docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md` 2-1·2-2.
- 검수: `npx tsc --noEmit` 통과, 「[공통]」 3줄 사라짐, 0번 규칙 고지 고칠 곳 0. 빌드·배포·화면 확인은 하지 않음.
- **배포: 미배포 대기** — 다음 배포 때 버전 +0.01과 함께. 배포 뒤 확인: 화면 우하단 💾 사용량 표시, 이 프로그램에서 로그아웃해도 다른 프로그램 로그인이 유지되는지, 로그인 기기가 「기타」가 아닌 브라우저 이름으로 기록되는지.
- **2026-12-11 플랜 작성(구현 전, 주인님 결정 대기)**: 30일 자동 정리 플랜은 쓰레드 댓글 자동화와 한 문서로 묶음 → [`../../threads-comment-reply/docs/PLAN_20261211_RETENTION_30D.md`](../../threads-comment-reply/docs/PLAN_20261211_RETENTION_30D.md). 이 프로그램은 `ig_comments`·`ig_media`에 같은 설계 적용.
