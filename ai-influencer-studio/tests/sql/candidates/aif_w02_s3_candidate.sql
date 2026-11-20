-- W02-W00 S3 후보(미적용): 허가됐고 동결된 청구 대상이 있는데 등록부에 없는 기존 시도의 재실행 안전 백필 (합성 격리)
-- (2026-11-21, CC-SNS-01, Master msg_316f1089309f·계약 msg_8d1977a02a89·초안 msg_7d6f6b5b243b, 계약 W00_BASELINE §26-4 「라」 A15·A17·A18,
--  U1~U5a·S1 A2 ed39747ef·S2 A4 742080bf8·W01 위에 얹음. U5b-1은 다른 경로).
-- ★ 후보다. supabase/migrations/ 밖, 격리 시험 DB에서만 실행. 최상위 BEGIN/COMMIT 없음. 덮어쓰기 0 — 함수 2개와 객체 기록 표만 더한다.
-- ★ 범위(S3): 백필 함수 aif_w02_s3_backfill_attempt(시도 하나 = 한 트랜잭션, 소유 역할만)가 S2 등록 경계를 그대로 다시 실행한다.
--   대상 없음·의도 없음·시도 없음은 건너뜀(추정·생성 0). 등록 경계의 거절(키 누락·매핑 불일치·비정규)은 0쓰기.
--   누락 조회 aif_w02_s3_find_unregistered(쓰기 0)는 격리에서 등록 누락을 찾는 용도일 뿐 운영 전환 준비 완료를 뜻하지 않는다.
-- ★ 범위 밖: 송신 허가 상태·비용·S1 청구 판정 변경, 해석 전환(S4)·공급자 접수 ID(S5)·보관 정책·실제 키·공유 DB·운영.
-- 잠금: 회원(share) → 작업(share) → 단계(share) → 결합 잠금 행(update) → 설정 행(share) — 송신 허가·청구 대조·삭제와 같은 순서.
-- A2(Mac msg_65443c05b2ce, Master msg_b0cba7cb1b7b): 회원 정책 행을 잡지 못하면 S2 진입 전 skipped_member_state_missing(0쓰기).
--   호출자 계약 — 백필 호출 하나 = 바깥 트랜잭션 하나(함수는 바깥 COMMIT을 제어하지 못함). 격리 시험은 호출마다 자동 커밋, 묶음 실행기는 범위 밖.

do $$
begin
  -- S1 적용 상태 그대로: 기록 9행 = 지금 지문(양방향) = 고정판 지문(양방향)
  if to_regclass('public.aif_w02_s1_objects') is null or (select count(*) from public.aif_w02_s1_objects) <> 9 then
    raise exception 'AIF_W02_S3_PREREQ_MISSING: S1' using errcode = 'P0001';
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
    raise exception 'AIF_W02_S3_PREREQ_DRIFT: S1' using errcode = 'P0001';
  end if;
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
    raise exception 'AIF_W02_S3_PREREQ_DRIFT: S1 fixed definition' using errcode = 'P0001';
  end if;
  -- S2 적용 상태 그대로: 기록 27행 = 지금 지문(양방향) = 고정판 지문(양방향)
  if to_regclass('public.aif_w02_s2_objects') is null or (select count(*) from public.aif_w02_s2_objects) <> 27 then
    raise exception 'AIF_W02_S3_PREREQ_MISSING: S2' using errcode = 'P0001';
  end if;
  create temporary table qa_s2_now (object_kind text, object_name text, fingerprint text) on commit drop;
  insert into qa_s2_now (object_kind, object_name, fingerprint)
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
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_s2_objects except select * from qa_s2_now)
     or exists (select * from qa_s2_now except select object_kind, object_name, fingerprint from public.aif_w02_s2_objects) then
    raise exception 'AIF_W02_S3_PREREQ_DRIFT: S2' using errcode = 'P0001';
  end if;
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_s2_objects except select * from (values ('function', 'aif_w02_s2_canon_account', '18b7785020710c47348ccceede459462|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_canon_provider', 'b3512c71b520baace307d28eac945f03|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_config_guard', '853df7ac3551809b0b3e86259187485f|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_delete_jobs', '44b0683f8c11e9546f2fbe374a609d8c|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_digest', '0acc00fbce0f5b8a4026a184e97d2432|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_encode', '3ff429951cba020c499f8214fa8b0e65|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_guard_billing_target', 'fa1f2066c2a6d33c77134325ce4a4cc3|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_guard_step_identity', '64bdf92b681cd40c248a94520f19a107|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_hmac_sha256', '1e7b5e29fe62edae1115ad2e054ae4fd|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_key_guard', 'd2901fe3ba9d817b92ffc6b206c1eb9b|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_register', '44abc6158393ee7f7c152255d42e6307|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_register_request_key', 'c8e88c8bb1276b1a606fd9549790d633|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_row_immutable', '141254dd624f18a22e2b7d94f56c43cb|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_signal_update_guard', 'b17037553dfb5bc5243ccc0634058927|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_step_delete_guard', 'dc271c0d6e64ad248d1c772ea4efa3e6|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_step_tombstone', '77f4861f85f3469842e538689d35c7a3|postgres|{postgres=X/postgres}'),
      ('table', 'aif_binding_register_conflicts', 'fe96851c71260f7e76c51022e91d9248'),
      ('table', 'aif_binding_signals', '77e57d0a5cab1185c79839e45e1e23de'),
      ('table', 'aif_step_billing_targets', 'a40c399fe8c9c9c6b4d4011bafb1ebfa'),
      ('table', 'aif_w02_s2_delete_plan', '229444db8980578844a8d238b9eed79d'),
      ('table', 'aif_w02_s2_digest_config', 'b874aea495225c2deb8fb929346a9b27'),
      ('table', 'aif_w02_s2_hmac_keys', '176dee4bc62ceb1732958cb188f04dfe'),
      ('table', 'aif_w02_s2_objects', '104a9560e7fc286b00e65ec41f86e493'),
      ('trigger', 'aif_job_steps_s2_delete_guard', 'b1ad84384a792e45b7c9c34d4fd7923a'),
      ('trigger', 'aif_job_steps_s2_identity', '6bc7d49a14a2b4f7a12acb0f584de899'),
      ('trigger', 'aif_job_steps_s2_register', 'a29f5974073ad2b1c87b9137fb5d3ab4'),
      ('trigger', 'aif_job_steps_s2_tombstone', '6302ca82b830adf55e990c839ffc70ee')) v(k, n, f))
     or exists (select * from (values ('function', 'aif_w02_s2_canon_account', '18b7785020710c47348ccceede459462|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_canon_provider', 'b3512c71b520baace307d28eac945f03|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_config_guard', '853df7ac3551809b0b3e86259187485f|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_delete_jobs', '44b0683f8c11e9546f2fbe374a609d8c|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_digest', '0acc00fbce0f5b8a4026a184e97d2432|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_encode', '3ff429951cba020c499f8214fa8b0e65|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_guard_billing_target', 'fa1f2066c2a6d33c77134325ce4a4cc3|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_guard_step_identity', '64bdf92b681cd40c248a94520f19a107|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_hmac_sha256', '1e7b5e29fe62edae1115ad2e054ae4fd|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_key_guard', 'd2901fe3ba9d817b92ffc6b206c1eb9b|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_register', '44abc6158393ee7f7c152255d42e6307|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_register_request_key', 'c8e88c8bb1276b1a606fd9549790d633|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_row_immutable', '141254dd624f18a22e2b7d94f56c43cb|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_signal_update_guard', 'b17037553dfb5bc5243ccc0634058927|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_step_delete_guard', 'dc271c0d6e64ad248d1c772ea4efa3e6|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s2_step_tombstone', '77f4861f85f3469842e538689d35c7a3|postgres|{postgres=X/postgres}'),
      ('table', 'aif_binding_register_conflicts', 'fe96851c71260f7e76c51022e91d9248'),
      ('table', 'aif_binding_signals', '77e57d0a5cab1185c79839e45e1e23de'),
      ('table', 'aif_step_billing_targets', 'a40c399fe8c9c9c6b4d4011bafb1ebfa'),
      ('table', 'aif_w02_s2_delete_plan', '229444db8980578844a8d238b9eed79d'),
      ('table', 'aif_w02_s2_digest_config', 'b874aea495225c2deb8fb929346a9b27'),
      ('table', 'aif_w02_s2_hmac_keys', '176dee4bc62ceb1732958cb188f04dfe'),
      ('table', 'aif_w02_s2_objects', '104a9560e7fc286b00e65ec41f86e493'),
      ('trigger', 'aif_job_steps_s2_delete_guard', 'b1ad84384a792e45b7c9c34d4fd7923a'),
      ('trigger', 'aif_job_steps_s2_identity', '6bc7d49a14a2b4f7a12acb0f584de899'),
      ('trigger', 'aif_job_steps_s2_register', 'a29f5974073ad2b1c87b9137fb5d3ab4'),
      ('trigger', 'aif_job_steps_s2_tombstone', '6302ca82b830adf55e990c839ffc70ee')) v(k, n, f) except select object_kind, object_name, fingerprint from public.aif_w02_s2_objects) then
    raise exception 'AIF_W02_S3_PREREQ_DRIFT: S2 fixed definition' using errcode = 'P0001';
  end if;
  -- S3 객체가 아직 없을 것
  if to_regclass('public.aif_w02_s3_objects') is not null
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'aif\_w02\_s3\_%') then
    raise exception 'AIF_W02_S3_PREREQ_DRIFT: S3 objects already exist' using errcode = 'P0001';
  end if;
end $$;

create table public.aif_w02_s3_objects (
  object_kind text not null check (object_kind in ('function', 'table')),
  object_name text not null,
  fingerprint text not null,
  primary key (object_kind, object_name)
);
alter table public.aif_w02_s3_objects enable row level security;
revoke all on public.aif_w02_s3_objects from public, anon, authenticated, service_role;

-- 백필(시도 하나 = 호출 하나 = 한 트랜잭션, 소유 역할만). 이미 송신 허가됐고 동결된 청구 대상이 있는 시도만 S2 등록 경계(aif_w02_s2_register)로 등록한다.
-- 잠금: 회원(share) → 작업(share) → 단계(share) → [등록 함수 안] 결합 잠금 행(update) → 설정 행(share). 잠근 뒤 최신 의도·대상을 다시 읽는다.
-- 반환: registered / idempotent / other_attempt / invalidated / tombstoned(등록 결과 그대로)
--       skipped_missing(시도 없음) / skipped_not_authorized(의도 없음) / skipped_no_target(대상 없음 — 추정·생성 0)
--       key_missing / unmapped / noncanonical(등록 경계가 AIF02로 거절 — 하위 블록을 되돌려 잠금 행·등록·충돌 0)
-- 송신 허가 상태·비용·S1 청구 판정은 바꾸지 않는다.
-- A2: 회원 실행 정책 행을 FOR SHARE로 잡지 못하면(행 없음) S2 등록 경계에 들어가기 전에 skipped_member_state_missing으로 끝낸다(잠금 행·등록·충돌 0).
-- ★ 호출자 계약: 백필 호출 하나를 바깥 트랜잭션 하나로 실행하고 바로 커밋한다. 이 함수는 바깥 COMMIT을 제어하지 못하므로,
--   한 트랜잭션에 여러 호출을 묶으면 잠금이 커밋까지 쌓인다(격리 시험은 호출마다 자동 커밋 문장 하나, 운영 실행기는 별도 설계·승인 대상).
create function public.aif_w02_s3_backfill_attempt(p_step uuid, p_attempt integer) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_job uuid; v_user uuid; j public.aif_jobs; s public.aif_job_steps; t public.aif_step_billing_targets; v text;
begin
  if p_step is null or p_attempt is null then return 'invalid_input'; end if;
  select job_id, user_id into v_job, v_user from public.aif_job_steps where id = p_step and attempt = p_attempt;
  if v_job is null then return 'skipped_missing'; end if;
  perform 1 from public.aif_member_exec_state where user_id = v_user for share;
  if not found then return 'skipped_member_state_missing'; end if;
  select * into j from public.aif_jobs where id = v_job for share;
  select * into s from public.aif_job_steps where id = p_step and attempt = p_attempt for share;
  if j.id is null or s.id is null or s.job_id <> j.id or s.user_id <> v_user then return 'skipped_missing'; end if;
  if s.submit_intent_at is null then return 'skipped_not_authorized'; end if;
  select * into t from public.aif_step_billing_targets where step_id = s.id and attempt = s.attempt and user_id = s.user_id;
  if t.step_id is null then return 'skipped_no_target'; end if;
  begin
    v := public.aif_w02_s2_register(t.provider, t.account, 'request_key', s.request_key, s.id, s.attempt, s.user_id);
  exception when sqlstate 'AIF02' then
    return case sqlerrm when 'BINDING_KEY_MISSING' then 'key_missing' when 'BINDING_ACCOUNT_NOT_MAPPED' then 'unmapped'
      when 'BINDING_NONCANONICAL' then 'noncanonical' else 'refused' end;
  end;
  return v;
end $$;

-- 등록 누락 발견(격리 조회 전용, 소유 역할만): 송신 허가됨 ∧ 청구 대상 있음 ∧ 그 시도의 살아 있는 등록 행 없음 ∧ 그 시도의 등록 충돌 없음.
-- 결합 잠금 행 순서(공급자·계정 오름차순, 그 안에서 단계 id)로 돌려줘 호출부가 같은 순서로 백필하게 한다. 쓰기 0.
create function public.aif_w02_s3_find_unregistered() returns table (step_id uuid, attempt integer, provider text, account text)
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select s.id, s.attempt, t.provider, t.account
    from public.aif_job_steps s
    join public.aif_step_billing_targets t on t.step_id = s.id and t.attempt = s.attempt and t.user_id = s.user_id
   where s.submit_intent_at is not null
     and not exists (select 1 from public.aif_binding_signals b where b.step_id = s.id and b.attempt = s.attempt and b.tombstoned_at is null)
     and not exists (select 1 from public.aif_binding_register_conflicts c where c.step_id = s.id and c.attempt = s.attempt)
   order by t.provider, t.account, s.id
$$;

revoke all on function public.aif_w02_s3_backfill_attempt(uuid, integer), public.aif_w02_s3_find_unregistered() from public, anon, authenticated, service_role;

-- 적용 직후 기록: S3 객체 3개(함수 2·표 1) 지문 — 원복이 같은 질의로 다시 계산해 양방향 대조한다
insert into public.aif_w02_s3_objects (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('aif_w02_s3_backfill_attempt', 'aif_w02_s3_find_unregistered')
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
  and c.relname in ('aif_w02_s3_objects');
