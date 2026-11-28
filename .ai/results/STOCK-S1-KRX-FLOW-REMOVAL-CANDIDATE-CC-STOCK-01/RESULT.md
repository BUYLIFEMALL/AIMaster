# STOCK-S1-KRX-FLOW-REMOVAL-CANDIDATE — S1 외국인·기관 순매수 조건 제외 후보 (CC-STOCK-01)

- 지시: 주인님 2026-11-29 「1번 S1 조건 정리 후보 먼저 만들어」(남은 결정 1번: `krx_flow` 제외 여부 · 점수 분모).
- 근거: [`STOCK-D7-INVESTOR-FLOW-OFFICIAL-SOURCES-CC-STOCK-01/RESULT.md`](../STOCK-D7-INVESTOR-FLOW-OFFICIAL-SOURCES-CC-STOCK-01/RESULT.md) §3 제안(커밋 40febbcda) — 종목별·일별 투자자 순매수를 합법적으로 쓸 수 있는 공식 출처 없음.
- **후보만 만들었다. 공용 작업 파일은 바꾸지 않았다.** 실데이터·외부 요청·키·DB·배포·푸시 0. 시험(`node --test`)은 Sub에서 돌리지 않았다(맥미니 몫). 문법 확인(`node --check`)과 합성 화면 모델 출력만 확인했다.
- 격리 사본: `D:/PDS/_tmp/stock-s1-krx-flow-removal-v2` (공용 작업 파일을 바이트 그대로 복사, 사본 저장소 `core.autocrlf=false`). 기준 HEAD `fa3ad664a`, 대상 6개 파일 모두 작업 파일 = HEAD 확인.

## 1. 확인한 사실 — 점수 분모는 이미 4

- 카드 점수는 `src/lib/radar.mjs`에서 `${metCount}/${CONDITIONS.length} 충족 (계산 가능 k개)`이다. `CONDITIONS`는 계산하는 조건 4개뿐이라 **지금 화면도 「n/4」**다. 미연결 조건은 점수에 들어가지 않는다.
- 그래서 `krx_flow`를 빼도 **점수 분모는 바뀌지 않는다.** 바뀌는 것은 카드 조건 목록(6줄 → 5줄)뿐이다.
- 예전 조사 결과 §3의 「n/6 → n/5」 문장과 계획 문서 §4 S1 「카드: n/6 충족」은 실제 코드와 달랐다. 2단계에서 계획 문서를 실제에 맞춘다.
- 분모 방식 제안: 지금처럼 **「계산하는 조건 수」**를 유지한다. 최근 공시(`dart_recent`)가 회원 키로 연결되면 `CONDITIONS`로 옮겨 자연스럽게 n/5가 된다.

## 2. 패치 (두 단계, 따로 적용 가능)

| 패치 | SHA-256 | 내용 |
|---|---|---|
| `stage1_code.patch` | `c416d6bcde2767489d3f467ba09510b4c5913f811dd367a9bd217fe53913a4a5` | 코드·화면·시험·AGENTS (5개 파일) |
| `stage2_plan_doc.patch` | `e422021c4500868ee47c96bb721bbb821c961d3f8509519174c2f6bce00c651f` | 계획 문서 §2 표·§4 S1·구조도 (1개 파일, 공용 문서라 Master 판단) |
| `stock_s1_krx_flow_removal_all.patch` | `d72e00a5f74fd35f4240d8d7b916bbdf1279107a4bde5416ea20f32726098b78` | 합본 (6개 파일, +33 −29) |

공용 저장소에서 `git apply --check` 결과: 합본·1단계·2단계 모두 통과.

### 1단계 — 코드·화면·시험·AGENTS
- `src/lib/conditions.mjs`: `UNCONNECTED_CONDITIONS`에서 `krx_flow` 항목을 지웠다. 위 설명 주석에 「뺀 조건(2026-11-29)」과 근거 경로를 남겼다. 남은 미연결은 `dart_recent` 하나다.
- `public/radar.html` 아래 안내: 「미연결」 설명에서 순매수 부분을 지웠다. 「점수는 지금 계산하는 조건 4개 중 충족한 수이며, 미연결 조건은 점수에 넣지 않습니다. 외국인·기관 순매수 조건은 쓸 수 있는 공식 출처가 없어 넣지 않았습니다.」를 추가했다.
- `tests/conditions.test.mjs`
  - 「KRX·DART 조건은…」 시험 이름을 「DART 조건은…」으로 바꿨다. 본문은 그대로다(미연결 반복·개수 = 4 + 1).
  - 「외국인·기관 순매수 조건은 「공식 출처 미확보」로 표시…(6개)」 시험을 다음 시험으로 바꿨다: `krx_flow` 없음, 결과 글에 「순매수·외국인·기관」 없음, 순서 `[ma_cross, turnover_surge, near_high, bollinger_break, dart_recent]`, `CONDITIONS.length === 4`, 공시 안내 문구 그대로.
- `tests/radar.test.mjs`: 새 시험 1개. 합성 11-27의 정상 카드마다 `totalCount === 4`, `statusText`가 `^\d/4 충족 \(계산 가능 \d개\)$`, 조건 5개, `krx_flow` 없음을 확인한다.
- `AGENTS.md`
  - 구조 표를 「미연결 1개(최근 공시)」로 바꿨다.
  - 조건식 목록에 「뺀 조건」과 「점수: n/4 (분모는 계산 조건 수)」 두 줄을 넣었다.
  - 변경 기록에 2026-11-29 한 줄을 넣었다. 버전은 v0.4.0 그대로다.

### 2단계 — 계획 문서 (`docs/analysis-stock-20261128/PLAN_20261128_STOCK_PROGRAM.md`)
- §2 표 KRX 행: `~~S1 수급 조건(외국인·기관 순매수)~~(2026-11-29 뺌)`
- §4 S1 조건 ⑤에 취소선을 긋고 뺀 이유와 근거 경로를 붙였다. ⑥ 번호는 그대로 둔다(기존 번호 보존).
- §4 S1 카드: `~~「n/6 충족」~~ → 「n/4 충족 (계산 가능 k개)」`
- 구조도: KRX 화살표 대상을 「종목 업종 분류(S1 수급 조건은 뺌)」로 바꿨다.

## 3. 바뀐 파일 해시 (git blob, 기준 → 후보)

| 파일 | 기준 | 후보 |
|---|---|---|
| `stock-market-dashboard/src/lib/conditions.mjs` | `303d70bf04` | `658038c16e` |
| `stock-market-dashboard/public/radar.html` | `88c124c8d3` | `fc833effd8` |
| `stock-market-dashboard/tests/conditions.test.mjs` | `81f2ede21d` | `7a8aa49aca` |
| `stock-market-dashboard/tests/radar.test.mjs` | `3d7c6fe192` | `71eba5c327` |
| `stock-market-dashboard/AGENTS.md` | `274ab71af8` | `124e175a9d` |
| `docs/analysis-stock-20261128/PLAN_20261128_STOCK_PROGRAM.md` | `be9b2d9405` | `a542064c20` |

## 4. Sub에서 확인한 것 (시험 아님)

- `node --check`: `conditions.mjs`·`conditions.test.mjs`·`radar.test.mjs` 통과.
- 합성 기준일 2026-11-27 화면 모델:
  ```
  SYN-A 2/4 충족 (계산 가능 4개) … dart_recent:not-connected
  SYN-B 2/4 충족 (계산 가능 4개)
  SYN-D 2/4 충족 (계산 가능 3개)
  SYN-E 0/4 충족 (계산 가능 4개)
  SYN-C 0/4 충족 (계산 가능 0개)
  ```
  모든 카드의 조건은 5개이고 `krx_flow`가 없다. 충족 수·계산 가능 수는 기존과 같다(빠진 조건은 원래 미연결이라 점수에 없었다).
- 다른 코드가 미연결 개수에 기대는 곳은 없다. `dataConnectionContract.mjs`의 `krx` 출처 이름(업종 분류 등 다른 용도)은 그대로 둔다.

## 5. 맥미니 검수 요청 항목 (CX-QA-01)

1. 1단계(또는 합본) 적용 뒤 `node --test` 전체 결과. 기존 92개에서 시험 1개가 늘어 93개가 예상이다.
2. `radar.html`을 320·1200px, 밝은·어두운 화면에서 연다. 카드마다 조건 5줄, 「n/4 충족」이 보이는지 확인한다. 아래 안내 문구가 넘치지 않는지 확인한다. 외부 요청이 0인지 확인한다.
3. 해시 대조: 위 §3 후보 해시.

## 6. 남은 결정

- 1단계 적용 여부: Master 판정. 맥미니 통과 뒤 적용한다.
- 2단계(계획 문서) 적용 여부: 공용 문서라 Master가 따로 판단한다.
- 대안(이번 후보에 넣지 않음): 회원이 직접 확인하도록 공식 투자자 동향 화면으로 가는 외부 링크만 둔다. 링크 대상 이용 조건은 확인하지 않았다.
