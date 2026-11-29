# P1 전용 환경 실행기 사본과 합성 도구 시험(NOT_RUN)

- 담당: CC-B2B-BACK-IT12-01. 배정: Master `msg_46b85e5beda3`(2026-11-30). 검수: Master
- 고정 이미지: `postgres:17-alpine`, digest `sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24`. Master가 GT1·로컬에 이미 있다고 확인한 값입니다.
- **하지 않은 것**
  - 실제 Docker 호출. 시험 중 docker 호출은 모두 가짜 대본이 받았습니다.
  - SQL·psql, R1~R7, 공용 컨테이너, 스테이징, 운영, 제품 코드 수정
- 「Guardian 확인」은 **실행기 안전장치(가드) E1~E13이 실제로 막는지 확인**하는 것으로 이해했습니다. 다른 뜻이면 알려 주십시오(엔진 089의 guardian과는 관계없음).

## 1. 파일

| 파일 | 내용 |
|---|---|
| `check-p1-revoke-dedicated.mjs` | 전용 실행기 사본(304줄). 정적 S1~S11은 v3 그대로이고, `--db` 분기만 전용 컨테이너 방식 |
| `v3-to-dedicated.diff` | v3 원본 대비 차이: 33줄 지움, 92줄 더함 |
| `assemble.cjs`, `parts/db-dedicated.mjs.part` | v3 원본(읽기만) + 새 분기로 사본을 다시 만드는 조립기. 결과에 공용 이름이 들어 있으면 멈춤 |
| `tools/fake-docker.mjs` | 합성 docker. `child_process`의 docker 호출만 가로채 기록하고 대본대로 답함 |
| `tools/test-dedicated.mjs` | 합성 도구 시험 13가지와 원문 검사 1가지 |
| `evidence/synthetic/` | `SUMMARY.md`(14/14), 각 경우의 출력(`*.out.txt`)과 docker 호출 기록(`*.calls.jsonl`) |

실행 방법:

```sh
node check-p1-revoke-dedicated.mjs --cand <S5 폴더>                       # 정적만(12/12)
node tools/test-dedicated.mjs --runner check-p1-revoke-dedicated.mjs --cand <S5 폴더> --work <빈 폴더>   # 합성 시험(실제 Docker 0)
# 실제 실행(Master 배정 1회 뒤에만): node check-p1-revoke-dedicated.mjs --cand <S5 폴더> --db --log-dir <폴더>
```

- `<S5 폴더>`는 `B2B-IT12-P1-S5-INPUT-CC-B2B-BACK-IT12-01/build-p1-s5-cand.mjs`로 만듭니다.
- v3 묶음 위치는 `--p1`으로 바꿀 수 있습니다. 기본값은 공유 결과 폴더입니다.

## 2. v3와 바뀐 곳(바꾸지 않은 범위)

| 구분 | 내용 |
|---|---|
| 바꾸지 않음 | v3 원본 파일 자체(`SHA256SUMS b066e9ef…` 그대로). 정적 S1~S11 검사 본문. 시나리오·SQL·기준 파일(v3 묶음에서 읽기만). R1~R7 판정식. 시험 DB의 OID·소유자·표식 확인 |
| 바꿈 | 머리글 주석. `import`에 `writeFileSync` 추가. `HERE`가 `--p1` 인자로 v3 묶음을 가리키게 함. `--db` 분기 전체를 전용 컨테이너 방식으로 바꿈 |
| 결과 확인 | 정적만 돌리면 v3와 같은 12/12(S5 「후보 0곳·현재 src 0곳」) |

## 3. E1~E13 대응과 합성 시험

| 조건 | 사본의 구현 | 시험 |
|---|---|---|
| E1 원본 v3 그대로 | 새 파일, 조립기가 v3를 읽기만 함 | diff 첨부 |
| E2 정적 관문 먼저 | 실패·미검증이면 docker 호출 0으로 끝냄 | T1(전제 지문 변조) 0회, T2(S5 사본 없음) 0회, T0(`--db` 없음) 0회 |
| E3 로컬 엔진만 | `npipe://`·`unix://`가 아니면 멈춤 | T3: 2회 호출 뒤 멈춤, run 0 |
| E4 공용 컨테이너 건드리지 않음 | 원문에 공용 이름 0. 이 실행 밖의 **모든** 컨테이너의 ID·이름·상태·시작 시각·재시작 수·이미지를 전후로 비교. 다르면 실패 | G1 원문 0, T8 상태가 바뀐 경우 실패(종료 2와 E4 문구). 모든 경우에서 다른 컨테이너 대상 exec·logs·rm 0 |
| E5 이름과 label | `qa-ap-p1rev-<ID 8자>`, `aimaster.task`·`aimaster.run`. 같은 이름이 있으면 멈춤 | T4: run 0. T9에서 이름·label 형식 확인 |
| E6 네트워크와 포트 | `--network none`, `-p` 없음. 만든 뒤 inspect로 `none`·포트 0을 다시 확인 | T9 run 인자 검사 |
| E7 로컬 이미지와 고정 digest | `image inspect`에서 digest 확인, `--pull never`, 실행은 `postgres@sha256:…` | T5(이미지 없음), T5b(digest 다름): run 0, pull 0 |
| E8 데이터 | `--tmpfs /var/lib/postgresql/data`, `--rm`, 볼륨·마운트 0, `POSTGRES_HOST_AUTH_METHOD=trust`(네트워크 없음) | T9 run 인자 검사 |
| E9 준비 대기 | 로그 「init process complete」 뒤 `select 1`, 최대 60초 | T11: 60초 뒤 멈추고 자기 컨테이너만 지움 |
| E10 정리 | ID와 label 2개가 모두 맞을 때만 `rm -f`. 아니면 지우지 않고 종료 코드 3 | T9·T10·T11·T8: `rm -f <자기 ID>` 정확히 1회. T6(label 다름): rm 0, 종료 3 |
| E11 시험 DB 표식 | v3와 같은 OID·소유자·표식 확인을 전용 컨테이너 안에서도 함 | 원문 유지(diff) |
| E12 기록 | `--log-dir`에 `p1-dedicated-<ID>.json`(실행 ID, 컨테이너 ID, 이미지 digest·ID, 단계, R 결과, E4 비교, 종료 코드). 키·환경 변수 0 | 합성 실행마다 생성(제출에서는 뺌) |
| E13 동시 실행 0 | 같은 `aimaster.task` label 컨테이너가 있으면 멈춤 | T7: run 0 |
| 예외 | 본문 전체를 try/catch로 감싸, 어떤 예외든 정리·E4 비교·기록을 거침 | T10: inspect 예외 뒤 자기 컨테이너만 지움 |

모든 경우에 공통으로 확인한 것:
- 금지 명령(pull·start·stop·restart·kill·volume·network·system·container) 0회
- 비동기 docker 호출 0회
- exec·logs·rm의 대상은 이 실행 컨테이너뿐

## 4. 안전장치 확인에서 찾은 결함(고친 뒤 통과)

- 첫 합성 실행에서 10/14가 실패했습니다.
- 원인은 정리 함수 `finish` 안에 넣은 주석이었습니다. 주석이 같은 줄의 `writeRec(); process.exit(…)`까지 주석으로 만들었습니다.
- 그 결과 `stop()` 뒤에도 실행이 계속됐습니다. 예를 들어 원격 엔진(T3)에서 멈추지 않고 이미지 확인으로 넘어갔습니다.
- 주석 위치를 줄 끝으로 옮긴 뒤 14/14가 통과했습니다.
- 실제 Docker에서 돌렸다면 공용 엔진이 아닌 곳에서도 진행했을 결함입니다. 합성 시험으로 미리 잡은 것입니다.

## 5. 남은 것(미확인)

- 합성 대본은 첫 SQL 파일에서 일부러 실패시킵니다. 그래서 R1~R7까지 가는 정상 경로는 합성으로도 끝까지 돌리지 않았습니다. 이것은 실제 실행 1회에서 확인합니다.
- `docker run --pull never` 옵션과 digest 참조를 실제 엔진이 받아들이는지는 GT1 Docker 버전에 따라 다를 수 있습니다. 첫 실행에서 확인합니다.
- `postgres:17-alpine`과 운영 Supabase의 주 버전이 같은지는 운영을 조회하지 않아 확인하지 않았습니다(Master 결정).
- 실제 실행 PC와 실행자 배정은 Master가 정합니다.
