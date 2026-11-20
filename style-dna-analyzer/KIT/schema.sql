-- =====================================================================
-- 이미지 스타일 분석기 — 새 Supabase 프로젝트용 전체 스키마 (배포 키트)
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
-- ⚠ 반드시 「빈 새 프로젝트」에서 실행합니다. 다른 프로그램이 쓰던 기존 프로젝트에는 실행하지 마세요(같은 이름의 표가 있으면 오류·충돌).
-- 데이터는 한 줄도 들어 있지 않고 구조(표·제약·인덱스·보안 정책·이미지 저장소)만 만듭니다.
-- =====================================================================

-- 공통: updated_at 자동 갱신
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 회원 본인 AI 키(OpenAI·Gemini·Claude). 본인 것만 읽고 쓸 수 있습니다.
create table if not exists public.user_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  api_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_api_keys_user_provider_unique unique (user_id, provider),
  constraint user_api_keys_provider_check check (provider = any (array['openai','gemini','anthropic']))
);

-- 회원 기본 정보(30일 자동 정리에서 제외할 회원 표시용). 가입하면 자동으로 한 줄 생깁니다.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  retention_exempt boolean not null default false,
  created_at timestamptz not null default now()
);
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
alter table public.profiles enable row level security;
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using (auth.uid() = id);
grant select on public.profiles to authenticated;

-- 원본 이미지 저장소(비공개 — 서버가 서명 주소로만 보여 줍니다, 1장 최대 5MB, 이미지 형식만)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('style-dna-images', 'style-dna-images', false, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- 분석 보관함. 맨 마지막에 만드는 표 — 패키지 설치마법사가 이 표로 실행 성공을 확인합니다.
create table if not exists public.sda_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '새 분석',
  mode text not null default 'replicate' check (mode in ('replicate', 'mutate')),
  guidance text not null default '',
  engine jsonb not null,
  image_path text not null,
  aspect_ratio text not null default '1:1',
  palette jsonb not null default '[]'::jsonb,
  result jsonb not null,
  history jsonb not null default '[]'::jsonb,
  check_spots jsonb not null default '[]'::jsonb,
  check_trend jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.sda_analyses add column if not exists check_spots jsonb not null default '[]'::jsonb;
alter table public.sda_analyses add column if not exists check_trend jsonb not null default '[]'::jsonb;
create index if not exists sda_analyses_user_created_idx on public.sda_analyses (user_id, created_at desc);

-- updated_at 자동 갱신 연결
do $$
declare t text;
begin
  foreach t in array array['user_api_keys','sda_analyses'] loop
    execute format('drop trigger if exists %I_set_updated_at on public.%I', t, t);
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- 보안 정책: 모든 표는 「본인 데이터만」 읽고 쓴다
do $$
declare t text;
begin
  foreach t in array array['user_api_keys','sda_analyses'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I_own on public.%I', t, t);
    execute format('create policy %I_own on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
