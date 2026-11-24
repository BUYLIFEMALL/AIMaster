-- W02-W00 C9k-2 후보(미적용): 청구 판정(S4) 다시 시도 3회 + 소진 시 AIF01 RESOLUTION_UNSTABLE (합성 격리)
-- (2026-11-24, CC-SNS-01, 주인님 결정 2026-11-22 채팅 「C9k 1~4번 추천안」 중 1번, Master 보고 msg_1393d152686e, 설계 msg_910dc1c68cfa·msg_4711dc7fab3e,
--  C9k-1 768595cb3 위에 얹음.)
-- ★ 후보다. supabase/migrations/ 밖, 격리 시험 DB에서만 실행. 최상위 BEGIN/COMMIT 없음.
-- ★ 덮어쓰기 1개: public.aif_w02_s4_reconcile_invoice_line(이름·인자·반환·소유자·권한 그대로, 본문만). 덮어쓰기 전 정의를 백업 표에 남기고 원복이 그 정의로 되돌린다.
-- 바뀌는 것(결정 1번):
--   S4는 잠금 없이 사전 후보를 고른 뒤 공통 순서(회원 share → 작업 update → 단계 share → 결합 → 원장 → 설정 share)로 잠그고 다시 해석한다.
--   지금까지는 둘이 다르면 그 자리에서 ambiguous/drift(C9b)로 원장·충돌에 기록했다. 이제는 기록하지 않고 그 시도를 하위 블록째 되돌린 뒤(잠금·새 결합 잠금 행 포함)
--   처음부터 다시 한다. 호출당 최대 3번. 3번 모두 흔들리면 하위 블록 밖에서 AIF01 RESOLUTION_UNSTABLE → 호출 전체 0쓰기, 재시도 가능.
--   다시 시도하는 경우 셋: (가) 사전 후보 있음 → 잠금 아래 미해결 (나) 사전 후보 없음/다름 → 잠금 아래 단일 유효 대상 (다) 잠근 작업·단계 행이 후보와 다름.
--   그 밖의 판정(nonbound·invalidated·split·사전 후보 없던 unresolved·bound_conflict·applied·재전달·변경 충돌·누락 코드)은 S4 그대로.
-- 정확성은 상한에 기대지 않는다: 각 시도는 「최종 판정」 아니면 「0쓰기 되돌림」으로만 끝난다. 상한은 진행(소진 드묾)만 다루며, C9k-1(P1 입구 하나·P5 사용 중 보호)이 소진을 드물게 만든다.
-- 호출자 계약: RESOLUTION_UNSTABLE은 예외로 올라온다 — 호출자는 그 트랜잭션을 커밋하지 않고(부분 커밋 0) 나중에 같은 항목을 다시 보낸다. 반복 소진은 운영 지표·관리자 확인 대상(자동 판정 0).

do $$
begin
  -- 이미 적용됐으면 먼저 거절(적용 뒤에는 S4 함수 지문도 달라지므로 이 검사를 앞에 둔다)
  if to_regclass('public.aif_w02_c9k2_s4_backup') is not null or to_regclass('public.aif_w02_c9k2_objects') is not null then
    raise exception 'AIF_W02_C9K2_PREREQ_DRIFT: C9k-2 objects already exist' using errcode = 'P0001';
  end if;
  -- C9k-1 적용 상태(기록 10행)와 S4 청구 함수가 S4 기록 지문 그대로일 것
  if to_regclass('public.aif_w02_c9k_objects') is null or (select count(*) from public.aif_w02_c9k_objects) <> 10 then
    raise exception 'AIF_W02_C9K2_PREREQ_MISSING: C9k-1' using errcode = 'P0001';
  end if;
  -- C9k-1 물건의 지금 지문이 C9k-1 기록과 양방향 일치(2026-11-24 독립 검수 P3). 계산식은 C9k-1 원복(aif_w02_c9k_rollback.sql)과 같다.
  create temporary table qa_c9k2_c9k_now (object_kind text, object_name text, fingerprint text) on commit drop;
  insert into qa_c9k2_c9k_now (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('aif_w02_c9k_mapping_guard', 'aif_w02_c9k_target_bind_share', 'aif_w02_c9k_set_mapping')
union all
select 'table', c.relname::text, md5(coalesce(c.relacl::text, '-') || '|' || c.relrowsecurity::text || '|' || c.relforcerowsecurity::text || '|' || pg_get_userbyid(c.relowner)
    || '|' || (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' order by a.attnum)
               from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped)
    || '|' || (select coalesce(string_agg(x.conname || ':' || pg_get_constraintdef(x.oid), ',' order by x.conname), '-') from pg_constraint x where x.conrelid = c.oid))
  from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname in ('aif_w02_c9k_map_plan', 'aif_w02_c9k_objects')
union all
select 'constraint', conname::text, md5(pg_get_constraintdef(oid)) from pg_constraint
  where conrelid = 'public.aif_billing_accounts'::regclass and conname = 'aif_billing_accounts_user_id_fkey'
union all
select 'trigger', tgname::text, md5(tgenabled::text || ':' || pg_get_triggerdef(oid)) from pg_trigger
  where tgname in ('aif_billing_accounts_c9k_guard', 'aif_billing_accounts_c9k_no_truncate', 'aif_step_billing_targets_zc9k_bind_share') and not tgisinternal;
  if (select count(*) from qa_c9k2_c9k_now) <> 9
     or exists (select object_kind, object_name, fingerprint from public.aif_w02_c9k_objects where object_kind <> 'constraint_before' except select * from qa_c9k2_c9k_now)
     or exists (select * from qa_c9k2_c9k_now except select object_kind, object_name, fingerprint from public.aif_w02_c9k_objects where object_kind <> 'constraint_before') then
    raise exception 'AIF_W02_C9K2_PREREQ_DRIFT: C9k-1' using errcode = 'P0001';
  end if;
  if to_regclass('public.aif_w02_s4_objects') is null
     or (select fingerprint from public.aif_w02_s4_objects where object_kind = 'function' and object_name = 'aif_w02_s4_reconcile_invoice_line')
        is distinct from (select md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-') from pg_proc p where p.oid = 'public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text)'::regprocedure) then
    raise exception 'AIF_W02_C9K2_PREREQ_DRIFT: S4 reconcile' using errcode = 'P0001';
  end if;
end $$;

-- 덮어쓰기 전 정의(원복용). 한 행.
create table public.aif_w02_c9k2_s4_backup (
  id boolean primary key default true check (id),
  definition text not null,
  fingerprint text not null
);
create table public.aif_w02_c9k2_objects (
  object_kind text not null check (object_kind in ('function', 'table')),
  object_name text not null,
  fingerprint text not null,
  primary key (object_kind, object_name)
);
alter table public.aif_w02_c9k2_s4_backup enable row level security;
alter table public.aif_w02_c9k2_objects enable row level security;
revoke all on public.aif_w02_c9k2_s4_backup, public.aif_w02_c9k2_objects from public, anon, authenticated, service_role;
insert into public.aif_w02_c9k2_s4_backup (definition, fingerprint)
  select pg_get_functiondef(p.oid), md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-') from pg_proc p where p.oid = 'public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text)'::regprocedure;

create or replace function public.aif_w02_s4_reconcile_invoice_line(p_provider text, p_account text, p_line_no text, p_signals jsonb, p_currency text, p_amount numeric, p_source_ref text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  v_norm jsonb; v_bind text; v_content text; v_counts jsonb; e jsonb;
  v_pre jsonb; v_post jsonb; c_member uuid; c_step uuid; c_attempt integer; c_key text; c_job uuid; v_member_ok boolean := false; v_locked boolean := false;
  m public.aif_member_exec_state; j public.aif_jobs; s public.aif_job_steps; l public.aif_invoice_lines; be public.aif_budget_entries;
  x_member uuid; x_step uuid; x_attempt integer;
  v_outcome text; v_reason text := null; v_kind text; v_key text; v_intent_absent boolean := null; v_note text; v_canon boolean;
  v_try integer := 0; c_max_tries constant integer := 3;
begin
  if p_provider is null or p_account is null or p_line_no is null or p_signals is null or p_currency is null or p_amount is null or p_source_ref is null
     or length(p_provider) not between 1 and 100 or length(p_account) not between 1 and 200 or length(p_line_no) not between 1 and 200
     or p_source_ref !~ '^[A-Za-z0-9._:/-]{1,200}$'
     or jsonb_typeof(p_signals) <> 'array' or jsonb_array_length(p_signals) > 20
     or p_currency !~ '^[A-Z]{3}$' or p_amount < 0 or p_amount > 1000000 or p_amount <> round(p_amount, 4) then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;
  -- A2: 비정규 공급자·계정은 이전 S1 원장 행이 그 정확한 원래 키로 있을 때만 기존 재전달·변경 판정을 받는다(정규형으로 바꿔 다른 계정·원장과 교차 0).
  --     그런 행이 없으면 잠금 행 생성 전에 INVALID_INPUT(noncanonical) — 잠금 행·원장·비용 0쓰기.
  v_canon := p_provider = public.aif_w02_s2_canon_provider(p_provider) and p_account = public.aif_w02_s2_canon_account(p_account);
  if not v_canon and not exists (select 1 from public.aif_invoice_lines where provider = p_provider and account = p_account and line_no = p_line_no) then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'reason', 'noncanonical');
  end if;
  for e in select value from jsonb_array_elements(p_signals) loop
    if jsonb_typeof(e) <> 'object' or (select array_agg(k order by k) from jsonb_object_keys(e) k) is distinct from array['kind', 'value']
       or jsonb_typeof(e->'kind') <> 'string' or jsonb_typeof(e->'value') <> 'string'
       or (e->>'kind') not in ('request_key', 'provider_request_id') or length(btrim(e->>'value')) not between 1 and 200 then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
    end if;
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('kind', k, 'value', v) order by k, v), '[]'::jsonb) into v_norm
    from (select distinct e2->>'kind' k, btrim(e2->>'value') v from jsonb_array_elements(p_signals) e2) d;
  v_bind := md5(v_norm::text);
  v_content := md5(p_currency || ':' || (p_amount::numeric(20,4))::text);
  select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) into v_counts
    from (select e3->>'kind' k, count(*) n from jsonb_array_elements(v_norm) e3 group by 1) c;

  -- C9k-2(결정 1번): 사전 후보부터 판정까지가 한 「시도」. 잠금 아래 해석이 사전 후보와 다르면(drift) 그 시도를 하위 블록째 되돌리고
  --   (회원·작업·단계·결합·원장·설정 잠금 해제, 새 결합 잠금 행·원장·충돌·메모·비용 0) 처음부터 다시 한다. 호출당 최대 c_max_tries(3)번.
  --   3번 모두 흔들리면 하위 블록 밖에서 AIF01 RESOLUTION_UNSTABLE을 던진다 → 호출 전체 0쓰기, 항목 미처리(같은 line_no 재전달은 처음 처리로 다시), 재시도 가능.
  --   drift를 최종 판정으로 기록하지 않는다(대체 기록 0).
  <<attempts>>
  loop
  v_try := v_try + 1;
  begin
  v_pre := null; v_post := null; c_member := null; c_step := null; c_attempt := null; c_key := null; c_job := null;
  v_member_ok := false; v_locked := false; m := null; j := null; s := null; l := null; be := null;
  x_member := null; x_step := null; x_attempt := null; v_outcome := null; v_reason := null; v_kind := null; v_key := null; v_intent_absent := null;
  -- 1) 사전 후보(무잠금, 같은 해석 함수 — 시도·작업·고정 키 캡처). 키가 준비되지 않았으면 후보 없음.
  if v_canon and public.aif_w02_s4_keys_ready() then
    v_pre := public.aif_w02_s4_resolve(p_provider, p_account, v_norm);
    if not (v_pre->>'unresolved')::boolean and not (v_pre->>'invalidated')::boolean and jsonb_array_length(v_pre->'targets') = 1 then
      c_member := (v_pre->>'member')::uuid; c_step := (v_pre->'targets'->0->>'s')::uuid; c_attempt := (v_pre->'targets'->0->>'a')::integer;
      c_job := (v_pre->'targets'->0->>'j')::uuid; c_key := v_pre->'targets'->0->>'k';
      select * into m from public.aif_member_exec_state where user_id = c_member for share;
      v_member_ok := found;
      if v_member_ok then
        select * into j from public.aif_jobs where id = c_job for update;
        select * into s from public.aif_job_steps where id = c_step for share;
        v_locked := j.id is not null and s.id is not null;
      end if;
    end if;
  end if;

  begin
  -- 비정규(이전 원장) 경로는 잠금 행을 새로 만들지 않고 S1이 만든 그 정확한 키의 잠금 행만 잡는다
  if v_canon then
    insert into public.aif_billing_bind_locks (provider, account) values (p_provider, p_account) on conflict (provider, account) do nothing;
  end if;
  perform 1 from public.aif_billing_bind_locks where provider = p_provider and account = p_account for update;
  select * into l from public.aif_invoice_lines where provider = p_provider and account = p_account and line_no = p_line_no for update;
  if l.id is null and not v_canon then
    raise exception using errcode = 'AIF01', message = 'NONCANONICAL';
  end if;
  if l.id is not null then
    if l.binding_signature = v_bind and l.content_signature = v_content then
      return jsonb_build_object('ok', true, 'replay', true, 'outcome', l.outcome, 'reason', l.reason);
    end if;
    if l.binding_signature <> v_bind then
      v_kind := 'binding_changed'; v_key := 'bind:' || md5(jsonb_build_array(p_provider, p_account, p_line_no, v_bind)::text);
    else
      v_kind := 'content_changed'; v_key := 'cont:' || md5(jsonb_build_array(p_provider, p_account, p_line_no, v_bind, v_content)::text);
    end if;
    insert into public.aif_cost_conflicts (conflict_key, kind, provider, account, line_no, user_id, step_id, attempt, source_ref,
        delivered_currency, delivered_amount, delivered_binding_signature, delivered_content_signature, delivered_signal_counts,
        stored_binding_signature, stored_content_signature)
      values (v_key, v_kind, p_provider, p_account, p_line_no, l.user_id, l.step_id, l.attempt, p_source_ref,
        p_currency, p_amount, v_bind, v_content, v_counts, l.binding_signature, l.content_signature)
      on conflict (conflict_key) do nothing;
    return jsonb_build_object('ok', true, 'replay', false, 'outcome', l.outcome, 'reason', l.reason, 'conflict', v_kind);
  end if;

  -- 2) 새 항목: 설정 행 FOR SHARE(키 회전과 직렬화) → 키 준비 확인 → 최종 해석
  perform 1 from public.aif_w02_s2_digest_config for share;
  if not public.aif_w02_s4_keys_ready() then
    raise exception using errcode = 'AIF01', message = 'KEY_UNAVAILABLE';
  end if;
  v_post := public.aif_w02_s4_resolve(p_provider, p_account, v_norm);
  if jsonb_array_length(v_norm) = 0 then
    v_outcome := 'nonbound';
  elsif (v_post->>'invalidated')::boolean then
    v_outcome := 'ambiguous'; v_reason := 'invalidated';
  elsif jsonb_array_length(v_post->'targets') > 1 then
    v_outcome := 'ambiguous'; v_reason := 'split';
  elsif (v_post->>'unresolved')::boolean then
    if c_step is not null then raise exception using errcode = 'AIF02', message = 'RETRY'; end if;
    v_outcome := 'ambiguous'; v_reason := 'unresolved';
  elsif c_step is null or (v_post->'targets'->0->>'s')::uuid is distinct from c_step or (v_post->'targets'->0->>'a')::integer is distinct from c_attempt
     or (v_post->'targets'->0->>'j')::uuid is distinct from c_job or (v_post->'targets'->0->>'k') is distinct from c_key
     or (v_post->>'member')::uuid is distinct from c_member then
    raise exception using errcode = 'AIF02', message = 'RETRY';
  elsif not v_member_ok then
    raise exception using errcode = 'AIF01', message = 'MEMBER_STATE_MISSING';
  elsif not v_locked or j.id is distinct from c_job or j.user_id is distinct from c_member or s.user_id is distinct from c_member
     or s.job_id is distinct from c_job or s.attempt is distinct from c_attempt or s.request_key is distinct from c_key then
    raise exception using errcode = 'AIF02', message = 'RETRY';
  else
    x_member := c_member; x_step := c_step; x_attempt := c_attempt;
    perform 1 from public.aif_budget_limits where user_id = x_member for update;
    if not found then raise exception using errcode = 'AIF01', message = 'BUDGET_LIMIT_MISSING'; end if;
    select * into be from public.aif_budget_entries where step_id = x_step and attempt = x_attempt for update;
    if be.id is null then raise exception using errcode = 'AIF01', message = 'COST_ENTRY_MISSING'; end if;
    v_intent_absent := s.submit_intent_at is null;
    if be.cost_status = 'released' then v_reason := 'released';
    elsif v_intent_absent then v_reason := 'no_intent';
    elsif be.cost_status = 'confirmed' then v_reason := 'already_confirmed';
    elsif p_currency <> be.currency then v_reason := 'currency';
    end if;
    if v_reason is not null then v_outcome := 'bound_conflict';
    else
      v_outcome := 'applied';
      update public.aif_budget_entries set cost_status = 'confirmed', amount = p_amount where id = be.id;
    end if;
  end if;
  insert into public.aif_invoice_lines (provider, account, line_no, source_ref, source_signals, binding_signature, content_signature, currency, amount,
      outcome, reason, user_id, step_id, attempt, prior_amount)
    values (p_provider, p_account, p_line_no, p_source_ref, v_norm, v_bind, v_content, p_currency, p_amount, v_outcome, v_reason,
      case when v_outcome in ('bound_conflict', 'applied') then x_member end,
      case when v_outcome in ('bound_conflict', 'applied') then x_step end,
      case when v_outcome in ('bound_conflict', 'applied') then x_attempt end,
      case when v_outcome = 'applied' then be.amount end);
  if v_outcome in ('ambiguous', 'bound_conflict') then
    v_key := v_outcome || ':' || md5(jsonb_build_array(p_provider, p_account, p_line_no, v_bind)::text);
    insert into public.aif_cost_conflicts (conflict_key, kind, reason, provider, account, line_no, user_id, step_id, attempt, source_ref,
        delivered_currency, delivered_amount, delivered_binding_signature, delivered_content_signature, delivered_signal_counts,
        seen_cost_status, seen_release_reason, intent_absent)
      values (v_key, v_outcome, v_reason, p_provider, p_account, p_line_no,
        case when v_outcome = 'bound_conflict' then x_member end, case when v_outcome = 'bound_conflict' then x_step end,
        case when v_outcome = 'bound_conflict' then x_attempt end, p_source_ref,
        p_currency, p_amount, v_bind, v_content, v_counts,
        case when v_outcome = 'bound_conflict' then be.cost_status end,
        case when v_outcome = 'bound_conflict' then be.release_reason end,
        case when v_outcome = 'bound_conflict' then v_intent_absent end)
      on conflict (conflict_key) do nothing;
  end if;
  for v_note in select jsonb_array_elements_text(v_post->'notes') loop
    insert into public.aif_w02_s4_line_notes (provider, account, line_no, note) values (p_provider, p_account, p_line_no, v_note) on conflict do nothing;
  end loop;
  return jsonb_build_object('ok', true, 'replay', false, 'outcome', v_outcome, 'reason', v_reason)
    || case when v_outcome in ('bound_conflict', 'applied') then jsonb_build_object('step_id', x_step, 'attempt', x_attempt) else '{}'::jsonb end;
  exception when sqlstate 'AIF01' then
    if sqlerrm = 'NONCANONICAL' then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'reason', 'noncanonical'); end if;
    return jsonb_build_object('ok', false, 'code', sqlerrm);
  end;
  exception when sqlstate 'AIF02' then
    exit attempts when v_try >= c_max_tries;
  end;
  end loop;
  raise exception using errcode = 'AIF01', message = 'RESOLUTION_UNSTABLE';
end $$;

-- create or replace는 소유자·권한을 그대로 둔다 — 같다는 것을 적용 안에서 확인한다
do $$
begin
  if (select split_part(fingerprint, '|', 2) || '|' || split_part(fingerprint, '|', 3) from public.aif_w02_c9k2_s4_backup)
     is distinct from (select pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-') from pg_proc p where p.oid = 'public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text)'::regprocedure) then
    raise exception 'AIF_W02_C9K2_APPLY_REFUSED: owner or ACL changed' using errcode = 'P0001';
  end if;
end $$;

-- 적용 직후 기록: 덮어쓴 함수 1 + C9k-2 표 2 — 원복이 같은 질의로 다시 계산해 양방향 대조한다
insert into public.aif_w02_c9k2_objects (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p where p.oid = 'public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text)'::regprocedure
union all
select 'table', c.relname::text, md5(coalesce(c.relacl::text, '-') || '|' || c.relrowsecurity::text || '|' || pg_get_userbyid(c.relowner)
    || '|' || (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' order by a.attnum)
               from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped)
    || '|' || (select coalesce(string_agg(x.conname || ':' || pg_get_constraintdef(x.oid), ',' order by x.conname), '-') from pg_constraint x where x.conrelid = c.oid))
  from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname in ('aif_w02_c9k2_s4_backup', 'aif_w02_c9k2_objects');
