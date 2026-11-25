-- Synthetic PostgreSQL 17 fixture. Install after the fixed state and issue candidates.
do $$
begin
  if current_database() <> 'qa_aif_tiktok_token_envelopes_20261126' then
    raise exception 'TikTok token envelope candidate requires its isolated fixture database';
  end if;
end;
$$;

create schema aif_tiktok_token_envelope_lab;
revoke all on schema aif_tiktok_token_envelope_lab from public, anon, authenticated, service_role;
grant usage on schema aif_tiktok_token_envelope_lab to aif_tt_token_lab_writer, aif_tt_token_lab_reader;

-- 44 header bytes plus 1 to 8192 ciphertext bytes, in canonical unpadded Base64url.
-- Only syntax is checked here. The server authenticates the pair, metadata and purpose.
create function aif_tiktok_token_envelope_lab.box_key_id(p_box text)
returns text language plpgsql immutable strict security invoker set search_path = ''
as $$
declare
  key_id text;
  payload text;
  payload_length integer;
  tail text;
begin
  if pg_catalog.octet_length(p_box) not between 75 and 11028 then return null; end if;
  key_id := pg_catalog.split_part(p_box, ':', 3);
  payload := pg_catalog.split_part(p_box, ':', 4);
  payload_length := pg_catalog.length(payload);
  if p_box collate pg_catalog."C" <> 'token-box:v1:' || key_id || ':' || payload
    or pg_catalog.length(key_id) not between 1 and 32 or key_id collate pg_catalog."C" ~ '[^A-Za-z0-9_-]'
    or payload_length not between 60 and 10982 or payload collate pg_catalog."C" ~ '[^A-Za-z0-9_-]' then
    return null;
  end if;
  tail := pg_catalog.right(payload, 1);
  case payload_length % 4
    when 1 then return null;
    when 2 then if tail collate pg_catalog."C" !~ '[AQgw]' then return null; end if;
    when 3 then if tail collate pg_catalog."C" !~ '[AEIMQUYcgkosw048]' then return null; end if;
    else null;
  end case;
  return key_id;
end;
$$;

create table aif_tiktok_token_envelope_lab.approvals (
  user_id uuid not null,
  environment text collate pg_catalog."C" not null,
  app_generation bigint not null check (app_generation between 1 and 9007199254740991),
  account_id text collate pg_catalog."C" not null check (account_id ~ '^fixture-account-[a-z0-9-]{1,50}$'),
  approval_generation bigint not null check (approval_generation between 1 and 9007199254740991),
  active boolean not null,
  primary key (user_id, environment, app_generation, account_id),
  foreign key (user_id, environment)
    references public.aif_tiktok_oauth_app_generations (user_id, environment) on delete cascade
);

create table aif_tiktok_token_envelope_lab.receipts (
  user_id uuid not null,
  environment text collate pg_catalog."C" not null,
  state_hash text collate pg_catalog."C" not null,
  receipt_hash text collate pg_catalog."C" not null unique check (receipt_hash ~ '^[0-9a-f]{64}$'),
  account_id text collate pg_catalog."C" not null,
  expected_revision bigint not null check (expected_revision between 0 and 9007199254740990),
  approval_generation bigint not null check (approval_generation between 1 and 9007199254740991),
  saved_at timestamptz,
  primary key (user_id, environment, state_hash),
  foreign key (user_id, environment, state_hash)
    references public.aif_tiktok_oauth_states (user_id, environment, state_hash) on delete cascade
);

create table aif_tiktok_token_envelope_lab.connections (
  user_id uuid not null,
  environment text collate pg_catalog."C" not null,
  app_generation bigint not null check (app_generation between 1 and 9007199254740991),
  account_id text collate pg_catalog."C" not null,
  approval_generation bigint not null check (approval_generation between 1 and 9007199254740991),
  revision bigint not null check (revision between 1 and 9007199254740991),
  access_box text not null,
  refresh_box text not null,
  granted_scopes text[] not null check (granted_scopes = array['user.info.basic', 'video.upload']::text[]),
  access_expires_at_ms bigint not null check (access_expires_at_ms between 1 and 9007199254740991),
  refresh_expires_at_ms bigint not null check (refresh_expires_at_ms between 1 and 9007199254740991),
  check ((aif_tiktok_token_envelope_lab.box_key_id(access_box) =
    aif_tiktok_token_envelope_lab.box_key_id(refresh_box)) is true),
  primary key (user_id, environment),
  foreign key (user_id, environment)
    references public.aif_tiktok_oauth_app_generations (user_id, environment) on delete cascade
);

alter table aif_tiktok_token_envelope_lab.approvals enable row level security;
alter table aif_tiktok_token_envelope_lab.receipts enable row level security;
alter table aif_tiktok_token_envelope_lab.connections enable row level security;
revoke all on all tables in schema aif_tiktok_token_envelope_lab
  from public, anon, authenticated, service_role, aif_tt_token_lab_writer, aif_tt_token_lab_reader;

-- All flows lock the app first. Writers reserve its update lock before the fixed state RPC.
-- The fixture owner changes approval under the same app lock and retains its generation on revoke.
create function aif_tiktok_token_envelope_lab.lock_approval(
  p_user_id uuid, p_environment text, p_app_generation bigint, p_account_id text,
  p_approval_generation bigint, p_write boolean
)
returns boolean language plpgsql volatile security invoker set search_path = ''
as $$
begin
  if p_environment is distinct from 'sandbox' then return false; end if;
  if p_write then
    perform 1 from public.aif_tiktok_oauth_app_generations g
      where g.user_id = p_user_id and g.environment = p_environment
        and g.generation = p_app_generation and g.enabled for update;
  else
    perform 1 from public.aif_tiktok_oauth_app_generations g
      where g.user_id = p_user_id and g.environment = p_environment
        and g.generation = p_app_generation and g.enabled for share;
  end if;
  if not found then return false; end if;

  perform 1 from aif_tiktok_token_envelope_lab.approvals a
    where a.user_id = p_user_id and a.environment = p_environment and a.app_generation = p_app_generation
      and a.account_id = p_account_id and a.approval_generation = p_approval_generation and a.active for share;
  return found;
end;
$$;

create function aif_tiktok_token_envelope_lab.consume_with_receipt(
  p_user_id uuid, p_environment text, p_app_generation bigint, p_state_hash text,
  p_browser_nonce_hash text, p_callback_uri text, p_expected_expiry_ms bigint,
  p_receipt_hash text, p_account_id text, p_expected_revision bigint, p_approval_generation bigint
)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
begin
  if (p_receipt_hash collate pg_catalog."C" ~ '^[0-9a-f]{64}$') is not true
    or (p_expected_revision between 0 and 9007199254740990) is not true
    or not aif_tiktok_token_envelope_lab.lock_approval(
      p_user_id, p_environment, p_app_generation, p_account_id, p_approval_generation, true) then
    return false;
  end if;
  if not public.aif_tiktok_consume_oauth_state(p_user_id, p_environment, p_app_generation,
    p_state_hash, p_browser_nonce_hash, p_callback_uri, p_expected_expiry_ms) then
    return false;
  end if;

  insert into aif_tiktok_token_envelope_lab.receipts
    (user_id, environment, state_hash, receipt_hash, account_id, expected_revision, approval_generation)
    values (p_user_id, p_environment, p_state_hash, p_receipt_hash, p_account_id, p_expected_revision, p_approval_generation);
  return true;
end;
$$;

create function aif_tiktok_token_envelope_lab.save_connection(
  p_user_id uuid, p_environment text, p_app_generation bigint, p_state_hash text, p_receipt text,
  p_expected_revision bigint, p_account_id text, p_approval_generation bigint, p_access_box text, p_refresh_box text,
  p_scopes text[], p_access_expires_at_ms bigint, p_refresh_expires_at_ms bigint
)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
declare
  proof aif_tiktok_token_envelope_lab.receipts%rowtype;
  existing aif_tiktok_token_envelope_lab.connections%rowtype;
  saved_time timestamptz;
  now_ms bigint;
begin
  if (p_expected_revision between 0 and 9007199254740990) is not true
    or (p_receipt collate pg_catalog."C" ~ '^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$') is not true
    or (aif_tiktok_token_envelope_lab.box_key_id(p_access_box) =
      aif_tiktok_token_envelope_lab.box_key_id(p_refresh_box)) is not true
    or (p_access_expires_at_ms between 1 and 9007199254740991) is not true
    or (p_refresh_expires_at_ms between 1 and 9007199254740991) is not true
    or (p_scopes is distinct from array['user.info.basic', 'video.upload']::text[]
      and p_scopes is distinct from array['video.upload', 'user.info.basic']::text[])
    or not aif_tiktok_token_envelope_lab.lock_approval(
      p_user_id, p_environment, p_app_generation, p_account_id, p_approval_generation, true) then
    return false;
  end if;

  select r.* into proof from aif_tiktok_token_envelope_lab.receipts r
    where r.user_id = p_user_id and r.environment = p_environment and r.state_hash = p_state_hash for update;
  if not found or proof.saved_at is not null or proof.expected_revision is distinct from p_expected_revision
    or proof.account_id is distinct from p_account_id or proof.approval_generation is distinct from p_approval_generation
    or proof.receipt_hash <> pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_receipt, 'UTF8')), 'hex') then
    return false;
  end if;

  select c.* into existing from aif_tiktok_token_envelope_lab.connections c
    where c.user_id = p_user_id and c.environment = p_environment for update;
  if found then
    if existing.app_generation <> p_app_generation or existing.account_id <> p_account_id
      or existing.revision <> p_expected_revision then return false; end if;
  elsif p_expected_revision <> 0 then
    return false;
  end if;

  saved_time := pg_catalog.clock_timestamp();
  now_ms := pg_catalog.floor(extract(epoch from saved_time) * 1000)::bigint;
  if p_access_expires_at_ms <= now_ms or p_refresh_expires_at_ms <= now_ms or not exists (
    select 1 from public.aif_tiktok_oauth_states s
      where s.user_id = p_user_id and s.environment = p_environment and s.state_hash = p_state_hash
        and s.app_generation = p_app_generation and s.consumed_at is not null
        and s.invalidated_at is null and s.expires_at_ms > now_ms
  ) then return false; end if;

  update aif_tiktok_token_envelope_lab.receipts set saved_at = saved_time
    where user_id = p_user_id and environment = p_environment and state_hash = p_state_hash;

  insert into aif_tiktok_token_envelope_lab.connections
    (user_id, environment, app_generation, account_id, approval_generation, revision,
     access_box, refresh_box, granted_scopes, access_expires_at_ms, refresh_expires_at_ms)
    values (p_user_id, p_environment, p_app_generation, p_account_id, p_approval_generation, p_expected_revision + 1,
      p_access_box, p_refresh_box, array['user.info.basic', 'video.upload']::text[], p_access_expires_at_ms, p_refresh_expires_at_ms)
    on conflict (user_id, environment) do update set
      approval_generation = excluded.approval_generation, revision = excluded.revision,
      access_box = excluded.access_box, refresh_box = excluded.refresh_box, granted_scopes = excluded.granted_scopes,
      access_expires_at_ms = excluded.access_expires_at_ms, refresh_expires_at_ms = excluded.refresh_expires_at_ms;
  return true;
end;
$$;

create function aif_tiktok_token_envelope_lab.read_for_use(
  p_user_id uuid, p_environment text, p_app_generation bigint, p_account_id text,
  p_approval_generation bigint, p_revision bigint, p_purpose text
)
returns setof aif_tiktok_token_envelope_lab.connections
language plpgsql volatile security definer set search_path = ''
as $$
declare
  current_connection aif_tiktok_token_envelope_lab.connections%rowtype;
  now_ms bigint;
begin
  if (p_purpose in ('access', 'refresh')) is not true or not aif_tiktok_token_envelope_lab.lock_approval(
    p_user_id, p_environment, p_app_generation, p_account_id, p_approval_generation, false) then
    return;
  end if;
  select c.* into current_connection from aif_tiktok_token_envelope_lab.connections c
    where c.user_id = p_user_id and c.environment = p_environment and c.app_generation = p_app_generation
      and c.account_id = p_account_id and c.approval_generation = p_approval_generation and c.revision = p_revision
      and c.granted_scopes = array['user.info.basic', 'video.upload']::text[] for share;
  if not found then return; end if;

  now_ms := pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint;
  if (case p_purpose when 'access' then current_connection.access_expires_at_ms
      else current_connection.refresh_expires_at_ms end) > now_ms then
    return next current_connection;
  end if;
  return;
end;
$$;

revoke all on all functions in schema aif_tiktok_token_envelope_lab
  from public, anon, authenticated, service_role, aif_tt_token_lab_writer, aif_tt_token_lab_reader;
grant execute on function aif_tiktok_token_envelope_lab.consume_with_receipt(uuid,text,bigint,text,text,text,bigint,text,text,bigint,bigint),
  aif_tiktok_token_envelope_lab.save_connection(uuid,text,bigint,text,text,bigint,text,bigint,text,text,text[],bigint,bigint)
  to aif_tt_token_lab_writer;
grant execute on function aif_tiktok_token_envelope_lab.read_for_use(uuid,text,bigint,text,bigint,bigint,text)
  to aif_tt_token_lab_reader;
