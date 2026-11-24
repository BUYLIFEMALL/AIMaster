# 개선 제안 — AI 중개사무소 고객관리 자동화 (`realty-client-desk`)

양식: 발견 근거 · 영향 · 우선순위 · 상태. 미구현 제안을 완료로 적지 않는다. (2026-11-13 [역할: realty] 전체 점검에서 새로 만듦 — 그 전 기록은 `AGENTS.md` 「5. 남은 일」)

## 지금 상태 (2026-11-13)
- v1.10 운영(2026-11-08). 플랜 1~4단계 모두 끝·2026-11-03 회원 공개, 중개보수 계산기, 실제 문자 검수(일정 알림·광고 문자·수신거부) 끝.
- **배포 완료 v1.11(2026-11-19, 원래 미배포 대기 2026-11-17 RE-20261117-02)**: 저장공간 위젯 한 줄(`src/app/layout.tsx`, `next/script` `afterInteractive`) + 서버 로그인 기기 정보 전달(`src/lib/supabase/server.ts` `global.headers["User-Agent"]`). tsc 0, 기존 시험 24/24, `pending-check` 공통 대기 없음. 위젯 실제 표시는 배포 뒤 확인(지금 미검수). 아래 로그아웃 1건과 함께 다음 배포 때 내보냄 — 공통 3건 모두 코드 반영 끝.
- **배포 완료 v1.11(2026-11-19, 원래 미배포 대기 2026-11-16 RE-20261116-06)**: 로그아웃 이 브라우저만 — `src/lib/actions/auth.ts` `signOut({ scope: "local" })` 한 줄(tsc 0, 기존 시험 24/24). 다음 배포 때 함께. **남은 공통 2건**(위젯·서버 기기 정보)과 원래 목록: 저장공간 위젯 한 줄(`docs/HANDOFF_20261111_STORAGE_WIDGET_ROLLOUT.md`) · 로그아웃 `signOut({ scope: "local" })`(`src/lib/actions/auth.ts`) · 서버 로그인 기기 정보 전달(`docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md`). 확인: `node scripts/pending-check.mjs realty-client-desk`.
- 보관: 관리자 지정 1년(정리 코드 `src/lib/schedulerMember/dispatch.ts`가 `profiles.retention_exempt` 회원을 뺌 — 11-13 코드로 확인).

## 1. 프로그램 로직·기능
| # | 내용 | 근거 | 우선 | 상태 |
|---|---|---|---|---|
| L-1 | 「맞는 고객」 결과에 그 지역 최근 실거래 한 줄(실거래 프로그램 자료) — 고객에게 설명할 근거 | 맞는 고객 화면은 조건 일치만 보여 줌 | 낮음 | **배포 완료 v1.11(2026-11-19, RE-20261119-DESK)** — 매물 상세 「📈 시군구 동 최근 실거래」 최대 3줄, `src/lib/desk/tradeHint.ts`·시험 6. 보완(Master msg_d05ff0a510fa): 조회 전에 주소를 시군구 목록 사본(`src/lib/desk/districts.ts`, 원본 실거래 `districts.ts` SIDO_GROUPS 256곳)으로 하나의 `sgg_cd`로 정하고(동명 시군구는 주소 시·도 글자로만, 광주·전남은 목록 묶음 「전남광주」 12…), 조회는 그 코드·동·거래 종류로 3건만. 못 정하면 조회·표시 안 함, 조회 오류면 줄 전체 숨김, 빈값이면 「실거래 프로그램에서 켜면 보여요」. 날짜는 계약일(CTRT_DAY) |
| L-2 | 광고 문자 발송 기록에 「수신거부로 빠진 고객 수」를 같이 남기기 | 코드 확인(2026-11-19): 사람별 「보낼 수 없음: 사유」·발송 결과 사유는 이미 표시, 발송 기록 표엔 보낸 건만 | 낮음 | **배포 완료 v1.11(2026-11-19, RE-20261119-DESK)** — 고객 목록 머리에 사유별 합계 한 줄(`src/lib/desk/skipSummary.ts`, 화면 계산만·저장 없음, 시험 3) |
| L-3 | 고객 목록에서 고객별 「맞는 내 매물 n건」과 가장 최근 매물 링크(고객 → 매물 방향. 매물 → 고객 방향은 이미 있음) | 2026-11-20 RE-EXT-CRM-NEXT-SCOPE(Master msg_1c32b34e2018 배정) | 중간 | **배포 완료 v1.12(2026-11-20)** — `fdd7a6c2d`(새 순수 함수 `src/lib/desk/clientMatches.ts`·`clients/page.tsx`·시험 6) + `a6982d15`(`npm test` 등록, 전체 46/46). 기존 `matchReasons`를 인자로 받아 재사용, 본인 「광고 중」 매물 최근 200건만 읽기(user_id 조건), 상한에 닿으면 「최근 매물 200건 중」으로 범위 표시, 매도·임대·계약·종료 고객은 줄 숨김, 조회 오류면 줄 숨김. tsc 0, Mac 국소 검수 PASS. DB·발송·외부 호출 0. 실화면·실제 RLS는 다음 고객관리 배포 뒤 시험 계정으로 확인 |
| C-1 | 매물 알림 새 매물·가격 변동 줄 → 「미저장 후보」 폼 → 의뢰 확인 → 비광고 「후보」 저장 | 2026-11-20 RE-CRM-C1-LISTING-HANDOFF-IMPLEMENT(주인님 승인 CMD-20261120-013, 설계 `beeeaa463`) | 높음 | **배포 완료 v1.12(2026-11-20, 운영 SQL 후보 상태 적용 뒤)** — 받는 쪽 `src/lib/desk/prefill.ts`(재검사·중복 경고·A6 받는 단계)·`src/components/desk/ListingIntake.tsx`·`AddListingForm` 후보 모드(의뢰 확인란·응답 불명 안내)·후보 전용 `addCandidateListingAction`(서버가 확인값 강제, 상태 「후보」)·`src/lib/actions/handoff.ts`(계정 비교값)·상태 목록 「후보」·시험 9(연결 시험 포함, 전체 55/55). **배포 순서: 운영 SQL `supabase/migrations/20261120010000_listing_candidate_status.sql` 먼저(별도 승인) → 고객관리 v1.12** — SQL 없이 배포하면 후보 저장이 제약 오류. 매물 알림 v1.47과 함께 나가야 버튼이 동작. 실화면(COOP·opener 유지·로그인 복귀)은 배포 뒤 시험 계정으로 |
| C-1a | 매물 상태 바꾸기 결과를 그 줄에 표시(DB 거부·바뀐 행 0·응답 불명) — 예전엔 실패해도 문구 없음 | 2026-11-20 주인님 「진행하고 MASTER에게 보고해」(C-1 PLAN §6-2·E12 후속) | 중간 | **배포 완료 v1.12(2026-11-20)** — `11d6b69ff`: `updateListingStatusAction`이 결과를 돌려주고 `.select("id")`로 바뀐 행을 확인, 새 `src/components/desk/ListingStatusForm.tsx`(오류·성공 문구, 응답 불명 시 자동 재시도 없이 새로고침 안내). tsc 0, 시험 55/55. 롤백용 v1.11 호환판은 `docs/rollback/`(패치·시험 42/42, 미배포) |
| SEC-1 | Next.js 보안 패치 16.4.2 → 16.4.6(`eslint-config-next` 함께) — npm audit 운영 의존성 moderate 7개 공지(16.0.0~16.4.4) 해소, 빌드 첫 실행 `SecurityFatalError` 경고 해소 | 2026-11-20 주인님 「진행하고 MASTER에게 보고해」, 조사 `.ai/results/RE-NEXT-UPGRADE-READBACK-CC-REALTY-01.md` | 중간 | **배포 완료 v1.12(2026-11-20)** — `package.json`·`package-lock.json`만. `npm audit --omit=dev` 0건, tsc 0, 시험 62/62, `npm run build` 2회 모두 경고 없이 통과. 린트용 `unrs-resolver` 설치 후 스크립트는 npm 허용 목록 밖이라 막힘(빌드·시험 영향 없음). v1.12 묶음과 함께 배포 |
| C-1b | **v1.12 운영 실화면에서 발견(2026-11-20)**: 상태를 바꾸고 저장하면 결과 문구·「후보 · 광고 전」 표시는 맞지만 선택 상자가 첫 값 「광고 중」으로 보임(새로고침하면 정상) — 그대로 다시 「상태 저장」을 누르면 후보가 광고 중으로 바뀔 위험. 원인: `<form action>`이면 React가 저장 뒤 폼을 자동 초기화 | v1.12 배포 묶음 R2 | 높음 | **배포 완료 v1.13(2026-11-20, `dpl_62fXhZjS25V2JmktBP2jjtiM2sTy`, 실화면 저장 직후 select=후보·재저장 후 후보 유지 PASS)** — `ListingStatusForm`을 `onSubmit` + `startTransition`으로 바꿔 자동 초기화 차단, 회귀 시험 1(전체 63/63), tsc 0, build 0. 배포 묶음 3단계(매물 알림 v1.47)는 이 수정 배포 전까지 보류 |
| C-1c | 매물 등록 폼(일반·후보 모드)이 저장 실패·응답 불명 때 입력을 잃음 — `<form action>` 자동 초기화(React 19.2.4 `startHostTransition`이 결과와 무관하게 `requestFormReset` 호출, PLAN E9) | 2026-11-20 Master 별도 후보 지시·주인님 「진행해」 | 중간 | **미배포 대기(독립 후보)** — 보완 `506f7ae9c`(성공 응답마다 seq), `ab28b259c`(모드별 seq·숨은 formMode — 저장 중 후보↔일반 전환 뒤 늦은 응답은 제출 모드 폼에만, 일반 성공이 도착한 후보를 버리지 않음; Mac 72/72·추가 25/25 국소 수락). 처음 판 — `AddListingForm`을 `onSubmit` + `startTransition`으로(성공 때만 key로 새 폼), 시험 `tests/addListingForm.test.mjs` 3(전체 66/66), tsc 0, build 0. 실패 상황 실화면 재현은 안 함. 다음 고객관리 배포 때 함께 |
| C-1d | (기록만) 같은 후보 모드에서 후보 A 저장 중 후보 B 도착 | 2026-11-20 Master `msg_e75694beba2e` | 낮음 | **현재 수신 흐름의 제한(코드 근거)**: 같은 탭에 B가 들어오는 경로 없음 — `ListingIntake`는 마운트 때 한 번만 `startDeskReceive`(useEffect `[]`), 후보 1건 처리 뒤 `finish()`·ACK 뒤 `clearOpener()`로 끝나고, 보내는 쪽은 누를 때마다 `window.open(url, "_blank")`로 **새 탭**을 연다 → B는 새 고객관리 탭으로 감. **미검증**: 실제 브라우저에서 같은 탭 재사용·opener 유지 여부, 실제 지연 응답(모드 전환 포함) — DOM 시험 도구 없음, 다음 배포 뒤 실화면. 수신 흐름을 바꿔 같은 탭에 여러 후보를 받게 되면 후보 식별값을 폼 key에 넣는 보완 필요 |

## 2. UI·사용 편의
| # | 내용 | 상태 |
|---|---|---|
| U-1 | 문자 보내기 전 「(광고)·사무소 이름·무료 수신거부」가 붙은 최종 문구 미리보기를 휴대폰 화면 모양으로 | **배포 완료 v1.11(2026-11-19)** — `src/components/desk/PhonePreview.tsx` 휴대폰 말풍선 틀(표시만, 발송·선택·권한 그대로), 375px 합성 문자 3종 넘침 없음 확인 |
| U-1a | 「고객이 받는 모양」 단문·장문 안내를 실제 발송과 같은 바이트 기준으로 — 예전엔 글자 수 90자로만 판정했으나 실제 발송(`sendSms`, type 미지정)은 SOLAPI가 바이트(한글 2·영문 1, 90바이트 초과 장문)로 판정해 한글 46자 이상이면 화면만 단문처럼 보였음 | **배포 완료 v1.11(2026-11-19, 주인님 지시)** — `src/lib/desk/smsBytes.ts`(시험 2) + `SendAdForm.tsx` 안내 한 줄 「약 ○바이트 — 장문(LMS) 요금/단문 범위, 최종 구분은 문자 회사」. 발송·요금 로직 그대로. 보완(Master msg_f529c65ef361·msg_6036ab5dfd3a): 미리보기 맺음말에 처음부터 실제와 같은 16자 예시 토큰(`OPTOUT_SAMPLE_TOKEN`)을 넣고 치환 없이 그대로 셈(예전 자리표시 15바이트로 1바이트 어긋남·본문 속 같은 글자 치환 문제 해소), 공급자 인코딩·고객별 문구 차이가 있을 수 있어 화면은 항상 「약 ○바이트 추정」으로만 표시. 시험 5(실제 발송 문구와 바이트 일치·본문 속 자리표시·90/91 경계·이모지·힣/똠/NUL) |

## 3. 다른 프로그램과 연계
| # | 내용 | 상태 |
|---|---|---|
| C-1 | 매물 알림(`realty-listing-alert`)의 새 매물을 「내 매물 후보」로 가져오기 — 회원이 고른 것만(자동 등록 아님, 중개사 전화번호는 넘기지 않음) | 구현·배포됨 — 위 §1 C-1(v1.12) 참고. 실화면 E 검수는 대기 |
| C-2 | 관심 지역 한 번 등록(실거래·매물 알림·상가와 함께) — `real_estate_sales/docs/IMPROVEMENTS.md` 2026-11-13 「연계」 | 검토 |
