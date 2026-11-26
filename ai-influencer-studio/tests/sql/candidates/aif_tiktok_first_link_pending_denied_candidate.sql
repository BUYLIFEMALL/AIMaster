-- Isolated fixture extension. Install with its grants in one transaction after the fixed first-link SQL.
-- The caller supplies the server-verified member. The read uses one snapshot and confers no right to consume.
create function aif_tiktok_first_link_lab.load_pending(p_user uuid, p_environment text, p_state text)
returns table (
  app_generation bigint, app_scope text, approval_epoch bigint, expected_revision bigint, expected_subject bytea,
  browser_nonce_hash text, callback_uri text, expires_at_ms bigint
)
language sql volatile security definer set search_path = '' as $$
  select s.app_generation, a.app_scope, t.epoch, t.expected_revision, t.expected_subject,
    s.browser_nonce_hash, s.callback_uri, s.expires_at_ms
  from public.aif_tiktok_oauth_states s
  join public.aif_tiktok_oauth_app_generations g using (user_id, environment)
  join aif_tiktok_first_link_lab.approvals a using (user_id, environment)
  join aif_tiktok_first_link_lab.attempts t using (user_id, environment, state_hash)
  left join aif_tiktok_first_link_lab.connections c using (user_id, environment)
  where p_environment collate pg_catalog."C" = 'sandbox' and s.user_id = p_user
    and s.environment = p_environment and s.state_hash = p_state
    and g.enabled and a.active and s.app_generation = g.generation and a.app_generation = g.generation
    and t.epoch = a.epoch and t.expected_revision = coalesce(c.revision, 0)
    and t.expected_subject is not distinct from a.subject and c.subject is not distinct from a.subject
    -- A same-app reapproval retains the connection's revision even when its old epoch is inactive.
    and (c.revision is null or c.app_scope = a.app_scope)
    and t.receipt_hash is null and t.saved_at is null
    and s.consumed_at is null and s.invalidated_at is null
    and s.expires_at_ms > pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000);
$$;

create function aif_tiktok_first_link_lab.consume_denied(
  p_user uuid, p_environment text, p_generation bigint, p_app_scope text, p_epoch bigint, p_revision bigint,
  p_subject bytea, p_state text, p_nonce_hash text, p_callback text, p_expiry bigint
)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  current_revision bigint;
  connected_subject bytea;
  connected_scope text;
begin
  if (p_revision between 0 and 9007199254740990) is not true or
    not aif_tiktok_first_link_lab.lock_app(p_user, p_environment, p_generation) then return false; end if;

  perform 1 from aif_tiktok_first_link_lab.approvals a
    where a.user_id = p_user and a.environment = p_environment and a.active and a.app_generation = p_generation
      and a.epoch = p_epoch and a.app_scope = p_app_scope collate pg_catalog."C"
      and a.subject is not distinct from p_subject for update;
  if not found then return false; end if;

  perform 1 from public.aif_tiktok_oauth_states s
    where s.user_id = p_user and s.environment = p_environment and s.state_hash = p_state and s.app_generation = p_generation
      and s.browser_nonce_hash = p_nonce_hash and s.callback_uri = p_callback and s.expires_at_ms = p_expiry
      and s.consumed_at is null and s.invalidated_at is null for update;
  if not found then return false; end if;

  perform 1 from aif_tiktok_first_link_lab.attempts t
    where t.user_id = p_user and t.environment = p_environment and t.state_hash = p_state and t.epoch = p_epoch
      and t.expected_revision = p_revision and t.expected_subject is not distinct from p_subject
      and t.receipt_hash is null and t.saved_at is null for update;
  if not found then return false; end if;

  -- The app lock also serializes the fixed connection writers. The connection itself is not changed here.
  select c.revision, c.subject, c.app_scope into current_revision, connected_subject, connected_scope
    from aif_tiktok_first_link_lab.connections c where c.user_id = p_user and c.environment = p_environment;
  if coalesce(current_revision, 0) <> p_revision or connected_subject is distinct from p_subject or
    (current_revision is not null and connected_scope collate pg_catalog."C" is distinct from p_app_scope) then return false; end if;

  -- The fixed function rechecks wall-clock expiry under these locks and changes only consumed_at.
  return public.aif_tiktok_consume_oauth_state(p_user, p_environment, p_generation, p_state, p_nonce_hash, p_callback, p_expiry);
end;
$$;

revoke all on function aif_tiktok_first_link_lab.load_pending(uuid,text,text),
  aif_tiktok_first_link_lab.consume_denied(uuid,text,bigint,text,bigint,bigint,bytea,text,text,text,bigint)
  from public, anon, authenticated, service_role, aif_tt_first_link_approver, aif_tt_first_link_runner;
grant execute on function aif_tiktok_first_link_lab.load_pending(uuid,text,text),
  aif_tiktok_first_link_lab.consume_denied(uuid,text,bigint,text,bigint,bigint,bytea,text,text,text,bigint)
  to aif_tt_first_link_runner;
