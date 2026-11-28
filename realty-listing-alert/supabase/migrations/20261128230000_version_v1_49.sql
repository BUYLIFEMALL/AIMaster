-- v1.49 (2026-11-28, 주인님 채팅 「순서대로 진행해」 빌드 1회): 받는 곳별 다시 보내기 중복 발송 수정(8c30bc9a6, 확장), 기본 시험 목록 연결(d9e4e7747), 사용 안내 문구(02ae55ac6).
update programs set version = 'v1.49', extension_version = 'v1.49', extension_download_url = 'https://realty-listing-alert.buylife.xyz/downloads/realty-listing-alert-extension-latest.zip', updated_at = now() where slug = 'realty-listing-alert' and version = 'v1.48';
