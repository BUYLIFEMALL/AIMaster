-- 비카드 부분 취소 확인에 필요한 관리자 주문 읽기 스냅샷.
-- 화면에 표시할 품목과 재확인 버전을 같은 SELECT에서 만든다.
create or replace function public.mall_builder_admin_partial_cancel_snapshot(
  p_store_id uuid,
  p_order_id uuid
) returns jsonb
language sql stable security invoker set search_path = ''
as $function$
  with selected_order as (
    select o.id, o.store_id, o.customer_id, o.status, o.pay_method, o.is_credit,
           o.subtotal, o.shipping_fee, o.total, o.coupon_issue_id, o.coupon_discount, o.point_used,
           coalesce(o.receiver ->> 'region', 'mainland') as shipping_region
      from public.mall_builder_orders as o
     where o.id = p_order_id
       and o.store_id = p_store_id
       and auth.uid() is not null
       and public.mall_builder_staff_can(p_store_id, 'orders')
       and not o.is_card
       and o.status in ('pending_payment', 'paid', 'preparing')
  )
  select jsonb_build_object(
    'version', encode(sha256(convert_to(jsonb_build_array(
      'mall_builder.noncard_partial_cancel.v1',
      o.store_id, o.id, o.customer_id, o.status, o.pay_method, o.is_credit,
      o.subtotal, o.shipping_fee, o.total, o.shipping_region,
      o.coupon_issue_id, o.coupon_discount, o.point_used,
      items.display_values, items.calculation_values, policies.calculation_values,
      issue.id, coupon.id, coupon.min_order
    )::text, 'UTF8')), 'hex'),
    'status', o.status,
    'is_credit', o.is_credit,
    'used_benefits', o.coupon_discount > 0 or o.point_used > 0,
    'items', items.display_values
  )
  from selected_order as o
  cross join lateral (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', i.id,
             'name_snapshot', i.name_snapshot,
             'option_snapshot', i.option_snapshot,
             'unit_price', i.unit_price,
             'qty', i.qty,
             'cancelled_qty', i.cancelled_qty
           ) order by i.id), '[]'::jsonb) as display_values,
           coalesce(jsonb_agg(jsonb_build_array(
             i.id, i.product_id, i.variant_id, i.stock_deducted,
             i.shipping_policy_id, i.coupon_eligible
           ) order by i.id), '[]'::jsonb) as calculation_values
      from public.mall_builder_order_items as i
     where i.order_id = o.id
  ) as items
  cross join lateral (
    select coalesce(jsonb_agg(jsonb_build_array(
             ref.policy_id, p.id is not null, p.type, p.base_fee, p.free_over,
             p.jeju_fee, p.island_fee, p.repeat_qty, p.range_upto, p.range_extra_fee, p.bundle
           ) order by ref.policy_id), '[]'::jsonb) as calculation_values
      from (
        select distinct i.shipping_policy_id as policy_id
          from public.mall_builder_order_items as i
         where i.order_id = o.id
           and i.qty > i.cancelled_qty
           and i.unit_price <> 0
           and i.shipping_policy_id is not null
      ) as ref
      left join public.mall_builder_shipping_policies as p
        on p.id = ref.policy_id and p.store_id = o.store_id
  ) as policies
  left join public.mall_builder_coupon_issues as issue
    on o.coupon_discount > 0 and issue.id = o.coupon_issue_id and issue.store_id = o.store_id
  left join public.mall_builder_coupons as coupon
    on coupon.id = issue.coupon_id and coupon.store_id = o.store_id;
$function$;

revoke all on function public.mall_builder_admin_partial_cancel_snapshot(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.mall_builder_admin_partial_cancel_snapshot(uuid, uuid) to authenticated;
