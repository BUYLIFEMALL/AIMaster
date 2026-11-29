# S3 트리맵 격리 후보 v3 — 창 폭이 실제로 바뀔 때만 말풍선 닫기 (CC-STOCK-01, 2026-11-30)

- 승인: Master `msg_ba15fb180e8f`. 「원본과 같은 동작으로 실제 패널 폭이 바뀔 때만 말풍선을 닫도록 v3 한 경로 수정. 최초 측정이나 같은 폭 이벤트에서 이미 연 포커스 말풍선을 불필요하게 닫지 않도록」.
- v1(`stock_s3_treemap.patch` `053634d7…`)과 v2(`stock_s3_treemap_v2.patch` `f7fb754a…`, `RESULT_V2.md`)는 그대로 두었다.
- 이번에도 하지 않은 것: 설치, 실제 데이터, 외부 요청, DB, 공유 편집, 빌드, 푸시. 공용 저장소에서는 `git apply --check`만 했다.

## 1. 변경 범위 (v2 → v3)

**한 경로만 바뀌었다:** `stock-market-dashboard/src/components/stock/TreemapView.tsx`, +15 −1. `git diff 62a2602 82cce4b --stat` = 1 file.

- 새 순수 함수 `widthChanged(prevWidth, nextWidth) = prevWidth > 0 && nextWidth !== prevWidth`를 export했다.
- `lastWidthRef`(`useRef(0)`)에 마지막으로 잰 패널 폭을 둔다.
- `measure`(처음 마운트 때 한 번, 창 크기가 바뀌면 120ms 늦춰 한 번)에서 다음 순서로 처리한다.
  1. 새 폭을 잰다.
  2. `widthChanged(이전, 새 폭)`이면 `setTip(null)`로 말풍선을 닫는다.
  3. ref와 `panelWidth`를 갱신한다.
- 말풍선이 닫힌 뒤 다시 마우스나 포커스가 들어오면(`onMouseEnter`·`onFocus`), 새 배치의 기준점과 `clampTipLeft`로 위치를 다시 잡는다. v2 로직은 그대로다.

| 경우 | `widthChanged` | 말풍선 |
|---|---|---|
| 처음 잴 때 (0 → 286) | false | 그대로(원래 닫혀 있음) |
| 폭이 같은 resize (286 → 286) | false | **열린 포커스 말풍선 유지** |
| 320 → 1200 (286 → 1168) | true | 닫힘 |
| 1200 → 320 (1168 → 286) | true | 닫힘 |
| 패널 폭 0 (1168 → 0) | true | 닫힘 |

## 2. v3 패치

| 항목 | 값 |
|---|---|
| 파일 | `.ai/results/STOCK-WEB-PREVIEW-MIGRATION-S3-ISOLATED-CC-STOCK-01/stock_s3_treemap_v3.patch` |
| SHA-256 | `fce316b1fa8540614a2184cfdc9ee13a680635b274243426a5c3207e10008c4a` |
| 기준 | `c188a6c0ba18a4dd64a4562a5c9fdd7a89f7fb35`, 격리본 `17c29d2` → `82cce4b`(v2 `62a2602` 위) |
| 크기 | 4 files +228 −0 (허용 네 경로 그대로) |
| 엄격 적용 | 새로 꺼낸 별도 클린 사본에서 `check` 0 · `apply` 0 · blob 4/4 · `diff --cached --check` 통과(검사 사본은 정리함). 공용 작업 파일 `check` 통과 |

| 경로 (`stock-market-dashboard/` 아래, LF, CR 0) | 구분 | SHA-256 | blob | v2와 비교 |
|---|---|---|---|---|
| `src/app/(workspace)/treemap/page.tsx` | A | `99ba858bb41dd7d0de539084807209150472145573031e6a0f5e77a61ab29e71` | `3a7f9eca9f` | 같음 |
| `src/components/layout/Sidebar.tsx` | M | `fc75469f9840151ce77f510a7d03e0f7e33b3f6d81b0640bca6edb04169859d7` | `0afbd8e374` | 같음 |
| `src/components/stock/TreemapView.tsx` | A | `03cb3bffec3f28882bca3277b0432f6c4f224a89432d8466349120f994392ed9` | `15fbe88d3b` | 바뀜(v2 `fd9110828e`) |
| `src/components/stock/treemap.css` | A | `680fdfb1fe046db4cba86a3763a021bf06d3de388666ab9dd4d62725b199660e` | `a343d542b9` | 같음 |

## 3. 확인 (정적 / 실화면 구분)

**정적 확인 (했음)**
- 문법: TypeScript 5.9.3 `transpileModule`로 `TreemapView.tsx`를 확인했고 오류는 0이다.
- 렌더: 설치본 React 19.3.0 `renderToStaticMarkup`으로 v1·v2와 같은 결과가 나왔다(KR 11-27 상승 10 · 하락 4 · 보합 0 / 14, 칸 14 · US 5 · 5 · 1 / 11, 칸 11 · 11-28 주말 → 11-27).
- `widthChanged`: §1 표 5가지 경우의 답이 의도와 같다.

**실화면 (NOT_RUN, 맥미니 재대조)**
- 320/1200px 좌우 끝 칸에서 말풍선이 패널 안에 드는지
- 마우스와 키보드 포커스로 말풍선이 뜨는지
- 포커스를 둔 채 창 폭을 바꾸면 말풍선이 닫히고, 다시 들어오면 새 위치에 뜨는지
- 폭이 같은 resize 이벤트에서는 열린 말풍선이 유지되는지
- 표 보기 회귀
