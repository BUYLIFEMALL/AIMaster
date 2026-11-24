-- AI 무료 이미지 자동화(free-image-studio) 프로그램 등록 — 2026-11-24 [역할: ecommerce-image]
-- 값: docs/PLAN_20261119_P1_WEB.md 「등록 값 확정」(주인님 「진행해」, 2026-11-24) — 이미지 카테고리 · new 배지 · 일반 등급 · 기본 3단계 요금
-- 대상: 운영 AIMaster ref esgxyikcnnvmlhygjkth. 배포 직전에 한 번(이미 있으면 아무것도 넣지 않음).
-- 썸네일(thumbnail_url)은 비워 둔다 — 이미지 생성 비용 승인 뒤 따로.

begin;

insert into programs (slug, name, category_id, required_grade_id, badges, is_active, version, app_url, sort_order, short_desc, description, detail_sections)
select
  'free-image-studio',
  'AI 무료 이미지 자동화',
  (select id from categories where slug = 'image'),
  (select id from member_grades where name = '일반'),
  array['new'],
  true,
  'v1.01',
  'https://free-image-studio.buylife.xyz',
  0,
  '내 PC 그래픽카드로 블로그·상품·썸네일 그림을 한 번에 24장까지 요금 없이 만드는 AI 이미지 자동화',
  '<p>🖼️ <strong>이미지 생성 요금 없이, 회원님 PC의 그래픽카드가 블로그·상품·썸네일용 그림을 한 번에 여러 장 그려 줍니다.</strong></p>'
  || '<p>🧩 실사·블로그, 상품 배경, 썸네일 구도, 일러스트 네 가지 용도와 가로 16:9·정사각 1:1·세로 9:16 비율 중에 고르고, 그림 설명을 줄마다 적으면 한 묶음에 최대 24장을 차례로 맡깁니다.</p>'
  || '<p>🖥️ AI 무료음악 자동화와 같은 내 PC 엔진을 한 번 설치하고 6자리 코드로 연결하면, 엔진이 PC 사양에 맞는 공개 그림 모델을 골라 그리며 그림은 서버에 올리지 않고 회원님 PC에 저장합니다.</p>'
  || '<p>📋 작업 기록 화면에서 진행 상황과 결과를 보고, 엔진을 껐다 켜도 맡긴 작업을 다시 확인해 같은 그림이 두 번 생기지 않게 합니다.</p>'
  || '<p>🔤 설명을 한글로 쓰고 싶으면 영문 변환을 켤 수 있고, 이때만 회원님 본인의 OpenAI·Claude·Gemini 키로 저렴한 모델을 한 번 부릅니다.</p>'
  || '<p>⚠️ 8GB 그래픽카드에서 동작을 확인했으며, 그릴 때는 게임·영상 편집처럼 그래픽 메모리를 많이 쓰는 프로그램을 닫아 주세요.</p>',
  jsonb_build_object(
    'features', jsonb_build_array(
      jsonb_build_object('icon','🖥️','title','내 PC로 무료 생성','desc','그래픽카드가 그려 생성 요금이 없습니다.'),
      jsonb_build_object('icon','🧩','title','용도 4·비율 3','desc','블로그·상품·썸네일·일러스트 틀을 고릅니다.'),
      jsonb_build_object('icon','📦','title','한 번에 24장','desc','설명을 줄마다 적어 묶음으로 맡깁니다.'),
      jsonb_build_object('icon','🔤','title','한글→영문 변환','desc','켜면 본인 키로 설명을 영문으로 바꿉니다.')
    ),
    'steps', jsonb_build_array(
      jsonb_build_object('title','엔진 연결','desc','내 PC 엔진을 켜고 6자리 코드를 넣습니다.'),
      jsonb_build_object('title','모델 준비','desc','엔진이 고른 그림 모델을 받습니다.'),
      jsonb_build_object('title','그림 맡기기','desc','용도·비율을 고르고 설명을 적습니다.'),
      jsonb_build_object('title','결과 저장','desc','작업 기록에서 그림을 PC에 저장합니다.')
    ),
    'audiences', jsonb_build_array(
      jsonb_build_object('icon','✍️','title','글마다 사진이 필요한 블로거','desc','실사·블로그 틀로 글 주제별 그림을 한 번에 여러 장 만듭니다.','points', jsonb_build_array('장당 요금 없음','묶음 24장')),
      jsonb_build_object('icon','🛍️','title','상품 사진 배경이 필요한 셀러','desc','상품 배경 틀로 상세페이지·썸네일용 빈 배경을 넉넉히 뽑습니다.','points', jsonb_build_array('상품 배경 전용 틀','세로·정사각 비율')),
      jsonb_build_object('icon','🎮','title','좋은 그래픽카드가 있는 크리에이터','desc','이미 가진 PC 사양을 그대로 써서 유료 이미지 서비스 비용을 줄입니다.','points', jsonb_build_array('그림은 내 PC에만','사양 맞춤 모델'))
    )
  )
where not exists (select 1 from programs where slug = 'free-image-studio');

insert into pricing_plans (program_id, name, billing_type, price, original_price, is_active, sort_order)
select p.id, v.name, v.billing_type, v.price, v.price, true, v.sort_order
from programs p
cross join (values ('1개월','monthly',10000,0), ('2개월','bimonthly',20000,1), ('3개월','quarterly',30000,2)) as v(name, billing_type, price, sort_order)
where p.slug = 'free-image-studio'
  and not exists (select 1 from pricing_plans pp where pp.program_id = p.id);

commit;
