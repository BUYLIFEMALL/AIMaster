-- 업무 자동화 패턴 사전(class-workflows) — 강의·컨설팅 문의 접수함
-- 회원 본인 소유로 저장(소유자 RLS). 관리자만 전체 조회. requestId 중복 접수 방지.
create table if not exists public.workflow_inquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  request_id text,
  receipt text not null,
  type text not null check (type in ('consulting', 'lecture')),
  contact_name text not null,
  contact_method text not null check (contact_method in ('email', 'tel')),
  contact_value text not null,
  message text not null default '',
  case_ids text[] not null default '{}',
  detail jsonb not null default '{}'::jsonb,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

-- 같은 회원이 같은 requestId 로 두 번 저장되지 않게.
create unique index if not exists workflow_inquiries_user_request
  on public.workflow_inquiries (user_id, request_id)
  where request_id is not null;

create index if not exists workflow_inquiries_created on public.workflow_inquiries (created_at desc);

alter table public.workflow_inquiries enable row level security;

-- 회원 본인 소유 행만 읽기(쓰기는 서버의 service role 로만 — 정책 없음 = anon/authenticated 직접 insert 불가).
drop policy if exists workflow_inquiries_owner_select on public.workflow_inquiries;
create policy workflow_inquiries_owner_select on public.workflow_inquiries
  for select to authenticated using (auth.uid() = user_id);
