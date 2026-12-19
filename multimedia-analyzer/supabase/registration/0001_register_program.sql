-- 멀티미디어 분석 자동화 카탈로그 등록(v1.01). 이미 등록돼 있으면 멈춘다.
BEGIN;
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM public.programs WHERE slug = 'multimedia-analyzer') THEN RAISE EXCEPTION 'ALREADY_REGISTERED'; END IF;
END $guard$;
WITH program AS (
  INSERT INTO public.programs (category_id, name, slug, short_desc, description, app_url, required_grade_id, version, is_active, sort_order, detail_sections)
  SELECT c.id, '멀티미디어 분석 자동화', 'multimedia-analyzer',
    '이미지·오디오·쇼츠를 분석해 프롬프트와 대본, 장면 기획으로 바꿔 주는 프로그램',
    $d$<p>🔎 <strong>참고 이미지·음악·쇼츠를 한 곳에서 분석해, 내 콘텐츠에 바로 쓸 프롬프트와 기획 자료로 바꿔 주는 프로그램입니다.</strong></p><p>🖼️ 이미지를 올리면 화풍과 색, 조명, 구도를 분석해 프롬프트로 정리합니다. 원하는 방향으로 다듬은 뒤 결과 테스트로 실제 이미지를 만들어 원본과 비교할 수 있습니다.</p><p>🎵 오디오 파일은 100MB까지 올릴 수 있습니다. 음향을 측정하고 분위기와 구성을 분석해 음악 제작에 참고할 자료로 정리합니다.</p><p>🎬 쇼츠는 검색으로 찾거나 주소를 넣어 분석합니다. 분석 결과에서 새 아이디어를 고르면 대본, 장면 프롬프트, 배경음악 프롬프트까지 이어서 만듭니다.</p><p>💾 결과는 회원별 보관함에 따로 저장되고 다른 회원에게 보이지 않습니다. 기본 보관 기간은 30일입니다.</p><p>🔑 분석에는 회원 본인의 Gemini API 키가 필요합니다. 쇼츠 검색에는 YouTube 키를, 이미지 결과 테스트에는 fal·Replicate·OpenAI 중 본인 키를 사용합니다. 결과 테스트 요금은 회원 본인에게 청구됩니다.</p>$d$,
    'https://multimedia-analyzer.buylife.xyz', g.id, 'v1.01', true, 3,
    $j${"features":[
      {"icon":"🧩","title":"세 가지 분석을 한 곳에","desc":"이미지·오디오·쇼츠를 같은 흐름과 보관함에서 다룹니다."},
      {"icon":"🧪","title":"결과 테스트와 비교","desc":"만든 프롬프트로 이미지를 생성해 원본과 나란히 봅니다."},
      {"icon":"🎚️","title":"음향 측정과 음악 분석","desc":"소리의 측정값과 분위기·구성 분석을 함께 보여 줍니다."},
      {"icon":"📝","title":"쇼츠에서 대본까지","desc":"분석에서 고른 아이디어를 대본과 장면 프롬프트로 잇습니다."}],
    "steps":[
      {"title":"본인 키 등록","desc":"API키등록·플랫폼연동에서 키를 연결합니다."},
      {"title":"자료 넣기","desc":"이미지·오디오를 올리거나 쇼츠를 찾습니다."},
      {"title":"분석 확인","desc":"결과를 보고 원하는 방향으로 다듬습니다."},
      {"title":"활용·보관","desc":"프롬프트와 대본을 복사하고 보관함에 둡니다."}],
    "audiences":[
      {"icon":"🎬","title":"참고 쇼츠로 새 영상을 기획하는 분","desc":"쇼츠 분석에서 아이디어를 고르면 대본과 장면 프롬프트까지 이어집니다.","points":["기획 시간 단축","장면별 자료 확보"]},
      {"icon":"🎨","title":"같은 분위기로 여러 장을 만드는 분","desc":"이미지의 화풍을 프롬프트로 바꾸고 결과 테스트로 원본과 비교합니다.","points":["화풍 유지","수정 방향 확인"]},
      {"icon":"🎧","title":"참고곡의 느낌을 설명하기 어려운 분","desc":"오디오의 측정값과 분위기 분석을 글로 정리해 음악 제작에 씁니다.","points":["느낌을 글로 정리","제작 의뢰 자료"]}]}$j$::jsonb
  FROM public.categories c, public.member_grades g WHERE c.slug = 'analysis' AND g.name = '일반'
  RETURNING id)
INSERT INTO public.pricing_plans (program_id, name, billing_type, price, sort_order)
SELECT program.id, v.n, v.b, v.p, v.s FROM program,
  (VALUES ('1개월','monthly',10000,0),('2개월','bimonthly',20000,1),('3개월','quarterly',30000,2)) v(n,b,p,s);
DO $check$ BEGIN
  IF (SELECT count(*) FROM public.pricing_plans pp JOIN public.programs p ON p.id = pp.program_id WHERE p.slug = 'multimedia-analyzer') <> 3
  THEN RAISE EXCEPTION 'REGISTER_INCOMPLETE'; END IF;
END $check$;
COMMIT;
