-- W02-U5b-1 후보(미적용): 청구 대조 — request_key 신호만으로 귀속되는 청구 항목의 확정(합성 격리)
-- (2026-11-21, CC-SNS-01, Master msg_5ef47d43c91f, 조사 msg_107a87eacca9, 계약 W00_BASELINE §26-4 「라」 A13~A16·비용 행 전이표 confirmed/released 열·충돌 기록,
-- U1 01d35665e·U2 3726f37d6·U3 92beba86f·U4 64e98c8ff·U5a 14ed47850·W01 위에 얹음).
-- ★ 후보다. supabase/migrations/ 밖, 격리 시험 DB에서만 실행. 최상위 BEGIN/COMMIT 없음(§26-8 미결 5). 덮어쓰기 0.
-- ★ 범위(U5b-1): 권한 있는 신호는 「그 회원의 단계에 서버가 고정한 request_key」뿐이다(aif_job_steps.request_key 유일, 호출자 값 아님).
--   공급자 접수 ID 등 다른 신호는 결합 등록부(U5b-2·U7) 전이라 미해결로만 다룬다 → ambiguous(unresolved), 비용 0.
-- ★ 합성 전제: 청구 계정 ↔ 회원 매핑 aif_billing_accounts는 표 소유자(시험 FIXTURE)만 넣는다. 청구 수집 입력은 service_role 호출자(시험 전용 신뢰 수집기)로
--   대신한다 — 실제 수집기 주체·권한, 회원/계정 확인 방법, 통화·비용·보관·수동 정정 정책은 보류. 통화는 합성 동일 통화·소수 넷째 자리 정확 값만(환산 0).
-- 판정(처음 처리, 잠금 뒤 재해결):
--   신호 0 → nonbound(원장만, 충돌 0) / request_key 아닌 신호·매핑 회원의 단계가 아닌 키·매핑 없는 계정 → ambiguous(unresolved) 충돌 1 /
--   서로 다른 시도 → ambiguous(split) 충돌 1 / 한 시도 X로 수렴 → X 기준: 송신 허가 없음 no_send → 예약 released → 이미 confirmed(다른 청구) →
--   통화 불일치 순으로 bound_conflict(사유)+충돌 1·비용 0, 모두 통과하면 reserved/estimated → confirmed(청구 금액)·budget_day 불변 = applied.
--   ※ no_send를 released보다 먼저 본다 — W00 §26-4 「무전송 시도와의 모순」(수렴한 시도에 submit_intent_at 없음이면 무전송 모순)과 전이표 released 행.
--     U1에서 released는 무전송 시도에서만 생기므로 실제로는 겹친다. 둘 다인 경우의 정책 우선순위는 W00에 명시가 없어 **격리 가정**으로 no_send 우선.
--   회원 실행 정책 행·예산 상한 행·예약 행이 없으면 원장·충돌·비용 모두 0쓰기로 고정 거절(MEMBER_STATE_MISSING / BUDGET_LIMIT_MISSING / COST_ENTRY_MISSING).
-- 재전달(정체성·결합 서명·내용 서명 셋 다 같음) → 0쓰기 / 결합 서명 다름 → 결합 충돌 1(같은 서명 재발생 1) / 내용 서명만 다름 → 내용 충돌 1 — 원장 원본 불변.
-- 응답: 귀속된 경우에도 단계 식별자는 매핑된 회원 자신의 것만, 미해결·분할에서는 단계 식별자를 내보내지 않는다.
-- 잠금: (귀속 있음) 회원(share) → 작업(update) → 단계(share) → 공급자·청구 계정 결합 advisory → 청구 원장 행 → 예산 상한(update) → 예약 행(update)
--       (귀속 없음) 결합 advisory → 청구 원장 행. 잠근 뒤 단계·소유·예약을 다시 읽어 판정한다.
-- A2(Mac msg_da96007b2c0d, Master msg_4f90c428ad11):
--   (1) 결합 advisory 뒤 매핑·정규화 키·시도를 같은 해석 함수로 다시 읽고, 잠근 후보(회원·단계·시도·키)와 다르거나 잠근 단계의 고정 request_key·소유·시도가
--       맞지 않으면 늦게 역순으로 잠그지 않고 BINDING_CHANGED_RETRY(0쓰기·귀속 비용 0). 다시 해석해 미해결·분할이면 그 판정을 기록(잠금 불필요). 매핑 행 UPDATE는 DB가 막는다.
--   (2) 기존 원장 행은 결합 advisory 뒤 FOR UPDATE로 잠그고, 재전달·변경 충돌은 회원 정책·상한·예약 누락과 무관하게 먼저 판정(누락 거절은 신규 분기에만).
--   (3) 충돌 행에 수동 대조용 합성 근거 — 승인된 출처 참조(p_source_ref)·이번 전달 통화·금액·결합/내용 서명·신호 종류별 개수와 비교 기준(저장된 원장 서명).
--       신호 원문·다른 회원 식별자는 새로 남기지 않음. 충돌 행·매핑 행·원장 행은 UPDATE 불가, 같은 충돌 키는 1건(첫 근거 유지).
--   (4) U4 고정 가드를 U5a 고정판과 같게(정확한 8개 집합·종류별 필수 칸·고정 기준·review 함수 3개·현재 제약 지문).

do $$
declare b record; v_n integer; v_oid oid; v_md5 text; v_owner text; v_acl text;
begin
  -- U5a 적용 상태 그대로(기록 13행과 지금 지문 양방향 일치)
  if to_regclass('public.aif_w02_u5_objects') is null or (select count(*) from public.aif_w02_u5_objects) <> 13 then
    raise exception 'AIF_W02_U5B_PREREQ_MISSING: U5a' using errcode = 'P0001';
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
    raise exception 'AIF_W02_U5B_PREREQ_DRIFT: U5a' using errcode = 'P0001';
  end if;
  -- U4 덮어쓰기 적용 상태 그대로(A2: U5a 고정판과 같은 정확한 집합·종류별 필수 칸·고정 기준·검수 함수 혼재·현재 제약 지문)
  if to_regclass('public.aif_w02_u4_overlay_backup') is null then
    raise exception 'AIF_W02_U5B_PREREQ_MISSING: U4' using errcode = 'P0001';
  end if;
  if (select count(*) from public.aif_w02_u4_overlay_backup) <> 8
     or exists (select k, n from (values
         ('overlay_function', 'aif_w02_authorize_submit'), ('overlay_function', 'aif_w02_claim'), ('overlay_function', 'aif_w02_job_cancel'),
         ('overlay_function', 'aif_w02_judge_followup'), ('new_function', 'aif_w02_review_enter'), ('new_function', 'aif_w02_review_pass'),
         ('new_function', 'aif_w02_review_reject'), ('constraint', 'aif_followups_reason_check')) v(k, n)
       except select object_kind, object_name from public.aif_w02_u4_overlay_backup) then
    raise exception 'AIF_W02_U5B_PREREQ_DRIFT: U4 backup set' using errcode = 'P0001';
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
    raise exception 'AIF_W02_U5B_PREREQ_DRIFT: U4 backup row' using errcode = 'P0001';
  end if;
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'aif\_w02\_review\_%') <> 3 then
    raise exception 'AIF_W02_U5B_PREREQ_DRIFT: U4 review functions mixed' using errcode = 'P0001';
  end if;
  if md5(pg_get_constraintdef((select oid from pg_constraint where conrelid = 'public.aif_followups'::regclass and conname = 'aif_followups_reason_check')))
     is distinct from (select applied_md5 from public.aif_w02_u4_overlay_backup where object_kind = 'constraint') then
    raise exception 'AIF_W02_U5B_PREREQ_DRIFT: aif_followups_reason_check' using errcode = 'P0001';
  end if;
  for b in select * from public.aif_w02_u4_overlay_backup where object_kind in ('overlay_function', 'new_function') loop
    select count(*), min(p.oid::bigint)::oid into v_n, v_oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = b.object_name;
    if v_n <> 1 then raise exception 'AIF_W02_U5B_PREREQ_DRIFT: %', b.object_name using errcode = 'P0001'; end if;
    select md5(pg_get_functiondef(oid)), pg_get_userbyid(proowner), proacl::text into v_md5, v_owner, v_acl from pg_proc where oid = v_oid;
    if v_md5 is distinct from b.applied_md5 or v_owner is distinct from b.applied_owner or v_acl is distinct from b.applied_acl then
      raise exception 'AIF_W02_U5B_PREREQ_DRIFT: %', b.object_name using errcode = 'P0001';
    end if;
  end loop;
  -- U5b 객체가 아직 없을 것
  if to_regclass('public.aif_invoice_lines') is not null or to_regclass('public.aif_cost_conflicts') is not null
     or to_regclass('public.aif_billing_accounts') is not null or to_regclass('public.aif_w02_u5b_objects') is not null
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
                and p.proname in ('aif_w02_reconcile_invoice_line', 'aif_w02_u5b_row_immutable', 'aif_w02_resolve_invoice_signals')) then
    raise exception 'AIF_W02_U5B_PREREQ_DRIFT: U5b objects already exist' using errcode = 'P0001';
  end if;
end $$;

create table public.aif_billing_accounts (
  provider text not null check (length(provider) between 1 and 100),
  account text not null check (length(account) between 1 and 200),
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (provider, account)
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
  constraint aif_invoice_lines_step_fk foreign key (step_id, user_id, attempt) references public.aif_job_steps (id, user_id, attempt) on delete cascade
);
-- 한 시도에 applied 청구는 하나만(같은 시도 다른 청구의 중복 확정 차단)
create unique index aif_invoice_lines_applied_once on public.aif_invoice_lines (step_id, attempt) where outcome = 'applied';

-- 충돌 기록 + 수동 대조용 합성 근거(A2): 이번 전달의 통화·금액·서명·신호 종류별 개수·승인된 출처 참조와, 비교 기준(저장된 원장 서명).
-- 신호 원문(다른 회원 요청 키·미확인 번호)은 남기지 않는다 — 원문은 출처 참조로 승인된 수집 원본에서 찾는다.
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
  created_at timestamptz not null default now(),
  constraint aif_cost_conflicts_compare check ((kind in ('binding_changed', 'content_changed')) = (stored_binding_signature is not null and stored_content_signature is not null))
);

create table public.aif_w02_u5b_objects (
  object_kind text not null check (object_kind in ('function', 'table')),
  object_name text not null,
  fingerprint text not null,
  primary key (object_kind, object_name)
);

alter table public.aif_billing_accounts enable row level security;
alter table public.aif_invoice_lines enable row level security;
alter table public.aif_cost_conflicts enable row level security;
alter table public.aif_w02_u5b_objects enable row level security;
revoke all on public.aif_billing_accounts, public.aif_invoice_lines, public.aif_cost_conflicts, public.aif_w02_u5b_objects
  from public, anon, authenticated, service_role;

-- 매핑·청구 원장·충돌 근거 행은 바뀌지 않는다(A2: 매핑 불변을 DB가 강제 — 바꾸려면 지우고 새로 넣어야 하며, 그 경우는 잠금 뒤 재해석이 잡는다)
create function public.aif_w02_u5b_row_immutable() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  raise exception 'AIF_IMMUTABLE: %', tg_table_name using errcode = 'P0001';
end $$;
create trigger aif_billing_accounts_immutable before update on public.aif_billing_accounts for each row execute function public.aif_w02_u5b_row_immutable();
create trigger aif_invoice_lines_immutable before update on public.aif_invoice_lines for each row execute function public.aif_w02_u5b_row_immutable();
create trigger aif_cost_conflicts_immutable before update on public.aif_cost_conflicts for each row execute function public.aif_w02_u5b_row_immutable();
revoke all on function public.aif_w02_u5b_row_immutable() from public, anon, authenticated, service_role;

-- 신호 해석(잠그기 전·결합 잠금 뒤 두 번 같은 규칙으로 부른다): 매핑 회원, 미해결 여부, 수렴 시도 목록(단계·시도·키)
create function public.aif_w02_resolve_invoice_signals(p_provider text, p_account text, p_norm jsonb) returns jsonb
language plpgsql set search_path = pg_catalog, pg_temp as $$
declare v_member uuid; v_unresolved boolean := false; v_targets jsonb := '[]'::jsonb; e jsonb; v_id uuid; v_attempt integer;
begin
  select user_id into v_member from public.aif_billing_accounts where provider = p_provider and account = p_account;
  for e in select value from jsonb_array_elements(p_norm) loop
    if e->>'kind' <> 'request_key' or v_member is null then v_unresolved := true; continue; end if;
    v_id := null;
    select id, attempt into v_id, v_attempt from public.aif_job_steps where request_key = e->>'value' and user_id = v_member;
    if v_id is null then v_unresolved := true;
    elsif not v_targets @> jsonb_build_array(jsonb_build_object('s', v_id, 'a', v_attempt)) then
      v_targets := v_targets || jsonb_build_array(jsonb_build_object('s', v_id, 'a', v_attempt, 'k', e->>'value'));
    end if;
  end loop;
  return jsonb_build_object('member', v_member, 'unresolved', v_unresolved, 'targets', v_targets);
end $$;
revoke all on function public.aif_w02_resolve_invoice_signals(text, text, jsonb) from public, anon, authenticated, service_role;

create function public.aif_w02_reconcile_invoice_line(p_provider text, p_account text, p_line_no text, p_signals jsonb, p_currency text, p_amount numeric, p_source_ref text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  v_norm jsonb; v_bind text; v_content text; v_counts jsonb; e jsonb;
  v_pre jsonb; v_post jsonb; c_member uuid; c_step uuid; c_attempt integer; c_key text; c_job uuid; v_member_ok boolean := false; v_locked boolean := false;
  m public.aif_member_exec_state; j public.aif_jobs; s public.aif_job_steps; l public.aif_invoice_lines; be public.aif_budget_entries;
  x_member uuid; x_step uuid; x_attempt integer; x_key text;
  v_outcome text; v_reason text := null; v_kind text; v_key text;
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
  -- 정규화(종류·값 다듬기, 중복 제거, 정렬) → 결합 서명 / 내용 서명 / 종류별 개수(원문 없음)
  select coalesce(jsonb_agg(jsonb_build_object('kind', k, 'value', v) order by k, v), '[]'::jsonb) into v_norm
    from (select distinct e2->>'kind' k, btrim(e2->>'value') v from jsonb_array_elements(p_signals) e2) d;
  v_bind := md5(v_norm::text);
  v_content := md5(p_currency || ':' || (p_amount::numeric(20,4))::text);
  select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) into v_counts
    from (select e3->>'kind' k, count(*) n from jsonb_array_elements(v_norm) e3 group by 1) c;

  -- 1) 잠그기 전 후보: 한 시도로 수렴하면 공통 순서(회원 → 작업 → 단계)로 잠근다
  v_pre := public.aif_w02_resolve_invoice_signals(p_provider, p_account, v_norm);
  if not (v_pre->>'unresolved')::boolean and jsonb_array_length(v_pre->'targets') = 1 then
    c_member := (v_pre->>'member')::uuid; c_step := (v_pre->'targets'->0->>'s')::uuid;
    c_attempt := (v_pre->'targets'->0->>'a')::integer; c_key := v_pre->'targets'->0->>'k';
    select job_id into c_job from public.aif_job_steps where id = c_step;
    select * into m from public.aif_member_exec_state where user_id = c_member for share;
    v_member_ok := found;
    if v_member_ok then
      select * into j from public.aif_jobs where id = c_job for update;
      select * into s from public.aif_job_steps where id = c_step for share;
      v_locked := j.id is not null and s.id is not null;
    end if;
  end if;

  -- 2) 공급자·청구 계정 결합 잠금 → 3) 기존 원장 행 잠금
  perform pg_advisory_xact_lock(hashtext('aif_bind:' || p_provider || ':' || p_account));
  select * into l from public.aif_invoice_lines where provider = p_provider and account = p_account and line_no = p_line_no for update;
  if l.id is not null then
    -- 이미 처리한 청구 항목: 지금 회원 정책·상한·예약 상태와 무관하게 판정, 원본 불변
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

  -- 4) 처음 처리: 결합 잠금 뒤 매핑·키·시도를 다시 해석한다
  v_post := public.aif_w02_resolve_invoice_signals(p_provider, p_account, v_norm);
  if jsonb_array_length(v_norm) = 0 then
    v_outcome := 'nonbound';
  elsif (v_post->>'unresolved')::boolean then
    v_outcome := 'ambiguous'; v_reason := 'unresolved';
  elsif jsonb_array_length(v_post->'targets') > 1 then
    v_outcome := 'ambiguous'; v_reason := 'split';
  else
    x_member := (v_post->>'member')::uuid; x_step := (v_post->'targets'->0->>'s')::uuid;
    x_attempt := (v_post->'targets'->0->>'a')::integer; x_key := v_post->'targets'->0->>'k';
    -- 잠근 후보와 다르면(대기 중 매핑·키·시도가 바뀜) 늦게 역순으로 잠그지 않고 0쓰기로 돌려보낸다
    if c_step is null or c_member is distinct from x_member or c_step is distinct from x_step
       or c_attempt is distinct from x_attempt or c_key is distinct from x_key then
      return jsonb_build_object('ok', false, 'code', 'BINDING_CHANGED_RETRY');
    end if;
    if not v_member_ok then return jsonb_build_object('ok', false, 'code', 'MEMBER_STATE_MISSING'); end if;
    -- 잠근 행 재확인(소유·작업·시도·고정 키)
    if not v_locked or j.user_id <> x_member or s.user_id <> x_member or s.job_id <> j.id or s.attempt <> x_attempt
       or s.request_key is distinct from x_key then
      return jsonb_build_object('ok', false, 'code', 'BINDING_CHANGED_RETRY');
    end if;
    perform 1 from public.aif_budget_limits where user_id = x_member for update;
    if not found then return jsonb_build_object('ok', false, 'code', 'BUDGET_LIMIT_MISSING'); end if;
    select * into be from public.aif_budget_entries where step_id = x_step and attempt = x_attempt for update;
    if be.id is null then return jsonb_build_object('ok', false, 'code', 'COST_ENTRY_MISSING'); end if;
    if s.submit_intent_at is null then v_reason := 'no_send';
    elsif be.cost_status = 'released' then v_reason := 'released';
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
        delivered_currency, delivered_amount, delivered_binding_signature, delivered_content_signature, delivered_signal_counts)
      values (v_key, v_outcome, v_reason, p_provider, p_account, p_line_no,
        case when v_outcome = 'bound_conflict' then x_member end, case when v_outcome = 'bound_conflict' then x_step end,
        case when v_outcome = 'bound_conflict' then x_attempt end, p_source_ref,
        p_currency, p_amount, v_bind, v_content, v_counts)
      on conflict (conflict_key) do nothing;
  end if;
  return jsonb_build_object('ok', true, 'replay', false, 'outcome', v_outcome, 'reason', v_reason)
    || case when v_outcome in ('bound_conflict', 'applied') then jsonb_build_object('step_id', x_step, 'attempt', x_attempt) else '{}'::jsonb end;
end $$;
revoke all on function public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) from public, anon, authenticated;
grant execute on function public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) to service_role;

-- 적용 직후 기록: U5b 객체 7개(함수 3·표 4) 지문 — 원복이 같은 질의로 다시 계산해 양방향 대조한다
insert into public.aif_w02_u5b_objects (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('aif_w02_reconcile_invoice_line', 'aif_w02_u5b_row_immutable', 'aif_w02_resolve_invoice_signals')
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
  and c.relname in ('aif_billing_accounts', 'aif_invoice_lines', 'aif_cost_conflicts', 'aif_w02_u5b_objects');
