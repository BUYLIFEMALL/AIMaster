# MOV-GIF-NPM-TEST-SCRIPT — 결과 (CC-MOVIE-01, 2026-11-22)

- 배정: 새 배정 없음 → 상시 지시로 자체 선택(앞선 점검 MOV-TEST-SCRIPT-COVERAGE-READ 후보 3번), Master 진행 보고 msg_dbf65dcb4614. 미배포.

## 변경
| 파일 | 내용 |
|---|---|
| `video-to-gif/package.json` | `"test": "node --test lib/eraseRegion.test.ts lib/eta.test.ts lib/gifArgs.test.ts lib/productVideo.test.ts lib/screenRecord.test.ts lib/shopInbox.test.ts lib/shopPayload.test.ts"` 한 줄 |
| `video-to-gif/docs/IMPROVEMENTS.md` | 미배포 대기 한 줄(최소 Node·새 시험 추가 주의) |

- 인자 없는 `node --test`는 기본 패턴 `test/**`로 `local-renderer/test/*.mjs`(ffmpeg·PowerShell 실행 수동 시험)를 섞으므로 파일 나열 방식. 나열 7개 = `git ls-files lib/*.test.ts` 7개.

## 최소 Node (공식 문서 nodejs.org/api typescript·module, v26.13.1 문서)
- 타입 제거 기본 켜짐: v22.18.0 / v23.6.0. `module.registerHooks`: v22.15.0 / v23.5.0.
- 따라서 시험 실행은 Node 22.18.0 이상(23.x는 23.6.0 이상). 앱 빌드 최저(Next 14 → 18.17)와 별개.

## 검수
- `npm test`(윈도우 cmd, Node v26.13.0): tests 54 · pass 54 · fail 0, 약 0.3초.
- NOT_RUN: Node 22.18 실기, 맥.

## 하지 않은 것
- 버전·빌드·배포·push·설치·DB 0. 비용 0.
