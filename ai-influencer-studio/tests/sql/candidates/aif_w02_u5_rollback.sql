-- W02-U5a 후보 원복(미적용) — aif_w02_u5_candidate.sql과 한 벌. U5가 더한 칸·표·함수·제약만 지운다(U1~U4·W01은 그대로).
-- 전제: (가) 실행 도구가 이 파일 전체를 한 트랜잭션으로 감싼다 (나) 원복 전에 새 호출을 막고 실행 중 호출을 비운다.
--   1) 적용 여부 → 2) 단계·근거·기록 표·객체 기록 표 ACCESS EXCLUSIVE NOWAIT(쓰는 중이면 즉시 55P03)
--   → 3) 잔존 U5 상태(늦은 기록 칸·근거의 서버 비용 칸·기록 표 행) 있으면 거절·무변경
--   → 4) 첫 변경 전 객체 대조(A2): 적용 직후 기록(정확히 13개 — 함수 1·제약 5·표 2·칸 5)과 같은 질의로 다시 계산한 지금 지문이 양방향으로 정확히 같을 것.
--      정의·권한·소유자·제약·칸 모양(형식·NOT NULL·기본값·칸 ACL)·표 권한/RLS/정책/트리거/규칙·인덱스·추가 칸에 걸린 인덱스/제약/트리거·
--      섞인 객체(같은 이름 오버로드 등) 중 하나라도 다르면 무변경 거절.
--   → 5) 함수·표·칸·제약 삭제. 트랜잭션 밖이면 2)에서 멈춘다. 최상위 BEGIN/COMMIT 없음.
do $$
begin
  if to_regclass('public.aif_w02_u5_objects') is null then
    raise exception 'AIF_W02_U5_ROLLBACK_REFUSED: candidate is not applied' using errcode = 'P0001';
  end if;
end $$;
lock table public.aif_job_steps, public.aif_completion_evidence, public.aif_late_outcome_events, public.aif_w02_u5_objects in access exclusive mode nowait;
do $$
begin
  if exists (select 1 from public.aif_job_steps where late_outcome is not null or late_asset_id is not null or late_recorded_at is not null)
     or exists (select 1 from public.aif_completion_evidence where server_cost is not null or server_currency is not null)
     or exists (select 1 from public.aif_late_outcome_events) then
    raise exception 'AIF_W02_U5_ROLLBACK_REFUSED: durable U5 state exists — nothing changed' using errcode = 'P0001';
  end if;
  if (select count(*) from public.aif_w02_u5_objects) <> 13 then
    raise exception 'AIF_W02_U5_ROLLBACK_REFUSED: object record invalid' using errcode = 'P0001';
  end if;
  create temporary table qa_u5_now (object_kind text, object_name text, fingerprint text) on commit drop;
  insert into qa_u5_now (object_kind, object_name, fingerprint)
select 'function', p.proname::text, md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'aif_w02_record_late_outcome'
union all
select 'constraint', c.conrelid::regclass::text || '.' || c.conname, md5(pg_get_constraintdef(c.oid))
  from pg_constraint c where c.conrelid in ('public.aif_job_steps'::regclass, 'public.aif_completion_evidence'::regclass)
  and c.conname in ('aif_job_steps_late_outcome_value', 'aif_job_steps_late_fields', 'aif_completion_evidence_server_cost_value',
                    'aif_completion_evidence_server_currency_value', 'aif_completion_evidence_server_cost_pair')
union all
select 'table', c.relname::text, md5(coalesce(c.relacl::text, '-') || '|' || c.relrowsecurity::text || '|' || c.relforcerowsecurity::text || '|' || pg_get_userbyid(c.relowner)
    || '|' || (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text
                 || ':' || coalesce((select pg_get_expr(d.adbin, d.adrelid) from pg_attrdef d where d.adrelid = a.attrelid and d.adnum = a.attnum), '-')
                 || ':' || coalesce(a.attacl::text, '-'), ',' order by a.attnum)
               from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped)
    || '|' || (select coalesce(string_agg(x.conname || ':' || pg_get_constraintdef(x.oid), ',' order by x.conname), '-') from pg_constraint x where x.conrelid = c.oid)
    || '|' || (select coalesce(string_agg(pg_get_indexdef(i.indexrelid), ',' order by pg_get_indexdef(i.indexrelid)), '-') from pg_index i where i.indrelid = c.oid)
    || '|' || (select count(*)::text from pg_policies pl where pl.schemaname = 'public' and pl.tablename = c.relname)
    || '|' || (select count(*)::text from pg_trigger tg where tg.tgrelid = c.oid and not tg.tgisinternal)
    || '|' || (select count(*)::text from pg_rewrite rw where rw.ev_class = c.oid))
  from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname in ('aif_late_outcome_events', 'aif_w02_u5_objects')
union all
-- 추가 칸: 형식·NOT NULL·기본값·칸 권한 + 그 칸에 걸린(칸을 지우면 함께 사라지는) 인덱스·제약·트리거
select 'column', a.attrelid::regclass::text || '.' || a.attname, format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text
    || ':' || coalesce((select pg_get_expr(d.adbin, d.adrelid) from pg_attrdef d where d.adrelid = a.attrelid and d.adnum = a.attnum), '-')
    || ':' || coalesce(a.attacl::text, '-')
    || ':' || md5(coalesce((select string_agg(pg_get_indexdef(i.indexrelid), ',' order by pg_get_indexdef(i.indexrelid)) from pg_index i
                where i.indrelid = a.attrelid and (a.attnum = any(i.indkey::int2[])
                  or coalesce(pg_get_expr(i.indexprs, i.indrelid), '') ~ ('\m' || a.attname || '\M')
                  or coalesce(pg_get_expr(i.indpred, i.indrelid), '') ~ ('\m' || a.attname || '\M'))), '-'))
    || ':' || md5(coalesce((select string_agg(x.conname || '=' || pg_get_constraintdef(x.oid), ',' order by x.conname) from pg_constraint x
                where x.conrelid = a.attrelid and a.attnum = any(x.conkey)), '-'))
    || ':' || md5(coalesce((select string_agg(tg.tgname, ',' order by tg.tgname) from pg_trigger tg
                where tg.tgrelid = a.attrelid and not tg.tgisinternal and a.attnum = any(tg.tgattr::int2[])), '-'))
  from pg_attribute a where not a.attisdropped and (
    (a.attrelid = 'public.aif_job_steps'::regclass and a.attname in ('late_outcome', 'late_asset_id', 'late_recorded_at'))
    or (a.attrelid = 'public.aif_completion_evidence'::regclass and a.attname in ('server_cost', 'server_currency')));
  if exists (select object_kind, object_name, fingerprint from public.aif_w02_u5_objects except select object_kind, object_name, fingerprint from qa_u5_now)
     or exists (select object_kind, object_name, fingerprint from qa_u5_now except select object_kind, object_name, fingerprint from public.aif_w02_u5_objects)
     or (select count(*) from qa_u5_now) <> 13 then
    raise exception 'AIF_W02_U5_ROLLBACK_REFUSED: applied state drift' using errcode = 'P0001';
  end if;
end $$;
drop function public.aif_w02_record_late_outcome(uuid, uuid, integer);
drop table public.aif_late_outcome_events;
alter table public.aif_completion_evidence
  drop constraint aif_completion_evidence_server_cost_pair,
  drop constraint aif_completion_evidence_server_currency_value,
  drop constraint aif_completion_evidence_server_cost_value,
  drop column server_currency,
  drop column server_cost;
alter table public.aif_job_steps
  drop constraint aif_job_steps_late_fields,
  drop constraint aif_job_steps_late_outcome_value,
  drop column late_recorded_at,
  drop column late_asset_id,
  drop column late_outcome;
drop table public.aif_w02_u5_objects;
