-- =====================================================================
-- AI Audio분석 자동화 — 새 Supabase 프로젝트용 전체 스키마 (배포 키트)
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
-- ⚠ 반드시 「빈 새 프로젝트」에서 실행합니다. 다른 프로그램이 쓰던 기존 프로젝트에는 실행하지 마세요.
-- 데이터는 한 줄도 들어 있지 않고 구조(표·제약·보안 정책)만 만듭니다.
-- 음원 파일은 저장하지 않습니다(분석이 끝나면 Gemini 쪽 임시 파일도 지움). 저장하는 것은 회원 본인 Gemini 키뿐입니다.
-- =====================================================================

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 회원 본인 Gemini API 키. 본인 것만 읽고 쓸 수 있습니다. 맨 마지막에 만드는 표 — 패키지 설치마법사가 이 표로 실행 성공을 확인합니다.
create table if not exists public.user_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  api_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_api_keys_user_provider_unique unique (user_id, provider),
  constraint user_api_keys_provider_check check (provider = any (array['gemini']))
);

drop trigger if exists user_api_keys_set_updated_at on public.user_api_keys;
create trigger user_api_keys_set_updated_at before update on public.user_api_keys for each row execute function public.set_updated_at();

alter table public.user_api_keys enable row level security;
drop policy if exists user_api_keys_own on public.user_api_keys;
create policy user_api_keys_own on public.user_api_keys for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.user_api_keys to authenticated;
