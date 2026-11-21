# MOV-AVS-NPM-TEST-SCRIPT — 결과 (CC-MOVIE-01, 2026-11-22)

- 지시: 주인님 채팅(「진행하고 master에게 보고해」), Master 시작 보고 msg_4cb5ed230936. 미배포.

## 변경
| 파일 | 내용 |
|---|---|
| `ai-video-studio/package.json` | `test`: `… --test tests/*.test.mjs` → `… --test` + `tests/` 시험 18개 이름 나열 (`--conditions=react-server --import tsx` 유지) |
| `ai-video-studio/docs/IMPROVEMENTS.md` | 미배포 대기 한 줄 |

- 이유: 따옴표 없는 글롭은 맥·리눅스에서는 셸이 펼치고, 윈도우 cmd에서는 그대로 Node에 넘어가 Node 자체 글롭 지원 여부에 따라 결과가 달라짐. 나열 방식이면 셸·Node 버전과 상관없이 같은 파일을 돈다.
- 나열 18개 = `git ls-files tests/*.test.mjs` 18개(스크립트로 목록 생성).

## 검수
- `npm test`(윈도우 cmd, Node v26.13.0): tests 113 · pass 113 · fail 0, 약 0.6초.
- NOT_RUN: 맥·낮은 Node 버전 실기.

## 하지 않은 것
- 버전·빌드·배포·push·설치·DB 0. 비용 0.
