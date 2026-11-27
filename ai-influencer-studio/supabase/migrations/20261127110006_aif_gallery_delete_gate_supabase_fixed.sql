-- Applied to production esgxyikcnnvmlhygjkth 2026-11-27 as migration 20261127110006 (owner directive). Applied body = this file without the outer begin/commit.
-- Isolated fixed candidate for Supabase (non-superuser postgres), 2026-11-27 CC-SNS-01. Based on HEAD blob a3ab6482.
-- Isolated candidate. Activate deletion only after all AIF Storage writers use the gate and legacy requests have drained.
begin;

create role aif_gallery_gate_owner nologin nobypassrls;
-- [Supabase non-superuser] temporary: creator may SET ROLE and the owner may CREATE in public only while ownership is assigned.
grant aif_gallery_gate_owner to current_user;
grant create on schema public to aif_gallery_gate_owner;
create schema aif_private authorization aif_gallery_gate_owner;
revoke all on schema aif_private from public, anon, authenticated, service_role;
grant usage on schema public to aif_gallery_gate_owner;

create table aif_private.gallery_artifacts (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('photo', 'video')),
  item_id uuid not null,
  phase text not null default 'active'
    check (phase in ('active', 'draining', 'storage_pending', 'files_removed', 'deleted')),
  revision bigint not null default 0,
  original_path text,
  video_state text check (video_state in ('starting', 'running', 'done', 'failed', 'unknown')),
  io_token uuid,
  io_action text check (io_action in ('write', 'remove')),
  io_uncertain boolean not null default false,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, kind, item_id),
  check ((io_action is null) = (io_token is null)),
  check (io_action is not null or not io_uncertain),
  check (kind = 'photo' or original_path is null),
  check (kind = 'video' or video_state is null),
  check ((phase = 'deleted') = (deleted_at is not null))
);
alter table aif_private.gallery_artifacts owner to aif_gallery_gate_owner;
alter table aif_private.gallery_artifacts enable row level security;
revoke all on aif_private.gallery_artifacts from public, anon, authenticated, service_role;
create index gallery_deletion_pending on aif_private.gallery_artifacts (updated_at)
  where phase in ('draining', 'storage_pending', 'files_removed');

grant select (user_id, id, image_path), delete on public.aif_history to aif_gallery_gate_owner;
create policy aif_gallery_gate_photo_read on public.aif_history for select to aif_gallery_gate_owner using (true);
create policy aif_gallery_gate_photo_delete on public.aif_history for delete to aif_gallery_gate_owner using (true);
grant select (user_id, source_table, source_id, source_index), delete on public.member_assets to aif_gallery_gate_owner;
create policy aif_gallery_gate_video_read on public.member_assets for select to aif_gallery_gate_owner using (source_table = 'aif_videos');
create policy aif_gallery_gate_video_delete on public.member_assets for delete to aif_gallery_gate_owner using (source_table = 'aif_videos');

-- A transaction lock covers a single artifact. The persisted permit covers the external Storage call.
create function aif_private.gallery_key(p_user uuid, p_kind text, p_item uuid)
returns bigint language sql immutable strict set search_path = '' as $$
  select pg_catalog.hashtextextended('aif-gallery:' || p_user::text || ':' || p_kind || ':' || p_item::text, 0);
$$;
alter function aif_private.gallery_key(uuid, text, uuid) owner to aif_gallery_gate_owner;

create function public.aif_gallery_step(
  p_user uuid, p_kind text, p_item uuid, p_step text,
  p_revision bigint default null, p_token uuid default null,
  p_original text default null, p_video_state text default null
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  item aif_private.gallery_artifacts%rowtype;
  previous_state text;
  photo_path text;
  expected_prefix text;
begin
  if p_user is null or p_item is null or p_kind is null or p_kind not in ('photo','video')
    or p_step is null or p_step not in ('observe','claim_write','write_confirmed','write_uncertain',
      'begin_delete','claim_remove','remove_confirmed','remove_uncertain','finish') then
    raise exception 'invalid gallery key or operation' using errcode = '22023';
  end if;
  if p_video_state is not null and (p_kind <> 'video' or p_video_state not in ('starting','running','done','failed','unknown')) then
    raise exception 'invalid gallery video state' using errcode = '22023';
  end if;
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'gallery operation requires read committed' using errcode = '40001';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(aif_private.gallery_key(p_user,p_kind,p_item));
  select * into item from aif_private.gallery_artifacts where user_id=p_user and kind=p_kind and item_id=p_item;
  if p_step = 'observe' then
    return case when item.item_id is null then '{"status":"absent","revision":-1}'::jsonb
      else pg_catalog.to_jsonb(item) || pg_catalog.jsonb_build_object('status', item.phase) end;
  end if;
  if p_step = 'begin_delete' and item.phase = 'deleted' then
    return '{"status":"deleted"}'::jsonb;
  end if;
  if p_step = 'begin_delete' and item.phase in ('draining','storage_pending','files_removed') then
    return pg_catalog.to_jsonb(item) || pg_catalog.jsonb_build_object('status',item.phase);
  end if;
  if p_step in ('claim_write','begin_delete') then
    if p_revision is distinct from coalesce(item.revision,-1) then return '{"status":"stale"}'::jsonb; end if;
    if item.item_id is not null and item.phase <> 'active' then return '{"status":"closed"}'::jsonb; end if;
    previous_state := coalesce(item.video_state,p_video_state);
    if p_step = 'begin_delete' and p_kind = 'video' then
      if previous_state in ('starting','running') then return '{"status":"running"}'::jsonb; end if;
      if previous_state is null then return '{"status":"missing"}'::jsonb; end if;
    end if;
    if p_step = 'claim_write' and (p_token is null or item.io_token is not null) then return '{"status":"busy"}'::jsonb; end if;
    if item.item_id is null then
      if p_kind = 'photo' then
        select h.image_path into photo_path from public.aif_history h where h.user_id=p_user and h.id=p_item;
        if p_step = 'begin_delete' and photo_path is null then return '{"status":"missing"}'::jsonb; end if;
        photo_path := coalesce(photo_path,p_original);
        expected_prefix := p_user::text || '/history/' || p_item::text;
        if photo_path is null or photo_path not in (expected_prefix||'.png',expected_prefix||'.jpg',expected_prefix||'.webp') then
          raise exception 'invalid photo path' using errcode = '22023';
        end if;
      end if;
      insert into aif_private.gallery_artifacts(user_id,kind,item_id,original_path,video_state)
        values (p_user,p_kind,p_item,photo_path,previous_state) returning * into item;
    end if;
  elsif item.item_id is null then
    return '{"status":"missing"}'::jsonb;
  end if;

  if p_step = 'claim_write' then
    item.io_token:=p_token; item.io_action:='write';
  elsif p_step = 'begin_delete' then
    item.phase:=case when item.io_token is null then 'storage_pending' else 'draining' end;
  elsif p_step = 'claim_remove' then
    -- A late remove affects the same immutable paths; it is safe to retry after a crashed remover.
    -- An uncertain writer must still be settled before any removal can start.
    if item.phase <> 'storage_pending' or p_token is null or
      (item.io_token is not null and not item.io_uncertain and item.updated_at > pg_catalog.now() - interval '10 minutes') then
      return pg_catalog.to_jsonb(item) || '{"status":"busy"}'::jsonb;
    end if;
    item.io_token:=p_token; item.io_action:='remove'; item.io_uncertain:=false;
  elsif p_step in ('write_confirmed','write_uncertain','remove_confirmed','remove_uncertain') then
    if p_token is null or item.io_token is distinct from p_token or item.io_action is distinct from pg_catalog.split_part(p_step,'_',1) then
      return '{"status":"stale"}'::jsonb;
    end if;
    if pg_catalog.split_part(p_step,'_',2) = 'uncertain' then
      item.io_uncertain:=true;
    else
      item.io_token:=null; item.io_action:=null; item.io_uncertain:=false;
      if p_step = 'write_confirmed' then
        item.video_state:=coalesce(p_video_state,item.video_state);
        if item.phase = 'draining' then item.phase:='storage_pending'; end if;
      elsif item.phase = 'storage_pending' then
        item.phase:='files_removed';
      end if;
    end if;
  elsif p_step = 'finish' then
    if item.phase = 'deleted' then return '{"status":"deleted"}'::jsonb; end if;
    if item.phase <> 'files_removed' then return '{"status":"busy"}'::jsonb; end if;
    if p_kind = 'photo' then
      if exists (select from public.aif_history h where h.user_id=p_user and h.id=p_item and h.image_path is distinct from item.original_path) then
        raise exception 'gallery photo path changed' using errcode = '40001';
      end if;
      delete from public.aif_history where user_id=p_user and id=p_item and image_path=item.original_path;
    else
      delete from public.member_assets where user_id=p_user and source_table='aif_videos' and source_id=p_item and source_index=0;
    end if;
    item.phase:='deleted'; item.original_path:=null; item.video_state:=null; item.deleted_at:=pg_catalog.now();
  end if;

  update aif_private.gallery_artifacts set phase=item.phase, revision=item.revision+1, original_path=item.original_path,
    video_state=item.video_state, io_token=item.io_token, io_action=item.io_action, io_uncertain=item.io_uncertain,
    deleted_at=item.deleted_at, updated_at=pg_catalog.now()
    where user_id=p_user and kind=p_kind and item_id=p_item returning * into item;
  return pg_catalog.to_jsonb(item) || pg_catalog.jsonb_build_object('status',item.phase);
end;
$$;
alter function public.aif_gallery_step(uuid,text,uuid,text,bigint,uuid,text,text) owner to aif_gallery_gate_owner;
revoke all on function public.aif_gallery_step(uuid,text,uuid,text,bigint,uuid,text,text) from public, anon, authenticated;
grant execute on function public.aif_gallery_step(uuid,text,uuid,text,bigint,uuid,text,text) to service_role;

create function aif_private.gallery_guard_video_index()
returns trigger language plpgsql volatile security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.source_table = 'aif_videos' and
    (new.source_table,new.user_id,new.source_id,new.source_index) is distinct from (old.source_table,old.user_id,old.source_id,old.source_index) then
    raise exception 'gallery video index identity is immutable' using errcode = '22023';
  end if;
  if new.source_table <> 'aif_videos' then return new; end if;
  if new.source_index <> 0 then raise exception 'invalid gallery video index' using errcode = '22023'; end if;
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed' or
    not pg_catalog.pg_try_advisory_xact_lock(aif_private.gallery_key(new.user_id,'video',new.source_id)) then
    raise exception 'gallery index changed concurrently' using errcode = '40001';
  end if;
  if exists (select from aif_private.gallery_artifacts a
    where a.user_id=new.user_id and a.kind='video' and a.item_id=new.source_id and a.phase<>'active') then
    raise exception 'gallery video is closing or deleted' using errcode = '55000';
  end if;
  return new;
end;
$$;
alter function aif_private.gallery_guard_video_index() owner to aif_gallery_gate_owner;
revoke all on function aif_private.gallery_guard_video_index() from public, anon, authenticated, service_role;
create trigger aif_guard_video_index before insert or update on public.member_assets
  for each row execute function aif_private.gallery_guard_video_index();

-- [Supabase non-superuser] remove the temporary grants before commit (ownership already assigned).
revoke create on schema public from aif_gallery_gate_owner;
revoke aif_gallery_gate_owner from current_user;
commit;
