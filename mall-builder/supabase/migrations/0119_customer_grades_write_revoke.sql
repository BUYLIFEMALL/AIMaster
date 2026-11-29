-- B2B-IT12-P1-RLS-DRAFT — P1 3단계: 등급 표 직접 쓰기 정책(0010 mall_builder_customer_grades_write) 회수. 초안, 번호 미배정.
-- 작성 CC-B2B-BACK-IT12-01, 검수 CX-MASTER-01. 실행·적용하지 않음(Master msg_d2b94ad9e78b: 초안만).
--
-- 바꾸는 것: 정책 1개 삭제. 그 밖(표·열·읽기 정책·다른 표 정책·표 권한 grant·함수 본문·함수 실행 권한)은 그대로.
-- 결과:
--   * authenticated·anon(대표 포함 모든 로그인 계정)의 직접 insert는 RLS 오류(42501), 직접 update·delete는 0행.
--   * 읽기는 그대로. 지운 정책은 for all이라 select에도 걸렸지만 조건이 is_store_staff 하나였다.
--     남는 읽기 정책 조건은 is_store_staff 또는 공개 몰이므로, 볼 수 있는 행은 늘지도 줄지도 않는다.
--   * 정의자 함수 경로는 그대로. 함수 소유자가 표 소유자(또는 RLS 우회 권한)이고 force RLS가 아니라 정책을 거치지 않는다.
--     grade_save(0057c)·grade_delete·customer_set_grade(0057)·copy_store_setup(0051)·grade_point_rates_save(0118)·몰 생성 트리거(0010)
-- 선행 조건(어기면 아래 검사가 멈춤): 0043(staff_can)·0051·0057·0057c·0118 적용, 등급 표 RLS 켜짐·force 꺼짐, 등급 표 정책이 읽기·쓰기 2개뿐.
-- 앱 선행(SQL로 못 막음): 운영 앱이 v1.18(dpl_54qyBQfPaG5ZQAs8ShBhPPhXJ6kw) 이상. v1.17 이하는 적립률을 이 표에 직접 update하므로 회수 뒤에는 조용히 0행이 된다.
-- 최상위 begin/commit 없음(적용 도구가 트랜잭션으로 감쌈). 다시 적용해도 오류·변화 없음.

do $pre2$
declare
  v_tbl constant regclass := 'public.mall_builder_customer_grades'::regclass;
  v_owner oid;
  v_sig text;
  v_def boolean;
  v_fowner oid;
  v_src text;
begin
  -- 1) 필요한 함수가 모두 있는가(0043·0051·0057·0057c·0118)
  foreach v_sig in array array[
    'public.mall_builder_staff_can(uuid,text)',
    'public.mall_builder_is_store_staff(uuid)',
    'public.mall_builder_grade_save(uuid,uuid,text,boolean,integer,integer)',
    'public.mall_builder_grade_delete(uuid)',
    'public.mall_builder_customer_set_grade(uuid,uuid)',
    'public.mall_builder_copy_store_setup(uuid,uuid,text[])',
    'public.mall_builder_grade_point_rates_save(uuid,jsonb)',
    'public.mall_builder_stores_default_grades()'] loop
    if to_regprocedure(v_sig) is null then raise exception '[멈춤] 선행 함수가 없습니다: %', v_sig; end if;
  end loop;

  -- 2) 0043 기준: 등급 관리 함수가 staff_can(…,'customers')로 권한을 본다
  foreach v_sig in array array[
    'public.mall_builder_grade_save(uuid,uuid,text,boolean,integer,integer)',
    'public.mall_builder_grade_delete(uuid)',
    'public.mall_builder_customer_set_grade(uuid,uuid)',
    'public.mall_builder_grade_point_rates_save(uuid,jsonb)'] loop
    select p.prosrc into v_src from pg_proc p where p.oid = to_regprocedure(v_sig);
    if position('mall_builder_staff_can' in v_src) = 0 or position('''customers''' in v_src) = 0 then
      raise exception '[멈춤] %가 staff_can(…, ''customers'') 검사를 하지 않습니다(0043·0057c·0118 판 확인)', v_sig;
    end if;
  end loop;

  -- 3) RLS 켜짐, force 꺼짐(force면 정의자 경로도 정책을 거쳐 막힘)
  select c.relowner into v_owner from pg_class c where c.oid = v_tbl;
  if not (select c.relrowsecurity from pg_class c where c.oid = v_tbl) then raise exception '[멈춤] 등급 표 RLS가 꺼져 있습니다'; end if;
  if (select c.relforcerowsecurity from pg_class c where c.oid = v_tbl) then raise exception '[멈춤] 등급 표에 force RLS가 켜져 있습니다'; end if;

  -- 4) 쓰는 경로는 모두 정의자이고, 소유자가 표 소유자이거나 RLS 우회 권한이 있다
  foreach v_sig in array array[
    'public.mall_builder_grade_save(uuid,uuid,text,boolean,integer,integer)',
    'public.mall_builder_grade_delete(uuid)',
    'public.mall_builder_copy_store_setup(uuid,uuid,text[])',
    'public.mall_builder_grade_point_rates_save(uuid,jsonb)',
    'public.mall_builder_stores_default_grades()'] loop
    select p.prosecdef, p.proowner into v_def, v_fowner from pg_proc p where p.oid = to_regprocedure(v_sig);
    if not v_def then raise exception '[멈춤] %가 정의자 함수가 아닙니다', v_sig; end if;
    if v_fowner <> v_owner and not exists (select 1 from pg_roles x where x.oid = v_fowner and (x.rolsuper or x.rolbypassrls)) then
      raise exception '[멈춤] % 소유자(%)가 등급 표 소유자(%)가 아니고 RLS 우회 권한도 없습니다', v_sig, v_fowner::regrole, v_owner::regrole;
    end if;
  end loop;

  -- 5) 몰 생성 트리거가 정의자 트리거 함수를 부른다
  if not exists (select 1 from pg_trigger t where t.tgrelid = 'public.mall_builder_stores'::regclass and t.tgname = 'mall_builder_stores_default_grades'
                 and t.tgfoid = to_regprocedure('public.mall_builder_stores_default_grades()') and not t.tgisinternal and t.tgenabled <> 'D') then
    raise exception '[멈춤] 몰 생성 기본 등급 트리거가 없거나 꺼져 있습니다';
  end if;

  -- 6) 등급 표 정책은 읽기 1개(+ 아직 지우지 않았으면 쓰기 1개)뿐. 다른 정책이 있으면 의도 밖이라 멈춤
  if not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = 'mall_builder_customer_grades'
                 and p.policyname = 'mall_builder_customer_grades_read' and p.cmd = 'SELECT') then
    raise exception '[멈춤] 읽기 정책 mall_builder_customer_grades_read가 없습니다';
  end if;
  if exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = 'mall_builder_customer_grades'
             and p.policyname not in ('mall_builder_customer_grades_read', 'mall_builder_customer_grades_write')) then
    raise exception '[멈춤] 등급 표에 예상 밖 정책이 있습니다: %', (select string_agg(p.policyname, ', ') from pg_policies p
      where p.schemaname = 'public' and p.tablename = 'mall_builder_customer_grades' and p.policyname not in ('mall_builder_customer_grades_read', 'mall_builder_customer_grades_write'));
  end if;
  if not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = 'mall_builder_customer_grades' and p.policyname = 'mall_builder_customer_grades_write') then
    raise notice '쓰기 정책이 이미 없습니다 — 다시 적용(변화 없음)';
  end if;
end $pre2$;

drop policy if exists "mall_builder_customer_grades_write" on public.mall_builder_customer_grades;

do $post$
begin
  if exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = 'mall_builder_customer_grades' and p.cmd <> 'SELECT') then
    raise exception '[멈춤] 등급 표에 쓰기 정책이 남아 있습니다';
  end if;
  if (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = 'mall_builder_customer_grades') <> 1 then
    raise exception '[멈춤] 등급 표 정책 수가 1이 아닙니다';
  end if;
end $post$;
