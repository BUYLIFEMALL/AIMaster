-- 0109 자동 배송 완료·자동 구매 확정 기준 시각 = 「실제 전이」만(2026-11-22, B2B-AUTO-PROGRESS-0109, docs/IMPROVEMENTS.md 「2026-11-17 후속 문제」 최소 수정안)
-- 문제: 0032 mall_builder_auto_progress가 기준 시각을 max(created_at) where to_status = 'shipping'/'delivered'로 잡아
--   상태를 바꾸지 않고 이력만 남기는 줄(from = to — 세금계산서 0015·0039, 카드 잔액 환불 0029, 현금영수증 0100, 반품 0099, 교환 0102)이
--   생길 때마다 자동 배송 완료·자동 구매 확정 시계가 처음부터 다시 시작됨.
-- 고침: 상태 일반 도우미 mall_builder_private.status_entered_at(주문, 상태) = 「다른 상태(또는 없음) → 그 상태」 실제 전이의 마지막 시각.
--   0032 함수 본문은 글자 그대로 두고 두 기준 시각 줄만 이 도우미로 바꾼다(200건·skip locked·문구·집계 그대로).
-- 그대로인 것: 반품 거절·철회(return_requested → delivered)는 실제 전이라 지금처럼 다시 시작. 수동 구매 확정은 시계를 안 씀.
--   실제 전이 없이 같은 상태 줄만 있는 주문은 기준 시각이 없어 자동 대상에서 빠진다(Lab 2026-11-17 읽기: 그런 주문 0, 운영은 적용 전 같은 읽기 필요).
-- 0102 delivered_at(교환 7일 기준)은 이미 같은 정의(to = delivered and from is distinct from delivered)라 건드리지 않는다 — 0109는 0102에 의존하지 않음.
-- 권한: 도우미는 회원·비회원 실행 0(정의자 함수 안에서만). 0032 함수는 create or replace라 기존 권한 그대로.
-- 되돌리기: 0032 파일의 mall_builder_auto_progress 정의를 다시 실행 → drop function mall_builder_private.status_entered_at(uuid, text).

create or replace function mall_builder_private.status_entered_at(p_order_id uuid, p_status text)
returns timestamptz language sql stable set search_path = '' as $$
  select max(e.created_at) from public.mall_builder_order_events e
   where e.order_id = p_order_id and e.to_status = p_status and e.from_status is distinct from p_status
$$;
revoke all on function mall_builder_private.status_entered_at(uuid, text) from public, anon, authenticated;

-- 실행 주소(로그인 없이 cron-job.org가 부름): 토큰 해시로 몰 하나를 찾아
--   「배송 중」이 된 지 N일 지난 주문 → 배송 완료, 「배송 완료」가 된 지 M일 지난 주문 → 구매 확정.
-- 기준 시각 = 그 상태로 「실제로 바뀐」 마지막 처리 기록(0109 — 같은 상태 이력 줄은 세지 않음). 돈·재고가 오가지 않는 단계라 상태와 기록만 바꾼다
create or replace function public.mall_builder_auto_progress(p_token_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid;
  s public.mall_builder_store_schedulers%rowtype;
  v_order record;
  v_delivered integer := 0;
  v_confirmed integer := 0;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'invalid_token'; end if;
  select x.store_id into v_store from public.mall_builder_store_scheduler_secrets x where x.run_token_hash = p_token_hash;
  if v_store is null then raise exception 'invalid_token'; end if;
  select * into s from public.mall_builder_store_schedulers sc where sc.store_id = v_store;
  if s.store_id is null or s.paused then return jsonb_build_object('paused', coalesce(s.paused, false), 'delivered', 0, 'confirmed', 0); end if;

  if s.auto_deliver_days is not null then
    for v_order in
      select o.id from public.mall_builder_orders o
       where o.store_id = v_store and o.status = 'shipping'
         and mall_builder_private.status_entered_at(o.id, 'shipping')
             < now() - make_interval(days => s.auto_deliver_days)
       order by o.updated_at
       limit 200
       for update skip locked
    loop
      update public.mall_builder_orders set status = 'delivered', updated_at = now() where id = v_order.id and status = 'shipping';
      if found then
        insert into public.mall_builder_order_events (order_id, from_status, to_status, actor_id, actor_role, note)
        values (v_order.id, 'shipping', 'delivered', null, 'system', '발송 ' || s.auto_deliver_days || '일 지나 자동 배송 완료');
        v_delivered := v_delivered + 1;
      end if;
    end loop;
  end if;

  if s.auto_confirm_days is not null then
    for v_order in
      select o.id from public.mall_builder_orders o
       where o.store_id = v_store and o.status = 'delivered'
         and mall_builder_private.status_entered_at(o.id, 'delivered')
             < now() - make_interval(days => s.auto_confirm_days)
       order by o.updated_at
       limit 200
       for update skip locked
    loop
      update public.mall_builder_orders set status = 'confirmed', updated_at = now() where id = v_order.id and status = 'delivered';
      if found then
        insert into public.mall_builder_order_events (order_id, from_status, to_status, actor_id, actor_role, note)
        values (v_order.id, 'delivered', 'confirmed', null, 'system', '배송 완료 ' || s.auto_confirm_days || '일 지나 자동 구매 확정');
        v_confirmed := v_confirmed + 1;
      end if;
    end loop;
  end if;

  update public.mall_builder_store_schedulers sc set
    last_auto_progressed = v_delivered + v_confirmed,
    total_auto_progressed = sc.total_auto_progressed + v_delivered + v_confirmed
  where sc.store_id = v_store;
  return jsonb_build_object('paused', false, 'delivered', v_delivered, 'confirmed', v_confirmed);
end;
$$;
