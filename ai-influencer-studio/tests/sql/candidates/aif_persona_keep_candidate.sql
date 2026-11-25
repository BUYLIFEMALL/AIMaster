-- [P3 후보 — 운영 미적용] 중앙 정리 함수에서 「AI 인플루언서 페르소나 폴더」만 정리 대상에서 뺀다.
-- 작성 2026-11-26 CC-SNS-01, 주인님 「ㄴ으로 하고 회원이 지울 때까지 보관해」, Master msg_583801fe0ee2(준비만, 운영 적용은 별도 배정).
-- 바꾸는 것: member_storage_expired_files의 cand 조건에 한 줄 추가 — 버킷 aif-history 이고 이름이 「그 회원 자신의 번호/library/persona/」로 시작하는 파일만 제외.
-- 그대로 두는 것: 다른 버킷(같은 회원 번호가 들어 있어도), 같은 버킷의 장소·프롬프트(루트 library/{항목}.…), history/·videos/ 등 나머지,
--   다른 회원 폴더 안의 파일(이름에 이 회원 번호가 들어 있어도 접두가 다르면 정리 대상 그대로), 0073·0076 예외, 보관 기간 판정.
-- 원복: aif_persona_keep_rollback.sql(운영 원문 md5 9c16f51c…). 확인: aif_persona_keep_postcheck.sql.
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
      and not (o.bucket_id = 'aif-history' and starts_with(o.name, e.id::text || '/library/persona/')) -- 2026-11-26: 인플루언서 페르소나는 회원이 지울 때까지 보관
  )
  select c.bucket_id, c.name, c.uid from cand c
  where c.days is not null and c.created_at < now() - make_interval(days => c.days)
  limit max_rows;
$function$;
