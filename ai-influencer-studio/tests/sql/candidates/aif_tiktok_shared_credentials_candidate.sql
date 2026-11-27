-- Plan A (2026-11-27 CC-SNS-01, accepted by Master msg_8fde1d9834b4; QA copy sha256 a6816a07, GT1 independent PASS msg_ffbb3e29c297).
-- Supabase non-superuser: no auth.users trigger; the reserved-row guard admits only the FK cascade after the parent row is gone.
-- Supported deletion: normal origin-mode deletes (postgres, supabase_auth_admin). In session_replication_role=replica
-- PostgreSQL skips FK actions, so reserved rows would be left like every other auth.users child; that mode is not supported.
-- Synthetic PostgreSQL 17 fixture only. Load after the fixed state candidates.
-- Run the setup and this candidate in one transaction.
do $$
begin
  if current_database() <> 'qa_aif_tiktok_envelope_20261126' then
    raise exception 'TikTok credential candidate requires its isolated fixture database';
  end if;
end;
$$;

alter table public.user_api_keys drop constraint user_api_keys_provider_check;
alter table public.user_api_keys add constraint user_api_keys_provider_check check (
  provider in ('bolta_webhook_secret', 'bolta_api_key', 'vidu', 'runway', 'aliexpress_app_key', 'aliexpress_app_secret', 'aliexpress_tracking_id', 'anthropic', 'apify', 'cloudflare_account_id', 'cloudflare_workers_ai_token', 'coupang_access_key', 'coupang_secret_key', 'coupang_wing_access_key', 'coupang_wing_secret_key', 'coupang_wing_user_id', 'coupang_wing_vendor_id', 'cronjob_org_api_key', 'data_go_kr_service_key', 'domeggook_api_key', 'elevenlabs', 'elevenst_api_key', 'facebook_app_id', 'facebook_app_secret', 'fal', 'fixed_ip_proxy_url', 'gemini', 'google_client_id', 'google_client_secret', 'groq', 'huggingface', 'json2video', 'kakao_admin_key', 'kakao_client_secret', 'kakao_js_key', 'kakao_rest_api_key', 'meta_app_id', 'meta_app_secret', 'naver_ads_api_key', 'naver_ads_customer_id', 'naver_ads_secret_key', 'naver_client_id', 'naver_client_secret', 'ncp_access_key', 'ncp_secret_key', 'openai', 'openrouter', 'perplexity', 'pexels', 'pixabay', 'replicate', 'resend_api_key', 'seoul_opendata_api_key', 'serpapi', 'suno', 'tavily', 'threads_app_id', 'threads_app_secret', 'toss_access_key', 'toss_publisher_id', 'toss_secret_key', 'unsplash', 'upstage', 'vworld_api_key', 'vworld_domain', 'xai', 'youtube_api_key', 'tiktok_sandbox_client_key', 'tiktok_sandbox_client_secret')
);

create policy aif_tiktok_hide_app_credentials on public.user_api_keys
  as restrictive for all to anon, authenticated
  using (provider not in ('tiktok_sandbox_client_key', 'tiktok_sandbox_client_secret'))
  with check (provider not in ('tiktok_sandbox_client_key', 'tiktok_sandbox_client_secret'));

create schema aif_tiktok_credentials;
-- [Supabase non-superuser] temporary, removed before the end of this file.
grant aif_tt_envelope_lab_owner to current_user;
grant create on schema aif_tiktok_credentials to aif_tt_envelope_lab_owner;
revoke all on schema aif_tiktok_credentials from public;
grant usage on schema aif_tiktok_credentials to aif_tt_envelope_lab_owner, aif_tt_envelope_lab_connector;

-- Only the restricted definer owner receives row privileges over this exact pair.
grant select (user_id, provider, api_key), insert (user_id, provider, api_key),
  update (api_key), delete on public.user_api_keys to aif_tt_envelope_lab_owner;
create policy aif_tiktok_credential_owner on public.user_api_keys
  for all to aif_tt_envelope_lab_owner
  using (provider in ('tiktok_sandbox_client_key', 'tiktok_sandbox_client_secret'))
  with check (provider in ('tiktok_sandbox_client_key', 'tiktok_sandbox_client_secret'));

alter table public.aif_tiktok_oauth_app_generations add column pair_fingerprint text collate "C";
alter table public.aif_tiktok_oauth_app_generations add check (
  enabled = (pair_fingerprint is not null) and (pair_fingerprint is null or pair_fingerprint ~ '^[0-9a-f]{64}$')
);
grant select (user_id, environment, generation, enabled, pair_fingerprint),
  insert (user_id, environment, generation, enabled, pair_fingerprint),
  update (generation, enabled, pair_fingerprint)
  on public.aif_tiktok_oauth_app_generations to aif_tt_envelope_lab_owner;
create policy aif_tiktok_credential_generation_owner
  on public.aif_tiktok_oauth_app_generations for all to aif_tt_envelope_lab_owner
  using (environment = 'sandbox') with check (environment = 'sandbox');

grant select (user_id, environment, consumed_at, invalidated_at), update (invalidated_at)
  on public.aif_tiktok_oauth_states to aif_tt_envelope_lab_owner;
create policy aif_tiktok_credential_state_owner
  on public.aif_tiktok_oauth_states for all to aif_tt_envelope_lab_owner
  using (environment = 'sandbox') with check (environment = 'sandbox');

create function aif_tiktok_credentials.protect_pair()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  -- Plan A: the FK cascade runs as the table owner after the parent auth.users row is gone.
  -- Only that DELETE passes; a live parent, any other role, or any other operation is still refused.
  -- Nested on purpose: the auth.users lookup is prepared and run only for a DELETE by the table owner.
  if tg_op = 'DELETE' then
    if old.provider in ('tiktok_sandbox_client_key', 'tiktok_sandbox_client_secret') then
      if current_user = (select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid) then
        if not exists (select 1 from auth.users u where u.id = old.user_id) then
          return old;
        end if;
      end if;
    end if;
  end if;
  if current_user <> 'aif_tt_envelope_lab_owner' and (
    (tg_op <> 'INSERT' and old.provider in ('tiktok_sandbox_client_key', 'tiktok_sandbox_client_secret'))
    or (tg_op <> 'DELETE' and new.provider in ('tiktok_sandbox_client_key', 'tiktok_sandbox_client_secret'))
  ) then
    raise insufficient_privilege using message = 'reserved TikTok credential row';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger aif_tiktok_protect_pair before insert or update or delete on public.user_api_keys
  for each row execute function aif_tiktok_credentials.protect_pair();
alter table public.user_api_keys enable always trigger aif_tiktok_protect_pair;
revoke truncate on public.user_api_keys from public, anon, authenticated, service_role;

-- Lock the existing auth parent before the generation, without granting the
-- credential owner UPDATE on auth.users. Only this fixed query runs as its owner.
create function aif_tiktok_credentials.lock_member(p_user_id uuid)
returns boolean language sql security definer set search_path = ''
as $$
  select exists (select 1 from auth.users u where u.id = p_user_id for key share);
$$;

-- [Plan A] no auth.users trigger: member deletion is handled by the FK cascade admitted in protect_pair().

create function aif_tiktok_credentials.get_app_generation(p_user_id uuid, p_environment text)
returns table (generation bigint, enabled boolean) language sql stable security definer set search_path = ''
as $$
  select g.generation, g.enabled
  from public.aif_tiktok_oauth_app_generations g
  where p_environment collate "C" = 'sandbox'
    and g.user_id = p_user_id and g.environment = p_environment;
$$;
alter function aif_tiktok_credentials.get_app_generation(uuid,text) owner to aif_tt_envelope_lab_owner;

create function aif_tiktok_credentials.get_app_pair(p_user_id uuid, p_environment text, p_generation bigint)
returns table (client_key_box text, client_secret_box text) language sql stable security definer set search_path = ''
as $$
  select k.api_key, s.api_key
  from public.aif_tiktok_oauth_app_generations g
  join public.user_api_keys k on k.user_id = g.user_id and k.provider = 'tiktok_sandbox_client_key'
  join public.user_api_keys s on s.user_id = g.user_id and s.provider = 'tiktok_sandbox_client_secret'
  where p_environment collate "C" = 'sandbox' and g.user_id = p_user_id
    and g.environment = p_environment and g.enabled and g.generation = p_generation;
$$;
alter function aif_tiktok_credentials.get_app_pair(uuid,text,bigint) owner to aif_tt_envelope_lab_owner;

-- Values come from the verified app server. The DB checks the v1 Base64url
-- encoding only. Authentication and scope binding belong to the server module.
create function aif_tiktok_credentials.set_app_pair(
  p_user_id uuid, p_environment text, p_expected_generation bigint,
  p_client_key_box text, p_client_secret_box text, p_fingerprint text
)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  app_generation bigint;
  app_fingerprint text;
  app_enabled boolean;
  disable_pair boolean := p_client_key_box is null and p_client_secret_box is null and p_fingerprint is null;
begin
  if p_user_id is null or p_environment is distinct from 'sandbox'
    or p_expected_generation is null or p_expected_generation not between 0 and 9007199254740991 then
    return false;
  end if;
  if not disable_pair and (
    p_fingerprint is null or p_fingerprint collate "C" !~ '^[0-9a-f]{64}$'
    or exists (
      select 1 from (values (p_client_key_box), (p_client_secret_box)) as box(value)
      where box.value is null or left(box.value, 7) collate "C" <> 'box:v1:'
        -- 44 header bytes plus 1..1024 ciphertext bytes, unpadded.
        or length(box.value) - 7 not between 60 and 1424
        or substring(box.value from 8) collate "C" ~ '[^A-Za-z0-9_-]'
        -- Canonical trailing Base64url digits have zero unused bits.
        or case (length(box.value) - 7) % 4
          when 0 then false
          when 2 then right(box.value, 1) collate "C" !~ '^[AQgw]$'
          when 3 then right(box.value, 1) collate "C" !~ '^[AEIMQUYcgkosw048]$'
          else true
        end
    )
  ) then
    return false;
  end if;
  if not aif_tiktok_credentials.lock_member(p_user_id) then return false; end if;

  -- Create a serialization point for simultaneous first registrations.
  if p_expected_generation = 0 and not disable_pair then
    insert into public.aif_tiktok_oauth_app_generations (user_id, environment, generation, enabled)
      values (p_user_id, 'sandbox', 1, false)
      on conflict (user_id, environment) do nothing
      returning generation into app_generation;
  end if;
  if app_generation is null then
    select g.generation, g.enabled, g.pair_fingerprint into app_generation, app_enabled, app_fingerprint
      from public.aif_tiktok_oauth_app_generations g
      where g.user_id = p_user_id and g.environment = 'sandbox' for update;
    if not found then
      return disable_pair and p_expected_generation = 0;
    end if;
    if app_generation <> p_expected_generation then return false; end if;
    if disable_pair and not app_enabled then return true; end if;
    if not disable_pair and app_enabled and app_fingerprint = p_fingerprint then
      return exists (select 1 from aif_tiktok_credentials.get_app_pair(p_user_id, 'sandbox', app_generation));
    end if;
    if app_generation = 9007199254740991 then return false; end if;
    app_generation := app_generation + 1;
  end if;

  if disable_pair then
    delete from public.user_api_keys
      where user_id = p_user_id and provider in ('tiktok_sandbox_client_key', 'tiktok_sandbox_client_secret');
  else
    insert into public.user_api_keys (user_id, provider, api_key) values
      (p_user_id, 'tiktok_sandbox_client_key', p_client_key_box),
      (p_user_id, 'tiktok_sandbox_client_secret', p_client_secret_box)
      on conflict (user_id, provider) do update set api_key = excluded.api_key;
  end if;
  update public.aif_tiktok_oauth_app_generations
    set generation = app_generation, enabled = not disable_pair, pair_fingerprint = p_fingerprint
    where user_id = p_user_id and environment = 'sandbox';
  update public.aif_tiktok_oauth_states set invalidated_at = pg_catalog.clock_timestamp()
    where user_id = p_user_id and environment = 'sandbox'
      and consumed_at is null and invalidated_at is null;
  return true;
end;
$$;
alter function aif_tiktok_credentials.set_app_pair(uuid,text,bigint,text,text,text) owner to aif_tt_envelope_lab_owner;

revoke all on all functions in schema aif_tiktok_credentials
  from public, anon, authenticated, service_role, aif_tt_envelope_lab_connector;
grant execute on function aif_tiktok_credentials.lock_member(uuid) to aif_tt_envelope_lab_owner;
grant execute on function aif_tiktok_credentials.get_app_generation(uuid,text),
  aif_tiktok_credentials.get_app_pair(uuid,text,bigint),
  aif_tiktok_credentials.set_app_pair(uuid,text,bigint,text,text,text) to aif_tt_envelope_lab_connector;

-- [Supabase non-superuser] remove the temporary grants.
revoke create on schema aif_tiktok_credentials from aif_tt_envelope_lab_owner;
revoke aif_tt_envelope_lab_owner from current_user;
