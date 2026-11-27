\set ON_ERROR_STOP 0
select 'after_B' k, (select count(*) from public.user_api_keys where user_id='b0000000-0000-4000-8000-00000000000b')::text b_rows,
 (select count(*) from public.aif_tiktok_oauth_app_generations where user_id='b0000000-0000-4000-8000-00000000000b')::text b_generations,
 (select count(*) from public.user_api_keys where user_id='c0000000-0000-4000-8000-00000000000c')::text c_rows_kept;
\echo == REPLICA boundary: postgres sets session_replication_role=replica and deletes member C
begin;
set local session_replication_role = replica;
delete from auth.users where id='c0000000-0000-4000-8000-00000000000c';
select 'in_replica' k, (select count(*) from public.user_api_keys where user_id='c0000000-0000-4000-8000-00000000000c')::text c_orphan_keys,
 (select count(*) from public.aif_tiktok_oauth_app_generations where user_id='c0000000-0000-4000-8000-00000000000c')::text c_orphan_generations;
rollback;
select 'replica_rolled_back' k, (select count(*) from auth.users where id='c0000000-0000-4000-8000-00000000000c')::text c_user, (select count(*) from public.user_api_keys where user_id='c0000000-0000-4000-8000-00000000000c')::text c_rows;
