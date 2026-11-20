-- W02-U3 후보 원복(미적용) — aif_w02_u3_candidate.sql과 한 벌. U1·U2·W01 표와 행은 그대로 두고 U3가 더한 것만 걷어 낸다.
-- 전제(U1·U2와 같음): (가) 실행 도구가 이 파일 전체를 한 트랜잭션으로 감싼다 (나) 원복 전에 배포 쪽에서 새 호출을 막고 실행 중 호출을 비운다.
--   1) 적용 여부 확인 → 2) U3가 닿는 표를 ACCESS EXCLUSIVE **NOWAIT**로 잠금(쓰는 중이면 즉시 55P03)
--   → 3) 잠근 뒤 U3 행 확인: 근거·후속 줄·outbox 행이 하나라도 있거나 완료 결과가 연결된 단계가 있으면 거절·무변경 → 4) U3 함수·표·칸 삭제.
--   트랜잭션 없이 실행하면 2)의 최상위 LOCK TABLE이 멈춘다. 최상위 BEGIN/COMMIT 없음.
do $$
begin
  if to_regclass('public.aif_followups') is null then
    raise exception 'AIF_W02_U3_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
end $$;
lock table public.aif_job_steps, public.aif_completion_evidence, public.aif_followups, public.aif_outbox in access exclusive mode nowait;
do $$
begin
  if exists (select 1 from public.aif_completion_evidence) or exists (select 1 from public.aif_followups) or exists (select 1 from public.aif_outbox)
     or exists (select 1 from public.aif_job_steps where result_asset_id is not null or completed_at is not null) then
    raise exception 'AIF_W02_U3_ROLLBACK_REFUSED: U3 rows exist — nothing changed' using errcode = 'P0001';
  end if;
end $$;
drop function public.aif_w02_job_resume_and_reevaluate(uuid, uuid, integer);
drop function public.aif_w02_consume_outbox(uuid, text);
drop function public.aif_w02_complete_step(uuid, uuid, integer, bigint);
drop function public.aif_w02_judge_followup(uuid);
drop table public.aif_outbox;
drop table public.aif_followups;
drop table public.aif_completion_evidence;
alter table public.aif_job_steps
  drop constraint aif_job_steps_completed_fields,
  drop column completed_at,
  drop column result_asset_id;
