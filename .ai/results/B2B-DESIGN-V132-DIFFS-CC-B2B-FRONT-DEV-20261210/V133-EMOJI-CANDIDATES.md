# v1.33 후보: 남은 이모지 목록 (목록만, 변경 없음)

작성: Claude-b2bfront · 2026-12-10 · 지시: Claude-devmaster(msg_e0bce6129086)
기준: v1.31 위에 v1.32 diff 9개(`RESULT.md`)를 모두 적용한 격리 사본의 `.tsx` 파일. 정규식으로 센 근사값이라 문자 모양(✅ ⚠ 등)과 장식·상태·본문 구분은 사람이 봐야 한다.
분류 기준 제안: 제목·메뉴 장식은 SVG로 바꿈 후보, 상태 줄의 ✅·⚠는 뜻이 있어 글자나 배지로 바꿀지 devtest·AGY와 정함, 사용자가 쓰는 입력 글자 예시(이모지 선택 기능 등)는 제외.
v1.32에서 바꾼 것(손님 머리말·카드 4곳, 관리자 제목 2곳)은 이미 빠져 있다.


### 플랫폼·본사 (8줄, 3파일)

| 번호 | 파일 | 줄 | 이모지 |
|---|---|---|---|
| 1 | `cash-receipt-panels.tsx` | 28, 63 | 🧾 |
| 2 | `hq/dev-docs/[[...tab]]/page.tsx` | 64 | 🗂 |
| 3 | `resale/page.tsx` | 37, 62, 63, 64, 65 | 🏪📝✅🛍💰 |

### 손님 (48줄, 15파일)

| 번호 | 파일 | 줄 | 이모지 |
|---|---|---|---|
| 1 | `s/[store]/(shop)/c/[category]/page.tsx` | 90 | 📌 |
| 2 | `s/[store]/(shop)/cart/guest-cart.tsx` | 40 | 🛒 |
| 3 | `s/[store]/(shop)/cart/page.tsx` | 63, 175 | 🛒📑 |
| 4 | `s/[store]/(shop)/design-edit-overlay.tsx` | 8, 53, 175, 184, 185, 207 | ✏ |
| 5 | `s/[store]/(shop)/layout.tsx` | 159, 206 | ⚡🔒 |
| 6 | `s/[store]/(shop)/my/page.tsx` | 121, 194, 228 | 🔁📒🤝 |
| 7 | `s/[store]/(shop)/my/recurring/page.tsx` | 20 | 🔁 |
| 8 | `s/[store]/(shop)/my/reseller-panel.tsx` | 1, 15 | 🤝 |
| 9 | `s/[store]/(shop)/orders/[id]/page.tsx` | 90, 92, 179 | 🧾🛒🚚 |
| 10 | `s/[store]/(shop)/orders/[id]/recurring-form.tsx` | 22, 81 | 🔁📅 |
| 11 | `s/[store]/(shop)/p/[id]/page.tsx` | 83, 130, 221, 266, 296, 342, 349, 384 | 💼🏠🎟✓🔍🚚📦🔄 |
| 12 | `s/[store]/(shop)/p/[id]/product-boards.tsx` | 23, 44, 76, 92, 107, 128, 158, 176 | ⭐📝💬✏🔒❓ |
| 13 | `s/[store]/(shop)/p/[id]/product-detail.tsx` | 184, 205, 294, 398, 408, 412 | 🏢💼🚚📊🔔✕ |
| 14 | `s/[store]/(shop)/p/[id]/product-notice.tsx` | 13 | 📋 |
| 15 | `s/[store]/(shop)/pwa-prompt.tsx` | 3, 57 | 📲 |

### 관리자 (78줄, 34파일)

| 번호 | 파일 | 줄 | 이모지 |
|---|---|---|---|
| 1 | `s/[store]/admin/admin-shell.tsx` | 15, 16, 207 | 💾☰ |
| 2 | `s/[store]/admin/customers/page.tsx` | 81 | ✉ |
| 3 | `s/[store]/admin/customers/[id]/page.tsx` | 70, 115, 166 | ✉📒🤝 |
| 4 | `s/[store]/admin/design/design-editor.tsx` | 322, 557 | 📌⚠ |
| 5 | `s/[store]/admin/design/history/page.tsx` | 30 | 🕘 |
| 6 | `s/[store]/admin/design/my-sections.tsx` | 120, 121, 127, 128 | 💾📥✕ |
| 7 | `s/[store]/admin/design/page.tsx` | 73, 74 | 🎨🕘 |
| 8 | `s/[store]/admin/design/templates/hq-recommended.tsx` | 24 | 🏢 |
| 9 | `s/[store]/admin/design/templates/page.tsx` | 39 | 🎨 |
| 10 | `s/[store]/admin/grades/page.tsx` | 44 | 🏷 |
| 11 | `s/[store]/admin/home/ai-home.tsx` | 27 | 🤖 |
| 12 | `s/[store]/admin/home/block-editor.tsx` | 320, 326, 349, 393, 495 | 🍎📐 |
| 13 | `s/[store]/admin/inquiries/ai-draft.tsx` | 28 | 🤖 |
| 14 | `s/[store]/admin/inquiries/page.tsx` | 33 | 🔒 |
| 15 | `s/[store]/admin/messages/page.tsx` | 79, 80, 81, 82 | ✅⚠ |
| 16 | `s/[store]/admin/orders/page.tsx` | 48, 56, 60 | 📋📦✅ |
| 17 | `s/[store]/admin/orders/tracking-form.tsx` | 14 | 📦 |
| 18 | `s/[store]/admin/orders/[id]/page.tsx` | 79, 105, 240, 288 | 🧾🤝🏭✉ |
| 19 | `s/[store]/admin/products/ai-fill.tsx` | 48 | 🤖 |
| 20 | `s/[store]/admin/products/banana-send.tsx` | 2, 119 | 🛍 |
| 21 | `s/[store]/admin/products/excel/page.tsx` | 34, 37 | 📄📦 |
| 22 | `s/[store]/admin/products/notice-fields.tsx` | 52, 80 | ✕ |
| 23 | `s/[store]/admin/products/page.tsx` | 63, 67, 71, 75, 93, 96, 123, 125, 202, 206, 211 | 📦🟢🟠⚪⚠📥🏠🏭🔔 |
| 24 | `s/[store]/admin/products/price-check/page.tsx` | 121 | 👍 |
| 25 | `s/[store]/admin/quotes/[id]/ai-suggest.tsx` | 26, 72, 79 | 🤖⚠💬 |
| 26 | `s/[store]/admin/recurring/page.tsx` | 35 | 🔁 |
| 27 | `s/[store]/admin/resale/page.tsx` | 64, 73, 180 | 🏪💰 |
| 28 | `s/[store]/admin/resellers/page.tsx` | 64, 123, 163 | 🤝📝 |
| 29 | `s/[store]/admin/settings/ai-form.tsx` | 41, 49 | 🤖⚠ |
| 30 | `s/[store]/admin/settings/cash-receipt-form.tsx` | 15 | 🧾 |
| 31 | `s/[store]/admin/settings/domain-form.tsx` | 23 | 🌐 |
| 32 | `s/[store]/admin/settings/logo-form.tsx` | 38 | 📲 |
| 33 | `s/[store]/admin/settings/policy-form.tsx` | 62 | 📜 |
| 34 | `s/[store]/admin/suppliers/page.tsx` | 67, 71, 83, 151 | 🏭💰📝🚚 |

### 몰 기타 (40줄, 13파일)

| 번호 | 파일 | 줄 | 이모지 |
|---|---|---|---|
| 1 | `s/[store]/doc/ledger/[customerId]/page.tsx` | 41 | 📊 |
| 2 | `s/[store]/doc/print-button.tsx` | 11 | 🖨 |
| 3 | `s/[store]/home-slots.tsx` | 131, 132, 182, 201, 205 | ★🛍📢📌 |
| 4 | `s/[store]/reseller/apply/page.tsx` | 29, 48 | 🤝 |
| 5 | `s/[store]/reseller/earnings/page.tsx` | 27 | 💰 |
| 6 | `s/[store]/reseller/menu/page.tsx` | 17, 27, 28 | ☰🏬👤 |
| 7 | `s/[store]/reseller/page.tsx` | 26, 37, 53, 59 | 👋🔔🔗💸 |
| 8 | `s/[store]/reseller/products/page.tsx` | 17, 21, 49, 50, 65, 82 | ★🛍☆ |
| 9 | `s/[store]/reseller/reseller-shell.tsx` | 12, 13, 14, 15, 16, 17, 46 | 🏠🛍🔗📈💰☰🤝 |
| 10 | `s/[store]/reseller/sales/page.tsx` | 35 | 📈 |
| 11 | `s/[store]/supplier/apply/page.tsx` | 22 | 🏭 |
| 12 | `s/[store]/supplier/info/page.tsx` | 42, 49, 53, 57 | 🚚📦💰 |
| 13 | `s/[store]/supplier/page.tsx` | 62, 63, 64, 80 | 🚚💰📦★ |
