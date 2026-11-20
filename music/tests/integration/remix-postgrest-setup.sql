-- 리믹스 저장 잠금·저장 로컬 격리 검증용 DB 구성(2026-11-20 Master msg_358de7c6a66b). 로컬 Docker 전용 — 운영·Lab에 실행 금지.
-- 표는 운영 마이그레이션 music/supabase/migrations/0010_track_remix.sql·0011_remix_auto_extend.sql·0019_remix_modes.sql에서
-- 이 검증에 필요한 칸만 복제했고, public은 후보 SQL(docs/migration-candidates/20261120_remix_variant_lyrics.sql) 적용 상태, legacy는 미적용 상태.

create role anon nologin;
create role service_role nologin bypassrls;
create role readonly_role nologin;          -- 갱신 권한 없음 → 42501 재현용
create role authenticator login password 'local-only-authenticator' noinherit;
grant anon, service_role, readonly_role to authenticator;

create schema legacy;

do $$
declare s text;
begin
  foreach s in array array['public', 'legacy'] loop
    execute format($f$
      create table %1$I.music_track_remixes (
        id uuid primary key,
        user_id uuid not null,
        task_id text,
        mode text not null default 'cover' check (mode in ('cover','add_vocals','add_instrumental','mashup')),
        lyrics text,
        instrumental boolean not null default false,
        status text not null default 'generating' check (status in ('generating','completed','failed')),
        error_message text,
        extend_hop_count int not null default 0,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create table %1$I.music_track_remix_variants (
        id uuid primary key default gen_random_uuid(),
        remix_id uuid not null references %1$I.music_track_remixes(id) on delete cascade,
        user_id uuid not null,
        suno_audio_id text,
        audio_url text not null,
        image_url text,
        duration_seconds int,
        created_at timestamptz not null default now()
      );
      alter table %1$I.music_track_remixes enable row level security;
      alter table %1$I.music_track_remix_variants enable row level security;
      grant usage on schema %1$I to anon, service_role, readonly_role;
      grant all on all tables in schema %1$I to service_role;
      grant select on all tables in schema %1$I to readonly_role;
      create policy ro_select on %1$I.music_track_remixes for select to readonly_role using (true);
    $f$, s);
  end loop;
end $$;

-- public만 후보 SQL 적용(새 3칸)
alter table public.music_track_remix_variants
  add column if not exists suno_task_id text,
  add column if not exists lyrics text,
  add column if not exists lyrics_status text not null default 'unknown';
alter table public.music_track_remix_variants
  add constraint music_track_remix_variants_lyrics_status_check
  check (lyrics_status in ('provided', 'provided_unverified', 'empty', 'not_applicable', 'unknown'));

-- 중복 행 방지 확인용(같은 리믹스·같은 오디오 번호) — 23505 재현
create unique index remix_variant_audio_uniq on public.music_track_remix_variants (remix_id, suno_audio_id);

notify pgrst, 'reload schema';
