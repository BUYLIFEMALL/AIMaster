| 경우 | 결과 | 판정 |
|---|---|---|
| T0-no-db | 종료 0, docker 호출 0 | 통과 |
| T1-prereq-sha-tampered | 종료 2, docker 호출 0 | 통과 |
| T2-no-cand | 종료 2, docker 호출 0 | 통과 |
| T3-remote-context | 종료 2, docker 호출 2 | 통과 |
| T3b-env-DOCKER_HOST | 종료 2, docker 호출 0 | 통과 |
| T3c-env-DOCKER_CONTEXT | 종료 2, docker 호출 0 | 통과 |
| T4-same-name-exists | 종료 2, docker 호출 6 | 통과 |
| T5-image-missing | 종료 2, docker 호출 4 | 통과 |
| T5b-digest-mismatch | 종료 2, docker 호출 4 | 통과 |
| T6-label-mismatch-no-rm | 종료 3, 잠금 남김 true | 통과 |
| T7-label-task-exists | 종료 2, docker 호출 5 | 통과 |
| T8-other-container-changed | 종료 2, docker 호출 21 | 통과 |
| T9-sql-fail-cleanup | 종료 2, 잠금 해제 true | 통과 |
| T10-exception-cleanup | 종료 2, docker 호출 14 | 통과 |
| T11-never-ready | 종료 2, docker 호출 74 | 통과 |
| T12-lock-exists | 종료 2, docker 호출 0, 남의 잠금 그대로 | 통과 |
| T13-concurrent-same-lock | 실행 A(호출 21) / 거부 B(호출 0), 끝난 뒤 잠금 없음 | 통과 |
| T14-engine-name-race | 잠금을 따로 둬도 엔진 이름 충돌로 한쪽만 run 성공, 진 쪽 rm 0·종료 2 | 통과 |
| T15-rm-throws | 종료 3, 기록 남음 true, 잠금 남김 true | 통과 |
| T16-final-compare-throws | 종료 2, E4 비교 실패 기록, 잠금 해제 | 통과 |
| G1-no-shared-name-in-source | 원문 | 통과 |
| G2-docker-calls-only-via-pinned-helpers | 원문의 docker 직접 호출 2곳(도우미) | 통과 |

합계 22/22
