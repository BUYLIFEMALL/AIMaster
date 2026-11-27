-- 0112 합성 검수. 승인된 전용 로컬 PostgreSQL 컨테이너에서만 실행한다.
\set ON_ERROR_STOP on
do $guard$
begin
  if current_database() !~ '^qa_b2b0112_[a-f0-9]{12}$' or session_user <> 'postgres' then
    raise exception '0112 test requires its disposable PostgreSQL database';
  end if;
end
$guard$;

\set owner '00000000-0000-4000-8000-000000000001'
\set staff '00000000-0000-4000-8000-000000000002'
\set limited '00000000-0000-4000-8000-000000000003'
\set removed '00000000-0000-4000-8000-000000000004'
\set buyer '00000000-0000-4000-8000-000000000005'
\set other_owner '00000000-0000-4000-8000-000000000006'
\set store '00000000-0000-4000-8000-000000000010'
\set other_store '00000000-0000-4000-8000-000000000011'
\set customer '00000000-0000-4000-8000-000000000020'
\set policy '00000000-0000-4000-8000-000000000030'
\set missing_policy '00000000-0000-4000-8000-000000000031'
\set coupon '00000000-0000-4000-8000-000000000040'
\set issue '00000000-0000-4000-8000-000000000041'
\set order '00000000-0000-4000-8000-000000000050'
\set card_order '00000000-0000-4000-8000-000000000051'
\set shipping_order '00000000-0000-4000-8000-000000000052'
\set item_a '00000000-0000-4000-8000-000000000060'
\set item_b '00000000-0000-4000-8000-000000000061'
\set unknown '00000000-0000-4000-8000-000000000099'

begin;
insert into auth.users (id, email) values
  (:'owner', 'owner@example.test'), (:'staff', 'staff@example.test'),
  (:'limited', 'limited@example.test'), (:'removed', 'removed@example.test'),
  (:'buyer', 'buyer@example.test'), (:'other_owner', 'second@example.test');
insert into public.profiles (id, email)
select id, email from auth.users where id in (:'owner', :'staff', :'limited', :'removed', :'buyer', :'other_owner')
on conflict do nothing;
insert into public.mall_builder_stores (id, name, owner_id, slug) values
  (:'store', 'QA 0112 first', :'owner', 'qa-snapshot-first'),
  (:'other_store', 'QA 0112 second', :'other_owner', 'qa-snapshot-second');
insert into public.mall_builder_store_staff (store_id, user_id, role, perms, removed_at) values
  (:'store', :'owner', 'owner', '{}', null),
  (:'other_store', :'other_owner', 'owner', '{}', null),
  (:'store', :'staff', 'staff', '{"orders":true}', null),
  (:'store', :'limited', 'staff', '{"products":true}', null),
  (:'store', :'removed', 'staff', '{"orders":true}', '2026-01-01T00:00:00Z')
on conflict (store_id, user_id) do update
set perms = excluded.perms, removed_at = excluded.removed_at;
insert into public.mall_builder_store_customers (id, store_id, user_id, name, phone)
values (:'customer', :'store', :'buyer', 'QA Recipient', '010-0000-0000');
insert into public.mall_builder_shipping_policies
  (id, store_id, name, type, base_fee, range_upto, range_extra_fee, bundle, jeju_fee, island_fee)
values (:'policy', :'store', 'QA range', 'range', 3000, 2, 2000, true, 1000, 1500);
insert into public.mall_builder_coupons (id,store_id,name,discount_type,value,issue_mode,min_order)
values (:'coupon', :'store', 'QA coupon', 'amount', 1000, 'manual', 28000);
insert into public.mall_builder_coupon_issues (id,store_id,coupon_id,customer_id,source)
values (:'issue', :'store', :'coupon', :'customer', 'manual');

insert into public.mall_builder_orders (
  id, store_id, seq, order_no, user_id, customer_id, status, receiver, depositor, bank, memo,
  subtotal, shipping_fee, total, is_credit, is_card, coupon_issue_id, coupon_discount, point_used, updated_at
) values
  (:'order', :'store', 1, 'QA-1', :'buyer', :'customer', 'paid',
   '{"region":"mainland","address":"QA_UNEXPOSED_ADDRESS","phone":"QA_UNEXPOSED_PHONE"}',
   'QA buyer', '{"account":"QA_UNEXPOSED_ACCOUNT"}', 'QA_UNEXPOSED_MEMO',
   35000, 3000, 36500, true, false, :'issue', 1000, 500, '2026-01-01T00:00:00Z'),
  (:'card_order', :'store', 2, 'QA-2', :'buyer', :'customer', 'paid',
   '{"region":"mainland"}', 'QA buyer', '{}', '', 10000, 0, 10000, false, true, null, 0, 0, '2026-01-01T00:00:00Z'),
  (:'shipping_order', :'store', 3, 'QA-3', :'buyer', :'customer', 'shipping',
   '{"region":"mainland"}', 'QA buyer', '{}', '', 10000, 0, 10000, false, false, null, 0, 0, '2026-01-01T00:00:00Z');

-- Reverse the insertion order. The result must sort the items by ID.
insert into public.mall_builder_order_items
  (id, order_id, name_snapshot, option_snapshot, unit_price, qty, line_total,
   cancelled_qty, shipping_policy_id, coupon_eligible)
values
  (:'item_b', :'order', 'QA beta', '', 5000, 1, 5000, 0, :'missing_policy', false),
  (:'item_a', :'order', 'QA alpha', 'blue', 10000, 3, 30000, 1, :'policy', true);
commit;

begin read only;
select case when exists (
    select 1 from pg_proc as p where p.oid = 'public.mall_builder_admin_partial_cancel_snapshot(uuid,uuid)'::regprocedure
      and p.provolatile = 's' and not p.prosecdef and p.proconfig = array['search_path=""']
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
      and not has_function_privilege('anon', p.oid, 'EXECUTE')
      and not has_function_privilege('service_role', p.oid, 'EXECUTE')
      and not exists (select from aclexplode(p.proacl) as a where a.grantee = 0)
  )
  then 'PASS A01 stable invoker, restrictive ACL and search path' else 'FAIL A01 stable invoker, restrictive ACL and search path' end;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true) as qa_actor \gset
select public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') as baseline_snapshot \gset
select case when (:'baseline_snapshot'::jsonb) ?& array['version','status','is_credit','used_benefits','items']
  and (:'baseline_snapshot'::jsonb) ->> 'status' = 'paid'
  and (:'baseline_snapshot'::jsonb) -> 'is_credit' = 'true'::jsonb
  and (:'baseline_snapshot'::jsonb) -> 'used_benefits' = 'true'::jsonb
  and ((:'baseline_snapshot'::jsonb) ->> 'version') ~ '^[0-9a-f]{64}$'
  and (select count(*) from jsonb_object_keys(:'baseline_snapshot'::jsonb)) = 5
  and (:'baseline_snapshot'::text) !~ 'QA_UNEXPOSED'
  then 'PASS A02 owner sees a minimal noncard snapshot' else 'FAIL A02 owner sees a minimal noncard snapshot' end;
select case when (:'baseline_snapshot'::jsonb) -> 'items' = jsonb_build_array(
    jsonb_build_object('id', :'item_a', 'name_snapshot','QA alpha','option_snapshot','blue',
      'qty',3,'cancelled_qty',1,'unit_price',10000),
    jsonb_build_object('id', :'item_b', 'name_snapshot','QA beta','option_snapshot','',
      'qty',1,'cancelled_qty',0,'unit_price',5000)
  ) and public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') = :'baseline_snapshot'::jsonb
  then 'PASS A03 ordered display items and quantities identify that version' else 'FAIL A03 ordered display items and quantities identify that version' end;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'staff', true) as qa_actor \gset
select case when public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') = :'baseline_snapshot'::jsonb
  then 'PASS A04 orders staff sees the identical snapshot' else 'FAIL A04 orders staff sees the identical snapshot' end;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'limited', true) as qa_actor \gset
select case when public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') is null
  then 'PASS A05 staff without orders permission is denied' else 'FAIL A05 staff without orders permission is denied' end;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'removed', true) as qa_actor \gset
select case when public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') is null
  then 'PASS A06 removed orders staff is denied' else 'FAIL A06 removed orders staff is denied' end;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'buyer', true) as qa_actor \gset
select case when public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') is null
  and exists (select from public.mall_builder_orders o where o.id = :'order')
  then 'PASS A07 buyer is denied despite order RLS visibility' else 'FAIL A07 buyer is denied despite order RLS visibility' end;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'other_owner', true) as qa_actor \gset
select case when public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') is null and public.mall_builder_admin_partial_cancel_snapshot(:'other_store', :'order') is null
  then 'PASS A08 other tenant owner and mismatched store are denied' else 'FAIL A08 other tenant owner and mismatched store are denied' end;
set local role authenticated;
select set_config('request.jwt.claim.sub', '', true) as qa_actor \gset
select case when public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') is null
  then 'PASS A09 missing JWT is denied' else 'FAIL A09 missing JWT is denied' end;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true) as qa_actor \gset
select case when public.mall_builder_admin_partial_cancel_snapshot(:'store', :'unknown') is null and public.mall_builder_admin_partial_cancel_snapshot(:'store', :'card_order') is null
  and public.mall_builder_admin_partial_cancel_snapshot(:'store', :'shipping_order') is null and public.mall_builder_admin_partial_cancel_snapshot(:'other_store', :'order') is null
  then 'PASS A10 missing orders and unsupported card or status are denied' else 'FAIL A10 missing orders and unsupported card or status are denied' end;
select case when current_setting('transaction_read_only') = 'on'
  and public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') = :'baseline_snapshot'::jsonb
  and pg_current_xact_id_if_assigned() is null
  then 'PASS A11 repeated snapshot performs no transactional writes' else 'FAIL A11 repeated snapshot performs no transactional writes' end;
rollback;
begin;
savepoint qty;
update public.mall_builder_order_items set cancelled_qty = 2 where id = :'item_a';
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true) as qa_actor \gset
select case when (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is distinct from ((:'baseline_snapshot'::jsonb) ->> 'version')
  and (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is not null
  and (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') -> 'items' -> 0 ->> 'cancelled_qty') = '2'
  and (select updated_at = '2026-01-01T00:00:00Z' from public.mall_builder_orders where id = :'order')
  then 'PASS V01 changed item quantity and rendered quantity share the new version' else 'FAIL V01 changed item quantity and rendered quantity share the new version' end;
reset role;
rollback to savepoint qty;
release savepoint qty;
savepoint range;
update public.mall_builder_shipping_policies set range_upto = 4 where id = :'policy';
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true) as qa_actor \gset
select case when (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is distinct from ((:'baseline_snapshot'::jsonb) ->> 'version')
  and (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is not null
  and (select updated_at = '2026-01-01T00:00:00Z' from public.mall_builder_orders where id = :'order')
  then 'PASS V02 range threshold changes the version without updating the order' else 'FAIL V02 range threshold changes the version without updating the order' end;
reset role;
rollback to savepoint range;
release savepoint range;
savepoint bundle;
update public.mall_builder_shipping_policies set bundle = false where id = :'policy';
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true) as qa_actor \gset
select case when (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is distinct from ((:'baseline_snapshot'::jsonb) ->> 'version')
  and (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is not null
  then 'PASS V03 shipping bundle changes the version' else 'FAIL V03 shipping bundle changes the version' end;
reset role;
rollback to savepoint bundle;
release savepoint bundle;
savepoint quantity_policy;
update public.mall_builder_shipping_policies set type = 'quantity', repeat_qty = 2 where id = :'policy';
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true) as qa_actor \gset
select (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') as quantity_version \gset
reset role;
update public.mall_builder_shipping_policies set repeat_qty = 3 where id = :'policy';
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true) as qa_actor \gset
select case when (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is distinct from ((:'baseline_snapshot'::jsonb) ->> 'version')
  and (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is not null
  and (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is distinct from :'quantity_version'
  then 'PASS V04 quantity-policy repeat count changes the version' else 'FAIL V04 quantity-policy repeat count changes the version' end;
reset role;
rollback to savepoint quantity_policy;
release savepoint quantity_policy;
savepoint coupon;
update public.mall_builder_coupons set min_order = 32000 where id = :'coupon';
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true) as qa_actor \gset
select case when (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is distinct from ((:'baseline_snapshot'::jsonb) ->> 'version')
  and (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is not null
  and (select updated_at = '2026-01-01T00:00:00Z' from public.mall_builder_orders where id = :'order')
  then 'PASS V05 coupon minimum changes the version without updating the order' else 'FAIL V05 coupon minimum changes the version without updating the order' end;
reset role;
rollback to savepoint coupon;
release savepoint coupon;
savepoint restore_policy;
insert into public.mall_builder_shipping_policies (id, store_id, name, type) values (:'missing_policy', :'store', 'QA restored', 'free');
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true) as qa_actor \gset
select case when (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is distinct from ((:'baseline_snapshot'::jsonb) ->> 'version')
  and (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is not null
  then 'PASS V06 missing shipping policy becoming available changes the version' else 'FAIL V06 missing shipping policy becoming available changes the version' end;
reset role;
rollback to savepoint restore_policy;
release savepoint restore_policy;
savepoint region;
update public.mall_builder_orders set receiver = '{"region":"jeju","address":"QA_UNEXPOSED_ADDRESS"}' where id = :'order';
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true) as qa_actor \gset
select case when (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is distinct from ((:'baseline_snapshot'::jsonb) ->> 'version')
  and (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') is not null
  and public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order')::text !~ 'QA_UNEXPOSED'
  then 'PASS V07 region changes the version while address is never returned' else 'FAIL V07 region changes the version while address is never returned' end;
reset role;
rollback to savepoint region;
release savepoint region;
savepoint non_input;
update public.mall_builder_orders
set receiver = '{"region":"mainland","address":"QA_UNEXPOSED_OTHER"}', memo = 'QA support note' where id = :'order';
update public.mall_builder_shipping_policies set name = 'QA renamed' where id = :'policy';
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true) as qa_actor \gset
select case when (public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') ->> 'version') = ((:'baseline_snapshot'::jsonb) ->> 'version')
  then 'PASS V08 irrelevant metadata leaves the version stable' else 'FAIL V08 irrelevant metadata leaves the version stable' end;
reset role;
rollback to savepoint non_input;
release savepoint non_input;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true) as qa_actor \gset
select case when public.mall_builder_admin_partial_cancel_snapshot(:'store', :'order') = :'baseline_snapshot'::jsonb
  then 'PASS V09 fixture rollbacks restore the exact snapshot' else 'FAIL V09 fixture rollbacks restore the exact snapshot' end;
rollback;
