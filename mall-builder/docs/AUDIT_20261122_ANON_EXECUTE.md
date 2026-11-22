# 감사 — 비로그인(anon) 실행 가능 쇼핑몰 함수 (2026-11-22, 정적 분석 · 문서만)

- 담당: [역할: mall-builder] Claude(B2BBackend) `CC-B2B-BACK-01`, Sub 세션 `claude-sub-20261119-b2bbackend` · 착수 통보 `msg_e68702f2fa1e`
- 근거 항목: [IMPROVEMENTS.md](IMPROVEMENTS.md) 「2026-11-12 운영 보안 점검(advisors) 뒤 개선 후보」 — 「anon이 부를 수 있는 쇼핑몰 함수 125개, 비로그인이 써야 하는 것만 남기고 revoke」.
- 방법: 저장소 마이그레이션 0001~0109를 읽는 [scripts/audit-anon-execute.mjs](../scripts/audit-anon-execute.mjs)(DB 접속 0). 실제 권한은 DB 조회로 최종 확인해야 한다(아래 4절).
- 하지 않은 것: DB 조회·revoke·마이그레이션·배포 0. 백엔드 번호 0100~0109를 다 써서 실제 revoke 마이그레이션은 **새 번호 범위 예약 뒤**.

## 1. 요약
```
파일 109개, public 함수(트리거 제외) 231개
A1-login-raise: 49
A2-gated: 47
B1-token-or-guest: 13
B2-public-or-review: 18
C-invoker: 7
D-closed: 97
anon 실행 가능 합계: 134
A 중 손님 화면(shop)에서 부름: 10, 앱 호출 없음: 7
```
- 판정 규칙: 함수 실행 권한은 Postgres 기본으로 `PUBLIC`에 있고 anon은 그것을 물려받는다(Supabase는 public 스키마 함수에 anon 실행도 기본으로 준다). 그래서 **`public`과 `anon` 둘 다에서 거둔 경우만** anon 실행 불가로 본다. `drop function`은 권한 기록을 지운다.
- 정적 합계 134는 advisors 125와 다르다 — 옛 인자 판(같은 이름 다른 서명)도 세고, 이미 지워진 함수·DB에서 직접 바꾼 권한은 반영 못 하기 때문. 4절 조회로 맞춘다.

| 분류 | 뜻 | 권고 |
|---|---|---|
| A1 login-raise | 비로그인이면 곧바로 예외(`auth.uid()` null → raise) | **거두기 후보**(동작 변화 없음 — 이미 예외) |
| A2 gated | 직원·대표·본인 소유 검사로 비로그인이면 실패(예외 또는 빈 값) | **거두기 후보, 하나씩 확인**: 빈 값·0을 돌려주는 함수는 비로그인 화면이 부르면 오류로 바뀐다 |
| B1 token-or-guest | 예약 실행 토큰·비회원 주문 토큰으로 부름(비로그인 호출이 설계) | **남김** |
| B2 public-or-review | 공개 조회(가게 앞·공개 페이지·재입고 등) 또는 검토 필요 | **남김**, 표의 각 항목 용도 확인 |
| C invoker | 정의자 함수 아님(RLS가 지킴) | 남김(낮은 위험) |
| D closed | 이미 anon 실행 불가 | — |

## 2. 주의가 필요한 후보
- A 중 손님 화면(`(shop)`·`guest`·`l`·`reseller`·`doc`)에서 부르는 10개는 **로그인한 손님** 동작(주문·견적·사업자 신청·카드 확인·세금계산서·회원 코드)이라 거둬도 비로그인 흐름에는 영향이 없을 것으로 보이나, 각 화면이 비로그인 상태에서 미리 부르지 않는지 확인한다.
- `mall_builder_restock_request`(A2): 개선 목록은 재입고 신청을 「비로그인이 써야 하는 것」으로 적었다 — **거두지 말고 본문 확인 필요**.
- 「호출 없음」 A 함수 7개는 앱이 쓰지 않는 옛 판일 수 있다 — 거두기 전에 DB에 남아 있는지 4절로 확인.
- `+anon`(명시적으로 anon에게 준 함수)은 의도된 공개 — 분류와 관계없이 남김 검토.

## 3. 전체 표(D 제외)
| 분류 | 함수(서명) | 마지막 정의 | 앱 호출 구역 | 거둠(public/anon) |
|---|---|---|---|---|
| A1-login-raise | `mall_builder_answer_quote(uuid,jsonb,date,text)` | 0013 | admin | -/- |
| A1-login-raise | `mall_builder_apply_business(uuid,text,text,text,text)` | 0010 | shop | -/- |
| A1-login-raise | `mall_builder_auto_progress_save(uuid,integer,integer)` | 0032 | admin | -/- |
| A1-login-raise | `mall_builder_cancel_order_items(uuid,jsonb,text)` | 0038 | other | -/- |
| A1-login-raise | `mall_builder_card_cancel_items(uuid,jsonb,text)` | 0029 | other | -/- |
| A1-login-raise | `mall_builder_card_cancel_order(uuid,text,text)` | 0029 | other | -/- |
| A1-login-raise | `mall_builder_card_confirm(uuid,text,bigint)` | 0029 | shop | -/- |
| A1-login-raise | `mall_builder_card_recheck(uuid)` | 0029 | other | -/- |
| A1-login-raise | `mall_builder_change_order_status(uuid,text,text,text,text)` | 0021 | admin·other | -/- |
| A1-login-raise | `mall_builder_coupon_download(uuid)` | 0038 | other | -/- |
| A1-login-raise | `mall_builder_coupon_issue(uuid,text,uuid,uuid[])` | 0038 | other | -/- |
| A1-login-raise | `mall_builder_coupon_redeem(uuid,text)` | 0038 | other | -/- |
| A1-login-raise | `mall_builder_credit_entry(uuid,text,bigint,text)` | 0014 | admin | -/- |
| A1-login-raise | `mall_builder_design_publish(uuid,text[])` | 0081 | other | -/- |
| A1-login-raise | `mall_builder_design_record(uuid)` | 0081 | other | -/- |
| A1-login-raise | `mall_builder_design_restore(uuid,uuid)` | 0081 | other | -/- |
| A1-login-raise | `mall_builder_design_save_draft(uuid,text,jsonb)` | 0081 | other | -/- |
| A1-login-raise | `mall_builder_email_save(uuid,text,text,text[],text)` | 0026 | admin | -/- |
| A1-login-raise | `mall_builder_group_buy_cancel_all(uuid)` | 0041 | admin | -/- |
| A1-login-raise | `mall_builder_group_buy_close(uuid)` | 0041 | admin | -/- |
| A1-login-raise | `mall_builder_inquiry_edit(uuid,text,text,boolean)` | 0033 | other | -/- |
| A1-login-raise | `mall_builder_inquiry_remove(uuid)` | 0033 | other | -/- |
| A1-login-raise | `mall_builder_inquiry_write(uuid,text,uuid,uuid,text,text,boolean)` | 0033 | other | -/- |
| A1-login-raise | `mall_builder_mark_tax_invoice_issued(uuid,text)` | 0015 | other | -/- |
| A1-login-raise | `mall_builder_member_review(uuid,boolean,text)` | 0040 | admin | -/- |
| A1-login-raise | `mall_builder_member_use_code(uuid,text)` | 0040 | shop | -/- |
| A1-login-raise | `mall_builder_notify_save(uuid,text,text,text[],text,text)` | 0025 | admin | -/- |
| A1-login-raise | `mall_builder_order_from_quote(uuid,uuid,text,text,bigint,text)` | 0019 | shop | -/- |
| A1-login-raise | `mall_builder_order_from_quote(uuid,uuid,text,text,bigint)` | 0013 | shop | -/- |
| A1-login-raise | `mall_builder_payment_save(uuid,text,boolean,text)` | 0029 | admin | -/- |
| A1-login-raise | `mall_builder_place_order_v2(uuid,uuid,text,text,bigint,text,uuid,bigint)` | 0041 | shop | -/- |
| A1-login-raise | `mall_builder_place_order(uuid,uuid,text,text,bigint)` | 0012 | 호출 없음 | -/- |
| A1-login-raise | `mall_builder_points_adjust(uuid,bigint,text)` | 0038 | other | -/- |
| A1-login-raise | `mall_builder_publish_page(uuid)` | 0016 | other | -/- |
| A1-login-raise | `mall_builder_recurring_create(uuid,uuid,text,integer,integer,integer,date,text,uuid,text,text)` | 0050 | other | -/- |
| A1-login-raise | `mall_builder_request_quote(uuid,text)` | 0013 | shop | -/- |
| A1-login-raise | `mall_builder_request_tax_invoice(uuid,text)` | 0015 | other·shop | -/- |
| A1-login-raise | `mall_builder_review_business(uuid,boolean,text)` | 0010 | admin | -/- |
| A1-login-raise | `mall_builder_review_remove(uuid)` | 0033 | other | -/- |
| A1-login-raise | `mall_builder_review_write(uuid,integer,text)` | 0033 | other | -/- |
| A1-login-raise | `mall_builder_save_page_draft(uuid,jsonb)` | 0016 | other | -/- |
| A1-login-raise | `mall_builder_scheduler_save(uuid,integer,text)` | 0024 | admin | -/- |
| A1-login-raise | `mall_builder_send_quote(uuid,uuid,jsonb,date,text)` | 0020 | admin | -/- |
| A1-login-raise | `mall_builder_set_credit_limit(uuid,bigint)` | 0014 | admin | -/- |
| A1-login-raise | `mall_builder_staff_accept(text)` | 0043 | other | -/- |
| A1-login-raise | `mall_builder_tax_invoice_amend(uuid)` | 0039 | 호출 없음 | -/- |
| A1-login-raise | `mall_builder_tax_invoice_issue(uuid)` | 0039 | 호출 없음 | -/- |
| A1-login-raise | `mall_builder_tax_invoice_recheck(uuid)` | 0039 | 호출 없음 | -/- |
| A1-login-raise | `mall_builder_tax_settings_save(uuid,text,text,text,text)` | 0039 | admin | -/- |
| A2-gated | `mall_builder_ai_key_enc(uuid)` | 0049 | other | -/- |
| A2-gated | `mall_builder_ai_quote_log(uuid,jsonb)` | 0047 | other | -/- |
| A2-gated | `mall_builder_ai_settings_save(uuid,text,integer,text,text,boolean)` | 0047 | 호출 없음 | -/- |
| A2-gated | `mall_builder_ai_status(uuid)` | 0059 | admin·other | -/- |
| A2-gated | `mall_builder_closed_ok(uuid)` | 0040 | 호출 없음 | -/- |
| A2-gated | `mall_builder_closed_save(uuid,boolean,boolean,boolean,text,boolean)` | 0040 | admin | -/- |
| A2-gated | `mall_builder_closed_status(uuid)` | 0040 | admin | -/- |
| A2-gated | `mall_builder_copy_store_setup(uuid,uuid,text[])` | 0051 | other | -/- |
| A2-gated | `mall_builder_customer_set_reseller(uuid,uuid)` | 0052 | other | -/- |
| A2-gated | `mall_builder_email_credentials(uuid)` | 0026 | admin | -/- |
| A2-gated | `mall_builder_email_log_test(uuid,text,text,text,boolean,text)` | 0026 | admin | -/- |
| A2-gated | `mall_builder_inquiry_answer(uuid,text,boolean)` | 0033 | other | -/- |
| A2-gated | `mall_builder_is_store_owner(uuid)` | 0043 | supplier | -/- |
| A2-gated | `mall_builder_is_store_staff(uuid)` | 0043 | admin·other | P/- +anon |
| A2-gated | `mall_builder_my_staff(uuid)` | 0043 | admin·other | -/- |
| A2-gated | `mall_builder_notify_credentials(uuid)` | 0025 | admin | -/- |
| A2-gated | `mall_builder_notify_log_test(uuid,text,text,boolean,text)` | 0025 | admin | -/- |
| A2-gated | `mall_builder_payment_secret_status(uuid)` | 0028 | admin | -/- |
| A2-gated | `mall_builder_points_balance(uuid)` | 0038 | other | -/- |
| A2-gated | `mall_builder_price_rules_for(uuid,uuid[],uuid)` | 0057 | other | -/- +anon |
| A2-gated | `mall_builder_product_inquiries(uuid,integer)` | 0033 | other | -/- |
| A2-gated | `mall_builder_product_reviews(uuid,integer)` | 0033 | other | -/- |
| A2-gated | `mall_builder_recurring_change(uuid,text,jsonb)` | 0050 | other | -/- |
| A2-gated | `mall_builder_recurring_pause_all(uuid,boolean)` | 0050 | other | -/- |
| A2-gated | `mall_builder_reject_quote(uuid)` | 0013 | shop | -/- |
| A2-gated | `mall_builder_reseller_decide_payout(uuid,text,text)` | 0075 | other | -/- |
| A2-gated | `mall_builder_reseller_my_summary(uuid)` | 0075 | other | -/- |
| A2-gated | `mall_builder_reseller_request_payout(uuid,bigint,text,text,text)` | 0075 | other | -/- |
| A2-gated | `mall_builder_reseller_set(uuid,uuid,text,numeric,boolean)` | 0052 | other | -/- |
| A2-gated | `mall_builder_restock_cancel(uuid)` | 0036 | other | -/- |
| A2-gated | `mall_builder_restock_notify_save(uuid,boolean,boolean)` | 0036 | admin | -/- |
| A2-gated | `mall_builder_restock_request(uuid,uuid,uuid,text,boolean)` | 0036 | shop | -/- |
| A2-gated | `mall_builder_review_moderate(uuid,text,boolean)` | 0033 | other | -/- |
| A2-gated | `mall_builder_scheduler_api_key(uuid)` | 0024 | admin | -/- |
| A2-gated | `mall_builder_scheduler_link(uuid,bigint,boolean,text)` | 0024 | admin | -/- |
| A2-gated | `mall_builder_shop_viewer(uuid)` | 0018 | 호출 없음 | -/- |
| A2-gated | `mall_builder_staff_can(uuid,text)` | 0043 | admin·other | -/- |
| A2-gated | `mall_builder_staff_invite(uuid,text,jsonb)` | 0043 | admin | -/- |
| A2-gated | `mall_builder_staff_list(uuid)` | 0043 | admin | -/- |
| A2-gated | `mall_builder_staff_log_view(uuid,text,text)` | 0043 | admin·other | -/- |
| A2-gated | `mall_builder_staff_revoke_invite(uuid)` | 0043 | admin | -/- |
| A2-gated | `mall_builder_staff_update(uuid,uuid,jsonb,boolean)` | 0043 | admin | -/- |
| A2-gated | `mall_builder_stats(uuid,timestamptz,timestamptz)` | 0035 | other | -/- |
| A2-gated | `mall_builder_store_files(uuid)` | 0022 | admin | -/- |
| A2-gated | `mall_builder_tax_invoice_preview(uuid)` | 0039 | admin | -/- |
| A2-gated | `mall_builder_tax_key_status(uuid)` | 0039 | admin | -/- |
| A2-gated | `mall_builder_tax_key_test(uuid)` | 0039 | admin | -/- |
| B1-token-or-guest | `mall_builder_auto_progress(text)` | 0109 | cron | -/- |
| B1-token-or-guest | `mall_builder_benefits_run(text)` | 0038 | cron | -/- |
| B1-token-or-guest | `mall_builder_email_claim(text,integer)` | 0026 | cron | -/- |
| B1-token-or-guest | `mall_builder_expire_deposits(text)` | 0028 | cron | -/- |
| B1-token-or-guest | `mall_builder_group_buy_run(text)` | 0041 | cron | -/- |
| B1-token-or-guest | `mall_builder_guest_change_status(uuid,uuid,text,text)` | 0035 | shop | -/- |
| B1-token-or-guest | `mall_builder_guest_lookup(uuid,text,text)` | 0035 | shop | -/- |
| B1-token-or-guest | `mall_builder_guest_order(uuid,uuid,text)` | 0035 | shop | -/- |
| B1-token-or-guest | `mall_builder_notify_claim(text,integer)` | 0026 | cron | -/- |
| B1-token-or-guest | `mall_builder_notify_report(text,jsonb)` | 0025 | cron | -/- |
| B1-token-or-guest | `mall_builder_place_guest_order(uuid,jsonb,jsonb,jsonb,text,text,bigint)` | 0035 | shop | -/- |
| B1-token-or-guest | `mall_builder_recurring_run(text)` | 0050 | cron | P/- +anon |
| B1-token-or-guest | `mall_builder_restock_cleanup(text)` | 0036 | cron | -/- |
| B2-public-or-review | `mall_builder_design_is_resale(uuid)` | 0081 | 호출 없음 | -/- |
| B2-public-or-review | `mall_builder_design_published(uuid)` | 0080 | other | -/- |
| B2-public-or-review | `mall_builder_group_buy_info(uuid)` | 0041 | admin·shop | -/- |
| B2-public-or-review | `mall_builder_is_reserved_slug(text)` | 0092 | 호출 없음 | -/- |
| B2-public-or-review | `mall_builder_lookup_codes(uuid,text[])` | 0046 | other | -/- |
| B2-public-or-review | `mall_builder_place_order(uuid,uuid,text,text,bigint,text)` | 0038 | 호출 없음 | -/- |
| B2-public-or-review | `mall_builder_price_open(uuid,text)` | 0018 | 호출 없음 | -/- |
| B2-public-or-review | `mall_builder_product_visible(uuid)` | 0054 | 호출 없음 | -/- |
| B2-public-or-review | `mall_builder_published_page(uuid)` | 0016 | other | -/- |
| B2-public-or-review | `mall_builder_resale_sources()` | 0061 | other | -/- +anon |
| B2-public-or-review | `mall_builder_reseller_link_open(text,text)` | 0078 | shop | P/- +anon |
| B2-public-or-review | `mall_builder_restock_available(uuid,uuid)` | 0036 | 호출 없음 | -/- |
| B2-public-or-review | `mall_builder_restock_fire_whole(uuid)` | 0036 | 호출 없음 | -/- |
| B2-public-or-review | `mall_builder_restock_fire(uuid,uuid)` | 0036 | 호출 없음 | -/- |
| B2-public-or-review | `mall_builder_shop_products(uuid,uuid[],text,integer)` | 0018 | other·shop | -/- |
| B2-public-or-review | `mall_builder_slug_by_domain(text)` | 0093 | 호출 없음 | P/- +anon |
| B2-public-or-review | `mall_builder_store_closed(uuid)` | 0040 | 호출 없음 | -/- |
| B2-public-or-review | `mall_builder_store_recent_reviews(uuid,integer,integer)` | 0048 | other | -/- |
| C-invoker | `mall_builder_default_grades(uuid)` | 0010 | 호출 없음 | -/- |
| C-invoker | `mall_builder_digits(text)` | 0025 | 호출 없음 | -/- |
| C-invoker | `mall_builder_guest_hash(text)` | 0035 | 호출 없음 | -/- |
| C-invoker | `mall_builder_mask_name(text)` | 0033 | 호출 없음 | -/- |
| C-invoker | `mall_builder_region(text)` | 0008 | 호출 없음 | -/- |
| C-invoker | `mall_builder_status_label(text)` | 0009 | 호출 없음 | -/- |
| C-invoker | `mall_builder_transition_allowed(text,text,text)` | 0009 | 호출 없음 | -/- |

## 4. 다음 단계(승인 필요)
1. **DB 실제 권한 조회(읽기만, Lab 먼저)** — 정적 분석과 대조:
```sql
select p.oid::regprocedure as fn, p.prosecdef
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname like 'mall_builder_%'
   and has_function_privilege('anon', p.oid, 'execute')
 order by 1;
```
2. 새 번호 범위 예약(Master) → A1 전부 + A2 중 확인된 것만 `revoke execute on function … from public, anon;`(authenticated에는 그대로 둠) 마이그레이션 초안 + 격리 시험(비로그인 호출 = 권한 오류, 로그인 호출 = 기존과 같음, B 함수 anon 호출 유지).
3. Lab 적용 → 손님·비회원 화면 실검수 → 운영(별도 승인).

비용: 없습니다.
