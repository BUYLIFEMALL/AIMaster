-- 0118 등급별 적립률 저장 RPC 시나리오(로컬 Docker 전용, 단독 — 0118까지 적용한 빈 시험 DB). B2B-IT12-GRADE-DIRECT-WRITE-P1
-- 몰 S(대표 a1)·몰 T(대표 a2). S 직원: c1{customers}, b2{products}, f2{}, e1{customers, 내보냄}. 기대값은 줄 끝 주석,
-- 「통과됨(문제)」나 「예상 밖 결과」가 하나라도 나오면 실패. 0으로 나누기(division by zero)도 실패.
-- 2026-11-28 작성 시점: 지정된 일회성 qa_ DB가 없어 실행하지 않음(NOT_RUN). check-0118-local.mjs --db 로 실행.
\set ON_ERROR_STOP 1
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000' || x)::uuid, x || '@x.test' from unnest(array['a1','a2','c1','b2','f2','e1']) x;
insert into public.profiles (id, email) select ('00000000-0000-0000-0000-0000000000' || x)::uuid, x || '@x.test' from unnest(array['a1','a2','c1','b2','f2','e1']) x;
insert into mall_builder_stores (id, name, owner_id, slug, status) values
 ('00000000-0000-0000-0000-00000000005a','시험몰','00000000-0000-0000-0000-0000000000a1','scn','active'),
 ('00000000-0000-0000-0000-00000000005b','다른몰','00000000-0000-0000-0000-0000000000a2','scn2','active');
insert into mall_builder_store_staff (store_id, user_id, role, perms, removed_at) values
 ('00000000-0000-0000-0000-00000000005a','00000000-0000-0000-0000-0000000000a1','owner','{}',null),
 ('00000000-0000-0000-0000-00000000005b','00000000-0000-0000-0000-0000000000a2','owner','{}',null),
 ('00000000-0000-0000-0000-00000000005a','00000000-0000-0000-0000-0000000000c1','staff','{"customers":true}',null),
 ('00000000-0000-0000-0000-00000000005a','00000000-0000-0000-0000-0000000000b2','staff','{"products":true}',null),
 ('00000000-0000-0000-0000-00000000005a','00000000-0000-0000-0000-0000000000f2','staff','{}',null),
 ('00000000-0000-0000-0000-00000000005a','00000000-0000-0000-0000-0000000000e1','staff','{"customers":true}',now());
-- 기본 등급(일반·사업자)은 몰 생성 트리거가 만든다. S에 VIP(기존 적립률 3.0) 하나 더
insert into mall_builder_customer_grades (id, store_id, code, name, rank, is_business, point_rate) values
 ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-00000000005a','cons_vip','VIP',20,false,3.0);
select id as g_cons from mall_builder_customer_grades where store_id = '00000000-0000-0000-0000-00000000005a' and code = 'consumer' \gset
select id as g_biz from mall_builder_customer_grades where store_id = '00000000-0000-0000-0000-00000000005a' and code = 'business' \gset
select id as g_other from mall_builder_customer_grades where store_id = '00000000-0000-0000-0000-00000000005b' and code = 'consumer' \gset
\set g_vip '00000000-0000-0000-0000-0000000000d1'
\set S '00000000-0000-0000-0000-00000000005a'
grant usage on schema public to authenticated;

create or replace function pg_temp.as_user(p text) returns void language sql as $f$ select set_config('request.jwt.claim.sub', case when p is null then '' else '00000000-0000-0000-0000-0000000000' || p end, false) $f$;
-- 거부되어야 하는 호출: 기대 문구가 오류에 없으면 실패
create or replace function pg_temp.deny(p_label text, p_sql text, p_msg text) returns void language plpgsql as $f$
begin
  execute p_sql;
  raise exception '% — 통과됨(문제)', p_label;
exception when others then
  if position(p_msg in sqlerrm) = 0 then raise exception '% 예상 밖 결과: %', p_label, sqlerrm; end if;
  raise notice '% 막힘(기대 오류): %', p_label, sqlerrm;
end $f$;
-- S 등급 적립률 지문(순서대로 「이름=값」)
create or replace function pg_temp.rates() returns text language sql as $f$
  select string_agg(name || '=' || coalesce(point_rate::text, 'null'), ',' order by rank) from public.mall_builder_customer_grades where store_id = '00000000-0000-0000-0000-00000000005a'
$f$;

-- 0) 권한 상태: 이 파일은 표 권한·정책을 바꾸지 않는다. 함수 실행 권한은 authenticated만
select '0a' t, 1 / (not has_function_privilege('anon', 'public.mall_builder_grade_point_rates_save(uuid,jsonb)', 'execute')
                    and has_function_privilege('authenticated', 'public.mall_builder_grade_point_rates_save(uuid,jsonb)', 'execute'))::int ok;
select '0b' t, 1 / (not has_function_privilege('authenticated', 'mall_builder_private.grade_point_rates_parse(jsonb)', 'execute')
                    and not has_function_privilege('anon', 'mall_builder_private.grade_point_rates_parse(jsonb)', 'execute'))::int ok;
select '0c' t, 1 / (select count(*) = 1 from pg_policies where tablename = 'mall_builder_customer_grades' and policyname = 'mall_builder_customer_grades_write')::int ok; -- 3단계 전이라 그대로
select '0d' t, 1 / (pg_temp.rates() = '일반=null,사업자=null,VIP=3.0')::int ok;

-- A 정상: 대표 a1이 세 등급 저장 → 바뀐 2줄
select pg_temp.as_user('a1'); set role authenticated;
select 'A1' t, mall_builder_grade_point_rates_save(:'S', jsonb_build_array(
  jsonb_build_object('grade_id', :'g_cons', 'rate', 1.5), jsonb_build_object('grade_id', :'g_biz', 'rate', null), jsonb_build_object('grade_id', :'g_vip', 'rate', 5))) r; -- {"total": 3, "changed": 2}
reset role;
select 'A1v' t, 1 / (pg_temp.rates() = '일반=1.5,사업자=null,VIP=5.0')::int ok;
-- A2 같은 값 다시 → changed 0(오류 아님)
select pg_temp.as_user('a1'); set role authenticated;
select 'A2' t, 1 / ((mall_builder_grade_point_rates_save(:'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 1.5))) ->> 'changed')::int = 0)::int ok;
reset role;
-- A3 유저 권한 직원 c1: null로 되돌리기(기존 의미 「몰 기본」) → changed 1
select pg_temp.as_user('c1'); set role authenticated;
select 'A3' t, 1 / ((mall_builder_grade_point_rates_save(:'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_vip', 'rate', null))) ->> 'changed')::int = 1)::int ok;
reset role;
select 'A3v' t, 1 / (pg_temp.rates() = '일반=1.5,사업자=null,VIP=null')::int ok;
-- A4 경계값 0과 50, 소수 첫째 자리
select pg_temp.as_user('c1'); set role authenticated;
select 'A4' t, 1 / ((mall_builder_grade_point_rates_save(:'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 0), jsonb_build_object('grade_id', :'g_biz', 'rate', 50), jsonb_build_object('grade_id', :'g_vip', 'rate', 12.3))) ->> 'changed')::int = 3)::int ok;
reset role;
select 'A4v' t, 1 / (pg_temp.rates() = '일반=0.0,사업자=50.0,VIP=12.3')::int ok;

-- B 권한 거부(자료 그대로)
select pg_temp.as_user('b2'); set role authenticated;
select pg_temp.deny('B1 상품 권한만 직원', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 9))), '유저 권한이 있는 운영사만');
select pg_temp.as_user('f2');
select pg_temp.deny('B2 권한 없는 직원', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 9))), '유저 권한이 있는 운영사만');
select pg_temp.as_user('e1');
select pg_temp.deny('B3 내보낸 직원', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 9))), '유저 권한이 있는 운영사만');
select pg_temp.as_user('a2');
select pg_temp.deny('B4 다른 몰 대표', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 9))), '유저 권한이 있는 운영사만');
select pg_temp.as_user(null);
select pg_temp.deny('B5 로그인 안 함', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 9))), '유저 권한이 있는 운영사만');
reset role;
set role anon;
select pg_temp.deny('B6 anon 실행', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 9))), 'permission denied');
reset role;
select 'Bv' t, 1 / (pg_temp.rates() = '일반=0.0,사업자=50.0,VIP=12.3')::int ok;

-- C 전체 실패(한 줄이라도 틀리면 아무 줄도 안 바뀜) — 대표로 시도
select pg_temp.as_user('a1'); set role authenticated;
select pg_temp.deny('C1 다른 몰 등급 섞임', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 7), jsonb_build_object('grade_id', :'g_other', 'rate', 7))), '등급을 찾을 수 없습니다');
select pg_temp.deny('C2 없는 등급', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 7), jsonb_build_object('grade_id', '00000000-0000-0000-0000-0000000000ff', 'rate', 7))), '등급을 찾을 수 없습니다');
select pg_temp.deny('C3 같은 등급 두 번', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 7), jsonb_build_object('grade_id', :'g_cons', 'rate', 8))), '같은 등급이 두 번');
select pg_temp.deny('C4 50 초과', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 7), jsonb_build_object('grade_id', :'g_biz', 'rate', 50.1))), '0~50%');
select pg_temp.deny('C5 음수', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', -1))), '0~50%');
select pg_temp.deny('C6 소수 둘째 자리', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 1.25))), '0~50%');
select pg_temp.deny('C7 글자 값', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', '7'))), '0~50%');
select pg_temp.deny('C8 빈 목록', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', '[]'), '1~20개');
select pg_temp.deny('C9 목록 아님', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', '{"grade_id":"x"}'), '모양이 올바르지 않습니다');
select pg_temp.deny('C10 칸 이름 틀림', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 7, 'store_id', :'S'))), '모양이 올바르지 않습니다');
select pg_temp.deny('C11 등급 id 모양 오류', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', '[{"grade_id":"abc","rate":1}]'), '등급을 찾을 수 없습니다');
select pg_temp.deny('C12 21줄', format('select mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', (select jsonb_agg(jsonb_build_object('grade_id', gen_random_uuid(), 'rate', 1)) from generate_series(1, 21))), '1~20개');
select pg_temp.deny('C13 몰 id 없음', format('select mall_builder_grade_point_rates_save(null, %L::jsonb)', jsonb_build_array(jsonb_build_object('grade_id', :'g_cons', 'rate', 7))), '유저 권한이 있는 운영사만');
reset role;
select 'Cv' t, 1 / (pg_temp.rates() = '일반=0.0,사업자=50.0,VIP=12.3')::int ok; -- C1~C13 뒤에도 그대로
select 'Cw' t, 1 / ((select point_rate is null from mall_builder_customer_grades where id = :'g_other'))::int ok; -- 다른 몰 등급도 그대로

-- D 다른 칸은 건드리지 않음(이름·할인율·구분·순서)
select 'D1' t, 1 / (select count(*) = 3 from mall_builder_customer_grades where store_id = :'S' and default_discount_rate = 0 and name in ('일반','사업자','VIP'))::int ok;

-- E 지금 배포된 앱의 직접 쓰기(0010 정책)는 3단계 전이라 그대로 동작 — 되돌림 트랜잭션 안에서 확인만
begin;
select pg_temp.as_user('c1'); set role authenticated;
update mall_builder_customer_grades set point_rate = 2 where id = :'g_vip';
reset role;
select 'E1' t, 1 / ((select point_rate = 2 from mall_builder_customer_grades where id = :'g_vip'))::int ok;
rollback;
select 'E1v' t, 1 / (pg_temp.rates() = '일반=0.0,사업자=50.0,VIP=12.3')::int ok;
select '끝' t, 'scenario-0118 모든 항목 통과' msg;
