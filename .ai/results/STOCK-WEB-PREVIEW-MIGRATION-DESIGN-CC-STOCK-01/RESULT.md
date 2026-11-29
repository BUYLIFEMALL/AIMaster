# STOCK-WEB-PREVIEW-MIGRATION-DESIGN — 합성 미리보기 3화면 앱 이전 설계 (A3, 읽기 전용, CC-STOCK-01, 2026-11-29)

- 배정: Master `msg_47f69c851148`. 우선순위는 그대로 S3 → S1 → S4다. A2 v3 독립 결과(`task_207b1cef5e37`)가 나오기 전까지는 **읽기 전용 설계만** 한다.
- 하지 않은 것: 제품 코드, 설치, 키, 외부 요청, DB, 공유 Git 쓰기, 빌드, 배포.
  - 공용 작업 파일을 읽기만 했다.
  - 기대값은 합성 입력으로 계산 함수만 실행해 뽑았다(Node, 네트워크 0, 시험 실행 아님).
- 이 문서는 스테이징하지 않았다.
- 전제
  - 기준은 고정 `9969d6463` + A2 v3(`stock_web_scaffold_stage1_v3.patch`, SHA `9c131faa…`)의 앱 틀이다.
  - 앱 경로 `(workspace)` 아래에 화면을 더하고, 사이드바 메뉴에 한 줄씩 더한다.
  - **옛 미리보기 `public/*`와 `npm run preview`는 그대로 둔다.** 정리는 세 화면 이전이 끝나고 판정이 난 뒤 별도로 한다.

## 1. 한 표 — 3화면

| | **S3 업종 트리맵 (첫 구현 후보)** | S1 관심종목 조건 레이더 | S4 시황 초안 |
|---|---|---|---|
| **기존 원본** | `public/index.html`(83줄) + `public/app.mjs`(98줄) + `ui.mjs`의 `$`·`el`(SVG) + `base.css` | `public/radar.html`(82) + `public/radar.mjs`(61) + `ui.mjs`의 `$`·`h` | `public/drafts.html`(86) + `public/drafts.mjs`(95) + `ui.mjs`의 `$`·`h` |
| **공용 계산 (그대로 import, 변경 0)** | `src/lib/dashboard.mjs` `buildTreemapView` → `treemap.mjs` `squarify`, `change.mjs`, `marketDate.mjs` `resolveBaseDate`·`KRX_HOLIDAYS_2026_DRAFT` / 자료 `src/data/synthetic.mjs` `syntheticMarket` | `src/lib/radar.mjs` `buildRadarView` → `conditions.mjs`·`indicators.mjs`·`marketDate.mjs`·`change.mjs` / 자료 `src/data/syntheticWatchlist.mjs` `SYNTHETIC_WATCHLIST`·`syntheticWatchSeries` | `src/lib/drafts.mjs` `buildFactSheet`·`buildCardNewsDraft`·`buildBlogDraft`·`buildCardNewsExport` → `draftGuard.mjs` + S3·S1 계산 그대로 |
| **문구 (글자 그대로 옮김)** | 제목 「주식 시황 트리맵」 · 탭 「국내 업종」「미국 섹터」 · 「기준일」 · 「표로 보기」/「트리맵으로 보기」 · 배너 「⚠ 합성 데이터입니다. 실제 시세가 아니며 투자 판단 정보가 아닙니다.」 · 상태 줄 `view.base.message`와 「상승 n · 하락 n · 보합 n / n개 {title}」 · 빈 상태 「다른 날짜를 골라 보세요. 자료가 없는 날에 다른 날 자료를 대신 보여 주지 않습니다.」 · 표 머리 「업종·등락률·비중」 · 말풍선 「{이름}  {등락}  · 비중 n.n%」 · 아래 안내 두 문장(색·칸 크기·기호, Tab 이동·실시간 아님) | 제목 「관심종목 조건 레이더」 · 「충족 있는 종목만」 · 배너 「⚠ 합성 데이터입니다. 실제 종목·시세가 아니며 매수·매도 판단 정보가 아닙니다. 조건 충족은 계산 결과(사실)만 뜻합니다.」 · 카드 `statusText`·조건별 배지·`observedText`·「최근 7거래일 발생」·「조건식 보기」 · 빈 상태 두 가지 · 아래 안내(상태 4종, 점수 n/4 설명, 발생일 설명) | 제목 「시황 초안 만들기」 · 배너 「⚠ 합성 데이터로 만든 초안입니다. 실제 시세가 아니며 투자 권유가 아닙니다. 이 화면은 어디에도 보내거나 올리지 않습니다(복사만).」 · 표현 검사 상자 3종 · 「카드뉴스 초안 파일 저장(.json)」·저장 안내 · 캡션·Markdown·일반 글 복사 · 아래 안내 |
| **합성 인수 벡터** | `syntheticMarket({ from: "2026-11-01", to: "2026-12-04", missing: ["2026-11-20"] })` · 상태 `{ market: "KR", date: "2026-11-27", table: false }` · `buildTreemapView({ market, requestedDate: date, days: DATA[market], width, height })`, `width = max(300, round(패널 폭 − 16))`, `height = round(max(300, min(640, width × 0.58)))` · 날짜 범위 `min 2026-10-01`·`max 2026-12-31` | `syntheticWatchSeries()`(기본 `2026-08-03 ~ 2026-11-27`) · 상태 `{ date: "2026-11-27", onlyHits: false }` · `buildRadarView({ watchlist: SYNTHETIC_WATCHLIST, seriesByCode, requestedDate })`(lookback 7) · 날짜 `min 2026-08-01`·`max 2026-12-31` | S3 자료와 같은 `syntheticMarket(…)` + `syntheticWatchSeries()` · 크기 고정 `{ width: 800, height: 480 }` · KR·US 트리맵 + 레이더 → `buildFactSheet({ kr, us, radar })` → 카드·블로그·내보내기 · 날짜 `min 2026-08-01` |
| **기대값 (합성 2026-11-27)** | KR: `ok`, 「2026년 11월 27일(금) 장 마감 기준」, 상승 10 · 하락 4 · 보합 0 / 14, 칸 14 · US: 상승 5 · 하락 5 · 보합 1 / 11, 칸 11 · 11-28(토): `weekend` → 11-27 자료, 안내 「…주말 — 직전 거래일 2026년 11월 27일(금) 장 마감 기준으로 보여 드립니다.」 · 11-20: `no-data`, 「2026년 11월 20일(금) 자료가 아직 없습니다.」 + 빈 상태 | SYN-A·B·D `2/4`, SYN-E·C `0/4`, 계산 가능 `4·4·3·4·0`, 조건 5줄(순매수 없음) | 카드·블로그 `ok`, 내보내기 `stock-cardnews-2026-11-27-synthetic.json`, 4,447바이트, SHA-256 `fe33da2cdf76cf20736219ef2f7c6b72961d9cb1793ae19a03818bbcbc1947e0` |
| **예상 정확 경로 (모두 `stock-market-dashboard/` 아래)** | 새: `src/app/(workspace)/treemap/page.tsx` · `src/components/stock/TreemapView.tsx` · `src/components/stock/treemap.css` / 고침: `src/components/layout/Sidebar.tsx`(메뉴 「업종 트리맵」 `/treemap` 한 줄) | 새: `src/app/(workspace)/radar/page.tsx` · `src/components/stock/RadarView.tsx` · `src/components/stock/radar.css` / 고침: `Sidebar.tsx`(「조건 레이더」 `/radar`) | 새: `src/app/(workspace)/drafts/page.tsx` · `src/components/stock/DraftsView.tsx` · `src/components/stock/drafts.css` / 고침: `Sidebar.tsx`(「시황 초안」 `/drafts`) |
| **선행** | 1. A2 v3 맥미니 결과 수락(공유 반영이든 v3 사본 위 격리든 Master 판단) 2. 실행 확인은 `npm install` 승인 뒤(없으면 문법만, 실행 NOT_RUN) | S3 이전 수락 | S3·S1 이전 수락(S4는 두 화면 결과를 그대로 쓴다) |

## 2. S3 첫 구현 후보 — 세부

### 2-1. 구조

- `treemap/page.tsx`: 서버 컴포넌트. 레이아웃이 권한을 이미 확인하므로 틀만 그린다. `dynamic`·`fetchCache` 두 줄을 넣는다(v3 규칙과 같게). `<TreemapView />`를 그린다.
- `TreemapView.tsx`: `"use client"`. 상태는 `market`·`date`·`table` 셋이다(원본과 같음).
  - 합성 자료 `DATA`는 모듈 맨 위에서 한 번 만든다(원본과 같은 인수).
  - 폭 측정: 패널 `ref`의 `clientWidth`를 마운트 뒤에 재고, `resize`를 120ms 늦춰 다시 잰다(원본과 같음).
  - 서버 렌더와 첫 화면이 어긋나지 않도록, 폭을 재기 전에는 패널을 비워 둔다(판단).
  - SVG는 JSX로 그린다. `<svg viewBox role="list" aria-label>` › `<g className="tile" role="listitem" tabIndex={0} aria-label>` › `<rect rx=4>` + 이름·등락 `<text>` 두 줄. 글자 크기 공식은 원본 그대로다.
  - 말풍선: `onMouseEnter`·`onFocus`로 보이고, `onMouseLeave`·`onBlur`로 숨긴다. 위치 공식(`k = 패널 폭 / width`)은 원본 그대로다.
  - 표 보기: `<table>`(숨은 `caption`, 머리 3칸, `r.changeText`·`r.sharePct.toFixed(1)%`). 버튼은 `aria-pressed`, 글자는 「표로 보기」↔「트리맵으로 보기」.
  - 탭: `role="tablist"`·`role="tab"`·`aria-selected`. 패널은 `role="tabpanel"`·`aria-labelledby="tab-KR|US"`.
  - 상태 줄: `aria-live="polite"`. 「상승/하락」 숫자의 색 클래스(`u`·`d`)는 원본과 같다. **`innerHTML`은 쓰지 않고** JSX로 그린다.
- `treemap.css`: `index.html`의 화면 전용 규칙과 색 변수(`--up`·`--down` 등)를 옮긴다. 공통 셸 스타일은 v3 `globals.css`를 쓴다. 767px 이하에서 조작 요소를 줄바꿈하고 가로 넘침을 0으로 둔다.
- 쓰지 않는 것: `ui.mjs`(React가 대신함), `base.css`의 `.topnav`(앱 사이드바가 대신함).

### 2-2. 완료 기준 (맥미니, 설치 승인 뒤)

| 구분 | 기준 |
|---|---|
| 숫자 | 위 표의 S3 기대값 4가지(KR·US 11-27, 11-28 주말, 11-20 빈 상태)가 옛 미리보기와 같음. 칸 수 14·11, 칸마다 `ariaLabel`·`fill`·`textColor` 같음 |
| 문구 | §1 S3 문구 글자 그대로 |
| 조작 | 탭 전환, 날짜 변경, 표↔트리맵, 키보드 Tab으로 칸 이동과 말풍선, 창 크기 바꾸면 다시 그림 |
| 화면 | 320·1200px × 밝은·어두운 화면에서 넘침 0. 767px 이하 ☰ 메뉴에 「업종 트리맵」 |
| 보존 | `src/lib`·`src/data`·`tests`·`public/*`·`scripts` 변경 0, `npm test` 93/93, `npm run preview` 그대로 |
| 안전 | 외부 요청 0, 키·입력 칸 0, 판정 표현 0 |

### 2-3. 제출 방식 (구현 배정 뒤)

1. 클린 LF 사본에서 만든다. `git -c core.autocrlf=false archive 9969d6463` → v3 30경로 적용 → S3 단계 커밋.
2. 패치 범위는 v3 위의 S3 변경만이다. 새 파일 3개와 `Sidebar.tsx` 한 줄을 예상한다.
3. 같은 기준에서 새로 꺼낸 별도 사본에 엄격하게 적용해 보고(`check`·`apply`), 결과 blob을 대조한다.
4. 경로별 SHA-256, 문법(기존 TypeScript 5.9.3 transpile), 설치·빌드·실행 NOT_RUN을 표시해 제출한다.

## 3. 확인된 점과 미확인

- 확인: 세 화면의 계산은 모두 DOM이 없는 함수다. 같은 인수로 다시 부르면 같은 결과가 나온다. 위 기대값은 현재 작업 파일로 직접 계산했다. S1·S4 값은 기존 맥미니 기준과 같다(`2/4…`, `fe33da2c…`, 4,447바이트).
- 확인: S4는 S3·S1 결과를 그대로 받는다. 그래서 S4 이전은 앞 두 화면 이전 뒤에 하는 것이 맞다.
- 미확인(설치 뒤 확인)
  - TypeScript가 `.mjs`를 `allowJs`로 불러올 때 타입 추론이 어떻게 되는지
  - 트리맵 첫 렌더에서 서버와 화면이 어긋나지 않는지
  - Next가 `src/lib/*.mjs`를 클라이언트 번들에 넣을 때 문제가 없는지
- 범위 밖: 실제 시세·키·DB, 옛 미리보기 삭제, D9 확장.
