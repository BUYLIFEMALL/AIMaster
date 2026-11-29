| 경우 | 대본 | 종료 코드 | docker 호출 | 판정 |
|---|---|---|---|---|
| T0-no-db | happy | 0 (기대 0) | 0 | 통과 |
| T1-prereq-sha-tampered | happy | 2 (기대 2) | 0 | 통과 |
| T2-no-cand | happy | 2 (기대 2) | 0 | 통과 |
| T3-remote-engine | remote | 2 (기대 2) | 2 | 통과 |
| T4-same-name-exists | samename | 2 (기대 2) | 5 | 통과 |
| T5-image-missing | noimage | 2 (기대 2) | 3 | 통과 |
| T5b-digest-mismatch | digest | 2 (기대 2) | 3 | 통과 |
| T6-label-mismatch-no-rm | label-mismatch | 3 (기대 3) | 19 | 통과 |
| T7-concurrent-task | concurrent | 2 (기대 2) | 4 | 통과 |
| T8-other-container-changed | shared-changed | 2 (기대 2) | 20 | 통과 |
| T9-sql-fail-cleanup | happy | 2 (기대 2) | 20 | 통과 |
| T10-exception-cleanup | inspect-throws | 2 (기대 2) | 13 | 통과 |
| T11-never-ready | never-ready | 2 (기대 2) | 73 | 통과 |
| G1-no-shared-name-in-source | — | — | — | 통과 |

합계 14/14
