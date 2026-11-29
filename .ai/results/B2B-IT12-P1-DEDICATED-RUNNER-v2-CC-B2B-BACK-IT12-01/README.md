# P1 전용 환경 실행기 v2 — E3 호출 고정·E13 원자적 단일 실행·정리 예외 보완(NOT_RUN)

- 담당: CC-B2B-BACK-IT12-01. 보완 지시: Master `msg_347fd0a31cb5`(2026-11-30). 검수: Master
- 보존한 것(바꾸지 않음)
  - v3 원본 `.ai/results/B2B-IT12-P1-RLS-DRAFT-CC-B2B-BACK-IT12-01/`(`SHA256SUMS b066e9ef…`, 24/24)
  - 전용 실행기 v1 `.ai/results/B2B-IT12-P1-DEDICATED-RUNNER-CC-B2B-BACK-IT12-01/`(`SHA256SUMS 293e2828…`)
- 하지 않은 것: 실제 `docker run`과 모든 실제 Docker 호출, SQL, R1~R7, 공용 컨테이너, 스테이징, 운영
- 바뀌지 않은 조건(E1·E2·E4~E12)은 v1 README 3절과 같습니다. 이 문서는 바뀐 것만 적습니다.

## 1. 파일

| 파일 | 내용 |
|---|---|
| `check-p1-revoke-dedicated.mjs` | 실행기 v2(330줄) |
| `v3-to-dedicated-v2.diff` | v3 원본 대비(33줄 지움, 118줄 더함). 정적 S1~S11 본문은 그대로 |
| `v1-to-v2-runner.diff` | 실행기 v1 대비(15줄 지움, 41줄 더함) |
| `v1-to-v2-fake.diff` | 합성 docker v1 대비 |
| `assemble.cjs`, `parts/db-dedicated.mjs.part` | v3(읽기만) + 새 분기 → 실행기 v2를 다시 만드는 조립기 |
| `tools/fake-docker.mjs`, `tools/test-dedicated.mjs` | 합성 docker v2와 시험 v2(경우 20 + 원문 검사 2) |
| `evidence/synthetic/` | `SUMMARY.md`(22/22). 경우별 `out.txt`, `calls.jsonl`, `record.json`(실행 기록, 로컬 경로는 `<work>`로 바꿈) |

시험 실행: `node tools/test-dedicated.mjs --runner check-p1-revoke-dedicated.mjs --cand <S5 폴더> --work <빈 폴더>`(약 3분, 실제 Docker 0)

## 2. 보완 세 가지

### 2.1 E3 — 실제 호출을 확인한 로컬 엔진에 고정

| v1 | v2 |
|---|---|
| `context inspect`의 표시값만 확인. 이후 호출은 그때의 기본 context나 환경 변수를 따를 수 있었음 | ① docker를 한 번도 부르기 전에 `DOCKER_HOST`·`DOCKER_CONTEXT`·`DOCKER_TLS_VERIFY`·`DOCKER_CERT_PATH`·`DOCKER_CONFIG`·`DOCKER_API_VERSION` 중 하나라도 있으면 멈춤(호출 0) ② 자식 프로세스에는 `DOCKER_*`를 모두 지운 환경만 넘김 ③ `npipe://`·`unix://` 주소를 확인한 뒤에는 **모든 호출에 `--host <그 주소>`를 붙임**. context가 바뀌어도 영향 없음 ④ 고정한 주소로 `version`을 불러 응답을 확인 ⑤ docker 직접 호출은 원문 전체에서 도우미 `dk`·`dspawn` 두 곳뿐(G2) |

### 2.2 E13 — 원자적 단일 실행

| v1 | v2 |
|---|---|
| label 조회 뒤 무작위 이름으로 실행. 두 실행이 조회를 동시에 통과할 수 있었음 | **두 겹**으로 막음. ① 같은 PC: docker 호출 전에 잠금 파일을 `wx`(없을 때만 만들기, 운영체제가 원자적으로 보장)로 만듦. 이미 있으면 docker 호출 0으로 멈추고 남의 잠금은 건드리지 않음. 기본 위치는 `<OS 임시 폴더>/aimaster-B2B-IT12-P1-dedicated.lock`, 바꾸려면 `--lock-file`. ② 같은 엔진: 컨테이너 이름을 고정 `qa-ap-p1rev`로 바꿈. 잠금을 피해 두 실행이 동시에 `run`해도 엔진이 이름 충돌로 하나만 받음. 진 쪽은 컨테이너 ID가 없어 아무것도 지우지 않음. 토큰이나 원격 DB는 쓰지 않음. 기존 label·이름 조회는 추가 확인으로 남김 |

### 2.3 정리 호출 예외도 종료·기록으로

- `finish` 안에서 다음 세 단계를 각각 try로 감쌌습니다.
  - 정리(`inspect`, `rm`)
  - 마지막 E4 비교(`ps`, `inspect`)
  - 잠금 해제
- 어떤 예외가 나도 기록 파일을 쓰고 종료합니다.
- 다시 종료 요청이 들어오면 3으로 끝냅니다.
- 자기 컨테이너를 지우지 못하면 종료 코드 3으로 끝나고, **잠금을 남겨** 다음 실행을 막습니다. 사람이 컨테이너를 확인한 뒤 잠금을 지웁니다.
- 정상 정리 뒤에는 잠금 안의 실행 ID가 자기 것일 때만 지웁니다.

## 3. 합성 시험 v2(22/22) — 요구된 반례 세 가지 포함

| 묶음 | 경우 | 결과 |
|---|---|---|
| **원격 환경** | T3 context가 `tcp://` | 호출 2번(context 확인) 뒤 멈춤, run 0 |
| | T3b `DOCKER_HOST=tcp://…` | 호출 0, 종료 2 |
| | T3c `DOCKER_CONTEXT=remote-ctx` | 호출 0, 종료 2 |
| **동시 시도** | T12 남의 잠금이 이미 있음 | 호출 0, 종료 2, 남의 잠금 내용 그대로 |
| | T13 두 프로세스가 같은 잠금으로 동시 시작 | 한쪽만 진행(호출 21, 자기 컨테이너 rm 1번), 다른 쪽은 호출 0. 끝난 뒤 잠금 없음 |
| | T14 잠금을 따로 둔 두 프로세스가 같은 엔진에서 경쟁(이름 조회도 둘 다 통과한 상태) | 엔진 이름 충돌로 한쪽만 run 성공. 진 쪽은 rm 0, 종료 2, 기록 남음 |
| **정리 명령 실패** | T15 `rm`이 예외 | 종료 3, 기록에 cleanup 실패와 오류 문구, 잠금 남김 |
| | T16 마지막 E4 비교가 예외 | 종료 2, 기록에 `othersSame:false`와 오류, 자기 컨테이너는 지움, 잠금 해제 |
| 기존(v1) | T0~T2, T4~T11 | 모두 통과(정적 관문 호출 0, 이미지·이름·label·준비 대기·예외 정리) |
| 원문 | G1 공용 이름 0, G2 docker 직접 호출은 도우미 2곳뿐 | 통과 |

모든 경우에 공통으로 확인한 것:
- context 확인 두 호출을 뺀 모든 호출이 `--host npipe:////./pipe/docker_engine`(합성 엔진 주소)로 시작함
- 자식에게 넘긴 `DOCKER_*` 환경 0개
- 공용 이름 0, 금지 명령 0, 비동기 호출 0
- exec·logs·rm의 대상은 자기 컨테이너뿐

## 4. 남은 것(미확인)

- R1~R7 정상 경로: 합성 대본은 첫 SQL에서 일부러 실패시킵니다. 실제 실행 1회에서 확인합니다.
- 실제 엔진 확인 세 가지는 첫 실행에서 봅니다.
  - `--host npipe:////./pipe/docker_engine`과 `--pull never`를 받아들이는지
  - digest 참조로 실행되는지
  - `version` 응답 형식
- 잠금은 같은 PC 안에서만 막습니다. 다른 PC끼리는 엔진이 서로 다르므로 각자의 엔진 이름 충돌만 적용됩니다. 원격 엔진은 E3에서 이미 거부합니다.
- 실행 PC, 실행자, 실제 실행 1회 배정은 Master가 정합니다.
