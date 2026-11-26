-- Synthetic PostgreSQL 17 only. Install after the pinned token envelope candidate.
do $$
begin
  if current_database() <> 'qa_aif_tiktok_token_envelopes_20261126' then
    raise exception 'TikTok outbound attempt candidate requires the isolated token envelope database';
  end if;
end;
$$;

create schema aif_tiktok_outbound_attempt_lab;
revoke all on schema aif_tiktok_outbound_attempt_lab
  from public, anon, authenticated, service_role, aif_tt_token_lab_writer, aif_tt_token_lab_reader;
grant usage on schema aif_tiktok_outbound_attempt_lab
  to aif_tt_attempt_lab_claim, aif_tt_attempt_lab_observe, aif_tt_attempt_lab_recover;

create table aif_tiktok_outbound_attempt_lab.attempt_gates (
  user_id uuid not null references auth.users (id) on delete cascade,
  environment text collate pg_catalog."C" not null check (environment = 'sandbox'),
  blocked_by_conflict boolean not null default false,
  primary key (user_id, environment)
);

create table aif_tiktok_outbound_attempt_lab.attempts (
  user_id uuid not null,
  environment text collate pg_catalog."C" not null check (environment = 'sandbox'),
  attempt_id uuid not null,
  app_generation bigint not null check (app_generation between 1 and 9007199254740991),
  account_id text collate pg_catalog."C" not null check (account_id ~ '^fixture-account-[a-z0-9-]{1,50}$'),
  approval_generation bigint not null check (approval_generation between 1 and 9007199254740991),
  revision bigint not null check (revision between 1 and 9007199254740991),
  proof_hash text collate pg_catalog."C" not null unique check (proof_hash ~ '^[0-9a-f]{64}$'),
  post text collate pg_catalog."C" not null default 'unobserved'
    check (post in ('unobserved', 'processing', 'inbox', 'published', 'failed')),
  post_conflict text collate pg_catalog."C" check (post_conflict is null
    or (post = 'published' and post_conflict = 'failed') or (post = 'failed' and post_conflict = 'published')),
  primary key (user_id, environment, attempt_id),
  foreign key (user_id, environment) references aif_tiktok_outbound_attempt_lab.attempt_gates on delete cascade
);

-- Limit nonterminal attempts independently of terminal conflicts. A late conflict may
-- coexist with a newer attempt that already acquired the gate.
create unique index one_unresolved_attempt on aif_tiktok_outbound_attempt_lab.attempts (user_id, environment)
  where post not in ('published', 'failed');

alter table aif_tiktok_outbound_attempt_lab.attempt_gates enable row level security;
alter table aif_tiktok_outbound_attempt_lab.attempts enable row level security;
revoke all on all tables in schema aif_tiktok_outbound_attempt_lab from public, anon, authenticated, service_role,
  aif_tt_token_lab_writer, aif_tt_token_lab_reader, aif_tt_attempt_lab_claim, aif_tt_attempt_lab_observe, aif_tt_attempt_lab_recover;

create function aif_tiktok_outbound_attempt_lab.claim_attempt(
  p_user_id uuid, p_environment text, p_attempt_id uuid, p_app_generation bigint, p_account_id text,
  p_approval_generation bigint, p_revision bigint, p_proof_hash text
)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
declare
  access_expiry bigint;
  blocked_by_conflict boolean;
begin
  if p_attempt_id is null or (p_proof_hash collate pg_catalog."C" ~ '^[0-9a-f]{64}$') is not true
    or not aif_tiktok_token_envelope_lab.lock_approval(
      p_user_id, p_environment, p_app_generation, p_account_id, p_approval_generation, true) then
    return false;
  end if;

  -- The pinned helper locks app, then approval. Read connection authority before touching attempts.
  select c.access_expires_at_ms into access_expiry from aif_tiktok_token_envelope_lab.connections c
    where c.user_id = p_user_id and c.environment = p_environment and c.app_generation = p_app_generation
      and c.account_id = p_account_id and c.approval_generation = p_approval_generation and c.revision = p_revision
      and c.granted_scopes = array['user.info.basic', 'video.upload']::text[] for share;
  if not found or access_expiry <= pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint then
    return false;
  end if;

  -- Take the per-member gate after connection authority and before inserting an attempt.
  insert into aif_tiktok_outbound_attempt_lab.attempt_gates (user_id, environment)
    values (p_user_id, p_environment) on conflict do nothing;
  select g.blocked_by_conflict into blocked_by_conflict from aif_tiktok_outbound_attempt_lab.attempt_gates g
    where g.user_id = p_user_id and g.environment = p_environment for update;
  if not found or blocked_by_conflict
    or access_expiry <= pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint then
    return false;
  end if;

  insert into aif_tiktok_outbound_attempt_lab.attempts
    (user_id, environment, attempt_id, app_generation, account_id, approval_generation, revision, proof_hash)
    values (p_user_id, p_environment, p_attempt_id, p_app_generation, p_account_id, p_approval_generation, p_revision, p_proof_hash)
    on conflict do nothing;
  return found;
end;
$$;

create function aif_tiktok_outbound_attempt_lab.record_observation(
  p_user_id uuid, p_environment text, p_attempt_id uuid, p_app_generation bigint, p_account_id text,
  p_approval_generation bigint, p_revision bigint, p_proof text, p_post text
)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
declare
  observed aif_tiktok_outbound_attempt_lab.attempts%rowtype;
  proof_digest text;
begin
  if (p_post in ('processing', 'inbox', 'published', 'failed')) is not true
    or (p_proof collate pg_catalog."C" ~ '^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$') is not true then
    return false;
  end if;

  proof_digest := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_proof, 'UTF8')), 'hex');
  -- Match the proof before locking the gate. This join locks only the gate, then
  -- the observation locks the original attempt. Neither step locks authority rows.
  perform 1 from aif_tiktok_outbound_attempt_lab.attempt_gates g
    join aif_tiktok_outbound_attempt_lab.attempts a using (user_id, environment)
    where a.user_id = p_user_id and a.environment = p_environment and a.attempt_id = p_attempt_id
      and a.proof_hash = proof_digest for update of g;
  if not found then return false; end if;

  select a.* into observed from aif_tiktok_outbound_attempt_lab.attempts a
    where a.user_id = p_user_id and a.environment = p_environment and a.attempt_id = p_attempt_id
      and a.app_generation = p_app_generation and a.account_id = p_account_id
      and a.approval_generation = p_approval_generation and a.revision = p_revision
      and a.proof_hash = proof_digest
    for update;
  if not found then return false; end if;

  if observed.post in ('published', 'failed') then
    if p_post in ('published', 'failed') and observed.post <> p_post and observed.post_conflict is null then
      update aif_tiktok_outbound_attempt_lab.attempt_gates g set blocked_by_conflict = true
        where g.user_id = observed.user_id and g.environment = observed.environment and not g.blocked_by_conflict;
      update aif_tiktok_outbound_attempt_lab.attempts a set post_conflict = p_post
        where a.user_id = observed.user_id and a.environment = observed.environment and a.attempt_id = observed.attempt_id;
    end if;
  elsif p_post in ('published', 'failed') or observed.post = 'unobserved'
    or (observed.post = 'processing' and p_post = 'inbox') then
    update aif_tiktok_outbound_attempt_lab.attempts a set post = p_post
      where a.user_id = observed.user_id and a.environment = observed.environment and a.attempt_id = observed.attempt_id;
  end if;
  return true;
end;
$$;

create function aif_tiktok_outbound_attempt_lab.recover_attempt(
  p_user_id uuid, p_environment text, p_attempt_id uuid, p_app_generation bigint, p_account_id text,
  p_approval_generation bigint, p_revision bigint
)
returns table (observation text, conflict text) language sql stable security definer set search_path = ''
as $$
  select case when a.post = 'unobserved' then 'unconfirmed' else a.post end, a.post_conflict
    from aif_tiktok_outbound_attempt_lab.attempts a
    where a.user_id = p_user_id and a.environment = p_environment and a.attempt_id = p_attempt_id
      and a.app_generation = p_app_generation and a.account_id = p_account_id
      and a.approval_generation = p_approval_generation and a.revision = p_revision;
$$;

revoke all on all functions in schema aif_tiktok_outbound_attempt_lab from public, anon, authenticated, service_role,
  aif_tt_token_lab_writer, aif_tt_token_lab_reader, aif_tt_attempt_lab_claim, aif_tt_attempt_lab_observe, aif_tt_attempt_lab_recover;
grant execute on function aif_tiktok_outbound_attempt_lab.claim_attempt(uuid,text,uuid,bigint,text,bigint,bigint,text)
  to aif_tt_attempt_lab_claim;
grant execute on function aif_tiktok_outbound_attempt_lab.record_observation(uuid,text,uuid,bigint,text,bigint,bigint,text,text)
  to aif_tt_attempt_lab_observe;
grant execute on function aif_tiktok_outbound_attempt_lab.recover_attempt(uuid,text,uuid,bigint,text,bigint,bigint)
  to aif_tt_attempt_lab_recover;
