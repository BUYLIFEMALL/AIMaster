-- W02-W00 S3 후보 원복(미적용) — aif_w02_s3_candidate.sql과 한 벌. S3가 만든 함수 2개·기록 표만 지운다(U1~U5a·S1·S2·W01과 백필이 만든 S2 등록부 행은 그대로).
-- 전제: (가) 실행 도구가 이 파일 전체를 한 트랜잭션으로 감싼다 (나) 원복 전에 백필 호출을 막고 실행 중 호출을 비운다.
--   1) 적용 여부 → 2) S3 기록 표 ACCESS EXCLUSIVE NOWAIT + S2 등록부 SHARE ROW EXCLUSIVE NOWAIT(등록을 쓰는 중이면 즉시 55P03)
--   → 3) 첫 변경 전 객체 대조: 기록 3행과 같은 질의로 다시 계산한 지금 지문이 양방향으로 정확히 같을 것 → 4) 함수·표 삭제. 최상위 BEGIN/COMMIT 없음.
do $$
begin
  if to_regclass('public.aif_w02_s3_objects') is null then
    raise exception 'AIF_W02_S3_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
end $$;
lock table public.aif_w02_s3_objects in access exclusive mode nowait;
lock table public.aif_binding_signals in share row exclusive mode nowait;
do $$
begin
  if (select count(*) from public.aif_w02_s3_objects) <> 3 then
    raise exception 'AIF_W02_S3_ROLLBACK_REFUSED: object record invalid' using errcode = 'P0001';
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
     or exists (select * from qa_s3_now except select object_kind, object_name, fingerprint from public.aif_w02_s3_objects)
     or (select count(*) from qa_s3_now) <> 3 then
    raise exception 'AIF_W02_S3_ROLLBACK_REFUSED: applied state drift' using errcode = 'P0001';
  end if;
end $$;
drop function public.aif_w02_s3_find_unregistered();
drop function public.aif_w02_s3_backfill_attempt(uuid, integer);
drop table public.aif_w02_s3_objects;
