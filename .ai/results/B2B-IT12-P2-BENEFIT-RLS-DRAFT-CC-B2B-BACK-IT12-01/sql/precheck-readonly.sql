-- B2B-IT12-P2-BENEFIT-RLS-DRAFT 읽기 전용 점검(적용 전후 모두 실행, 쓰기 없음)
-- q1 staff_can 있음·정의자
select 'q1' k, p.oid::regprocedure::text fn, p.prosecdef, pg_get_userbyid(p.proowner) owner
  from pg_proc p where p.oid = to_regprocedure('public.mall_builder_staff_can(uuid,text)');
-- q2 두 표 RLS
select 'q2' k, c.relname, c.relrowsecurity rls, c.relforcerowsecurity force_rls
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname in ('mall_builder_coupons','mall_builder_point_settings') order by 2;
-- q3 정책 목록(적용 전: 쓰기 4개가 is_store_staff, 적용 뒤: staff_can customers)
select 'q3' k, tablename, policyname, cmd, permissive, roles, qual, with_check
  from pg_policies where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings') order by 2, 3;
-- q4 표 grant 지문(적용 전후 같아야 함)
select 'q4' k, c.relname, md5(coalesce(c.relacl::text, '')) acl_md5
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname in ('mall_builder_coupons','mall_builder_point_settings') order by 2;
-- q5 다른 표 정책 지문(적용 전후 같아야 함)
select 'q5' k, md5(string_agg(tablename || '|' || policyname || '|' || cmd || '|' || coalesce(qual, '') || '|' || coalesce(with_check, ''), E'\n' order by tablename, policyname)) other_policies_md5
  from pg_policies where schemaname = 'public' and tablename not in ('mall_builder_coupons','mall_builder_point_settings');
-- q6 customers 권한 없는 활성 직원 수(바뀐 뒤 직접 쓰기가 막히는 사람 수, 개인정보 없이 숫자만)
select 'q6' k, count(*) staff_without_customers
  from public.mall_builder_store_staff s
 where s.removed_at is null and s.role <> 'owner' and not coalesce((s.perms ->> 'customers')::boolean, false);
