-- 30일 정리 예약만 끈다. 데이터와 함수는 그대로 둔다.
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'multimedia-analyzer-retention';
