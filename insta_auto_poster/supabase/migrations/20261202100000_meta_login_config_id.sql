-- 2026-12-02 INSTA 통합 로그인(Unified login, 새 Meta 앱 대응) — 회원 본인 「Meta 로그인 구성 ID」를 공용 키 표에 저장 허용.
-- 대상: 운영 AIMaster DB(ref esgxyikcnnvmlhygjkth) · 적용은 Master 순번(주인님 채팅 승인 12-02).
-- 변경 1건: user_api_keys_provider_check 허용 목록 = 운영 기준 67종 그대로 + 'meta_login_config_id'.
-- insta_accounts.auth_method 제약은 바꾸지 않는다 — 통합 로그인 계정은 'facebook_login'(page_id null)으로 저장.
-- 안전장치(Master 보완 ③): 적용 직전 운영 제약의 허용값 집합이 아래 기준 67종과 정확히 같을 때만 진행.
--   그사이 다른 세션이 값을 더하거나 빼면 예외로 멈춘다(덮어써서 남의 값을 지우지 않음). 같은 트랜잭션에서 잠금.

begin;
lock table public.user_api_keys in share row exclusive mode;

do $$
declare
  base text[] := array[
    'bolta_webhook_secret','bolta_api_key','vidu','runway','aliexpress_app_key','aliexpress_app_secret','aliexpress_tracking_id',
    'anthropic','apify','cloudflare_account_id','cloudflare_workers_ai_token','coupang_access_key','coupang_secret_key',
    'coupang_wing_access_key','coupang_wing_secret_key','coupang_wing_user_id','coupang_wing_vendor_id','cronjob_org_api_key',
    'data_go_kr_service_key','domeggook_api_key','elevenlabs','elevenst_api_key','facebook_app_id','facebook_app_secret','fal',
    'fixed_ip_proxy_url','gemini','google_client_id','google_client_secret','groq','huggingface','json2video','kakao_admin_key',
    'kakao_client_secret','kakao_js_key','kakao_rest_api_key','meta_app_id','meta_app_secret','naver_ads_api_key',
    'naver_ads_customer_id','naver_ads_secret_key','naver_client_id','naver_client_secret','ncp_access_key','ncp_secret_key',
    'openai','openrouter','perplexity','pexels','pixabay','replicate','resend_api_key','seoul_opendata_api_key','serpapi','suno',
    'tavily','threads_app_id','threads_app_secret','toss_access_key','toss_publisher_id','toss_secret_key','unsplash','upstage',
    'vworld_api_key','vworld_domain','xai','youtube_api_key'
  ];
  def text;
  cur text[];
begin
  if array_length(base, 1) <> 67 then raise exception '기준 목록이 67종이 아닙니다(%)', array_length(base, 1); end if;
  select pg_get_constraintdef(c.oid) into def
    from pg_constraint c where c.conname = 'user_api_keys_provider_check' and c.conrelid = 'public.user_api_keys'::regclass;
  if def is null then raise exception 'user_api_keys_provider_check 제약이 없습니다 — 중단'; end if;
  select array_agg(m[1] order by m[1]) into cur from regexp_matches(def, '''([^'']+)''', 'g') as m;
  if cur @> array['meta_login_config_id'] then raise exception '이미 적용됨(meta_login_config_id 있음) — 중단'; end if;
  if not (cur @> base and base @> cur) then
    raise exception '운영 허용값이 기준 67종과 다릅니다(현재 %종) — 다른 변경이 있었으니 최신 목록으로 SQL을 다시 만드세요', coalesce(array_length(cur, 1), 0);
  end if;

  alter table public.user_api_keys drop constraint user_api_keys_provider_check;
  -- 운영과 같은 ARRAY['…'::text, …] 모양으로(한 덩어리 문자열 '{…}' 금지 — 다음 점검이 값을 못 읽음)
  execute 'alter table public.user_api_keys add constraint user_api_keys_provider_check check (provider = any (array['
    || (select string_agg(quote_literal(v), ',') from unnest(base || array['meta_login_config_id']) as v)
    || ']::text[]))';
end $$;

commit;

-- 확인: select pg_get_constraintdef(oid) like '%meta_login_config_id%' as ok from pg_constraint where conname='user_api_keys_provider_check';

-- ────────────────────────────────────────────────
-- [원복 SQL — 배포 runbook 파일과 글자 그대로 같음. 각 줄 앞 「-- 」만 벗기면 실행형]
-- runbook: rollback-1-meta_login_config_id.sql
-- -- 원복 1: user_api_keys_provider_check에서 meta_login_config_id 제거(기준 67종으로). 원복 2 다음에.
-- -- 회원 행을 삭제하지 않는다 — meta_login_config_id 행이 1건이라도 있으면 중단(주인님 판단 필요).
-- -- 허용값이 적용 직후(기준 67종 + meta_login_config_id)와 정확히 같을 때만 진행. 같은 트랜잭션에서 잠금.
-- begin;
-- lock table public.user_api_keys in share row exclusive mode;
-- do $$
-- declare
--   base text[] := array[
--     'bolta_webhook_secret','bolta_api_key','vidu','runway','aliexpress_app_key','aliexpress_app_secret','aliexpress_tracking_id',
--     'anthropic','apify','cloudflare_account_id','cloudflare_workers_ai_token','coupang_access_key','coupang_secret_key','coupang_wing_access_key',
--     'coupang_wing_secret_key','coupang_wing_user_id','coupang_wing_vendor_id','cronjob_org_api_key','data_go_kr_service_key','domeggook_api_key','elevenlabs',
--     'elevenst_api_key','facebook_app_id','facebook_app_secret','fal','fixed_ip_proxy_url','gemini','google_client_id',
--     'google_client_secret','groq','huggingface','json2video','kakao_admin_key','kakao_client_secret','kakao_js_key',
--     'kakao_rest_api_key','meta_app_id','meta_app_secret','naver_ads_api_key','naver_ads_customer_id','naver_ads_secret_key','naver_client_id',
--     'naver_client_secret','ncp_access_key','ncp_secret_key','openai','openrouter','perplexity','pexels',
--     'pixabay','replicate','resend_api_key','seoul_opendata_api_key','serpapi','suno','tavily',
--     'threads_app_id','threads_app_secret','toss_access_key','toss_publisher_id','toss_secret_key','unsplash','upstage',
--     'vworld_api_key','vworld_domain','xai','youtube_api_key'
--   ];
--   def text;
--   cur text[];
-- begin
--   if exists (select 1 from public.user_api_keys where provider = 'meta_login_config_id') then
--     raise exception '회원이 등록한 구성 ID가 있어 원복하지 않습니다 — 주인님 확인 필요';
--   end if;
--   select pg_get_constraintdef(c.oid) into def from pg_constraint c
--     where c.conname = 'user_api_keys_provider_check' and c.conrelid = 'public.user_api_keys'::regclass;
--   select array_agg(m[1]) into cur from regexp_matches(def, '''([^'']+)''', 'g') as m;
--   if not (cur @> (base || array['meta_login_config_id']) and (base || array['meta_login_config_id']) @> cur) then
--     raise exception '운영 허용값이 적용 직후 상태와 다릅니다 — 원복 중단';
--   end if;
--   alter table public.user_api_keys drop constraint user_api_keys_provider_check;
--   execute 'alter table public.user_api_keys add constraint user_api_keys_provider_check check (provider = any (array['
--     || (select string_agg(quote_literal(v), ',') from unnest(base) as v) || ']::text[]))';
-- end $$;
-- commit;
