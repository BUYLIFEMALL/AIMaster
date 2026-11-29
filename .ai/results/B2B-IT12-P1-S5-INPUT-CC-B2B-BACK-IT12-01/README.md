# P1 S5 고정 입력 — 어느 PC에서나 같은 후보 사본 만들기

- 담당: CC-B2B-BACK-IT12-01. 배정: Master `msg_d59c0b9a1dea`, 판정 `msg_72a24f9ab38d`(2026-11-30). 검수: Master
- 목적: P1 실행기 `check-p1-revoke-local.mjs`의 S5는 `--cand` 폴더(`base/src`, `candidate/src`)가 있어야 통과합니다.
  - 지금까지 이 사본은 IT12 `D:/PDS/_tmp`에만 있어서, 검수자와 GT1은 같은 판정을 다시 할 수 없었습니다.
  - 이 묶음은 저장소의 git 객체와 0118 후보 묶음의 패치만으로 같은 사본을 만듭니다.
- 하지 않은 것: SQL, DB, Docker, `aww-pg-test`, 운영 조회, 고정 v3 수정
- 파일 목록
  - `build-p1-s5-cand.mjs`: 재현기
  - `evidence/S5-INPUT.json`: 고정값과 검사 13개 결과
  - `evidence/static-v3-with-repro-cand-20261130.txt`: 재현 사본으로 돌린 P1 정적 결과
  - `CORRECTION-0083.md`: 기준 문구 정정(방법 1)
  - `SHA256SUMS`

## 1. 실행

```sh
node build-p1-s5-cand.mjs --out <비어 있는 새 폴더> [--repo <AIMaster 저장소>] [--patches <0118 묶음 patches 폴더>]
node .ai/results/B2B-IT12-P1-RLS-DRAFT-CC-B2B-BACK-IT12-01/check-p1-revoke-local.mjs --cand <같은 폴더>     # 정적만. --db 붙이지 않음
```

- 기본값: `--repo //GT1_MEGA/d/AIMaster`, `--patches <repo>/.ai/results/B2B-IT12-0118-PRODUCTION-APP-CANDIDATE-CC-B2B-BACK-IT12-01/patches`
- 쓰는 곳은 `--out` 폴더 안뿐입니다. 비어 있지 않은 폴더면 멈춥니다. 저장소의 작업본, 인덱스, 설정은 바꾸지 않습니다. git은 `-c` 옵션만 씁니다.
- 필요한 것: `git`, `tar`, `node`. Windows에서는 `tar`가 `D:` 경로를 원격 주소로 읽는 문제가 있어 상대 경로를 씁니다.

## 2. 고정값과 검사(하나라도 다르면 종료 코드 2)

| 검사 | 기준값 |
|---|---|
| P0 패치 5개 sha256 | 0118 묶음 `SHA256SUMS`와 같은 값 |
| P1 루트 트리 `4e7a6959…:mall-builder` | `44c18ef1c508e114bc750796f68b27552e19e950` |
| P2 꺼낸 그대로의 트리 | `44c18ef1…`(version v1.15) |
| P3 + `00-base-version-v1.17.patch` | `f92a3903c8d7ec49130dbbbcafbd6481231fb1b1`(운영 v1.17 = S5 `base`) |
| P4 + 패치 01·02·03 | `a4a40acfb0ead22c3f2b682cfe317d9c20ed952c`(v1.18 후보 = S5 `candidate`) |
| P5 후보 3경로 blob | `fc67bdba…`(benefit-actions) · `118bf497…`(grade-actions) · `27e2af2a…`(grades page) |
| P6 grades page | `03-grades-page.merged.tsx`와 sha256 같음 |

## 3. IT12 결과(2026-11-30)

- 재현기 13/13 통과
- 재현 사본과 기존 IT12 사본 비교: `base` 차이 0, `candidate` 차이 0(`diff -rq`)
- P1 정적 검사 12/12
  - S5: 「후보 0곳·현재 src 0곳」. 이것이 S5 정상 경로입니다. T2(사본 없음 → 실패)의 짝입니다.
  - 참고 줄 「v1.17 기준 src 직접 쓰기 1곳: `lib/benefit-actions.ts:55`」는 v3 때와 같습니다.
- `--db`는 실행하지 않았습니다. R1~R7은 GT1 전용 DB 환경 확인과 Master 배정 뒤에 합니다.

## 4. GT1이나 검수자가 할 일

1. 위 두 줄을 그대로 실행합니다.
2. 결과가 13/13, 12/12이고 S5가 「후보 0곳」이면, S5 정상 경로를 독립적으로 다시 검증한 것입니다.
3. 그 뒤 Master 배정이 있을 때만 같은 `--cand`로 `--db`를 실행합니다. 공용 `aww-pg-test`는 그대로 두라는 지시가 있으므로, 시험용 DB 환경은 Master가 따로 정합니다.
