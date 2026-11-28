-- AI 쇼핑몰 빌더 — 디자인 빌더 E12: 본사(AIMaster) 공개 템플릿 — 작성 → 검토 → 공개 → 철회
-- 담당: [역할: mall-design-builder] CC-B2B-FRONT-IT12-01 (프론트 DB 번호 0080~0089, 0082는 E8 예약 게시용으로 비워 둠)
-- 플랜: mall-builder/docs/PLAN_20261128_E12_HQ_TEMPLATE_PUBLISH.md §6 · §8(추천안) · §8-2 확정(같은 사람 검토 허용, 점검표 5개 필수)
-- 추가만 하는 변경: 새 표 2개(템플릿·변경 기록) + 함수 10개(공개 8 + 내부 2). 지우기·기존 함수 수정 없음(docs/mall/LESSONS_LEARNED.md 11-03).
-- 몰 자료 빼기(그림·상품·이름·연락처)는 앱(src/lib/builder/hq-templates.ts)이 하고, DB는 모양·크기·남은 몰 자료 흔적을 다시 막는다.
-- 본사 관리자 판정은 fail-closed: profiles.is_admin 칸이 없거나 거짓이면 「아무도 안 됨」(0058과 반대 — 공개는 모든 몰에 퍼지므로).
-- 테이블 직접 쓰기 정책 없음 — 모든 쓰기는 아래 함수만. 상태 바꾸기는 조건부 갱신이라 두 번 눌러도 한 번만 된다.

create table if not exists public.mall_builder_hq_templates (
  id uuid primary key default gen_random_uuid(),
  template_key text not null check (template_key ~ '^[a-z0-9-]{1,40}$'),
  version integer not null default 1 check (version >= 1),
  status text not null default 'draft' check (status in ('draft', 'review', 'published', 'withdrawn')),
  name text not null check (char_length(name) between 1 and 30),
  description text not null default '' check (char_length(description) <= 80),
  industries text[] not null check (cardinality(industries) between 1 and 3
    and industries <@ array['b2b', 'general', 'fashion', 'beauty', 'food', 'living', 'digital', 'kids']::text[]),
  moods text[] not null default '{}' check (cardinality(moods) <= 5),
  default_color text check (default_color is null or default_color ~ '^[a-z0-9-]{1,30}$'),
  color_picker boolean not null default true,
  design jsonb not null check (jsonb_typeof(design) = 'object'),
  -- 타임세일 상대 일수 { 블록 id: 1~30 } — 적용할 때 마감 시각으로 바꾼다(템플릿에는 날짜를 담지 않음)
  timesale_days jsonb not null default '{}'::jsonb check (jsonb_typeof(timesale_days) = 'object'),
  -- 내용 판 번호: 저장할 때마다 +1. 점검표는 이 번호에 묶여, 검토 뒤 내용이 바뀌면 그 점검표로는 공개할 수 없다
  revision integer not null default 1 check (revision >= 1),
  source_store_id uuid references public.mall_builder_stores (id) on delete set null,
  checklist jsonb,
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 200),
  created_by uuid references auth.users (id),
  reviewed_by uuid references auth.users (id),
  published_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  withdrawn_at timestamptz,
  unique (template_key, version)
);
-- 공개 판은 template_key마다 최대 1개
create unique index if not exists mall_builder_hq_templates_one_published
  on public.mall_builder_hq_templates (template_key) where status = 'published';

create table if not exists public.mall_builder_hq_template_log (
  id bigint generated always as identity primary key,
  template_id uuid not null references public.mall_builder_hq_templates (id) on delete cascade,
  action text not null check (action in ('save', 'submit', 'reject', 'publish', 'withdraw', 'republish', 'replaced')),
  actor uuid references auth.users (id),
  note text not null default '',
  at timestamptz not null default now()
);

-- 본사 관리자: profiles.is_admin 칸이 있고 참일 때만. 칸이 없으면 거짓(fail-closed)
create or replace function public.mall_builder_is_hq_admin()
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare v boolean := false;
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'is_admin') then
    execute 'select coalesce((select p.is_admin from public.profiles p where p.id = $1), false)' into v using auth.uid();
  end if;
  return coalesce(v, false);
end;
$$;

alter table public.mall_builder_hq_templates enable row level security;
alter table public.mall_builder_hq_template_log enable row level security;
-- 읽기: 표 직접 읽기는 본사 관리자만(원본 몰 id·작성자·점검표·기록은 관리자에게만). 몰 운영사·회원은 공개 칸만 돌려주는
-- mall_builder_hq_templates_published() 함수로만 읽는다(검수 보완 1). 쓰기 정책 없음
create policy "mall_builder_hq_templates_read" on public.mall_builder_hq_templates
  for select to authenticated using (public.mall_builder_is_hq_admin());
create policy "mall_builder_hq_template_log_read" on public.mall_builder_hq_template_log
  for select to authenticated using (public.mall_builder_is_hq_admin());

create or replace function mall_builder_private.hq_template_log(p_id uuid, p_action text, p_note text)
returns void language sql security definer set search_path = '' as $$
  insert into public.mall_builder_hq_template_log (template_id, action, actor, note) values (p_id, p_action, auth.uid(), left(coalesce(p_note, ''), 200));
$$;
revoke all on function mall_builder_private.hq_template_log(uuid, text, text) from public, anon, authenticated;

-- 승인된 중첩 구조(3차 보완): 본사 템플릿에 들어갈 수 있는 조각·칸·형식·값 목록.
-- 앱 hq-admin-rules.ts HQ_SHAPE·HQ_VALUES와 같은 JSON이다(시험이 글자 그대로 대조). 형식 이름은 jsonb_typeof 값.
-- req = 반드시 있음, opt = 있어도 됨, 그 밖의 칸은 거절. 버전 호환: home.schema_version은 지금 앱 판(1)만 받는다.
-- 앱 구조가 넓어지면(새 칸·새 블록·판 올림) 이 함수를 새 마이그레이션에서 다시 만들어 허용 범위를 넓힌다(추가만, 기존 템플릿은 그대로 통과).
-- 검수 범위: 이 표와 hq_template_structure가 지키는 것은 「형식(jsonb_typeof)과 앱에 명시된 값 계약」(허용 목록·빈 값·popup.hide_days 정수 1~30)뿐이다.
-- 글 길이·개수 상한(메뉴 8개 등)·링크 모양은 앱 read* 왕복 비교가 맡는다. 실제 Postgres 실행 판정은 아직 확인하지 않았다(정적·합성 시험만).
create or replace function mall_builder_private.hq_template_shape()
returns jsonb language sql immutable set search_path = '' as $$
  select $shape${
  "shape": {
    "theme": {"req":{"primary":"string","bg":"string","radius":"string","button":"string","image_ratio":"string","mode":"string"}},
    "header": {"req":{"band":"object","logo":"string","logo_footer":"string","logo_page":"string","menu":"array","show_categories":"boolean","search":"string"}},
    "band": {"req":{"text":"string","link":"string","bg":"string"}},
    "menu_item": {"req":{"label":"string","link":"string","children":"array"}},
    "link": {"req":{"label":"string","link":"string"}},
    "footer": {"req":{"columns":"array","note":"string"}},
    "footer_column": {"req":{"title":"string","links":"array"}},
    "popup": {"req":{"items":"array","hide_days":"number"}},
    "list": {"req":{"columns":"number","sort":"string","hide_soldout":"boolean","overrides":"array"},"opt":{"card":"object"}},
    "card": {"opt":{"hide_discount":"boolean","hide_list_price":"boolean","hide_business":"boolean","style":"string"}},
    "detail": {"req":{"show_coupons":"boolean","show_boards":"boolean","top_images":"array","bottom_images":"array"}},
    "home": {"req":{"schema_version":"number","blocks":"array"}},
    "block": {"req":{"id":"string","type":"string","visible":"boolean","settings":"object"},"opt":{"style":"object"}},
    "style": {"opt":{"pad_top":"number","pad_bottom":"number","width":"string","bg_color":"string","title_align":"string","title_color":"string","title_size":"string","title_font":"string","text_align":"string","hide_pc":"boolean","hide_mobile":"boolean"}},
    "topbar_item": {"req":{"text":"string","link":"string","bg":"string"}},
    "tab": {"req":{"label":"string","source":"string","category_id":"string","product_ids":"array"}},
    "settings_topbar": {"req":{"items":"array","rotate_sec":"number"}},
    "settings_showcase": {"req":{"title":"string","source":"string","category_id":"string","product_ids":"array","columns":"number","limit":"number"},"opt":{"card":"object","layout":"string","skin":"string"}},
    "settings_notice": {"req":{"title":"string","count":"number"},"opt":{"skin":"string"}},
    "settings_tabs": {"req":{"title":"string","tabs":"array","columns":"number","limit":"number"},"opt":{"card":"object","skin":"string"}},
    "settings_timesale": {"req":{"title":"string","subtitle":"string","ends_at":"string","source":"string","category_id":"string","product_ids":"array","columns":"number","limit":"number"},"opt":{"card":"object","skin":"string"}},
    "settings_reviews": {"req":{"title":"string","count":"number","min_rating":"number"},"opt":{"skin":"string"}},
    "settings_hero": {"req":{"eyebrow":"string","title":"string","accent":"string","text":"string","button":"object","button2":"object","feature":"boolean","source":"string","category_id":"string","product_ids":"array"}}
  },
  "values": {
    "radius": ["none","sm","md","lg","xl"],
    "button": ["3d","flat"],
    "image_ratio": ["1:1","4:5","3:4","4:3"],
    "mode": ["light","dark"],
    "search": ["box","icon","none"],
    "sort": ["default","price_asc","price_desc","name"],
    "hide_days": {"min":1,"max":30},
    "block_types": ["topbar","showcase","notice","tabs","timesale","reviews","hero"],
    "schema_version": 1
  }
}$shape$::jsonb
$$;
revoke all on function mall_builder_private.hq_template_shape() from public, anon, authenticated;

-- 객체 하나가 구조 표 한 줄에 맞는지. 맞으면 null, 아니면 사유 한 줄
create or replace function mall_builder_private.hq_shape(p_v jsonb, p_spec jsonb, p_path text)
returns text language plpgsql immutable set search_path = '' as $$
declare k text; t text; v_all jsonb;
begin
  if p_v is null or jsonb_typeof(p_v) <> 'object' then return format('구조 %s: 객체가 아님', p_path); end if;
  v_all := coalesce(p_spec -> 'req', '{}'::jsonb) || coalesce(p_spec -> 'opt', '{}'::jsonb);
  for k in select jsonb_object_keys(p_v) loop
    if not (v_all ? k) then return format('구조 %s: 허용되지 않은 칸 %s', p_path, k); end if;
  end loop;
  for k in select jsonb_object_keys(coalesce(p_spec -> 'req', '{}'::jsonb)) loop
    if not (p_v ? k) then return format('구조 %s: 빠진 칸 %s', p_path, k); end if;
  end loop;
  for k, t in select e.key, e.value #>> '{}' from jsonb_each(v_all) e loop
    if (p_v ? k) and jsonb_typeof(p_v -> k) <> t then return format('구조 %s.%s: %s가 아님', p_path, k, t); end if;
  end loop;
  return null;
end;
$$;
revoke all on function mall_builder_private.hq_shape(jsonb, jsonb, text) from public, anon, authenticated;

-- 7조각의 중첩 구조·값 검사(앱 hqShapeProblems와 같은 순서·규칙). 문제면 예외
create or replace function mall_builder_private.hq_template_structure(p_design jsonb)
returns void language plpgsql immutable set search_path = '' as $$
declare
  s jsonb := mall_builder_private.hq_template_shape();
  sh jsonb := s -> 'shape';
  va jsonb := s -> 'values';
  p text; i int; j int; x jsonb; y jsonb; v_type text;
  th jsonb := p_design -> 'theme'; h jsonb := p_design -> 'header'; f jsonb := p_design -> 'footer';
  l jsonb := p_design -> 'list'; dt jsonb := p_design -> 'detail'; hm jsonb := p_design -> 'home';
begin
  -- theme
  p := mall_builder_private.hq_shape(th, sh -> 'theme', 'theme'); if p is not null then raise exception '%', p; end if;
  if th ->> 'primary' !~ '^#[0-9a-f]{6}$' or th ->> 'bg' !~ '^#[0-9a-f]{6}$' then raise exception '값 theme 색'; end if;
  if not ((va -> 'radius') ? (th ->> 'radius')) then raise exception '값 theme.radius'; end if;
  if not ((va -> 'button') ? (th ->> 'button')) then raise exception '값 theme.button'; end if;
  if not ((va -> 'image_ratio') ? (th ->> 'image_ratio')) then raise exception '값 theme.image_ratio'; end if;
  if not ((va -> 'mode') ? (th ->> 'mode')) then raise exception '값 theme.mode'; end if;
  -- header: 로고 빈칸, 메뉴 2단
  p := mall_builder_private.hq_shape(h, sh -> 'header', 'header'); if p is not null then raise exception '%', p; end if;
  p := mall_builder_private.hq_shape(h -> 'band', sh -> 'band', 'header.band'); if p is not null then raise exception '%', p; end if;
  if h ->> 'logo' <> '' or h ->> 'logo_footer' <> '' or h ->> 'logo_page' <> '' then raise exception '값 header 로고는 빈칸'; end if;
  if not ((va -> 'search') ? (h ->> 'search')) then raise exception '값 header.search'; end if;
  for i in 0 .. jsonb_array_length(h -> 'menu') - 1 loop
    x := h -> 'menu' -> i;
    p := mall_builder_private.hq_shape(x, sh -> 'menu_item', format('header.menu[%s]', i)); if p is not null then raise exception '%', p; end if;
    for j in 0 .. jsonb_array_length(x -> 'children') - 1 loop
      p := mall_builder_private.hq_shape(x -> 'children' -> j, sh -> 'link', format('header.menu[%s].children[%s]', i, j)); if p is not null then raise exception '%', p; end if;
    end loop;
  end loop;
  -- footer: 안내 문구 빈칸, 링크 묶음
  p := mall_builder_private.hq_shape(f, sh -> 'footer', 'footer'); if p is not null then raise exception '%', p; end if;
  if f ->> 'note' <> '' then raise exception '값 footer.note는 빈칸'; end if;
  for i in 0 .. jsonb_array_length(f -> 'columns') - 1 loop
    x := f -> 'columns' -> i;
    p := mall_builder_private.hq_shape(x, sh -> 'footer_column', format('footer.columns[%s]', i)); if p is not null then raise exception '%', p; end if;
    for j in 0 .. jsonb_array_length(x -> 'links') - 1 loop
      p := mall_builder_private.hq_shape(x -> 'links' -> j, sh -> 'link', format('footer.columns[%s].links[%s]', i, j)); if p is not null then raise exception '%', p; end if;
    end loop;
  end loop;
  -- popup·list·detail: 몰 그림·카테고리별 설정 없음
  p := mall_builder_private.hq_shape(p_design -> 'popup', sh -> 'popup', 'popup'); if p is not null then raise exception '%', p; end if;
  if jsonb_array_length(p_design -> 'popup' -> 'items') <> 0 then raise exception '값 popup.items는 빈 배열'; end if;
  -- 팝업 「n일 보지 않기」: 앱 readPopup과 같은 정수 1~30(형식 number는 위 hq_shape가 확인). numeric 비교라 1.0도 정수(JS Number.isInteger와 같음)
  x := p_design -> 'popup' -> 'hide_days';
  if (x)::numeric <> trunc((x)::numeric) or (x)::numeric < (va -> 'hide_days' ->> 'min')::numeric or (x)::numeric > (va -> 'hide_days' ->> 'max')::numeric then
    raise exception '값 popup.hide_days(1~30 정수)';
  end if;
  p := mall_builder_private.hq_shape(l, sh -> 'list', 'list'); if p is not null then raise exception '%', p; end if;
  if not ((va -> 'sort') ? (l ->> 'sort')) then raise exception '값 list.sort'; end if;
  if jsonb_array_length(l -> 'overrides') <> 0 then raise exception '값 list.overrides는 빈 배열'; end if;
  if l ? 'card' then
    p := mall_builder_private.hq_shape(l -> 'card', sh -> 'card', 'list.card'); if p is not null then raise exception '%', p; end if;
  end if;
  p := mall_builder_private.hq_shape(dt, sh -> 'detail', 'detail'); if p is not null then raise exception '%', p; end if;
  if jsonb_array_length(dt -> 'top_images') <> 0 or jsonb_array_length(dt -> 'bottom_images') <> 0 then raise exception '값 detail 그림은 빈 배열'; end if;
  -- home: 판 번호, 블록 종류별 settings
  p := mall_builder_private.hq_shape(hm, sh -> 'home', 'home'); if p is not null then raise exception '%', p; end if;
  if (hm -> 'schema_version') is distinct from (va -> 'schema_version') then raise exception '값 home.schema_version'; end if;
  for i in 0 .. jsonb_array_length(hm -> 'blocks') - 1 loop
    x := hm -> 'blocks' -> i;
    p := mall_builder_private.hq_shape(x, sh -> 'block', format('home.blocks[%s]', i)); if p is not null then raise exception '%', p; end if;
    v_type := x ->> 'type';
    if not ((va -> 'block_types') ? v_type) then raise exception '값 home.blocks[%].type', i; end if;
    if x ? 'style' then
      p := mall_builder_private.hq_shape(x -> 'style', sh -> 'style', format('home.blocks[%s].style', i)); if p is not null then raise exception '%', p; end if;
    end if;
    y := x -> 'settings';
    p := mall_builder_private.hq_shape(y, sh -> ('settings_' || v_type), format('home.blocks[%s].settings', i)); if p is not null then raise exception '%', p; end if;
    if y ? 'card' then
      p := mall_builder_private.hq_shape(y -> 'card', sh -> 'card', format('home.blocks[%s].settings.card', i)); if p is not null then raise exception '%', p; end if;
    end if;
    if v_type = 'topbar' then
      for j in 0 .. jsonb_array_length(y -> 'items') - 1 loop
        p := mall_builder_private.hq_shape(y -> 'items' -> j, sh -> 'topbar_item', format('home.blocks[%s].settings.items[%s]', i, j)); if p is not null then raise exception '%', p; end if;
      end loop;
    end if;
    if v_type = 'tabs' then
      for j in 0 .. jsonb_array_length(y -> 'tabs') - 1 loop
        p := mall_builder_private.hq_shape(y -> 'tabs' -> j, sh -> 'tab', format('home.blocks[%s].settings.tabs[%s]', i, j)); if p is not null then raise exception '%', p; end if;
        if (y -> 'tabs' -> j ->> 'source') is distinct from 'new' or (y -> 'tabs' -> j ->> 'category_id') is distinct from ''
           or jsonb_array_length(y -> 'tabs' -> j -> 'product_ids') <> 0 then
          raise exception '값 home.blocks[%].settings.tabs[%]: 상품 출처는 신상품만', i, j;
        end if;
      end loop;
    end if;
    if v_type in ('showcase', 'timesale', 'hero') then
      if (y ->> 'source') is distinct from 'new' or (y ->> 'category_id') is distinct from '' or jsonb_array_length(y -> 'product_ids') <> 0 then
        raise exception '값 home.blocks[%].settings: 상품 출처는 신상품만', i;
      end if;
    end if;
    if v_type = 'hero' then
      p := mall_builder_private.hq_shape(y -> 'button', sh -> 'link', format('home.blocks[%s].settings.button', i)); if p is not null then raise exception '%', p; end if;
      p := mall_builder_private.hq_shape(y -> 'button2', sh -> 'link', format('home.blocks[%s].settings.button2', i)); if p is not null then raise exception '%', p; end if;
    end if;
  end loop;
end;
$$;
revoke all on function mall_builder_private.hq_template_structure(jsonb) from public, anon, authenticated;

-- 모양·크기·남은 몰 자료 흔적 검사(앱 검사를 믿지 않고 한 번 더). 문제면 예외
create or replace function mall_builder_private.hq_template_check(p_meta jsonb, p_design jsonb, p_timesale_days jsonb)
returns void language plpgsql immutable set search_path = '' as $$
declare k text; v_txt text; b jsonb; v_ids text[] := '{}'; d record;
begin
  if p_meta is null or jsonb_typeof(p_meta) <> 'object' then raise exception '템플릿 정보가 올바르지 않습니다.'; end if;
  if p_design is null or jsonb_typeof(p_design) <> 'object' then raise exception '디자인 모양이 올바르지 않습니다.'; end if;
  foreach k in array array['theme', 'header', 'footer', 'popup', 'list', 'detail', 'home'] loop
    if jsonb_typeof(p_design -> k) is distinct from 'object' then raise exception '디자인 조각이 빠졌습니다: %', k; end if;
    if octet_length((p_design -> k)::text) > 20000 then raise exception '디자인 조각이 너무 큽니다: %', k; end if;
  end loop;
  if (select count(*) from jsonb_object_keys(p_design)) <> 7 then raise exception '모르는 디자인 조각이 있습니다.'; end if;
  if jsonb_typeof(p_design -> 'home' -> 'blocks') is distinct from 'array' then raise exception '첫 화면 블록 모양이 올바르지 않습니다.'; end if;
  if (p_design -> 'footer') ? 'show_bank' then raise exception '계좌 표시 설정은 템플릿에 담을 수 없습니다.'; end if;
  v_txt := p_design::text;
  if v_txt ~* '(supabase\.co/storage|data:image|/storage/v1/object)' then raise exception '몰 그림 주소가 남아 있습니다.'; end if;
  if v_txt ~ '"(product_ids|category_id)"\s*:\s*("[^"]|\[\s*")' then raise exception '몰 상품·카테고리 선택이 남아 있습니다.'; end if;
  if v_txt ~ '"type"\s*:\s*"html"' then raise exception 'html 블록은 템플릿에 담을 수 없습니다.'; end if;
  -- 블록 구조(검수 보완 3): 블록마다 객체, 허용 칸만(id·type·visible·settings·style), 뺄 블록 0, 타임세일 마감은 빈칸
  for b in select x from jsonb_array_elements(p_design -> 'home' -> 'blocks') x loop
    if jsonb_typeof(b) <> 'object' or jsonb_typeof(b -> 'id') is distinct from 'string' or jsonb_typeof(b -> 'type') is distinct from 'string'
       or jsonb_typeof(b -> 'settings') is distinct from 'object' then
      raise exception '첫 화면 블록 모양이 올바르지 않습니다.';
    end if;
    if exists (select 1 from jsonb_object_keys(b) bk where bk not in ('id', 'type', 'visible', 'settings', 'style')) then
      raise exception '첫 화면 블록에 허용되지 않은 칸이 있습니다.';
    end if;
    if b ->> 'type' in ('slider', 'banner', 'gallery', 'html', 'video', 'category_icons') then raise exception '템플릿에 담을 수 없는 블록입니다: %', b ->> 'type'; end if;
    if b ->> 'type' = 'timesale' then
      if (b -> 'settings' ->> 'ends_at') is distinct from '' then raise exception '타임세일 마감 날짜는 템플릿에 담을 수 없습니다(일수로).'; end if;
      v_ids := v_ids || (b ->> 'id');
    end if;
  end loop;
  -- 승인된 중첩 구조·값(3차 보완) — 표는 hq_template_shape()
  perform mall_builder_private.hq_template_structure(p_design);
  -- 타임세일 상대 일수(검수 보완 5): 타임세일 블록 id만, 1~30 정수만
  if p_timesale_days is null or jsonb_typeof(p_timesale_days) <> 'object' then raise exception '타임세일 일수 모양이 올바르지 않습니다.'; end if;
  for d in select key, value from jsonb_each(p_timesale_days) loop
    if not (d.key = any (v_ids)) then raise exception '없는 타임세일 블록의 일수가 있습니다.'; end if;
    if jsonb_typeof(d.value) <> 'number' or (d.value)::text !~ '^[0-9]+$' or (d.value)::text::integer not between 1 and 30 then
      raise exception '타임세일 일수는 1~30일입니다.';
    end if;
  end loop;
end;
$$;
revoke all on function mall_builder_private.hq_template_check(jsonb, jsonb, jsonb) from public, anon, authenticated;

-- 작성 판 저장. p_id가 없으면 새 판(같은 key의 마지막 판 + 1), 있으면 작성 판만 고친다(점검표 지움, revision + 1)
-- p_meta: { name, description, industries[], moods[], default_color|null, color_picker }
-- 원본 몰 권한은 새로 받은 값뿐 아니라 이미 저장된 원본에도 다시 확인한다(검수 보완 3 — 직원에서 빠지면 그 원본으로 못 고침)
create or replace function public.mall_builder_hq_template_save(p_id uuid, p_template_key text, p_meta jsonb, p_design jsonb, p_source_store_id uuid default null, p_timesale_days jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_ver integer;
  v_ind text[];
  v_moods text[];
  v_color text;
  v_src uuid := p_source_store_id;
  v_status text;
begin
  if not public.mall_builder_is_hq_admin() then raise exception '본사 관리자만 할 수 있습니다.' using errcode = '42501'; end if;
  perform mall_builder_private.hq_template_check(p_meta, p_design, coalesce(p_timesale_days, '{}'::jsonb));
  if p_id is not null then
    select t.status, coalesce(p_source_store_id, t.source_store_id) into v_status, v_src from public.mall_builder_hq_templates t where t.id = p_id;
    if v_status is distinct from 'draft' then raise exception '작성 중인 판만 고칠 수 있습니다.'; end if;
  end if;
  if v_src is not null and not public.mall_builder_is_store_staff(v_src) then
    raise exception '내가 운영하는 몰만 원본으로 쓸 수 있습니다.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_meta -> 'industries') is distinct from 'array' then raise exception '업종을 골라 주세요.'; end if;
  select coalesce(array_agg(x), '{}') into v_ind from jsonb_array_elements_text(p_meta -> 'industries') x;
  select coalesce(array_agg(x), '{}') into v_moods from jsonb_array_elements_text(case when jsonb_typeof(p_meta -> 'moods') = 'array' then p_meta -> 'moods' else '[]'::jsonb end) x;
  v_color := nullif(p_meta ->> 'default_color', '');
  if p_meta ? 'color_picker' and jsonb_typeof(p_meta -> 'color_picker') <> 'boolean' then raise exception '색 고르기 값이 올바르지 않습니다.'; end if;

  if p_id is null then
    if p_template_key is null or p_template_key !~ '^[a-z0-9-]{1,40}$' then raise exception '템플릿 key는 영문 소문자·숫자·-로 1~40자입니다.'; end if;
    perform pg_advisory_xact_lock(hashtext('mall_builder_hq_template:' || p_template_key));
    select coalesce(max(t.version), 0) + 1 into v_ver from public.mall_builder_hq_templates t where t.template_key = p_template_key;
    insert into public.mall_builder_hq_templates (template_key, version, status, name, description, industries, moods, default_color, color_picker, design, timesale_days, source_store_id, created_by)
    values (p_template_key, v_ver, 'draft', trim(p_meta ->> 'name'), coalesce(trim(p_meta ->> 'description'), ''), v_ind, v_moods, v_color,
            coalesce((p_meta ->> 'color_picker')::boolean, true), p_design, coalesce(p_timesale_days, '{}'::jsonb), v_src, auth.uid())
    returning id into v_id;
  else
    update public.mall_builder_hq_templates t set
      name = trim(p_meta ->> 'name'), description = coalesce(trim(p_meta ->> 'description'), ''), industries = v_ind, moods = v_moods,
      default_color = v_color, color_picker = coalesce((p_meta ->> 'color_picker')::boolean, true), design = p_design,
      timesale_days = coalesce(p_timesale_days, '{}'::jsonb), source_store_id = v_src,
      checklist = null, revision = t.revision + 1, updated_at = now()
    where t.id = p_id and t.status = 'draft'
    returning t.id into v_id;
    if v_id is null then raise exception '작성 중인 판만 고칠 수 있습니다.'; end if;
  end if;
  perform mall_builder_private.hq_template_log(v_id, 'save', '');
  return v_id;
end;
$$;

-- 작성 → 검토
create or replace function public.mall_builder_hq_template_submit(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.mall_builder_is_hq_admin() then raise exception '본사 관리자만 할 수 있습니다.' using errcode = '42501'; end if;
  update public.mall_builder_hq_templates set status = 'review', reject_reason = null, updated_at = now() where id = p_id and status = 'draft';
  if not found then raise exception '작성 중인 판만 검토를 요청할 수 있습니다.'; end if;
  perform mall_builder_private.hq_template_log(p_id, 'submit', '');
end;
$$;

-- 검토 → 작성(사유 필수)
create or replace function public.mall_builder_hq_template_reject(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_reason text := trim(coalesce(p_reason, ''));
begin
  if not public.mall_builder_is_hq_admin() then raise exception '본사 관리자만 할 수 있습니다.' using errcode = '42501'; end if;
  if char_length(v_reason) not between 1 and 200 then raise exception '반려 사유를 1~200자로 적어 주세요.'; end if;
  update public.mall_builder_hq_templates set status = 'draft', reject_reason = v_reason, checklist = null, updated_at = now() where id = p_id and status = 'review';
  if not found then raise exception '검토 중인 판만 반려할 수 있습니다.'; end if;
  perform mall_builder_private.hq_template_log(p_id, 'reject', v_reason);
end;
$$;

-- 검토 → 공개. 점검표 5개가 모두 true이고, 점검한 내용 판 번호(p_revision)가 지금과 같아야 한다(§8-2, 검수 보완 4)
-- 같은 key의 이전 공개 판은 같은 트랜잭션에서 철회. 점검표에는 revision을 같이 남긴다
create or replace function public.mall_builder_hq_template_publish(p_id uuid, p_checklist jsonb, p_revision integer)
returns void language plpgsql security definer set search_path = '' as $$
declare v_key text; v_rev integer; v_old uuid; k text;
begin
  if not public.mall_builder_is_hq_admin() then raise exception '본사 관리자만 할 수 있습니다.' using errcode = '42501'; end if;
  if p_checklist is null or jsonb_typeof(p_checklist) <> 'object' then raise exception '공개 전 점검표를 모두 체크해 주세요.'; end if;
  foreach k in array array['m375', 'd1280', 'identity', 'claims', 'contrast'] loop
    if (p_checklist -> k) is distinct from 'true'::jsonb then raise exception '공개 전 점검표를 모두 체크해 주세요.'; end if;
  end loop;
  select t.template_key, t.revision into v_key, v_rev from public.mall_builder_hq_templates t where t.id = p_id and t.status = 'review';
  if v_key is null then raise exception '검토 중인 판만 공개할 수 있습니다.'; end if;
  if p_revision is null or p_revision <> v_rev then raise exception '점검한 뒤 내용이 바뀌었습니다. 새로 고침하고 다시 점검해 주세요.'; end if;
  perform pg_advisory_xact_lock(hashtext('mall_builder_hq_template:' || v_key));
  update public.mall_builder_hq_templates set status = 'withdrawn', withdrawn_at = now(), updated_at = now()
  where template_key = v_key and status = 'published' and id <> p_id returning id into v_old;
  if v_old is not null then perform mall_builder_private.hq_template_log(v_old, 'replaced', p_id::text); end if;
  update public.mall_builder_hq_templates set status = 'published',
    checklist = jsonb_build_object('m375', true, 'd1280', true, 'identity', true, 'claims', true, 'contrast', true, 'revision', p_revision),
    reviewed_by = auth.uid(), published_by = auth.uid(), published_at = now(), withdrawn_at = null, updated_at = now()
  where id = p_id and status = 'review' and revision = p_revision;
  if not found then raise exception '검토 중인 판만 공개할 수 있습니다.'; end if;
  perform mall_builder_private.hq_template_log(p_id, 'publish', 'revision ' || p_revision);
end;
$$;

-- 공개 → 철회(갤러리에서 바로 사라짐. 이미 적용한 몰은 사본이라 영향 없음)
create or replace function public.mall_builder_hq_template_withdraw(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.mall_builder_is_hq_admin() then raise exception '본사 관리자만 할 수 있습니다.' using errcode = '42501'; end if;
  update public.mall_builder_hq_templates set status = 'withdrawn', withdrawn_at = now(), updated_at = now() where id = p_id and status = 'published';
  if not found then raise exception '공개 중인 판만 철회할 수 있습니다.'; end if;
  perform mall_builder_private.hq_template_log(p_id, 'withdraw', '');
end;
$$;

-- 철회 → 다시 공개. 같은 key에 다른 공개 판이 없고, 남은 점검표가 지금 내용 판(revision)을 점검한 것일 때만
create or replace function public.mall_builder_hq_template_republish(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_key text;
begin
  if not public.mall_builder_is_hq_admin() then raise exception '본사 관리자만 할 수 있습니다.' using errcode = '42501'; end if;
  select t.template_key into v_key from public.mall_builder_hq_templates t
  where t.id = p_id and t.status = 'withdrawn' and t.checklist is not null and (t.checklist -> 'revision') = to_jsonb(t.revision);
  if v_key is null then raise exception '철회된(지금 내용을 점검한) 판만 다시 공개할 수 있습니다.'; end if;
  perform pg_advisory_xact_lock(hashtext('mall_builder_hq_template:' || v_key));
  if exists (select 1 from public.mall_builder_hq_templates t where t.template_key = v_key and t.status = 'published') then
    raise exception '같은 템플릿의 다른 판이 이미 공개 중입니다. 먼저 철회해 주세요.';
  end if;
  update public.mall_builder_hq_templates set status = 'published', published_by = auth.uid(), published_at = now(), withdrawn_at = null, updated_at = now()
  where id = p_id and status = 'withdrawn';
  if not found then raise exception '철회된 판만 다시 공개할 수 있습니다.'; end if;
  perform mall_builder_private.hq_template_log(p_id, 'republish', '');
end;
$$;

-- 갤러리용(로그인한 사람): 공개 판만, 갤러리가 읽는 칸 이름으로(src/lib/builder/hq-gallery.ts readHqGalleryRows)
-- 돌려주는 칸은 이 목록뿐이다 — 원본 몰 id·작성/검토/공개한 사람·점검표·반려 사유·기록은 내보내지 않는다(검수 보완 1)
create or replace function public.mall_builder_hq_templates_published()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is null then '[]'::jsonb else coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'key', t.template_key, 'version', t.version, 'status', t.status, 'name', t.name, 'description', t.description,
    'industries', to_jsonb(t.industries), 'moods', to_jsonb(t.moods), 'default_color', t.default_color, 'colorPicker', t.color_picker,
    'design', t.design, 'timesaleDays', t.timesale_days, 'published_at', t.published_at
  ) order by t.published_at desc), '[]'::jsonb) end
  from public.mall_builder_hq_templates t
  where t.status = 'published';
$$;

revoke all on function public.mall_builder_is_hq_admin() from public, anon;
revoke all on function public.mall_builder_hq_template_save(uuid, text, jsonb, jsonb, uuid, jsonb) from public, anon;
revoke all on function public.mall_builder_hq_template_submit(uuid) from public, anon;
revoke all on function public.mall_builder_hq_template_reject(uuid, text) from public, anon;
revoke all on function public.mall_builder_hq_template_publish(uuid, jsonb, integer) from public, anon;
revoke all on function public.mall_builder_hq_template_withdraw(uuid) from public, anon;
revoke all on function public.mall_builder_hq_template_republish(uuid) from public, anon;
revoke all on function public.mall_builder_hq_templates_published() from public, anon;
grant execute on function public.mall_builder_is_hq_admin() to authenticated;
grant execute on function public.mall_builder_hq_template_save(uuid, text, jsonb, jsonb, uuid, jsonb) to authenticated;
grant execute on function public.mall_builder_hq_template_submit(uuid) to authenticated;
grant execute on function public.mall_builder_hq_template_reject(uuid, text) to authenticated;
grant execute on function public.mall_builder_hq_template_publish(uuid, jsonb, integer) to authenticated;
grant execute on function public.mall_builder_hq_template_withdraw(uuid) to authenticated;
grant execute on function public.mall_builder_hq_template_republish(uuid) to authenticated;
grant execute on function public.mall_builder_hq_templates_published() to authenticated;
