-- 영상 편집 주문서 신규 등록 승인 입력 R5 — 2. 처음 등록 한 행(요금제 쓰기 없음). programs 1행만 만든다.
-- 조건: 1번 점검에서 program 0행, category_class 1, 일반 등급 id 1행. 하나라도 다르면 실행하지 않는다(아래 검사가 오류로 멈춤).
begin;
do $$
begin
  if exists (select 1 from programs where slug = 'class-video-order') then
    raise exception '이미 class-video-order 행이 있습니다 — 처음 등록이 아닙니다. 기존 행은 그대로 보존하고, 진행 여부를 다시 판단받으세요(이 입력으로는 아무것도 쓰지 않음).';
  end if;
  if (select count(*) from categories where slug = 'class') <> 1 then raise exception 'class 카테고리가 1개가 아닙니다.'; end if;
  if not exists (select 1 from member_grades where id = '861b7a37-d056-4404-80f5-85edb2e2ebff') then raise exception '일반 등급(id 861b7a37-d056-4404-80f5-85edb2e2ebff)이 없습니다 — null 이나 다른 등급으로 바꾸지 말고 멈춥니다.'; end if;
end $$;

insert into programs (category_id, required_grade_id, name, slug, short_desc, description, is_active, badges, sort_order, app_url, version)
values (
  (select id from categories where slug = 'class'),
  '861b7a37-d056-4404-80f5-85edb2e2ebff'::uuid, -- 일반 등급 고정 id(근거: EVIDENCE_R5.md)
  '영상 편집 주문서',
  'class-video-order',
  '내 영상에 넣을 자막·틀·효과를 시간마다 골라 AI에게 줄 편집 주문서를 만들어요',
  '<p><strong>🎬 내 영상과 자막을 넣고 시간을 찍어, AI 영상 도구에 그대로 붙여 넣을 편집 주문서를 만드는 프로그램입니다.</strong></p>'
  || '<p>🎞️ 영상(mp4)과 자막(SRT)을 끌어다 놓으면 자막 줄마다 시간이 잡히고, 시작·끝을 찍거나 자막 줄의 «+주문»으로 효과를 넣을 자리를 정합니다. 영상은 업로드되지 않고 내 브라우저 안에서만 열립니다.</p>'
  || '<p>📺 방송 화면 틀·예능 자막 67가지, 모션그래픽 144가지, 컷·줌·전환·색·소리 편집 효과 196가지를 한 창에서 고르고, 내 영상 장면 위에 내가 적은 글자로 바로 미리 봅니다.</p>'
  || '<p>✨ 자막을 읽고 «여기엔 이런 효과»를 추천하고, 말 없는 구간은 무음 삭제·점프 컷을 권합니다. 장면의 배경·옷 색을 뽑아 틀 색도 맞춥니다.</p>'
  || '<p>📋 완성된 주문서를 복사해 클로드 코드·코덱스 같은 내 AI 도구에 붙여 넣으면 한 건씩 만들어 줍니다. AI 호출 비용은 회원 본인이 쓰는 AI 서비스 요금제를 따르며, 이 프로그램 자체는 AI를 부르지 않습니다.</p>',
  true,
  array['free', 'new'],
  (select coalesce(max(sort_order), 0) + 1 from programs),
  'https://class-video-order.buylife.xyz',
  'v1.01'
);
commit;
-- 확인: select name, is_active, badges, version from programs where slug='class-video-order';  (1행)
--       활성 요금제 0개 → 상세에 가격·결제 칸 없음
