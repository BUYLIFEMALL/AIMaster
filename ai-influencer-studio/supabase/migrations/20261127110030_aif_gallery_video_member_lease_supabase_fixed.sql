-- Applied to production esgxyikcnnvmlhygjkth 2026-11-27 as migration 20261127110030 (owner directive). Applied body = this file without the outer begin/commit.
-- Isolated fixed candidate for Supabase (non-superuser postgres), 2026-11-27 CC-SNS-01. Based on HEAD blob 2de21fa1. Requires gallery_delete_gate_fixed.sql first.
begin;
-- [Supabase non-superuser] temporary: creator may SET ROLE and the owner may CREATE in public only while ownership is assigned.
grant aif_gallery_gate_owner to current_user;
grant create on schema public to aif_gallery_gate_owner;

create table aif_private.video_member_leases (
  member_id uuid primary key references auth.users(id) on delete cascade,
  video_id uuid not null,
  holder_token uuid not null,
  acquired_at timestamptz not null default now()
);
alter table aif_private.video_member_leases owner to aif_gallery_gate_owner;
alter table aif_private.video_member_leases enable row level security;
revoke all on aif_private.video_member_leases from public, anon, authenticated, service_role;

create function public.aif_video_member_lease_acquire(p_member uuid,p_video uuid,p_token uuid)
returns boolean language sql volatile security definer set search_path='' as $$
  with acquired as (
    insert into aif_private.video_member_leases (member_id,video_id,holder_token)
    values (p_member,p_video,p_token)
    on conflict (member_id) do nothing
    returning 1
  )
  select exists (select 1 from acquired);
$$;
alter function public.aif_video_member_lease_acquire(uuid,uuid,uuid) owner to aif_gallery_gate_owner;

create function public.aif_video_member_lease_release(p_member uuid,p_video uuid,p_token uuid)
returns boolean language sql volatile security definer set search_path='' as $$
  with released as (
    delete from aif_private.video_member_leases
    where member_id=p_member and video_id=p_video and holder_token=p_token
    returning 1
  )
  select exists (select 1 from released);
$$;
alter function public.aif_video_member_lease_release(uuid,uuid,uuid) owner to aif_gallery_gate_owner;

create function public.aif_video_member_lease_holds(p_member uuid,p_video uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from aif_private.video_member_leases where member_id=p_member and video_id=p_video
  );
$$;
alter function public.aif_video_member_lease_holds(uuid,uuid) owner to aif_gallery_gate_owner;

revoke all on function public.aif_video_member_lease_acquire(uuid,uuid,uuid),
  public.aif_video_member_lease_release(uuid,uuid,uuid),
  public.aif_video_member_lease_holds(uuid,uuid) from public, anon, authenticated;
grant execute on function public.aif_video_member_lease_acquire(uuid,uuid,uuid),
  public.aif_video_member_lease_release(uuid,uuid,uuid),
  public.aif_video_member_lease_holds(uuid,uuid) to service_role;

-- [Supabase non-superuser] remove the temporary grants before commit (ownership already assigned).
revoke create on schema public from aif_gallery_gate_owner;
revoke aif_gallery_gate_owner from current_user;
commit;
