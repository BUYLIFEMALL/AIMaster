-- 운영(esgxyikcnnvmlhygjkth) 2026-11-27 읽기 구조를 그대로 옮긴 선행 표 (시험 전용)
begin;
create table public.aif_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  image_path text not null,
  captions jsonb not null default '[]'::jsonb,
  config jsonb not null default '{}'::jsonb,
  summary text not null default '',
  created_at timestamptz not null default now()
);
alter table public.aif_history enable row level security;
create policy aif_history_select_own on public.aif_history for select to authenticated using (auth.uid() = user_id);

create table public.member_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_slug text not null,
  kind text not null check (kind = any (array['audio','image','video','text','file'])),
  title text not null default '',
  bucket text, path text, url text,
  source_table text not null,
  source_id uuid not null,
  source_index integer not null default 0,
  duration_s numeric, bytes bigint,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (source_table, source_id, source_index)
);
alter table public.member_assets enable row level security;
create policy member_assets_select_own on public.member_assets for select to authenticated using (auth.uid() = user_id);
commit;
