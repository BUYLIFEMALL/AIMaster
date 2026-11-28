# 적립 설정(P4)·등급 표 직접 쓰기 회수(P1 3단계) — 방어 설계

작성: IT12-b2bbackend `CC-B2B-BACK-IT12-01`, 2026-11-28. 배정: Master `msg_1504bda22c05`(주인님 지시 후속). 근거 읽기: `msg_33577e1f68b4` 결과(수락).
상태: **설계만.** 마이그레이션 파일·번호 예약·SQL 실행·정책 변경 0. 실제 Lab·운영 DB 상태는 확인하지 않았다. 근거는 현재 master 소스(마이그레이션 0001~0118)뿐이다.
정정(2026-11-28, Master `msg_5e4a3a30129a`): 처음 판(0af9dbe59) 7절의 "points_adjust는 is_store_staff 기준"은 0038 원문만 보고 0043d 변환을 놓친 잘못이었다. 7절을 0038·0043d 대조 결과로 고치고, 2·3-A·4-A·6절의 앱 현황을 그 뒤 커밋에 맞췄다.

## 1. 목표
몰 직원의 묶음 권한(D22, `src/lib/staff.ts` PERM_GROUPS)과 DB 쓰기 기준을 맞춘다. 대상은 두 표다.
- `mall_builder_point_settings`(0037): 지금은 직원이기만 하면 쓸 수 있다. 목표는 `customers` 권한이 있을 때만 쓰게 하는 것이다.
- `mall_builder_customer_grades`(0010): 지금은 직원이기만 하면 직접 쓸 수 있다. 목표는 정의자 함수로만 쓰게 하는 것이다. 0118 3단계 계획의 마지막 단계다.

대표(owner, 본사 포함)와 `customers` 직원이 정상으로 하던 일은 모두 그대로 되어야 한다. 읽기는 바꾸지 않는다.

## 2. 현재 상태(근거)
| 항목 | 적립 설정 | 등급 표 |
|---|---|---|
| 읽기 정책 | `point_settings_read` using(true) | `customer_grades_read` 직원 또는 활성 몰 |
| 쓰기 정책 | insert·update = `is_store_staff`, delete 없음 | `customer_grades_write` for all = `is_store_staff` |
| 앱 직접 쓰기 | `benefit-actions.ts` savePointSettingsAction upsert 1곳 | 0곳(69b1a1fa8에서 0118 RPC로 바꿈) |
| 앱 서버 문지기 | `staffStore`(is_store_staff) 뒤 `requireCustomers` = `staff_can(몰,'customers')` 선검사(968cdf4b3, 미배포) | – |
| DB 안 쓰기 | 0곳 | 모두 정의자: grade_save(0057c)·grade_delete·customer_set_grade(0057)·grade_point_rates_save(0118)·몰 생성 트리거 stores_default_grades(0010)·copy_store_setup(0051) |
| 읽는 함수 | 정의자 5개(points_add·benefits_run·orders_benefits·place_order_v2 ×2), RLS 영향 없음 | 정의자 grade_resolve 등 |
| 같은 기준 선례 | 0045 customer_prices, 0052 resellers = `staff_can(store,'customers')` | 0057 등급 함수 = `staff_can(…,'customers')` |

본사(플랫폼 관리자) 전용 경로는 두 표 모두 0건이다. 본사도 해당 몰의 `store_staff` 행이 있을 때만 쓴다. 따라서 본사 권한은 "대표 권한 보존"으로 함께 보존된다.

## 3. 방어 설계

### 3-A. 적립 설정(P4) — 정책만 좁히기(추천)
1. **앱 먼저(완료: 968cdf4b3, Master `msg_585af7d13108` 수락, 미배포)**: savePointSettingsAction의 쓰기 앞에 `staff_can(몰,'customers')` 선검사를 넣었다. grade-actions의 products 선검사(0af9dbe59)와 같은 모양이다.
   - 권한이 없으면 포인트 설정과 등급 적립률 모두 쓰기 0, 한국어 안내.
   - 조회 실패는 "확인 못 함" 안내.
2. **DB**: `point_settings_insert`·`point_settings_update`의 검사를 `is_store_staff`에서 `staff_can(store_id,'customers')`로 바꾼다. 정책 이름은 그대로 두고 drop 뒤 다시 만든다.
   - read 정책, delete 없음, 표, check 제약은 그대로 둔다.
3. 순서: 앱 → DB 권장. 반대 순서여도 자료는 안전하다. 그 경우 권한 없는 직원은 영어 RLS 문구를 보게 된다.
4. RPC 대안(B)은 채택하지 않는다. 쓰는 경로가 하나이고 check 제약이 이미 있어서, 3단계 순서 의존을 감수할 이유가 없다.

### 3-B. 등급 표 직접 쓰기 회수(P1 3단계)
1. **선행 조건(모두 충족 전에는 착수 금지)**
   - 0118이 그 DB(Lab, 운영 각각)에 적용·검증돼 있어야 한다.
   - 69b1a1fa8 이후 앱이 그 DB를 쓰는 모든 배포에 올라가 있어야 한다. 옛 앱은 point_rate를 직접 update하므로, 남아 있으면 적립률 저장이 깨진다.
   - 위 내용을 배포 기록으로 확인해야 한다.
2. **DB**: `customer_grades_write`(for all, is_store_staff)를 없앤다. 읽기 정책은 그대로 둔다.
   - 그러면 인증 사용자의 직접 insert·update·delete는 RLS로 모두 막힌다.
   - 정의자 함수 6개는 영향을 받지 않는다.
3. **보수적 대안**: 회수 대신 `staff_can(store_id,'customers')`로 좁힐 수도 있다. 직접 쓰기 경로가 남으므로 0118의 검사(줄 수, 범위)를 우회할 수 있다. 회수를 추천한다.
4. **덧붙여 볼 점**: `public.mall_builder_default_grades(uuid)`는 정의자가 아니고(language sql, 0010:18), PUBLIC 실행이 가능하다.
   - 지금은 인증 사용자가 직접 부르면 쓰기 정책(is_store_staff)을 따른다. 회수 뒤에는 실패한다.
   - 정상 경로는 정의자 트리거 안에서만 부르므로 영향이 없다.
   - 실행 권한 정리는 별도로 판단한다.

## 4. 회귀·검수 조건(격리 qa_ DB, 0118 시나리오·check 스크립트 방식 재사용)

### 4-A. 적립 설정
- **통과해야 함**
  - 대표: 신규 upsert, 갱신, 같은 값 재저장.
  - 매니저·직원 `customers=true`: 신규 upsert, 갱신.
- **거부되어야 함**(오류 지정, 자료 불변)
  - 직원 `{}`, products만, orders만.
  - 내보낸 직원, 다른 몰 대표, 일반 회원, anon.
  - 이미 행이 있는 몰에서 권한 없는 직원의 upsert는 반드시 오류여야 한다. 조용한 0행 성공은 실패로 본다.
- **그대로여야 함**
  - anon 읽기 가능.
  - delete 정책 없음.
  - 다른 표의 정책과 함수 grant가 전후 동일(R1 방식).
  - 주문 적립 계산(place_order_v2)이 설정값을 그대로 반영.
  - 재적용 무변화.
- **앱**: `tests/benefit-point-rates.test.mjs`(968cdf4b3 기준 22, 권한 없음·비정상 답·조회 실패 때 쓰기 0 포함)·`tests/benefits.test.mjs` 회귀가 통과해야 한다.

### 4-B. 등급 표 회수
- **통과해야 함**(정의자 경로)
  - 대표·customers 직원의 grade_save 추가·수정, grade_delete, customer_set_grade, grade_point_rates_save.
  - 새 몰 생성 트리거가 기본 등급 2개를 만듦.
  - copy_store_setup의 등급 복사.
- **거부되어야 함**: 대표를 포함한 인증 사용자의 직접 insert·update(point_rate 포함)·delete가 모두 RLS로 막히고, 자료는 불변.
- **그대로여야 함**
  - 읽기 정책(직원, 활성 몰 공개).
  - 0118 시나리오 36항목. 단 E1·E1v(옛 직접 update가 동작)는 회수 뒤 거부로 기대값이 바뀐다. 시나리오 개정이 필요하다.
  - 다른 표의 정책과 grant가 전후 동일.
- **앱**: 등급 화면, 쿠폰 화면, 고객 상세 등급 변경을 실화면으로 확인한다(Lab).

## 5. 복귀(되돌리기) 조건
| 단계 | 되돌리기 | 자료 |
|---|---|---|
| 3-A DB | 두 정책을 `is_store_staff`로 다시 만든다 | 변경 0 |
| 3-A 앱 선검사 | 해당 커밋 revert | 변경 0 |
| 3-B DB | `customer_grades_write`를 원래 정의(for all, is_store_staff)로 다시 만든다 | 변경 0 |

- **되돌리기 판단 기준**
  - 대표나 customers 직원의 정상 저장이 하나라도 RLS로 거부된다.
  - 주문 적립 계산 값이 달라진다.
  - 몰 생성 또는 설정 복사가 실패한다.
- 3-B 뒤에 옛 앱이 발견되면 3-B만 되돌린다. 0118과 새 앱은 유지한다.

## 6. 이번 설계와 함께 낸 앱 후보(P2 — 0af9dbe59로 커밋, Master `msg_2cc56dde5d95` 수락, 미배포)
`src/lib/grade-actions.ts`의 saveCategoryRatesAction·saveMinMarginAction은 몰을 찾은 직후 `staff_can(몰,'products')`를 묻는다. 0057 정책과 같은 기준이다.
- 권한이 없으면 표를 읽지도 쓰지도 않고, 화면을 새로 고치지 않으며, 한국어 안내를 보낸다.
- 조회 실패는 "확인하지 못해 저장하지 않았습니다"로 안내한다.
- 화면 진입(`/grades`=customers), RLS, 등급 저장(customers RPC)은 그대로 둔다.
- 시험: `tests/grade-actions-validation.test.mjs` 25.

## 7. 쿠폰·포인트 직접 조정 현황(읽기 근거, 소스 기준 정적 판단)
운영 DB와 Lab DB에 0043이 실제로 적용됐는지는 **확인하지 않았다(미확인)**. 아래는 마이그레이션 소스만 보고 내린 판단이다.

**두 RPC의 정적 계약(0038 원문 → 0043d 변환)**
- 0038은 `mall_builder_points_adjust(p_customer_id, p_amount, p_note)`와 `mall_builder_coupon_issue(p_coupon_id, p_scope, p_grade_id, p_customer_ids)`를 정의자 함수로 만든다. 본문의 직원 확인은 `public.mall_builder_is_store_staff(…)`이다.
- 0043d(`0043_staff_accounts.sql` 203행~)는 `groups.customers` 목록에 이 두 함수를 넣는다. 그리고 함수 정의 안의 `public.mall_builder_is_store_staff(X)`를 모두 `public.mall_builder_staff_can(X, 'customers')`로 바꿔 다시 만든다. 바꿀 자리가 없거나 하나라도 남으면 예외를 내므로, 0043이 적용된 DB에서는 변환이 반드시 끝나 있다.
- 0044~0118에서 두 함수를 다시 정의한 곳은 없다.
- `staff_can`(0043:57)은 내보내지 않은 직원 행이 있고, 대표(owner)이거나 `perms`의 해당 키가 true일 때만 참이다.

**그 결과(0043 적용 DB 기준)**
| 대상 | DB 검사 | 대상 몰 | 앱 서버 확인 |
|---|---|---|---|
| `points_adjust` | `staff_can(유저의 store_id,'customers')`, 금액 1~10,000,000·사유 1~100자 | 유저(store_customers)가 속한 몰 | 0ed57654c에서 주소 몰 기준으로 추가(미배포) |
| `coupon_issue` | `staff_can(쿠폰의 store_id,'customers')`, 켜짐·기간·manual·대상 범위 | 쿠폰의 몰. 발급 대상은 같은 몰 유저로 좁힘 | 없음. DB가 '이 쿠폰을 발급할 권한이 없습니다.'로 거부 |
| 쿠폰 표 직접 쓰기(`mall_builder_coupons`) | 소스 기준 정책 insert·update = `is_store_staff`(0037:44~45, 0038~0118 변경 0), delete 없음 | 행의 store_id | 0ed57654c에서 create·toggle에 추가(미배포) |

- 소스 기준으로 실제로 남은 DB 쪽 차이는 **쿠폰 표 insert·update 정책뿐**이다. 이 정책이 그대로라면 customers 권한 없는 직원도 표에 직접 쓸 때 통과한다. 실제 DB의 정책 상태는 확인하지 않았다. 정책을 좁히는 일은 3-A와 같은 방식(앱 선검사 → 정책 교체)으로 별도 배정한다.

**앱 선검사(커밋 0ed57654c, B2B-IT12-COUPON-POINTS-APP-PREFLIGHT, Master `msg_45661ddec8c3`·`msg_202733f218c1` 승인, 맥미니 `msg_12b3144ef0db` 관련 모의 50/50·독립 2/2·타입 통과, 미배포)**
- `benefit-actions.ts`의 createCouponAction·toggleCouponAction·adjustPointsAction에 `staff_can(주소 몰,'customers')` 서버 선검사를 넣는다. 거부나 확인 실패 때는 쓰기 0이고, 실행하지 않았다는 한국어 안내를 보낸다.
- issueCouponAction은 DB가 이미 같은 기준이라 넣지 않는다. 시험: `tests/benefit-coupon-points-preflight.test.mjs` 21.

**기타**
- DB 문구(정정, Master `msg_878d5714acdd`): 0038·0052 원문의 '손님'은 0079 대상이다. 0079는 적용 시점 DB의 함수 정의에서 글자를 바꾼다. 따라서 남아 있다고 세지 않는다. 운영 DB에 0079가 적용됐는지는 확인하지 않았다(미확인). 앱 문구는 1e818c1f4에서 처리했다.
  - 0079가 바꾸지 않는 단어로 남은 곳은 1건이다. `0113_order_partial_cancel_idempotency.sql:286` `mall_builder_admin_cancel_order_items_v1`의 '주문 고객의 장부를 확인해 주세요.'이다. 앱(`src/lib/order-actions.ts:149`)은 이 오류를 일반 안내로만 바꾸므로 화면에는 나오지 않는다.
  - 이 문구를 바꾸려면 0114가 먼저 적용돼 있어야 한다. 0114가 이 함수 본문의 sha256을 고정해 확인하기 때문이다.
