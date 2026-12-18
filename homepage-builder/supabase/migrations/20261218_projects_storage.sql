-- 홈페이지 제작 자동화 2단계: 회원 프로젝트 표 + 회원 폴더 저장소 (2026-12-18 주인님 승인 「1 승인」)
-- 저장 방식(주인님 결정): 원본 템플릿 그림은 공용 한 벌(homepage-builder-assets), 회원 공간에는 바꾼 글·새 사진만.
-- 한 저장소(homepage-builder-user)를 회원 폴더 <user_id>/ 로 나눔 → 회원 용량 하나를 모든 프로그램이 같이 씀
-- (member_storage_measure 가 경로의 회원 번호로 집계, 초과 시 저장 구독으로 추가 공간 구매).

create table if not exists public.homepage_builder_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default '새 홈페이지' check (char_length(name) between 1 and 80),
  doc jsonb not null default '{}'::jsonb check (pg_column_size(doc) <= 1500000),
  published_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists homepage_builder_projects_user_idx on public.homepage_builder_projects (user_id, updated_at desc);
alter table public.homepage_builder_projects enable row level security;
drop policy if exists "hb_projects_select_own" on public.homepage_builder_projects;
create policy "hb_projects_select_own" on public.homepage_builder_projects for select using (auth.uid() = user_id);
drop policy if exists "hb_projects_insert_own" on public.homepage_builder_projects;
create policy "hb_projects_insert_own" on public.homepage_builder_projects for insert with check (auth.uid() = user_id);
drop policy if exists "hb_projects_update_own" on public.homepage_builder_projects;
create policy "hb_projects_update_own" on public.homepage_builder_projects for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "hb_projects_delete_own" on public.homepage_builder_projects;
create policy "hb_projects_delete_own" on public.homepage_builder_projects for delete using (auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('homepage-builder-user', 'homepage-builder-user', false, 10485760,
        array['image/webp','image/png','image/jpeg','image/gif','image/svg+xml'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "hb_user_files_select_own" on storage.objects;
create policy "hb_user_files_select_own" on storage.objects for select
  using (bucket_id = 'homepage-builder-user' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "hb_user_files_insert_own" on storage.objects;
create policy "hb_user_files_insert_own" on storage.objects for insert
  with check (bucket_id = 'homepage-builder-user' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "hb_user_files_update_own" on storage.objects;
create policy "hb_user_files_update_own" on storage.objects for update
  using (bucket_id = 'homepage-builder-user' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "hb_user_files_delete_own" on storage.objects;
create policy "hb_user_files_delete_own" on storage.objects for delete
  using (bucket_id = 'homepage-builder-user' and (storage.foldername(name))[1] = auth.uid()::text);
