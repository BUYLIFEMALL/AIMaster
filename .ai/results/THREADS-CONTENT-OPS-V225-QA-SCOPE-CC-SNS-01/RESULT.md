# THREADS-CONTENT-OPS-V225-QA-SCOPE — 읽기 결과 (CC-SNS-01, 2026-11-28)

배정: Master msg_cc8be42ea6c7. 읽기만 — 코드 편집·운영·키·발송·빌드 0. 이미 검수한 범위는 재배정하지 않음.

## 1. 운영 v2.25 고정 입력
- 별칭 `threads-content-ops.buylife.xyz` = `dpl_2yXXtg4TW2Hn81EdDAWN51MDzaLQ` (READY, 2026-11-07 10:15 KST). 카탈로그 v2.25 = 코드 v2.25.
- Vercel 업로드 파일 112개를 지문(sha1)으로 git과 대조: **`b672305a1`(11-07 10:18, 배포 3분 뒤 커밋)과 106개 일치**, 다른 4개(`app/globals.css`, `AttentionComposer.tsx`, `UsageGuide.tsx`, `page.tsx`)는 Vercel 파일 내용을 읽어 비교하니 **줄바꿈만 다르고 내용 동일(diff 0줄)**, 나머지 2개는 빌드 부산물(`next-env.d.ts`, `tsconfig.tsbuildinfo`).
- ⇒ 운영 기준 = `b672305a1` 앱 트리 `0a043ae12e11047065824cadb71b96be2a74a16c`.

## 2. 미배포 12커밋 분류 (b672305a1..HEAD, 폴더 코드 변경 기준)
| 묶음 | 커밋 | 검수 상태 |
|---|---|---|
| 고지·검색 허용 | `9810804f1`·`1def2373a` (NOTICE·ai.txt·robots.txt) | 전 프로그램 공통 작업, 별도 검수 대상 아님 |
| 쿠팡 검색(쇼핑제휴 이식) | `ada58ebca` (`lib/affiliate-clients/coupangApi.ts`) | 이 폴더 기준 검수 기록 미확인 |
| Perplexity 수동 수집 | `c4cd79d6a` (16파일, 시험 2개 추가) | ⚠️ 추가 시험 `tests/perplexity-manual*.test.cjs` 2개가 `package.json` `test`에 없음 → `npm test` 48/48에 미포함 |
| IMP-04~08·매뉴얼 | `2b9666719`·`5e54e7e36`·`47baa3ce7`·`1a594b91b` | 1차 CX-QA-01 31/31(데이터 함수), 화면·키보드 NOT_RUN |
| 375px·대시보드 44px | `edf37150f` | 후속 CX-QA-01: 고정 트리 `898c8d3ffb25`에서 npm test 48/48·tsc 0, 375px 넘침 0(AG-UI 증거 대조), **44px 미달 48개 남음(create 32·manage 15·accounts 1), 모달 키보드·ARIA 재실측 없음** |
| **순수 델타(미검수)** | `4cb4b6f86`(create P1 16개 44px) · `460dc0068`(P2 칩 12개 44px) · `feccc9c00`(manage/accounts 44px + 카테고리 관리 모달 Escape 닫기·「관리」 버튼 포커스 복귀) | **미검수** — 6파일 +40 −28 |

- HEAD 앱 트리 `e1f249a7ea41ec577d3e40abb1b2ea06f3324d0a`, 폴더 마지막 커밋 `feccc9c00`(11-27 18:52). 현재 점유·미커밋 없음. 주인: agy-design(AG-UI-01) 작업 보존.
- 정적 참고(추정치, 실측 아님): HEAD 기준 `<button>` 다음 3줄 안 44px 클래스 — AttentionComposer 27개 중 ~8, DraftComposer 22개 중 ~2, ScheduleCalendarView 10개 중 ~4. 「create 32 → 16+12=28 수정」 주장과 실측 간 차이 가능 → 실측 필요.

## 3. 위험한 실제 절차 없이 가능한 모의 검수 방법 (제안)
1. **고정 사본**: `git archive feccc9c00 threads-content-ops`(트리 e1f249a7)를 저장소 밖 같은 드라이브 임시 폴더로, 기존 `node_modules` 정션 연결(설치 0).
2. **회귀**: `npm test`(6파일) + 빠진 `tests/perplexity-manual.test.cjs`·`perplexity-manual-screen.test.cjs` 별도 실행 + `tsc --noEmit`.
3. **정적 델타 대조**: 3커밋 diff(6파일)에서 바뀐 버튼·칩 목록과 클래스(`min-h-11`/`min-w-11`)를 표로, 남은 미달 버튼 목록 산출.
4. **화면 모의(375px·44px·키보드)**: 격리 사본에만 확인용 페이지를 두고 컴포넌트에 가짜 props·가짜 fetch 주입(로그인·DB·Meta·AI 0) → 메인 브라우저에서 375px로 버튼 `getBoundingClientRect` 실측(44px 미달 개수), 카테고리 관리 모달 Escape 닫힘·「관리」 버튼 포커스 복귀, `aria-selected`/`role="tab"` 확인. 운영 주소·실계정 미사용.
5. 결과: 증거 폴더(지문·캡처·측정 JSON)만, 공유 제품 편집 0.

## 4. 정리 표시 제안 (검증 근거만)
- `package.json` `test`에 Perplexity 시험 2개 누락 — 근거: `ls tests` 8개 vs 스크립트 6개. 제안만(수정 0).
- PENDING_DEPLOYS 286행 「v2.25 · 11-07」 기록과 운영 일치(이번 대조로 확인).
