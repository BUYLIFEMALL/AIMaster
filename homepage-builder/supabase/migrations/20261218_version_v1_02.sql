-- 2026-12-18 v1.02 배포(사용법 문서·좌측 하위 메뉴·북마크·문서 문장 새로 쓰기). 운영 DB에 적용 완료.
update programs set version = 'v1.02', updated_at = now() where slug = 'homepage-builder';
