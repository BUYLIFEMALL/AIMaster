-- 쇼츠 떡상 분석·대본(SVS) — 회원 생성 데이터 30일 자동 삭제 (2026-11-24, 영상 담당 CC-MOVIE-01)
-- 근거: 최상위 규칙 「일반 회원 생성 데이터는 30일 뒤 자동 삭제」, 관리자·시험 계정(profiles.retention_exempt) 열외.
-- 대상: svs_projects(분석·대본 프로젝트), svs_saved_prompts(저장한 프롬프트). 저장소 파일 없음(SVS는 DB만 씀).
-- 본보기: youtube-viral-studio cleanup_yvs_expired_favorites. 매시 41분 실행(다른 정리 작업과 시각을 겹치지 않게).
-- 적용: 운영 DB 변경·회원 데이터 삭제라 주인님 승인 뒤에만(2026-11-24 기준 30일 넘은 일반 회원 프로젝트 2건이 첫 실행에서 지워짐).

create or replace function public.cleanup_svs_generated_data()
returns bigint
language plpgsql
security definer
set search_path to ''
as $function$
declare removed bigint := 0; n bigint;
begin
  delete from public.svs_projects t
    where t.created_at <= now() - interval '30 days'
      and not exists (select 1 from public.profiles p where p.id = t.user_id and p.retention_exempt);
  get diagnostics n = row_count; removed := removed + n;

  delete from public.svs_saved_prompts t
    where t.created_at <= now() - interval '30 days'
      and not exists (select 1 from public.profiles p where p.id = t.user_id and p.retention_exempt);
  get diagnostics n = row_count; removed := removed + n;

  return removed;
end;
$function$;

revoke all on function public.cleanup_svs_generated_data() from public, anon, authenticated;

select cron.unschedule('svs-generated-data-retention-30d')
  where exists (select 1 from cron.job where jobname = 'svs-generated-data-retention-30d');
select cron.schedule('svs-generated-data-retention-30d', '41 * * * *', 'select public.cleanup_svs_generated_data();');
