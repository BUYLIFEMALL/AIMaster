# 플랜 — 실거래 알림을 채널별로 기록해, 실패한 채널만 다음 회차에 다시 보내기 (결함 C)

- 작성: 2026-11-23 · [역할: realty] Claude(RealEstate) `claude-win-20261024-realty`
- 상태: **구현 끝·미배포 대기(2026-11-24)** — 주인님 채팅 승인(결정 1 「추가」, 결정 2는 권장안 「7일치 한 번에 요약 1통」). 운영 DB 칸 추가 적용(`supabase/migrations/20261124010000_user_trades_notified_channels.sql`, 기존 행 null 확인), 코드 `src/lib/trades/channelRetry.ts`·`collect.ts`, 시험 `tests/channelRetry.test.mjs` 4개(전체 122/122), tsc 0. 다음 상가 배포 때 함께 나감.
- 근거: `.ai/results/RE-KAKAO-SCOPE-403-CC-REALTY-01.md` 결함 C, 11-17~11-23 시험 계정 카톡 40건 누락

## 1. 문제
`src/lib/trades/collect.ts` `notifyUser`는 텔레그램·이메일·카톡 중 **하나라도 성공하면** 그 회차 거래 전부에 `commercial_land_user_trades.notified_at`을 찍는다. 그래서 카톡만 실패한 거래는 다음 회차에 「이미 보냄」으로 빠져 **카톡으로는 영영 가지 않는다**. 표에는 채널 구분이 없다(칸: `user_id, trade_id, notified_at, viewed_at, created_at`, 11-23 읽기 확인).

11-23 수정 B로 401·403(다시 연결 필요)은 「다시 연결 필요」 표시가 되어 헛발송이 멈춘다. C가 남기는 것은 **일시 오류(카카오 5xx·네트워크·이메일 일시 실패)** 때 그 채널 몫이 빠지는 문제다.

## 2. 방법(권장안)
1. DB: `commercial_land_user_trades`에 `notified_channels text[]`(비어 있어도 됨) 칸 하나 추가. 기존 행은 그대로(값 없음 = 예전 방식으로 「모든 채널 보냄」으로 본다 — 옛 거래를 한꺼번에 다시 보내지 않게).
2. `notifyUser`: 후보 거래를 채널마다 따로 거른다 — 그 채널 이름이 `notified_channels`에 없는 거래만 그 채널로 보낸다(채널마다 글을 따로 만듦, 기존 문구 함수 그대로).
3. 보낸 뒤: 성공한 채널 이름을 거래별로 합쳐 저장(`notified_at`은 처음 성공 시각 유지). 모두 실패하면 지금처럼 기록하지 않는다.
4. 다시 보내는 기간은 지금 후보 조건(최근 7일 처음 본 거래·`ALERT_RECENT_DAYS`) 그대로 — 그 뒤에는 자연히 멈춘다. 401·403으로 「다시 연결 필요」가 된 카톡은 B대로 건너뛰고, 다시 연결하면 남은 7일치 몫이 한 번에 묶여 간다(한 번에 `MAX_ALERTS_PER_RUN` 상한 유지).
5. 시험: 「텔레그램 성공·카톡 일시 실패 → 다음 회차 카톡만 다시」「옛 행(칸 비어 있음)은 다시 안 보냄」「모두 실패 → 기록 없음」「같은 거래가 채널마다 한 번씩만」 모의 시험.

## 3. 하지 않는 것
- 매물 알림(`realty-listing-alert`)은 실제 알림을 회원 PC 확장이 보내므로 이 플랜 대상이 아니다(확장은 실패 상태를 PC에 기록하는 방식, 11-23 D 반영).
- 채널별 실패 횟수 상한·관리자 화면 표시는 넣지 않는다(7일 창으로 충분).

## 4. 결정 항목(주인님)
| 항목 | 권장 | 다른 선택 |
|---|---|---|
| DB 칸 추가 `notified_channels text[]` (운영 DB `esgxyikcnnvmlhygjkth`, 마이그레이션 1개, 되돌리기 쉬움) | 추가 | 추가하지 않고 C를 접음(B로 403 반복은 이미 막힘) |
| 다시 연결 뒤 밀린 카톡을 묶어 보내기 | 7일치를 한 번에 요약 1통 | 다시 연결 이후 새 거래만 |

## 5. 비용·배포
- 개발·시험: 무료(로컬 모의 시험).
- DB: 칸 추가 1회(무료).
- 배포: 상가 다음 배포에 동행(빌드 1회는 그때 함께, 단독 배포 없음).
- 회원 부담: 없음.

## 6. 산출물
`supabase/migrations/2026112x_commercial_land_user_trades_notified_channels.sql`, `src/lib/trades/collect.ts`, 시험 1개, `docs/IMPROVEMENTS.md`·루트 `docs/PENDING_DEPLOYS.md` 갱신.
