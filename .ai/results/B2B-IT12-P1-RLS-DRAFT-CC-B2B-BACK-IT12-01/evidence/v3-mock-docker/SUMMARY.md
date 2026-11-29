# v3 차단 확인 — 가짜 docker(2026-11-29, Master msg_a8ba5cb7ebcb)

`mock-docker.mjs`를 `node --import`로 먼저 불러, `child_process`의 docker 호출을 기록하고 실제 실행 없이 바로 오류로 끝낸다. 실제 Docker·DB·컨테이너 접속은 0이다. 변조는 scratchpad 사본에서만 했고, 제출 폴더 파일은 바꾸지 않았다.

| 경우 | 실행 | 종료 코드 | docker 호출 | 멈춘 곳 |
|---|---|---|---|---|
| T0 대조군 | 제출 실행기 `--db` | 1 | **1**(`docker context show`) | 정적 12/12 통과 → 첫 docker 호출에서 가짜가 막음(가짜가 호출을 잡는다는 증거) |
| T1 지문 변조 | 전제 목록 include[9](0010) sha256을 0으로 바꾼 사본 `--db` | 2 | **0** | S9 실패 → `--db` 첫 분기 |
| T2 후보 사본 없음 | 제출 실행기 `--db --cand D:/PDS/_tmp/NO-SUCH-CANDIDATE` | 2 | **0** | S5 미검증(실패) → `--db` 첫 분기 |
| T3 목록 누락 | include에서 0041을 뺀 사본 `--db` | 2 | **0** | S9 실패(목록 밖 0041) → `--db` 첫 분기 |

`*.docker-calls.log`는 호출 기록이다(T1~T3은 빈 파일). `*.out.txt`는 실행 출력이며, scratchpad 경로는 `<scratch>`로 바꿨다.
