-- W02-U2 후보 원복(미적용) — aif_w02_u2_candidate.sql과 한 벌. U1 원장(작업·단계·예약·실행 정책·예산 상한)은 그대로 두고 U2가 더한 것만 걷어 낸다.
-- 전제(U1 A3와 같음): (가) 실행 도구가 이 파일 전체를 한 트랜잭션으로 감싼다 (나) 원복 전에 배포 쪽에서 새 호출을 막고 실행 중 호출을 비운다.
--   1) 적용 여부 확인 → 2) U2가 닿는 표(aif_jobs·aif_preflights)를 ACCESS EXCLUSIVE **NOWAIT**로 잠금(쓰는 중이면 즉시 55P03, 기다리지 않음)
--   → 3) 잠근 뒤 U2 행 확인: 스냅샷이 하나라도 있거나 preflight로 만든 작업이 하나라도 있으면 거절·무변경 → 4) U2 함수·제약·칸·표 삭제.
--   트랜잭션 없이 실행하면 2)의 최상위 LOCK TABLE이 멈춘다. 최상위 BEGIN/COMMIT 없음.
do $$
begin
  if to_regclass('public.aif_preflights') is null then
    raise exception 'AIF_W02_U2_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
end $$;
lock table public.aif_jobs, public.aif_preflights in access exclusive mode nowait;
do $$
begin
  if exists (select 1 from public.aif_preflights) or exists (select 1 from public.aif_jobs where preflight_id is not null) then
    raise exception 'AIF_W02_U2_ROLLBACK_REFUSED: U2 rows exist — nothing changed' using errcode = 'P0001';
  end if;
end $$;
drop function public.aif_w02_start(uuid, uuid, uuid, text);
drop function public.aif_w02_preflight(uuid, uuid, jsonb, jsonb, text, integer);
drop function public.aif_w02_planned_ok(jsonb);
drop function public.aif_w02_snapshot_hash(public.aif_preflights);
alter table public.aif_jobs
  drop constraint aif_jobs_preflight_owner_fk,
  drop constraint aif_jobs_preflight_once,
  drop constraint aif_jobs_idempotency_scope,
  drop constraint aif_jobs_start_fields_all_or_none,
  drop column snapshot_hash,
  drop column idempotency_key,
  drop column preflight_id,
  drop column project_id;
drop trigger aif_preflights_immutable on public.aif_preflights;
drop function public.aif_w02_preflight_immutable();
drop table public.aif_preflights;
