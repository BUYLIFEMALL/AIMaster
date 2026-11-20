-- W02-U5a 후보(미적용): 늦게 도착한 결과 기록(신뢰 근거 기반) — 회수 자산 1회·서버 비용 전이·충돌 격리
-- (2026-11-21, CC-SNS-01, Master msg_3221a1980693, 읽기 조사 msg_70cd7e69be8d, 계약 W00_BASELINE §26-4 비용 행 전이표(다)·§26-5 늦은 결과 회수·T3·T6·M20h-2·M27·T10o-8·C3,
-- U1 01d35665e·U2 3726f37d6·U3 92beba86f·U4 64e98c8ff·W01 위에 얹음).
-- ★ 후보다. supabase/migrations/ 밖, 격리 시험 DB에서만 실행. 최상위 BEGIN/COMMIT 없음(§26-8 미결 5).
-- ★ 덮어쓰기 0: U1~U4·W01 함수·제약은 바꾸지 않는다. 칸·표·함수만 더한다.
-- ★ A2 보완: (1) 결합 확인된 근거가 있는 최신 uncertain 단계는 정상 완료 대상이 아니므로(U3 complete는 running·waiting_external만) 늦은 기록 경로에서만 받는다 —
--   단계 uncertain·후속·outbox는 그대로. (2) 예산 상한 행이 없으면 BUDGET_LIMIT_MISSING으로 거절·쓰기 0(상한 행을 만들지 않음).
--   (3) 적용 전 U4 보관 표의 정확한 집합·종류별 필수 칸·고정 기준·현재 지문과 review 함수 혼재를 검사하고, 적용 직후 U5가 만든 모든 객체
--   (함수·명시 이름 제약 5·표 2·칸 5)의 지문을 기록한다 — 원복은 첫 변경 전에 그 집합이 양방향으로 정확히 같은지 대조한다.
--   A3: U4 보관 판정은 NULL이 섞이면(이전 지문 단독 NULL 포함) 거절. 지문 범위 — 새 표: 소유자·ACL·RLS(강제 포함)·칸 형식/NOT NULL/기본값/칸 ACL·
--   제약·인덱스 정의·정책 수·트리거 수·규칙 수 / 추가 칸: 형식·NOT NULL·기본값·칸 ACL·그 칸에 걸린 인덱스·제약·트리거(칸 삭제로 함께 사라지는 것).
--   적용 전 확인(정확한 이전 객체 가드): U3 aif_w02_complete_step 정의 md5·소유자·권한이 고정 기준과 같고, U4 보관 표의 적용 직후 기록과 지금의
--   덮어쓴 4함수·새 검수 함수 3개·제약이 정확히 같으며, U5 객체(칸·표·함수)가 아직 없을 것. 하나라도 다르면 AIF_W02_U5_PREREQ_*로 무변경 중단.
--   적용 직후 U5 함수의 지문·소유자·권한을 aif_w02_u5_objects에 기록 — 원복은 그 기록과 지금이 같을 때만 진행한다.
-- ★ 신뢰 근거: U3 aif_completion_evidence(source = fixture_trusted, 시험 소유자만 삽입)에 server_cost·server_currency 칸을 더한다(둘 다 있거나 둘 다 없음).
--   server_cost는 numeric(제한 없음)으로 받아 0~1000000·소수 넷째 자리 정확 표현만 허용(조용한 반올림 0). 실제 비용·통화 정책과 발행자(U7)는 보류.
-- 경계(같은 근거 하나를 두 경로가 다툼 — 근거 행 잠금 + consumed_at으로 정확히 한 번):
--   정상 반영 조건(최신 시도·작업 미취소·미반려·실행 정책 게이트 통과·hold 없음)이면 U3 complete만 → 늦은 기록은 NORMAL_PATH_REQUIRED(무변경).
--   하나라도 아니면(취소·최종 반려·중지 hold·이전 시도) U3 complete는 LATE_RESULT_DEFERRED(무변경)이고, 늦은 기록만 근거를 소비한다.
--   완료가 먼저 근거를 소비했으면 늦은 기록은 ALREADY_COMPLETED / EVIDENCE_CONSUMED, 늦은 기록이 먼저면 U3 complete는 EVIDENCE_MISMATCH(소비됨)로 무변경.
-- 늦은 기록의 효과: 단계 상태·후속 줄·outbox·게시 변화 0. 단계의 「검증 회수 자리」(late_outcome·late_asset_id·late_recorded_at) 한 번,
--   회수 자산은 W01 경계(advisory aif_user → aif_asset → 자산 share)에서 같은 회원·generated·ready·진행 중 삭제 없음 확인 — 보관은 W01 규칙 그대로.
--   비용(예산 상한 행 잠금 안, budget_day 불변): reserved/estimated → estimated(서버 금액 있으면 그 금액, 없으면 지금 금액),
--   confirmed → 그대로(서버 금액은 참고 기록 confirmed_reference), released → 그대로(released_conflict 기록). 서버 통화 ≠ 작업 통화면 COST_CURRENCY_MISMATCH(무변경).
-- 잠금 순서: 회원(share) → 작업(update) → 단계(update) → 근거(update) → W01 advisory → 자산(share) → 예산 상한(update) → 예약 행(update) → 기록 표 삽입.

do $$
declare v_n integer; v_oid oid; v_md5 text; v_owner text; v_acl text; b record;
begin
  -- U3 완료 함수: 고정 기준
  select count(*), min(p.oid::bigint)::oid into v_n, v_oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'aif_w02_complete_step';
  if v_n <> 1 then raise exception 'AIF_W02_U5_PREREQ_MISSING: aif_w02_complete_step' using errcode = 'P0001'; end if;
  select md5(pg_get_functiondef(oid)), pg_get_userbyid(proowner), proacl::text into v_md5, v_owner, v_acl from pg_proc where oid = v_oid;
  if v_md5 is distinct from 'aa38bb0cc238cdea04a1b9d09e119eca' or v_owner is distinct from 'postgres'
     or v_acl is distinct from '{postgres=X/postgres,service_role=X/postgres}' then
    raise exception 'AIF_W02_U5_PREREQ_DRIFT: aif_w02_complete_step' using errcode = 'P0001';
  end if;
  -- U4 적용 상태 그대로인지(보관 표의 적용 직후 기록과 대조)
  if to_regclass('public.aif_w02_u4_overlay_backup') is null then
    raise exception 'AIF_W02_U5_PREREQ_MISSING: U4 overlay' using errcode = 'P0001';
  end if;
  -- U4 보관 표: 정확한 8개 (종류, 이름) 집합 + 종류별 필수/NULL 칸 + 고정 기준(이전 원문 md5·소유자·권한 표기)
  if (select count(*) from public.aif_w02_u4_overlay_backup) <> 8
     or exists (select k, n from (values
         ('overlay_function', 'aif_w02_authorize_submit'), ('overlay_function', 'aif_w02_claim'), ('overlay_function', 'aif_w02_job_cancel'),
         ('overlay_function', 'aif_w02_judge_followup'), ('new_function', 'aif_w02_review_enter'), ('new_function', 'aif_w02_review_pass'),
         ('new_function', 'aif_w02_review_reject'), ('constraint', 'aif_followups_reason_check')) v(k, n)
       except select object_kind, object_name from public.aif_w02_u4_overlay_backup) then
    raise exception 'AIF_W02_U5_PREREQ_DRIFT: U4 backup set' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.aif_w02_u4_overlay_backup bk
    left join (values
      ('aif_w02_claim', '0d040b571367ba41e030ce3b47c77e99', '{postgres=X/postgres,service_role=X/postgres}'),
      ('aif_w02_authorize_submit', 'c507b8d54f7a9f2ff5e4dfaaf04f7094', '{postgres=X/postgres,service_role=X/postgres}'),
      ('aif_w02_judge_followup', '7d46ef77b739475322625b46ae08b1ba', '{postgres=X/postgres}'),
      ('aif_w02_job_cancel', '483a2a515b95ea863f3abdf453709db0', '{postgres=X/postgres,service_role=X/postgres}'),
      ('aif_followups_reason_check', '60134cb48733d9c68dc7101af501c2fd', null)) x(n, md5_prior, acl_prior) on x.n = bk.object_name
    where coalesce(case bk.object_kind
      when 'overlay_function' then not (bk.definition is not null and bk.definition_md5 is not null and md5(bk.definition) = bk.definition_md5 and bk.definition_md5 = x.md5_prior
        and bk.owner_name is not distinct from 'postgres' and bk.acl is not distinct from x.acl_prior
        and bk.applied_md5 is not null and bk.applied_owner is not distinct from 'postgres' and bk.applied_acl is not distinct from x.acl_prior)
      when 'new_function' then not (bk.definition is null and bk.definition_md5 is null and bk.owner_name is null and bk.acl is null
        and bk.applied_md5 is not null and bk.applied_owner is not distinct from 'postgres' and bk.applied_acl is not distinct from '{postgres=X/postgres,service_role=X/postgres}')
      when 'constraint' then not (bk.definition is not null and bk.definition_md5 is not null and md5(bk.definition) = bk.definition_md5 and bk.definition_md5 = x.md5_prior
        and bk.owner_name is null and bk.acl is null and bk.applied_md5 is not null and bk.applied_owner is null and bk.applied_acl is null)
      else true end, true)) then
    raise exception 'AIF_W02_U5_PREREQ_DRIFT: U4 backup row' using errcode = 'P0001';
  end if;
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'aif\_w02\_review\_%') <> 3 then
    raise exception 'AIF_W02_U5_PREREQ_DRIFT: U4 review functions mixed' using errcode = 'P0001';
  end if;
  for b in select * from public.aif_w02_u4_overlay_backup where object_kind in ('overlay_function', 'new_function') loop
    select count(*), min(p.oid::bigint)::oid into v_n, v_oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = b.object_name;
    if v_n <> 1 then raise exception 'AIF_W02_U5_PREREQ_DRIFT: %', b.object_name using errcode = 'P0001'; end if;
    select md5(pg_get_functiondef(oid)), pg_get_userbyid(proowner), proacl::text into v_md5, v_owner, v_acl from pg_proc where oid = v_oid;
    if v_md5 is distinct from b.applied_md5 or v_owner is distinct from b.applied_owner or v_acl is distinct from b.applied_acl then
      raise exception 'AIF_W02_U5_PREREQ_DRIFT: %', b.object_name using errcode = 'P0001';
    end if;
  end loop;
  if md5(pg_get_constraintdef((select oid from pg_constraint where conrelid = 'public.aif_followups'::regclass and conname = 'aif_followups_reason_check')))
     is distinct from (select applied_md5 from public.aif_w02_u4_overlay_backup where object_kind = 'constraint') then
    raise exception 'AIF_W02_U5_PREREQ_DRIFT: aif_followups_reason_check' using errcode = 'P0001';
  end if;
  -- U5 객체가 아직 없을 것
  if to_regclass('public.aif_late_outcome_events') is not null or to_regclass('public.aif_w02_u5_objects') is not null
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'aif_w02_record_late_outcome')
     or exists (select 1 from pg_attribute where attrelid = 'public.aif_job_steps'::regclass and attname in ('late_outcome', 'late_asset_id', 'late_recorded_at') and not attisdropped)
     or exists (select 1 from pg_attribute where attrelid = 'public.aif_completion_evidence'::regclass and attname in ('server_cost', 'server_currency') and not attisdropped) then
    raise exception 'AIF_W02_U5_PREREQ_DRIFT: U5 objects already exist' using errcode = 'P0001';
  end if;
end $$;

alter table public.aif_job_steps
  add column late_outcome text,
  add column late_asset_id uuid,
  add column late_recorded_at timestamptz,
  add constraint aif_job_steps_late_outcome_value check (late_outcome in ('succeeded')),
  add constraint aif_job_steps_late_fields check ((late_outcome is null) = (late_asset_id is null) and (late_outcome is null) = (late_recorded_at is null));

alter table public.aif_completion_evidence
  add column server_cost numeric,
  add column server_currency char(3),
  add constraint aif_completion_evidence_server_cost_value check (server_cost >= 0 and server_cost <= 1000000 and server_cost = round(server_cost, 4)),
  add constraint aif_completion_evidence_server_currency_value check (server_currency ~ '^[A-Z]{3}$'),
  add constraint aif_completion_evidence_server_cost_pair check ((server_cost is null) = (server_currency is null));

create table public.aif_late_outcome_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  step_id uuid not null,
  attempt integer not null,
  kind text not null check (kind in ('confirmed_reference', 'released_conflict')),
  server_cost numeric,
  server_currency char(3),
  created_at timestamptz not null default now(),
  unique (step_id, attempt, kind),
  constraint aif_late_outcome_events_step_fk foreign key (step_id, user_id, attempt) references public.aif_job_steps (id, user_id, attempt) on delete cascade
);
alter table public.aif_late_outcome_events enable row level security;
revoke all on public.aif_late_outcome_events from public, anon, authenticated, service_role;

create table public.aif_w02_u5_objects (
  object_kind text not null check (object_kind in ('function', 'constraint', 'table', 'column')),
  object_name text not null,
  fingerprint text not null,
  primary key (object_kind, object_name)
);
alter table public.aif_w02_u5_objects enable row level security;
revoke all on public.aif_w02_u5_objects from public, anon, authenticated, service_role;

create function public.aif_w02_record_late_outcome(p_user uuid, p_step uuid, p_attempt integer) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_job uuid; m public.aif_member_exec_state; j public.aif_jobs; s public.aif_job_steps; ev public.aif_completion_evidence;
        a record; v_latest integer; v_gate text; e public.aif_budget_entries; v_now timestamptz; v_kind text := null;
begin
  if p_user is null or p_step is null or p_attempt is null then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT'); end if;
  select st.job_id into v_job from public.aif_job_steps st where st.id = p_step;
  if v_job is null then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into m from public.aif_member_exec_state where user_id = p_user for share;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into j from public.aif_jobs where id = v_job for update;
  if not found or j.user_id <> p_user then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  select * into s from public.aif_job_steps where id = p_step for update;
  if s.user_id <> p_user or s.job_id <> j.id then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if s.attempt <> p_attempt then return jsonb_build_object('ok', false, 'code', 'ATTEMPT_MISMATCH'); end if;
  -- 같은 기록의 반복: 저장된 결과
  if s.late_recorded_at is not null then
    return jsonb_build_object('ok', true, 'replay', true, 'late_asset_id', s.late_asset_id,
      'cost_status', (select cost_status from public.aif_budget_entries where step_id = s.id and attempt = s.attempt));
  end if;
  if s.status = 'completed' then return jsonb_build_object('ok', false, 'code', 'ALREADY_COMPLETED'); end if;
  if s.submit_intent_at is null then return jsonb_build_object('ok', false, 'code', 'NOT_AUTHORIZED_SEND'); end if;
  select * into ev from public.aif_completion_evidence where step_id = s.id and attempt = s.attempt for update;
  if ev.id is null then return jsonb_build_object('ok', false, 'code', 'EVIDENCE_MISSING'); end if;
  if ev.consumed_at is not null then return jsonb_build_object('ok', false, 'code', 'EVIDENCE_CONSUMED'); end if;
  if ev.user_id <> p_user or ev.job_id <> j.id or ev.request_key <> s.request_key or ev.minted_at < s.submit_intent_at then
    return jsonb_build_object('ok', false, 'code', 'EVIDENCE_MISMATCH');
  end if;
  -- 정상 반영 조건이면 늦은 기록이 아니다(U3 complete가 맡는다)
  select max(attempt) into v_latest from public.aif_job_steps where job_id = j.id and step_key = s.step_key;
  v_gate := public.aif_w02_gate(m, j);
  -- 정상 완료 대상 = U3 complete가 받는 상태(running·waiting_external)이면서 정상 반영 조건. 최신 uncertain은 여기서만 받는다(A2).
  if s.status in ('running', 'waiting_external') and s.attempt = v_latest and j.cancel_requested_at is null
     and j.review_state is distinct from 'rejected' and v_gate is null and s.hold_reason is null then
    return jsonb_build_object('ok', false, 'code', 'NORMAL_PATH_REQUIRED');
  end if;
  if ev.server_cost is not null and ev.server_currency is distinct from j.currency then
    return jsonb_build_object('ok', false, 'code', 'COST_CURRENCY_MISMATCH');
  end if;
  -- 회수 자산: W01 경계
  perform pg_advisory_xact_lock(hashtext('aif_user:' || p_user::text));
  perform pg_advisory_xact_lock(hashtext('aif_asset:' || ev.asset_id::text));
  select t.user_id, t.kind, t.state into a from public.aif_assets t where t.id = ev.asset_id for share;
  if a.user_id is null or a.user_id <> p_user or a.kind <> 'generated' or a.state <> 'ready'
     or exists (select 1 from public.aif_asset_deletions d where d.asset_id = ev.asset_id and d.state in ('claimed', 'deleting', 'delete_unknown')) then
    return jsonb_build_object('ok', false, 'code', 'ASSET_NOT_READY');
  end if;
  -- 비용(예산 상한 행 잠금 안, budget_day 불변)
  perform 1 from public.aif_budget_limits where user_id = p_user for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'BUDGET_LIMIT_MISSING'); end if;
  select * into e from public.aif_budget_entries where step_id = s.id and attempt = s.attempt for update;
  if e.id is null then return jsonb_build_object('ok', false, 'code', 'COST_ENTRY_MISSING'); end if;
  if e.cost_status in ('reserved', 'estimated') then
    update public.aif_budget_entries set cost_status = 'estimated', amount = coalesce(ev.server_cost, amount) where id = e.id;
  elsif e.cost_status = 'confirmed' then
    v_kind := 'confirmed_reference';
  else
    v_kind := 'released_conflict';
  end if;
  if v_kind is not null then
    insert into public.aif_late_outcome_events (user_id, step_id, attempt, kind, server_cost, server_currency)
      values (p_user, s.id, s.attempt, v_kind, ev.server_cost, ev.server_currency)
      on conflict (step_id, attempt, kind) do nothing;
  end if;
  v_now := clock_timestamp();
  update public.aif_job_steps set late_outcome = 'succeeded', late_asset_id = ev.asset_id, late_recorded_at = v_now where id = s.id;
  update public.aif_completion_evidence set consumed_at = v_now where id = ev.id;
  return jsonb_build_object('ok', true, 'replay', false, 'late_asset_id', ev.asset_id,
    'cost_status', (select cost_status from public.aif_budget_entries where id = e.id), 'event', v_kind);
end $$;
revoke all on function public.aif_w02_record_late_outcome(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.aif_w02_record_late_outcome(uuid, uuid, integer) to service_role;

-- 적용 직후 기록(A2): U5가 만든 모든 객체의 지문 — 원복이 같은 질의로 다시 계산해 양방향 대조한다
insert into public.aif_w02_u5_objects (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'aif_w02_record_late_outcome'
union all
select 'constraint', c.conrelid::regclass::text || '.' || c.conname, md5(pg_get_constraintdef(c.oid))
  from pg_constraint c where c.conrelid in ('public.aif_job_steps'::regclass, 'public.aif_completion_evidence'::regclass)
  and c.conname in ('aif_job_steps_late_outcome_value', 'aif_job_steps_late_fields', 'aif_completion_evidence_server_cost_value',
                    'aif_completion_evidence_server_currency_value', 'aif_completion_evidence_server_cost_pair')
union all
select 'table', c.relname::text, md5(coalesce(c.relacl::text, '-') || '|' || c.relrowsecurity::text || '|' || c.relforcerowsecurity::text || '|' || pg_get_userbyid(c.relowner)
    || '|' || (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text
                 || ':' || coalesce((select pg_get_expr(d.adbin, d.adrelid) from pg_attrdef d where d.adrelid = a.attrelid and d.adnum = a.attnum), '-')
                 || ':' || coalesce(a.attacl::text, '-'), ',' order by a.attnum)
               from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped)
    || '|' || (select coalesce(string_agg(x.conname || ':' || pg_get_constraintdef(x.oid), ',' order by x.conname), '-') from pg_constraint x where x.conrelid = c.oid)
    || '|' || (select coalesce(string_agg(pg_get_indexdef(i.indexrelid), ',' order by pg_get_indexdef(i.indexrelid)), '-') from pg_index i where i.indrelid = c.oid)
    || '|' || (select count(*)::text from pg_policies pl where pl.schemaname = 'public' and pl.tablename = c.relname)
    || '|' || (select count(*)::text from pg_trigger tg where tg.tgrelid = c.oid and not tg.tgisinternal)
    || '|' || (select count(*)::text from pg_rewrite rw where rw.ev_class = c.oid))
  from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname in ('aif_late_outcome_events', 'aif_w02_u5_objects')
union all
-- 추가 칸: 형식·NOT NULL·기본값·칸 권한 + 그 칸에 걸린(칸을 지우면 함께 사라지는) 인덱스·제약·트리거
select 'column', a.attrelid::regclass::text || '.' || a.attname, format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text
    || ':' || coalesce((select pg_get_expr(d.adbin, d.adrelid) from pg_attrdef d where d.adrelid = a.attrelid and d.adnum = a.attnum), '-')
    || ':' || coalesce(a.attacl::text, '-')
    || ':' || md5(coalesce((select string_agg(pg_get_indexdef(i.indexrelid), ',' order by pg_get_indexdef(i.indexrelid)) from pg_index i
                where i.indrelid = a.attrelid and (a.attnum = any(i.indkey::int2[])
                  or coalesce(pg_get_expr(i.indexprs, i.indrelid), '') ~ ('\m' || a.attname || '\M')
                  or coalesce(pg_get_expr(i.indpred, i.indrelid), '') ~ ('\m' || a.attname || '\M'))), '-'))
    || ':' || md5(coalesce((select string_agg(x.conname || '=' || pg_get_constraintdef(x.oid), ',' order by x.conname) from pg_constraint x
                where x.conrelid = a.attrelid and a.attnum = any(x.conkey)), '-'))
    || ':' || md5(coalesce((select string_agg(tg.tgname, ',' order by tg.tgname) from pg_trigger tg
                where tg.tgrelid = a.attrelid and not tg.tgisinternal and a.attnum = any(tg.tgattr::int2[])), '-'))
  from pg_attribute a where not a.attisdropped and (
    (a.attrelid = 'public.aif_job_steps'::regclass and a.attname in ('late_outcome', 'late_asset_id', 'late_recorded_at'))
    or (a.attrelid = 'public.aif_completion_evidence'::regclass and a.attname in ('server_cost', 'server_currency')));
