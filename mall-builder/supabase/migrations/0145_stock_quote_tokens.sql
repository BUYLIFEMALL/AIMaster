-- 주식 자동화 내 시세(현재가·일봉 읽기) DB 변경(번호 0145 확정(GT1), 등록 경로 mall-builder/supabase/migrations, 적용 버전·출처 해시는 GT1 적용 때 기록). 역할: stock, CC-STOCK-01.
-- 전제: 0144(stock_member_credentials)가 먼저 적용되어 있어야 한다(없으면 중단).
-- 하는 일 셋(v2: 셋째 추가):
--   1. stock_member_credentials 의 provider 허용 목록에 4종을 더한다: kis_mock_app_key, kis_mock_app_secret(회원 모의투자 키), kis_token_real, kis_token_mock(서버가 발급해 암호화 보관하는 접속 토큰).
--      기존 3종(kis_app_key, kis_app_secret, opendart_api_key)과 기존 행은 그대로다. 열·다른 제약·정책·권한은 건드리지 않는다.
--   2. stock_credential_leases 표를 만든다: 회원·환경별 토큰 갱신 임차(동시에 한 요청만 토큰을 새로 받게 하는 짧은 잠금). 암호문 없음(user_id, provider, owner, lease_until).
--      stock_member_credentials 와 같은 보호: 행 수준 보안 켬(정책 0개), 브라우저 역할(anon·authenticated) 권한 없음, service role 만 사용.
--   3. 함수 stock_write_kis_token: 토큰 저장을 「현재 임차 소유자·만료 전·앱키/앱시크릿 쌍이 읽을 때와 같음」 검사와 한 문장 안에서 묶는다(임차 행 잠금 + 키 행 공유 잠금). 임차 만료는 호출자가 넘긴 시각이 아니라 DB 시각(clock_timestamp)으로 잠금을 얻은 뒤와 쓰기 직전에 두 번 확인한다.
--      임차가 만료됐거나 다른 요청이 인수했거나 키·시크릿이 그 사이 바뀐 요청의 늦은 응답은 false 를 돌려받고 아무것도 쓰지 못한다. service role 만 실행할 수 있다.
-- 재실행 안전: 허용 목록이 이미 새 목록이면 다시 쓰지 않고, 임차 표가 있으면 만들지 않는다. 끝에서 구조를 같은 정의의 임시 스키마 표와 비교해 어긋나면 중단한다.
-- 허용 목록이 옛 목록도 새 목록도 아니면(누가 손댄 경우) 덮어쓰지 않고 중단한다.
-- 되돌리기는 0145_stock_quote_tokens_down.sql(회원 모의투자 키 행이 있으면 거절).
do $$
declare
  diff text;
  cur text;
  old_def text;
  new_def text;
begin
  if to_regclass('public.stock_member_credentials') is null then
    raise exception 'stock_quote_tokens: stock_member_credentials is missing; apply the stock_member_credentials migration first';
  end if;
  lock table public.stock_member_credentials in access exclusive mode;

  create schema _stock_quote_scratch;
  create table _stock_quote_scratch.old_list (provider text not null, constraint stock_member_credentials_provider_check check (provider in ('kis_app_key', 'kis_app_secret', 'opendart_api_key')));
  create table _stock_quote_scratch.new_list (provider text not null, constraint stock_member_credentials_provider_check check (provider in ('kis_app_key', 'kis_app_secret', 'opendart_api_key', 'kis_mock_app_key', 'kis_mock_app_secret', 'kis_token_real', 'kis_token_mock')));
  select pg_get_constraintdef(oid) into old_def from pg_constraint where conrelid = '_stock_quote_scratch.old_list'::regclass and conname = 'stock_member_credentials_provider_check';
  select pg_get_constraintdef(oid) into new_def from pg_constraint where conrelid = '_stock_quote_scratch.new_list'::regclass and conname = 'stock_member_credentials_provider_check';
  select pg_get_constraintdef(oid) into cur from pg_constraint where conrelid = 'public.stock_member_credentials'::regclass and conname = 'stock_member_credentials_provider_check';

  if cur is null then
    raise exception 'stock_quote_tokens: provider check constraint of stock_member_credentials is missing';
  elsif cur = old_def then
    alter table public.stock_member_credentials drop constraint stock_member_credentials_provider_check;
    alter table public.stock_member_credentials add constraint stock_member_credentials_provider_check check (provider in ('kis_app_key', 'kis_app_secret', 'opendart_api_key', 'kis_mock_app_key', 'kis_mock_app_secret', 'kis_token_real', 'kis_token_mock'));
  elsif cur <> new_def then
    raise exception 'stock_quote_tokens: provider check constraint has an unexpected definition: %', cur;
  end if;

  create table if not exists public.stock_credential_leases (
    user_id uuid not null references auth.users (id) on delete cascade,
    provider text not null,
    owner text not null,
    lease_until timestamptz not null,
    constraint stock_credential_leases_pkey primary key (user_id, provider),
    constraint stock_credential_leases_provider_check check (provider in ('kis_token_real', 'kis_token_mock')),
    constraint stock_credential_leases_owner_check check (owner ~ '^[a-f0-9]{24}$')
  );
  alter table public.stock_credential_leases enable row level security;
  revoke all on table public.stock_credential_leases from public;
  revoke all on table public.stock_credential_leases from anon, authenticated;
  grant select, insert, update, delete on table public.stock_credential_leases to service_role;
  comment on table public.stock_credential_leases is '주식 자동화 토큰 갱신 임차(회원·환경별 동시 갱신 방지). 브라우저 DB 역할 접근 없음, 서버 service role 전용. 비밀 값 없음.';

  -- 사후 확인
  create table _stock_quote_scratch.expected (
    user_id uuid not null,
    provider text not null,
    owner text not null,
    lease_until timestamptz not null,
    constraint stock_credential_leases_pkey primary key (user_id, provider),
    constraint stock_credential_leases_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade,
    constraint stock_credential_leases_provider_check check (provider in ('kis_token_real', 'kis_token_mock')),
    constraint stock_credential_leases_owner_check check (owner ~ '^[a-f0-9]{24}$')
  );
  select string_agg(line, '; ' order by line) into diff from (
    (select 'only in table: ' || conname || ' ' || def as line from (select conname, pg_get_constraintdef(oid) def from pg_constraint where conrelid = 'public.stock_credential_leases'::regclass) a
     except
     select 'only in table: ' || conname || ' ' || def from (select conname, pg_get_constraintdef(oid) def from pg_constraint where conrelid = '_stock_quote_scratch.expected'::regclass) e)
    union all
    (select 'missing or different: ' || conname || ' ' || def from (select conname, pg_get_constraintdef(oid) def from pg_constraint where conrelid = '_stock_quote_scratch.expected'::regclass) e
     except
     select 'missing or different: ' || conname || ' ' || def from (select conname, pg_get_constraintdef(oid) def from pg_constraint where conrelid = 'public.stock_credential_leases'::regclass) a)
  ) t;
  if diff is not null then raise exception 'stock_quote_tokens: leases table constraints differ: %', diff; end if;
  if exists (select 1 from pg_constraint where conrelid in ('public.stock_credential_leases'::regclass, 'public.stock_member_credentials'::regclass) and not convalidated) then
    raise exception 'stock_quote_tokens: a constraint is not validated';
  end if;
  select string_agg(line, '; ' order by line) into diff from (
    (select 'only in table: ' || col as line from (
       select a.attnum || ':' || a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') || ':' || a.attidentity::text || ':' || a.attgenerated::text as col
       from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
       where a.attrelid = 'public.stock_credential_leases'::regclass and a.attnum > 0 and not a.attisdropped) x
     except
     select 'only in table: ' || col from (
       select a.attnum || ':' || a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') || ':' || a.attidentity::text || ':' || a.attgenerated::text as col
       from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
       where a.attrelid = '_stock_quote_scratch.expected'::regclass and a.attnum > 0 and not a.attisdropped) y)
    union all
    (select 'missing or different: ' || col from (
       select a.attnum || ':' || a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') || ':' || a.attidentity::text || ':' || a.attgenerated::text as col
       from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
       where a.attrelid = '_stock_quote_scratch.expected'::regclass and a.attnum > 0 and not a.attisdropped) y
     except
     select 'missing or different: ' || col from (
       select a.attnum || ':' || a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') || ':' || a.attidentity::text || ':' || a.attgenerated::text as col
       from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
       where a.attrelid = 'public.stock_credential_leases'::regclass and a.attnum > 0 and not a.attisdropped) x)
  ) t;
  if diff is not null then raise exception 'stock_quote_tokens: leases table columns differ: %', diff; end if;
  if (select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.stock_member_credentials'::regclass and conname = 'stock_member_credentials_provider_check') <> new_def then
    raise exception 'stock_quote_tokens: provider check constraint was not updated';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.stock_credential_leases'::regclass) then raise exception 'stock_quote_tokens: row level security is not enabled on leases'; end if;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'stock_credential_leases') then raise exception 'stock_quote_tokens: leases table must have no policies'; end if;
  if exists (select 1 from pg_trigger where tgrelid = 'public.stock_credential_leases'::regclass and not tgisinternal) then raise exception 'stock_quote_tokens: leases table must have no triggers'; end if;
  if has_table_privilege('anon', 'public.stock_credential_leases', 'select,insert,update,delete,truncate,references,trigger')
     or has_table_privilege('authenticated', 'public.stock_credential_leases', 'select,insert,update,delete,truncate,references,trigger') then
    raise exception 'stock_quote_tokens: browser roles hold privileges on stock_credential_leases';
  end if;
  drop schema _stock_quote_scratch cascade;
end $$;

drop function if exists public.stock_write_kis_token(uuid, text, text, text, text, text, timestamptz);

-- 3. 펜스 쓰기 함수. 호출자는 서버(service role)뿐이다. 브라우저 역할·public 실행 권한은 회수한다(Supabase 는 새 함수에 기본으로 실행 권한을 준다).
--    시각 인자는 받지 않는다: 임차 만료와 updated_at 은 DB 시각(clock_timestamp)만 쓴다(호출자 시계·요청 시각과 독립).
--    누락(null)·형식이 틀린 해시, null 인자는 DB 에서도 거절한다.
create or replace function public.stock_write_kis_token(p_user_id uuid, p_provider text, p_owner text, p_pair_hash text, p_key_id text, p_ciphertext text)
returns boolean
language plpgsql
security invoker
set search_path = public, pg_temp
as $fn$
declare
  key_provider text;
  secret_provider text;
  cur_hash text;
  lease_end timestamptz;
begin
  if p_user_id is null or p_owner is null or p_key_id is null or p_ciphertext is null then return false; end if;
  if p_pair_hash is null or p_pair_hash !~ '^[0-9a-f]{64}$' then return false; end if;
  if p_provider = 'kis_token_real' then
    key_provider := 'kis_app_key'; secret_provider := 'kis_app_secret';
  elsif p_provider = 'kis_token_mock' then
    key_provider := 'kis_mock_app_key'; secret_provider := 'kis_mock_app_secret';
  else
    return false;
  end if;
  -- 임차: 내가 쥐고 있어야 한다(행 잠금: 인수·연장·삭제와 순서가 갈린다). 잠금을 얻은 뒤 DB 시각으로 만료 전인지 확인한다.
  select l.lease_until into lease_end from public.stock_credential_leases l
    where l.user_id = p_user_id and l.provider = p_provider and l.owner = p_owner
    for update;
  if not found or lease_end <= clock_timestamp() then return false; end if;
  -- 키 쌍: 토큰 발급에 쓴 앱키·앱시크릿 암호문 쌍(해시)이 지금도 같아야 한다(공유 잠금: 쓰는 동안 키 저장이 끼어들지 못한다).
  select encode(sha256(convert_to(k.ciphertext || '|' || s.ciphertext, 'UTF8')), 'hex') into cur_hash
    from public.stock_member_credentials k
    join public.stock_member_credentials s on s.user_id = k.user_id and s.provider = secret_provider
    where k.user_id = p_user_id and k.provider = key_provider
    for share of k, s;
  if cur_hash is null or cur_hash is distinct from p_pair_hash then return false; end if;
  -- 쓰기 직전: 잠금 대기와 해시 계산에 시간이 걸렸을 수 있으므로 DB 시각으로 만료를 다시 확인한다.
  if lease_end <= clock_timestamp() then return false; end if;
  insert into public.stock_member_credentials (user_id, provider, key_id, ciphertext, updated_at)
    values (p_user_id, p_provider, p_key_id, p_ciphertext, clock_timestamp())
    on conflict (user_id, provider) do update set key_id = excluded.key_id, ciphertext = excluded.ciphertext, updated_at = excluded.updated_at;
  return true;
end
$fn$;
revoke all on function public.stock_write_kis_token(uuid, text, text, text, text, text) from public;
revoke all on function public.stock_write_kis_token(uuid, text, text, text, text, text) from anon, authenticated;
grant execute on function public.stock_write_kis_token(uuid, text, text, text, text, text) to service_role;

do $$
begin
  if has_function_privilege('anon', 'public.stock_write_kis_token(uuid,text,text,text,text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.stock_write_kis_token(uuid,text,text,text,text,text)', 'execute') then
    raise exception 'stock_quote_tokens: browser roles can execute stock_write_kis_token';
  end if;
  if not has_function_privilege('service_role', 'public.stock_write_kis_token(uuid,text,text,text,text,text)', 'execute') then
    raise exception 'stock_quote_tokens: service role cannot execute stock_write_kis_token';
  end if;
  if (select prosecdef from pg_proc where oid = 'public.stock_write_kis_token(uuid,text,text,text,text,text)'::regprocedure) then
    raise exception 'stock_quote_tokens: stock_write_kis_token must be security invoker';
  end if;
  -- v2 의 7개 인자 버전이 남아 있지 않아야 한다(호출자 시각을 받는 오래된 함수).
  if exists (select 1 from pg_proc where proname = 'stock_write_kis_token' and pronamespace = 'public'::regnamespace and pronargs <> 6) then
    raise exception 'stock_quote_tokens: an old stock_write_kis_token signature exists';
  end if;
end $$;
