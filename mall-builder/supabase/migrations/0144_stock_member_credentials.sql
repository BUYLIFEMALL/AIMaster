-- 주식 자동화 회원 본인 API 키 전용 표(번호 0144 확정(GT1), 등록 경로 mall-builder/supabase/migrations, 적용 버전·출처 해시는 GT1 적용 때 기록). 역할: stock, CC-STOCK-01.
-- 설계(독립 검토 msg_2c324452136f 반영): 증권 자격(한국투자증권 앱키·앱시크릿, OpenDART 인증키)은 공용 표 user_api_keys 에 넣지 않는다.
--   공용 표는 로그인한 회원의 브라우저 DB 역할(authenticated)이 본인 행을 읽고 쓰는 정책으로 열려 있고 공용 키 목록 화면에도 나타나므로,
--   암호문이라도 브라우저에서 읽히고 임의 값을 쓸 수 있다. 이 전용 표는 브라우저 DB 역할(anon·authenticated)에게 권한도 정책도 주지 않는다.
--   읽고 쓰는 것은 서버의 service role(서버 전용 client)뿐이며, 앱 코드가 모든 질의에 로그인한 회원 번호로 user_id 를 건다.
-- 하는 일: 표 하나 만들기 + 행 수준 보안 켜기(정책 0개) + 브라우저 역할 권한 회수 + service role 권한 부여. 다른 표·함수·정책은 건드리지 않는다.
-- 열: user_id(회원), provider(세 종류), key_id(서버 비밀 번호, 회전용), ciphertext(앱이 AES-256-GCM 으로 암호화한 값, enc:v2:<키 번호>:<iv>:<tag>:<암호문>), created_at, updated_at.
--   ciphertext 형식과 key_id 일치는 표 제약으로도 확인한다(평문이 들어가지 못함).
-- 재실행 안전: 표가 이미 있으면 만들지 않고, 끝에서 실제 구조(열의 형식·NOT NULL·기본값, 모든 제약의 정의와 참조 대상·삭제 동작·유효 여부)를 같은 정의로 만든 임시 스키마 표와 비교하고,
--   행 수준 보안·정책 0개·트리거 0개·브라우저 역할 권한 0을 다시 확인한다(어긋나면 중단). 같은 이름의 다른 제약이나 NOT NULL이 빠진 열을 그냥 통과시키지 않는다.
-- 되돌리기는 0144_stock_member_credentials_down.sql(저장된 키가 하나라도 있으면 거절).
create table if not exists public.stock_member_credentials (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null,
  key_id text not null,
  ciphertext text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint stock_member_credentials_pkey primary key (user_id, provider),
  constraint stock_member_credentials_provider_check check (provider in ('kis_app_key', 'kis_app_secret', 'opendart_api_key')),
  constraint stock_member_credentials_key_id_check check (key_id ~ '^[a-z0-9]{1,16}$'),
  constraint stock_member_credentials_ciphertext_check check (ciphertext ~ '^enc:v2:[a-z0-9]{1,16}:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+$' and split_part(ciphertext, ':', 3) = key_id)
);

alter table public.stock_member_credentials enable row level security;

-- Supabase 는 새 표에 기본으로 anon·authenticated·service_role 권한을 주므로 브라우저 역할 권한을 명시적으로 회수한다.
revoke all on table public.stock_member_credentials from public;
revoke all on table public.stock_member_credentials from anon, authenticated;
grant select, insert, update, delete on table public.stock_member_credentials to service_role;

comment on table public.stock_member_credentials is '주식 자동화 회원 본인 API 키(암호문). 브라우저 DB 역할 접근 없음, 서버 service role 전용. 앱이 암호화하며 평문은 들어가지 않는다.';

-- 사후 확인: 구조가 기대와 다르거나 정책·트리거가 있거나 브라우저 역할에 권한이 남아 있으면 중단한다.
-- 기대 구조는 같은 정의의 임시 스키마 표(_stock_cred_scratch.expected)로 만들어 비교한다(서버 버전마다 달라지는 정의 표기에 영향받지 않는다). 같은 트랜잭션 안에서 만들고 지우므로 밖에 보이지 않는다.
do $$
declare
  diff text;
begin
  create schema _stock_cred_scratch;
  create table _stock_cred_scratch.expected (
    user_id uuid not null,
    provider text not null,
    key_id text not null,
    ciphertext text not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint stock_member_credentials_pkey primary key (user_id, provider),
    constraint stock_member_credentials_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade,
    constraint stock_member_credentials_provider_check check (provider in ('kis_app_key', 'kis_app_secret', 'opendart_api_key')),
    constraint stock_member_credentials_key_id_check check (key_id ~ '^[a-z0-9]{1,16}$'),
    constraint stock_member_credentials_ciphertext_check check (ciphertext ~ '^enc:v2:[a-z0-9]{1,16}:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+$' and split_part(ciphertext, ':', 3) = key_id)
  );

  -- 제약: 이름과 정의(검사식, 기본 키 열, 참조 대상과 삭제 동작)가 양쪽에서 같아야 하고, 모두 유효해야 한다.
  select string_agg(line, '; ' order by line) into diff from (
    (select 'only in table: ' || conname || ' ' || def as line from (select conname, pg_get_constraintdef(oid) def from pg_constraint where conrelid = 'public.stock_member_credentials'::regclass) a
     except
     select 'only in table: ' || conname || ' ' || def from (select conname, pg_get_constraintdef(oid) def from pg_constraint where conrelid = '_stock_cred_scratch.expected'::regclass) e)
    union all
    (select 'missing or different: ' || conname || ' ' || def from (select conname, pg_get_constraintdef(oid) def from pg_constraint where conrelid = '_stock_cred_scratch.expected'::regclass) e
     except
     select 'missing or different: ' || conname || ' ' || def from (select conname, pg_get_constraintdef(oid) def from pg_constraint where conrelid = 'public.stock_member_credentials'::regclass) a)
  ) t;
  if diff is not null then raise exception 'stock_member_credentials: schema differs from the expected constraints: %', diff; end if;
  if exists (select 1 from pg_constraint where conrelid = 'public.stock_member_credentials'::regclass and not convalidated) then
    raise exception 'stock_member_credentials: a constraint of stock_member_credentials is not validated';
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.stock_member_credentials'::regclass and contype = 'f' and confrelid = 'auth.users'::regclass and confdeltype = 'c') then
    raise exception 'stock_member_credentials: the member reference to auth.users with on delete cascade is missing';
  end if;

  -- 열: 이름·형식·NOT NULL·기본값이 양쪽에서 같아야 한다(NOT NULL 이 빠진 열, 다른 기본값, 생성·식별 열을 통과시키지 않는다).
  select string_agg(line, '; ' order by line) into diff from (
    (select 'only in table: ' || col as line from (
       select a.attnum || ':' || a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') || ':' || a.attidentity::text || ':' || a.attgenerated::text as col
       from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
       where a.attrelid = 'public.stock_member_credentials'::regclass and a.attnum > 0 and not a.attisdropped) x
     except
     select 'only in table: ' || col from (
       select a.attnum || ':' || a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') || ':' || a.attidentity::text || ':' || a.attgenerated::text as col
       from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
       where a.attrelid = '_stock_cred_scratch.expected'::regclass and a.attnum > 0 and not a.attisdropped) y)
    union all
    (select 'missing or different: ' || col from (
       select a.attnum || ':' || a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') || ':' || a.attidentity::text || ':' || a.attgenerated::text as col
       from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
       where a.attrelid = '_stock_cred_scratch.expected'::regclass and a.attnum > 0 and not a.attisdropped) y
     except
     select 'missing or different: ' || col from (
       select a.attnum || ':' || a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-') || ':' || a.attidentity::text || ':' || a.attgenerated::text as col
       from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
       where a.attrelid = 'public.stock_member_credentials'::regclass and a.attnum > 0 and not a.attisdropped) x)
  ) t;
  if diff is not null then raise exception 'stock_member_credentials: schema differs from the expected columns: %', diff; end if;

  if exists (select 1 from pg_trigger where tgrelid = 'public.stock_member_credentials'::regclass and not tgisinternal) then
    raise exception 'stock_member_credentials: stock_member_credentials must have no triggers';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.stock_member_credentials'::regclass) then
    raise exception 'stock_member_credentials: row level security is not enabled';
  end if;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'stock_member_credentials') then
    raise exception 'stock_member_credentials: stock_member_credentials must have no policies';
  end if;
  if has_table_privilege('anon', 'public.stock_member_credentials', 'select,insert,update,delete,truncate,references,trigger')
     or has_table_privilege('authenticated', 'public.stock_member_credentials', 'select,insert,update,delete,truncate,references,trigger') then
    raise exception 'stock_member_credentials: browser roles still hold privileges on stock_member_credentials';
  end if;
  drop schema _stock_cred_scratch cascade;
end $$;
