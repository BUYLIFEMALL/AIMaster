\set ON_ERROR_STOP 0
\echo == CASCADE-2 supabase_auth_admin (GoTrue admin deleteUser / dashboard path) deletes member B
select current_user;
delete from auth.users where id='b0000000-0000-4000-8000-00000000000b';
