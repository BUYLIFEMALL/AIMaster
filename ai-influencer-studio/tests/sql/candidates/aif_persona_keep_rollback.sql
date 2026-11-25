-- [P3 원복판] 중앙 정리 함수 member_storage_expired_files를 2026-11-26 운영 원문(0076 적용 상태)으로 되돌린다.
-- 작성 2026-11-26 CC-SNS-01, Master msg_583801fe0ee2. 운영 본문 md5(CR 제거) 9c16f51cae3a25bb623b7e9f47c64df3 와 같아야 한다.
-- 짝: aif_persona_keep_candidate.sql(적용) · aif_persona_keep_postcheck.sql(확인).
create or replace function public.member_storage_expired_files(max_rows integer default 500)
returns table(bucket_id text, name text, user_id uuid)
language sql stable security definer set search_path = ''
as $function$
  with ext as (
    select p.id, pol.retention_days as gen_days, pol.posted_retention_days as post_days
    from public.profiles p cross join lateral public.member_storage_policy(p.id) pol
    where p.retention_exempt and not p.retention_exempt_manual
      and (pol.retention_days is not null or pol.posted_retention_days is not null)
  ), cand as (
    select o.bucket_id, o.name, e.id as uid, o.created_at,
      case when exists (select 1 from public.member_posted_assets m where m.bucket_id = o.bucket_id and m.object_name = o.name)
             or not exists (select 1 from public.storage_posting_tracked_buckets t where t.bucket_id = o.bucket_id)
           then e.post_days else e.gen_days end as days
    from ext e join storage.objects o on o.name like '%' || e.id::text || '%'
    where o.bucket_id <> 'workspace-files' -- 2026-11-15: 워크스페이스는 자체 정리
      and o.bucket_id <> 'mall-builder-private' -- 2026-11-19: 쇼핑몰 거래 서류는 몰 자체 보관
  )
  select c.bucket_id, c.name, c.uid from cand c
  where c.days is not null and c.created_at < now() - make_interval(days => c.days)
  limit max_rows;
$function$;
