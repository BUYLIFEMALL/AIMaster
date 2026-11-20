-- W02-U1 후보(미적용): 작업 원장 핵심 — claim·fencing·임대·송신 허가 1회·회원 중지/재개 세대·무전송 해제·불확실 보류·예산 상한 경계
-- (2026-11-20, CC-SNS-01, Master msg_78a2ab202787, 계약 W00_BASELINE §26 A20 = 6d447e1e2).
-- ★ 이 파일은 후보다. supabase/migrations/ 밖에 있고 어느 DB에도 적용하지 않았다(격리 시험 DB에서만 실행).
-- ★ 최상위 BEGIN/COMMIT 없음(§26-8 미결 5 — 실행 도구가 트랜잭션으로 감싼다는 전제, R1 적용판과 같은 원칙).
-- ★ 정책 값 없음: 통화·하루 상한·시간대의 기본값을 두지 않는다. 회원 예산 상한 행(aif_budget_limits)이 없으면 claim은 거절한다.
--   시간대 출처(미결 1)·기본 상한/통화(미결 2)·회원 실행 정책 행과 기존 표의 관계(미결 9)는 미결 — 표 이름·칸은 후보다.
-- 범위 밖(U2 이후): 사전 점검·시작 멱등, 결과 보고·후속 줄·outbox, 검수 관문, 비용 전이표·청구·결합 등록부, /api/aif/* 연결, 공급자 연결.
--
-- 잠금 순서(§26-3): 회원 실행 정책 행 → 작업 행 → 단계 행(step_id 오름차순) → 회원 예산 상한 행.
--   회원 중지·재개는 회원 행 for update, 그 밖의 함수는 회원 행 for share. 작업 행은 언제나 for update(배타).
-- 응답: 업무상 거절은 예외 대신 jsonb {ok:false, code}로 돌려주고 아무것도 바꾸지 않는다(예산 초과만 예외 — 단계를 paused(budget_limit)로 남김).
-- 소유자: 모든 함수가 p_user = 작업·단계의 소유자인지 확인한다. 다르면 NOT_FOUND(존재 여부를 알리지 않음).
--   스키마도 묶는다(A2): 단계는 (job_id, user_id)로 작업에, 예약은 (step_id, user_id, attempt)로 단계에 복합 외래 키 — 소유자·시도가 어긋난 행은 들어가지 못한다.
-- 필수 입력(A2): p_user·p_step·p_job·p_attempt·p_token·p_expected_revision 중 하나라도 NULL이면 INVALID_INPUT, 무변경.
-- 시각(A2): 허가·만료 판정, 새 예약의 날짜, claim 임대 시작은 모두 잠금을 다 잡은 뒤 clock_timestamp()로 정한다(트랜잭션 시작 시각 now()가 아님).
--   기존 예약 재사용은 저장된 budget_day·금액을 그대로 쓴다.
-- 권한: 표는 행 단위 보안 켬·정책 0·API 역할 권한 0. 함수는 소유자 권한 실행, 검색 경로 고정, service_role만 실행.

create table public.aif_member_exec_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  paused boolean not null default false,
  pause_generation integer not null default 0 check (pause_generation >= 0),
  consent_version integer,
  consent_revoked_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.aif_budget_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  daily_limit numeric(12,4) not null check (daily_limit >= 0),
  time_zone text not null check (length(time_zone) between 1 and 64),
  updated_at timestamptz not null default now()
);

create table public.aif_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  snapshot_generation integer not null check (snapshot_generation >= 0),
  snapshot_consent_version integer not null,
  revision integer not null default 0 check (revision >= 0),
  cancel_requested_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.aif_job_resumes (
  job_id uuid not null references public.aif_jobs(id) on delete cascade,
  seq integer not null check (seq >= 1),
  generation integer not null,
  consent_version integer not null,
  approved_by uuid not null,
  created_at timestamptz not null default now(),
  primary key (job_id, seq),
  unique (job_id, generation)
);

create table public.aif_job_steps (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.aif_jobs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  step_key text not null check (length(step_key) between 1 and 100),
  attempt integer not null check (attempt >= 1),
  status text not null default 'queued'
    check (status in ('queued', 'running', 'paused', 'waiting_external', 'uncertain', 'completed', 'failed', 'cancelled')),
  executor text check (executor in ('server', 'browser', 'runner')),
  fencing_token bigint not null default 0 check (fencing_token >= 0),
  lease_until timestamptz,
  submit_intent_at timestamptz,
  request_key text not null unique check (length(request_key) between 8 and 200),
  pause_reasons text[] not null default '{}',
  hold_reason text check (hold_reason in ('global_pause', 'consent_revoked')),
  estimated_cost numeric(12,4) not null check (estimated_cost >= 0),
  provider_request_id text,
  unique (job_id, step_key, attempt),
  unique (id, user_id, attempt),
  constraint aif_job_steps_job_owner_fk foreign key (job_id, user_id) references public.aif_jobs (id, user_id) on delete cascade
);

create table public.aif_budget_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  step_id uuid not null references public.aif_job_steps(id) on delete cascade,
  attempt integer not null check (attempt >= 1),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  amount numeric(12,4) not null check (amount >= 0),
  budget_day date not null,
  cost_status text not null check (cost_status in ('reserved', 'estimated', 'confirmed', 'released')),
  release_reason text check (release_reason in ('local_no_send', 'server_nonbilling_reject')),
  release_evidence text,
  released_at timestamptz,
  created_at timestamptz not null default now(),
  unique (step_id, attempt),
  constraint aif_budget_entries_step_owner_attempt_fk foreign key (step_id, user_id, attempt) references public.aif_job_steps (id, user_id, attempt) on delete cascade,
  constraint aif_budget_entries_release_pair check ((cost_status = 'released') = (release_reason is not null and released_at is not null))
);
create index aif_budget_entries_user_day_idx on public.aif_budget_entries (user_id, budget_day) where cost_status <> 'released';
create index aif_job_steps_job_key_idx on public.aif_job_steps (job_id, step_key, attempt desc);

alter table public.aif_member_exec_state enable row level security;
alter table public.aif_budget_limits enable row level security;
alter table public.aif_jobs enable row level security;
alter table public.aif_job_resumes enable row level security;
alter table public.aif_job_steps enable row level security;
alter table public.aif_budget_entries enable row level security;
revoke all on public.aif_member_exec_state, public.aif_budget_limits, public.aif_jobs, public.aif_job_resumes,
              public.aif_job_steps, public.aif_budget_entries from public, anon, authenticated, service_role;

-- 내부: 작업의 유효 세대(가장 최근 재개 승인 기록의 세대, 없으면 스냅샷 세대)
create function public.aif_w02_effective_generation(p_job uuid) returns integer
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select coalesce(
    (select r.generation from public.aif_job_resumes r where r.job_id = p_job order by r.seq desc limit 1),
    (select j.snapshot_generation from public.aif_jobs j where j.id = p_job))
$$;

-- 내부: 회원 실행 정책 판정(가 미중지 · 나 동의 유효·버전 일치 · 다 세대 일치)
create function public.aif_w02_gate(m public.aif_member_exec_state, j public.aif_jobs) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
begin
  if m.paused then return 'PAUSED'; end if;
  if m.consent_revoked_at is not null or m.consent_version is distinct from j.snapshot_consent_version then return 'CONSENT'; end if;
  if m.pause_generation <> public.aif_w02_effective_generation(j.id) then return 'GENERATION'; end if;
  return null;
end $$;

-- claim: 단계 하나를 실행기에게 임대한다. 예산은 이 안에서만 예약(또는 같은 시도의 기존 예약 재사용)한다.
create function public.aif_w02_claim(p_user uuid, p_step uuid, p_executor text, p_lease_seconds integer) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  v_job uuid; m public.aif_member_exec_state; j public.aif_jobs; s public.aif_job_steps; lim public.aif_budget_limits;
  e public.aif_budget_entries; v_latest integer; v_gate text; v_day date; v_sum numeric; v_token bigint; v_now timestamptz;
begin
  if p_user is null or p_step is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  if p_lease_seconds is null or p_lease_seconds < 1 or p_lease_seconds > 3600 then return jsonb_build_object('ok', false, 'code', 'INVALID_LEASE'); end if;
  if p_executor is null or p_executor not in ('server', 'browser', 'runner') then return jsonb_build_object('ok', false, 'code', 'INVALID_EXECUTOR'); end if;
  select st.job_id into v_job from public.aif_job_steps st where st.id = p_step;
  if v_job is null then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into j from public.aif_jobs where id = v_job for update;
  if not found or j.user_id <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into s from public.aif_job_steps where id = p_step for update;
  if s.user_id <> p_user or s.job_id <> j.id then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select max(st.attempt) into v_latest from public.aif_job_steps st where st.job_id = j.id and st.step_key = s.step_key;
  if s.attempt <> v_latest then return jsonb_build_object('ok', false, 'code', 'NOT_LATEST'); end if;
  if not (s.status = 'queued' or (s.status = 'paused' and s.submit_intent_at is null)) then return jsonb_build_object('ok', false, 'code', 'NOT_CLAIMABLE'); end if;
  if j.cancel_requested_at is not null then return jsonb_build_object('ok', false, 'code', 'JOB_CANCELLED'); end if;
  v_gate := public.aif_w02_gate(m, j);
  if v_gate is not null then return jsonb_build_object('ok', false, 'code', v_gate); end if;
  select * into lim from public.aif_budget_limits where user_id = p_user for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'BUDGET_LIMIT_MISSING'); end if;
  if lim.currency <> j.currency then return jsonb_build_object('ok', false, 'code', 'CURRENCY_MISMATCH'); end if;
  select * into e from public.aif_budget_entries where step_id = s.id and attempt = s.attempt for update;
  v_now := clock_timestamp(); -- 모든 잠금(회원·작업·단계·예산 상한·기존 예약 행) 뒤의 실제 시각 — 새 예약 날짜와 임대 시작의 결정 시각
  if e.id is not null then
    if e.cost_status <> 'reserved' then return jsonb_build_object('ok', false, 'code', 'RESERVATION_STATE'); end if;
    v_day := e.budget_day; -- 같은 시도 재claim: 기존 예약 재사용(새 행 0, 날짜·금액 그대로, 상한 재검사 없음 — 이미 합산 중)
  else
    begin
      v_day := (v_now at time zone lim.time_zone)::date;
    exception when others then
      return jsonb_build_object('ok', false, 'code', 'INVALID_TIME_ZONE');
    end;
    select coalesce(sum(be.amount), 0) into v_sum from public.aif_budget_entries be
      where be.user_id = p_user and be.budget_day = v_day and be.cost_status <> 'released';
    if v_sum + s.estimated_cost > lim.daily_limit then
      update public.aif_job_steps set status = 'paused',
        pause_reasons = array(select distinct r from unnest(pause_reasons || array['budget_limit']) r order by r)
        where id = s.id;
      return jsonb_build_object('ok', false, 'code', 'BUDGET_EXCEEDED', 'used', v_sum, 'limit', lim.daily_limit);
    end if;
    insert into public.aif_budget_entries (user_id, step_id, attempt, currency, amount, budget_day, cost_status)
      values (p_user, s.id, s.attempt, j.currency, s.estimated_cost, v_day, 'reserved');
  end if;
  update public.aif_job_steps set status = 'running', executor = p_executor, fencing_token = fencing_token + 1,
      lease_until = v_now + make_interval(secs => p_lease_seconds), pause_reasons = '{}'
    where id = s.id returning fencing_token into v_token;
  return jsonb_build_object('ok', true, 'step_id', s.id, 'attempt', s.attempt, 'fencing_token', v_token,
                            'request_key', s.request_key, 'budget_day', v_day);
end $$;

-- 송신 허가: 같은 잠금 경계에서 모든 조건을 다시 보고 submit_intent_at을 한 번만 확정한다. 아니면 무변경 false.
create function public.aif_w02_authorize_submit(p_user uuid, p_step uuid, p_attempt integer, p_token bigint) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  v_job uuid; m public.aif_member_exec_state; j public.aif_jobs; s public.aif_job_steps; v_latest integer; v_gate text; v_reserved boolean; v_now timestamptz;
begin
  if p_user is null or p_step is null or p_attempt is null or p_token is null then return jsonb_build_object('authorized', false, 'code', 'INVALID_INPUT'); end if;
  select st.job_id into v_job from public.aif_job_steps st where st.id = p_step;
  if v_job is null then return jsonb_build_object('authorized', false, 'code', 'NOT_FOUND'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('authorized', false, 'code', 'NOT_FOUND'); end if;
  select * into j from public.aif_jobs where id = v_job for update;
  if not found or j.user_id <> p_user then return jsonb_build_object('authorized', false, 'code', 'NOT_FOUND'); end if;
  select * into s from public.aif_job_steps where id = p_step for update;
  if s.user_id <> p_user or s.job_id <> j.id then return jsonb_build_object('authorized', false, 'code', 'NOT_FOUND'); end if;
  select max(st.attempt) into v_latest from public.aif_job_steps st where st.job_id = j.id and st.step_key = s.step_key;
  if s.attempt <> p_attempt or s.attempt <> v_latest then return jsonb_build_object('authorized', false, 'code', 'NOT_LATEST'); end if;
  if s.fencing_token <> p_token then return jsonb_build_object('authorized', false, 'code', 'STALE_FENCING'); end if;
  if s.status <> 'running' then return jsonb_build_object('authorized', false, 'code', 'NOT_RUNNING'); end if;
  v_now := clock_timestamp(); -- 잠금 뒤의 실제 시각
  if s.lease_until is null or s.lease_until <= v_now then return jsonb_build_object('authorized', false, 'code', 'LEASE_EXPIRED'); end if;
  if s.submit_intent_at is not null then return jsonb_build_object('authorized', false, 'code', 'ALREADY_AUTHORIZED'); end if;
  if j.cancel_requested_at is not null then return jsonb_build_object('authorized', false, 'code', 'JOB_CANCELLED'); end if;
  v_gate := public.aif_w02_gate(m, j);
  if v_gate is not null then return jsonb_build_object('authorized', false, 'code', v_gate); end if;
  select exists (select 1 from public.aif_budget_entries be where be.step_id = s.id and be.attempt = s.attempt and be.cost_status = 'reserved')
    into v_reserved;
  if not v_reserved then return jsonb_build_object('authorized', false, 'code', 'NO_RESERVATION'); end if;
  update public.aif_job_steps set submit_intent_at = v_now where id = s.id;
  return jsonb_build_object('authorized', true, 'step_id', s.id, 'attempt', s.attempt);
end $$;

-- 임대 만료 처리: 의도 없음 → paused(executor_offline)·토큰+1(같은 예약 유지) / 의도 있음·번호 없음 → uncertain(예약 유지) / 번호 있음 → 무변경
create function public.aif_w02_expire_lease(p_user uuid, p_step uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_job uuid; m public.aif_member_exec_state; j public.aif_jobs; s public.aif_job_steps;
begin
  if p_user is null or p_step is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  select st.job_id into v_job from public.aif_job_steps st where st.id = p_step;
  if v_job is null then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into j from public.aif_jobs where id = v_job for update;
  if not found or j.user_id <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into s from public.aif_job_steps where id = p_step for update;
  if s.user_id <> p_user or s.job_id <> j.id then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if s.status <> 'running' or s.lease_until is null or s.lease_until > clock_timestamp() then return jsonb_build_object('ok', false, 'code', 'NOT_EXPIRED'); end if;
  if s.submit_intent_at is null then
    update public.aif_job_steps set status = 'paused', fencing_token = fencing_token + 1, lease_until = null,
      pause_reasons = array(select distinct r from unnest(pause_reasons || array['executor_offline']) r order by r)
      where id = s.id;
    return jsonb_build_object('ok', true, 'status', 'paused');
  elsif s.provider_request_id is null then
    update public.aif_job_steps set status = 'uncertain', lease_until = null where id = s.id;
    return jsonb_build_object('ok', true, 'status', 'uncertain');
  else
    return jsonb_build_object('ok', false, 'code', 'HAS_PROVIDER_ID');
  end if;
end $$;

-- 회원 전체 중지: 회원 행 for update → 작업(id 순) → 단계(id 순). 무전송 running은 paused(global_pause)·토큰+1, 의도 있는 시도는 hold_reason.
create function public.aif_w02_member_pause(p_user uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare m public.aif_member_exec_state; jr record; sr record; v_paused integer := 0; v_held integer := 0;
begin
  if p_user is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if m.paused then return jsonb_build_object('ok', true, 'changed', false, 'generation', m.pause_generation); end if;
  update public.aif_member_exec_state set paused = true, pause_generation = pause_generation + 1, updated_at = now() where user_id = p_user;
  for jr in select id from public.aif_jobs where user_id = p_user order by id for update loop
    for sr in select * from public.aif_job_steps where job_id = jr.id order by id for update loop
      if sr.status = 'running' and sr.submit_intent_at is null then
        update public.aif_job_steps set status = 'paused', fencing_token = fencing_token + 1, lease_until = null,
          pause_reasons = array(select distinct r from unnest(pause_reasons || array['global_pause']) r order by r)
          where id = sr.id;
        v_paused := v_paused + 1;
      elsif sr.submit_intent_at is not null and sr.status in ('running', 'waiting_external', 'uncertain') then
        update public.aif_job_steps set hold_reason = 'global_pause' where id = sr.id;
        v_held := v_held + 1;
      end if;
    end loop;
  end loop;
  return jsonb_build_object('ok', true, 'changed', true, 'generation', m.pause_generation + 1, 'paused_steps', v_paused, 'held_steps', v_held);
end $$;

-- 회원 재개: 세대 +1. 단계는 그대로 — 작업마다 회원의 「이어서 진행」(aif_w02_job_resume)이 있어야 다시 claim된다. hold_reason은 지우지 않는다.
create function public.aif_w02_member_resume(p_user uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare m public.aif_member_exec_state;
begin
  if p_user is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if not m.paused then return jsonb_build_object('ok', true, 'changed', false, 'generation', m.pause_generation); end if;
  update public.aif_member_exec_state set paused = false, pause_generation = pause_generation + 1, updated_at = now() where user_id = p_user;
  return jsonb_build_object('ok', true, 'changed', true, 'generation', m.pause_generation + 1);
end $$;

-- 「이어서 진행」(재개 승인): 작업 revision CAS, 지금 미중지·동의 유효·스냅샷 동의 버전 일치일 때만 지금 세대로 1행. 같은 세대 재승인은 무변경 성공.
create function public.aif_w02_job_resume(p_user uuid, p_job uuid, p_expected_revision integer) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare m public.aif_member_exec_state; j public.aif_jobs; v_seq integer;
begin
  if p_user is null or p_job is null or p_expected_revision is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into j from public.aif_jobs where id = p_job for update;
  if not found or j.user_id <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if j.revision <> p_expected_revision then return jsonb_build_object('ok', false, 'code', 'REVISION_CONFLICT'); end if;
  if j.cancel_requested_at is not null then return jsonb_build_object('ok', false, 'code', 'JOB_CANCELLED'); end if;
  if m.paused then return jsonb_build_object('ok', false, 'code', 'PAUSED'); end if;
  if m.consent_revoked_at is not null or m.consent_version is distinct from j.snapshot_consent_version then
    return jsonb_build_object('ok', false, 'code', 'CONSENT_NEW_PREFLIGHT_REQUIRED');
  end if;
  if public.aif_w02_effective_generation(j.id) = m.pause_generation then
    return jsonb_build_object('ok', true, 'changed', false, 'generation', m.pause_generation);
  end if;
  select coalesce(max(seq), 0) + 1 into v_seq from public.aif_job_resumes where job_id = j.id;
  insert into public.aif_job_resumes (job_id, seq, generation, consent_version, approved_by)
    values (j.id, v_seq, m.pause_generation, m.consent_version, p_user);
  update public.aif_jobs set revision = revision + 1 where id = j.id;
  return jsonb_build_object('ok', true, 'changed', true, 'generation', m.pause_generation, 'revision', j.revision + 1);
end $$;

-- 작업 취소: 회원 share → 작업 update → 단계(id 순) update → 예산 상한 행 update. 무전송 시도는 cancelled·토큰+1·예약 released(local_no_send),
-- 의도가 있는 시도는 상태·비용 그대로(이미 허가된 요청은 막을 수 없음 — 후속만 중단). 두 번째 취소는 무변경.
create function public.aif_w02_job_cancel(p_user uuid, p_job uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare m public.aif_member_exec_state; j public.aif_jobs; sr record; v_cancelled integer := 0; v_released integer := 0; v_kept integer := 0;
begin
  if p_user is null or p_job is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into j from public.aif_jobs where id = p_job for update;
  if not found or j.user_id <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if j.cancel_requested_at is not null then return jsonb_build_object('ok', true, 'changed', false); end if;
  update public.aif_jobs set cancel_requested_at = now(), revision = revision + 1 where id = j.id;
  perform 1 from public.aif_job_steps where job_id = j.id order by id for update;
  perform 1 from public.aif_budget_limits where user_id = p_user for update;
  for sr in select * from public.aif_job_steps where job_id = j.id order by id loop
    if sr.submit_intent_at is null and sr.status in ('queued', 'running', 'paused') then
      update public.aif_job_steps set status = 'cancelled', fencing_token = fencing_token + 1, lease_until = null where id = sr.id;
      v_cancelled := v_cancelled + 1;
      update public.aif_budget_entries set cost_status = 'released', release_reason = 'local_no_send',
          release_evidence = 'job_cancel:' || j.id::text, released_at = clock_timestamp()
        where step_id = sr.id and attempt = sr.attempt and cost_status = 'reserved';
      if found then v_released := v_released + 1; end if;
    elsif sr.submit_intent_at is not null then
      v_kept := v_kept + 1;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'changed', true, 'cancelled_steps', v_cancelled, 'released_entries', v_released, 'kept_sent_steps', v_kept);
end $$;

revoke all on function public.aif_w02_effective_generation(uuid) from public, anon, authenticated, service_role;
revoke all on function public.aif_w02_gate(public.aif_member_exec_state, public.aif_jobs) from public, anon, authenticated, service_role;
revoke all on function public.aif_w02_claim(uuid, uuid, text, integer) from public, anon, authenticated;
revoke all on function public.aif_w02_authorize_submit(uuid, uuid, integer, bigint) from public, anon, authenticated;
revoke all on function public.aif_w02_expire_lease(uuid, uuid) from public, anon, authenticated;
revoke all on function public.aif_w02_member_pause(uuid) from public, anon, authenticated;
revoke all on function public.aif_w02_member_resume(uuid) from public, anon, authenticated;
revoke all on function public.aif_w02_job_resume(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.aif_w02_job_cancel(uuid, uuid) from public, anon, authenticated;
grant execute on function public.aif_w02_claim(uuid, uuid, text, integer) to service_role;
grant execute on function public.aif_w02_authorize_submit(uuid, uuid, integer, bigint) to service_role;
grant execute on function public.aif_w02_expire_lease(uuid, uuid) to service_role;
grant execute on function public.aif_w02_member_pause(uuid) to service_role;
grant execute on function public.aif_w02_member_resume(uuid) to service_role;
grant execute on function public.aif_w02_job_resume(uuid, uuid, integer) to service_role;
grant execute on function public.aif_w02_job_cancel(uuid, uuid) to service_role;
