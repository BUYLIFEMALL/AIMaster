# RE-LISTING-TREND-PARTIAL-MARK — 매물 알림 통계에 「앞부분만 읽은 회차」 표시

- CAT realty · ROLE CC-REALTY-01 · WORKSPACE D:\AIMaster · 2026-11-22
- 착수: 주인님 「진행해」, Master 착수 알림 `msg_75d9a9048ace`
- 허용 경로: `realty-listing-alert/extension/lib/stats.js`, `extension/background.js`, `app/results/StatsDashboard.tsx`, `tests/statsPartial.test.mjs`, `package.json`(test 목록), `docs/IMPROVEMENTS.md`, 이 파일
- 운영 DB 0 · AI 0 · 공공 API 0 · 빌드/배포 0 · 비용 없음

## 왜
상가(`42a2eddfd`)와 같은 문제 — 페이지 상한에 걸려 앞부분만 읽은 회차가 추이 그래프·직전 대비 칸에서 시장 하락처럼 보였다.

## 결과
| 항목 | 결과 | 판정 |
|---|---|---|
| 통계 요약에 상한 단지만 `partial: true` | 시험 1 | PASS |
| 옛 호출·빈 배열이면 예전 모양 그대로 | 시험 2 | PASS |
| 확장이 상한 단지 이름 전달·화면 표시 | 시험 3(소스 대조) | PASS |
| 전체 시험 | `npm test` 157/157 | PASS |
| 타입 검사 | `npx tsc --noEmit` 종료 0 | PASS |
| 실화면 | 배포 전이라 미확인 | NOT_RUN |

## 남은 일
- 다음 매물 알림 배포 때 확장 버전·ZIP·DB 버전 함께(미배포 대기).
- 배포 뒤 넓은 지역 감시 회차에서 노란 점·안내 문구 확인.
