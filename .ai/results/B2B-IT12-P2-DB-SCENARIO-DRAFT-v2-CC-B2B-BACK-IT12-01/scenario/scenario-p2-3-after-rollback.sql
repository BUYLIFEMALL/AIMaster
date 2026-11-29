-- B2B-IT12-P2 시나리오 3/3(v2 새 파일) — rollback-benefit-write-policies.sql 적용 뒤(같은 시험 DB, 시나리오 2 다음). 작성 시점 NOT_RUN
-- 자료 상태: 시나리오 2의 P 정상 저장이 남아 있음(S 쿠폰 3개 = 수동 1·대표쿠폰 1·K(비활성), S 적립률 2.5). 정책만 0037로 돌아왔는지 본다
\set ON_ERROR_STOP 1
\set S '00000000-0000-0000-0000-00000000005a'

-- C 정책 상태: 쓰기 4개가 다시 is_store_staff, 정책 수 6, RESTRICTIVE 0
select 'C0' t, 1 / ((select count(*) from pg_policies where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings')
                     and cmd in ('INSERT','UPDATE') and coalesce(with_check, '') like '%mall_builder_is_store_staff(store_id)%') = 4
                    and (select count(*) from pg_policies where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings')
                         and coalesce(with_check, '') || coalesce(qual, '') like '%staff_can%') = 0)::int ok;
select 'C1' t, 1 / ((select count(*) from pg_policies where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings')) = 6
                    and (select count(*) from pg_policies where schemaname = 'public' and tablename in ('mall_builder_coupons','mall_builder_point_settings') and permissive <> 'PERMISSIVE') = 0)::int ok;
-- G2 grant 그대로
select 'G2' t, 1 / (qa_p2.grants() = (select v from qa_p2.snap where k = 'grants'))::int ok;
-- R2 읽기는 되돌리기 직전(시나리오 2 끝)과 같음. 적용 전(A1)과는 자료가 달라 비교하지 않음
select 'R2' t, 1 / (qa_p2.reads() = (select v from qa_p2.snap where k = 'reads_end2'))::int ok;
-- R2b 자료 상태 계산값: S 직원·대표 = S 3 + T 1 = 4, 나머지는 K가 비활성이라 T 공개 1뿐
select 'R2b' t, 1 / ((select v from qa_p2.snap where k = 'reads_end2') =
  'a1:K=4,P=2;c1:K=4,P=2;b2:K=4,P=2;f2:K=4,P=2;e1:K=1,P=2;a2:K=1,P=2;c9:K=1,P=2;anon:K=1,P=2;')::int ok;
-- M 쓰기 행렬이 적용 전 모양으로 돌아옴(b2·f2 다시 쓸 수 있음). U는 S 쿠폰이 3개라 3
insert into qa_p2.snap values ('m_rollback', qa_p2.matrix());
select 'M0' t, v from qa_p2.snap where k = 'm_rollback';
select 'M1' t, 1 / ((select v from qa_p2.snap where k = 'm_rollback') =
  'a1@S:I=ok,U=3,P=ok,Q=1;c1@S:I=ok,U=3,P=ok,Q=1;b2@S:I=ok,U=3,P=ok,Q=1;f2@S:I=ok,U=3,P=ok,Q=1;'
  'e1@S:I=42501,U=0,P=42501,Q=0;a2@S:I=42501,U=0,P=42501,Q=0;c9@S:I=42501,U=0,P=42501,Q=0;anon@S:I=42501,U=0,P=42501,Q=0;'
  'c1@T:I=42501,U=0,P=42501,Q=0;a1@T:I=42501,U=0,P=42501,Q=0')::int ok;
-- Y 이동 방어는 되돌린 뒤에도 그대로(0037 with check도 몰 단위)
select qa_p2.as_user('c1'); set role authenticated;
select 'Y1' t, 1 / (qa_p2.try($q$update public.mall_builder_point_settings set store_id = '00000000-0000-0000-0000-00000000005c' where store_id = '00000000-0000-0000-0000-00000000005a'$q$, false) = '42501'
                    and qa_p2.try($q$update public.mall_builder_coupons set store_id = '00000000-0000-0000-0000-00000000005c' where store_id = '00000000-0000-0000-0000-00000000005a'$q$, false) = '42501')::int ok;
reset role; select qa_p2.as_user(null);
select 'Y2' t, 1 / (qa_p2.fp() = (select v from qa_p2.snap where k = 'fp_end2'))::int ok; -- 시도 뒤 자료 그대로
select '끝3' t, 'scenario-p2-3 모든 항목 통과' msg;
