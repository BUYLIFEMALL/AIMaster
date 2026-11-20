-- W02-U4 후보 원복(미적용) — aif_w02_u4_candidate.sql과 한 벌. 덮어쓴 함수 4개·제약 1개를 보관 원문 그대로 되살리고 U4 함수·칸·보관 표를 지운다.
-- 전제(U1~U3와 같음): (가) 실행 도구가 이 파일 전체를 한 트랜잭션으로 감싼다 (나) 원복 전에 배포 쪽에서 새 호출을 막고 실행 중 호출을 비운다.
--   1) 적용 여부 확인 → 2) 작업·단계·후속 줄·보관 표를 ACCESS EXCLUSIVE **NOWAIT**로 잠금(쓰는 중이면 즉시 55P03)
--   → 3) 오래 남는 U4 상태(검수 표시가 있는 작업·review 사유의 후속 줄·review_pending 사유의 단계)가 있으면 거절·무변경
--   → 4) 첫 삭제·수정 전에 현재 객체가 「적용 직후 기록」과 정확히 같은지 확인(A2): 보관 8행(덮어쓴 함수 4·새 함수 3·제약 1)이 모두 기록을 가졌고,
--      그 이름마다 public에 함수가 정확히 1개·정의 md5·소유자·proacl이 기록과 같고, 제약 정의 md5가 기록과 같고, aif_w02_review_* 다른 함수가 없을 것.
--      하나라도 다르면(뒤에 고친 정의·권한·제약, 섞인 객체) AIF_W02_U4_ROLLBACK_REFUSED로 무변경 중단.
--   → 5) 검수 함수 삭제 → 보관 원문으로 함수 복원(복원 뒤 md5·소유자·권한이 이전 값과 같은지 확인) → 제약 복원(md5 확인) → 칸·보관 표 삭제.
--   트랜잭션 없이 실행하면 2)의 최상위 LOCK TABLE이 멈춘다. 최상위 BEGIN/COMMIT 없음.
do $$
begin
  if to_regclass('public.aif_w02_u4_overlay_backup') is null then
    raise exception 'AIF_W02_U4_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
end $$;
lock table public.aif_jobs, public.aif_job_steps, public.aif_followups, public.aif_w02_u4_overlay_backup in access exclusive mode nowait;
do $$
declare b record; v_n integer; v_oid oid; v_md5 text; v_owner text; v_acl text;
begin
  if exists (select 1 from public.aif_jobs where review_state is not null or reviewed_at is not null)
     or exists (select 1 from public.aif_followups where reason in ('review_pending', 'review_rejected'))
     or exists (select 1 from public.aif_job_steps where 'review_pending' = any(pause_reasons)) then
    raise exception 'AIF_W02_U4_ROLLBACK_REFUSED: durable U4 state exists — nothing changed' using errcode = 'P0001';
  end if;
  if (select count(*) from public.aif_w02_u4_overlay_backup where object_kind = 'overlay_function' and definition is not null and applied_md5 is not null) <> 4
     or (select count(*) from public.aif_w02_u4_overlay_backup where object_kind = 'new_function' and applied_md5 is not null) <> 3
     or (select count(*) from public.aif_w02_u4_overlay_backup where object_kind = 'constraint' and definition is not null and applied_md5 is not null) <> 1
     or (select count(*) from public.aif_w02_u4_overlay_backup) <> 8 then
    raise exception 'AIF_W02_U4_ROLLBACK_REFUSED: backup incomplete' using errcode = 'P0001';
  end if;
  for b in select * from public.aif_w02_u4_overlay_backup where object_kind in ('overlay_function', 'new_function') order by object_name loop
    select count(*), min(p.oid::bigint)::oid into v_n, v_oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = b.object_name;
    if v_n <> 1 then raise exception 'AIF_W02_U4_ROLLBACK_REFUSED: object count drift %', b.object_name using errcode = 'P0001'; end if;
    select md5(pg_get_functiondef(oid)), pg_get_userbyid(proowner), proacl::text into v_md5, v_owner, v_acl from pg_proc where oid = v_oid;
    if v_md5 <> b.applied_md5 or v_owner <> b.applied_owner or v_acl is distinct from b.applied_acl then
      raise exception 'AIF_W02_U4_ROLLBACK_REFUSED: applied state drift %', b.object_name using errcode = 'P0001';
    end if;
  end loop;
  if md5(pg_get_constraintdef((select oid from pg_constraint where conrelid = 'public.aif_followups'::regclass and conname = 'aif_followups_reason_check')))
     is distinct from (select applied_md5 from public.aif_w02_u4_overlay_backup where object_kind = 'constraint') then
    raise exception 'AIF_W02_U4_ROLLBACK_REFUSED: applied state drift aif_followups_reason_check' using errcode = 'P0001';
  end if;
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'aif\_w02\_review\_%') <> 3 then
    raise exception 'AIF_W02_U4_ROLLBACK_REFUSED: unexpected review functions' using errcode = 'P0001';
  end if;
end $$;
drop function public.aif_w02_review_reject(uuid, uuid);
drop function public.aif_w02_review_pass(uuid, uuid);
drop function public.aif_w02_review_enter(uuid, uuid);
do $$
declare b record; v_def text; v_owner text; v_acl text; v_con text;
begin
  for b in select * from public.aif_w02_u4_overlay_backup where object_kind = 'overlay_function' order by object_name loop
    execute b.definition;
    select pg_get_functiondef(p.oid), pg_get_userbyid(p.proowner), p.proacl::text into v_def, v_owner, v_acl
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = b.object_name;
    if md5(v_def) <> b.definition_md5 or v_owner <> b.owner_name or v_acl is distinct from b.acl then
      raise exception 'AIF_W02_U4_ROLLBACK_RESTORE_MISMATCH: %', b.object_name using errcode = 'P0001';
    end if;
  end loop;
  select definition into v_con from public.aif_w02_u4_overlay_backup where object_kind = 'constraint' and object_name = 'aif_followups_reason_check';
  alter table public.aif_followups drop constraint aif_followups_reason_check;
  execute 'alter table public.aif_followups add constraint aif_followups_reason_check ' || v_con;
  if md5(pg_get_constraintdef((select oid from pg_constraint where conrelid = 'public.aif_followups'::regclass and conname = 'aif_followups_reason_check')))
     <> (select definition_md5 from public.aif_w02_u4_overlay_backup where object_name = 'aif_followups_reason_check') then
    raise exception 'AIF_W02_U4_ROLLBACK_RESTORE_MISMATCH: aif_followups_reason_check' using errcode = 'P0001';
  end if;
end $$;
alter table public.aif_jobs drop column reviewed_at, drop column review_state;
drop table public.aif_w02_u4_overlay_backup;
