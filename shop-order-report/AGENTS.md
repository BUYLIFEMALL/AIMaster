# AI 쇼핑몰 주문·매출 리포트 자동화 (`shop-order-report`)

- 운영 주소: https://shop-order-report.buylife.xyz · 소개: https://www.buylife.xyz/programs/shop-order-report
- 현재 버전: **v1.03** (2026-10-25) · Vercel 프로젝트 `shop-order-report` · 카테고리 이커머스 · 기본 프로그램
- 담당 역할: `ecommerce-image` · 플랜 [`docs/PLAN_20261025_SHOP_ORDER_REPORT.md`](docs/PLAN_20261025_SHOP_ORDER_REPORT.md) · 쇼핑몰 묶음 E7·E8([인계](../docs/analysis-ecommerce-bundle-20261024/HANDOFF_20261024_ECOMMERCE.md) §7)

## 1. 사용 목적·대상
판매 「후」 단계 리포트. 마켓 판매자센터에서 받은 주문·정산 엑셀을 올리면 주문 현황·매출·순이익·재고 소진·리뷰 개선점을 정리한다. 숫자는 모두 회원이 올린 실제 파일에서 계산(E8 「내 스토어 진짜 지표」). 대상: 여러 마켓 셀러, 재고를 직접 관리하는 1인 판매자, 리뷰로 상품을 고치려는 판매자.

## 2. 기술·도구
Next.js 16 + Tailwind 4 + 공용 Supabase(권한 판정·회원 키 조회만). SheetJS 0.20.3(읽기·내보내기), IndexedDB(`shop-order-report` DB, `kv` 저장소: `orders`·`settings`), 그래프는 라이브러리 없이 SVG. 리뷰 AI 요약만 서버 API(`/api/reviews/summary`, 회원 본인 `user_api_keys` gemini, 모델 `gemini-3.5-flash-lite`). 뼈대는 `seller-label-docs` 복사.

## 3. 기능·구조·장단점
- **저장 방식 A(주인님 결정 2026-10-25)**: 주문은 회원 PC 브라우저(IndexedDB)에만, 서버 데이터 표 없음. 개인정보 열(`PERSONAL_HINTS`: 수취인·구매자·주소·배송지·연락처·전화 등)은 열 맞추기 후보에서 빼고 값을 읽지 않는다(크롬에서 저장소 값에 이름·전화·주소 없음 확인).
- 화면: `/home` 최근 30일 요약·추이 · `/upload` 마켓·열 자동 인식(`src/lib/orders/markets.ts`), 열 맞춤 기억, 중복 제거(마켓|상품주문번호 또는 주문번호#상품#옵션), 예시 파일 · `/orders` 상태 6종 · `/report` 일·주·월·상품·마켓, 순이익, 엑셀·인쇄 · `/inventory` 7·14·30일 판매 속도 · `/reviews` 별점·자주 나온 말·불만, 선택 AI 요약 · `/settings` 원가·포장비·수수료·재고·택배비·광고비, 설정 파일 내보내기/가져오기 · `/guide`.
- 순이익: 정산액 열 우선, 없으면 `src/lib/marketFees.ts` 대표 수수료로 추정(G마켓·옥션 ✅ ESM 공식, 쿠팡·11번가·스마트스토어 ⚠ 미확인) → 원가·포장비 → 택배비(주문당)·광고비(기간).
- 장점: 개인정보·주문이 서버에 안 감, 운영 비용 0, 몇 달 치 추이 보관. 단점: 다른 기기와 자동 공유 안 됨(설정만 파일로 옮김), 마켓 파일 양식은 실제 파일로 검증 전(예시 파일·별칭 추측), 암호 걸린 엑셀 불가, 수수료 추정은 대표값.

## 4. 버전 기록
- **v1.03 (2026-10-25, E9)**: 「주문 현황」에 「🏷 발송 전 주문 N건 라벨 만들기」 — 셀러 라벨로 보내기(주소 「#import=」 안 표, 서버·개인정보 없음, 최대 300줄 초과 시 엑셀 안내)·라벨용 엑셀 받기(`LABEL_HEADERS`). 대시보드 위 「🛒 쇼핑몰 흐름」 띠(`?flow=shop`일 때만). 공용 기준 코드 `shop-flow`(`src/lib/shopFlow.ts`)·`shop-flow-bar`(`src/components/ShopFlowBar.tsx`) 신설 — 사본은 셀러 라벨·상품소싱, 직접 고치지 말고 기준만 고친 뒤 `node scripts/check-shared-modules.mjs --sync`. 대기 중이던 E1 `market-fees` 확장도 함께 나감. 시험 22개, 배포 `b0s1sfp6u`, DB v1.03. 플랜 [`docs/PLAN_20261025_E9_SHOP_FLOW.md`](docs/PLAN_20261025_E9_SHOP_FLOW.md).
- **v1.02 (2026-10-25)**: 쿠팡 「묶음배송번호」를 상품주문번호로 쓰지 않음(한 상자 여러 상품이 한 줄로 합쳐지는 문제), 재고 표 순서를 판매량 순으로 고정(입력 중 줄이 움직여 다른 상품에 입력되던 문제). 배포 `shop-order-report-dxj1g8phk`.
- **v1.01 (2026-10-25)**: 첫 공개 — 7개 화면·리뷰 AI 요약·DB 등록(요금제 3단계·VIP 등급 표·시험 계정 30일)·도메인·썸네일. 배포 `shop-order-report-gndfngy99`.

## 5. 남은 일
[`docs/IMPROVEMENT_BACKLOG.md`](docs/IMPROVEMENT_BACKLOG.md) — 1순위: 주인님이 주실 실제 마켓 주문 파일(개인정보 지운 사본)로 별칭·상태 사전 보정. 3차 후보: 마켓 API 자동 수집(회원 본인 판매자 키, 별도 플랜).

## 6. 연계 아이디어
- `src/lib/marketFees.ts` = 공용 기준 코드 `market-fees`(docs/SHARED_MODULES.md) → 상품소싱 E1 마진 계산이 사본으로 가져감.
- 상품소싱의 소싱 후보 ↔ 실제 판매 결과 비교(소싱 점수가 맞았는지).
- 셀러 라벨(`seller-label-docs`)로 「발송 전 주문」 라벨 바로 인쇄 — ✅ v1.03(E9). 남은 것: 상세페이지 띠 사본(agy `shop-detail-page` 작업 끝난 뒤).

## 7. UI/UX 개선안
「셀러 워크벤치 스타일」 공유. 후보: 기간 빠른 선택(이번 달·지난달), 상품 이름 묶기(마켓마다 다른 상품명을 한 상품으로), 리포트 PDF에 그래프 포함 정리.

## 2026-10-26 ✅ v1.04 — 「🙈 사진 속 개인정보 가리기 ↗」 바로가기 (Claude Code 윈도우 `claude-win-sdp`, [역할: ecommerce-image])
- 홈 「작업 순서」 카드 끝과 「리뷰 분석」 화면 왼쪽에 바나나 캔버스 무료 이미지 도구 `https://banana-canvas.buylife.xyz/tools?tab=face`(새 탭) 바로가기. 이 프로그램에는 송장·후기 사진 화면이 없어 사진을 넘기지 않고 바로가기로 연결(키·비용 없음). 커밋 `38180d0d9`. 운영 크롬에서 주소·새 탭 확인.

## 2026-11-03 (미배포 대기) — `market-fees` 쿠팡·11번가 공식 값 반영 (맥미니 [역할: mac-mini])
- 설정 화면의 쿠팡·11번가 표시가 ⚠ → ✅, 쿠팡 대표 수수료 10.8 → 10.9%(정산액이 없을 때 추정에 씀). 근거·상세: `trending-product-finder/AGENTS.md` 2026-11-03, 시험 `tests/report.test.mjs` 기대값 수정(맥에서는 실행 불가 — 윈도우에서 `npm test`).

## 2026-11-14 (미배포 대기) — 상품 묶기·정산 파일 ([역할: ecommerce-image] Claude Code 윈도우 `claude-win-sdp`)
- 주인님 「순서대로 진행해」(보류 목록 세 번째). 플랜 [docs/PLAN_20261114_GROUP_SETTLEMENT.md](docs/PLAN_20261114_GROUP_SETTLEMENT.md).
- **상품 묶기**: 설정 화면 「🔗 상품 묶기」 — 주문에 나온 상품·옵션(마켓 표시)마다 「묶음 이름」(입력 도움 목록). `ReportSettings.productGroups`, `reportKey`·`costOf`(`src/lib/report/aggregate.ts`): 리포트 상품별 표·원가 표·원가 미입력 수·재고 예측(`forecastStock` 새 인자 `keyOf`)이 묶음 이름으로 합침. 원가는 묶음 값 → 없으면 예전 상품별 값이라 기존 설정 그대로 동작. 설정 파일 불러오기도 묶음을 합침.
- **정산 파일**: 올리기 화면 「💰 정산 파일로 실제 정산액 채우기」(`src/lib/orders/settlement.ts`): 마켓·열(주문번호·상품주문번호·정산금액, 별칭 자동·개인정보 열 제외) → 상품주문번호가 맞으면 그 줄, 아니면 같은 주문번호 줄들에 판매금액 비율로 나눔(같은 번호 여러 줄·차감 줄은 더함). 채운 줄은 `settlementFromFile` — 정산 칸이 없는 주문 파일을 다시 올려도 지우지 않음(`mergeLines`).
- 검사: `npm test` 25개(새 3개)·tsc·build 통과. 서버·DB 변경 없음(모두 이 PC 브라우저). **화면 확인 전** — 다음 배포(버전 +0.01) 뒤 ego에서 예시 파일로 묶기·정산 파일 확인. 실제 마켓 정산 파일 열 이름은 주인님 실제 파일로 보정 필요(요청함 대기 항목과 같음).

## 2026-11-20 (미배포 대기) — 공통 3건 적용 ([역할: ecommerce-image] `claude-win-sdp`, Master `msg_3d2580a63591` ECOM-ORDER-REPORT-COMMON-RELEASE-PREP)
- `pending-check`가 알리던 공통 3건을 기준 구현(`smartstore-register`, 같은 뼈대)과 같은 형태로 넣음: 저장공간 위젯 한 줄(`src/app/layout.tsx`), 로그아웃 범위 `signOut({ scope: "local" })` 2곳(`src/app/api/auth/logout/route.ts`·`src/lib/actions/auth.ts` — 이 브라우저만 로그아웃), 서버 로그인 기기 정보 `global.headers["User-Agent"]`(`src/lib/supabase/server.ts`).
- 바꾸지 않은 것: 쿠키·권한 판정(`src/lib/auth.ts`·`src/proxy.ts`)·DB·의존성·버전(v1.06 그대로, 버전은 배포 때 한 번).
- 검수: tsc 0 · 시험 25/25 · `pending-check` 공통 줄 0 · `server.ts`는 기준 구현과 글자 단위 동일. 린트는 이 폴더에 ESLint 설정이 없어 실행 못 함. 빌드·실제 로그인/로그아웃·위젯 표시는 미실행 — 다음 배포 뒤 ego에서 확인(로그아웃해도 다른 프로그램 로그인 유지, 💾 위젯 표시).
- 2026-11-20 Next 보안 패치(미배포 대기, `12057155d`, Master `msg_0849ea963d3d`): `next` 16.4.3 → 16.4.6(공지 `GHSA-mfr8-8qww-v76h`·`GHSA-vc7v-qv4w-wrv8`, `package.json` 한 줄 + 잠금의 next 계열 10개만). 로컬 `tsc` 0 · 시험 통과 · `npm run build` 종료 0(16.4.3에서 나던 `SecurityFatalError` 없음). Vercel 운영 빌드·실화면은 미확인, 버전은 배포 때 한 번.

## 2026-11-20 ✅ v1.07 배포 (Claud(ecommerce) `claude-win-sdp` [역할: ecommerce-image], 주인님 「진행해」 빌드 1회)
- 위 미배포 대기분 전부 나감: 상품 묶기·정산 파일로 실제 정산액 `996c81b2b`, 공통 3건 `659659e17`, Next 16.4.6 `12057155d`. 커밋본만 배포(`--from-head` — 다른 세션의 미추적 `scratch/`는 포함되지 않음) `shop-order-report-irsz2omb5` Ready, DB v1.07, 버전 커밋 `10edd7334`. 운영 확인(ego, 시험 계정): `/upload` v1.07·「정산 파일」, `/settings` 「상품 묶기」, `/home` 💾 위젯. **미확인**: 예시 주문 파일로 묶기·정산 채우기 실제 동작, 로그아웃 범위.
- 2026-11-20 (미배포 대기) 리포트 기간 빠른 선택 — `/report` 기간 칸 옆 「최근 7일·최근 30일·이번 달·지난달·전체」 버튼(지금 기간과 같은 버튼은 눌린 모양). 기준일은 오늘이 아니라 **올린 주문의 마지막 날짜**(예전 파일을 올려도 빈 리포트가 되지 않게), 버튼 옆에 「기준 ○○(마지막 주문일)」 표시, 시작이 첫 주문일보다 앞이면 첫 주문일로 자름. 계산은 순수 함수 `src/lib/report/quickRange.ts`(시험 `tests/quickRange.test.mjs` 11개 — 양끝 포함·월 경계·연말·윤년·주문 없음·오래된 예시 파일·수동 설정 유지). 기존 날짜 칸·`inRange` 필터 의미 그대로, 서버·DB 변경 없음. 실화면 확인은 다음 배포 뒤.
- 2026-11-21 (미배포 대기) A4 날짜 경계 보완 `55815a97b`(기준 `d6e5be58c`, Master msg_37d07469fe60): 빠른 기간 버튼일 때만 실제 날짜 줄로 거름(`quickScope` — 「2026-09-1」 같은 옛 값이 빈 지난달에 끼던 것, 전체·직접 고친 날짜는 기존 그대로), 1~99년이 1900년대로 바뀌던 것 수정·연도 4자리 채움, 0000-01-01보다 앞은 자르고 0000년 1월의 「지난달」 버튼은 꺼짐. 시험 18/18·전체 50/50·tsc 통과. **Mac 판정 msg_9a55d1904bc2 정적·국소 범위 VERIFIED 제안(Master 접수 msg_68cbe6961ee2)** — 브라우저 화면·실제 주문 파일·운영은 미검증. 미배포(다음 주문 리포트 배포 때 빠른 기간 `0f68d4245`·A2 `57b0ab51e`·A3 `d6e5be58c`와 함께, 버전 +0.01)
