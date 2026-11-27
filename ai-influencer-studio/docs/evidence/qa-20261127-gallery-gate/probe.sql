\set ON_ERROR_STOP 0
\echo == 1 schema objects
select (select count(*) from pg_namespace where nspname='aif_private') schema_n,
 (select count(*) from pg_roles where rolname='aif_gallery_gate_owner') role_n,
 (select count(*) from pg_proc where proname in ('aif_gallery_step','aif_video_member_lease_acquire','aif_video_member_lease_release','aif_video_member_lease_holds')) func_n,
 (select count(*) from pg_trigger where tgname='aif_guard_video_index') trig_n,
 (select count(*) from pg_policies where tablename in ('aif_history','member_assets')) policy_n;
\echo == 2 grants (anon/authenticated must be false, service_role true)
select r, has_function_privilege(r,'public.aif_gallery_step(uuid,text,uuid,text,bigint,uuid,text,text)','execute') gate,
 has_function_privilege(r,'public.aif_video_member_lease_acquire(uuid,uuid,uuid)','execute') lease
from unnest(array['anon','authenticated','service_role']) r;

\echo == 3 real auth user (GoTrue schema)
insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000','11111111-1111-4111-8111-111111111111','authenticated','authenticated','qa-a@example.invalid',now(),now()),
       ('00000000-0000-0000-0000-000000000000','22222222-2222-4222-8222-222222222222','authenticated','authenticated','qa-b@example.invalid',now(),now());
insert into public.aif_history (id,user_id,image_path) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111/history/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg');

\echo == 4 gate as service_role (existing photo without gate row, absent video)
set role service_role;
select public.aif_gallery_step('11111111-1111-4111-8111-111111111111','photo','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','observe') ->> 'status' photo_observe;
select public.aif_gallery_step('11111111-1111-4111-8111-111111111111','video','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','observe') ->> 'status' video_observe;
\echo == 5 lease
select public.aif_video_member_lease_acquire('11111111-1111-4111-8111-111111111111','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','cccccccc-cccc-4ccc-8ccc-cccccccccccc') first_acquire;
select public.aif_video_member_lease_acquire('11111111-1111-4111-8111-111111111111','dddddddd-dddd-4ddd-8ddd-dddddddddddd','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') second_acquire_other_video;
select public.aif_video_member_lease_holds('11111111-1111-4111-8111-111111111111','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') holds;
reset role;

\echo == 6 trigger on shared member_assets (other program row, aif video index 0, index 1)
insert into public.member_assets (user_id,source_slug,kind,source_table,source_id,source_index) values ('22222222-2222-4222-8222-222222222222','other-app','image','other_table','f0000000-0000-4000-8000-000000000001',3);
insert into public.member_assets (user_id,source_slug,kind,source_table,source_id,source_index) values ('11111111-1111-4111-8111-111111111111','ai-influencer-studio','video','aif_videos','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',0);
\echo (next must fail: invalid gallery video index)
insert into public.member_assets (user_id,source_slug,kind,source_table,source_id,source_index) values ('11111111-1111-4111-8111-111111111111','ai-influencer-studio','video','aif_videos','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',1);
select source_table, count(*) from public.member_assets group by 1 order by 1;

\echo == 7 gate rows / leases before user delete
select (select count(*) from aif_private.gallery_artifacts) artifacts, (select count(*) from aif_private.video_member_leases) leases;
\echo == 8 delete auth user A (cascade through tables owned by low-privilege role)
delete from auth.users where id='11111111-1111-4111-8111-111111111111';
select (select count(*) from aif_private.gallery_artifacts) artifacts, (select count(*) from aif_private.video_member_leases) leases,
 (select count(*) from public.aif_history) history, (select count(*) from public.member_assets) assets;
