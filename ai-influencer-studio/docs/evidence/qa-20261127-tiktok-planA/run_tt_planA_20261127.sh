W="C:/Users/ADMINI~1/AppData/Local/Temp/claude/79d92c8f8cffe9a2/442ebb35-6bdb-48f3-ab50-8f43e5238014/scratchpad/aifgate-localsb"
DB=supabase_db_aifgate-localsb
P() { docker exec -i "$DB" psql -U postgres -X "$@"; }
step() { echo; echo "######## $1"; }
step "E0 environment"
P -At -c "select current_user, (select rolsuper from pg_roles where rolname=current_user), current_setting('server_version'), pg_get_userbyid((select relowner from pg_class where oid='auth.users'::regclass))"
step "E1 prerequisite prod-shape table + roles + 3 fixed state candidates (unchanged HEAD)"
P -q -v ON_ERROR_STOP=1 < "$W/tt_pre_prod_shape.sql" && echo "pre ok"
for f in aif_tiktok_oauth_state_candidate.sql aif_tiktok_oauth_issue_candidate.sql aif_tiktok_oauth_state_lookup_candidate.sql; do
  P -q -v ON_ERROR_STOP=1 --echo-errors < "$W/tt_pre_$f" 2>&1 | tail -2; echo "$f exit=${PIPESTATUS[0]}"
done
P -At -F '|' < "$W/tt_snap.sql" > "$W/tt_snap_before.txt"; cat "$W/tt_snap_before.txt"
step "E2 HEAD original shared_credentials (expect failure, nothing left)"
P -q -v ON_ERROR_STOP=1 --echo-errors -1 < "$W/tt_shared_credentials_head.sql" 2>&1 | grep -E "ERROR|STATEMENT" | head -2
P -At -F '|' < "$W/tt_snap.sql" > "$W/tt_snap_after_head.txt"; diff "$W/tt_snap_before.txt" "$W/tt_snap_after_head.txt" && echo "unchanged after original failure"
step "E3 Plan A with injected failure at the end (expect full rollback)"
{ cat "$W/tt_shared_credentials_planA.sql"; echo "select 1/0;"; } > "$W/tt_planA_fail.sql"
P -q -v ON_ERROR_STOP=1 --echo-errors -1 < "$W/tt_planA_fail.sql" 2>&1 | grep -E "ERROR" | head -1
P -At -F '|' < "$W/tt_snap.sql" > "$W/tt_snap_after_fail.txt"; diff "$W/tt_snap_before.txt" "$W/tt_snap_after_fail.txt" && echo "unchanged after injected failure"
step "E4 apply Plan A (single transaction)"
P -q -v ON_ERROR_STOP=1 --echo-errors -1 < "$W/tt_shared_credentials_planA.sql" 2>&1 | tail -3; echo "exit=${PIPESTATUS[0]}"
P -At -F '|' < "$W/tt_snap.sql" > "$W/tt_snap_after.txt"; diff "$W/tt_snap_before.txt" "$W/tt_snap_after.txt"
step "E5 re-apply Plan A (expect clean refusal, unchanged)"
P -q -v ON_ERROR_STOP=1 --echo-errors -1 < "$W/tt_shared_credentials_planA.sql" 2>&1 | grep ERROR | head -1
P -At -F '|' < "$W/tt_snap.sql" > "$W/tt_snap_after_repeat.txt"; diff "$W/tt_snap_after.txt" "$W/tt_snap_after_repeat.txt" && echo "unchanged after repeat"
step "E6 grants: browser roles cannot execute credential functions"
P -At -c "select r, has_function_privilege(r,'aif_tiktok_credentials.set_app_pair(uuid,text,bigint,text,text,text)','execute'), has_function_privilege(r,'aif_tiktok_credentials.get_app_pair(uuid,text,bigint)','execute') from unnest(array['anon','authenticated','service_role','aif_tt_envelope_lab_connector']) r"
step "E7 deletion probes"
P < "$W/tt_probe.sql" 2>&1
docker exec -i -e PGPASSWORD=postgres "$DB" psql -h 127.0.0.1 -U supabase_auth_admin -d postgres -X < "$W/tt_probe_authadmin.sql" 2>&1
P < "$W/tt_probe_after.sql" 2>&1
step "E8 final snapshot vs after-apply (test-only connector grant removed)"
P -At -F '|' < "$W/tt_snap.sql" > "$W/tt_snap_final.txt"; diff "$W/tt_snap_after.txt" "$W/tt_snap_final.txt" && echo "final equals after-apply"
