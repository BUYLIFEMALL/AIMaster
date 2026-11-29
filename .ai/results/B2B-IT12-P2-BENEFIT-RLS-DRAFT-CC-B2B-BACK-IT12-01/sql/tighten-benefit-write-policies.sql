-- B2B-IT12-P2-BENEFIT-RLS-DRAFT: 쿠폰 표·적립 설정 표의 직접 쓰기 정책을 customers 권한으로 좁힌다(초안, 미실행, 번호 미배정)
-- 바꾸는 것: 정책 4개의 조건만 is_store_staff(store_id) → staff_can(store_id,'customers')
--   mall_builder_coupons_insert / mall_builder_coupons_update / mall_builder_point_settings_insert / mall_builder_point_settings_update
-- 그대로: 표·열·제약, 읽기 정책 2개, grant, 함수, 다른 표. alter policy라 정책이 없는 순간이 없다.
-- 최상위 begin/commit 없음(적용 도구가 감싼다).

do $pre$
declare v_n int; v_bad text;
begin
  -- 1) staff_can(uuid,text) 있음, 정의자
  if to_regprocedure('public.mall_builder_staff_can(uuid,text)') is null then
    raise exception 'P2 사전 검사: mall_builder_staff_can(uuid,text) 없음(0043 미적용)';
  end if;
  if not (select prosecdef from pg_proc where oid = to_regprocedure('public.mall_builder_staff_can(uuid,text)')) then
    raise exception 'P2 사전 검사: mall_builder_staff_can이 정의자 함수가 아님';
  end if;
  -- 2) 두 표 RLS 켜짐
  select count(*) into v_n from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname in ('mall_builder_coupons','mall_builder_point_settings') and c.relrowsecurity;
  if v_n <> 2 then raise exception 'P2 사전 검사: 두 표 중 RLS가 꺼진 표가 있음(%/2)', v_n; end if;
  -- 3) 쓰기 정책 4개가 0037 그대로(아직 is_store_staff)이거나 이미 바뀐 상태(재적용)
  select string_agg(policyname || ':' || cmd, ', ') into v_bad from pg_policies
   where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings')
     and cmd <> 'SELECT'
     and not (
       (policyname in ('mall_builder_coupons_insert','mall_builder_point_settings_insert') and cmd = 'INSERT' and qual is null
         and with_check ~ '^(public\.)?mall_builder_(is_store_staff\(store_id\)|staff_can\(store_id, ''customers''::text\))$')
       or
       (policyname in ('mall_builder_coupons_update','mall_builder_point_settings_update') and cmd = 'UPDATE'
         and qual ~ '^(public\.)?mall_builder_(is_store_staff\(store_id\)|staff_can\(store_id, ''customers''::text\))$'
         and with_check ~ '^(public\.)?mall_builder_(is_store_staff\(store_id\)|staff_can\(store_id, ''customers''::text\))$')
     );
  if v_bad is not null then raise exception 'P2 사전 검사: 예상 밖 쓰기 정책 %', v_bad; end if;
  select count(*) into v_n from pg_policies
   where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings') and cmd <> 'SELECT';
  if v_n <> 4 then raise exception 'P2 사전 검사: 쓰기 정책 수 % (4여야 함)', v_n; end if;
end $pre$;

alter policy mall_builder_coupons_insert on public.mall_builder_coupons
  with check (public.mall_builder_staff_can(store_id, 'customers'));
alter policy mall_builder_coupons_update on public.mall_builder_coupons
  using (public.mall_builder_staff_can(store_id, 'customers'))
  with check (public.mall_builder_staff_can(store_id, 'customers'));
alter policy mall_builder_point_settings_insert on public.mall_builder_point_settings
  with check (public.mall_builder_staff_can(store_id, 'customers'));
alter policy mall_builder_point_settings_update on public.mall_builder_point_settings
  using (public.mall_builder_staff_can(store_id, 'customers'))
  with check (public.mall_builder_staff_can(store_id, 'customers'));

do $post$
declare v_n int;
begin
  select count(*) into v_n from pg_policies
   where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings') and cmd <> 'SELECT'
     and permissive = 'PERMISSIVE' and roles = '{public}'
     and coalesce(qual, 'mall_builder_staff_can(store_id, ''customers''::text)') ~ '^(public\.)?mall_builder_staff_can\(store_id, ''customers''::text\)$'
     and with_check ~ '^(public\.)?mall_builder_staff_can\(store_id, ''customers''::text\)$';
  if v_n <> 4 then raise exception 'P2 사후 검사: customers 조건 쓰기 정책 %/4', v_n; end if;
  select count(*) into v_n from pg_policies
   where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings');
  if v_n <> 6 then raise exception 'P2 사후 검사: 정책 수 % (6이어야 함)', v_n; end if;
end $post$;
