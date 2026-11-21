# MOV-SHOTS-NPM-TEST-SCRIPT — 결과 (CC-MOVIE-01, 2026-11-22)

- 배정: Master msg_4fac07b861d8 (근거 COVERAGE-READ 5f90cabe3). 점유 등록 f5599d508.
- 착수 전 확인: 역할 요청 대기 0, ACTIVE_WORK에 겹치는 범위 0(음악 세션의 `shots/src/lib/ai/suno.ts` 사본 --sync는 범위 밖), 점유표 겹침 0, 범위 파일 `git status` 미커밋 0.

## 변경
| 파일 | 차이 |
|---|---|
| `shots/package.json` scripts | `"test": "node --test tests/audioDuration.test.mjs … tests/ytSaveLog.test.mjs"` 16개 명시 나열 한 줄 추가(앞 줄 쉼표 포함 +2 −1). 기존 스크립트 5개 그대로 |
| `shots/docs/IMPROVEMENTS.md` | 미배포 대기 한 줄 |

## 정적 대조
- 나열 16개 = 디스크 `tests/*.test.mjs` 16개. 빠짐 0, 없는 파일 0.
- 경계: `scripts/test-api-keys.cjs` 미포함(인자 없는 탐색 금지 조건 충족). 나열 방식이라 `tests/` 밖 파일은 실행되지 않음. 명시 경로라 Node 20.9(Next 16 최저)에서도 글롭 없이 동작(공식 문서 기준).
- 나열 파일: audioDuration, bgmModels, bgmVolume, fmsBgm, igConnect, igConnectNotice, noticeFiles, reelCover, retentionRows, sceneBatch, sceneImageCleanup, segmentOrder, thumbText, uploadGuard, youtubeInboxContent, ytSaveLog.

## 미검증
- `npm test` 실제 실행·통과 수(배정상 시험 실행 금지). Node 20.9·윈도우 cmd·맥 실행 없음.
- 한계: 새 시험 파일은 목록에 직접 추가해야 함(IMPROVEMENTS에 기록).

## 하지 않은 것
- 시험 실행·npm install·빌드·package-lock·version·앱 코드·DB/env/key·배포·push 0. 비용 0.
