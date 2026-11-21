-- 0107 게시 버킷(mall-builder-applied) 관리자 점검 — 읽기 전용 초안(B2B-M3-ORPHAN-CHECK, 2026-11-21, PLAN_20261119_MAKER_M2_PROPOSALS §20-6-6·§20-9)
-- 실행: SQL 편집기(서버 권한)에서 통째로. 처음 begin read only, 끝 rollback — 쓰기·삭제 0. 삭제문은 일부러 두지 않는다(정리는 결과를 보고 별도 승인).
-- 주기: 주 1회(0107 머리말 「실패 객체는 관리자 점검(주 1회)으로 정리」).
-- 게시 경로(0107 applied_object_ok): <몰 id>/<슬롯 id>.<kid>.<sha256 64>.<서명 앞 32>.jpg — 회원 id가 없으므로 중앙 정리(0076 member_storage_expired_files)의 후보가 되지 않는다.
-- 분류(kind):
--   bad_name        이름이 게시 경로 모양이 아님(정책상 생길 수 없음 — 생기면 조사)
--   no_slot         슬롯 행 없음(슬롯이 상품·제안·몰 삭제로 cascade 삭제된 경우 포함)
--   other_store     이름의 몰 id ≠ 슬롯 몰 id(정책상 생길 수 없음 — 조사)
--   in_progress     슬롯 applying·만료 전(진행 중 — 손대지 않음)
--   uncommitted     슬롯 applying 만료 또는 expired — 쓰기 뒤 commit 실패·결과 모름(되읽기 불일치·응답 유실 포함)
--   other_path      슬롯은 applied인데 확정 경로가 이 객체가 아님(같은 슬롯의 앞선 시도)
--   committed       슬롯 applied이고 확정 경로 = 이 객체
-- 참조(ref): 상품 images·detail_images 어느 칸의 url이 이 객체 공개 주소로 끝나는가(분양 복사 상품 포함 — 전체 상품 표).
-- 삭제 후보(cleanup_candidate) = kind in (no_slot, uncommitted, other_path) and 참조 없음 and 만든 지 1일 지남.
--   committed인데 참조 없음(되돌리기·사진 교체)은 「retired」로 보고만 한다 — 상품 사진 최소 1년 보관(DESIGN_20261119_MALL_STORAGE_CENTRAL_USAGE) 결정 전 삭제 0.

begin transaction read only;

-- 공용 분류 CTE(_applied_objects)는 읽기 전용 트랜잭션이라 임시 view를 만들 수 없어(CREATE 금지) 질의마다 같은 글로 반복한다.

-- 1) 요약: 분류 × 참조 × 1일 경과
with obj as (
  select o.id, o.name, o.created_at, nullif(o.metadata ->> 'size', '')::bigint as size,
         regexp_match(o.name, '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([a-z0-9]{1,16})\.([0-9a-f]{64})\.([0-9a-f]{32})\.jpg$') as m
  from storage.objects o
  where o.bucket_id = 'mall-builder-applied'
), parsed as (
  select obj.*, (m[1])::uuid as name_store, (m[2])::uuid as apply_id, m[3] as kid, m[4] as sha256
  from obj
), refs as (
  select distinct split_part(e.v ->> 'url', '/storage/v1/object/public/mall-builder-applied/', 2) as name
  from public.mall_builder_products p
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(p.images) = 'array' then p.images else '[]'::jsonb end
    || case when jsonb_typeof(p.detail_images) = 'array' then p.detail_images else '[]'::jsonb end
  ) e(v)
  where jsonb_typeof(e.v) = 'object' and (e.v ->> 'url') like '%/storage/v1/object/public/mall-builder-applied/%'
),
_applied_objects as (
select pa.id, pa.name, pa.created_at, pa.size, pa.name_store, pa.apply_id, pa.kid, pa.sha256,
       s.status as slot_status, s.until as slot_until, s.path as slot_path, s.sha256 as slot_sha256, s.size as slot_size,
       s.proposal_id, s.product_id, s.store_id as slot_store,
       case
         when pa.m is null then 'bad_name'
         when s.id is null then 'no_slot'
         when s.store_id <> pa.name_store then 'other_store'
         when s.status = 'applied' and s.path = pa.name then 'committed'
         when s.status = 'applied' then 'other_path'
         when s.status = 'applying' and s.until > now() then 'in_progress'
         else 'uncommitted'
       end as kind,
       exists (select 1 from refs r where r.name = pa.name) as referenced
from parsed pa
left join public.mall_builder_photo_apply_slots s on s.id = pa.apply_id
)
select kind, referenced, (created_at < now() - interval '1 day') as older_than_1d,
       count(*) as objects, coalesce(sum(size), 0) as bytes
from _applied_objects
group by 1, 2, 3
order by 1, 2, 3;

-- 2) 삭제 후보(보고만): 미확정·슬롯 없음·같은 슬롯 다른 경로, 참조 없음, 1일 지남
with obj as (
  select o.id, o.name, o.created_at, nullif(o.metadata ->> 'size', '')::bigint as size,
         regexp_match(o.name, '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([a-z0-9]{1,16})\.([0-9a-f]{64})\.([0-9a-f]{32})\.jpg$') as m
  from storage.objects o
  where o.bucket_id = 'mall-builder-applied'
), parsed as (
  select obj.*, (m[1])::uuid as name_store, (m[2])::uuid as apply_id, m[3] as kid, m[4] as sha256
  from obj
), refs as (
  select distinct split_part(e.v ->> 'url', '/storage/v1/object/public/mall-builder-applied/', 2) as name
  from public.mall_builder_products p
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(p.images) = 'array' then p.images else '[]'::jsonb end
    || case when jsonb_typeof(p.detail_images) = 'array' then p.detail_images else '[]'::jsonb end
  ) e(v)
  where jsonb_typeof(e.v) = 'object' and (e.v ->> 'url') like '%/storage/v1/object/public/mall-builder-applied/%'
),
_applied_objects as (
select pa.id, pa.name, pa.created_at, pa.size, pa.name_store, pa.apply_id, pa.kid, pa.sha256,
       s.status as slot_status, s.until as slot_until, s.path as slot_path, s.sha256 as slot_sha256, s.size as slot_size,
       s.proposal_id, s.product_id, s.store_id as slot_store,
       case
         when pa.m is null then 'bad_name'
         when s.id is null then 'no_slot'
         when s.store_id <> pa.name_store then 'other_store'
         when s.status = 'applied' and s.path = pa.name then 'committed'
         when s.status = 'applied' then 'other_path'
         when s.status = 'applying' and s.until > now() then 'in_progress'
         else 'uncommitted'
       end as kind,
       exists (select 1 from refs r where r.name = pa.name) as referenced
from parsed pa
left join public.mall_builder_photo_apply_slots s on s.id = pa.apply_id
)
select name, kind, created_at, size, slot_status, proposal_id, product_id
from _applied_objects
where kind in ('no_slot', 'uncommitted', 'other_path') and not referenced and created_at < now() - interval '1 day'
order by created_at
limit 500;

-- 3) 조사 필요(정책상 생기면 안 됨): 이름 모양 이상·몰 불일치, 또는 미확정인데 상품이 참조(commit 우회 의심)
with obj as (
  select o.id, o.name, o.created_at, nullif(o.metadata ->> 'size', '')::bigint as size,
         regexp_match(o.name, '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([a-z0-9]{1,16})\.([0-9a-f]{64})\.([0-9a-f]{32})\.jpg$') as m
  from storage.objects o
  where o.bucket_id = 'mall-builder-applied'
), parsed as (
  select obj.*, (m[1])::uuid as name_store, (m[2])::uuid as apply_id, m[3] as kid, m[4] as sha256
  from obj
), refs as (
  select distinct split_part(e.v ->> 'url', '/storage/v1/object/public/mall-builder-applied/', 2) as name
  from public.mall_builder_products p
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(p.images) = 'array' then p.images else '[]'::jsonb end
    || case when jsonb_typeof(p.detail_images) = 'array' then p.detail_images else '[]'::jsonb end
  ) e(v)
  where jsonb_typeof(e.v) = 'object' and (e.v ->> 'url') like '%/storage/v1/object/public/mall-builder-applied/%'
),
_applied_objects as (
select pa.id, pa.name, pa.created_at, pa.size, pa.name_store, pa.apply_id, pa.kid, pa.sha256,
       s.status as slot_status, s.until as slot_until, s.path as slot_path, s.sha256 as slot_sha256, s.size as slot_size,
       s.proposal_id, s.product_id, s.store_id as slot_store,
       case
         when pa.m is null then 'bad_name'
         when s.id is null then 'no_slot'
         when s.store_id <> pa.name_store then 'other_store'
         when s.status = 'applied' and s.path = pa.name then 'committed'
         when s.status = 'applied' then 'other_path'
         when s.status = 'applying' and s.until > now() then 'in_progress'
         else 'uncommitted'
       end as kind,
       exists (select 1 from refs r where r.name = pa.name) as referenced
from parsed pa
left join public.mall_builder_photo_apply_slots s on s.id = pa.apply_id
)
select name, kind, referenced, created_at, slot_status, slot_store, name_store
from _applied_objects
where kind in ('bad_name', 'other_store')
   or (kind in ('no_slot', 'uncommitted', 'other_path', 'in_progress') and referenced)
order by created_at
limit 500;

-- 4) 확정이지만 상품 미참조(retired — 보관, 삭제 후보 아님)
with obj as (
  select o.id, o.name, o.created_at, nullif(o.metadata ->> 'size', '')::bigint as size,
         regexp_match(o.name, '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([a-z0-9]{1,16})\.([0-9a-f]{64})\.([0-9a-f]{32})\.jpg$') as m
  from storage.objects o
  where o.bucket_id = 'mall-builder-applied'
), parsed as (
  select obj.*, (m[1])::uuid as name_store, (m[2])::uuid as apply_id, m[3] as kid, m[4] as sha256
  from obj
), refs as (
  select distinct split_part(e.v ->> 'url', '/storage/v1/object/public/mall-builder-applied/', 2) as name
  from public.mall_builder_products p
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(p.images) = 'array' then p.images else '[]'::jsonb end
    || case when jsonb_typeof(p.detail_images) = 'array' then p.detail_images else '[]'::jsonb end
  ) e(v)
  where jsonb_typeof(e.v) = 'object' and (e.v ->> 'url') like '%/storage/v1/object/public/mall-builder-applied/%'
),
_applied_objects as (
select pa.id, pa.name, pa.created_at, pa.size, pa.name_store, pa.apply_id, pa.kid, pa.sha256,
       s.status as slot_status, s.until as slot_until, s.path as slot_path, s.sha256 as slot_sha256, s.size as slot_size,
       s.proposal_id, s.product_id, s.store_id as slot_store,
       case
         when pa.m is null then 'bad_name'
         when s.id is null then 'no_slot'
         when s.store_id <> pa.name_store then 'other_store'
         when s.status = 'applied' and s.path = pa.name then 'committed'
         when s.status = 'applied' then 'other_path'
         when s.status = 'applying' and s.until > now() then 'in_progress'
         else 'uncommitted'
       end as kind,
       exists (select 1 from refs r where r.name = pa.name) as referenced
from parsed pa
left join public.mall_builder_photo_apply_slots s on s.id = pa.apply_id
)
select name, created_at, size, proposal_id, product_id
from _applied_objects
where kind = 'committed' and not referenced
order by created_at
limit 500;

-- 5) 확정 슬롯인데 객체가 없음(상품이 깨진 사진을 가리킬 수 있음)
select s.id as apply_id, s.store_id, s.product_id, s.proposal_id, s.path, s.decided_at
from public.mall_builder_photo_apply_slots s
where s.status = 'applied'
  and not exists (select 1 from storage.objects o where o.bucket_id = 'mall-builder-applied' and o.name = s.path)
order by s.decided_at
limit 500;

-- 6) 확정 슬롯의 sha256·크기와 객체 메타데이터 크기 대조(크기만 — 내용 해시는 SQL로 못 읽음, 되읽기는 commit 전에 서버가 했음)
with obj as (
  select o.id, o.name, o.created_at, nullif(o.metadata ->> 'size', '')::bigint as size,
         regexp_match(o.name, '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([a-z0-9]{1,16})\.([0-9a-f]{64})\.([0-9a-f]{32})\.jpg$') as m
  from storage.objects o
  where o.bucket_id = 'mall-builder-applied'
), parsed as (
  select obj.*, (m[1])::uuid as name_store, (m[2])::uuid as apply_id, m[3] as kid, m[4] as sha256
  from obj
), refs as (
  select distinct split_part(e.v ->> 'url', '/storage/v1/object/public/mall-builder-applied/', 2) as name
  from public.mall_builder_products p
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(p.images) = 'array' then p.images else '[]'::jsonb end
    || case when jsonb_typeof(p.detail_images) = 'array' then p.detail_images else '[]'::jsonb end
  ) e(v)
  where jsonb_typeof(e.v) = 'object' and (e.v ->> 'url') like '%/storage/v1/object/public/mall-builder-applied/%'
),
_applied_objects as (
select pa.id, pa.name, pa.created_at, pa.size, pa.name_store, pa.apply_id, pa.kid, pa.sha256,
       s.status as slot_status, s.until as slot_until, s.path as slot_path, s.sha256 as slot_sha256, s.size as slot_size,
       s.proposal_id, s.product_id, s.store_id as slot_store,
       case
         when pa.m is null then 'bad_name'
         when s.id is null then 'no_slot'
         when s.store_id <> pa.name_store then 'other_store'
         when s.status = 'applied' and s.path = pa.name then 'committed'
         when s.status = 'applied' then 'other_path'
         when s.status = 'applying' and s.until > now() then 'in_progress'
         else 'uncommitted'
       end as kind,
       exists (select 1 from refs r where r.name = pa.name) as referenced
from parsed pa
left join public.mall_builder_photo_apply_slots s on s.id = pa.apply_id
)
select a.name, a.size as object_size, a.slot_size
from _applied_objects a
where a.kind = 'committed' and a.size is not null and a.slot_size is distinct from a.size
limit 500;

-- 7) 상품이 게시 버킷 주소를 가리키는데 객체 또는 확정 슬롯이 없음
select p.id as product_id, p.store_id, e.v ->> 'url' as url
from public.mall_builder_products p
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(p.images) = 'array' then p.images else '[]'::jsonb end
  || case when jsonb_typeof(p.detail_images) = 'array' then p.detail_images else '[]'::jsonb end
) e(v)
where jsonb_typeof(e.v) = 'object' and (e.v ->> 'url') like '%/storage/v1/object/public/mall-builder-applied/%'
  and (
    not exists (select 1 from storage.objects o where o.bucket_id = 'mall-builder-applied'
                and o.name = split_part(e.v ->> 'url', '/storage/v1/object/public/mall-builder-applied/', 2))
    or not exists (select 1 from public.mall_builder_photo_apply_slots s where s.status = 'applied'
                   and s.path = split_part(e.v ->> 'url', '/storage/v1/object/public/mall-builder-applied/', 2))
  )
limit 500;

rollback;
