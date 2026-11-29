# STOCK-WEB-PREVIEW-MIGRATION-S3-ISOLATED — S3 업종 트리맵 앱 이전 격리 후보 (CC-STOCK-01, 2026-11-30)

- 배정: Master `msg_c76b6490648c`. 설계는 A3 `.ai/results/STOCK-WEB-PREVIEW-MIGRATION-DESIGN-CC-STOCK-01/RESULT.md` §2를 따른다. 검수 CX-QA-01, 통합 CX-MASTER-01.
- 하지 않은 것: 설치, 실제 데이터, 외부 요청, DB, 공유 편집(공용 저장소에서는 `git apply --check`만), 빌드, 푸시. S1·S4는 섞지 않았다.
- 이 문서와 패치는 스테이징하지 않았다.

## 1. 기준과 패치

| 항목 | 값 |
|---|---|
| 고정 기준 | `c188a6c0ba18a4dd64a4562a5c9fdd7a89f7fb35` (A2 v3 반영 커밋) |
| 격리본 | `D:/PDS/_tmp/stock-s3-treemap`. `git -c core.autocrlf=false archive <기준> stock-market-dashboard`로 꺼냈고 사본은 `core.autocrlf=false`. 커밋은 `17c29d2`(기준, 64파일 = 기준 blob, 차이 0) → `0aa6882`(후보) |
| 패치 | `.ai/results/STOCK-WEB-PREVIEW-MIGRATION-S3-ISOLATED-CC-STOCK-01/stock_s3_treemap.patch` |
| SHA-256 | `053634d72e4e744642d9eaf165f85e113f0026fd13edd15611e012e9eaf9fe20` |
| 크기 | **4 files +199 −0** (새 파일 3, `Sidebar.tsx`는 1줄 추가) |
| 엄격 적용 | 같은 기준에서 새로 꺼낸 별도 클린 사본에서 `git apply --check -v`는 0, `git apply`는 0, 결과 blob 4/4 일치, `git diff --cached --check` 통과(검사 사본은 정리함). 공용 작업 파일 `git apply --check`도 통과 |

## 2. 허용 네 경로 (모두 `stock-market-dashboard/` 아래, 줄 끝 LF, CR 0)

| 경로 | 구분 | SHA-256 | blob |
|---|---|---|---|
| `src/app/(workspace)/treemap/page.tsx` | A | `99ba858bb41dd7d0de539084807209150472145573031e6a0f5e77a61ab29e71` | `3a7f9eca9f` |
| `src/components/stock/TreemapView.tsx` | A | `7f527509f33b957ff0b411b9f8380a40f782f9804a2887d6cbdde23ebce14775` | `a18bacafbc` |
| `src/components/stock/treemap.css` | A | `428fa2e0e9c1db4205efe50c50e48aea32b677c5f6146e5754528e18cf17b32a` | `58023f962b` |
| `src/components/layout/Sidebar.tsx` | M (기준 `8601372d32`) | `fc75469f9840151ce77f510a7d03e0f7e33b3f6d81b0640bca6edb04169859d7` | `0afbd8e374` |

`Sidebar.tsx`에 더한 줄은 하나다.

```
<a className="nav-item" aria-current={currentPath === "/treemap" ? "page" : undefined} href="/treemap"><LineChart size={17} />업종 트리맵</a>
```

## 3. 무엇을 옮겼나

- **계산과 자료는 그대로 재사용한다.**
  - `@/lib/dashboard.mjs` `buildTreemapView`, `@/data/synthetic.mjs` `syntheticMarket({ from: "2026-11-01", to: "2026-12-04", missing: ["2026-11-20"] })`(원본과 같은 인수)
  - `src/lib`·`src/data`·`tests`·`public/*`·`scripts` 변경 0 → `npm run preview` 그대로
- **`TreemapView.tsx`** (`"use client"`)
  - 상태: `market`(KR)·`date`(2026-11-27)·`table`(false)·패널 폭·말풍선
  - 크기 공식은 원본 그대로다(`treemapSize`: 폭 = max(300, 패널 폭 − 16), 높이 = max(300, min(640, 폭 × 0.58))). 창 크기가 바뀌면 120ms 늦춰 다시 잰다.
  - 서버 렌더와 첫 화면을 맞추려고, 폭을 재기 전에는 패널을 비운다.
  - 그리기 함수를 따로 export했다(`StatusLine`·`PanelContent`·`buildView`). 정적으로 렌더해 확인하기 위해서다.
  - 탭 `role=tab`·`aria-selected`, 패널 `role=tabpanel`·`aria-labelledby`, 칸 `role=listitem`·`tabIndex=0`·`aria-label`, 말풍선은 마우스를 올리거나 포커스를 받을 때만 보인다. `innerHTML`은 쓰지 않았다.
  - 문구는 원본 글자 그대로다(제목 「주식 시황 트리맵」 + 작은 글씨 「S3 미리보기」, 탭, 「표로 보기」/「트리맵으로 보기」, 배너, 빈 상태 두 문장, 표 머리, 아래 안내 두 문장).
- **`treemap.css`**: 원본 `index.html`의 `<style>`과 `base.css`의 화면 전용 규칙을 옮겼다.
  - 모두 `.treemap-screen` 아래에 둬서 앱 전체로 번지지 않게 했다.
  - 앱 `globals.css`에 없는 색(`--up`·`--down`·`--focus`·`--warn-ink`)은 이 안에서 정의하고, 어두운 화면 값도 넣었다.
  - 767px 이하에서는 조작 줄을 줄바꿈하고, 말풍선 폭을 제한한다.
- **`page.tsx`**: 캐시 금지 두 줄 + `<TreemapView />`. 권한은 `(workspace)/layout.tsx`가 확인한다.

## 4. 재현 결과 — 정적 확인 (실제 화면과 구분)

**정적 확인 (했음)**

- 문법: `markdown-studio/node_modules/typescript` 5.9.3 `transpileModule`로 세 파일(`TreemapView.tsx`·`page.tsx`·`Sidebar.tsx`)을 확인했고 오류는 0이다. 설치본은 읽기만 했다.
- 렌더: `markdown-studio` 설치본의 React 19.3.0과 `react-dom/server` `renderToStaticMarkup`을 읽기만 해서 썼다.
  - `TreemapView.tsx`를 CommonJS로 변환하고(CSS import 제외, `@/` 경로를 격리본 절대 경로로 바꿈), 그리기 함수를 패널 폭 816px(→ 800×464)로 렌더했다.
  - 변환·렌더 스크립트는 저장소 밖 작업 폴더에 두었다.

| 경우 | 상태 줄(렌더 글자) | 패널 |
|---|---|---|
| KR 2026-11-27 | 「2026년 11월 27일(금) 장 마감 기준」 · 「상승 10 · 하락 4 · 보합 0 / 14개 국내 업종」 | 칸 14, `tabindex="0"` 14, 말풍선 숨김 |
| US 2026-11-27 | 같은 날 · 「상승 5 · 하락 5 · 보합 1 / 11개 미국 섹터」 | 칸 11, `tabindex="0"` 11 |
| KR 2026-11-28(토) | 「2026년 11월 28일(토) 주말 — 직전 거래일 2026년 11월 27일(금) 장 마감 기준으로 보여 드립니다.」 · 상승 10 · 하락 4 · 보합 0 / 14 | 칸 14 (11-27 자료) |
| KR 2026-11-20 | 「2026년 11월 20일(금) 자료가 아직 없습니다.」 | 빈 상태: 같은 문장 + 「다른 날짜를 골라 보세요. 자료가 없는 날에 다른 날 자료를 대신 보여 주지 않습니다.」, 칸 0 |
| KR 11-27 표 보기 | 같음 | `<tr>` 15 (머리 1 + 14) |
| US 11-27 표 보기 | 같음 | `<tr>` 12 (머리 1 + 11) |

- KR 11-27 칸마다 `aria-label`과 `fill`이 계산 결과와 모두 같다. 첫 칸은 「전기·전자, 1.29% 하락, 비중 41.9%」이다.
- 말풍선에 값을 주면 `<div class="tip" style="left:10px;top:20px">`처럼 보이고, 값이 없으면 `hidden`이다.
- 크기 공식: 패널 320 → 304×300, 1200 → 1184×640.

**실제 화면 확인 (NOT_RUN, 설치 승인 뒤 맥미니)**

아래는 브라우저에서 실제로 해 봐야 하는 것들이다.

- 탭을 눌러 바꾸기, 날짜 바꾸기, 표↔트리맵 버튼
- 키보드 Tab으로 칸을 옮기고 말풍선이 보이는지, 창 크기를 바꾸면 다시 그리는지
- 767px 이하의 ☰ 메뉴에 「업종 트리맵」이 있고 선택 표시가 되는지
- 320·1200px × 밝은·어두운 화면에서 넘침이 없는지, 외부 요청이 0인지
- 그 밖에 `npm install` → `npx tsc --noEmit` → `npm run build` → `npm run dev`로 `/treemap` 확인(로그인 권한은 `programs` 등록 뒤), `npm test` 93/93

## 5. 확인 필요(판단)

- 컴포넌트에서 `import "./treemap.css"`로 전역 CSS를 가져온다. App Router는 이것을 허용한다(판단). 빌드에서 확인해야 한다.
- 타입: `buildTreemapView`의 반환 타입을 `.mjs`에서 추론한다(`allowJs`). 타입 검사는 설치 뒤 확인한다.
