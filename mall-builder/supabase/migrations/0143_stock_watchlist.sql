-- 0143 내 종목 저장(주식 분석 자동화, ai-stock-analysis). 번호 0143 확정(GT1), 등록 경로 mall-builder/supabase/migrations. 적용 버전·출처 해시는 GT1이 적용 직후 등록 때 적는다.
-- 대상: AIMaster 운영 DB. 새 표·함수·트리거·정책만 추가한다(기존 표·함수는 바꾸지 않음). 시세 값은 저장하지 않는다.
-- 앞서 검수 통과한 v3.1(stock_watchlist_v3.sql)과 같은 구조이며, 달라진 점은 「두 번 적용해도 오류가 없고 기존 데이터·권한이 유지」되도록 한 것뿐이다:
--   표는 if not exists, 트리거·정책은 drop if exists 뒤 다시 만들기, 함수는 create or replace, 마지막에 카운터를 실제 개수와 맞춘다(없던 카운터는 채우고 있던 것은 같은 값으로 유지).
-- 트랜잭션(begin/commit) 줄은 넣지 않는다(실행기가 감싼다, 0077 교훈). 선행: profiles(id, is_admin, is_suspended, phone, grade_id), programs(slug, is_active, badges, required_grade_id),
--   subscriptions(user_id, program_id, status, expires_at), user_program_access(user_id, program_id, expires_at), member_grades(id, sort_order), auth.users.
-- 원복: 0143_stock_watchlist_down.sql(정책·트리거·표·함수 제거, 회원 목록이 사라지므로 적용 뒤에는 백업 선행).
-- 내 종목(회원 계정 설정으로 취급하는 격리 가정). 정책은 「본인」과 「이용 자격」(stock_member_eligible, 앱 evaluateProgramAccess 와 같은 순서)을 함께 요구하고,
-- 같은 종목 중복은 기본키, 회원당 200개 상한은 회원별 카운터 행(삽입 뒤 트리거 + check, 모든 격리 수준에서 안전), updated_at 은 자동이다.

create table if not exists public.stock_watchlist (
  user_id uuid not null references auth.users (id) on delete cascade,
  code text not null check (code ~ '^[0-9]{6}$'),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  memo text not null default '' check (char_length(memo) <= 500),
  group_name text not null default '' check (char_length(group_name) <= 20),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, code)
);

-- 이용 자격: 앱의 evaluateProgramAccess(programAccess.ts)와 같은 순서. 현재 회원 세션(auth.uid())만 본다.
-- 정지 → 막힘 / 관리자 → 허용 / 휴대폰 미등록 → 막힘 / 무료 배지 → 허용 / 활성 구독 → 허용
-- / 최소 등급 없음 → 허용 / 등급 이상 + 개별 부여(만료 전) → 허용 / 그 외 막힘.
create or replace function public.stock_member_eligible()
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := (select auth.uid());
  p record;
  g record;
  user_sort integer;
  req_sort integer;
begin
  if uid is null then return false; end if;
  select is_admin, is_suspended, phone, grade_id into p from public.profiles where id = uid;
  if not found then return false; end if;
  if coalesce(p.is_suspended, false) then return false; end if;
  if coalesce(p.is_admin, false) then return true; end if;
  if regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g') !~ '^01[016789][0-9]{7,8}$' then return false; end if;
  select id, badges, required_grade_id into g from public.programs where slug = 'ai-stock-analysis' and is_active;
  if not found then return false; end if;
  if 'free' = any (coalesce(g.badges, '{}')) then return true; end if;
  if exists (select 1 from public.subscriptions s where s.user_id = uid and s.program_id = g.id and s.status = 'active' and (s.expires_at is null or s.expires_at > now())) then return true; end if;
  if g.required_grade_id is null then return true; end if;
  select sort_order into user_sort from public.member_grades where id = p.grade_id;
  select sort_order into req_sort from public.member_grades where id = g.required_grade_id;
  if user_sort is not null and req_sort is not null and user_sort >= req_sort
     and exists (select 1 from public.user_program_access a where a.user_id = uid and a.program_id = g.id and (a.expires_at is null or a.expires_at > now())) then
    return true;
  end if;
  return false;
end;
$$;
revoke all on function public.stock_member_eligible() from public, anon;
grant execute on function public.stock_member_eligible() to authenticated;

-- 회원당 200개 상한(v3): 회원별 카운터 행(삽입 뒤 트리거: RLS 거부가 먼저 나가고, 상한 위반은 문장 전체를 되돌린다). 등록하면 카운터를 올리고 check(0~200)가 상한을 지킨다.
-- 카운터 행은 갱신 때 행 잠금이 걸려 같은 회원의 동시 등록이 한 줄로 서고, READ COMMITTED에서는 앞 등록이 확정된 값을 다시 읽으며,
-- REPEATABLE READ·SERIALIZABLE에서는 늦은 쪽이 직렬화 오류(40001)로 실패해 재시도하게 된다(트랜잭션 스냅샷의 개수에 기대지 않는다).
create table if not exists public.stock_watchlist_counts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  n integer not null,
  constraint stock_watchlist_limit check (n between 0 and 200)
);
alter table public.stock_watchlist_counts enable row level security;
revoke all on public.stock_watchlist_counts from public, anon, authenticated;

create or replace function public.stock_watchlist_count_up()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.stock_watchlist_counts as c (user_id, n) values (new.user_id, 1)
  on conflict (user_id) do update set n = c.n + 1;
  return null;
end;
$$;
create or replace function public.stock_watchlist_count_down()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.stock_watchlist_counts set n = greatest(n - 1, 0) where user_id = old.user_id;
  return old;
end;
$$;
revoke all on function public.stock_watchlist_count_up(), public.stock_watchlist_count_down() from public, anon, authenticated;
drop trigger if exists stock_watchlist_count_up_trg on public.stock_watchlist;
create trigger stock_watchlist_count_up_trg after insert on public.stock_watchlist
  for each row execute function public.stock_watchlist_count_up();
drop trigger if exists stock_watchlist_count_down_trg on public.stock_watchlist;
create trigger stock_watchlist_count_down_trg after delete on public.stock_watchlist
  for each row execute function public.stock_watchlist_count_down();

create or replace function public.stock_watchlist_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.stock_watchlist_touch() from public, anon, authenticated;
drop trigger if exists stock_watchlist_touch_trg on public.stock_watchlist;
create trigger stock_watchlist_touch_trg before update on public.stock_watchlist
  for each row execute function public.stock_watchlist_touch();

alter table public.stock_watchlist enable row level security;
-- 권한 최소화(STOCK-0121-PRIV-FIX): authenticated 기본 권한(TRUNCATE·REFERENCES·TRIGGER)까지 걷은 뒤 네 가지만 준다. 함수 실행 권한도 anon·불필요한 역할에서 걷는다.
revoke all on public.stock_watchlist from public, anon, authenticated;
grant select, insert, update, delete on public.stock_watchlist to authenticated;

drop policy if exists stock_watchlist_owner_eligible on public.stock_watchlist;
create policy stock_watchlist_owner_eligible on public.stock_watchlist
  for all to authenticated
  using ((select auth.uid()) = user_id and public.stock_member_eligible())
  with check ((select auth.uid()) = user_id and public.stock_member_eligible());

-- 카운터를 실제 개수에 맞춘다(두 번째 적용·부분 적용 뒤에도 같은 결과, 행이 없는 회원은 0). 새 표에서는 행이 없어 아무 일도 하지 않는다.
-- 표를 잠가 이 동안의 동시 등록·삭제를 막는다. 한 회원이 200개를 넘으면 카운터 check 가 실패해 통째로 되돌려진다(이 시점에 그런 행은 있을 수 없다).
lock table public.stock_watchlist in share row exclusive mode;
insert into public.stock_watchlist_counts (user_id, n)
  select user_id, count(*)::integer from public.stock_watchlist group by user_id
  on conflict (user_id) do update set n = excluded.n;
-- 항목이 하나도 없는 회원의 카운터도 0으로 맞춘다(위 집계는 행이 있는 회원만 다루므로, 행이 직접 지워져 카운터만 남은 경우가 빠졌다).
-- 행이 없는 회원의 카운터 행은 지우지 않고 0으로 둔다(앱에서 마지막 종목을 지웠을 때 남는 값과 같다). 행이 있는 회원은 이미 위에서 실제 개수로 맞춰졌다.
update public.stock_watchlist_counts c
   set n = 0
 where c.n <> 0
   and not exists (select 1 from public.stock_watchlist w where w.user_id = c.user_id);
