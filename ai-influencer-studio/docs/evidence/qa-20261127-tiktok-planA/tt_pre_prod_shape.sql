-- 운영(2026-11-27 읽기) user_api_keys 모양 + 후보가 전제하는 역할 (시험 전용, 합성값)
begin;
create role aif_tt_envelope_lab_owner nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
create role aif_tt_envelope_lab_connector nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
create function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create table public.user_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  api_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_api_keys_user_provider_unique unique (user_id, provider),
  constraint user_api_keys_provider_check check (provider = any ('{openai,anthropic,gemini,perplexity}'::text[]))
);
alter table public.user_api_keys enable row level security;
create policy user_api_keys_select_own on public.user_api_keys for select using (auth.uid() = user_id);
create policy user_api_keys_insert_own on public.user_api_keys for insert with check (auth.uid() = user_id);
create policy user_api_keys_update_own on public.user_api_keys for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy user_api_keys_delete_own on public.user_api_keys for delete using (auth.uid() = user_id);
create trigger user_api_keys_set_updated_at before update on public.user_api_keys for each row execute function public.set_updated_at();
commit;
