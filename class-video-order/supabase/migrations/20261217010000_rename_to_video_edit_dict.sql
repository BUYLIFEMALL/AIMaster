-- 영상 편집 주문서 → 영상 편집 사전 (R5, 2026-12-17 주인님 지시). programs 한 행의 이름·한 줄 소개·상세 설명·버전만 바꾼다.
-- 조건: id 0057f946-56f4-47bf-bcea-688445727222, 현재 이름 「영상 편집 주문서」, 버전 v1.01. 다르면 0행으로 끝나고 아무것도 바꾸지 않는다. 실행은 앱 v1.02 배포 Ready 뒤 Master.
update programs set
  name = $cvo$영상 편집 사전$cvo$,
  short_desc = $cvo$내 영상에 넣을 자막·틀·효과를 시간마다 골라 AI에게 줄 편집 사전을 만들어요$cvo$,
  description = $cvo$<p><strong>🎬 내 영상과 자막을 넣고 시간을 찍어, AI 영상 도구에 그대로 붙여 넣을 편집 사전을 만드는 프로그램입니다.</strong></p><p>🎞️ 영상(mp4)과 자막(SRT)을 끌어다 놓으면 자막 줄마다 시간이 잡히고, 시작·끝을 찍거나 자막 줄의 «+주문»으로 효과를 넣을 자리를 정합니다. 영상은 업로드되지 않고 내 브라우저 안에서만 열립니다.</p><p>📺 방송 화면 틀·예능 자막 67가지, 모션그래픽 144가지, 컷·줌·전환·색·소리 편집 효과 196가지를 한 창에서 고르고, 내 영상 장면 위에 내가 적은 글자로 바로 미리 봅니다.</p><p>✨ 자막을 읽고 «여기엔 이런 효과»를 추천하고, 말 없는 구간은 무음 삭제·점프 컷을 권합니다. 장면의 배경·옷 색을 뽑아 틀 색도 맞춥니다.</p><p>📋 완성된 사전을 복사해 클로드 코드·코덱스 같은 내 AI 도구에 붙여 넣으면 한 건씩 만들어 줍니다. AI 호출 비용은 회원 본인이 쓰는 AI 서비스 요금제를 따르며, 이 프로그램 자체는 AI를 부르지 않습니다.</p>$cvo$,
  version = $cvo$v1.02$cvo$,
  updated_at = now()
where id = $cvo$0057f946-56f4-47bf-bcea-688445727222$cvo$::uuid and slug = $cvo$class-video-order$cvo$ and name = $cvo$영상 편집 주문서$cvo$ and version = $cvo$v1.01$cvo$;
-- 확인: select name, version, short_desc from programs where slug = $cvo$class-video-order$cvo$;  → 영상 편집 사전 · v1.02 (1행)
