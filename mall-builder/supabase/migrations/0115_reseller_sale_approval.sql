-- AI 쇼핑몰 빌더 M3-S4 — 리셀러 판매 승인제 (2026-11-28 마스터 플랜 §4 M3-S4, 주인님 결정 §7-1 5번 「넣되 기본은 바로 판매」)
-- 상품마다 「리셀러 판매 승인 필요」(기본 꺼짐 = 바로 판매). 켜진 상품은 리셀러가 판매 요청 → 그 상품 공급사(본사 상품은 운영사)가 승인/거절.
-- 승인 전에는 그 리셀러의 픽·짧은 링크 만들기를 막고, 그 품목 리워드를 만들지 않는다(다른 품목 리워드는 그대로).
-- 리셀러마다 공급가는 달라지지 않는다(§7-1 6번). 이미 만든 픽·링크는 지우지 않는다.
-- 새 표 권한: 전부 회수 뒤 로그인 사용자 읽기만(행은 RLS로 거름, 쓰기는 함수로만 — 0106과 같은 방식).
-- 추가·함수 교체만(drop 없음). 교체 함수: reward_make(0076 원문 + 판정 1줄), reseller_pick_toggle·reseller_link_make(0078 원문 + 판정 1줄).

-- 1. 칸: 기존 approval(본사 상품 승인)과 다른 칸
alter table public.mall_builder_products add column if not exists reseller_approval boolean not null default false;

-- 2. 판매 요청 표(리셀러·상품당 한 줄, 다시 요청하면 같은 줄을 대기로 되돌림)
create table if not exists public.mall_builder_reseller_sale_requests (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.mall_builder_stores (id) on delete cascade,
  product_id uuid not null references public.mall_builder_products (id) on delete cascade,
  reseller_id uuid not null references public.mall_builder_resellers (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'revoked')),
  note text check (note is null or length(note) <= 500),     -- 리셀러가 쓴 요청 메모(채널·판매 계획)
  reply text check (reply is null or length(reply) <= 500),   -- 거절·취소 사유
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  unique (reseller_id, product_id)
);
create index if not exists mall_builder_reseller_sale_requests_product on public.mall_builder_reseller_sale_requests (product_id, status);
create index if not exists mall_builder_reseller_sale_requests_store on public.mall_builder_reseller_sale_requests (store_id, status, requested_at desc);
alter table public.mall_builder_reseller_sale_requests enable row level security;
revoke all on table public.mall_builder_reseller_sale_requests from public, anon, authenticated;
grant select on table public.mall_builder_reseller_sale_requests to authenticated;
-- 읽기: 리셀러 본인, 그 상품 공급사 본인(활동 중), 운영사 상품 권한. 쓰기 규칙 없음(함수로만)
drop policy if exists mall_builder_reseller_sale_requests_read on public.mall_builder_reseller_sale_requests;
create policy mall_builder_reseller_sale_requests_read on public.mall_builder_reseller_sale_requests for select
  using (mall_builder_private.is_my_reseller(reseller_id)
         or public.mall_builder_staff_can(store_id, 'products')
         or exists (select 1 from public.mall_builder_product_supply ps join public.mall_builder_suppliers s on s.id = ps.supplier_id
                     where ps.product_id = mall_builder_reseller_sale_requests.product_id and s.user_id = (select auth.uid()) and s.status = 'active'));

-- 3. 판정: 이 리셀러가 이 상품을 팔 수 있나(승인 필요가 아니거나, 승인됨)
create or replace function mall_builder_private.reseller_can_sell(p_reseller uuid, p_product uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not coalesce((select p.reseller_approval from public.mall_builder_products p where p.id = p_product), false)
      or exists (select 1 from public.mall_builder_reseller_sale_requests q
                  where q.reseller_id = p_reseller and q.product_id = p_product and q.status = 'approved')
$$;
revoke all on function mall_builder_private.reseller_can_sell(uuid, uuid) from public, anon, authenticated;

-- 4. 이 상품의 결정권자인가: 공급사 상품 = 그 공급사 본인(활동 중), 본사 상품 = 운영사 상품 권한. 운영사는 공급사 상품도 처리 가능
create or replace function mall_builder_private.can_decide_sale(p_product uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.mall_builder_products p where p.id = p_product and public.mall_builder_staff_can(p.store_id, 'products'))
      or exists (select 1 from public.mall_builder_product_supply ps join public.mall_builder_suppliers s on s.id = ps.supplier_id
                  where ps.product_id = p_product and s.user_id = auth.uid() and s.status = 'active')
$$;
revoke all on function mall_builder_private.can_decide_sale(uuid) from public, anon, authenticated;

-- 5. 승인 필요 켜고 끄기
create or replace function public.mall_builder_product_reseller_approval_set(p_product_id uuid, p_required boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_required is null then raise exception '켜기/끄기 값이 필요합니다.'; end if;
  if not mall_builder_private.can_decide_sale(p_product_id) then raise exception '이 상품의 공급사 또는 운영사만 바꿀 수 있습니다.'; end if;
  update public.mall_builder_products set reseller_approval = p_required where id = p_product_id;
  return p_required;
end;
$$;
revoke all on function public.mall_builder_product_reseller_approval_set(uuid, boolean) from public, anon;
grant execute on function public.mall_builder_product_reseller_approval_set(uuid, boolean) to authenticated;

-- 6. 판매 요청(리셀러 본인). 승인 필요 상품만, 이미 승인이면 그대로, 대기·거절·취소면 대기로 다시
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

-- 7. 처리(결정권자): approve / reject(사유 필수, 대기만) / revoke(승인 취소, 사유 필수)
create or replace function public.mall_builder_reseller_sale_decide(p_request_id uuid, p_action text, p_reply text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare q public.mall_builder_reseller_sale_requests%rowtype; v_reply text := nullif(btrim(p_reply), ''); v_new text;
begin
  select * into q from public.mall_builder_reseller_sale_requests where id = p_request_id for update;
  if q.id is null then raise exception '요청이 없습니다.'; end if;
  if not mall_builder_private.can_decide_sale(q.product_id) then raise exception '이 상품의 공급사 또는 운영사만 처리할 수 있습니다.'; end if;
  if v_reply is not null and length(v_reply) > 500 then raise exception '사유는 500자까지입니다.'; end if;
  if p_action = 'approve' then
    if q.status not in ('pending', 'rejected', 'revoked') then raise exception '이미 승인된 요청입니다.'; end if;
    v_new := 'approved';
  elsif p_action = 'reject' then
    if q.status <> 'pending' then raise exception '대기 중인 요청만 거절할 수 있습니다.'; end if;
    if v_reply is null then raise exception '거절 사유를 적어 주세요.'; end if;
    v_new := 'rejected';
  elsif p_action = 'revoke' then
    if q.status <> 'approved' then raise exception '승인된 요청만 취소할 수 있습니다.'; end if;
    if v_reply is null then raise exception '취소 사유를 적어 주세요.'; end if;
    v_new := 'revoked';
  else
    raise exception '처리 방법이 올바르지 않습니다.';
  end if;
  update public.mall_builder_reseller_sale_requests
     set status = v_new, reply = case when v_new = 'approved' then null else v_reply end, decided_at = now(), decided_by = auth.uid()
   where id = q.id;
  return v_new;
end;
$$;
revoke all on function public.mall_builder_reseller_sale_decide(uuid, text, text) from public, anon;
grant execute on function public.mall_builder_reseller_sale_decide(uuid, text, text) to authenticated;

-- 8. 리셀러용: 판매 중 상품별 승인 필요 여부·내 요청 상태(none = 요청 안 함)·사유
create or replace function public.mall_builder_reseller_sale_access(p_store_id uuid)
returns table (product_id uuid, approval_required boolean, request_status text, reply text, can_sell boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_r uuid := mall_builder_private.my_active_reseller(p_store_id);
begin
  if v_r is null then raise exception '활동 중인 리셀러만 볼 수 있습니다.'; end if;
  return query
    select p.id, p.reseller_approval, coalesce(q.status, 'none'), q.reply,
           (not p.reseller_approval) or coalesce(q.status = 'approved', false)
      from public.mall_builder_products p
      left join public.mall_builder_reseller_sale_requests q on q.product_id = p.id and q.reseller_id = v_r
     where p.store_id = p_store_id and p.status = 'on_sale';
end;
$$;
revoke all on function public.mall_builder_reseller_sale_access(uuid) from public, anon;
grant execute on function public.mall_builder_reseller_sale_access(uuid) to authenticated;

-- 9. 리워드 만들기(0076 원문 교체): 판매 승인이 없는 품목은 만들지 않음 — 마지막 조건 1줄만 추가
create or replace function mall_builder_private.reward_make(p_order uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.mall_builder_orders%rowtype;
  r public.mall_builder_resellers%rowtype;
begin
  select * into o from public.mall_builder_orders x where x.id = p_order;
  if o.id is null or o.reseller_id is null then return; end if;
  select * into r from public.mall_builder_resellers x where x.id = o.reseller_id and x.active;
  if r.id is null then return; end if;
  insert into public.mall_builder_reseller_rewards (store_id, reseller_id, order_id, order_item_id, product_id, name_snapshot, base_amount, product_rate, reseller_rate, amount)
  select o.store_id, r.id, o.id, i.id, i.product_id, coalesce(i.name_snapshot, ''), b.base, x.prate, x.rrate,
         floor(b.base * (x.prate + x.rrate) / 100)::bigint
    from public.mall_builder_order_items i
    join mall_builder_private.reward_bases(o.id) b on b.item_id = i.id
    left join public.mall_builder_products p on p.id = i.product_id
    left join public.mall_builder_product_supply ps on ps.product_id = i.product_id
    cross join lateral (select case when ps.product_id is not null then coalesce(ps.reseller_rate, 0) else coalesce(p.reward_rate, 0) end as prate,
                               case when coalesce(p.reward_no_extra, false) then 0 else r.rate end as rrate) x
   where i.order_id = o.id and x.prate + x.rrate > 0
     and (i.product_id is null or mall_builder_private.reseller_can_sell(r.id, i.product_id))
  on conflict (order_item_id) do nothing;
end;
$$;
revoke all on function mall_builder_private.reward_make(uuid) from public, anon, authenticated;

-- 10. 픽(0078 원문 교체): 켤 때만 판매 승인 확인(끄기는 항상 됨)
create or replace function public.mall_builder_reseller_pick_toggle(p_store_id uuid, p_product_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_r uuid := mall_builder_private.my_active_reseller(p_store_id);
begin
  if v_r is null then raise exception '활동 중인 리셀러만 쓸 수 있습니다.'; end if;
  delete from public.mall_builder_reseller_picks where reseller_id = v_r and product_id = p_product_id;
  if found then return false; end if;
  if not exists (select 1 from public.mall_builder_products p where p.id = p_product_id and p.store_id = p_store_id and p.status = 'on_sale') then
    raise exception '판매 중인 상품만 픽할 수 있습니다.';
  end if;
  if not mall_builder_private.reseller_can_sell(v_r, p_product_id) then raise exception '이 상품은 아직 판매할 수 없습니다. 판매 승인이 필요한 상품이면 판매 요청을 보내 주세요.'; end if;
  if (select count(*) from public.mall_builder_reseller_picks where reseller_id = v_r) >= 300 then
    raise exception '픽은 300개까지입니다.';
  end if;
  insert into public.mall_builder_reseller_picks (reseller_id, product_id, store_id) values (v_r, p_product_id, p_store_id);
  return true;
end;
$$;
revoke all on function public.mall_builder_reseller_pick_toggle(uuid, uuid) from public, anon;
grant execute on function public.mall_builder_reseller_pick_toggle(uuid, uuid) to authenticated;

-- 11. 짧은 링크 만들기(0078 원문 교체): 상품 링크는 판매 승인 확인(몰 첫 화면 링크는 그대로)
create or replace function public.mall_builder_reseller_link_make(p_store_id uuid, p_product_id uuid default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_r uuid := mall_builder_private.my_active_reseller(p_store_id);
  v_key text;
  v_try int := 0;
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
begin
  if v_r is null then raise exception '활동 중인 리셀러만 쓸 수 있습니다.'; end if;
  if p_product_id is not null and not exists (select 1 from public.mall_builder_products p where p.id = p_product_id and p.store_id = p_store_id) then
    raise exception '이 몰 상품이 아닙니다.';
  end if;
  if p_product_id is not null and not mall_builder_private.reseller_can_sell(v_r, p_product_id) then
    raise exception '이 상품은 아직 판매할 수 없습니다. 판매 승인이 필요한 상품이면 판매 요청을 보내 주세요.';
  end if;
  select l.key into v_key from public.mall_builder_reseller_links l
   where l.reseller_id = v_r and l.product_id is not distinct from p_product_id;
  if v_key is not null then return v_key; end if;
  loop
    v_try := v_try + 1;
    select string_agg(substr(chars, 1 + floor(random() * length(chars))::int, 1), '') into v_key from generate_series(1, 7);
    begin
      insert into public.mall_builder_reseller_links (key, store_id, reseller_id, product_id) values (v_key, p_store_id, v_r, p_product_id);
      return v_key;
    exception when unique_violation then
      -- 같은 리셀러·상품이 동시에 만들어졌으면 그 키, 아니면 키 겹침 → 다시
      select l.key into v_key from public.mall_builder_reseller_links l
       where l.reseller_id = v_r and l.product_id is not distinct from p_product_id;
      if v_key is not null then return v_key; end if;
      if v_try >= 10 then raise; end if;
    end;
  end loop;
end;
$$;
revoke all on function public.mall_builder_reseller_link_make(uuid, uuid) from public, anon;
grant execute on function public.mall_builder_reseller_link_make(uuid, uuid) to authenticated;
