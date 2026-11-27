-- 구형 공개 부분 취소를 차단하고 카드 공개 래퍼의 내부 계산만 재연결한다.
-- 0112/0113 고정 기준 이후에 적용한다. 이 DO 문이 전환의 원자적 경계다.
do $transition$
declare
  v_legacy pg_catalog.pg_proc%rowtype;
  v_card pg_catalog.pg_proc%rowtype;
  v_snapshot pg_catalog.pg_proc%rowtype;
  v_versioned pg_catalog.pg_proc%rowtype;
  v_refund pg_catalog.pg_proc%rowtype;
  v_private_oid oid;
  v_private_definition text;
  v_card_definition text;
  v_prior_call constant text := 'v_res := public.mall_builder_cancel_order_items(p_order_id, p_items, p_note);';
  v_card_call constant text := 'v_res := mall_builder_private.card_partial_cancel_legacy_calc(p_order_id, p_items, p_note);';
begin
  select * into v_legacy from pg_catalog.pg_proc
    where oid = to_regprocedure('public.mall_builder_cancel_order_items(uuid,jsonb,text)');
  select * into v_card from pg_catalog.pg_proc
    where oid = to_regprocedure('public.mall_builder_card_cancel_items(uuid,jsonb,text)');
  select * into v_refund from pg_catalog.pg_proc
    where oid = to_regprocedure('mall_builder_private.card_refund(uuid,bigint,text,text)');
  select * into v_snapshot from pg_catalog.pg_proc
    where oid = to_regprocedure('public.mall_builder_admin_partial_cancel_snapshot(uuid,uuid)');
  select * into v_versioned from pg_catalog.pg_proc
    where oid = to_regprocedure('public.mall_builder_admin_cancel_order_items_v1(uuid,uuid,uuid,text,jsonb,text)');

  if v_snapshot.oid is null or v_versioned.oid is null
     or to_regclass('mall_builder_private.partial_cancel_requests') is null
     or v_snapshot.prosecdef or not v_versioned.prosecdef
     or v_snapshot.proconfig is distinct from array['search_path=""']
     or v_versioned.proconfig is distinct from array['search_path=""']
     or encode(sha256(convert_to(replace(v_snapshot.prosrc, E'\r\n', E'\n'), 'UTF8')), 'hex')
          is distinct from '3994fc8753ac90fc2894f3e904005c635fc09beaf6f05ca91b6488e77b18da95'
     or encode(sha256(convert_to(replace(v_versioned.prosrc, E'\r\n', E'\n'), 'UTF8')), 'hex')
          is distinct from '01f2cbf00d0461f2866104cd997546efaaa8afce76f836dde0372ad7c71235d2' then
    raise exception using errcode = 'MB114', message = '0114 requires the fixed 0112/0113 definitions';
  end if;
  if v_legacy.oid is null or v_card.oid is null or v_refund.oid is null
     or not v_legacy.prosecdef or not v_card.prosecdef or v_refund.prosecdef
     or v_legacy.proowner <> v_card.proowner or v_card.proowner <> current_user::regrole::oid
     or v_legacy.proconfig is distinct from array['search_path=""']
     or v_card.proconfig is distinct from array['search_path=""']
     or v_refund.proconfig is distinct from array['search_path=""']
     or encode(sha256(convert_to(replace(v_legacy.prosrc, E'\r\n', E'\n'), 'UTF8')), 'hex')
          is distinct from '6ccb119c4de51716f9e1d4ab09e0d60b70efd7dad399b1deeca7ba141f059f70'
     or encode(sha256(convert_to(replace(v_card.prosrc, E'\r\n', E'\n'), 'UTF8')), 'hex')
          is distinct from '819cb9c1c7349c12259151af3193cdb0ba8955c4366dc68132fd88f4975f0542'
     or encode(sha256(convert_to(replace(v_refund.prosrc, E'\r\n', E'\n'), 'UTF8')), 'hex')
          is distinct from '84603facc626fab4dfbd5623f986952b80b7aecfb31bb4992d6505690f6d5ab3' then
    raise exception using errcode = 'MB114', message = '0114 legacy/card definitions or ownership differ';
  end if;
  if to_regprocedure('mall_builder_private.card_partial_cancel_legacy_calc(uuid,jsonb,text)') is not null then
    raise exception using errcode = 'MB114', message = '0114 private route already exists';
  end if;
  v_card_definition := pg_get_functiondef(v_card.oid);
  if (length(v_card_definition) - length(replace(v_card_definition, v_prior_call, '')))
     <> length(v_prior_call) then
    raise exception using errcode = 'MB114', message = '0114 cannot locate exactly one card call';
  end if;

  -- 기존 0038/0043/0065 계산 본문을 그대로 쓴다. 호출자의 유효 권한은 공개 카드 definer가 제공한다.
  v_private_definition := format($ddl$
    create function mall_builder_private.card_partial_cancel_legacy_calc(
      p_order_id uuid, p_items jsonb, p_note text
    ) returns jsonb language plpgsql volatile security invoker set search_path = '' as %L
  $ddl$, v_legacy.prosrc);
  execute v_private_definition;
  revoke all on function mall_builder_private.card_partial_cancel_legacy_calc(uuid,jsonb,text)
    from public, anon, authenticated, service_role;
  v_private_oid := 'mall_builder_private.card_partial_cancel_legacy_calc(uuid,jsonb,text)'::regprocedure;
  if exists (
    select from pg_catalog.pg_proc p
      cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
     where p.oid = v_private_oid and a.grantee <> p.proowner
  ) or has_function_privilege('anon', v_private_oid, 'EXECUTE')
    or has_function_privilege('authenticated', v_private_oid, 'EXECUTE')
    or has_function_privilege('service_role', v_private_oid, 'EXECUTE') then
    raise exception using errcode = 'MB114', message = '0114 private route has an unexpected execute grant';
  end if;

  execute replace(v_card_definition, v_prior_call, v_card_call);
  -- 오류가 없는 RPC 응답은 구형 앱에서 취소 성공으로 표시되므로 실제 오류로 종료한다.
  execute $ddl$
    create or replace function public.mall_builder_cancel_order_items(
      p_order_id uuid, p_items jsonb, p_note text default ''
    ) returns jsonb language plpgsql volatile security definer set search_path = ''
    as $closed$
    begin
      raise exception using errcode = 'P0001', message = '주문 상세를 새로고침한 뒤 다시 시도해 주세요.';
    end
    $closed$
  $ddl$;
end
$transition$;
