-- 쓰레드·릴스 예약 게시 칸 추가 (2026-11-23, CC-SNS-01, 주인님 승인 후 운영 적용 완료). 플랜 docs/PLAN_20261123_THREADS_REELS_SCHEDULE.md
alter table public.aif_platform_posts
  add column if not exists scheduled_at timestamptz,
  add column if not exists media_paths text[] not null default '{}',
  add column if not exists updated_at timestamptz not null default now();
alter table public.aif_platform_posts drop constraint if exists aif_platform_posts_status_check;
alter table public.aif_platform_posts add constraint aif_platform_posts_status_check
  check (status in ('scheduled', 'publishing', 'published', 'failed', 'canceled'));
create index if not exists aif_platform_posts_due_idx on public.aif_platform_posts (scheduled_at) where status = 'scheduled';
