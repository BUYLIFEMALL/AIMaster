-- Isolated PostgreSQL fixture candidate (2026-11-27, Master msg_85e26f756878).
-- Load the fixed state, issuance, lookup and first-link candidates first, then define
-- this function and restrict execution in the same transaction.
--
-- The trusted server supplies the member from the verified AIMaster session, the sandbox
-- mode and the state digest from the validated callback. The read returns the pending
-- state together with the binding recorded when it was issued, but only while that
-- binding still equals the current approval, app generation and connection revision.
-- Consumed, invalidated, expired, superseded or reserved authority returns no row.
-- Reading grants nothing: only the separately committed consumption may proceed.
create function aif_tiktok_first_link_lab.get_pending_binding(
  p_user uuid,
  p_environment text,
  p_state text
)
returns table (
  app_generation bigint,
  callback_uri text,
  browser_nonce_hash text,
  expires_at_ms bigint,
  app_scope text,
  approval_epoch bigint,
  expected_revision bigint,
  subject bytea
)
language sql volatile security definer
set search_path = ''
as $function$
  -- The fixed lookup already requires sandbox, an enabled current app generation,
  -- an unconsumed and uninvalidated state, and an unexpired deadline.
  select p.app_generation, p.callback_uri, p.browser_nonce_hash, p.expires_at_ms,
    a.app_scope, t.epoch, t.expected_revision, t.expected_subject
  from public.aif_tiktok_get_pending_oauth_state(p_user, p_environment, p_state) as p
  join aif_tiktok_first_link_lab.attempts as t
    on t.user_id = p_user and t.environment = p_environment and t.state_hash = p_state
  join aif_tiktok_first_link_lab.approvals as a
    on a.user_id = p_user and a.environment = p_environment
  where t.receipt_hash is null and t.saved_at is null
    and a.active and a.app_generation = p.app_generation and a.epoch = t.epoch
    and t.expected_subject is not distinct from a.subject
    and coalesce((
      select c.revision from aif_tiktok_first_link_lab.connections as c
      where c.user_id = p_user and c.environment = p_environment
    ), 0) = t.expected_revision
    and not exists (
      select 1 from aif_tiktok_first_link_lab.attempts as r
      where r.user_id = p_user and r.environment = p_environment and r.epoch = t.epoch
        and r.expected_revision = t.expected_revision and r.receipt_hash is not null and r.saved_at is null
    );
$function$;

revoke all on function aif_tiktok_first_link_lab.get_pending_binding(uuid, text, text)
  from public, anon, authenticated, service_role, aif_tt_first_link_approver, aif_tt_first_link_runner;
grant execute on function aif_tiktok_first_link_lab.get_pending_binding(uuid, text, text)
  to aif_tt_first_link_runner;
