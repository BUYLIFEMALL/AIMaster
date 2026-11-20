-- W02-W00 S4 후보 원복(미적용) — aif_w02_s4_candidate.sql과 한 벌. S4 함수·표를 지우고 S1 청구 함수의 실행 권한을 기록값으로 되돌린다.
-- 전제: (가) 실행 도구가 이 파일 전체를 한 트랜잭션으로 감싼다 (나) 원복 전에 S4 청구 호출을 막고 실행 중 호출을 비운다.
--   1) 적용 여부 → 2) S4 표 ACCESS EXCLUSIVE NOWAIT + 청구 원장 SHARE ROW EXCLUSIVE NOWAIT(청구를 쓰는 중이면 즉시 55P03)
--   → 3) 잔존 S4 상태(판정 메모 행) 있으면 거절 — S4가 쓴 청구 원장·충돌 행은 S1 표의 상태라 S1 원복 규칙을 따른다
--   → 4) 첫 변경 전 객체 대조: 기록 7행과 같은 질의로 다시 계산한 지금 지문이 양방향으로 같을 것
--   → 5) S1 청구 함수 service_role 실행 권한 복구 → 결과 ACL = 기록값 확인 → S4 함수·표 삭제. 최상위 BEGIN/COMMIT 없음.
do $$
begin
  if to_regclass('public.aif_w02_s4_objects') is null then
    raise exception 'AIF_W02_S4_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
end $$;
lock table public.aif_w02_s4_line_notes, public.aif_w02_s4_s1_grant_backup, public.aif_w02_s4_objects in access exclusive mode nowait;
lock table public.aif_invoice_lines in share row exclusive mode nowait;
do $$
begin
  if exists (select 1 from public.aif_w02_s4_line_notes) then
    raise exception 'AIF_W02_S4_ROLLBACK_REFUSED: durable S4 state exists — nothing changed' using errcode = 'P0001';
  end if;
  if (select count(*) from public.aif_w02_s4_objects) <> 7 or (select count(*) from public.aif_w02_s4_s1_grant_backup) <> 1 then
    raise exception 'AIF_W02_S4_ROLLBACK_REFUSED: object record invalid' using errcode = 'P0001';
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
     or exists (select * from qa_s4_now except select object_kind, object_name, fingerprint from public.aif_w02_s4_objects)
     or (select count(*) from qa_s4_now) <> 7 then
    raise exception 'AIF_W02_S4_ROLLBACK_REFUSED: applied state drift' using errcode = 'P0001';
  end if;
end $$;
grant execute on function public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) to service_role;
do $$
begin
  if (select proacl::text from pg_proc where oid = 'public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text)'::regprocedure)
     is distinct from (select acl_before from public.aif_w02_s4_s1_grant_backup) then
    raise exception 'AIF_W02_S4_ROLLBACK_REFUSED: S1 grant not restored' using errcode = 'P0001';
  end if;
end $$;
drop function public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text);
drop function public.aif_w02_s4_resolve(text, text, jsonb);
drop function public.aif_w02_s4_keys_ready();
drop table public.aif_w02_s4_line_notes;
drop table public.aif_w02_s4_s1_grant_backup;
drop table public.aif_w02_s4_objects;
