-- 2026-12-18 홈페이지 제작 자동화 등록 기록(이미 운영 DB ref esgxyikcnnvmlhygjkth에 적용함, 서버 키 스크립트로 실행).
-- 주인님 승인: 2026-12-18 채팅 「2승인」(DB programs 등록), 「5승인」(Storage).
-- programs: slug homepage-builder, category 디자인(e36b0301-…), required_grade 일반(861b7a37-…),
--           app_url https://homepage-builder.buylife.xyz, version v1.01, is_active true, 설명·detail_sections는 표준 형식.
-- pricing_plans: 1개월 monthly 10,000 / 2개월 bimonthly 20,000 / 3개월 quarterly 30,000.
-- Storage 버킷: homepage-builder-blocks(비공개, 블록 코드 983), homepage-builder-assets(공개, 이미지·영상·썸네일 4,434).
-- 되돌리기(필요할 때만, 주인님 승인 뒤):
--   delete from pricing_plans where program_id = (select id from programs where slug = 'homepage-builder');
--   delete from programs where slug = 'homepage-builder';
select id, slug, version, is_active from programs where slug = 'homepage-builder';
