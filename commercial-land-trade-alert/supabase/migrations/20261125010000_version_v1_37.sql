-- commercial-land-trade-alert v1.37 (2026-11-25, 주인님 채팅 「진행해」 빌드 1회 승인)
-- 묶음: 카카오 동의 확인·다시 연결 표시, 대시보드 받는 곳 모두 표시, 받는 곳별 발송 기록(결함 C), 명암비, 휴대폰 그래프 축 글자, 관리자 층 진단 카드, 오늘 수집 사용량(대시보드·결과 화면, 확장 usage 메시지)
update public.programs
set version = 'v1.37',
    extension_version = 'v1.37',
    extension_download_url = 'https://commercial-land-trade-alert.buylife.xyz/downloads/commercial-land-trade-alert-extension-latest.zip',
    updated_at = now()
where slug = 'commercial-land-trade-alert';
