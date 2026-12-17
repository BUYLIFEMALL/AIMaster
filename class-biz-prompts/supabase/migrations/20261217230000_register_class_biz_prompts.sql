-- 바이브코딩 업종별 프롬프트 신규 등록 — programs 1행만 만든다(요금제 쓰기 없음, 영상효과 프롬프트와 같은 방식).
-- 2026-12-17 주인님 지시 「edu.aiacademykim.co.kr/biz/ 자세히 분석한 후 AI Class 쪽에 백업 복원」, 이름 확정 「바이브코딩 업종별 프롬프트」.
-- 정렬 번호: 10005(12-17 밤 운영 읽기 최댓값 10004). 실행 직전 `select sort_order from programs order by sort_order desc limit 3;`으로
--   다시 읽고, 10005가 이미 쓰였으면 아래 SORT 값 한 곳만 바꿔 실행한다(검사가 막아 줌).
-- 멈춤 검사(하나라도 걸리면 아무것도 쓰지 않음): 같은 slug 행 있음 · class 카테고리 고정 id 불일치 · 일반 등급 고정 id 불일치
--   · 정렬 번호 사용 중 · 들어간 행이 정확히 1행이 아님. programs 표를 잠근 뒤 검사한다.
-- 실행: Codex-master 운영 DB 순번에서만.
begin;
lock table programs in share row exclusive mode;
do $$
declare
  sort_v int := 10005;                                              -- SORT: 등록 직전 다시 읽어 확정
  cat_v uuid := '67e5f55d-ace2-4f5c-a797-3b4d14684d38';             -- class 카테고리(2026-12-17 운영 읽기)
  grade_v uuid := '861b7a37-d056-4404-80f5-85edb2e2ebff';           -- 일반 등급
  n int;
begin
  if exists (select 1 from programs where slug = 'class-biz-prompts') then
    raise exception '이미 class-biz-prompts 행이 있습니다 — 처음 등록이 아닙니다. 기존 행은 그대로 두고 다시 판단받으세요.';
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
    '바이브코딩 업종별 프롬프트',
    'class-biz-prompts',
    '예약창·운영 대장을 가게 스타일별 샘플 화면으로 보고, 빈칸만 바꿔 AI에게 첫 화면을 맡기는 프롬프트',
    '<p><strong>🗂 업종 이름이 아니라 «일을 받는 방식(스타일)»으로 골라, 내 가게 첫 화면을 AI에게 맡기는 프롬프트 사전입니다.</strong></p>'
    || '<p>📅 예약·접수 묶음은 줄 서기·회차 자리·날짜와 수량·신청 집계·방문 시간대·대여 중복 금지·상담 진료 일곱 가지 스타일을 손님 화면과 사장님 화면이 함께 있는 가상 샘플로 보여 줍니다.</p>'
    || '<p>📒 운영 대장 묶음은 명부·공개 2면·대장·승인·계산·주기 여섯 스타일을 담았고, AI 에이전트용과 앱 빌더용 프롬프트를 따로 주며 «뒷면 붙이기»로 로그인과 사장·직원 등급까지 이어 갑니다.</p>'
    || '<p>✏️ 스타일을 고른 뒤 «내 가게 값» 칸에 가게 이름·전화·쉬는 날 같은 값을 채우고 복사하면, 대괄호 빈칸이 바뀐 프롬프트가 완성됩니다. 파일로 내려받을 수도 있습니다.</p>'
    || '<p>📋 프롬프트는 클로드 코드·코덱스·구글 AI 스튜디오 같은 회원 본인의 AI 도구에 붙여 넣어 씁니다. 이 프로그램은 AI를 부르지 않고, 기본 프롬프트에는 결제·문자 발송을 넣지 않고(로그인과 사장·직원 등급은 «뒷면 붙이기»에서 따로 안내합니다), 샘플 화면은 모두 가상입니다.</p>',
    true,
    array['free', 'new'],
    sort_v,
    'https://class-biz-prompts.buylife.xyz',
    'v1.01'
  );
  get diagnostics n = row_count;
  if n <> 1 then raise exception '들어간 행이 %행입니다(1행이어야 함) — 되돌립니다.', n; end if;
end $$;
commit;
-- 확인: select name, is_active, badges, sort_order, version, app_url from programs where slug='class-biz-prompts';  (1행)
--       활성 요금제 0개 → 상세에 가격·결제 칸 없음
-- 썸네일: public/thumbs/biz.jpg(원본 그림)를 관리자 프로그램 편집 화면에서 올린다.
