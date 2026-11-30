# 프런트 1번 모바일 머리글 · 2번 태블릿 빠른 메뉴 — 운영 v1.19 기준 격리 적용 대조 (2026-11-30, CC-B2B-FRONT-IT12-01)

- 배정: Master msg_5db12cfe73d4 「운영 실제 고정 manifest 96513c49 기준으로 1·2번만 격리 적용 가능한지 읽어 대조. import·토큰·공용 경로와 DB·관리자 선행 여부, S70·교환·E7·E11은 분리」.
- 격리 사본: `D:/PDS/_tmp/B2B-IT12-FRONT-MOBILE-QUICKBAR`(주인 IT12-b2bfront). 공용 제품 파일 변경·설치·빌드·배포·운영 접근은 0건이다.

## 1. 결론

**1·2번은 함께라면 운영 v1.19 위에 따로 얹을 수 있다. 1번만 따로는 안 된다.** 필요한 파일은 4개이고, DB·서버·관리자 쪽 선행 작업은 없다.

| 트리 | 지문 | 파일 |
|---|---|---|
| 기준(운영 v1.19) | `96513c49741103e6b89fe26a0f0405c1bf2e5d38` | 750. E12 격리본 1feb64ee에 M12 `actions.ts`(cc083e04)를 더해 다시 계산했고 운영 지문과 같다 |
| 후보 | `06d8da3ea8a2c0a200b99af651c63f80b11ca921` | 751(+1 새 파일) |
| 검수 사본 | `070ff8b82edbcbfecbda807731524453e5183077` | 752(후보 + 시험 2개) |

## 2. 최소 파일 4개(모두 HEAD 판 그대로)

| 파일 | 줄 | HEAD blob | 왜 필요한가 |
|---|---|---|---|
| `src/app/s/[store]/(shop)/mobile-shop-menu.tsx` | 새 파일 +87 | 9ea63b3c78c4 | 1번: 모바일 머리글의 사용자 하위 메뉴(`ShopMenuRow`). 운영에 없다 |
| `src/app/s/[store]/(shop)/shop-frame.tsx` | +41/−33 | 6350ebf77082 | 1번: 머리글이 `ShopMenuRow`와 **`QuickBarOpener`(2번 파일)**를 불러온다. 새 prop `quickBar`(기본 true) |
| `src/app/s/[store]/(shop)/quick-bar.tsx` | +148/−14 | 5e68eb9a15ee | 2번: 크기 바꿀 때 상태·포커스 유지, 767px 이하 머리글 단추(`QuickBarOpener`), 태블릿에서 상품 카드 안 가림 |
| `src/app/s/[store]/admin/design/design-editor.tsx` | +1/−1 | 613fd0ec35c3 | 편집기 미리보기에는 빠른 메뉴 패널이 없어서 `quickBar={false}`를 넘긴다(`51d4b2207`). 빼면 미리보기에 동작하지 않는 단추가 생긴다. **운영과 HEAD의 차이는 이 한 줄뿐**이다 |

- 패치: `front-4paths.patch`, sha256 `3d36e33b146161040547b38a392366a4e5be66d98d23e915e5fbf79723ded800`. 운영 트리에 `git -c core.autocrlf=false apply -p2`로 적용하면 후보와 똑같다. autocrlf가 켜져 있으면 CRLF로 바뀌어 지문이 달라진다.
- 들어가는 커밋(누적): `794c5fd01`·`1766fe92e`·`c8a134486`·`51d4b2207`·`f79554d95`·`4fb95eaba`(2번, 11-19), `4adbe7c47`·`8fc618360`(1번, 11-20). 플랜에 적힌 `59677aa21`도 이 줄기에 들어 있다.

## 3. 의존 대조

| 확인 | 결과 |
|---|---|
| import | `react`, `next/link`, `@/lib/recent-products`, `@/lib/builder/frame`, `@/lib/businessInfo`, 같은 폴더 `./quick-bar`·`./mobile-shop-menu`. 세 lib 파일은 **운영 = HEAD**다 |
| 호출하는 곳 | `(shop)/layout.tsx`는 운영 = HEAD다. `ShopHeader`를 `quickBar` 없이 부르므로 기본값 true가 맞다. `QuickBar` props(`slug, base, cartCount`)는 바뀌지 않았다. 편집기는 2절 한 줄로 맞춘다 |
| CSS 토큰 | 세 파일에 `var(--…)`가 없다. Tailwind 기본 클래스만 쓴다 |
| 서버·DB | `"use server"`, supabase, fetch, 환경변수, `/api/`가 없다. `quick-bar.tsx`·`mobile-shop-menu.tsx`는 `"use client"`이고, `shop-frame.tsx`는 서버·클라이언트 공용 표현 컴포넌트다 |
| 관리자 선행 | 없다. 설정·DB 값 추가 없이 기존 `header.menu`(MenuLink)를 그대로 읽는다 |

## 4. 시험(검수 사본, 설치 없음)

공유 폴더의 `mall-builder/node_modules`를 `NODE_PATH`로 읽기만 하고 Node v26.13.1로 돌렸다.

| 대상 | `quick-bar-narrow.test.mjs` + `quick-bar.test.mjs` | 로그 sha256 |
|---|---|---|
| 후보 | **16/16 통과** | `3e96f87e…05ce45` (`test-run.log`) |
| 기준(운영) | 8 통과 / **8 실패** — 시험이 이번 수정을 잡는다 | `0874d278…4c98` (`test-run-base.log`) |

## 5. 따로 남기는 것(이번 후보에 넣지 않음)

| 묶음 | 파일 | 까닭 |
|---|---|---|
| 대비·어두운 모드 | `src/lib/theme.ts`(`77c50f27c` 등), `src/app/globals.css` | `--mall-primary-btn`·`--mall-nav-hover` 같은 새 변수가 두 파일에 걸쳐 있다. 1·2번 동작과는 상관없다. 둘을 함께 따로 낸다 |
| S70 주문서 | `order/order-form.tsx`·`order/page.tsx`·`order/cash-receipt-checkout.ts`·`order/actions.ts` | DB 0105 반영 여부와 엮인다. 백엔드 순번과 함께 정한다 |
| 교환비 결제 | `orders/[id]/page.tsx`·`pay/pay-widget.tsx`·`exchange-pay/**` 3개 | 결제 경로라 백엔드·결제 검수와 함께 본다 |
| E11 5차 템플릿 | `template-gallery.tsx`·`templates.ts`·`templates-extra-5.ts` | 독립 묶음 |
| E7 | — | **바로잡음:** 미반영 목록(bd0d8a49c)에 「E7 배너(편집기)」로 적은 `design-editor.tsx`의 운영 차이는 E7이 아니라 2절의 `quickBar={false}` 한 줄이다. E7 편집기 변경은 이미 운영에 있다 |
| 기타 프런트 | `p/[id]/product-detail.tsx`·`product-card.tsx`(취소선 가격 색 `86e5ad1bf`), `home-blocks.tsx`(3번 홈 탭 `9f6b1c131`) | 1·2번과 독립이다. 필요하면 같은 방식으로 따로 대조한다 |

## 6. 다음(Master 결정)

1. 이 4파일 후보로 프런트만 먼저 낼지 정한다.
2. 낸다면 Codex-it12test가 검수 사본에서 독립 검수를 하고, 배포 뒤 운영 샘플몰 `https://aimaster-b2b.buylife.xyz`에서 비로그인으로 확인한다: 320·375·390·767px 가로 넘침과 하위 메뉴·상품 링크, 1379↔1380px 빠른 메뉴 상태와 포커스.
