-- wp-blogger-auto 「글 수집」(2026-11-27, 플랜 docs/PLAN_20261127_COLLECTOR_PORT.md · 루트 docs/PLAN_20261127_BLOG_COLLECTOR_4APP.md)
-- 주인님 결정(2026-11-27): 글감·분류는 블로그 4개 프로그램 공용 표에 저장한다 → 루트 supabase/migrations/0079_blog_shared_collector.sql
--   (blog_collected_materials · blog_edit_collected_materials() · blog_content_categories · 30일 정리 pg_cron). 워드프레스 전용 글감 표는 만들지 않는다.
-- 이 파일은 워드프레스 원고 표에 「원고를 만들 때 쓴 글감 출처」 칸만 더한다. 기존 wba_cleanup()은 바꾸지 않는다(글감 정리는 공용 함수가 함).
-- 대상: ① AIMaster 운영 DB(ref esgxyikcnnvmlhygjkth). 두 번 적용해도 오류가 없게 쓴다.

alter table public.wba_posts add column if not exists source_bundle jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'wba_posts_source_bundle_object') then
    alter table public.wba_posts add constraint wba_posts_source_bundle_object
      check (source_bundle is null or jsonb_typeof(source_bundle) = 'object');
  end if;
end $$;
