-- class-3d-order 운영 DB 등록안(주인님 승인 2026-12-17 「1~18 승인」, 실행은 Codex-master 단일 순번 지정 뒤에만, 실행자 Claude-dev).
-- 본: 같은 AI Class 카테고리의 모션 사전 행에서 category_id·required_grade_id 만 가져온다. 소개 글은 PROGRAM_DESCRIPTION_STANDARD 형식.
-- 실행 전 확인(읽기): select slug, category_id, badges, version, app_url from programs where slug in ('class-motion-order','class-3d-order');
--   → class-3d-order 행이 없어야 한다. 있으면 멈추고 보고.
-- 썸네일은 등록 뒤 관리자 화면에서 넣는다(카탈로그 썸네일 규칙: 글자 없는 그림).
insert into programs (slug, name, short_desc, description, app_url, version, category_id, badges, required_grade_id, is_active, detail_sections)
select
  'class-3d-order',
  '3D 요청 사전',
  '손가락으로 돌려 보는 웹 3D 견본 13개와 프롬프트로 내 상품 3D 화면을 만듭니다',
  '<p>🧊 <strong>돌려 보고, 분해해 보는 웹 3D 견본 13개와 그대로 만들어 주는 프롬프트를 모은 사전입니다.</strong></p>'
  || '<p>🫀 뛰는 심장, 4행정 엔진, 펼쳐지는 뼈대, 화장품 펌프 분해처럼 손가락으로 끌어서 돌리고 단추로 분해·작동을 볼 수 있는 견본이 인체·원리·업무 분야별로 들어 있습니다.</p>'
  || '<p>📋 견본마다 붙은 «프롬프트 복사» 단추를 누르면, 그 화면을 똑같이 만드는 글이 복사됩니다. 클로드 코드 같은 AI 에이전트에 붙여 넣으면 코딩 없이 더블클릭으로 열리는 3D 화면 파일 하나가 만들어집니다.</p>'
  || '<p>🧾 «내 상품 3D 프롬프트»에 상품 이름·겉모양·크기를 적으면 AI에게 줄 프롬프트가 바로 완성됩니다. 숫자마다 «자로 잼 / 대략»을 고르고, 로고 글자·색 코드처럼 꼭 지켜야 할 값을 따로 적을 수 있습니다.</p>'
  || '<p>💾 입력한 내용은 회원별로 이 브라우저에만 저장되며, 3D 화면은 회원 본인의 AI 에이전트가 만듭니다. 인체 견본은 이해를 돕는 모형으로 실제와 다릅니다.</p>',
  'https://class-3d-order.buylife.xyz',
  'v1.01',
  category_id,
  array['free', 'new'],
  required_grade_id,
  true,
  '{"features":[
     {"icon":"🧊","title":"돌려 보는 견본 13개","desc":"끌어서 돌리고 단추로 분해·작동·단계 이동을 직접 봅니다."},
     {"icon":"📋","title":"견본별 프롬프트 복사","desc":"화면을 똑같이 만드는 프롬프트를 한 번에 복사합니다."},
     {"icon":"🧾","title":"내 상품 3D 프롬프트","desc":"이름·모양·크기를 적으면 AI에게 줄 프롬프트가 완성됩니다."},
     {"icon":"📏","title":"자로 잼 · 대략 구분","desc":"AI가 바꾸면 안 되는 값과 맞춰도 되는 값을 나눠 알려 줍니다."}],
   "steps":[
     {"title":"견본 열어 돌려 보기","desc":"목록에서 견본을 열고 끌어서 돌리며 단추로 분해·작동을 봅니다."},
     {"title":"프롬프트 복사","desc":"오른쪽 위 «프롬프트 복사» 단추로 견본의 프롬프트를 가져갑니다."},
     {"title":"AI 에이전트에 붙여 넣기","desc":"클로드 코드 같은 에이전트에 붙여 넣으면 3D 화면 파일이 만들어집니다."},
     {"title":"내 상품으로 바꾸기","desc":"«내 상품 3D 프롬프트»에 내 상품 정보를 넣어 내 프롬프트를 만듭니다."}],
   "audiences":[
     {"icon":"🛍️","title":"상세페이지를 만드는 셀러","desc":"상품을 돌려 보고 분해해 보여 주는 3D 블록이 필요할 때","points":["텀블러 360도·분해 견본","크기·색 코드를 지키는 프롬프트"]},
     {"icon":"🎓","title":"수업 자료를 만드는 강사","desc":"심장·엔진·계절처럼 움직임으로 설명해야 하는 내용","points":["인체·원리 견본 9개","단계별 진행 단추"]},
     {"icon":"🏠","title":"공간을 보여 주는 상담 업무","desc":"가구 배치나 조립 순서를 고객과 함께 보며 설명할 때","points":["방 가구 배치 견본","단계별 조립 설명서 견본"]}]}'::jsonb
from programs where slug = 'class-motion-order'
and not exists (select 1 from programs where slug = 'class-3d-order');
-- 확인(읽기): select slug, name, version, app_url, badges, is_active from programs where slug = 'class-3d-order';  → 1행
-- 되돌리기: delete from programs where slug = 'class-3d-order';
