-- Synthetic PostgreSQL 17 connection fixture only. Install with the unchanged
-- OAuth state candidates in one transaction. The boxes are synthetic markers.
do $$
begin
  if current_database() <> 'qa_aif_tiktok_connection_20261126' then
    raise exception 'TikTok connection candidate requires its isolated fixture database';
  end if;
end;
$$;

create table public.aif_tiktok_oauth_test_accounts (
  user_id uuid not null,
  environment text collate "C" not null,
  app_generation bigint not null check (app_generation between 1 and 9007199254740991),
  account_id text collate "C" not null check (account_id ~ '^fixture-account-[a-z0-9-]{1,50}$'),
  primary key (user_id, environment, app_generation, account_id),
  foreign key (user_id, environment)
    references public.aif_tiktok_oauth_app_generations (user_id, environment) on delete cascade
);

create table public.aif_tiktok_oauth_connection_receipts (
  user_id uuid not null,
  environment text collate "C" not null,
  state_hash text collate "C" not null,
  receipt_hash text collate "C" not null unique check (receipt_hash ~ '^[0-9a-f]{64}$'),
  account_id text collate "C" not null,
  expected_revision bigint not null check (expected_revision between 0 and 9007199254740990),
  saved_at timestamptz,
  primary key (user_id, environment, state_hash),
  foreign key (user_id, environment, state_hash)
    references public.aif_tiktok_oauth_states (user_id, environment, state_hash) on delete cascade
);

create table public.aif_tiktok_oauth_connections (
  user_id uuid not null,
  environment text collate "C" not null,
  app_generation bigint not null check (app_generation between 1 and 9007199254740991),
  account_id text collate "C" not null,
  revision bigint not null check (revision between 1 and 9007199254740991),
  access_box text not null,
  refresh_box text not null,
  granted_scopes text[] not null,
  access_expires_at_ms bigint not null check (access_expires_at_ms between 1 and 9007199254740991),
  refresh_expires_at_ms bigint not null check (refresh_expires_at_ms between 1 and 9007199254740991),
  primary key (user_id, environment),
  foreign key (user_id, environment)
    references public.aif_tiktok_oauth_app_generations (user_id, environment) on delete cascade
);

alter table public.aif_tiktok_oauth_test_accounts enable row level security;
alter table public.aif_tiktok_oauth_connection_receipts enable row level security;
alter table public.aif_tiktok_oauth_connections enable row level security;
revoke all on table public.aif_tiktok_oauth_test_accounts, public.aif_tiktok_oauth_connection_receipts,
  public.aif_tiktok_oauth_connections from public, anon, authenticated, service_role, aif_tt_connection_lab_writer;

create schema aif_tiktok_connection_lab;
revoke all on schema aif_tiktok_connection_lab from public, anon, authenticated, service_role;
grant usage on schema aif_tiktok_connection_lab to aif_tt_connection_lab_writer;

-- Both stages take the authority lock before the approval lock. The shared
-- approval lock serializes against withdrawal by DELETE until this transaction ends.
create function aif_tiktok_connection_lab.lock_approved_app(
  p_user_id uuid, p_environment text, p_app_generation bigint, p_account_id text
)
returns boolean language plpgsql volatile security invoker set search_path = ''
as $$
begin
  perform 1 from public.aif_tiktok_oauth_app_generations g
    where g.user_id = p_user_id and g.environment = p_environment
      and g.generation = p_app_generation and g.enabled for update;
  if not found then return false; end if;

  perform 1 from public.aif_tiktok_oauth_test_accounts a
    where a.user_id = p_user_id and a.environment = p_environment
      and a.app_generation = p_app_generation and a.account_id = p_account_id for share;
  return found;
end;
$$;

-- The server holds a random per-attempt receipt in memory. It sends only the
-- digest here, and can proceed only after this request confirms the commit.
create function aif_tiktok_connection_lab.consume_with_receipt(
  p_user_id uuid, p_environment text, p_app_generation bigint,
  p_state_hash text, p_browser_nonce_hash text, p_callback_uri text, p_expected_expiry_ms bigint,
  p_receipt_hash text, p_account_id text, p_expected_revision bigint
)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
begin
  if p_receipt_hash is null or p_receipt_hash collate "C" !~ '^[0-9a-f]{64}$'
    or p_expected_revision is null or p_expected_revision not between 0 and 9007199254740990 then
    return false;
  end if;

  if not aif_tiktok_connection_lab.lock_approved_app(p_user_id, p_environment, p_app_generation, p_account_id) then
    return false;
  end if;

  if not public.aif_tiktok_consume_oauth_state(p_user_id, p_environment, p_app_generation,
    p_state_hash, p_browser_nonce_hash, p_callback_uri, p_expected_expiry_ms) then
    return false;
  end if;

  insert into public.aif_tiktok_oauth_connection_receipts
    (user_id, environment, state_hash, receipt_hash, account_id, expected_revision)
    values (p_user_id, p_environment, p_state_hash, p_receipt_hash, p_account_id, p_expected_revision);
  return true;
end;
$$;

create function aif_tiktok_connection_lab.save_connection(
  p_user_id uuid, p_environment text, p_app_generation bigint, p_state_hash text, p_receipt text,
  p_expected_revision bigint, p_account_id text, p_access_box text, p_refresh_box text,
  p_scopes text[], p_access_expires_at_ms bigint, p_refresh_expires_at_ms bigint
)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
declare
  proof public.aif_tiktok_oauth_connection_receipts%rowtype;
  existing public.aif_tiktok_oauth_connections%rowtype;
  saved_time timestamptz;
  now_ms bigint;
begin
  if p_environment is distinct from 'sandbox'
    or p_expected_revision is null or p_expected_revision not between 0 and 9007199254740990
    or p_receipt is null or p_receipt collate "C" !~ '^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$'
    or p_account_id is null or p_account_id collate "C" !~ '^fixture-account-[a-z0-9-]{1,50}$'
    or p_access_box is null or p_access_box collate "C" !~ '^fixture-box:v1:[a-z0-9-]{1,100}$'
    or p_refresh_box is null or p_refresh_box collate "C" !~ '^fixture-box:v1:[a-z0-9-]{1,100}$'
    or p_access_expires_at_ms is null or p_access_expires_at_ms not between 1 and 9007199254740991
    or p_refresh_expires_at_ms is null or p_refresh_expires_at_ms not between 1 and 9007199254740991
    or (p_scopes is distinct from array['user.info.basic', 'video.upload']::text[]
      and p_scopes is distinct from array['video.upload', 'user.info.basic']::text[]) then
    return false;
  end if;

  -- Lock authority, approval, proof, then connection. The authority row also
  -- serializes first insertion when there is no connection row yet.
  if not aif_tiktok_connection_lab.lock_approved_app(p_user_id, p_environment, p_app_generation, p_account_id) then
    return false;
  end if;

  select r.* into proof from public.aif_tiktok_oauth_connection_receipts r
    where r.user_id = p_user_id and r.environment = p_environment and r.state_hash = p_state_hash for update;
  if not found or proof.saved_at is not null or proof.expected_revision is distinct from p_expected_revision
    or proof.account_id is distinct from p_account_id
    or proof.receipt_hash <> pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_receipt, 'UTF8')), 'hex') then
    return false;
  end if;

  select c.* into existing from public.aif_tiktok_oauth_connections c
    where c.user_id = p_user_id and c.environment = p_environment for update;
  if found then
    if existing.app_generation <> p_app_generation or existing.account_id <> p_account_id
      or existing.revision <> p_expected_revision then return false; end if;
  elsif p_expected_revision <> 0 then
    return false;
  end if;

  saved_time := pg_catalog.clock_timestamp();
  now_ms := pg_catalog.floor(extract(epoch from saved_time) * 1000)::bigint;
  if p_access_expires_at_ms <= now_ms or p_refresh_expires_at_ms <= now_ms
    or not exists (
      select 1 from public.aif_tiktok_oauth_states s
      where s.user_id = p_user_id and s.environment = p_environment and s.state_hash = p_state_hash
        and s.app_generation = p_app_generation and s.consumed_at is not null
        and s.invalidated_at is null and s.expires_at_ms > now_ms
    ) or not exists (
      select 1 from public.aif_tiktok_oauth_test_accounts a
      where a.user_id = p_user_id and a.environment = p_environment
        and a.app_generation = p_app_generation and a.account_id = p_account_id
    ) then
    return false;
  end if;

  update public.aif_tiktok_oauth_connection_receipts
    set saved_at = saved_time
    where user_id = p_user_id and environment = p_environment and state_hash = p_state_hash;

  if existing.revision is null then
    insert into public.aif_tiktok_oauth_connections
      (user_id, environment, app_generation, account_id, revision,
        access_box, refresh_box, granted_scopes, access_expires_at_ms, refresh_expires_at_ms)
      values (p_user_id, p_environment, p_app_generation, p_account_id, 1,
        p_access_box, p_refresh_box, p_scopes, p_access_expires_at_ms, p_refresh_expires_at_ms);
  else
    update public.aif_tiktok_oauth_connections
      set revision = p_expected_revision + 1, access_box = p_access_box, refresh_box = p_refresh_box,
        granted_scopes = p_scopes, access_expires_at_ms = p_access_expires_at_ms,
        refresh_expires_at_ms = p_refresh_expires_at_ms
      where user_id = p_user_id and environment = p_environment;
  end if;
  return true;
end;
$$;

revoke all on all functions in schema aif_tiktok_connection_lab from public, anon, authenticated, service_role;
grant execute on function aif_tiktok_connection_lab.consume_with_receipt(uuid,text,bigint,text,text,text,bigint,text,text,bigint),
  aif_tiktok_connection_lab.save_connection(uuid,text,bigint,text,text,bigint,text,text,text,text[],bigint,bigint)
  to aif_tt_connection_lab_writer;
