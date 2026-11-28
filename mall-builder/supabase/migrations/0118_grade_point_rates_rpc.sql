-- 0118 등급별 적립률 저장 RPC — B2B-IT12-GRADE-DIRECT-WRITE-P1 1단계(Master msg_cf771064e0c0)
-- 왜: 등급 표 쓰기 정책(0010 mall_builder_customer_grades_write)이 「그 몰 직원이면 누구나」라서 권한 없는 직원도 등급을 직접 바꿀 수 있다.
--     앱의 직접 쓰기는 쿠폰 화면의 등급별 적립률(point_rate) 한 곳뿐이므로, 그 저장을 검증된 함수 하나로 옮긴 뒤(이 파일 + 앱 2단계)
--     직접 쓰기 권한을 닫는다(3단계, 별도 승인 — 이 파일은 정책·표 권한을 바꾸지 않는다. 지금 배포된 앱도 그대로 동작).
-- 동작 규칙:
--   · 대표 또는 「유저(customers)」 권한 직원만. 내보낸 직원·다른 몰·로그인 안 함은 거부
--   · p_rates = [{"grade_id": "<uuid>", "rate": 숫자 | null}, …] 1~20줄. rate null은 「몰 기본 적립률을 따름」(기존 의미 그대로)
--   · rate는 0~50, 소수 첫째 자리까지(표 칸 numeric(4,1)과 같음). 같은 등급 두 번·이 몰 등급이 아님·모양 오류는 전체 거부(일부 저장 없음)
--   · 바뀐 줄만 고치고 {total, changed}를 돌려준다. 같은 값으로 다시 보내면 changed 0(오류 아님)
-- 되돌리기: drop function public.mall_builder_grade_point_rates_save(uuid, jsonb); drop function mall_builder_private.grade_point_rates_parse(jsonb);
--          (앱 2단계를 되돌린 뒤에만. 표·정책·자료는 이 파일이 바꾸지 않으므로 되돌릴 것이 없다)

-- 전용 가드: 입력 모양만 검사해 (grade_id, rate) 줄로 바꾼다. 권한·소속은 아래 함수가 본다
create or replace function mall_builder_private.grade_point_rates_parse(p_rates jsonb)
returns table (grade_id uuid, rate numeric) language plpgsql immutable set search_path = '' as $$
declare
  e jsonb;
  v_id uuid;
  v_rate numeric;
  v_seen uuid[] := '{}';
begin
  if p_rates is null or jsonb_typeof(p_rates) <> 'array' then raise exception '등급 적립률 목록 모양이 올바르지 않습니다.'; end if;
  if jsonb_array_length(p_rates) not between 1 and 20 then raise exception '등급 적립률은 한 번에 1~20개까지 저장할 수 있습니다.'; end if;
  for e in select x from jsonb_array_elements(p_rates) x loop
    if jsonb_typeof(e) <> 'object' or not (e ? 'grade_id') or not (e ? 'rate') or (select count(*) from jsonb_object_keys(e)) <> 2 then
      raise exception '등급 적립률 목록 모양이 올바르지 않습니다.';
    end if;
    if jsonb_typeof(e -> 'grade_id') <> 'string' or (e ->> 'grade_id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception '등급을 찾을 수 없습니다.';
    end if;
    v_id := (e ->> 'grade_id')::uuid;
    if v_id = any(v_seen) then raise exception '같은 등급이 두 번 들어 있습니다.'; end if;
    v_seen := v_seen || v_id;
    if jsonb_typeof(e -> 'rate') = 'null' then
      v_rate := null;
    elsif jsonb_typeof(e -> 'rate') = 'number' then
      v_rate := (e ->> 'rate')::numeric;
      if v_rate < 0 or v_rate > 50 or v_rate <> round(v_rate, 1) then raise exception '등급별 적립률은 0~50%%, 소수 첫째 자리까지 입력해 주세요.'; end if;
    else
      raise exception '등급별 적립률은 0~50%%, 소수 첫째 자리까지 입력해 주세요.';
    end if;
    grade_id := v_id;
    rate := v_rate;
    return next;
  end loop;
end;
$$;

create or replace function public.mall_builder_grade_point_rates_save(p_store_id uuid, p_rates jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_ids uuid[];
  v_rates numeric[];
  v_total integer;
  v_owned integer;
  v_changed integer;
begin
  if auth.uid() is null or p_store_id is null or not public.mall_builder_staff_can(p_store_id, 'customers') then
    raise exception '등급 적립률은 유저 권한이 있는 운영사만 바꿀 수 있습니다.';
  end if;
  select array_agg(p.grade_id), array_agg(p.rate) into v_ids, v_rates from mall_builder_private.grade_point_rates_parse(p_rates) p;
  v_total := cardinality(v_ids);
  -- 이 몰 등급인지: 하나라도 아니면 전체 거부. 줄을 잠가 같은 등급을 동시에 바꾸는 요청과 섞이지 않게 한다
  select count(*) into v_owned from (
    select g.id from public.mall_builder_customer_grades g
     where g.store_id = p_store_id and g.id = any(v_ids) for update
  ) x;
  if v_owned <> v_total then raise exception '등급을 찾을 수 없습니다.'; end if;
  update public.mall_builder_customer_grades g set point_rate = r.rate
    from unnest(v_ids, v_rates) as r(grade_id, rate)
   where g.id = r.grade_id and g.store_id = p_store_id and g.point_rate is distinct from r.rate;
  get diagnostics v_changed = row_count;
  return jsonb_build_object('total', v_total, 'changed', v_changed);
end;
$$;

revoke all on function mall_builder_private.grade_point_rates_parse(jsonb) from public, anon, authenticated;
revoke all on function public.mall_builder_grade_point_rates_save(uuid, jsonb) from public, anon;
grant execute on function public.mall_builder_grade_point_rates_save(uuid, jsonb) to authenticated;
