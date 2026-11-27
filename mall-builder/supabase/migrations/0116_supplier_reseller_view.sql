-- AI 쇼핑몰 빌더 M3-S5 — 공급사의 리셀러 보기·메모·차단 (2026-11-28 마스터 플랜 §4 M3-S5, 주인님 결정 §7-1 6번 「그룹·지정 수수료 없음 — 보기·메모·차단만」)
-- 0115(판매 승인제) 뒤에 적용한다. 공급사는 「내 상품을 픽했거나 판 리셀러」를 리셀러 코드와 집계로만 본다(이름·연락처·계좌·유저 정보 없음).
-- 공급사가 리셀러를 차단하면 그 리셀러는 그 공급사 상품 전부를 픽·링크·리워드·판매 요청할 수 없다(다른 공급사·본사 상품은 그대로).
-- 차단을 풀면 바로 다시 판매(판매 승인제 상품은 기존 승인 상태 그대로). 이미 만든 픽·링크·리워드는 지우지 않는다.
-- 추가·함수 교체만(drop 없음). 교체: reseller_can_sell·reseller_sale_request·reseller_sale_access(0115 원문 + 차단 판정).

-- 0. 이 몰의 내 공급사 id(활동 중·일시 중지 = 보기 가능), 쓰기는 활동 중만
create or replace function mall_builder_private.my_supplier(p_store uuid, p_write boolean default false)
returns uuid language sql stable security definer set search_path = '' as $$
  select x.id from public.mall_builder_suppliers x
   where x.store_id = p_store and x.user_id = auth.uid() and auth.uid() is not null
     and x.status = any (case when p_write then array['active'] else array['active', 'paused'] end)
   limit 1
$$;
revoke all on function mall_builder_private.my_supplier(uuid, boolean) from public, anon, authenticated;

-- 1. 메모·차단 표(공급사·리셀러당 한 줄)
create table if not exists public.mall_builder_supplier_reseller_notes (
  supplier_id uuid not null references public.mall_builder_suppliers (id) on delete cascade,
  reseller_id uuid not null references public.mall_builder_resellers (id) on delete cascade,
  store_id uuid not null references public.mall_builder_stores (id) on delete cascade,
  memo text check (memo is null or length(memo) <= 500),
  blocked boolean not null default false,
  block_reason text check (block_reason is null or length(block_reason) <= 300),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  primary key (supplier_id, reseller_id)
);
create index if not exists mall_builder_supplier_reseller_notes_blocked on public.mall_builder_supplier_reseller_notes (reseller_id) where blocked;
alter table public.mall_builder_supplier_reseller_notes enable row level security;
revoke all on table public.mall_builder_supplier_reseller_notes from public, anon, authenticated;
grant select on table public.mall_builder_supplier_reseller_notes to authenticated;
-- 읽기: 그 공급사 본인, 운영사 유저 권한. 리셀러 본인은 표를 못 읽는다(메모 비공개, 차단 여부만 접근표로 앎). 쓰기는 함수로만
drop policy if exists mall_builder_supplier_reseller_notes_read on public.mall_builder_supplier_reseller_notes;
create policy mall_builder_supplier_reseller_notes_read on public.mall_builder_supplier_reseller_notes for select
  using (public.mall_builder_staff_can(store_id, 'customers')
         or exists (select 1 from public.mall_builder_suppliers s where s.id = mall_builder_supplier_reseller_notes.supplier_id and s.user_id = (select auth.uid())));

-- 2. 판정(0115 교체): 그 상품 공급사가 차단했으면 불가, 아니면 0115 규칙(승인 필요가 아니거나 승인됨)
create or replace function mall_builder_private.reseller_can_sell(p_reseller uuid, p_product uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.mall_builder_product_supply ps
                       join public.mall_builder_supplier_reseller_notes n on n.supplier_id = ps.supplier_id
                      where ps.product_id = p_product and n.reseller_id = p_reseller and n.blocked)
     and (not coalesce((select p.reseller_approval from public.mall_builder_products p where p.id = p_product), false)
          or exists (select 1 from public.mall_builder_reseller_sale_requests q
                      where q.reseller_id = p_reseller and q.product_id = p_product and q.status = 'approved'))
$$;
revoke all on function mall_builder_private.reseller_can_sell(uuid, uuid) from public, anon, authenticated;

-- 3. 공급사용 리셀러 목록: 내 상품을 픽했거나(활동 중 리셀러) 최근 p_days일 안에 내 상품을 판 리셀러
create or replace function public.mall_builder_supplier_resellers(p_store_id uuid, p_days int default 30)
returns table (reseller_id uuid, code text, active boolean, picks bigint, orders bigint, qty bigint, sales bigint,
               last_sold_at timestamptz, memo text, blocked boolean, block_reason text)
language plpgsql stable security definer set search_path = '' as $$
declare v_sid uuid := mall_builder_private.my_supplier(p_store_id);
        v_since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));
begin
  if v_sid is null then raise exception '이 몰의 공급사 계정이 아닙니다.'; end if;
  return query
    with pk as (
      select k.reseller_id, count(*)::bigint as n
        from public.mall_builder_reseller_picks k
        join public.mall_builder_product_supply ps on ps.product_id = k.product_id and ps.supplier_id = v_sid
       where k.store_id = p_store_id
       group by k.reseller_id
    ), sl as (
      select o.reseller_id, count(distinct o.id)::bigint as n_orders,
             sum(greatest(i.qty - coalesce(i.cancelled_qty, 0), 0))::bigint as n_qty,
             sum(greatest(i.qty - coalesce(i.cancelled_qty, 0), 0)::bigint * i.unit_price)::bigint as amt,
             max(o.created_at) as last_at
        from public.mall_builder_order_item_supply s
        join public.mall_builder_order_items i on i.id = s.order_item_id
        join public.mall_builder_orders o on o.id = s.order_id
       where s.supplier_id = v_sid and o.store_id = p_store_id and o.reseller_id is not null
         and o.status in ('paid', 'preparing', 'shipping', 'delivered', 'confirmed') and o.created_at >= v_since
       group by o.reseller_id
    ), ids as (
      select pk.reseller_id from pk union select sl.reseller_id from sl
      union select n.reseller_id from public.mall_builder_supplier_reseller_notes n where n.supplier_id = v_sid
    )
    select rs.id, rs.code, rs.active, coalesce(pk.n, 0), coalesce(sl.n_orders, 0), coalesce(sl.n_qty, 0), coalesce(sl.amt, 0),
           sl.last_at, n.memo, coalesce(n.blocked, false), n.block_reason
      from ids
      join public.mall_builder_resellers rs on rs.id = ids.reseller_id and rs.store_id = p_store_id
      left join pk on pk.reseller_id = rs.id
      left join sl on sl.reseller_id = rs.id
      left join public.mall_builder_supplier_reseller_notes n on n.supplier_id = v_sid and n.reseller_id = rs.id
     order by coalesce(sl.amt, 0) desc, coalesce(pk.n, 0) desc, rs.code
     limit 1000;
end;
$$;
revoke all on function public.mall_builder_supplier_resellers(uuid, int) from public, anon;
grant execute on function public.mall_builder_supplier_resellers(uuid, int) to authenticated;

-- 4. 메모·차단 저장(활동 중 공급사 본인). 차단은 사유 필수, 차단을 풀면 사유 지움. 같은 값으로 다시 보내도 같은 결과
create or replace function public.mall_builder_supplier_reseller_note_save(p_store_id uuid, p_reseller_id uuid, p_memo text, p_blocked boolean, p_reason text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_sid uuid := mall_builder_private.my_supplier(p_store_id, true);
        v_memo text := nullif(btrim(p_memo), ''); v_reason text := nullif(btrim(p_reason), '');
begin
  if v_sid is null then raise exception '활동 중인 이 몰 공급사만 저장할 수 있습니다.'; end if;
  if p_blocked is null then raise exception '차단 여부가 필요합니다.'; end if;
  if not exists (select 1 from public.mall_builder_resellers r where r.id = p_reseller_id and r.store_id = p_store_id) then
    raise exception '이 몰의 리셀러가 아닙니다.';
  end if;
  if v_memo is not null and length(v_memo) > 500 then raise exception '메모는 500자까지입니다.'; end if;
  if p_blocked and v_reason is null then raise exception '차단 사유를 적어 주세요.'; end if;
  if v_reason is not null and length(v_reason) > 300 then raise exception '차단 사유는 300자까지입니다.'; end if;
  insert into public.mall_builder_supplier_reseller_notes (supplier_id, reseller_id, store_id, memo, blocked, block_reason, updated_at, updated_by)
  values (v_sid, p_reseller_id, p_store_id, v_memo, p_blocked, case when p_blocked then v_reason end, now(), auth.uid())
  on conflict (supplier_id, reseller_id) do update
     set memo = excluded.memo, blocked = excluded.blocked, block_reason = excluded.block_reason,
         updated_at = now(), updated_by = auth.uid();
  return p_blocked;
end;
$$;
revoke all on function public.mall_builder_supplier_reseller_note_save(uuid, uuid, text, boolean, text) from public, anon;
grant execute on function public.mall_builder_supplier_reseller_note_save(uuid, uuid, text, boolean, text) to authenticated;

-- 5. 판매 요청(0115 교체): 차단된 공급사 상품이면 막음 — 차단 확인 1줄 추가
create or replace function public.mall_builder_reseller_sale_request(p_store_id uuid, p_product_id uuid, p_note text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare v_r uuid := mall_builder_private.my_active_reseller(p_store_id); v_status text;
begin
  if v_r is null then raise exception '활동 중인 리셀러만 요청할 수 있습니다.'; end if;
  if not exists (select 1 from public.mall_builder_products p where p.id = p_product_id and p.store_id = p_store_id and p.status = 'on_sale') then
    raise exception '판매 중인 이 몰 상품만 요청할 수 있습니다.';
  end if;
  if not exists (select 1 from public.mall_builder_products p where p.id = p_product_id and p.reseller_approval) then
    raise exception '승인 없이 바로 판매할 수 있는 상품입니다.';
  end if;
  if exists (select 1 from public.mall_builder_product_supply ps join public.mall_builder_supplier_reseller_notes n on n.supplier_id = ps.supplier_id
              where ps.product_id = p_product_id and n.reseller_id = v_r and n.blocked) then
    raise exception '이 공급사 상품은 판매할 수 없습니다.';
  end if;
  if p_note is not null and length(p_note) > 500 then raise exception '요청 메모는 500자까지입니다.'; end if;
  insert into public.mall_builder_reseller_sale_requests (store_id, product_id, reseller_id, note)
  values (p_store_id, p_product_id, v_r, nullif(btrim(p_note), ''))
  on conflict (reseller_id, product_id) do update
     set status = case when public.mall_builder_reseller_sale_requests.status = 'approved' then 'approved' else 'pending' end,
         note = coalesce(excluded.note, public.mall_builder_reseller_sale_requests.note),
         requested_at = case when public.mall_builder_reseller_sale_requests.status = 'approved' then public.mall_builder_reseller_sale_requests.requested_at else now() end,
         reply = case when public.mall_builder_reseller_sale_requests.status = 'approved' then public.mall_builder_reseller_sale_requests.reply else null end,
         decided_at = case when public.mall_builder_reseller_sale_requests.status = 'approved' then public.mall_builder_reseller_sale_requests.decided_at else null end,
         decided_by = case when public.mall_builder_reseller_sale_requests.status = 'approved' then public.mall_builder_reseller_sale_requests.decided_by else null end
  returning status into v_status;
  return v_status;
end;
$$;
revoke all on function public.mall_builder_reseller_sale_request(uuid, uuid, text) from public, anon;
grant execute on function public.mall_builder_reseller_sale_request(uuid, uuid, text) to authenticated;

-- 6. 리셀러 접근표(0115 교체, 같은 칸): can_sell을 판정 함수로 — 차단이면 거짓(사유·메모는 돌려주지 않음)
create or replace function public.mall_builder_reseller_sale_access(p_store_id uuid)
returns table (product_id uuid, approval_required boolean, request_status text, reply text, can_sell boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_r uuid := mall_builder_private.my_active_reseller(p_store_id);
begin
  if v_r is null then raise exception '활동 중인 리셀러만 볼 수 있습니다.'; end if;
  return query
    select p.id, p.reseller_approval, coalesce(q.status, 'none'), q.reply,
           mall_builder_private.reseller_can_sell(v_r, p.id)
      from public.mall_builder_products p
      left join public.mall_builder_reseller_sale_requests q on q.product_id = p.id and q.reseller_id = v_r
     where p.store_id = p_store_id and p.status = 'on_sale';
end;
$$;
revoke all on function public.mall_builder_reseller_sale_access(uuid) from public, anon;
grant execute on function public.mall_builder_reseller_sale_access(uuid) to authenticated;
