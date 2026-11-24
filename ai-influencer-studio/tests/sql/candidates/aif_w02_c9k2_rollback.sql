-- W02-W00 C9k-2 후보 원복(미적용) — aif_w02_c9k2_candidate.sql과 한 벌. S4 청구 함수를 덮어쓰기 전 정의로 되돌리고 C9k-2 표를 지운다.
-- 전제: (가) 실행 도구가 이 파일 전체를 한 트랜잭션으로 감싼다 (나) 원복 전에 청구 호출을 막고 실행 중 호출을 비운다.
--   1) 적용 여부 → 2) 표 ACCESS EXCLUSIVE NOWAIT → 3) 기록 지문 양방향(3행) → 4) 백업이 S4 기록 지문과 같은지 → 5) 백업 정의로 되돌림·S4 지문 확인 → 6) 표 삭제.
--   최상위 BEGIN/COMMIT 없음.
-- 원장·충돌·비용 행은 그대로 둔다(C9k-2가 만든 판정도 회원 데이터 — 원복은 판정 규칙만 되돌린다).
do $$
begin
  if to_regclass('public.aif_w02_c9k2_objects') is null then
    raise exception 'AIF_W02_C9K2_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
end $$;
lock table public.aif_w02_c9k2_s4_backup, public.aif_w02_c9k2_objects in access exclusive mode nowait;
do $$
declare v_def text;
begin
  create temporary table qa_c9k2_now (object_kind text, object_name text, fingerprint text) on commit drop;
  insert into qa_c9k2_now (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p where p.oid = 'public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text)'::regprocedure
union all
select 'table', c.relname::text, md5(coalesce(c.relacl::text, '-') || '|' || c.relrowsecurity::text || '|' || pg_get_userbyid(c.relowner)
    || '|' || (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' order by a.attnum)
               from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped)
    || '|' || (select coalesce(string_agg(x.conname || ':' || pg_get_constraintdef(x.oid), ',' order by x.conname), '-') from pg_constraint x where x.conrelid = c.oid))
  from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname in ('aif_w02_c9k2_s4_backup', 'aif_w02_c9k2_objects');
  if (select count(*) from public.aif_w02_c9k2_objects) <> 3 or (select count(*) from qa_c9k2_now) <> 3
     or exists (select object_kind, object_name, fingerprint from public.aif_w02_c9k2_objects except select * from qa_c9k2_now)
     or exists (select * from qa_c9k2_now except select object_kind, object_name, fingerprint from public.aif_w02_c9k2_objects) then
    raise exception 'AIF_W02_C9K2_ROLLBACK_REFUSED: applied state drift' using errcode = 'P0001';
  end if;
  if (select count(*) from public.aif_w02_c9k2_s4_backup) <> 1
     or (select fingerprint from public.aif_w02_c9k2_s4_backup)
        is distinct from (select fingerprint from public.aif_w02_s4_objects where object_kind = 'function' and object_name = 'aif_w02_s4_reconcile_invoice_line') then
    raise exception 'AIF_W02_C9K2_ROLLBACK_REFUSED: backup invalid' using errcode = 'P0001';
  end if;
  select definition into v_def from public.aif_w02_c9k2_s4_backup;
  execute v_def;
  if (select md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-') from pg_proc p where p.oid = 'public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text)'::regprocedure)
     is distinct from (select fingerprint from public.aif_w02_c9k2_s4_backup) then
    raise exception 'AIF_W02_C9K2_ROLLBACK_REFUSED: S4 reconcile not restored' using errcode = 'P0001';
  end if;
end $$;
drop table public.aif_w02_c9k2_s4_backup;
drop table public.aif_w02_c9k2_objects;
