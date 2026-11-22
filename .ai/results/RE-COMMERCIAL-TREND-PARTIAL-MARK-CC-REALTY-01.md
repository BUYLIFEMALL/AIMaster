# RE-COMMERCIAL-TREND-PARTIAL-MARK — 상가 추이 그래프에 「앞부분만 읽은 회차」 표시

- CAT realty · ROLE CC-REALTY-01 · WORKSPACE D:\AIMaster · 2026-11-22
- 착수 알림: Master `msg_8d369c5b97c8`(지시 없음 → 개선 문서 처리 대기에서 무비용 후보 선택)
- 허용 경로: `commercial-land-trade-alert/extension/lib/stats.js`, `extension/background.js`, `src/components/watch/StatsDashboard.tsx`, `tests/statsPartial.test.mjs`(신규), `tests/keepResult.test.mjs`(기대값 한 줄), `package.json`(시험 등록), `docs/IMPROVEMENTS.md`, 이 파일
- 비용 없음: 빌드·배포 0, DB 0, AI 0, 공공 API·네이버 수집 0

## 왜
`docs/IMPROVEMENTS.md` 「v1.26 교체 후 수집 확인」 처리 대기: 15페이지 상한에 닿은 회차가 추이 그래프에서 실제 하락(302→280)처럼 보임. 코드 확인 결과 수집기는 `complete`를 돌려주고 결과 화면에는 경고가 있으나, 통계 스냅샷·그래프·「지금 매물」 칸에는 표시가 없었다. 기준 프로그램 `realty-listing-alert`에도 없음.

## 한 일
| 파일 | 변경 |
|---|---|
| `extension/lib/stats.js` | `summarizeTable(…, partialWatches = [])` → 그 감시 화면 묶음에만 `partial: true`. 칸이 없으면 예전 모양 그대로(옛 기록 호환) |
| `extension/background.js` | 기록 저장 한 줄: 이번 회차 `perTarget` 중 `!complete` 화면 이름을 넘김 |
| `src/components/watch/StatsDashboard.tsx` | 그 회차 점 = 속이 빈 노란 점, 머리 「⚠ 앞부분만 읽은 회차」, 그래프 아래 안내, 「지금 매물」 차이에 「일부 화면 앞부분만 읽어 참고만」 |

## 검수
| 항목 | 결과 |
|---|---|
| `npx tsc --noEmit` | PASS(종료 0, 오류 0) |
| `npm test` | PASS 110/110(새 시험 3 포함) |
| 기존 `keepResult` 8번 | 기대값만 「다섯째 칸 허용」으로 — 이번 회차 `table`·`perTarget`만 쓰는지 검사 의도 유지 |
| 실화면 | NOT_RUN — 미배포. 다음 상가 배포 뒤 상한에 닿는 넓은 화면 회차에서 확인(새로 쌓이는 회차부터 표시) |

## 배포
미배포 대기. 확장 코드 변경이라 다음 상가 배포 때 manifest·ZIP·DB 버전을 함께 올린다.

## 후속 후보
- 같은 보완을 `realty-listing-alert` 통계(`extension/lib/stats.js`·`app/results/StatsDashboard.tsx`)에.
