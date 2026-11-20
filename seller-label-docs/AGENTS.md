# 셀러 라벨·QR·서류 자동화 (`seller-label-docs`)

- 운영 주소: https://seller-label-docs.buylife.xyz · 소개: https://www.buylife.xyz/programs/seller-label-docs
- 현재 버전: **v1.03** (2026-10-25) · Vercel 프로젝트 `seller-label-docs` · 카테고리 이커머스 · 기본 프로그램(프리미엄 아님)
- 담당 역할: `ecommerce-image` (Claude Code 윈도우) · 플랜 [`docs/PLAN_20261025_SELLER_LABEL_DOCS.md`](docs/PLAN_20261025_SELLER_LABEL_DOCS.md) · 쇼핑몰 묶음 E6([인계](../docs/analysis-ecommerce-bundle-20261024/HANDOFF_20261024_ECOMMERCE.md) §5)

## 1. 사용 목적·대상
쇼핑몰 판매자가 출고·입점·홍보 때 반복하는 서류 작업 5가지(라벨 인쇄·QR·파일명 일괄 변경·PDF 정리·문서 서명)를 **브라우저 안에서만** 처리한다. 대상: 직접 출고하는 소규모 셀러, 식품 소분 판매자, 입점·견적 서류를 자주 내는 사업자.

## 2. 기술·도구
Next.js 16(App Router, `src/proxy.ts`) + Tailwind 4 + 공용 Supabase(권한 판정만). 라이브러리: `bwip-js` 4.11.4(바코드·QR·데이터매트릭스 SVG, `bwip-js/browser` 경로로 불러야 타입이 잡힘), `qr-code-styling` 1.9.2(꾸민 QR), `pdf-lib` 1.17.1(PDF 만들기·합치기·서명 찍기), `pdfjs-dist` 6.4.299(PDF 미리보기 — 작업자 파일을 `scripts/prepare-assets.mjs`가 빌드 전에 `public/pdf/`로 복사, 저장소 제외), SheetJS 0.20.3 공식 배포본(`file-merge`와 같음), `jszip`, `next/font` Nanum Pen Script(손글씨 서명). 뼈대·권한은 `image-convert-studio`에서 복사.

## 3. 기능·구조·장단점
| 화면 | 기능 | 핵심 파일 |
|---|---|---|
| `/home` | 도구 5개 카드 | `src/lib/tools.ts` |
| `/label` | A4 규격 16종(가운데 정렬 추정값)+직접 입력, `{열 이름}` 엑셀·붙여넣기 채우기, 바코드(Code128·EAN-13 검증)·QR·데이터매트릭스, 식품 한글표시사항 틀(항목 이름만), 시작 칸(미리보기 칸 클릭), 한 내용당 장수, 위치 보정 mm, 인쇄 전용 CSS(`@page A4 margin 0`, 인쇄 영역을 body 바로 아래로 옮겨 나머지 숨김) | `src/lib/label/*`, `src/components/label/*`, `src/lib/sheet.ts` |
| `/qr` | 점·모서리 모양, 색, 오류 정정, 로고, 대비 판정(반전 경고), PNG·JPG·SVG | `src/components/qr/QrTool.tsx`, `src/lib/qr/contrast.ts` |
| `/rename` | 공통 이름+순번(시작·자릿수·구분·위치), 순서 바꾸기·이름순, ZIP(무압축) | `src/lib/rename.ts` |
| `/pdf` | 사진→PDF(EXIF 회전 반영, A4 맞춤/원본), 여러 PDF 페이지 카드: 순서·돌리기·빼기·범위 고르기·n쪽씩 나누기 ZIP | `src/lib/pdf/ops.ts` `buildFromPages`, `src/lib/browser/*` |
| `/sign` | 손글씨 그리기·서명 사진(흰 바탕 투명화)·이름 글자(손글씨/고딕/명조), 끌어서 위치·크기, 지금 쪽/모든 쪽/고른 쪽, PDF·사진 저장, 「법적 전자서명 아님」 고정 안내 | `src/components/sign/*`, `src/lib/sign/alpha.ts` |
| `/guide` | 4단계 카드·라벨 위치 맞추기·팁·주의·FAQ | |
- 장점: 파일이 서버로 가지 않음(운영 비용 0, 개인정보 안전), 키·계정 불필요, 도구가 한곳에. 서버 DB 표 없음(설정은 localStorage `sld-*-v1`).
- 단점·한계: 라벨 규격 여백은 제조사 공식값이 아니라 가운데 정렬 추정값(공식 규격표는 제조사 PDF 안에만 있어 확인 못 함 — 직접 입력·위치 보정으로 대응). 인쇄 창 대화 상자는 자동 검수 못 함(실물 인쇄는 주인님 확인 대기). 암호 PDF 불가. HEIC 사진 불가. PDF 미리보기는 파일당 앞 400쪽.

## 4. 버전 기록
- **v1.03 (2026-10-25, E9)**: 주문 리포트가 주소 「#import=」로 넘긴 발송 전 주문 표를 `/label`이 받아 엑셀 채우기로 바로 넣고 칸 글자(`{상품명}`·`{옵션}`·수량·주문번호)를 맞춘 뒤 안내 표시·주소에서 지움(`LabelTool.tsx`). 대시보드 위 「🛒 쇼핑몰 흐름」 띠. 공용 `shop-flow`·`shop-flow-bar` 사본(`src/lib/shopFlow.ts`·`src/components/ShopFlowBar.tsx`, 기준은 `shop-order-report` — 직접 고치지 않음). 시험 24개, 배포 `f2dzr25lh`, DB v1.03.
- **v1.02 (2026-10-25)**: 휴대폰 폭 라벨 화면 가로 넘침 수정(격자 `grid-cols-1`), 1차원 바코드를 고르면 「글자 아래·높이 12mm」 기본값+오른쪽 배치 경고, 90도 돌린 PDF 미리보기 축소. 배포 `seller-label-docs-ok99z0cps`.
- **v1.01 (2026-10-25)**: 첫 공개 — 도구 5개·매뉴얼·권한·DB 등록(요금제 3단계·VIP 등급 표·시험 계정 30일)·도메인·썸네일. 배포 `seller-label-docs-ke0dx1rvc`.

## 5. 남은 일
[`docs/IMPROVEMENT_BACKLOG.md`](docs/IMPROVEMENT_BACKLOG.md) — 1순위: 주인님 실물 라벨지 시험 인쇄 결과로 기본 규격 보정.

## 6. 다른 프로그램과 연계 아이디어
- 상품소싱(`trending-product-finder`)·주문 리포트(E7 `shop-order-report`)의 상품 표를 라벨 표로 바로 넘기기 — 주문 리포트 쪽 ✅ v1.03(E9), 상품소싱 쪽은 흐름 띠만(표 넘기기 없음).
- 상세페이지(`shop-detail-page`)·바나나 캔버스 결과 이미지 묶음을 파일명 일괄 변경으로 넘기기.
- 라벨 칸 배치 계산(`src/lib/label/layout.ts`)·PDF 조작(`src/lib/pdf/ops.ts`)은 공용 기준 코드 후보.

## 7. UI/UX 개선안
「셀러 워크벤치 스타일」(흰 바탕·청록 강조). 디자인 리뉴얼은 디자인 담당 몫. 후보: 라벨 미리보기 확대/축소, 사진 끌어서 순서 바꾸기, 자주 쓰는 라벨 틀 이름 붙여 저장.

## 2026-10-26 ✅ v1.04 — 「🙈 사진 속 개인정보 가리기 ↗」 바로가기 (Claude Code 윈도우 `claude-win-sdp`, [역할: ecommerce-image])
- 홈 「어떤 작업이세요?」 카드에 바나나 캔버스 무료 이미지 도구 `https://banana-canvas.buylife.xyz/tools?tab=face`(새 탭) 바로가기. 이 프로그램에는 송장·후기 사진 화면이 없어 사진을 넘기지 않고 바로가기로 연결(키·비용 없음). 커밋 `38180d0d9`. 운영 크롬에서 주소·새 탭 확인.

## 2026-11-14 (미배포 대기) — 작은 기능 3가지 ([역할: ecommerce-image] Claude Code 윈도우 `claude-win-sdp`)
- 주인님 「순서대로 진행해」(보류 목록 두 번째). 플랜 [docs/PLAN_20261114_SMALL_FEATURES.md](docs/PLAN_20261114_SMALL_FEATURES.md).
- **바코드 30mm 경고**: `barcodeWidthMm`·`svgAspect`(`src/lib/label/barcode.ts`)가 바코드 그림 비율과 칸 크기·안쪽 여백·바코드 높이로 실제 찍히는 가로를 계산 → EAN-13·Code128이 30mm보다 좁으면 「약 N mm」와 해결 방법, 넉넉하면 회색 한 줄로 가로 표시. 계산해 보니 예전 기본값(21칸·높이 12mm)은 약 27mm라 **1차원 바코드를 고를 때 기본 높이를 16mm(약 36mm)로** 올림.
- **💾 내 라벨 틀**: 라벨지 규격·칸 내용·위치 보정을 이름 붙여 저장·불러오기·지우기(`src/lib/label/savedTemplates.ts`, 같은 이름 덮어씀·20개, 브라우저 `sld-label-saved-v1`에만 — 서버·DB 저장 없음). 불러와도 채울 데이터는 그대로.
- **HEIC**: PDF 사진 넣기 고르기 창에 HEIC도 보이고, `createImageBitmap` 실패 시 `<img>`로 한 번 더 열어 봄(사파리는 열림). 못 열면 아이폰 「높은 호환성」 설정 안내. 크롬용 변환 라이브러리(`heic2any` 등, 안의 libheif가 LGPL-3.0)는 넣지 않음 — 주인님 결정 대기.
- 검사: `npm test` 28개(새 4개)·tsc·build 통과. **화면 확인 전** — 다음 라벨 배포(버전 +0.01, 흐름 띠 대기 `48b67dd5c`와 함께) 뒤 ego로 라벨 화면 확인.

## 2026-11-14 (미배포 대기) — 크롬에서도 HEIC 사진 열기 ([역할: ecommerce-image] `claude-win-sdp`)
- 주인님 「진행해」(HEIC 변환 라이브러리 사용 결정). `heic-to` 1.6.7(정확한 버전, LGPL-3.0, libheif 1.23 포함) — 오래된 `heic2any` 대신 지금도 관리되는 쪽.
- `src/lib/browser/imageInput.ts`: 브라우저가 스스로 못 열고(createImageBitmap·img 둘 다 실패) 파일이 HEIC일 때만 `import("heic-to/next")`로 **따로 내려받아**(별도 파일 약 3.2MB, 다른 화면 용량 그대로) JPG로 바꾼 뒤 기존 흐름. 사진은 회원 PC 안에서만 변환.
- LGPL 고지: `public/licenses/heic-to-LGPL-3.0.txt`(원본 주소·라이선스 전문), `proxy.ts` 로그인 검사에서 `licenses/` 제외. 라이브러리는 수정 없이 별도 파일로 불러옴(바꿔 쓸 수 있음).
- 검사: 시험 28·tsc·build(변환 코드가 별도 청크로 나뉨 확인). **실제 HEIC 변환은 미확인** — 저장소에 시험용 HEIC 파일이 없음. 배포 뒤 크롬/ego에서 아이폰 HEIC 1장을 「사진 → PDF」에 넣어 확인.

## 2026-11-20 (미배포 대기) — 공통 3건 적용 ([역할: ecommerce-image] `claude-win-sdp`, Master `msg_60066fd26e5e` ECOM-SELLER-LABEL-COMMON-RELEASE-PREP)
- `pending-check`가 알리던 공통 3건을 기준 구현(`smartstore-register`, 주문 리포트 `659659e17`)과 같은 형태로 넣음: 저장공간 위젯 한 줄(`src/app/layout.tsx`), 로그아웃 범위 `signOut({ scope: "local" })` 2곳(`src/app/api/auth/logout/route.ts`·`src/lib/actions/auth.ts` — 이 브라우저만 로그아웃), 서버 로그인 기기 정보 `global.headers["User-Agent"]`(`src/lib/supabase/server.ts`).
- 바꾸지 않은 것: 쿠키·권한 판정(`src/lib/auth.ts`·`src/proxy.ts`)·DB·의존성·버전(v1.04 그대로, 버전은 배포 때 한 번).
- 검수: tsc 0 · 시험 28/28 · `pending-check` 공통 줄 0 · 세 파일은 주문 리포트 적용본과 글자 단위 동일. 린트는 이 폴더에 ESLint 설정이 없어 실행 못 함. 빌드·실제 로그인/로그아웃·위젯 표시는 미실행 — 다음 배포 뒤 ego에서 확인.
- 2026-11-20 Next 보안 패치(미배포 대기, `12057155d`, Master `msg_0849ea963d3d`): `next` 16.4.3 → 16.4.6(공지 `GHSA-mfr8-8qww-v76h`·`GHSA-vc7v-qv4w-wrv8`, `package.json` 한 줄 + 잠금의 next 계열 10개만). 로컬 `tsc` 0 · 시험 통과 · `npm run build` 종료 0(16.4.3에서 나던 `SecurityFatalError` 없음). Vercel 운영 빌드·실화면은 미확인, 버전은 배포 때 한 번.

## 2026-11-20 ✅ v1.05 배포 (Claud(ecommerce) `claude-win-sdp` [역할: ecommerce-image], 주인님 「진행해」 빌드 1회)
- 위 미배포 대기분 전부 나감: 바코드 30mm 경고·내 라벨 틀·HEIC 시도 안내 `88bd874e2`, heic-to HEIC 열기 `29bac1649`, 흐름 띠 단계 `48b67dd5c`, 공통 3건 `cb33591ae`, Next 16.4.6 `12057155d`. 커밋본만 배포 `seller-label-docs-nulyi6r3u` Ready, DB v1.05, 버전 커밋 `5db71776a`. 운영 확인(ego, 시험 계정): `/label` v1.05·「내 라벨 틀」·💾 위젯 표시, 가로 넘침 없음. **미확인**: 아이폰 HEIC 실물 1장 「사진 → PDF」(주인님 사진 대기), 30mm 경고 실제 인쇄 크기, 로그아웃 뒤 다른 프로그램 로그인 유지. 발견(기존 상태): `/robots.txt`·`/ai.txt`가 프록시에 걸려 로그인 화면으로 넘어감 — 같은 뼈대 앱 공통, Master에 보고.
- 2026-11-20 주인님 결정: 아이폰 HEIC 실물 「사진 → PDF」 확인은 「아이폰 없어 다음에 필요시 테스트」로 **보류**(v1.05 운영 코드 그대로, 시험 대기 아님).
- 2026-11-20 (미배포 대기) 라벨 미리보기 확대·축소 — 미리보기 위 「− / 맞춤 / +」(맞춤·150%·200%·300%, 화면 폭 맞춤 배율 기준, 실제 크기 3배 상한). 확대하면 미리보기 상자가 높이 75vh 안에서 스크롤. 계산은 `src/lib/label/zoom.ts`(시험 `tests/zoom.test.mjs` 4개). 인쇄는 별도 `label-print-root`라 영향 없음, 칸 누르기(시작 칸)도 그대로. 실화면 확인은 다음 배포 뒤.
- 2026-11-20 (미배포 대기) 미리보기 확대 A2(맥미니 msg_5c0092bfa543) — 배율이 1보다 작은 확대 단계(좁은 화면의 150%·200%)에서 transform 이 자리를 줄이지 않아 스크롤 범위에 원본 종이 크기(794×1123px)가 남던 것을, 배율 크기 틀에 overflow hidden 으로 막음. 인쇄 루트·칸 누르기 그대로. 시험 37/37(구조 1·폭 계산 1 추가).
- 2026-11-20 (미배포 대기) 끌어서 순서 바꾸기 `f3afc2f92` + A2 `d385c07fd`(Master 로컬 수락) — 이름 바꾸기·사진→PDF·페이지 정리 세 목록을 고유 id로 옮김(`src/lib/reorder.ts` `moveById`·`newIds`, 화살표 버튼 유지, 화면 순서 = ZIP 번호·PDF 순서). 작성자 시험 47/47·Mac 독립 델타 4/4(msg_4ccb64219ec8). 실제 브라우저 끌기·React 미리보기 주소 수명은 미검증, 배포 뒤 확인.
