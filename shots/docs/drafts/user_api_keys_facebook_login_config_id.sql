-- 초안(번호 0079 — Master 예약 msg_2ff540cc0fca, 리뷰 뒤 루트 supabase/migrations/0079_user_api_keys_facebook_login_config_id.sql 로 옮김)
-- 회원 본인 Facebook 로그인 구성 ID(provider facebook_login_config_id) 허용 (2026-11-20 [역할: video] CC-MOVIE-01)
-- 주인님 지시(채팅 2026-11-20 「원인 파악후 조치해줘」·「진행해」): shots 인스타 연결이 「비즈니스용 Facebook 로그인」 앱에서
--   scope 대신 config_id가 필요해 실패 → 회원이 앱 화면에서 만든 구성 ID를 공용 키 칸에 저장. 코드 shots 509aa8e70.
-- 대상 DB: AIMaster 운영 ref esgxyikcnnvmlhygjkth. 적용은 Master 공유 DB 신호 때만.
-- 적용 순서(필수): 공용 마이그레이션 직렬 순서 R1 > 0078 > 0077 뒤에, Master 공유 DB 신호로 한 번에 하나씩 적용한다.
--   아래 표 잠금은 이 파일 실행 순간의 동시 변경만 막을 뿐, 앞선 마이그레이션과의 순서를 보장하지 않는다 → 운영 절차상 직렬화는 별도로 반드시 지킨다.
--   앞 단계 조건: 0078(xai가 vworld_domain 바로 뒤)이 적용돼 있지 않으면 DDL 전에 멈춘다.
-- 안전 검사: 0078(xai)과 같음 — 제약 user_api_keys_provider_check가 CHECK·provider 하나·정의 한 가지 모양·중복 없음,
--   기준 값 facebook_app_secret이 정확히 한 번, 재실행은 기준 값 바로 뒤일 때만 무변경 성공. 어긋나면 DDL 전에 멈춘다.
do $$
declare
  cname constant text := 'user_api_keys_provider_check';
  r record; def text; inner_list text; vals text[]; pos int; newvals text[]; newdef text; after_def text;
begin
  -- 강화(Master msg_12fb545ef462): 제약을 읽기 전에 실제 대상 표를 먼저 잠근다. SHARE ROW EXCLUSIVE는 자기 자신과 충돌하므로
  -- 같은 표의 다른 제약 변경(다른 마이그레이션의 ALTER)이 이 트랜잭션이 끝날 때까지 기다린다. 아래 ALTER가 ACCESS EXCLUSIVE로 올린다.
  -- 주의: 이 잠금은 「이 순간 이 표」만 지킨다 — 앞선 마이그레이션(R1 > 0078 > 0077 순서)과의 적용 순서 직렬화는 운영 절차로 따로 반드시 지킨다.
  lock table public.user_api_keys in share row exclusive mode;
  select c.oid, c.contype, c.conkey, pg_get_constraintdef(c.oid) as d into r
  from pg_constraint c where c.conrelid = 'public.user_api_keys'::regclass and c.conname = cname;
  if r.oid is null then raise exception '0079: constraint % not found', cname; end if;
  if r.contype <> 'c' then raise exception '0079: % is not a CHECK constraint', cname; end if;
  if r.conkey is distinct from array[(select attnum from pg_attribute where attrelid = 'public.user_api_keys'::regclass and attname = 'provider')]::int2[] then
    raise exception '0079: % does not target provider only', cname;
  end if;
  def := r.d;
  if def !~ '^CHECK \(\(provider = ANY \(''\{[a-z0-9_]+(,[a-z0-9_]+)*\}''::text\[\]\)\)\)$' then
    raise exception '0079: unexpected definition shape for %', cname;
  end if;
  inner_list := substring(def from '\{([^}]*)\}');
  vals := string_to_array(inner_list, ',');
  if cardinality(vals) <> (select count(distinct v) from unnest(vals) v) then raise exception '0079: duplicate values in %', cname; end if;
  if (select count(*) from unnest(vals) v where v = 'facebook_app_secret') <> 1 then raise exception '0079: anchor facebook_app_secret not found exactly once'; end if;
  -- 앞 단계 조건: 0078(xai)이 적용된 모양 — xai가 vworld_domain 바로 뒤에 정확히 한 번. 아니면 중단(순서가 어긋난 적용 방지)
  if (select count(*) from unnest(vals) v where v = 'xai') <> 1
     or array_position(vals, 'vworld_domain') is null
     or array_position(vals, 'xai') <> array_position(vals, 'vworld_domain') + 1 then
    raise exception '0079: predecessor 0078 (xai right after vworld_domain) not applied';
  end if;
  pos := array_position(vals, 'facebook_app_secret');
  if 'facebook_login_config_id' = any(vals) then
    -- 재실행: 이 파일이 만든 배치(기준 값 바로 뒤)일 때만 무변경 성공, 다른 자리면 중단
    if pos < cardinality(vals) and vals[pos + 1] = 'facebook_login_config_id' then return; end if;
    raise exception '0079: facebook_login_config_id present but not right after facebook_app_secret';
  end if;
  newvals := vals[1:pos] || array['facebook_login_config_id'] || vals[pos + 1:cardinality(vals)];
  newdef := format('CHECK ((provider = ANY (%L::text[])))', '{' || array_to_string(newvals, ',') || '}');
  execute format('alter table public.user_api_keys drop constraint %I', cname);
  execute format('alter table public.user_api_keys add constraint %I %s', cname, newdef);
  -- 바꾼 뒤 확인: 정의가 기대한 목록(기존 값 전부 + 새 값 하나)과 정확히 같아야 함. 다르면 예외 → 트랜잭션 전체 롤백
  select pg_get_constraintdef(c.oid) into after_def from pg_constraint c where c.conrelid = 'public.user_api_keys'::regclass and c.conname = cname;
  if string_to_array(substring(after_def from '\{([^}]*)\}'), ',') is distinct from newvals then
    raise exception '0079: post-change drift detected';
  end if;
end $$;

-- 되돌리기(필요할 때만 수동 실행 — 아래 ROLLBACK 사이 줄의 맨 앞 「-- 」를 떼고 실행).
-- 같은 4가지 확인 + facebook_login_config_id 키가 하나라도 저장돼 있으면 거절(회원 키 보호) + facebook_login_config_id가 facebook_app_secret 바로 뒤에 한 번 있을 때만 그 값 하나를 뺀다.
-- ROLLBACK BEGIN
-- do $$
-- declare
--   cname constant text := 'user_api_keys_provider_check';
--   r record; def text; vals text[]; pos int; newvals text[]; newdef text;
-- begin
--   lock table public.user_api_keys in share row exclusive mode;  -- 강화: 키 존재 확인·제약 읽기 전에 먼저 잠금(확인 뒤 끼어드는 저장 방지)
--   if exists (select 1 from public.user_api_keys where provider = 'facebook_login_config_id') then raise exception '0079 rollback: facebook_login_config_id keys exist; refused'; end if;
--   select c.oid, c.contype, c.conkey, pg_get_constraintdef(c.oid) as d into r
--   from pg_constraint c where c.conrelid = 'public.user_api_keys'::regclass and c.conname = cname;
--   if r.oid is null then raise exception '0079 rollback: constraint % not found', cname; end if;
--   if r.contype <> 'c' then raise exception '0079 rollback: % is not a CHECK constraint', cname; end if;
--   if r.conkey is distinct from array[(select attnum from pg_attribute where attrelid = 'public.user_api_keys'::regclass and attname = 'provider')]::int2[] then
--     raise exception '0079 rollback: % does not target provider only', cname;
--   end if;
--   def := r.d;
--   if def !~ '^CHECK \(\(provider = ANY \(''\{[a-z0-9_]+(,[a-z0-9_]+)*\}''::text\[\]\)\)\)$' then
--     raise exception '0079 rollback: unexpected definition shape for %', cname;
--   end if;
--   vals := string_to_array(substring(def from '\{([^}]*)\}'), ',');
--   if cardinality(vals) <> (select count(distinct v) from unnest(vals) v) then raise exception '0079 rollback: duplicate values in %', cname; end if;
--   if (select count(*) from unnest(vals) v where v = 'facebook_app_secret') <> 1 then raise exception '0079 rollback: anchor facebook_app_secret not found exactly once'; end if;
--   if not ('facebook_login_config_id' = any(vals)) then return; end if;  -- 이미 되돌려짐(기준 값은 위에서 확인)
--   pos := array_position(vals, 'facebook_login_config_id');
--   if pos < 2 or vals[pos - 1] <> 'facebook_app_secret' then raise exception '0079 rollback: facebook_login_config_id not right after facebook_app_secret; refused'; end if;
--   newvals := vals[1:pos - 1] || vals[pos + 1:cardinality(vals)];
--   newdef := format('CHECK ((provider = ANY (%L::text[])))', '{' || array_to_string(newvals, ',') || '}');
--   execute format('alter table public.user_api_keys drop constraint %I', cname);
--   execute format('alter table public.user_api_keys add constraint %I %s', cname, newdef);
-- end $$;
-- ROLLBACK END
