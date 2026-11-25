-- Isolated candidate. Load the accepted consumption and issuance candidates first.
-- Define the function and restrict execution in the same transaction.

-- The caller supplies the member ID from the verified AIMaster session and the
-- state digest from the validated callback. This read grants no right to exchange
-- an authorization code: only a separately committed consumption can do that.
create function public.aif_tiktok_get_pending_oauth_state(
  p_user_id uuid,
  p_environment text,
  p_state_hash text
)
returns table (
  app_generation bigint,
  callback_uri text,
  browser_nonce_hash text,
  expires_at_ms bigint
)
language sql volatile security definer
set search_path = ''
as $function$
  select s.app_generation, s.callback_uri, s.browser_nonce_hash, s.expires_at_ms
  from public.aif_tiktok_oauth_states as s
  join public.aif_tiktok_oauth_app_generations as g
    on g.user_id = s.user_id and g.environment = s.environment
  where p_environment collate pg_catalog."C" = 'sandbox'
    and s.user_id = p_user_id and s.environment = p_environment and s.state_hash = p_state_hash
    and g.enabled and s.app_generation = g.generation
    and s.consumed_at is null and s.invalidated_at is null
    and s.expires_at_ms > pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000);
$function$;

revoke all on function public.aif_tiktok_get_pending_oauth_state(uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.aif_tiktok_get_pending_oauth_state(uuid, text, text)
  to service_role;
