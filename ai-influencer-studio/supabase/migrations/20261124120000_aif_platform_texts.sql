-- AI 인플루언서 — 플랫폼별 글(쓰레드·블로그·유튜브) 저장 표 (2026-11-24, CC-SNS-01).
-- 주인님 결정 「DB표 새로 만들어」(2026-11-24 채팅). ★ 아직 적용하지 않음 — 운영 적용은 Master 공유 DB 순번 + 주인님 확인 창.
-- 쓰임: 사진(aif_history 한 줄)마다 마지막으로 만든 글 다섯 칸을 저장해, 사진을 다시 고르면 AI를 다시 부르지 않고 글을 되살린다.
-- 보관: 사진이 지워지면 함께 지워진다(on delete cascade) — 사진 쪽 30일 정리와 retention_exempt 예외가 그대로 따라온다.
-- 권한: 회원별 완전 격리(RLS 본인 읽기만), 쓰기는 서버(서비스 키)만. 키·토큰은 두지 않는다.

create table if not exists public.aif_platform_texts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  history_id uuid not null references public.aif_history(id) on delete cascade,
  texts jsonb not null,                  -- {threads, blogTitle, blogBody, youtubeTitle, youtubeDescription}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint aif_platform_texts_history_unique unique (history_id)
);
create index if not exists aif_platform_texts_user_idx on public.aif_platform_texts (user_id, updated_at desc);
alter table public.aif_platform_texts enable row level security;
drop policy if exists aif_platform_texts_select_own on public.aif_platform_texts;
create policy aif_platform_texts_select_own on public.aif_platform_texts for select to authenticated using (auth.uid() = user_id);
revoke all on public.aif_platform_texts from anon;
revoke all on public.aif_platform_texts from authenticated;
grant select on public.aif_platform_texts to authenticated;
grant all on public.aif_platform_texts to service_role;

select to_regclass('public.aif_platform_texts') as platform_texts_table;
