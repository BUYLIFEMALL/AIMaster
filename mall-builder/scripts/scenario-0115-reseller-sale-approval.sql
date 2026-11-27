-- 0115 리셀러 판매 승인제 시나리오(로컬 Docker 전용, 단독 — 0115까지 적용한 빈 시험 DB에서 실행). 준비는 0078 시나리오와 같은 틀
-- 몰 scn(대표 a1, 수수료율 방식 본사 3%), 공급사 b1(가나상사)·b2(다른 공급사), 리셀러 R1(유저 f1, 추가율 2%)·R2(유저 f2, 0%), 구매자 f4
-- 기대값은 줄 끝 주석. 「통과됨(문제)」가 하나라도 나오면 실패.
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
-- 로컬 시험 DB에는 Supabase 기본 권한이 없어 기존 표만 열어 준다. 0115 새 표는 마이그레이션이 정한 권한 그대로 둔다(덧씌우지 않음)
do $g$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename <> 'mall_builder_reseller_sale_requests' loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $g$;
-- 권한 동작 규칙: 로그인 사용자 읽기만(쓰기는 함수로만), 비로그인·public 없음. 다르면 0으로 나누기 오류로 멈춤
select 'ACL' t, 1 / (has_table_privilege('authenticated', 'public.mall_builder_reseller_sale_requests', 'SELECT')
              and not has_table_privilege('authenticated', 'public.mall_builder_reseller_sale_requests', 'INSERT')
              and not has_table_privilege('authenticated', 'public.mall_builder_reseller_sale_requests', 'UPDATE')
              and not has_table_privilege('authenticated', 'public.mall_builder_reseller_sale_requests', 'DELETE')
              and not has_table_privilege('anon', 'public.mall_builder_reseller_sale_requests', 'SELECT'))::int ok; -- 1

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

-- A 기본은 바로 판매: 두 상품 승인 필요 아님·판매 가능, R1 픽 켬→끔
select pg_temp.as_user('f1'); set role authenticated;
select 'A1' t, approval_required, request_status, can_sell from mall_builder_reseller_sale_access('00000000-0000-0000-0000-00000000005a') order by product_id; -- f none t ×2
select 'A2' t, mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', :'pid') v; -- t
select 'A3' t, mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', :'pid') v; -- f
do $$ begin perform mall_builder_reseller_sale_request('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000d9', null); raise exception 'A4 바로 판매 상품 요청 — 통과됨(문제)'; exception when others then if position('바로 판매할 수 있는 상품' in sqlerrm) = 0 then raise exception 'A4 예상 밖 결과: %', sqlerrm; end if; raise notice 'A4 막힘(기대 오류): %', sqlerrm; end $$;
reset role;

-- B 켜기 권한: 다른 공급사 b2·리셀러 f1 막힘, 공급사 b1(P)·운영사 a1(H) 됨
select pg_temp.as_user('b2'); set role authenticated;
do $$ begin perform mall_builder_product_reseller_approval_set((select id from mall_builder_products where name = '티셔츠'), true); raise exception 'B1 다른 공급사 — 통과됨(문제)'; exception when others then if position('공급사 또는 운영사만 바꿀' in sqlerrm) = 0 then raise exception 'B1 예상 밖 결과: %', sqlerrm; end if; raise notice 'B1 막힘(기대 오류): %', sqlerrm; end $$;
reset role;
select pg_temp.as_user('f1'); set role authenticated;
do $$ begin perform mall_builder_product_reseller_approval_set('00000000-0000-0000-0000-0000000000d9', true); raise exception 'B2 리셀러 — 통과됨(문제)'; exception when others then if position('공급사 또는 운영사만 바꿀' in sqlerrm) = 0 then raise exception 'B2 예상 밖 결과: %', sqlerrm; end if; raise notice 'B2 막힘(기대 오류): %', sqlerrm; end $$;
reset role;
select pg_temp.as_user('b1'); set role authenticated;
do $$ begin perform mall_builder_product_reseller_approval_set('00000000-0000-0000-0000-0000000000d9', true); raise exception 'B3 공급사가 본사 상품 — 통과됨(문제)'; exception when others then if position('공급사 또는 운영사만 바꿀' in sqlerrm) = 0 then raise exception 'B3 예상 밖 결과: %', sqlerrm; end if; raise notice 'B3 막힘(기대 오류): %', sqlerrm; end $$;
select 'B4' t, mall_builder_product_reseller_approval_set(:'pid', true) v; -- t
reset role;
select pg_temp.as_user('a1'); set role authenticated;
select 'B5' t, mall_builder_product_reseller_approval_set('00000000-0000-0000-0000-0000000000d9', true) v; -- t
reset role;

-- C 승인 전: R1 P 픽·상품 링크 막힘, 몰 첫 화면 링크는 됨, 접근표 P 승인 필요·none·판매 불가
select pg_temp.as_user('f1'); set role authenticated;
do $$ begin perform mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', (select id from mall_builder_products where name = '티셔츠')); raise exception 'C1 승인 전 픽 — 통과됨(문제)'; exception when others then if position('아직 판매할 수 없습니다' in sqlerrm) = 0 then raise exception 'C1 예상 밖 결과: %', sqlerrm; end if; raise notice 'C1 막힘(기대 오류): %', sqlerrm; end $$;
do $$ begin perform mall_builder_reseller_link_make('00000000-0000-0000-0000-00000000005a', (select id from mall_builder_products where name = '티셔츠')); raise exception 'C2 승인 전 링크 — 통과됨(문제)'; exception when others then if position('아직 판매할 수 없습니다' in sqlerrm) = 0 then raise exception 'C2 예상 밖 결과: %', sqlerrm; end if; raise notice 'C2 막힘(기대 오류): %', sqlerrm; end $$;
select 'C3 첫 화면 링크' t, length(mall_builder_reseller_link_make('00000000-0000-0000-0000-00000000005a', null)) len; -- 7
select 'C4' t, approval_required, request_status, can_sell from mall_builder_reseller_sale_access('00000000-0000-0000-0000-00000000005a') where product_id = :'pid'; -- t none f

-- D 요청: R1 → P 대기(메모 저장)
select 'D1' t, mall_builder_reseller_sale_request('00000000-0000-0000-0000-00000000005a', :'pid', '  인스타 공구 예정  ') v; -- pending
select 'D2' t, status, note from mall_builder_reseller_sale_requests; -- pending 인스타 공구 예정
do $$ begin perform mall_builder_reseller_sale_decide((select id from mall_builder_reseller_sale_requests limit 1), 'approve', null); raise exception 'D3 리셀러 스스로 승인 — 통과됨(문제)'; exception when others then if position('공급사 또는 운영사만 처리' in sqlerrm) = 0 then raise exception 'D3 예상 밖 결과: %', sqlerrm; end if; raise notice 'D3 막힘(기대 오류): %', sqlerrm; end $$;
reset role;
select id as qid from mall_builder_reseller_sale_requests where product_id = :'pid' \gset
select set_config('t.qid', :'qid', false);

-- E 처리: b2 막힘, b1 사유 없는 거절 막힘 → 사유 있는 거절 → R1 다시 요청(사유 지워짐) → b1 승인 → 다시 승인 막힘
select pg_temp.as_user('b2'); set role authenticated;
do $$ begin perform mall_builder_reseller_sale_decide(current_setting('t.qid')::uuid, 'approve', null); raise exception 'E1 다른 공급사 — 통과됨(문제)'; exception when others then if position('공급사 또는 운영사만 처리' in sqlerrm) = 0 then raise exception 'E1 예상 밖 결과: %', sqlerrm; end if; raise notice 'E1 막힘(기대 오류): %', sqlerrm; end $$;
select 'E2 다른 공급사가 보는 요청' t, 1 / ((select count(*) from mall_builder_reseller_sale_requests) = 0)::int ok; -- 기대 0
reset role;
select pg_temp.as_user('b1'); set role authenticated;
select 'E3 공급사가 보는 요청' t, 1 / ((select count(*) from mall_builder_reseller_sale_requests) = 1)::int ok; -- 기대 1
do $$ begin perform mall_builder_reseller_sale_decide((select id from mall_builder_reseller_sale_requests limit 1), 'reject', '  '); raise exception 'E4 사유 없는 거절 — 통과됨(문제)'; exception when others then if position('거절 사유' in sqlerrm) = 0 then raise exception 'E4 예상 밖 결과: %', sqlerrm; end if; raise notice 'E4 막힘(기대 오류): %', sqlerrm; end $$;
select 'E5' t, mall_builder_reseller_sale_decide(:'qid', 'reject', '채널 확인 필요') v; -- rejected
reset role;
select pg_temp.as_user('f1'); set role authenticated;
select 'E6' t, request_status, reply, can_sell from mall_builder_reseller_sale_access('00000000-0000-0000-0000-00000000005a') where product_id = :'pid'; -- rejected 채널 확인 필요 f
select 'E7 다시 요청' t, mall_builder_reseller_sale_request('00000000-0000-0000-0000-00000000005a', :'pid', null) v; -- pending
select 'E8' t, status, reply is null no_reply, note from mall_builder_reseller_sale_requests; -- pending t 인스타 공구 예정
reset role;
select pg_temp.as_user('b1'); set role authenticated;
select 'E9' t, mall_builder_reseller_sale_decide(:'qid', 'approve', null) v; -- approved
do $$ begin perform mall_builder_reseller_sale_decide((select id from mall_builder_reseller_sale_requests limit 1), 'approve', null); raise exception 'E10 다시 승인 — 통과됨(문제)'; exception when others then if position('이미 승인된 요청' in sqlerrm) = 0 then raise exception 'E10 예상 밖 결과: %', sqlerrm; end if; raise notice 'E10 막힘(기대 오류): %', sqlerrm; end $$;
reset role;

-- F 승인 뒤: R1 P 픽·링크 됨, 이미 승인인데 다시 요청해도 승인 유지
select pg_temp.as_user('f1'); set role authenticated;
select 'F1' t, mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', :'pid') v; -- t
select 'F2 링크' t, length(mall_builder_reseller_link_make('00000000-0000-0000-0000-00000000005a', :'pid')) len; -- 7
select 'F3' t, mall_builder_reseller_sale_request('00000000-0000-0000-0000-00000000005a', :'pid', null) v; -- approved
reset role;

-- G 리워드: T-1 R1(티셔츠 1 + 컵 2, 컵은 승인 필요·요청 없음) → 티셔츠만 10,000×(10+2)%=1,200, 컵 0줄
--          T-2 R2(티셔츠 1, R2는 요청 없음) → 0줄
select pg_temp.ord(1, 'scn=RSLR01', jsonb_build_array(jsonb_build_object('pid', :'pid', 'name', '티셔츠', 'qty', 1, 'line', 10000), jsonb_build_object('pid', '00000000-0000-0000-0000-0000000000d9', 'name', '본사 컵', 'qty', 2, 'line', 10000))) as o1 \gset
update mall_builder_orders set status = 'paid' where id = :'o1';
select pg_temp.ord(2, 'scn=RSLR02', jsonb_build_array(jsonb_build_object('pid', :'pid', 'name', '티셔츠', 'qty', 1, 'line', 10000))) as o2 \gset
update mall_builder_orders set status = 'paid' where id = :'o2';
select 'G1' t, name_snapshot, amount, status from mall_builder_reseller_rewards where order_id = :'o1' order by name_snapshot; -- 티셔츠 1200 pending (1줄)
select 'G2 R2 리워드 줄' t, 1 / ((select count(*) from mall_builder_reseller_rewards where order_id = :'o2') = 0)::int ok; -- 기대 0
-- H 운영사도 처리: R1 컵 요청 → a1 승인 → 컵 픽 됨
select pg_temp.as_user('f1'); set role authenticated;
select 'H1' t, mall_builder_reseller_sale_request('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000d9', null) v; -- pending
reset role;
select id as hq from mall_builder_reseller_sale_requests where product_id = '00000000-0000-0000-0000-0000000000d9' \gset
select set_config('t.hq', :'hq', false);
select pg_temp.as_user('b1'); set role authenticated;
do $$ begin perform mall_builder_reseller_sale_decide(current_setting('t.hq')::uuid, 'approve', null); raise exception 'H2 공급사가 본사 상품 처리 — 통과됨(문제)'; exception when others then if position('공급사 또는 운영사만 처리' in sqlerrm) = 0 then raise exception 'H2 예상 밖 결과: %', sqlerrm; end if; raise notice 'H2 막힘(기대 오류): %', sqlerrm; end $$;
reset role;
select pg_temp.as_user('a1'); set role authenticated;
select 'H3' t, mall_builder_reseller_sale_decide(:'hq', 'approve', null) v; -- approved
select 'H4 운영사가 보는 요청' t, 1 / ((select count(*) from mall_builder_reseller_sale_requests) = 2)::int ok; -- 기대 2
reset role;
select pg_temp.as_user('f1'); set role authenticated;
select 'H5' t, mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000d9') v; -- t
reset role;

-- I 승인 취소: 사유 없음 막힘 → 취소 → 픽 끄기는 됨, 다시 켜기 막힘
select pg_temp.as_user('b1'); set role authenticated;
do $$ begin perform mall_builder_reseller_sale_decide((select id from mall_builder_reseller_sale_requests where status = 'approved' and product_id <> '00000000-0000-0000-0000-0000000000d9'), 'revoke', null); raise exception 'I1 사유 없는 취소 — 통과됨(문제)'; exception when others then if position('취소 사유' in sqlerrm) = 0 then raise exception 'I1 예상 밖 결과: %', sqlerrm; end if; raise notice 'I1 막힘(기대 오류): %', sqlerrm; end $$;
select 'I2' t, mall_builder_reseller_sale_decide(:'qid', 'revoke', '정책 위반') v; -- revoked
reset role;
select pg_temp.as_user('f1'); set role authenticated;
select 'I3 끄기' t, mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', :'pid') v; -- f
do $$ begin perform mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', (select id from mall_builder_products where name = '티셔츠')); raise exception 'I4 취소 뒤 다시 켜기 — 통과됨(문제)'; exception when others then if position('아직 판매할 수 없습니다' in sqlerrm) = 0 then raise exception 'I4 예상 밖 결과: %', sqlerrm; end if; raise notice 'I4 막힘(기대 오류): %', sqlerrm; end $$;
reset role;

-- J 승인 필요 끄기: b1 끔 → R2도 바로 픽 됨, R2 새 주문 리워드 생김(10,000×10%=1,000)
select pg_temp.as_user('b1'); set role authenticated;
select 'J1' t, mall_builder_product_reseller_approval_set(:'pid', false) v; -- f
reset role;
select pg_temp.as_user('f2'); set role authenticated;
select 'J2' t, mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', :'pid') v; -- t
select 'J3 R2가 보는 요청' t, 1 / ((select count(*) from mall_builder_reseller_sale_requests) = 0)::int ok; -- 기대 0
reset role;
select pg_temp.ord(3, 'scn=RSLR02', jsonb_build_array(jsonb_build_object('pid', :'pid', 'name', '티셔츠', 'qty', 1, 'line', 10000))) as o3 \gset
update mall_builder_orders set status = 'paid' where id = :'o3';
select 'J4' t, amount from mall_builder_reseller_rewards where order_id = :'o3'; -- 1000

-- K 구매자(비리셀러) 막힘·안 보임, 비로그인 막힘
select pg_temp.as_user('f4'); set role authenticated;
select 'K1 구매자가 보는 요청' t, 1 / ((select count(*) from mall_builder_reseller_sale_requests) = 0)::int ok; -- 기대 0
do $$ begin perform * from mall_builder_reseller_sale_access('00000000-0000-0000-0000-00000000005a'); raise exception 'K2 구매자 접근표 — 통과됨(문제)'; exception when others then if position('활동 중인 리셀러만 볼 수' in sqlerrm) = 0 then raise exception 'K2 예상 밖 결과: %', sqlerrm; end if; raise notice 'K2 막힘(기대 오류): %', sqlerrm; end $$;
reset role;
set role anon;
do $$ begin perform mall_builder_reseller_sale_request('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000d9', null); raise exception 'K3 비로그인 요청 — 통과됨(문제)'; exception when others then if position('mall_builder_reseller_sale_request' in sqlerrm) = 0 then raise exception 'K3 예상 밖 결과: %', sqlerrm; end if; raise notice 'K3 막힘(기대 오류): %', sqlerrm; end $$;
reset role;

-- L 다른 몰 섞임 방지: 몰 scn2(대표 b2, 상품 X 승인 필요). scn의 리셀러·공급사는 scn2 상품을 건드리지 못함
insert into mall_builder_stores (id, name, owner_id, slug, status) values ('00000000-0000-0000-0000-00000000005b','다른몰','00000000-0000-0000-0000-0000000000b2','scn2','active');
insert into mall_builder_store_staff (store_id, user_id, role) values ('00000000-0000-0000-0000-00000000005b','00000000-0000-0000-0000-0000000000b2','owner');
insert into mall_builder_products (id, store_id, name, base_price, reward_rate, reseller_approval, status, approval) values ('00000000-0000-0000-0000-0000000000d8','00000000-0000-0000-0000-00000000005b','다른몰 상품',7000,5,true,'on_sale','approved');
select pg_temp.as_user('f1'); set role authenticated;
do $$ begin perform mall_builder_reseller_sale_request('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000d8', null); raise exception 'L1 내 몰 이름으로 남의 몰 상품 요청 — 통과됨(문제)'; exception when others then if position('판매 중인 이 몰 상품만' in sqlerrm) = 0 then raise exception 'L1 예상 밖 결과: %', sqlerrm; end if; raise notice 'L1 막힘(기대 오류): %', sqlerrm; end $$;
do $$ begin perform mall_builder_reseller_sale_request('00000000-0000-0000-0000-00000000005b', '00000000-0000-0000-0000-0000000000d8', null); raise exception 'L2 리셀러 아닌 몰 요청 — 통과됨(문제)'; exception when others then if position('활동 중인 리셀러만 요청' in sqlerrm) = 0 then raise exception 'L2 예상 밖 결과: %', sqlerrm; end if; raise notice 'L2 막힘(기대 오류): %', sqlerrm; end $$;
do $$ begin perform mall_builder_reseller_pick_toggle('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000d8'); raise exception 'L3 남의 몰 상품 픽 — 통과됨(문제)'; exception when others then if position('판매 중인 상품만 픽' in sqlerrm) = 0 then raise exception 'L3 예상 밖 결과: %', sqlerrm; end if; raise notice 'L3 막힘(기대 오류): %', sqlerrm; end $$;
reset role;
select pg_temp.as_user('b1'); set role authenticated;
do $$ begin perform mall_builder_product_reseller_approval_set('00000000-0000-0000-0000-0000000000d8', false); raise exception 'L4 다른 몰 상품 켜기·끄기 — 통과됨(문제)'; exception when others then if position('공급사 또는 운영사만 바꿀' in sqlerrm) = 0 then raise exception 'L4 예상 밖 결과: %', sqlerrm; end if; raise notice 'L4 막힘(기대 오류): %', sqlerrm; end $$;
reset role;
select pg_temp.as_user('a1'); set role authenticated;
do $$ begin perform mall_builder_product_reseller_approval_set('00000000-0000-0000-0000-0000000000d8', false); raise exception 'L5 다른 몰 운영사 — 통과됨(문제)'; exception when others then if position('공급사 또는 운영사만 바꿀' in sqlerrm) = 0 then raise exception 'L5 예상 밖 결과: %', sqlerrm; end if; raise notice 'L5 막힘(기대 오류): %', sqlerrm; end $$;
reset role;
-- L6 다른 몰에 실제 요청 1줄을 만든 뒤 역할별 행 수: scn 운영사 a1 0 · scn 공급사 b1 0 · scn2 운영사 b2 1 · scn2 요청자 f2 1(자기 것)
insert into mall_builder_store_customers (id, store_id, user_id, name, phone) values ('00000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-00000000005b','00000000-0000-0000-0000-0000000000f2','다른몰 리셀러','010-3333-4444');
insert into mall_builder_resellers (id, store_id, customer_id, code, rate, active) values ('00000000-0000-0000-0000-0000000000e3','00000000-0000-0000-0000-00000000005b','00000000-0000-0000-0000-0000000000c3','OTHER1',1,true);
select pg_temp.as_user('f2'); set role authenticated;
select 'L6a' t, mall_builder_reseller_sale_request('00000000-0000-0000-0000-00000000005b', '00000000-0000-0000-0000-0000000000d8', null) v; -- pending
select 'L6b f2가 보는 scn2 요청' t, 1 / ((select count(*) from mall_builder_reseller_sale_requests where store_id = '00000000-0000-0000-0000-00000000005b') = 1)::int ok;
reset role;
select pg_temp.as_user('b2'); set role authenticated;
select 'L6c scn2 운영사' t, 1 / ((select count(*) from mall_builder_reseller_sale_requests where store_id = '00000000-0000-0000-0000-00000000005b') = 1)::int ok;
select 'L6d scn2 운영사가 보는 scn 요청' t, 1 / ((select count(*) from mall_builder_reseller_sale_requests where store_id = '00000000-0000-0000-0000-00000000005a') = 0)::int ok;
reset role;
select pg_temp.as_user('b1'); set role authenticated;
select 'L6e scn 공급사가 보는 scn2 요청' t, 1 / ((select count(*) from mall_builder_reseller_sale_requests where store_id = '00000000-0000-0000-0000-00000000005b') = 0)::int ok;
reset role;
select pg_temp.as_user('a1'); set role authenticated;
select 'L6f scn 운영사가 보는 scn2 요청' t, 1 / ((select count(*) from mall_builder_reseller_sale_requests where store_id = '00000000-0000-0000-0000-00000000005b') = 0)::int ok;
reset role;
select 'L7 scn2 상품 그대로' t, reseller_approval from mall_builder_products where id = '00000000-0000-0000-0000-0000000000d8'; -- t

-- M 다시 보내기(재시도): 같은 요청 두 번 → 한 줄·대기, 켜기 두 번 → 그대로, 리워드 결제 이벤트 두 번 → 한 줄
update mall_builder_products set reseller_approval = true where id = '00000000-0000-0000-0000-0000000000d9';
select pg_temp.as_user('f2'); set role authenticated;
select 'M1' t, mall_builder_reseller_sale_request('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000d9', 'a') v; -- pending
select 'M2' t, mall_builder_reseller_sale_request('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000d9', 'a') v; -- pending
select 'M3 R2 컵 요청 줄' t, 1 / ((select count(*) from mall_builder_reseller_sale_requests where product_id = '00000000-0000-0000-0000-0000000000d9') = 1)::int ok; -- 기대 1
reset role;
select pg_temp.as_user('a1'); set role authenticated;
select 'M4' t, mall_builder_product_reseller_approval_set('00000000-0000-0000-0000-0000000000d9', true) a, mall_builder_product_reseller_approval_set('00000000-0000-0000-0000-0000000000d9', true) b; -- t t
reset role;
select mall_builder_private.reward_make(:'o3');
select 'M5 T-3 리워드 줄(다시 만들기 뒤)' t, 1 / ((select count(*) from mall_builder_reseller_rewards where order_id = :'o3') = 1)::int ok; -- 기대 1