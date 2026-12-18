-- user_api_keys 허용 이름에 'vercel_token' 추가 (2026-12-18 주인님 승인 「1~4 승인」 1번: 공용 연동 목록 Vercel 한 줄과 한 세트)
-- 지금 운영 목록을 읽어 없을 때만 한 이름을 더한다(다른 세션이 넣은 이름은 그대로 유지).
do $$
declare cur text; arr text[];
begin
  select pg_get_constraintdef(oid) into cur from pg_constraint
   where conrelid = 'public.user_api_keys'::regclass and conname = 'user_api_keys_provider_check';
  if cur is null or position('vercel_token' in cur) > 0 then return; end if;
  arr := (regexp_match(cur, '''(\{[^'']*\})''::text\[\]'))[1]::text[];
  arr := arr || array['vercel_token'];
  execute 'alter table public.user_api_keys drop constraint user_api_keys_provider_check';
  execute format('alter table public.user_api_keys add constraint user_api_keys_provider_check check (provider = any (%L::text[]))', arr);
end $$;
