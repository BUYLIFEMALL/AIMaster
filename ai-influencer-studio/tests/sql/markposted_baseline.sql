-- 게시 표식 게이트 격리 시험용 현행 대역 (2026-11-24, CC-SNS-01, Master msg_982702049aef).
-- ★ 로컬 Docker 격리 DB(qa_aif_mpgate_*) 전용. 운영·공용 DB에 실행하지 않는다.
-- 출처: 표·member_mark_posted = supabase/migrations/0068_storage_posted_retention.sql 원문,
--       member_storage_expired_files = 2026-11-24 운영에서 읽은 현재 정의(0073·0076 반영본) 원문.
-- 전제: a1_fixture.sql(profiles·member_storage_policy 대역·storage.objects 대역·auth.uid) 뒤에 실행한다.

create table if not exists public.member_posted_assets (
  bucket_id text not null,
  object_name text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  program_slug text,
  post_url text,
  posted_at timestamptz not null default now(),
  primary key (bucket_id, object_name)
);
create index if not exists member_posted_assets_user on public.member_posted_assets (user_id);
alter table public.member_posted_assets enable row level security;
drop policy if exists member_posted_assets_own on public.member_posted_assets;
create policy member_posted_assets_own on public.member_posted_assets for select using (auth.uid() = user_id);

create table if not exists public.storage_posting_tracked_buckets (
  bucket_id text primary key,
  program_slug text,
  since timestamptz not null default now()
);
alter table public.storage_posting_tracked_buckets enable row level security;

create or replace function public.member_mark_posted(p_user uuid, p_bucket text, p_names text[], p_program text default null, p_url text default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.member_posted_assets (bucket_id, object_name, user_id, program_slug, post_url)
  select p_bucket, x, p_user, p_program, p_url from unnest(p_names) x where x is not null and x <> ''
  on conflict (bucket_id, object_name) do update set posted_at = least(public.member_posted_assets.posted_at, excluded.posted_at),
    post_url = coalesce(excluded.post_url, public.member_posted_assets.post_url);
  get diagnostics n = row_count;
  if p_program is not null then
    insert into public.storage_posting_tracked_buckets (bucket_id, program_slug) values (p_bucket, p_program) on conflict (bucket_id) do nothing;
  end if;
  return n;
end $$;
revoke all on function public.member_mark_posted(uuid, text, text[], text, text) from public, anon, authenticated;
grant execute on function public.member_mark_posted(uuid, text, text[], text, text) to service_role;

create or replace function public.member_storage_expired_files(max_rows integer default 500)
 returns table(bucket_id text, name text, user_id uuid)
 language sql
 stable security definer
 set search_path to ''
as $function$
  with ext as (
    select p.id, pol.retention_days as gen_days, pol.posted_retention_days as post_days
    from public.profiles p cross join lateral public.member_storage_policy(p.id) pol
    where p.retention_exempt and not p.retention_exempt_manual
      and (pol.retention_days is not null or pol.posted_retention_days is not null)
  ), cand as (
    select o.bucket_id, o.name, e.id as uid, o.created_at,
      case when exists (select 1 from public.member_posted_assets m where m.bucket_id = o.bucket_id and m.object_name = o.name)
             or not exists (select 1 from public.storage_posting_tracked_buckets t where t.bucket_id = o.bucket_id)
           then e.post_days else e.gen_days end as days
    from ext e join storage.objects o on o.name like '%' || e.id::text || '%'
    where o.bucket_id <> 'workspace-files' -- 2026-11-15: 워크스페이스는 자체 정리
      and o.bucket_id <> 'mall-builder-private' -- 2026-11-19: 쇼핑몰 거래 서류는 몰 자체 보관
  )
  select c.bucket_id, c.name, c.uid from cand c
  where c.days is not null and c.created_at < now() - make_interval(days => c.days)
  limit max_rows;
$function$;
revoke all on function public.member_storage_expired_files(integer) from public, anon, authenticated;
grant execute on function public.member_storage_expired_files(integer) to service_role;
