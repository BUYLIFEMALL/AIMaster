-- 영상효과 사전 신규 등록 — programs 1행만 만든다(요금제 쓰기 없음, 영상편집 사전 R5와 같은 방식).
-- 2026-12-17 최신화: AI용 표현을 «요청 문장·프롬프트»로(주인님 용어 지시). 배지는 주인님 승인 범위 FREE·NEW 그대로.
-- 정렬 번호: 10004 고정(모션 R5 후보가 10003). 실행 직전 `select sort_order from programs order by sort_order desc limit 3;`으로
--   비어 있는 다음 값을 다시 읽고, 10004가 이미 쓰였으면 아래 SORT 값 한 곳만 바꿔 실행한다(검사가 막아 줌).
-- 멈춤 검사(하나라도 걸리면 아무것도 쓰지 않음): 같은 slug 행 있음 · class 카테고리 고정 id 불일치 · 일반 등급 고정 id 불일치
--   · 정렬 번호 사용 중 · 들어간 행이 정확히 1행이 아님. programs 표를 잠근 뒤 검사하므로 동시에 다른 등록이 끼어들지 못한다.
-- 실행: Master 운영 DB 순번에서만(Claude-analysis는 실행하지 않음).
begin;
lock table programs in share row exclusive mode;
do $$
declare
  sort_v int := 10004;                                              -- SORT: 등록 직전 다시 읽어 확정
  cat_v uuid := '67e5f55d-ace2-4f5c-a797-3b4d14684d38';             -- class 카테고리(2026-12-17 운영 읽기)
  grade_v uuid := '861b7a37-d056-4404-80f5-85edb2e2ebff';           -- 일반 등급
  n int;
begin
  if exists (select 1 from programs where slug = 'class-video-effects') then
    raise exception '이미 class-video-effects 행이 있습니다 — 처음 등록이 아닙니다. 기존 행은 그대로 두고 다시 판단받으세요.';
  end if;
  if (select count(*) from categories where id = cat_v and slug = 'class') <> 1 then
    raise exception 'class 카테고리 고정 id가 맞지 않습니다 — 멈춥니다.';
  end if;
  if (select count(*) from member_grades where id = grade_v and name = '일반') <> 1 then
    raise exception '일반 등급 고정 id가 맞지 않습니다 — 다른 등급으로 바꾸지 말고 멈춥니다.';
  end if;
  if exists (select 1 from programs where sort_order = sort_v) then
    raise exception '정렬 번호 %는 이미 쓰이고 있습니다 — 비어 있는 다음 값을 다시 읽어 SORT 값을 바꾸세요.', sort_v;
  end if;

  insert into programs (category_id, required_grade_id, name, slug, short_desc, description, is_active, badges, sort_order, app_url, version)
  values (
    cat_v,
    grade_v,
    '영상효과 사전',
    'class-video-effects',
    '편집 PD가 쓰는 용어 196개를 실제 전·후 견본 영상으로 보고 배우고, 용어마다 AI 요청 문장을 바로 복사합니다',
    '<p><strong>🎓 점프 컷·J컷·더킹처럼 편집 PD가 쓰는 용어 196개를 전·후 견본으로 보고 배우는 사전입니다.</strong></p>'
    || '<p>🎬 컷 편집·자막·화면 움직임·전환·스티커·색·사운드 7갈래로 나뉘어 있고, 카드마다 효과를 넣기 전과 넣은 뒤를 나란히 재생해 차이를 눈과 귀로 확인합니다. 52개는 화면에서 바로 움직이는 미리보기로 보여 줍니다.</p>'
    || '<p>✏️ 마음에 드는 용어는 «내 내용 넣기»에 파일 이름·시간·글자를 채우면 그대로 AI에게 줄 요청 문장이 완성되고, 복사 버튼 한 번으로 가져갑니다.</p>'
    || '<p>🔗 내 영상에 실제로 넣고 싶으면 카드의 «내 영상에 넣기»로 영상 편집 사전에 같은 효과를 열어 내 영상용 프롬프트로 이어 갈 수 있고, «따라 만들기»에서는 남의 영상을 보고 내 명령문을 뽑는 순서를 배웁니다.</p>'
    || '<p>📋 요청 문장은 클로드 코드·코덱스 같은 회원 본인의 AI 도구에 붙여 넣어 씁니다. 이 프로그램 자체는 AI를 부르지 않으며, AI 사용 비용은 회원 본인이 쓰는 AI 서비스 요금제를 따릅니다.</p>',
    true,
    array['free', 'new'],
    sort_v,
    'https://class-video-effects.buylife.xyz',
    'v1.01'
  );
  get diagnostics n = row_count;
  if n <> 1 then raise exception '들어간 행이 %행입니다(1행이어야 함) — 되돌립니다.', n; end if;
end $$;
commit;
-- 확인: select name, is_active, badges, sort_order, version, app_url from programs where slug='class-video-effects';  (1행, sort_order 10004)
--       활성 요금제 0개 → 상세에 가격·결제 칸 없음
