-- B2B-IT12-P2-BENEFIT-RLS-DRAFT: 쿠폰 표·적립 설정 표의 직접 쓰기 정책을 customers 권한으로 좁힌다(초안 v2, 미실행, 번호 미배정)
-- 바꾸는 것: 정책 4개의 조건만 is_store_staff(store_id) → staff_can(store_id,'customers')
--   mall_builder_coupons_insert / mall_builder_coupons_update / mall_builder_point_settings_insert / mall_builder_point_settings_update
-- 그대로: 표·열·제약, 읽기 정책 2개, grant, 함수, 다른 표. alter policy라 정책이 없는 순간이 없다.
-- v2: 읽기 정책 2개를 0037 기준(이름·명령·종류·역할·조건)과 사전·사후에 비교한다(CX-QA-01 검증 공백 보완). 바꾸는 문장은 v1과 같다.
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

do $rb_pre$
declare
  v_where constant text := '회수 사전';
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


do $rb_post$
declare
  v_where constant text := '회수 사후';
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
