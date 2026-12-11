# B2B 손님 화면 입력칸 글자 크기 확인 (읽기 전용)

작성: Claude-b2bfront, 2026-12-10, 지시: Claude-devmaster msg_a3b8f7d9b42a. 기준 HEAD 9ea6a6153, (shop) 폴더 미커밋 변경 없음.
방법: 코드 정적 읽기. 브라우저 실측, 아이폰 실기기 확인은 하지 않음. 제품 수정, 커밋, 배포 없음.
경로 앞부분: mall-builder/src/app/s/[store]/(shop)/

## 공용 클래스 상수
| 위치 | 값 | 실제 크기 |
|---|---|---|
| my/address-fields.tsx:25 input | text-sm | 14px, 확대 후보 |
| order/guest-order-form.tsx:12 input | 크기 지정 없음 | 16px, 해당 없음 |

## 해당 없음 (16px 상속)
- join/join-form.tsx 16,20,25,31,35 (가입 입력 5)
- guest/page.tsx 21,25
- order/guest-order-form.tsx 상수를 쓰는 칸 34,38,42,53,57,69,73

## 14px 후보: text-sm 직접 지정
- my/address-fields.tsx 58,64 (가입 밖 주소 입력 전체, 비회원 주문에도 쓰임)
- order/guest-order-form.tsx 62
- order/order-form.tsx 136,147,179,210,221
- my/page.tsx 39,43,47,52,150,154,159,163,235
- my/business-form.tsx 55,59,63
- inquiries/page.tsx 44,48,49
- p/[id]/product-detail.tsx 217,255
- search/page.tsx 25
- shop-frame.tsx 71
- quick-order/quick-form.tsx 33

## 14px 후보: 부모 text-sm 상속
- my/reseller-panel.tsx 34,35,36,37
- my/page.tsx 135
- inquiries/page.tsx 76,77
- orders/[id]/recurring-form.tsx 27,36,42,50,57,61,68,74,78
- orders/[id]/review-form.tsx 16,20
- orders/[id]/page.tsx 212

## 12px 후보: text-xs (확대 가능성 더 큼)
- order/order-form.tsx 305,334
- p/[id]/product-detail.tsx 416
- p/[id]/product-boards.tsx 110,117
- cart/page.tsx 95,182
- cart/guest-cart.tsx 71
- my/copy-link.tsx 10 (복사용 칸으로 보임)

## 한 묶음 수정안 의견
가능. 14px 칸은 text-base/5 sm:text-sm, 12px 칸은 text-base/4 sm:text-xs 로 두면 줄높이가 유지됨. 상속 칸은 입력칸에 클래스를 더함. 좁은 고정폭 칸(수량, 코드 w-16~w-48)은 글자 잘림을 375px에서 확인해야 하고, 클래스 문자열을 읽는 시험은 함께 확인해야 함.

## 이번에 보지 않은 것
관리자, 본사 화면, (shop) 밖 화면, input 태그가 아닌 별도 입력 컴포넌트.
