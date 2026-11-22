-- commercial-land-trade-alert v1.36 (2026-11-23, 주인님 채팅 「고치고 배포」 빌드 1회 승인)
-- 묶음: 표 스타일·글자색 복원, 확장 없음 안내 3개 화면, 일부만 읽은 회차 통계 표시(확장), 카카오 콜백 고정 안내, Next.js 16.4.6, 매뉴얼
update public.programs
set version = 'v1.36',
    extension_version = 'v1.36',
    extension_download_url = 'https://commercial-land-trade-alert.buylife.xyz/downloads/commercial-land-trade-alert-extension-latest.zip',
    updated_at = now()
where slug = 'commercial-land-trade-alert';
