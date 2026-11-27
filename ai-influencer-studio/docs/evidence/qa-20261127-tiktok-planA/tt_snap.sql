select 'auth_users_acl' k, coalesce(array_to_string(relacl, ','), '<default>') v from pg_class where oid = 'auth.users'::regclass
union all select 'auth_users_triggers', (select string_agg(tgname || ':' || tgenabled::text, ',' order by tgname) from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal)
union all select 'keys_acl', coalesce(array_to_string(relacl, ','), '<default>') from pg_class where oid = 'public.user_api_keys'::regclass
union all select 'keys_triggers', (select string_agg(tgname || ':' || tgenabled::text, ',' order by tgname) from pg_trigger where tgrelid = 'public.user_api_keys'::regclass and not tgisinternal)
union all select 'keys_policies', (select count(*)::text from pg_policies where tablename = 'user_api_keys')
union all select 'schema_public_acl', array_to_string(nspacl, ',') from pg_namespace where nspname = 'public'
union all select 'cred_schema_acl', coalesce((select array_to_string(nspacl, ',') from pg_namespace where nspname = 'aif_tiktok_credentials'), '<none>')
union all select 'owner_members', coalesce((select string_agg(pg_get_userbyid(m.member) || ' set=' || m.set_option || ' admin=' || m.admin_option, ';') from pg_auth_members m where m.roleid = (select oid from pg_roles where rolname = 'aif_tt_envelope_lab_owner')), '<none>')
union all select 'owner_cred_create', coalesce((select has_schema_privilege('aif_tt_envelope_lab_owner', 'aif_tiktok_credentials', 'create')::text where exists (select from pg_namespace where nspname = 'aif_tiktok_credentials')), '<none>')
union all select 'cred_functions', (select count(*)::text from pg_proc where pronamespace = (select oid from pg_namespace where nspname = 'aif_tiktok_credentials'))
order by 1;
