-- W02-W00 S2 후보 원복(미적용) — aif_w02_s2_candidate.sql과 한 벌. S2가 만든 표·함수·트리거만 지운다(U1~U5a·S1·W01은 그대로).
-- 전제: (가) 실행 도구가 이 파일 전체를 한 트랜잭션으로 감싼다 (나) 원복 전에 송신 허가·청구 대상 기록·단계 삭제 호출을 막고 실행 중 호출을 비운다.
--   1) 적용 여부 → 2) S2 표 ACCESS EXCLUSIVE NOWAIT + aif_job_steps SHARE ROW EXCLUSIVE NOWAIT(송신 허가·단계 쓰기 중이면 즉시 55P03)
--   → 3) 잔존 S2 상태(청구 대상·등록부(묘비 포함)·등록 충돌·시험 키·삭제 계획 행, 설정이 처음 값(1, 1)이 아님) 있으면 거절·무변경
--        — 등록 때 S1이 만든 결합 잠금 행은 S1 소유라 그대로 둔다
--   → 4) 첫 변경 전 객체 대조: 기록 27행(함수 16·표 7·트리거 4)과 같은 질의로 다시 계산한 지금 지문이 양방향으로 정확히 같을 것
--   → 5) 트리거·함수·표 삭제. 트랜잭션 밖이면 2)에서 멈춘다. 최상위 BEGIN/COMMIT 없음.
do $$
begin
  if to_regclass('public.aif_w02_s2_objects') is null then
    raise exception 'AIF_W02_S2_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
end $$;
lock table public.aif_step_billing_targets, public.aif_w02_s2_hmac_keys, public.aif_w02_s2_digest_config, public.aif_binding_signals,
  public.aif_binding_register_conflicts, public.aif_w02_s2_delete_plan, public.aif_w02_s2_objects in access exclusive mode nowait;
lock table public.aif_job_steps in share row exclusive mode nowait;
do $$
begin
  if exists (select 1 from public.aif_step_billing_targets) or exists (select 1 from public.aif_binding_signals) or exists (select 1 from public.aif_binding_register_conflicts)
     or exists (select 1 from public.aif_w02_s2_hmac_keys) or exists (select 1 from public.aif_w02_s2_delete_plan)
     or (select count(*) from public.aif_w02_s2_digest_config where current_digest_version = 1 and current_key_version = 1) <> 1
     or (select count(*) from public.aif_w02_s2_digest_config) <> 1 then
    raise exception 'AIF_W02_S2_ROLLBACK_REFUSED: durable S2 state exists — nothing changed' using errcode = 'P0001';
  end if;
  if (select count(*) from public.aif_w02_s2_objects) <> 27 then
    raise exception 'AIF_W02_S2_ROLLBACK_REFUSED: object record invalid' using errcode = 'P0001';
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
     or exists (select * from qa_s2_now except select object_kind, object_name, fingerprint from public.aif_w02_s2_objects)
     or (select count(*) from qa_s2_now) <> 27 then
    raise exception 'AIF_W02_S2_ROLLBACK_REFUSED: applied state drift' using errcode = 'P0001';
  end if;
end $$;
drop trigger aif_job_steps_s2_tombstone on public.aif_job_steps;
drop trigger aif_job_steps_s2_delete_guard on public.aif_job_steps;
drop trigger aif_job_steps_s2_register on public.aif_job_steps;
drop trigger aif_job_steps_s2_identity on public.aif_job_steps;
drop function public.aif_w02_s2_delete_jobs(uuid[]);
drop function public.aif_w02_s2_step_tombstone();
drop function public.aif_w02_s2_step_delete_guard();
drop function public.aif_w02_s2_register_request_key();
drop function public.aif_w02_s2_register(text, text, text, text, uuid, integer, uuid);
drop function public.aif_w02_s2_guard_step_identity();
drop table public.aif_binding_register_conflicts;
drop table public.aif_binding_signals;
drop table public.aif_step_billing_targets;
drop table public.aif_w02_s2_delete_plan;
drop table public.aif_w02_s2_digest_config;
drop function public.aif_w02_s2_digest(smallint, smallint, text, text, text, text);
drop table public.aif_w02_s2_hmac_keys;
drop function public.aif_w02_s2_encode(smallint, text, text, text, text);
drop function public.aif_w02_s2_hmac_sha256(bytea, bytea);
drop function public.aif_w02_s2_guard_billing_target();
drop function public.aif_w02_s2_signal_update_guard();
drop function public.aif_w02_s2_row_immutable();
drop function public.aif_w02_s2_key_guard();
drop function public.aif_w02_s2_config_guard();
drop function public.aif_w02_s2_canon_provider(text);
drop function public.aif_w02_s2_canon_account(text);
drop table public.aif_w02_s2_objects;
