-- B2B-IT12-P2 시나리오 2/3 — tighten-benefit-write-policies.sql 적용 뒤(같은 시험 DB, 시나리오 1 다음). 작성 시점 NOT_RUN
-- v2: grant 그대로 G1, 두 표 이동 방어 X2~X5. 끝의 P 항목은 되감지 않는 정상 저장이라 이 DB는 실행 끝에 반드시 지운다(README 4절)
\set ON_ERROR_STOP 1
\set S '00000000-0000-0000-0000-00000000005a'
\set K '00000000-0000-0000-0000-0000000000f1'

-- B 정책 상태: 쓰기 4개가 staff_can(customers), 읽기 2개 그대로, 정책 수 6, RESTRICTIVE 0
select 'B0' t, 1 / ((select count(*) from pg_policies where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings')
                     and cmd in ('INSERT','UPDATE') and coalesce(with_check, '') like '%mall_builder_staff_can(store_id, ''customers''::text)%') = 4)::int ok;
select 'B1' t, 1 / ((select count(*) from pg_policies where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings')
                     and cmd = 'UPDATE' and coalesce(qual, '') like '%mall_builder_staff_can(store_id, ''customers''::text)%') = 2)::int ok;
select 'B2' t, 1 / ((select count(*) from pg_policies where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings')) = 6
                    and (select count(*) from pg_policies where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings') and permissive <> 'PERMISSIVE') = 0)::int ok;

-- G1 grant 그대로(alter policy는 grant를 바꾸지 않음)
select 'G1' t, 1 / (qa_p2.grants() = (select v from qa_p2.snap where k = 'grants'))::int ok;

-- R 읽기 그대로(역할 8개, 적용 전 기준값과 같음)
select 'R1' t, 1 / (qa_p2.reads() = (select v from qa_p2.snap where k = 'reads'))::int ok;

-- W 쓰기 행렬: customers 권한(대표 포함)만 통과, products·권한 없음 직원은 이제 막힘
insert into qa_p2.snap values ('m_after', qa_p2.matrix());
select 'W0' t, v from qa_p2.snap where k = 'm_after';
select 'W1' t, 1 / ((select v from qa_p2.snap where k = 'm_after') =
  'a1@S:I=ok,U=2,P=ok,Q=1;c1@S:I=ok,U=2,P=ok,Q=1;b2@S:I=42501,U=0,P=42501,Q=0;f2@S:I=42501,U=0,P=42501,Q=0;'
  'e1@S:I=42501,U=0,P=42501,Q=0;a2@S:I=42501,U=0,P=42501,Q=0;c9@S:I=42501,U=0,P=42501,Q=0;anon@S:I=42501,U=0,P=42501,Q=0;'
  'c1@T:I=42501,U=0,P=42501,Q=0;a1@T:I=42501,U=0,P=42501,Q=0')::int ok;
-- 바뀐 칸은 b2·f2 두 줄뿐(다른 8줄은 적용 전과 같음)
select 'W2' t, 1 / ((select count(*) from unnest(string_to_array((select v from qa_p2.snap where k = 'm_before'), ';')) with ordinality a(x, i)
                      join unnest(string_to_array((select v from qa_p2.snap where k = 'm_after'), ';')) with ordinality b(y, j) on i = j where x <> y) = 2)::int ok;

-- X 다른 몰로 옮기기는 여전히 거부(with check)
select qa_p2.as_user('c1'); set role authenticated;
select 'X1' t, 1 / (qa_p2.try($q$update public.mall_builder_coupons set store_id = '00000000-0000-0000-0000-00000000005b' where id = '00000000-0000-0000-0000-0000000000f1'$q$, false) = '42501')::int ok;
select 'X2' t, 1 / (qa_p2.try($q$update public.mall_builder_point_settings set store_id = '00000000-0000-0000-0000-00000000005c' where store_id = '00000000-0000-0000-0000-00000000005a'$q$, false) = '42501')::int ok;
select 'X3' t, 1 / (qa_p2.try($q$update public.mall_builder_coupons set store_id = '00000000-0000-0000-0000-00000000005a' where store_id = '00000000-0000-0000-0000-00000000005b'$q$, true) = '0')::int ok;
select 'X4' t, 1 / (qa_p2.try($q$update public.mall_builder_point_settings set store_id = '00000000-0000-0000-0000-00000000005a' where store_id = '00000000-0000-0000-0000-00000000005b'$q$, true) = '0')::int ok;
reset role;
-- X5 대표도 자기 몰 밖으로는 못 옮김: a1(S 대표, U 아님)이 S 쿠폰·설정을 U로 → 42501
select qa_p2.as_user('a1'); set role authenticated;
select 'X5' t, 1 / (qa_p2.try($q$update public.mall_builder_coupons set store_id = '00000000-0000-0000-0000-00000000005c' where id = '00000000-0000-0000-0000-0000000000f1'$q$, false) = '42501'
                    and qa_p2.try($q$update public.mall_builder_point_settings set store_id = '00000000-0000-0000-0000-00000000005c' where store_id = '00000000-0000-0000-0000-00000000005a'$q$, false) = '42501')::int ok;
reset role; select qa_p2.as_user(null);
select 'X6' t, 1 / (qa_p2.fp() = (select v from qa_p2.snap where k = 'fp'))::int ok; -- 이동 시도 뒤 두 표 그대로(P 정상 저장 전 마지막 확인)

-- P 앱 경로(benefit-actions.ts 104·143·154행과 같은 모양) — 대표·customers 직원은 실제로 저장됨(되돌림 없이), 그 뒤 값 확인
select qa_p2.as_user('c1'); set role authenticated;
insert into public.mall_builder_point_settings (store_id, enabled, earn_rate, min_use, use_unit, max_use_rate, expire_months, expire_notice, updated_at)
  values (:'S', true, 2.5, 1000, 100, 100, 12, true, now())
  on conflict (store_id) do update set enabled = excluded.enabled, earn_rate = excluded.earn_rate, min_use = excluded.min_use, use_unit = excluded.use_unit,
    max_use_rate = excluded.max_use_rate, expire_months = excluded.expire_months, expire_notice = excluded.expire_notice, updated_at = excluded.updated_at;
reset role;
select 'P1' t, 1 / ((select earn_rate = 2.5 from mall_builder_point_settings where store_id = :'S'))::int ok;
select qa_p2.as_user('a1'); set role authenticated;
insert into public.mall_builder_coupons (store_id, name, discount_type, value, issue_mode, allow_business) values (:'S', '대표쿠폰', 'amount', 300, 'manual', false);
with u as (update public.mall_builder_coupons set is_active = false where id = :'K' and store_id = :'S' returning 1) select 'P2' t, 1 / ((select count(*) from u) = 1)::int ok;
reset role;
select 'P3' t, 1 / ((select count(*) from mall_builder_coupons where store_id = :'S' and name = '대표쿠폰') = 1
                    and (select not is_active from mall_builder_coupons where id = :'K'))::int ok;
-- products 직원 b2의 같은 앱 경로 upsert는 거부(앱은 그 전에 staffCan으로 막지만, DB도 막음)
select qa_p2.as_user('b2'); set role authenticated;
select 'P4' t, 1 / (qa_p2.try($q$insert into public.mall_builder_point_settings (store_id, enabled, earn_rate, updated_at) values ('00000000-0000-0000-0000-00000000005a', true, 9.0, now())
  on conflict (store_id) do update set earn_rate = excluded.earn_rate, updated_at = excluded.updated_at$q$, false) = '42501')::int ok;
reset role; select qa_p2.as_user(null);
select 'P5' t, 1 / ((select earn_rate = 2.5 from mall_builder_point_settings where store_id = :'S'))::int ok; -- b2 시도 뒤 값 그대로

-- D 정의자 함수 경로(0038 쿠폰 발급 등)는 정책과 무관하게 그대로 — 실행기 R1(함수 지문 동일)로 확인. 이 파일에서는 부르지 않음(자료 의존이 커서)
-- 되돌리기 전 마지막 기준(P 정상 저장이 남은 상태). 시나리오 3이 이 값과 비교
insert into qa_p2.snap values ('reads_end2', qa_p2.reads()), ('fp_end2', qa_p2.fp());
select '끝2' t, 'scenario-p2-2 모든 항목 통과' msg;
