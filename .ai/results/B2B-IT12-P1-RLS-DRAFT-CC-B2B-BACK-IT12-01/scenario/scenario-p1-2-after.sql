-- B2B-IT12-P1-RLS-DRAFT 시나리오 2/2 — 회수 SQL 적용 뒤(같은 시험 DB, 시나리오 1 다음). 작성 시점 NOT_RUN.
\set ON_ERROR_STOP 1
\set S '00000000-0000-0000-0000-00000000005a'
\set T '00000000-0000-0000-0000-00000000005b'
\set U '00000000-0000-0000-0000-00000000005c'
\set g_vip '00000000-0000-0000-0000-0000000000d1'
\set cust '00000000-0000-0000-0000-0000000000e9'
select id as g_cons from mall_builder_customer_grades where store_id = :'S' and code = 'consumer' \gset

-- R 정책 상태
select 'R0' t, 1 / (not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'mall_builder_customer_grades' and policyname = 'mall_builder_customer_grades_write'))::int ok; -- 쓰기 정책 없음
select 'R0b' t, 1 / ((select count(*) from pg_policies where schemaname = 'public' and tablename = 'mall_builder_customer_grades') = 1
                     and exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'mall_builder_customer_grades' and policyname = 'mall_builder_customer_grades_read' and cmd = 'SELECT'))::int ok; -- 읽기 정책만 남음
select 'R0c' t, 1 / ((select relrowsecurity and not relforcerowsecurity from pg_class where oid = 'public.mall_builder_customer_grades'::regclass))::int ok;

-- R1 읽기 그대로(역할 8개 × 몰 3개, 회수 전 기준값과 같음)
select 'R1' t, 1 / (qa_p1.reads() = (select v from qa_p1.snap where k = 'reads'))::int ok;

-- W 직접 쓰기: 대표 포함 모든 역할이 막힘. update·delete 0행, insert·upsert 42501
select 'W1' t, qa_p1.direct_write('a1') r;   -- S·U 대표
select 'W2' t, qa_p1.direct_write('c1') r;   -- customers 직원
select 'W3' t, qa_p1.direct_write('b2') r;   -- products 직원
select 'W4' t, qa_p1.direct_write('f2') r;   -- 권한 없는 직원(회수 전 B2에서는 쓸 수 있었음)
select 'W5' t, qa_p1.direct_write('e1') r;   -- 내보낸 직원
select 'W6' t, qa_p1.direct_write('a2') r;   -- 다른 몰 대표
select 'W7' t, qa_p1.direct_write('c9') r;   -- 구매 회원
select 'W8' t, qa_p1.direct_write('anon') r; -- 비로그인
select 'Wv' t, 1 / (qa_p1.fp() = (select v from qa_p1.snap where k = 'fp'))::int ok; -- 표 내용 그대로

-- E1(0118 시나리오 E1·E1v 개정판): 3단계 뒤 customers 직원의 직접 적립률 update는 0행, 값 그대로
select qa_p1.as_user('c1'); set role authenticated;
with u as (update mall_builder_customer_grades set point_rate = 2 where id = :'g_vip' returning 1)
select 'E1' t, 1 / ((select count(*) from u) = 0)::int ok;
reset role;
select 'E1v' t, 1 / ((select point_rate = 3.0 from mall_builder_customer_grades where id = :'g_vip'))::int ok;

-- D 정의자 함수 경로는 그대로 동작(권한 검사도 그대로)
select qa_p1.as_user('a1'); set role authenticated;
select mall_builder_grade_save(:'S', null, '골드', false, 30, 5) as g_gold \gset
reset role;
select 'D1' t, 1 / ((select count(*) from mall_builder_customer_grades where id = :'g_gold' and store_id = :'S' and name = '골드' and rank = 30 and default_discount_rate = 5) = 1)::int ok; -- 대표 새 등급

select qa_p1.as_user('c1'); set role authenticated;
select 'D2' t, 1 / ((mall_builder_grade_save(:'S', :'g_gold', '골드2', false, 31, 6) = :'g_gold'::uuid))::int ok;
reset role;
select 'D2v' t, 1 / ((select name = '골드2' and rank = 31 and default_discount_rate = 6 from mall_builder_customer_grades where id = :'g_gold'))::int ok; -- customers 직원 수정

select qa_p1.as_user('b2'); set role authenticated;
select qa_p1.deny('D3', format('select public.mall_builder_grade_save(%L, null, %L, false, 32, 0)', :'S', '실버'), '등급 관리는'); -- products 직원 거부
reset role;

select qa_p1.as_user('c1'); set role authenticated;
select 'D4' t, 1 / ((mall_builder_grade_point_rates_save(:'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_gold', 'rate', 2.5))) ->> 'changed')::int = 1)::int ok;
reset role;
select 'D4v' t, 1 / ((select point_rate = 2.5 from mall_builder_customer_grades where id = :'g_gold'))::int ok; -- 0118 경로

select qa_p1.as_user('f2'); set role authenticated;
select qa_p1.deny('D5', format('select public.mall_builder_grade_point_rates_save(%L, %L::jsonb)', :'S', jsonb_build_array(jsonb_build_object('grade_id', :'g_gold', 'rate', 1))::text), '등급 적립률은'); -- 권한 없는 직원 거부
reset role;

select qa_p1.as_user('c1'); set role authenticated;
select mall_builder_customer_set_grade(:'cust', :'g_gold');
reset role;
select 'D6' t, 1 / ((select grade_id = :'g_gold'::uuid from mall_builder_store_customers where id = :'cust'))::int ok; -- 유저 등급 바꾸기

select qa_p1.as_user('c1'); set role authenticated;
select qa_p1.deny('D7', format('select public.mall_builder_grade_delete(%L)', :'g_gold'), '이 등급을 쓰는'); -- 쓰는 유저가 있으면 삭제 거부
select mall_builder_customer_set_grade(:'cust', :'g_cons');
select mall_builder_grade_delete(:'g_gold');
reset role;
select 'D8' t, 1 / ((select count(*) from mall_builder_customer_grades where id = :'g_gold') = 0)::int ok; -- 등급 삭제

select qa_p1.as_user('b2'); set role authenticated;
select qa_p1.deny('D9', format('select public.mall_builder_grade_delete(%L)', :'g_vip'), '등급을 찾을 수 없습니다'); -- products 직원 삭제 거부
reset role;

select qa_p1.as_user('a1'); set role authenticated;
select 'D10' t, mall_builder_copy_store_setup(:'U', :'S', array['grades']) r;
reset role;
select 'D10v' t, 1 / ((select string_agg(code || '=' || coalesce(point_rate::text, 'null'), ',' order by rank) from mall_builder_customer_grades where store_id = :'U')
                     = (select string_agg(code || '=' || coalesce(point_rate::text, 'null'), ',' order by rank) from mall_builder_customer_grades where store_id = :'S'))::int ok; -- 몰 설정 복사(등급)

select qa_p1.as_user('c1'); set role authenticated;
select qa_p1.deny('D11', format('select public.mall_builder_copy_store_setup(%L, %L, array[%L])', :'U', :'S', 'grades'), '두 몰 모두'); -- 대표 아닌 직원 복사 거부
reset role;

-- D12 몰 생성 트리거: 정의자 트리거 함수이고 소유자가 RLS를 거치지 않는다(실행 경로는 관리자 전용 몰 생성 RPC라 여기서는 목록 확인)
select 'D12' t, 1 / ((select p.prosecdef and (p.proowner = c.relowner or r.rolsuper or r.rolbypassrls)
                      from pg_proc p join pg_roles r on r.oid = p.proowner, pg_class c
                      where p.oid = 'public.mall_builder_stores_default_grades()'::regprocedure and c.oid = 'public.mall_builder_customer_grades'::regclass))::int ok;

-- 다른 몰은 정의자 경로 시험 뒤에도 그대로
select 'Z1' t, 1 / ((select count(*) from mall_builder_customer_grades where store_id = :'T') = 2)::int ok;
select qa_p1.as_user(null);
select '끝2' t, 'scenario-p1-2 모든 항목 통과' msg;
