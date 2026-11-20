-- =====================================================================
-- 쇼츠 떡상 분석·대본 자동화 — 새 Supabase 프로젝트용 전체 스키마 (배포 키트)
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
-- ⚠ 반드시 「빈 새 프로젝트」에서 실행합니다. 다른 프로그램이 쓰던 기존 프로젝트에는 실행하지 마세요.
-- 데이터는 한 줄도 들어 있지 않고 구조(표·제약·인덱스·보안 정책)만 만듭니다.
-- =====================================================================

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 회원 본인 키(YouTube Data API·Gemini·OpenAI·Claude). 본인 것만 읽고 쓸 수 있습니다.
create table if not exists public.user_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  api_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_api_keys_user_provider_unique unique (user_id, provider),
  constraint user_api_keys_provider_check check (provider = any (array['youtube_api_key','gemini','openai','anthropic']))
);
drop trigger if exists user_api_keys_set_updated_at on public.user_api_keys;
create trigger user_api_keys_set_updated_at before update on public.user_api_keys for each row execute function public.set_updated_at();

-- 프롬프트 보관함(회원이 직접 지울 때까지 보관)
create table if not exists public.svs_saved_prompts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '제목 없는 프롬프트',
  idea_title text not null default '',
  hook text not null default '',
  keyword text not null default '',
  bgm_prompt jsonb,
  prompts jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_svs_saved_prompts_user_created on public.svs_saved_prompts (user_id, created_at desc);

-- 작업 프로젝트(검색·분석·대본). 만든 지 30일이 지난 프로젝트는 목록을 열 때 자동으로 지워집니다(YouTube 데이터 보관 정책).
-- 맨 마지막에 만드는 표 — 패키지 설치마법사가 이 표로 실행 성공을 확인합니다.
create table if not exists public.svs_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '제목 없는 프로젝트',
  keyword text not null default '',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_svs_projects_user_updated on public.svs_projects (user_id, updated_at desc);

-- 보안 정책: 모든 표는 「본인 데이터만」 읽고 쓴다
do $$
declare t text;
begin
  foreach t in array array['user_api_keys','svs_saved_prompts','svs_projects'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I_own on public.%I', t, t);
    execute format('create policy %I_own on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
