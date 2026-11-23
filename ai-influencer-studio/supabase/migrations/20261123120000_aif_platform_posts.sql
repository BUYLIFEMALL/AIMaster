-- AI 인플루언서 — 쓰레드·유튜브 쇼츠·인스타 릴스 게시 기록 표 (2026-11-23, CC-SNS-01).
-- 주인님 결정 「게시 기록 표 승인(SQL 먼저 보여 드림)」. ★ 아직 적용하지 않음 — 주인님이 이 SQL을 보고 승인하신 뒤 적용한다.
-- 쓰임: 플랫폼별 게시 기록·페르소나별 묶음·주간 그래프. 인스타 피드는 기존 aif_insta_posts 그대로.
-- 회원별 완전 격리(RLS: 본인 읽기만), 쓰기는 서버(서비스 키)만. 생성 30일 뒤 정리, 관리자·시험 계정 등 profiles.retention_exempt 회원은 제외.
-- 연결값·토큰은 두지 않는다(공용 member_platform_accounts·insta_accounts 재사용).

create table if not exists public.aif_platform_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('threads', 'youtube', 'reels')),
  persona_id text,                       -- 페르소나·소재의 페르소나 id(없으면 null)
  persona_name text,                     -- 화면 표시용(페르소나를 지워도 기록은 읽히게)
  status text not null check (status in ('published', 'failed')),
  privacy text check (privacy in ('private', 'unlisted', 'public')),  -- 유튜브만
  text_excerpt text not null default '', -- 글 앞부분 200자
  post_url text,
  external_id text,                      -- 플랫폼 게시물 id
  account_name text,                     -- @계정·채널 이름
  error_message text,
  published_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists aif_platform_posts_user_created_idx on public.aif_platform_posts (user_id, created_at desc);
create index if not exists aif_platform_posts_user_persona_idx on public.aif_platform_posts (user_id, persona_id, published_at desc);
alter table public.aif_platform_posts enable row level security;
drop policy if exists aif_platform_posts_select_own on public.aif_platform_posts;
create policy aif_platform_posts_select_own on public.aif_platform_posts for select to authenticated using (auth.uid() = user_id);
revoke all on public.aif_platform_posts from anon;
grant select on public.aif_platform_posts to authenticated;
grant all on public.aif_platform_posts to service_role;

select to_regclass('public.aif_platform_posts') as platform_posts_table;
