-- 회원 본인 xAI 키(provider xai) 허용 (2026-11-20 [역할: sns] CC-SNS-01, 번호 예약 Master msg_906afea86b29)
-- 주인님 지시(채팅 2026-11-20): xAI 이미지 편집 연결 선행 조건을 「순서대로 진행해」 — 1단계.
-- 근거: docs/analysis-ai-influencer-20261118/PLAN6_SUPPLEMENT_20261119.md 「R3-3B xAI 선행 조건 표」.
-- 대상 DB: AIMaster 운영 ref esgxyikcnnvmlhygjkth. 적용은 Master 공유 DB 신호 때만(0077·한도·R1 순번 뒤).
-- 2026-11-20 보완(Mac msg_258d5975ea3c · Master msg_f0bfb277f8d7): 대상 제약을 이름으로 정확히 고르고, 아래가 모두 맞을 때만 바꾼다.
--   1) public.user_api_keys 의 제약 user_api_keys_provider_check 가 있고 종류가 CHECK
--   2) 그 제약의 대상 열이 provider 하나뿐
--   3) 정의가 정확히 CHECK ((provider = ANY ('{값,값,…}'::text[]))) 한 가지 모양(다른 식·조건이 섞이면 중단)
--   4) 목록에 같은 값이 두 번 없고, 기준 값 vworld_domain 이 정확히 한 번(xai 여부보다 먼저 확인)
--   5) 재실행: xai가 이미 있으면 기준 값 바로 뒤일 때만 무변경 성공, 다른 자리면 중단(Mac msg_fad8dcc615d8)
--   하나라도 어긋나면 DDL 전에 멈춘다. 다른 제약(기본 키·외래 키·고유)과 기존 목록은 건드리지 않는다.
--   운영 확인(읽기 전용, 2026-11-20): 이 표의 CHECK는 이것 하나, 대상 열 provider, 값 66개.
-- 격리 시험: node ai-influencer-studio/docs/drafts/0078_user_api_keys_xai.check.mjs (pglite)
do $$
declare
  cname constant text := 'user_api_keys_provider_check';
  r record; def text; inner_list text; vals text[]; pos int; newvals text[]; newdef text;
begin
  select c.oid, c.contype, c.conkey, pg_get_constraintdef(c.oid) as d into r
  from pg_constraint c where c.conrelid = 'public.user_api_keys'::regclass and c.conname = cname;
  if r.oid is null then raise exception '0078: constraint % not found', cname; end if;
  if r.contype <> 'c' then raise exception '0078: % is not a CHECK constraint', cname; end if;
  if r.conkey is distinct from array[(select attnum from pg_attribute where attrelid = 'public.user_api_keys'::regclass and attname = 'provider')]::int2[] then
    raise exception '0078: % does not target provider only', cname;
  end if;
  def := r.d;
  if def !~ '^CHECK \(\(provider = ANY \(''\{[a-z0-9_]+(,[a-z0-9_]+)*\}''::text\[\]\)\)\)$' then
    raise exception '0078: unexpected definition shape for %', cname;
  end if;
  inner_list := substring(def from '\{([^}]*)\}');
  vals := string_to_array(inner_list, ',');
  if cardinality(vals) <> (select count(distinct v) from unnest(vals) v) then raise exception '0078: duplicate values in %', cname; end if;
  if (select count(*) from unnest(vals) v where v = 'vworld_domain') <> 1 then raise exception '0078: anchor vworld_domain not found exactly once'; end if;
  pos := array_position(vals, 'vworld_domain');
  if 'xai' = any(vals) then
    -- 재실행: 이 파일이 만든 배치(기준 값 바로 뒤)일 때만 무변경 성공, 다른 자리면 중단
    if pos < cardinality(vals) and vals[pos + 1] = 'xai' then return; end if;
    raise exception '0078: xai present but not right after vworld_domain';
  end if;
  newvals := vals[1:pos] || array['xai'] || vals[pos + 1:cardinality(vals)];
  newdef := format('CHECK ((provider = ANY (%L::text[])))', '{' || array_to_string(newvals, ',') || '}');
  execute format('alter table public.user_api_keys drop constraint %I', cname);
  execute format('alter table public.user_api_keys add constraint %I %s', cname, newdef);
end $$;

-- 되돌리기(필요할 때만 수동 실행 — 아래 ROLLBACK 사이 줄의 맨 앞 「-- 」를 떼고 실행).
-- 같은 4가지 확인 + xai 키가 하나라도 저장돼 있으면 거절(회원 키 보호) + xai가 vworld_domain 바로 뒤에 한 번 있을 때만 그 값 하나를 뺀다.
-- ROLLBACK BEGIN
-- do $$
-- declare
--   cname constant text := 'user_api_keys_provider_check';
--   r record; def text; vals text[]; pos int; newvals text[]; newdef text;
-- begin
--   if exists (select 1 from public.user_api_keys where provider = 'xai') then raise exception '0078 rollback: xai keys exist; refused'; end if;
--   select c.oid, c.contype, c.conkey, pg_get_constraintdef(c.oid) as d into r
--   from pg_constraint c where c.conrelid = 'public.user_api_keys'::regclass and c.conname = cname;
--   if r.oid is null then raise exception '0078 rollback: constraint % not found', cname; end if;
--   if r.contype <> 'c' then raise exception '0078 rollback: % is not a CHECK constraint', cname; end if;
--   if r.conkey is distinct from array[(select attnum from pg_attribute where attrelid = 'public.user_api_keys'::regclass and attname = 'provider')]::int2[] then
--     raise exception '0078 rollback: % does not target provider only', cname;
--   end if;
--   def := r.d;
--   if def !~ '^CHECK \(\(provider = ANY \(''\{[a-z0-9_]+(,[a-z0-9_]+)*\}''::text\[\]\)\)\)$' then
--     raise exception '0078 rollback: unexpected definition shape for %', cname;
--   end if;
--   vals := string_to_array(substring(def from '\{([^}]*)\}'), ',');
--   if cardinality(vals) <> (select count(distinct v) from unnest(vals) v) then raise exception '0078 rollback: duplicate values in %', cname; end if;
--   if (select count(*) from unnest(vals) v where v = 'vworld_domain') <> 1 then raise exception '0078 rollback: anchor vworld_domain not found exactly once'; end if;
--   if not ('xai' = any(vals)) then return; end if;  -- 이미 되돌려짐(기준 값은 위에서 확인)
--   pos := array_position(vals, 'xai');
--   if pos < 2 or vals[pos - 1] <> 'vworld_domain' then raise exception '0078 rollback: xai not right after vworld_domain; refused'; end if;
--   newvals := vals[1:pos - 1] || vals[pos + 1:cardinality(vals)];
--   newdef := format('CHECK ((provider = ANY (%L::text[])))', '{' || array_to_string(newvals, ',') || '}');
--   execute format('alter table public.user_api_keys drop constraint %I', cname);
--   execute format('alter table public.user_api_keys add constraint %I %s', cname, newdef);
-- end $$;
-- ROLLBACK END
