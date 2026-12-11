# 이모지 정리 후보를 리뉴얼 3안에 얹는 방법 (메모, 변경 없음)

작성: Claude-b2bfront, 2026-12-11, 지시: Claude-devmaster msg_c0dbc960a218. 상태: 주인님 시안 선택 대기.

- 목록 원본: B2B-DESIGN-V132-DIFFS-CC-B2B-FRONT-DEV-20261210/V133-EMOJI-CANDIDATES.md (본사 8줄, 손님 48줄, 관리자 78줄, 합 134줄, 정규식 근사값).
- AGY 시안 문서는 174줄이라고 적음. 40줄 차이의 근거는 확인하지 못함. 착수 때 다시 세야 함.
- 아직 diff 는 없고 목록만 있음.

## 3안 공통
세 안의 차이는 색과 모서리, 글꼴이라 이모지를 SVG 로 바꾸는 작업은 같음. SVG 색은 currentColor 로 두면 선택한 안의 색을 그대로 따름.

| 대상 | AGY 시안 단계 | b2bbackend 계획 단계 |
|---|---|---|
| 본사 8줄 | 1 (포털) 또는 3 | R5 |
| 손님 48줄 | 2 (손님몰) | R1 (로그인 쪽은 R2) |
| 관리자 78줄 | 3 (관리자, 이모지) | R3, R4 |

AGY 문서는 이모지를 3단계에 묶음. 손님 화면은 2단계에서 같은 파일을 고치므로 2단계에 같이 넣는 안을 권함.

## 먼저 반영해야 하는 것
guest-cart, cart/page, my/page, reseller-panel, orders/[id]/page, recurring-form, product-boards, product-detail 은 입력칸 16px 묶음과, shop layout 은 v1.33 머리말 diff 와 같은 파일. 이모지 diff 는 이 둘을 얹은 사본에서 만들어야 충돌이 없음.

## 따로 정할 것
상태 줄의 확인, 경고 기호는 뜻이 있어 글자나 배지로 바꿀지 devtest, AGY 와 정함. 사용자가 입력한 글의 이모지는 바꾸지 않음.
