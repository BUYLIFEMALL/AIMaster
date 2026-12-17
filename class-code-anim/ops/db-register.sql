-- class-code-anim 운영 DB 등록안(주인님 지시 2026-12-17 「자세히 분석후 복제,복구해줘」「AI Class 안으로 넣어」, 운영 반영은 주인님 승인·Codex-master 순번 뒤에만, 실행자 Claude-class, 운영 DB ref esgxyikcnnvmlhygjkth).
-- A. 프로그램 1행: 같은 칸의 class-motion-order 행에서 category_id·required_grade_id 만 가져온다.
-- 실행 전 확인(읽기): select slug from programs where slug = 'class-code-anim';  → 0행이어야 한다.
insert into programs (slug, name, short_desc, description, app_url, version, category_id, badges, required_grade_id, is_active, detail_sections)
select
  'class-code-anim',
  '바이브코딩 애니메이션 프롬프트',
  '그림 한 장과 글자를 코드로 움직이는 보고·광고·교육·드라마 장면 56가지와 AI 요청 문장',
  '<p>🎞️ <strong>그림 한 장과 글자를 코드로 움직이는 방법을, 움직이는 미리보기와 AI 요청 문장으로 모은 사전입니다.</strong></p>'
  || '<p>📊 보고서 숫자 카드·게이지·추이 그래프부터 광고 할인가·SNS 카드뉴스·교육 퀴즈·드라마 대사 장면까지 카드 56장이 분야별로 들어 있고, 미리보기는 모두 코드로 실시간으로 그려집니다.</p>'
  || '<p>💡 조명·깊이·카메라·탄력·걷기·시선·박자의 표현법 7겹을 켜고 끄며 같은 그림이 어떻게 살아나는지 비교하고, 원하는 겹만 골라 한 번에 요청 문장으로 복사할 수 있습니다.</p>'
  || '<p>✏️ 카드마다 내 내용을 칸에 채우고 간단·자세히 중 골라 복사한 뒤 클로드 코드 같은 AI 에이전트에 붙여 넣으면, GSAP·Remotion 같은 도구로 mp4 영상까지 만드는 길을 안내합니다. 여러 카드를 묶은 영상 레시피 7개도 있습니다.</p>'
  || '<p>🔒 그림·영상 파일 없이 코드로만 그려 가볍고, 입력한 내용은 서버로 보내지 않습니다. 영상을 만드는 AI는 회원 본인이 쓰는 서비스의 요금제를 따릅니다.</p>',
  'https://class-code-anim.buylife.xyz',
  'v1.01',
  category_id,
  array['free', 'new'],
  required_grade_id,
  true,
  '{"features":[
     {"icon":"🎞️","title":"움직이는 카드 56장","desc":"보고·광고·SNS·교육·드라마 장면을 코드로 그린 미리보기로 봅니다."},
     {"icon":"💡","title":"표현법 7겹 비교","desc":"조명·깊이·카메라 등 겹을 켜고 끄며 차이를 바로 봅니다."},
     {"icon":"📋","title":"칸 채워 요청 복사","desc":"내 숫자·문구를 넣고 간단·자세히 요청 문장을 복사합니다."},
     {"icon":"🚀","title":"코드로 이렇게까지","desc":"셰이더 골목·3D 운전·물리 구슬 같은 극단 견본 5개를 직접 봅니다."}],
   "steps":[
     {"title":"카드 고르기","desc":"분야 칩·도구 칩·찾기로 원하는 장면 카드를 찾습니다."},
     {"title":"내 내용 넣기","desc":"카드의 칸에 내 숫자·문구·그림 이름을 채웁니다."},
     {"title":"요청 복사","desc":"간단 또는 자세히를 골라 AI 요청 문장을 복사합니다."},
     {"title":"AI로 영상 만들기","desc":"AI 에이전트에 붙여 넣어 움직이는 화면과 mp4를 만듭니다."}],
   "audiences":[
     {"icon":"📊","title":"보고 영상을 만드는 실무자","desc":"월간 실적·목표 달성률을 움직이는 화면으로 보여 주고 싶을 때","points":["핵심 숫자 4칸·게이지","추이·구성비 차트"]},
     {"icon":"📣","title":"광고·SNS를 만드는 마케터","desc":"할인·신상품·카드뉴스를 짧은 영상으로 바꾸고 싶을 때","points":["6초 범퍼 광고","카드뉴스 넘기기"]},
     {"icon":"🎓","title":"교육 영상을 만드는 강사","desc":"학습 목표·퀴즈·사례 재연을 움직임으로 설명할 때","points":["상황 고르기 A·B·C","맞는 예·틀린 예"]}]}'::jsonb
from programs where slug = 'class-motion-order'
and not exists (select 1 from programs where slug = 'class-code-anim');
-- 확인(읽기): select slug, name, version, app_url, badges, is_active from programs where slug = 'class-code-anim';  → 1행
-- 되돌리기: delete from programs where slug = 'class-code-anim';
-- B. site_settings key='class_page_layout_v1' 의 value.cards 끝에 {"slug":"class-code-anim","hidden":false,"categoryId":"영상-편집"} (updated_at 조건부, 사후 대조).
-- C. 썸네일: 글자 없는 그림 1장, program-images/catalog/class-code-anim-thumbnail.jpg.
