-- 게시 기록 표에 워드프레스·구글 블로그 플랫폼 허용 (2026-11-23, CC-SNS-01, 주인님 「진행해」 승인 후 운영 적용 완료)
alter table public.aif_platform_posts drop constraint if exists aif_platform_posts_platform_check;
alter table public.aif_platform_posts add constraint aif_platform_posts_platform_check
  check (platform in ('threads', 'youtube', 'reels', 'wordpress', 'blogger'));
