-- 0114 transition only. Run inside the designated networkless synthetic database.
\set ON_ERROR_STOP on
do $guard$
begin
  if current_database() !~ '^qa_b2b0114_tr_[a-f0-9]{12}$' or session_user <> 'postgres'
     or inet_server_addr() is not null then
    raise exception 'Requires the offline 0114 fixture';
  end if;
end
$guard$;
create temp view qa0114_catalog as
select p.oid::regprocedure::text as signature, p.oid, p.proacl, p.proowner, p.prosrc,
       p.prosecdef, pg_get_functiondef(p.oid) as definition
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname in ('public','mall_builder_private') and p.prokind = 'f';
create temp view qa0114_all_fingerprint as
select encode(sha256(convert_to(string_agg(x.value, E'\n' order by x.value),'UTF8')),'hex') as value
from (
  select signature || ':' || definition || ':' || coalesce(proacl::text,'') || ':' || proowner::text as value
    from qa0114_catalog
  union all
  select t.tgname || ':' || pg_get_triggerdef(t.oid) from pg_trigger t join pg_class c on c.oid=t.tgrelid
    where not t.tgisinternal and c.relname like 'mall_builder_%'
) x;

select value as before_catalog from qa0114_all_fingerprint \gset
select count(*) as before_orders from public.mall_builder_orders \gset
begin;
create schema qa0114;
grant usage on schema qa0114 to authenticated, anon, service_role;
create role qa0114_unexpected_acl noinherit nologin;

create function qa0114.id(section int, n int) returns uuid language sql immutable as $f$
  select (lpad(section::text,2,'0') || '000000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid
$f$;
create function qa0114.check(label text, ok boolean) returns text language plpgsql as $f$
begin
  if ok is distinct from true then raise exception 'FAIL %', label; end if;
  return 'PASS ' || label;
end
$f$;
create function qa0114.expect_error(label text, statement text, state text, detail text)
returns text language plpgsql security invoker as $f$
declare actual_state text; actual_detail text;
begin
  begin
    execute statement;
  exception when others then
    get stacked diagnostics actual_state = returned_sqlstate, actual_detail = message_text;
  end;
  return qa0114.check(label, actual_state = state and position(detail in actual_detail) > 0);
end
$f$;

create function qa0114.items(n int, qty int) returns jsonb language sql immutable as $f$
  select jsonb_build_array(jsonb_build_object('item_id',qa0114.id(64,n*10+1),'qty',qty))
$f$;
create function qa0114.card(n int, qty int) returns jsonb language sql volatile security invoker as $f$
  select public.mall_builder_card_cancel_items(qa0114.id(63,n),qa0114.items(n,qty),'scratch')
$f$;
create function qa0114.legacy(n int) returns jsonb language sql volatile security invoker as $f$
  select public.mall_builder_cancel_order_items(qa0114.id(63,n),qa0114.items(n,1),'scratch')
$f$;
create function qa0114.snapshot(n int) returns text language sql stable security invoker as $f$
  select public.mall_builder_admin_partial_cancel_snapshot(qa0114.id(61,1),qa0114.id(63,n)) ->> 'version'
$f$;
create function qa0114.state(n int) returns jsonb language sql stable as $f$
  select jsonb_build_array(
    (select jsonb_build_array(o.subtotal,o.shipping_fee,o.total,o.coupon_discount,o.point_used,o.status)
       from public.mall_builder_orders o where o.id=qa0114.id(63,n)),
    (select jsonb_agg(jsonb_build_array(i.id,i.cancelled_qty) order by i.id)
       from public.mall_builder_order_items i where i.order_id=qa0114.id(63,n)),
    (select jsonb_agg(jsonb_build_array(p.id,p.stock) order by p.id)
       from public.mall_builder_products p where p.store_id=qa0114.id(61,1)),
    (select jsonb_agg(jsonb_build_array(v.id,v.stock) order by v.id)
       from public.mall_builder_product_variants v where v.store_id=qa0114.id(61,1)),
    (select jsonb_agg(jsonb_build_array(s.store_id,s.supplier_id,s.amount) order by s.supplier_id)
       from public.mall_builder_order_supplier_shipping s where s.order_id=qa0114.id(63,n)),
    (select jsonb_agg(jsonb_build_array(e.actor_id,e.actor_role,e.note) order by e.note)
       from public.mall_builder_order_events e where e.order_id=qa0114.id(63,n)),
    (select jsonb_build_array(p.amount,p.canceled_amount,p.status,p.error)
       from public.mall_builder_card_payments p where p.order_id=qa0114.id(63,n)),
    (select jsonb_agg(jsonb_build_array(p.kind,p.amount,p.remaining,p.actor_id) order by p.kind,p.amount)
       from public.mall_builder_point_ledger p where p.order_id=qa0114.id(63,n)),
    (select jsonb_agg(jsonb_build_array(c.kind,c.amount,c.balance_after) order by c.kind,c.amount)
       from public.mall_builder_credit_ledger c where c.order_id=qa0114.id(63,n)),
    (select jsonb_agg(r.result order by r.request_id)
       from mall_builder_private.partial_cancel_requests r where r.order_id=qa0114.id(63,n))
  )
$f$;

-- Real card_refund logic is retained. Only the provider transport is replaced in each savepoint.
create function qa0114.install_transport_mock() returns void language plpgsql as $f$
begin
  execute $ddl$
    create or replace function mall_builder_private.toss_call(
      p_secret text, p_method text, p_path text, p_body jsonb, p_idem text
    ) returns table(status integer, body jsonb) language plpgsql security invoker set search_path = ''
    as $mock$
    begin
      if p_secret is distinct from 'synthetic-pg-key' or p_method is distinct from 'POST'
         or p_path not in ('/v1/payments/synthetic-ok/cancel','/v1/payments/synthetic-declined/cancel') then
        raise exception 'Unexpected synthetic provider arguments';
      end if;
      perform set_config('qa0114.provider_call',
        jsonb_build_object('path',p_path,'body',p_body,'idempotency',p_idem)::text,true);
      if p_path = '/v1/payments/synthetic-declined/cancel' then
        return query select 409, '{"message":"synthetic declined"}'::jsonb;
      else
        return query select 200, '{"test":"offline stub"}'::jsonb;
      end if;
    end
    $mock$
  $ddl$;
end
$f$;
revoke all on function qa0114.install_transport_mock() from public, anon, authenticated, service_role;

insert into auth.users(id,email)
select qa0114.id(60,n),'qa0114-'||n||'@example.test' from generate_series(1,5) n;
insert into public.profiles(id,email)
select id,email from auth.users where email like 'qa0114-%@example.test' on conflict do nothing;
insert into public.mall_builder_stores (id,name,owner_id,slug)
values (qa0114.id(61,1),'QA 0114 first',qa0114.id(60,1),'qa-0114-first'),
       (qa0114.id(61,2),'QA 0114 second',qa0114.id(60,5),'qa-0114-second');
insert into public.mall_builder_store_staff(store_id,user_id,role,perms)
values (qa0114.id(61,1),qa0114.id(60,1),'owner','{}'),
       (qa0114.id(61,1),qa0114.id(60,2),'staff','{"orders":true}'),
       (qa0114.id(61,1),qa0114.id(60,3),'staff','{"products":true}'),
       (qa0114.id(61,2),qa0114.id(60,5),'owner','{}')
on conflict (store_id,user_id) do update set perms=excluded.perms;
insert into public.mall_builder_store_customers(id,store_id,user_id,name,phone)
values (qa0114.id(62,1),qa0114.id(61,1),qa0114.id(60,4),'QA buyer','010-0000-0000');
insert into public.mall_builder_store_scheduler_secrets(store_id,toss_secret_key)
values (qa0114.id(61,1),'synthetic-pg-key') on conflict (store_id) do update set toss_secret_key=excluded.toss_secret_key;
insert into public.mall_builder_suppliers(id,store_id,name,email)
values (qa0114.id(67,1),qa0114.id(61,1),'QA Supplier','qa-supplier@example.test');
insert into public.mall_builder_shipping_policies
  (id,store_id,name,type,base_fee,free_over,range_upto,range_extra_fee,jeju_fee,supplier_id)
values (qa0114.id(66,1),qa0114.id(61,1),'QA range','range',3000,null,2,2000,1000,null),
       (qa0114.id(66,2),qa0114.id(61,1),'QA supplier','conditional',3000,15000,null,0,500,qa0114.id(67,1));
insert into public.mall_builder_products(id,store_id,name,base_price,stock_mode,stock)
values (qa0114.id(69,1),qa0114.id(61,1),'QA stock',10000,'product',20);
insert into public.mall_builder_product_variants(id,product_id,store_id,key,"values",stock)
values (qa0114.id(69,2),qa0114.id(69,1),qa0114.id(61,1),'QA variant','[]',20);
insert into public.mall_builder_coupons(id,store_id,name,discount_type,value,issue_mode,min_order)
values (qa0114.id(68,1),qa0114.id(61,1),'QA coupon','amount',4000,'manual',28000);
insert into public.mall_builder_coupon_issues(id,store_id,coupon_id,customer_id,source)
values (qa0114.id(68,2),qa0114.id(61,1),qa0114.id(68,1),qa0114.id(62,1),'manual');
insert into public.mall_builder_orders
  (id,store_id,seq,order_no,user_id,customer_id,status,receiver,depositor,subtotal,shipping_fee,total,
   is_credit,is_card,coupon_issue_id,coupon_discount,point_used)
select qa0114.id(63,n),qa0114.id(61,1),n,'QA-'||n,qa0114.id(60,4),qa0114.id(62,1),'paid',
       case when n=1 then '{"region":"jeju","zip":"63200"}' else '{"region":"mainland","zip":"04524"}' end::jsonb,
       'QA buyer',case n when 1 then 45000 when 4 then 10000 else 25000 end,
       case n when 1 then 7000 when 4 then 0 else 4000 end,
       case n when 1 then 47500 when 4 then 0 else 29000 end,
       n=3,n<>3,case when n=1 then qa0114.id(68,2) end,
       case when n=1 then 4000 else 0 end,case n when 1 then 500 when 4 then 10000 else 0 end
from generate_series(1,5) n;
insert into public.mall_builder_order_items
  (id,order_id,product_id,variant_id,name_snapshot,qty,unit_price,line_total,shipping_policy_id,coupon_eligible)
select qa0114.id(64,n*10+1),qa0114.id(63,n),qa0114.id(69,1),case when n=4 then qa0114.id(69,2) end,
       'QA A',a.qty,10000,10000*a.qty,qa0114.id(66,1),true
  from generate_series(1,5) n cross join lateral (select case n when 1 then 4 when 4 then 1 else 2 end as qty) a
union all
select qa0114.id(64,n*10+2),qa0114.id(63,n),null,null,'QA B',1,
       case when n=4 then 0 else 5000 end,case when n=4 then 0 else 5000 end,
       case when n=1 then qa0114.id(66,2) end,false from generate_series(1,5) n;
insert into public.mall_builder_card_payments (store_id,order_id,payment_key,amount,status)
select qa0114.id(61,1),o.id,case when o.seq=5 then 'synthetic-declined' else 'synthetic-ok' end,
       o.total,case when o.seq=2 then 'requested' else 'done' end
  from public.mall_builder_orders o where o.store_id=qa0114.id(61,1) and o.is_card;
insert into public.mall_builder_order_supplier_shipping(order_id,supplier_id,store_id,amount)
values (qa0114.id(63,1),qa0114.id(67,1),qa0114.id(61,1),4000);

select definition as card_before, proacl::text as card_acl_before, oid::text as card_oid_before
  from qa0114_catalog where oid='public.mall_builder_card_cancel_items(uuid,jsonb,text)'::regprocedure \gset
select prosrc as legacy_before, proacl::text as legacy_acl_before, oid::text as legacy_oid_before
  from qa0114_catalog where oid='public.mall_builder_cancel_order_items(uuid,jsonb,text)'::regprocedure \gset
create temp view qa0114_unchanged_fingerprint as
select encode(sha256(convert_to(string_agg(signature||':'||definition||':'||coalesce(proacl::text,'')||':'||proowner::text,
                                         E'\n' order by signature),'UTF8')),'hex') as value
from qa0114_catalog where signature not like 'mall_builder_card_cancel_items(%'
                     and signature not like 'mall_builder_cancel_order_items(%'
                     and signature not like 'mall_builder_private.card_partial_cancel_legacy_calc(%';
select value as unchanged_before from qa0114_unchanged_fingerprint \gset
select qa0114.state(1) as initial_card, qa0114.state(3) as initial_bank \gset

savepoint baseline_case;
select qa0114.install_transport_mock() \gset
set local role authenticated;
select set_config('request.jwt.claim.sub',qa0114.id(60,2)::text,true) \gset
select qa0114.card(1,2) as baseline_card \gset
select current_setting('qa0114.provider_call',true) as baseline_provider \gset
select qa0114.card(4,1) as baseline_points \gset
reset role;
select qa0114.state(1) as baseline_card_state, qa0114.state(4) as baseline_points_state \gset
select qa0114.check('B01 original card amounts and offline refund baseline',
  :'baseline_card'::jsonb = '{"total":31500,"refund":16000,"point_refund":0,"refunded":16000}'::jsonb
  and :'baseline_points'::jsonb = '{"total":0,"refund":0,"point_refund":10000,"refunded":0}'::jsonb);
rollback to savepoint baseline_case;
release savepoint baseline_case;
select qa0114.check('B02 original writes were reset before candidate', qa0114.state(1)=:'initial_card'::jsonb);

savepoint missing_0113;
drop function public.mall_builder_admin_cancel_order_items_v1(uuid,uuid,uuid,text,jsonb,text) restrict;
\set ON_ERROR_STOP off
\ir ../supabase/migrations/0114_order_partial_cancel_transition.sql
\set observed_state :SQLSTATE
rollback to savepoint missing_0113;
\set ON_ERROR_STOP on
release savepoint missing_0113;
select qa0114.check('D01 missing versioned prerequisite fails closed', :'observed_state'='MB114'
  and to_regprocedure('mall_builder_private.card_partial_cancel_legacy_calc(uuid,jsonb,text)') is null);

savepoint changed_card;
alter function public.mall_builder_card_cancel_items(uuid,jsonb,text) set search_path = pg_catalog;
\set ON_ERROR_STOP off
\ir ../supabase/migrations/0114_order_partial_cancel_transition.sql
\set observed_state :SQLSTATE
rollback to savepoint changed_card;
\set ON_ERROR_STOP on
release savepoint changed_card;
select qa0114.check('D02 drifted card definition fails closed', :'observed_state'='MB114'
  and to_regprocedure('mall_builder_private.card_partial_cancel_legacy_calc(uuid,jsonb,text)') is null);

savepoint unexpected_acl;
alter default privileges in schema mall_builder_private grant execute on functions to qa0114_unexpected_acl;
\set ON_ERROR_STOP off
\ir ../supabase/migrations/0114_order_partial_cancel_transition.sql
\set observed_state :SQLSTATE
rollback to savepoint unexpected_acl;
\set ON_ERROR_STOP on
release savepoint unexpected_acl;
select qa0114.check('D03 unexpected execute grant aborts atomic transition', :'observed_state'='MB114'
  and to_regprocedure('mall_builder_private.card_partial_cancel_legacy_calc(uuid,jsonb,text)') is null
  and (select definition=:'card_before' from qa0114_catalog where oid=:'card_oid_before'::oid));

\ir ../supabase/migrations/0114_order_partial_cancel_transition.sql
select qa0114.check('C01 existing card wrapper changes only its one internal call',
  (select replace(definition,
    'mall_builder_private.card_partial_cancel_legacy_calc(p_order_id, p_items, p_note);',
    'public.mall_builder_cancel_order_items(p_order_id, p_items, p_note);') = :'card_before'
    and proacl::text=:'card_acl_before' and prosecdef
     from qa0114_catalog where oid=:'card_oid_before'::oid));
select qa0114.check('C02 legacy keeps public OID, owner and ACL while closing',
  (select proacl::text=:'legacy_acl_before' and proowner='postgres'::regrole and prosecdef
       from qa0114_catalog where oid=:'legacy_oid_before'::oid));
select qa0114.check('C03 internal calculation body byte-equivalent; direct role access denied',
  (select prosrc=:'legacy_before' and not prosecdef and proowner='postgres'::regrole
    and has_function_privilege('postgres',oid,'EXECUTE')
    and not has_function_privilege('authenticated',oid,'EXECUTE')
    and not has_function_privilege('anon',oid,'EXECUTE')
    and not has_function_privilege('service_role',oid,'EXECUTE')
   from qa0114_catalog where oid='mall_builder_private.card_partial_cancel_legacy_calc(uuid,jsonb,text)'::regprocedure));
select qa0114.check('C04 other callers, refund, transport, and 0112/0113 definitions and ACL stay fixed',
  (select value=:'unchanged_before' from qa0114_unchanged_fingerprint));

select qa0114.install_transport_mock() \gset
set local role authenticated;
select set_config('request.jwt.claim.sub',qa0114.id(60,2)::text,true) \gset
select qa0114.expect_error('T01 legacy emits a real refresh RPC error',
 'select qa0114.legacy(3)','P0001','주문 상세를 새로고침');
select qa0114.expect_error('T02 private route is not executable directly by a member',
 'select mall_builder_private.card_partial_cancel_legacy_calc(null,null,null)', '42501','permission denied');
select qa0114.expect_error('T03 pending payment guard survives',
 'select qa0114.card(2,1)','P0001','결제 확인 중인 카드 주문');
select qa0114.expect_error('T04 card wrapper rejects a bank order',
 'select qa0114.card(3,1)','P0001','카드 결제 주문이 아닙니다');
select set_config('request.jwt.claim.sub',qa0114.id(60,3)::text,true) \gset
select qa0114.expect_error('T05 product-only staff has no card order permission',
 'select qa0114.card(1,1)','P0001','이 주문을 바꿀 권한이 없습니다');
select set_config('request.jwt.claim.sub',qa0114.id(60,5)::text,true) \gset
select qa0114.expect_error('T06 another mall owner has no card order permission',
 'select qa0114.card(1,1)','P0001','이 주문을 바꿀 권한이 없습니다');
set local role anon;
select set_config('request.jwt.claim.sub','',true) \gset
select qa0114.expect_error('T07 anonymous legacy also raises a real RPC error',
 'select qa0114.legacy(3)','P0001','주문 상세를 새로고침');
select qa0114.expect_error('T08 anonymous card requires authentication',
 'select qa0114.card(1,1)','P0001','로그인이 필요합니다');
set local role service_role;
select qa0114.expect_error('T09 service role legacy also raises a real RPC error',
 'select qa0114.legacy(3)','P0001','주문 상세를 새로고침');
reset role;
select qa0114.check('T10 rejected calls do not alter bank or card state',
  qa0114.state(1)=:'initial_card'::jsonb and qa0114.state(3)=:'initial_bank'::jsonb);
set local role authenticated;
select set_config('request.jwt.claim.sub',qa0114.id(60,2)::text,true) \gset
select qa0114.card(1,2) as candidate_card \gset
select current_setting('qa0114.provider_call',true) as candidate_provider \gset
select qa0114.card(4,1) as candidate_points \gset
reset role;
select qa0114.check('T11 card, refund, quantity, inventory, benefit, event and settlement parity',
  :'candidate_card'::jsonb=:'baseline_card'::jsonb and qa0114.state(1)=:'baseline_card_state'::jsonb
  and (select amount=3500 from public.mall_builder_order_supplier_shipping where order_id=qa0114.id(63,1))
  and (select count(*)=1 and bool_and(note like '%(카드 환불 %') from public.mall_builder_order_events where order_id=qa0114.id(63,1)));
select qa0114.check('T12 real inner refund sends same exact amount, refundable cap and idempotency to mock',
  :'candidate_provider'::jsonb=:'baseline_provider'::jsonb and
  :'candidate_provider'::jsonb -> 'body' = '{"cancelReason":"scratch","cancelAmount":16000,"refundableAmount":47500}'::jsonb
  and :'candidate_provider'::jsonb ->> 'idempotency' = 'partial-' || qa0114.id(63,1) || '-31500'
  and (select (canceled_amount,status)=(16000,'partial_canceled') from public.mall_builder_card_payments where order_id=qa0114.id(63,1)));
select qa0114.check('T13 point-only refund and variant stock match original',
  :'candidate_points'::jsonb=:'baseline_points'::jsonb and qa0114.state(4)=:'baseline_points_state'::jsonb
  and (select points.amount=10000 from public.mall_builder_point_ledger points where order_id=qa0114.id(63,4) and kind='refund')
  and (select stock=21 from public.mall_builder_product_variants where id=qa0114.id(69,2)));
select qa0114.state(5) as before_mock_decline \gset
set local role authenticated;
select qa0114.expect_error('T14 synthetic provider decline still raises card refund error',
 'select qa0114.card(5,1)','P0001','synthetic declined');
reset role;
select qa0114.check('T15 declined refund rolls back order, stock, event, ledger and card record',
  qa0114.state(5)=:'before_mock_decline'::jsonb);

set local role authenticated;
select qa0114.snapshot(3) as v3 \gset
select public.mall_builder_admin_cancel_order_items_v1(qa0114.id(61,1),qa0114.id(63,3),
 qa0114.id(65,3),:'v3',qa0114.items(3,1),'scratch') as new_bank \gset
reset role;
select qa0114.check('T16 versioned bank route stays usable and credit settlement remains exact',
  :'new_bank'::jsonb='{"ok":true,"total":18000,"refund":11000,"point_refund":0}'::jsonb
  and (select amount=-11000 and balance_after=-11000 from public.mall_builder_credit_ledger where order_id=qa0114.id(63,3))
  and (select count(*)=1 from mall_builder_private.partial_cancel_requests where order_id=qa0114.id(63,3)));
rollback;

select value as after_catalog from qa0114_all_fingerprint \gset
select count(*) as after_orders from public.mall_builder_orders \gset
do $rollback$
begin
  if to_regnamespace('qa0114') is not null or to_regrole('qa0114_unexpected_acl') is not null
     or to_regprocedure('mall_builder_private.card_partial_cancel_legacy_calc(uuid,jsonb,text)') is not null then
    raise exception 'Scratch object remained after rollback';
  end if;
end
$rollback$;
select 1 / ((:'after_catalog'=:'before_catalog' and :'after_orders'=:'before_orders')::int) as assert_rollback \gset
select 'PASS R01 synthetic rollback restored baseline catalog and removed all candidate fixture rows';
select 'catalog.before='||:'before_catalog';
select 'catalog.after='||:'after_catalog';
