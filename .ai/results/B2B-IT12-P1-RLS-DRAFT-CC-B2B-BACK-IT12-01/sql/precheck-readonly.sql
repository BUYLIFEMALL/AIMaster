-- B2B-IT12-P1-RLS-DRAFT — 회수 전후 읽기 전용 점검(select만, 쓰기 0). 운영은 Master 순번에서만 실행한다.
-- 각 줄 ok가 true여야 회수를 적용할 수 있다. 회수 뒤에 다시 돌리면 p4만 바뀐다(정책 2→1, 쓰기 정책 없음).
select 'p1 선행 함수' k, count(*) filter (where to_regprocedure(s) is not null) = 8 ok, string_agg(s, ', ') filter (where to_regprocedure(s) is null) missing
from unnest(array[
  'public.mall_builder_staff_can(uuid,text)', 'public.mall_builder_is_store_staff(uuid)',
  'public.mall_builder_grade_save(uuid,uuid,text,boolean,integer,integer)', 'public.mall_builder_grade_delete(uuid)',
  'public.mall_builder_customer_set_grade(uuid,uuid)', 'public.mall_builder_copy_store_setup(uuid,uuid,text[])',
  'public.mall_builder_grade_point_rates_save(uuid,jsonb)', 'public.mall_builder_stores_default_grades()']) s;

select 'p2 staff_can customers 검사' k, bool_and(position('mall_builder_staff_can' in p.prosrc) > 0 and position('''customers''' in p.prosrc) > 0) ok,
       string_agg(p.oid::regprocedure::text, ', ') fns
from pg_proc p where p.oid in (to_regprocedure('public.mall_builder_grade_save(uuid,uuid,text,boolean,integer,integer)'), to_regprocedure('public.mall_builder_grade_delete(uuid)'),
  to_regprocedure('public.mall_builder_customer_set_grade(uuid,uuid)'), to_regprocedure('public.mall_builder_grade_point_rates_save(uuid,jsonb)'));

select 'p3 RLS 켜짐·force 꺼짐' k, c.relrowsecurity and not c.relforcerowsecurity ok, c.relowner::regrole owner
from pg_class c where c.oid = 'public.mall_builder_customer_grades'::regclass;

select 'p4 등급 표 정책' k, policyname, cmd, roles::text, qual, with_check
from pg_policies where schemaname = 'public' and tablename = 'mall_builder_customer_grades' order by policyname;

select 'p5 쓰는 정의자 함수' k, p.oid::regprocedure::text fn, p.prosecdef definer, p.proowner::regrole owner,
       (p.proowner = c.relowner or r.rolsuper or r.rolbypassrls) bypass_ok, array_to_string(p.proacl, ',') acl
from pg_proc p join pg_roles r on r.oid = p.proowner, pg_class c
where c.oid = 'public.mall_builder_customer_grades'::regclass
  and p.oid in (to_regprocedure('public.mall_builder_grade_save(uuid,uuid,text,boolean,integer,integer)'), to_regprocedure('public.mall_builder_grade_delete(uuid)'),
    to_regprocedure('public.mall_builder_copy_store_setup(uuid,uuid,text[])'), to_regprocedure('public.mall_builder_grade_point_rates_save(uuid,jsonb)'),
    to_regprocedure('public.mall_builder_stores_default_grades()'))
order by 2;

select 'p6 몰 생성 트리거' k, t.tgname, t.tgenabled, t.tgfoid::regprocedure::text fn
from pg_trigger t where t.tgrelid = 'public.mall_builder_stores'::regclass and t.tgname = 'mall_builder_stores_default_grades';

select 'p7 등급 표 grant(회수 전후 같아야 함)' k, md5(coalesce(array_to_string(c.relacl, ','), '')) acl_md5, array_to_string(c.relacl, ',') acl
from pg_class c where c.oid = 'public.mall_builder_customer_grades'::regclass;

select 'p8 다른 표 정책 지문(회수 전후 같아야 함)' k, count(*) n,
       md5(string_agg(schemaname || '.' || tablename || '.' || policyname || ':' || cmd || ':' || roles::text || ':' || coalesce(qual, '') || ':' || coalesce(with_check, ''), '|' order by schemaname, tablename, policyname)) fp
from pg_policies where not (schemaname = 'public' and tablename = 'mall_builder_customer_grades' and policyname = 'mall_builder_customer_grades_write');
