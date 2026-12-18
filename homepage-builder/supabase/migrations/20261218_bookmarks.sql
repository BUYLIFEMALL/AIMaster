-- 2026-12-18 홈페이지 제작 자동화: 자주 쓰는 템플릿·블록 북마크(회원별). 주인님 승인 「1~6 승인」(4번 DB 표 추가).
-- 설정 성격이라 생성 콘텐츠 30일 자동 삭제 대상이 아니다. 회원 본인만 읽고 쓴다(RLS).
create table if not exists public.homepage_builder_bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('template', 'block')),
  item_id integer not null,
  title text not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);
alter table public.homepage_builder_bookmarks enable row level security;
drop policy if exists "hb_bookmarks_select_own" on public.homepage_builder_bookmarks;
create policy "hb_bookmarks_select_own" on public.homepage_builder_bookmarks for select using (auth.uid() = user_id);
drop policy if exists "hb_bookmarks_insert_own" on public.homepage_builder_bookmarks;
create policy "hb_bookmarks_insert_own" on public.homepage_builder_bookmarks for insert with check (auth.uid() = user_id);
drop policy if exists "hb_bookmarks_delete_own" on public.homepage_builder_bookmarks;
create policy "hb_bookmarks_delete_own" on public.homepage_builder_bookmarks for delete using (auth.uid() = user_id);
