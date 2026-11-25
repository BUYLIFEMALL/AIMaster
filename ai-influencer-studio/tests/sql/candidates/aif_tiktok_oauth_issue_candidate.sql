-- Isolated TikTok sandbox issuance. Load the accepted consumption candidate first.
-- Apply the index, function and grants in one transaction.

create unique index aif_tiktok_oauth_states_state_hash_uidx
  on public.aif_tiktok_oauth_states (state_hash);

-- The service caller derives the member and app generation from the verified
-- session and member-owned app. Use the issued state only after commit.
create function public.aif_tiktok_issue_oauth_state(
  p_user_id uuid,
  p_environment text,
  p_app_generation bigint,
  p_state_hash text,
  p_browser_nonce_hash text,
  p_callback_uri text,
  p_expires_at_ms bigint
)
returns boolean
language plpgsql volatile security definer
set search_path = ''
as $function$
declare
  current_generation bigint;
  app_enabled boolean;
  issue_time timestamptz;
  now_ms bigint;
begin
  if p_environment is distinct from 'sandbox'
    or p_callback_uri is distinct from 'https://ai-influencer.buylife.xyz/api/tiktok/callback'
    or (p_state_hash collate pg_catalog."C" ~ '^[0-9a-f]{64}$') is not true
    or (p_browser_nonce_hash collate pg_catalog."C" ~ '^[0-9a-f]{64}$') is not true
    or p_state_hash = p_browser_nonce_hash
    or p_expires_at_ms is null then
    return false;
  end if;

  -- Same order as consumption and rotation: app generation, then pending state.
  select g.generation, g.enabled into current_generation, app_enabled
  from public.aif_tiktok_oauth_app_generations as g
  where g.user_id = p_user_id and g.environment = p_environment
  for update;
  if not found or not app_enabled or current_generation is distinct from p_app_generation then
    return false;
  end if;

  perform 1
  from public.aif_tiktok_oauth_states as s
  where s.user_id = p_user_id and s.environment = p_environment
    and s.consumed_at is null and s.invalidated_at is null
  for update;

  issue_time := pg_catalog.clock_timestamp();
  now_ms := pg_catalog.floor(extract(epoch from issue_time) * 1000)::bigint;
  if p_expires_at_ms <= now_ms or p_expires_at_ms > now_ms + 600000 then
    return false;
  end if;

  begin
    -- Include expired pending rows so they cannot occupy the pending index.
    update public.aif_tiktok_oauth_states as s
    set invalidated_at = issue_time
    where s.user_id = p_user_id and s.environment = p_environment
      and s.consumed_at is null and s.invalidated_at is null;

    insert into public.aif_tiktok_oauth_states
      (user_id, environment, app_generation, state_hash, browser_nonce_hash, callback_uri, expires_at_ms)
    values
      (p_user_id, p_environment, current_generation, p_state_hash, p_browser_nonce_hash, p_callback_uri, p_expires_at_ms)
    on conflict (state_hash) do nothing;

    if found then
      -- An insert can wait on a digest being written by another member.
      now_ms := pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint;
      if p_expires_at_ms > now_ms and p_expires_at_ms <= now_ms + 600000 then
        return true;
      end if;
    end if;

    -- Roll back this block, including the preceding invalidation.
    raise exception using errcode = 'AIF01', message = 'TikTok OAuth state issuance rejected';
  exception when sqlstate 'AIF01' then
    return false;
  end;
end;
$function$;

revoke all on function public.aif_tiktok_issue_oauth_state(uuid, text, bigint, text, text, text, bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.aif_tiktok_issue_oauth_state(uuid, text, bigint, text, text, text, bigint)
  to service_role;
