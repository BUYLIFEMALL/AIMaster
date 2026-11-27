-- 0116 공급사 리셀러 보기·메모·차단 시나리오(로컬 Docker 전용, 단독 — 0116까지 적용한 빈 시험 DB). 준비부는 0115 시나리오와 같음
-- 몰 scn(대표 a1), 공급사 b1(티셔츠 P)·b2, 리셀러 R1(f1)·R2(f2), 구매자 f4. 기대값은 줄 끝 주석, 「통과됨(문제)」가 하나라도 나오면 실패.
\set ON_ERROR_STOP 1
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000' || x)::uuid, x || '@x.test' from unnest(array['a1','b1','b2','f1','f2','f4']) x;
insert into public.profiles (id, email) select ('00000000-0000-0000-0000-0000000000' || x)::uuid, x || '@x.test' from unnest(array['a1','b1','b2','f1','f2','f4']) x;
insert into mall_builder_stores (id, name, owner_id, slug, status) values ('00000000-0000-0000-0000-00000000005a','시험몰','00000000-0000-0000-0000-0000000000a1','scn','active');
insert into mall_builder_store_staff (store_id, user_id, role) values ('00000000-0000-0000-0000-00000000005a','00000000-0000-0000-0000-0000000000a1','owner');
insert into mall_builder_suppliers (id, store_id, name, email, user_id, status) values
 ('00000000-0000-0000-0000-0000000000c9','00000000-0000-0000-0000-00000000005a','가나상사','b1@x.test','00000000-0000-0000-0000-0000000000b1','active'),
 ('00000000-0000-0000-0000-0000000000c8','00000000-0000-0000-0000-00000000005a','다라상사','b2@x.test','00000000-0000-0000-0000-0000000000b2','active');
insert into mall_builder_store_customers (id, store_id, user_id, name, phone) values
 ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-00000000005a','00000000-0000-0000-0000-0000000000f1','리셀러','010-1111-2222'),
 ('00000000-0000-0000-0000-0000000000c2','00000000-0000-0000-0000-00000000005a','00000000-0000-0000-0000-0000000000f2','리셀러2','010-2222-3333'),
 ('00000000-0000-0000-0000-0000000000c4','00000000-0000-0000-0000-00000000005a','00000000-0000-0000-0000-0000000000f4','구매자','010-4444-5555');
insert into mall_builder_resellers (id, store_id, customer_id, code, rate, active) values
 ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-00000000005a','00000000-0000-0000-0000-0000000000c1','RSLR01',2,true),
 ('00000000-0000-0000-0000-0000000000e2','00000000-0000-0000-0000-00000000005a','00000000-0000-0000-0000-0000000000c2','RSLR02',0,true);
grant usage on schema public to authenticated;
do $g$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename not in ('mall_builder_reseller_sale_requests', 'mall_builder_supplier_reseller_notes') loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $g$;
select 'ACL' t, 1 / coalesce((has_table_privilege('authenticated', 'public.mall_builder_supplier_reseller_notes', 'SELECT')
              and not has_table_privilege('authenticated', 'public.mall_builder_supplier_reseller_notes', 'INSERT')
              and not has_table_privilege('authenticated', 'public.mall_builder_supplier_reseller_notes', 'UPDATE')
              and not has_table_privilege('authenticated', 'public.mall_builder_supplier_reseller_notes', 'DELETE')
              and not has_table_privilege('anon', 'public.mall_builder_supplier_reseller_notes', 'SELECT')), false)::int ok;

-- 상품: 공급사 b1 티셔츠 P(10,000원, 리셀러율 10%), 본사 컵 H(5,000원, 리셀러율 5%)
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1', false);
select mall_builder_supply_settings_save('00000000-0000-0000-0000-00000000005a', 'rate', 3);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', false);
select mall_builder_supplier_product_save('00000000-0000-0000-0000-00000000005a', null, '{"name":"티셔츠","supply_price":"9999","base_price":"10000","stock_mode":"none","images":[]}'::jsonb) as pid \gset
select mall_builder_product_reseller_rate_set(:'pid', 10);
reset role;
insert into mall_builder_products (id, store_id, name, base_price, reward_rate) values ('00000000-0000-0000-0000-0000000000d9','00000000-0000-0000-0000-00000000005a','본사 컵',5000,5);
update mall_builder_products set status = 'on_sale', approval = 'approved' where store_id = '00000000-0000-0000-0000-00000000005a';

create or replace function pg_temp.ord(p_n int, p_hdr text, p_items jsonb) returns uuid language plpgsql as $f$
declare v uuid := gen_random_uuid(); it jsonb; v_sub bigint := 0;
begin
  perform set_config('request.headers', case when p_hdr is null then '{}' else json_build_object('x-mb-ref', p_hdr)::text end, false);
  for it in select * from jsonb_array_elements(p_items) loop v_sub := v_sub + (it->>'line')::bigint; end loop;
  insert into mall_builder_orders (id, store_id, seq, order_no, user_id, customer_id, receiver, depositor, subtotal, shipping_fee, total, coupon_discount)
  values (v, '00000000-0000-0000-0000-00000000005a', p_n, 'T-' || p_n, '00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-0000000000c4',
          '{"zip":"63100"}', '홍길동', v_sub, 3000, v_sub + 3000, 0);
  for it in select * from jsonb_array_elements(p_items) loop
    insert into mall_builder_order_items (order_id, product_id, name_snapshot, unit_price, qty, line_total, coupon_eligible)
    values (v, (it->>'pid')::uuid, it->>'name', (it->>'line')::bigint / (it->>'qty')::int, (it->>'qty')::int, (it->>'line')::bigint, true);
  end loop;
  perform set_config('request.headers', '{}', false);
  return v;
end $f$;
create or replace function pg_temp.as_user(p text) returns void language sql as $f$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || p, false) $f$;

-- 준비: 다른 공급사 b2 상품 Q(8,000원, 리셀러율 4%) / R1이 티셔츠·컵 픽 / R2가 티셔츠 판매(T-1 결제 완료) / R2 미입금 자동 취소 주문(T-9, 집계 제외 대상)
select pg_temp.as_user('b2'); set role authenticated;
select mall_builder_supplier_product_save('00000000-0000-0000-0000-00000000005a', null, '{"name":"다른공급사 모자","supply_price":"7000","base_price":"8000","stock_mode":"none","images":[]}'::jsonb) as pid2 \gset
select mall_builder_product_reseller_rate_set(:'pid2', 4);
reset role;
update mall_builder_products set status = 'on_sale', approval = 'approved' where id = :'pid2';
select pg_temp.ord(9, 'scn=RSLR02', jsonb_build_array(jsonb_build_object('pid', :'pid', 'name', '티셔츠', 'qty', 5, 'line', 50000))) as o9 \gset
update mall_builder_orders set status = 'cancelled' where id = :'o9';
select pg_temp.as_user('f1'); set role authenticated;
select mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', :'pid');
select mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000d9');
reset role;
select pg_temp.ord(1, 'scn=RSLR02', jsonb_build_array(jsonb_build_object('pid', :'pid', 'name', '티셔츠', 'qty', 2, 'line', 20000))) as o1 \gset
update mall_builder_orders set status = 'paid' where id = :'o1';

-- A 보기: b1은 R1(픽 1·판매 0)·R2(픽 0·주문 1·수량 2·20,000) / b2는 0줄 / 리셀러는 막힘. 개인정보 칸 없음
select pg_temp.as_user('b1'); set role authenticated;
select 'A1' t, code, active, picks, orders, qty, sales, blocked from mall_builder_supplier_resellers('00000000-0000-0000-0000-00000000005a') order by code; -- RSLR01 t 1 0 0 0 f / RSLR02 t 0 1 2 20000 f (취소 T-9 제외)
select 'A1 단정' t, 1 / coalesce(((select count(*) from mall_builder_supplier_resellers('00000000-0000-0000-0000-00000000005a')) = 2
  and (select count(*) from mall_builder_supplier_resellers('00000000-0000-0000-0000-00000000005a')
        where (code = 'RSLR01' and active and picks = 1 and orders = 0 and qty = 0 and sales = 0 and not blocked)
           or (code = 'RSLR02' and active and picks = 0 and orders = 1 and qty = 2 and sales = 20000 and not blocked)) = 2), false)::int ok;
reset role;
select 'A2 돌려주는 칸' t, string_agg(parameter_name, ',' order by ordinal_position) from information_schema.parameters
 where specific_schema = 'public' and specific_name like 'mall_builder_supplier_resellers%' and parameter_mode = 'OUT';
select 'A2 단정' t, 1 / coalesce(((select string_agg(parameter_name, ',' order by ordinal_position) from information_schema.parameters
 where specific_schema = 'public' and specific_name like 'mall_builder_supplier_resellers%' and parameter_mode = 'OUT')
 = 'reseller_id,code,active,picks,orders,qty,sales,last_sold_at,memo,blocked,block_reason'), false)::int ok;
select pg_temp.as_user('b2'); set role authenticated;
select 'A3 다른 공급사' t, 1 / coalesce(((select count(*) from mall_builder_supplier_resellers('00000000-0000-0000-0000-00000000005a')) = 0), false)::int ok; -- 기대 0
reset role;
select pg_temp.as_user('f1'); set role authenticated;
do $$ begin perform * from mall_builder_supplier_resellers('00000000-0000-0000-0000-00000000005a'); raise exception 'A4 리셀러가 공급사 보기 — 통과됨(문제)'; exception when others then if position('공급사 계정이 아닙니다' in sqlerrm) = 0 then raise exception 'A4 예상 밖 결과: %', sqlerrm; end if; raise notice 'A4 막힘(기대 오류): %', sqlerrm; end $$;
reset role;

-- B 메모·차단 저장: 메모만 → 사유 없는 차단 막힘 → 차단 → 다시 같은 값(한 줄 유지)
select pg_temp.as_user('b1'); set role authenticated;
select 'B1' t, mall_builder_supplier_reseller_note_save('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000e1', '  인스타 위주  ', false, null) v; -- f
do $$ begin perform mall_builder_supplier_reseller_note_save('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000e1', null, true, ' '); raise exception 'B2 사유 없는 차단 — 통과됨(문제)'; exception when others then if position('차단 사유' in sqlerrm) = 0 then raise exception 'B2 예상 밖 결과: %', sqlerrm; end if; raise notice 'B2 막힘(기대 오류): %', sqlerrm; end $$;
select 'B3' t, mall_builder_supplier_reseller_note_save('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000e1', '인스타 위주', true, '최저가 위반') v; -- t
select 'B4' t, mall_builder_supplier_reseller_note_save('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000e1', '인스타 위주', true, '최저가 위반') v; -- t
select 'B5' t, count(*), max(memo), bool_and(blocked), max(block_reason) from mall_builder_supplier_reseller_notes; -- 1 인스타 위주 t 최저가 위반
reset role;
select pg_temp.as_user('f1'); set role authenticated;
select 'B6 리셀러가 보는 메모 줄' t, 1 / coalesce(((select count(*) from mall_builder_supplier_reseller_notes) = 0), false)::int ok; -- 기대 0
reset role;
select pg_temp.as_user('b2'); set role authenticated;
select 'B7 다른 공급사가 보는 메모 줄' t, 1 / coalesce(((select count(*) from mall_builder_supplier_reseller_notes) = 0), false)::int ok; -- 기대 0
reset role;
select pg_temp.as_user('a1'); set role authenticated;
select 'B8 운영사가 보는 메모 줄' t, 1 / coalesce(((select count(*) from mall_builder_supplier_reseller_notes) = 1), false)::int ok; -- 기대 1
reset role;

-- C 차단 효과(R1·b1 상품만): 티셔츠 픽 끄기는 됨, 다시 켜기·링크 막힘 / 컵(본사)은 그대로 / 접근표 / 리워드는 티셔츠 0·컵 생김 / 승인제 켜도 요청 막힘
select pg_temp.as_user('f1'); set role authenticated;
select 'C1 끄기' t, mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', :'pid') v; -- f
do $$ begin perform mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', (select id from mall_builder_products where name = '티셔츠')); raise exception 'C2 차단 뒤 픽 — 통과됨(문제)'; exception when others then if position('아직 판매할 수 없습니다' in sqlerrm) = 0 then raise exception 'C2 예상 밖 결과: %', sqlerrm; end if; raise notice 'C2 막힘(기대 오류): %', sqlerrm; end $$;
do $$ begin perform mall_builder_reseller_link_make('00000000-0000-0000-0000-00000000005a', (select id from mall_builder_products where name = '티셔츠')); raise exception 'C3 차단 뒤 링크 — 통과됨(문제)'; exception when others then if position('아직 판매할 수 없습니다' in sqlerrm) = 0 then raise exception 'C3 예상 밖 결과: %', sqlerrm; end if; raise notice 'C3 막힘(기대 오류): %', sqlerrm; end $$;
select 'C4 컵 링크' t, length(mall_builder_reseller_link_make('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000d9')) len; -- 7
select 'C5' t, (select can_sell from mall_builder_reseller_sale_access('00000000-0000-0000-0000-00000000005a') where product_id = :'pid') tee,
               (select can_sell from mall_builder_reseller_sale_access('00000000-0000-0000-0000-00000000005a') where product_id = '00000000-0000-0000-0000-0000000000d9') cup; -- f t
select 'C5 단정' t, 1 / coalesce(((select not can_sell from mall_builder_reseller_sale_access('00000000-0000-0000-0000-00000000005a') where product_id = :'pid')
                    and (select can_sell from mall_builder_reseller_sale_access('00000000-0000-0000-0000-00000000005a') where product_id = '00000000-0000-0000-0000-0000000000d9')
                    and (select can_sell from mall_builder_reseller_sale_access('00000000-0000-0000-0000-00000000005a') where product_id = :'pid2')), false)::int ok;
select 'C8 다른 공급사 상품 픽(차단 영향 없음)' t, 1 / coalesce((mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', :'pid2')), false)::int ok;
reset role;
select pg_temp.ord(2, 'scn=RSLR01', jsonb_build_array(jsonb_build_object('pid', :'pid', 'name', '티셔츠', 'qty', 1, 'line', 10000), jsonb_build_object('pid', '00000000-0000-0000-0000-0000000000d9', 'name', '본사 컵', 'qty', 2, 'line', 10000))) as o2 \gset
update mall_builder_orders set status = 'paid' where id = :'o2';
select 'C6' t, name_snapshot, amount from mall_builder_reseller_rewards where order_id = :'o2' order by name_snapshot; -- 본사 컵 700 (1줄, 10,000×(5+2)%)
select 'C6 단정' t, 1 / coalesce(((select count(*) from mall_builder_reseller_rewards where order_id = :'o2') = 1
  and (select count(*) from mall_builder_reseller_rewards where order_id = :'o2' and name_snapshot = '본사 컵' and amount = 700) = 1), false)::int ok;
update mall_builder_products set reseller_approval = true where id = :'pid';
select pg_temp.as_user('f1'); set role authenticated;
do $$ begin perform mall_builder_reseller_sale_request('00000000-0000-0000-0000-00000000005a', (select id from mall_builder_products where name = '티셔츠'), null); raise exception 'C7 차단 뒤 판매 요청 — 통과됨(문제)'; exception when others then if position('이 공급사 상품은 판매할 수 없습니다' in sqlerrm) = 0 then raise exception 'C7 예상 밖 결과: %', sqlerrm; end if; raise notice 'C7 막힘(기대 오류): %', sqlerrm; end $$;
reset role;
update mall_builder_products set reseller_approval = false where id = :'pid';

-- D 차단 해제: 사유 지워짐, 다시 픽·리워드
select pg_temp.as_user('b1'); set role authenticated;
select 'D1' t, mall_builder_supplier_reseller_note_save('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000e1', '인스타 위주', false, '남은 사유') v; -- f
select 'D2' t, blocked, block_reason is null no_reason from mall_builder_supplier_reseller_notes; -- f t
reset role;
select pg_temp.as_user('f1'); set role authenticated;
select 'D3' t, mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', :'pid') v; -- t
reset role;
select pg_temp.ord(3, 'scn=RSLR01', jsonb_build_array(jsonb_build_object('pid', :'pid', 'name', '티셔츠', 'qty', 1, 'line', 10000))) as o3 \gset
update mall_builder_orders set status = 'paid' where id = :'o3';
select 'D4' t, amount from mall_builder_reseller_rewards where order_id = :'o3'; -- 1200
select 'D4 단정' t, 1 / coalesce(((select count(*) from mall_builder_reseller_rewards where order_id = :'o3' and amount = 1200) = 1), false)::int ok;

-- E 다른 몰 섞임: scn2 리셀러를 scn 공급사가 저장 막힘, scn2 이름으로 보기 막힘
insert into mall_builder_stores (id, name, owner_id, slug, status) values ('00000000-0000-0000-0000-00000000005b','다른몰','00000000-0000-0000-0000-0000000000b2','scn2','active');
insert into mall_builder_store_customers (id, store_id, user_id, name, phone) values ('00000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-00000000005b','00000000-0000-0000-0000-0000000000f2','남의몰 리셀러','010-3333-4444');
insert into mall_builder_resellers (id, store_id, customer_id, code, rate, active) values ('00000000-0000-0000-0000-0000000000e3','00000000-0000-0000-0000-00000000005b','00000000-0000-0000-0000-0000000000c3','OTHER1',1,true);
select pg_temp.as_user('b1'); set role authenticated;
do $$ begin perform mall_builder_supplier_reseller_note_save('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000e3', null, true, 'x'); raise exception 'E1 남의 몰 리셀러 차단 — 통과됨(문제)'; exception when others then if position('이 몰의 리셀러가 아닙니다' in sqlerrm) = 0 then raise exception 'E1 예상 밖 결과: %', sqlerrm; end if; raise notice 'E1 막힘(기대 오류): %', sqlerrm; end $$;
do $$ begin perform * from mall_builder_supplier_resellers('00000000-0000-0000-0000-00000000005b'); raise exception 'E2 남의 몰 보기 — 통과됨(문제)'; exception when others then if position('공급사 계정이 아닙니다' in sqlerrm) = 0 then raise exception 'E2 예상 밖 결과: %', sqlerrm; end if; raise notice 'E2 막힘(기대 오류): %', sqlerrm; end $$;
select 'E3 scn 목록에 OTHER1 없음' t, 1 / coalesce(((select count(*) from mall_builder_supplier_resellers('00000000-0000-0000-0000-00000000005a') where code = 'OTHER1') = 0), false)::int ok; -- 기대 0
reset role;

-- F 일시 중지 공급사: 보기는 됨, 저장 막힘 / 비로그인 막힘
update mall_builder_suppliers set status = 'paused' where id = '00000000-0000-0000-0000-0000000000c9';
select pg_temp.as_user('b1'); set role authenticated;
select 'F1 중지 보기' t, count(*) > 0 ok from mall_builder_supplier_resellers('00000000-0000-0000-0000-00000000005a'); -- t
do $$ begin perform mall_builder_supplier_reseller_note_save('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000e1', 'x', false, null); raise exception 'F2 중지 공급사 저장 — 통과됨(문제)'; exception when others then if position('활동 중인 이 몰 공급사만' in sqlerrm) = 0 then raise exception 'F2 예상 밖 결과: %', sqlerrm; end if; raise notice 'F2 막힘(기대 오류): %', sqlerrm; end $$;
reset role;
set role anon;
do $$ begin perform * from mall_builder_supplier_resellers('00000000-0000-0000-0000-00000000005a'); raise exception 'F3 비로그인 — 통과됨(문제)'; exception when others then if sqlstate <> '42501' then raise exception 'F3 예상 밖 결과: %', sqlerrm; end if; raise notice 'F3 막힘(기대 오류): %', sqlerrm; end $$;
reset role;
