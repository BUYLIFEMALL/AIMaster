-- 회원 본인 xAI 키(provider xai) 허용 (2026-11-20 [역할: sns] CC-SNS-01, 번호 예약 Master msg_906afea86b29)
-- 주인님 지시(채팅 2026-11-20): xAI 이미지 편집 연결 선행 조건을 「순서대로 진행해」 — 1단계.
-- 근거: docs/analysis-ai-influencer-20261118/PLAN6_SUPPLEMENT_20261119.md 「R3-3B xAI 선행 조건 표」.
-- 대상 DB: AIMaster 운영 ref esgxyikcnnvmlhygjkth. 적용은 Master 공유 DB 신호 때만(0077·R1 순번 뒤).
-- 방식: 0072(kakao_js_key)와 같다 — 현재 제약을 읽어 xai 하나만 더하고, 이미 있으면 아무것도 안 한다.
--   기준 단어(vworld_domain)가 없으면 아무것도 바꾸지 않고 멈춘다. 데이터 변경 없음.
-- 격리 시험: node ai-influencer-studio/docs/drafts/0078_user_api_keys_xai.check.mjs (pglite, 운영 모양 제약)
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

-- 되돌리기(필요할 때만 수동 실행 — 아래 ROLLBACK 사이 줄의 맨 앞 「-- 」를 떼고 실행).
-- xai 키가 하나라도 저장돼 있으면 지우지 않고 멈춘다(회원 키 보호).
-- ROLLBACK BEGIN
-- do $$
-- declare c text; def text; newdef text;
-- begin
--   if exists (select 1 from public.user_api_keys where provider = 'xai') then raise exception 'xai keys exist; rollback refused'; end if;
--   select conname, pg_get_constraintdef(oid) into c, def from pg_constraint
--   where conrelid = 'public.user_api_keys'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%provider%' limit 1;
--   if c is null then raise exception 'provider check constraint not found'; end if;
--   if def !~ '[{,]xai[,}]' then return; end if;
--   newdef := replace(def, 'vworld_domain,xai,', 'vworld_domain,');
--   if newdef = def then raise exception 'xai not at expected position; rollback refused'; end if;
--   execute format('alter table public.user_api_keys drop constraint %I', c);
--   execute format('alter table public.user_api_keys add constraint %I %s', c, newdef);
-- end $$;
-- ROLLBACK END
