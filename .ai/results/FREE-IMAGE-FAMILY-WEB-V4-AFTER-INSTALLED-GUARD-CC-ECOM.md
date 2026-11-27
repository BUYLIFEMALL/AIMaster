# FREE-IMAGE-FAMILY-WEB-V4-AFTER-INSTALLED-GUARD — 새 계열 웹을 비교 보호 v3 위에 격리 조립 (CC-ECOM-01 Claude-ebiz, 2026-11-28)

- 지시: Master `msg_051063098656`(검수 CX-QA-01). 제품 공유 경로·엔진·실 렌더/다운로드·패키징·운영 0, 비용 0.
- 중복 확인: 같은 조립은 없었다. 기존 v4(`34cadff5…`)는 보호 전인 **비교 v2** 위의 판이라, 이번에 **보호 v3(앱 tree `23ead511`)** 위로 새로 조립했다(v5). v3·v4는 그대로 별도 후보로 보존.

## 산출물

| 항목 | 값 |
|---|---|
| 패치 | `free-image-studio/docs/patches/20261128-family-web-isolated-v5-on-guard-v3.patch` |
| sha256 | `cb832f16afb6ba7cb5a328ff3a3b76f81f5896b3d4d3455376e3a56248a174b0` (CR 0) |
| 기준 | 보호 v3 앱 tree `23ead5113423e8baed9edb0799152ac0debd222d`(= `328f874e0` + v3 `1b0a93c6…`) |
| 결과 앱 tree | `497e6988369e8632feacac92708c19f42f6d3316` |
| A1 제외 결과 앱 tree | `69f62b5afaf444f2f8556f03e2e94027bc50fb01`(v1.11 `engine.ts`·`engine.test.mjs` + 보호·새 계열 줄, `engine.ts` blob `e46019e1e91ccfd3d80af350978799962eadf7d1`, queue-queued-flag 0) |
| 변경 11파일 +282/−43 | `CreateScreen.tsx` `EngineScreen.tsx` `engine.ts` `engineView.ts` 새 `modelFamilies.ts` `presets.ts`, 시험 `convertMode` `engineScreen` `folderView` `installedGuard` 새 `modelFamilies` |

## 겹침 조정 (`CreateScreen.tsx` 충돌 4곳)

1. **비율 계산**: 비교 중 = 고른 모델들의 공통 비율, 단일 = 고른 가족의 비율(`sizeLimit = compareOn ? cmpSizes : allowedSizes`). 회원이 저장한 비율은 덮지 않음.
2. **모델 목록 읽기**: 기능 표시를 **한 번** 읽어 `setFeatures(list)`(비교 보호 `image-installed-only`)와 `getImageModels({ all: wantsAllFamilies(list) })`(새 계열 `image-families`)에 함께 씀. 화면 이탈 뒤 늦은 응답은 버림(`gone`).
3. **모델 버튼 자리**: 「🔀 여러 모델로 비교 생성」·비교 목록(v3) + 동적 가족 버튼(새 계열), 비교 중에는 가족 버튼 숨김.
4. **비율 버튼**: `disabled={!!sizeLimit && sizeLimit.length > 0 && !sizeLimit.includes(s.id)}`.
- 추가 맞춤: 「일괄 시작」 직전 다시 읽기도 `getImageModels({ all: wantsAllFamilies(features) })` — 화면 목록과 같은 기준으로 대조(새 계열을 골랐는데 다시 읽기에서 빠져 0장 처리되는 오판 방지). 단일 모드 비율 안내는 비교 중 숨김.
- 시험 기대값만 보정: 새 계열 시험(비율 버튼·모델 읽기 모양), 보호 시험(기능 표시 읽기 모양·다시 읽기 위치).

## 시험

| 조합 | 결과 |
|---|---|
| v3 + v5(= 앱 tree 497e6988) | 324개 중 322 통과, 실패 0, 건너뜀 2 · tsc 0 · eslint 0 |
| **A1 제외** v3 + v5(= 앱 tree 69f62b5a) | 314개 중 312 통과, 실패 0, 건너뜀 2 · tsc 0 |

- 모의로 확인된 두 갈래: **v3 비교 보호**(지원 표시 없는 엔진 0장·받아 둔 구성만·시작 직전 재조회·다시 보내기 차단·단일 기존 경로 — `installedGuard`·`compare` 시험) / **새 계열 표시**(구 엔진 = 예전 주소·두 계열·버튼 글자 동일, 신 엔진 = `?families=all`·🆕 버튼·정사각 1024·받는 양·개인용 표시·자동 추천 제외·사라지면 복귀 — `modelFamilies` 시험).
- 정정: A1 제외 사본 첫 실행에서 12건 실패가 났는데, 사본에 `engine.ts` 줄을 얹을 때 `core.autocrlf=false` 없이 적용해 줄바꿈이 달라진 탓으로 보인다. 설정을 넣어 다시 적용하자 위 결과(실패 0)가 됐다. 제품 코드 문제 아님.

## 출시 후보 정리

| 후보 | 내용 | 기준 |
|---|---|---|
| 보호 v3 `1b0a93c6…` | 비교 생성 + 받아 둔 구성만 보호 | `328f874e0` |
| 새 계열 v4 `34cadff5…` | 비교 v2 위 새 계열(보호 없음) | 비교 v2 |
| **새 계열 v5 `cb832f16…`(이번)** | 보호 v3 위 새 계열 | 앱 tree `23ead511` |
