-- 【후보 — 운영 미적용】 2026-12-02 INSTA 통합 로그인 연결 흐름 서버 저장 표(Master 보완 r3).
-- 대상: 운영 AIMaster DB(ref esgxyikcnnvmlhygjkth) · 적용은 Master 순번·주인님 승인 뒤. 20261202100000(구성 ID 허용)과 같은 순번에 함께.
-- 용도: OAuth state(일회용) 원자적 소비 + 확정 전 Meta 토큰 대기(10분). 브라우저에는 무작위 참조값만, 이 표에는 해시·봉인문만.
--   · key_hash  = sha256(state 또는 참조값) — 원래 값은 저장하지 않음
--   · payload_sealed = AES-256-GCM 봉인문(서버 비밀값에서 HKDF 파생 키) — 토큰 평문 없음
--   · 소비 = DELETE … RETURNING 한 문장 → 같은 값으로 동시에 와도 한 번만 성공
-- 접근: RLS 켬 + 정책 없음 → anon·authenticated 차단, 서버 키(service role)로만. 회원 삭제 시 함께 삭제.
-- 수명: 행마다 10분(최대 15분 제약). 정리 경로 두 가지(코드): ① 같은 회원이 새로 시작할 때 그 회원의 지난 행 삭제
--   ② 운영자 예약 호출 /api/posts/dispatch-scheduled(5분마다, 기존 Vercel cron)가 만료 행 전체 삭제 → 재접속 안 한 회원 행도 정리.
-- 이미 있으면 중단(덮어쓰지 않음).

begin;

do $$
begin
  if to_regclass('public.insta_unified_connect_flows') is not null then
    raise exception 'insta_unified_connect_flows 표가 이미 있습니다 — 중단';
  end if;
end $$;

create table public.insta_unified_connect_flows (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('state', 'pending')),
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  payload_sealed text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint insta_unified_connect_flows_key unique (kind, key_hash),
  constraint insta_unified_connect_flows_payload check ((kind = 'state' and payload_sealed is null) or (kind = 'pending' and payload_sealed is not null)),
  constraint insta_unified_connect_flows_ttl check (expires_at <= created_at + interval '15 minutes')
);

create index insta_unified_connect_flows_user_expires on public.insta_unified_connect_flows (user_id, expires_at);

alter table public.insta_unified_connect_flows enable row level security;
-- 정책을 만들지 않는다(서버 키 전용). 최소 권한 명시(Master 보완 r4):
--   public·anon·authenticated = 전부 회수, service_role = 코드가 쓰는 select·insert·delete만(update·truncate·references·trigger 없음).
revoke all on table public.insta_unified_connect_flows from public, anon, authenticated, service_role;
grant select, insert, delete on table public.insta_unified_connect_flows to service_role;

comment on table public.insta_unified_connect_flows is 'INSTA 통합 로그인 OAuth state·확정 대기(10분, 해시·봉인문만, 서버 키 전용) — 2026-12-02';

commit;

-- 확인: select relrowsecurity from pg_class where relname='insta_unified_connect_flows';  -- true
--       select count(*) from pg_policies where tablename='insta_unified_connect_flows';    -- 0

-- ────────────────────────────────────────────────
-- [원복 SQL — 배포 runbook 파일과 글자 그대로 같음. 각 줄 앞 「-- 」만 벗기면 실행형]
-- runbook: rollback-2-insta_unified_connect_flows.sql
-- -- 원복 2: insta_unified_connect_flows 삭제 (적용 역순 2 → 1 중 먼저). 운영 AIMaster ref esgxyikcnnvmlhygjkth.
-- -- 표 전체 잠금(ACCESS EXCLUSIVE)을 먼저 잡아 「유효 행 확인 ~ DROP」 사이에 새 대기 행이 들어오지 못하게 한다.
-- -- 유효(만료 전) 행이 있으면 중단 — 진행 중 연결 보호. 10분 뒤 다시.
-- begin;
-- lock table public.insta_unified_connect_flows in access exclusive mode;
-- do $$
-- begin
--   if exists (select 1 from public.insta_unified_connect_flows where expires_at > now()) then
--     raise exception '진행 중인 연결이 있습니다 — 10분 뒤 다시';
--   end if;
-- end $$;
-- drop table public.insta_unified_connect_flows;
-- commit;
