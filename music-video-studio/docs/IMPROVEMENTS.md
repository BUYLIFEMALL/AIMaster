# 뮤직비디오 자동화 (music-video-studio) — 개선사항 및 고도화 제안 (IMPROVEMENTS)

> **⏳ 미배포 대기 — 보관함 삭제 DB 오류를 성공으로 숨기지 않음 (2026-11-27, Claude-video `CC-MOVIE-01`, Master `msg_ef8950ec8f95`)** — `a61c291ef`: `src/lib/music/renders.ts` `deleteRender`가 조회 DB 오류를 404 대신 500 「지우지 못했습니다」, 파일 삭제 뒤 행 삭제 DB 오류를 200 성공 대신 500 「보관 기록을 지우지 못했습니다」로 알림(오류 원문 없음, 같은 버튼 재시도로 회복). 정상 200·없음 404·저장소 500·본인 조건 그대로. 시험 `tests/renderArchive.test.mjs` 새 7개(전체 53/53), tsc 0, Windows 독립 PASS `msg_b27b12231d6f`. 같은 파일의 미배포 `96ee1428a`(보관함 한글 내려받기 파일명)와 함께 다음 배포 때 버전 +0.01. 실제 저장소에서 없는 파일 지우기 동작은 미검증(모의).

> **미배포 · MOV-MVS-ARCHIVE-300 (2026-11-26, Codex(Video) `CC-MOVIE-01`)** — 왼쪽 작업 메뉴의 「장면 영상 제작」 아래 「보관함」(`/archive`)에서 기존에 저장한 완성본까지 재생·MP4 내려받기·삭제 가능. 영상 한 편은 300MB(314,572,800바이트)까지 보관. 일반 회원의 총량은 공용 `member_storage_check` 정책에 연결하고 관리자·시험 계정의 총량은 무제한. 서명 업로드 완료 시 저장소의 실제 파일 크기를 확인.
>
> **운영 반영 조건** — 현재 비공개 `music-video-studio` 버킷은 52,428,800바이트·`video/mp4`로 확인. 승인 후 프로젝트 전역 상한이 314,572,800바이트 이상인지 먼저 확인하고, 버킷 상한만 314,572,800바이트로 설정한다. 전역 상한이 작으면 별도 승인 후 조정한다. 승인된 배포 뒤 실제 Edge와 시험 계정으로 50.5MB·300MB MP4 보관 및 1바이트 초과 차단, 새로고침 후 목록·재생·내려받기·시험 파일 삭제를 검수한다. 일반 회원의 총량 초과 안내와 기존 보관본 표시도 확인한다.

> **⏳ 미배포 대기 — Next.js 16.4.2 → 16.4.6 보안 업데이트 (2026-11-24, 영상 담당 `CC-MOVIE-01`)**: 내 PC `next build`가 `SecurityFatalError`(알려진 취약점, 16.4.4 이하)로 멈춤 → 원스톱·Shots(`9446ef0b2`)와 같게 `package.json`·잠금 파일만 올림. 빌드·시험 38·tsc 통과. **이대로 두면 다음 Vercel 배포가 빌드에서 실패했을 것** — 다음 배포 때 반드시 함께(버전 v1.32).

> **⏳ 미배포 대기 — Gemini Omni 1.2 전환 대비 (2026-11-24, 영상 담당 `CC-MOVIE-01`)**: 구글이 12-03부터 `gemini-omni-1.1-flash` 요청을 1.2로 자동 연결·1.2 단가로 청구합니다(공식 Omni 문서). 1.2는 길이를 `response_format.duration`("5s")으로 받고 **빠지면 10초로 만들어** 5초를 골라도 10초 값이 나갈 수 있어, 공용 기준 `videoModels.ts`·`videoProviders.ts`를 미리 바꿨습니다 — 기본 모델 1.2·단가 $0.07/초, 1.2 요청에 `duration` 추가(1.1 요청은 예전 그대로), 예전 1.1 이름은 `OMNI_LEGACY_ID`로 찾아도 1.2 줄로 연결(저장된 프로젝트 보호). 이 프로그램 사본도 기준과 같게 맞췄습니다. 시험·tsc 통과. **배포 전 조건**: 시험 계정 본인 Gemini 키로 1.2 실제 요청 1회(5초, 약 $0.35·500원 — 주인님 승인 뒤)로 길이·청구 확인. 12-03 전에 배포해야 효과가 있습니다. **음악 담당께**: `src/lib/music/presets.ts`의 「Gemini Omni Flash」 `usdPerSecond: 0.1`·`project.ts` 기본값 `gemini-omni-1.1-flash`는 고치지 않았습니다(이름은 1.2로 연결돼 동작은 정상, 예상 비용 표시만 실제보다 약간 큼). 원하시면 1.2·$0.07로 바꿔 주세요.

> **⏳ 미배포 대기 — Seedance 1.5 Pro 목록 제거 (2026-11-24, 영상 담당 `CC-MOVIE-01`)**: 공용 기준 `ai-video-studio/lib/video/videoModels.ts`(`video-models`)에서 fal **Seedance 1.5 Pro** 줄을 뺐습니다 — fal 모델 페이지에 「2026-11-11 제거·API 요청 불가」 공지(영상 담당 확인). 그 자리에 주석만 남김(이전 Kling v2.1 제거와 같은 방식). 이 프로그램 사본도 기준과 같게 맞췄습니다. 시험·tsc 통과. 화면에서 이 모델이 사라지는 것 말고는 바뀌는 점 없음. 다음 배포 때 함께.

> **✅ 배포됨 v1.31 (2026-11-15 `music-video-studio-orc0gu481`, 주인님 채팅 승인) — 버그 (영상 담당 `claude-win-video`)** · 운영 확인: 시험 계정 자료함 음악 8곡(Suno·AI 음악 스튜디오) 목록·미리 듣기 주소 표시: 「🗂️ 내 자료함 음악에서 고르기」 자료함 번호 검사식에 역슬래시가 빠져(`:d{1,4}$` → 끝 순번이 숫자가 아니라 글자 d여야 통과) **자료함 곡이 목록에 하나도 안 나오고 고를 수도 없던 문제** — `src/lib/music/amsSongs.ts` `LIBRARY_REF`를 `:\d{1,4}$`로 `70528df0f`. 11-12 `626c01d61`(자료함 음악 넓히기) 때 생긴 것으로 보임, 원스톱·뮤직비디오 두 곳 같음(저장소의 다른 곳에는 없음). 회원 기능이 안 되는 버그라 따로 배포를 주인님께 여쭘.

> **✅ 배포됨 v1.31(2026-11-15 영상 담당 `dfe032124` 「storage widget + login policy」, 2026-11-16 음악 담당 확인)** — 원래 표시: **⏳ 미배포 대기 — 영상 담당께 (2026-11-13, [역할: music] `claude-win-20261024-music`, 커밋 `b4403e8bd`)**: 공통 보완 — 로그아웃 `signOut({ scope: "local" })` 2곳 · 서버 클라이언트 `User-Agent` 전달. tsc·기존 시험 통과, 버전은 올리지 않음. 다음에 이 프로그램을 배포할 때 함께 나가며 그때 버전 +0.01. 근거 `docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md` · `docs/HANDOFF_20261111_STORAGE_WIDGET_ROLLOUT.md`.

> **✅ 배포됨 v1.30 (2026-11-12 `music-video-studio-79fiamka3`, 2026-11-13 음악 담당 확인) — 원래 표시: 미배포 대기 v1.30 (2026-11-12, 영상 담당 `claude-win-video`)**: 아래 「내 자료함」 요청 처리 — 곡 목록(`src/lib/music/amsSongs.ts`)에 자료함의 다른 음악을 더하고(AI 음악 스튜디오 곡은 가사·시간 가사 때문에 기존 방식 유지, PC에만 있는 무료음악 제외), 참고 이미지(`src/lib/music/aisImages.ts`)에 자료함의 다른 이미지를 더함. `signAmsSong`이 자료함 참조도 받아 다시 열기·최종 렌더가 그대로 동작. 화면 문구 「🗂️ 내 자료함에서 가져오기」. 공용 사본 `src/lib/memberAssets.ts`. 시험 34·tsc 통과, 화면 확인은 배포 뒤.

> **📥 「내 자료함」에서 가져다 쓰기 요청 — 영상 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시 「다른 프로그램이 자료함에서 바로 가져다 쓰는 공용 컴포넌트를 만들고, 담당께 요청」)**: 공용 컴포넌트 `member-assets-client`(기준 메인 사이트 `lib/library/memberAssets.ts`)를 만들었습니다. 지금 `amsSongs.ts`·`fmsSong.ts`·`aisImages.ts`로 따로 읽는데, 자료함으로 음악 3종·이미지 4종을 한 목록에서 고를 수 있습니다. 사용 순서·주의: `docs/MEMBER_LIBRARY.md` §2~§3(사본 붙이기 → 서버 API `listMemberAssets` → 화면 「내 자료함에서 가져오기」에서 `sourceRef` 저장 → 다시 열 때 `signMemberAssetByRef`). 붙일 때 `scripts/check-shared-modules.mjs`의 `member-assets-client` `copies`와 `docs/SHARED_MODULES.md`에 사본 경로를 추가하고, 버전·배포는 이 프로그램 규칙대로(작은 수정은 모아서 배포). 필수 아님 — 다음에 이 프로그램을 손댈 때 검토해 주세요.

> **🗂️ 「내 자료함」 연동 안내 — 영상 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시)**: 운영 DB `supabase/migrations/0061_member_assets_video_text.sql`로 이 프로그램의 렌더 결과(`mvs_renders.output_path`)이(가) 공용 자료 목록 `member_assets`에 자동 등록되고, **원본 줄을 지우면 자료함 줄도 함께 지워집니다**(보관 기간 = 이 프로그램 정리 규칙, 발행된 원고는 「발행 1년」 규칙 대상). **이 프로그램 코드·배포는 바꾸지 않았습니다.** 칸 이름·저장 경로(`{user_id}/…`)·상태 값을 바꾸면 트리거 함수 `member_assets_sync_mvs`도 함께 고쳐 주세요(트리거 오류 = 원본 저장 실패). 화면: https://www.buylife.xyz/library · 플랜 `docs/PLAN_20261111_MEMBER_LIBRARY.md` §9

> **✅ 끝(2026-11-13 음악 담당 확인: `9397fb311`은 11-12 v1.30 배포에 실림) — 📮 영상 담당께 — 미배포 대기 인계 (2026-11-10, [역할: music] `claude-win-20261024-music`, 주인님 지시 「IMPROVEMENTS.md에 영상 담당께로 남겨줘」)**
> 1. **남은 미배포 `9397fb311`**(영상 담당 커밋, 11-09): 공용 사본 `video-edit-composition`·`video-edit-timeline` 동기화 — `src/components/edit/Composition.tsx`(+18 −3)·`src/lib/edit/timeline.ts`(+9 −3), 장면 맞춤 칸(꽉 채우기 / 전체 보이기 + 흐린 배경). 기준 `ai-video-studio` v1.30은 11-10 배포됨, 이 프로그램만 남음. `check-shared-modules` 사본 8개 모두 OK(11-10 확인).
> 2. ~~같은 배포에 함께 나갈 것 `d1e710d68`~~ **정정(2026-11-10, 음악 담당)**: `d1e710d68`(11-06)은 v1.28(11-08) 배포 때 이미 나갔음 — 음악 담당의 착오. 이 프로그램에서 챙길 것 없음.
> 3. **기록 정리**: 바로 아래 「미배포 대기(2026-11-06) `3a550fe12`」는 11-08 v1.28 배포 때 이미 나갔음(`AGENTS.md` v1.28 「함께 나감」) → ✅ 배포됨(v1.28)으로 바꿔 주세요.
> 4. **배포할 때**: 급하지 않음, 다음 배포 때 함께(단독 빌드는 주인님 승인). 현재 v1.28 → v1.29(`src/lib/version.ts` + DB `programs.version`). 배포 전 `npx tsc --noEmit`·기존 시험·장면 맞춤 기본값에서 기존 렌더 모양이 같은지 확인. 배포 뒤 `docs/PENDING_DEPLOYS.md` 「대기 중」의 `9397fb311` 줄과 `d1e710d68` 해당 표시를 「내보낸 기록」으로 옮기고, 이 칸을 지우거나 ✅로 바꿔 주세요.
>
> ✅ **v1.29 배포(2026-11-11, `music-video-studio-7z0alazi4`, 영상 담당 `claude-win-video`)** — 위 인계 처리 끝(`9397fb311` 나감, `d1e710d68`은 v1.28에 이미 나감). 아래는 배포 전 확인 기록.
>
> **✔ 영상 담당 확인 (2026-11-10, [역할: video] `claude-win-video`)** — 인계 받음. ① 남은 미배포는 **`9397fb311` 하나뿐**: `d1e710d68`(11-06 22:28 커밋)은 v1.28 배포(11-08 12:46, 로컬 파일 업로드)보다 앞서 이미 함께 나감 → 권한 문서 줄에 ✅ 표시함. ② 배포 전 확인 끝: `check-shared-modules` 사본 4개(timeline·composition·voice·render-trace) OK, `npx tsc --noEmit` 통과, `npm test` 34개 통과. ③ 기본값 모양: 뮤직비디오에는 장면 맞춤을 고르는 화면이 없어 `fit`이 늘 비어 있음 → `blur` 경로가 안 켜지고 `objectFit: "cover"`·1.0→1.08 확대 그대로. 바뀐 것은 앞 그림에 `position:absolute; inset:0`이 붙은 것뿐(크기가 화면 전체라 모양 같음). 실제 렌더 대조는 배포 뒤 운영에서 1회. ④ 배포는 그대로 「다음 배포 때 함께」(단독 빌드는 주인님 승인 뒤).

> ~~미배포 대기~~ ✅ **v1.28 배포됨(2026-11-08, 함께 나감)** — (2026-11-06, 영상 담당 `claude-win-video`, 급하지 않음 — 다음 배포 때 함께)**: 공용 기준 코드 사본 동기화 `video-edit-timeline`·`video-edit-composition` + 새 사본 `src/lib/edit/renderTrace.ts`(`video-edit-render-trace`). 뮤직비디오 동작은 그대로이며(렌더 기록은 켜지지 않음, 언어 값 없으면 한국어 글꼴·기존 자막 나누기), 자막 글꼴 `NotoSansKR`에 latin-ext·vietnamese 부분집합이 더해졌다. tsc·시험 33개 통과. 배경: `ai-video-studio` V2 언어판(`ai-video-studio/docs/PLAN_20261106_V2_V5_OWN_CONTENT.md` §8).

> v1.15(2026-10-23) 「최종 뮤직비디오 만들기」 배포. 다음 개선 후보: ~~가사 시간표로 장면 길이 맞추기~~ ✅ v1.18(시간 가사가 아닌 곡은 고르게 나눔 — 실제 Lyria 시간 가사 곡으로는 아직 운영 시험 전, 시험 계정에 그런 곡이 없음), ~~BPM 기반 장면 전환~~ ✅ v1.19(브라우저 박자 분석, 박자 흐린 곡은 그대로 둠), 완성본 회원 저장소 보관(현재는 내려받기만), 장면별 카메라 움직임(팬·줌) 선택.

> ~~미배포 대기~~ ✅ 2026-10-23 배포됨: `/music?ams=`로 들어오면 그 곡을 자동으로 가져옴(가사가 바뀌면 확인) — 커밋 `5b9dba1af`. 세 프로그램이 함께 배포돼야 동작(AI 음악 스튜디오 → 원스톱·뮤직비디오). 다음 배포 때 함께(버전 +0.01).

> **작성 일자**: 2026-10-18  
> **작성자**: Antigravity (윈도우)  
> **기준 버전**: `v1.11`  
> **프로그램 공식 URL**:  
> https://music-video-studio.buylife.xyz

---

## 2026-11-20 Claud(Music) — 고지 파일 307 수정(미배포 대기, Master msg_7161cd9efd5e)
- `src/proxy.ts` matcher에서 `/robots.txt`·`/ai.txt` 두 경로만 정확히 제외(`robots\.txt$`·`ai\.txt$`) — 로그인 리다이렉트(307) 없이 정적 고지 파일 그대로. 비슷한 경로(`/robots.txt.bak`·`/ai.txt/x` 등)·화면·로그인 경로는 그대로 검사, API·정적 자원 제외는 기존과 같음. 시험 `tests/proxy-matcher.test.mjs`(고치기 전 matcher로는 고지 시험 실패 확인). 배포·push 없음 — 다음 배포 때 함께.

## ✅ 긴급 처리 완료 (2026-10-23, Claude Code 윈도우 — v1.12 배포)
- **Gemini API Veo 3.1 Preview 종료로 장면 영상 생성 실패 가능**: Google 공식 문서(https://ai.google.dev/gemini-api/docs/video)에 「The Veo 3.1 Preview in the Gemini API has been shut down」, 종료일 **2026-10-22**. 종료 모델 ID `veo-3.1-generate-preview`·`veo-3.1-fast-generate-preview`·`veo-3.1-lite-generate-preview` — 이 프로그램이 그대로 사용 중(`src/lib/music/presets.ts:41-46`, 기본값 `src/lib/music/project.ts:21`).
- **권장 대체**: `gemini-omni-1.1-flash`(같은 회원 Gemini 키, Interactions API) — 이미 공용 기준 코드 `ai-video-providers`(`ai-image-studio/lib/video/videoProviders.ts`, 사본 shots·shorts-onestop-studio)에 구현돼 있음. 연동 부분만 교체(이미지 프롬프트 규칙과 같이 프롬프트는 유지). 4·6·8초·16:9 등 옵션 차이 확인 필요.
- **상태**: ✅ v1.12로 처리·배포(커밋 `cea11442a`). 공용 `ai-video-providers` 사본으로 Gemini Omni Flash 사용. 크롬 시험 계정 실제 생성 1회 성공 — 글만 프롬프트 4초 → 4.01초·1280×720(16:9)·MP4 1.45MB, 장면 묘사와 일치.
- ~~미배포 대기~~ ✅ v1.13에 함께 배포(2026-10-23): 장면 화면 루프 버튼 문구 「On (8s)」→「On」(8초 고정 규칙 없어짐). 다음 배포 때 함께 — `docs/PENDING_DEPLOYS.md`.
- ~~**남은 확인**: 루프(시작 이미지 = 끝 화면)와 이미지→영상 생성은 실제 호출로 아직 시험하지 않음(가짜 응답 시험만 통과). 회원이 처음 쓸 때 오류가 나면 이 항목부터 확인.~~
- ✅ **실제 호출 확인(2026-11-20 Claud(Music), 주인님 「진행해」 승인)**: 운영 v1.31·시험 계정 본인 Gemini 키·ego 실제 화면. 장면 1 이미지 1장 생성 → 루프 On·4초·16:9로 「비디오 생성 → 렌더링 시작」 1회(확인 창 「생성된 이미지 기반 모션 적용, 약 $0.4」) → 35초 만에 「🎬 영상 준비 완료」, 결과 4.03초·1280×720 재생 정상. 루프 측정(160px 축소, 픽셀 평균 차이 0~255): 첫 화면↔끝 화면 12.8, 첫 화면↔중간 35.4 → 끝이 시작 화면 쪽으로 돌아오는 루프 동작 확인, 다만 완전히 같은 화면은 아님(이음매가 살짝 보일 수 있음). 이미지→영상과 루프를 한 번에 확인해 영상 호출은 1회로 줄임. 시험 뒤 루프 설정은 Off로 원복. 증거 `docs/evidence/mv-loop-image-video-live-20261120.png`. 비용: Gemini 이미지 1장 + Omni Flash 영상 4초 1회(공식 단가 ≈ $0.10/초 → ≈ $0.40, 실청구는 시험 계정 키 콘솔 기준).
- 후속 제안(미처리): 루프 이음매를 더 줄이려면 끝 0.3초를 첫 화면과 섞는 짧은 교차 페이드를 내보내기 단계에서 넣는 방안 검토(무료, 브라우저 처리) — 필요 여부는 회원 피드백 뒤.

## 1. 프로그램 로직 및 기능 개선

### 1) 오디오 파일 기반 비트(BPM) 분석 및 씬 전환 자동 동기화
- **현황**: 현재는 텍스트 가사를 Gemini AI가 균등 또는 맥락 기반으로 분할하며, 실제 Suno에서 생성된 음원 파일의 정확한 재생 시간(초)이나 비트 드롭 지점과는 수동으로 맞춰야 합니다.
- **개선안**: 1단계 또는 2단계에서 Suno에서 생성한 MP3 음원을 직접 업로드하면, 브라우저 Web Audio API를 통해 곡의 전체 길이, BPM, 비트 피크(Drop) 구간을 분석하여 씬의 타임스탬프를 음원의 실제 템포와 100% 일치하도록 자동 동기화하는 로직 구현.

### 2) 씬별 카메라 무빙(Camera Dynamics) 프리셋 파라미터화
- **현황**: 현재 씬 프롬프트에 일반적인 묘사 위주로 작성되어 Veo 렌더링 시 카메라 모션이 고정되거나 단순 패닝에 그칠 수 있습니다.
- **개선안**: 각 씬 카드마다 카메라 무빙 옵션(드론 샷, 패스트 줌인, 패스트 줌아웃, 360도 궤도 회전, 로우 앵글 틸트업 등)을 선택할 수 있는 직관적인 토글을 제공하여 Veo 3.1의 시네마틱 카메라 제어 성능을 극대화.

---

## 2. 사용자 인터페이스 (UI) 가독성 및 사용편리성 개선

### 1) 가로 스크롤 스토리보드 타임라인 뷰 (Timeline Deck View)
- **현황**: 현재 스토리보드와 씬 제작 화면이 2열 세로 카드 그리드로 나열되어 있어, 전체 곡의 시간 흐름(인트로 ➔ 벌스 ➔ 코러스 ➔ 아웃트로)을 한눈에 파악하기 어렵습니다.
- **개선안**: 비디오 편집 프로그램(프리미어, 캡컷)의 하단 타임라인처럼 가로 스크롤 방식의 '타임라인 모드' 뷰 토글을 추가하여, 재생 바(Playhead)를 움직이면서 각 씬의 연결감과 가사 진행을 시각적으로 확인할 수 있도록 개선.

### 2) 일괄 렌더링 진행률 링 차트 및 잔여 시간 실시간 카운트다운
- **현황**: 3단계에서 여러 씬의 비디오를 일괄 생성할 때 각 카드마다 개별 로딩 스피너가 표시되어 전체 진행 상황(예: 8개 중 3개 완료)을 상단에서 한눈에 파악하기 어렵습니다.
- **개선안**: 엔진 설정 랙 상단에 네온 링 프로그레스 바(Radial Progress)를 배치하고, "총 8개 씬 중 3개 완료 (예상 잔여 시간 약 2분 30초)"와 같은 전체 요약 피드백을 실시간 제공.

---

## 3. 타 자동화 프로그램과의 연계 가능한 기능

### 1) `ai-audio-extractor` (오디오 추출기)와의 연계
- **공식 서비스 URL**:  
  https://ai-audio-extractor.buylife.xyz
  ⚠ 2026-11-24 확인([역할: music]): 이 주소는 연결되지 않으며 같은 이름의 프로그램은 없습니다. 제안 당시 가정한 프로그램이므로 실제 연계 대상은 다시 정해야 합니다.
- **연계 방안**: 사용자가 Suno 음원을 업로드하면, `ai-audio-extractor`의 보컬/MR/드럼 분리 엔진을 호출하여 드럼 비트 트랙만 따로 추출하고, 비트가 강하게 떨어지는 구간을 시각화하여 씬 전환 컷(Cut) 타이밍을 추천해 주는 프로페셔널 뮤직비디오 편집 워크플로우 구성.

### 2) `shorts-viral-studio` (쇼츠 바이럴 스튜디오)와의 연계
- **공식 서비스 URL**:  
  https://shorts-viral-studio.buylife.xyz
- **연계 방안**: `music-video-studio`에서 제작된 9:16 심리스 무한 루프 비디오를 `shorts-viral-studio`로 바로 보내어, 감성적인 노래 가사 타이포그래피 자막과 바이럴 텍스트 후킹 배너를 얹어 쇼츠용 영상으로 1클릭 변환 배포.

### 3) `ai-image-studio` (AI 이미지 자동화)와의 연계
- **공식 서비스 URL**:  
  https://ai-image-studio.buylife.xyz
- **연계 방안**: AI 이미지 자동화에서 미리 만들어둔 일관된 가상 아티스트/아이돌 캐릭터 에셋을 뮤직비디오 스토리보드의 참조 이미지(Reference Face)로 직접 불러와, 모든 씬에서 동일한 캐릭터가 뮤직비디오에 출연하도록 일관성을 유지.

---

## 4. 타 서브프로그램 탐색 기반 추가개선 제안 (크로스 플랫폼 분석)

### 1) 18번 `youtube-script-studio` (유튜브 대본 생성기)
- **공식 서비스 URL**:  
  https://youtube-script-studio.buylife.xyz
  ⚠ 2026-11-24 확인([역할: music]): 이 주소는 연결되지 않으며 같은 이름의 프로그램은 없습니다. 제안 당시 가정한 프로그램이므로 실제 연계 대상은 다시 정해야 합니다.
- **분석 및 개선점**: 유튜브 롱폼 대본을 생성한 뒤, 각 챕터/단락별로 필요한 B-roll(배경 인서트 영상) 프롬프트를 자동으로 추출하여 `music-video-studio`나 이미지 생성 엔진으로 원클릭 전송하는 'B-roll 에셋 자동 생성 파이프라인'을 추가하면 영상 제작자의 작업 시간이 90% 이상 단축될 것으로 기대됨.

### 2) 15번 `shorts-maker` (쇼츠 자동 생성기)
- **공식 서비스 URL**:  
  https://shorts-maker.buylife.xyz
  ⚠ 2026-11-24 확인([역할: music]): 이 주소는 연결되지 않으며 같은 이름의 프로그램은 없습니다. 제안 당시 가정한 프로그램이므로 실제 연계 대상은 다시 정해야 합니다.
- **분석 및 개선점**: 기존 쇼츠 생성기에는 텍스트 기반 TTS 영상 위주로 구성되어 있으나, `music-video-studio`의 8초 심리스 루프(Seamless Loop) 영상 생성 로직을 사본 모듈로 탑재하여 감성 쇼츠/명언 쇼츠의 배경 영상 퀄리티를 한 단계 업그레이드할 필요가 있음.
- **✅ 배포됨(v1.12, 2026-10-23 — 데스크톱 화면에서 계정 위치 확인, 휴대폰 폭은 미확인)**: 좌측 메뉴 계정·로그아웃이 화면 맨 아래로 밀리던 것을 마지막 메뉴 바로 아래(8~16px)로 — `docs/SIDEBAR_LAYOUT_STANDARD.md` 「계정 이메일·로그아웃 위치」(메뉴 `flex-1`/틀 `justify-between`/계정 `mt-auto` 제거). 클래스만 바꿈, tsc 통과. **다음 배포 때 함께 내보내고(버전 +0.01) 데스크톱·휴대폰 폭에서 계정 위치 확인 후 이 줄과 `docs/PENDING_DEPLOYS.md` 줄 지우기.** (Claude Code 윈도우, YOUTUBE Shots v1.38과 같은 수정)

> **2026-11-01 미처리 인수인계:** 배포 전 필독: `Composition.tsx` 사본이 없는 `renderTrace`를 불러옴(배포 실패 위험), API 키 암호화 문구 점검. 상세: [`docs/HANDOFF_20261101_MVS_DEPLOY_AND_API_KEY_WORDING.md`](../../docs/HANDOFF_20261101_MVS_DEPLOY_AND_API_KEY_WORDING.md)

- **⚪ 미처리(2026-11-03 발견, Claude Code 윈도우 [역할: music])**: `src/lib/actions/auth.ts`의 `sanitizeRedirect`가 이동할 곳이 없을 때 `/convert`(이 프로그램에 없는 주소)로 보냄, `src/lib/auth.ts`의 기본값도 `/convert` — `redirect` 값 없이 로그인하면 404가 날 수 있음. `/music`으로 바꾸면 됨(한 줄씩). 다음 배포 때 함께. `free-music-studio`는 뼈대 복사 때 `/songs`로 고침.

## 2026-11-24 ⏳ 미배포 대기 — 음악 글 모델 이름 정리 ([역할: music])
- `src/lib/music/presets.ts` `TEXT_MODEL` `gemini-3.7-flash` → `gemini-3.8-flash`(3.7은 구글 문서에서 빠지고 3.8로 자동 연결되는 이전 모델, `docs/AI_MODEL_CATALOG.md` 5절). 실제 호출 모델은 같아 동작 변화 없음. tsc 0. 다음 배포 때 함께, 버전 +0.01.
