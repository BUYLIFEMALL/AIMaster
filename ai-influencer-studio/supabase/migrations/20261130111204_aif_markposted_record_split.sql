-- 운영 적용 기록: 2026-11-30 Supabase AIMaster(ref esgxyikcnnvmlhygjkth) migration 20261130111204 aif_markposted_record_split, CC-SNS-01, 주인님 지시 「3진행」.
-- 적용 본문 = 아래 후보 SQL(SHA256 9455D5EB…)과 같음(머리 주석만 다름). 적용 뒤 확인: member_record_posted 1개·service_role만 실행, member_mark_posted 인스타 버킷 자동 등록 제외, 등록 표 앱 역할 쓰기 권한 0(표·열), 등록 표 0행.
-- 게시 표식 기록/버킷 활성화 분리 — 격리 시험 후보 (2026-11-24, CC-SNS-01, Master msg_982702049aef · 설계 docs/DESIGN_20261124_MARKPOSTED_RECORD_ACTIVATE_SPLIT.md v2)
-- ★ 후보이며 운영 마이그레이션이 아니다. 로컬 격리 DB에서만 실행한다.
-- 대상 버킷은 상수 'insta-post-images' 하나(새 설정 표 없음).
-- 1) 새 기록 함수: 대상 버킷만, 프로그램 귀속 필수, 등록 표를 건드리지 않음.
-- 2) 구 RPC member_mark_posted: 계약(서명·반환·표식)은 그대로, 대상 버킷만 자동 등록을 건너뜀 — 다른 버킷은 기존대로 첫 호출 등록.
-- 3) 등록 표 storage_posting_tracked_buckets: 앱 역할(anon·authenticated·service_role)의 쓰기 권한 회수 → 직접 넣어 게이트를 우회할 수 없음.
--    읽기 권한·RLS는 그대로. 등록은 SECURITY DEFINER 함수(소유자)와 관리자 회차의 고정 SQL만.
-- 활성화 RPC는 만들지 않는다(승인 번호 문자열로 실행되는 함수 없음). 활성화는 candidates/markposted_activate_fixed.sql.

create or replace function public.member_record_posted(
  p_user uuid, p_bucket text, p_names text[], p_program text, p_url text default null, p_posted_at timestamptz default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if p_bucket is distinct from 'insta-post-images' then
    raise exception 'AIF_RECORD_BUCKET: 기록 함수는 insta-post-images 전용입니다' using errcode = '22023';
  end if;
  if p_user is null then
    raise exception 'AIF_RECORD_USER' using errcode = '22023';
  end if;
  if p_program is null or btrim(p_program) = '' then
    raise exception 'AIF_RECORD_PROGRAM: 실제 게시 프로그램이 필요합니다' using errcode = '22023';
  end if;
  insert into public.member_posted_assets (bucket_id, object_name, user_id, program_slug, post_url, posted_at)
  select p_bucket, x, p_user, p_program, p_url, coalesce(p_posted_at, now()) from unnest(p_names) x where x is not null and x <> ''
  on conflict (bucket_id, object_name) do update set posted_at = least(public.member_posted_assets.posted_at, excluded.posted_at),
    post_url = coalesce(excluded.post_url, public.member_posted_assets.post_url);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.member_record_posted(uuid, text, text[], text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.member_record_posted(uuid, text, text[], text, text, timestamptz) to service_role;

create or replace function public.member_mark_posted(p_user uuid, p_bucket text, p_names text[], p_program text default null, p_url text default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.member_posted_assets (bucket_id, object_name, user_id, program_slug, post_url)
  select p_bucket, x, p_user, p_program, p_url from unnest(p_names) x where x is not null and x <> ''
  on conflict (bucket_id, object_name) do update set posted_at = least(public.member_posted_assets.posted_at, excluded.posted_at),
    post_url = coalesce(excluded.post_url, public.member_posted_assets.post_url);
  get diagnostics n = row_count;
  -- 게이트 대상 버킷은 자동 등록하지 않는다(관리자 회차의 고정 SQL로만 등록)
  if p_program is not null and p_bucket is distinct from 'insta-post-images' then
    insert into public.storage_posting_tracked_buckets (bucket_id, program_slug) values (p_bucket, p_program) on conflict (bucket_id) do nothing;
  end if;
  return n;
end $$;
revoke all on function public.member_mark_posted(uuid, text, text[], text, text) from public, anon, authenticated;
grant execute on function public.member_mark_posted(uuid, text, text[], text, text) to service_role;

revoke insert, update, delete, truncate on public.storage_posting_tracked_buckets from anon, authenticated, service_role;
-- 표 단위 회수는 열 단위 권한을 지우지 않는다(2026-11-24 Master msg_967eaf00ab1c) — 열 단위 INSERT·UPDATE도 회수
revoke insert (bucket_id, program_slug, since), update (bucket_id, program_slug, since)
  on public.storage_posting_tracked_buckets from anon, authenticated, service_role;
