-- 30일 정리 예약(매시 23분). 0001 설치 뒤, pg_cron이 켜진 DB에서만 실행한다. 같은 이름이면 덮어쓰므로 다시 실행해도 하나다.
-- 되돌리기: supabase/rollback/0002_multimedia_retention_schedule.sql
BEGIN;
DO $target$
BEGIN
  IF to_regprocedure('multimedia_settings.purge_expired(integer)') IS NULL OR to_regnamespace('cron') IS NULL
  THEN RAISE EXCEPTION 'MULTIMEDIA_SCHEDULE_TARGET'; END IF;
END $target$;
SELECT cron.schedule('multimedia-analyzer-retention', '23 * * * *', 'SELECT multimedia_settings.purge_expired()');
COMMIT;
