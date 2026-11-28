-- v1.63 후보(2026-11-28, REALTY-SALES-NEXT-RELEASE-PREP, 주인님 채팅 「순서대로 진행해」): Next.js 16.4.6 보안 패치(00d3e589b), AI 분석 실패 고정 안내(ad601cf5f), 새 거래 알림 지역별 묶음(d4ebff2c9·2af2cfdb8), Perplexity 오류 원문 숨김(e5241f33e).
-- GT1_MEGA Master가 배포 Ready 확인 뒤 실행: 조건 version = 'v1.62'일 때만 갱신, 갱신 뒤 다시 읽어 v1.63 확인.
update programs set version = 'v1.63', updated_at = now() where slug = 'real-estate-sales' and version = 'v1.62';
