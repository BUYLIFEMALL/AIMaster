# RE-COMMERCIAL-V135-NOTICE-FAKE-RESULTS — 확장 안내 수정 + 가짜 결과 표 시험

- CAT realty · ROLE CC-REALTY-01 · WORKSPACE D:\AIMaster · 2026-11-23
- 승인: 주인님 「고치고 1번으로 진행해」 · 플랜 `commercial-land-trade-alert/docs/PLAN_20261123_EXTENSION_MISSING_NOTICE.md`(`8693337da`)
- 빌드·배포·push·유료 API·실제 수집·발송 0. 운영 DB 직접 접근 0.

## 1. 안내 수정 `c82afffde` (미배포)
| 검사 | 결과 |
|---|---|
| 격리 렌더 8가지(확장 없음·수집 전·계정 다름·응답 늦음·설정 4) | 수정 전 4 FAIL / 4 PASS → 수정 후 8 PASS |
| 단위 시험 | 110/110 |
| tsc · eslint(2파일) | 0 · 0 |
| 캡처 육안(내부 폭 355px) | 잘림 없음 |
| `next build`, 운영 화면의 새 문구 | NOT_RUN(배포 때) |

격리 렌더는 실제 컴포넌트와 CSS에 모의 서버 액션·가짜 확장 응답을 붙인 것이며, Next.js 전체 앱 실행이 아니다.

## 2. 가짜 결과 표 시험 — 운영 v1.35, 윈도우 ego lite 390·1280px
실행: `ego-browser nodejs < commercial-land-trade-alert/tests/manual/resultsFakeData.ego.mjs`

| 검사 | 390 | 1280 |
|---|---|---|
| 넘침 없음·마지막 열까지 닿음 | PASS | PASS |
| 39건 → 37줄 묶음, 9칸, 건수 | PASS | PASS |
| 행정동·이전 회차·앞부분만 읽음·그래프 | PASS | PASS |
| 가격 내림 거르기 5줄 | PASS | PASS |
| **칸 사이 여백** | **FAIL 0px** | **FAIL 0px** |
| **시세 대비 글자 명암비(기준 4.5)** | **FAIL 2.6** | **FAIL 2.6** |
| 확장에 읽기 요청만, 시험 중 `fetch` 쓰기 | PASS 0 | PASS 0 |

첫 실행은 25개 모두 PASS였으나 캡처에서 글자 붙음을 발견해 여백·명암비 판정을 추가했다.

## 3. 새 결함(미수정, 승인 범위 밖)
- `mx-table` 정의가 v1.34 리뉴얼 `910a83ed1`(2026-11-12)에서 빠졌다. 쓰는 표 4개: 수집 결과, 감시 화면 비교, 변동 기록, 실거래 내역.
- 실제 자료로도 확인: 운영 `/trades` 50줄 칸 여백 0px. 따라서 2026-11-22 읽기 검수의 `/trades` PASS는 열림·폭·문구에만 유효하고 표 모양은 FAIL이다.
- `mx-chip-green`도 같은 커밋에서 빠졌고 쓰는 줄이 1곳 있다.
- 밝은 테마용 `text-blue-700`·`text-red-600`·`text-amber-700`이 어두운 바탕에 남아 있다.

## 4. 이 시험이 증명하지 않는 것
실제 확장 연동·네이버 수집·알림 발송·저장, 실제 휴대폰. 통계 값은 손으로 만든 가짜라 계산 정확성도 검증하지 않는다.

## 5. 맥미니 독립 재현 (CX-QA-01, `msg_035d8060ef3b`)
- 같은 스크립트 `f88d618c5` 1회: PASS 25 / FAIL 4(여백 0px·명암비 2.6, 두 폭) / BLOCKED 0. 윈도우 결과와 같음.
- 캡처 육안으로 글자 붙음 확인. 390px에서 저장공간 위젯이 표 왼쪽 아래 줄을 덮는 것도 관찰.
