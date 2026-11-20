-- W02-U5a 후보 원복(미적용) — aif_w02_u5_candidate.sql과 한 벌. U5가 더한 칸·표·함수만 지운다(U1~U4·W01은 그대로).
-- 전제: (가) 실행 도구가 이 파일 전체를 한 트랜잭션으로 감싼다 (나) 원복 전에 새 호출을 막고 실행 중 호출을 비운다.
--   1) 적용 여부 → 2) 단계·근거·기록 표·객체 기록 표 ACCESS EXCLUSIVE NOWAIT(쓰는 중이면 즉시 55P03)
--   → 3) 잔존 U5 상태(늦은 기록 칸·근거의 서버 비용 칸·기록 표 행) 있으면 거절·무변경
--   → 4) 첫 삭제 전 객체 대조: 기록 표가 정확히 1행(aif_w02_record_late_outcome, 필수 칸 모두 있음)이고 지금 그 함수가 public에 1개·md5·소유자·권한이 기록과 같을 것
--   → 5) 함수·표·칸·제약 삭제. 트랜잭션 밖이면 2)에서 멈춘다. 최상위 BEGIN/COMMIT 없음.
do $$
begin
  if to_regclass('public.aif_w02_u5_objects') is null then
    raise exception 'AIF_W02_U5_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
end $$;
lock table public.aif_job_steps, public.aif_completion_evidence, public.aif_late_outcome_events, public.aif_w02_u5_objects in access exclusive mode nowait;
do $$
declare r record; v_n integer; v_oid oid; v_md5 text; v_owner text; v_acl text;
begin
  if exists (select 1 from public.aif_job_steps where late_outcome is not null or late_asset_id is not null or late_recorded_at is not null)
     or exists (select 1 from public.aif_completion_evidence where server_cost is not null or server_currency is not null)
     or exists (select 1 from public.aif_late_outcome_events) then
    raise exception 'AIF_W02_U5_ROLLBACK_REFUSED: durable U5 state exists — nothing changed' using errcode = 'P0001';
  end if;
  if (select count(*) from public.aif_w02_u5_objects) <> 1
     or not exists (select 1 from public.aif_w02_u5_objects where object_name = 'aif_w02_record_late_outcome'
                    and applied_md5 is not null and applied_owner is not null and applied_acl is not null) then
    raise exception 'AIF_W02_U5_ROLLBACK_REFUSED: object record invalid' using errcode = 'P0001';
  end if;
  select * into r from public.aif_w02_u5_objects;
  select count(*), min(p.oid::bigint)::oid into v_n, v_oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = r.object_name;
  if v_n <> 1 then raise exception 'AIF_W02_U5_ROLLBACK_REFUSED: object count drift %', r.object_name using errcode = 'P0001'; end if;
  select md5(pg_get_functiondef(oid)), pg_get_userbyid(proowner), proacl::text into v_md5, v_owner, v_acl from pg_proc where oid = v_oid;
  if v_md5 is distinct from r.applied_md5 or v_owner is distinct from r.applied_owner or v_acl is distinct from r.applied_acl then
    raise exception 'AIF_W02_U5_ROLLBACK_REFUSED: applied state drift %', r.object_name using errcode = 'P0001';
  end if;
end $$;
drop function public.aif_w02_record_late_outcome(uuid, uuid, integer);
drop table public.aif_late_outcome_events;
alter table public.aif_completion_evidence
  drop constraint aif_completion_evidence_server_cost_pair,
  drop column server_currency,
  drop column server_cost;
alter table public.aif_job_steps
  drop constraint aif_job_steps_late_fields,
  drop column late_recorded_at,
  drop column late_asset_id,
  drop column late_outcome;
drop table public.aif_w02_u5_objects;
