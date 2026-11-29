# S3 트리맵 격리 후보 v2 — 말풍선 넘침 수정 (맥미니 검수 P2 대응, CC-STOCK-01, 2026-11-30)

- 계기: 맥미니 독립 검수 `.ai/results/STOCK-WEB-PREVIEW-MIGRATION-S3-MAC-QA-CX-QA-01/RESULT.md`(SHA-256 `6d567b76…afc6`). 검수에서 「P2 후보 — 툴팁의 화면 오른쪽 넘침(정적 레이아웃 FAIL, 런타임 미검증)」이 나왔다.
- v1(`RESULT.md`, `stock_s3_treemap.patch` SHA `053634d7…fe20`)은 그대로 두었다. v2는 Master 판정 전에 쓸 수 있게 미리 만든 후보다.
- 이번에도 하지 않은 것: 설치, 실제 데이터, 외부 요청, DB, 공유 편집, 빌드, 푸시. 공용 저장소에서는 `git apply --check`만 했다.

## 1. 원인

- 말풍선은 칸 가운데를 기준점으로 `translate(-50%)` 가운데 정렬만 했다. 패널 안으로 위치를 제한하는 처리가 없었다(원본 미리보기 `public/app.mjs`와 같은 동작).
- 계산으로 재현했다(패널 clientWidth 286 = 320px 화면, 1168 = 1200px 화면, KR 11-27).

| 패널 | 말풍선 폭 | 칸(기준점) | v1 범위 | v2 범위 |
|---|---|---|---|---|
| 286 | 120 | 오락·문화(284.6) | 224.6~344.6 **밖** | 162.0~282.0 안 |
| 286 | 220 | 전기·전자(67.9) | −42.1~177.9 **밖** | 4.0~224.0 안 |
| 286 | 220 | 오락·문화(284.6) | 174.6~394.6 **밖** | 62.0~282.0 안 |
| 1168 | 200 | 유통(1126.9) | 1026.9~1226.9 **밖** | 964.0~1164.0 안 |
| 1168 | 260 | 유통(1126.9) | 996.9~1256.9 **밖** | 904.0~1164.0 안 |
| 1168 | 200·260 | 전기·전자(252.7) | 안 | 같음(가운데 그대로) |

검수는 320px 오른쪽 끝을 지적했다. 계산해 보니 320px 왼쪽 끝과 1200px 오른쪽 끝에서도 넘칠 수 있었다.

## 2. 수정 (같은 네 경로 안, `TreemapView.tsx`·`treemap.css`만 바뀜)

- `clampTipLeft(anchor, tipWidth, panelClientWidth, margin = 4)`를 export했다(순수 함수).
  - 계산: `max(4, min(anchor − tipWidth/2, 패널 폭 − tipWidth − 4))`. 가운데 맞춤을 기본으로 하고, 양쪽 끝은 패널 안쪽 4px까지만 간다.
- `PanelContent`
  - 말풍선에 `ref`를 달았다.
  - `useLayoutEffect`(그리기 전)에서 실제 폭 `offsetWidth`를 재서 `style.left`를 고친다.
  - 훅은 앞쪽 분기(빈 상태·표)보다 위에 두었다(훅 규칙).
- CSS
  - `.tip`의 가로 이동 `translate(-50%)`를 빼고 `translateY`만 남겼다. 가로 위치는 함수가 정한다.
  - `max-width: calc(100% - 8px)`를 더해 말풍선이 패널보다 넓어지지 않게 했다.
  - 767px 이하의 줄바꿈과 220px는 그대로다.
- 그 밖에 바뀐 것은 없다(문구, 계산, 칸, 표, 탭, 사이드바).

## 3. v2 패치

| 항목 | 값 |
|---|---|
| 파일 | `.ai/results/STOCK-WEB-PREVIEW-MIGRATION-S3-ISOLATED-CC-STOCK-01/stock_s3_treemap_v2.patch` |
| SHA-256 | `f7fb754a4242a2e540876c213ffdb2fc9c6ce495edbab0a62068c8b8c382fdfc` |
| 기준 | `c188a6c0ba18a4dd64a4562a5c9fdd7a89f7fb35`, 격리본 커밋 `17c29d2` → `62a2602` |
| 크기 | 4 files +214 −0 (v1 +199에 +18·−3 차이) |
| 엄격 적용 | 새로 꺼낸 별도 클린 사본에서 `check` 0 · `apply` 0 · blob 4/4 · `diff --cached --check` 통과(검사 사본은 정리함). 공용 작업 파일 `check` 통과 |

| 경로 (`stock-market-dashboard/` 아래, LF, CR 0) | 구분 | SHA-256 | blob | v1과 비교 |
|---|---|---|---|---|
| `src/app/(workspace)/treemap/page.tsx` | A | `99ba858bb41dd7d0de539084807209150472145573031e6a0f5e77a61ab29e71` | `3a7f9eca9f` | 같음 |
| `src/components/layout/Sidebar.tsx` | M | `fc75469f9840151ce77f510a7d03e0f7e33b3f6d81b0640bca6edb04169859d7` | `0afbd8e374` | 같음 |
| `src/components/stock/TreemapView.tsx` | A | `24d96c9a9f622f6977f76aac050523c3e9f466aebb6a11e5f6f120531d40aee2` | `fd9110828e` | 바뀜(v1 `a18bacafbc`) |
| `src/components/stock/treemap.css` | A | `680fdfb1fe046db4cba86a3763a021bf06d3de388666ab9dd4d62725b199660e` | `a343d542b9` | 바뀜(v1 `58023f962b`) |

## 4. 확인 (정적 / 실화면 구분)

**정적 확인 (했음)**
- 문법: TypeScript 5.9.3 `transpileModule`로 세 파일을 확인했고 오류는 0이다.
- 렌더: 설치본 React 19.3.0 `renderToStaticMarkup`으로 v1과 같은 결과가 나왔다.
  - KR 11-27 상승 10 · 하락 4 · 보합 0 / 14, 칸 14 · US 5 · 5 · 1 / 11, 칸 11
  - 11-28 주말 → 11-27, 11-20 빈 상태 두 문장
  - 표 KR 15줄 · US 12줄
  - 칸별 `aria-label`·`fill` 일치
- 말풍선 위치: §1 표처럼 `clampTipLeft` 계산으로 모든 경우가 패널 안에 든다.
- 참고: 첫 렌더 시도는 제 검사 스크립트가 React를 서로 다른 경로 표기로 두 번 불러와 「Invalid hook call」이 났다. 경로를 하나로 맞추니 정상이었다. 제품 코드 문제가 아니다.

**실화면 (NOT_RUN)**
- 실제 말풍선 폭 측정과 `useLayoutEffect` 동작
- 320/1200 × 밝은/어두운 화면에서 실제로 넘치지 않는지
- 키보드 포커스로 말풍선이 뜨는지
- 이것들은 설치·빌드 뒤 확인한다.
