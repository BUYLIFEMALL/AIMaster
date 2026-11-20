-- W02-U2 후보(미적용): 사전 점검 스냅샷 + 멱등 작업 시작 (2026-11-20, CC-SNS-01, Master msg_2b3165319e52, 계약 W00_BASELINE §26-2·26-3, U1 = 01d35665e 위에 얹음).
-- ★ 후보다. supabase/migrations/ 밖에 있고 어느 DB에도 적용하지 않았다(격리 시험 DB에서만 실행). 최상위 BEGIN/COMMIT 없음(§26-8 미결 5).
-- ★ 전제(시험 대역): 프로젝트 저장소가 아직 서버에 없다. 이 후보는 **public.aif_projects(id uuid, user_id uuid, revision integer)** 가 있다고 가정하고
--   소유·revision을 거기서 읽는다. 그 표의 실제 모양·소유 규칙은 제품 결정 전이며 이 후보가 정하지 않는다(시험 FIXTURE에서만 만든다).
-- ★ 정책 값 없음: 통화·상한·시간대·사전 점검 유효 시간·단계별 추정 비용·설정 정규화 규칙의 기본값을 두지 않는다. 모두 호출 인자 또는 U1 회원 행에서 온다.
--   설정(p_settings)은 jsonb 객체를 그대로 저장한다(어떤 칸이 스냅샷 대상인지 고르는 정규화는 제품 결정 — 여기서는 모양만 검사).
-- 계약:
--   preflight: 입력 모양 검사 → 회원 행 share → 프로젝트 행 share → 소유·실행 정책(중지·동의)·예산 상한 통화 확인 → 잠금 뒤 시각으로 만료 시각 →
--     스냅샷 1행(바뀌지 않음, 트리거로 UPDATE 금지) + **서버가 저장값으로 계산한** snapshot_hash. 화면이 보낸 해시는 받지 않는다.
--   start(p_preflight, p_key): ① 소유 — 프로젝트가 회원 것이 아니면 NOT_FOUND ② 같은 (회원, 프로젝트, 키) 작업이 있으면 preflight가 같을 때 그 job_id 반환
--     (만료·revision을 다시 보지 않음), 다르면 IDEMPOTENCY_CONFLICT ③ 새 시작은 스냅샷 회원·프로젝트·만료·지금 revision·중지·동의·세대·해시를 확인한 뒤
--     작업 1행 + 계획 단계마다 attempt 1·queued 행을 한 트랜잭션으로. 같은 키 동시 시작은 유일 제약에서 기다렸다가 재조회로 ②. 한 스냅샷은 작업 하나만(PREFLIGHT_USED).
--   잠금 순서: 회원 실행 정책 행(share) → 프로젝트 행(share) → (새 시작만) 예산 상한 행(share) → (새 작업 삽입).
--     U1 회원 중지(회원 update)·revision 변경(프로젝트 update)·상한 통화 변경(상한 update)과 직렬화된다. 기존 작업·단계 행은 잠그지 않는다.
--   새 시작의 마지막 단계(A3·A4): 상한 행 share 잠금(결과는 보관만) → ② 범위 재조회(그사이 커밋된 같은 범위 작업이면 반복 응답·충돌이 우선)
--     → 진짜 새 시작만 상한 없음·통화 바뀜 판정 → 그 시각으로 만료 최종 판정 → 삽입.
--   단계 관계(A5): 계획 원소에 선택 칸 after(단일 앞 단계)를 둘 수 있다. 사전 점검이 계획 전체를 저장·해시하고(합계도 전체),
--     시작은 뿌리 단계(after 없음)만 attempt 1·queued로 만든다. after가 하나도 없는 계획은 예전과 같다(전부 뿌리).
--     실제 작업 흐름(어떤 단계가 무엇 뒤인지)은 제품 결정이며 이 후보는 모양·순환만 검사한다.
--   금액(A2): 단계 추정 비용은 소수 넷째 자리로 정확히 표현되는 값만 받는다 → 해시된 계획 = 표시 합계(est_total) = 삽입된 단계 금액.
--   필수 입력 NULL·모양 오류는 INVALID_INPUT, 업무 거절은 jsonb {ok:false, code}, 모두 무변경. 결정 시각은 잠금 뒤 clock_timestamp().

create table public.aif_preflights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null,
  project_revision integer not null,
  settings jsonb not null check (jsonb_typeof(settings) = 'object'),
  planned_steps jsonb not null check (jsonb_typeof(planned_steps) = 'array'),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  est_total numeric(12,4) not null check (est_total >= 0),
  consent_version integer not null,
  pause_generation integer not null check (pause_generation >= 0),
  expires_at timestamptz not null,
  snapshot_hash text not null check (snapshot_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

-- 스냅샷은 바뀌지 않는다(삭제는 회원 삭제 연쇄로만)
create function public.aif_w02_preflight_immutable() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  raise exception 'AIF_PREFLIGHT_IMMUTABLE' using errcode = 'P0001';
end $$;
create trigger aif_preflights_immutable before update on public.aif_preflights
  for each row execute function public.aif_w02_preflight_immutable();

alter table public.aif_jobs
  add column project_id uuid,
  add column preflight_id uuid,
  add column idempotency_key text,
  add column snapshot_hash text,
  add constraint aif_jobs_start_fields_all_or_none check (
    (project_id is null and preflight_id is null and idempotency_key is null and snapshot_hash is null)
    or (project_id is not null and preflight_id is not null and idempotency_key is not null and snapshot_hash is not null)),
  add constraint aif_jobs_idempotency_scope unique (user_id, project_id, idempotency_key),
  add constraint aif_jobs_preflight_once unique (preflight_id),
  add constraint aif_jobs_preflight_owner_fk foreign key (preflight_id, user_id) references public.aif_preflights (id, user_id);

alter table public.aif_preflights enable row level security;
revoke all on public.aif_preflights from public, anon, authenticated, service_role;

-- 내부: 저장된 스냅샷 값으로만 해시를 계산한다(jsonb 문자열은 키 순서가 정규화됨)
create function public.aif_w02_snapshot_hash(p public.aif_preflights) returns text
language sql immutable security definer set search_path = pg_catalog, pg_temp as $$
  select encode(sha256(convert_to(jsonb_build_object(
    'user_id', p.user_id, 'project_id', p.project_id, 'project_revision', p.project_revision,
    'settings', p.settings, 'planned_steps', p.planned_steps, 'currency', p.currency, 'est_total', p.est_total,
    'consent_version', p.consent_version, 'pause_generation', p.pause_generation,
    'expires_at', to_char(p.expires_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))::text, 'UTF8')), 'hex')
$$;

-- 내부: 계획 단계 모양 검사 — 1~50개, 각 원소는 정확히 {step_key: 1~100자 문자열, estimated_cost: 0~1000000 숫자}
--   또는 거기에 선택 칸 after(앞 단계 step_key, 1~100자 문자열)를 더한 모양(A5). step_key 중복 없음.
--   after 관계(A5): 원소 순서와 무관하게 계획 전체를 본 뒤 판정 — 없는 키·자기 자신·순환이면 거절. after가 없으면 뿌리 단계.
--   앞 단계는 하나뿐(단일 선행)이라 각 키에서 앞 단계를 따라 올라가 n번 안에 뿌리에 닿아야 한다(닿지 못하면 순환).
create function public.aif_w02_planned_ok(p jsonb) returns boolean
language plpgsql immutable security definer set search_path = pg_catalog, pg_temp as $$
declare e jsonb; v_keys text[] := '{}'; v_parents text[] := '{}'; v_n integer; v_cur text; v_steps integer; i integer; v_idx integer;
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) < 1 or jsonb_array_length(p) > 50 then return false; end if;
  for e in select value from jsonb_array_elements(p) loop
    if jsonb_typeof(e) <> 'object' then return false; end if;
    if (select array_agg(k order by k) from jsonb_object_keys(e) k) is distinct from array['estimated_cost', 'step_key']
       and (select array_agg(k order by k) from jsonb_object_keys(e) k) is distinct from array['after', 'estimated_cost', 'step_key'] then return false; end if;
    if e ? 'after' and (jsonb_typeof(e->'after') <> 'string' or length(e->>'after') not between 1 and 100) then return false; end if;
    if jsonb_typeof(e->'step_key') <> 'string' or length(e->>'step_key') not between 1 and 100 then return false; end if;
    if jsonb_typeof(e->'estimated_cost') <> 'number' or (e->>'estimated_cost')::numeric < 0 or (e->>'estimated_cost')::numeric > 1000000 then return false; end if;
    -- 소수 넷째 자리로 정확히 표현되는 값만(A2): 해시된 계획·표시 합계·단계 금액(numeric(12,4))이 반올림 없이 같은 값이 되도록
    if (e->>'estimated_cost')::numeric <> round((e->>'estimated_cost')::numeric, 4) then return false; end if;
    if (e->>'step_key') = any(v_keys) then return false; end if;
    v_keys := v_keys || (e->>'step_key');
    v_parents := v_parents || (e->>'after'); -- after 없으면 NULL(뿌리)
  end loop;
  -- 관계 검사(A5): 전체 키를 모은 뒤에 한다(순서 무관)
  v_n := array_length(v_keys, 1);
  for i in 1 .. v_n loop
    if v_parents[i] is not null and (v_parents[i] = v_keys[i] or not (v_parents[i] = any(v_keys))) then return false; end if;
  end loop;
  for i in 1 .. v_n loop
    v_cur := v_parents[i]; v_steps := 0;
    while v_cur is not null loop
      v_steps := v_steps + 1;
      if v_steps > v_n then return false; end if; -- 순환
      v_idx := array_position(v_keys, v_cur);
      v_cur := v_parents[v_idx];
    end loop;
  end loop;
  return true;
end $$;

create function public.aif_w02_preflight(p_user uuid, p_project uuid, p_settings jsonb, p_planned jsonb, p_currency text, p_ttl_seconds integer) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare m public.aif_member_exec_state; v_owner uuid; v_rev integer; lim public.aif_budget_limits; pf public.aif_preflights; v_now timestamptz;
begin
  if p_user is null or p_project is null or p_settings is null or p_planned is null or p_currency is null or p_ttl_seconds is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;
  if jsonb_typeof(p_settings) <> 'object' or octet_length(p_settings::text) > 16384
     or not public.aif_w02_planned_ok(p_planned)
     or p_currency !~ '^[A-Z]{3}$' or p_ttl_seconds < 1 or p_ttl_seconds > 3600 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select user_id, revision into v_owner, v_rev from public.aif_projects where id = p_project for share;
  if v_owner is null or v_owner <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if m.paused then return jsonb_build_object('ok', false, 'code', 'AUTOMATION_PAUSED'); end if;
  if m.consent_revoked_at is not null or m.consent_version is null then return jsonb_build_object('ok', false, 'code', 'CONSENT'); end if;
  select * into lim from public.aif_budget_limits where user_id = p_user;
  if not found then return jsonb_build_object('ok', false, 'code', 'BUDGET_LIMIT_MISSING'); end if;
  if lim.currency <> p_currency then return jsonb_build_object('ok', false, 'code', 'CURRENCY_MISMATCH'); end if;
  v_now := clock_timestamp(); -- 잠금 뒤의 실제 시각
  pf.id := gen_random_uuid(); pf.user_id := p_user; pf.project_id := p_project; pf.project_revision := v_rev;
  pf.settings := p_settings; pf.planned_steps := p_planned; pf.currency := p_currency;
  pf.est_total := (select sum((e->>'estimated_cost')::numeric) from jsonb_array_elements(p_planned) e);
  pf.consent_version := m.consent_version; pf.pause_generation := m.pause_generation;
  pf.expires_at := date_trunc('milliseconds', v_now + make_interval(secs => p_ttl_seconds));
  pf.snapshot_hash := public.aif_w02_snapshot_hash(pf);
  insert into public.aif_preflights (id, user_id, project_id, project_revision, settings, planned_steps, currency, est_total,
      consent_version, pause_generation, expires_at, snapshot_hash)
    values (pf.id, pf.user_id, pf.project_id, pf.project_revision, pf.settings, pf.planned_steps, pf.currency, pf.est_total,
      pf.consent_version, pf.pause_generation, pf.expires_at, pf.snapshot_hash);
  return jsonb_build_object('ok', true, 'preflight_id', pf.id, 'snapshot_hash', pf.snapshot_hash, 'project_revision', pf.project_revision,
    'est_total', pf.est_total, 'expires_at', pf.expires_at);
end $$;

create function public.aif_w02_start(p_user uuid, p_project uuid, p_preflight uuid, p_key text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare m public.aif_member_exec_state; v_owner uuid; v_rev integer; pf public.aif_preflights; j public.aif_jobs; v_job uuid; v_now timestamptz; e jsonb; v_cur char(3);
begin
  if p_user is null or p_project is null or p_preflight is null or p_key is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  if length(p_key) not between 8 and 200 then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  -- ① 소유
  select user_id, revision into v_owner, v_rev from public.aif_projects where id = p_project for share;
  if v_owner is null or v_owner <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  -- ② 이미 성립한 같은 시작
  select * into j from public.aif_jobs where user_id = p_user and project_id = p_project and idempotency_key = p_key;
  if j.id is not null then
    if j.preflight_id = p_preflight then return jsonb_build_object('ok', true, 'job_id', j.id, 'replay', true); end if;
    return jsonb_build_object('ok', false, 'code', 'IDEMPOTENCY_CONFLICT');
  end if;
  -- ③ 새 시작 검증
  select * into pf from public.aif_preflights where id = p_preflight and user_id = p_user and project_id = p_project;
  if pf.id is null then return jsonb_build_object('ok', false, 'code', 'PREFLIGHT_NOT_FOUND'); end if;
  if pf.snapshot_hash <> public.aif_w02_snapshot_hash(pf) then return jsonb_build_object('ok', false, 'code', 'SNAPSHOT_INTEGRITY'); end if;
  v_now := clock_timestamp(); -- 잠금 뒤의 실제 시각
  if pf.expires_at <= v_now then return jsonb_build_object('ok', false, 'code', 'PREFLIGHT_EXPIRED'); end if;
  if v_rev <> pf.project_revision then return jsonb_build_object('ok', false, 'code', 'REVISION_CONFLICT'); end if;
  if m.paused then return jsonb_build_object('ok', false, 'code', 'AUTOMATION_PAUSED'); end if;
  if m.consent_revoked_at is not null or m.consent_version is distinct from pf.consent_version then return jsonb_build_object('ok', false, 'code', 'CONSENT'); end if;
  if m.pause_generation <> pf.pause_generation then return jsonb_build_object('ok', false, 'code', 'GENERATION'); end if;
  -- 새 시작만(A2): 예산 상한 행을 share로 잠근 뒤 지금 통화 = 스냅샷 통화 확인. 행이 없거나 통화가 바뀌었으면 작업·단계 0.
  --   잠금 순서: 회원(share) → 프로젝트(share) → 예산 상한(share) → 작업 삽입. ②의 반복 응답은 이 확인을 거치지 않는다.
  -- 잠금 결과(행 있음·통화)는 변수에 보관만 하고 판정은 뒤로 미룬다(A4)
  select currency into v_cur from public.aif_budget_limits where user_id = p_user for share;
  -- 상한 행 잠금을 기다리는 동안 같은 범위 작업이 커밋됐을 수 있다(A3) → 다시 읽어 ②가 먼저(반복 응답·충돌).
  --   같은 트랜잭션에서 통화가 바뀌거나 상한 행이 지워졌어도 이미 있는 작업의 응답이 새 시작 전용 오류보다 우선한다(A4).
  select * into j from public.aif_jobs where user_id = p_user and project_id = p_project and idempotency_key = p_key;
  if j.id is not null then
    if j.preflight_id = p_preflight then return jsonb_build_object('ok', true, 'job_id', j.id, 'replay', true); end if;
    return jsonb_build_object('ok', false, 'code', 'IDEMPOTENCY_CONFLICT');
  end if;
  -- 여기부터는 진짜 새 시작에만: 상한 행 없음 / 통화 바뀜 / 만료
  if v_cur is null then return jsonb_build_object('ok', false, 'code', 'BUDGET_LIMIT_MISSING'); end if;
  if v_cur <> pf.currency then return jsonb_build_object('ok', false, 'code', 'CURRENCY_CHANGED'); end if;
  -- 새 시작의 최종 결정 시각 = 상한 행 잠금 뒤(A3). 만료면 작업·단계 쓰기 0.
  v_now := clock_timestamp();
  if pf.expires_at <= v_now then return jsonb_build_object('ok', false, 'code', 'PREFLIGHT_EXPIRED'); end if;
  insert into public.aif_jobs (user_id, currency, snapshot_generation, snapshot_consent_version, project_id, preflight_id, idempotency_key, snapshot_hash)
    values (p_user, pf.currency, pf.pause_generation, pf.consent_version, p_project, pf.id, p_key, pf.snapshot_hash)
    on conflict do nothing
    returning id into v_job;
  if v_job is null then
    -- 같은 키(또는 같은 스냅샷)의 동시 시작이 먼저 커밋됨 → 저장된 행을 다시 읽어 ②로 답한다
    select * into j from public.aif_jobs where user_id = p_user and project_id = p_project and idempotency_key = p_key;
    if j.id is not null then
      if j.preflight_id = p_preflight then return jsonb_build_object('ok', true, 'job_id', j.id, 'replay', true); end if;
      return jsonb_build_object('ok', false, 'code', 'IDEMPOTENCY_CONFLICT');
    end if;
    return jsonb_build_object('ok', false, 'code', 'PREFLIGHT_USED');
  end if;
  -- 뿌리 단계(after 없음)만 만든다(A5). after가 있는 단계는 스냅샷에만 있고, 후속(U3)이 앞 단계 완료 뒤 만든다.
  for e in select value from jsonb_array_elements(pf.planned_steps) where not (value ? 'after') loop
    insert into public.aif_job_steps (job_id, user_id, step_key, attempt, request_key, estimated_cost)
      values (v_job, p_user, e->>'step_key', 1, 'rq:' || v_job::text || ':' || (e->>'step_key'), (e->>'estimated_cost')::numeric);
  end loop;
  return jsonb_build_object('ok', true, 'job_id', v_job, 'replay', false,
    'steps', (select count(*) from jsonb_array_elements(pf.planned_steps) x where not (x ? 'after')),
    'planned', jsonb_array_length(pf.planned_steps));
end $$;

revoke all on function public.aif_w02_preflight_immutable() from public, anon, authenticated, service_role;
revoke all on function public.aif_w02_snapshot_hash(public.aif_preflights) from public, anon, authenticated, service_role;
revoke all on function public.aif_w02_planned_ok(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.aif_w02_preflight(uuid, uuid, jsonb, jsonb, text, integer) from public, anon, authenticated;
revoke all on function public.aif_w02_start(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.aif_w02_preflight(uuid, uuid, jsonb, jsonb, text, integer) to service_role;
grant execute on function public.aif_w02_start(uuid, uuid, uuid, text) to service_role;
