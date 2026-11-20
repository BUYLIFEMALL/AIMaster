-- 2026-11-20 30일 정리 「가」안 — 일반 회원(retention_exempt = false로 확인된 회원)의 30일 지난 작업만 후보로 돌려준다.
-- 주인님 채팅 「가부터 해」(CC-BLOG-01). 이 파일은 운영 DB에 아직 적용하지 않았다(적용은 별도 승인).
-- 목적: 앱에서 작업을 앞에서부터 읽고 걸러 내면, 보호 대상(관리자·시험 계정, 프로필 없는 회원) 작업이 앞쪽에 많이 쌓일 때
--       뒤의 일반 작업에 손이 닿지 않는다. 고르기 자체를 DB에서 「명시적 일반 회원」으로 하면 보호 작업 수와 무관하다.
-- 읽기만 하는 함수다(삭제하지 않음). 삭제는 기존처럼 웹앱 크론이 파일 → 기록 순서로 한다.
-- 프로필이 없는 회원은 join에서 빠지므로 후보가 되지 않는다(보호).

create or replace function public.web_crawler_purge_candidates(p_cutoff timestamptz, p_limit integer)
returns table (id uuid, user_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select j.id, j.user_id
  from public.web_crawler_jobs j
  join public.profiles p on p.id = j.user_id
  where p.retention_exempt = false
    and j.created_at < p_cutoff
  order by j.id
  limit least(greatest(coalesce(p_limit, 0), 1), 1000);
$$;

comment on function public.web_crawler_purge_candidates(timestamptz, integer) is
  '30일 정리 후보: retention_exempt = false로 확인된 회원의 created_at < p_cutoff 작업(id 순, 최대 1000). 읽기 전용. 웹앱 크론(service role)만 호출.';

revoke all on function public.web_crawler_purge_candidates(timestamptz, integer) from public, anon, authenticated;
grant execute on function public.web_crawler_purge_candidates(timestamptz, integer) to service_role;
