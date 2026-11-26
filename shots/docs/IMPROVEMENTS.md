# `shots` (YOUTUBE Shots 자동화) 개선 제안서 (v1.44)

## 2026-11-26 v1.52 배포 기록·공용 DB 순번 대조

- 운영 v1.52는 11-24 배포 `shots-azegwtnkb`로 기록돼 있다. 고정 검수판 `f96032e4c`는 버전 기록 `c7ec72c36`의 조상이다. 기존 운영 0078 이력은 `20261124075515`이며, Facebook 로그인 구성 ID용 0079는 승인 경로·중앙 0077 선행 순번·독립 검수 결과 확인 대기다. [대조 결과](../../.ai/results/SHOTS-V152-RELEASE-CC-MOVIE-01.md)

## 2026-11-26 수동 Perplexity 수집 2차 (미배포)

- `CC-MOVIE-01` · Master `msg_a145e2f17d31` · 기준 앱 `9adc4cb8b`. 후보 화면의 첫 서버 응답은 정적 화면, 계정을 대조할 식별자와 갱신 번호만 전달한다. 브라우저 확인 뒤 `/api/candidates/snapshot`에서 로그인·이용 권한·기대 회원 일치를 확인하고 후보·영상 연결·키 등록 상태·NewsBlur 정보를 캐시 없이 읽는다. 키 원문, NewsBlur 비밀번호·세션 쿠키는 응답에 담지 않는다.
- 수동 Perplexity 서버 액션도 기대 회원을 본인 키 조회 전에 확인한다. 계정 변경·로그아웃 시 화면과 이전 응답을 버리고, 같은 회원의 토큰 갱신 시에는 입력을 유지한다. 후보 화면의 설정 링크에서 같은 탭·같은 회원의 주제만 30분 동안 보관하고, 복귀 시 한 번 복원한다. 다시 수집하려면 회원이 직접 눌러야 한다.
- 기존 HTTP·RSS 액션, Sonar Pro→GPT-4o-mini 및 저장 흐름을 유지했다. 초기 서버 JSX·HTML, API 보호, 전환과 설정 복귀의 로컬 모의 22/22, 전체 82/82, 타입·린트·공용 사본 34/34 통과. 실제 Next Flight·브라우저·회원 확인은 별도 검수 범위다.

## 2026-11-26 수동 Perplexity 수집 1차 (미배포)

- `CC-MOVIE-01` · Master `msg_5d5708f9129d` · 기준 앱 트리 `461632a3`. 수집 전에 회원 본인의 Perplexity와 OpenAI 키를 확인한다. 두 키가 갖춰지면 기존 Sonar Pro 검색 → GPT-4o-mini 후보 최대 5개 → 회원 후보 목록 저장 순으로 동작한다.
- Perplexity의 실패는 공용 오류 분류에 따라 안내한다. 검색·후보 생성·저장의 내부 오류 원문은 화면이나 로그에 남기지 않는다. 형식이 잘못된 후보는 저장 전에 멈춘다. 기존 이용권 리다이렉트와 HTTP·RSS 구조화 동작을 보존했다.
- 모의 시험 `tests/perplexityManualCollection.test.mjs`에서 수정 전 OpenAI 키 누락에도 Sonar 검색을 하는 사례와 오류 원문 노출을 재현했다. 수정 후 국소 8/8·전체 68/68, 타입·린트·공용 오류 사본 검사 통과. 계정 전환 및 설정 왕복에서 주제를 복원하는 동작은 2차 범위다.

> **✅ 배포됨(운영 v1.52(2026-11-24)에 포함 — 2026-11-25 영상 담당이 커밋이 배포 버전 커밋의 조상인지 대조) · 원래: 미배포 대기 — Gemini Omni 1.2 전환 대비 (2026-11-24, 영상 담당 `CC-MOVIE-01`)**: 구글이 12-03부터 `gemini-omni-1.1-flash` 요청을 1.2로 자동 연결·1.2 단가로 청구합니다(공식 Omni 문서). 1.2는 길이를 `response_format.duration`("5s")으로 받고 **빠지면 10초로 만들어** 5초를 골라도 10초 값이 나갈 수 있어, 공용 기준 `videoModels.ts`·`videoProviders.ts`를 미리 바꿨습니다 — 기본 모델 1.2·단가 $0.07/초, 1.2 요청에 `duration` 추가(1.1 요청은 예전 그대로), 예전 1.1 이름은 `OMNI_LEGACY_ID`로 찾아도 1.2 줄로 연결(저장된 프로젝트 보호). 이 프로그램 사본도 기준과 같게 맞췄습니다. 시험·tsc 통과. **배포 전 조건**: 시험 계정 본인 Gemini 키로 1.2 실제 요청 1회(5초, 약 $0.35·500원 — 주인님 승인 뒤)로 길이·청구 확인. 12-03 전에 배포해야 효과가 있습니다.

> **✅ 배포됨(운영 v1.52(2026-11-24)에 포함 — 2026-11-25 영상 담당이 커밋이 배포 버전 커밋의 조상인지 대조) · 원래: 미배포 대기 — Seedance 1.5 Pro 목록 제거 (2026-11-24, 영상 담당 `CC-MOVIE-01`)**: 공용 기준 `ai-video-studio/lib/video/videoModels.ts`(`video-models`)에서 fal **Seedance 1.5 Pro** 줄을 뺐습니다 — fal 모델 페이지에 「2026-11-11 제거·API 요청 불가」 공지(영상 담당 확인). 그 자리에 주석만 남김(이전 Kling v2.1 제거와 같은 방식). 이 프로그램 사본도 기준과 같게 맞췄습니다. 시험·tsc 통과. 화면에서 이 모델이 사라지는 것 말고는 바뀌는 점 없음. 다음 배포 때 함께.

> **✅ 배포됨(운영 v1.52(2026-11-24)에 포함 — 2026-11-25 영상 담당이 커밋이 배포 버전 커밋의 조상인지 대조) · 원래: 미배포 대기 공용 사본 (2026-11-16, 영상 담당 `claude-win-video` MOV-20261116-05, `4936c5e72`)**: 공용 `browser-mp4-encoder`의 「파일로 바로 저장」(`encodeMp4ToFile`)에 그래픽 가속 멈춤 시 같은 파일로 기본 방식 1회 다시 쓰기(선택 `reopenStream`) 추가. 이 프로그램은 `encodeMp4ToFile`을 부르지 않아 **동작 변화 없음**(사본 동기화만). 시험 `shorts-onestop-studio/tests/mp4FileFallback.test.ts` 7/7·tsc 통과, 실제 브라우저 미검수(음악 담당 독립 검증 예정). 다음 배포 때 함께(이것만으로 배포·버전 올리지 않음).

> **✅ 배포됨 v1.51 (2026-11-14 `shots-3w5bgz2bb`) — 백로그 6 「모든 장면 영상으로」 (영상 담당 `claude-win-video`)** · 운영 확인: 상자·5개 약 $2.50·확인 창·취소(유료 실행 안 함), 공용 인코더 안정화도 함께: 스크립트 화면 장면 목록 위 상자(`src/components/candidates/SceneVideoBatch.tsx`). 이미지가 있고 영상이 없는 장면을 모델·길이·이어지게를 골라 **합계 금액을 먼저 보여 주고 「확인하고 시작」을 눌러야** 시작 → 한 장면씩 차례로 기존 `/api/video/scene` submit → 15초마다 check(최대 10분) → 다음 장면. 동시 실행 없음 · 자동 다시 보내기 없음 · 멈추기(지금 장면 끝난 뒤) · 실패 목록 + 「실패한 장면만 다시」(다시 확인 거침) · 작업 번호는 장면 카드와 같은 `localStorage` 칸이라 창을 닫아도 카드가 이어서 확인. 끝나면 화면을 새로 읽고 영상이 생긴 장면 카드는 다시 그림(`ScriptEditor` key). 순서 로직 `src/lib/sceneBatch.ts`, **가짜 응답 시험** `tests/sceneBatch.test.mjs` 5개(주인님 11-12 결정: 유료 실제 시험 안 함 — 회원이 처음 쓸 때 오류가 나면 그때 시험). 전체 시험 34·tsc·build 통과. 린트 경고 1건(`SceneVideoBox` 36번째 줄 효과 안 setState)은 원래 있던 것.

> **✅ 30일 정리 첫 실행 확인 (2026-11-13 영상 담당 `claude-win-video`)**: 03:30:17 KST `/api/cron/cleanup-videos` 실행(오류 없음), 대본 0·후보 0 삭제. 30일 지난 일반 회원 행 2개는 설계대로 보호 — 대본은 장면 수정일 10-22(기준 10-14보다 최근), 후보는 그 대본이 사용 중. 대본은 2026-11-21 이후 정리 예정. 조회는 읽기 전용(DB·Vercel 로그).

> **✅ U10 실제 확인 (2026-11-12, 영상 담당 `claude-win-video`)**: 시험 계정 `buylifemall@naver.com`으로 「책 찾기」 영상을 **비공개**로 올림(유튜브 `sn3IbOjgVy8`, 주인님 채팅 승인, 게시글은 직접 입력·AI 호출 없음) → 「올린 기록」 옆 「📨 업무 워크스페이스로」 → 「받은 업무로 보냈습니다」 → 워크스페이스 받은 업무에 상태 올림·비공개·발행 주소가 담긴 항목 도착 → 「📅 콘텐츠 캘린더에 넣기」 → 「콘텐츠 캘린더」 표에 날짜 11-12·유튜브·발행 주소 행 확인. 남은 점: 받은 업무·캘린더의 「보낸 프로그램」이 `auto-shorts-posting`으로 표시(워크스페이스 담당 몫 — 받은 업무 쪽은 미배포 이름표에 이미 있음, 캘린더 쪽 `workInboxCsv.ts` `PROGRAM_LABEL`은 빠짐, `ai-work-workspace/docs/IMPROVEMENTS.md`에 요청). 시험 영상은 유튜브 스튜디오에서 지워도 됩니다(받은 업무·캘린더 행은 남음).

> **✅ 배포됨 v1.49 (2026-11-12 `shots-ppso8bsvk`, 영상 담당 `claude-win-video`, 플랜 `docs/PLAN_20261112_BACKLOG_8.md`)**: 백로그 1 「장면 순서 바꾸기」 — 장면 카드 머리줄 「▲ 위로·▼ 아래로」(휴대폰에서도 정확히 누를 수 있게 끌어 놓기 대신 버튼). 이웃 장면과 `segment_index` 맞바꿈(한쪽을 잠시 음수로 옮겨 겹침 제약이 있어도 안전), 대사·이미지·장면 영상이 함께 옮겨감. `src/lib/segmentOrder.ts`(시험 `tests/segmentOrder.test.mjs` 2), `moveSegmentAction`. 시험 24·tsc 통과. **백로그 7 「렌더링 중 미리보기」**: 브라우저 MP4 만들기 진행 칸 아래에 지금 그리는 장면 사진과 「장면 3/6 그리는 중」 — `src/lib/render/story.ts`에 선택 콜백 `onScene`(장면이 바뀔 때만), 공용 인코더(`mp4Encoder.ts`)는 그대로. tsc 통과. **백로그 3 「썸네일 만들기」**: 대본 화면 렌더 영역 아래 「🖼️ 썸네일 만들기 (무료)」 — 장면 사진 고르기 + 제목(30자, 길면 두 줄) → 1280×720 PNG 내려받기, AI 호출·서버 저장 없음(`src/components/candidates/ThumbnailMaker.tsx`, 줄나누기 `src/lib/thumbText.ts` 시험 3). 유튜브 업로드 때 썸네일로 자동 지정은 아직 안 함. 시험 27·tsc 통과.

> **📨 [영상 담당께 · 2026-11-12 업무 워크스페이스 담당(workspace, `claude-win-20261025-workspace`) 요청] 유튜브 발행 기록을 워크스페이스 「📅 콘텐츠 캘린더」로 보내는 칸 확인**
> - 무엇: 워크스페이스 U10(발행 기록 모으기)에서 유튜브만 빠져 있습니다. 블로그·인스타·쓰레드처럼 결과 화면에 「📨 업무 워크스페이스로 보내기」 버튼을 달려면, **유튜브에 올린 한 건의 기록이 어느 표·어느 칸에 있는지** 정해 주셔야 합니다(플랜 `ai-work-workspace/docs/PLAN_20261106_U10_CONTENT_CALENDAR.md` §2·§3-3).
> - 필요한 값: 제목 · 상태(초안/예약/발행됨/실패) · 예약 시각 · 발행 시각 · 영상 주소(`https://youtu.be/…`) · 회원 `user_id`.
> - 확인한 저장 위치: `shorts_videos`(제목 `title`) + `youtube_uploads`(jsonb, 최근 10개 `videoId`·`url`·`privacy`·`publishAt`·`at`), 업로드 코드 `src/lib/actions/youtube.ts`. 버튼 자리 후보: 대본 상세 `/scripts/[id]`의 올리기 칸(`src/components/candidates/PostingSection.tsx`).
> - 진행: 저장 위치는 workspace 세션이 코드로 직접 확인함(2026-11-12) — 담당께서 답하실 것은 없고, **이 폴더를 작업 중이면 workspace 세션에 알려만 주세요**(겹치지 않게 시점을 맞춤). 구현은 주인님 확인 뒤 workspace 세션이 하고, 배포는 이 폴더의 다음 배포 때 함께 나갑니다.
> - **↩️ 영상 담당 답 (2026-11-12, `claude-win-video`)**
>   ① 표 `shorts_videos`(회원 `user_id`), 한 행 = 대본 1개. 제목 `title` · 상태 `youtube_status`(`posting` 올리는 중 / `posted` 올림 / `failed` 실패, 비어 있으면 초안) · 가장 최근 업로드 `youtube_video_id`·`youtube_video_url` · 올린 기록 `youtube_uploads`(jsonb 배열, 최근 것이 앞·최대 10개: `videoId`·`url`·`privacy`·`publishAt`·`at`). **`youtube_uploads` 쓰셔도 됩니다.** 예약 = `publishAt`이 있는 항목(그때 `privacy`는 `private`), 발행 시각 = 예약이면 `publishAt`, 아니면 `at`. 쓰는 곳 `src/lib/actions/youtube.ts` 323~335행.
>   ② 버튼 화면: 대본 상세 `src/app/(dashboard)/scripts/[id]/page.tsx` 안의 업로드 영역 `src/components/candidates/PostingSection.tsx`(업로드 기록이 보이는 곳 옆).
>   ③ 지금 이 폴더 작업 중입니다(백로그: 장면 순서·렌더링 미리보기·썸네일, `docs/PLAN_20261112_BACKLOG_8.md`). 겹치지 않게 **새 파일(`src/app/api/work-inbox/route.ts`, `src/lib/workInbox.ts` 사본)만 만들어 주시고, `PostingSection.tsx` 버튼은 제가 붙이겠습니다** — 만드신 뒤 이 칸에 한 줄 남겨 주세요.
> - **✅ workspace 처리 (2026-11-12)**: 새 파일만 만들었습니다 — `src/app/api/work-inbox/route.ts`(POST `{ id: 대본 id, videoId?: 유튜브 id — 없으면 가장 최근 }`, 회원 본인 행을 다시 읽음) · `src/lib/workInbox.ts`(공용 사본) · `src/lib/youtubeInboxContent.ts`(+ `tests/youtubeInboxContent.test.mjs` 2개) · **버튼 컴포넌트 `src/components/candidates/SendToWorkspaceButton.tsx`**(`<SendToWorkspaceButton videoId={video.id} youtubeId={u.videoId} />` — 「올린 기록」 줄마다 붙이시면 됩니다). 기존 파일은 **`src/types/database.types.ts`에 공용 표 `work_inbox` 형식만 덧붙임**(사본 타입 검사용, 다른 줄 변경 없음). 시험 29·tsc·로컬 빌드 통과. 배포는 담당의 다음 배포(v1.49) 때 함께 — 버전 그대로.
> - **✅ 영상 담당 버튼 붙임 (2026-11-12, `claude-win-video`)**: `src/components/candidates/PostingSection.tsx` 「올린 기록」 줄마다 `<SendToWorkspaceButton videoId={video.id} youtubeId={u.videoId} />`. tsc·시험 29 통과. **v1.50 배포 완료**(2026-11-12, `shots-or7w3aqvl`, 비로그인 401·다른 출처 403 확인). 배포 뒤 시험 계정으로 보내기 → 받은 업무 → 캘린더 확인 필요.

> **✅ v1.48 배포 완료(2026-11-12, `shots-607ynfsog`) — 대본·주제 후보 행 30일 정리 (2026-11-11 영상 담당 `claude-win-video`, 주인님 지시)**: 정리 크론(`src/app/api/cron/cleanup-videos/route.ts`)이 파일에 더해 대본(`shorts_videos`, 대본·장면 모두 30일 넘게 안 고친 것)과 주제 후보(`shorts_candidates`, 남은 대본이 쓰지 않는 것)를 발행 여부와 상관없이 지움. 대본을 지울 때 장면·배경음악 행과 우리 저장소(`shots-bgm`)의 배경음악 파일도 함께 지움. `retention_exempt` 제외, `?dry=1`은 세기만. 판정 `src/lib/retentionRows.ts`, 시험 `tests/retentionRows.test.mjs`(전체 22 통과), 매뉴얼 보관 문구, 저장공간 위젯 한 줄. 2026-11-11 읽기 전용 미리 세기: 대본 2/7·후보 10/31이 대상. 다음 배포 때 v1.48로.
> **⛔ 대체됨 — 주인님 2026-11-11 최종 규칙(발행 여부와 상관없이 30일, `retention_exempt` 제외)으로 바뀌어 이 요청은 하지 않음. 적용: shots v1.48(2026-11-12)** · ~~**🗓️ 보관 규칙 「발행 1년 · 생성만 30일」 적용 요청~~ — 영상 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시)**: 업로드 기록(`youtube_video_id`·`youtube_uploads`)이 있는 영상 파일을 1년 보관할지 **주인님 결정 대기**(용량) — 결정 뒤 `src/app/api/cron/cleanup-videos/route.ts` 조건 수정. 관리자·시험 계정(`retention_exempt`) 열외 유지. 다음에 이 프로그램을 손댈 때 적용하고, 끝나면 `docs/TOP_RULE_PERSONAL_ACCOUNT_API.md` §8 「모든 발행형 프로그램 공통」 줄 비고에 「적용: shots vX.YY(날짜)」를 적어 주세요. 전체 표·공통 주의: `docs/HANDOFF_20261111_RETENTION_PUBLISH_1Y.md`
> **❌ 위 「발행 1년」 요청 취소 (2026-11-11 주인님 최종 결정, 세션 `claude-win-rea`)**: 일반 회원은 **발행 여부와 상관없이 30일**, 연장은 **저장 구독·등급·관리자 지정**으로 DB가 자동 처리한다(연장 회원은 `profiles.retention_exempt`가 매일 자동으로 켜짐, 기간 초과 파일은 메인 사이트 중앙 정리). **이 프로그램의 30일 정리 코드는 지금처럼 「`retention_exempt` 회원 제외」만 유지하면 되고 발행 1년 조건을 넣지 않는다.** 근거: `docs/TOP_RULE_PERSONAL_ACCOUNT_API.md` §0 ⚠️ 최종 개정, `docs/PLAN_20261111_MEMBER_STORAGE_QUOTA.md`.
> **🗓️ 결정 반영(2026-11-11 주인님)**: **영상·음악 파일은 유튜브 등에 업로드해도 30일 뒤 지운다**(「데이터 용량의 크기상 오래보관 못해」, 관리자·시험 계정 열외 그대로). 위 요청 중 「영상·음원 파일 1년」 부분은 취소 — 1년은 대본·제목·업로드 기록 같은 글·기록 항목에만 적용. 상세: `docs/HANDOFF_20261111_RETENTION_PUBLISH_1Y.md` §3 영상·음악.

## 1. 프로그램 로직 및 기능 개선
- **배포 완료(2026-11-03 v1.45, 원래 2026-10-29 커밋 `7da2cb688`)**: DUP-4 유튜브·인스타 업로드 중복 방지 — 서버 조건부 선점, 불확실 결과는 `posting` 유지 → 10분 뒤 「확인 필요」, 다시 올리기는 회원 확인 창. 플랜 `docs/PLAN_20261029_DUP4_UPLOAD_CLAIM.md`. 남은 일: 다음 배포 뒤 크롬에서 확인 창·배지 모양 확인.
- **WebCodecs 렌더링 세션 로컬 스토리지 캐싱**: 브라우저 탭을 닫거나 실수로 새로고침하더라도 이미 다운로드된 나레이션 오디오와 나노바나나 이미지를 IndexedDB에 보존하여 중복 결제 및 재생성 방지.
- **다중 해상도 지원 (1080×1920 세로 & 1920×1080 가로)**: 현재 9:16 쇼츠 전용에서 16:9 롱폼 및 1:1 인스타그램 피드 비율 변환 프리셋 추가.
- **Suno AI 템포 싱크**: BGM 비트의 드롭 타이밍과 장면 전환 시점을 자동으로 일치시키는 오디오 BPM 분석기 연동.

## 2. 사용자 인터페이스/UI 가독성, 사용편리성 개선
- **시퀀서 타임라인 드래그 앤 드롭**: 6개 씬의 순서를 마우스로 자유롭게 끌어다 바꿀 수 있는 인터랙티브 타임라인 드래그 기능.
- **모바일 뷰포트 반응형 최적화**: 스마트폰 환경에서 상단 OSD 배너와 3D 엠보싱 버튼의 터치 패딩 최적화.
- **렌더링 실시간 비디오 프리뷰어**: WebCodecs 인코딩 중 캔버스 화면을 실시간으로 미리보기할 수 있는 미니 모니터 창 탑재.

## 3. 현재 만들어져 있는 다른 자동화 프로그램과의 연계 가능한 기능
- **`shorts-onestop-studio` / `shorts-viral-studio` 연계**: 본 프로그램에서 수집된 바이럴 토픽 및 작성된 6씬 대본을 원스톱 쇼츠 및 떡상 분석 스튜디오로 1클릭 전송.
- **`suno-automation` 연계**: Suno 음악 자동화 프로그램에서 생성된 고음질 커스텀 트랙을 바로 가져와 본 쇼츠의 배경음악으로 매핑.
- **`naver-blog-allinone` / `blog-workroom` 연계**: 블로그에 작성된 인기 글 내용을 6장면 쇼츠 시나리오로 원클릭 변환하여 블로그-유튜브 크로스 채널 확장 파이프라인 구축.

## 4. 타 프로그램 탐색 기반 개선 제안
- **`shorts-onestop-studio`**: 현재 클래식 콘솔 테마를 사용 중이므로, 본 프로그램의 헐리우드 시네마틱 네온 REC 스타일 또는 비선택 시안 2(사이버네틱 펄스 타임라인 다크)를 적용하여 영상군 프로그램 간의 패밀리 룩 완성 추천.
- **`suno-automation`**: 음악 파형(Waveform) 시각화 및 멀티트랙 타임라인이 강조된 시안 2(사이버네틱 펄스 타임라인 다크) 템플릿 도입 제안.

> **✅ 처리됨(2026-11-01 주인님 A안 결정, 문구 수정 `b16550ad4`, shots v1.45 배포에 함께 나감) —** ~~2026-11-01 미처리 인수인계:~~ API 키 「암호화」 문구가 실제와 다를 수 있음, 주인님 결정 대기. 상세: [`docs/HANDOFF_20261101_MVS_DEPLOY_AND_API_KEY_WORDING.md`](../../docs/HANDOFF_20261101_MVS_DEPLOY_AND_API_KEY_WORDING.md)

## 2026-11-10 무료음악 곡을 같은 영상에 다시 보내면 곡 목록·저장 파일이 쌓임 ([역할: workspace] Admin PC 실물 시험 중 발견)
- `src/lib/actions/fmsBgm.ts` `finishFmsBgmUploadAction`이 받을 때마다 새 `shorts_bgm_tracks` 행과 새 파일을 만듦(같은 곡 검사 없음). 제안: 같은 영상에 같은 「(AI 무료음악)」 곡이 있으면 선택만 하고 새 파일은 지우기. 상세: [`../../free-music-studio/docs/HANDOFF_20261109_SHORTS_BGM_FROM_FMS.md`](../../free-music-studio/docs/HANDOFF_20261109_SHORTS_BGM_FROM_FMS.md) 18절. 상태: ✅ 처리(2026-11-10 [역할: video] `claude-win-video`, 커밋 `f39885773`, **v1.47 배포됨** 2026-11-10 `shots-bdcid4dpl`). 같은 영상에 제목·길이가 같은 무료음악 곡이 있으면 새 행을 넣지 않고 그 곡을 선택, 방금 올린 파일은 지움(`findSameFmsTrack`, 시험 1개 추가 — 전체 18개 통과). 곡 번호는 무료음악 쪽이 보내지 않아 길이로 대신 구분. 시험 흔적: 시험 계정 영상 `06cfbbe7…`의 시험 곡 1개(행·파일) 삭제(주인님 승인), 쇼츠 원스톱 대본 「가을 캠핑서…」 배경음악은 원래 값 기록이 없어 그대로 둠(주인님 동의).

- **✅ 배포됨(운영 v1.52(2026-11-24)에 포함 — 2026-11-25 영상 담당이 커밋이 배포 버전 커밋의 조상인지 대조) · 원래: 미배포 대기(2026-11-20, 영상 담당 `claude-win-video`, MOV-SHOTS-AVS-LOGIN-PREP)**: 로그아웃 `signOut({ scope: "local" })`(`src/lib/actions/auth.ts`, 비밀번호 재설정 화면 없음) + 서버 Supabase `User-Agent` 전달(`src/lib/supabase/server.ts`) — `docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md`. `tsc` 0·시험 34/34·`pending-check` 공통 경고 0. 다음 배포 때 함께(공용 인코더 사본·Next 16.4.6 승인 대기와 같은 묶음 권장).

- **✅ 배포됨(운영 v1.52(2026-11-24)에 포함 — 2026-11-25 영상 담당이 커밋이 배포 버전 커밋의 조상인지 대조) · 원래: 미배포 대기(2026-11-20, 영상 담당 `claude-win-video`, MOV-SHOTS-BGM-VOLUME)**: 「브라우저에서 만들기」에 「배경음악 크기」 슬라이더(0~100%, 0.05 단위, 기본 50% = 예전 고정값). 배경음악을 고른 경우에만 보임. 0%는 음악 파일을 받지도 섞지도 않는 진짜 음소거. 숫자가 아닌 값(빈 값·null·글자)은 기본 50%(빈 값이 0으로 바뀌어 몰래 음소거되지 않게). 목소리 구간 자동 낮춤(공용 인코더 DUCK 0.35)·목소리 크기·공용 인코더 사본은 그대로. 순수 함수 `src/lib/render/bgmVolume.ts`, 연결 `src/lib/render/story.ts`·`BrowserRenderPanel.tsx`. 시험 `tests/bgmVolume.test.mjs` 7/7, 전체 41/41, `tsc` 0. 백로그(v1.44 기준)를 실제 상태로 정리 — 순서 바꾸기·렌더 미리보기·모든 장면 영상화는 이미 있었음. 미확인: 실제 MP4 소리 크기 비교(배포 뒤).

- **미배포 대기(2026-11-20, 영상 담당 `claude-win-video`, MOV-VIDEO-NOTICE-307)**: 0번 규칙 고지 파일 `/robots.txt`·`/ai.txt`가 미들웨어 로그인 검사에 걸려 `/login`으로 307 되던 문제 — `src/lib/noticeFiles.ts`(정확히 두 경로만) + `src/proxy.ts` 맨 앞에서 통과(기준 방식 `f8b31fde9`, ECOM 확인 msg_56591af3321f). 비슷한 이름·하위 경로·대소문자는 통과하지 않음, 로그인·API·공개 경로 경계는 그대로. 시험 `node --test tests/noticeFiles.test.mjs` 4/4. 운영 확인(두 주소가 200·검색 로봇 허용)은 다음 배포 뒤.

- 2026-11-21 MOV-SHOTS-YT-SAVE-LOG(영상 담당): 공용 YouTube 계정 저장 실패 기록이 오류 객체를 통째로 남기던 것(`src/lib/youtube/memberAccount.ts`)을 인스타 A3와 같은 `sharedSaveFailureLog`로 교체 — 오류 원문·입력값 제거. **정정(A2)**: 공용 `saveMemberAccount`가 오류를 문구 문자열로만 돌려주므로 SQLSTATE는 전달되지 않아 기록은 항상 `shared_save_failed`/`other`(인스타 A3 기록도 같음). 반환·연결 동작 그대로, 시험 `tests/ytSaveLog.test.mjs` 3개(실제 saveMemberAccount 경계 모의 실패).
- **공용 계약 별도 안건(미배정)**: 공용 기준 `lib/memberIntegrations.ts` `saveMemberAccount` 반환에 형식 검증된 `dbCode`(SQLSTATE) 추가 + 22사본 `--sync` → YouTube·인스타 기록이 실제 오류 번호를 남길 수 있음. Master msg_f5d67388afe2로 이번 범위 제외. 미배포 — v1.52 포함 여부는 검수(CX-QA-01) 뒤 Master 판정.

- 2026-11-21 MOV-SHOTS-IG-NOTICE-PLACE(영상 담당): 인스타 연결 실패 안내가 `PostingSection` 미연결 폼 안에만 있어 연결된 상태의 재연결 실패가 안 보이던 것 → 분기 밖에 1개(`showInstagramNotice` 기본 true). `/videos`는 영상 칸마다 반복되던 안내를 화면 위 1개로(칸은 `showInstagramNotice={false}`, 유튜브 `showConnectCard`와 같은 방식). 문구·코드 매핑·연결/해제/게시 흐름 불변. 시험 `tests/igConnectNotice.test.mjs` 4개(안내 컴포넌트 실제 렌더 + 구조), 브라우저 미검수. 미배포 — 다음 묶음 후보.

- **미배포 대기(2026-11-22, 영상 담당 `claude-win-video`, MOV-SHOTS-NPM-TEST-SCRIPT, Master msg_4fac07b861d8)**: `package.json`에 `test` 스크립트가 없어 `tests/*.test.mjs` 16개는 문서의 수동 `node --test`로만 실행됐음 → `test`에 16개 파일을 이름으로 나열(인자 없는 `node --test`는 `scripts/test-api-keys.cjs`가 기본 탐색 패턴 `test-*.cjs`에 걸려 섞이므로 쓰지 않음). 새 시험 파일을 만들면 이 목록에도 추가할 것. 시험 실행은 배정 범위 밖이라 미실행. 운영 동작 변화 없음 — 다음 shots 배포에 함께.
