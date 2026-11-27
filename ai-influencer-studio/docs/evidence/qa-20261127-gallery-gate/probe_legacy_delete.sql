\set ON_ERROR_STOP 0
insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000','33333333-3333-4333-8333-333333333333','authenticated','authenticated','qa-c@example.invalid',now(),now());
insert into public.aif_history (id,user_id,image_path) values ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1','33333333-3333-4333-8333-333333333333','33333333-3333-4333-8333-333333333333/history/a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1.jpg');
set role service_role;
\echo == legacy photo: observe -> begin_delete(-1) -> claim_remove -> remove_confirmed -> finish
select 'observe' s, public.aif_gallery_step('33333333-3333-4333-8333-333333333333','photo','a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1','observe') - 'user_id' - 'item_id' r;
select 'begin' s, public.aif_gallery_step('33333333-3333-4333-8333-333333333333','photo','a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1','begin_delete',-1) - 'user_id' - 'item_id' r;
select 'claim' s, public.aif_gallery_step('33333333-3333-4333-8333-333333333333','photo','a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1','claim_remove',null,'99999999-9999-4999-8999-999999999999') ->> 'status' r;
select 'confirmed' s, public.aif_gallery_step('33333333-3333-4333-8333-333333333333','photo','a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1','remove_confirmed',null,'99999999-9999-4999-8999-999999999999') ->> 'status' r;
select 'finish' s, public.aif_gallery_step('33333333-3333-4333-8333-333333333333','photo','a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1','finish') ->> 'status' r;
reset role;
select (select count(*) from public.aif_history where id='a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1') history_row_left,
 (select phase from aif_private.gallery_artifacts where item_id='a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1') gate_phase;
\echo == other member cannot touch it (different user id, same item)
set role service_role;
select public.aif_gallery_step('22222222-2222-4222-8222-222222222222','photo','a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1','begin_delete',-1) ->> 'status' other_member;
reset role;
