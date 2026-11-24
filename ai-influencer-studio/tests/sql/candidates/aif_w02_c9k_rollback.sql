-- W02-W00 C9k-1 후보 원복(미적용) — aif_w02_c9k_candidate.sql과 한 벌. C9k 트리거·함수·표를 지우고 매핑 FK를 이전 정의(cascade)로 되돌린다.
-- 전제: (가) 실행 도구가 이 파일 전체를 한 트랜잭션으로 감싼다 (나) 원복 전에 매핑 쓰기·청구 대상 기록 호출을 막고 실행 중 호출을 비운다.
--   1) 적용 여부 → 2) 매핑 표·계획 표 ACCESS EXCLUSIVE NOWAIT + 청구 대상 SHARE ROW EXCLUSIVE NOWAIT(쓰는 중이면 즉시 55P03)
--   → 3) 남은 계획 행 있으면 거절 → 4) 기록 지문 양방향(9행 + 이전 FK 1행) → 5) 트리거·함수 삭제, FK 이전 정의 복원·확인 → 6) 표 삭제. 최상위 BEGIN/COMMIT 없음.
-- 매핑 행 자체는 그대로 둔다(C9k가 만든 매핑도 회원 데이터 — 원복은 경계만 되돌린다).
do $$
begin
  if to_regclass('public.aif_w02_c9k_objects') is null then
    raise exception 'AIF_W02_C9K_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
  -- 되돌리기 순서(2026-11-24 독립 검수 P3): C9k-2는 C9k-1 위에 얹힌다 — C9k-2가 남아 있으면 C9k-1만 되돌리지 않는다(0변경). C9k-2 원복을 먼저 한다.
  if to_regclass('public.aif_w02_c9k2_objects') is not null or to_regclass('public.aif_w02_c9k2_s4_backup') is not null then
    raise exception 'AIF_W02_C9K_ROLLBACK_REFUSED: C9k-2 is applied - roll back C9k-2 first' using errcode = 'P0001';
  end if;
end $$;
lock table public.aif_billing_accounts, public.aif_w02_c9k_map_plan, public.aif_w02_c9k_objects in access exclusive mode nowait;
lock table public.aif_step_billing_targets in share row exclusive mode nowait;
do $$
begin
  if exists (select 1 from public.aif_w02_c9k_map_plan) then
    raise exception 'AIF_W02_C9K_ROLLBACK_REFUSED: mapping plan rows remain — nothing changed' using errcode = 'P0001';
  end if;
  if (select count(*) from public.aif_w02_c9k_objects) <> 10
     or (select fingerprint from public.aif_w02_c9k_objects where object_kind = 'constraint_before' and object_name = 'aif_billing_accounts_user_id_fkey')
        is distinct from 'FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE' then
    raise exception 'AIF_W02_C9K_ROLLBACK_REFUSED: object record invalid' using errcode = 'P0001';
  end if;
  create temporary table qa_c9k_now (object_kind text, object_name text, fingerprint text) on commit drop;
  insert into qa_c9k_now (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('aif_w02_c9k_mapping_guard', 'aif_w02_c9k_target_bind_share', 'aif_w02_c9k_set_mapping')
union all
select 'table', c.relname::text, md5(coalesce(c.relacl::text, '-') || '|' || c.relrowsecurity::text || '|' || c.relforcerowsecurity::text || '|' || pg_get_userbyid(c.relowner)
    || '|' || (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' order by a.attnum)
               from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped)
    || '|' || (select coalesce(string_agg(x.conname || ':' || pg_get_constraintdef(x.oid), ',' order by x.conname), '-') from pg_constraint x where x.conrelid = c.oid))
  from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname in ('aif_w02_c9k_map_plan', 'aif_w02_c9k_objects')
union all
select 'constraint', conname::text, md5(pg_get_constraintdef(oid)) from pg_constraint
  where conrelid = 'public.aif_billing_accounts'::regclass and conname = 'aif_billing_accounts_user_id_fkey'
union all
select 'trigger', tgname::text, md5(tgenabled::text || ':' || pg_get_triggerdef(oid)) from pg_trigger
  where tgname in ('aif_billing_accounts_c9k_guard', 'aif_billing_accounts_c9k_no_truncate', 'aif_step_billing_targets_zc9k_bind_share') and not tgisinternal;
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_c9k_objects where object_kind <> 'constraint_before' except select * from qa_c9k_now)
     or exists (select * from qa_c9k_now except select object_kind, object_name, fingerprint from public.aif_w02_c9k_objects where object_kind <> 'constraint_before')
     or (select count(*) from qa_c9k_now) <> 9 then
    raise exception 'AIF_W02_C9K_ROLLBACK_REFUSED: applied state drift' using errcode = 'P0001';
  end if;
end $$;
drop trigger aif_step_billing_targets_zc9k_bind_share on public.aif_step_billing_targets;
drop trigger aif_billing_accounts_c9k_no_truncate on public.aif_billing_accounts;
drop trigger aif_billing_accounts_c9k_guard on public.aif_billing_accounts;
drop function public.aif_w02_c9k_set_mapping(jsonb);
drop function public.aif_w02_c9k_target_bind_share();
drop function public.aif_w02_c9k_mapping_guard();
do $$
declare v_def text;
begin
  select fingerprint into v_def from public.aif_w02_c9k_objects where object_kind = 'constraint_before' and object_name = 'aif_billing_accounts_user_id_fkey';
  alter table public.aif_billing_accounts drop constraint aif_billing_accounts_user_id_fkey;
  execute format('alter table public.aif_billing_accounts add constraint aif_billing_accounts_user_id_fkey %s', v_def);
  if (select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.aif_billing_accounts'::regclass and conname = 'aif_billing_accounts_user_id_fkey') is distinct from v_def then
    raise exception 'AIF_W02_C9K_ROLLBACK_REFUSED: FK not restored' using errcode = 'P0001';
  end if;
end $$;
drop table public.aif_w02_c9k_map_plan;
drop table public.aif_w02_c9k_objects;
