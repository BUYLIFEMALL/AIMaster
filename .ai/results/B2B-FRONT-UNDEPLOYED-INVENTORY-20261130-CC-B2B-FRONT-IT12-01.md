# B2B 운영 v1.19 미반영 목록 — 프런트 중심 (2026-11-30, CC-B2B-FRONT-IT12-01)

- 까닭: B2B 마스터 플랜(`mall-builder/docs/PLAN_20261114_B2B_MASTER.md`)의 프런트 1·2·4번은 「실제 몰 주소」를 기다렸다. 운영 샘플몰이 생겨 다시 확인해 보니, 해당 수정이 **운영 v1.19에 없었다.** 그래서 5번 「프런트 묶음 반영」을 정할 수 있도록 운영과 저장소의 차이를 셌다. 주인님 상시 지시(끝나면 담당 다음 일을 스스로 진행)에 따른 일이다.
- 방법: 운영 v1.19 앱 트리의 E12 기준 격리본(`D:/PDS/_tmp/B2B-IT12-E12-RELEASE-CANDIDATE/candidate`, 트리 1feb64ee)과 저장소 HEAD `e4f019d80`의 `mall-builder/src`를 파일 단위 blob으로 비교했다. 그 뒤 M12(`src/app/hq/templates/actions.ts`, 운영 96513c49에 포함, HEAD blob cc083e04)는 뺐다. `tests/`는 원래 배포 입력이 아니어서 세지 않았다. 읽기만 했고 설치·빌드·운영 접근은 0건이다.
- 한계: 커밋은 「그 파일을 마지막으로 바꾼 커밋」만 적었다. 그 전 커밋도 미반영일 수 있다. 프런트·백엔드 구분은 경로 기준이라 Master가 담당 기준으로 다시 나눌 수 있다.

## 1. 요약

| 구분 | 운영에 없는 src 파일 | 비고 |
|---|---|---|
| 프런트(손님 화면·디자인 편집기·템플릿·테마) | 20 (변경 14, 추가 6) | M12 1개 제외 |
| 백엔드·관리자(관리 화면·API·주문 처리 등) | 78 | 아래 3절 |

## 2. 프런트 — 플랜 항목과 연결

| 플랜 | 커밋 | 날짜 | 파일 | 상태 메모 |
|---|---|---|---|---|
| 기타 | `1c9123d68` | 11-17 | 변경 `src/app/s/[store]/(shop)/orders/[id]/page.tsx` | feat(mall-builder): B2B-20261117-09 exchange fee card pay UI (phase 2) |
| 기타 | `c8d9e1d31` | 11-17 | 변경 `src/app/s/[store]/(shop)/orders/[id]/pay/pay-widget.tsx` | fix(mall-builder): QA014 exchange fee pay - success/fail callbacks ver |
| 기타 | `c8d9e1d31` | 11-17 | 추가 `src/app/s/[store]/(shop)/orders/[id]/exchange-pay/[exchangeId]/fail/page.tsx` | fix(mall-builder): QA014 exchange fee pay - success/fail callbacks ver |
| 기타 | `c8d9e1d31` | 11-17 | 추가 `src/app/s/[store]/(shop)/orders/[id]/exchange-pay/[exchangeId]/page.tsx` | fix(mall-builder): QA014 exchange fee pay - success/fail callbacks ver |
| 기타 | `c8d9e1d31` | 11-17 | 추가 `src/app/s/[store]/(shop)/orders/[id]/exchange-pay/[exchangeId]/success/page.tsx` | fix(mall-builder): QA014 exchange fee pay - success/fail callbacks ver |
| 기타 | `77c50f27c` | 11-18 | 변경 `src/lib/theme.ts` | fix(mall-builder): header category tab hover text contrast - navHoverC |
| 2 태블릿 빠른 메뉴 | `4fb95eaba` | 11-19 | 변경 `src/app/s/[store]/(shop)/quick-bar.tsx` | fix(mall-builder): preserve quick bar state and focus on resize |
| 4 S70 주문서 | `50d3e6162` | 11-19 | 변경 `src/app/s/[store]/(shop)/order/order-form.tsx` | feat(mall-builder): S70 checkout cash receipt - order form choice (ban |
| 4 S70 주문서 | `50d3e6162` | 11-19 | 변경 `src/app/s/[store]/(shop)/order/page.tsx` | feat(mall-builder): S70 checkout cash receipt - order form choice (ban |
| 4 S70 주문서 | `50d3e6162` | 11-19 | 추가 `src/app/s/[store]/(shop)/order/cash-receipt-checkout.ts` | feat(mall-builder): S70 checkout cash receipt - order form choice (ban |
| 기타 | `86e5ad1bf` | 11-19 | 변경 `src/app/s/[store]/(shop)/p/[id]/product-detail.tsx` | fix(mall-builder): struck-through original price text-slate-400 -> tex |
| 기타 | `86e5ad1bf` | 11-19 | 변경 `src/app/s/[store]/(shop)/product-card.tsx` | fix(mall-builder): struck-through original price text-slate-400 -> tex |
| 3 홈 상품 탭 | `9f6b1c131` | 11-19 | 변경 `src/app/s/[store]/home-blocks.tsx` | fix(mall-builder): home product tabs P3 - one-to-one tab/panel ARIA (a |
| 4 S70 주문서 | `ee35d6eb1` | 11-19 | 변경 `src/app/s/[store]/(shop)/order/actions.ts` | fix(mall-builder): S70 P2 - 0105 checkout RPC call/response wrapped in |
| 1 모바일 머리글 | `4adbe7c47` | 11-20 | 변경 `src/app/s/[store]/(shop)/shop-frame.tsx` | feat(mall-builder): expose custom submenus in the mobile storefront he |
| 1 모바일 머리글 | `8fc618360` | 11-20 | 추가 `src/app/s/[store]/(shop)/mobile-shop-menu.tsx` | fix(mall-builder): close mobile submenu after same-tab navigation |
| E11 5차 템플릿 | `5affff592` | 11-28 | 변경 `src/app/s/[store]/admin/design/templates/template-gallery.tsx` | feat(mall-builder): D5+ batch 5 templates 145-150 (wholesale/B2B x6) � |
| E11 5차 템플릿 | `5affff592` | 11-28 | 변경 `src/lib/builder/templates.ts` | feat(mall-builder): D5+ batch 5 templates 145-150 (wholesale/B2B x6) � |
| E11 5차 템플릿 | `5affff592` | 11-28 | 추가 `src/lib/builder/templates-extra-5.ts` | feat(mall-builder): D5+ batch 5 templates 145-150 (wholesale/B2B x6) � |
| 2 빠른 메뉴(편집기 한 줄) | `51d4b2207` | 11-19 | 변경 `src/app/s/[store]/admin/design/design-editor.tsx` | 바로잡음: 운영 차이는 `quickBar={false}` 한 줄뿐이고 E7 편집기 변경은 이미 운영에 있다(마지막 커밋 edcdfd7c1은 이 차이와 무관) |

- 1번 모바일 머리글: 플랜에 적힌 `59677aa21`의 파일 `mobile-shop-menu.tsx`는 운영에 **아예 없다**(뒤 커밋 `8fc618360`이 마지막으로 바꿨다). 머리글 `shop-frame.tsx`도 운영과 다르다.
- 2번 태블릿 빠른 메뉴 `4fb95eaba`, 3번 홈 탭(`b9d20a1cc` 뒤 `9f6b1c131`), 4번 S70(`ee35d6eb1`·`50d3e6162`)도 운영 파일과 다르다. 플랜이 말한 「실제 몰 주소에서 확인」은 **배포 뒤에야** 운영 샘플몰 `https://aimaster-b2b.buylife.xyz`로 할 수 있다.
- S70은 0105(DB) 반영 여부와 함께 봐야 해서 프런트만 따로 내보내지 않는다.

## 3. 백엔드·관리자 — 커밋별(마지막 변경 기준)

| 파일 수 | 커밋 | 날짜 | 제목 |
|---|---|---|---|
| 3 | `0d3c7eb7b` | 11-16 | fix(mall-builder): messages UI - ad option disabled with reason for non-consenting single  |
| 4 | `5e750cdcf` | 11-16 | feat(mall-builder): M2-12a messaging - send sms/email, templates, new notify kinds (0101) |
| 1 | `1c9123d68` | 11-17 | feat(mall-builder): B2B-20261117-09 exchange fee card pay UI (phase 2) - new exchange-pay  |
| 1 | `51b2f3e91` | 11-17 | fix(mall-builder): 0101 message preview blocked by Supabase safeupdate - temp table delete |
| 3 | `c8d9e1d31` | 11-17 | fix(mall-builder): QA014 exchange fee pay - success/fail callbacks verify login, URL store |
| 1 | `77c50f27c` | 11-18 | fix(mall-builder): header category tab hover text contrast - navHoverColor gives --mall-na |
| 1 | `4c0652af8` | 11-19 | feat(mall-builder): maker M1 send to banana - admin product list sends picked own products |
| 1 | `516cff73f` | 11-19 | feat(mall-builder): M3 apply POST route handler candidate and sharp decoder candidate (no  |
| 1 | `7bf4efb2f` | 11-19 | fix(mall-builder): maker M2 - HTTP 409 with conflicting code/statusCode (object-duplicate  |
| 1 | `b6b3ee7f5` | 11-19 | feat(mall-builder): upgrade admin sidebar icons and KPI/toolbar UI on dashboard, products, |
| 1 | `f0eaf784c` | 11-19 | fix(mall-builder): M3 re-review P3 (Master msg_8aaff84db217) - validate server-config orig |
| 2 | `b658c10e4` | 11-19 | feat(mall-builder): maker M2 UI wiring (local) - banana results saved one by one as photo  |
| 1 | `08a029086` | 11-20 | fix(mall-builder): add aria-label, aria-current=page, and 0-count selection preservation t |
| 1 | `25dea575c` | 11-20 | fix(mall-builder): M3 R1 A2 trusted origins - distinguish intentionally unset vs invalid e |
| 1 | `7dc3e39b3` | 11-21 | fix(mall-builder): add form Enter submit, aria-labels, submitting guard, and 44px touch ta |
| 3 | `1c12f4341` | 11-21 | feat(mall-builder): M3 R3 apply route assembly (mock only) - expectedStoreId store-match b |
| 1 | `1f2ef6607` | 11-22 | feat(mall-builder): store settings unsaved-changes guard - mark edited sections, inline co |
| 1 | `942e57108` | 11-22 | fix(mall-builder): enforce 44px touch targets and compound aria-labels on admin shipping/c |
| 2 | `3d085230f` | 11-22 | feat(mall-builder): M3 R4-1 admin photo proposal reject (0108) and revert (0107) buttons - |
| 5 | `a86655e4d` | 11-22 | feat(mall-builder): M3 R4-2 supplier 'my photo proposals' list with own-proposal withdraw  |
| 1 | `01e1ef455` | 11-27 | fix(mall-builder): enforce 44px touch targets on admin inquiry product and order links [ro |
| 1 | `029f9ab9f` | 11-27 | fix(mall-builder): resolve 375px email overflow and enforce 44px touch targets on admin su |
| 1 | `1d35a2fa3` | 11-27 | fix(mall-builder): wrap unbroken staff emails on 375px and enforce 44px touch targets on g |
| 1 | `552376a9e` | 11-27 | fix(mall-builder): enforce 44px touch targets and op aria-label on admin products and mess |
| 1 | `80f57d5b1` | 11-27 | fix(mall-builder): enforce 44px touch targets and aria-labels on staff invite-form [role:  |
| 1 | `a18b43fa3` | 11-27 | fix(mall-builder): enforce 44px touch target on shared BananaSend button [role: design] |
| 1 | `df4961cfe` | 11-27 | fix(mall-builder): wrap admin product badge row to prevent 375px overflow on long supplier |
| 2 | `9f2d0ea69` | 11-27 | fix(mall-builder): add optional buttonClassName to DeleteButton and enforce 44x44px target |
| 2 | `fdcd45728` | 11-27 | feat(mall-builder): add store admin usage guide |
| 3 | `2d8fccdc0` | 11-27 | fix(mall-builder): enforce 44px touch targets and aria-labels on admin supplier child comp |
| 3 | `3d1e80327` | 11-27 | fix(mall-builder): enforce 44px touch targets on admin orders and customers controls [role |
| 4 | `a7140f998` | 11-27 | fix(mall-builder): enforce 44px touch targets on admin faq, notices, inquiries draft, and  |
| 1 | `05890d1cf` | 11-28 | chore(b2b): record v1.17 split production release |
| 1 | `a86f52684` | 11-28 | fix(mall-builder): grades page shows category rates and min margin editing only when staff |
| 3 | `ef8841072` | 11-28 | feat(mall-builder): non-card partial cancel idempotency 0113/0114 + admin UI integration ( |
| 17 | `22d0b366e` | 11-29 | fix(mall-builder): preserve unsaved settings and restore focus on cancel [role: b2bback] |

## 4. 다음 단계(제안)

1. Master: 이 목록으로 다음 배포 묶음의 범위를 정한다. 프런트만 먼저(1·2·3번·E11 5차) 낼지, 백엔드 DB 순번과 같이 낼지는 Master와 백엔드가 정한다.
2. 프런트 묶음이 정해지면 IT12-b2bfront가 E12 때처럼 운영 v1.19 기준 격리 후보(고정 트리·ZIP·패치)를 만든다. 독립 검수는 Codex-it12test가 맡는다.
3. 배포 뒤 Codex-it12test가 운영 샘플몰에서 1번(320·375·390·767px 가로 넘침·상품 링크)과 2번(1379↔1380px)을 비로그인으로 확인한다.
