-- 0113 합성 주문만 사용한다. 전용 로컬 검수 DB 외에는 실행하지 않는다.
\set ON_ERROR_STOP on
do $guard$
begin
  if current_database() !~ '^qa_b2b0113_[a-f0-9]{12}$' or session_user <> 'postgres' then
    raise exception '0113 test requires its disposable PostgreSQL database';
  end if;
end
$guard$;

begin;
create schema qa0113;
grant usage on schema qa0113 to authenticated;
create function qa0113.id(kind integer, n integer) returns uuid language sql immutable as $$
  select (lpad(kind::text, 2, '0') || '000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;
create function qa0113.check(label text, ok boolean) returns text language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'FAIL %', label; end if;
  return 'PASS ' || label;
end
$$;
create function qa0113.version(n integer) returns text language sql stable as $$
  select public.mall_builder_admin_partial_cancel_snapshot(qa0113.id(21, 1), qa0113.id(23, n)) ->> 'version'
$$;
create function qa0113.items(n integer, q integer) returns jsonb language sql immutable as $$
  select jsonb_build_array(jsonb_build_object('item_id', qa0113.id(24, n * 10 + 1), 'qty', q))
$$;
create function qa0113.cancel(n integer, req integer, ver text, q integer, note text default '')
returns jsonb language sql volatile as $$
  select public.mall_builder_admin_cancel_order_items_v1(qa0113.id(21, 1), qa0113.id(23, n),
                                                         qa0113.id(25, req), ver, qa0113.items(n, q), note)
$$;
create function qa0113.state(n integer) returns jsonb language sql stable as $$
  select jsonb_build_array(
    (select to_jsonb(o) from public.mall_builder_orders o where o.id = qa0113.id(23, n)),
    (select jsonb_agg(to_jsonb(i) order by i.id) from public.mall_builder_order_items i where i.order_id = qa0113.id(23, n)),
    (select jsonb_agg(to_jsonb(p) order by p.id) from public.mall_builder_products p),
    (select jsonb_agg(to_jsonb(v) order by v.id) from public.mall_builder_product_variants v),
    (select jsonb_agg(to_jsonb(s) order by s.supplier_id) from public.mall_builder_order_supplier_shipping s where s.order_id = qa0113.id(23, n)),
    (select jsonb_agg(to_jsonb(c) order by c.id) from public.mall_builder_credit_ledger c where c.order_id = qa0113.id(23, n)),
    (select jsonb_agg(to_jsonb(p) order by p.id) from public.mall_builder_point_ledger p where p.order_id = qa0113.id(23, n)),
    (select jsonb_agg(to_jsonb(e) order by e.id) from public.mall_builder_order_events e where e.order_id = qa0113.id(23, n)),
    (select jsonb_agg(to_jsonb(r) order by r.request_id) from mall_builder_private.partial_cancel_requests r where r.order_id = qa0113.id(23, n))
  )
$$;

insert into auth.users(id, email)
select qa0113.id(20, n), 'qa0113-' || n || '@example.test' from generate_series(1, 6) n;
insert into public.profiles(id, email)
select id, email from auth.users where email like 'qa0113-%@example.test' on conflict do nothing;
insert into public.mall_builder_stores(id, name, owner_id, slug) values
  (qa0113.id(21, 1), 'QA first', qa0113.id(20, 1), 'qa-0113-first'),
  (qa0113.id(21, 2), 'QA second', qa0113.id(20, 5), 'qa-0113-second');
insert into public.mall_builder_store_staff(store_id, user_id, role, perms, removed_at) values
  (qa0113.id(21, 1), qa0113.id(20, 1), 'owner', '{}', null),
  (qa0113.id(21, 1), qa0113.id(20, 2), 'staff', '{"orders":true}', null),
  (qa0113.id(21, 1), qa0113.id(20, 3), 'staff', '{"products":true}', null),
  (qa0113.id(21, 1), qa0113.id(20, 6), 'staff', '{"orders":true}', now()),
  (qa0113.id(21, 2), qa0113.id(20, 5), 'owner', '{}', null)
on conflict (store_id, user_id) do update set perms = excluded.perms, removed_at = excluded.removed_at;
insert into public.mall_builder_store_customers(id, store_id, user_id, name, phone)
values (qa0113.id(22, 1), qa0113.id(21, 1), qa0113.id(20, 4), 'QA buyer', '010-0000-0000');
insert into public.mall_builder_suppliers(id, store_id, name, email)
select qa0113.id(27, n), qa0113.id(21, case when n = 4 then 2 else 1 end),
       'QA Supplier ' || n, 'qa-supplier-' || n || '@example.test' from generate_series(1, 4) n;
insert into public.mall_builder_shipping_policies
  (id, store_id, name, type, base_fee, free_over, repeat_qty, range_upto, range_extra_fee, bundle, jeju_fee, island_fee, supplier_id)
values
  (qa0113.id(26, 1), qa0113.id(21, 1), 'QA range', 'range', 3000, null, null, 2, 2000, true, 1000, 1500, null),
  (qa0113.id(26, 2), qa0113.id(21, 1), 'QA supplier', 'conditional', 3000, 15000, null, null, 0, true, 500, 700, qa0113.id(27, 1)),
  (qa0113.id(26, 3), qa0113.id(21, 1), 'QA separate quantity', 'quantity', 2000, null, 2, null, 0, false, 0, 0, null);
insert into public.mall_builder_products(id, store_id, name, base_price, stock_mode, stock, shipping_policy_id)
values (qa0113.id(29, 1), qa0113.id(21, 1), 'QA stock', 10000, 'product', 20, qa0113.id(26, 1)),
       (qa0113.id(29, 2), qa0113.id(21, 1), 'QA stock 2', 10000, 'product', 20, qa0113.id(26, 3));
insert into public.mall_builder_product_variants(id, product_id, store_id, key, "values", stock)
values (qa0113.id(29, 3), qa0113.id(29, 1), qa0113.id(21, 1), 'QA variant', '[]', 20);
insert into public.mall_builder_coupons(id, store_id, name, discount_type, value, issue_mode, min_order)
values (qa0113.id(28, 1), qa0113.id(21, 1), 'QA coupon', 'amount', 4000, 'manual', 28000);
insert into public.mall_builder_coupon_issues(id, store_id, coupon_id, customer_id, source)
values (qa0113.id(28, 2), qa0113.id(21, 1), qa0113.id(28, 1), qa0113.id(22, 1), 'manual');
insert into public.mall_builder_orders
  (id, store_id, seq, order_no, user_id, customer_id, status, receiver, depositor, subtotal, shipping_fee, total,
   is_credit, is_card, coupon_issue_id, coupon_discount, point_used)
select qa0113.id(23, n), qa0113.id(21, 1), n, 'QA-' || n, qa0113.id(20, 4), qa0113.id(22, 1),
       case when n = 6 then 'shipping' when n = 7 then 'pending_payment' else 'paid' end,
       '{"region":"jeju","zip":"63200"}', 'QA buyer',
       case when n = 2 then 10000 when n = 3 then 25000 when n = 4 then 15000 when n = 8 then 50000 else 45000 end,
       case when n in (2, 4) then 0 when n in (3, 13, 14, 16, 19) then 1000 else 6500 end,
       case when n = 2 then 0 when n = 3 then 26000 when n = 4 then 15000 when n = 8 then 56500
            when n in (1, 12) then 47000 when n in (13, 14, 16, 19) then 46000 else 51500 end,
       n in (1, 15), n = 5, case when n in (1, 12) then qa0113.id(28, 2) end,
       case when n in (1, 12) then 4000 else 0 end, case when n = 2 then 10000 when n in (1, 12) then 500 else 0 end
  from generate_series(1, 19) n;
insert into public.mall_builder_order_items
  (id, order_id, product_id, variant_id, name_snapshot, option_snapshot, qty, unit_price, line_total, shipping_policy_id, coupon_eligible)
select qa0113.id(24, n * 10 + 1), qa0113.id(23, n), qa0113.id(29, 1),
       case when n = 2 then qa0113.id(29, 3) end, 'QA-A', '', q, 10000, q * 10000,
       qa0113.id(26, case when n in (3, 4, 13, 14, 16, 19) then 2 when n = 8 then 3 else 1 end), true
  from generate_series(1, 19) n
  cross join lateral (select case when n in (2, 4) then 1 when n = 3 then 2 else 4 end as q) as quantity
union all
select qa0113.id(24, n * 10 + 2), qa0113.id(23, n), case when n = 8 then qa0113.id(29, 2) end,
       null, 'QA-B', '', case when n = 8 then 2 else 1 end,
       case when n = 2 then 0 else 5000 end, case when n = 2 then 0 when n = 8 then 10000 else 5000 end,
       qa0113.id(26, case when n = 8 then 3 else 100 + n end), false
  from generate_series(1, 19) n;
insert into public.mall_builder_order_supplier_shipping(order_id, supplier_id, store_id, amount) values
  (qa0113.id(23, 3), qa0113.id(27, 1), qa0113.id(21, 1), 2500),
  (qa0113.id(23, 3), qa0113.id(27, 2), qa0113.id(21, 1), 700),
  (qa0113.id(23, 4), qa0113.id(27, 1), qa0113.id(21, 1), 3500),
  (qa0113.id(23, 16), qa0113.id(27, 1), qa0113.id(21, 1), 0);
commit;

select qa0113.check('A01 restricted RPC and private receipt', (
  select p.prosecdef and p.provolatile = 'v' and p.proconfig = array['search_path=""']
    and has_function_privilege('authenticated', p.oid, 'EXECUTE')
    and not has_function_privilege('anon', p.oid, 'EXECUTE')
    and not has_function_privilege('service_role', p.oid, 'EXECUTE')
    and not exists (select from aclexplode(p.proacl) a where a.grantee = 0)
    and not has_table_privilege('authenticated', 'mall_builder_private.partial_cancel_requests', 'SELECT,INSERT,UPDATE,DELETE')
    and not has_table_privilege('service_role', 'mall_builder_private.partial_cancel_requests', 'SELECT,INSERT,UPDATE,DELETE')
    and (select relrowsecurity from pg_class where oid = 'mall_builder_private.partial_cancel_requests'::regclass)
  from pg_proc p where p.oid = 'public.mall_builder_admin_cancel_order_items_v1(uuid,uuid,uuid,text,jsonb,text)'::regprocedure
));

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', qa0113.id(20, 1)::text, true) as actor \gset
select qa0113.version(1) as v1, qa0113.version(7) as v7, qa0113.version(8) as v8 \gset
select qa0113.check('A02 owner reads a valid 0112 token', length(:'v1') = 64);
select qa0113.check('A03 rejects card, disallowed state, wrong store and unknown order',
  (qa0113.cancel(5, 1, :'v1', 1) ->> 'code') = 'not_allowed'
  and (qa0113.cancel(6, 1, :'v1', 1) ->> 'code') = 'version_conflict'
  and (qa0113.cancel(999, 1, :'v1', 1) ->> 'code') = 'not_allowed'
  and (public.mall_builder_admin_cancel_order_items_v1(qa0113.id(21, 2), qa0113.id(23, 1),
       qa0113.id(25, 1), :'v1', qa0113.items(1, 1)) ->> 'code') = 'not_allowed');
select qa0113.check('A04 invalid UUID, version, note, JSON item and duplicate', not exists (
  select from (values
    (public.mall_builder_admin_cancel_order_items_v1(qa0113.id(21, 1), qa0113.id(23, 1),
      null, :'v1', qa0113.items(1, 1))),
    (qa0113.cancel(1, 1, 'bad', 1)),
    (qa0113.cancel(1, 1, :'v1', 1, repeat('x', 201))),
    (qa0113.cancel(1, 1, :'v1', 0)),
    (public.mall_builder_admin_cancel_order_items_v1(qa0113.id(21, 1), qa0113.id(23, 1),
      qa0113.id(25, 1), :'v1', qa0113.items(1, 1) || qa0113.items(1, 2)))
  ) a(response) where a.response ->> 'code' is distinct from 'invalid_request'));
select qa0113.check('A05 rejects unknown and excessive items',
  qa0113.cancel(1, 1, :'v1', 5) ->> 'code' = 'invalid_items'
  and public.mall_builder_admin_cancel_order_items_v1(qa0113.id(21, 1), qa0113.id(23, 1),
      qa0113.id(25, 1), :'v1', qa0113.items(2, 1)) ->> 'code' = 'invalid_items');
select qa0113.check('A06 whole order rejected as partial',
  public.mall_builder_admin_cancel_order_items_v1(qa0113.id(21, 1), qa0113.id(23, 1),
    qa0113.id(25, 1), :'v1', qa0113.items(1, 4) || jsonb_build_array(
      jsonb_build_object('item_id', qa0113.id(24, 12), 'qty', 1))) ->> 'code' = 'invalid_items');

select set_config('request.jwt.claim.sub', qa0113.id(20, 3)::text, true) as actor \gset
select qa0113.check('A07 product-only staff rejected', qa0113.cancel(1, 1, :'v1', 2) ->> 'code' = 'not_allowed');
select set_config('request.jwt.claim.sub', qa0113.id(20, 4)::text, true) as actor \gset
select qa0113.check('A08 customer rejected', qa0113.cancel(1, 1, :'v1', 2) ->> 'code' = 'not_allowed');
select set_config('request.jwt.claim.sub', qa0113.id(20, 5)::text, true) as actor \gset
select qa0113.check('A09 different mall owner cannot read receipt or change order',
  qa0113.cancel(1, 1, :'v1', 2) ->> 'code' = 'not_allowed'
  and public.mall_builder_admin_cancel_order_items_v1(qa0113.id(21, 2), qa0113.id(23, 1),
      qa0113.id(25, 1), :'v1', qa0113.items(1, 1)) ->> 'code' = 'not_allowed');
select set_config('request.jwt.claim.sub', qa0113.id(20, 6)::text, true) as actor \gset
select qa0113.check('A10 removed staff rejected', qa0113.cancel(1, 1, :'v1', 2) ->> 'code' = 'not_allowed');
select set_config('request.jwt.claim.sub', '', true) as actor \gset
select qa0113.check('A11 empty auth rejected', qa0113.cancel(1, 1, :'v1', 2) ->> 'code' = 'not_allowed');

select set_config('request.jwt.claim.sub', qa0113.id(20, 2)::text, true) as actor \gset
select qa0113.check('W01 orders-only staff snapshot matches owner', qa0113.version(1) = :'v1');
select qa0113.cancel(1, 1, :'v1', 2, ' bounded memo ') as first \gset
select qa0113.check('W02 range fee and coupon threshold with credit', :'first'::jsonb =
  '{"ok":true,"total":28500,"refund":18500,"point_refund":0}'::jsonb);
reset role;
select qa0113.state(1) as first_state \gset
select qa0113.check('W03 order, receipt, restock, credit and event each applied once',
  (select (o.subtotal, o.shipping_fee, o.coupon_discount, o.point_used) = (25000,4000,0,500)
     from public.mall_builder_orders o where o.id = qa0113.id(23, 1))
  and (select stock = 22 from public.mall_builder_products where id = qa0113.id(29, 1))
  and (select cancelled_qty = 2 from public.mall_builder_order_items where id = qa0113.id(24, 11))
  and (select count(*) = 1 and sum(amount) = -18500 and min(balance_after) = -18500
         from public.mall_builder_credit_ledger where order_id = qa0113.id(23, 1))
  and (select count(*) = 1 and bool_and(note like '% bounded memo')
         from public.mall_builder_order_events where order_id = qa0113.id(23, 1))
  and (select count(*) = 1 from mall_builder_private.partial_cancel_requests where order_id = qa0113.id(23, 1)));
set local role authenticated;
select qa0113.check('W04 identical normalized request returns the same stored response',
  qa0113.cancel(1, 1, :'v1', 2, 'bounded memo') = :'first'::jsonb);
select qa0113.check('W05 changed quantity, memo or version is a request conflict',
  qa0113.cancel(1, 1, :'v1', 1, 'bounded memo') ->> 'code' = 'request_conflict'
  and qa0113.cancel(1, 1, :'v1', 2, 'other') ->> 'code' = 'request_conflict'
  and qa0113.cancel(1, 1, repeat('0', 64), 2, 'bounded memo') ->> 'code' = 'request_conflict');
select qa0113.check('W06 new UUID with stale version is a version conflict',
  qa0113.cancel(1, 2, :'v1', 2, 'bounded memo') ->> 'code' = 'version_conflict');
select set_config('request.jwt.claim.sub', qa0113.id(20, 1)::text, true) as actor \gset
select qa0113.check('W07 another authorized actor cannot replay receipt',
  qa0113.cancel(1, 1, :'v1', 2, 'bounded memo') ->> 'code' = 'request_conflict');
reset role;
select qa0113.check('W08 replay and rejected requests perform no writes', qa0113.state(1) = :'first_state'::jsonb);
update public.mall_builder_store_staff set removed_at = now()
 where store_id = qa0113.id(21, 1) and user_id = qa0113.id(20, 2);
set local role authenticated;
select set_config('request.jwt.claim.sub', qa0113.id(20, 2)::text, true) as actor \gset
select qa0113.check('W09 revoked actor cannot replay receipt',
  qa0113.cancel(1, 1, :'v1', 2, 'bounded memo') ->> 'code' = 'not_allowed');
reset role;
update public.mall_builder_store_staff set removed_at = null
 where store_id = qa0113.id(21, 1) and user_id = qa0113.id(20, 2);
set local role authenticated;
select set_config('request.jwt.claim.sub', qa0113.id(20, 1)::text, true) as actor \gset
select qa0113.version(2) as v2, qa0113.version(3) as v3, qa0113.version(4) as v4 \gset
select qa0113.check('W10 point-only refund and free item left',
  qa0113.cancel(2, 3, :'v2', 1) = '{"ok":true,"total":0,"refund":0,"point_refund":10000}'::jsonb);
select qa0113.check('W11 supplier audit on unchanged buyer shipping',
  qa0113.cancel(3, 4, :'v3', 1) = '{"ok":true,"total":16000,"refund":10000,"point_refund":0}'::jsonb);
select qa0113.check('W12 cancelled supplier group becomes zero',
  qa0113.cancel(4, 5, :'v4', 1) = '{"ok":true,"total":5000,"refund":10000,"point_refund":0}'::jsonb);
select qa0113.check('W13 pending order uses partial due without a cash-refund event',
  qa0113.cancel(7, 6, :'v7', 2) = '{"ok":true,"total":29000,"refund":22500,"point_refund":0}'::jsonb);
select qa0113.check('W14 quantity fees on separate product groups',
  qa0113.cancel(8, 7, :'v8', 2) = '{"ok":true,"total":34000,"refund":22500,"point_refund":0}'::jsonb);
reset role;
select qa0113.check('W15 supplier zero, existing minimum cap and absent-group row preserved',
  (select array_agg(amount order by supplier_id) = array[2500,700]::bigint[]
     from public.mall_builder_order_supplier_shipping where order_id = qa0113.id(23, 3))
  and (select amount = 0 from public.mall_builder_order_supplier_shipping where order_id = qa0113.id(23, 4))
  and (select shipping_fee = 1000 from public.mall_builder_orders where id = qa0113.id(23, 3)));
select qa0113.check('W16 variant restock, point entry and pending event classification',
  (select stock = 21 from public.mall_builder_product_variants where id = qa0113.id(29, 3))
  and (select count(*) = 1 and sum(amount) = 10000 and sum(remaining) = 10000
       from public.mall_builder_point_ledger where order_id = qa0113.id(23, 2) and kind = 'refund')
  and (select count(*) = 1 and bool_and(note not like '%환불할 금액%') from public.mall_builder_order_events
       where order_id = qa0113.id(23, 7)));
commit;

-- The isolated harness holds this advisory lock and checks the candidate is waiting here.
-- At this point the 0112 token, projected quantities and supplier expectations are already captured.
create function qa0113.pause_after_capture() returns trigger language plpgsql as $$
begin
  if current_setting('application_name') = 'qa-0113-apply' then
    perform pg_advisory_xact_lock(113, 1);
  end if;
  return new;
end
$$;
create trigger qa0113_pause before update of shipping_fee on public.mall_builder_orders
  for each row execute function qa0113.pause_after_capture();

create function qa0113.fail_event() returns trigger language plpgsql as $$
begin
  if new.order_id = qa0113.id(23, 15) then
    raise exception using errcode = 'MB113', message = 'synthetic unrelated failure';
  end if;
  return new;
end
$$;
create trigger qa0113_fail before insert on public.mall_builder_order_events
  for each row execute function qa0113.fail_event();

select qa0113.state(15) as before_error \gset
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', qa0113.id(20, 1)::text, true) as actor \gset
do $unexpected$
begin
  perform qa0113.cancel(15, 15, qa0113.version(15), 2);
  raise exception 'FAIL W17 unexpectedly swallowed unrelated error';
exception when sqlstate 'MB113' then
  if sqlerrm <> 'synthetic unrelated failure' then raise; end if;
end
$unexpected$;
reset role;
select qa0113.check('W17 DB error surfaces and rolls back stock, order, ledger and receipt',
  qa0113.state(15) = :'before_error'::jsonb);
commit;

-- An inconsistent supplier reference must never send an order write across malls.
update public.mall_builder_shipping_policies set supplier_id = qa0113.id(27, 4)
 where id = qa0113.id(26, 2);
select qa0113.state(14) as before_foreign \gset
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', qa0113.id(20, 1)::text, true) as actor \gset
do $wrong_supplier$
begin
  perform qa0113.cancel(14, 300, qa0113.version(14), 2);
  raise exception 'FAIL A12 cross-store supplier reference accepted';
exception when raise_exception then
  if sqlerrm <> '주문 배송 정책의 공급사 연결을 확인해 주세요.' then raise; end if;
end
$wrong_supplier$;
reset role;
select qa0113.check('A12 cross-store supplier policy is rejected without writes',
  qa0113.state(14) = :'before_foreign'::jsonb);
commit;
update public.mall_builder_shipping_policies set supplier_id = qa0113.id(27, 1)
 where id = qa0113.id(26, 2);

insert into public.mall_builder_order_supplier_shipping(order_id,supplier_id,store_id,amount)
values (qa0113.id(23,18),qa0113.id(27,4),qa0113.id(21,2),300);
select qa0113.state(18) as before_foreign \gset
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', qa0113.id(20, 1)::text, true) as actor \gset
do $wrong_prior$
begin
  perform qa0113.cancel(18, 301, qa0113.version(18), 2);
  raise exception 'FAIL A13 cross-store supplier row accepted';
exception when raise_exception then
  if sqlerrm <> '주문 배송 정책의 공급사 연결을 확인해 주세요.' then raise; end if;
end
$wrong_prior$;
reset role;
select qa0113.check('A13 cross-store prior supplier row is rejected without writes',
  qa0113.state(18) = :'before_foreign'::jsonb);
commit;
