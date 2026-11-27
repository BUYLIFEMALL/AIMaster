# M3-S4 리셀러 판매 승인제 — 개발 플랜 (2026-11-28)

담당: CLaude-b2bbackend `CC-B2B-BACK-MAC-01`(맥미니) · 마스터 플랜 §4 M3-S4 · 주인님 결정 §7-1 5번(2026-11-15 「추천대로」)

## 1. 무엇을 만드나
- 주인님 결정: **판매 승인제를 넣되 기본은 「바로 판매」**. 공급사가 상품마다 「승인 필요」를 켤 수 있다.
- 「승인 필요」 상품은 리셀러가 **판매 요청**을 보내고, 그 상품의 공급사(본사 상품이면 운영사)가 **승인/거절**한다.
- 승인 전에는 그 리셀러에게 **픽·짧은 링크 만들기를 막고, 리워드도 0**(분석 문서 「승인 전 링크·리워드 막기」).
- 리셀러마다 공급가가 달라지지 않는다(§7-1 6번) — 이 기능은 「팔 수 있나」만 정한다.

## 2. DB — 0115 `0115_reseller_sale_approval.sql` (추가·함수 교체만, drop 없음)
| 항목 | 내용 |
|---|---|
| 칸 | `mall_builder_products.reseller_approval boolean not null default false`(기존 `approval`=본사 상품 승인과 다른 칸) |
| 표 | `mall_builder_reseller_sale_requests` (store·product·reseller, status `pending/approved/rejected/revoked`, note·reply, decided_at/by), (reseller, product) 하나 |
| 읽기 규칙 | 리셀러 본인, 그 상품 공급사 본인, 운영사 `products` 권한 |
| 함수 | `mall_builder_product_reseller_approval_set`(공급사 본인 상품 / 운영사), `mall_builder_reseller_sale_request`(리셀러, 다시 요청 가능·거절 뒤 재요청), `mall_builder_reseller_sale_decide`(승인·거절·취소, 거절 사유 필수), `mall_builder_reseller_sale_access`(리셀러용 상품별 승인 필요·내 상태) |
| 판정 | `mall_builder_private.reseller_can_sell(reseller, product)` = 승인 필요 아님 또는 승인됨 |
| 교체 | `reward_make`(0076) — 판정 거짓 품목은 리워드 줄 안 만듦 · `pick_toggle`·`link_make`(0078) — 판정 거짓이면 막음(끄기는 항상 허용) |
- 이미 만든 링크·픽은 지우지 않는다(되돌리기 쉬움). 리워드는 품목별로 막혀 다른 품목 리워드는 그대로.
- 승인 필요를 끄면 모든 리셀러가 다시 바로 판매.

## 3. 화면(2단계, DB 시험 통과 뒤)
- 공급사 상품 폼: 「리셀러 판매 승인 필요」 켜기 · 공급사 「판매 요청」 목록(승인/거절).
- 리셀러 상품 고르기: 승인 필요 배지 · 「판매 요청」 단추 · 상태(대기/승인/거절 사유).
- 운영사 관리자: 본사 상품 켜기·요청 처리(같은 함수).
- 리셀러 화면은 프론트 경계 밖(백엔드 리셀러 판, M4) — `(shop)`·디자인 빌더는 건드리지 않는다.

## 4. 검수
- 시나리오 `scripts/scenario-0115-reseller-sale-approval.sql`(로컬 Docker 전용): 바로 판매 기본·켜기 권한(공급사 본인만/남의 상품 막힘)·요청→승인→픽/링크/리워드 생김·거절 사유·승인 전 리워드 0·다른 품목 리워드 유지·끄면 다시 판매.
- 맥미니에는 Postgres·Docker가 없어 격리 DB 실행은 Windows(aww-pg-test)에 요청. 맥미니는 SQL 작성·정적 대조·`node --test`·`tsc`.

## 5. 비용·배포
- 비용 없음(유료 API 0). 빌드·Lab/운영 DB 적용은 별도 승인·GT1 배정. 버전은 배포 때 한 번만 올림(미배포 대기).
