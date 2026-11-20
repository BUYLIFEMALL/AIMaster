# B2B몰 프런트 배포 후보 사전 대조

- 담당 CC-B2B-FRONT-01 · SubPC `codex-sub-20261119-mall-design` · 2026-11-19 KST
- Master 배정 `msg_46d9e2cb9bb4`. 비교 스냅샷 `aa42dd1a5`. 운영 v1.16 제품 기준 `1aea8ec0f`(버전 기록 `5c229f968`), Lab 제품 기준 `7609748ad`. 배포 상태는 인수 및 Master 기록 기준입니다.
- 검증은 Git의 커밋 경로와 파일 내용 해시를 읽어 수행했습니다. 후보 적용, 재시험, 서비스 접속은 수행하지 않았습니다.

## 후보와 경로

경로는 `mall-builder/` 기준입니다. 표의 커밋은 적용 순서입니다.

| 후보 | 커밋 | 제품 경로 | 시험 경로 |
| --- | --- | --- | --- |
| 머리글 카테고리 탭 올림 대비 | `77c50f27c` | `src/app/globals.css`, `src/lib/theme.ts` | `tests/dark-header.test.mjs`, `tests/theme.test.mjs` |
| 디자인 갤러리 44px 색상 단추 | `90248e5b1` | `src/app/s/[store]/admin/design/templates/template-gallery.tsx` | `tests/gallery-keyboard.test.mjs` |
| 상품 원래 가격 대비 | `86e5ad1bf` | `src/app/s/[store]/(shop)/product-card.tsx`, `src/app/s/[store]/(shop)/p/[id]/product-detail.tsx` | `tests/dark-header.test.mjs` |
| 홈 상품 탭 | `489c888e6` → `9f6b1c131` | `src/app/s/[store]/home-blocks.tsx` | `tests/home-tabs.test.mjs` |
| 휴대폰 빠른 메뉴 | `794c5fd01` → `1766fe92e` → `c8a134486` → `51d4b2207` | `src/app/s/[store]/(shop)/quick-bar.tsx`, `src/app/s/[store]/(shop)/shop-frame.tsx`, `src/app/s/[store]/admin/design/design-editor.tsx` | `tests/quick-bar-narrow.test.mjs` |

## 기준판별 선행 변경과 같은 파일

- **Lab `7609748ad` 기준** — 위 9개 커밋의 14개 경로에서 변경 직전 해시 불일치 0, 마지막 해시와 `aa42dd1a5` 불일치 0이었습니다. 갤러리 키보드 선행 `7c8ee3a81` → `e4ba29947`는 이미 포함돼 있습니다. `dark-header.test.mjs`는 `77c50f27c`와 `86e5ad1bf`가 차례로 바꾸므로 두 변경을 보존해야 합니다. 빠른 메뉴 최종안과 편집기 보완은 `shop-frame.tsx`를 공유합니다.
- **운영 `1aea8ec0f` 기준** — 같은 파일의 기존 Lab 검수 내용을 포함하려면 선행 순서 `e13f8785b` → `13049d0bd` → `59e7e7843` → `7c8ee3a81` → `e4ba29947` → `acb858a77` → `f7120d185` → `5b02c3399` → `7609748ad`가 필요합니다. 이어서 위 9개를 대조한 결과 18개 커밋의 19개 경로에서 변경 직전 해시 불일치 0, 마지막 해시 불일치 0이었습니다. 이 선행 집합은 소스 정합성 확인 결과이며 실제 반영 범위와 순서는 Master가 결정합니다.
- `e13f8785b`는 `home-blocks.tsx`의 전체 폭 넘침과 `tests/block-frame-full.test.mjs`를 포함합니다. 기존 0101 배포 준비 범위와 겹치는 경우 한 번만 포함합니다. `13049d0bd`는 갤러리 도식과 함께 `src/lib/builder/templates.ts`, `templates-extra-4.ts` 및 두 템플릿 시험을 바꿉니다. 운영 후보에서 갤러리 파일을 가져올 때 등록표와 신규 템플릿도 함께 확인합니다.
- 빠른 메뉴의 기존 렌더 연결 `(shop)/layout.tsx`는 양 기준판에 들어 있습니다. 기존 E5 시험 `tests/quick-bar.test.mjs`는 후보 경로에서 제외합니다. Lab 이후 고정 스냅샷까지 위 14개 경로의 Git 이력에는 표의 커밋 외 변경이 없었습니다. 대상 19개 경로의 작업 트리 상태에는 수정 표시가 없었습니다. Lab 전체 소스에는 백엔드 0101~0104 관련 앱 코드도 섞여 있으므로 프런트 범위를 선택할 때 이 표의 경로와 커밋 변경분을 기준으로 삼습니다.

## 별도 배포와 남은 검수

- **S70** `50d3e6162` → `ee35d6eb1`. 제품 경로는 `src/app/s/[store]/(shop)/order/` 아래 `actions.ts`, `cash-receipt-checkout.ts`, `order-form.tsx`, `page.tsx`입니다. 시험은 `tests/cash-receipt-checkout.test.mjs`입니다. 백엔드 `supabase/migrations/0105_cash_receipt_checkout.sql`과 같은 배포 묶음입니다. Master 작업표상 Mac 재검수 기존 6/6 및 별도 결제수단 3/3을 수락했고 Lab 실검증은 대기입니다.
- **휴대폰 빠른 메뉴** 고정 `51d4b2207`은 28/28 및 Master 수락 `4de6db0af`. 실제 편집기 화면 확인은 기존 맥미니 과제에 연결합니다.
- **홈 상품 탭** 고정 `9f6b1c131`은 Mac 독립 모의 4/4 수락. Lab 다크 실화면과 VoiceOver가 남았습니다. 기존 검수 근거는 `.ai/master-status.json`과 QUICKBAR 독립 결과 문서에 있습니다.
- 기존 요청 `6ef94bb2`는 `open`이며 휴대폰 실기기 터치·버튼 색과 가독성 확인을 기다립니다. `c640c509`도 `open`이며 운영 배포 뒤 첫 화면·머리글·버튼 색 확인에 해당합니다. 두 항목은 이전 세션에서 등록했습니다. 이번에는 읽기로 상태만 확인했습니다.

제품 수정·공용 스테이징·Lab 접속·서버·빌드·배포·푸시·요청함 변경 없음.

비용: 없습니다

## 11-20 태블릿 빠른 메뉴·모바일 하위 메뉴 배포 입력 대조

- 작업 `FRONT-RELEASE-SCOPE-READBACK` / A1 / P9 / 배정 1. 카테고리 이커머스 B2B몰, 역할 `CC-B2B-FRONT-01`, 기존 SubPC AIMaster 공유 작업공간. 담당 범위는 기존 프론트 소스 읽기와 이 결과 및 역할 문서. 선착수 보고 `msg_1c3101e82a56`, Master 범위 확인 `msg_04f9db56e24f`.
- 운영 v1.16의 기준은 기존 작업표의 `dpl_64nEf2KbmKTWspA6fx8RtVLSo5kj`와 `1aea8ec0f` 및 위 18개 커밋의 프론트 반영 기록이다. 해당 기준에서 아래 네 경로의 Git 블롭을 커밋별 부모와 순차 비교했다. 선행 해시 불일치 0, 최종 네 경로는 검사 시점의 공유 HEAD와 일치했다. 기존 운영 배포 기록을 입력으로 사용했으며, 실제 운영 배포 파일은 이 작업에서 다시 읽지 않았다.

| `mall-builder/` 기준 경로 | 기록상 v1.16 | 태블릿 단독 `4fb95eaba` | 모바일까지 `8fc618360` |
| --- | --- | --- | --- |
| `src/app/s/[store]/(shop)/quick-bar.tsx` | `a7a6039309` | `5e68eb9a15` | `5e68eb9a15` |
| `src/app/s/[store]/(shop)/shop-frame.tsx` | `33f153809b` | `6e1675a345` | `6350ebf770` |
| `src/app/s/[store]/(shop)/mobile-shop-menu.tsx` | 경로 없음 | 경로 없음 | `9ea63b3c78` |
| `tests/quick-bar-narrow.test.mjs` | `a2914636f0` | `af267a799a` | `de38376f65` |

- **태블릿 단독**은 기록상 v1.16 빠른 메뉴 `51d4b2207`의 세 경로를 대조한 뒤 `f79554d95 → 4fb95eaba`의 제품 2경로와 시험 1경로만 반영한다. 모바일 파일은 없다.
- **태블릿과 모바일을 함께 준비**할 때는 위 태블릿 순서 뒤 `4adbe7c47 → 8fc618360`의 변경을 지정 경로에만 반영한다. 태블릿 기준 위에는 헤더·신규 모바일 모듈·시험 3경로가 바뀌고, 운영 기록과 비교한 최종 차이는 제품 3경로와 시험 1경로다. 모바일에서 가져올 헤더와 신규 모듈을 함께 반영한다.
- `4fb95eaba..8fc618360` 전체 경로를 배포 입력으로 사용하면 관계없는 관리자 화면 5개, 상품 사진 메이커 라이브러리 4개·시험 3개가 함께 들어간다. 개별 커밋에서도 결과 문서·점유표가 섞여 있으므로 위 허용 경로만 사용한다. 주문서 S70·0105, 의존성·버전·DB 변경은 이 입력에 포함되지 않는다.
- Git 블롭과 경로, `git diff --check` 통과. 두 후보에 대한 기존 독립 검수는 재사용했다. 실제 후보 트리 조립, 운영 파일 재조회, 브라우저·실기기·빌드·배포는 미실행. 승인된 격리 URL을 확보하면 태블릿 상품 클릭·포커스와 모바일 실제 링크 이동·편집기 화면을 확인하는 단계다.
