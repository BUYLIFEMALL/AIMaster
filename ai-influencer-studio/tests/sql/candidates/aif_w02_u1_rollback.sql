-- W02-U1 후보 원복(미적용) — aif_w02_u1_candidate.sql과 한 벌. 이 파일을 고치면 후보도 함께 본다.
-- 여섯 표 중 하나라도 행이 있으면(작업 원장·회원 실행 정책·예산 상한 모두) 지우지 않고 멈춘다. 최상위 BEGIN/COMMIT 없음.
do $$
begin
  if to_regclass('public.aif_jobs') is null then
    raise exception 'AIF_W02_U1_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.aif_jobs) or exists (select 1 from public.aif_job_steps)
     or exists (select 1 from public.aif_budget_entries) or exists (select 1 from public.aif_job_resumes)
     or exists (select 1 from public.aif_budget_limits) or exists (select 1 from public.aif_member_exec_state) then
    raise exception 'AIF_W02_U1_ROLLBACK_REFUSED: rows exist — nothing changed' using errcode = 'P0001';
  end if;
end $$;
drop function public.aif_w02_job_cancel(uuid, uuid);
drop function public.aif_w02_job_resume(uuid, uuid, integer);
drop function public.aif_w02_member_resume(uuid);
drop function public.aif_w02_member_pause(uuid);
drop function public.aif_w02_expire_lease(uuid, uuid);
drop function public.aif_w02_authorize_submit(uuid, uuid, integer, bigint);
drop function public.aif_w02_claim(uuid, uuid, text, integer);
drop function public.aif_w02_gate(public.aif_member_exec_state, public.aif_jobs);
drop function public.aif_w02_effective_generation(uuid);
drop table public.aif_budget_entries;
drop table public.aif_job_steps;
drop table public.aif_job_resumes;
drop table public.aif_jobs;
drop table public.aif_budget_limits;
drop table public.aif_member_exec_state;
