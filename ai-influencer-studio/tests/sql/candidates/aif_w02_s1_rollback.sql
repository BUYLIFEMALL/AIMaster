-- W02-W00 S1 후보 원복(미적용) — aif_w02_s1_candidate.sql과 한 벌. S1이 만든 표·함수·트리거만 지운다(U1~U5a·W01은 그대로).
-- 전제: (가) 실행 도구가 이 파일 전체를 한 트랜잭션으로 감싼다 (나) 원복 전에 새 호출을 막고 실행 중 호출을 비운다.
--   1) 적용 여부 → 2) 매핑·원장·충돌·객체 기록 표 ACCESS EXCLUSIVE NOWAIT(쓰는 중이면 즉시 55P03)
--   → 3) 잔존 S1 상태(매핑·결합 잠금 행·시험 대역·청구 원장·충돌 근거 행) 있으면 거절·무변경 — applied로 confirmed가 된 예약 행은 U1 원장 값이라 원복이 되돌리지 않는다(원장 행이 남아 있으면 이미 거절됨)
--   → 4) 첫 변경 전 객체 대조: 기록 9행(함수 3·표 6)과 같은 질의로 다시 계산한 지금 지문이 양방향으로 정확히 같을 것(정의·권한·소유자·칸·기본값·칸 ACL·제약·인덱스·정책·트리거 정의·규칙)
--   → 5) 함수·표 삭제. 트랜잭션 밖이면 2)에서 멈춘다. 최상위 BEGIN/COMMIT 없음.
do $$
begin
  if to_regclass('public.aif_w02_s1_objects') is null then
    raise exception 'AIF_W02_S1_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
end $$;
lock table public.aif_billing_accounts, public.aif_billing_bind_locks, public.aif_w02_s1_signal_standin, public.aif_invoice_lines, public.aif_cost_conflicts, public.aif_w02_s1_objects in access exclusive mode nowait;
do $$
begin
  if exists (select 1 from public.aif_billing_accounts) or exists (select 1 from public.aif_billing_bind_locks) or exists (select 1 from public.aif_w02_s1_signal_standin)
     or exists (select 1 from public.aif_invoice_lines) or exists (select 1 from public.aif_cost_conflicts) then
    raise exception 'AIF_W02_S1_ROLLBACK_REFUSED: durable S1 state exists — nothing changed' using errcode = 'P0001';
  end if;
  if (select count(*) from public.aif_w02_s1_objects) <> 9 then
    raise exception 'AIF_W02_S1_ROLLBACK_REFUSED: object record invalid' using errcode = 'P0001';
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
     or exists (select * from qa_s1_now except select object_kind, object_name, fingerprint from public.aif_w02_s1_objects)
     or (select count(*) from qa_s1_now) <> 9 then
    raise exception 'AIF_W02_S1_ROLLBACK_REFUSED: applied state drift' using errcode = 'P0001';
  end if;
end $$;
drop function public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text);
drop function public.aif_w02_resolve_invoice_signals(text, text, jsonb);
drop table public.aif_cost_conflicts;
drop table public.aif_invoice_lines;
drop table public.aif_w02_s1_signal_standin;
drop table public.aif_billing_bind_locks;
drop table public.aif_billing_accounts;
drop function public.aif_w02_s1_row_immutable();
drop table public.aif_w02_s1_objects;
