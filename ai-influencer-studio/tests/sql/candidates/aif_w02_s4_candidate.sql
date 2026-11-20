-- W02-W00 S4 후보(미적용): 청구 대조의 「신호 → 시도」 해석을 S2 등록부로 바꾼 합성 단일 청구 경로 (격리)
-- (2026-11-21, CC-SNS-01, Master msg_1cb08717fbd2·설계 msg_ca2e28875692, 계약 W00_BASELINE §26-4 「라」 A13~A18·C1·C9b·C11b·I13,
--  U1~U5a·S1 A2 ed39747ef·S2 A4 742080bf8·S3 A2 55bc4e963·W01 위에 얹음. U5b-1은 다른 경로).
-- ★ 후보다. supabase/migrations/ 밖, 새 격리 시험 DB에서만 실행. 최상위 BEGIN/COMMIT 없음. 함수 덮어쓰기 0 — S4 청구 함수를 새로 만들고,
--   이 격리 DB 안에서만 S1 청구 함수의 service_role 실행 권한을 회수해 청구 경로를 하나로 만든다(원복이 기록값으로 되돌림).
--   이것은 격리 단일 경로 증명일 뿐 운영 전환·진행 중 호출 소진의 입증이 아니다.
-- ★ 적용 조건(예외 수용 0): 백필 누락 0 ∧ 허가됨·대상 없음·비용 미확정 0 ∧ 등록 충돌·비용 미확정 0 ∧ 등록부 유효 행의 매핑 불일치 0 ∧ 현재·사용 키 활성.
-- ★ S1 계약 유지: 입력 모양·서명·기존 원장 우선(재전달 0쓰기·변경 충돌 1·재개 0)·C9b drift·회원/상한/예약 누락 0쓰기 거절·C1/C11b·applied.
--   해석만 등록부: 없음 → 미해결 / 묘비 → 무효(+tombstoned 메모) / 무효 표시 → 무효 / 유효 행 회원 ≠ 현재 매핑 → 미해결(+mapping_mismatch 메모) / 유효 → 그 시도.
--   항목 결합: 신호 0 nonbound → 무효 → split → 미해결(사전 후보 있었으면 drift) → 단일 시도.
-- ★ 0쓰기 거절(항목 행 0, 재시도 가능): 공급자·계정 비정규 → INVALID_INPUT(noncanonical) / 키 준비 안 됨 → KEY_UNAVAILABLE.
--   기존 원장 행의 재전달·변경은 서명만으로 판정해 키 확인보다 먼저.
-- 잠금: 회원 share → 작업 update → 단계 share → 결합 잠금 행 → 원장 행 → 설정 행 share → 상한 → 예약.
-- ★ 범위 밖: 실제 전환·S1/S4 공존, 공급자 접수 ID(S5), 실제 키·보관 정책·공유 DB·운영·비용.
-- A2(Mac msg_e4e1414c9fd6, Master msg_b73beaccfe38):
--   (1) 적용 일관성 — 첫 문장에서 관련 표를 SHARE MODE NOWAIT로 잠가 준비 기준 확인부터 커밋까지 쓰기 0, 경합이면 즉시 무변경 중단.
--   (2) 이전 S1 원장 호환 — 비정규 공급자·계정은 그 정확한 원래 키의 S1 원장 행이 있을 때만 재전달·변경 판정(잠금 행은 S1이 만든 것만 잡고 새로 만들지 않음),
--       정규형 변환으로 다른 계정·원장과 교차 0. 그런 행이 없으면 잠금 행·원장·비용 0쓰기 INVALID_INPUT(noncanonical).

-- A2 쓰기 차단 경계: 준비 기준이 읽는 표와 S1 청구 원장을 SHARE MODE NOWAIT로 잡아 커밋까지 유지한다.
--   SHARE는 INSERT/UPDATE/DELETE(ROW EXCLUSIVE)와 충돌 → 확인~S4 설치~S1 권한 회수~커밋 동안 관련 쓰기 0.
--   이미 쓰는 중인 트랜잭션이 있으면 즉시 55P03으로 무변경 중단(기다리지 않음). 트랜잭션 밖이면 LOCK이 거절된다.
--   관련 쓰기 경로: 송신 허가·등록(aif_job_steps·aif_binding_signals·aif_binding_register_conflicts), 백필(등록부·충돌), 청구 대상 기록,
--   비용 전이(aif_budget_entries), 작업 삭제(aif_jobs 연쇄), 매핑 변경(aif_billing_accounts), 키·설정 변경, S1 청구(aif_invoice_lines).
lock table public.aif_jobs, public.aif_job_steps, public.aif_budget_entries, public.aif_step_billing_targets, public.aif_binding_signals,
  public.aif_binding_register_conflicts, public.aif_billing_accounts, public.aif_w02_s2_hmac_keys, public.aif_w02_s2_digest_config,
  public.aif_invoice_lines in share mode nowait;
do $$
begin
  -- S1: 기록 9행 = 지금 지문(양방향) = 고정판 지문(양방향)
  if to_regclass('public.aif_w02_s1_objects') is null or (select count(*) from public.aif_w02_s1_objects) <> 9 then
    raise exception 'AIF_W02_S4_PREREQ_MISSING: S1' using errcode = 'P0001';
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
    raise exception 'AIF_W02_S4_PREREQ_DRIFT: S1' using errcode = 'P0001';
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
    raise exception 'AIF_W02_S4_PREREQ_DRIFT: S1 fixed definition' using errcode = 'P0001';
  end if;
  -- S2: 기록 27행 = 지금 지문(양방향) = 고정판 지문(양방향)
  if to_regclass('public.aif_w02_s2_objects') is null or (select count(*) from public.aif_w02_s2_objects) <> 27 then
    raise exception 'AIF_W02_S4_PREREQ_MISSING: S2' using errcode = 'P0001';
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
    raise exception 'AIF_W02_S4_PREREQ_DRIFT: S2' using errcode = 'P0001';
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
    raise exception 'AIF_W02_S4_PREREQ_DRIFT: S2 fixed definition' using errcode = 'P0001';
  end if;
  -- S3: 기록 3행 = 지금 지문(양방향) = 고정판 지문(양방향)
  if to_regclass('public.aif_w02_s3_objects') is null or (select count(*) from public.aif_w02_s3_objects) <> 3 then
    raise exception 'AIF_W02_S4_PREREQ_MISSING: S3' using errcode = 'P0001';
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
    raise exception 'AIF_W02_S4_PREREQ_DRIFT: S3' using errcode = 'P0001';
  end if;
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_s3_objects except select * from (values ('function', 'aif_w02_s3_backfill_attempt', '7e6bc9244c25f0a01d7c9b30068e97d5|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s3_find_unregistered', '11362ff9ad601391e369bf171ffc8e97|postgres|{postgres=X/postgres}'),
      ('table', 'aif_w02_s3_objects', 'b54e8a7c67fbcdb5ccf185b3252efe6a')) v(k, n, f))
     or exists (select * from (values ('function', 'aif_w02_s3_backfill_attempt', '7e6bc9244c25f0a01d7c9b30068e97d5|postgres|{postgres=X/postgres}'),
      ('function', 'aif_w02_s3_find_unregistered', '11362ff9ad601391e369bf171ffc8e97|postgres|{postgres=X/postgres}'),
      ('table', 'aif_w02_s3_objects', 'b54e8a7c67fbcdb5ccf185b3252efe6a')) v(k, n, f) except select object_kind, object_name, fingerprint from public.aif_w02_s3_objects) then
    raise exception 'AIF_W02_S4_PREREQ_DRIFT: S3 fixed definition' using errcode = 'P0001';
  end if;
  -- 적용 조건(합성 준비 기준) — 하나라도 0이 아니면 무변경 중단
  if exists (select 1 from public.aif_w02_s3_find_unregistered()) then
    raise exception 'AIF_W02_S4_PREREQ_NOT_READY: unregistered' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.aif_job_steps s join public.aif_budget_entries be on be.step_id = s.id and be.attempt = s.attempt
             where s.submit_intent_at is not null and be.cost_status in ('reserved', 'estimated')
               and not exists (select 1 from public.aif_step_billing_targets t where t.step_id = s.id and t.attempt = s.attempt)) then
    raise exception 'AIF_W02_S4_PREREQ_NOT_READY: no_target_open_cost' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.aif_binding_register_conflicts c join public.aif_budget_entries be on be.step_id = c.step_id and be.attempt = c.attempt
             where be.cost_status in ('reserved', 'estimated')) then
    raise exception 'AIF_W02_S4_PREREQ_NOT_READY: conflict_open_cost' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.aif_binding_signals b where b.tombstoned_at is null
             and not exists (select 1 from public.aif_billing_accounts a where a.provider = b.provider and a.account = b.account and a.user_id = b.user_id)) then
    raise exception 'AIF_W02_S4_PREREQ_NOT_READY: mapping_mismatch' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.aif_w02_s2_digest_config c join public.aif_w02_s2_hmac_keys k on k.key_version = c.current_key_version and k.secret is not null)
     or exists (select 1 from (select distinct key_version from public.aif_binding_signals) u
                where not exists (select 1 from public.aif_w02_s2_hmac_keys k where k.key_version = u.key_version and k.secret is not null)) then
    raise exception 'AIF_W02_S4_PREREQ_NOT_READY: keys' using errcode = 'P0001';
  end if;
  -- S4 객체가 아직 없을 것
  if to_regclass('public.aif_w02_s4_objects') is not null or to_regclass('public.aif_w02_s4_line_notes') is not null
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'aif\_w02\_s4\_%') then
    raise exception 'AIF_W02_S4_PREREQ_DRIFT: S4 objects already exist' using errcode = 'P0001';
  end if;
end $$;

-- 판정 근거 메모(충돌 행은 S1 형식 그대로 두고, S4 해석이 본 사유를 따로 남김): tombstoned(묘비 값) / mapping_mismatch(유효 행의 회원 ≠ 현재 매핑 회원)
create table public.aif_w02_s4_line_notes (
  provider text not null,
  account text not null,
  line_no text not null,
  note text not null check (note in ('tombstoned', 'mapping_mismatch')),
  created_at timestamptz not null default now(),
  primary key (provider, account, line_no, note)
);

-- S1 청구 함수의 실행 권한(적용 전 값) — 격리 DB에서 단일 청구 경로를 만들려고 회수하고, 원복이 이 값으로 되돌린다.
create table public.aif_w02_s4_s1_grant_backup (
  id boolean primary key default true check (id),
  function_name text not null,
  acl_before text not null
);

create table public.aif_w02_s4_objects (
  object_kind text not null check (object_kind in ('function', 'table')),
  object_name text not null,
  fingerprint text not null,
  primary key (object_kind, object_name)
);

alter table public.aif_w02_s4_line_notes enable row level security;
alter table public.aif_w02_s4_s1_grant_backup enable row level security;
alter table public.aif_w02_s4_objects enable row level security;
revoke all on public.aif_w02_s4_line_notes, public.aif_w02_s4_s1_grant_backup, public.aif_w02_s4_objects from public, anon, authenticated, service_role;
create trigger aif_w02_s4_line_notes_immutable before update on public.aif_w02_s4_line_notes for each row execute function public.aif_w02_s2_row_immutable();

-- 키 준비: 현재 키가 활성이고 등록부가 쓰는 모든 키 버전이 활성(S2 등록 경계와 같은 조건)
create function public.aif_w02_s4_keys_ready() returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from public.aif_w02_s2_digest_config c join public.aif_w02_s2_hmac_keys k on k.key_version = c.current_key_version and k.secret is not null)
     and not exists (select 1 from (select distinct key_version from public.aif_binding_signals) u
                     where not exists (select 1 from public.aif_w02_s2_hmac_keys k where k.key_version = u.key_version and k.secret is not null))
$$;

-- 등록부 해석(사전·최종 같은 규칙): 신호마다 모든 인코딩 버전 × 활성 키의 차단 키로 찾는다(S2 공통 인코딩·키 재사용).
--   없음 → 미해결 / 묘비 → 무효(+tombstoned) / 무효 표시 → 무효 / 유효 행 회원 ≠ 현재 매핑 → 미해결(+mapping_mismatch) / 유효 행 → 그 시도(작업·고정 키 함께 캡처)
create function public.aif_w02_s4_resolve(p_provider text, p_account text, p_norm jsonb) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
declare v_member uuid; v_unresolved boolean := false; v_invalid boolean := false; v_targets jsonb := '[]'::jsonb; v_notes jsonb := '[]'::jsonb;
  e jsonb; r public.aif_binding_signals; d text; v_dv smallint; v_kv smallint; st public.aif_job_steps;
begin
  select user_id into v_member from public.aif_billing_accounts where provider = p_provider and account = p_account;
  for e in select value from jsonb_array_elements(p_norm) loop
    r := null;
    for v_dv in select unnest(array[1, 2]::smallint[]) loop
      for v_kv in select key_version from public.aif_w02_s2_hmac_keys where secret is not null order by key_version loop
        d := public.aif_w02_s2_digest(v_dv, v_kv, e->>'kind', p_provider, p_account, e->>'value');
        select * into r from public.aif_binding_signals where binding_digest = d;
        exit when r.binding_digest is not null;
      end loop;
      exit when r.binding_digest is not null;
    end loop;
    if r.binding_digest is null then v_unresolved := true;
    elsif r.tombstoned_at is not null then
      v_invalid := true;
      if not v_notes @> '["tombstoned"]'::jsonb then v_notes := v_notes || '["tombstoned"]'::jsonb; end if;
    elsif r.invalidated_at is not null then v_invalid := true;
    elsif v_member is null or r.user_id <> v_member then
      v_unresolved := true;
      if not v_notes @> '["mapping_mismatch"]'::jsonb then v_notes := v_notes || '["mapping_mismatch"]'::jsonb; end if;
    else
      st := null;
      select * into st from public.aif_job_steps where id = r.step_id and attempt = r.attempt and user_id = r.user_id;
      if st.id is null then v_unresolved := true;
      elsif not v_targets @> jsonb_build_array(jsonb_build_object('s', st.id, 'a', st.attempt)) then
        v_targets := v_targets || jsonb_build_array(jsonb_build_object('s', st.id, 'a', st.attempt, 'j', st.job_id, 'k', st.request_key));
      end if;
    end if;
  end loop;
  return jsonb_build_object('member', v_member, 'unresolved', v_unresolved, 'invalidated', v_invalid, 'targets', v_targets, 'notes', v_notes);
end $$;

-- S4 청구 대조(단일 경로). S1 A2 계약 그대로(입력 모양·서명·기존 원장 우선·C9b drift·누락 0쓰기 거절·C1/C11b·applied) + 해석만 등록부.
-- 거절(0쓰기, 항목 행 0, 재시도 가능): 공급자·계정 비정규 → INVALID_INPUT(잠금 행 전) / 키 준비 안 됨 → KEY_UNAVAILABLE(하위 블록이 잠금 행 생성까지 되돌림).
-- 기존 원장 행의 재전달·변경 판정은 서명만으로 하므로 키 확인보다 먼저(키 유실 중에도 재전달 0쓰기).
-- 잠금: (사전 후보) 회원 share → 작업 update → 단계 share → 결합 잠금 행 → 원장 행 → 설정 행 share → 상한 → 예약.
create function public.aif_w02_s4_reconcile_invoice_line(p_provider text, p_account text, p_line_no text, p_signals jsonb, p_currency text, p_amount numeric, p_source_ref text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  v_norm jsonb; v_bind text; v_content text; v_counts jsonb; e jsonb;
  v_pre jsonb; v_post jsonb; c_member uuid; c_step uuid; c_attempt integer; c_key text; c_job uuid; v_member_ok boolean := false; v_locked boolean := false;
  m public.aif_member_exec_state; j public.aif_jobs; s public.aif_job_steps; l public.aif_invoice_lines; be public.aif_budget_entries;
  x_member uuid; x_step uuid; x_attempt integer;
  v_outcome text; v_reason text := null; v_kind text; v_key text; v_intent_absent boolean := null; v_note text; v_canon boolean;
begin
  if p_provider is null or p_account is null or p_line_no is null or p_signals is null or p_currency is null or p_amount is null or p_source_ref is null
     or length(p_provider) not between 1 and 100 or length(p_account) not between 1 and 200 or length(p_line_no) not between 1 and 200
     or p_source_ref !~ '^[A-Za-z0-9._:/-]{1,200}$'
     or jsonb_typeof(p_signals) <> 'array' or jsonb_array_length(p_signals) > 20
     or p_currency !~ '^[A-Z]{3}$' or p_amount < 0 or p_amount > 1000000 or p_amount <> round(p_amount, 4) then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;
  -- A2: 비정규 공급자·계정은 이전 S1 원장 행이 그 정확한 원래 키로 있을 때만 기존 재전달·변경 판정을 받는다(정규형으로 바꿔 다른 계정·원장과 교차 0).
  --     그런 행이 없으면 잠금 행 생성 전에 INVALID_INPUT(noncanonical) — 잠금 행·원장·비용 0쓰기.
  v_canon := p_provider = public.aif_w02_s2_canon_provider(p_provider) and p_account = public.aif_w02_s2_canon_account(p_account);
  if not v_canon and not exists (select 1 from public.aif_invoice_lines where provider = p_provider and account = p_account and line_no = p_line_no) then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'reason', 'noncanonical');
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

  -- 1) 사전 후보(무잠금, 같은 해석 함수 — 시도·작업·고정 키 캡처). 키가 준비되지 않았으면 후보 없음.
  if v_canon and public.aif_w02_s4_keys_ready() then
    v_pre := public.aif_w02_s4_resolve(p_provider, p_account, v_norm);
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
  end if;

  begin
  -- 비정규(이전 원장) 경로는 잠금 행을 새로 만들지 않고 S1이 만든 그 정확한 키의 잠금 행만 잡는다
  if v_canon then
    insert into public.aif_billing_bind_locks (provider, account) values (p_provider, p_account) on conflict (provider, account) do nothing;
  end if;
  perform 1 from public.aif_billing_bind_locks where provider = p_provider and account = p_account for update;
  select * into l from public.aif_invoice_lines where provider = p_provider and account = p_account and line_no = p_line_no for update;
  if l.id is null and not v_canon then
    raise exception using errcode = 'AIF01', message = 'NONCANONICAL';
  end if;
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

  -- 2) 새 항목: 설정 행 FOR SHARE(키 회전과 직렬화) → 키 준비 확인 → 최종 해석
  perform 1 from public.aif_w02_s2_digest_config for share;
  if not public.aif_w02_s4_keys_ready() then
    raise exception using errcode = 'AIF01', message = 'KEY_UNAVAILABLE';
  end if;
  v_post := public.aif_w02_s4_resolve(p_provider, p_account, v_norm);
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
    v_outcome := 'ambiguous'; v_reason := 'drift';
  elsif not v_member_ok then
    raise exception using errcode = 'AIF01', message = 'MEMBER_STATE_MISSING';
  elsif not v_locked or j.id is distinct from c_job or j.user_id is distinct from c_member or s.user_id is distinct from c_member
     or s.job_id is distinct from c_job or s.attempt is distinct from c_attempt or s.request_key is distinct from c_key then
    v_outcome := 'ambiguous'; v_reason := 'drift';
  else
    x_member := c_member; x_step := c_step; x_attempt := c_attempt;
    perform 1 from public.aif_budget_limits where user_id = x_member for update;
    if not found then raise exception using errcode = 'AIF01', message = 'BUDGET_LIMIT_MISSING'; end if;
    select * into be from public.aif_budget_entries where step_id = x_step and attempt = x_attempt for update;
    if be.id is null then raise exception using errcode = 'AIF01', message = 'COST_ENTRY_MISSING'; end if;
    v_intent_absent := s.submit_intent_at is null;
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
  for v_note in select jsonb_array_elements_text(v_post->'notes') loop
    insert into public.aif_w02_s4_line_notes (provider, account, line_no, note) values (p_provider, p_account, p_line_no, v_note) on conflict do nothing;
  end loop;
  return jsonb_build_object('ok', true, 'replay', false, 'outcome', v_outcome, 'reason', v_reason)
    || case when v_outcome in ('bound_conflict', 'applied') then jsonb_build_object('step_id', x_step, 'attempt', x_attempt) else '{}'::jsonb end;
  exception when sqlstate 'AIF01' then
    if sqlerrm = 'NONCANONICAL' then return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'reason', 'noncanonical'); end if;
    return jsonb_build_object('ok', false, 'code', sqlerrm);
  end;
end $$;

revoke all on function public.aif_w02_s4_keys_ready(), public.aif_w02_s4_resolve(text, text, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) from public, anon, authenticated;
grant execute on function public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) to service_role;

-- 격리 단일 청구 경로: S1 청구 함수의 service_role 실행 권한을 회수하고 이전 값을 기록(원복이 되돌림). 운영의 진행 중 호출 소진을 입증하지 않는다.
insert into public.aif_w02_s4_s1_grant_backup (function_name, acl_before)
  select 'aif_w02_reconcile_invoice_line', proacl::text from pg_proc where oid = 'public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text)'::regprocedure;
revoke execute on function public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) from service_role;

-- 적용 직후 기록: S4 객체 6개(함수 3·표 3) + 권한을 회수한 S1 청구 함수 1개 지문 — 원복이 같은 질의로 다시 계산해 양방향 대조한다
insert into public.aif_w02_s4_objects (object_kind, object_name, fingerprint)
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
