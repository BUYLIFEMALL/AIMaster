-- class-work-tools 운영 DB 등록안(주인님 승인 2026-12-17 「1~14승인」, 실행은 Codex-master 단일 순번 지정 뒤에만, 실행자 Claude-class, 운영 DB ref esgxyikcnnvmlhygjkth).
-- A. 프로그램 1행: 같은 AI Class 카테고리의 class-workflows 행에서 category_id·required_grade_id 만 가져온다.
-- 실행 전 확인(읽기): select slug from programs where slug = 'class-work-tools';  → 0행이어야 한다. 있으면 멈추고 보고.
insert into programs (slug, name, short_desc, description, app_url, version, category_id, badges, required_grade_id, is_active, detail_sections)
select
  'class-work-tools',
  '바이브코딩 업무 도구 프롬프트',
  '회의 타이머·견적 계산기처럼 바로 쓰는 업무 도구 105가지와 내 상황에 맞게 다시 만들 프롬프트',
  '<p>🛠️ <strong>매일 쓰는 업무 도구 105가지를 바로 써 보고, 프롬프트로 내 상황에 맞게 다시 만드는 사전입니다.</strong></p>'
  || '<p>⏱️ 회의 타이머·집중 타이머·견적서 계산기·명단 대조기·매출 ABC 분석표처럼 회의·일정, 문서·보고, 계산·견적, 엑셀·명단 정리, 고객 응대 장면별 도구가 들어 있습니다.</p>'
  || '<p>🔎 찾기 칸에 하려는 일을 적거나 업무 장면·누가 쓰나·도구 모양으로 좁혀 고르면, 그 자리에서 바로 쓰는 화면이 열립니다. 처음에는 예시 내용이 들어 있어 따라 해 보기 쉽습니다.</p>'
  || '<p>📋 도구 아래 「어디서 만들까요?」에서 공통·AI 에이전트·앱 빌더 중 하나를 고르고 프롬프트를 복사해 내 AI에 붙여 넣으면, 검토표 화면에서 기능을 골라 내 상황에 맞춘 도구를 만들 수 있습니다.</p>'
  || '<p>💾 적은 내용은 회원별로 이 브라우저에만 저장되고 인터넷으로 보내지 않습니다. 도구를 다시 만드는 AI는 회원 본인이 쓰는 서비스의 요금제를 따릅니다.</p>',
  'https://class-work-tools.buylife.xyz',
  'v1.01',
  category_id,
  array['free', 'new'],
  required_grade_id,
  true,
  '{"features":[
     {"icon":"🛠️","title":"바로 쓰는 도구 105가지","desc":"타이머·계산기·대조기·집계판을 설치 없이 그 자리에서 씁니다."},
     {"icon":"🔎","title":"세 갈래로 찾기","desc":"업무 장면·누가 쓰나·도구 모양과 찾기 칸으로 좁힙니다."},
     {"icon":"📋","title":"도구별 프롬프트 복사","desc":"공통·AI 에이전트·앱 빌더 중 골라 내 AI에 붙여 넣습니다."},
     {"icon":"💾","title":"내 브라우저에만 저장","desc":"적은 내용은 회원별로 이 브라우저에만 남고 밖으로 보내지 않습니다."}],
   "steps":[
     {"title":"도구 고르기","desc":"찾기 칸에 하려는 일을 적거나 업무 장면 칩을 눌러 좁힙니다."},
     {"title":"바로 써 보기","desc":"도구를 열어 예시 내용을 내 내용으로 바꿔 씁니다."},
     {"title":"프롬프트 복사","desc":"「어디서 만들까요?」에서 내 AI를 고르고 프롬프트를 복사합니다."},
     {"title":"내 AI로 맞춤 완성","desc":"붙여 넣은 뒤 검토표에서 기능을 골라 내 상황에 맞춘 도구를 만듭니다."}],
   "audiences":[
     {"icon":"🏢","title":"반복 업무가 많은 직장인","desc":"회의·보고·명단 정리를 엑셀 수작업 없이 빨리 끝내고 싶을 때","points":["회의 타이머·회의록 양식기","명단 대조기·주간 보고 틀"]},
     {"icon":"🏪","title":"매출을 챙기는 사장님","desc":"거래처·품목·원가를 한눈에 보고 정리할 상품을 고를 때","points":["매출 ABC 분석표","품목별 손익 한눈표"]},
     {"icon":"🎓","title":"바이브코딩을 배우는 수강생","desc":"완성된 도구를 써 보고 그 프롬프트로 내 도구를 직접 만들어 볼 때","points":["도구 105개 예시","AI 에이전트용 프롬프트"]}]}'::jsonb
from programs where slug = 'class-workflows'
and not exists (select 1 from programs where slug = 'class-work-tools');
-- 확인(읽기): select slug, name, version, app_url, badges, is_active from programs where slug = 'class-work-tools';  → 1행
-- 되돌리기: delete from programs where slug = 'class-work-tools';

-- B. AI Class 「업무자동화」 칸에 카드 1장: site_settings key='class_page_layout_v1' 의 value.cards 끝에
--    {"slug":"class-work-tools","hidden":false,"categoryId":"업무자동화"} 를 더한다.
--    실행 직전에 updated_at을 읽어 그 값으로 조건부 PATCH(다른 키·앞 카드 그대로인지 사후 대조). 칸 「업무자동화」가 없거나 카드가 이미 있으면 멈춤.
-- C. 썸네일: 글자 없는 그림, 관리자 화면 또는 같은 순번에서 thumbnail_url 지정(카탈로그 썸네일 규칙).
