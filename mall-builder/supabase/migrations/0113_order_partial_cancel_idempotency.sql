-- 버전과 요청 UUID를 필수로 받는 신규 비카드 부분 취소 후보.
-- 0112, 구형 취소 함수, 카드 및 기존 트리거는 그대로 둔다.
create table mall_builder_private.partial_cancel_requests (
  store_id uuid not null,
  order_id uuid not null references public.mall_builder_orders(id) on delete cascade,
  request_id uuid not null,
  actor_id uuid not null,
  fingerprint text not null,
  result jsonb not null,
  primary key (store_id, order_id, request_id)
);
alter table mall_builder_private.partial_cancel_requests enable row level security;
revoke all on table mall_builder_private.partial_cancel_requests from public, anon, authenticated, service_role;

create function public.mall_builder_admin_cancel_order_items_v1(
  p_store_id uuid,
  p_order_id uuid,
  p_request_id uuid,
  p_expected_version text,
  p_items jsonb,
  p_note text default ''
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_order public.mall_builder_orders%rowtype;
  v_receipt mall_builder_private.partial_cancel_requests%rowtype;
  v_note text := btrim(coalesce(p_note, ''));
  v_items jsonb;
  v_fingerprint text;
  v_capture record;
  v_expected_supplier_shipping jsonb;
  v_actual_supplier_shipping jsonb;
  v_line record;
  v_group record;
  v_policy public.mall_builder_shipping_policies%rowtype;
  v_subtotal bigint;
  v_eligible bigint;
  v_shipping bigint := 0;
  v_fee bigint;
  v_gross bigint;
  v_old_due bigint;
  v_coupon bigint := 0;
  v_back bigint;
  v_refund bigint;
  v_point_refund bigint;
  v_total bigint;
  v_balance bigint;
  v_description text;
  v_result jsonb;
  v_supplier_mismatch boolean := false;
begin
  if v_actor is null or p_store_id is null
     or not public.mall_builder_staff_can(p_store_id, 'orders') then
    return jsonb_build_object('ok', false, 'code', 'not_allowed');
  end if;
  if p_order_id is null or p_request_id is null
     or p_expected_version is null or p_expected_version !~ '^[0-9a-f]{64}$'
     or char_length(coalesce(p_note, '')) > 200
     or jsonb_typeof(p_items) is distinct from 'array' then
    return jsonb_build_object('ok', false, 'code', 'invalid_request');
  end if;
  if jsonb_array_length(p_items) = 0 or exists (
    select from jsonb_array_elements(p_items) as e(value)
     where jsonb_typeof(e.value) is distinct from 'object'
        or jsonb_typeof(e.value -> 'item_id') is distinct from 'string'
        or coalesce(e.value ->> 'item_id', '') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        or jsonb_typeof(e.value -> 'qty') is distinct from 'number'
        or coalesce(e.value ->> 'qty', '') !~ '^[1-9][0-9]{0,2}$'
  ) then
    return jsonb_build_object('ok', false, 'code', 'invalid_request');
  end if;
  select jsonb_object_agg(i.item_id, i.qty)
    into v_items
    from jsonb_to_recordset(p_items) as i(item_id uuid, qty integer);
  if (select count(*) from jsonb_object_keys(v_items)) <> jsonb_array_length(p_items) then
    return jsonb_build_object('ok', false, 'code', 'invalid_request');
  end if;
  v_fingerprint := encode(sha256(convert_to(
    jsonb_build_array(p_expected_version, v_items, v_note)::text, 'UTF8'
  )), 'hex');

  -- 주문별 직렬화. 현재 권한은 대기 후 다시 검증하고 완료 영수증에도 적용한다.
  select o.* into v_order
    from public.mall_builder_orders as o
   where o.id = p_order_id and o.store_id = p_store_id and not o.is_card
   for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_allowed');
  end if;
  perform 1 from public.mall_builder_store_staff as s
   where s.store_id = p_store_id and s.user_id = v_actor and s.removed_at is null
   for share;
  if not found or not public.mall_builder_staff_can(p_store_id, 'orders') then
    return jsonb_build_object('ok', false, 'code', 'not_allowed');
  end if;

  select r.* into v_receipt
    from mall_builder_private.partial_cancel_requests as r
   where r.store_id = p_store_id and r.order_id = p_order_id and r.request_id = p_request_id;
  if found then
    if v_receipt.actor_id = v_actor and v_receipt.fingerprint = v_fingerprint then
      return v_receipt.result;
    end if;
    return jsonb_build_object('ok', false, 'code', 'request_conflict');
  end if;
  if v_order.status not in ('pending_payment', 'paid', 'preparing') then
    return jsonb_build_object('ok', false, 'code', 'version_conflict');
  end if;
  perform 1 from public.mall_builder_order_items as i
   where i.order_id = p_order_id order by i.id for update;

  -- PostgreSQL STABLE 함수인 0112의 버전과 아래 입력이 같은 SQL 스냅샷을 읽는다.
  -- 정책이 아직 없으면 해당 가격 계산에서 제외한다. 기존 공급사 행도 같은 시점에 캡처한다.
  select o as order_values,
         public.mall_builder_admin_partial_cancel_snapshot(o.store_id, o.id) ->> 'version' as version,
         coalesce(o.receiver ->> 'region', 'mainland') as region,
         public.mall_builder_region(coalesce(o.receiver ->> 'zip', '')) as supplier_region,
         coupon.min_order as coupon_min,
         policies.values as policies, policies.invalid_supplier,
         supplier_shipping.values as prior_supplier_shipping, supplier_shipping.invalid_prior,
         items.values as items
    into v_capture
    from public.mall_builder_orders as o
    left join public.mall_builder_coupon_issues as issue
      on o.coupon_discount > 0 and issue.id = o.coupon_issue_id and issue.store_id = o.store_id
    left join public.mall_builder_coupons as coupon
      on coupon.id = issue.coupon_id and coupon.store_id = o.store_id
    cross join lateral (
      select coalesce(jsonb_object_agg(p.id, to_jsonb(p)), '{}'::jsonb) as values,
             coalesce(bool_or(p.supplier_id is not null and s.id is null), false) as invalid_supplier
        from public.mall_builder_shipping_policies as p
        left join public.mall_builder_suppliers as s on s.id = p.supplier_id and s.store_id = p.store_id
       where p.store_id = o.store_id and exists (
         select from public.mall_builder_order_items as i
          where i.order_id = o.id and i.shipping_policy_id = p.id
       )
    ) as policies
    cross join lateral (
      select coalesce(jsonb_agg(jsonb_build_array(s.order_id, s.store_id, s.supplier_id, s.amount)
                               order by s.store_id, s.supplier_id), '[]'::jsonb) as values,
             coalesce(bool_or(s.store_id <> o.store_id or supplier.id is null), false) as invalid_prior
        from public.mall_builder_order_supplier_shipping as s
        left join public.mall_builder_suppliers as supplier
          on supplier.id = s.supplier_id and supplier.store_id = o.store_id
       where s.order_id = o.id
    ) as supplier_shipping
    cross join lateral (
      select coalesce(jsonb_agg(to_jsonb(line) order by line.id), '[]'::jsonb) as values
        from (
          select i.id, i.product_id, i.variant_id, i.name_snapshot, i.option_snapshot, i.unit_price,
                 i.shipping_policy_id, i.coupon_eligible, i.stock_deducted,
                 requested.qty as cancel_qty, i.qty - i.cancelled_qty - requested.qty as left_qty
            from public.mall_builder_order_items as i
            cross join lateral (select coalesce((v_items ->> i.id::text)::integer, 0) as qty) as requested
           where i.order_id = o.id
        ) as line
    ) as items
   where o.id = p_order_id and o.store_id = p_store_id;
  v_order := v_capture.order_values;
  if v_capture.version is distinct from p_expected_version then
    return jsonb_build_object('ok', false, 'code', 'version_conflict');
  end if;
  if v_capture.invalid_supplier or v_capture.invalid_prior then
    raise exception '주문 배송 정책의 공급사 연결을 확인해 주세요.';
  end if;
  if (select count(*) from jsonb_to_recordset(v_capture.items) as i(left_qty integer, cancel_qty integer)
       where i.cancel_qty > 0 and i.left_qty >= 0) <> jsonb_array_length(p_items)
     or not exists (select from jsonb_to_recordset(v_capture.items) as i(left_qty integer) where i.left_qty > 0) then
    return jsonb_build_object('ok', false, 'code', 'invalid_items');
  end if;

  -- 0038/0065: 금액이 남은 품목만 배송비 그룹에 포함한다.
  select coalesce(sum(i.unit_price * i.left_qty), 0),
         coalesce(sum(i.unit_price * i.left_qty) filter (where i.coupon_eligible), 0)
    into v_subtotal, v_eligible
    from jsonb_to_recordset(v_capture.items) as i(unit_price bigint, left_qty integer, coupon_eligible boolean);
  for v_group in
    select i.shipping_policy_id, sum(i.unit_price * i.left_qty)::bigint as amount, sum(i.left_qty) as qty
      from jsonb_to_recordset(v_capture.items) as i(
        shipping_policy_id uuid, product_id uuid, unit_price bigint, left_qty integer
      )
     where i.left_qty > 0 and i.unit_price <> 0 and v_capture.policies ? i.shipping_policy_id::text
     group by i.shipping_policy_id,
              case when (v_capture.policies -> i.shipping_policy_id::text ->> 'bundle')::boolean is false
                then i.product_id end
  loop
    v_policy := jsonb_populate_record(null::public.mall_builder_shipping_policies,
                                     v_capture.policies -> v_group.shipping_policy_id::text);
    v_fee := case v_policy.type
      when 'fixed' then v_policy.base_fee
      when 'conditional' then case when v_group.amount >= v_policy.free_over then 0 else v_policy.base_fee end
      when 'quantity' then mall_builder_private.shipping_qty_fee(v_policy, v_group.qty)
      when 'range' then mall_builder_private.shipping_qty_fee(v_policy, v_group.qty)
      else 0 end;
    v_shipping := v_shipping + v_fee + case v_capture.region
      when 'jeju' then v_policy.jeju_fee when 'island' then v_policy.island_fee else 0 end;
  end loop;
  v_shipping := least(v_shipping, v_order.shipping_fee);
  v_gross := v_subtotal + v_shipping;
  v_old_due := v_order.total + v_order.point_used;
  if v_order.coupon_discount > 0 then
    v_coupon := case when v_eligible < coalesce(v_capture.coupon_min, 0) then 0
                     else least(v_order.coupon_discount, v_eligible) end;
    v_coupon := least(v_order.coupon_discount, greatest(v_coupon, v_gross - v_old_due));
  end if;
  v_back := greatest(0, v_old_due - (v_gross - v_coupon));
  v_refund := least(v_back, v_order.total);
  v_point_refund := v_back - v_refund;
  v_total := v_order.total - v_refund;

  -- 0060의 공급사 배송비 upsert를 고정 입력으로 검산한다. 없어진 그룹의 선행 행도 남긴다.
  with groups as (
    select p.supplier_id, p.type, p.base_fee, p.free_over, p.jeju_fee, p.island_fee,
           sum(i.unit_price * i.left_qty)::bigint as subtotal
      from jsonb_to_recordset(v_capture.items) as i(shipping_policy_id uuid, unit_price bigint, left_qty integer)
      cross join lateral jsonb_populate_record(null::public.mall_builder_shipping_policies,
                                               v_capture.policies -> i.shipping_policy_id::text) as p
     where p.supplier_id is not null
     group by p.supplier_id, p.type, p.base_fee, p.free_over, p.jeju_fee, p.island_fee
  ), calculated as (
    select g.supplier_id, case when g.subtotal <= 0 then 0 else
      case g.type
        when 'fixed' then g.base_fee
        when 'conditional' then case when g.subtotal >= g.free_over then 0 else g.base_fee end
        else 0 end
      + case v_capture.supplier_region when 'jeju' then g.jeju_fee when 'island' then g.island_fee else 0 end
      end as amount from groups as g
  ), prior as (
    select (e.value ->> 1)::uuid as store_id, (e.value ->> 2)::uuid as supplier_id, (e.value ->> 3)::bigint as amount
      from jsonb_array_elements(v_capture.prior_supplier_shipping) as e(value)
  ), expected as (
    select coalesce(prior.store_id, p_store_id) as store_id, coalesce(prior.supplier_id, c.supplier_id) as supplier_id,
           least(prior.amount, c.amount) as amount
      from prior full join calculated as c using (supplier_id)
  )
  select coalesce(jsonb_agg(jsonb_build_array(p_order_id, e.store_id, e.supplier_id, e.amount)
                           order by e.store_id, e.supplier_id), '[]'::jsonb)
    into v_expected_supplier_shipping from expected as e;

  begin
    for v_line in
      select * from jsonb_to_recordset(v_capture.items) as i(
        id uuid, product_id uuid, variant_id uuid, name_snapshot text, option_snapshot text,
        stock_deducted boolean, cancel_qty integer
      ) where i.cancel_qty > 0 order by i.id
    loop
      update public.mall_builder_order_items set cancelled_qty = cancelled_qty + v_line.cancel_qty
       where id = v_line.id and order_id = p_order_id;
      if v_line.stock_deducted then
        if v_line.variant_id is not null then
          update public.mall_builder_product_variants as v set stock = v.stock + v_line.cancel_qty
            from public.mall_builder_products as p
           where v.id = v_line.variant_id and v.store_id = p_store_id and p.id = v.product_id and p.store_id = p_store_id
             and (v_line.product_id is null or v_line.product_id = p.id);
          if not found then raise exception '주문 품목의 재고 연결을 확인해 주세요.'; end if;
        elsif v_line.product_id is not null then
          update public.mall_builder_products set stock = stock + v_line.cancel_qty
           where id = v_line.product_id and store_id = p_store_id;
          if not found then raise exception '주문 품목의 재고 연결을 확인해 주세요.'; end if;
        end if;
      end if;
      v_description := concat_ws(', ', v_description, v_line.name_snapshot
        || case when v_line.option_snapshot <> '' then '(' || v_line.option_snapshot || ')' else '' end
        || ' ' || v_line.cancel_qty || '개');
    end loop;

    update public.mall_builder_orders set subtotal = v_subtotal, shipping_fee = v_shipping, total = v_total,
      coupon_discount = v_coupon, point_used = point_used - v_point_refund, updated_at = now()
     where id = p_order_id and store_id = p_store_id;

    -- 기존 AFTER UPDATE 트리거가 새로 읽은 정책으로 다른 금액이나 키를 만들었다면 쓰기를 되돌린다.
    select coalesce(jsonb_agg(jsonb_build_array(s.order_id, s.store_id, s.supplier_id, s.amount)
                             order by s.store_id, s.supplier_id), '[]'::jsonb)
      into v_actual_supplier_shipping
      from public.mall_builder_order_supplier_shipping as s where s.order_id = p_order_id;
    if v_actual_supplier_shipping is distinct from v_expected_supplier_shipping then
      v_supplier_mismatch := true;
      raise exception using errcode = 'MB113', message = 'supplier_shipping_conflict';
    end if;

    if v_order.customer_id is not null and (v_point_refund > 0 or (v_refund > 0 and v_order.is_credit)) then
      perform 1 from public.mall_builder_store_customers as c
       where c.id = v_order.customer_id and c.store_id = p_store_id for update;
      if not found then raise exception '주문 고객의 장부를 확인해 주세요.'; end if;
    end if;
    if v_point_refund > 0 and v_order.customer_id is not null then
      perform mall_builder_private.points_add(p_store_id, v_order.customer_id, p_order_id, 'refund', v_point_refund,
        '주문 ' || v_order.order_no || ' 부분 취소 — 포인트 돌려줌', v_actor);
    end if;
    if v_refund > 0 and v_order.is_credit and v_order.customer_id is not null then
      select coalesce(sum(l.amount), 0) into v_balance
        from public.mall_builder_credit_ledger as l where l.customer_id = v_order.customer_id;
      insert into public.mall_builder_credit_ledger (store_id, customer_id, order_id, kind, amount, balance_after, note, actor_id)
      values (p_store_id, v_order.customer_id, p_order_id, 'adjust', -v_refund, v_balance - v_refund,
              '주문 ' || v_order.order_no || ' 부분 취소 — 외상 되돌림', v_actor);
    end if;
    insert into public.mall_builder_order_events (order_id, from_status, to_status, actor_id, actor_role, note)
    values (p_order_id, v_order.status, v_order.status, v_actor, 'staff',
            '부분 취소: ' || v_description || ' · 결제 금액 ' || to_char(v_order.total, 'FM999,999,999,990') || '원 → ' || to_char(v_total, 'FM999,999,999,990') || '원'
            || case when v_refund > 0 and v_order.is_credit then ' (외상 되돌림)'
                    when v_refund > 0 and v_order.status <> 'pending_payment' then ' (환불할 금액 ' || to_char(v_refund, 'FM999,999,999,999') || '원)'
                    else '' end
            || case when v_point_refund > 0 then ' · 포인트 ' || to_char(v_point_refund, 'FM999,999,999,999') || '점 돌려줌' else '' end
            || case when v_coupon <> v_order.coupon_discount then ' · 쿠폰 할인 ' || to_char(v_order.coupon_discount, 'FM999,999,999,990') || '원 → ' || to_char(v_coupon, 'FM999,999,999,990') || '원' else '' end
            || case when v_note <> '' then ' — ' || v_note else '' end);

    v_result := jsonb_build_object('ok', true, 'total', v_total, 'refund', v_refund, 'point_refund', v_point_refund);
    insert into mall_builder_private.partial_cancel_requests (store_id, order_id, request_id, actor_id, fingerprint, result)
    values (p_store_id, p_order_id, p_request_id, v_actor, v_fingerprint, v_result);
  exception when sqlstate 'MB113' then
    if not v_supplier_mismatch then raise; end if;
    return jsonb_build_object('ok', false, 'code', 'version_conflict');
  end;
  return v_result;
end;
$function$;

revoke all on function public.mall_builder_admin_cancel_order_items_v1(uuid, uuid, uuid, text, jsonb, text)
  from public, anon, authenticated, service_role;
grant execute on function public.mall_builder_admin_cancel_order_items_v1(uuid, uuid, uuid, text, jsonb, text)
  to authenticated;
