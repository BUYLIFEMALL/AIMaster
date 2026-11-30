# stock-market-dashboard — AI 주식분석 자동화 (`ai-stock-analysis`)

담당: [역할: stock] Claude-devstock `CC-STOCK-01`(Dev PC, 2026-11-30 Claude-substock에서 인수). 첫 승인: Master `msg_647afd4b9c8c`(2026-11-28).
인수인계: [2026-11-30 Claude-devstock](../.ai/handoffs/HANDOFF_20261130_STOCK_CLAUDE_DEVSTOCK.md) · 현재 할 일: [역할 문서](../docs/roles/stock.md)
계획: [`docs/analysis-stock-20261128/PLAN_20261128_STOCK_PROGRAM.md`](../docs/analysis-stock-20261128/PLAN_20261128_STOCK_PROGRAM.md) · 근거: [레퍼런스 분석](../docs/analysis-stock-20261128/REF_ZTRADE_EXI_TERMINAL.md) · [S1~S4 비교](../docs/analysis-stock-20261128/COMPARE_S1_S4_DATA_TERMS.md)

## 지금 상태 — 웹 앱 v1.01, 합성 화면 3개 (2026-11-30, 미배포)

- **합성 데이터 전용.** 실제 시세·종목값, 외부 API 호출, 키, 공용 DB 연결, 빌드, 배포 **없음**. `npm install`·Next 빌드·로그인·권한 실화면도 확인 전이다.
- 순수 계산(`src/lib/*.mjs`·`src/data/*.mjs`, 미리보기 계산 v0.4.0)을 Next 앱 화면이 그대로 쓴다. 정적 미리보기(`public/*.html`, `npm run preview`)도 남아 있다.
- 고지: `NOTICE`, `public/ai.txt`, `public/robots.txt`(0번 규칙, 2026-11-30 `apply-source-notice.mjs --check` 통과).

### 앱 화면 (`(workspace)` 아래, 권한 확인은 `layout.tsx`의 `requireProgramAccess()`)

| 주소 · 메뉴 | 화면 파일 | 계산 | 반영 |
|---|---|---|---|
| `/dashboard` 「대시보드」 | `dashboard/page.tsx` | 없음(안내). 안내 글은 화면 이전 전 문구가 남아 있음 | `c188a6c0b` |
| `/treemap` 「업종 트리맵」 | `components/stock/TreemapView.tsx`·`treemap.css` | `dashboard.mjs` | `458466940` |
| `/screener` 「조건 검색」 | `ScreenerView.tsx`·`screener.css` | `radar.mjs` | `0fc1775c1`·`a09b76f9c` |
| `/drafts` 「시황 초안」 | `DraftsView.tsx`·`drafts.css` | `drafts.mjs`(`draftGuard.mjs`) | `fdf1cd4d4` |

- `/drafts`는 복사 3개와 이 PC에 파일 저장(`buildCardNewsExport`)만 한다. 서버 전송·게시 없음. 초안이 거부되면 저장 버튼이 꺼진다.
- `/drafts` 카드는 4:5가 기본이고 글이 길면 늘어난다(옛 미리보기의 `overflow: hidden`은 앱 폭에서 글이 잘려 뺌).
- 알려진 문제: 거부 상태에서 복사 버튼이 빈 글을 복사(옛 동작). `TreemapView.tsx` TS2322는 `f3fae0c76`에서 해결(임시 설정 `tsc --noEmit` 오류 0, 실제 Next 빌드는 확인 전).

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
| `public/ui.mjs`·`base.css` | 세 화면 공통 DOM 도우미(`$`·`h`·`el`)와 공통 스타일(색 변수 기본값·배너·위쪽 메뉴·초점 표시). 화면별 색 변수·규칙은 각 HTML `<style>`에 남김 |
| `scripts/serve.mjs` | 합성 미리보기 로컬 서버(위 「미리보기 여는 법」) |

## 표시 원칙 (주인님·Master 결정)
- 사실만: 매수·매도 판정·목표가·확신도 없음. 「합성 데이터 — 실제 시세가 아닙니다」 배너 고정.
- 기준일과 상태(정상·주말·휴장·자료 없음)를 항상 글로 보여 줌. 실시간 아님 명시.
- 색만으로 구분하지 않음(기호·부호·글자), 칸마다 `aria-label`, 표 대체 보기.

## 미리보기 여는 법
이 폴더에서 `npm run preview`(또는 `node scripts/serve.mjs [포트]`, 기본 8000) 뒤 `http://127.0.0.1:8000/public/index.html`. 서버는 127.0.0.1에서만 열리고, 세 화면 HTML에서 실제로 불러오는 파일(`<link>`·`<script>`·`import`)만 내보낸다. 그 밖의 경로(저장소 루트·`tests/`·`docs/`·`NOTICE`·화면에서 안 쓰는 `src` 파일)는 404. 의존성·외부 요청 없음. `file://`로는 모듈을 못 읽는다.

## 미확인·다음
- `KRX_HOLIDAYS_2026_DRAFT`는 공휴일 규칙으로 만든 초안 — 한국거래소 공식 휴장일 공지로 확인 전 운영 금지.
- 미국 휴장일 미반영(합성 단계는 주말만).
- 실제 데이터: D4(운영자 키 하루 1번)는 철회됐습니다. 지금 기준은 D6 부분 공용 — 공용은 OpenDART 공시 목록 하나(운영자 키, 아직 공개 안 함), 시세·지수·업종 트리맵은 회원 본인 키로 본인 화면에만. 근거: 계획 문서 §0·§8. 해외 지수 공식 무료 출처 미확인.
- 순서 S3 → S1 → S4는 그대로. 실제 연결은 Master 조율(키 종류·저장 위치·보관 기간) 뒤.

## S1 관심종목 조건 검색 (D10 2026-11-30에 「레이더」에서 이름 변경 · v0.2.0, Master dispatch `msg_93fb217b39b0`)

S3 파일은 그대로 두고 새 파일만 추가했다. 합성 관심종목 5개(「합성 종목 가~마」, 코드 `SYN-`)로만 동작한다.

| 파일 | 하는 일 |
|---|---|
| `src/lib/indicators.mjs` | 이동평균·표준편차·최고값·볼린저. 구간 부족·빈값이면 `null`(추정해서 채우지 않음) |
| `src/lib/conditions.mjs` | 조건 4개 판정 + 미연결 1개(최근 공시). 결과마다 `status`·`formula`(조건식)·`observed`·`observedText`(관측값)·`date` |
| `src/lib/radar.mjs` | 카드 화면 모델: 기준일 결정, 종목별 조건·충족 수·계산 가능 수·최근 7거래일 발생일, 자료 없음 카드, 정렬 |
| `src/data/syntheticWatchlist.mjs` | 합성 시세(8/3~11/27 거래일). 상황: 가 = 11-27 거래 급증, 나 = 하락 뒤 상승 전환, 다 = 11-16 신규 상장(자료 부족), 라 = 11-27 거래량 빈값, 마 = 평범 |
| `public/radar.html`·`radar.mjs` | 미리보기: 기준일, 「충족 있는 종목만」, 조건별 상태 배지·관측값·발생일·「조건식 보기」 |
| `tests/conditions.test.mjs`·`radar.test.mjs` | 경계값(정확히 같을 때)·자료 부족·빈값·0 이하 가격·미연결·발생일·판단 표현 없음 |

조건식(기본값, 계산식 공개):
- 이동평균 상향 교차: 전일 MA5 ≤ MA20 이고 당일 MA5 > MA20 (21거래일 필요)
- 거래대금 급증: 당일 거래대금 ≥ 직전 20거래일 평균(당일 제외) × 2 (21거래일 필요, 평균 0이면 계산 안 함)
- 최근 최고 종가 근접: 당일 종가 ≥ 최근 20거래일(당일 포함) 최고 종가 × 0.97 (고가 자료가 없어 종가 기준)
- 볼린저밴드 상단 돌파: 당일 종가 > 20일 평균 + 2 × 20일 모표준편차 (같으면 미충족)
- 미연결: 최근 공시(OpenDART) — 회원 본인 키 연결 전에는 계산하지 않음
- 뺀 조건: 외국인·기관 순매수 연속 — 쓸 수 있는 공식 출처가 없어 목록에서 뺌(근거 `.ai/results/STOCK-D7-INVESTOR-FLOW-OFFICIAL-SOURCES-CC-STOCK-01/RESULT.md`)
- 점수: 「n/4 충족 (계산 가능 k개)」 — 분모는 계산하는 조건 수(미연결 제외)

상태: `met` 충족 · `not-met` 미충족 · `insufficient` 자료 부족·빈값 · `not-connected` 미연결. 0 이하 가격·음수 거래대금·`null`은 빈값으로 본다. 화면·결과 어디에도 매수·매도 판정, 목표가, 추천 표현이 없다(시험으로 확인).

## S4 카드뉴스·블로그 초안 (v0.3.0, Master dispatch `msg_1f1708f45bd8`)

S3·S1 파일은 그대로 두고 새 파일만 추가했다. 인계 명세: [`docs/HANDOFF_S4_DRAFT_SPEC.md`](docs/HANDOFF_S4_DRAFT_SPEC.md).

| 파일 | 하는 일 |
|---|---|
| `src/lib/drafts.mjs` | 사실 묶음 `stock-daily-facts` v1 → 카드뉴스 초안(`insta_auto_poster` `ProjectData` 모양·글자 수 제한) · 블로그 초안(Markdown·일반 글·구조) · 원문 붙여넣기용 글(≤12,000자). 단어 경계 자르기 |
| `src/lib/draftGuard.mjs` | 권유·판단·과장 표현 검사(위치 보고, 자동 수정 안 함). 순매수·매수세 같은 사실 용어는 허용 |
| `public/drafts.html`·`drafts.mjs` | 미리보기: 카드 장 미리보기·캡션·블로그 Markdown·사실 묶음, 복사 버튼(보내기 없음) |
| `tests/draftGuard.test.mjs`·`drafts.test.mjs` | 표현 검사, 제한, 기준일·합성 표시, **새 숫자 없음(날짜 5개)**, 빈 자료, 권유 표현 섞이면 ok=false |

## 웹 뼈대 1단계 (v1.01 후보, Master `STOCK-WEB-SCAFFOLD-LOCAL-CANDIDATE`)

이 폴더를 독립 Next 앱 루트로 쓴다(이름 「AI 주식분석 자동화」, slug `ai-stock-analysis`, D9). 설계·재사용·환경변수·배포는 [`README.md`](README.md).
- 뼈대 단계의 화면은 `/dashboard` 합성 안내 1개 + `/login`·`/setup`이었다(이후 추가한 화면은 위 「앱 화면」 표). 작업 영역 레이아웃이 `requireProgramAccess()`(캐시 금지 두 줄 포함).
- 합성 미리보기 `public/*.html`·`npm run preview`는 그대로 둔다. 뼈대 단계에서 계산 `src/lib/*.mjs`·`src/data/*.mjs`·시험은 바꾸지 않았다.
- 고지: `NOTICE`, `public/ai.txt`, `public/robots.txt`(루트 0번 규칙).
- 설치·키·DB·Vercel·배포 없음. 의존성 설치(`npm install`)는 승인 뒤.

## 변경 기록
- 2026-11-30 합성 화면 앱 이전: S3 `/treemap`(`458466940`), S1 `/radar`(`0fc1775c1`, 아래 D10으로 `/screener`), S4 `/drafts`(`fdf1cd4d4`, 맥미니 93/93·S4 11/11·64조합). 계산·자료·기존 시험 변경 0. 담당 Claude-substock → Claude-devstock. 미배포.
- 2026-11-30 **D10** S1 이름 「레이더」→「검색」(주인님 원지시 「레이더 란 표현대신 검색으로 바꿔」, 이유 「명확하지 않아」). 회원에게 보이는 이름 「관심종목 조건 검색」, 메뉴 「조건 검색」, 앱 주소 `/screener`(`src/app/(workspace)/screener/page.tsx`·`src/components/stock/ScreenerView.tsx`·`screener.css`). 미리보기 파일 주소 `public/radar.html`과 계산 이름(`src/lib/radar.mjs`·`buildRadarView`·시험)은 회원에게 보이지 않아 그대로.
- (후보, 2026-11-29) 웹 뼈대 1단계 v1.01: Next 앱 틀·권한 경계(`markdown-studio`)·로그인/셸/사이드바(`four-cut-comics`)·합성 안내 `/dashboard`·고지 파일. 기존 미리보기·계산·시험 그대로.
- 2026-11-29 S1 외국인·기관 순매수 조건(`krx_flow`) 제외 — 공식 출처 없음. 조건 6개 → 5개, 점수 분모 4는 그대로(v0.4.0 유지).
- v0.4.0 (2026-11-28) 카드뉴스 초안 파일 내보내기(주인님 D7 「파일로 저장 후 가져오기」, Master STOCK-S4-EXPORT-FILE): `buildCardNewsExport`(ok=false면 파일 없음, 내보내기 직전 재검사, 문구·숫자·장 수 그대로, 파일 이름에 회원 식별자 없음, 서버 전송 0), 구조 문서 `docs/STOCK_CARDNEWS_FILE_SCHEMA.md`·합성 견본 `docs/samples/`, 미리보기 「카드뉴스 초안 파일 저장(.json)」 버튼(「원문 붙여넣기용 글 복사」 버튼은 D7로 제거), 캡션 한도·`validateCardDraft`(c446f2ca3). 거래대금 명시 결측 수정(666c343b2), D6 합성 동작 규칙 `dataConnectionContract.mjs`(66ee9ce8b), 휴장일 7/17(3a3b44a9b).
- v0.3.0 (2026-11-28) S4 합성 시황 초안: 사실 묶음·카드뉴스/블로그 초안·표현 검사·미리보기·인계 명세·시험 2개(시험 실행은 맥미니).
- v0.2.0 (2026-11-28) S1 합성 관심종목 조건 레이더: 지표·조건·레이더 모델·합성 시세·미리보기·시험 2개(시험 실행은 맥미니).
- v0.1.0 (2026-11-28) 첫 격리 후보: 트리맵·기준일·등락 표시·화면 모델·합성 자료·미리보기·시험 4개.
