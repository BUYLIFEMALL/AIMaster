-- W02-W00 S1 후보(미적용): 결합 잠금 행 + C9b/I13·C1/C11b 판정 + 기존 원장 재전달 보존 (합성 격리, 단일 실행 경로)
-- (2026-11-21, CC-SNS-01, Master msg_524f7a3b0925·계약 msg_8d1977a02a89·판정 msg_7028ee919ac2, 계약 W00_BASELINE §26-4 「라」 A13~A16·A15 결합 잠금·
--  전이표·C1·C9b·C11b·I13, U1 01d35665e·U2 3726f37d6·U3 92beba86f·U4 64e98c8ff·U5a 14ed47850·W01 위에 얹음. U5b-1(158979e76)과는 다른 경로 — 함께 설치하지 않는다).
-- ★ 후보다. supabase/migrations/ 밖, 격리 시험 DB에서만 실행. 최상위 BEGIN/COMMIT 없음(§26-8 미결 5). 덮어쓰기 0.
-- ★ 범위(S1): 결합 잠금을 공급자·청구 계정 「잠금 행」(aif_billing_bind_locks, 없으면 삽입·충돌 무시 후 FOR UPDATE)으로 한다.
--   권한 신호 = 매핑 회원 단계의 고정 request_key(S2에서 등록부 행으로 바뀜) + 시험 대역 aif_w02_s1_signal_standin(등록·무효화 흉내, postgres만 씀).
--   실제 등록부·등록/무효화 절차·백필·해석 전환·공급자 접수 ID(S2~S5)와 구 경로(advisory) 차단 운영 전환은 범위 밖.
-- 판정(처음 처리, 결합 잠금 행 아래 재해석이 권위 — C9b·I13):
--   신호 0 → nonbound / 무효 대역 행 → ambiguous(invalidated) / 서로 다른 시도 → ambiguous(split) /
--   잠그기 전 단일 후보였는데 재해석이 미해결이거나 다른 시도·다른 회원·잠근 단계의 고정 키·소유·시도 불일치, 또는 전엔 후보 없다가 생김 → ambiguous(drift) /
--   처음부터 미해결 → ambiguous(unresolved). ambiguous는 귀속(회원·단계·시도) 0·충돌 1·비용 0, 상한·예약 행은 잠그지도 읽지도 않음.
--   한 시도 X로 수렴(잠근 후보와 동일) → 상한·예약 행 잠금 뒤: 예약 released → bound_conflict(released)(주사유, 의도 부재는 보조 근거 intent_absent·해제 사유 보존, C1) /
--   released 아님·의도 부재 → bound_conflict(no_intent)(C11b) / 다른 청구로 confirmed → already_confirmed / 통화 다름 → currency /
--   그 밖 reserved·estimated → confirmed(청구 금액, 이전 금액 기록, budget_day 불변) = applied.
--   회원 실행 정책 행·상한 행·예약 행 누락은 신규 수렴 분기에서만 0쓰기 거절.
-- 기존 원장 행: 결합 잠금 행 뒤 FOR UPDATE, 재전달 0쓰기 / 결합·내용 변경 충돌 1건(근거 보존) — 지금 정책·상한·예약 상태와 무관, 자동 재개 0(I13).
-- 잠금: (수렴) 회원 share → 작업 update → 단계 share → 결합 잠금 행 → 원장 행 → 상한 update → 예약 행 update / (그 밖) 결합 잠금 행 → 원장 행.
-- A2(Mac msg_6db3d7975b9b, Master msg_689588324682):
--   (1) 결합 잠금 행 생성부터 판정까지를 하위 트랜잭션 블록으로 감싸, 신규 수렴 분기의 누락 거절(MEMBER_STATE_MISSING·BUDGET_LIMIT_MISSING·COST_ENTRY_MISSING)은
--       sqlstate AIF01로 블록을 되돌린다 → 처음 보는 계정의 잠금 행까지 0쓰기. 이미 있던 잠금 행은 그대로(충돌 무시 삽입), 기존 원장 재전달·충돌은 블록 안에서 정상 커밋.
--   (2) 후보를 정하는 같은 읽기에서 시도·작업·고정 키를 함께 담고, 잠금 행 뒤 최신 해석과 잠근 행을 그 값과 대조. 회원 정책 누락(후보 그대로)은 0쓰기 거절,
--       예상한 작업·단계 행을 못 잠갔거나 잠근 행이 담아 둔 값과 다르면 귀속 없이 ambiguous(drift)·충돌 1·비용 0.

do $$
declare b record; v_n integer; v_oid oid; v_md5 text; v_owner text; v_acl text;
begin
  -- U5a 적용 상태 그대로(기록 13행과 지금 지문 양방향 일치)
  if to_regclass('public.aif_w02_u5_objects') is null or (select count(*) from public.aif_w02_u5_objects) <> 13 then
    raise exception 'AIF_W02_S1_PREREQ_MISSING: U5a' using errcode = 'P0001';
  end if;
  create temporary table qa_u5a_now (object_kind text, object_name text, fingerprint text) on commit drop;
  insert into qa_u5a_now (object_kind, object_name, fingerprint)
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
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_u5_objects except select * from qa_u5a_now)
     or exists (select * from qa_u5a_now except select object_kind, object_name, fingerprint from public.aif_w02_u5_objects) then
    raise exception 'AIF_W02_S1_PREREQ_DRIFT: U5a' using errcode = 'P0001';
  end if;
  -- U4 덮어쓰기 적용 상태 그대로(A2: U5a 고정판과 같은 정확한 집합·종류별 필수 칸·고정 기준·검수 함수 혼재·현재 제약 지문)
  if to_regclass('public.aif_w02_u4_overlay_backup') is null then
    raise exception 'AIF_W02_S1_PREREQ_MISSING: U4' using errcode = 'P0001';
  end if;
  if (select count(*) from public.aif_w02_u4_overlay_backup) <> 8
     or exists (select k, n from (values
         ('overlay_function', 'aif_w02_authorize_submit'), ('overlay_function', 'aif_w02_claim'), ('overlay_function', 'aif_w02_job_cancel'),
         ('overlay_function', 'aif_w02_judge_followup'), ('new_function', 'aif_w02_review_enter'), ('new_function', 'aif_w02_review_pass'),
         ('new_function', 'aif_w02_review_reject'), ('constraint', 'aif_followups_reason_check')) v(k, n)
       except select object_kind, object_name from public.aif_w02_u4_overlay_backup) then
    raise exception 'AIF_W02_S1_PREREQ_DRIFT: U4 backup set' using errcode = 'P0001';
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
    raise exception 'AIF_W02_S1_PREREQ_DRIFT: U4 backup row' using errcode = 'P0001';
  end if;
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'aif\_w02\_review\_%') <> 3 then
    raise exception 'AIF_W02_S1_PREREQ_DRIFT: U4 review functions mixed' using errcode = 'P0001';
  end if;
  if md5(pg_get_constraintdef((select oid from pg_constraint where conrelid = 'public.aif_followups'::regclass and conname = 'aif_followups_reason_check')))
     is distinct from (select applied_md5 from public.aif_w02_u4_overlay_backup where object_kind = 'constraint') then
    raise exception 'AIF_W02_S1_PREREQ_DRIFT: aif_followups_reason_check' using errcode = 'P0001';
  end if;
  for b in select * from public.aif_w02_u4_overlay_backup where object_kind in ('overlay_function', 'new_function') loop
    select count(*), min(p.oid::bigint)::oid into v_n, v_oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = b.object_name;
    if v_n <> 1 then raise exception 'AIF_W02_S1_PREREQ_DRIFT: %', b.object_name using errcode = 'P0001'; end if;
    select md5(pg_get_functiondef(oid)), pg_get_userbyid(proowner), proacl::text into v_md5, v_owner, v_acl from pg_proc where oid = v_oid;
    if v_md5 is distinct from b.applied_md5 or v_owner is distinct from b.applied_owner or v_acl is distinct from b.applied_acl then
      raise exception 'AIF_W02_S1_PREREQ_DRIFT: %', b.object_name using errcode = 'P0001';
    end if;
  end loop;
  -- S1 객체(그리고 다른 경로인 U5b-1 객체)가 아직 없을 것
  if to_regclass('public.aif_invoice_lines') is not null or to_regclass('public.aif_cost_conflicts') is not null
     or to_regclass('public.aif_billing_accounts') is not null or to_regclass('public.aif_billing_bind_locks') is not null
     or to_regclass('public.aif_w02_s1_signal_standin') is not null or to_regclass('public.aif_w02_s1_objects') is not null
     or to_regclass('public.aif_w02_u5b_objects') is not null
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
                and p.proname in ('aif_w02_reconcile_invoice_line', 'aif_w02_u5b_row_immutable', 'aif_w02_s1_row_immutable', 'aif_w02_resolve_invoice_signals')) then
    raise exception 'AIF_W02_S1_PREREQ_DRIFT: S1 objects already exist' using errcode = 'P0001';
  end if;
end $$;

create table public.aif_billing_accounts (
  provider text not null check (length(provider) between 1 and 100),
  account text not null check (length(account) between 1 and 200),
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (provider, account)
);

-- 공급자·청구 계정 결합 잠금 행(W00 A15 「결합 잠금 행 FOR UPDATE」). 없으면 삽입(충돌 무시) 뒤 FOR UPDATE. 행은 바뀌지 않는다.
create table public.aif_billing_bind_locks (
  provider text not null check (length(provider) between 1 and 100),
  account text not null check (length(account) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key (provider, account)
);

-- ★ 시험 대역(S2 등록부 전까지): 등록·무효화된 결합 신호를 흉내 내는 표. 시험(postgres)만 쓴다 — 실제 등록 절차(A18·A19)는 S2~S5.
create table public.aif_w02_s1_signal_standin (
  provider text not null,
  account text not null,
  kind text not null check (kind in ('request_key', 'provider_request_id')),
  value text not null,
  step_id uuid not null,
  attempt integer not null,
  invalidated_at timestamptz,
  primary key (provider, account, kind, value)
);

create table public.aif_invoice_lines (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  account text not null,
  line_no text not null,
  source_ref text not null,
  source_signals jsonb not null,
  binding_signature text not null,
  content_signature text not null,
  currency char(3) not null,
  amount numeric not null,
  outcome text not null constraint aif_invoice_lines_outcome check (outcome in ('nonbound', 'ambiguous', 'bound_conflict', 'applied')),
  reason text,
  user_id uuid,
  step_id uuid,
  attempt integer,
  prior_amount numeric,
  created_at timestamptz not null default now(),
  constraint aif_invoice_lines_identity unique (provider, account, line_no),
  constraint aif_invoice_lines_bound_fields check ((outcome in ('bound_conflict', 'applied')) = (step_id is not null and attempt is not null and user_id is not null)),
  constraint aif_invoice_lines_reason check (
    (outcome = 'nonbound' and reason is null) or (outcome = 'applied' and reason is null)
    or (outcome = 'ambiguous' and reason in ('unresolved', 'split', 'invalidated', 'drift'))
    or (outcome = 'bound_conflict' and reason in ('released', 'no_intent', 'already_confirmed', 'currency'))),
  constraint aif_invoice_lines_step_fk foreign key (step_id, user_id, attempt) references public.aif_job_steps (id, user_id, attempt) on delete cascade
);
create unique index aif_invoice_lines_applied_once on public.aif_invoice_lines (step_id, attempt) where outcome = 'applied';

-- 충돌 기록 + 수동 대조용 합성 근거. bound_conflict는 판정 때 본 비용 상태·해제 사유·의도 부재(보조 근거)를 함께 남긴다(C1·C11b).
create table public.aif_cost_conflicts (
  id uuid primary key default gen_random_uuid(),
  conflict_key text not null constraint aif_cost_conflicts_key unique,
  kind text not null constraint aif_cost_conflicts_kind check (kind in ('ambiguous', 'bound_conflict', 'binding_changed', 'content_changed')),
  reason text,
  provider text not null,
  account text not null,
  line_no text not null,
  user_id uuid,
  step_id uuid,
  attempt integer,
  source_ref text not null,
  delivered_currency char(3) not null,
  delivered_amount numeric not null,
  delivered_binding_signature text not null,
  delivered_content_signature text not null,
  delivered_signal_counts jsonb not null,
  stored_binding_signature text,
  stored_content_signature text,
  seen_cost_status text,
  seen_release_reason text,
  intent_absent boolean,
  created_at timestamptz not null default now(),
  constraint aif_cost_conflicts_compare check ((kind in ('binding_changed', 'content_changed')) = (stored_binding_signature is not null and stored_content_signature is not null)),
  constraint aif_cost_conflicts_seen check ((kind = 'bound_conflict') = (seen_cost_status is not null and intent_absent is not null))
);

create table public.aif_w02_s1_objects (
  object_kind text not null check (object_kind in ('function', 'table')),
  object_name text not null,
  fingerprint text not null,
  primary key (object_kind, object_name)
);

alter table public.aif_billing_accounts enable row level security;
alter table public.aif_billing_bind_locks enable row level security;
alter table public.aif_w02_s1_signal_standin enable row level security;
alter table public.aif_invoice_lines enable row level security;
alter table public.aif_cost_conflicts enable row level security;
alter table public.aif_w02_s1_objects enable row level security;
revoke all on public.aif_billing_accounts, public.aif_billing_bind_locks, public.aif_w02_s1_signal_standin, public.aif_invoice_lines,
  public.aif_cost_conflicts, public.aif_w02_s1_objects from public, anon, authenticated, service_role;

create function public.aif_w02_s1_row_immutable() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  raise exception 'AIF_IMMUTABLE: %', tg_table_name using errcode = 'P0001';
end $$;
create trigger aif_billing_accounts_immutable before update on public.aif_billing_accounts for each row execute function public.aif_w02_s1_row_immutable();
create trigger aif_billing_bind_locks_immutable before update on public.aif_billing_bind_locks for each row execute function public.aif_w02_s1_row_immutable();
create trigger aif_invoice_lines_immutable before update on public.aif_invoice_lines for each row execute function public.aif_w02_s1_row_immutable();
create trigger aif_cost_conflicts_immutable before update on public.aif_cost_conflicts for each row execute function public.aif_w02_s1_row_immutable();
revoke all on function public.aif_w02_s1_row_immutable() from public, anon, authenticated, service_role;

-- 신호 해석(잠그기 전·결합 잠금 행 뒤 두 번): 무효(대역 행 invalidated) / 미해결 / 수렴 시도 목록.
-- request_key는 매핑 회원 단계의 고정 키(S2에서 등록부 행으로 바뀜), 그 밖은 대역 행이 있으면 그 시도(매핑 회원의 단계일 때만), 없으면 미해결.
create function public.aif_w02_resolve_invoice_signals(p_provider text, p_account text, p_norm jsonb) returns jsonb
language plpgsql set search_path = pg_catalog, pg_temp as $$
declare v_member uuid; v_unresolved boolean := false; v_invalid boolean := false; v_targets jsonb := '[]'::jsonb; e jsonb;
  v_id uuid; v_attempt integer; v_job uuid; v_key text; sd public.aif_w02_s1_signal_standin;
begin
  select user_id into v_member from public.aif_billing_accounts where provider = p_provider and account = p_account;
  for e in select value from jsonb_array_elements(p_norm) loop
    v_id := null; sd := null;
    select * into sd from public.aif_w02_s1_signal_standin where provider = p_provider and account = p_account and kind = e->>'kind' and value = e->>'value';
    if sd.step_id is not null and sd.invalidated_at is not null then v_invalid := true; continue; end if;
    if v_member is null then v_unresolved := true; continue; end if;
    -- 후보를 정하는 같은 읽기에서 시도·작업·고정 키를 함께 담는다(A2) — 잠근 뒤 이 값과 최신 값을 대조
    if sd.step_id is not null then
      select id, attempt, job_id, request_key into v_id, v_attempt, v_job, v_key from public.aif_job_steps where id = sd.step_id and attempt = sd.attempt and user_id = v_member;
    elsif e->>'kind' = 'request_key' then
      select id, attempt, job_id, request_key into v_id, v_attempt, v_job, v_key from public.aif_job_steps where request_key = e->>'value' and user_id = v_member;
    end if;
    if v_id is null then v_unresolved := true;
    elsif not v_targets @> jsonb_build_array(jsonb_build_object('s', v_id, 'a', v_attempt)) then
      v_targets := v_targets || jsonb_build_array(jsonb_build_object('s', v_id, 'a', v_attempt, 'j', v_job, 'k', v_key));
    end if;
  end loop;
  return jsonb_build_object('member', v_member, 'unresolved', v_unresolved, 'invalidated', v_invalid, 'targets', v_targets);
end $$;
revoke all on function public.aif_w02_resolve_invoice_signals(text, text, jsonb) from public, anon, authenticated, service_role;

create function public.aif_w02_reconcile_invoice_line(p_provider text, p_account text, p_line_no text, p_signals jsonb, p_currency text, p_amount numeric, p_source_ref text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  v_norm jsonb; v_bind text; v_content text; v_counts jsonb; e jsonb;
  v_pre jsonb; v_post jsonb; c_member uuid; c_step uuid; c_attempt integer; c_key text; c_job uuid; v_member_ok boolean := false; v_locked boolean := false;
  m public.aif_member_exec_state; j public.aif_jobs; s public.aif_job_steps; l public.aif_invoice_lines; be public.aif_budget_entries;
  x_member uuid; x_step uuid; x_attempt integer;
  v_outcome text; v_reason text := null; v_kind text; v_key text; v_intent_absent boolean := null;
begin
  -- 입력 모양
  if p_provider is null or p_account is null or p_line_no is null or p_signals is null or p_currency is null or p_amount is null or p_source_ref is null
     or length(p_provider) not between 1 and 100 or length(p_account) not between 1 and 200 or length(p_line_no) not between 1 and 200
     or p_source_ref !~ '^[A-Za-z0-9._:/-]{1,200}$'
     or jsonb_typeof(p_signals) <> 'array' or jsonb_array_length(p_signals) > 20
     or p_currency !~ '^[A-Z]{3}$' or p_amount < 0 or p_amount > 1000000 or p_amount <> round(p_amount, 4) then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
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

  -- 1) 잠그기 전 후보: 한 시도로 수렴하면 공통 순서(회원 → 작업 → 단계)로 잠근다
  v_pre := public.aif_w02_resolve_invoice_signals(p_provider, p_account, v_norm);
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

  -- 2) 공급자·청구 계정 결합 잠금 행 → 3) 기존 원장 행 잠금
  -- A2: 신규 수렴 분기의 누락 거절(회원 정책·상한·예약)은 이 블록(하위 트랜잭션)을 되돌려 첫 계정의 잠금 행 생성까지 0쓰기로 만든다.
  begin
  insert into public.aif_billing_bind_locks (provider, account) values (p_provider, p_account) on conflict (provider, account) do nothing;
  perform 1 from public.aif_billing_bind_locks where provider = p_provider and account = p_account for update;
  select * into l from public.aif_invoice_lines where provider = p_provider and account = p_account and line_no = p_line_no for update;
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

  -- 4) 처음 처리: 결합 잠금 행 아래 재해석이 권위(C9b·I13). 잠근 후보와 다르면 귀속 없이 ambiguous(drift) 기록 — 상한·예약 행은 건드리지 않는다.
  v_post := public.aif_w02_resolve_invoice_signals(p_provider, p_account, v_norm);
  if jsonb_array_length(v_norm) = 0 then
    v_outcome := 'nonbound';
  elsif (v_post->>'invalidated')::boolean then
    v_outcome := 'ambiguous'; v_reason := 'invalidated';
  elsif jsonb_array_length(v_post->'targets') > 1 then
    v_outcome := 'ambiguous'; v_reason := 'split';
  elsif (v_post->>'unresolved')::boolean then
    v_outcome := 'ambiguous'; v_reason := case when c_step is not null then 'drift' else 'unresolved' end;
  elsif c_step is null or (v_post->'targets'->0->>'s')::uuid is distinct from c_step or (v_post->'targets'->0->>'a')::integer is distinct from c_attempt
     or (v_post->'targets'->0->>'j')::uuid is distinct from c_job or (v_post->'targets'->0->>'k') is distinct from c_key
     or (v_post->>'member')::uuid is distinct from c_member then
    -- 선행 해석(같은 읽기의 시도·작업·고정 키)과 잠금 뒤 최신 해석이 다름
    v_outcome := 'ambiguous'; v_reason := 'drift';
  elsif not v_member_ok then
    -- 회원 정책 누락(후보는 그대로): 0쓰기 거절 — 블록을 되돌려 잠금 행 생성도 취소
    raise exception using errcode = 'AIF01', message = 'MEMBER_STATE_MISSING';
  elsif not v_locked or j.id is distinct from c_job or j.user_id is distinct from c_member or s.user_id is distinct from c_member
     or s.job_id is distinct from c_job or s.attempt is distinct from c_attempt or s.request_key is distinct from c_key then
    -- 예상한 작업·단계 행을 잠그지 못했거나 잠근 행이 담아 둔 값과 다름 → 귀속 없이 drift
    v_outcome := 'ambiguous'; v_reason := 'drift';
  else
    x_member := c_member; x_step := c_step; x_attempt := c_attempt;
    perform 1 from public.aif_budget_limits where user_id = x_member for update;
    if not found then raise exception using errcode = 'AIF01', message = 'BUDGET_LIMIT_MISSING'; end if;
    select * into be from public.aif_budget_entries where step_id = x_step and attempt = x_attempt for update;
    if be.id is null then raise exception using errcode = 'AIF01', message = 'COST_ENTRY_MISSING'; end if;
    v_intent_absent := s.submit_intent_at is null;
    -- C1 우선: released가 주사유, 의도 부재는 보조 근거. released가 아닌 의도 부재 = C11b no_intent.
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
  return jsonb_build_object('ok', true, 'replay', false, 'outcome', v_outcome, 'reason', v_reason)
    || case when v_outcome in ('bound_conflict', 'applied') then jsonb_build_object('step_id', x_step, 'attempt', x_attempt) else '{}'::jsonb end;
  exception when sqlstate 'AIF01' then
    return jsonb_build_object('ok', false, 'code', sqlerrm);
  end;
end $$;
revoke all on function public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) from public, anon, authenticated;
grant execute on function public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) to service_role;

-- 적용 직후 기록: S1 객체 9개(함수 3·표 6) 지문 — 원복이 같은 질의로 다시 계산해 양방향 대조한다
insert into public.aif_w02_s1_objects (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('aif_w02_reconcile_invoice_line', 'aif_w02_s1_row_immutable', 'aif_w02_resolve_invoice_signals')
union all
select 'table', c.relname::text, md5(coalesce(c.relacl::text, '-') || '|' || c.relrowsecurity::text || '|' || c.relforcerowsecurity::text || '|' || pg_get_userbyid(c.relowner)
    || '|' || (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text
                 || ':' || coalesce((select pg_get_expr(d.adbin, d.adrelid) from pg_attrdef d where d.adrelid = a.attrelid and d.adnum = a.attnum), '-')
                 || ':' || coalesce(a.attacl::text, '-'), ',' order by a.attnum)
               from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped)
    || '|' || (select coalesce(string_agg(x.conname || ':' || pg_get_constraintdef(x.oid), ',' order by x.conname), '-') from pg_constraint x where x.conrelid = c.oid)
    || '|' || (select coalesce(string_agg(pg_get_indexdef(i.indexrelid), ',' order by pg_get_indexdef(i.indexrelid)), '-') from pg_index i where i.indrelid = c.oid)
    || '|' || (select count(*)::text from pg_policies pl where pl.schemaname = 'public' and pl.tablename = c.relname)
    || '|' || (select coalesce(string_agg(tg.tgname || ':' || tg.tgenabled::text || ':' || pg_get_triggerdef(tg.oid), ',' order by tg.tgname), '-') from pg_trigger tg where tg.tgrelid = c.oid and not tg.tgisinternal)
    || '|' || (select count(*)::text from pg_rewrite rw where rw.ev_class = c.oid))
  from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'
  and c.relname in ('aif_billing_accounts', 'aif_billing_bind_locks', 'aif_w02_s1_signal_standin', 'aif_invoice_lines', 'aif_cost_conflicts', 'aif_w02_s1_objects');
