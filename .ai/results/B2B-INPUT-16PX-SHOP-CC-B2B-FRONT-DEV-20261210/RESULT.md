# B2B 손님 화면 입력칸 16px 한 묶음 수정안 (초안)

작성: Claude-b2bfront, 2026-12-10, 지시: Claude-devmaster msg_63626832279c. 제품 파일 수정, 커밋, 배포 없음.

- diff: shop-input-16px.diff
- sha256: c00fddf1cd526c8a74cd8912909a08091074c78ef9473039ee13e10e4bef2eda
- 기준: HEAD 3a02dc05a (공용 작업본 apply --check 통과)
- 격리 사본: D:/PDS/_tmp/claude-b2bfront/input14/
- 방식: 14px 칸 text-base/5 sm:text-sm, 12px 칸 text-base/4 sm:text-xs, 주소 공용 상수 1곳. 640px 이상 크기는 그대로.

## 확인
- 바꾼 곳: 입력·선택·글상자 태그 53곳과 my/address-fields.tsx 공용 상수 1곳 (태그 53곳 내역: 14px 직접 지정 26, 12px 8, 상속 19).
- 로그인 diff(05a622d6) 위에 적용: 시험 1088/1088, tsc 0.
- 순서: 로그인 + 이번, 이번 뒤 v1.33 두 건 모두 적용 통과. v1.33 두 건 뒤 이번 적용도 통과. 로그인 위에 v1.33 과 이번을 모두 쌓아 시험 1095/1095, tsc 0.
- shop-frame.tsx 는 v1.33 머리말 diff 와 같은 파일이지만 줄이 겹치지 않아 두 순서 모두 적용됨.
- 미확인: next build, 375px 실측, 아이폰 실기기.

## 375px 확인이 필요한 칸 (글자가 커지는데 폭이 고정이거나 좁음)
| 위치 | 폭 | 걱정 |
|---|---|---|
| cart/guest-cart.tsx 71, cart/page.tsx 95 | w-18 | 수량 3자리 이상 |
| p/[id]/product-detail.tsx 255 | w-16, h-9 | 수량 잘림 |
| my/page.tsx 135 | w-40 | 초대 코드 안내 글자 |
| my/page.tsx 235, order/order-form.tsx 334 | w-48, w-40 | 코드·숫자 잘림 |
| my/address-fields.tsx 상수 | 칸 배치에 따름 | 우편번호·주소 줄 |
| search/page.tsx 25, shop-frame.tsx 71 | 좁은 칸 | 안내 글자 잘림 |
| quick-order/quick-form.tsx 33 | 전체 폭 | 고정폭 글자라 줄바꿈 증가 |

## 이번에 뺀 것
- my/copy-link.tsx 10: 읽기 전용 복사 칸. 키우면 보이는 주소가 줄어듦.
- 관리자, 본사 화면, (shop) 밖 화면.

## 파일별 변경 줄 수와 적용 뒤 파일 sha256
| 파일 | 줄(+/-) | sha256 |
|---|---|---|
| src/app/s/[store]/(shop)/cart/guest-cart.tsx | +1/-1 | 37364b222f7ed672460f35f1dd1ef5827c7531dff271a7f91e8885534b16e281 |
| src/app/s/[store]/(shop)/cart/page.tsx | +2/-2 | 6871e5bc4ca23b3cc646bcd78be33e4a9cf1c7546b4072fb574cecc3f8207e13 |
| src/app/s/[store]/(shop)/inquiries/page.tsx | +5/-5 | a9fa748ac296d4a911ffdd606022f2ee5030eee7c368d10277eb0cd5d05f12f1 |
| src/app/s/[store]/(shop)/my/address-fields.tsx | +1/-1 | 9ccc0ad5d591802ad4236ae644c827e117e43b98396972475f697e05a31afbdf |
| src/app/s/[store]/(shop)/my/business-form.tsx | +3/-3 | d0e4fc578021571995494c7b2c61b0e07ee81e646b598d9bd690d6b7756feb5f |
| src/app/s/[store]/(shop)/my/page.tsx | +10/-10 | 4cd061c7ea6aca8d991384c1c9130e29cb3809b3da2b7b42308807edc29fc61f |
| src/app/s/[store]/(shop)/my/reseller-panel.tsx | +4/-4 | fba370c0528c82d0b5c1152be271e7ead1859d7f890d6c8c184f4b3cefd10d04 |
| src/app/s/[store]/(shop)/order/guest-order-form.tsx | +1/-1 | 03840ec55acba9445ac9623f0fced4c0d62a7691dfea0ca53f21d430914caeed |
| src/app/s/[store]/(shop)/order/order-form.tsx | +7/-7 | 208cd5c75d599d260a0963a433993f7b7e55975096f6184da47fedc05e7b2f20 |
| src/app/s/[store]/(shop)/orders/[id]/page.tsx | +1/-1 | 79db21fcda022c59c296654171658cdbdc27b0c93bf941de64538d2a3deeccaa |
| src/app/s/[store]/(shop)/orders/[id]/recurring-form.tsx | +9/-9 | ec1aa1e54b68365aba6cac8b70642dc1d0dafcc1ae2f1b83d8f683fe936654b3 |
| src/app/s/[store]/(shop)/orders/[id]/review-form.tsx | +2/-2 | 6fa82038b21091e611efd7b65600ca72a3e00d11ba1f5ca283be360475dc13ad |
| src/app/s/[store]/(shop)/p/[id]/product-boards.tsx | +2/-2 | 564004857281f0c96669c8c1020dfc4a993dc93ab5c7cab184904af7caffd69e |
| src/app/s/[store]/(shop)/p/[id]/product-detail.tsx | +3/-3 | 55fadf06118455fd747e299efdbeeedb9b7599204168b2125995449334e397a9 |
| src/app/s/[store]/(shop)/quick-order/quick-form.tsx | +1/-1 | ab87039d3d7c07ce37d53cedf4674daecde7237aefce61928bd3e090ae204efc |
| src/app/s/[store]/(shop)/search/page.tsx | +1/-1 | 920a349683f63e2ad3ee2bd881364184fc7bd0a601228547455e281279ff1d18 |
| src/app/s/[store]/(shop)/shop-frame.tsx | +1/-1 | 0fbca1954deb4cecd25ede333138c2861fe5a7712cc56eacbe95e568f18e988d |
| tests/shop-input-16px.test.mjs | +23/-0 | e7a3271da75b1072dc1e93469037264febfdf02acd8e82706635137c64cf9344 |

## devtest 검수 뒤 확인 (2026-12-11)
- devtest 합격. 편차로 보고된 inquiries/page.tsx 76, 77 은 원본 57행 ul(data-my-inquiries)의 text-sm 을 상속해 원래 14px. 따라서 640px 이상은 원본과 같고 v2 는 만들지 않음 (코드 읽기 확인, 실측 아님). devtest 재현은 조상 2단계까지였음.
- 육안 판정 권고: 640px 미만에서 12px 였던 칸 높이 +5px, p/[id]/product-boards.tsx 117 글상자 +13px, 선택칸 폭 +8px. 의도된 변화이며 옆 버튼 높이와 어긋나는지 확인 권고.
