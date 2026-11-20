-- W02-U3 후보(미적용): 신뢰 근거 기반 정상 완료 + 후속 줄·outbox + 판단 함수 + 「이어서 진행」 재판단
-- (2026-11-20, CC-SNS-01, Master msg_0f10358893b7, 설계 msg_59537d06dad1, 계약 W00_BASELINE §26-5·26-6 3~3-3, U1 01d35665e·U2 3726f37d6·W01 위에 얹음).
-- ★ 후보다. supabase/migrations/ 밖, 격리 시험 DB에서만 실행. 최상위 BEGIN/COMMIT 없음(§26-8 미결 5).
-- ★ 신뢰 근거(시험 전용): aif_completion_evidence는 source = 'fixture_trusted' 하나만 허용하고, 이 후보에는 근거를 만드는 함수가 없다.
--   근거 행은 표 소유자(시험 FIXTURE의 postgres)만 넣을 수 있다 — service_role·API 역할은 표 권한이 없어 만들거나 바꿀 수 없다.
--   실제 근거 발행(서버 자기 송신 응답·서버 재조회)과 그 source 값은 U5/U7에서 정한다.
-- ★ 완료 호출자는 근거·자산·결과를 넘기지 못한다: aif_w02_complete_step(p_user, p_step, p_attempt, p_token)만 있고, 근거는 (step_id, attempt)로 함수가 스스로 찾는다.
-- 계약:
--   완료 = 공통 잠금(회원 share → 작업 update → 단계 update) → 토큰·시도 확인 → (이미 완료면 저장 결과 반복) → 근거 update 잠금·결합 확인
--     (회원·작업·단계·시도·request_key 일치, 송신 허가 뒤 발행, 미소비) → 정상 반영 조건(최신 시도·작업 미취소·실행 정책 게이트 통과·hold 없음,
--     아니면 LATE_RESULT_DEFERRED로 무변경 — 늦은 결과 회수는 U5) → W01과 같은 직렬화 경계(advisory aif_user → aif_asset) 안에서 자산 확인
--     (같은 회원·generated·ready·진행 중 삭제 없음) → 한 트랜잭션으로 단계 completed·결과 자산 연결·근거 소비·계획상 자식마다 후속 줄 1 + outbox 1.
--     예약(budget entry)은 reserved 그대로(비용 전이는 U5).
--   공통 잠금 순서(A2 — 모든 진입점이 실제로 이 순서로 잡는다):
--     회원 실행 정책 행(share) → 작업 행(update) → 원천 단계 행(step id 오름차순; 완료는 update, 판단은 share) → 후속 줄(followup id 오름차순, update)
--     → outbox 행(id 오름차순, update) → (E5) 새 후속 단계 삽입.
--     완료만 단계 뒤에 근거 행(update) → W01 경계(advisory aif_user → aif_asset → 자산 share)를 잡고, 그 뒤 새 후속 줄·outbox를 **삽입**한다(기존 행 잠금 아님).
--   판단 함수(E0·E1·E2·E3·E4·E5, 검수 E2b는 U4)는 스스로 잠그지 않는다 — 호출자(소비·재판단)가 위 순서로 모두 잡은 뒤 같은 트랜잭션에서 부른다.
--   잠그기 전에 읽은 값(outbox → 후속 줄 → 작업)은 잠근 뒤 다시 읽어 확인한다(바뀌었으면 무변경 거절).
--   후속 단계는 (job, step_key, attempt 1) 유일 — 충돌이면 연결.
--   필수 입력 NULL은 INVALID_INPUT, 업무 거절은 jsonb {ok:false, code}, 모두 무변경. 결정 시각은 잠금 뒤 clock_timestamp().

alter table public.aif_job_steps
  add column result_asset_id uuid,
  add column completed_at timestamptz,
  add constraint aif_job_steps_completed_fields check ((status = 'completed') = (result_asset_id is not null and completed_at is not null));

create table public.aif_completion_evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  job_id uuid not null,
  step_id uuid not null,
  attempt integer not null check (attempt >= 1),
  request_key text not null,
  source text not null check (source in ('fixture_trusted')),
  outcome text not null check (outcome = 'succeeded'),
  asset_id uuid not null,
  minted_at timestamptz not null,
  consumed_at timestamptz,
  unique (step_id, attempt),
  constraint aif_completion_evidence_step_fk foreign key (step_id, user_id, attempt) references public.aif_job_steps (id, user_id, attempt) on delete cascade,
  constraint aif_completion_evidence_job_fk foreign key (job_id, user_id) references public.aif_jobs (id, user_id) on delete cascade
);

create table public.aif_followups (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null,
  user_id uuid not null,
  source_step_key text not null,
  next_step_key text not null,
  source_step_id uuid not null,
  source_attempt integer not null,
  origin_generation integer not null,
  approved_generation integer,
  state text not null default 'pending' check (state in ('pending', 'blocked_policy', 'enqueued', 'denied')),
  reason text check (reason in ('paused', 'consent', 'generation', 'source_not_current', 'source_held', 'job_cancelled')),
  downstream_step_id uuid,
  updated_at timestamptz not null default now(),
  unique (job_id, source_step_key, next_step_key),
  unique (id, user_id),
  constraint aif_followups_job_fk foreign key (job_id, user_id) references public.aif_jobs (id, user_id) on delete cascade,
  constraint aif_followups_source_fk foreign key (source_step_id, user_id, source_attempt) references public.aif_job_steps (id, user_id, attempt) on delete cascade,
  constraint aif_followups_enqueued_link check ((state = 'enqueued') = (downstream_step_id is not null)),
  constraint aif_followups_reason_state check ((state in ('blocked_policy', 'denied')) = (reason is not null))
);

create table public.aif_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  followup_id uuid not null,
  generation integer not null,
  event_key text not null unique,
  created_at timestamptz not null default now(),
  consumed_at timestamptz,
  constraint aif_outbox_followup_fk foreign key (followup_id, user_id) references public.aif_followups (id, user_id) on delete cascade,
  constraint aif_outbox_key_shape check (event_key = followup_id::text || ':' || generation::text)
);

alter table public.aif_completion_evidence enable row level security;
alter table public.aif_followups enable row level security;
alter table public.aif_outbox enable row level security;
revoke all on public.aif_completion_evidence, public.aif_followups, public.aif_outbox from public, anon, authenticated, service_role;

-- 내부: 후속 줄 하나 판단(E0~E5). 잠그지 않는다 — 호출자가 공통 순서로 회원(share)·작업(update)·원천 단계(share)·후속 줄(update)을 이미 잡고 있어야 한다.
create function public.aif_w02_judge_followup(p_followup uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare f public.aif_followups; j public.aif_jobs; m public.aif_member_exec_state; s public.aif_job_steps; v_latest integer;
        v_gate_gen integer; e jsonb; v_down uuid;
begin
  select * into f from public.aif_followups where id = p_followup;
  if f.id is null then return jsonb_build_object('state', null, 'code', 'NOT_FOUND'); end if;
  -- E0
  if f.state in ('enqueued', 'denied') then
    return jsonb_build_object('state', f.state, 'reason', f.reason, 'downstream_step_id', f.downstream_step_id, 'terminal', true);
  end if;
  select * into j from public.aif_jobs where id = f.job_id;
  select * into m from public.aif_member_exec_state where user_id = f.user_id;
  select * into s from public.aif_job_steps where id = f.source_step_id;
  select max(attempt) into v_latest from public.aif_job_steps where job_id = f.job_id and step_key = f.source_step_key;
  -- E1
  if s.attempt <> v_latest or s.status <> 'completed' then
    update public.aif_followups set state = 'denied', reason = 'source_not_current', updated_at = clock_timestamp() where id = f.id;
    return jsonb_build_object('state', 'denied', 'reason', 'source_not_current');
  end if;
  if s.hold_reason is not null then
    update public.aif_followups set state = 'denied', reason = 'source_held', updated_at = clock_timestamp() where id = f.id;
    return jsonb_build_object('state', 'denied', 'reason', 'source_held');
  end if;
  -- E2
  if j.cancel_requested_at is not null then
    update public.aif_followups set state = 'denied', reason = 'job_cancelled', updated_at = clock_timestamp() where id = f.id;
    return jsonb_build_object('state', 'denied', 'reason', 'job_cancelled');
  end if;
  -- E3
  if m.paused then
    update public.aif_followups set state = 'blocked_policy', reason = 'paused', updated_at = clock_timestamp() where id = f.id;
    return jsonb_build_object('state', 'blocked_policy', 'reason', 'paused');
  end if;
  if m.consent_revoked_at is not null or m.consent_version is distinct from j.snapshot_consent_version then
    update public.aif_followups set state = 'blocked_policy', reason = 'consent', updated_at = clock_timestamp() where id = f.id;
    return jsonb_build_object('state', 'blocked_policy', 'reason', 'consent');
  end if;
  -- E4: 회원 지금 세대 = 작업 승인 세대 = 후속 줄 관문 세대
  v_gate_gen := coalesce(f.approved_generation, f.origin_generation);
  if m.pause_generation <> public.aif_w02_effective_generation(j.id) or m.pause_generation <> v_gate_gen then
    update public.aif_followups set state = 'blocked_policy', reason = 'generation', updated_at = clock_timestamp() where id = f.id;
    return jsonb_build_object('state', 'blocked_policy', 'reason', 'generation');
  end if;
  -- E5: 스냅샷 계획에서 후속 단계 금액을 읽어 (job, next_step_key, attempt 1)로 만든다. 이미 있으면 연결.
  select value into e from public.aif_preflights p, jsonb_array_elements(p.planned_steps) where p.id = j.preflight_id and value->>'step_key' = f.next_step_key;
  insert into public.aif_job_steps (job_id, user_id, step_key, attempt, request_key, estimated_cost)
    values (j.id, f.user_id, f.next_step_key, 1, 'rq:' || j.id::text || ':' || f.next_step_key, (e->>'estimated_cost')::numeric)
    on conflict (job_id, step_key, attempt) do nothing
    returning id into v_down;
  if v_down is null then
    select id into v_down from public.aif_job_steps where job_id = j.id and step_key = f.next_step_key and attempt = 1;
  end if;
  update public.aif_followups set state = 'enqueued', reason = null, downstream_step_id = v_down, updated_at = clock_timestamp() where id = f.id;
  return jsonb_build_object('state', 'enqueued', 'downstream_step_id', v_down);
end $$;

create function public.aif_w02_complete_step(p_user uuid, p_step uuid, p_attempt integer, p_token bigint) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_job uuid; m public.aif_member_exec_state; j public.aif_jobs; s public.aif_job_steps; ev public.aif_completion_evidence;
        a record; v_latest integer; v_gate text; v_now timestamptz; v_gen integer; v_fid uuid; v_n integer := 0; c record;
begin
  if p_user is null or p_step is null or p_attempt is null or p_token is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  select st.job_id into v_job from public.aif_job_steps st where st.id = p_step;
  if v_job is null then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into j from public.aif_jobs where id = v_job for update;
  if not found or j.user_id <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into s from public.aif_job_steps where id = p_step for update;
  if s.user_id <> p_user or s.job_id <> j.id then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if s.attempt <> p_attempt then return jsonb_build_object('ok', false, 'code', 'ATTEMPT_MISMATCH'); end if;
  if s.fencing_token <> p_token then return jsonb_build_object('ok', false, 'code', 'STALE_FENCING'); end if;
  -- 같은 보고의 반복: 저장된 결과를 돌려준다(새 행 0)
  if s.status = 'completed' then
    return jsonb_build_object('ok', true, 'replay', true, 'asset_id', s.result_asset_id,
      'followups', (select count(*) from public.aif_followups where source_step_id = s.id));
  end if;
  if s.status not in ('running', 'waiting_external') then return jsonb_build_object('ok', false, 'code', 'STATE_NOT_COMPLETABLE'); end if;
  if s.submit_intent_at is null then return jsonb_build_object('ok', false, 'code', 'NOT_AUTHORIZED_SEND'); end if;
  -- 신뢰 근거: 이 시도에 묶인 것만, 호출자가 넘기지 않는다
  select * into ev from public.aif_completion_evidence where step_id = s.id and attempt = s.attempt for update;
  if ev.id is null then return jsonb_build_object('ok', false, 'code', 'EVIDENCE_MISSING'); end if;
  if ev.user_id <> p_user or ev.job_id <> j.id or ev.request_key <> s.request_key
     or ev.minted_at < s.submit_intent_at or ev.consumed_at is not null then
    return jsonb_build_object('ok', false, 'code', 'EVIDENCE_MISMATCH');
  end if;
  -- 정상 반영 조건(26-5): 아니면 늦은 결과(U5)로 미루고 무변경
  select max(attempt) into v_latest from public.aif_job_steps where job_id = j.id and step_key = s.step_key;
  v_gate := public.aif_w02_gate(m, j);
  if s.attempt <> v_latest or j.cancel_requested_at is not null or v_gate is not null or s.hold_reason is not null then
    return jsonb_build_object('ok', false, 'code', 'LATE_RESULT_DEFERRED');
  end if;
  -- W01과 같은 직렬화 경계: 회원 advisory → 자산 advisory → 자산 행(share)
  perform pg_advisory_xact_lock(hashtext('aif_user:' || p_user::text));
  perform pg_advisory_xact_lock(hashtext('aif_asset:' || ev.asset_id::text));
  select t.user_id, t.kind, t.state into a from public.aif_assets t where t.id = ev.asset_id for share;
  if a.user_id is null or a.user_id <> p_user or a.kind <> 'generated' or a.state <> 'ready'
     or exists (select 1 from public.aif_asset_deletions d where d.asset_id = ev.asset_id and d.state in ('claimed', 'deleting', 'delete_unknown')) then
    return jsonb_build_object('ok', false, 'code', 'ASSET_NOT_READY');
  end if;
  v_now := clock_timestamp();
  update public.aif_job_steps set status = 'completed', result_asset_id = ev.asset_id, completed_at = v_now, lease_until = null where id = s.id;
  update public.aif_completion_evidence set consumed_at = v_now where id = ev.id;
  v_gen := public.aif_w02_effective_generation(j.id);
  for c in select value->>'step_key' as next_key
           from public.aif_preflights p, jsonb_array_elements(p.planned_steps)
           where p.id = j.preflight_id and value->>'after' = s.step_key
           order by value->>'step_key' loop
    insert into public.aif_followups (job_id, user_id, source_step_key, next_step_key, source_step_id, source_attempt, origin_generation)
      values (j.id, p_user, s.step_key, c.next_key, s.id, s.attempt, v_gen)
      on conflict (job_id, source_step_key, next_step_key) do nothing
      returning id into v_fid;
    if v_fid is not null then
      insert into public.aif_outbox (user_id, followup_id, generation, event_key) values (p_user, v_fid, v_gen, v_fid::text || ':' || v_gen::text);
      v_n := v_n + 1;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'replay', false, 'asset_id', ev.asset_id, 'followups', v_n);
end $$;

create function public.aif_w02_consume_outbox(p_user uuid, p_event_key text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare o public.aif_outbox; o2 public.aif_outbox; v_job uuid; v_src uuid; m public.aif_member_exec_state; j public.aif_jobs;
        f public.aif_followups; r jsonb; v_already boolean;
begin
  if p_user is null or p_event_key is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  -- 잠그기 전 조회(나중에 다시 확인)
  select * into o from public.aif_outbox where event_key = p_event_key;
  if o.id is null or o.user_id <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select job_id, source_step_id into v_job, v_src from public.aif_followups where id = o.followup_id;
  -- 공통 순서: 회원 → 작업 → 원천 단계 → 후속 줄 → outbox
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into j from public.aif_jobs where id = v_job for update;
  if not found or j.user_id <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  perform 1 from public.aif_job_steps where id = v_src for share;
  select * into f from public.aif_followups where id = o.followup_id for update;
  select * into o2 from public.aif_outbox where id = o.id for update;
  -- 잠근 뒤 다시 확인
  if f.id is null or f.job_id <> j.id or f.user_id <> p_user or f.source_step_id <> v_src
     or o2.id is null or o2.followup_id <> f.id or o2.event_key <> p_event_key or o2.user_id <> p_user then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  o := o2;
  v_already := o.consumed_at is not null;
  if not v_already then update public.aif_outbox set consumed_at = clock_timestamp() where id = o.id; end if;
  r := public.aif_w02_judge_followup(o.followup_id);
  return jsonb_build_object('ok', true, 'already_consumed', v_already) || r;
end $$;

-- 「이어서 진행」(U1 job_resume) + 그 작업의 pending·blocked_policy 후속 줄 관문 세대 갱신·재판단을 한 트랜잭션으로(U1 무변경)
create function public.aif_w02_job_resume_and_reevaluate(p_user uuid, p_job uuid, p_expected_revision integer) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare r jsonb; v_gen integer; f record; v_n integer := 0; v_enq integer := 0; x jsonb;
begin
  if p_user is null or p_job is null or p_expected_revision is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  r := public.aif_w02_job_resume(p_user, p_job, p_expected_revision);   -- 회원 share → 작업 update(U1 잠금 순서)
  if not (r->>'ok')::boolean then return r; end if;
  select pause_generation into v_gen from public.aif_member_exec_state where user_id = p_user;
  -- 공통 순서: (회원·작업은 위에서) → 원천 단계(id 순, share) → 후속 줄(id 순, update)
  perform 1 from public.aif_job_steps where id in (select source_step_id from public.aif_followups where job_id = p_job) order by id for share;
  perform 1 from public.aif_followups where job_id = p_job order by id for update;
  for f in select id from public.aif_followups where job_id = p_job and state in ('pending', 'blocked_policy') order by id loop
    update public.aif_followups set approved_generation = v_gen, updated_at = clock_timestamp() where id = f.id;
    x := public.aif_w02_judge_followup(f.id);
    v_n := v_n + 1;
    if x->>'state' = 'enqueued' then v_enq := v_enq + 1; end if;
  end loop;
  return r || jsonb_build_object('reevaluated', v_n, 'enqueued', v_enq);
end $$;

revoke all on function public.aif_w02_judge_followup(uuid) from public, anon, authenticated, service_role;
revoke all on function public.aif_w02_complete_step(uuid, uuid, integer, bigint) from public, anon, authenticated;
revoke all on function public.aif_w02_consume_outbox(uuid, text) from public, anon, authenticated;
revoke all on function public.aif_w02_job_resume_and_reevaluate(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.aif_w02_complete_step(uuid, uuid, integer, bigint) to service_role;
grant execute on function public.aif_w02_consume_outbox(uuid, text) to service_role;
grant execute on function public.aif_w02_job_resume_and_reevaluate(uuid, uuid, integer) to service_role;
