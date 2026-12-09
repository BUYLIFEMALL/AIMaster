# INSTA 포스팅 자동화 (`insta_auto_poster`) 개선 및 특이사항 기록

> **🟡 미배포 대기(v1.82 묶음, 2026-12-02)** — 1) 사용자 매뉴얼(`src/app/(dashboard)/guide/page.tsx`)에서 예전 「Instagram 로그인 방식(초록 버튼)」 지원 종료 안내 2곳(안내 문단 1·FAQ 1, -11줄) 삭제 `9f9dfb59f`(agy-design `AG-UI-01`, 주인님 지시 「9삭제해」, `test:ig-login` 39/39·tsc 0, Claude-sns 확인: 남은 예전 방식 문구 0). 표시 문구만, 동작 변화 없음. 2) 설정 화면 오른쪽 매뉴얼 패널을 `/guide` 페이지(PlatformManualTabs)로 통합 이전 `3788cba9c`(agy-design, 주인님 직접 지시, 6파일 — 확정 7단계·`data-connection-steps`·`data-facebook-button-note`·「② 주소」·주소 복사·콜백 3종은 `/guide`로 이동해 보존, 가이드 HTML 본문 미사용·44px·화살표 키 유지, 6단계·버튼 설명은 「설정 화면」 기준 문구로). 3) 7단계 끝 「(시작부터 10분 이내 완료)」 괄호 삭제 — 10분은 단계별 만료라 전체 완료 시간으로 오해 소지, 확정 원문 복귀 `d70225540`(Claude-sns, Master `msg_b77b4b02d592`). 고정 앱 트리 `49c23d169eebe96229e239dccf7e2e31fd97d657`, `test:ig-login` 39/39·tsc 소스 0. 미커밋 `AGENTS.md`·SQL 제외. 다음 INSTA 배포 때 함께, 버전 +0.01.

> **✅ 배포됨 v1.81(2026-12-02, 배포 `dpl_3hckKnC7zbZxg5fVbiTBresfj6dv` Ready, DB `programs.version` v1.81)** — 1) 매뉴얼 직관화 `e6d334e4a`(agy-design `AG-UI-01`) 2) 설정·매뉴얼 중복 안내 통합 `f08fa9183`(agy-design, `test:ig-login` 39/39) 3) 설정 맨 위 안내 상자를 주인님 확정 「🆕 인스타 연결 방식 2가지」 7단계 문구로 교체·옛 방식 지원 종료 문단 삭제 `f42667be5`(Claude-sns, 영상 세션 `msg_978e232fbba5` 전달 최종본, 「④ 주소」는 현재 상자 번호에 맞춰 「②」). 모두 `src/app/(dashboard)/settings|guide/page.tsx` 표시 문구만, 동작 변화 없음. Claude-sns 확인: byok·경로 B 0, 방식 1·2 유지, tsc 소스 0·`test:ig-login` 39/39. 4) Meta 메뉴 이름과 INSTA 「Facebook 페이지로 연결하기」 버튼을 구분하는 설명 한 줄 `7c5e79407`(Master `msg_087878e91eae`, 주인님 문구는 보존). 5) 설정 화면 매뉴얼 팝업 제거 및 우측 고정 탭 매뉴얼 페이지(1안, 58:42 Sticky Split) `d1efdd7b9`(agy-design, 주인님 1안 확정, `data-connection-steps`·`data-facebook-button-note`·Facebook 콜백 2주소 보존, `test:ig-login` 39/39) + 보완 `e8d40e15a`(가이드 HTML 본문 미사용·44px·키보드 탐색, Mac 독립 검수 대상과 동일 — 반드시 한 쌍). 6) 서버 로그인 기기 정보 전달 `3f19ad268`(Claude-sns, `src/lib/supabase/server.ts` 한 파일, 공통 지침 `docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md` 2-2절, Master `msg_0ffbaae78b71` 승인·`msg_809192665130` 수락, 블롭 `80d2b56269`, `test:ig-login` 39/39·tsc 소스 0, pending-check 기기 정보 경고 해소). **고정 기준 `3f19ad268`**(앱 트리 `c67866f75a34885804d51bf867ad9283d9773179`, Master `msg_bde5bdf5c802`) — 미커밋 `AGENTS.md`·`supabase/migrations/20261202100000_meta_login_config_id.sql`은 제외. 7) 설정 좌측 최상단으로 Meta 앱 등록·연동 계정 카드 이동 `824033dd7`(agy-design, 주인님 직접 지시, 위치 이동만). 8) 키 줄 390px 가로 넘침 수정(agy-design 패치 SHA256 `76A70CB0…`, Mac 독립 재검수 통과) + 버전 v1.81 `e7dba7392`(Claude-sns, 경로 2개). **배포 입력 `e7dba7392`**(앱 트리 `59ff326b8212a94827568f4b6b30f4b9befa3a92`, 고정 사본 314파일, 미커밋 `AGENTS.md`·SQL 제외 — 배포 원본 SHA1로 확인). 주인님 배포 지시 `msg_855e98c444c7`·Master `msg_238766d143b7`, Claude-sns 운영 빌드 1회(재시도 0). 운영 확인: `/login` 200, 회원 예약 실행 주소 401, byok 404, 별칭 `auto-instagram-posting.buylife.xyz`. 로그인 후 화면 검수는 미실시(Mac 합성 검수 통과).
> **기록(2026-12-02, Master 수락 `msg_087878e91eae`)** — (가) Facebook 페이지 방식 콜백은 옛 주소·새 주소를 모두 유지하고 단일화하지 않음: 운영 요청 기록에 옛 주소 `insta-auto-poster-red.vercel.app/api/instagram/callback` 요청이 12-01 23:40~12-02 18:18 9번(새 주소로 넘겨 처리), 실제 페이지 방식 회원 3명. 단일화하려면 옛 주소 요청이 일정 기간 0건인지 먼저 확인. (나) 남은 매뉴얼 안내 차이(`guide/page.tsx`, 디자인 담당 파일): Facebook 버튼을 「Facebook 페이지로 연결하기」로 적음(설정 화면은 주인님 문구 + 구분 설명), 예전 방식 지원 종료 안내 2곳(안내 문단·FAQ)이 남음 — 설정 화면에서는 주인님 지시로 삭제했으므로 매뉴얼도 지울지 주인님 판단 필요.

> **✅ v1.80 운영 배포됨(2026-12-02 18:23, `dpl_5TE3Bx3uWhxoRmCZGGKBiwjtLzwr`, 고정 입력 2d46e40d, 설정 버튼 한 줄·문구 `6db22ab6f`·`10ff93730`·공용 게시 `8c5626ab8` 포함, 관리자 공용 예전 1행 정리 후, 인플루언서 v1.49 선배포) — 예전 「Instagram 로그인 방식」 지원 종료 1단계, 커밋 `2784ef326` (2026-12-02, SNS 담당 `CC-SNS-01`, 주인님 지시 · Master `msg_8ae69f2badfd`·`msg_46a0c4c3e023`)** — 2026년 10월 말 이후 새로 만든 Meta 앱에는 「Instagram 로그인이 포함된 API 설정」이 없어(12-02 시험 계정 실검수로 통합 로그인 연결 확인), 남기는 방식은 **통합 로그인 + Facebook 페이지 방식** 둘. 바뀐 것: `callback/byok` 라우트·예전 토큰 교환 함수·주소 상수 삭제, 연결 시작에서 `instagram_login` 요청은 지원 종료 안내로 돌려보냄, 남은 예전 연결은 `publish-core`(즉시·예약)에서 실패 처리 + 재연결 안내, INSTA 안 카드뉴스 게시 계정(`src/lib/cardnews/instagram/memberAccount.ts`)에서는 「연결 없음」, 공용 연결 계정 게시 권한 목록은 `facebook_login`만, 설정·매뉴얼의 Instagram 앱 ID 칸·초록 버튼·경로 B·FAQ 삭제와 지원 종료 안내, 통합 로그인 순서는 12-02 실제 화면 기준으로 다시 씀(시스템 사용자 토큰·Instagram 계정 필수 자산·Strict 리디렉션), 통합 콜백 만료 문구에 10분 제한. 판정은 `src/lib/instagram/retiredAuth.ts` 한 곳. **영향**: 운영에서 예전 방식 연결은 관리자 계정 1건뿐(예약 0건) — 배포 뒤 주인님이 통합 로그인으로 다시 연결해야 게시됨. Facebook 방식 회원 4명은 영향 없음. `meta_app_id` 저장값은 Facebook 방식 예전 칸으로 계속 인정(화면 칸만 삭제). 검수: `test:ig-login` 37(새 8개)·`test:cardnews` 93·`test:own-meta`·`test:import` 2, 깨끗한 격리 사본 `tsc` 0·`next build --webpack` 통과(라우트 목록에 `callback/byok` 없음). 공용 작업 폴더 `tsc`의 `.next/types` 오류 2건은 예전 빌드 산출물이 지운 라우트를 가리킨 것(다음 빌드 때 사라짐). **남은 것**: 2단계 공용 사본(`instagram-publish` 기준·사본 10여 곳의 `instagram_login` 분기 정리)은 1단계 검토와 주인님 승인 뒤 Master 별도 순번. 배포 때 버전 +0.01·DB 버전.

> **✅ v1.77 운영 배포 (2026-11-28, SNS 담당 `CC-SNS-01`, Master `msg_5aab469924a2`)** — 운영 `dpl_4qEdgGT8NF2uxabmANgUhKUZQFoH`, 버전 커밋 `802bba988`(앱 트리 `30c8a57d3b3c`), DB `programs.version` v1.77 한 줄. 새로 나간 제품 변경은 주식 카드뉴스 초안 파일 가져오기 `26879ba29` 하나입니다(맥미니 독립 검수 20/20, 실제 파일 선택·7장 미리보기). 그 전에 커밋된 「미배포」 항목은 v1.76 배포본 대조(파일 291개 중 289개 같음) 기준으로 모두 운영에 들어가 있습니다. 실제 인스타 게시 시험은 지정 시험 계정·연결된 인스타 시험 계정·공개 범위가 확정된 뒤 맥미니 작업에서 이어 갑니다. 되돌리기: `vercel promote dpl_BaEdr5LyL68BCf2aF4TCMk9tBf5o` + DB v1.76. 근거 `.ai/results/STOCK-S4-INSTA-V177-RELEASE-CC-SNS-01/RESULT.md`.

> **초기 후보 응답 보완 · 맥미니 재검수 대기 (2026-11-26, Master `msg_6d84f8fdff96`)** — 최초 후보 페이지는 회원 식별자와 갱신 식별자로 화면을 열고, 브라우저와 서버에서 회원이 일치한 뒤 후보·키 등록 여부·NewsBlur를 별도 조회합니다. 최초 JSX에 합성 자료 없음, 인증 대기와 회원 불일치 시 자료 조회 차단, 늦은 응답 폐기, 수집 뒤 목록 갱신을 모의 확인했습니다.

> **✅ 운영 반영됨 — v1.77 트리(`802bba988`, `dpl_4qEdgGT8…`)에 포함, 커밋 `7fdc3bb1e`·`bb951c67a` (2026-11-28 확인, SNS 담당 `CC-SNS-01`)** (예전 표시: **맥미니 검수 대기 · 미배포 (2026-11-26, Codex(Blog), Master `msg_f17676af8949`·`msg_836900b217b4`)** — 「게시글 주제 수집」의 수동 Perplexity 검색에서 Sonar Pro 기본, Search API, Search API + 선택 모델을 제공합니다. 같은 회원을 확인한 뒤 후보·집계·구독 피드를 표시합니다. 두 설정 링크로 이동한 회원은 돌아올 때 검색 방식과 시드 주제를 한 번 복원합니다. 수집이나 모델 목록 확인은 회원이 실행 버튼을 눌러 시작합니다. 후보의 캡션·출처와 「이 주제로 글쓰기」 연결을 모의 검증했습니다. 모의 시험 13/13, TypeScript·ESLint·0번 규칙 고지 확인. 운영 반영은 별도 배포 순번입니다.

> **✅ 처리됨·운영 반영됨 — v1.77 트리(`802bba988`)에 포함, 커밋 `fcc753214` (2026-11-28 확인)** (예전 표시: 미배포 대기, 2026-11-23, SNS 담당 `CC-SNS-01`): `referenceCopy.ts`를 원스톱 기준(`389604fe9`)과 같게 이 경로에만 복사(일괄 `--sync` 안 씀), 회귀 시험 `tests/cardnews/referenceHandoff.test.mjs`(수정 전 3개 실패 → 7/7)·`test:cardnews` 78/78·tsc 0·사본 OK. 다음 INSTA 배포 때 함께. (원래 안내:) **📮 SNS 담당께 (2026-11-23, 영상 담당 `claude-win-video`, 발견·코드 미수정)**: `src/lib/cardnews/referenceCopy.ts` — 원스톱 기준 `shorts-onestop-studio/src/lib/reference.ts`(`389604fe9`)는 대사·보낸 곳 이름을 자를 때 이모지 반쪽(짝 없는 서로게이트)을 빼는 `cutText`·`dropLoneSurrogates`가 들어갔는데, 이 사본은 옛 기준(`237741cc3`) 그대로다(`check-shared-modules` DIFF). 쇼츠·유튜브 떡상 분석 사본은 `c507e5eca`로 맞췄다(미배포). 고치는 법: 기준 파일을 이 경로에만 그대로 복사(일괄 `--sync` 금지 — 사본 네 곳을 모두 덮음) + 회귀 시험은 `shorts-viral-studio/tests/referenceHandoff.test.mjs`를 import 경로만 바꿔 재사용(수정 전 3개 실패 확인됨). **영향: 보내는 쪽이라 높음** — `RemakePanel.tsx:254`가 화면을 그리는 중 `refHandoffHash()`로 「원스톱으로 보내기」 주소를 만들어, 원문에 짝 없는 반쪽이 있거나 12,000자 경계에 이모지가 걸리면 `encodeURIComponent` URIError로 그 화면이 멈출 수 있다(코드 판단, 실화면 미재현).

> **📦 [인스타·디자인 담당께 — 내 자료함 가져다 쓰기, 2026-11-11 접수]**: `insta_auto_poster` 등 SNS 게시 프로그램에서 「내 자료함에서 가져오기」로 이미지 스튜디오 4종(`ai-image-studio`, `banana-canvas`, `portrait-photo`, `thumbnail-master`) 및 영상 결과를 고를 수 있습니다. 게시에는 공개 주소가 필요하므로, 서명 주소로 받아 내 공개 버킷의 회원 폴더(`{user_id}/…`)로 복사해 쓰면 됩니다(원본 버킷은 건드리지 않음). 방법: `docs/MEMBER_LIBRARY.md`. 현재 진행 중인 디자인 리뉴얼 작업 완료 후 다음 기능 고도화 때 검토 및 적용 예정.

> **📮 담당께 — `whisper-1` 종료 대비 (2026-11-11, [역할: video] `claude-win-video`, 코드는 고치지 않음)**: 카드뉴스 리메이크 릴스 받아쓰기(`src/app/api/cardnews/remake/collect/route.ts` `transcribeVideo`)가 `whisper-1`(**2027-02-26 종료**, OpenAI 공식 문서 2026-11-10 확인)을 쓴다. 여기는 시각 없이 글만 필요하므로 대안 두 가지: ① OpenAI 추천 `gpt-transcribe`(요청 `file`·`model`·`languages[]=ko`, 응답 JSON `{ text }` — `response_format=text`·단수 `language`는 문서에 없음) ② 이미 분석용으로 영상을 Gemini에 올리고 있으니 같은 호출에서 받아쓰기까지(키 하나로). 참고 구현: `shorts-onestop-studio` v1.48 `src/app/api/ai/transcribe/route.ts`(Gemini 3.8 Flash 기본·Flash Lite·gpt-transcribe 선택), 받아쓰기 모델표 `docs/AI_MODEL_CATALOG.md` §3. Claude는 음성 입력이 없어 후보 아님.

> **✅ v1.68로 배포됨 (2026-10-23, Claude Code 윈도우)** (예전 표시: 미배포 대기, 운영 v1.67). 커밋 `4bebfb016`.
> - 「🔤」로 바꾸기 전 검색어를 한글이 있을 때만 기억(원래 영어였던 검색어로 「한국어로 다시 찾기」가 뜨던 틈). 배포 뒤 「zzqqxv」→🔤→검색 0장일 때 버튼이 안 뜨는지 확인.

> **✅ v1.72로 배포됨(2026-11-06, `insta-auto-poster-7wfm8e3y9`, ego 시험 계정: 예약 글 → 워크스페이스 콘텐츠 캘린더 행 확인, 시험 글 삭제) (예전 표시: 미배포 대기, 운영 v1.71) — U10 「📨 업무 워크스페이스로 보내기」 (2026-11-06, [역할: workspace] Claude Code 윈도우, 커밋 `b98de2641`, 주인님 허락 「다른 역할 폴더에 보내기 버튼·라우트만」)**
> - 게시글 상세(`/posts/[id]`) 맨 아래 버튼 → `POST /api/work-inbox`(`checkProgramAccessApi` → 회원 본인 `insta_posts` 행을 서버가 다시 읽음) → 공용 표 `work_inbox`에 `kind: document` + 구조 데이터 `{채널: 인스타그램, 상태, 예약일|발행일(한국 시간), 발행 주소}` → 워크스페이스 「받은 업무」에서 「📅 콘텐츠 캘린더에 넣기」. 보낸 프로그램 값은 `programs.slug` `auto-instagram-posting`. 독립 설치본(`IS_STANDALONE`)은 버튼 숨김·라우트 404.
> - 새 파일: `src/lib/workInbox.ts`(공용 기준 코드 `work-inbox-client` **사본 — 직접 고치지 말고** 기준 `ai-work-workspace/src/lib/workInbox.ts` 수정 후 `node scripts/check-shared-modules.mjs --sync`), `src/lib/posts/workInboxContent.ts`(순수), `src/components/posts/SendToWorkspaceButton.tsx`, `tests/workInboxContent.test.mjs`(`npm run test:work-inbox` 4개 통과). `src/types/database.types.ts`에 공용 표 `work_inbox` 형식 추가(관리자 클라이언트가 `Database` 형식이라 필요). tsc 0.
> - **다음 배포자**: 버전 +0.01(v1.72)·DB `programs.version`, 배포 뒤 시험 계정으로 게시글 하나 보내기 → 워크스페이스 받은 업무 → 캘린더에 넣기까지 확인(AI 호출 없음). 초안 글은 날짜가 없어 캘린더 버튼은 안 뜨고 문서로만 받음(설계). 플랜: `ai-work-workspace/docs/PLAN_20261106_U10_CONTENT_CALENDAR.md`.

## [인스타 담당께 · 2026-11-11 영상 담당 요청] V6 「내 인스타 진짜 지표」
- 주인님이 V6(숫자 조작 대신 회원 본인 계정의 진짜 지표 보기)를 영상 담당에 맡기셨고, 유튜브 쪽은 `youtube-viral-studio` v1.27 「📈 내 채널 진짜 지표」로 배포했습니다(근거 `docs/analysis-ecommerce-bundle-20261024/HANDOFF_20261024_VIDEO.md` V6, 플랜 `youtube-viral-studio/docs/PLAN_20261111_V6_MY_CHANNEL_METRICS.md`).
- 인스타 쪽은 담당 프로그램 몫이라 요청드립니다: 회원 본인 Meta 앱으로 연결한 공용 `member_platform_accounts`(instagram) 토큰으로 Instagram Graph API insights(도달·노출·프로필 방문·팔로워 증감·게시물별 저장/공유) 보기 화면. 지표 저장 없이 열 때 불러오기, 숫자 규칙 힌트(AI 없음)는 유튜브 쪽 `src/lib/youtube/analytics.ts` `buildHints` 방식 참고. 플랜·주인님 승인 뒤 진행해 주세요.

## 1. 이번 버전 (`v1.23`) 주요 개선 사항 (2026-10-18)
- **디자인 테마 전면 리뉴얼**:
  - 기존의 단조로운 라이트 테마(`bg-white`)에서 **플로우 위저드 스타일 (인스타 바이럴 변형)** 다크 모드(`bg-[#0d0f17]`, 서피스 `#161922`, 보더 `#262c3d`, 인스타 로즈/핑크 그라디언트)로 전면 일체화.
  - 전역 토큰 및 대시보드, 설정 페이지, 컴포넌트(`Sidebar`, `Button`, `Input`, `StatusBadge`, `ApiKeyRow`) 다크 아틀리에 톤 통일.
- **모바일 반응형 헤더 & 오버레이 드로어 구축**:
  - 모바일(375px) 상단 고정 헤더(`h-14`)와 햄버거 메뉴 토글 구축으로 스마트폰에서도 메뉴 및 예약 관리가 원활하도록 개선.
- **비주얼 연동 & 사용 매뉴얼 (`/guide`) 전면 고도화**:
  - 텍스트 위주였던 가이드 페이지를 5단계 파이프라인 카드, Meta 개발자 앱 2대 연동 방식 비교 카드, 인스타 바이럴 알고리즘 공략 팁, FAQ 6종, 하단 CTA 배너를 포함한 시각적 가이드북으로 전면 개편.
- **타입스크립트 및 패키지 무결성 확보**:
  - Next.js Turbopack 로컬 빌드 컴파일 에러 0건 통과, `src/lib/version.ts` 및 DB 버전 `v1.23` 동기화 완료.

## 2. 향후 추가 개선 제안 (3대 핵심 항목)
### 1) 프로그램 로직 및 기능 개선
- **Instagram 릴스(Reels) 영상 자동 포스팅 지원**: 현재 피드 단일 이미지 및 캐러셀 위주에서, MP4 숏폼 비디오(9:16) 릴스 자동 발행 API 엔드포인트 연동 확장.
- **피드 게시물 최적 발행 시간대 AI 추천**: 계정별 팔로워 활동량 및 인게이지먼트 데이터를 기반으로 가장 반응률이 높은 요일/시간대를 AI가 자동 추천해 주는 스마트 예약 스케줄러 기능 도입.
- **스토리(Stories) 자동 공유 옵션**: 피드 발행과 동시에 인스타그램 스토리에 미리보기 카드로 크로스 포스팅하는 파이프라인 추가.

### 2) 사용자 인터페이스 (UI) 가독성 및 사용편리성 개선
- **인스타그램 피드 그리드 실시간 프리뷰 룸**: 발행 전 내 실제 인스타그램 프로필 9분할 피드 그리드에 게시물이 어떻게 배치되고 조화를 이루는지 시각적으로 미리 맞춰볼 수 있는 피드 플래너 시뮬레이터 제공.
- **게시글 본문 글자 수 & 해시태그 실시간 카운터 바**: 캡션 작성 시 2,200자 제한 및 해시태그 30개 제한을 시각적 프로그레스 바로 보여주는 카운터 위젯 탑재.

### 3) 타 자동화 프로그램과의 연계 가능한 기능
- **`cardnews-studio` (INSTA Cardnews 자동화) 연동**: 카드뉴스 스튜디오에서 완성된 4:5 고화질 카드뉴스(PNG 슬라이드)를 본 포스팅 자동화 프로그램으로 1클릭 전송하여 즉시 인스타 캐러셀 예약으로 등록하는 크로스 파이프라인 구축.
- **`threads-posting` (Threads 포스팅 자동화) 연동**: 인스타그램에 게시된 본문 캡션과 이미지를 Threads 피드에도 동시 1클릭 발행하는 통합 Meta SNS 멀티 퍼블리싱 연계.

## 2026-10-18 — 운영 예약 게시 실행 장치 없음 (Claude Code 윈도우 발견, 처리 상태: ✅ v1.24에서 처리 — Vercel 자동 실행 5분 간격, 주인님 선택)
- **근거**: `vercel.json` 없음(Vercel cron 없음), 공용 DB `cron.job`에도 `dispatch`/`insta` 작업 0건. `/api/posts/dispatch-scheduled`를 부르는 곳이 없음.
- **영향**: 회원이 예약 게시를 걸면 시간이 지나도 발행되지 않음. 2026-10-18 기준 밀린 예약 글(`scheduled`/`publishing`)은 0건이라 아직 피해 없음.
- **우선순위**: 높음(예약 기능이 화면에 있음).
- **선택지**: ① DB `pg_cron`+`pg_net`으로 5분마다 호출(CRON_SECRET 필요 — 환경변수·cron 변경이라 사전 승인) ② Vercel Pro cron(`vercel.json`) ③ 외부 cron-job.org. 강의 키트 수강생판은 ③으로 안내함.
- **다음 첫 단계**: 주인님께 방식 확인 → 적용 후 시험 예약 1건으로 발행 확인.

## (2026-10-18 Claude Code 윈도우 제안 — 타 프로그램 연계, 디자인 담당 AGY 검토 대기) 프로필 사진 「여기서 만들기」 링크
- **제안**: 매뉴얼(`/guide`)의 「Meta 앱 & 계정 연동」 단계 설명 또는 「API 키 & 인스타그램 계정 연동 페이지로 이동」 버튼 근처(현재 `src/app/(dashboard)/guide/page.tsx` 85·213행 부근)에 "프로필 사진이 필요하면 AI 인물사진 자동화의 [프로필 세트 미리보기·저장](1:1·4:5·원형)으로 만드세요" 한 줄 + 링크 `https://portrait-photo.buylife.xyz/studio`(새 창, `target="_blank" rel="noopener"`).
- **이유**: SNS 계정 연동 직후 프로필 사진을 정리하려는 회원이 많고, 인물사진 v1.24에서 같은 사진으로 정사각·세로·원형 프로필을 한 번에 만들 수 있게 됐다.
- **원칙**: 프로그램 간 호출·데이터 전달 없이 링크만. 인물사진은 회원 본인 Gemini 키·이용 권한이 따로 필요하므로 문구에 "별도 프로그램(이용 권한 필요)"을 밝힌다.
- **상태**: 미구현 제안(매뉴얼 화면은 AGY 디자인 영역이라 Claude Code가 코드를 고치지 않음). 구현 시 이 프로그램 버전 +0.01.

## 2026-10-19 — 서버 화면 날짜·예약 시각이 UTC로 표시됨 (Claude Code 윈도우 발견, 처리 상태: ✅ v1.26에서 처리)
- 근거: v1.25 크롬 실검수 중 21:00 예약이 글 상세에 「오후 12:00」으로 보임(저장값 `12:00Z`는 정상). 서버 컴포넌트의 `toLocaleString("ko-KR")`에 시간대가 없어 Vercel(UTC) 기준으로 그려짐.
- 처리: 7곳에 `timeZone: "Asia/Seoul"`. 배포 `insta-auto-poster-1fcuzxisf`, 크롬에서 게시 완료 글 시각이 오전 8:10 → 오후 5:10(한국 시각)으로 바뀐 것 확인.
- 남은 일: 없음. 같은 패턴이 Threads 계열 3개 프로그램에도 있어 루트 `docs/ERROR_LESSONS.md` 해당 항목에 기록.

## 2026-10-20 (Claude Code 윈도우, v1.38) — 어두운 바탕 위 밝은 테마 글자색(디자인 정리 필요)
- 근거: 게시글 관리·새 글·수정·주제 수집·계정 선택 화면이 밝은 테마 클래스(`text-neutral-900/700`, `bg-white` 상자)로 남아 있는데 바탕은 다크(`#0d0f17`)라, 화면 제목이 바탕에 묻히고 폼 라벨이 흐림(크롬 실화면, 카드뉴스 병합 2단계 검수 중 발견).
- 처리: v1.38에서 화면 제목 6곳만 `text-slate-100`으로(가독성 최소 수정). 라벨·흰 상자 등 화면 전체 색 정리는 미처리.
- 영향: 중간(가독성). 다음 첫 단계: 디자인 담당(agy)이 플로우 위저드 다크 토큰으로 `posts/*`·`candidates`·`accounts/select`·`components/posts/*`·`components/ui/*` 통일, 크롬/Edge 데스크톱·375px 검수.

## 2026-10-22 — 배포판에서 `/cardnews` 주소 직접 입력 시 (Claude Code 윈도우, 검토 대기)
- 배포판(독립 모드)은 카드뉴스 표가 없고 메뉴도 숨기지만, 주소를 직접 입력하면 카드뉴스 화면이 열려 목록이 비거나 API 오류가 난다. 대안: `(dashboard)/cardnews/layout.tsx`에서 `IS_STANDALONE`이면 `/dashboard`로 이동. 우선순위 낮음(일반 사용 흐름에서는 닿지 않음).

## 2026-10-22 v1.49 — 릴스 레퍼런스 관련 (Claude Code 윈도우)
- **공식 API로 다른 계정 인기 게시물 가져오기는 페이스북 로그인 방식 회원만 가능**(로직, 중간): `business_discovery`는 graph.facebook.com 토큰에만 있음 — 인스타그램 로그인 방식(초록 버튼) 토큰은 「nonexisting field」. 페이스북 방식으로 연결한 회원에게만 「계정 이름으로 최근 게시물 가져오기」를 여는 것은 가능(좋아요·댓글·조회수 기준 정렬). 상태: ✅ 처리(v1.50 — 공식 API는 Facebook 페이지 방식 회원, 그 밖·해시태그는 회원 Apify 토큰. Apify 실수집은 시험 회원 토큰 등록 후 확인).
- **릴스 소리 90초 제한**(기능, 낮음): 요청 한도 때문에 앞 90초만 분석. 상태: ✅ 처리(v1.50 — 저장소 없이 길이에 맞춰 소리 형식을 낮춰 최대 3분).
- **Gemini 외 AI로 소리 분석**(기능, 낮음): OpenAI는 Whisper 받아쓰기를 한 번 더 거치면 가능(회원 OpenAI 키, 분당 약 $0.006). 상태: 대기.

## 2026-10-22 v1.51 — 인기 게시물 수집 실측 결과 (Claude Code 윈도우)
- **한글 해시태그 수집이 빈 결과**(기능, 중간): `#재테크`로 전용 수집기(`apify~instagram-hashtag-scraper`)를 불러도 Apify가 「NO RESULTS」(요청은 성공 처리). 계정 수집(@nasa)은 정상. 다음 첫 단계: 영문 해시태그 1회와 `keywordSearch: true` 1회로 원인 좁히기(각 약 $0.003~0.05, 시험 회원 토큰 — 사전 승인 필요). 상태: ✅ 처리(v1.53 — `keywordSearch: true`면 한글도 수집, 반응 좋은 글이 옴. 크롬 `#재테크` 5개 확인).
- **공식 API 경로 미검수**(검수, 중간): Facebook 페이지 방식으로 연결한 회원의 계정 수집(`business_discovery`)은 시험 회원이 Instagram 로그인 방식이라 실제로 확인하지 못함(코드·문서 근거만). 상태: 대기.

## 2026-10-22 — ⚠️ 피드 글·이미지 30일 자동 정리 없음 (높음, 플랜 승인 대기)
- `insta_posts`와 `insta-post-images/<회원>/`에 30일 정리 작업이 없음(카드뉴스 `cns_insta_posts`만 있음) — 루트 최상위 규칙(생성 데이터 30일 삭제) 미충족. 플랜: [`PLAN_20261022_MEDIA_RETENTION.md`](PLAN_20261022_MEDIA_RETENTION.md). DB `cron.job`에 따로 있는지 윈도우에서 조회 필요.

## 2026-10-22 — 상세페이지에서 가져온 이미지 복사본 정리 (v1.53, 낮음, 검토 대기)
- `insta-post-images/<본인>/sd-*.jpg`는 새 글을 저장하지 않고 닫으면 어느 글에도 연결되지 않은 채 남는다(쓰레드 쇼핑제휴 `from-shop-detail/`와 같은 문제). 같은 원본은 같은 이름이라 무한히 늘지는 않음. 이 버킷의 30일 정리 대상인지 확인 후, 아니면 정리 작업에 `sd-` 접두어 포함 검토.
- 연계 아이디어: 상세페이지 「📸 인스타 홍보글」을 카드뉴스(여러 섹션 4장 → `postType=card_news`)로 넘기는 확장 — 지금은 1장 피드만.

## 2026-10-22 v1.54 — 릴스 영상 분석 관련 (Claude Code 윈도우)
- **영상 분석은 Gemini 전용**(기능, 낮음): OpenAI·Claude 엔진이면 「🎬 영상까지 분석」 버튼이 비활성. ~~서버에 ffmpeg가 없어 받아쓰기 불가~~ → **정정: OpenAI 받아쓰기는 mp4를 그대로 받음(25MB까지).** 상태: ✅ 처리(v1.55 「🎙 말소리까지 분석」 — 회원 본인 OpenAI 키, 크롬 확인).
- **인스타 영상 받기 약관**(정책, 중간): 공개 게시물을 분석용으로 잠깐 받아 회원 본인 Gemini에 올리고 즉시 삭제(우리 저장 없음) — 화면에 본인 책임 안내. 정책이 바뀌면 이 버튼만 끄면 됨(`CollectPanel` `p.videoUrl` 조건). 상태: 운영 중·주시.

## 2026-10-22 (v1.60, Claude Code 윈도우) — 겹친 구절 표시가 문장 부호를 빼고 보임
- 근거: 크롬 확인 — 원문 「S&P500보다」가 구절 목록에 「S P500보다」로 나옴. 공용 `reference-copy-guard` `copiedPhrases`가 `words()`(문장 부호 → 공백)로 나눈 어절을 이어 붙여 구절을 만들기 때문. 겹침 판정 자체는 정확함.
- 영향: 보기에만 어색함(낮음). 고치려면 기준(`shorts-onestop-studio/src/lib/reference.ts`)에서 원문 위치를 기억해 원래 글자로 돌려주게 바꾸고 사본 3곳 동기화 — 원스톱·INSTA·쇼츠 바이럴·유튜브 바이럴 함께 확인.
- 2026-10-22 처리(코드만, 미배포): 공용 기준 `copiedPhrases`가 원문 글자를 돌려주도록 수정·사본 동기화 — INSTA 다음 배포 때 화면에 반영.

## 2026-10-23 v1.63~v1.64 무료 사진 검색 (Claude Code 윈도우)
- [x] (2026-10-23 처리, v1.68까지 배포됨 — 공용 기준 코드 `free-photo-search` 등록, 기준 이 파일·사본 감성 글귀) **공용화 후보**: 사진 검색(`src/lib/cardnews/photoSearch.ts`)이 감성 글귀(`emotion-writer/src/lib/studio/services.ts` `searchPhotos`·`photoDataUrl`, `validation.ts` `allowedPhotoUrl`)와 같은 로직의 사본입니다. 감성 글귀 쪽은 다른 기능과 한 파일에 섞여 있어 이번에는 묶지 않음 — 다음에 감성 글귀를 고칠 때 INSTA 파일을 기준으로 공용 기준 코드(`free-photo-search`) 등록 검토. landing-architect도 Pixabay 키를 씀(확인 필요).
- [ ] Pexels 실제 검색 미검수(관리자·시험 계정 모두 Pexels 키 없음) — 키가 생기면 「무료 사진 검색」에서 제공처 Pexels로 한 번 확인.
- [x] (2026-10-23 확인 — 이미 처리됨: 작업 저장 때 `api/projects/[id]/route.ts` `removedImagePaths`가 목록에서 밀려난 내 파일을 지움, 코드 변경 없음) 같은 장에서 사진을 7번 넘게 바꾸면 「만든 이미지」 목록(최대 6개)에서 밀려난 파일이 작업 삭제 때 정리되지 않을 수 있음(AI 배경과 같은 동작, 30일 정리에는 포함되는지 확인 필요).
- [ ] 휴대폰 폭(375px)에서 사진 검색 칸 화면 확인 미실시(카드가 한 열이라 패널 폭은 넓어짐).
- 발견(공통): 카드뉴스 `ui.tsx`의 `SELECT`·`INPUT`이 `w-full`을 갖고 있어 다른 너비 클래스를 덧붙이면 무시될 수 있음 — 새 칸을 만들 때 `replace("w-full ", "")`로 빼고 쓰기.

- [x] (2026-10-23 v1.65 배포) INSTA 피드 새 글 「직접 첨부」에도 무료 사진 검색 — 고른 사진은 `insta-post-images/<회원>/`(직접 첨부와 같은 버킷)에 저장해야 해서 `pick` 저장 위치를 고를 수 있게 하거나 피드 전용 API가 필요. 빌드 1회, AI 0.

## 2026-10-23 v1.65~v1.66 검수 중 발견 (Claude Code 윈도우)
- [x] (2026-10-23 처리, v1.68까지 배포됨 — 실제 게시 대신 저장 때 JPEG로 맞춤) **직접 첨부 PNG·WEBP의 실제 피드 게시 확인 필요**: 피드 게시는 이미지 형식을 바꾸지 않고 공개 주소를 그대로 Meta에 넘긴다(카드뉴스는 화면에서 JPEG로 그림). 인스타 게시 API는 JPEG를 기준으로 하므로 PNG·WEBP 직접 첨부가 실패할 수 있음 — 회원 본인 계정 실제 게시로 한 번 확인 후, 필요하면 업로드 때 JPEG 변환. 무료 사진 피드 첨부(v1.65)는 처음부터 JPEG로 저장함.
- [ ] 피드 새 글에서 무료 사진을 고른 뒤 저장하지 않고 나가면 `insta-post-images/<회원>/` 파일이 남음(직접 첨부 업로드와 같은 동작). 30일 정리 대상인지 확인 필요.
- [x] (v1.66 수정) 무료 사진 검색어 칸 Enter가 바깥 새 글 양식까지 제출 — `docs/ERROR_LESSONS.md` 2026-10-23.
- [ ] 「장마다 서로 다른 사진」은 **이번 채우기 안에서만** 겹침을 막음(이미 배경이 있는 장의 원본 사진 주소는 저장하지 않아 비교 못 함). 필요하면 고른 사진의 제공처 주소를 장 정보에 함께 저장.

## 2026-10-23 ✅ v1.68 배포됨 — 글 작성·수정 양식에 「✕ 슬라이드 N 빼기」 (Claude Code 윈도우)
- 점검 결과: 피드·카드뉴스 글 양식(`src/components/posts/PostForm.tsx`)에는 한 장 안의 후보 이력 ✕만 있고 **장(슬라이드) 자체를 빼는 버튼이 없었음** — 무료 사진·첨부로 잘못 넣은 장을 바꾸려면 새로 만들어야 했음(쓰레드 콘텐츠 운영 v2.18 초안 사진 빼기와 비교해 발견).
- 고침: 장마다 「✕ 슬라이드 N 빼기」(목록에서만 빼고 파일은 지우지 않음, 생성·업로드 중엔 비활성, 확대 창 닫음). 장 수가 모자라면 기존 「이미지 파일 직접 첨부」·「📷 무료 사진」 칸이 다시 나와 채울 수 있음.
- 검수: tsc 0, `npm run test:cardnews` 78, 로컬 build. 버전은 다음 실제 배포 때(+0.01). 배포 뒤 확인: 새 글(카드뉴스) 4장 채움 → 2번 빼기 → 첨부 칸이 다시 보이고 무료 사진으로 다시 4장 → 저장.

## 2026-10-23 v1.68 배포 (Claude Code 윈도우) — 모아 둔 수정 내보내기
- 함께 나감: 「🔤」 전 검색어를 한글 있을 때만 기억 `4bebfb016` · 「✕ 슬라이드 N 빼기」 `447780d5c` · 공용 사본 `member-scheduler`·`instagram-publish`(동작 같음). 버전 커밋은 공유 스테이징 경합으로 다른 세션 커밋 `7f8085310`(메시지는 shorts-onestop 문서)에 들어감 — 내용은 `src/lib/version.ts`·`supabase/migrations/20261023250000_pending_batch_v1_68.sql` 두 파일뿐.
- 검수: tsc 0, `test:cardnews` 78·`test:own-meta` 통과, 빌드 통과, 배포 Ready, DB `auto-instagram-posting` v1.68. 크롬(시험 회원, https://auto-instagram-posting.buylife.xyz): 메뉴 v1.68 · 예약 실행 주소 2곳(`/api/posts/dispatch-member`·`/api/cardnews/instagram/dispatch-member`) 가짜 토큰 → 401 · 사전에 없는 영어만 넣고 🔤 → 검색 0장일 때 「한국어로 다시 찾기」 안 뜸 · 새 글에 무료 사진(coffee) 1장 → 「✕ 슬라이드 1 빼기」 → 슬라이드 0, 첨부 칸 다시 표시. 시험 사진은 저장소에서 삭제(글은 저장 안 함).

## 2026-10-27 — 해시태그 묶음 · 게시 대기열 추가 결정 (분석·플랜 담당 `claude-win-20261027-analysis`, 코드 변경 없음)
- 근거: 외부 프로그램 「인스타 자동포스팅(igrp)」 분석 — 사진·글·해시태그 묶음을 정한 간격으로 꾸준히 올리는 운영 방식. 우리 프로그램에 없는 두 가지(해시태그 묶음 저장·재사용, 대기열 자동 간격 게시)만 가져오기로 함. 웹 화면 조작·여러 계정·같은 재료 무작위 반복 게시는 가져오지 않음.
- 결정: 주인님(2026-10-27) 「넣도록 하고 담당자는 추후에 정해줄께」 → 구현 담당 미정.
- 플랜: [`PLAN_20261027_HASHTAG_SETS_POST_QUEUE.md`](PLAN_20261027_HASHTAG_SETS_POST_QUEUE.md) — 새 게시 엔진 없이 지금 예약 실행(`dispatch.ts`)을 그대로 쓰고, 대기열에 넣을 때 다음 빈 시간을 `scheduled_at`에 채우는 방식. DB 새 표 2개(사전 승인), 빌드 1~2회, AI 호출 없음.
- 상태: 처리 대기(담당 지정 전). 분석 보고서 `../../docs/analysis-marketing14-20261027/REPORT.md` §9.

> **2026-11-01 미처리 인수인계:** API 키 「암호화」 문구가 실제와 다를 수 있음, 주인님 결정 대기. 상세: [`docs/HANDOFF_20261101_MVS_DEPLOY_AND_API_KEY_WORDING.md`](../../docs/HANDOFF_20261101_MVS_DEPLOY_AND_API_KEY_WORDING.md)

## 2026-11-13 전체 점검에서 발견 (정책 담당 세션 `claude-win-20261112-policy`)

> 점검 기준: 코드 v1.73(운영 DB v1.72 — v1.73은 디자인 템플릿 91 적용분 미배포), `git log` 최근 15개, `node scripts/pending-check.mjs insta_auto_poster`. 이미 위에 적힌 항목(피드 30일 정리 없음 79줄, 상세페이지 복사본 82줄, 해시태그 묶음·대기열 119줄, 키 「암호화」 문구 결정 대기)은 다시 쓰지 않았습니다.

### 1) 프로그램 로직·기능
- **NewsBlur 비밀번호를 그대로(평문) 저장** — `src/lib/actions/newsblurAccount.ts:33-35`가 `newsblur_accounts`에 `password`를 그대로 upsert합니다(회원 본인 행, 저장 전 로그인 확인은 함). 영향: DB가 새면 회원의 NewsBlur 비밀번호가 그대로 드러남. 우선순위 **중간**. 상태: **하지 않음 — 2026-11-14 주인님 결정 「그냥 기존대로 저장해」**(지금 방식 유지, 다시 제안하지 않음).
- **카드뉴스 30일 정리에 「보관 열외 회원」 처리가 없음** — `src/lib/cardnews/instagram/posts.ts:164-169` `cleanupOldPosts()`가 `created_at` 30일 지난 `cns_insta_posts` 행·이미지를 회원 구분 없이 지웁니다. 루트 공통 규칙(`profiles.retention_exempt = true` 회원은 제외, `docs/PENDING_DEPLOYS.md` 40줄)과 다름. 우선순위 **중간**. **상태: 이번에 고침(미배포)**(2026-11-13) — `cleanupOldPosts()`가 `src/lib/retentionExempt.ts`(`loadRetentionExemptIds`·`exemptInFilter`)로 예외 회원 행·이미지를 빼고 지우며, 예외 목록을 못 읽으면 그 회차 30일 삭제를 건너뜀(멈춘 「게시 중」 처리만 계속). 크론 `/api/cardnews/instagram/dispatch`(5분)는 그대로.
- **피드 AI 이미지 화면비 9:16(기본)·16:9가 인스타 피드 허용 비율과 맞는지 미확인** — `src/components/posts/PostForm.tsx:52-55` 선택지는 9:16·1:1·16:9이고, 저장 때 JPEG 변환(`src/lib/posts/instagramJpeg.ts`)은 비율을 자르지 않습니다. 인스타 피드는 보통 4:5~1.91:1 사이만 받는 것으로 알려져 있어 9:16 게시가 거절되거나 잘릴 수 있습니다(실제 게시 결과 미확인). 우선순위 **중간**. 상태: 제안(9:16 게시 실측 → 필요하면 4:5 선택지 추가 또는 게시 전 4:5로 맞추기).

### 2) 화면·가독성·사용 편의
- **설정 하단 「📖 연동 매뉴얼」 버튼이 흰 바탕** — `src/components/settings/GuideLinkButton.tsx:26`(`bg-white text-neutral-700`)가 어두운 테마 화면에서 혼자 밝게 튑니다. 우선순위 낮음. 상태: 제안(디자인 담당 — 템플릿 91 색으로).
- **카드뉴스 매뉴얼 FAQ에 내부 기술 이름** — `src/app/(dashboard)/cardnews/guide/page.tsx` 「작업 도중 페이지를 닫거나…」 답에 `ProjectProvider`·「1.5초 단위」가 그대로 나옵니다(1.5초 값은 이번에 미확인). 우선순위 낮음. 상태: 제안(쉬운 말로 「자동 저장」만 안내).
- **(이번에 고침, 미배포)** 설정 키 칸마다 「📖 발급 방법」 링크 — 아래 4)·5) 참고.

### 3) 다른 자동화 프로그램과 연계
- 피드 새 글 화면이 다른 프로그램에서 넘어온 이미지·캡션을 받는 경로가 3가지(`?imageUrl=` 감성 글귀, `?from=shop-detail&shopImage=` 상세페이지, `?caption=&hashtags=` 4컷 만화)로 흩어져 있습니다. 매뉴얼에는 이번에 한 줄로만 안내했습니다. 우선순위 낮음. 상태: 제안(받는 경로 목록을 이 문서나 프로그램 비교표에 한 표로 정리).
- 게시글 상세 「📨 업무 워크스페이스로 보내기」(v1.72, U10)가 매뉴얼에 없었음 → 이번에 FAQ에 추가(미배포).

### 4) 매뉴얼과 실제 기능의 차이 (이번에 고친 것 / 남은 것)
- **이번에 고침(미배포)** — `src/app/(dashboard)/guide/page.tsx`
  - 4단계 「25개 해시태그」 → 실제 프롬프트는 5~10개(`src/lib/ai/generator.ts:49`, 주제 수집 경로 8~10개 `src/lib/ai/collector.ts:326`)라 「해시태그(5~10개)」로. 직접 첨부·무료 사진이면 AI 없이 저장된다는 안내 추가.
  - 3단계 RSS가 실제로는 본인 NewsBlur 계정 연결 방식(`src/lib/actions/candidates.ts:117-144`)임을 적음.
  - 5단계 링크가 대시보드(`/dashboard`)였던 것을 실제 게시 위치인 게시글 관리(`/posts`)로, 「게시방식 결정」(임시저장·예약 게시·즉시 게시, `PostForm.tsx:963-970`) 설명.
  - 팁 「4:5 세로형(1080×1350)」 — 피드 새 글에는 4:5 선택지가 없음 → 실제 선택지(9:16·1:1·16:9)와 카드뉴스 스튜디오 안내로. 「무손실 나노바나나 2.1, 1080px 정규 규격」 — 그런 크기 맞춤 코드가 없음 → 실제 모델 선택지와 1장 가격대(`src/lib/ai/nanoBananaModels.ts:41` 주석), JPEG 자동 변환으로. 「20~25개 해시태그」 팁 → 실제 개수에 맞춤.
  - 1단계에 키 칸 옆 「📖 발급 방법」과 선택 키(Pixabay·Pexels·Apify) 안내.
  - FAQ 3개 추가: AI 없이 내 사진으로 올리기(직접 첨부·무료 사진·누끼 도구), 보관 기간(코드대로 — 카드뉴스 기록 30일 자동 삭제, 피드 자동 정리는 준비 중), 업무 워크스페이스로 보내기·다른 프로그램에서 넘겨받기.
- **이번에 고침(미배포)** — `src/app/(dashboard)/cardnews/guide/page.tsx`
  - 5단계 「내보내기 & 캡션 복사 / PNG·ZIP」 → 실제 메뉴 이름 「저장·인스타 게시」, 한 장씩·ZIP 저장, 같은 화면에서 인스타 바로 게시·예약(`src/components/cardnews/studio/InstagramPublishPanel.tsx`).
  - FAQ 2개 추가: 🔍 인기 게시물 수집(공식 API/Apify·즐겨찾기·릴스 영상/말소리 분석), 무료 사진 배경·30일 보관.
- **남은 것**: 카드뉴스 FAQ 「고해상도 무손실 PNG로 1:1 픽셀」 문구는 내보내기 렌더 함수(`renderCardToBlob`) 형식을 끝까지 확인하지 못해 그대로 둠(미확인). 로그인(PC 1곳 + 모바일 1곳) 안내는 이 프로그램이 아직 로그아웃 범위·기기 정보 전달을 적용하지 않아(아래 5) 넣지 않음.

### 5) 정책 점검 (pending-check 결과)
- 저작권·분석 금지 고지: `NOTICE` 있음(커밋 `9810804f1`·`1def2373a`), pending-check 경고 없음.
- **저장공간 위젯 한 줄 미적용** — `src/app/layout.tsx`에 `storage-widget.js` 없음. 다음 배포 때 함께. 상태: 대기.
- **범위 없는 로그아웃** — `src/lib/actions/auth.ts:79` `supabase.auth.signOut()` → `signOut({ scope: "local" })`로. 상태: 대기(다음 배포 때, 안내 루트 `docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md`).
- **서버 로그인 기기 정보 미전달** — `src/lib/supabase/server.ts:13` `createServerClient`에 `global.headers["User-Agent"]` 없음. 상태: 대기(같은 안내 2-2절).
- 30일 정리 예외 회원: 위 1)의 `cleanupOldPosts` 항목. 피드 `insta_posts`는 정리 자체가 없음(79줄 기존 항목).
- 공용 사본 미배포(`member-scheduler` 15개 확대·`instagram-publish` 분리)는 pending-check 표 기준 이미 v1.68에 나감 — 표 정리는 다음 배포자 몫.

### 6) 설정 화면 API 키·연동 링크 버튼 (이번에 고침, 미배포)
- `src/components/settings/ApiKeyRow.tsx`에 선택 속성 `guideId` → 키 칸 버튼 줄에 「📖 발급 방법」(새 창, `https://www.buylife.xyz/guides/<id>`). 버튼 줄은 좁은 화면에서 줄바꿈되게 `flex-wrap`.
- `src/app/(dashboard)/settings/page.tsx`: OpenAI·Claude·Gemini·Perplexity·Pixabay·Pexels·Meta(Instagram/Facebook 앱 ID·시크릿 4칸 → 인스타그램 연동 매뉴얼) 칸 옆에 링크. 하단 「📖 연동 매뉴얼」 상자에 Pixabay·Pexels 버튼 추가. 배포판(독립 모드)은 숨김.
- `src/app/(dashboard)/cardnews/settings/page.tsx`: Gemini·OpenAI·Claude 키 카드 설명 아래 「📖 발급 방법」.
- **매뉴얼 글 없음(버튼 못 넣음)**: Apify(인기 게시물 수집 토큰), cron-job.org(예약 발행 키), NewsBlur(RSS 계정). 메인 사이트 `platform_guides`에 글이 생기면 `GUIDE_BY_PROVIDER`에 한 줄 추가.

## 2026-12-01 🟡 미배포 대기 — 카드뉴스 홈 「주식 초안 파일 가져오기」 버튼 주석 처리로 일시 제외 (Claud-video 대행, 주인님 지시)
- 주인님: 「이게 여기 왜있어 주식 초안 가져오기 기능 빼」 → 「나중에 필요하면 다시 추가할테니까 지금은 주석처리로 기능 제외시켜」.
- `src/app/(dashboard)/cardnews/page.tsx`의 버튼·숨은 파일 입력·가져오기 함수·상태·완료 안내만 주석 처리(코드 삭제 없음). 서버 분기(`api/projects/route.ts`)·`lib/cardnews/stockDraftImport.ts`·시험 파일은 그대로 둠 — 다시 켤 때는 `(일시 제외)` 주석을 풀면 됨.
- 검수: tsc 0, 린트 결과 수정 전과 같음(기존 오류 1건 `set-state-in-effect`는 원래 있던 것). 작은 화면 수정이라 **다음 INSTA 배포 때 함께, 버전 +0.01**.
- 원래 담당(Claude-sns `term_76f22608`) 터미널이 닫혀 있어 영상 담당이 대신 처리함.


## 2026-12-01 🟡 미배포 대기 (v1.79 후보) — 📥 수집한 게시글 주제로 카드뉴스 만들기 (Claude-sns `CC-SNS-01`, 주인님 채팅 승인)
- **무엇**: 카드뉴스 기획 시작 방식에 「📥 수집 주제로」(내 `insta_candidates` 최근 30건 → 고르면 이름·핵심 주제·참고 자료 채움), 게시글 주제 수집 목록 카드마다 「🎨 카드뉴스 만들기」(`/cardnews/plan?candidate=<id>` → 새 카드뉴스로 시작, 배포판 숨김). 문구 생성은 참고 자료의 사실·항목을 가운데 장에 나눠 담고 문장은 새로 씀 + 리메이크와 같은 연속 6어절 겹침 검사(API·문구 화면 장별 표시).
- **파일**: `src/lib/cardnews/candidateSource.ts`(새, 순수 함수) · `src/app/api/cardnews/candidates/route.ts`(새, 본인 글만 가볍게 조회 — `/api/candidates/snapshot`은 NewsBlur 로그인까지 해서 쓰지 않음) · `src/components/cardnews/studio/CandidatePicker.tsx`(새) · `cardnews/plan/page.tsx`·`copy/page.tsx` · `api/cardnews/copy/route.ts` · `ai/copyPrompts.ts`(`sourceText`) · `types.ts`(`SourceState`, `startMode` "source") · `sanitize.ts`(6000자 한도) · `components/candidates/CandidateList.tsx` · 시험 `tests/cardnews/candidateSource.test.mjs`(8개). DB 변경 없음.
- **함께 고친 것**: 기획 화면 다크 테마 대비 — 「문구를 쓸 AI」 제목(검정 → 밝은 글자), 추천 주제 칩·페이지 수 선택칸의 흰 바탕.
- **검수**: tsc 0, `test:cardnews` 93/93, `test:own-meta`, `test:import` 2/2, 격리 사본 webpack 빌드 통과. ego 격리 검수(가짜 수집 목록): 세 시작 방식·목록 2건·고르면 주제/이름/참고 자료 안내·`?candidate=` 진입 후 주소 정리·375px 가로 넘침 없음.
- **미확인(배포 뒤 운영에서)**: 실제 로그인 회원의 수집 목록 조회, 문구 화면 안내 띠, 참고 자료로 실제 AI 문구 1회(시험 계정 본인 키·최저가 모델). 이 폴더 `.env.local`에 Supabase 값이 없어 내 PC 서버로는 DB 접속 불가.
- **배포**: 버튼 문구(`f79eaf690`)·AG-UI 디자인 3안 중 고른 안과 묶어 Master 순번으로 1회, 그때 버전 v1.79·DB 버전.
- **보류(주인님 12-01)**: 주식 콘텐츠 연계(주식 카드뉴스 초안 가져오기 `26879ba29`, 홈 버튼 주석 `7b71a0056`)는 주식 사이트가 어느 정도 완성된 뒤 고려 — 그 전엔 구현·노출하지 않음.
