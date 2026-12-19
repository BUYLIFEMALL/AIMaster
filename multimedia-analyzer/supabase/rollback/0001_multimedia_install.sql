-- 설치 되돌리기. 회원 데이터가 한 줄이라도 있으면 멈춘다(데이터 삭제는 별도 승인 작업).
-- 예약을 켰다면 rollback/0002를 먼저 실행한다. 공용 표(profiles·user_api_keys)는 건드리지 않는다.
-- 빈 비공개 버킷 multimedia-files는 남는다(Supabase는 SQL로 버킷을 지우지 못하게 막는다 — 필요하면 대시보드에서 지운다).
BEGIN;
SET LOCAL search_path = pg_catalog;
SET LOCAL lock_timeout = '5s';
LOCK TABLE multimedia_style.records, multimedia_style.requests, multimedia_audio.uploads, multimedia_shorts.prompt_sets,
  multimedia_shorts.projects, multimedia_shorts.requests, multimedia_settings.member_settings IN ACCESS EXCLUSIVE MODE;
DO $guard$
DECLARE scheduled boolean := false;
BEGIN
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM cron.job WHERE jobname = ''multimedia-analyzer-retention'')' INTO scheduled;
  END IF;
  IF scheduled THEN RAISE EXCEPTION 'MULTIMEDIA_ROLLBACK_SCHEDULED'; END IF;
  IF EXISTS (SELECT 1 FROM multimedia_style.records) OR EXISTS (SELECT 1 FROM multimedia_style.requests)
    OR EXISTS (SELECT 1 FROM multimedia_audio.uploads) OR EXISTS (SELECT 1 FROM multimedia_shorts.prompt_sets)
    OR EXISTS (SELECT 1 FROM multimedia_shorts.projects) OR EXISTS (SELECT 1 FROM multimedia_shorts.requests)
    OR EXISTS (SELECT 1 FROM multimedia_settings.member_settings)
    OR EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'multimedia-files')
  THEN RAISE EXCEPTION 'MULTIMEDIA_ROLLBACK_HAS_DATA'; END IF;
END $guard$;
DROP TABLE multimedia_style.originals, multimedia_style.media, multimedia_style.records, multimedia_style.requests;
DROP FUNCTION multimedia_style.guard_generation_model();
DROP TABLE multimedia_audio.chunks, multimedia_audio.uploads;
DROP TABLE multimedia_shorts.prompt_sets, multimedia_shorts.projects, multimedia_shorts.requests;
DROP FUNCTION multimedia_shorts.project_retention();
DROP TABLE multimedia_settings.member_settings;
DROP FUNCTION multimedia_settings.purge_expired(integer);
DROP FUNCTION multimedia_settings.unreferenced_files(integer);
DROP SCHEMA multimedia_style, multimedia_audio, multimedia_shorts, multimedia_settings RESTRICT;
DROP ROLE multimedia_app;
COMMIT;
