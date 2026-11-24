-- v1.48 (2026-11-25, 주인님 채팅 「진행해」 빌드 1회 승인): 카카오 콜백 안전(f20a612ea~fb0bf0fa4), 부분 수집 표시(2d2624f6a, 확장), 카카오 동의 A·B·D(3af1a3a92·3c2c41d41, 확장), 받는 곳별 재발송(e31249f6e, 확장).
update programs set version = 'v1.48', extension_version = 'v1.48', updated_at = now() where slug = 'realty-listing-alert' and version = 'v1.47';
