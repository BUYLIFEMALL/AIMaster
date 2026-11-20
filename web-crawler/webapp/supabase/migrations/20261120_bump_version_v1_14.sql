-- 2026-11-20 v1.14: 30일 정리 보관 예외 보호·DB 함수 후보 선택(web_crawler_purge_candidates, 같은 날 운영 적용)
update public.programs set version = 'v1.14', updated_at = now() where slug = 'web-crawler-saas';
