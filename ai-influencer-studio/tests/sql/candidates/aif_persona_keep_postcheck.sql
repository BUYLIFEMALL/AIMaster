-- [P3 확인 — 읽기 전용] 중앙 정리 함수가 원문/후보 어느 상태인지와 예외 조건 동작을 본다. 아무것도 바꾸지 않는다.
-- 기대: 적용 전 state=original, 적용 뒤 state=candidate, 원복 뒤 다시 original. 그 밖(mixed)이면 멈추고 보고.
-- 지문: 본문($function$ 사이, CR 제거) md5 — 원문 9c16f51cae3a25bb623b7e9f47c64df3 · 후보 b74bac3208eaf8f2bdea8023e728c465
with f as (
  select p.oid, md5(replace(p.prosrc, E'\r', '')) as body_md5, p.prosecdef, p.provolatile, p.proconfig,
         pg_get_userbyid(p.proowner) as owner,
         has_function_privilege('anon', p.oid, 'execute') as x_anon,
         has_function_privilege('authenticated', p.oid, 'execute') as x_auth
  from pg_proc p where p.oid = 'public.member_storage_expired_files(integer)'::regprocedure
), u as (select 'aaaaaaaa-0000-4000-8000-000000000001'::uuid as id, 'bbbbbbbb-0000-4000-8000-000000000002'::uuid as other)
select jsonb_build_object(
  'checked_at', now(),
  'state', case f.body_md5 when '9c16f51cae3a25bb623b7e9f47c64df3' then 'original' when 'b74bac3208eaf8f2bdea8023e728c465' then 'candidate' else 'mixed' end,
  'body_md5', f.body_md5, 'security_definer', f.prosecdef, 'volatility', f.provolatile, 'config', f.proconfig, 'owner', f.owner,
  'exec_anon', f.x_anon, 'exec_authenticated', f.x_auth,
  -- 조건식 자체 대조(합성 경로, 표 접근 0) — 후보 조건: aif-history 이고 '^{정규 소문자 UUID}/library/persona/'
  'own_persona_excluded', (u.id::text || '/library/persona/x/r-y.json') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/library/persona/',
  'other_member_folder_excluded', (u.other::text || '/library/persona/' || u.id::text || '/r-y.json') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/library/persona/',
  'own_root_kept', not ((u.id::text || '/library/x.r-y.json') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/library/persona/'),
  'upper_uuid_kept', not ((upper(u.id::text) || '/library/persona/x.json') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/library/persona/'),
  'current_candidates', (select count(*) from public.member_storage_expired_files(100000)),
  'persona_in_candidates', (select count(*) from public.member_storage_expired_files(100000) c where c.bucket_id = 'aif-history' and c.name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/library/persona/')
) as aif_persona_keep_check
from f, u;
