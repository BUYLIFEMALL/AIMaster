-- B2B-IT12-P2 시나리오 1/3 — 적용 전(0118까지 적용한 빈 일회성 시험 DB). 작성 시점 NOT_RUN(Master msg_72a24f9ab38d: 문서 준비만, 실행은 P1 판정 뒤)
-- v2(Master msg_e0ce5b27a253): 몰 U(대표 a2, 쿠폰·적립 설정 0행) 추가, grant 기록 G0·G0b, 두 표의 다른 몰 이동 방어 A4b~A4d
-- 몰 S(대표 a1)·T(대표 a2), 둘 다 active. S 직원: c1{customers}, b2{products}, f2{}, e1{customers, 내보냄}. S 구매 회원 c9. 비로그인 anon.
-- 「통과됨(문제)」「예상 밖 결과」「division by zero」가 하나라도 나오면 실패.
\set ON_ERROR_STOP 1
\set S '00000000-0000-0000-0000-00000000005a'
\set T '00000000-0000-0000-0000-00000000005b'
\set K '00000000-0000-0000-0000-0000000000f1'
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000' || x)::uuid, x || '@x.test' from unnest(array['a1','a2','c1','b2','f2','e1','c9']) x;
insert into public.profiles (id, email) select ('00000000-0000-0000-0000-0000000000' || x)::uuid, x || '@x.test' from unnest(array['a1','a2','c1','b2','f2','e1','c9']) x;
insert into mall_builder_stores (id, name, owner_id, slug, status) values
 (:'S','시험몰','00000000-0000-0000-0000-0000000000a1','scn','active'),
 (:'T','다른몰','00000000-0000-0000-0000-0000000000a2','scn2','active'),
 ('00000000-0000-0000-0000-00000000005c','이동대상몰','00000000-0000-0000-0000-0000000000a2','scn3','active');  -- U: 쿠폰·적립 설정 0행(이동 시험의 빈 목적지)
insert into mall_builder_store_staff (store_id, user_id, role, perms, removed_at) values
 (:'S','00000000-0000-0000-0000-0000000000a1','owner','{}',null),
 (:'T','00000000-0000-0000-0000-0000000000a2','owner','{}',null),
 ('00000000-0000-0000-0000-00000000005c','00000000-0000-0000-0000-0000000000a2','owner','{}',null),
 (:'S','00000000-0000-0000-0000-0000000000c1','staff','{"customers":true}',null),
 (:'S','00000000-0000-0000-0000-0000000000b2','staff','{"products":true}',null),
 (:'S','00000000-0000-0000-0000-0000000000f2','staff','{}',null),
 (:'S','00000000-0000-0000-0000-0000000000e1','staff','{"customers":true}',now())
on conflict do nothing;  -- 몰 생성 트리거가 대표 행을 이미 만들 수 있음
-- 쿠폰: S 다운로드형 1(공개 조건 충족), S 수동형 1(직원만 보임), T 다운로드형 1
insert into mall_builder_coupons (id, store_id, name, discount_type, value, issue_mode, is_active) values
 (:'K', :'S', '다운로드쿠폰', 'amount', 1000, 'download', true),
 ('00000000-0000-0000-0000-0000000000f2', :'S', '수동쿠폰', 'rate', 10, 'manual', true),
 ('00000000-0000-0000-0000-0000000000f3', :'T', '다른몰쿠폰', 'amount', 500, 'download', true);
insert into mall_builder_point_settings (store_id, enabled, earn_rate) values (:'S', true, 1.0), (:'T', true, 2.0);
grant usage on schema public to anon, authenticated;

create schema qa_p2;
grant usage on schema qa_p2 to anon, authenticated;
create table qa_p2.snap (k text primary key, v text not null);
create function qa_p2.as_user(p text) returns void language sql as $f$
  select set_config('request.jwt.claim.sub', case when p is null or p = 'anon' then '' else '00000000-0000-0000-0000-0000000000' || p end, false) $f$;
-- 한 칸 시도: 성공하면 되돌림 표식 예외로 되감고 'ok' 또는 행 수, RLS 거부는 '42501'
create function qa_p2.try(p_sql text, p_rows boolean) returns text language plpgsql as $f$
declare n int; r text;
begin
  begin
    execute p_sql; get diagnostics n = row_count;
    r := case when p_rows then n::text else 'ok' end;
    raise exception using errcode = 'QA001', message = 'qa_undo';
  exception
    when sqlstate 'QA001' then null;
    when insufficient_privilege then r := '42501';
    when others then r := 'err:' || sqlstate;
  end;
  return r;
end $f$;
-- 역할 u가 몰 st에 하는 쓰기 4종(결과 문자열). I=쿠폰 insert, U=쿠폰 update 행 수, P=적립 설정 upsert(앱 경로 모양), Q=적립 설정 update 행 수
create function qa_p2.writes(u text, st uuid) returns text language plpgsql as $f$
declare o text;
begin
  perform qa_p2.as_user(u);
  execute case when u = 'anon' then 'set role anon' else 'set role authenticated' end;
  o := format('%s@%s:I=%s,U=%s,P=%s,Q=%s', u, case st when '00000000-0000-0000-0000-00000000005a' then 'S' else 'T' end,
    qa_p2.try(format($q$insert into public.mall_builder_coupons (store_id, name, discount_type, value, issue_mode) values (%L, '시험', 'amount', 100, 'manual')$q$, st), false),
    qa_p2.try(format($q$update public.mall_builder_coupons set is_active = not is_active where store_id = %L$q$, st), true),
    qa_p2.try(format($q$insert into public.mall_builder_point_settings (store_id, enabled, earn_rate, updated_at) values (%L, true, 3.0, now())
                       on conflict (store_id) do update set enabled = excluded.enabled, earn_rate = excluded.earn_rate, updated_at = excluded.updated_at$q$, st), false),
    qa_p2.try(format($q$update public.mall_builder_point_settings set earn_rate = 4.0 where store_id = %L$q$, st), true));
  execute 'reset role';
  perform qa_p2.as_user(null);
  return o;
end $f$;
-- 8역할 × S, 그리고 c1·a1의 다른 몰 T
create function qa_p2.matrix() returns text language sql as $f$
  select string_agg(qa_p2.writes(u, st), ';' order by ord) from (values
    (1,'a1','00000000-0000-0000-0000-00000000005a'::uuid),(2,'c1','00000000-0000-0000-0000-00000000005a'),(3,'b2','00000000-0000-0000-0000-00000000005a'),
    (4,'f2','00000000-0000-0000-0000-00000000005a'),(5,'e1','00000000-0000-0000-0000-00000000005a'),(6,'a2','00000000-0000-0000-0000-00000000005a'),
    (7,'c9','00000000-0000-0000-0000-00000000005a'),(8,'anon','00000000-0000-0000-0000-00000000005a'),
    (9,'c1','00000000-0000-0000-0000-00000000005b'),(10,'a1','00000000-0000-0000-0000-00000000005b')) v(ord, u, st) $f$;
-- 역할별 읽기(보이는 행 수). 적용 전후 같아야 함 — 읽기 정책 2개는 바꾸지 않으므로
create function qa_p2.reads() returns text language plpgsql as $f$
declare u text; n text; o text := '';
begin
  foreach u in array array['a1','c1','b2','f2','e1','a2','c9','anon'] loop
    perform qa_p2.as_user(u);
    execute case when u = 'anon' then 'set role anon' else 'set role authenticated' end;
    select format('%s:K=%s,P=%s', u, (select count(*) from public.mall_builder_coupons), (select count(*) from public.mall_builder_point_settings)) into n;
    execute 'reset role';
    o := o || n || ';';
  end loop;
  perform qa_p2.as_user(null);
  return o;
end $f$;
create function qa_p2.fp() returns text language sql as $f$
  select md5((select coalesce(string_agg(c::text, '|' order by c.id), '') from public.mall_builder_coupons c) || '#' ||
             (select coalesce(string_agg(p::text, '|' order by p.store_id), '') from public.mall_builder_point_settings p)) $f$;
grant execute on all functions in schema qa_p2 to anon, authenticated;

-- G 기본 grant 기록(시험 DB는 Supabase 기본 권한 흉내). 적용 뒤·복귀 뒤 같아야 함(precheck q4를 역할 단위로 본 것)
create function qa_p2.grants() returns text language sql as $f$
  select string_agg(format('%s.%s:%s', r, t, concat_ws('', case when has_table_privilege(r, 'public.' || t, 'SELECT') then 's' end,
           case when has_table_privilege(r, 'public.' || t, 'INSERT') then 'i' end, case when has_table_privilege(r, 'public.' || t, 'UPDATE') then 'u' end,
           case when has_table_privilege(r, 'public.' || t, 'DELETE') then 'd' end)), ';' order by r, t)
  from unnest(array['anon','authenticated']) r, unnest(array['mall_builder_coupons','mall_builder_point_settings']) t $f$;
insert into qa_p2.snap values ('grants', qa_p2.grants());
select 'G0' t, v from qa_p2.snap where k = 'grants';  -- 기록만(시험 DB 기대: 기본 권한 흉내라 모두 siud). 운영 값은 precheck q4로 따로 기록
select 'G0b' t, 1 / ((select relrowsecurity and not relforcerowsecurity from pg_class where oid = 'public.mall_builder_coupons'::regclass)
                     and (select relrowsecurity and not relforcerowsecurity from pg_class where oid = 'public.mall_builder_point_settings'::regclass))::int ok;

-- 적용 전 기준값
insert into qa_p2.snap values ('reads', qa_p2.reads()), ('fp', qa_p2.fp());
select 'A0' t, v from qa_p2.snap where k = 'reads';
-- 기대 읽기(0037 coupons_read = is_store_staff(store) or 공개 다운로드형):
--   S의 남은 직원·대표(a1·c1·b2·f2) = S 쿠폰 2(직원) + T 공개 1 = 3
--   e1(내보냄)·c9·anon = 공개 다운로드형 2(S 1·T 1), a2(T 대표) = S 공개 1 + T 1(직원이자 공개) = 2
--   적립 설정 읽기는 using(true)라 모두 2
select 'A1' t, 1 / ((select v from qa_p2.snap where k = 'reads') =
  'a1:K=3,P=2;c1:K=3,P=2;b2:K=3,P=2;f2:K=3,P=2;e1:K=2,P=2;a2:K=2,P=2;c9:K=2,P=2;anon:K=2,P=2;')::int ok;

-- 적용 전 쓰기 행렬(되돌림 안에서만 쓰므로 표 내용은 그대로)
insert into qa_p2.snap values ('m_before', qa_p2.matrix());
select 'A2' t, v from qa_p2.snap where k = 'm_before';
-- 기대(현재 0037 정책 is_store_staff): 권한 묶음과 상관없이 S의 남아 있는 직원·대표는 모두 쓸 수 있음(이것이 P2가 고치는 문제)
select 'A3' t, 1 / ((select v from qa_p2.snap where k = 'm_before') =
  'a1@S:I=ok,U=2,P=ok,Q=1;c1@S:I=ok,U=2,P=ok,Q=1;b2@S:I=ok,U=2,P=ok,Q=1;f2@S:I=ok,U=2,P=ok,Q=1;'
  'e1@S:I=42501,U=0,P=42501,Q=0;a2@S:I=42501,U=0,P=42501,Q=0;c9@S:I=42501,U=0,P=42501,Q=0;anon@S:I=42501,U=0,P=42501,Q=0;'
  'c1@T:I=42501,U=0,P=42501,Q=0;a1@T:I=42501,U=0,P=42501,Q=0')::int ok;
-- 다른 몰로 옮기기(with check): S 직원 c1이 S 쿠폰의 store_id를 T로 바꾸면 거부
select qa_p2.as_user('c1'); set role authenticated;
select 'A4' t, 1 / (qa_p2.try($q$update public.mall_builder_coupons set store_id = '00000000-0000-0000-0000-00000000005b' where id = '00000000-0000-0000-0000-0000000000f1'$q$, false) = '42501')::int ok;
-- 두 표의 다른 몰 이동 방어(적용 전에도 막혀야 함, c1 = S의 customers 직원)
--   A4b 적립 설정: S 행의 store_id를 빈 몰 U로 → with check 거부(42501). U에는 행이 없어 기본 키 충돌과 섞이지 않음
select 'A4b' t, 1 / (qa_p2.try($q$update public.mall_builder_point_settings set store_id = '00000000-0000-0000-0000-00000000005c' where store_id = '00000000-0000-0000-0000-00000000005a'$q$, false) = '42501')::int ok;
--   A4c·A4d 남의 몰(T) 행을 내 몰(S)로 끌어오기: using에서 걸러져 0행
select 'A4c' t, 1 / (qa_p2.try($q$update public.mall_builder_coupons set store_id = '00000000-0000-0000-0000-00000000005a' where store_id = '00000000-0000-0000-0000-00000000005b'$q$, true) = '0')::int ok;
select 'A4d' t, 1 / (qa_p2.try($q$update public.mall_builder_point_settings set store_id = '00000000-0000-0000-0000-00000000005a' where store_id = '00000000-0000-0000-0000-00000000005b'$q$, true) = '0')::int ok;
reset role; select qa_p2.as_user(null);
select 'A5' t, 1 / (qa_p2.fp() = (select v from qa_p2.snap where k = 'fp'))::int ok; -- 시도 뒤 두 표 내용 그대로
select '끝1' t, 'scenario-p2-1 모든 항목 통과' msg;
