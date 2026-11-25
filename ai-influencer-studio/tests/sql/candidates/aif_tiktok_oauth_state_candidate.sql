-- TikTok sandbox OAuth state consumption candidate for an isolated fixture only.
-- Install as one transaction so the function never commits with default grants.
-- Future app registration, rotation, issuance and invalidation must lock the
-- same member/environment generation row before touching any pending state.

create table public.aif_tiktok_oauth_app_generations (
  user_id uuid not null references auth.users (id) on delete cascade,
  environment text collate "C" not null check (environment = 'sandbox'),
  generation bigint not null check (generation between 1 and 9007199254740991),
  enabled boolean not null default false,
  primary key (user_id, environment)
);

create table public.aif_tiktok_oauth_states (
  user_id uuid not null,
  environment text collate "C" not null,
  app_generation bigint not null check (app_generation between 1 and 9007199254740991),
  state_hash text collate "C" not null check (state_hash ~ '^[0-9a-f]{64}$'),
  browser_nonce_hash text collate "C" not null check (browser_nonce_hash ~ '^[0-9a-f]{64}$'),
  callback_uri text collate "C" not null check (callback_uri = 'https://ai-influencer.buylife.xyz/api/tiktok/callback'),
  expires_at_ms bigint not null check (expires_at_ms between 1 and 9007199254740991),
  consumed_at timestamptz,
  invalidated_at timestamptz,
  check (consumed_at is null or invalidated_at is null),
  primary key (user_id, environment, state_hash),
  foreign key (user_id, environment) references public.aif_tiktok_oauth_app_generations (user_id, environment) on delete cascade
);

create unique index aif_tiktok_oauth_states_pending_uidx
  on public.aif_tiktok_oauth_states (user_id, environment)
  where consumed_at is null and invalidated_at is null;

alter table public.aif_tiktok_oauth_app_generations enable row level security;
alter table public.aif_tiktok_oauth_states enable row level security;
revoke all on table public.aif_tiktok_oauth_app_generations, public.aif_tiktok_oauth_states
  from public, anon, authenticated, service_role;

-- The service caller supplies the member from the verified AIMaster session.
-- A true result is usable only after commit. OAuth exchange happens afterwards.
create function public.aif_tiktok_consume_oauth_state(
  p_user_id uuid,
  p_environment text,
  p_app_generation bigint,
  p_state_hash text,
  p_browser_nonce_hash text,
  p_callback_uri text,
  p_expected_expiry_ms bigint
)
returns boolean
language plpgsql volatile security definer
set search_path = ''
as $function$
declare
  current_generation bigint;
  app_enabled boolean;
  consumed_time timestamptz;
begin
  if p_environment is distinct from 'sandbox'
    or p_callback_uri is distinct from 'https://ai-influencer.buylife.xyz/api/tiktok/callback' then
    return false;
  end if;

  select g.generation, g.enabled into current_generation, app_enabled
  from public.aif_tiktok_oauth_app_generations as g
  where g.user_id = p_user_id and g.environment = p_environment
  for update;
  if not found or not app_enabled or current_generation is distinct from p_app_generation then
    return false;
  end if;

  perform 1
  from public.aif_tiktok_oauth_states as s
  where s.user_id = p_user_id and s.environment = p_environment and s.state_hash = p_state_hash
    and s.app_generation = current_generation and s.browser_nonce_hash = p_browser_nonce_hash
    and s.callback_uri = p_callback_uri and s.expires_at_ms = p_expected_expiry_ms
    and s.consumed_at is null and s.invalidated_at is null
  for update;
  if not found then
    return false;
  end if;

  -- Both locks are acquired before consulting the DB wall clock. A request can
  -- expire while it waits on either row. The supplied expiry is a match value.
  consumed_time := pg_catalog.clock_timestamp();
  if p_expected_expiry_ms <= pg_catalog.floor(extract(epoch from consumed_time) * 1000) then
    return false;
  end if;

  update public.aif_tiktok_oauth_states as s
  set consumed_at = consumed_time
  where s.user_id = p_user_id and s.environment = p_environment and s.state_hash = p_state_hash;
  return found;
end;
$function$;

revoke all on function public.aif_tiktok_consume_oauth_state(uuid, text, bigint, text, text, text, bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.aif_tiktok_consume_oauth_state(uuid, text, bigint, text, text, text, bigint)
  to service_role;
