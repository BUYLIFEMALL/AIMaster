-- W02-U4 후보(미적용): 검수 관문 — 검수 대기·통과·최종 반려 (2026-11-20, CC-SNS-01, Master msg_0fe81265cba1 선택 A, 준비 점검 msg_2a93de84cf57,
-- 계약 W00_BASELINE §26-3 검수 관문 A7~A9·26-6 3-4·3-5·E2/E2b, U1 01d35665e·U2 3726f37d6·U3 92beba86f·W01 위에 얹음).
-- ★ 후보다. supabase/migrations/ 밖, 격리 시험 DB에서만 실행. 최상위 BEGIN/COMMIT 없음(§26-8 미결 5).
-- ★ 덮어쓰기(선택 A): U1·U3 파일은 고치지 않고, 적용된 DB의 함수 3개(aif_w02_claim·aif_w02_authorize_submit·aif_w02_judge_followup)와
--   제약 1개(aif_followups_reason_check)만 바꾼다.
--   1) 적용 전 확인: 세 함수의 pg_get_functiondef md5와 제약 정의 md5가 U1·U3 후보가 만든 값과 정확히 같아야 한다(다르면 AIF_W02_U4_PREREQ_DRIFT로 멈춤).
--   2) 보관: 이전 정의·md5·권한(proacl)을 aif_w02_u4_overlay_backup에 저장한다 — 원복은 이 원문을 그대로 실행해 되살린다.
--   3) 덮어쓰기: 원문 정의에서 정해진 문장(앵커)이 정확히 한 번 나올 때만 그 자리에 검수 검사를 끼워 넣어 다시 만든다(CREATE OR REPLACE는 권한을 유지).
-- ★ 검수자: 시험 전용 합성 권한 — 후보는 p_user = 작업 소유자만 확인하고 service_role 전용이다. 실제 검수자(회원 본인·관리자·자동 검수)·검수 내용 칸은 제품 결정.
-- 동작:
--   검수 대기(review_state = 'pending') 동안 claim·송신 허가는 REVIEW_PENDING(무변경). 완료(U3)는 공통 게이트를 바꾸지 않으므로 허용 —
--   결합 확인 결과는 저장·completed되고 후속 줄은 E2b로 blocked_policy(review_pending)에 머문다(M20g).
--   진입: 무전송 running → paused + review_pending·토큰+1·임대 해제(같은 예약 유지), 무전송 paused → 사유 추가, queued·의도 있는 시도는 그대로.
--   통과: 무전송 paused에서 review_pending 사유만 지움(다른 사유가 없으면 queued) → 표시 해제 → pending·blocked_policy(review_pending) 후속 줄을 한 번씩 판단.
--   최종 반려: D 없는 후속 줄 denied(review_rejected), enqueued 줄은 연결 보존 → review_state = 'rejected' → U1 job_cancel(무전송 시도 cancelled·예약 released,
--   의도 있는 시도는 상태·비용 그대로).
-- 공통 잠금 순서: 회원(share) → 작업(update) → 그 작업 단계(id 순, update) → 후속 줄(id 순, update) → (판단 E5) 새 후속 단계 → 예산 상한(반려 때 U1 job_cancel 안에서).

alter table public.aif_jobs
  add column review_state text check (review_state in ('pending', 'rejected')),
  add column reviewed_at timestamptz;

create table public.aif_w02_u4_overlay_backup (
  object_kind text not null check (object_kind in ('function', 'constraint')),
  object_name text primary key,
  definition text not null,
  definition_md5 text not null,
  acl text
);
alter table public.aif_w02_u4_overlay_backup enable row level security;
revoke all on public.aif_w02_u4_overlay_backup from public, anon, authenticated, service_role;

do $$
declare
  v_expect constant jsonb := jsonb_build_object(
    'aif_w02_claim', '0d040b571367ba41e030ce3b47c77e99',
    'aif_w02_authorize_submit', 'c507b8d54f7a9f2ff5e4dfaaf04f7094',
    'aif_w02_judge_followup', '7d46ef77b739475322625b46ae08b1ba');
  v_con_expect constant text := '60134cb48733d9c68dc7101af501c2fd';
  v_name text; v_oid oid; v_def text; v_con text; v_n integer;
  -- 정해진 앵커가 정확히 한 번 나올 때만 바꾼다
  v_rules jsonb := jsonb_build_array(
    jsonb_build_object('fn', 'aif_w02_claim',
      'anchor', E'  if j.cancel_requested_at is not null then return jsonb_build_object(''ok'', false, ''code'', ''JOB_CANCELLED''); end if;\n',
      'insert', E'  if j.review_state = ''pending'' then return jsonb_build_object(''ok'', false, ''code'', ''REVIEW_PENDING''); end if; -- U4 검수 관문\n'),
    jsonb_build_object('fn', 'aif_w02_authorize_submit',
      'anchor', E'  if j.cancel_requested_at is not null then return jsonb_build_object(''authorized'', false, ''code'', ''JOB_CANCELLED''); end if;\n',
      'insert', E'  if j.review_state = ''pending'' then return jsonb_build_object(''authorized'', false, ''code'', ''REVIEW_PENDING''); end if; -- U4 검수 관문\n'),
    jsonb_build_object('fn', 'aif_w02_judge_followup',
      'anchor', E'  -- E2\n',
      'insert_before', E'  -- E2(U4): 최종 반려는 취소보다 먼저 review_rejected로\n  if j.review_state = ''rejected'' then\n    update public.aif_followups set state = ''denied'', reason = ''review_rejected'', updated_at = clock_timestamp() where id = f.id;\n    return jsonb_build_object(''state'', ''denied'', ''reason'', ''review_rejected'');\n  end if;\n'),
    jsonb_build_object('fn', 'aif_w02_judge_followup',
      'anchor', E'  -- E3\n',
      'insert_before', E'  -- E2b(U4): 검수 임시 대기면 보류(끝 상태 아님, 검수 통과 때 다시 판단)\n  if j.review_state = ''pending'' then\n    update public.aif_followups set state = ''blocked_policy'', reason = ''review_pending'', updated_at = clock_timestamp() where id = f.id;\n    return jsonb_build_object(''state'', ''blocked_policy'', ''reason'', ''review_pending'');\n  end if;\n'));
  r jsonb; v_cur jsonb := '{}'::jsonb;
begin
  -- 1) 전제·지문 확인 + 2) 보관
  for v_name in select jsonb_object_keys(v_expect) loop
    select count(*), min(p.oid::bigint)::oid into v_n, v_oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = v_name;
    if v_n <> 1 then raise exception 'AIF_W02_U4_PREREQ_MISSING: %', v_name using errcode = 'P0001'; end if;
    v_def := pg_get_functiondef(v_oid);
    if md5(v_def) <> v_expect->>v_name then raise exception 'AIF_W02_U4_PREREQ_DRIFT: %', v_name using errcode = 'P0001'; end if;
    insert into public.aif_w02_u4_overlay_backup (object_kind, object_name, definition, definition_md5, acl)
      select 'function', v_name, v_def, md5(v_def), proacl::text from pg_proc where oid = v_oid;
    v_cur := v_cur || jsonb_build_object(v_name, v_def);
  end loop;
  select pg_get_constraintdef(c.oid) into v_con from pg_constraint c where c.conrelid = 'public.aif_followups'::regclass and c.conname = 'aif_followups_reason_check';
  if v_con is null then raise exception 'AIF_W02_U4_PREREQ_MISSING: aif_followups_reason_check' using errcode = 'P0001'; end if;
  if md5(v_con) <> v_con_expect then raise exception 'AIF_W02_U4_PREREQ_DRIFT: aif_followups_reason_check' using errcode = 'P0001'; end if;
  insert into public.aif_w02_u4_overlay_backup (object_kind, object_name, definition, definition_md5, acl)
    values ('constraint', 'aif_followups_reason_check', v_con, md5(v_con), null);
  -- 3) 덮어쓰기(앵커 정확히 1회)
  for r in select value from jsonb_array_elements(v_rules) loop
    v_def := v_cur->>(r->>'fn');
    v_n := (length(v_def) - length(replace(v_def, r->>'anchor', ''))) / length(r->>'anchor');
    if v_n <> 1 then raise exception 'AIF_W02_U4_ANCHOR: % (% matches)', r->>'fn', v_n using errcode = 'P0001'; end if;
    if r ? 'insert' then v_def := replace(v_def, r->>'anchor', (r->>'anchor') || (r->>'insert'));
    else v_def := replace(v_def, r->>'anchor', (r->>'insert_before') || (r->>'anchor')); end if;
    v_cur := v_cur || jsonb_build_object(r->>'fn', v_def);
  end loop;
  for v_name in select jsonb_object_keys(v_expect) loop execute v_cur->>v_name; end loop;
  alter table public.aif_followups drop constraint aif_followups_reason_check;
  alter table public.aif_followups add constraint aif_followups_reason_check check (reason in
    ('paused', 'consent', 'generation', 'source_not_current', 'source_held', 'job_cancelled', 'review_pending', 'review_rejected'));
end $$;

create function public.aif_w02_review_enter(p_user uuid, p_job uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare m public.aif_member_exec_state; j public.aif_jobs; sr record; v_paused integer := 0; v_marked integer := 0;
begin
  if p_user is null or p_job is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into j from public.aif_jobs where id = p_job for update;
  if not found or j.user_id <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if j.cancel_requested_at is not null or j.review_state = 'rejected' then return jsonb_build_object('ok', false, 'code', 'JOB_CANCELLED'); end if;
  if j.review_state = 'pending' then return jsonb_build_object('ok', true, 'changed', false); end if;
  for sr in select * from public.aif_job_steps where job_id = j.id order by id for update loop
    if sr.submit_intent_at is null and sr.status = 'running' then
      update public.aif_job_steps set status = 'paused', fencing_token = fencing_token + 1, lease_until = null,
        pause_reasons = array(select distinct x from unnest(pause_reasons || array['review_pending']) x order by x)
        where id = sr.id;
      v_paused := v_paused + 1;
    elsif sr.submit_intent_at is null and sr.status = 'paused' then
      update public.aif_job_steps set pause_reasons = array(select distinct x from unnest(pause_reasons || array['review_pending']) x order by x)
        where id = sr.id;
      v_marked := v_marked + 1;
    end if;
  end loop;
  update public.aif_jobs set review_state = 'pending', reviewed_at = clock_timestamp() where id = j.id;
  return jsonb_build_object('ok', true, 'changed', true, 'paused_steps', v_paused, 'marked_steps', v_marked);
end $$;

create function public.aif_w02_review_pass(p_user uuid, p_job uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare m public.aif_member_exec_state; j public.aif_jobs; sr record; f record; v_left text[]; v_cleared integer := 0; v_requeued integer := 0;
        v_judged integer := 0; v_enq integer := 0; x jsonb;
begin
  if p_user is null or p_job is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into j from public.aif_jobs where id = p_job for update;
  if not found or j.user_id <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if j.cancel_requested_at is not null or j.review_state = 'rejected' then return jsonb_build_object('ok', false, 'code', 'JOB_CANCELLED'); end if;
  if j.review_state is distinct from 'pending' then return jsonb_build_object('ok', false, 'code', 'NOT_IN_REVIEW'); end if;
  for sr in select * from public.aif_job_steps where job_id = j.id order by id for update loop
    if sr.submit_intent_at is null and sr.status = 'paused' and 'review_pending' = any(sr.pause_reasons) then
      v_left := array_remove(sr.pause_reasons, 'review_pending');
      update public.aif_job_steps set pause_reasons = v_left, status = case when cardinality(v_left) = 0 then 'queued' else 'paused' end where id = sr.id;
      v_cleared := v_cleared + 1;
      if cardinality(v_left) = 0 then v_requeued := v_requeued + 1; end if;
    end if;
  end loop;
  perform 1 from public.aif_followups where job_id = j.id order by id for update;
  update public.aif_jobs set review_state = null, reviewed_at = clock_timestamp() where id = j.id;
  for f in select id from public.aif_followups where job_id = j.id and (state = 'pending' or (state = 'blocked_policy' and reason = 'review_pending')) order by id loop
    x := public.aif_w02_judge_followup(f.id);
    v_judged := v_judged + 1;
    if x->>'state' = 'enqueued' then v_enq := v_enq + 1; end if;
  end loop;
  return jsonb_build_object('ok', true, 'cleared_steps', v_cleared, 'requeued_steps', v_requeued, 'judged', v_judged, 'enqueued', v_enq);
end $$;

create function public.aif_w02_review_reject(p_user uuid, p_job uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare m public.aif_member_exec_state; j public.aif_jobs; v_denied integer; c jsonb;
begin
  if p_user is null or p_job is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into j from public.aif_jobs where id = p_job for update;
  if not found or j.user_id <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if j.cancel_requested_at is not null or j.review_state = 'rejected' then return jsonb_build_object('ok', true, 'changed', false); end if;
  perform 1 from public.aif_job_steps where job_id = j.id order by id for update;
  perform 1 from public.aif_followups where job_id = j.id order by id for update;
  update public.aif_followups set state = 'denied', reason = 'review_rejected', updated_at = clock_timestamp()
    where job_id = j.id and state in ('pending', 'blocked_policy');
  get diagnostics v_denied = row_count;
  update public.aif_jobs set review_state = 'rejected', reviewed_at = clock_timestamp() where id = j.id;
  c := public.aif_w02_job_cancel(p_user, p_job);   -- 이미 잡은 회원·작업·단계를 다시 잡고 예산 상한까지(공통 순서의 끝)
  return jsonb_build_object('ok', true, 'changed', true, 'denied_followups', v_denied) || jsonb_build_object('cancel', c);
end $$;

revoke all on function public.aif_w02_review_enter(uuid, uuid) from public, anon, authenticated;
revoke all on function public.aif_w02_review_pass(uuid, uuid) from public, anon, authenticated;
revoke all on function public.aif_w02_review_reject(uuid, uuid) from public, anon, authenticated;
grant execute on function public.aif_w02_review_enter(uuid, uuid) to service_role;
grant execute on function public.aif_w02_review_pass(uuid, uuid) to service_role;
grant execute on function public.aif_w02_review_reject(uuid, uuid) to service_role;
