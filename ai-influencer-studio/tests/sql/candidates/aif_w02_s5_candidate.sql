-- W02-W00 S5 후보(미적용): 신뢰 근거로 접수 ID를 정확한 시도에 등록·무효화 + 조회 후보 분리 + 늦은 권한 근거 (합성 격리)
-- (2026-11-21, CC-SNS-01, Master msg_07c25e12ee5e·설계 msg_6998b5b4b34a, 계약 W00_BASELINE §26-4 「라」 A17~A19·§26-5 결합 확인 A7·I15·I18·I21,
--  U1~U5a·S1 A2 ed39747ef·S2 A4 742080bf8·S3 A2 55bc4e963·S4 A2 df25b5092(시험 ee7a7be60)·W01 위에 얹음).
-- ★ 후보다. supabase/migrations/ 밖, 새 격리 시험 DB에서만 실행. 최상위 BEGIN/COMMIT 없음.
-- ★ 덮어쓰기 1개(A안): S2 등록부 UPDATE 가드에 한 방향 무효화 전환만 추가(기존 묘비 전환·ACL 보존, 적용 전 고정 md5 확인·백업, 원복이 복원·확인).
-- ★ 신뢰 근거 = 소유 역할(서버 대역)이 넣는 fixture 근거만(정확 시도·회원·고정 요청 키 상관관계·청구 대상 계정 대조, 유효기간, 한 번 소비).
--   조회 후보는 근거로 쓰지 않고(등록부 밖·시도 안에서만 유일) 등록 성공 때 같은 시도의 같은 값만 승격 표시.
--   늦은 권한 근거는 새로 등록된 경우에만, 같은 공급자·같은 청구 계정·같은 종류·같은 정규화 값의 처리된 원장마다 1건 — 원장·비용·재개 0.
-- ★ P2 보완(Mac msg_92ef0f61ff1f·Master msg_fb39dd556da7): 두 출처 모두 송신 허가 뒤 근거만(§26-5 A7), 결합·설정 최종 잠금 뒤 유효기간 재확인(C9l),
--   값 비교·늦은 근거 키·후보 승격은 S2 공통 정규형 aif_w02_s2_canon_account. 청구 쪽 C9k 동시성(P2-3)은 이 후보 범위 밖(설계 보류).
-- ★ 무효화는 결합 잠금 행·설정 행 아래 같은 트랜잭션 계획으로만, 한 방향(되돌리기·삭제 0). 묘비 행은 바꾸지 않는다.
-- ★ 범위 밖: 실제 발행자(공급자 어댑터·회원 키, W03), 외부 공급자 호출, 실제 키, 근거 원문 보관 기간, 운영·공유 DB·비용.
-- 잠금: 회원 share → 작업 share → 단계 share → 근거 행 → 결합 잠금 행 → 설정 share → 등록부 → 늦은 근거 → 후보 → 근거 소비. 무효화: 결합 잠금 행 → 설정 share → 등록부.

do $$
begin
  -- S1: 기록 9행 = 고정판(양방향) · 지금 지문 = 기록(양방향, aif_w02_reconcile_invoice_line 제외)
  if to_regclass('public.aif_w02_s1_objects') is null or (select count(*) from public.aif_w02_s1_objects) <> 9 then
    raise exception 'AIF_W02_S5_PREREQ_MISSING: S1' using errcode = 'P0001';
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
    raise exception 'AIF_W02_S5_PREREQ_DRIFT: S1 fixed definition' using errcode = 'P0001';
  end if;
  create temporary table qa_s1_now (object_kind text, object_name text, fingerprint text) on commit drop;
  insert into qa_s1_now (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('aif_w02_s1_row_immutable', 'aif_w02_resolve_invoice_signals')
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
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_s1_objects where object_name <> 'aif_w02_reconcile_invoice_line' except select * from qa_s1_now)
     or exists (select * from qa_s1_now except select object_kind, object_name, fingerprint from public.aif_w02_s1_objects) then
    raise exception 'AIF_W02_S5_PREREQ_DRIFT: S1' using errcode = 'P0001';
  end if;
  -- S2: 기록 27행 = 고정판(양방향) · 지금 지문 = 기록(양방향)
  if to_regclass('public.aif_w02_s2_objects') is null or (select count(*) from public.aif_w02_s2_objects) <> 27 then
    raise exception 'AIF_W02_S5_PREREQ_MISSING: S2' using errcode = 'P0001';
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
    raise exception 'AIF_W02_S5_PREREQ_DRIFT: S2 fixed definition' using errcode = 'P0001';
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
    raise exception 'AIF_W02_S5_PREREQ_DRIFT: S2' using errcode = 'P0001';
  end if;
  -- S3: 기록 3행 = 고정판(양방향) · 지금 지문 = 기록(양방향)
  if to_regclass('public.aif_w02_s3_objects') is null or (select count(*) from public.aif_w02_s3_objects) <> 3 then
    raise exception 'AIF_W02_S5_PREREQ_MISSING: S3' using errcode = 'P0001';
  end if;
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_s3_objects except select * from (values ('function', 'aif_w02_s3_backfill_attempt', '7e6bc9244c25f0a01d7c9b30068e97d5|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s3_find_unregistered', '11362ff9ad601391e369bf171ffc8e97|postgres|{postgres=X/postgres}'),
      ('table', 'aif_w02_s3_objects', 'b54e8a7c67fbcdb5ccf185b3252efe6a')) v(k, n, f))
     or exists (select * from (values ('function', 'aif_w02_s3_backfill_attempt', '7e6bc9244c25f0a01d7c9b30068e97d5|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s3_find_unregistered', '11362ff9ad601391e369bf171ffc8e97|postgres|{postgres=X/postgres}'),
      ('table', 'aif_w02_s3_objects', 'b54e8a7c67fbcdb5ccf185b3252efe6a')) v(k, n, f) except select object_kind, object_name, fingerprint from public.aif_w02_s3_objects) then
    raise exception 'AIF_W02_S5_PREREQ_DRIFT: S3 fixed definition' using errcode = 'P0001';
  end if;
  create temporary table qa_s3_now (object_kind text, object_name text, fingerprint text) on commit drop;
  insert into qa_s3_now (object_kind, object_name, fingerprint)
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
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_s3_objects except select * from qa_s3_now)
     or exists (select * from qa_s3_now except select object_kind, object_name, fingerprint from public.aif_w02_s3_objects) then
    raise exception 'AIF_W02_S5_PREREQ_DRIFT: S3' using errcode = 'P0001';
  end if;
  -- S4: 기록 7행 = 고정판(양방향) · 지금 지문 = 기록(양방향)
  if to_regclass('public.aif_w02_s4_objects') is null or (select count(*) from public.aif_w02_s4_objects) <> 7 then
    raise exception 'AIF_W02_S5_PREREQ_MISSING: S4' using errcode = 'P0001';
  end if;
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_s4_objects except select * from (values ('function', 'aif_w02_reconcile_invoice_line', '94fb0e1220ee6d77f444b0654a69e7b5|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s4_keys_ready', 'd3385c0397334677039bc9e01ea2fc01|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s4_reconcile_invoice_line', '233db2513d9f526f06f0b52625d31bcd|postgres|{postgres=X/postgres,service_role=X/postgres}'),
      ('function', 'aif_w02_s4_resolve', '328291220f2e888634b6bd64f1d97b54|postgres|{postgres=X/postgres}'),
      ('table', 'aif_w02_s4_line_notes', '066cd0dfb8896be3dfc84691212457a9'),
      ('table', 'aif_w02_s4_objects', '6b48885a1367b195565d874597737e6d'),
      ('table', 'aif_w02_s4_s1_grant_backup', '5105edb2e9c593a6951466ef24a8e3c7')) v(k, n, f))
     or exists (select * from (values ('function', 'aif_w02_reconcile_invoice_line', '94fb0e1220ee6d77f444b0654a69e7b5|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s4_keys_ready', 'd3385c0397334677039bc9e01ea2fc01|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s4_reconcile_invoice_line', '233db2513d9f526f06f0b52625d31bcd|postgres|{postgres=X/postgres,service_role=X/postgres}'),
      ('function', 'aif_w02_s4_resolve', '328291220f2e888634b6bd64f1d97b54|postgres|{postgres=X/postgres}'),
      ('table', 'aif_w02_s4_line_notes', '066cd0dfb8896be3dfc84691212457a9'),
      ('table', 'aif_w02_s4_objects', '6b48885a1367b195565d874597737e6d'),
      ('table', 'aif_w02_s4_s1_grant_backup', '5105edb2e9c593a6951466ef24a8e3c7')) v(k, n, f) except select object_kind, object_name, fingerprint from public.aif_w02_s4_objects) then
    raise exception 'AIF_W02_S5_PREREQ_DRIFT: S4 fixed definition' using errcode = 'P0001';
  end if;
  create temporary table qa_s4_now (object_kind text, object_name text, fingerprint text) on commit drop;
  insert into qa_s4_now (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('aif_w02_s4_keys_ready', 'aif_w02_s4_resolve', 'aif_w02_s4_reconcile_invoice_line', 'aif_w02_reconcile_invoice_line')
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
  and c.relname in ('aif_w02_s4_line_notes', 'aif_w02_s4_s1_grant_backup', 'aif_w02_s4_objects');
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_s4_objects except select * from qa_s4_now)
     or exists (select * from qa_s4_now except select object_kind, object_name, fingerprint from public.aif_w02_s4_objects) then
    raise exception 'AIF_W02_S5_PREREQ_DRIFT: S4' using errcode = 'P0001';
  end if;
  -- S5 객체가 아직 없을 것
  if to_regclass('public.aif_w02_s5_objects') is not null or to_regclass('public.aif_lookup_candidates') is not null or to_regclass('public.aif_late_authority_records') is not null
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'aif\_w02\_s5\_%') then
    raise exception 'AIF_W02_S5_PREREQ_DRIFT: S5 objects already exist' using errcode = 'P0001';
  end if;
end $$;

-- 신뢰 근거(시험 전용 fixture 발행자). 서버가 그 정확한 시도에 대해 결합을 확인한 접수 ID — 쓰기는 소유 역할(서버 대역)만, API 권한 0.
-- 실제 발행자(서버 자기 송신 응답·재조회 상관관계, 회원 본인 키)는 공급자 어댑터(W03) 범위 밖. 소비는 한 번(consumed_at null → 값)만.
create table public.aif_w02_s5_binding_evidence (
  id uuid primary key default gen_random_uuid(),
  step_id uuid not null,
  attempt integer not null,
  user_id uuid not null,
  provider text not null,
  account text not null,
  kind text not null check (kind = 'provider_request_id'),
  value text not null check (length(btrim(value)) between 1 and 200),
  source text not null check (source in ('fixture_self_send_response', 'fixture_poll_correlation')),
  correlation_request_key text not null,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  result text,
  constraint aif_w02_s5_binding_evidence_consumed check ((consumed_at is null) = (result is null)),
  constraint aif_w02_s5_binding_evidence_window check (expires_at > issued_at)
);

-- 조회 후보(실행기·호출자가 보고한 미확인 번호): 등록부 밖, 시도 안에서만 유일, 근거로 쓰지 않음. 승격은 promoted_at 표시만.
create table public.aif_lookup_candidates (
  step_id uuid not null,
  attempt integer not null,
  provider text not null,
  account text not null,
  kind text not null check (kind = 'provider_request_id'),
  value text not null check (length(btrim(value)) between 1 and 200),
  reported_by text not null check (reported_by in ('executor', 'caller')),
  created_at timestamptz not null default now(),
  promoted_at timestamptz,
  primary key (step_id, attempt, provider, account, kind, value)
);

-- 늦은 권한 근거(A19 3번, I18): 같은 공급자·같은 청구 계정·같은 종류·같은 정규화 값의 이미 처리된 청구 원장마다 1건. 원장·비용·재개 0. 불변.
create table public.aif_late_authority_records (
  record_key text primary key,
  provider text not null,
  account text not null,
  line_no text not null,
  kind text not null,
  step_id uuid not null,
  attempt integer not null,
  created_at timestamptz not null default now()
);

-- 무효화 기록(감사)과 같은 트랜잭션 무효화 계획(결합 잠금 행을 쥔 무효화 함수만 씀 — S2 가드가 확인)
create table public.aif_w02_s5_invalidations (
  binding_digest text primary key,
  kind text not null,
  reason text not null check (length(reason) between 1 and 200),
  invalidated_at timestamptz not null default now()
);
create table public.aif_w02_s5_invalidation_plan (
  txid xid8 not null,
  binding_digest text not null,
  primary key (txid, binding_digest)
);

-- S2 등록부 UPDATE 가드 덮어쓰기 백업(A안): 적용 전 정의·md5·ACL, 적용 뒤 md5. 원복이 이 정의로 복원하고 md5·ACL을 확인한다.
create table public.aif_w02_s5_overlay_backup (
  object_name text primary key,
  definition text not null,
  definition_md5 text not null,
  acl_before text not null,
  applied_md5 text
);

create table public.aif_w02_s5_objects (
  object_kind text not null check (object_kind in ('function', 'table')),
  object_name text not null,
  fingerprint text not null,
  primary key (object_kind, object_name)
);

alter table public.aif_w02_s5_binding_evidence enable row level security;
alter table public.aif_lookup_candidates enable row level security;
alter table public.aif_late_authority_records enable row level security;
alter table public.aif_w02_s5_invalidations enable row level security;
alter table public.aif_w02_s5_invalidation_plan enable row level security;
alter table public.aif_w02_s5_overlay_backup enable row level security;
alter table public.aif_w02_s5_objects enable row level security;
revoke all on public.aif_w02_s5_binding_evidence, public.aif_lookup_candidates, public.aif_late_authority_records, public.aif_w02_s5_invalidations,
  public.aif_w02_s5_invalidation_plan, public.aif_w02_s5_overlay_backup, public.aif_w02_s5_objects from public, anon, authenticated, service_role;

create trigger aif_late_authority_records_immutable before update on public.aif_late_authority_records for each row execute function public.aif_w02_s2_row_immutable();
create trigger aif_w02_s5_invalidations_immutable before update on public.aif_w02_s5_invalidations for each row execute function public.aif_w02_s2_row_immutable();

-- 근거 가드: 수정은 소비 전환(consumed_at·result null → 값, 나머지 불변) 하나만, 삭제 금지
create function public.aif_w02_s5_evidence_guard() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if tg_op = 'DELETE' then raise exception 'AIF_IMMUTABLE: aif_w02_s5_binding_evidence' using errcode = 'P0001'; end if;
  if old.consumed_at is null and new.consumed_at is not null and new.result is not null
     and (new.id, new.step_id, new.attempt, new.user_id, new.provider, new.account, new.kind, new.value, new.source, new.correlation_request_key, new.issued_at, new.expires_at)
       is not distinct from (old.id, old.step_id, old.attempt, old.user_id, old.provider, old.account, old.kind, old.value, old.source, old.correlation_request_key, old.issued_at, old.expires_at) then
    return new;
  end if;
  raise exception 'AIF_IMMUTABLE: aif_w02_s5_binding_evidence' using errcode = 'P0001';
end $$;
create trigger aif_w02_s5_binding_evidence_guard before update or delete on public.aif_w02_s5_binding_evidence for each row execute function public.aif_w02_s5_evidence_guard();

-- 후보 가드: 수정은 승격 표시(promoted_at null → 값, 나머지 불변) 하나만
create function public.aif_w02_s5_candidate_guard() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if old.promoted_at is null and new.promoted_at is not null
     and (new.step_id, new.attempt, new.provider, new.account, new.kind, new.value, new.reported_by, new.created_at)
       is not distinct from (old.step_id, old.attempt, old.provider, old.account, old.kind, old.value, old.reported_by, old.created_at) then
    return new;
  end if;
  raise exception 'AIF_IMMUTABLE: aif_lookup_candidates' using errcode = 'P0001';
end $$;
create trigger aif_lookup_candidates_guard before update on public.aif_lookup_candidates for each row execute function public.aif_w02_s5_candidate_guard();

-- S2 등록부 UPDATE 가드 덮어쓰기(A안): 기존 묘비 전환은 그대로, 한 방향 무효화 전환 하나만 추가.
--   무효화: OLD 살아 있음(묘비 아님)·invalidated_at null → NEW invalidated_at 값, 나머지 칸 전부 불변, 실행 역할 = 등록부 소유 역할,
--   이 트랜잭션의 무효화 계획에 그 차단 키 있음(= 무효화 함수가 결합 잠금 행·설정 행을 쥠). 되돌리기(값 → null)·다른 수정은 거절.
do $$
declare v_def text; v_md5 text; v_acl text;
begin
  select pg_get_functiondef(oid), md5(pg_get_functiondef(oid)), coalesce(proacl::text, '-') into v_def, v_md5, v_acl
    from pg_proc where oid = 'public.aif_w02_s2_signal_update_guard()'::regprocedure;
  if v_md5 is distinct from 'b17037553dfb5bc5243ccc0634058927' or v_acl is distinct from '{postgres=X/postgres}' then
    raise exception 'AIF_W02_S5_PREREQ_DRIFT: aif_w02_s2_signal_update_guard' using errcode = 'P0001';
  end if;
  insert into public.aif_w02_s5_overlay_backup (object_name, definition, definition_md5, acl_before) values ('aif_w02_s2_signal_update_guard', v_def, v_md5, v_acl);
end $$;
create or replace function public.aif_w02_s2_signal_update_guard() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  -- (S2 그대로) 묘비 전환
  if old.tombstoned_at is null and old.step_id is not null
     and not exists (select 1 from public.aif_job_steps where id = old.step_id)
     and new.tombstoned_at is not null and new.provider is null and new.account is null and new.step_id is null and new.attempt is null and new.user_id is null
     and new.binding_digest = old.binding_digest and new.digest_version = old.digest_version and new.key_version = old.key_version
     and new.kind = old.kind and new.registered_at = old.registered_at and new.invalidated_at is not distinct from old.invalidated_at
     and current_user = (select pg_get_userbyid(relowner) from pg_class where oid = 'public.aif_binding_signals'::regclass)
     and exists (select 1 from public.aif_w02_s2_delete_plan where txid = pg_current_xact_id() and provider = old.provider and account = old.account) then
    return new;
  end if;
  -- (S5 추가) 한 방향 무효화
  if old.tombstoned_at is null and old.invalidated_at is null and new.invalidated_at is not null
     and (new.binding_digest, new.digest_version, new.key_version, new.kind, new.provider, new.account, new.step_id, new.attempt, new.user_id, new.registered_at, new.tombstoned_at)
       is not distinct from (old.binding_digest, old.digest_version, old.key_version, old.kind, old.provider, old.account, old.step_id, old.attempt, old.user_id, old.registered_at, old.tombstoned_at)
     and current_user = (select pg_get_userbyid(relowner) from pg_class where oid = 'public.aif_binding_signals'::regclass)
     and exists (select 1 from public.aif_w02_s5_invalidation_plan where txid = pg_current_xact_id() and binding_digest = old.binding_digest) then
    return new;
  end if;
  raise exception 'AIF_IMMUTABLE: aif_binding_signals' using errcode = 'P0001';
end $$;
revoke all on function public.aif_w02_s2_signal_update_guard() from public, anon, authenticated, service_role;
update public.aif_w02_s5_overlay_backup set applied_md5 = (select md5(pg_get_functiondef('public.aif_w02_s2_signal_update_guard()'::regprocedure)))
  where object_name = 'aif_w02_s2_signal_update_guard';

-- 접수 ID 등록(A18·A19, 소유 역할만, 호출 하나 = 한 트랜잭션). 반환:
--   missing / already_consumed(0쓰기) / member_state_missing(0) / no_target / target_mismatch(재시도 가능 0)
--   step_missing / mismatch / not_authorized / expired(영구 — 근거만 소비 표시) / unmapped / key_missing / noncanonical(S2 AIF02 — 0)
--   registered(+늦은 권한 근거·후보 승격) / idempotent / other_attempt / invalidated / tombstoned(등록 경계 결과 — 근거 소비)
-- 잠금: 회원 share → 작업 share → 단계 share → 근거 행 → [하위 블록] 결합 잠금 행 → 설정 share → 유효기간 재확인 → S2 등록(같은 잠금 재진입, 대기 0)
--   → 등록부 → 늦은 근거 → 후보 승격 → 근거 소비. 결합·설정 대기 중 만료되면 하위 블록만 되돌려(새 잠금 행·잡은 잠금 취소) 근거만 expired로 소비.
-- 송신 허가(W00 §26-5 결합 확인 A7): 두 출처 모두 그 시도의 송신 허가(submit_intent_at) 뒤의 응답이어야 한다 —
--   (가) fixture_self_send_response = 허가 뒤 서버가 보낸 요청의 응답, (나) fixture_poll_correlation = 보낸 요청에 대한 재조회 응답(상관관계 = 고정 request_key).
--   보낸 적 없는 시도(허가 없음)나 허가 전 시각의 근거는 not_authorized. 시도 상태(uncertain·waiting_external·취소·hold_reason·최신 아님)는 거절 사유가 아니다.
-- 값 정규형: S2 차단 키와 같은 aif_w02_s2_canon_account(공백 제거 + NFC)로 비교·늦은 근거 키·후보 승격을 맞춘다(원장·후보 원문은 읽기만).
create function public.aif_w02_s5_register_provider_id(p_evidence uuid) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare ev public.aif_w02_s5_binding_evidence; v_job uuid; j public.aif_jobs; s public.aif_job_steps; t public.aif_step_billing_targets; v text; v_val text; ln record;
begin
  select * into ev from public.aif_w02_s5_binding_evidence where id = p_evidence;
  if ev.id is null then return 'missing'; end if;
  perform 1 from public.aif_member_exec_state where user_id = ev.user_id for share;
  if not found then return 'member_state_missing'; end if;
  select job_id into v_job from public.aif_job_steps where id = ev.step_id;
  if v_job is not null then
    select * into j from public.aif_jobs where id = v_job for share;
    select * into s from public.aif_job_steps where id = ev.step_id for share;
  end if;
  select * into ev from public.aif_w02_s5_binding_evidence where id = p_evidence for update;
  if ev.consumed_at is not null then return 'already_consumed'; end if;
  -- 정확 시도·회원·고정 요청 키 대조(잠근 뒤 최신)
  if s.id is null or j.id is null then v := 'step_missing';
  elsif s.attempt <> ev.attempt or s.user_id <> ev.user_id or s.job_id <> j.id then v := 'mismatch';
  elsif s.request_key is distinct from ev.correlation_request_key then v := 'mismatch';
  elsif s.submit_intent_at is null or ev.issued_at < s.submit_intent_at then v := 'not_authorized';
  elsif ev.expires_at <= clock_timestamp() then v := 'expired';
  end if;
  if v is not null then
    update public.aif_w02_s5_binding_evidence set consumed_at = clock_timestamp(), result = v where id = ev.id;
    return v;
  end if;
  select * into t from public.aif_step_billing_targets where step_id = s.id and attempt = s.attempt and user_id = s.user_id;
  if t.step_id is null then return 'no_target'; end if;
  if t.provider <> ev.provider or t.account <> ev.account then return 'target_mismatch'; end if;
  v_val := public.aif_w02_s2_canon_account(ev.value);
  begin
    insert into public.aif_billing_bind_locks (provider, account) values (ev.provider, ev.account) on conflict (provider, account) do nothing;
    perform 1 from public.aif_billing_bind_locks where provider = ev.provider and account = ev.account for update;
    perform 1 from public.aif_w02_s2_digest_config for share;
    -- 최종 잠금 뒤 유효기간 재확인(C9l): 이후 S2 등록은 이미 쥔 잠금만 재진입하므로 더 기다리지 않는다
    if ev.expires_at <= clock_timestamp() then
      raise exception using errcode = 'AIF05', message = 'EVIDENCE_EXPIRED';
    end if;
    v := public.aif_w02_s2_register(ev.provider, ev.account, 'provider_request_id', v_val, s.id, s.attempt, s.user_id);
  exception
    when sqlstate 'AIF05' then v := 'expired';
    when sqlstate 'AIF02' then
      return case sqlerrm when 'BINDING_KEY_MISSING' then 'key_missing' when 'BINDING_ACCOUNT_NOT_MAPPED' then 'unmapped'
        when 'BINDING_NONCANONICAL' then 'noncanonical' else 'refused' end;
  end;
  if v = 'registered' then
    -- 늦은 권한 근거: 같은 공급자·같은 청구 계정(정확 키)의 이미 처리된 청구 원장 중 같은 종류·같은 정규형 값을 가진 행마다 1건
    for ln in select l.provider, l.account, l.line_no from public.aif_invoice_lines l
              where l.provider = ev.provider and l.account = ev.account
                and exists (select 1 from jsonb_array_elements(case jsonb_typeof(l.source_signals) when 'array' then l.source_signals else '[]'::jsonb end) e
                            where e->>'kind' = 'provider_request_id' and jsonb_typeof(e->'value') = 'string'
                              and public.aif_w02_s2_canon_account(e->>'value') = v_val)
              order by l.line_no loop
      insert into public.aif_late_authority_records (record_key, provider, account, line_no, kind, step_id, attempt)
        values (md5(jsonb_build_array(ln.provider, ln.account, ln.line_no, 'provider_request_id', v_val, 'late_authority')::text),
          ln.provider, ln.account, ln.line_no, 'provider_request_id', s.id, s.attempt)
        on conflict (record_key) do nothing;
    end loop;
    update public.aif_lookup_candidates set promoted_at = clock_timestamp()
      where step_id = s.id and attempt = s.attempt and provider = ev.provider and account = ev.account and kind = 'provider_request_id'
        and public.aif_w02_s2_canon_account(value) = v_val and promoted_at is null;
  end if;
  update public.aif_w02_s5_binding_evidence set consumed_at = clock_timestamp(), result = v where id = ev.id;
  return v;
end $$;

-- 무효화(소유 역할만): 정규형 → 결합 잠금 행 → 설정 share → 키 준비 → 모든 버전 차단 키 탐색 → 계획 기록 → invalidated_at 설정 → 계획 삭제.
-- 반환: invalidated / already_invalidated / tombstoned(변화 0) / not_registered / noncanonical(잠금 행 전).
-- 키가 준비되지 않으면 오류 AIF_W02_S5_KEY_UNAVAILABLE로 호출 트랜잭션 전체가 되돌아간다(잠금 행·기록 0) — 판정할 수 없는 상태에서 무효화하지 않는다.
create function public.aif_w02_s5_invalidate(p_provider text, p_account text, p_kind text, p_value text, p_reason text) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare r public.aif_binding_signals; d text; v_dv smallint; v_kv smallint;
begin
  if p_provider is distinct from public.aif_w02_s2_canon_provider(p_provider) or p_account is distinct from public.aif_w02_s2_canon_account(p_account)
     or p_kind not in ('request_key', 'provider_request_id') or p_reason is null or length(p_reason) not between 1 and 200 then
    return 'noncanonical';
  end if;
  insert into public.aif_billing_bind_locks (provider, account) values (p_provider, p_account) on conflict (provider, account) do nothing;
  perform 1 from public.aif_billing_bind_locks where provider = p_provider and account = p_account for update;
  perform 1 from public.aif_w02_s2_digest_config for share;
  if not public.aif_w02_s4_keys_ready() then
    raise exception 'AIF_W02_S5_KEY_UNAVAILABLE' using errcode = 'P0001';
  end if;
  for v_dv in select unnest(array[1, 2]::smallint[]) loop
    for v_kv in select key_version from public.aif_w02_s2_hmac_keys where secret is not null order by key_version loop
      d := public.aif_w02_s2_digest(v_dv, v_kv, p_kind, p_provider, p_account, p_value);
      select * into r from public.aif_binding_signals where binding_digest = d;
      exit when r.binding_digest is not null;
    end loop;
    exit when r.binding_digest is not null;
  end loop;
  if r.binding_digest is null then return 'not_registered'; end if;
  if r.tombstoned_at is not null then return 'tombstoned'; end if;
  if r.invalidated_at is not null then return 'already_invalidated'; end if;
  insert into public.aif_w02_s5_invalidation_plan (txid, binding_digest) values (pg_current_xact_id(), r.binding_digest);
  update public.aif_binding_signals set invalidated_at = clock_timestamp() where binding_digest = r.binding_digest;
  insert into public.aif_w02_s5_invalidations (binding_digest, kind, reason) values (r.binding_digest, p_kind, p_reason);
  delete from public.aif_w02_s5_invalidation_plan where txid = pg_current_xact_id();
  return 'invalidated';
end $$;

revoke all on function public.aif_w02_s5_evidence_guard(), public.aif_w02_s5_candidate_guard(),
  public.aif_w02_s5_register_provider_id(uuid), public.aif_w02_s5_invalidate(text, text, text, text, text) from public, anon, authenticated, service_role;

-- 적용 직후 기록: S5 객체 11개(함수 4·표 7) + 덮어쓴 S2 가드 1개 지문 — 원복이 같은 질의로 다시 계산해 양방향 대조한다
insert into public.aif_w02_s5_objects (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('aif_w02_s5_register_provider_id', 'aif_w02_s5_invalidate', 'aif_w02_s5_evidence_guard', 'aif_w02_s5_candidate_guard', 'aif_w02_s2_signal_update_guard')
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
  and c.relname in ('aif_w02_s5_binding_evidence', 'aif_lookup_candidates', 'aif_late_authority_records', 'aif_w02_s5_invalidations', 'aif_w02_s5_invalidation_plan', 'aif_w02_s5_overlay_backup', 'aif_w02_s5_objects');
