-- B2B-IT12-P1-RLS-DRAFT 시나리오 1/2 — 회수 전(0118까지 적용한 빈 일회성 시험 DB). 실행기: check-p1-revoke-local.mjs --db
-- 작성 시점 실행하지 않음(NOT_RUN): Master 배정이 초안만이고 SQL 실행·DB 0.
-- 몰 S(대표 a1, 공개)·T(대표 a2, 공개)·U(대표 a1, suspended=비공개). S 직원: c1{customers}, b2{products}, f2{}, e1{customers, 내보냄}.
-- S 유저 c9(구매 회원). 기대값은 줄 끝 주석. 「통과됨(문제)」「예상 밖 결과」「division by zero」가 하나라도 나오면 실패.
\set ON_ERROR_STOP 1
\set S '00000000-0000-0000-0000-00000000005a'
\set T '00000000-0000-0000-0000-00000000005b'
\set U '00000000-0000-0000-0000-00000000005c'
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000' || x)::uuid, x || '@x.test' from unnest(array['a1','a2','c1','b2','f2','e1','c9']) x;
insert into public.profiles (id, email) select ('00000000-0000-0000-0000-0000000000' || x)::uuid, x || '@x.test' from unnest(array['a1','a2','c1','b2','f2','e1','c9']) x;
insert into mall_builder_stores (id, name, owner_id, slug, status) values
 (:'S','시험몰','00000000-0000-0000-0000-0000000000a1','scn','active'),
 (:'T','다른몰','00000000-0000-0000-0000-0000000000a2','scn2','active'),
 (:'U','비공개몰','00000000-0000-0000-0000-0000000000a1','scn3','suspended');
insert into mall_builder_store_staff (store_id, user_id, role, perms, removed_at) values
 (:'S','00000000-0000-0000-0000-0000000000a1','owner','{}',null),
 (:'T','00000000-0000-0000-0000-0000000000a2','owner','{}',null),
 (:'U','00000000-0000-0000-0000-0000000000a1','owner','{}',null),
 (:'S','00000000-0000-0000-0000-0000000000c1','staff','{"customers":true}',null),
 (:'S','00000000-0000-0000-0000-0000000000b2','staff','{"products":true}',null),
 (:'S','00000000-0000-0000-0000-0000000000f2','staff','{}',null),
 (:'S','00000000-0000-0000-0000-0000000000e1','staff','{"customers":true}',now());
-- 기본 등급(일반·사업자)은 몰 생성 트리거가 만든다. S에 VIP(적립률 3.0) 하나 더
insert into mall_builder_customer_grades (id, store_id, code, name, rank, is_business, point_rate) values
 ('00000000-0000-0000-0000-0000000000d1', :'S', 'cons_vip', 'VIP', 20, false, 3.0);
insert into mall_builder_store_customers (id, store_id, user_id, name, phone) values
 ('00000000-0000-0000-0000-0000000000e9', :'S', '00000000-0000-0000-0000-0000000000c9', '구매회원', '010-1234-5678');
grant usage on schema public to anon, authenticated;

-- 도우미(시험 DB 전용 스키마 qa_p1 — 실행기의 함수·정책 지문은 public·mall_builder_private만 보므로 지문에 섞이지 않음)
create schema qa_p1;
grant usage on schema qa_p1 to anon, authenticated;
create table qa_p1.snap (k text primary key, v text not null);
create function qa_p1.as_user(p text) returns void language sql as $f$
  select set_config('request.jwt.claim.sub', case when p is null then '' else '00000000-0000-0000-0000-0000000000' || p end, false) $f$;
-- 거부되어야 하는 호출: 기대 문구가 오류에 없으면 실패
create function qa_p1.deny(p_label text, p_sql text, p_msg text) returns void language plpgsql as $f$
begin
  execute p_sql;
  raise exception '% — 통과됨(문제)', p_label;
exception when others then
  if position(p_msg in sqlerrm) = 0 then raise exception '% 예상 밖 결과: %', p_label, sqlerrm; end if;
  raise notice '% 막힘(기대 오류): %', p_label, sqlerrm;
end $f$;
-- 역할별로 보이는 등급 수(몰별). 회수 전후 같아야 한다
create function qa_p1.reads() returns text language plpgsql as $f$
declare u text; n text; o text := '';
begin
  foreach u in array array['a1','c1','b2','f2','e1','a2','c9','anon'] loop
    perform qa_p1.as_user(case when u = 'anon' then null else u end);
    execute case when u = 'anon' then 'set role anon' else 'set role authenticated' end;
    select format('%s:S=%s,T=%s,U=%s', u,
                  count(*) filter (where store_id = '00000000-0000-0000-0000-00000000005a'),
                  count(*) filter (where store_id = '00000000-0000-0000-0000-00000000005b'),
                  count(*) filter (where store_id = '00000000-0000-0000-0000-00000000005c'))
      into n from public.mall_builder_customer_grades;
    execute 'reset role';
    o := o || n || ';';
  end loop;
  perform qa_p1.as_user(null);
  return o;
end $f$;
-- 등급 표 전체 지문(행 내용 전부)
create function qa_p1.fp() returns text language sql as $f$
  select md5(coalesce(string_agg(g::text, '|' order by g.id), '')) from public.mall_builder_customer_grades g $f$;
-- 직접 쓰기 4가지(update·delete·insert·upsert). 모두 막혀야 한다(update·delete 0행, insert·upsert 42501)
create function qa_p1.direct_write(u text) returns text language plpgsql as $f$
declare n int; o text := '';
begin
  perform qa_p1.as_user(case when u = 'anon' then null else u end);
  execute case when u = 'anon' then 'set role anon' else 'set role authenticated' end;
  update public.mall_builder_customer_grades set point_rate = 7, name = name || '!' where true; get diagnostics n = row_count;
  if n <> 0 then raise exception '% 직접 update %행 — 통과됨(문제)', u, n; end if;
  delete from public.mall_builder_customer_grades where true; get diagnostics n = row_count;
  if n <> 0 then raise exception '% 직접 delete %행 — 통과됨(문제)', u, n; end if;
  begin
    insert into public.mall_builder_customer_grades (store_id, code, name, rank, is_business)
      values ('00000000-0000-0000-0000-00000000005a', 'x_' || u, 'X' || u, 40, false);
    raise exception '% 직접 insert — 통과됨(문제)', u;
  exception when insufficient_privilege then o := o || 'insert막힘,';
  end;
  begin
    insert into public.mall_builder_customer_grades (store_id, code, name, rank, is_business)
      values ('00000000-0000-0000-0000-00000000005a', 'consumer', '바꿈' || u, 0, false)
      on conflict (store_id, code) do update set name = excluded.name;
    raise exception '% 직접 upsert — 통과됨(문제)', u;
  exception when insufficient_privilege then o := o || 'upsert막힘';
  end;
  execute 'reset role';
  perform qa_p1.as_user(null);
  return u || ':' || o;
end $f$;
grant execute on all functions in schema qa_p1 to anon, authenticated;

-- 회수 전 기준값
insert into qa_p1.snap values ('reads', qa_p1.reads()), ('fp', qa_p1.fp());
select 'B0' t, v from qa_p1.snap where k = 'reads';
-- 기대: a1:S=3,T=2,U=2; c1·b2·f2·e1·a2·c9·anon:S=3,T=2,U=0 (U는 비공개라 대표만)
select 'B1' t, 1 / ((select v from qa_p1.snap where k = 'reads') =
  'a1:S=3,T=2,U=2;c1:S=3,T=2,U=0;b2:S=3,T=2,U=0;f2:S=3,T=2,U=0;e1:S=3,T=2,U=0;a2:S=3,T=2,U=0;c9:S=3,T=2,U=0;anon:S=3,T=2,U=0;')::int ok;

-- 회수 전에는 직원 직접 쓰기가 실제로 열려 있다(시험이 의미 있음을 보이는 대조군) — 되돌림 트랜잭션 안에서만
begin;
select qa_p1.as_user('f2'); set role authenticated;   -- 권한 묶음이 비어 있는 직원도 0010 정책으로는 쓸 수 있었다
with u as (update mall_builder_customer_grades set point_rate = 2 where id = '00000000-0000-0000-0000-0000000000d1' returning 1)
select 'B2' t, 1 / ((select count(*) from u) = 1)::int ok;
reset role;
rollback;
begin;
select qa_p1.as_user('a2'); set role authenticated;   -- 다른 몰 대표는 회수 전에도 0행
with u as (update mall_builder_customer_grades set point_rate = 2 where store_id = :'S' returning 1)
select 'B3' t, 1 / ((select count(*) from u) = 0)::int ok;
reset role;
rollback;
select 'B4' t, 1 / (qa_p1.fp() = (select v from qa_p1.snap where k = 'fp'))::int ok; -- 대조군 뒤 표 그대로
select qa_p1.as_user(null);
select '끝1' t, 'scenario-p1-1 모든 항목 통과' msg;
