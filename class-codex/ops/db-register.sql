-- class-codex 운영 DB 등록안(주인님 지시 2026-12-18 「https://edu.aiacademykim.co.kr/s2/codex/」「클로드 코드 처럼 똑같이 작업 진행해」).
-- 자매편 class-claude-code의 지금 운영 행과 같은 형식: 이름 「○○(한글) 바이블」, 뱃지 없음, AI Class 「바이브코딩 기본」(ai-cording) 칸, 기본 요금제 3단계.
-- 실행자 Claude-dev, 운영 DB ref esgxyikcnnvmlhygjkth. 실행 전 확인(읽기): select slug from programs where slug = 'class-codex';  → 0행.
insert into programs (slug, name, short_desc, description, app_url, version, category_id, badges, required_grade_id, is_active, detail_sections)
select
  'class-codex',
  'Codex(코덱스) 바이블',
  '비개발자가 OpenAI 코덱스를 설치부터 권한·샌드박스·비용까지 공식 문서 근거로 익히는 공부자료',
  '<p>📘 <strong>OpenAI 코덱스(Codex)를 비개발자 눈높이로 한 권에 정리한 공부자료입니다.</strong></p>'
  || '<p>🧭 챗GPT와 코덱스의 관계부터 시작해 윈도우 설치, 모델과 추론 깊이, 권한과 샌드박스, AGENTS.md, 플랜 모드까지 영상에서 지나가는 개념의 배경을 차근차근 짚습니다.</p>'
  || '<p>🔗 공식 매뉴얼 순서대로 터미널 조작·슬래시 명령 27선·설정 파일·스킬과 MCP·세션과 비용을 정리하고, 설명마다 공식 문서 출처를 달아 원문을 바로 확인할 수 있습니다.</p>'
  || '<p>⚖️ 클로드 코드와 이름만 다른 기능을 나란히 놓은 대응표와 결정적인 차이 5가지, 무엇을 쓸지 판단 기준을 담았고, 치트시트 1장과 자주 묻는 질문 23개로 복습합니다.</p>'
  || '<p>🔒 읽기 전용 자료라 입력한 내용을 서버로 보내지 않습니다. 코덱스 사용 요금은 회원 본인 요금제를 따릅니다.</p>',
  'https://class-codex.buylife.xyz',
  'v1.01',
  category_id,
  array[]::text[],
  required_grade_id,
  true,
  '{"features":[
     {"icon":"🧭","title":"설치부터 권한까지","desc":"설치·모델·추론 깊이·권한과 샌드박스를 순서대로 익힙니다."},
     {"icon":"🔗","title":"공식 문서 출처","desc":"설명마다 공식 문서 링크를 달아 원문을 바로 확인합니다."},
     {"icon":"⚖️","title":"클로드 코드와 비교","desc":"이름만 다른 기능 대응표와 결정적 차이 5가지를 봅니다."},
     {"icon":"📝","title":"치트시트와 질문 23개","desc":"한 장 요약과 자주 묻는 질문으로 빠르게 복습합니다."}],
   "steps":[
     {"title":"PART A 배경 이해","desc":"챗GPT와의 관계, 모델·추론 깊이·권한의 의미를 먼저 읽습니다."},
     {"title":"PART B 따라 하기","desc":"공식 매뉴얼 순서대로 설치·명령·설정을 직접 해 봅니다."},
     {"title":"PART C 비교하기","desc":"클로드 코드와 무엇이 같고 다른지 보고 쓸 도구를 고릅니다."},
     {"title":"치트시트로 복습","desc":"부록 치트시트와 질문 23개로 막힌 곳을 찾습니다."}],
   "audiences":[
     {"icon":"🙋","title":"코덱스를 처음 쓰는 비개발자","desc":"설치와 권한 설정이 낯설어 시작이 막힐 때","points":["윈도우 설치","슬래시 명령 27선"]},
     {"icon":"🎓","title":"바이브코딩 수업 수강생","desc":"영상 시연을 보고 원리까지 이해하고 싶을 때","points":["영상 장면의 배경","공식 문서 근거"]},
     {"icon":"🔀","title":"클로드 코드와 함께 쓰려는 사람","desc":"두 도구를 언제 어떻게 나눠 쓸지 정하고 싶을 때","points":["기능 대응표","판단 기준"]}]}'::jsonb
from programs where slug = 'class-claude-code'
and not exists (select 1 from programs where slug = 'class-codex');
-- 요금제: 기본 3단계(1·2·3개월, 1만/2만/3만 원) — class-claude-code와 같음.
-- 확인(읽기): select slug, name, version, app_url, badges, is_active from programs where slug = 'class-codex';  → 1행
-- 되돌리기: delete from programs where slug = 'class-codex';
-- B. site_settings key='class_page_layout_v1' 의 value.cards 에서 class-claude-code 바로 뒤에 {"slug":"class-codex","hidden":false,"categoryId":"ai-cording"} (updated_at 조건부, 사후 대조).
-- C. 썸네일: 실사·글자 없는 그림 1장(PLATFORM_PATTERNS §13), program-images/catalog/class-codex-thumbnail-<해시>.jpg.
