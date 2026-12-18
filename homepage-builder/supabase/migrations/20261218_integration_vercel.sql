-- 공용 연동 목록에 회원 본인 Vercel 토큰 한 줄 추가 (2026-12-18 주인님 승인 「1~4 승인」)
-- 회원이 한 번 등록하면 user_api_keys(provider 'vercel_token')로 다른 프로그램도 재사용. 운영자 Vercel 팀은 쓰지 않음.
insert into public.integration_catalog (key, kind, label, description, key_names, connect_program_url, sort_order, is_active)
values ('vercel', 'api_key', 'Vercel 토큰',
        '만든 홈페이지를 회원 본인 Vercel 계정에 공개할 때 쓰는 본인 토큰(vercel.com → Account Settings → Tokens).',
        array['vercel_token'], 'https://homepage-builder.buylife.xyz', 160, true)
on conflict (key) do update set kind = excluded.kind, label = excluded.label, description = excluded.description,
  key_names = excluded.key_names, connect_program_url = excluded.connect_program_url, updated_at = now();
