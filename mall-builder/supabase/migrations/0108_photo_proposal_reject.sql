-- 0108 메이커 M3 R4 선행 「제안 거절·철회」 — 2026-11-22 주인님 결정(PLAN_20261119_MAKER_M2_PROPOSALS §21-4 권장안), 설계 §21-2.
-- 하는 일: 0106 상태 proposed → rejected 전이 함수 하나(mall_builder_photo_proposal_reject).
--   운영사(그 몰 「상품」 권한 직원) = 그 몰 상품의 proposed 제안 거절. 공급사 = 자기가 만든 supplier 제안 철회만(같은 rejected 상태, decided_by로 구분).
--   적용 중(살아 있는 applying 슬롯)이면 busy — 적용하던 사람의 게시 객체가 고아로 남지 않게(최대 5분 뒤 다시).
-- 바꾸지 않는 것: 표·색인·저장소 정책·0106/0107 함수(글자 그대로), 상품 표·사진(쓰기 0), 거절 사유 칸(1차 없음 — §21-4 결정 3).
-- 파일: 지우지 않는다. 거절된 행 파일은 기존 정리 목록(cleanup_list) → 지우기 정책(0106, rejected 허용) 흐름.
-- 잠금 순서: 제안 → 슬롯(상품은 바꾸지 않아 잠그지 않음). begin·commit·revert도 제안을 먼저 잠그므로 교착 없음.
--   거절이 먼저면 뒤 begin은 not_proposed, commit은 gone(0107이 제안 잠금 아래 proposed 재확인). commit이 먼저면 거절은 applied.
-- 선행: 0106, 0107.

create or replace function public.mall_builder_photo_proposal_reject(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.mall_builder_photo_proposals%rowtype;
  a text;
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
  if p_id is null then return jsonb_build_object('ok', false, 'reason', 'forbidden'); end if;
  select * into r from public.mall_builder_photo_proposals where id = p_id for update;
  -- 볼 수 없는 행은 존재 여부를 알리지 않는다
  if r.id is null or not mall_builder_private.photo_proposal_row_ok(r) then return jsonb_build_object('ok', false, 'reason', 'forbidden'); end if;
  a := mall_builder_private.photo_proposal_actor(r.store_id, r.product_id);
  if a is distinct from 'operator'
     and not (a = 'supplier' and r.origin = 'supplier' and r.created_by = auth.uid()) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  if r.status = 'rejected' then return jsonb_build_object('ok', true, 'state', 'rejected'); end if;
  if r.status = 'applied' then return jsonb_build_object('ok', false, 'reason', 'applied'); end if;  -- 되돌리기는 0107 revert
  if r.status is distinct from 'proposed' then return jsonb_build_object('ok', false, 'reason', 'not_proposed'); end if;  -- 예약은 0106 abandon
  -- 만료 지난 적용 슬롯은 정리(0107 begin과 같은 규칙), 살아 있는 슬롯이 있으면 busy
  update public.mall_builder_photo_apply_slots set status = 'expired', decided_at = clock_timestamp()
   where proposal_id = r.id and status = 'applying' and until <= clock_timestamp();
  perform 1 from public.mall_builder_photo_apply_slots where proposal_id = r.id and status = 'applying' for update;
  if found then return jsonb_build_object('ok', false, 'reason', 'busy'); end if;
  update public.mall_builder_photo_proposals set status = 'rejected', decided_by = auth.uid(), decided_at = now() where id = r.id;
  return jsonb_build_object('ok', true, 'state', 'rejected');
end;
$$;

revoke all on function public.mall_builder_photo_proposal_reject(uuid) from public, anon;
grant execute on function public.mall_builder_photo_proposal_reject(uuid) to authenticated;
