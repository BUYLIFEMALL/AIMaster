-- Isolated PostgreSQL fixture candidate (2026-11-27, Master msg_115293792316).
-- Load the fixed state, issuance and first-link candidates first, then define this
-- function and restrict execution in the same transaction.
--
-- The trusted server supplies the member from the verified AIMaster session, the sandbox
-- mode and the expected app generation. The same expected generation bounds the next step,
-- where the server opens the member's app pair with loadAppPair(expectedGeneration); the two
-- reads must agree on one generation or the start is refused.
-- At most one row: the active approval bound to that enabled current generation, its app
-- scope and epoch, and the current connection revision and subject. The row is returned
-- only when it forms a binding that readBinding and issue accept: revision 0 with no
-- subject and no connection, or a connection whose subject and app scope equal the
-- approval's, with a revision no higher than issue allows. Reading grants nothing and
-- changes nothing; issue, consume and save still verify every value themselves.
create function aif_tiktok_first_link_lab.get_first_link_context(
  p_user uuid,
  p_environment text,
  p_expected_generation bigint
)
returns table (
  app_generation bigint,
  app_scope text,
  approval_epoch bigint,
  current_revision bigint,
  subject bytea
)
language sql volatile security definer
set search_path = ''
as $function$
  select g.generation, a.app_scope, a.epoch, coalesce(c.revision, 0), a.subject
  from public.aif_tiktok_oauth_app_generations as g
  join aif_tiktok_first_link_lab.approvals as a
    on a.user_id = g.user_id and a.environment = g.environment
  left join aif_tiktok_first_link_lab.connections as c
    on c.user_id = g.user_id and c.environment = g.environment
  where p_environment collate pg_catalog."C" = 'sandbox'
    and g.user_id = p_user and g.environment = p_environment
    and g.enabled and g.generation = p_expected_generation
    and a.active and a.app_generation = g.generation
    and coalesce(c.revision, 0) between 0 and 9007199254740990
    and case
      when c.user_id is null then a.subject is null
      else a.subject is not null and c.subject = a.subject and c.app_scope = a.app_scope
    end;
$function$;

revoke all on function aif_tiktok_first_link_lab.get_first_link_context(uuid, text, bigint)
  from public, anon, authenticated, service_role, aif_tt_first_link_approver, aif_tt_first_link_runner;
grant execute on function aif_tiktok_first_link_lab.get_first_link_context(uuid, text, bigint)
  to aif_tt_first_link_runner;
