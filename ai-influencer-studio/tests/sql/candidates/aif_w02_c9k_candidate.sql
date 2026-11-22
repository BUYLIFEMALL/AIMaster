-- W02-W00 C9k-1 후보(미적용): 청구 계정 매핑 쓰기 입구 단일화(P1) + 사용 중 매핑 보호(P5) + 회원 삭제 restrict(4번) (합성 격리)
-- (2026-11-22, CC-SNS-01, 주인님 결정 2026-11-22 채팅 「C9k 1~4번 추천안」, Master 보고 msg_1393d152686e, 설계 msg_910dc1c68cfa·근거 msg_4141269d5901·msg_4d566748dffa,
--  S5 97617fded 위에 얹음.)
-- ★ 후보다. supabase/migrations/ 밖, 격리 시험 DB에서만 실행. 최상위 BEGIN/COMMIT 없음. 덮어쓰기 0(기존 함수 본문 변경 없음).
-- ★ 범위(C9k-1): 결정 2·3·4번. 결정 1번(재시도 3회·소진 AIF01 RESOLUTION_UNSTABLE)은 청구 판정 함수(S4) 덮어쓰기라 C9k-2로 나눈다.
-- 결정 반영:
--   3번(P1) 매핑(aif_billing_accounts) INSERT/DELETE는 전용 함수 aif_w02_c9k_set_mapping 하나로만. 함수가 (공급자, 계정) 오름차순 결합 잠금 행 FOR UPDATE를 잡은 뒤
--       이 트랜잭션의 「매핑 계획」 행을 남기고, 표의 BEFORE INSERT/DELETE 트리거가 계획이 없으면 AIF_UNPLANNED_MAPPING_WRITE로 거절(소유자 수동 SQL 포함). TRUNCATE도 거절.
--       UPDATE는 기존 S1 불변 트리거 그대로. 직접 DML 권한은 S1부터 service_role까지 회수 상태(변경 없음).
--   2번(P5) 현재 매핑 회원에게 「묘비 아닌 등록부 행」 또는 「열린 비용(reserved·estimated)이 걸린 청구 대상」이 있으면 해제·다른 회원으로 교체를 거절(AIF_MAPPING_IN_USE).
--       일괄 호출은 한 트랜잭션: 하나라도 거절되면 전체 0쓰기(새 잠금 행·계획 행 포함).
--   4번 aif_billing_accounts.user_id FK를 on delete restrict로 바꾼다 → 매핑이 남은 회원의 auth.users 삭제는 23503으로 거절, 해제 뒤에는 삭제 가능.
-- 추가(경합 근거, 2026-11-22 읽기): S2 청구 대상 가드는 매핑을 결합 잠금 없이 읽는다 → 매핑 해제와 대상 기록이 엇갈릴 수 있다.
--   청구 대상 BEFORE INSERT 트리거(이름 순서상 S2 가드 뒤 = 단계 잠금 뒤)에서 결합 잠금 행 FOR SHARE를 잡고 매핑을 다시 확인한다(잠금 순서 단계 → 결합 유지).
-- 잠금: 매핑 함수 = 결합 잠금 행만(오름차순), 회원·작업·단계 잠금 0(P2). 청구 대상 기록 = (S2 가드) 단계 update → (C9k) 결합 share.

do $$
begin
  -- S5 적용 상태 그대로(기록 12행과 지금 지문 양방향 일치)
  if to_regclass('public.aif_w02_s5_objects') is null or (select count(*) from public.aif_w02_s5_objects) <> 12 then
    raise exception 'AIF_W02_C9K_PREREQ_MISSING: S5' using errcode = 'P0001';
  end if;
  create temporary table qa_c9k_s5_now (object_kind text, object_name text, fingerprint text) on commit drop;
  insert into qa_c9k_s5_now (object_kind, object_name, fingerprint)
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
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_s5_objects except select * from qa_c9k_s5_now)
     or exists (select * from qa_c9k_s5_now except select object_kind, object_name, fingerprint from public.aif_w02_s5_objects) then
    raise exception 'AIF_W02_C9K_PREREQ_DRIFT: S5' using errcode = 'P0001';
  end if;
  -- 매핑 표: FK는 아직 cascade 하나, 사용자 트리거는 S1 불변 트리거 하나, 권한은 소유자만
  if (select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.aif_billing_accounts'::regclass and conname = 'aif_billing_accounts_user_id_fkey')
       is distinct from 'FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE'
     or (select count(*) from pg_constraint where conrelid = 'public.aif_billing_accounts'::regclass and contype = 'f') <> 1
     or (select coalesce(string_agg(tgname, ',' order by tgname), '-') from pg_trigger where tgrelid = 'public.aif_billing_accounts'::regclass and not tgisinternal)
       is distinct from 'aif_billing_accounts_immutable'
     or (select coalesce(string_agg(tgname, ',' order by tgname), '-') from pg_trigger where tgrelid = 'public.aif_step_billing_targets'::regclass and not tgisinternal)
       is distinct from 'aif_step_billing_targets_guard'
     or (select coalesce(relacl::text, '-') from pg_class where oid = 'public.aif_billing_accounts'::regclass) is distinct from '{postgres=arwdDxtm/postgres}' then
    raise exception 'AIF_W02_C9K_PREREQ_DRIFT: mapping table' using errcode = 'P0001';
  end if;
  -- C9k 객체가 아직 없을 것
  if to_regclass('public.aif_w02_c9k_map_plan') is not null or to_regclass('public.aif_w02_c9k_objects') is not null
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'aif\_w02\_c9k\_%') then
    raise exception 'AIF_W02_C9K_PREREQ_DRIFT: C9k objects already exist' using errcode = 'P0001';
  end if;
end $$;

-- 매핑 계획: 전용 함수가 이 트랜잭션에서 (공급자, 계정) 결합 잠금 행을 이미 쥐었다는 기록. 함수가 끝나기 전에 지운다.
create table public.aif_w02_c9k_map_plan (
  txid xid8 not null,
  provider text not null,
  account text not null,
  primary key (txid, provider, account)
);

-- 적용 기록: 적용 직후 지문 + 원복용 이전 FK 정의(object_kind = 'constraint_before')
create table public.aif_w02_c9k_objects (
  object_kind text not null check (object_kind in ('function', 'table', 'constraint', 'constraint_before', 'trigger')),
  object_name text not null,
  fingerprint text not null,
  primary key (object_kind, object_name)
);

alter table public.aif_w02_c9k_map_plan enable row level security;
alter table public.aif_w02_c9k_objects enable row level security;
revoke all on public.aif_w02_c9k_map_plan, public.aif_w02_c9k_objects from public, anon, authenticated, service_role;

insert into public.aif_w02_c9k_objects (object_kind, object_name, fingerprint)
select 'constraint_before', conname::text, pg_get_constraintdef(oid) from pg_constraint
  where conrelid = 'public.aif_billing_accounts'::regclass and conname = 'aif_billing_accounts_user_id_fkey';

-- 4번: 매핑이 남은 회원은 auth.users에서 지울 수 없다(관리자 삭제의 「이력 있으면 정지」 흐름과 같음)
alter table public.aif_billing_accounts drop constraint aif_billing_accounts_user_id_fkey;
alter table public.aif_billing_accounts add constraint aif_billing_accounts_user_id_fkey foreign key (user_id) references auth.users(id) on delete restrict;

-- 3번: 매핑 쓰기 경계 — 이 트랜잭션의 계획 행이 없으면 INSERT/DELETE 거절(소유자 수동 SQL·연쇄 포함), TRUNCATE는 항상 거절
create function public.aif_w02_c9k_mapping_guard() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if tg_op = 'TRUNCATE' then
    raise exception 'AIF_UNPLANNED_MAPPING_WRITE: truncate' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.aif_w02_c9k_map_plan p where p.txid = pg_current_xact_id()
                 and p.provider = case when tg_op = 'DELETE' then old.provider else new.provider end
                 and p.account = case when tg_op = 'DELETE' then old.account else new.account end) then
    raise exception 'AIF_UNPLANNED_MAPPING_WRITE' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger aif_billing_accounts_c9k_guard before insert or delete on public.aif_billing_accounts for each row execute function public.aif_w02_c9k_mapping_guard();
create trigger aif_billing_accounts_c9k_no_truncate before truncate on public.aif_billing_accounts for each statement execute function public.aif_w02_c9k_mapping_guard();

-- 경합 보강: 청구 대상 기록은 S2 가드(단계 FOR UPDATE·매핑 확인) 뒤에 결합 잠금 행 FOR SHARE를 잡고 매핑을 다시 확인한다.
-- 이름이 S2 가드(aif_step_billing_targets_guard)보다 뒤라 같은 BEFORE INSERT 안에서 나중에 실행된다(잠금 순서 단계 → 결합).
create function public.aif_w02_c9k_target_bind_share() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  insert into public.aif_billing_bind_locks (provider, account) values (new.provider, new.account) on conflict (provider, account) do nothing;
  perform 1 from public.aif_billing_bind_locks where provider = new.provider and account = new.account for share;
  if not exists (select 1 from public.aif_billing_accounts where provider = new.provider and account = new.account and user_id = new.user_id) then
    raise exception 'AIF_BILLING_TARGET_ACCOUNT_MISMATCH' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger aif_step_billing_targets_zc9k_bind_share before insert on public.aif_step_billing_targets for each row execute function public.aif_w02_c9k_target_bind_share();

-- 2번·3번: 매핑 일괄 쓰기(서버 역할만). p_ops = [{"provider", "account", "user_id"(null이면 해제)}], 1~50개, (공급자, 계정) 중복 금지, 정규형만.
-- 순서: 검증(잠금 전, 실패 시 0쓰기) → (공급자, 계정) 오름차순 결합 잠금 행 FOR UPDATE + 계획 기록 → 같은 순서로 판정·쓰기 → 계획 지움.
-- 결과(항목별): unchanged / bound / unbound / replaced. 거절: AIF_MAPPING_OPS_INVALID(잠금 전) / AIF_MAPPING_IN_USE(전체 되돌림).
create function public.aif_w02_c9k_set_mapping(p_ops jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare o record; v_cur uuid; v_status text; v_res jsonb := '[]'::jsonb; v_n integer; v_d integer;
begin
  if p_ops is null or jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) not between 1 and 50 then
    raise exception 'AIF_MAPPING_OPS_INVALID: shape' using errcode = 'P0001';
  end if;
  if exists (select 1 from jsonb_array_elements(p_ops) e where jsonb_typeof(e) <> 'object'
             or not (e ? 'provider' and e ? 'account' and e ? 'user_id')
             or jsonb_typeof(e->'provider') is distinct from 'string' or jsonb_typeof(e->'account') is distinct from 'string'
             or jsonb_typeof(e->'user_id') not in ('string', 'null') or (select count(*) from jsonb_object_keys(e)) <> 3) then
    raise exception 'AIF_MAPPING_OPS_INVALID: item' using errcode = 'P0001';
  end if;
  select count(*), count(distinct (x.provider, x.account)) into v_n, v_d from jsonb_to_recordset(p_ops) as x(provider text, account text, user_id uuid);
  if v_n <> v_d then raise exception 'AIF_MAPPING_OPS_INVALID: duplicate target' using errcode = 'P0001'; end if;
  if exists (select 1 from jsonb_to_recordset(p_ops) as x(provider text, account text, user_id uuid)
             where length(x.provider) not between 1 and 100 or length(x.account) not between 1 and 200
             or x.provider is distinct from public.aif_w02_s2_canon_provider(x.provider) or x.account is distinct from public.aif_w02_s2_canon_account(x.account)) then
    raise exception 'AIF_MAPPING_OPS_INVALID: noncanonical' using errcode = 'P0001';
  end if;
  for o in select x.provider, x.account from jsonb_to_recordset(p_ops) as x(provider text, account text, user_id uuid) order by 1, 2 loop
    insert into public.aif_billing_bind_locks (provider, account) values (o.provider, o.account) on conflict (provider, account) do nothing;
    perform 1 from public.aif_billing_bind_locks where provider = o.provider and account = o.account for update;
    insert into public.aif_w02_c9k_map_plan (txid, provider, account) values (pg_current_xact_id(), o.provider, o.account);
  end loop;
  for o in select x.provider, x.account, x.user_id from jsonb_to_recordset(p_ops) as x(provider text, account text, user_id uuid) order by 1, 2 loop
    v_cur := null;
    select user_id into v_cur from public.aif_billing_accounts where provider = o.provider and account = o.account;
    if v_cur is not distinct from o.user_id then
      v_status := 'unchanged';
    else
      if v_cur is not null and (
           exists (select 1 from public.aif_binding_signals b where b.provider = o.provider and b.account = o.account and b.user_id = v_cur and b.tombstoned_at is null)
           or exists (select 1 from public.aif_step_billing_targets t join public.aif_budget_entries e on e.step_id = t.step_id and e.attempt = t.attempt
                      where t.provider = o.provider and t.account = o.account and t.user_id = v_cur and e.cost_status in ('reserved', 'estimated'))) then
        raise exception 'AIF_MAPPING_IN_USE: %/%', o.provider, o.account using errcode = 'P0001';
      end if;
      if v_cur is not null then delete from public.aif_billing_accounts where provider = o.provider and account = o.account; end if;
      if o.user_id is not null then insert into public.aif_billing_accounts (provider, account, user_id) values (o.provider, o.account, o.user_id); end if;
      v_status := case when v_cur is null then 'bound' when o.user_id is null then 'unbound' else 'replaced' end;
    end if;
    v_res := v_res || jsonb_build_array(jsonb_build_object('provider', o.provider, 'account', o.account, 'result', v_status));
  end loop;
  delete from public.aif_w02_c9k_map_plan where txid = pg_current_xact_id();
  return jsonb_build_object('results', v_res);
end $$;

revoke all on function public.aif_w02_c9k_mapping_guard(), public.aif_w02_c9k_target_bind_share(), public.aif_w02_c9k_set_mapping(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.aif_w02_c9k_set_mapping(jsonb) to service_role;

-- 적용 직후 기록: 함수 3·표 2·FK 1·트리거 3 지문 — 원복이 같은 질의로 다시 계산해 양방향 대조한다
insert into public.aif_w02_c9k_objects (object_kind, object_name, fingerprint)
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
