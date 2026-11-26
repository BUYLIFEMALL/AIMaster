-- Isolated PostgreSQL fixture. Load the fixed OAuth state and issuance SQL first.
-- The trusted test adapter supplies provider-confirmed ID bytes and opaque boxes.
-- The fixture database owner owns these functions and the fixed OAuth functions.
create schema aif_tiktok_first_link_lab;
revoke all on schema aif_tiktok_first_link_lab from public, anon, authenticated, service_role;
grant usage on schema aif_tiktok_first_link_lab to aif_tt_first_link_approver, aif_tt_first_link_runner;

create table aif_tiktok_first_link_lab.approvals (
  user_id uuid not null,
  environment text collate "C" not null,
  app_scope text collate "C" not null,
  app_generation bigint not null,
  epoch bigint not null check (epoch between 1 and 9007199254740991),
  active boolean not null,
  subject bytea,
  primary key (user_id, environment),
  foreign key (user_id, environment) references public.aif_tiktok_oauth_app_generations on delete cascade
);

create table aif_tiktok_first_link_lab.attempts (
  user_id uuid not null,
  environment text collate "C" not null,
  state_hash text collate "C" not null,
  epoch bigint not null,
  expected_revision bigint not null check (expected_revision between 0 and 9007199254740990),
  expected_subject bytea,
  receipt_hash text collate "C" unique check (receipt_hash ~ '^[0-9a-f]{64}$'),
  saved_at timestamptz,
  check (saved_at is null or receipt_hash is not null),
  primary key (user_id, environment, state_hash),
  foreign key (user_id, environment, state_hash) references public.aif_tiktok_oauth_states on delete cascade
);

-- A consumed state reserves its approval/revision until it saves or the approval
-- changes. An ambiguous attempt cannot hand its reservation to another state.
create unique index first_link_reserved_revision on aif_tiktok_first_link_lab.attempts
  (user_id, environment, epoch, expected_revision) where receipt_hash is not null and saved_at is null;

create table aif_tiktok_first_link_lab.connections (
  user_id uuid not null,
  environment text collate "C" not null,
  app_scope text collate "C" not null,
  app_generation bigint not null,
  epoch bigint not null,
  subject bytea not null check (octet_length(subject) between 1 and 1024),
  revision bigint not null check (revision between 1 and 9007199254740991),
  access_box bytea not null check (octet_length(access_box) between 1 and 16384),
  refresh_box bytea not null check (octet_length(refresh_box) between 1 and 16384),
  access_expires_ms bigint not null check (access_expires_ms between 1 and 9007199254740991),
  refresh_expires_ms bigint not null check (refresh_expires_ms between 1 and 9007199254740991),
  primary key (user_id, environment),
  foreign key (user_id, environment) references aif_tiktok_first_link_lab.approvals on delete cascade
);

alter table aif_tiktok_first_link_lab.approvals enable row level security;
alter table aif_tiktok_first_link_lab.attempts enable row level security;
alter table aif_tiktok_first_link_lab.connections enable row level security;
revoke all on all tables in schema aif_tiktok_first_link_lab
  from public, anon, authenticated, service_role, aif_tt_first_link_approver, aif_tt_first_link_runner;

create function aif_tiktok_first_link_lab.lock_app(p_user uuid, p_environment text, p_generation bigint)
returns boolean language plpgsql volatile security invoker set search_path = '' as $$
begin
  if p_environment is distinct from 'sandbox' then return false; end if;
  perform 1 from public.aif_tiktok_oauth_app_generations g
    where g.user_id = p_user and g.environment = p_environment and g.generation = p_generation and g.enabled for update;
  return found;
end;
$$;

-- Seed/increment a fixture approval. The caller cannot pin a subject here.
-- An existing binding survives revoke and same-app reapproval.
create function aif_tiktok_first_link_lab.set_approval(
  p_user uuid, p_environment text, p_generation bigint, p_app_scope text, p_expected_epoch bigint, p_active boolean
)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  approval aif_tiktok_first_link_lab.approvals%rowtype;
begin
  if p_active is null or (octet_length(p_app_scope) between 1 and 1024) is not true or
    (p_expected_epoch between 0 and 9007199254740990) is not true or
    not aif_tiktok_first_link_lab.lock_app(p_user, p_environment, p_generation) then return false; end if;

  select a.* into approval from aif_tiktok_first_link_lab.approvals a
    where a.user_id = p_user and a.environment = p_environment for update;
  if not found then
    if not p_active or p_expected_epoch <> 0 then return false; end if;
    insert into aif_tiktok_first_link_lab.approvals (user_id, environment, app_scope, app_generation, epoch, active)
      values (p_user, p_environment, p_app_scope, p_generation, 1, true);
    return true;
  end if;

  if approval.app_scope is distinct from (p_app_scope collate "C") or approval.epoch <> p_expected_epoch or
    (not p_active and not approval.active) then return false; end if;
  update aif_tiktok_first_link_lab.approvals a set epoch = approval.epoch + 1, app_generation = p_generation, active = p_active
    where a.user_id = p_user and a.environment = p_environment;
  return true;
end;
$$;

create function aif_tiktok_first_link_lab.issue(
  p_user uuid, p_environment text, p_generation bigint, p_app_scope text, p_epoch bigint, p_revision bigint,
  p_state text, p_nonce_hash text, p_callback text, p_expiry bigint
)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  approval aif_tiktok_first_link_lab.approvals%rowtype;
  current_revision bigint;
begin
  if (p_revision between 0 and 9007199254740990) is not true or
    not aif_tiktok_first_link_lab.lock_app(p_user, p_environment, p_generation) then return false; end if;
  select a.* into approval from aif_tiktok_first_link_lab.approvals a
    where a.user_id = p_user and a.environment = p_environment for update;
  if not found or not approval.active or approval.app_generation <> p_generation or
    approval.epoch is distinct from p_epoch or approval.app_scope is distinct from (p_app_scope collate "C") then return false; end if;

  -- The app lock serializes all connection writers. This read acquires no row lock.
  select c.revision into current_revision from aif_tiktok_first_link_lab.connections c
    where c.user_id = p_user and c.environment = p_environment;
  if coalesce(current_revision, 0) <> p_revision then return false; end if;
  if not public.aif_tiktok_issue_oauth_state(p_user, p_environment, p_generation, p_state, p_nonce_hash, p_callback, p_expiry) then
    return false;
  end if;
  insert into aif_tiktok_first_link_lab.attempts (user_id, environment, state_hash, epoch, expected_revision, expected_subject)
    values (p_user, p_environment, p_state, p_epoch, p_revision, approval.subject);
  return true;
end;
$$;

create function aif_tiktok_first_link_lab.consume(
  p_user uuid, p_environment text, p_generation bigint, p_app_scope text, p_epoch bigint, p_revision bigint,
  p_state text, p_nonce_hash text, p_callback text, p_expiry bigint, p_receipt_hash text
)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  approval aif_tiktok_first_link_lab.approvals%rowtype;
  attempt aif_tiktok_first_link_lab.attempts%rowtype;
  current_revision bigint;
begin
  if (p_receipt_hash collate "C" ~ '^[0-9a-f]{64}$') is not true or (p_revision between 0 and 9007199254740990) is not true or
    not aif_tiktok_first_link_lab.lock_app(p_user, p_environment, p_generation) then return false; end if;
  select a.* into approval from aif_tiktok_first_link_lab.approvals a
    where a.user_id = p_user and a.environment = p_environment for update;
  if not found or not approval.active or approval.app_generation <> p_generation or approval.epoch is distinct from p_epoch or
    approval.app_scope is distinct from (p_app_scope collate "C") then return false; end if;

  perform 1 from public.aif_tiktok_oauth_states s
    where s.user_id = p_user and s.environment = p_environment and s.state_hash = p_state for update;
  if not found then return false; end if;
  select t.* into attempt from aif_tiktok_first_link_lab.attempts t
    where t.user_id = p_user and t.environment = p_environment and t.state_hash = p_state for update;
  if not found or attempt.receipt_hash is not null or attempt.epoch <> p_epoch or attempt.expected_revision <> p_revision or
    attempt.expected_subject is distinct from approval.subject or exists (
      select 1 from aif_tiktok_first_link_lab.attempts t where t.user_id = p_user and t.environment = p_environment
        and t.epoch = p_epoch and t.expected_revision = p_revision and t.receipt_hash is not null and t.saved_at is null
    ) then return false; end if;

  select c.revision into current_revision from aif_tiktok_first_link_lab.connections c
    where c.user_id = p_user and c.environment = p_environment;
  if coalesce(current_revision, 0) <> p_revision or not public.aif_tiktok_consume_oauth_state(
    p_user, p_environment, p_generation, p_state, p_nonce_hash, p_callback, p_expiry
  ) then return false; end if;
  update aif_tiktok_first_link_lab.attempts t set receipt_hash = p_receipt_hash
    where t.user_id = p_user and t.environment = p_environment and t.state_hash = p_state;
  return true;
end;
$$;

create function aif_tiktok_first_link_lab.save(
  p_user uuid, p_environment text, p_generation bigint, p_app_scope text, p_epoch bigint, p_revision bigint,
  p_state text, p_receipt bytea, p_subject bytea, p_access bytea, p_refresh bytea, p_access_expiry bigint, p_refresh_expiry bigint
)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  approval aif_tiktok_first_link_lab.approvals%rowtype;
  state public.aif_tiktok_oauth_states%rowtype;
  attempt aif_tiktok_first_link_lab.attempts%rowtype;
  existing aif_tiktok_first_link_lab.connections%rowtype;
  saved_time timestamptz;
  now_ms bigint;
begin
  -- These are storage bounds only. The server is responsible for provider validation.
  if (octet_length(p_subject) between 1 and 1024) is not true or (octet_length(p_receipt) = 32) is not true or
    (octet_length(p_access) between 1 and 16384) is not true or (octet_length(p_refresh) between 1 and 16384) is not true or
    (p_access_expiry between 1 and 9007199254740991) is not true or (p_refresh_expiry between 1 and 9007199254740991) is not true or
    (p_revision between 0 and 9007199254740990) is not true or
    not aif_tiktok_first_link_lab.lock_app(p_user, p_environment, p_generation) then return false; end if;

  select a.* into approval from aif_tiktok_first_link_lab.approvals a
    where a.user_id = p_user and a.environment = p_environment for update;
  if not found or not approval.active or approval.app_generation <> p_generation or approval.epoch is distinct from p_epoch or
    approval.app_scope is distinct from (p_app_scope collate "C") or
    (approval.subject is not null and approval.subject <> p_subject) then return false; end if;

  select s.* into state from public.aif_tiktok_oauth_states s
    where s.user_id = p_user and s.environment = p_environment and s.state_hash = p_state for update;
  if not found or state.app_generation <> p_generation or state.consumed_at is null or state.invalidated_at is not null then return false; end if;
  select t.* into attempt from aif_tiktok_first_link_lab.attempts t
    where t.user_id = p_user and t.environment = p_environment and t.state_hash = p_state for update;
  if not found or attempt.saved_at is not null or attempt.epoch <> p_epoch or attempt.expected_revision <> p_revision or
    attempt.expected_subject is distinct from approval.subject or
    attempt.receipt_hash is distinct from pg_catalog.encode(pg_catalog.sha256(p_receipt), 'hex') then return false; end if;

  select c.* into existing from aif_tiktok_first_link_lab.connections c
    where c.user_id = p_user and c.environment = p_environment for update;
  if found then
    if approval.subject is null or existing.subject <> p_subject or existing.app_scope <> approval.app_scope or
      existing.revision <> p_revision then return false; end if;
  elsif approval.subject is not null or p_revision <> 0 then
    return false;
  end if;

  saved_time := pg_catalog.clock_timestamp();
  now_ms := pg_catalog.floor(extract(epoch from saved_time) * 1000)::bigint;
  if state.expires_at_ms <= now_ms or p_access_expiry <= now_ms or p_refresh_expiry <= now_ms then return false; end if;

  if approval.subject is null then
    update aif_tiktok_first_link_lab.approvals a set subject = p_subject
      where a.user_id = p_user and a.environment = p_environment;
  end if;
  update aif_tiktok_first_link_lab.attempts t set saved_at = saved_time
    where t.user_id = p_user and t.environment = p_environment and t.state_hash = p_state;
  insert into aif_tiktok_first_link_lab.connections
    (user_id, environment, app_scope, app_generation, epoch, subject, revision, access_box, refresh_box, access_expires_ms, refresh_expires_ms)
    values (p_user, p_environment, p_app_scope, p_generation, p_epoch, p_subject, p_revision + 1, p_access, p_refresh, p_access_expiry, p_refresh_expiry)
    on conflict (user_id, environment) do update set app_generation = excluded.app_generation, epoch = excluded.epoch,
      revision = excluded.revision, access_box = excluded.access_box, refresh_box = excluded.refresh_box,
      access_expires_ms = excluded.access_expires_ms, refresh_expires_ms = excluded.refresh_expires_ms;
  return true;
end;
$$;

revoke all on all functions in schema aif_tiktok_first_link_lab
  from public, anon, authenticated, service_role, aif_tt_first_link_approver, aif_tt_first_link_runner;
grant execute on function aif_tiktok_first_link_lab.set_approval(uuid,text,bigint,text,bigint,boolean) to aif_tt_first_link_approver;
grant execute on function aif_tiktok_first_link_lab.issue(uuid,text,bigint,text,bigint,bigint,text,text,text,bigint),
  aif_tiktok_first_link_lab.consume(uuid,text,bigint,text,bigint,bigint,text,text,text,bigint,text),
  aif_tiktok_first_link_lab.save(uuid,text,bigint,text,bigint,bigint,text,bytea,bytea,bytea,bytea,bigint,bigint)
  to aif_tt_first_link_runner;
