-- [초안 — 아직 운영에 적용하지 않음] 회원 본인 xAI 키(provider xai) 허용 (2026-11-20 [역할: sns] CC-SNS-01)
-- 주인님 지시(채팅 2026-11-20): xAI 이미지 편집 연결 선행 조건을 「순서대로 진행해」 — 첫 단계.
-- 근거: docs/analysis-ai-influencer-20261118/PLAN6_SUPPLEMENT_20261119.md 「R3-3B xAI 선행 조건 표」.
-- 대상 DB: AIMaster 운영 ref esgxyikcnnvmlhygjkth. 공유 DB 순번·마이그레이션 번호는 Master가 정한다
--   (확정되면 supabase/migrations/00NN_user_api_keys_xai.sql로 옮겨 적용).
-- 방식: 0072(kakao_js_key)와 같다 — 현재 제약을 읽어 xai 하나만 더하고, 이미 있으면 아무것도 안 한다. 데이터 변경 없음.
-- 되돌리기: provider = 'xai' 행이 없을 때, 같은 방식으로 목록에서 xai를 뺀 제약으로 다시 만든다.
do $$
declare c text; def text; newdef text;
begin
  select conname, pg_get_constraintdef(oid) into c, def from pg_constraint
  where conrelid = 'public.user_api_keys'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%provider%' limit 1;
  if c is null then raise exception 'provider check constraint not found'; end if;
  if def ~ '[{,]xai[,}]' then return; end if;
  newdef := replace(def, 'vworld_domain,', 'vworld_domain,xai,');
  if newdef = def then raise exception 'anchor vworld_domain not found in provider check'; end if;
  execute format('alter table public.user_api_keys drop constraint %I', c);
  execute format('alter table public.user_api_keys add constraint %I %s', c, newdef);
end $$;
