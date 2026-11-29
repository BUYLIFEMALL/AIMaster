-- v1.14 (준비 2026-11-29, 미배포·미적용): 매물 등록 입력칸 유지 3건 — 저장 실패·응답 불확실 때 입력 유지(1f423f684), 성공 응답마다만 초기화(506f7ae9c), 모드별 순번으로 늦은 응답이 다른 모드 폼을 지우지 않음(ab28b259c). 시험 72/72. 빌드·적용은 GT1_MEGA Master가 배포 Ready 확인 뒤.
update programs set version = 'v1.14', updated_at = now() where slug = 'realty-client-desk' and version = 'v1.13';
