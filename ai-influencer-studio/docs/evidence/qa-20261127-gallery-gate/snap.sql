-- 권한·멤버십 스냅샷 (전후 비교용)
select 'schema_public_acl' k, coalesce(array_to_string(nspacl, ','), '<default>') v from pg_namespace where nspname = 'public'
union all select 'aif_history_acl', coalesce(array_to_string(relacl, ','), '<default>') from pg_class where oid = 'public.aif_history'::regclass
union all select 'member_assets_acl', coalesce(array_to_string(relacl, ','), '<default>') from pg_class where oid = 'public.member_assets'::regclass
union all select 'auth_users_acl', coalesce(array_to_string(relacl, ','), '<default>') from pg_class where oid = 'auth.users'::regclass
union all select 'gate_role_members', coalesce((select string_agg(pg_get_userbyid(m.member) || ' via ' || pg_get_userbyid(m.grantor) || ' admin=' || m.admin_option || ' set=' || m.set_option, '; ' order by 1)
  from pg_auth_members m join pg_roles r on r.oid = m.roleid where r.rolname = 'aif_gallery_gate_owner'), '<none>')
union all select 'gate_role_public_create', coalesce((select has_schema_privilege('aif_gallery_gate_owner', 'public', 'create')::text from pg_roles where rolname = 'aif_gallery_gate_owner'), '<no role>')
union all select 'gate_role_exists', (select count(*)::text from pg_roles where rolname = 'aif_gallery_gate_owner')
union all select 'aif_private_exists', (select count(*)::text from pg_namespace where nspname = 'aif_private')
union all select 'policies_hist_assets', (select count(*)::text from pg_policies where tablename in ('aif_history', 'member_assets'))
union all select 'member_assets_triggers', (select count(*)::text from pg_trigger where tgrelid = 'public.member_assets'::regclass and not tgisinternal)
order by 1;
