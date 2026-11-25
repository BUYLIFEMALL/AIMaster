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

-- 경로는 반드시 그 회원 폴더의 library 아래(다른 회원·상위 폴더 금지)
create or replace function public.aif_library_path_ok(p_user uuid, p_path text) returns boolean
language sql immutable set search_path = public as $$
  select p_path is null or (p_path like p_user::text || '/library/%' and p_path not like '%..%' and p_path !~ '//' and length(p_path) <= 300);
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
  if p_user is null or p_request is null or p_item is null then raise exception 'AIF_LIBRARY_BAD_INPUT' using errcode = '22023'; end if;
  if not public.aif_library_path_ok(p_user, p_staged_json) or not public.aif_library_path_ok(p_user, p_staged_photo)
     or (p_staged_json is not null and strpos(p_staged_json, p_request::text) = 0)
     or (p_staged_photo is not null and strpos(p_staged_photo, p_request::text) = 0) then
    -- 회원 폴더 밖·자기 요청 번호가 없는 경로(다른 요청·현재 파일 경로 재사용 포함)는 거절
    raise exception 'AIF_LIBRARY_BAD_PATH' using errcode = '22023';
  end if;
  if (p_op = 'delete') <> (p_staged_json is null) then raise exception 'AIF_LIBRARY_BAD_INPUT' using errcode = '22023'; end if;
  if (p_photo_mode = 'new') <> (p_staged_photo is not null) then raise exception 'AIF_LIBRARY_BAD_INPUT' using errcode = '22023'; end if;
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
  if p_which not in ('json', 'photo') or p_state not in ('started', 'finished', 'failed') then raise exception 'AIF_LIBRARY_BAD_INPUT' using errcode = '22023'; end if;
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
  if p_lease_seconds < 60 or p_limit < 1 or p_limit > 500 then raise exception 'AIF_LIBRARY_BAD_INPUT' using errcode = '22023'; end if;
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

/** 회수 후보: 업로드 종료가 기록됐거나(finished·failed) 업로드를 시작하지 않은(null) staged 경로, 유예가 지난 밀려난 경로.
 *  어떤 항목의 현재 경로이거나 prepared 요청의 staged 경로와 같으면 내보내지 않는다(참조 보호). */
create or replace function public.aif_library_reclaim_candidates(p_limit integer, p_superseded_grace_seconds integer default 600)
returns table (user_id uuid, request_id uuid, which text, path text)
language sql stable set search_path = public as $$
  with c as (
    select q.user_id, q.request_id, 'json'::text as which, q.staged_json_path as path from public.aif_library_requests q
      where q.json_reclaim = 'pending' and (q.json_upload is null or q.json_upload in ('finished', 'failed'))
    union all
    select q.user_id, q.request_id, 'photo', q.staged_photo_path from public.aif_library_requests q
      where q.photo_reclaim = 'pending' and (q.photo_upload is null or q.photo_upload in ('finished', 'failed'))
    union all
    select q.user_id, q.request_id, 'superseded_json', q.superseded_json_path from public.aif_library_requests q
      where q.superseded_json_reclaim = 'pending' and q.superseded_json_path is not null and q.superseded_at < now() - make_interval(secs => p_superseded_grace_seconds)
    union all
    select q.user_id, q.request_id, 'superseded_photo', q.superseded_photo_path from public.aif_library_requests q
      where q.superseded_photo_reclaim = 'pending' and q.superseded_photo_path is not null and q.superseded_at < now() - make_interval(secs => p_superseded_grace_seconds)
  )
  select c.user_id, c.request_id, c.which, c.path from c
  where c.path is not null
    and not exists (select 1 from public.aif_library_items i where i.user_id = c.user_id and (i.current_json_path = c.path or i.current_photo_path = c.path))
    and not exists (select 1 from public.aif_library_requests p where p.user_id = c.user_id and p.status = 'prepared' and (p.staged_json_path = c.path or p.staged_photo_path = c.path))
  limit greatest(1, least(p_limit, 500));
$$;

/** 회수 완료: 앱이 저장소에서 지우고 「없음」을 확인한 뒤에만 부른다. 업로드가 started인 채면 done으로 바꾸지 않는다. */
create or replace function public.aif_library_reclaim_done(p_user uuid, p_request uuid, p_which text) returns boolean
language plpgsql set search_path = public as $$
declare r public.aif_library_requests;
begin
  select * into r from public.aif_library_requests where user_id = p_user and request_id = p_request for update;
  if not found then return false; end if;
  if p_which = 'json' and r.json_reclaim = 'pending' and (r.json_upload is null or r.json_upload in ('finished', 'failed')) then
    update public.aif_library_requests set json_reclaim = 'done', updated_at = now() where user_id = p_user and request_id = p_request; return true;
  elsif p_which = 'photo' and r.photo_reclaim = 'pending' and (r.photo_upload is null or r.photo_upload in ('finished', 'failed')) then
    update public.aif_library_requests set photo_reclaim = 'done', updated_at = now() where user_id = p_user and request_id = p_request; return true;
  -- 밀려난 JSON·사진은 경로마다 독립 완료(앱이 그 경로의 부재를 확인한 뒤 그 경로만). 한쪽이 실패하면 다른 쪽은 pending 그대로.
  elsif p_which = 'superseded_json' and r.superseded_json_reclaim = 'pending' then
    update public.aif_library_requests set superseded_json_reclaim = 'done', updated_at = now() where user_id = p_user and request_id = p_request; return true;
  elsif p_which = 'superseded_photo' and r.superseded_photo_reclaim = 'pending' then
    update public.aif_library_requests set superseded_photo_reclaim = 'done', updated_at = now() where user_id = p_user and request_id = p_request; return true;
  end if;
  return false;
end;
$$;

revoke all on function public.aif_library_path_ok(uuid, text) from public, anon, authenticated;
revoke all on function public.aif_library_prepare(uuid, uuid, uuid, text, text, integer, text, text, text, text, uuid[], jsonb) from public, anon, authenticated;
revoke all on function public.aif_library_mark_upload(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.aif_library_commit(uuid, uuid) from public, anon, authenticated;
revoke all on function public.aif_library_abort_stale(integer, integer) from public, anon, authenticated;
revoke all on function public.aif_library_reclaim_candidates(integer, integer) from public, anon, authenticated;
revoke all on function public.aif_library_reclaim_done(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.aif_library_path_ok(uuid, text) to service_role;
grant execute on function public.aif_library_prepare(uuid, uuid, uuid, text, text, integer, text, text, text, text, uuid[], jsonb) to service_role;
grant execute on function public.aif_library_mark_upload(uuid, uuid, text, text) to service_role;
grant execute on function public.aif_library_commit(uuid, uuid) to service_role;
grant execute on function public.aif_library_abort_stale(integer, integer) to service_role;
grant execute on function public.aif_library_reclaim_candidates(integer, integer) to service_role;
grant execute on function public.aif_library_reclaim_done(uuid, uuid, text) to service_role;

select to_regclass('public.aif_library_items') as items_table, to_regclass('public.aif_library_requests') as requests_table;
