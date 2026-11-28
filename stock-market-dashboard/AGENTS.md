# stock-market-dashboard — 주식 시황 대시보드 (S3 업종·해외 트리맵 격리 후보)

담당: [역할: stock] Claude-substock `CC-STOCK-01`(Sub PC). 승인: Master `msg_647afd4b9c8c`(2026-11-28).
계획: [`docs/analysis-stock-20261128/PLAN_20261128_STOCK_PROGRAM.md`](../docs/analysis-stock-20261128/PLAN_20261128_STOCK_PROGRAM.md) · 근거: [레퍼런스 분석](../docs/analysis-stock-20261128/REF_ZTRADE_EXI_TERMINAL.md) · [S1~S4 비교](../docs/analysis-stock-20261128/COMPARE_S1_S4_DATA_TERMS.md)

## 지금 상태 — v0.1.0 (2026-11-28)

- **합성 데이터 전용 격리 후보.** 실제 시세·종목값, 회원 계정, 외부 API 호출, 키, 공용 DB, 빌드, 배포 **없음**.
- 의존성 없는 순수 ES 모듈 + 정적 미리보기(`public/index.html`). 정식 앱(Next.js·Supabase)으로 옮길 때 `src/lib`를 그대로 가져간다.
- 고지: `NOTICE` 있음(0번 규칙 확인 완료). 웹 앱 뼈대(`app/layout.tsx`)를 만들 때 `public/ai.txt`·`robots.txt`를 함께 넣는다.

## 구조

| 파일 | 하는 일 |
|---|---|
| `src/lib/treemap.mjs` | 트리맵 배치(squarified). 0·음수·NaN 제외, 빈 입력은 빈 배열, 순서 안정 |
| `src/lib/marketDate.mjs` | 거래일·휴장 판정, 직전 거래일, 「2026년 11월 27일(금)」 표기, **기준일 결정**(주말·휴장 → 직전 거래일로 바꾸고 알림 / 거래일인데 자료 없음 → 빈 상태, 다른 날로 대체 안 함) |
| `src/lib/change.mjs` | 등락 방향·표기(▲▼— + 부호 + 「상승/하락/보합」), 색(빨강 상승·파랑 하락·회색 보합, ±3% 포화), 글자색 자동(WCAG 대비) |
| `src/lib/dashboard.mjs` | 화면 모델: 칸 좌표·색·글자·읽기 문구·대체 표·요약(상승/하락/보합 수)·출처 표시 |
| `src/data/synthetic.mjs` | 날짜 씨앗 합성 자료(국내 14개 업종·미국 11개 섹터, 일반 분류 이름만). `missing`으로 수집 실패 날 흉내 |
| `public/index.html`·`app.mjs` | 미리보기: 시장 탭, 기준일 선택, 표로 보기 전환, Tab 키 이동·툴팁, 다크 모드, 모바일 폭 |
| `tests/*.test.mjs` | `node --test tests/` — 배치 넓이·겹침·비율, 휴장·기준일, 표기·색 대비, 화면 모델·빈 상태 |

## 표시 원칙 (주인님·Master 결정)
- 사실만: 매수·매도 판정·목표가·확신도 없음. 「합성 데이터 — 실제 시세가 아닙니다」 배너 고정.
- 기준일과 상태(정상·주말·휴장·자료 없음)를 항상 글로 보여 줌. 실시간 아님 명시.
- 색만으로 구분하지 않음(기호·부호·글자), 칸마다 `aria-label`, 표 대체 보기.

## 미리보기 여는 법
정적 서버로 이 폴더를 열고 `/public/index.html`(예: `python -m http.server` 뒤 `http://localhost:8000/public/`). `file://`로는 모듈을 못 읽는다.

## 미확인·다음
- `KRX_HOLIDAYS_2026_DRAFT`는 공휴일 규칙으로 만든 초안 — 한국거래소 공식 휴장일 공지로 확인 전 운영 금지.
- 미국 휴장일 미반영(합성 단계는 주말만).
- 실제 데이터: 공용 업종지수는 운영자 공공데이터 키 하루 1번(주인님 결정 D4), 이용허락범위 확인 뒤. 해외 지수 공식 무료 출처 미확인.
- S1(관심종목 조건 레이더) → S4(카드뉴스·블로그 초안)는 S3 제출 뒤 Master 순번.

## 변경 기록
- v0.1.0 (2026-11-28) 첫 격리 후보: 트리맵·기준일·등락 표시·화면 모델·합성 자료·미리보기·시험 4개.
