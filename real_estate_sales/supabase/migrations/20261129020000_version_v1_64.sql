-- v1.64(2026-11-29, 주인님 채팅 「순서대로 진행시켜」): v1.63에서 뺀 3건 — 새 거래 알림을 회차마다 지역별 한 통으로 묶기(d4ebff2c9·2af2cfdb8, 1000자 한도 유지), AI 분석 실패 때 고정 안내 문구(ad601cf5f).
-- GT1_MEGA Master가 배포 Ready 확인 뒤 실행: 조건 version = 'v1.63'일 때만 갱신, 갱신 뒤 다시 읽어 v1.64 확인.
update programs set version = 'v1.64', updated_at = now() where slug = 'real-estate-sales' and version = 'v1.63';
