-- W02-W00 S2 후보(미적용): 송신 허가와 같은 트랜잭션의 고정 request_key 명시 등록 (합성 격리)
-- (2026-11-21, CC-SNS-01, Master msg_fac77316a2d4·계약 msg_8d1977a02a89·판정 msg_7028ee919ac2, 계약 W00_BASELINE §26-4 「라」 A15·A17·A18,
--  U1 01d35665e·U2 3726f37d6·U3 92beba86f·U4 64e98c8ff·U5a 14ed47850·S1 A2 ed39747ef·W01 위에 얹음. U5b-1은 다른 경로 — 함께 설치하지 않는다).
-- ★ 후보다. supabase/migrations/ 밖, 격리 시험 DB에서만 실행. 최상위 BEGIN/COMMIT 없음(§26-8 미결 5). 함수 덮어쓰기 0(U1~U4·S1 함수 그대로), aif_job_steps에 트리거 2개만 더한다.
-- ★ 범위(S2): (1) 단계별 청구 대상 aif_step_billing_targets(합성 공급자·계정을 서버=시험이 송신 허가 전에 기록, 같은 회원의 청구 계정 연결과 일치해야 함, 송신 허가 뒤 변경·추가·삭제 금지)
--   (2) 단계의 고정 request_key·회원·시도·작업 변경 금지 (3) submit_intent_at null → 값 순간(AFTER UPDATE 트리거, 송신 허가와 같은 트랜잭션)에
--   청구 대상이 있으면 S1 결합 잠금 행(삽입 충돌 무시 → FOR UPDATE)을 잡고 등록부 aif_binding_signals에 (공급자, 계정, 'request_key', 값 → 시도) 삽입·재조회:
--   새로 삽입 / 이미 있음·유효·같은 시도(멱등, 기록 0) / 이미 있음·다른 시도 → 등록 충돌 other_attempt 1건 / 무효화됨 → invalidated 1건 — 충돌이어도 송신 허가는 유지.
--   청구 대상이 없으면(계정 미확정) 등록·귀속·잠금 행 0, 송신 허가 결과는 기존과 같다. 등록 중 오류면 송신 허가 트랜잭션 전체가 되돌아간다.
-- ★ 범위 밖: 공급자 접수 ID 등록·무효화 절차(S5), 백필(S3), 청구 해석의 등록부 전환(S4 — S1 해석은 그대로 단계 고정 키·대역 표), 실제 계정 식별·공급자·운영·비용.
-- 잠금: 송신 허가가 회원(share) → 작업(update) → 단계(update)를 잡은 뒤 → S1 결합 잠금 행 → 등록부 행 → 충돌 행.
-- A2(Mac msg_a31d37390ba1, Master msg_1e3eb193e0dd):
--   (1) 청구 대상 넣기·지우기는 단계 행 FOR UPDATE(송신 허가와 같은 잠금)를 잡고 최신 의도를 다시 읽는다 — 어느 쪽이 먼저 커밋되든 「허가 뒤 대상 변화 0」.
--   (2) 등록은 결합 잠금 행 아래에서 지금의 계정 매핑 = 그 회원일 때만. 매핑 없음·다른 회원이면 하위 블록(AIF02)을 되돌려 등록·귀속·새 잠금 행 0, 송신 허가 결과·정책 그대로.
--       계약: 계정 매핑 변경도 같은 결합 잠금 행을 잡고 한다(합성 시험에서 그 경계로 검증).
--   (3) 적용 전 가드에 S1 고정판(ed39747ef) 지문 9개와의 정확 비교 추가.
--   ※ 단계 삭제 연쇄·무효값 재사용 금지(W00 A18/I15) 보존 설계는 이 후보 밖(Master 판단 대기) — 현재 동작은 8307be347과 같다.

do $$
declare b record; v_rows integer; v_n integer; v_oid oid; v_md5 text; v_owner text; v_acl text;
begin
  -- U5a 적용 상태 그대로(기록 13행과 지금 지문 양방향 일치)
  if to_regclass('public.aif_w02_u5_objects') is null or (select count(*) from public.aif_w02_u5_objects) <> 13 then
    raise exception 'AIF_W02_S2_PREREQ_MISSING: U5a' using errcode = 'P0001';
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
    raise exception 'AIF_W02_S2_PREREQ_DRIFT: U5a' using errcode = 'P0001';
  end if;
  -- U4 덮어쓰기 적용 상태 그대로(A2: U5a 고정판과 같은 정확한 집합·종류별 필수 칸·고정 기준·검수 함수 혼재·현재 제약 지문)
  if to_regclass('public.aif_w02_u4_overlay_backup') is null then
    raise exception 'AIF_W02_S2_PREREQ_MISSING: U4' using errcode = 'P0001';
  end if;
  if (select count(*) from public.aif_w02_u4_overlay_backup) <> 8
     or exists (select k, n from (values
         ('overlay_function', 'aif_w02_authorize_submit'), ('overlay_function', 'aif_w02_claim'), ('overlay_function', 'aif_w02_job_cancel'),
         ('overlay_function', 'aif_w02_judge_followup'), ('new_function', 'aif_w02_review_enter'), ('new_function', 'aif_w02_review_pass'),
         ('new_function', 'aif_w02_review_reject'), ('constraint', 'aif_followups_reason_check')) v(k, n)
       except select object_kind, object_name from public.aif_w02_u4_overlay_backup) then
    raise exception 'AIF_W02_S2_PREREQ_DRIFT: U4 backup set' using errcode = 'P0001';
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
    raise exception 'AIF_W02_S2_PREREQ_DRIFT: U4 backup row' using errcode = 'P0001';
  end if;
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'aif\_w02\_review\_%') <> 3 then
    raise exception 'AIF_W02_S2_PREREQ_DRIFT: U4 review functions mixed' using errcode = 'P0001';
  end if;
  if md5(pg_get_constraintdef((select oid from pg_constraint where conrelid = 'public.aif_followups'::regclass and conname = 'aif_followups_reason_check')))
     is distinct from (select applied_md5 from public.aif_w02_u4_overlay_backup where object_kind = 'constraint') then
    raise exception 'AIF_W02_S2_PREREQ_DRIFT: aif_followups_reason_check' using errcode = 'P0001';
  end if;
  for b in select * from public.aif_w02_u4_overlay_backup where object_kind in ('overlay_function', 'new_function') loop
    select count(*), min(p.oid::bigint)::oid into v_n, v_oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = b.object_name;
    if v_n <> 1 then raise exception 'AIF_W02_S2_PREREQ_DRIFT: %', b.object_name using errcode = 'P0001'; end if;
    select md5(pg_get_functiondef(oid)), pg_get_userbyid(proowner), proacl::text into v_md5, v_owner, v_acl from pg_proc where oid = v_oid;
    if v_md5 is distinct from b.applied_md5 or v_owner is distinct from b.applied_owner or v_acl is distinct from b.applied_acl then
      raise exception 'AIF_W02_S2_PREREQ_DRIFT: %', b.object_name using errcode = 'P0001';
    end if;
  end loop;
  -- S1 적용 상태 그대로(기록 9행과 지금 지문 양방향 일치)
  if to_regclass('public.aif_w02_s1_objects') is null or (select count(*) from public.aif_w02_s1_objects) <> 9 then
    raise exception 'AIF_W02_S2_PREREQ_MISSING: S1' using errcode = 'P0001';
  end if;
  create temporary table qa_s1_now (object_kind text, object_name text, fingerprint text) on commit drop;
  insert into qa_s1_now (object_kind, object_name, fingerprint)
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
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_s1_objects except select * from qa_s1_now)
     or exists (select * from qa_s1_now except select object_kind, object_name, fingerprint from public.aif_w02_s1_objects) then
    raise exception 'AIF_W02_S2_PREREQ_DRIFT: S1' using errcode = 'P0001';
  end if;
  -- A2: S1 기록이 고정판 ed39747ef의 지문 9개와 정확히 같을 것(자기 기록과 일관된 다른 S1 변형도 거절)
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_s1_objects except select * from (values ('function', 'aif_w02_reconcile_invoice_line', '94fb0e1220ee6d77f444b0654a69e7b5|postgres|{postgres=X/postgres,service_role=X/postgres}'),
      ('function', 'aif_w02_resolve_invoice_signals', '5f3d5c42d0cba1990889f50f2f56c635|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s1_row_immutable', '0aa0ac5ca9c79a51e977382b24dc3b4e|postgres|{postgres=X/postgres}'),
      ('table', 'aif_billing_accounts', 'cd8ff3acd431d330e3a5d1a17aecee92'),
      ('table', 'aif_billing_bind_locks', '4fd6734fb99140085839e8f840d20270'),
      ('table', 'aif_cost_conflicts', '8291ca7ac0dd37266060a39d00f9178a'),
      ('table', 'aif_invoice_lines', 'e152380e24d6abcc7e463fcfdcce32da'),
      ('table', 'aif_w02_s1_objects', '53627b5fd4a1fbce47dc1364d21863f3'),
      ('table', 'aif_w02_s1_signal_standin', 'd0c4f335ef3f9ef99b5290f8d9d3feff')) v(k, n, f))
     or exists (select * from (values ('function', 'aif_w02_reconcile_invoice_line', '94fb0e1220ee6d77f444b0654a69e7b5|postgres|{postgres=X/postgres,service_role=X/postgres}'),
      ('function', 'aif_w02_resolve_invoice_signals', '5f3d5c42d0cba1990889f50f2f56c635|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s1_row_immutable', '0aa0ac5ca9c79a51e977382b24dc3b4e|postgres|{postgres=X/postgres}'),
      ('table', 'aif_billing_accounts', 'cd8ff3acd431d330e3a5d1a17aecee92'),
      ('table', 'aif_billing_bind_locks', '4fd6734fb99140085839e8f840d20270'),
      ('table', 'aif_cost_conflicts', '8291ca7ac0dd37266060a39d00f9178a'),
      ('table', 'aif_invoice_lines', 'e152380e24d6abcc7e463fcfdcce32da'),
      ('table', 'aif_w02_s1_objects', '53627b5fd4a1fbce47dc1364d21863f3'),
      ('table', 'aif_w02_s1_signal_standin', 'd0c4f335ef3f9ef99b5290f8d9d3feff')) v(k, n, f) except select object_kind, object_name, fingerprint from public.aif_w02_s1_objects) then
    raise exception 'AIF_W02_S2_PREREQ_DRIFT: S1 fixed definition' using errcode = 'P0001';
  end if;
  -- S2 객체가 아직 없을 것
  if to_regclass('public.aif_step_billing_targets') is not null
     or to_regclass('public.aif_binding_signals') is not null
     or to_regclass('public.aif_binding_register_conflicts') is not null
     or to_regclass('public.aif_w02_s2_objects') is not null
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'aif\_w02\_s2\_%')
     or exists (select 1 from pg_trigger where tgrelid = 'public.aif_job_steps'::regclass and tgname like 'aif\_job\_steps\_s2\_%') then
    raise exception 'AIF_W02_S2_PREREQ_DRIFT: S2 objects already exist' using errcode = 'P0001';
  end if;
end $$;

-- 단계별 청구 대상(서버가 회원 본인 키 프로필에서 정한 공급자·청구 계정; 합성에서는 시험이 기록). 송신 허가 뒤에는 바꾸거나 지우거나 새로 넣을 수 없다.
create table public.aif_step_billing_targets (
  step_id uuid not null,
  attempt integer not null,
  user_id uuid not null,
  provider text not null check (length(provider) between 1 and 100),
  account text not null check (length(account) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key (step_id, attempt),
  constraint aif_step_billing_targets_step_fk foreign key (step_id, user_id, attempt) references public.aif_job_steps (id, user_id, attempt) on delete cascade
);

-- 결합 신호 등록부(W00 A17·A18): (공급자, 계정, 종류, 값) 유일, 한 행 = 정확히 한 시도. S2는 request_key만 등록한다. 행은 바뀌지도 지워지지도 않는다(무효화 절차는 S5).
create table public.aif_binding_signals (
  provider text not null,
  account text not null,
  kind text not null check (kind in ('request_key', 'provider_request_id')),
  value text not null check (length(value) between 1 and 200),
  step_id uuid not null,
  attempt integer not null,
  user_id uuid not null,
  registered_at timestamptz not null default now(),
  invalidated_at timestamptz,
  primary key (provider, account, kind, value),
  constraint aif_binding_signals_step_fk foreign key (step_id, user_id, attempt) references public.aif_job_steps (id, user_id, attempt) on delete cascade
);

-- 등록 충돌(A18 2번 「다른 시도」·「무효화됨」): 키 = 공급자·계정·종류·값·요청 시도, 같은 충돌 재발생은 1건.
create table public.aif_binding_register_conflicts (
  id uuid primary key default gen_random_uuid(),
  conflict_key text not null constraint aif_binding_register_conflicts_key unique,
  reason text not null check (reason in ('other_attempt', 'invalidated')),
  provider text not null,
  account text not null,
  kind text not null,
  step_id uuid not null,
  attempt integer not null,
  created_at timestamptz not null default now()
);

create table public.aif_w02_s2_objects (
  object_kind text not null check (object_kind in ('function', 'table', 'trigger')),
  object_name text not null,
  fingerprint text not null,
  primary key (object_kind, object_name)
);

alter table public.aif_step_billing_targets enable row level security;
alter table public.aif_binding_signals enable row level security;
alter table public.aif_binding_register_conflicts enable row level security;
alter table public.aif_w02_s2_objects enable row level security;
revoke all on public.aif_step_billing_targets, public.aif_binding_signals, public.aif_binding_register_conflicts, public.aif_w02_s2_objects
  from public, anon, authenticated, service_role;

create function public.aif_w02_s2_row_immutable() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  raise exception 'AIF_IMMUTABLE: %', tg_table_name using errcode = 'P0001';
end $$;
create trigger aif_binding_signals_immutable before update on public.aif_binding_signals for each row execute function public.aif_w02_s2_row_immutable();
-- 등록부 행은 직접 지우지 못한다. 단계가 지워질 때의 외래 키 연쇄 삭제(트리거 안에서 실행, 깊이 2 이상)만 허용.
create function public.aif_w02_s2_signal_delete_guard() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if pg_trigger_depth() < 2 then raise exception 'AIF_IMMUTABLE: aif_binding_signals' using errcode = 'P0001'; end if;
  return old;
end $$;
create trigger aif_binding_signals_no_delete before delete on public.aif_binding_signals for each row execute function public.aif_w02_s2_signal_delete_guard();
revoke all on function public.aif_w02_s2_signal_delete_guard() from public, anon, authenticated, service_role;
create trigger aif_binding_register_conflicts_immutable before update on public.aif_binding_register_conflicts for each row execute function public.aif_w02_s2_row_immutable();
revoke all on function public.aif_w02_s2_row_immutable() from public, anon, authenticated, service_role;

-- 청구 대상 보호: 수정 금지 / 넣기·지우기는 송신 허가와 같은 단계 행 잠금(FOR UPDATE)을 잡은 뒤 최신 의도를 다시 읽어 허가 전일 때만(A2).
--   송신 허가는 회원 → 작업 → 단계(FOR UPDATE) 순서이고 대상 쓰기는 단계 행 하나만 잡으므로 역순 잠금이 없다. 허가가 먼저 커밋되면 대상 쓰기는 FROZEN,
--   대상 쓰기가 먼저 커밋되면 허가는 그 대상을 보고 등록한다. 넣을 때는 같은 회원에게 연결된 청구 계정만(등록 시점에 결합 잠금 아래 다시 확인).
--   단계가 지워지는 연쇄 삭제는 단계 행이 이미 사라져 잠글 행이 없으므로 허용.
create function public.aif_w02_s2_guard_billing_target() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
declare v_intent timestamptz; v_found boolean;
begin
  if tg_op = 'UPDATE' then raise exception 'AIF_IMMUTABLE: aif_step_billing_targets' using errcode = 'P0001'; end if;
  if tg_op = 'INSERT' then
    select submit_intent_at, true into v_intent, v_found from public.aif_job_steps where id = new.step_id and attempt = new.attempt and user_id = new.user_id for update;
    if v_intent is not null then raise exception 'AIF_BILLING_TARGET_FROZEN' using errcode = 'P0001'; end if;
    if not exists (select 1 from public.aif_billing_accounts where provider = new.provider and account = new.account and user_id = new.user_id) then
      raise exception 'AIF_BILLING_TARGET_ACCOUNT_MISMATCH' using errcode = 'P0001';
    end if;
    return new;
  end if;
  select submit_intent_at, true into v_intent, v_found from public.aif_job_steps where id = old.step_id and attempt = old.attempt for update;
  if v_found and v_intent is not null then raise exception 'AIF_BILLING_TARGET_FROZEN' using errcode = 'P0001'; end if;
  return old;
end $$;
create trigger aif_step_billing_targets_guard before insert or update or delete on public.aif_step_billing_targets for each row execute function public.aif_w02_s2_guard_billing_target();
revoke all on function public.aif_w02_s2_guard_billing_target() from public, anon, authenticated, service_role;

-- 단계 정체성 고정: 고정 request_key·회원·시도·작업은 바뀌지 않는다(등록부 행이 가리키는 시도가 흔들리지 않게)
create function public.aif_w02_s2_guard_step_identity() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if new.request_key is distinct from old.request_key or new.user_id is distinct from old.user_id
     or new.attempt is distinct from old.attempt or new.job_id is distinct from old.job_id then
    raise exception 'AIF_STEP_IDENTITY_IMMUTABLE' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger aif_job_steps_s2_identity before update of request_key, user_id, attempt, job_id on public.aif_job_steps
  for each row execute function public.aif_w02_s2_guard_step_identity();
revoke all on function public.aif_w02_s2_guard_step_identity() from public, anon, authenticated, service_role;

-- 송신 허가와 같은 트랜잭션의 명시 등록(A17·A18): submit_intent_at이 null → 값으로 바뀌는 순간.
-- 송신 허가 함수가 이미 회원(share) → 작업(update) → 단계(update)를 잡고 있으므로, 여기서 S1 결합 잠금 행을 잡으면 공통 순서가 그대로다.
-- 청구 대상이 없으면(계정 미확정) 등록·귀속·잠금 행 0 — 송신 허가 정책은 바꾸지 않는다. 실패하면 송신 허가 트랜잭션 전체가 되돌아간다.
create function public.aif_w02_s2_register_request_key() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare t public.aif_step_billing_targets; r public.aif_binding_signals;
begin
  select * into t from public.aif_step_billing_targets where step_id = new.id and attempt = new.attempt and user_id = new.user_id;
  if t.step_id is null then return new; end if;
  -- A2: 결합 잠금 행 아래에서 지금의 계정 매핑이 이 회원일 때만 등록한다. 매핑이 없거나 다른 회원으로 넘어갔으면
  --     이 블록을 되돌려 등록·귀속·(새로 만든) 잠금 행 0 — 송신 허가 결과·정책은 그대로. 매핑 변경도 같은 잠금 행을 잡고 해야 한다(계약).
  begin
  insert into public.aif_billing_bind_locks (provider, account) values (t.provider, t.account) on conflict (provider, account) do nothing;
  perform 1 from public.aif_billing_bind_locks where provider = t.provider and account = t.account for update;
  if not exists (select 1 from public.aif_billing_accounts where provider = t.provider and account = t.account and user_id = new.user_id) then
    raise exception using errcode = 'AIF02', message = 'BINDING_ACCOUNT_NOT_MAPPED';
  end if;
  insert into public.aif_binding_signals (provider, account, kind, value, step_id, attempt, user_id)
    values (t.provider, t.account, 'request_key', new.request_key, new.id, new.attempt, new.user_id)
    on conflict (provider, account, kind, value) do nothing;
  select * into r from public.aif_binding_signals where provider = t.provider and account = t.account and kind = 'request_key' and value = new.request_key;
  if r.invalidated_at is not null or r.step_id <> new.id or r.attempt <> new.attempt then
    insert into public.aif_binding_register_conflicts (conflict_key, reason, provider, account, kind, step_id, attempt)
      values (md5(jsonb_build_array(t.provider, t.account, 'request_key', new.request_key, new.id, new.attempt)::text),
        case when r.invalidated_at is not null then 'invalidated' else 'other_attempt' end,
        t.provider, t.account, 'request_key', new.id, new.attempt)
      on conflict (conflict_key) do nothing;
  end if;
  exception when sqlstate 'AIF02' then
    null;
  end;
  return new;
end $$;
create trigger aif_job_steps_s2_register after update of submit_intent_at on public.aif_job_steps
  for each row when (old.submit_intent_at is null and new.submit_intent_at is not null)
  execute function public.aif_w02_s2_register_request_key();
revoke all on function public.aif_w02_s2_register_request_key() from public, anon, authenticated, service_role;

-- 적용 직후 기록: S2 객체 11개(함수 5·표 4·aif_job_steps 트리거 2) 지문 — 원복이 같은 질의로 다시 계산해 양방향 대조한다
insert into public.aif_w02_s2_objects (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('aif_w02_s2_row_immutable', 'aif_w02_s2_signal_delete_guard', 'aif_w02_s2_guard_billing_target', 'aif_w02_s2_guard_step_identity', 'aif_w02_s2_register_request_key')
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
  and c.relname in ('aif_step_billing_targets', 'aif_binding_signals', 'aif_binding_register_conflicts', 'aif_w02_s2_objects')
union all
select 'trigger', tg.tgname::text, md5(tg.tgenabled::text || '|' || pg_get_triggerdef(tg.oid))
  from pg_trigger tg where tg.tgrelid = 'public.aif_job_steps'::regclass and tg.tgname in ('aif_job_steps_s2_identity', 'aif_job_steps_s2_register');
