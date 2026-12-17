-- class-vibe-terms 운영 DB 등록안(주인님 지시 2026-12-17 「원본 자세히 분석한 후에 복제,복구를 AI Class에 진행해」「AIMaster 레이아웃 프레임으로 복원해」).
-- 운영 반영은 주인님 승인 뒤에만, 실행자 Claude-dev, 운영 DB ref esgxyikcnnvmlhygjkth.
-- A. 프로그램 1행: 같은 AI Class 칸의 aimaster-class 행에서 category_id·required_grade_id 만 가져온다.
-- 실행 전 확인(읽기): select slug from programs where slug = 'class-vibe-terms';  → 0행이어야 한다.
insert into programs (slug, name, short_desc, description, app_url, version, category_id, badges, required_grade_id, is_active, detail_sections)
select
  'class-vibe-terms',
  '바이브코딩 용어 프롬프트',
  'AI가 쓰는 개발 용어 193개를 쉬운 뜻·AI에게 하는 말·다음 할 일·그림으로 풀어 둔 사전',
  '<p>📖 <strong>AI가 하는 말을 알아듣고, 원하는 걸 정확히 시키도록 바이브코딩 용어를 쉬운 우리말로 풀어 둔 사전입니다.</strong></p>'
  || '<p>🗂️ AI와 대화하기·에이전틱 코딩부터 HTML·CSS·자바스크립트·깃·리액트·백엔드·API·데이터베이스·인증·배포까지 13개 분류에 용어 193개가 들어 있고, 용어마다 기초·중급·주의 단계가 붙어 있습니다.</p>'
  || '<p>💬 용어마다 쉬운 뜻, 막혔을 때 AI에게 그대로 입력할 말, AI가 이렇게 답하면 무슨 뜻인지, 다음에 할 일을 차례로 보여 주고, 개념을 한눈에 보는 그림과 전·후 비교를 함께 둡니다.</p>'
  || '<p>🔍 무엇이 막혔는지 용어나 상황으로 찾고, 왼쪽 분류 메뉴로 한 분야만 모아 볼 수 있습니다.</p>'
  || '<p>🔒 입력한 내용은 서버로 보내지 않으며, AI에게 묻는 일은 회원 본인이 쓰는 AI 서비스에서 합니다.</p>',
  'https://class-vibe-terms.buylife.xyz',
  'v1.01',
  category_id,
  array['new'],
  required_grade_id,
  true,
  '{"features":[
     {"icon":"📖","title":"용어 193개","desc":"13개 분류의 개발·AI 용어를 쉬운 우리말로 풉니다."},
     {"icon":"💬","title":"AI에게 하는 말","desc":"막혔을 때 그대로 입력할 문장과 AI 답의 뜻을 알려 줍니다."},
     {"icon":"🖼️","title":"그림으로 한눈에","desc":"개념 그림과 전·후 비교로 차이를 바로 봅니다."},
     {"icon":"🔍","title":"상황으로 찾기","desc":"용어를 몰라도 막힌 상황 말로 찾아 들어갑니다."}],
   "steps":[
     {"title":"분류 고르기","desc":"왼쪽 메뉴에서 분야를 고르거나 전체 용어를 봅니다."},
     {"title":"용어 찾기","desc":"용어 목록이나 검색으로 막힌 말을 찾습니다."},
     {"title":"뜻과 그림 보기","desc":"쉬운 뜻·그림·AI 답의 뜻을 읽습니다."},
     {"title":"AI에게 말하기","desc":"알려 준 문장을 AI에 입력하고 다음 할 일을 따라갑니다."}],
   "audiences":[
     {"icon":"🌱","title":"바이브코딩을 처음 하는 비개발자","desc":"AI가 쓰는 낯선 말 때문에 막힐 때","points":["쉬운 비유 설명","그대로 쓰는 입력 문장"]},
     {"icon":"🧑‍🏫","title":"AI 수업을 하는 강사","desc":"수강생에게 용어를 그림으로 설명하고 싶을 때","points":["분류별 용어 모음","개념 그림·전후 비교"]},
     {"icon":"🛠️","title":"AI로 사이트를 만드는 1인 사업자","desc":"오류·배포·로그인 같은 말을 이해하고 AI에게 정확히 시킬 때","points":["상황 검색","다음 할 일 안내"]}]}'::jsonb
from programs where slug = 'aimaster-class'
and not exists (select 1 from programs where slug = 'class-vibe-terms');
-- 확인(읽기): select slug, name, version, app_url, badges, is_active from programs where slug = 'class-vibe-terms';  → 1행
-- 되돌리기: delete from programs where slug = 'class-vibe-terms';
-- B. site_settings key='class_page_layout_v1' 의 value.cards 에 {"slug":"class-vibe-terms","hidden":false,"categoryId":"prompt-dict"} 를 aimaster-class 카드 바로 뒤에 넣는다(updated_at 조건부, 사후 대조).
-- C. 썸네일: 글자 없는 그림 1장, program-images/catalog/class-vibe-terms-thumbnail.jpg → programs.thumbnail_url.
-- 뱃지: 같은 칸 aimaster-class 가 주인님 지시로 「무료」 뱃지를 뺐으므로 여기도 'new' 만 단다(주인님 확인 대상).
