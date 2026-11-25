-- AI 인플루언서 — 페르소나·소재 버전 기록 표와 잠금 함수 (2026-11-25, CC-SNS-01).
-- 근거: 주인님 「ㄴ으로 하고 회원이 지울 때까지 보관해」·「지금 해보자」, Master AIF-PERSONA-DDL-LOCAL(msg_01bf09d34654),
--       설계 docs/DESIGN_20261125_PERSONA_RETENTION.md §8-9·§8-10(342ee4a35).
-- ★ 아직 적용하지 않음 — 운영 적용은 0077 → D2 → 글 저장 표 → v1.38 뒤 Master 순번 + 주인님 확인 창. 앱 연결 0(이 파일만으로 앱 동작 변화 없음).
-- 구성
--   aif_library_items    회원+항목의 현재 버전·상태·현재 파일 경로(진실의 원천). 행은 회원 탈퇴 때만 지워진다(deleted 행 영구 보존).
--   aif_library_requests 요청별 준비/커밋/폐기 상태·지문·결과·임시(staged) 경로·업로드 종료 기록·회수 상태. 기간으로 지우지 않는다.
-- 권한: 두 표 모두 RLS 켬 + 정책 없음 + anon·authenticated 권한 회수 → 서버(service_role)만. 함수 실행도 service_role만.
-- 원자성: 커밋·폐기는 같은 요청 행을 for update로 잠그고, 항목 CAS와 요청 전환을 한 함수(한 트랜잭션) 안에서 한다.
--         새 항목 예약(50개 상한)은 회원 단위 advisory 잠금 안에서 센다.

create table if not exists public.aif_library_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  kind text not null check (kind in ('persona', 'place', 'prompt')),
  rev integer not null check (rev >= 1),
  state text not null check (state in ('active', 'deleted')),
  current_json_path text,
  current_photo_path text,
  created_request_id uuid not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (state = 'deleted' or current_json_path is not null)
);

create table if not exists public.aif_library_requests (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  item_id uuid not null,
  op text not null check (op in ('create', 'save', 'delete', 'migrate')),
  kind text not null check (kind in ('persona', 'place', 'prompt')),
  base_rev integer not null default 0,
  result_rev integer,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  status text not null default 'prepared' check (status in ('prepared', 'committed', 'aborted')),
  abort_reason text,
  photo_mode text not null check (photo_mode in ('none', 'keep', 'remove', 'new')),
  staged_json_path text,
  staged_photo_path text,
  json_upload text check (json_upload in ('started', 'finished', 'failed')),
  photo_upload text check (photo_upload in ('started', 'finished', 'failed')),
  json_reclaim text not null default 'none' check (json_reclaim in ('none', 'pending', 'done')),
  photo_reclaim text not null default 'none' check (photo_reclaim in ('none', 'pending', 'done')),
  superseded_json_path text,
  superseded_photo_path text,
  -- 밀려난 JSON·사진은 경로마다 따로 회수 완료(한쪽 실패 시 다른 쪽 상태에 영향 없음) — 시도 2, Mac 반례 3
  superseded_json_reclaim text not null default 'none' check (superseded_json_reclaim in ('none', 'pending', 'done')),
  superseded_photo_reclaim text not null default 'none' check (superseded_photo_reclaim in ('none', 'pending', 'done')),
  superseded_at timestamptz,
  source_generation jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, request_id)
);
create index if not exists aif_library_requests_prepared_idx on public.aif_library_requests (created_at) where status = 'prepared';
create index if not exists aif_library_requests_reclaim_idx on public.aif_library_requests (user_id)
  where json_reclaim = 'pending' or photo_reclaim = 'pending' or superseded_json_reclaim = 'pending' or superseded_photo_reclaim = 'pending';
-- staged 경로는 한 요청에만 귀속(재사용 0) — 시도 2, Mac 반례 1. 경로에는 그 요청 번호가 들어가야 한다(prepare에서 검사).
create unique index if not exists aif_library_requests_staged_json_uq on public.aif_library_requests (user_id, staged_json_path) where staged_json_path is not null;
create unique index if not exists aif_library_requests_staged_photo_uq on public.aif_library_requests (user_id, staged_photo_path) where staged_photo_path is not null;

alter table public.aif_library_items enable row level security;
alter table public.aif_library_requests enable row level security;
revoke all on public.aif_library_items from anon, authenticated;
revoke all on public.aif_library_requests from anon, authenticated;
grant all on public.aif_library_items to service_role;
grant all on public.aif_library_requests to service_role;

-- staged 경로 규약(시도 3, Master msg_a4d780f6743d) — 회원·종류·항목·요청(소문자 정규 UUID)으로 정해지는 경로 **하나**만 허용.
--   persona JSON  {회원}/library/persona/{항목}/r-{요청}.json      persona 사진  {회원}/library/persona/{항목}/p-{요청}.{jpg|png|webp}
--   place·prompt  {회원}/library/{항목}.r-{요청}.json               사진          {회원}/library/{항목}.p-{요청}.{jpg|png|webp}
--   JSON은 r-·.json, 사진은 p-·이미지 확장자라 두 역할 사이 재사용이 불가능하다. place·prompt는 지금처럼 루트(일반 보관), persona만 전용 폴더.
create or replace function public.aif_library_staged_ok(p_user uuid, p_kind text, p_item uuid, p_request uuid, p_role text, p_path text) returns boolean
language sql immutable set search_path = public as $$
  select case
    when p_path is null then true
    when p_user is null or p_kind is null or p_item is null or p_request is null or p_role is null then false
    when p_role = 'json' then p_path = case when p_kind = 'persona'
      then p_user::text || '/library/persona/' || p_item::text || '/r-' || p_request::text || '.json'
      else p_user::text || '/library/' || p_item::text || '.r-' || p_request::text || '.json' end
    when p_role = 'photo' then p_path in (
      select (case when p_kind = 'persona'
        then p_user::text || '/library/persona/' || p_item::text || '/p-' || p_request::text
        else p_user::text || '/library/' || p_item::text || '.p-' || p_request::text end) || '.' || e
      from unnest(array['jpg', 'png', 'webp']) e)
    else false end;
$$;

/** 준비: 요청 행을 prepared로 만든다(업로드 전). 같은 (회원, 요청 ID)가 있으면 지문을 비교해 처음 결과를 돌려준다. */
create or replace function public.aif_library_prepare(
  p_user uuid, p_request uuid, p_item uuid, p_op text, p_kind text, p_base_rev integer, p_fingerprint text,
  p_photo_mode text, p_staged_json text, p_staged_photo text, p_legacy_ids uuid[] default '{}', p_source jsonb default null
) returns jsonb
language plpgsql set search_path = public as $$
declare
  r public.aif_library_requests;
  it public.aif_library_items;
  used integer;
begin
  -- 빈 값·작업별 허용 조합(시도 3): 비교가 null이 되어 검사를 지나가는 일이 없도록 먼저 is null로 거른다
  if p_user is null or p_request is null or p_item is null or p_op is null or p_kind is null or p_photo_mode is null or p_fingerprint is null
     or p_op not in ('create', 'save', 'delete', 'migrate') or p_kind not in ('persona', 'place', 'prompt')
     or (p_op in ('save', 'delete') and p_base_rev is null)
     or (p_op in ('create', 'migrate') and p_photo_mode not in ('none', 'new'))
     or (p_op = 'save' and p_photo_mode not in ('keep', 'remove', 'new'))
     or (p_op = 'delete' and p_photo_mode <> 'none')
     or (p_op = 'migrate' and p_kind <> 'persona')
     or ((p_op = 'delete') <> (p_staged_json is null))
     or ((p_photo_mode = 'new') <> (p_staged_photo is not null)) then
    raise exception 'AIF_LIBRARY_BAD_INPUT' using errcode = '22023';
  end if;
  if not public.aif_library_staged_ok(p_user, p_kind, p_item, p_request, 'json', p_staged_json)
     or not public.aif_library_staged_ok(p_user, p_kind, p_item, p_request, 'photo', p_staged_photo) then
    raise exception 'AIF_LIBRARY_BAD_PATH' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('aif_library'), hashtext(p_user::text));

  select * into r from public.aif_library_requests where user_id = p_user and request_id = p_request;
  if found then
    if r.fingerprint <> p_fingerprint then return jsonb_build_object('status', 'fingerprint_mismatch'); end if;
    return jsonb_build_object('status', r.status, 'replay', true, 'result_rev', r.result_rev, 'reason', r.abort_reason);
  end if;

  select * into it from public.aif_library_items where user_id = p_user and id = p_item;
  if p_op in ('create', 'migrate') then
    if found then return jsonb_build_object('status', 'conflict', 'reason', 'exists'); end if;
    if p_op = 'create' then
      select (select count(*) from public.aif_library_items i where i.user_id = p_user and i.state = 'active')
           + (select count(*) from public.aif_library_requests q where q.user_id = p_user and q.status = 'prepared' and q.op = 'create')
           + (select count(*) from (select distinct x from unnest(coalesce(p_legacy_ids, '{}')) x) l
              where not exists (select 1 from public.aif_library_items i where i.user_id = p_user and i.id = l.x))
        into used;
      if used >= 50 then return jsonb_build_object('status', 'limit'); end if;
    end if;
  else
    if not found then return jsonb_build_object('status', 'conflict', 'reason', 'missing'); end if;
    if it.state <> 'active' then return jsonb_build_object('status', 'conflict', 'reason', 'deleted'); end if;
    if it.kind <> p_kind then return jsonb_build_object('status', 'conflict', 'reason', 'kind'); end if;
    if it.rev <> p_base_rev then return jsonb_build_object('status', 'conflict', 'reason', 'rev', 'current_rev', it.rev); end if;
  end if;

  insert into public.aif_library_requests (user_id, request_id, item_id, op, kind, base_rev, fingerprint, photo_mode, staged_json_path, staged_photo_path, source_generation)
  values (p_user, p_request, p_item, p_op, p_kind, coalesce(p_base_rev, 0), p_fingerprint, p_photo_mode, p_staged_json, p_staged_photo, p_source);
  return jsonb_build_object('status', 'prepared');
end;
$$;

/** 업로드 상태 기록 — 전이는 없음 → started → finished|failed 한 방향뿐(역전·중복 진행 0, 시도 2·Mac 반례 2).
 *  started는 prepared이고 아직 기록이 없을 때만 적용(폐기 뒤 시작 0, 두 번째 진행 0). finished·failed는 started 다음에만(폐기 뒤에도 기록은 받음).
 *  응답 {status: 요청 상태, applied: 이번에 바뀌었나, upload: 지금 값} — 같은 결과 재전송은 applied=false로 같은 값. */
create or replace function public.aif_library_mark_upload(p_user uuid, p_request uuid, p_which text, p_state text) returns jsonb
language plpgsql set search_path = public as $$
declare
  r public.aif_library_requests;
  cur text;
  ok boolean;
begin
  if p_user is null or p_request is null or p_which is null or p_state is null
     or p_which not in ('json', 'photo') or p_state not in ('started', 'finished', 'failed') then raise exception 'AIF_LIBRARY_BAD_INPUT' using errcode = '22023'; end if;
  select * into r from public.aif_library_requests where user_id = p_user and request_id = p_request for update;
  if not found then return jsonb_build_object('status', 'missing', 'applied', false, 'upload', null); end if;
  if (p_which = 'json' and r.staged_json_path is null) or (p_which = 'photo' and r.staged_photo_path is null) then
    return jsonb_build_object('status', r.status, 'applied', false, 'upload', null);
  end if;
  cur := case p_which when 'json' then r.json_upload else r.photo_upload end;
  -- cur가 null이면 비교가 null이 되므로 coalesce로 false를 확정(빠지면 started 없이 finished가 적용됨 — R3이 잡은 결함)
  ok := coalesce((p_state = 'started' and cur is null and r.status = 'prepared') or (p_state in ('finished', 'failed') and cur = 'started'), false);
  if not ok then return jsonb_build_object('status', r.status, 'applied', false, 'upload', cur); end if;
  if p_which = 'json' then update public.aif_library_requests set json_upload = p_state, updated_at = now() where user_id = p_user and request_id = p_request;
  else update public.aif_library_requests set photo_upload = p_state, updated_at = now() where user_id = p_user and request_id = p_request; end if;
  return jsonb_build_object('status', r.status, 'applied', true, 'upload', p_state);
end;
$$;

/** 커밋: 요청 행 잠금 → prepared일 때만 항목 CAS → 성공이면 committed, 실패면 같은 트랜잭션에서 aborted + staged 회수 pending. */
create or replace function public.aif_library_commit(p_user uuid, p_request uuid) returns jsonb
language plpgsql set search_path = public as $$
declare
  r public.aif_library_requests;
  it public.aif_library_items;
  new_photo text;
  old_json text; old_photo text;
  reason text := null;
begin
  select * into r from public.aif_library_requests where user_id = p_user and request_id = p_request for update;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  if r.status <> 'prepared' then return jsonb_build_object('status', r.status, 'result_rev', r.result_rev, 'reason', r.abort_reason); end if;

  -- 필요한 JSON과 새 사진의 업로드가 finished로 기록되기 전에는 커밋하지 않는다(시도 2·Mac 반례 2). 실패 기록이면 같은 트랜잭션에서 폐기.
  if (r.staged_json_path is not null and r.json_upload = 'failed') or (r.staged_photo_path is not null and r.photo_upload = 'failed') then
    reason := 'upload_failed';
  elsif (r.staged_json_path is not null and r.json_upload is distinct from 'finished')
     or (r.staged_photo_path is not null and r.photo_upload is distinct from 'finished') then
    return jsonb_build_object('status', 'not_ready');
  end if;

  if reason is not null then
    null; -- 아래 폐기 처리로
  elsif r.op in ('create', 'migrate') then
    insert into public.aif_library_items (user_id, id, kind, rev, state, current_json_path, current_photo_path, created_request_id)
    values (p_user, r.item_id, r.kind, 1, 'active', r.staged_json_path, case when r.photo_mode = 'new' then r.staged_photo_path end, p_request)
    on conflict (user_id, id) do nothing;
    if not found then reason := 'exists'; end if;
  else
    select * into it from public.aif_library_items where user_id = p_user and id = r.item_id for update;
    if not found then reason := 'missing';
    elsif it.state <> 'active' then reason := 'deleted';
    elsif it.rev <> r.base_rev then reason := 'rev';
    else
      old_json := it.current_json_path; old_photo := it.current_photo_path;
      if r.op = 'delete' then
        update public.aif_library_items set state = 'deleted', rev = rev + 1, current_json_path = null, current_photo_path = null, updated_at = now()
        where user_id = p_user and id = r.item_id;
        new_photo := null;
      else
        new_photo := case r.photo_mode when 'new' then r.staged_photo_path when 'remove' then null else old_photo end;
        update public.aif_library_items set rev = rev + 1, current_json_path = r.staged_json_path, current_photo_path = new_photo, updated_at = now()
        where user_id = p_user and id = r.item_id;
      end if;
    end if;
  end if;

  if reason is not null then
    update public.aif_library_requests set status = 'aborted', abort_reason = reason,
      json_reclaim = case when staged_json_path is not null then 'pending' else 'none' end,
      photo_reclaim = case when staged_photo_path is not null then 'pending' else 'none' end,
      updated_at = now()
    where user_id = p_user and request_id = p_request;
    return jsonb_build_object('status', 'aborted', 'reason', reason);
  end if;

  update public.aif_library_requests set status = 'committed', result_rev = case when r.op in ('create', 'migrate') then 1 else r.base_rev + 1 end,
    superseded_json_path = case when r.op in ('save', 'delete') then old_json end,
    superseded_photo_path = case when r.op in ('save', 'delete') and old_photo is distinct from new_photo then old_photo end,
    superseded_json_reclaim = case when r.op in ('save', 'delete') and old_json is not null then 'pending' else 'none' end,
    superseded_photo_reclaim = case when r.op in ('save', 'delete') and old_photo is not null and old_photo is distinct from new_photo then 'pending' else 'none' end,
    superseded_at = case when r.op in ('save', 'delete') then now() end,
    updated_at = now()
  where user_id = p_user and request_id = p_request;
  return jsonb_build_object('status', 'committed', 'result_rev', case when r.op in ('create', 'migrate') then 1 else r.base_rev + 1 end);
end;
$$;

/** 느린 정리: 임대 시간이 지난 prepared를 잠금 경합 없이(skip locked) aborted로 확정하고 staged 회수 pending. 커밋 중인 행은 건너뛴다. */
create or replace function public.aif_library_abort_stale(p_lease_seconds integer, p_limit integer) returns table (user_id uuid, request_id uuid)
language plpgsql set search_path = public as $$
begin
  if p_lease_seconds is null or p_limit is null or p_lease_seconds < 60 or p_limit < 1 or p_limit > 500 then raise exception 'AIF_LIBRARY_BAD_INPUT' using errcode = '22023'; end if;
  return query
  with picked as (
    select q.user_id, q.request_id from public.aif_library_requests q
    where q.status = 'prepared' and q.created_at < now() - make_interval(secs => p_lease_seconds)
    order by q.created_at limit p_limit for update skip locked
  )
  update public.aif_library_requests t set status = 'aborted', abort_reason = 'stale',
    json_reclaim = case when t.staged_json_path is not null then 'pending' else 'none' end,
    photo_reclaim = case when t.staged_photo_path is not null then 'pending' else 'none' end,
    updated_at = now()
  from picked where t.user_id = picked.user_id and t.request_id = picked.request_id
  returning t.user_id, t.request_id;
end;
$$;

/** 회수 후보(시도 3): staged·밀려난 경로 중 pending인 것. ready = 완료 가능 여부.
 *  - ready=true: 업로드 종료가 기록됨(finished·failed) 또는 시작하지 않음(null), 밀려난 경로는 유예가 지남.
 *  - ready=false: 업로드를 시작했으나 종료가 기록되지 않음 — §8-10 반복 재확인(지우고 다시 확인)에는 조회되지만 done은 항상 거절된다.
 *  어떤 항목의 현재 경로이거나 prepared 요청의 staged 경로와 같으면 내보내지 않는다(참조 보호). */
create or replace function public.aif_library_reclaim_candidates(p_limit integer, p_superseded_grace_seconds integer default 600)
returns table (user_id uuid, request_id uuid, which text, path text, ready boolean)
language plpgsql stable set search_path = public as $$
#variable_conflict use_column
begin
  if p_limit is null or p_superseded_grace_seconds is null or p_limit < 1 or p_limit > 500 or p_superseded_grace_seconds < 0 then
    raise exception 'AIF_LIBRARY_BAD_INPUT' using errcode = '22023';
  end if;
  return query
  with c as (
    select q.user_id, q.request_id, 'json'::text as which, q.staged_json_path as path, (q.json_upload is null or q.json_upload in ('finished', 'failed')) as ready
      from public.aif_library_requests q where q.json_reclaim = 'pending'
    union all
    select q.user_id, q.request_id, 'photo', q.staged_photo_path, (q.photo_upload is null or q.photo_upload in ('finished', 'failed'))
      from public.aif_library_requests q where q.photo_reclaim = 'pending'
    union all
    select q.user_id, q.request_id, 'superseded_json', q.superseded_json_path, true from public.aif_library_requests q
      where q.superseded_json_reclaim = 'pending' and q.superseded_json_path is not null and q.superseded_at < now() - make_interval(secs => p_superseded_grace_seconds)
    union all
    select q.user_id, q.request_id, 'superseded_photo', q.superseded_photo_path, true from public.aif_library_requests q
      where q.superseded_photo_reclaim = 'pending' and q.superseded_photo_path is not null and q.superseded_at < now() - make_interval(secs => p_superseded_grace_seconds)
  )
  select c.user_id, c.request_id, c.which, c.path, c.ready from c
  where c.path is not null
    and not exists (select 1 from public.aif_library_items i where i.user_id = c.user_id and (i.current_json_path = c.path or i.current_photo_path = c.path))
    and not exists (select 1 from public.aif_library_requests p where p.user_id = c.user_id and p.status = 'prepared' and (p.staged_json_path = c.path or p.staged_photo_path = c.path))
  order by c.ready desc
  limit p_limit;
end;
$$;

/** 회수 완료(시도 3): 앱이 저장소에서 그 경로를 지우고 **부재를 확인했다는 값(p_absent_confirmed = true)** 을 넘길 때만.
 *  거절: 부재 확인 없음·업로드 started 상태(종료 불명)·그 순간 어떤 항목의 현재 경로나 prepared 요청의 staged 경로와 같음(참조 보호 재검사).
 *  밀려난 JSON·사진은 경로마다 독립 완료 — 한쪽 실패 시 다른 쪽 상태는 그대로. */
create or replace function public.aif_library_reclaim_done(p_user uuid, p_request uuid, p_which text, p_absent_confirmed boolean) returns boolean
language plpgsql set search_path = public as $$
declare
  r public.aif_library_requests;
  target text;
begin
  if p_user is null or p_request is null or p_which is null or p_absent_confirmed is null
     or p_which not in ('json', 'photo', 'superseded_json', 'superseded_photo') then
    raise exception 'AIF_LIBRARY_BAD_INPUT' using errcode = '22023';
  end if;
  if not p_absent_confirmed then return false; end if;
  select * into r from public.aif_library_requests where user_id = p_user and request_id = p_request for update;
  if not found then return false; end if;
  target := case p_which
    when 'json' then case when r.json_reclaim = 'pending' and (r.json_upload is null or r.json_upload in ('finished', 'failed')) then r.staged_json_path end
    when 'photo' then case when r.photo_reclaim = 'pending' and (r.photo_upload is null or r.photo_upload in ('finished', 'failed')) then r.staged_photo_path end
    when 'superseded_json' then case when r.superseded_json_reclaim = 'pending' then r.superseded_json_path end
    else case when r.superseded_photo_reclaim = 'pending' then r.superseded_photo_path end end;
  if target is null then return false; end if;
  if exists (select 1 from public.aif_library_items i where i.user_id = p_user and (i.current_json_path = target or i.current_photo_path = target))
     or exists (select 1 from public.aif_library_requests p where p.user_id = p_user and p.status = 'prepared' and (p.staged_json_path = target or p.staged_photo_path = target)) then
    return false;
  end if;
  if p_which = 'json' then update public.aif_library_requests set json_reclaim = 'done', updated_at = now() where user_id = p_user and request_id = p_request;
  elsif p_which = 'photo' then update public.aif_library_requests set photo_reclaim = 'done', updated_at = now() where user_id = p_user and request_id = p_request;
  elsif p_which = 'superseded_json' then update public.aif_library_requests set superseded_json_reclaim = 'done', updated_at = now() where user_id = p_user and request_id = p_request;
  else update public.aif_library_requests set superseded_photo_reclaim = 'done', updated_at = now() where user_id = p_user and request_id = p_request; end if;
  return true;
end;
$$;

/** 원본 세대 변경 즉시 폐기(설계 §8-10 4, Master AIF-PERSONA-ABORT-LOCAL msg_7950bd2dbd59).
 *  이관(migrate) 요청이 복사 뒤 원본 재확인에서 세대가 바뀐 것을 알았을 때, 임대 만료를 기다리지 않고 닫는다.
 *  같은 요청 행을 for update로 잠근 안에서만 — commit과 같은 행 잠금이라 둘 중 하나만 종결된다.
 *  회원·요청·기대 지문이 모두 맞고 prepared인 migrate만 aborted(source_changed) + staged 회수 pending(경로가 없으면 none).
 *  committed·이미 aborted는 변경 0(재호출 멱등, 기존 사유 유지). 지문 불일치·migrate 아님·없는 요청은 변경 0.
 *  회수 완료는 기존 reclaim_done 규칙 그대로(started는 done 불가, 현재·prepared 참조 보호). */
create or replace function public.aif_library_abort_source_changed(p_user uuid, p_request uuid, p_fingerprint text) returns jsonb
language plpgsql set search_path = public as $$
declare r public.aif_library_requests;
begin
  if p_user is null or p_request is null or p_fingerprint is null then raise exception 'AIF_LIBRARY_BAD_INPUT' using errcode = '22023'; end if;
  select * into r from public.aif_library_requests where user_id = p_user and request_id = p_request for update;
  if not found then return jsonb_build_object('status', 'missing', 'applied', false); end if;
  if r.fingerprint <> p_fingerprint then return jsonb_build_object('status', 'fingerprint_mismatch', 'applied', false); end if;
  if r.op <> 'migrate' or r.kind <> 'persona' then return jsonb_build_object('status', 'rejected', 'reason', 'not_migrate', 'applied', false); end if;
  if r.status <> 'prepared' then return jsonb_build_object('status', r.status, 'reason', r.abort_reason, 'applied', false); end if;
  update public.aif_library_requests set status = 'aborted', abort_reason = 'source_changed',
    json_reclaim = case when staged_json_path is not null then 'pending' else 'none' end,
    photo_reclaim = case when staged_photo_path is not null then 'pending' else 'none' end,
    updated_at = now()
  where user_id = p_user and request_id = p_request;
  return jsonb_build_object('status', 'aborted', 'reason', 'source_changed', 'applied', true);
end;
$$;

revoke all on function public.aif_library_abort_source_changed(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.aif_library_abort_source_changed(uuid, uuid, text) to service_role;
revoke all on function public.aif_library_staged_ok(uuid, text, uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.aif_library_prepare(uuid, uuid, uuid, text, text, integer, text, text, text, text, uuid[], jsonb) from public, anon, authenticated;
revoke all on function public.aif_library_mark_upload(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.aif_library_commit(uuid, uuid) from public, anon, authenticated;
revoke all on function public.aif_library_abort_stale(integer, integer) from public, anon, authenticated;
revoke all on function public.aif_library_reclaim_candidates(integer, integer) from public, anon, authenticated;
revoke all on function public.aif_library_reclaim_done(uuid, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.aif_library_staged_ok(uuid, text, uuid, uuid, text, text) to service_role;
grant execute on function public.aif_library_prepare(uuid, uuid, uuid, text, text, integer, text, text, text, text, uuid[], jsonb) to service_role;
grant execute on function public.aif_library_mark_upload(uuid, uuid, text, text) to service_role;
grant execute on function public.aif_library_commit(uuid, uuid) to service_role;
grant execute on function public.aif_library_abort_stale(integer, integer) to service_role;
grant execute on function public.aif_library_reclaim_candidates(integer, integer) to service_role;
grant execute on function public.aif_library_reclaim_done(uuid, uuid, text, boolean) to service_role;

select to_regclass('public.aif_library_items') as items_table, to_regclass('public.aif_library_requests') as requests_table;
