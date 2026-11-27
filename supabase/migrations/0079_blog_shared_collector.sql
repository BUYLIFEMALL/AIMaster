-- 블로그 공용 글감 보관함(2026-11-27, 플랜 docs/PLAN_20261127_BLOG_COLLECTOR_4APP.md, 주인님 결정 「공용 글감 보관함」·「만들어」·「네 프로그램 전부」)
-- 대상: ① AIMaster 운영 DB(ref esgxyikcnnvmlhygjkth). 기존 표·함수(nba_* 포함)는 바꾸지 않고 새로 추가만 한다.
-- 쓰는 프로그램: naver-blog-agent · wp-blogger-auto · naver-blog-seo-studio · blog-keyword (source_slug = 글감을 모은 프로그램)
-- 원본 구조: naver-blog-agent 20261021020000_nba_blc05_collected_materials.sql(글감) · 0049_nba_core_tables.sql(분류)
-- 1) blog_collected_materials — 회원 본인 글감. 수집일+30일 이내 만료(check), 회원은 본인·만료 전 행 읽기만, 쓰기는 각 앱 서버(service_role, 그 앱 이용 권한 확인 뒤)
-- 2) blog_edit_collected_materials() — 여러 글감 수정·삭제를 한 번에(저장 버전 다르면 전체 취소 source_conflict), service_role만
-- 3) blog_content_categories — 회원 글감 분류(네 앱 공용 한 벌, 본인 관리 RLS)
-- 4) blog_collected_materials_cleanup() + pg_cron 매시 17분 — 만료 글감 삭제(관리자·시험 계정 profiles.retention_exempt 제외)
-- 두 번 적용해도 오류가 없게 쓴다.

begin;

create table if not exists public.blog_collected_materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_slug text not null check (source_slug in ('naver-blog-agent','wp-blogger-auto','naver-blog-seo-studio','blog-keyword')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  updated_at timestamptz not null default clock_timestamp(),
  candidate jsonb not null,
  check (expires_at > created_at and expires_at <= created_at + interval '30 days'),
  check (jsonb_typeof(candidate) = 'object')
);
create index if not exists blog_collected_materials_owner_created on public.blog_collected_materials(user_id, created_at desc);
create index if not exists blog_collected_materials_expiry on public.blog_collected_materials(expires_at);
alter table public.blog_collected_materials enable row level security;
revoke all on public.blog_collected_materials from anon, authenticated;
grant select on public.blog_collected_materials to authenticated;
grant all on public.blog_collected_materials to service_role;
drop policy if exists blog_collected_materials_owner_read on public.blog_collected_materials;
create policy blog_collected_materials_owner_read on public.blog_collected_materials for select to authenticated
using ((select auth.uid()) = user_id and expires_at > now());

create or replace function public.blog_edit_collected_materials(p_owner uuid, p_changes jsonb)
returns void language plpgsql security invoker set search_path = public as $$
declare change jsonb; current_row public.blog_collected_materials;
begin
  -- NULL을 「통과」로 읽지 않는다(2026-11-27 Master msg_20f6a9ab82ae): 목록 NULL·배열 아님·500 초과, 항목의 id·revision 빠짐, 수정 fields가 객체 아님은 모두 거절
  if p_owner is null or p_changes is null or jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes) > 500 then raise exception 'invalid_changes'; end if;
  if exists (select 1 from jsonb_array_elements(p_changes) e
              where jsonb_typeof(e.value) is distinct from 'object'
                 or e.value->>'id' is null or e.value->>'revision' is null
                 or (coalesce(e.value->>'delete', '') <> 'true' and jsonb_typeof(e.value->'fields') is distinct from 'object')) then
    raise exception 'invalid_changes';
  end if;
  if (select count(*) <> count(distinct value->>'id') from jsonb_array_elements(p_changes)) then raise exception 'duplicate_changes'; end if;
  for change in select value from jsonb_array_elements(p_changes) order by value->>'id' loop
    select * into current_row from public.blog_collected_materials
      where id = (change->>'id')::uuid and user_id = p_owner and expires_at > now() for update;
    if not found or current_row.updated_at is distinct from (change->>'revision')::timestamptz then raise exception 'source_conflict'; end if;
    if change->>'delete' = 'true' then
      delete from public.blog_collected_materials where id = current_row.id and user_id = p_owner;
    else
      update public.blog_collected_materials set candidate = candidate || (change->'fields'),
        updated_at = greatest(clock_timestamp(), current_row.updated_at + interval '1 microsecond')
        where id = current_row.id and user_id = p_owner;
    end if;
  end loop;
end $$;
revoke all on function public.blog_edit_collected_materials(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.blog_edit_collected_materials(uuid, jsonb) to service_role;

create table if not exists public.blog_content_categories (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) <= 80),
  name text not null check (char_length(name) <= 60),
  slug text not null default '' check (char_length(slug) <= 80),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.blog_content_categories enable row level security;
-- 역할별 권한을 기본 권한에 기대지 않고 적는다: 비로그인 없음, 회원은 RLS(본인 행) 안에서 읽기·쓰기, 서버는 전부
revoke all on public.blog_content_categories from public, anon, authenticated;
grant select, insert, update, delete on public.blog_content_categories to authenticated;
grant all on public.blog_content_categories to service_role;
drop policy if exists blog_content_categories_owner_manage on public.blog_content_categories;
create policy blog_content_categories_owner_manage on public.blog_content_categories
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.blog_collected_materials_cleanup()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from public.blog_collected_materials m
   where m.expires_at < now()
     and not exists (select 1 from public.profiles pr where pr.id = m.user_id and pr.retention_exempt);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.blog_collected_materials_cleanup() from public, anon, authenticated;
grant execute on function public.blog_collected_materials_cleanup() to service_role;

select cron.unschedule('blog-collected-materials-cleanup') where exists (select 1 from cron.job where jobname = 'blog-collected-materials-cleanup');
select cron.schedule('blog-collected-materials-cleanup', '17 * * * *', $$select public.blog_collected_materials_cleanup();$$);

commit;
