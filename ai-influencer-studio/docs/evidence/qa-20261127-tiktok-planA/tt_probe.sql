\set ON_ERROR_STOP 0
\set VERBOSITY default
\echo == setup synthetic members A B C (+ generic openai key for A)
insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at) values
 ('00000000-0000-0000-0000-000000000000','a0000000-0000-4000-8000-00000000000a','authenticated','authenticated','qa-tt-a@example.invalid',now(),now()),
 ('00000000-0000-0000-0000-000000000000','b0000000-0000-4000-8000-00000000000b','authenticated','authenticated','qa-tt-b@example.invalid',now(),now()),
 ('00000000-0000-0000-0000-000000000000','c0000000-0000-4000-8000-00000000000c','authenticated','authenticated','qa-tt-c@example.invalid',now(),now());
insert into public.user_api_keys (user_id, provider, api_key) values ('a0000000-0000-4000-8000-00000000000a','openai','synthetic-generic');
-- test harness only: let postgres act as the connector to register synthetic pairs
grant aif_tt_envelope_lab_connector to postgres;
set role aif_tt_envelope_lab_connector;
select 'pair_A' k, aif_tiktok_credentials.set_app_pair('a0000000-0000-4000-8000-00000000000a','sandbox',0,'box:v1:'||repeat('A',64),'box:v1:'||repeat('B',64),repeat('a',64)) v
union all select 'pair_B', aif_tiktok_credentials.set_app_pair('b0000000-0000-4000-8000-00000000000b','sandbox',0,'box:v1:'||repeat('C',64),'box:v1:'||repeat('D',64),repeat('b',64))
union all select 'pair_C', aif_tiktok_credentials.set_app_pair('c0000000-0000-4000-8000-00000000000c','sandbox',0,'box:v1:'||repeat('E',64),'box:v1:'||repeat('F',64),repeat('c',64));
reset role;
revoke aif_tt_envelope_lab_connector from postgres;
select 'rows' k, (select count(*) from public.user_api_keys where provider like 'tiktok_%')::text tiktok_rows, (select count(*) from public.aif_tiktok_oauth_app_generations)::text generations;

\echo == ALIVE-1 service_role deletes A reserved row while A exists (expect 42501 reserved TikTok credential row)
set role service_role;
delete from public.user_api_keys where user_id='a0000000-0000-4000-8000-00000000000a' and provider='tiktok_sandbox_client_key';
reset role;
\echo == ALIVE-2 table owner postgres deletes A reserved row while A exists (expect 42501)
delete from public.user_api_keys where user_id='a0000000-0000-4000-8000-00000000000a' and provider='tiktok_sandbox_client_key';
\echo == ALIVE-3 postgres updates A reserved row while A exists (expect 42501)
update public.user_api_keys set api_key='box:v1:'||repeat('Z',64) where user_id='a0000000-0000-4000-8000-00000000000a' and provider='tiktok_sandbox_client_key';
\echo == ALIVE-4 authenticated A deletes own reserved rows (restrictive policy hides them: expect DELETE 0)
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-00000000000a',true);
delete from public.user_api_keys where provider like 'tiktok_%';
commit;
\echo == ALIVE-5 another trigger-like path: service_role deletes via generic table delete of all A rows (expect 42501, openai row kept)
set role service_role;
delete from public.user_api_keys where user_id='a0000000-0000-4000-8000-00000000000a';
reset role;
select 'after_alive' k, (select count(*) from public.user_api_keys where user_id='a0000000-0000-4000-8000-00000000000a')::text a_rows;

\echo == ROLLBACK-1 delete A then rollback (rows intact)
begin;
delete from auth.users where id='a0000000-0000-4000-8000-00000000000a';
select 'inside_tx' k, (select count(*) from public.user_api_keys where user_id='a0000000-0000-4000-8000-00000000000a')::text a_rows_in_tx;
rollback;
\echo == ROLLBACK-2 delete A then fail (rows intact)
begin;
delete from auth.users where id='a0000000-0000-4000-8000-00000000000a';
select 1/0;
rollback;
select 'after_rollbacks' k, (select count(*) from auth.users where id='a0000000-0000-4000-8000-00000000000a')::text a_user, (select count(*) from public.user_api_keys where user_id='a0000000-0000-4000-8000-00000000000a')::text a_rows;

\echo == CASCADE-1 postgres (SQL editor / admin_delete_user RPC path) deletes member A
delete from auth.users where id='a0000000-0000-4000-8000-00000000000a';
select 'after_A' k, (select count(*) from public.user_api_keys where user_id='a0000000-0000-4000-8000-00000000000a')::text a_rows,
 (select count(*) from public.aif_tiktok_oauth_app_generations where user_id='a0000000-0000-4000-8000-00000000000a')::text a_generations,
 (select count(*) from public.user_api_keys where user_id in ('b0000000-0000-4000-8000-00000000000b','c0000000-0000-4000-8000-00000000000c'))::text bc_rows;
