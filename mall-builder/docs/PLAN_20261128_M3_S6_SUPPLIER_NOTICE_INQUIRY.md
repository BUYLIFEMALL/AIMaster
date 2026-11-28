# M3-S6 공급사 알림·공지·리셀러 문의 — 개발 플랜 (2026-11-28, 착수 전 Master 검수용)

담당: CLaude-b2bbackend `CC-B2B-BACK-MAC-01`(맥미니) · 마스터 플랜 §4 M3-S6 「알림(문자·알림톡 코어 재사용)·공급사 공지·리셀러 문의 게시판」 · 선행 S4(0115 소스·격리 검수 완료) · S5(0116, 차단 판정 재사용)
상태: **플랜만. SQL·코드 쓰기 0.** 번호 0117 예약 제안(프론트 몫 0080~0089와 겹치지 않음, 2026-11-28 마지막 번호 0116).

## 1. 무엇을 만드나
1. **공급사 공지**: 공급사가 쓰고 **그 몰의 활동 중 리셀러만** 읽는다(비로그인 손님·다른 공급사 비공개). 고정 1~3개, 제목 100자·본문 5,000자(몰 공지 0017과 같은 한도).
2. **리셀러 → 공급사 문의**: 리셀러가 그 공급사 상품(또는 공급사 전체)에 대해 묻고, 공급사가 답한다. 운영사는 읽기와 숨김만. 0116에서 **그 공급사가 차단한 리셀러는 새 문의를 못 쓴다**(이미 쓴 글은 남음). 공급사에게는 **리셀러 코드만** 보인다(S5와 같은 기준 — 이름·연락처·계좌 비노출).
3. **알림(문자)**: 기존 주문 알림 대기열을 다시 쓴다(새 발송 경로 0).

| 알림 종류(새) | 받는 사람 | 계기 |
|---|---|---|
| `supplier_sale_request` | 공급사 | S4 판매 요청 들어옴 |
| `reseller_sale_decided` | 리셀러 | S4 승인·거절 |
| `supplier_new_inquiry` | 공급사 | 리셀러 문의 |
| `reseller_inquiry_answered` | 리셀러 | 공급사 답변 |

## 2. 다시 쓰는 것 (새로 만들지 않음)
| 기존 | 위치 | 쓰는 방식 |
|---|---|---|
| 알림 대기열 `mall_builder_notifications` + 분당 실행·`sendClaimed`·결과 불확실 재발송 금지 | 0025, `src/lib/notify.ts`, `src/lib/solapi.ts` | 같은 표에 줄만 넣음. **몰 운영사 본인 솔라피 키**(기존 그대로, 운영자 공용 키 0) |
| 알림 종류 켜기 `mall_builder_store_notify_settings.kinds` | 0025 | 허용 목록에 새 4종 추가(기본 꺼짐 — 운영사가 켜야 나감) |
| 공급사 판정 `mall_builder_private.my_supplier(store, p_write)` | 0116 | 공지·답변 쓰기 = 활동 중만, 보기 = 활동·일시 중지 |
| 차단 판정 `mall_builder_supplier_reseller_notes.blocked` | 0116 | 문의 쓰기 막음 |
| 리셀러 판정 `my_active_reseller` | 0052·0074 | 공지 읽기·문의 쓰기 |
| 공지 검사 `validateNotice` | `src/lib/notices.ts` | 같은 한도 |
- **알림톡은 이번에 넣지 않는다**: 몰 코드에 알림톡 코어가 없다(2026-11-28 확인 — 솔라피 문자뿐). 넣으려면 카카오 채널·템플릿 심사가 필요해 별도 결정.

## 3. DB 0117 (추가·함수 교체만, drop 0, 기존 자료 변경 0)
| 항목 | 내용 |
|---|---|
| 표 `mall_builder_supplier_notices` | store·supplier·title·body·is_pinned·created/updated. **전부 회수 → authenticated SELECT만**(0106·0115 방식). RLS 읽기: 그 공급사 본인, 그 몰 활동 중 리셀러, `staff_can(products)` |
| 표 `mall_builder_supplier_inquiries` | store·supplier·reseller·product(선택)·title 100·body 2,000·answer 3,000·answered_at/by·is_hidden. 같은 권한 방식. RLS 읽기: 쓴 리셀러 본인, 그 공급사, `staff_can(products)` |
| 칸 추가 `mall_builder_notifications.ref_id uuid`(null 허용) + 부분 고유 색인 `(kind, ref_id) where ref_id is not null` | 주문이 없는 알림도 **같은 일 한 번만**(기존 `(order_id, kind)` 색인과 같은 뜻). 기존 줄은 null이라 영향 0 |
| 제약 교체 `store_notify_settings.kinds` | 기존 5종 + 새 4종 |
| 함수(SECURITY DEFINER, `search_path=''`) | 공지 저장·삭제, 문의 쓰기, 답변, 운영사 숨김, 알림 넣기(private) |
| 교체 | 0115 `reseller_sale_request`·`reseller_sale_decide` 끝에 알림 넣기 한 줄씩(0116 교체본 원문 + 1줄) |

### 알림 받는 번호
- 공급사: `mall_builder_suppliers.phone`(0053, 공급사가 「내 정보」에서 고침). 비었거나 핸드폰 형식이 아니면 넣지 않음(기존 `checkMobile` 기준).
- 리셀러: **리셀러 표에는 번호 칸이 없다(0052 확인)**. 그 몰 회원 정보(`mall_builder_store_customers`)의 핸드폰을 쓸지 — **확인 필요**(§7-2). 확인 전에는 리셀러 알림 2종을 넣지 않고 화면 「새 소식」(C3 기존)으로만 보인다.

## 4. 화면 (DB 승인 뒤, 경로 합의 필요)
- 공급사 `supplier/`: 「공지」 목록·쓰기, 「리셀러 문의」 목록·답변(답 없는 것 먼저).
- 리셀러 `reseller/`: 메뉴 「공급사 공지」, 상품 상세·공급사 목록의 「문의하기」, 「내 문의」.
- 운영사 `admin/`: 문의 읽기·숨김(설정 「알림」에 새 4종 켜기 칸).
- S4·S5 화면 경로 합의(`msg_36250dbe8810`)와 **한 묶음으로 합의**하는 것을 제안.

## 5. 검수 (0115·0116과 같은 엄격 방식)
- 시나리오 `scripts/scenario-0117-supplier-notice-inquiry.sql`(빈 시험 DB, `psql -v ON_ERROR_STOP=1`, 종료 0 = PASS): 막힘 검사(기대 오류 문구 지정, 성공하면 실패), 행 수 단정은 NULL 안전 형태, 새 표 ACL 단정(DELETE 포함).
- 묶음 안: 공지(리셀러 보임·손님·다른 몰·다른 공급사 0줄, 일시 중지 공급사 쓰기 막힘) · 문의(차단 리셀러 막힘, 다른 리셀러 글 0줄, 공급사는 코드만) · 알림(꺼져 있으면 0줄, 켜면 1줄, 같은 일 두 번 = 1줄, 번호 없음 = 0줄, 기존 주문 알림 그대로) · S4 교체(요청·결정 결과 0116과 같음 + 알림 1줄).
- 맥미니는 정적 대조만, 실행은 GT1(`aww-pg-test`, Codex-Test).

## 6. 비용·배포
- 개발·시험 비용 없음. 운영 문자 요금은 **몰 운영사 본인 솔라피 계정**(기존 주문 알림과 같음, 기본 꺼짐).
- Lab·운영 적용은 0115·0116 다음 순번(Master 순번), 빌드는 별도 승인·모아서.

## 7. Master께 여쭐 것
1. 착수 승인과 번호 0117 예약.
2. 리셀러 알림 번호를 몰 회원 핸드폰에서 가져와도 되는지(아니면 리셀러 알림은 화면만).
3. 알림톡 제외(문자만) 동의.
4. 화면 경로를 S4·S5·C6와 한 묶음으로 합의할지.
