\set ON_ERROR_STOP 0
\echo == other consumers on shared member_assets (service_role, as other programs do)
insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000','44444444-4444-4444-8444-444444444444','authenticated','authenticated','qa-d@example.invalid',now(),now());
set role service_role;
insert into public.member_assets (user_id,source_slug,kind,source_table,source_id,source_index) values ('44444444-4444-4444-8444-444444444444','free-music-studio','audio','music_tracks','f1000000-0000-4000-8000-000000000001',0),('44444444-4444-4444-8444-444444444444','free-music-studio','audio','music_tracks','f1000000-0000-4000-8000-000000000001',1);
update public.member_assets set title='renamed' where source_table='music_tracks';
update public.member_assets set source_index=5 where source_table='music_tracks' and source_index=1;
delete from public.member_assets where source_table='music_tracks' and source_index=5;
select 'other_program_rows' k, count(*) from public.member_assets where source_table='music_tracks';
\echo (next must fail: aif video identity change)
insert into public.member_assets (user_id,source_slug,kind,source_table,source_id,source_index) values ('44444444-4444-4444-8444-444444444444','ai-influencer-studio','video','aif_videos','f2000000-0000-4000-8000-000000000002',0);
update public.member_assets set source_id='f3000000-0000-4000-8000-000000000003' where source_table='aif_videos' and user_id='44444444-4444-4444-8444-444444444444';
select public.aif_video_member_lease_acquire('44444444-4444-4444-8444-444444444444','f2000000-0000-4000-8000-000000000002','f4000000-0000-4000-8000-000000000004') d_lease;
reset role;
\echo == authenticated (browser role) cannot call gate or write member_assets
set role authenticated;
select public.aif_gallery_step('44444444-4444-4444-8444-444444444444','video','f2000000-0000-4000-8000-000000000002','observe');
insert into public.member_assets (user_id,source_slug,kind,source_table,source_id) values ('44444444-4444-4444-8444-444444444444','x','file','x','f5000000-0000-4000-8000-000000000005');
reset role;
\echo == delete other program member D (cascade through shared table, trigger, lease)
delete from auth.users where id='44444444-4444-4444-8444-444444444444';
select (select count(*) from public.member_assets where user_id='44444444-4444-4444-8444-444444444444') d_assets,
 (select count(*) from aif_private.video_member_leases where member_id='44444444-4444-4444-8444-444444444444') d_leases;
