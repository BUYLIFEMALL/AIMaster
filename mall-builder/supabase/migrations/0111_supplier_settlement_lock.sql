-- B2B 공급사 정산 지급 기록: 잔액을 읽기 전에 해당 공급사 행을 잠근다.
-- 장부를 쓰는 mall_builder_private.supplier_ledger_add와 같은 행을 사용한다.

create or replace function public.mall_builder_supplier_settle(p_supplier_id uuid, p_amount bigint, p_memo text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare x public.mall_builder_suppliers%rowtype; v_bal bigint; v_id uuid;
begin
  select s.* into x
  from public.mall_builder_suppliers s
  where s.id = p_supplier_id
    and auth.uid() is not null
    and public.mall_builder_is_store_owner(s.store_id) is true
  for update of s;
  if x.id is null or auth.uid() is null or not public.mall_builder_is_store_owner(x.store_id) then raise exception '공급사 정산 지급은 대표 운영사만 할 수 있습니다.'; end if;
  select coalesce(sum(l.amount), 0) into v_bal from public.mall_builder_supplier_ledger l where l.supplier_id = x.id;
  if p_amount is null or p_amount < 1 then raise exception '지급 금액을 적어 주세요.'; end if;
  if p_amount > v_bal then raise exception '정산 잔액(%원)보다 많이 지급할 수 없습니다.', v_bal; end if;
  insert into public.mall_builder_supplier_settlements (store_id, supplier_id, amount, memo, paid_by)
  values (x.store_id, x.id, p_amount, left(btrim(coalesce(p_memo, '')), 200), auth.uid()) returning id into v_id;
  perform mall_builder_private.supplier_ledger_add(x.store_id, x.id, null, v_id, 'settle', -p_amount, '정산 지급' || case when btrim(coalesce(p_memo, '')) <> '' then ' — ' || left(btrim(p_memo), 100) else '' end);
  perform mall_builder_private.staff_log(x.store_id, 'supplier_settle', 'supplier', x.id::text, p_amount::text);
  return v_id;
end;
$$;
