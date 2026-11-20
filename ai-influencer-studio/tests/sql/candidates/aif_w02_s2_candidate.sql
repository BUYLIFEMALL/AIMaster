-- W02-W00 S2 후보(미적용): 송신 허가와 같은 트랜잭션의 고정 request_key 명시 등록 (합성 격리)
-- (2026-11-21, CC-SNS-01, Master msg_fac77316a2d4·계약 msg_8d1977a02a89·판정 msg_7028ee919ac2, 계약 W00_BASELINE §26-4 「라」 A15·A17·A18,
--  U1 01d35665e·U2 3726f37d6·U3 92beba86f·U4 64e98c8ff·U5a 14ed47850·S1 A2 ed39747ef·W01 위에 얹음. U5b-1은 다른 경로 — 함께 설치하지 않는다).
-- ★ 후보다. supabase/migrations/ 밖, 격리 시험 DB에서만 실행. 최상위 BEGIN/COMMIT 없음(§26-8 미결 5). 함수 덮어쓰기 0(U1~U4·S1 함수 그대로), aif_job_steps에 트리거 4개만 더한다.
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
-- A3(Master msg_6c44a7ab8771, 설계 msg_f5b37777007c — A안 단일 등록부):
--   (1) 등록부 차단 키 = HMAC-SHA256(시험 전용 키, 고정 인코딩 AIFB+int2 버전+int2 종류+(int4 UTF-8 길이+바이트)×공급자·계정·값), 원문 0, 단계 FK 0.
--       HMAC은 내장 sha256으로 구현(확장 0). 정규화 v1/v2(시험용)·키 버전은 설정 한 행. 등록은 모든 인코딩×키 버전으로 찾아 구/신 버전 재등록 차단.
--       현재 키 또는 등록부가 쓰는 옛 키 버전이 하나라도 없으면 등록·충돌·새 잠금 행 0(AIF02), 송신 허가 결과 그대로.
--   (2) 단계 삭제는 전용 함수 aif_w02_s2_delete_jobs만: 작업 → 단계 → 결합 잠금 행(오름차순) → 삭제 계획 → 삭제. 묘비 전환은 실제 DB 상태(단계 없음·소유 역할·계획·형태)로만.
--       살아 있는 등록 행이 있는 단계의 직접·대량·연쇄 삭제는 계획이 없어 명시 거절(AIF_UNPLANNED_BINDING_DELETE). 묘비는 차단 키·무효 상태를 남겨 재등록 0(tombstoned 충돌).
-- A4(Mac msg_4994d5a4c638, Master msg_1a6c84bebedd):
--   (1) 동등관계는 버전과 무관한 정규형 하나(공급자 NFC·trim·소문자, 계정·값 NFC·trim) — 인코딩 버전은 바이트 배치만 바꾼다(v2 = AIF2·값→계정→공급자 순).
--       같은 값은 모든 버전 차단 키로 찾혀 재등록 0, 계약상 다른 값(예: 대소문자 다른 값)은 어느 버전에서도 구별.
--   (2) 청구 대상은 정규형 공급자·계정만(검사 제약), 등록은 정규형 아니면 거절 → 매핑 대조·결합 잠금 행·차단 키가 같은 문자열. S1 기존 행은 수정하지 않는다.
--   (3) 설정 행이 공통 경계: 등록 = 결합 잠금 행 뒤 설정 FOR SHARE, 키·설정 변경 = 설정 FOR UPDATE(키 표 가드가 먼저 잡음).
--       키 버전 불변(비밀 변경·삭제 금지, 최대 이하 번호 재사용 금지), 퇴역은 현재가 아니고 등록부가 쓰지 않는 키만(비밀 null, 번호 행 유지).
--   ※ 실제 비밀 키·보관 기간·운영 원장·스키마/데이터 전환은 범위 밖. 등록부 무효화 절차(S5)는 아직 없다(무효 행은 시험이 직접 넣음).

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
     or to_regclass('public.aif_w02_s2_hmac_keys') is not null
     or to_regclass('public.aif_w02_s2_digest_config') is not null
     or to_regclass('public.aif_binding_signals') is not null
     or to_regclass('public.aif_binding_register_conflicts') is not null
     or to_regclass('public.aif_w02_s2_delete_plan') is not null
     or to_regclass('public.aif_w02_s2_objects') is not null
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'aif\_w02\_s2\_%')
     or exists (select 1 from pg_trigger where tgrelid = 'public.aif_job_steps'::regclass and tgname like 'aif\_job\_steps\_s2\_%') then
    raise exception 'AIF_W02_S2_PREREQ_DRIFT: S2 objects already exist' using errcode = 'P0001';
  end if;
end $$;

-- A4 단일 정규형(모든 인코딩 버전이 공통으로 쓰는 동등관계): 공급자 = NFC·앞뒤 공백 제거·소문자 / 계정·값 = NFC·앞뒤 공백 제거(대소문자 보존).
-- 청구 대상·매핑 대조·결합 잠금 행·차단 키가 모두 이 정규형 문자열을 쓴다. 정규형이 아닌 공급자·계정은 대상 기록·등록에서 거절(S1 기존 행은 수정하지 않음).
create function public.aif_w02_s2_canon_provider(p text) returns text
language sql immutable strict set search_path = pg_catalog, pg_temp as $$ select lower(normalize(btrim(p), NFC)) $$;
create function public.aif_w02_s2_canon_account(p text) returns text
language sql immutable strict set search_path = pg_catalog, pg_temp as $$ select normalize(btrim(p), NFC) $$;

-- 단계별 청구 대상(서버가 회원 본인 키 프로필에서 정한 공급자·청구 계정; 합성에서는 시험이 기록). 송신 허가 뒤에는 바꾸거나 지우거나 새로 넣을 수 없다.
create table public.aif_step_billing_targets (
  step_id uuid not null,
  attempt integer not null,
  user_id uuid not null,
  provider text not null check (length(provider) between 1 and 100),
  account text not null check (length(account) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key (step_id, attempt),
  constraint aif_step_billing_targets_step_fk foreign key (step_id, user_id, attempt) references public.aif_job_steps (id, user_id, attempt) on delete cascade,
  constraint aif_step_billing_targets_canonical check (provider = public.aif_w02_s2_canon_provider(provider) and account = public.aif_w02_s2_canon_account(account))
);

-- ★ 시험 전용 HMAC 키(실제 비밀 키 아님). 키 버전마다 한 행. 운영 키 보관 위치·교체 주기는 결정 대기.
-- A4: 키 버전은 불변 — 같은 버전의 비밀 변경·버전 번호 재사용(지금까지의 최대 이하)·삭제 금지. 퇴역은 미사용·비현재 키만, 비밀을 지우고 행은 남긴다(번호 기억).
create table public.aif_w02_s2_hmac_keys (
  key_version smallint primary key check (key_version > 0),
  secret bytea check (length(secret) between 16 and 64),
  created_at timestamptz not null default now(),
  retired_at timestamptz,
  constraint aif_w02_s2_hmac_keys_form check ((retired_at is null) = (secret is not null))
);

-- 현재 인코딩 버전·키 버전(한 행)
create table public.aif_w02_s2_digest_config (
  id boolean primary key default true check (id),
  current_digest_version smallint not null check (current_digest_version in (1, 2)),
  current_key_version smallint not null check (current_key_version > 0)
);
insert into public.aif_w02_s2_digest_config (id, current_digest_version, current_key_version) values (true, 1, 1);

-- 결합 신호 등록부(W00 A17·A18, A안 단일 등록부): 차단 키 = binding_digest(HMAC, 원문 없음) 단일 PK.
-- 살아 있는 행 = 공급자·계정·시도·회원 있음 / 묘비 = 그 칸 모두 null + tombstoned_at. 차단 키·버전·종류·등록 시각·무효 시각은 묘비가 돼도 남는다.
create table public.aif_binding_signals (
  binding_digest text primary key check (binding_digest ~ '^[0-9a-f]{64}$'),
  digest_version smallint not null check (digest_version in (1, 2)),
  key_version smallint not null check (key_version > 0),
  kind text not null check (kind in ('request_key', 'provider_request_id')),
  provider text,
  account text,
  step_id uuid,
  attempt integer,
  user_id uuid,
  registered_at timestamptz not null default now(),
  invalidated_at timestamptz,
  tombstoned_at timestamptz,
  constraint aif_binding_signals_form check (
    (tombstoned_at is null and provider is not null and account is not null and step_id is not null and attempt is not null and user_id is not null)
    or (tombstoned_at is not null and provider is null and account is null and step_id is null and attempt is null and user_id is null))
);
create index aif_binding_signals_step on public.aif_binding_signals (step_id) where step_id is not null;

-- 등록 충돌(A18 2번): 키 = 차단 키·요청 시도, 같은 충돌 재발생은 1건.
create table public.aif_binding_register_conflicts (
  id uuid primary key default gen_random_uuid(),
  conflict_key text not null constraint aif_binding_register_conflicts_key unique,
  reason text not null check (reason in ('other_attempt', 'invalidated', 'tombstoned')),
  provider text not null,
  account text not null,
  kind text not null,
  step_id uuid not null,
  attempt integer not null,
  created_at timestamptz not null default now()
);

-- 삭제 계획: 전용 삭제 함수만 쓴다. 이 트랜잭션이 (공급자, 계정) 결합 잠금 행을 이미 쥐었다는 기록 — 직접·대량·연쇄 삭제는 계획이 없어 거절된다.
create table public.aif_w02_s2_delete_plan (
  txid xid8 not null,
  provider text not null,
  account text not null,
  primary key (txid, provider, account)
);

create table public.aif_w02_s2_objects (
  object_kind text not null check (object_kind in ('function', 'table', 'trigger')),
  object_name text not null,
  fingerprint text not null,
  primary key (object_kind, object_name)
);

alter table public.aif_step_billing_targets enable row level security;
alter table public.aif_w02_s2_hmac_keys enable row level security;
alter table public.aif_w02_s2_digest_config enable row level security;
alter table public.aif_binding_signals enable row level security;
alter table public.aif_binding_register_conflicts enable row level security;
alter table public.aif_w02_s2_delete_plan enable row level security;
alter table public.aif_w02_s2_objects enable row level security;
revoke all on public.aif_step_billing_targets, public.aif_w02_s2_hmac_keys, public.aif_w02_s2_digest_config, public.aif_binding_signals,
  public.aif_binding_register_conflicts, public.aif_w02_s2_delete_plan, public.aif_w02_s2_objects from public, anon, authenticated, service_role;

-- HMAC-SHA256(RFC 2104, 내장 sha256만 사용 — 확장 설치 0)
create function public.aif_w02_s2_hmac_sha256(p_key bytea, p_msg bytea) returns bytea
language plpgsql immutable strict set search_path = pg_catalog, pg_temp as $$
declare k bytea := p_key; ipad bytea; opad bytea; i integer;
begin
  if length(k) > 64 then k := sha256(k); end if;
  k := k || decode(repeat('00', 64 - length(k)), 'hex');
  ipad := k; opad := k;
  for i in 0..63 loop
    ipad := set_byte(ipad, i, get_byte(k, i) # 54);
    opad := set_byte(opad, i, get_byte(k, i) # 92);
  end loop;
  return sha256(opad || sha256(ipad || p_msg));
end $$;

-- 고정 인코딩(A4): 동등관계는 버전과 무관하게 위 정규형 하나(값은 계정과 같은 규칙). 버전은 바이트 배치만 바꾼다.
--   v1 = 'AIFB' ‖ int2 1 ‖ int2 종류 ‖ (int4 바이트 길이 ‖ UTF-8) × 공급자·계정·값
--   v2(시험용 다른 배치) = 'AIF2' ‖ int2 2 ‖ int2 종류 ‖ (int4 길이 ‖ UTF-8) × 값·계정·공급자 — 같은 값이면 버전만 다르고, 다른 값은 어느 버전에서도 다르다.
--   바이트 상한(공급자 100·계정 200·값 200) 밖은 거절.
create function public.aif_w02_s2_encode(p_version smallint, p_kind text, p_provider text, p_account text, p_value text) returns bytea
language plpgsql immutable strict set search_path = pg_catalog, pg_temp as $$
declare v_kind smallint; pv bytea; ac bytea; va bytea;
begin
  v_kind := case p_kind when 'request_key' then 1 when 'provider_request_id' then 2 end;
  if v_kind is null or p_version not in (1, 2) then raise exception 'AIF_ENCODING_INPUT' using errcode = 'P0001'; end if;
  pv := convert_to(public.aif_w02_s2_canon_provider(p_provider), 'UTF8');
  ac := convert_to(public.aif_w02_s2_canon_account(p_account), 'UTF8');
  va := convert_to(public.aif_w02_s2_canon_account(p_value), 'UTF8');
  if length(pv) not between 1 and 100 or length(ac) not between 1 and 200 or length(va) not between 1 and 200 then
    raise exception 'AIF_ENCODING_LENGTH' using errcode = 'P0001';
  end if;
  if p_version = 1 then
    return convert_to('AIFB', 'UTF8') || int2send(p_version) || int2send(v_kind)
      || int4send(length(pv)) || pv || int4send(length(ac)) || ac || int4send(length(va)) || va;
  end if;
  return convert_to('AIF2', 'UTF8') || int2send(p_version) || int2send(v_kind)
    || int4send(length(va)) || va || int4send(length(ac)) || ac || int4send(length(pv)) || pv;
end $$;

-- 차단 키(16진 64자). 그 키 버전이 없거나 퇴역(비밀 없음)이면 null.
create function public.aif_w02_s2_digest(p_version smallint, p_key_version smallint, p_kind text, p_provider text, p_account text, p_value text) returns text
language plpgsql stable set search_path = pg_catalog, pg_temp as $$
declare v_secret bytea;
begin
  select secret into v_secret from public.aif_w02_s2_hmac_keys where key_version = p_key_version and secret is not null;
  if v_secret is null then return null; end if;
  return encode(public.aif_w02_s2_hmac_sha256(v_secret, public.aif_w02_s2_encode(p_version, p_kind, p_provider, p_account, p_value)), 'hex');
end $$;

create function public.aif_w02_s2_row_immutable() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  raise exception 'AIF_IMMUTABLE: %', tg_table_name using errcode = 'P0001';
end $$;
create trigger aif_binding_register_conflicts_immutable before update on public.aif_binding_register_conflicts for each row execute function public.aif_w02_s2_row_immutable();

-- A4 공통 경계: 키·설정 변경은 설정 행 FOR UPDATE, 등록은 결합 잠금 행 뒤 설정 행 FOR SHARE → 등록 중 키·설정 변경 0, 변경 중 등록 대기.
-- 키 표 가드(어떤 경로의 쓰기든 먼저 설정 행을 잠근다): 삭제 금지 / 새 키는 지금까지의 최대 버전보다 커야 함(재사용 금지) /
-- 수정은 퇴역 전환 한 가지(비밀 null·retired_at 설정·버전·생성 시각 불변)만, 그리고 현재 키가 아니고 등록부 행이 하나도 쓰지 않을 때만.
create function public.aif_w02_s2_key_guard() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
declare cfg public.aif_w02_s2_digest_config;
begin
  select * into cfg from public.aif_w02_s2_digest_config for update;
  if tg_op = 'DELETE' then raise exception 'AIF_KEY_IMMUTABLE' using errcode = 'P0001'; end if;
  if tg_op = 'INSERT' then
    if new.secret is null or new.retired_at is not null then raise exception 'AIF_KEY_IMMUTABLE' using errcode = 'P0001'; end if;
    if exists (select 1 from public.aif_w02_s2_hmac_keys where key_version >= new.key_version) then
      raise exception 'AIF_KEY_VERSION_REUSE' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if not (old.retired_at is null and new.retired_at is not null and new.secret is null
          and new.key_version = old.key_version and new.created_at = old.created_at) then
    raise exception 'AIF_KEY_IMMUTABLE' using errcode = 'P0001';
  end if;
  if cfg.current_key_version = old.key_version or exists (select 1 from public.aif_binding_signals where key_version = old.key_version) then
    raise exception 'AIF_KEY_IN_USE' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger aif_w02_s2_hmac_keys_guard before insert or update or delete on public.aif_w02_s2_hmac_keys for each row execute function public.aif_w02_s2_key_guard();

-- 설정 가드: 행 추가·삭제 금지, 현재 키는 퇴역하지 않은 있는 키여야 함(바꾸는 UPDATE 자체가 설정 행 잠금).
create function public.aif_w02_s2_config_guard() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if tg_op <> 'UPDATE' then raise exception 'AIF_IMMUTABLE: aif_w02_s2_digest_config' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.aif_w02_s2_hmac_keys where key_version = new.current_key_version and secret is not null) then
    raise exception 'AIF_KEY_NOT_ACTIVE' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger aif_w02_s2_digest_config_guard before insert or update or delete on public.aif_w02_s2_digest_config for each row execute function public.aif_w02_s2_config_guard();

-- 등록부 UPDATE: 묘비 전환 한 가지만 — 실제 DB 상태로 판단(세션 설정값 사용 0).
--   (가) OLD 살아 있음 (나) OLD.step_id 단계가 이 트랜잭션에서 이미 없음 (다) NEW 묘비 형태·차단 키·버전·종류·등록/무효 시각 불변
--   (라) 실행 역할 = 등록부 소유 역할 (마) 이 트랜잭션의 삭제 계획에 OLD (공급자, 계정)이 있음(= 결합 잠금 행을 이미 쥠)
create function public.aif_w02_s2_signal_update_guard() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if old.tombstoned_at is null and old.step_id is not null
     and not exists (select 1 from public.aif_job_steps where id = old.step_id)
     and new.tombstoned_at is not null and new.provider is null and new.account is null and new.step_id is null and new.attempt is null and new.user_id is null
     and new.binding_digest = old.binding_digest and new.digest_version = old.digest_version and new.key_version = old.key_version
     and new.kind = old.kind and new.registered_at = old.registered_at and new.invalidated_at is not distinct from old.invalidated_at
     and current_user = (select pg_get_userbyid(relowner) from pg_class where oid = 'public.aif_binding_signals'::regclass)
     and exists (select 1 from public.aif_w02_s2_delete_plan where txid = pg_current_xact_id() and provider = old.provider and account = old.account) then
    return new;
  end if;
  raise exception 'AIF_IMMUTABLE: aif_binding_signals' using errcode = 'P0001';
end $$;
create trigger aif_binding_signals_update_guard before update on public.aif_binding_signals for each row execute function public.aif_w02_s2_signal_update_guard();
create trigger aif_binding_signals_no_delete before delete on public.aif_binding_signals for each row execute function public.aif_w02_s2_row_immutable();

-- 청구 대상 보호(A2 그대로): 수정 금지 / 넣기·지우기는 단계 행 FOR UPDATE(송신 허가와 같은 잠금) 뒤 최신 의도가 허가 전일 때만.
create function public.aif_w02_s2_guard_billing_target() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
declare v_intent timestamptz; v_found boolean;
begin
  if tg_op = 'UPDATE' then raise exception 'AIF_IMMUTABLE: aif_step_billing_targets' using errcode = 'P0001'; end if;
  if tg_op = 'INSERT' then
    if new.provider is distinct from public.aif_w02_s2_canon_provider(new.provider) or new.account is distinct from public.aif_w02_s2_canon_account(new.account) then
      raise exception 'AIF_BILLING_TARGET_NONCANONICAL' using errcode = 'P0001';
    end if;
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

-- 단계 정체성 고정(A2 그대로)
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

-- 등록(A18 2번, 결합 잠금 행 아래). 반환: registered / idempotent / other_attempt / invalidated / tombstoned.
-- 매핑이 이 회원이 아니거나, 현재 키·등록부가 쓰는 옛 키 버전 중 하나라도 없으면 AIF02(호출부가 되돌려 등록·충돌·새 잠금 행 0).
-- 같은 신호는 모든 인코딩 버전(1·2) × 모든 키 버전의 차단 키로 찾아 이미 있으면 새 행을 만들지 않는다(구/신 버전 재등록 차단).
create function public.aif_w02_s2_register(p_provider text, p_account text, p_kind text, p_value text, p_step uuid, p_attempt integer, p_user uuid) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare cfg public.aif_w02_s2_digest_config; r public.aif_binding_signals; d text; v_dv smallint; v_kv smallint; v_reason text;
begin
  -- A4: 정규형이 아닌 공급자·계정은 잠금 행·매핑·차단 키 어디에도 쓰지 않고 거절(모든 경로가 같은 정규형 문자열)
  if p_provider is distinct from public.aif_w02_s2_canon_provider(p_provider) or p_account is distinct from public.aif_w02_s2_canon_account(p_account) then
    raise exception using errcode = 'AIF02', message = 'BINDING_NONCANONICAL';
  end if;
  insert into public.aif_billing_bind_locks (provider, account) values (p_provider, p_account) on conflict (provider, account) do nothing;
  perform 1 from public.aif_billing_bind_locks where provider = p_provider and account = p_account for update;
  if not exists (select 1 from public.aif_billing_accounts where provider = p_provider and account = p_account and user_id = p_user) then
    raise exception using errcode = 'AIF02', message = 'BINDING_ACCOUNT_NOT_MAPPED';
  end if;
  -- A4: 공통 경계 — 설정 행 FOR SHARE를 쥔 동안 키·설정은 바뀌지 않는다(키 가드가 설정 행 FOR UPDATE를 먼저 잡음)
  select * into cfg from public.aif_w02_s2_digest_config for share;
  if not exists (select 1 from public.aif_w02_s2_hmac_keys where key_version = cfg.current_key_version and secret is not null)
     or exists (select 1 from (select distinct key_version from public.aif_binding_signals) u
                where not exists (select 1 from public.aif_w02_s2_hmac_keys k where k.key_version = u.key_version and k.secret is not null)) then
    raise exception using errcode = 'AIF02', message = 'BINDING_KEY_MISSING';
  end if;
  for v_dv in select unnest(array[1, 2]::smallint[]) loop
    for v_kv in select key_version from public.aif_w02_s2_hmac_keys where secret is not null order by key_version loop
      d := public.aif_w02_s2_digest(v_dv, v_kv, p_kind, p_provider, p_account, p_value);
      select * into r from public.aif_binding_signals where binding_digest = d;
      exit when r.binding_digest is not null;
    end loop;
    exit when r.binding_digest is not null;
  end loop;
  if r.binding_digest is null then
    insert into public.aif_binding_signals (binding_digest, digest_version, key_version, kind, provider, account, step_id, attempt, user_id)
      values (public.aif_w02_s2_digest(cfg.current_digest_version, cfg.current_key_version, p_kind, p_provider, p_account, p_value),
        cfg.current_digest_version, cfg.current_key_version, p_kind, p_provider, p_account, p_step, p_attempt, p_user);
    return 'registered';
  end if;
  v_reason := case when r.tombstoned_at is not null then 'tombstoned' when r.invalidated_at is not null then 'invalidated'
    when r.step_id <> p_step or r.attempt <> p_attempt then 'other_attempt' end;
  if v_reason is null then return 'idempotent'; end if;
  insert into public.aif_binding_register_conflicts (conflict_key, reason, provider, account, kind, step_id, attempt)
    values (md5(jsonb_build_array(r.binding_digest, p_step, p_attempt)::text), v_reason, p_provider, p_account, p_kind, p_step, p_attempt)
    on conflict (conflict_key) do nothing;
  return v_reason;
end $$;

-- 송신 허가와 같은 트랜잭션의 명시 등록(submit_intent_at null → 값). 청구 대상이 없으면 0. AIF02면 이 블록을 되돌려 0(허가 결과 그대로).
create function public.aif_w02_s2_register_request_key() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare t public.aif_step_billing_targets;
begin
  select * into t from public.aif_step_billing_targets where step_id = new.id and attempt = new.attempt and user_id = new.user_id;
  if t.step_id is null then return new; end if;
  begin
    perform public.aif_w02_s2_register(t.provider, t.account, 'request_key', new.request_key, new.id, new.attempt, new.user_id);
  exception when sqlstate 'AIF02' then
    null;
  end;
  return new;
end $$;
create trigger aif_job_steps_s2_register after update of submit_intent_at on public.aif_job_steps
  for each row when (old.submit_intent_at is null and new.submit_intent_at is not null)
  execute function public.aif_w02_s2_register_request_key();

-- 단계 삭제 경계: 살아 있는 등록부 행이 있는 단계는 삭제 계획(전용 삭제 함수가 결합 잠금 행을 쥔 뒤 기록)이 있을 때만 지운다.
-- 직접 DELETE·대량 DELETE·작업 삭제 연쇄 모두 계획이 없으면 명시 거절(격리에서 안전 입증 전 경로 차단).
create function public.aif_w02_s2_step_delete_guard() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if exists (select 1 from public.aif_binding_signals b where b.step_id = old.id and b.tombstoned_at is null
             and not exists (select 1 from public.aif_w02_s2_delete_plan p where p.txid = pg_current_xact_id() and p.provider = b.provider and p.account = b.account)) then
    raise exception 'AIF_UNPLANNED_BINDING_DELETE' using errcode = 'P0001';
  end if;
  return old;
end $$;
create trigger aif_job_steps_s2_delete_guard before delete on public.aif_job_steps for each row execute function public.aif_w02_s2_step_delete_guard();

-- 단계가 지워진 뒤 같은 트랜잭션에서 그 시도의 등록부 행을 묘비로(식별 칸 null, 차단 키·무효 상태 유지). 새 잠금은 잡지 않는다.
create function public.aif_w02_s2_step_tombstone() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  update public.aif_binding_signals set provider = null, account = null, step_id = null, attempt = null, user_id = null, tombstoned_at = clock_timestamp()
    where step_id = old.id and tombstoned_at is null;
  return old;
end $$;
create trigger aif_job_steps_s2_tombstone after delete on public.aif_job_steps for each row execute function public.aif_w02_s2_step_tombstone();

-- 전용 삭제 함수(소유 역할만): 작업 id 오름차순 FOR UPDATE → 단계 id 오름차순 FOR UPDATE → 영향 (공급자, 계정) 오름차순 결합 잠금 행 FOR UPDATE
-- → 삭제 계획 기록 → 작업 삭제(연쇄) → 계획 지움. 결합 잠금 행을 잡은 뒤에는 새 작업·단계 잠금 0.
create function public.aif_w02_s2_delete_jobs(p_jobs uuid[]) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare a record; v_jobs integer; v_tomb integer;
begin
  perform 1 from public.aif_jobs where id = any(p_jobs) order by id for update;
  perform 1 from public.aif_job_steps where job_id = any(p_jobs) order by id for update;
  for a in select distinct b.provider, b.account from public.aif_binding_signals b join public.aif_job_steps s on s.id = b.step_id
           where s.job_id = any(p_jobs) and b.tombstoned_at is null order by 1, 2 loop
    insert into public.aif_billing_bind_locks (provider, account) values (a.provider, a.account) on conflict (provider, account) do nothing;
    perform 1 from public.aif_billing_bind_locks where provider = a.provider and account = a.account for update;
    insert into public.aif_w02_s2_delete_plan (txid, provider, account) values (pg_current_xact_id(), a.provider, a.account);
  end loop;
  select count(*) into v_tomb from public.aif_binding_signals b join public.aif_job_steps s on s.id = b.step_id where s.job_id = any(p_jobs) and b.tombstoned_at is null;
  delete from public.aif_jobs where id = any(p_jobs);
  get diagnostics v_jobs = row_count;
  delete from public.aif_w02_s2_delete_plan where txid = pg_current_xact_id();
  return jsonb_build_object('jobs', v_jobs, 'tombstoned', v_tomb);
end $$;

revoke all on function public.aif_w02_s2_hmac_sha256(bytea, bytea), public.aif_w02_s2_encode(smallint, text, text, text, text),
  public.aif_w02_s2_digest(smallint, smallint, text, text, text, text), public.aif_w02_s2_row_immutable(), public.aif_w02_s2_signal_update_guard(),
  public.aif_w02_s2_guard_billing_target(), public.aif_w02_s2_guard_step_identity(), public.aif_w02_s2_register(text, text, text, text, uuid, integer, uuid),
  public.aif_w02_s2_register_request_key(), public.aif_w02_s2_step_delete_guard(), public.aif_w02_s2_step_tombstone(), public.aif_w02_s2_delete_jobs(uuid[]),
  public.aif_w02_s2_canon_provider(text), public.aif_w02_s2_canon_account(text), public.aif_w02_s2_key_guard(), public.aif_w02_s2_config_guard()
  from public, anon, authenticated, service_role;

-- 적용 직후 기록: S2 객체 27개(함수 16·표 7·aif_job_steps 트리거 4) 지문 — 원복이 같은 질의로 다시 계산해 양방향 대조한다
insert into public.aif_w02_s2_objects (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('aif_w02_s2_hmac_sha256', 'aif_w02_s2_encode', 'aif_w02_s2_digest', 'aif_w02_s2_row_immutable', 'aif_w02_s2_signal_update_guard', 'aif_w02_s2_guard_billing_target', 'aif_w02_s2_guard_step_identity', 'aif_w02_s2_register', 'aif_w02_s2_register_request_key', 'aif_w02_s2_step_delete_guard', 'aif_w02_s2_step_tombstone', 'aif_w02_s2_delete_jobs', 'aif_w02_s2_canon_provider', 'aif_w02_s2_canon_account', 'aif_w02_s2_key_guard', 'aif_w02_s2_config_guard')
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
  and c.relname in ('aif_step_billing_targets', 'aif_w02_s2_hmac_keys', 'aif_w02_s2_digest_config', 'aif_binding_signals', 'aif_binding_register_conflicts', 'aif_w02_s2_delete_plan', 'aif_w02_s2_objects')
union all
select 'trigger', tg.tgname::text, md5(tg.tgenabled::text || '|' || pg_get_triggerdef(tg.oid))
  from pg_trigger tg where tg.tgrelid = 'public.aif_job_steps'::regclass and tg.tgname in ('aif_job_steps_s2_identity', 'aif_job_steps_s2_register', 'aif_job_steps_s2_delete_guard', 'aif_job_steps_s2_tombstone');
