-- 0108 메이커 M3 R4 선행 「제안 거절·철회」 시나리오(로컬 Docker 격리 DB 전용, 운영·Lab·외부망 0).
-- 실행기: node mall-builder/scripts/check-0108-local.mjs (0001~0108 적용한 새 DB에서 이 파일 → 두 세션 경합 J12·J13).
-- 준비 자료·아이디는 scenario-0107과 같은 모양(실행기가 몰 S·대표 A1을 먼저 넣음). 서명 열쇠는 합성 시험 값만.
-- 결과는 qa_r 표 → 마지막에 「J번호 <탭> t/f/n」.
\set ON_ERROR_STOP 1
create table public.qa_r (k text, ok boolean);
grant insert, select on public.qa_r to authenticated, anon;
create table public.qa_ids (k text primary key, v uuid);
insert into public.qa_ids values
 ('S', '00000000-0000-0000-0000-00000000005a'), ('S2ST', '00000000-0000-0000-0000-00000000005b'), ('A1', '00000000-0000-0000-0000-0000000000a1'),
 ('S2', '00000000-0000-0000-0000-0000000000b2'), ('S3', '00000000-0000-0000-0000-0000000000b3'), ('U4', '00000000-0000-0000-0000-0000000000b4'),
 ('U5', '00000000-0000-0000-0000-0000000000b5'), ('C6', '00000000-0000-0000-0000-0000000000b6'), ('O7', '00000000-0000-0000-0000-0000000000b7'),
 ('P1', '00000000-0000-0000-0000-0000000000f1'), ('P2', '00000000-0000-0000-0000-0000000000f2'), ('P3', '00000000-0000-0000-0000-0000000000f3'),
 ('P4', '00000000-0000-0000-0000-0000000000f4'), ('SUP1', '00000000-0000-0000-0000-0000000005e1'), ('SUP2', '00000000-0000-0000-0000-0000000005e2');
create function public.qa_id(p text) returns uuid language sql stable as $$ select v from public.qa_ids where k = p $$;
grant select on public.qa_ids to authenticated, anon;
grant execute on function public.qa_id(text) to authenticated, anon;

-- ── 준비(관리자 권한)
insert into auth.users (id, email) select v, lower(k) || '@x.test' from public.qa_ids where k in ('S2', 'S3', 'U4', 'U5', 'C6', 'O7');
insert into public.profiles (id, email) select v, lower(k) || '@x.test' from public.qa_ids where k in ('S2', 'S3', 'U4', 'U5', 'C6', 'O7');
insert into public.mall_builder_stores (id, name, owner_id, slug) values (qa_id('S2ST'), '다른몰', qa_id('O7'), 'qa-other');
insert into public.mall_builder_store_staff (store_id, user_id, role, perms) values
  (qa_id('S'), qa_id('S2'), 'staff', '{}'), (qa_id('S'), qa_id('S3'), 'staff', '{"products": true}'), (qa_id('S2ST'), qa_id('O7'), 'owner', '{}')
  on conflict do nothing;
insert into public.mall_builder_suppliers (id, store_id, user_id, name, email, status) values
  (qa_id('SUP1'), qa_id('S'), qa_id('U4'), '공급사1', 'u4@x.test', 'active'),
  (qa_id('SUP2'), qa_id('S'), qa_id('U5'), '공급사2', 'u5@x.test', 'active');
insert into public.mall_builder_store_customers (store_id, user_id, name, phone) values (qa_id('S'), qa_id('C6'), '손님', '010-0000-0006');
insert into public.mall_builder_products (id, store_id, name, base_price, images) values
  (qa_id('P1'), qa_id('S'), '자체 상품', 1000, '[{"url": "https://x.test/old1.jpg"}, {"url": "https://x.test/old2.jpg"}]');
insert into public.mall_builder_products (id, store_id, name, base_price, supplier_id) values
  (qa_id('P2'), qa_id('S'), '공급사1 상품', 1000, qa_id('SUP1')),
  (qa_id('P4'), qa_id('S'), '공급사1 상품2', 1000, qa_id('SUP1'));
insert into public.mall_builder_products (id, store_id, name, base_price, source_product_id) values (qa_id('P3'), qa_id('S'), '거울 상품', 1000, qa_id('P1'));
insert into mall_builder_private.apply_signing_keys (kid, key, active) values ('k1', extensions.digest('qa-0108-synthetic-key', 'sha256'), true);

-- 제안 행(관리자로 바로 만든다 — 0106 흐름은 0106 시험이 검증). 상태 지정 가능
create function public.qa_prop(p_product uuid, p_origin text, p_creator uuid, p_status text default 'proposed', p_result uuid default null) returns uuid language plpgsql as $$
declare v uuid := gen_random_uuid(); p public.mall_builder_products%rowtype;
begin
  select * into p from public.mall_builder_products where id = p_product;
  insert into public.mall_builder_photo_proposals (id, store_id, product_id, supplier_id, origin, job_id, result_id, base_revision, file_path, status, reserved_until, created_by)
  values (v, p.store_id, p.id, case when p_origin = 'supplier' then p.supplier_id end, p_origin, gen_random_uuid(), coalesce(p_result, gen_random_uuid()),
          p.updated_at::text, p.store_id::text || '/' || v::text || '.jpg', p_status, now() + interval '10 minutes', p_creator);
  return v;
end $$;
-- 서버 흉내(관리자만, J13 실행기용): 게시 이름·최종 서명 계산(0107 시나리오와 같음)
create function public.qa_name(p_apply uuid, p_kid text, p_sha text, p_uid uuid) returns text language plpgsql as $$
declare s public.mall_builder_photo_apply_slots%rowtype; h text;
begin
  select * into s from public.mall_builder_photo_apply_slots where id = p_apply;
  h := mall_builder_private.apply_hmac(p_kid, mall_builder_private.apply_upload_msg(p_kid, s.store_id, s.product_id, s.proposal_id, s.id, p_uid, s.role, p_sha));
  return s.store_id::text || '/' || s.id::text || '.' || p_kid || '.' || p_sha || '.' || left(h, 32) || '.jpg';
end $$;
create function public.qa_fsig(p_apply uuid, p_kid text, p_sha text, p_size bigint, p_exp bigint, p_uid uuid, p_url text) returns text language plpgsql as $$
declare s public.mall_builder_photo_apply_slots%rowtype;
begin
  select * into s from public.mall_builder_photo_apply_slots where id = p_apply;
  return mall_builder_private.apply_hmac(p_kid, mall_builder_private.apply_final_msg(p_kid, s.store_id, s.product_id, s.proposal_id, s.id, p_uid, s.role, p_sha, p_size, p_exp, p_url));
end $$;
revoke all on function public.qa_name(uuid, text, text, uuid), public.qa_fsig(uuid, text, text, bigint, bigint, uuid, text) from public, anon, authenticated;
create function public.qa_put(p_name text, p_size bigint) returns void language sql as $$
  insert into storage.objects (bucket_id, name, owner_id, metadata) values ('mall-builder-applied', p_name, auth.uid()::text,
    jsonb_build_object('size', p_size, 'mimetype', 'image/jpeg')) $$;
grant execute on function public.qa_put(text, bigint) to authenticated;
-- 제안 버킷 객체(관리자가 직접 — 정리 목록·지우기 정책 시험용)
create function public.qa_prop_obj(p_prop uuid) returns void language sql as $$
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  select 'mall-builder-proposals', file_path, created_by::text, '{"size": 1000, "mimetype": "image/jpeg"}'::jsonb from public.mall_builder_photo_proposals where id = p_prop $$;
create function public.qa_prop_del(p_path text) returns integer language sql as $$
  with d as (delete from storage.objects where bucket_id = 'mall-builder-proposals' and name = p_path returning 1) select count(*)::int from d $$;
grant execute on function public.qa_prop_del(text) to authenticated;
-- 상품 표 지문(거절이 상품 사진·공급사를 바꾸지 않음 확인 — updated_at은 J04의 공급사 바꿨다 되돌리기로 트리거가 바꿀 수 있어 제외)
create function public.qa_products_fp() returns text language sql stable as $$
  select md5(string_agg(id::text || '|' || coalesce(images::text, '') || '|' || coalesce(detail_images::text, '') || '|' || coalesce(supplier_id::text, ''), ';' order by id)) from public.mall_builder_products $$;

do $$
declare
  S uuid := qa_id('S'); P1 uuid := qa_id('P1'); P2 uuid := qa_id('P2'); P3 uuid := qa_id('P3'); P4 uuid := qa_id('P4');
  A1 uuid := qa_id('A1'); S2 uuid := qa_id('S2'); S3 uuid := qa_id('S3'); U4 uuid := qa_id('U4'); U5 uuid := qa_id('U5');
  C6 uuid := qa_id('C6'); O7 uuid := qa_id('O7');
  pa uuid; pb uuid; pc uuid; pd uuid; pm uuid; pr uuid; pap uuid; pab uuid; pex uuid; prv uuid; pl uuid; pl2 uuid; pk uuid; pk2 uuid; po uuid;
  r jsonb; ok boolean; fp text; x uuid; n int; rid uuid; path text; path2 text;
begin
  -- J00 권한: 비로그인 실행 불가, 회원 실행 가능, 표 직접 쓰기 권한 없음
  insert into qa_r select 'J00-grants',
    not has_function_privilege('anon', 'public.mall_builder_photo_proposal_reject(uuid)', 'execute')
    and not has_function_privilege('public', 'public.mall_builder_photo_proposal_reject(uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.mall_builder_photo_proposal_reject(uuid)', 'execute')
    and not has_table_privilege('authenticated', 'public.mall_builder_photo_proposals', 'update')
    and (select prosecdef from pg_proc where oid = 'public.mall_builder_photo_proposal_reject(uuid)'::regprocedure)
    and (select proconfig @> array['search_path=""'] from pg_proc where oid = 'public.mall_builder_photo_proposal_reject(uuid)'::regprocedure);

  fp := qa_products_fp();
  pa := qa_prop(P1, 'operator', S3);
  pb := qa_prop(P2, 'supplier', U4);
  pm := qa_prop(P3, 'operator', S3);

  -- J01 운영사(상품 권한 직원) 거절: rejected, decided_by·decided_at 기록
  perform set_config('request.jwt.claim.sub', S3::text, false); set role authenticated;
  r := mall_builder_photo_proposal_reject(pa); reset role;
  insert into qa_r select 'J01-operator-reject', r = '{"ok": true, "state": "rejected"}'::jsonb
    and status = 'rejected' and decided_by = S3 and decided_at is not null from mall_builder_photo_proposals where id = pa;
  -- J02 다시 부르면 멱등(decided_by 그대로)
  perform set_config('request.jwt.claim.sub', A1::text, false); set role authenticated;
  r := mall_builder_photo_proposal_reject(pa); reset role;
  insert into qa_r select 'J02-idempotent', r ->> 'state' = 'rejected' and decided_by = S3 from mall_builder_photo_proposals where id = pa;

  -- J03 공급사 본인 supplier 제안 철회
  perform set_config('request.jwt.claim.sub', U4::text, false); set role authenticated;
  r := mall_builder_photo_proposal_reject(pb); reset role;
  insert into qa_r select 'J03-supplier-withdraw', r ->> 'state' = 'rejected' and status = 'rejected' and decided_by = U4 from mall_builder_photo_proposals where id = pb;

  -- J04 공급사 불가: 운영사가 공급사 상품에 낸 제안 / 남의 몰 상품 / 다른 공급사 제안 / 공급사가 바뀐 상품의 옛 제안 — forbidden, 행 불변
  pc := qa_prop(P4, 'operator', S3);           -- 운영사가 공급사1 상품에 낸 제안
  pd := qa_prop(P4, 'supplier', U4);           -- 공급사1 제안(뒤에서 상품 공급사를 바꿈)
  pr := qa_prop(P1, 'operator', S3);           -- 자체 상품 운영사 제안
  ok := true;
  declare u uuid; p uuid; begin
    for u, p in select * from (values (U4, pc), (U4, pr), (U5, pd)) v(u, p) loop
      perform set_config('request.jwt.claim.sub', u::text, false); set role authenticated;
      r := mall_builder_photo_proposal_reject(p); reset role;
      ok := ok and r = '{"ok": false, "reason": "forbidden"}'::jsonb;
    end loop;
  end;
  update mall_builder_products set supplier_id = qa_id('SUP2') where id = P4;
  declare u uuid; begin
    foreach u in array array[U4, U5] loop
      perform set_config('request.jwt.claim.sub', u::text, false); set role authenticated;
      r := mall_builder_photo_proposal_reject(pd); reset role;
      ok := ok and r ->> 'reason' = 'forbidden';
    end loop;
  end;
  update mall_builder_products set supplier_id = qa_id('SUP1') where id = P4;
  insert into qa_r select 'J04-supplier-forbidden', ok and (select count(*) = 3 from mall_builder_photo_proposals where id in (pc, pd, pr) and status = 'proposed' and decided_by is null);

  -- J05 권한 없는 회원(상품 권한 없는 직원·손님·다른 몰 대표)·거울 상품·없는 번호·null — forbidden(존재 미노출), 행 불변
  ok := true;
  declare u uuid; p uuid; begin
    for u, p in select * from (values (S2, pr), (C6, pr), (O7, pr), (S3, pm), (S3, gen_random_uuid())) v(u, p) loop
      perform set_config('request.jwt.claim.sub', u::text, false); set role authenticated;
      r := mall_builder_photo_proposal_reject(p); reset role;
      ok := ok and r = '{"ok": false, "reason": "forbidden"}'::jsonb;
    end loop;
  end;
  perform set_config('request.jwt.claim.sub', S3::text, false); set role authenticated;
  r := mall_builder_photo_proposal_reject(null); reset role;
  insert into qa_r select 'J05-others-forbidden', ok and r ->> 'reason' = 'forbidden'
    and (select status = 'proposed' from mall_builder_photo_proposals where id = pr) and (select status = 'proposed' from mall_builder_photo_proposals where id = pm);
  -- J05b 비로그인(anon) 호출 불가
  begin
    set role anon; perform mall_builder_photo_proposal_reject(pr); reset role;
    insert into qa_r values ('J05b-anon', false);
  exception when insufficient_privilege then reset role; insert into qa_r values ('J05b-anon', true); end;
  -- J05c 로그인 정보 없는 authenticated(우회 시도)는 예외
  perform set_config('request.jwt.claim.sub', '', false);
  begin
    set role authenticated; perform mall_builder_photo_proposal_reject(pr); reset role;
    insert into qa_r values ('J05c-no-uid', false);
  exception when others then reset role; insert into qa_r values ('J05c-no-uid', (select status = 'proposed' from mall_builder_photo_proposals where id = pr)); end;

  -- J06 상태별: reserved·abandoned·expired·reverted = not_proposed, applied = applied, 행 불변
  prv := qa_prop(P1, 'operator', S3, 'reserved');
  pab := qa_prop(P1, 'operator', S3, 'abandoned');
  pex := qa_prop(P1, 'operator', S3, 'expired');
  pap := qa_prop(P1, 'operator', S3, 'applied');
  po := qa_prop(P1, 'operator', S3, 'reverted');
  ok := true;
  declare p uuid; want text; begin
    for p, want in select * from (values (prv, 'not_proposed'), (pab, 'not_proposed'), (pex, 'not_proposed'), (po, 'not_proposed'), (pap, 'applied')) v(p, want) loop
      perform set_config('request.jwt.claim.sub', S3::text, false); set role authenticated;
      r := mall_builder_photo_proposal_reject(p); reset role;
      ok := ok and r ->> 'reason' = want;
    end loop;
  end;
  insert into qa_r select 'J06-states', ok and (select count(*) = 5 from mall_builder_photo_proposals where id in (prv, pab, pex, pap, po) and decided_by is null)
    and (select status from mall_builder_photo_proposals where id = prv) = 'reserved' and (select status from mall_builder_photo_proposals where id = pap) = 'applied';

  -- J07 살아 있는 적용 슬롯 → busy, 제안·슬롯 그대로(공급사 철회도 같음)
  pl := qa_prop(P1, 'operator', S3);
  perform set_config('request.jwt.claim.sub', S3::text, false); set role authenticated;
  r := mall_builder_photo_apply_begin(pl); reset role;
  x := (r ->> 'apply_id')::uuid;
  perform set_config('request.jwt.claim.sub', A1::text, false); set role authenticated;
  r := mall_builder_photo_proposal_reject(pl); reset role;
  ok := r = '{"ok": false, "reason": "busy"}'::jsonb;
  pl2 := qa_prop(P2, 'supplier', U4);
  perform set_config('request.jwt.claim.sub', U4::text, false); set role authenticated;
  perform mall_builder_photo_apply_begin(pl2);
  r := mall_builder_photo_proposal_reject(pl2); reset role;
  insert into qa_r select 'J07-busy', ok and r ->> 'reason' = 'busy'
    and (select status = 'proposed' from mall_builder_photo_proposals where id = pl) and (select status = 'applying' from mall_builder_photo_apply_slots where id = x)
    and (select status = 'proposed' from mall_builder_photo_proposals where id = pl2);

  -- J08 만료된 적용 슬롯 → 슬롯 expired, 제안 rejected
  update mall_builder_photo_apply_slots set until = clock_timestamp() - interval '1 second' where id = x;
  perform set_config('request.jwt.claim.sub', A1::text, false); set role authenticated;
  r := mall_builder_photo_proposal_reject(pl); reset role;
  insert into qa_r select 'J08-expired-slot', r ->> 'state' = 'rejected'
    and (select status = 'expired' and decided_at is not null from mall_builder_photo_apply_slots where id = x)
    and (select status = 'rejected' from mall_builder_photo_proposals where id = pl);

  -- J09 거절된 제안은 적용 시작 불가(not_proposed), 슬롯 새로 생기지 않음
  perform set_config('request.jwt.claim.sub', S3::text, false); set role authenticated;
  r := mall_builder_photo_apply_begin(pa); reset role;
  insert into qa_r select 'J09-begin-after-reject', r ->> 'reason' = 'not_proposed' and (select count(*) = 0 from mall_builder_photo_apply_slots where proposal_id = pa);

  -- J10 거절 뒤 같은 결과 번호로 다시 제안 가능(살아 있는 행 고유 색인은 reserved·proposed·applied만)
  select result_id into rid from mall_builder_photo_proposals where id = pa;
  begin
    pk := qa_prop(P1, 'operator', S3, 'proposed', rid);
    -- 같은 번호로 하나 더(살아 있는 행이 둘) → 고유 위반이어야 함
    begin pk2 := qa_prop(P1, 'operator', S3, 'proposed', rid); ok := false; exception when unique_violation then ok := true; end;
    insert into qa_r values ('J10-reproposal', ok);
  exception when unique_violation then insert into qa_r values ('J10-reproposal', false); end;

  -- J11 거절 행 파일: 정리 목록에 나오고 지우기 정책 허용(볼 수 있는 사람), 볼 수 없는 사람 삭제 0, 거절 안 된 행 파일 삭제 0
  perform qa_prop_obj(pa); perform qa_prop_obj(pb); perform qa_prop_obj(pr);
  select file_path into path from mall_builder_photo_proposals where id = pa;
  select file_path into path2 from mall_builder_photo_proposals where id = pr;
  perform set_config('request.jwt.claim.sub', S3::text, false); set role authenticated;
  ok := path in (select * from mall_builder_photo_proposal_cleanup_list(S)) and path2 not in (select * from mall_builder_photo_proposal_cleanup_list(S));
  reset role;
  perform set_config('request.jwt.claim.sub', C6::text, false); set role authenticated;
  n := qa_prop_del(path); reset role;
  ok := ok and n = 0;
  perform set_config('request.jwt.claim.sub', S3::text, false); set role authenticated;
  n := qa_prop_del(path2); reset role;           -- proposed 행 파일은 못 지움
  ok := ok and n = 0;
  perform set_config('request.jwt.claim.sub', S3::text, false); set role authenticated;
  n := qa_prop_del(path); reset role;
  ok := ok and n = 1;
  select file_path into path from mall_builder_photo_proposals where id = pb;
  perform set_config('request.jwt.claim.sub', U4::text, false); set role authenticated;   -- 공급사 본인 철회 행 파일은 공급사도 지울 수 있음
  n := qa_prop_del(path); reset role;
  insert into qa_r values ('J11-cleanup-delete', ok and n = 1);

  -- J14 표 직접 고치기 불가(함수로만 전이)
  perform set_config('request.jwt.claim.sub', S3::text, false);
  begin
    set role authenticated; update mall_builder_photo_proposals set status = 'rejected' where id = pr; reset role;
    insert into qa_r values ('J14-no-direct-update', false);
  exception when insufficient_privilege then reset role; insert into qa_r values ('J14-no-direct-update', (select status = 'proposed' from mall_builder_photo_proposals where id = pr)); end;

  -- J15 거절·철회 전체 동안 상품 사진·상세 사진·공급사 변화 0(시작 지문 = 끝 지문, 상품 수도 같음)
  insert into qa_r values ('J15-products-untouched', fp is not null and fp = qa_products_fp());
end $$;

select k || E'\t' || case when ok then 't' when not ok then 'f' else 'n' end from public.qa_r order by k;
