-- W02-W00 S5 후보 원복(미적용) — aif_w02_s5_candidate.sql과 한 벌. S5 함수·표를 지우고 S2 등록부 UPDATE 가드를 백업 정의로 복원·확인한다.
-- 전제: (가) 실행 도구가 이 파일 전체를 한 트랜잭션으로 감싼다 (나) 원복 전에 등록·무효화 호출을 막고 실행 중 호출을 비운다.
--   1) 적용 여부 → 2) S5 표 ACCESS EXCLUSIVE NOWAIT + 등록부 SHARE ROW EXCLUSIVE NOWAIT(쓰는 중이면 즉시 55P03)
--   → 3) 잔존 S5 상태(근거·후보·늦은 근거·무효화 기록·계획 행) 있으면 거절 — S5가 등록부에 남긴 등록·무효 표시는 S2 표의 상태
--   → 4) 기록 12행 지문 양방향 → 5) S2 가드 복원(백업 정의 실행) → md5·ACL = 백업값 확인 → 6) S5 함수·표 삭제. 최상위 BEGIN/COMMIT 없음.
do $$
begin
  if to_regclass('public.aif_w02_s5_objects') is null then
    raise exception 'AIF_W02_S5_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
end $$;
lock table public.aif_w02_s5_binding_evidence, public.aif_lookup_candidates, public.aif_late_authority_records, public.aif_w02_s5_invalidations,
  public.aif_w02_s5_invalidation_plan, public.aif_w02_s5_overlay_backup, public.aif_w02_s5_objects in access exclusive mode nowait;
lock table public.aif_binding_signals in share row exclusive mode nowait;
do $$
begin
  if exists (select 1 from public.aif_w02_s5_binding_evidence) or exists (select 1 from public.aif_lookup_candidates) or exists (select 1 from public.aif_late_authority_records)
     or exists (select 1 from public.aif_w02_s5_invalidations) or exists (select 1 from public.aif_w02_s5_invalidation_plan) then
    raise exception 'AIF_W02_S5_ROLLBACK_REFUSED: durable S5 state exists — nothing changed' using errcode = 'P0001';
  end if;
  if (select count(*) from public.aif_w02_s5_objects) <> 12 or (select count(*) from public.aif_w02_s5_overlay_backup where applied_md5 is not null) <> 1 then
    raise exception 'AIF_W02_S5_ROLLBACK_REFUSED: object record invalid' using errcode = 'P0001';
  end if;
  create temporary table qa_s5_now (object_kind text, object_name text, fingerprint text) on commit drop;
  insert into qa_s5_now (object_kind, object_name, fingerprint)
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
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_s5_objects except select * from qa_s5_now)
     or exists (select * from qa_s5_now except select object_kind, object_name, fingerprint from public.aif_w02_s5_objects)
     or (select count(*) from qa_s5_now) <> 12 then
    raise exception 'AIF_W02_S5_ROLLBACK_REFUSED: applied state drift' using errcode = 'P0001';
  end if;
end $$;
do $$
declare b public.aif_w02_s5_overlay_backup;
begin
  select * into b from public.aif_w02_s5_overlay_backup where object_name = 'aif_w02_s2_signal_update_guard';
  execute b.definition;
  if md5(pg_get_functiondef('public.aif_w02_s2_signal_update_guard()'::regprocedure)) is distinct from b.definition_md5
     or (select coalesce(proacl::text, '-') from pg_proc where oid = 'public.aif_w02_s2_signal_update_guard()'::regprocedure) is distinct from b.acl_before then
    raise exception 'AIF_W02_S5_ROLLBACK_REFUSED: S2 guard not restored' using errcode = 'P0001';
  end if;
end $$;
drop function public.aif_w02_s5_invalidate(text, text, text, text, text);
drop function public.aif_w02_s5_register_provider_id(uuid);
drop table public.aif_w02_s5_binding_evidence;
drop table public.aif_lookup_candidates;
drop table public.aif_late_authority_records;
drop table public.aif_w02_s5_invalidations;
drop table public.aif_w02_s5_invalidation_plan;
drop function public.aif_w02_s5_evidence_guard();
drop function public.aif_w02_s5_candidate_guard();
drop table public.aif_w02_s5_overlay_backup;
drop table public.aif_w02_s5_objects;
