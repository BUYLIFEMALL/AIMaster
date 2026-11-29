-- B2B-IT12-P2-BENEFIT-RLS-DRAFT 복귀: 정책 4개의 조건을 0037과 같은 is_store_staff(store_id)로 되돌린다(초안, 미실행)
-- 정책 이름·명령·대상 역할은 바꾸지 않으므로 조건만 되돌리면 0037과 같다. 여러 번 실행해도 결과가 같다.
-- 최상위 begin/commit 없음.

do $pre$
declare v_n int;
begin
  select count(*) into v_n from pg_policies
   where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings')
     and policyname in ('mall_builder_coupons_insert','mall_builder_coupons_update','mall_builder_point_settings_insert','mall_builder_point_settings_update');
  if v_n <> 4 then raise exception 'P2 복귀 사전 검사: 대상 정책 %/4', v_n; end if;
end $pre$;

alter policy mall_builder_coupons_insert on public.mall_builder_coupons
  with check (public.mall_builder_is_store_staff(store_id));
alter policy mall_builder_coupons_update on public.mall_builder_coupons
  using (public.mall_builder_is_store_staff(store_id))
  with check (public.mall_builder_is_store_staff(store_id));
alter policy mall_builder_point_settings_insert on public.mall_builder_point_settings
  with check (public.mall_builder_is_store_staff(store_id));
alter policy mall_builder_point_settings_update on public.mall_builder_point_settings
  using (public.mall_builder_is_store_staff(store_id))
  with check (public.mall_builder_is_store_staff(store_id));

do $post$
declare v_n int;
begin
  select count(*) into v_n from pg_policies
   where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings') and cmd <> 'SELECT'
     and coalesce(qual, 'mall_builder_is_store_staff(store_id)') ~ '^(public\.)?mall_builder_is_store_staff\(store_id\)$'
     and with_check ~ '^(public\.)?mall_builder_is_store_staff\(store_id\)$';
  if v_n <> 4 then raise exception 'P2 복귀 사후 검사: is_store_staff 조건 쓰기 정책 %/4', v_n; end if;
end $post$;
