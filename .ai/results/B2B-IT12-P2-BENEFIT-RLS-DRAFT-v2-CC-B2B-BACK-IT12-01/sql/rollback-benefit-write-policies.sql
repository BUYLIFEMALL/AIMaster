-- B2B-IT12-P2-BENEFIT-RLS-DRAFT 복귀: 정책 4개의 조건을 0037과 같은 is_store_staff(store_id)로 되돌린다(초안 v2, 미실행)
-- 정책 이름·명령·대상 역할은 바꾸지 않으므로 조건만 되돌리면 0037과 같다. 여러 번 실행해도 결과가 같다.
-- v2: 읽기 정책 2개가 0037 기준 그대로인지 복귀 전후에 비교한다. 바꾸는 문장은 v1과 같다.
-- 최상위 begin/commit 없음.

do $pre$
declare v_n int;
begin
  select count(*) into v_n from pg_policies
   where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings')
     and policyname in ('mall_builder_coupons_insert','mall_builder_coupons_update','mall_builder_point_settings_insert','mall_builder_point_settings_update');
  if v_n <> 4 then raise exception 'P2 복귀 사전 검사: 대상 정책 %/4', v_n; end if;
end $pre$;

do $rb_pre$
declare
  v_where constant text := '복귀 사전';
  -- [P2-READ-BASELINE v2 BEGIN] 이 줄부터 END 줄까지는 회수·복귀의 네 곳이 글자 하나까지 같아야 한다(check-p2-static S8)
  -- 기준 = 0037의 읽기 정책 2개. 조건은 pg_policies 표시 문자열에서 공백과 'public.'을 빼고 소문자로 맞춘 값과 비교한다.
  c_coupons_read constant text := '(mall_builder_is_store_staff(store_id)or(is_activeand(issue_mode=''download''::text)and((ends_atisnull)or(ends_at>now()))and(exists(select1frommall_builder_storesswhere((s.id=mall_builder_coupons.store_id)and(s.status=''active''::text))))))';
  c_point_read constant text := 'true';
  r record; v_n int; v_msg text := ''; v_norm text;
begin
  for r in
    select e.policyname, e.canon, p.policyname as got, p.cmd, p.permissive, p.roles::text as roles, p.qual, p.with_check
      from (values ('mall_builder_coupons', 'mall_builder_coupons_read', c_coupons_read),
                   ('mall_builder_point_settings', 'mall_builder_point_settings_read', c_point_read)) as e(tablename, policyname, canon)
      left join pg_policies p on p.schemaname = 'public' and p.tablename = e.tablename and p.policyname = e.policyname
     order by e.policyname
  loop
    if r.got is null then v_msg := v_msg || format(' [%s] 없음;', r.policyname); continue; end if;
    if r.cmd <> 'SELECT' then v_msg := v_msg || format(' [%s] 명령=%s(SELECT여야 함);', r.policyname, r.cmd); end if;
    if r.permissive <> 'PERMISSIVE' then v_msg := v_msg || format(' [%s] 종류=%s(PERMISSIVE여야 함);', r.policyname, r.permissive); end if;
    if r.roles <> '{public}' then v_msg := v_msg || format(' [%s] 역할=%s({public}이어야 함);', r.policyname, r.roles); end if;
    if r.with_check is not null then v_msg := v_msg || format(' [%s] with_check=%s(없어야 함);', r.policyname, r.with_check); end if;
    v_norm := lower(regexp_replace(replace(coalesce(r.qual, '<null>'), 'public.', ''), '\s', '', 'g'));
    if v_norm <> r.canon then
      if translate(v_norm, '()', '') = translate(r.canon, '()', '') then
        v_msg := v_msg || format(' [%s] 조건의 괄호만 다름(표시 형식 차이일 수 있음, 검수 필요) 실제=%s;', r.policyname, v_norm);
      else
        v_msg := v_msg || format(' [%s] 조건 다름 실제=%s;', r.policyname, v_norm);
      end if;
    end if;
  end loop;
  select count(*) into v_n from pg_policies
   where schemaname = 'public' and tablename in ('mall_builder_coupons', 'mall_builder_point_settings') and cmd = 'SELECT';
  if v_n <> 2 then v_msg := v_msg || format(' 두 표의 SELECT 정책 %s개(2개여야 함);', v_n); end if;
  select count(*) into v_n from pg_policies
   where schemaname = 'public' and tablename in ('mall_builder_coupons', 'mall_builder_point_settings') and permissive <> 'PERMISSIVE';
  if v_n <> 0 then v_msg := v_msg || format(' 두 표의 제한형(RESTRICTIVE) 정책 %s개(0개여야 함);', v_n); end if;
  if v_msg <> '' then raise exception 'P2 읽기 정책 기준(0037) 불일치 — %:%', v_where, v_msg; end if;
  -- [P2-READ-BASELINE v2 END]
end $rb_pre$;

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


do $rb_post$
declare
  v_where constant text := '복귀 사후';
  -- [P2-READ-BASELINE v2 BEGIN] 이 줄부터 END 줄까지는 회수·복귀의 네 곳이 글자 하나까지 같아야 한다(check-p2-static S8)
  -- 기준 = 0037의 읽기 정책 2개. 조건은 pg_policies 표시 문자열에서 공백과 'public.'을 빼고 소문자로 맞춘 값과 비교한다.
  c_coupons_read constant text := '(mall_builder_is_store_staff(store_id)or(is_activeand(issue_mode=''download''::text)and((ends_atisnull)or(ends_at>now()))and(exists(select1frommall_builder_storesswhere((s.id=mall_builder_coupons.store_id)and(s.status=''active''::text))))))';
  c_point_read constant text := 'true';
  r record; v_n int; v_msg text := ''; v_norm text;
begin
  for r in
    select e.policyname, e.canon, p.policyname as got, p.cmd, p.permissive, p.roles::text as roles, p.qual, p.with_check
      from (values ('mall_builder_coupons', 'mall_builder_coupons_read', c_coupons_read),
                   ('mall_builder_point_settings', 'mall_builder_point_settings_read', c_point_read)) as e(tablename, policyname, canon)
      left join pg_policies p on p.schemaname = 'public' and p.tablename = e.tablename and p.policyname = e.policyname
     order by e.policyname
  loop
    if r.got is null then v_msg := v_msg || format(' [%s] 없음;', r.policyname); continue; end if;
    if r.cmd <> 'SELECT' then v_msg := v_msg || format(' [%s] 명령=%s(SELECT여야 함);', r.policyname, r.cmd); end if;
    if r.permissive <> 'PERMISSIVE' then v_msg := v_msg || format(' [%s] 종류=%s(PERMISSIVE여야 함);', r.policyname, r.permissive); end if;
    if r.roles <> '{public}' then v_msg := v_msg || format(' [%s] 역할=%s({public}이어야 함);', r.policyname, r.roles); end if;
    if r.with_check is not null then v_msg := v_msg || format(' [%s] with_check=%s(없어야 함);', r.policyname, r.with_check); end if;
    v_norm := lower(regexp_replace(replace(coalesce(r.qual, '<null>'), 'public.', ''), '\s', '', 'g'));
    if v_norm <> r.canon then
      if translate(v_norm, '()', '') = translate(r.canon, '()', '') then
        v_msg := v_msg || format(' [%s] 조건의 괄호만 다름(표시 형식 차이일 수 있음, 검수 필요) 실제=%s;', r.policyname, v_norm);
      else
        v_msg := v_msg || format(' [%s] 조건 다름 실제=%s;', r.policyname, v_norm);
      end if;
    end if;
  end loop;
  select count(*) into v_n from pg_policies
   where schemaname = 'public' and tablename in ('mall_builder_coupons', 'mall_builder_point_settings') and cmd = 'SELECT';
  if v_n <> 2 then v_msg := v_msg || format(' 두 표의 SELECT 정책 %s개(2개여야 함);', v_n); end if;
  select count(*) into v_n from pg_policies
   where schemaname = 'public' and tablename in ('mall_builder_coupons', 'mall_builder_point_settings') and permissive <> 'PERMISSIVE';
  if v_n <> 0 then v_msg := v_msg || format(' 두 표의 제한형(RESTRICTIVE) 정책 %s개(0개여야 함);', v_n); end if;
  if v_msg <> '' then raise exception 'P2 읽기 정책 기준(0037) 불일치 — %:%', v_where, v_msg; end if;
  -- [P2-READ-BASELINE v2 END]
end $rb_post$;
