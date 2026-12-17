-- class-claude-code 운영 DB 등록안(주인님 지시 2026-12-17 「원본 분석후 복제,복구해」「AI Class 카테고리」, 운영 반영은 주인님 승인·Codex-master 순번 뒤에만, 실행자 Claude-class, 운영 DB ref esgxyikcnnvmlhygjkth).
-- A. 프로그램 1행: 같은 사이트 원본인 class-code-anim 행에서 category_id·required_grade_id 만 가져온다.
-- 실행 전 확인(읽기): select slug from programs where slug = 'class-claude-code';  → 0행이어야 한다.
insert into programs (slug, name, short_desc, description, app_url, version, category_id, badges, required_grade_id, is_active, detail_sections)
select
  'class-claude-code',
  'Claude Code(클로드 코드) 바이블',
  '비개발자가 클로드 코드를 설치부터 권한·MCP·비용까지 공식 문서 근거로 익히는 공부자료',
  '<p>📚 <strong>클로드 코드를 비개발자 눈높이로 한 권에 정리한 공부자료입니다.</strong></p>'
  || '<p>🧭 영상에서 한 문장으로 지나가는 것들의 배경부터 시작해, 공식 매뉴얼 순서대로 설치·터미널 조작·슬래시 명령·권한·서브에이전트·MCP·비용을 차근차근 짚습니다.</p>'
  || '<p>🔗 기능 설명마다 공식 문서 출처를 달아 두어, 의심되면 바로 원문을 열어 확인할 수 있고 사실과 업계 논평을 구분해 표시합니다.</p>'
  || '<p>📝 지금 현업에서 어떻게 쓰는지 정리한 실무 편과 치트시트 1장, 자주 묻는 질문 34개가 있고, 전체 펼치기·접기와 인쇄로 복습하기 좋습니다.</p>'
  || '<p>🔒 읽기 전용 자료라 입력한 내용을 서버로 보내지 않습니다. 클로드 코드 사용 요금은 회원 본인 요금제를 따릅니다.</p>',
  'https://class-claude-code.buylife.xyz',
  'v1.02',
  category_id,
  array['free', 'new'],
  required_grade_id,
  true,
  '{"features":[
     {"icon":"🧭","title":"설치부터 비용까지","desc":"설치·터미널·슬래시 명령·권한·MCP·비용을 순서대로 익힙니다."},
     {"icon":"🔗","title":"공식 문서 출처","desc":"설명마다 공식 문서 링크를 달아 원문을 바로 확인합니다."},
     {"icon":"🏢","title":"지금 현업 활용","desc":"실제 팀들이 어떻게 쓰는지 사례와 흐름을 정리했습니다."},
     {"icon":"📝","title":"치트시트와 질문 34개","desc":"한 장 요약과 자주 묻는 질문으로 빠르게 복습합니다."}],
   "steps":[
     {"title":"이 자료 쓰는 법 읽기","desc":"PART A·B·C와 부록의 구성을 먼저 확인합니다."},
     {"title":"PART A 배경 이해","desc":"영상에 나오는 개념이 왜 그런지 먼저 읽습니다."},
     {"title":"PART B 따라 하기","desc":"공식 매뉴얼 순서대로 설치·명령·권한을 직접 해 봅니다."},
     {"title":"치트시트로 복습","desc":"부록 치트시트와 질문 34개로 막힌 곳을 찾습니다."}],
   "audiences":[
     {"icon":"🙋","title":"클로드 코드를 처음 쓰는 비개발자","desc":"설치와 터미널이 낯설어 시작이 막힐 때","points":["설치·터미널 조작","슬래시 명령 25선"]},
     {"icon":"🎓","title":"바이브코딩 수업 수강생","desc":"영상 시연을 보고 원리까지 이해하고 싶을 때","points":["영상 장면의 배경","공식 문서 근거"]},
     {"icon":"🛡️","title":"팀 도입을 검토하는 담당자","desc":"권한·보안·비용을 먼저 짚어 보고 싶을 때","points":["권한·오토 모드","비용 관리"]}]}'::jsonb
from programs where slug = 'class-code-anim'
and not exists (select 1 from programs where slug = 'class-claude-code');
-- 확인(읽기): select slug, name, version, app_url, badges, is_active from programs where slug = 'class-claude-code';  → 1행
-- 되돌리기: delete from programs where slug = 'class-claude-code';
-- B. site_settings key='class_page_layout_v1' 의 value.cards 끝에 {"slug":"class-claude-code","hidden":false,"categoryId":"practice"} (updated_at 조건부, 사후 대조).
-- C. 썸네일: 글자 없는 그림 1장, program-images/catalog/class-claude-code-thumbnail.jpg.
