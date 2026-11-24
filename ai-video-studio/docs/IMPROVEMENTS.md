# AI 영상 스튜디오 — 개선 제안 (IMPROVEMENTS)

> **⏳ 미배포 대기 — 종료 모델 이름 표시 (2026-11-24, 영상 담당 `CC-MOVIE-01`, Master msg_6e17f091d1aa)**: 원인 `lib/generations.ts:171` `modelName`이 지금 목록(`findModel`)에서만 이름을 찾아, 목록에서 뺀 모델(Seedance 1.5 Pro·Kling v2.1) 기록은 원래 모델 번호 원문이 보였음 — 갤러리 카드·영상 합치기 갤러리·합치기 장면 이름·보관함 모델 필터 4곳. `lib/providers/catalog.ts` `retiredModelName()` 이름표(「… · 서비스 종료」)를 대체값 앞에 추가. 시험 114·tsc 통과. 다음 배포(v1.38) 때 함께.

> **🚀 다음 배포 v1.37 묶음 — 사전 점검 끝 (2026-11-24, 영상 담당 `CC-MOVIE-01`)**: v1.36 배포(`0c95c7982`) 뒤 코드 변경 6건 — `756c51b93` 로그아웃 local·서버 User-Agent, `63ce2ba9b` 시험 명령, `76082cf10` `/edit?asset=` 입구, `620b52a18` Seedance 1.5 Pro 제거, `6fbf1dcaa` Kling O3 단가, `b2bff264f` Omni 1.2 대비. 내 PC 점검: 시험 113·tsc 0·`next build` 통과(새 API `/api/library/asset` 포함), 0번 규칙 고지 고칠 곳 0, 저장공간 위젯 있음, 보관 예외 코드 있음.
>
> 배포 순서(승인 뒤): 첫째 Omni 1.2 실제 요청 1회 확인(요청함 `270dbb52`, 약 500원) → 둘째 Vercel 빌드 중 다른 배포 없음 확인 → 셋째 `lib/version.ts` v1.37 + DB `programs.version` → 넷째 배포 → 다섯째 Ready 뒤 시험 계정으로 만들기 화면 모델 목록(Seedance 1.5 없음·Omni 1.2 단가)과 `/edit` 확인. 12-03 전에 나가야 Omni 대비가 효과 있음. 같은 공용 사본을 쓰는 원스톱·Shots·뮤직비디오도 각자 다음 배포 때 함께.

> **⏳ 미배포 대기 — Gemini Omni 1.2 전환 대비 (2026-11-24, 영상 담당 `CC-MOVIE-01`)** (위 SNS 담당 「Omni 1.1 → 1.2 근거」 처리): 구글이 12-03부터 `gemini-omni-1.1-flash` 요청을 1.2로 자동 연결·1.2 단가로 청구합니다(공식 Omni 문서). 1.2는 길이를 `response_format.duration`("5s")으로 받고 **빠지면 10초로 만들어** 5초를 골라도 10초 값이 나갈 수 있어, 공용 기준 `videoModels.ts`·`videoProviders.ts`를 미리 바꿨습니다 — 기본 모델 1.2·단가 $0.07/초, 1.2 요청에 `duration` 추가(1.1 요청은 예전 그대로), 예전 1.1 이름은 `OMNI_LEGACY_ID`로 찾아도 1.2 줄로 연결(저장된 프로젝트 보호). 예시 파일 이름도 `gemini-omni-1-2-flash.{jpg,mp4}`로 바꿈(내용은 1.1로 만든 예시). 사본: 원스톱·Shots·뮤직비디오 맞춤, 이미지·인플루언서는 담당께 요청. 시험 113·tsc 통과. **배포 전 조건**: 시험 계정 본인 Gemini 키로 1.2 실제 요청 1회(5초, 약 $0.35·500원 — 주인님 승인 뒤)로 길이·청구 확인. 12-03 전에 배포해야 효과가 있습니다.

> **⏳ 미배포 대기 — Seedance 1.5 Pro 목록 제거 (2026-11-24, 영상 담당 `CC-MOVIE-01`)** (위 SNS 담당 「🚨 Seedance 1.5 Pro 종료」 요청 처리): 공용 기준 `ai-video-studio/lib/video/videoModels.ts`(`video-models`)에서 fal **Seedance 1.5 Pro** 줄을 뺐습니다 — fal 모델 페이지에 「2026-11-11 제거·API 요청 불가」 공지(영상 담당 확인). 그 자리에 주석만 남김(이전 Kling v2.1 제거와 같은 방식). 함께 모델 카드 예시 목록(`lib/providers/catalog.ts` `MODEL_EXAMPLES`)·예시 파일 2개(`public/examples/fal-ai-bytedance-seedance-v1-5-pro-image-to-video.{jpg,mp4}`)를 지우고 시험 한 줄을 Seedance 2.0으로 바꿨습니다. 사본: 원스톱·Shots·뮤직비디오는 영상 담당이 맞춤, 이미지 스튜디오·인플루언서는 각 담당께 요청. 시험 113·tsc 통과. 같은 날 fal 페이지로 Kling O3 단가를 확인해 $0.14 → $0.084/초로 고침(요청이 소리 끔이라 맞음, 원스톱 시험 기대값도 수정). Veo 3.1은 정상 서비스 중이라 그대로. Omni 1.1은 12-03 전까지 $0.10/초가 맞아 그대로 — 전환 때 1.2($0.07/초)로 따로. 다음 배포(v1.37 묶음) 때 함께.

> **📚 영상 담당께 — 참고 자료(2026-11-23, SNS 담당 `CC-SNS-01`)**: 사진 → 실사 인물 영상 모델 비교 레퍼런스 [`docs/HANDOFF_20261123_VIDEO_REALISM_MODELS.md`](../../docs/HANDOFF_20261123_VIDEO_REALISM_MODELS.md). 공용 영상 목록 정리 때 참고: Sora 2 API 9-24 종료, fal Veo 11-17 종료, Seedance 2.5·Kling 3.0·Hailuo H3가 인물 사실감 상위(직접 비교 시험 전).

> **📮 영상 담당께 — 다른 프로그램이 만든 영상 받기 입구 (2026-11-23, SNS 담당 `CC-SNS-01`, 요청만·코드 변경 없음)**: 주인님 승인 개선 「AI 인플루언서 영상을 영상 스튜디오 『영상 합치기』로 보내 배경음악·내레이션을 붙인다」. 지금은 AI 인플루언서 v1.28이 MP4를 내려받게 하고 https://ai-video-studio.buylife.xyz/edit 를 새 탭으로 여는 데까지만 합니다(`ai-influencer-studio/src/lib/platformPosts.ts` `VIDEO_MERGE_URL`). 회원이 파일을 다시 고르지 않도록, 로그인 회원 본인 저장소의 영상을 받아 합치기 목록에 넣는 입구(예: `/edit?from=` 같은 본인 소유 확인 주소)를 검토해 주세요. 생기면 SNS 담당이 버튼을 바꿉니다.
>
> **⏳ 미배포 대기 — 위 요청 처리: `/edit?asset=<sourceRef>` 입구 (2026-11-24, 영상 담당 `CC-MOVIE-01`, 주인님 채팅 승인)**: 새 API `app/api/library/asset/route.ts`(로그인·권한 확인 → `signMemberAssetByRef`로 **본인 자료함 영상만** 찾아 1시간 서명 주소를 응답으로만 돌려줌, 종류가 video가 아니거나 남의 것·지워진 것·PC에만 있는 것은 404) + `components/edit/EditStudio.tsx`에서 `?asset=` 처리(서명 주소로 받아 `addVideo` `trusted: false` 형식 시험, 실패 시 「MP4 내려받아 『영상 넣기』」 안내 — 파일 고르기는 그대로). 시험 113·tsc 통과. **전제**: 인플루언서 영상(`aif_assets`)이 `member_assets`에 등록돼야 동작 — SNS 담당께 트리거와 버튼 교체를 요청함(`ai-influencer-studio/docs/IMPROVEMENTS.md`). 미검증: `aif-assets` 버킷 교차 출처, 실화면. 근거 `.ai/results/MOV-AVS-INFLUENCER-MERGE-INTAKE-CC-MOVIE-01.md`. 다음 배포(v1.37) 때 함께.

> **🚨 영상 담당께 — fal Seedance 1.5 Pro 종료, 공용 목록에서 빼 주세요 (2026-11-23, SNS 담당 `CC-SNS-01`, 요청만·코드 변경 없음)**: fal 공식 페이지(https://fal.ai/models/fal-ai/bytedance/seedance/v1.5/pro/image-to-video )에 2026-11-11 제거·API 요청 불가로 나옵니다. 공용 기준 `lib/video/videoModels.ts`와 사본(ai-image-studio·shorts-onestop-studio·shots·music-video-studio·ai-influencer-studio)에 남아 있어, 화면에서 고르는 프로그램은 실패할 수 있습니다(급한 수정 후보, 실제 호출로는 확인하지 않음). 함께: 첫째, Kling O3 Standard 단가는 현재 $0.084/초(소리 끔)인데 목록은 $0.14 , 둘째, Gemini Omni 1.1은 12-03부터 1.2로 자동 전환. AI 인플루언서는 사본을 그대로 두고 `src/lib/video/videoChoices.ts`에서만 빼고 덮었으니, 기준을 고치면 알려 주세요.

> **🔔 영상 담당께 — Gemini Omni 1.1 → 1.2 자동 전환 근거 (2026-11-20, SNS 담당 `CC-SNS-01`, Master `msg_02defd776ab3`, 근거만 전달·코드 변경 없음)**: 공식 Omni 가이드에 「**2026-12-03부터 `gemini-omni-1.1-flash` 요청은 자동으로 `gemini-omni-1.2-flash`로 연결**」이라고 적혀 있습니다(https://aistudio.google.com/docs/omni). 이 프로그램 기준 표 `lib/video/videoModels.ts` `VIDEO_MODELS[0]`(기본값)이 1.1이고 사본(`ai-image-studio`·`shorts-onestop-studio`·`shots`·`music-video-studio`)도 같습니다. 영향: 1.2 공식 단가는 720p 출력 5,792토큰/초 × $12/100만 = **약 $0.0695/초**(입력 $1.50/100만 토큰 별도, 무료 등급 없음 — https://aistudio.google.com/docs/pricing#gemini-omni-1.2-flash)라 표의 1.1 단가 $0.10/초와 화면 「약」 요금이 달라집니다. 1.2는 길이 3~15초(기본 10초, 처음·끝 장면 지정 시 3~10초)·9:16·360p~4k를 문서로 확인했습니다. 모델 ID·단가 교체 여부와 시점은 영상 담당 판단(공용 기준이라 `--sync`·사본 영향). Mac 독립 검수 `msg_929e2633cc42` Google PASS. 상세 표: `docs/analysis-ai-influencer-20261118/PLAN6_SUPPLEMENT_20261119.md` 「R4-공식 문서 조사」.

> ~~**⏳ 미배포 대기 v1.36**~~ ✅ **v1.36 배포됨(2026-11-12, `0c95c7982`, DB v1.36 — 2026-11-24 영상 담당 확인)** (원래 기록: 2026-11-12, 영상 담당 `claude-win-video`): 아래 「내 자료함」 요청 중 남은 부분인 **만들기 화면 시작·끝 장면 사진을 자료함에서 고르기** 구현(`components/studio/CreateStudio.tsx` `LibraryImagePicker`, API `app/api/library/images/route.ts`) + 저장공간 위젯 한 줄(`app/layout.tsx`, v1.35 배포 때 빠뜨림). 생성 서버는 그대로(data 주소). 저장소 교차 출처 허용(`*`) 확인. 시험 113·tsc 통과. 화면 확인은 배포 뒤 시험 계정으로. 다음 배포 때 v1.36.

> **📥 「내 자료함」에서 가져다 쓰기 요청 — 영상 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시 「다른 프로그램이 자료함에서 바로 가져다 쓰는 공용 컴포넌트를 만들고, 담당께 요청」)**: 공용 컴포넌트 `member-assets-client`(기준 메인 사이트 `lib/library/memberAssets.ts`)를 만들었습니다. 편집(`lib/edit/amsSongs.ts`)의 배경 음악과 시작 이미지 고르기에 자료함 음악·이미지(4종)를 쓸 수 있습니다. 사용 순서·주의: `docs/MEMBER_LIBRARY.md` §2~§3(사본 붙이기 → 서버 API `listMemberAssets` → 화면 「내 자료함에서 가져오기」에서 `sourceRef` 저장 → 다시 열 때 `signMemberAssetByRef`). 붙일 때 `scripts/check-shared-modules.mjs`의 `member-assets-client` `copies`와 `docs/SHARED_MODULES.md`에 사본 경로를 추가하고, 버전·배포는 이 프로그램 규칙대로(작은 수정은 모아서 배포). 필수 아님 — 다음에 이 프로그램을 손댈 때 검토해 주세요.

> **🗂️ 「내 자료함」 연동 안내 — 영상 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시)**: 운영 DB `supabase/migrations/0061_member_assets_video_text.sql`로 이 프로그램의 완성 영상(`avs_generations.outputs[].path`)과 편집 결과(`avs_edits.output_path`)이(가) 공용 자료 목록 `member_assets`에 자동 등록되고, **원본 줄을 지우면 자료함 줄도 함께 지워집니다**(보관 기간 = 이 프로그램 정리 규칙, 발행된 원고는 「발행 1년」 규칙 대상). **이 프로그램 코드·배포는 바꾸지 않았습니다.** 칸 이름·저장 경로(`{user_id}/…`)·상태 값을 바꾸면 트리거 함수 `member_assets_sync_avs_gen / member_assets_sync_avs_edit`도 함께 고쳐 주세요(트리거 오류 = 원본 저장 실패). 화면: https://www.buylife.xyz/library · 플랜 `docs/PLAN_20261111_MEMBER_LIBRARY.md` §9

> **V1 소리 확인(2026-11-11, ego 시험 계정, 비용 0원)**: 말소리가 든 17.8초 영상을 영상 합치기에 넣고 「영상 원래 소리」 켜기 → 브라우저 렌더 17.7초 → MP4 5.2MB에 AAC 48kHz 스테레오 트랙, 평균 음량 -21.6dB(원본 -21.4dB)·최대 -5.1dB. V1(긴 영상 → 쇼츠)이 넘기는 「원본 소리 그대로」 렌더와 같은 경로라 V1 「소리 확인 남음」 해소.

> **실제 확인(2026-11-10, 영상 담당 `claude-win-video`, ego 시험 계정 본인 키)**: ① 🌐 언어판 일본어 — 예시 영상 2장면의 한국어 자막·내레이션 → 5.5초 만에 자연스러운 일본어로, 「지금 일본어판」 표시 ② 일본어 글꼴 — 미리보기에서 「今日のキャンプ準備完了！」가 `Noto Sans JP`로 네모 칸 없이 그려짐(브라우저 글꼴 loaded) ③ 🎙️ 해설 교차편집 받아쓰기 — OpenAI 키는 429(잔액)였으나, 주인님 지시로 **v1.31 받아쓰기 모델 선택**을 넣고 Gemini 3.8 Flash로 확인 끝(22.3초, 5문장 원문 그대로). 긴 영상 → 쇼츠도 Gemini 받아쓰기 + Claude 구간 고르기 확인(18.8초).

> ~~미배포 대기~~ ✅ **v1.32 배포(2026-11-11, `ai-video-studio-io1q4wjnb`)** (`claude-win-video`): 아래 개선 후보 처리 — `PICK_MODELS` Claude를 `claude-haiku-5-5`로, 요청에 `thinking: { type: "disabled" }`·`output_config: { effort: "low" }`(Haiku 5.5는 생각이 기본으로 켜지고 생각 토큰이 `max_tokens`에 들어가 JSON이 잘릴 수 있음). 관리자 Claude 키로 같은 요청 모양 1회 시험: 200·생각 토큰 0·JSON 정상(1원 미만). 시험 108. 다음 배포 때 함께(버전 +0.01), 배포 뒤 구간 고르기 1회 확인.
>
> ~~**개선 후보(2026-11-10)**~~ → 위에서 처리: 구간 고르기·번역(`askJson`)의 Claude 모델 `claude-haiku-4-5`는 모델 선택표 §4에서 「언제든 종료 가능 → `claude-haiku-5-5`」. 같은 값 $0.10/$0.50(선택표 1절)이라 바꾸면 더 싸고 최신 — 다음 배포 때 함께(시험: 구간 고르기 1회). 대상: `lib/clip/clipServer.ts` `PICK_MODELS`.

> ~~미배포 대기(2026-11-06, `claude-win-video`, `42f743503`)~~ → **v1.29 배포됨(2026-11-06)**: V2 「🎙️ 해설 교차편집」 `/narrate` — 내 해설 녹음 1개(MP3·M4A·WAV·MP4, 3분 이하) + 내 촬영본 2~10개 → 권리 체크 → 실행 기록(`/api/clip/rights`, `own_content_rights_log` tool `narration-cut`, 실패 시 시작 안 함) → V1과 같은 길로 소리 뽑기·본인 OpenAI 키 받아쓰기(`/api/clip/upload`·`transcribe`) → 문장이 20개를 넘으면 짧은 이웃끼리 합치고(`limitSegs`) 문장마다 장면 하나(`planCrossCut`: 장면 길이는 문장 시각을 따라가고, 촬영본은 번갈아 쓰되 같은 촬영본은 지난번 뒤에서 이어 쓰고 끝에 닿으면 처음부터, 장면보다 짧으면 `hold` 반복) → 화면에서 장면별 촬영본 바꾸기 → 영상 합치기로 넘김(`handoff` `kind: "narrate"`, `EditStudio` `addVideo` `collect`로 촬영본 형식만 맞춘 뒤 배치, 해설은 소리 칸 음량 100%·줄이기 없음, 촬영본 소리 끔, 9:16·효과 없음). 좌측 메뉴 🎙️ NEW. 시험 93개(`crossCut` 4개 추가)·tsc·로컬 빌드 통과. 플랜 [`PLAN_20261106_V2_V5_OWN_CONTENT.md`](PLAN_20261106_V2_V5_OWN_CONTENT.md) §2·§8. **다음 배포 v1.29(언어판과 함께)**. 실제 받아쓰기·렌더 확인은 배포 뒤 시험 계정(받아쓰기 3분 약 25원).

> ~~미배포 대기(2026-11-06, `claude-win-video`)~~ → **v1.29 배포됨(2026-11-06)**: V2 「🌐 언어판 만들기」 — 영상 합치기 2단계 아래 칸에서 영어·일본어·중국어(간체)·베트남어를 고르고 권리 체크 뒤 「○○판으로 바꾸기」를 누르면 장면 자막·내레이션을 회원 본인 키(Claude `claude-haiku-4-5` → Gemini → OpenAI 순, `lib/clip/clipServer.ts askJson` 공용화)로 번역해 바꾸고(`/api/edit/translate`, 최대 20장면, 실행마다 `own_content_rights_log` program `ai-video-studio` tool `lang` 기록 — 실패 시 시작 안 함), 음성은 비워 3단계에서 그 언어로 다시 만든다(`/api/edit/voice`에 `lang` — 언어별 읽기 지시, 받아쓰기 언어, 일본어·중국어는 낱말 시각 생략). 「번역 전 원문으로 되돌리기」(저장된 음성만 되살림). 그리기(`Composition.tsx`, 공용 기준)는 언어별 글꼴 — 한국어·영어·베트남어는 `NotoSansKR`(latin-ext·vietnamese 추가), 일본어 `NotoSansJP`, 중국어 `NotoSansSC`를 그 언어판일 때만 불러옴. 자막 나누기: 영어·베트남어 한 줄 1.6배, 일본어·중국어는 문장 부호·16자 조각(`cjkTokens`). 저장 형식에 `lang`(한국어는 생략). 공용 정리: `renderTrace.ts`를 `video-edit-render-trace`로 등록해 사본을 `music-video-studio`에 두어 v1.23부터 어긋났던 `Composition` 기준·사본을 맞춤(`check-shared-modules` 전부 OK). 시험 89개(`timeline` 4개·`translate` 3개 추가)·tsc·로컬 빌드 통과, `music-video-studio` tsc·시험 33개 통과. 플랜 [`PLAN_20261106_V2_V5_OWN_CONTENT.md`](PLAN_20261106_V2_V5_OWN_CONTENT.md) §2·§8. **다음 배포 v1.29**. 실제 번역·일본어 글꼴 그리기 확인은 배포 뒤 시험 계정(회원 키 비용 몇 원).

> **배포 완료(2026-11-06 v1.27, `claude-win-video`)**: V1 「✂️ 긴 영상 → 쇼츠」(받아쓰기·AI 구간 고르기·무음 줄이기·영상 합치기 연결·SRT). 플랜·결과 [`PLAN_20261106_V1_LONG_TO_SHORTS.md`](PLAN_20261106_V1_LONG_TO_SHORTS.md). 배포 때 v1.27. 다음 후보: 말하는 사람 따라가는 세로 맞춤, 낱말 단위 자막(오차 보정 뒤), 매뉴얼에 안내 추가.

> 기준 v1.01 (2026-10-23, Claude Code 윈도우) · https://ai-video-studio.buylife.xyz

## 관찰된 문제
- **[디자인 담당께 · 2026-11-11 영상 담당]** v1.28 전면 리뉴얼(`d075d0b0b`, 11-06)에서 만들기 화면 생성 요청의 값 이름이 바뀌어(`startImage`→`startImageUrl`, `aspectRatio`→`aspect`, `endImage`→`endImageUrl`, 응답 `generations`→`generation`) 서버와 어긋났고, 모델 고르기 칸도 빠졌습니다. v1.34에서 복구했습니다. 다음 리뉴얼 때는 **화면 모양만 바꾸고 `fetch` 요청 본문·응답 읽기 코드는 그대로** 두시고, `npm test`의 「화면이 보내는 값 이름 = 서버가 읽는 이름」 시험이 통과하는지 확인해 주세요. Vidu 실생성은 시험 계정 Vidu 크레딧 충전 뒤 재확인 대기.
- **fal 키 「없음」 오류(원인 미확정)**: 첫 배포에서 fal 사진→영상 요청 2번이 400 「fal API 키가 없습니다」(03:58·약 04:05 KST, 비용 없음). DB `user_api_keys`의 시험 계정 fal 행은 2026-10-21 이후 그대로 1개(로컬에서 같은 조회 정상). 조회 실패 기록(`lib/access.ts` `[getUserApiKey] 없음`, 키 값은 남기지 않음)을 넣어 재배포한 뒤 같은 조건 성공. **재발하면 Vercel 로그 기록부터 확인**.

## 미배포 대기
- 없음 — 다듬기 인물 추가 금지(`ffaae22b2`)는 v1.12로 배포·운영 확인(2026-10-24).
- (2026-10-23) 없음 — 인물 사진 거절 안내는 v1.03으로 배포됨.

## 실생성 확인 (2026-10-23 완료)
- 1차-나 5종 모두 성공 — Kling 3.0·MiniMax H3·Wan 3.0(v1.02), Veo 3.1 4.0초 1280×720·Seedance 2.0 4.04초 864×496(v1.03, 사람 없는 사진). Seedance 2.0은 생성이 약 4분 반으로 가장 느림 → 화면 안내 「보통 1~5분」 범위 안.

## 2차-나 (v1.05, 2026-10-23)
- 완료: 내레이션·자동 자막·편집 저장/불러오기·완성본 갤러리 저장·끌어서 순서·자르기 막대·자막 크기·R1 빠르게(갤러리는 시험 건너뜀).
- 개선 후보: ~~배경음악 덕킹~~ ✅ v1.06, ~~장면 자동 늘리기~~ ✅ v1.07(정지 대신 반복 재생), ~~크로스페이드~~ ✅ v1.07, ~~자르기 막대를 끌어서 조절~~ ✅ v1.09.
- 주의: 편집 저장은 내 PC 파일을 서버에 올리지 않음(원칙) → 불러올 때 다시 넣기. 완성본 갤러리 저장은 버킷 한도 50MB.

## 2차-가 영상 합치기 (v1.04, 2026-10-23)
- 관찰: R1 멈춤 감지에 클립당 약 8.7초(12초 시간 제한 중 기다림) — 하드웨어 인코딩 파일이 많으면 넣는 데 오래 걸림. 개선 후보: 파일 머리 정보(인코더 이름·B프레임 유무)로 먼저 거르기, 시험 시간 제한 단축(6초) 시험.
- 미확인: 휴대폰 촬영 영상(주인님 파일 필요), 1080p·16:9 운영 렌더 시간, 아주 느린 PC.
- 다음(2-나): 내레이션(원스톱 `tts.ts` 재사용)·자동 자막(`wordStarts`)·편집 저장(`avs_edits`)·완성본 갤러리 저장.

## 1. 프로그램 로직·기능
- ~~fal 새 모델 5종(1차-나)~~ 완료. ~~텍스트→영상(fal t2v 엔드포인트)·오디오 켜기 선택값~~ ✅ v1.08(공용 기준 확장), 1080p.
- ~~진행 중 작업이 4분 넘으면 화면에 「업체 사용량 확인」 안내~~ ✅ v1.10(운영 화면은 다음 실생성 때 확인).
- ~~영상 프롬프트 다듬기(Gemini, 회원 키)~~ ✅ v1.10. ~~다듬은 설명을 생성 기록에 남겨 갤러리에서 다시 쓰기~~ ✅ v1.11, ~~다듬기 결과 3개 중 고르기~~ ✅ v1.11.
- **(2026-10-24 발견 → ✅ v1.12 수정·운영 확인)** 다듬기가 사람이 없는 설명(「레코드판이 천천히 돌아가는 아늑한 홈 스튜디오…」)에도 3안 모두 「젊은 한국인」 인물을 새로 넣음. 근거: 운영 다듬기 1회(v1.11). 영향: 회원이 원치 않는 인물이 영상에 들어갈 수 있음(편집 칸에서 지울 수는 있음). 다음 첫 단계: `lib/promptPolish.ts` SYSTEM에 「설명에 사람이 없으면 사람을 넣지 않는다」를 넣고 같은 설명으로 1회 재확인(Gemini 1~2원) → 다음 배포 때 함께. 우선순위 중간.
- ~~새 기록의 `options.idea` 저장 운영 확인~~ ✅ 2026-10-24 v1.13 예시 생성 때 확인.
- **(2026-10-24 발견 → ✅ 같은 날 v1.15 제거, Shots v1.43·원스톱 v1.41 함께 / 뮤직비디오 사본은 그 세션 차례) Replicate Kling v2.1 업체 서비스 종료** — 생성 실패 `Error code 1203 … discontinued`. 공용 기준 `lib/video/videoModels.ts`의 `STUDIO_VIDEO_MODELS`·`VIDEO_MODELS` 둘 다에 남아 있어 사본 프로그램(ai-image-studio·music-video-studio·shorts-onestop-studio·shots)에서도 실패. 다음 첫 단계: 기준에서 제거(또는 대체 모델 지정) → `node scripts/check-shared-modules.mjs --sync` → 사본 쓰는 프로그램 시험·배포(회원 기능 실패라 바로 배포 대상, 빌드 최대 5회). 우선순위 높음.
- **(2026-10-24 발견 → ✅ v1.16 수정·운영 확인) 모델 카드 미리보기가 데스크톱에서 너무 큼** — 카드 폭(약 480px)만큼 16:9로 나와 카드 높이 약 350px, fal 7개면 2단계가 길어짐. 안: 데스크톱은 왼쪽 작은 썸네일(가로 128px) + 오른쪽 글, 휴대폰은 지금처럼. 다음 배포 때 함께 가능.

## 2. UI/UX·편의성
- ~~모델 카드에 짧은 결과 예시~~ ✅ v1.13(9개 모델), ~~프롬프트 게시판~~ ✅ v1.14(B안), ~~갤러리 모델별 거르기~~ ✅ v1.11.
- 확인 단계에서 남은 크레딧 안내 링크(업체 콘솔).

## 3. 다른 프로그램 연계
- AI 음악 스튜디오 곡 → 2차 편집 스튜디오 배경음악.
- 갤러리 영상 → 원스톱 쇼츠·Shots 장면, 뮤직비디오 장면 클립 생성 통일.

## 2026-10-24 게시판 A안(v1.19) 관리자 편집 — 저장 뒤 화면 반영이 느림 (Claude Code 윈도우 `claude-win-video`, 미구현)
- 근거: 운영 크롬 관리자 계정에서 「숨기기」·「다시 공개」를 누른 뒤 카드가 바뀌기까지 약 3.9초(`/api/prompts` 전체를 다시 불러옴). 그동안 버튼만 잠기고 진행 표시가 없어 「안 눌렸다」고 느껴 다시 누르기 쉬움(실제로 시험 중 두 번 누름).
- 제안: 저장 성공 응답(`preset`)으로 그 카드만 바로 바꾸고(낙관적 갱신), 목록 다시 불러오기는 뒤에서. 누른 버튼에 「저장 중…」 표시. 다음 배포 때 함께(작은 수정 — 미배포 대기로 모아 둠).
- **처리(2026-10-24, 주인님 지시 「진행중이라는 내용이나 진행임을 알리는 애니메이션을 추가해줘」)**: 누른 카드에 「숨기는 중…/공개하는 중…/저장하는 중…/지우는 중…」 + 도는 아이콘 배지, 그동안 버튼 잠금, 저장 응답으로 그 카드만 바로 바꾸고 목록은 뒤에서 다시 읽음. 편집 칸 저장 버튼 「저장하는 중…」. 커밋 `5b2c589b5`. ~~미배포 대기~~ → **배포됨**: 같은 날 디자인 리뉴얼 v1.20 배포(`ai-video-studio-9eovaet1l`)에 함께 실림. 운영 관리자 계정 확인 — 「숨기는 중…」 배지 0.06초, 카드 바뀜 2.4초(전 3.9초·표시 없음), 시험 뒤 되돌림. 리뉴얼로 편집·숨기기 버튼이 아이콘(이름표 「수정」「숨기기」「공개」)으로 바뀜.
- 우선순위: 보통(관리자만 쓰는 화면). 관련 파일: `components/studio/PromptBoard.tsx` `savePreset`.

## 2026-10-24 갤러리 「작게 줄이기(720)」 화질을 「균형」으로 (Claude Code 윈도우 `claude-win-video`, 주인님 결정, 미배포 대기)
- 근거: 비교 파일 `D:\PDS\영상화질비교_20261024` — 「작게」(crf 27, 약 0.3MB)는 움직임에 뭉개짐이 보이고 「균형」(crf 23, 약 0.5MB)은 원본과 거의 같음. 주인님 결정 「균형으로 해」.
- 처리: `lib/edit/pcVideo.ts` `gallerySmallCommand`가 `compress` 품질 `balanced`를 보냄(긴 변 720 그대로, 버튼 이름 「작게 줄이기(720)」·파일 이름 `-small.mp4` 그대로). 시험 기대값 1줄 수정, 시험 55·tsc 통과.
- 배포: ~~미배포 대기~~ → **v1.21 배포됨(2026-10-24)** — 갤러리 서명 한 번에 개선과 함께 실림(AGENTS.md v1.21 ③, 커밋 `4e1776da0`). 회원 PC 렌더러는 바꿀 것 없음(1.30이 이미 `balanced` 지원).

## 2026-10-24 영상 합치기 「영상 만들기」 맥에서 25분 (Claude Code 윈도우 `claude-win-video`, 맥미니 발견, 플랜 보고·미구현)
- 근거: 맥미니(인텔 i7-8700B) 5초 영상 1개 약 25분, CPU 약 25%. 윈도우 같은 조건 5.3초 → 맥만의 문제. 글꼴 121건은 첫 화면에서 이미 다 받음(렌더 원인 아님).
- 유력 원인: 맥 크롬 하드웨어 인코딩(WebCodecs·VideoToolbox) 대기 — 맥에서 재야 확정.
- 플랜: `docs/PLAN_20261024_EDIT_RENDER_SPEED.md` — 1단계(남은 시간 안내·진단 기록·`?render=software` 시험)를 v1.21에 묶음, 맥미니 측정 뒤 2단계 결정.
- 우선순위: 높음(맥 회원은 사실상 못 씀). 관련 파일: `components/edit/EditStudio.tsx` `startRender`.

## 2026-10-24 v1.21 배포 결과와 남은 것 (Claude Code 윈도우 `claude-win-video`)
- 배포됨: 영상 만들기 진단 1단계·갤러리 서명 한 번에·화질 「균형」(위 두 항목 처리 완료, AGENTS v1.21).
- ~~미배포 대기~~ → **v1.22 배포됨(2026-10-25)**: 남은 시간을 전체 진행률(그리기 70%·인코딩 30%)과 지난 시간으로 계산 `d8c0aed57` — 라이브러리 값은 그리기 속도만 봐서 인코딩에서 막히는 PC에선 짧게 나오고 느림 안내가 안 뜸. 다음 배포 때 함께.
- 제안(전체 프로그램 공통, 미착수): 서브프로그램 서버 지역 미지정(기본 미국 동부) — 권한 확인 한 번에 약 1.8초. 운영 DB 지역을 확인해 `vercel.json` `regions`를 DB 가까이 두면 모든 API가 빨라질 수 있음. 여러 프로그램에 걸친 설정이라 주인님 결정 필요.

- **v1.25 (2026-10-26)** 맥 렌더 막힘 원인 확정(GPU 2D 캔버스, 맥미니 플래그 시험) → 맥은 메모리 쪽 2D 캔버스 기본, 형식 확인에도 적용, 형식 확인 6초 제한이 실제로 끝나게. 윈도우 운영 확인 끝. **남은 일**: 맥미니 기본 주소 재측정(§17) · 사진 장면 넣기 기능 없음(시험 ①에서 확인, 필요하면 별도 제안).
- **v1.24 (2026-10-25)** 맥 인코더 35초 대기 4단계: `?render=realtime`(인코더 `latencyMode: "realtime"`), trace에 인코더 대기열, 막힘 안내 15초, 정리 묶임 새로고침 안내. 윈도우 운영 확인 끝. **남은 일**: 맥미니 `trace,software`·`trace,realtime` 재측정(§12-1) → 빠른 쪽을 v1.25에서 맥 기본값으로(빌드 별도 승인).
- **v1.23 (2026-10-25)** 맥 렌더 3단계: `?render=trace|nopace|htmlcanvas` 단계별 시간, 멈추기 3초 보장, 30초 막힘 안내. 윈도우 운영 확인 끝. **남은 일**: 맥미니 재측정(PLAN §10 끝 절차) → 원인 줄 우회 또는 맥은 다른 렌더 길(4단계).
- **v1.22 (2026-10-25)** 맥 렌더 2단계: 맥은 렌더 중 소프트웨어 디코딩(기본), `?render=hwdecode|softdecode|verbose|software`, 진단 `decode`·`msPerFrame`, 「멈추는 중…」. 윈도우 운영 확인 끝(기본 5.0초·softdecode 5.1초). **남은 일**: 맥미니 재측정(기본 주소 1회 + `?render=hwdecode,verbose` 1회) — 그대로 느리면 3단계(맥은 「⚡ 내 PC 렌더러」 안내 등).

## 2026-11-09 [역할: video] 30일 예외 계정 화면 표시
- 처리: 보관함 영상 카드 — 관리자·시험 계정(`profiles.retention_exempt`)은 「자동 삭제 D-n」 대신 「보관 기간 제한 없음」(실제 삭제 예외는 원래 `cron/cleanup`에서 처리돼 있었음, 표시만 틀렸음)
- 남음: 영상 합치기 편집본(`components/studio/EditsSection.tsx`·`lib/edit/edits.ts` expiresAt)과 내 프롬프트(`PromptBoard.tsx` 「보관 D-n」)도 예외 계정에 삭제 예정일을 보여 줌 — 같은 방식(`isRetentionExempt`)으로 고치면 됨. 급하지 않음

## 2026-11-09 [역할: video] 후처리·내 영상 올리기 실제 시험(내 PC 개발 서버 + 운영 DB, 시험 계정 fal 키, 약 $0.69)
- 결과: 립싱크(Kling, 6초 인물 영상+윈도우 음성 7.4초) 성공 720×1440 소리 포함·입 모양 변화 확인 / 업스케일 480p→1924×1080 성공 / 배경 제거(초록) 성공 1280×720 / 장면 맞춤 「전체 보이기」 실제 MP4(720×1280)에 흐린 배경 들어감(브라우저 렌더 5초) / 내 영상 올리기(6초 MP4) 성공, 예외 계정 카드 「보관 기간 제한 없음」 표시 확인
- 고침: 립싱크 설명 「5MB 이하」 → 「MP3·WAV, 3MB 이하」(실제 제한과 맞춤)
- 남은 개선(급하지 않음):
  - 업스케일 예상 비용: 세로로 긴 영상(예 720×1440)은 결과가 1080×2160이라 Topaz가 1080p 넘는 단가(초당 $0.08)를 매길 수 있음 — 지금은 초당 $0.02로 안내. 결과 크기를 1920×1080 안으로 맞추는 배율 계산 검토
  - 배경 제거는 AI가 주인공을 고름(레코드판 영상에서 모니터만 남고 턴테이블이 지워짐) — 설명에 「사람·물건 하나가 뚜렷한 영상에 맞음」 안내 검토
  - 내 영상 올리기: start 뒤 올리다 멈추면 파일만 남을 수 있음(행 없음) — 30일 정리가 회원 폴더의 행 없는 파일까지 지우게 할지 검토
  - 편집본·내 프롬프트 「D-n」 표시 예외 계정 처리(위 항목)

## 2026-11-10 [역할: video] 위 남은 개선 4건 처리 → v1.30 배포(백로그 3차와 함께)
- ✅ 업스케일 배율: 실제 크기 기준으로 결과를 1920×1080(세로 1080×1920) 안으로 — 720×1440은 1.33배(958×1915), 1080×1080·1920×1080은 「이미 1080p 크기」로 막음. 크기를 못 읽으면 예전처럼 해상도 칸으로 계산
- ✅ 배경 제거 설명에 「AI가 주인공을 스스로 고름 → 사람·물건 하나가 뚜렷한 영상에 맞음」 추가
- ✅ 올리다 멈춘 파일: 화면 실패 시 즉시 지움(`step:"cancel"`, 줄이 없을 때만) + 매일 정리가 줄 없는 `video.mp4` 폴더(하루 지남)만 지움(`lib/uploadOrphans.ts`, 시험 2개)
- ✅ 편집본·내 프롬프트 예외 계정 「보관 기간 제한 없음」(내 프롬프트는 만료일 지난 것도 예외 계정이면 목록에 보임)
- 남음: 매일 정리의 「멈춘 올리기」 찾기는 회원 폴더를 하나씩 훑으므로, 회원이 아주 많아지면(1천 명 넘게) 한 번에 다 못 볼 수 있음 — 그때 따로 표에 올리기 시작을 적는 방식으로 바꾸기 검토

- **미배포 대기(2026-11-20, 영상 담당 `claude-win-video`, MOV-SHOTS-AVS-LOGIN-PREP)**: 로그아웃 `signOut({ scope: "local" })`(`lib/actions/auth.ts`, 비밀번호 재설정 화면 없음) + 서버 Supabase `User-Agent` 전달(`lib/supabase/server.ts`) — `docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md`. `tsc` 0·`npm test` 113/113·`pending-check` 공통 경고 0. 다음 배포 때 함께(급하지 않음).
- **참고 실측(2026-11-20, 음악 담당 CC-MUSIC-01 공유 msg_6c59837e2e22, `9a3301245`)**: Gemini Omni Flash(`gemini-omni-1.1-flash`, 공용 `ai-video-providers` 사본) 운영 `music-video-studio` v1.31 — 이미지 1장 기반 4초 요청 → 4.03초·1280×720, 생성 35초, 루프 On일 때 첫↔끝 화면 차이 12.8(첫↔중간 35.4)로 끝이 시작으로 돌아옴(완전 동일은 아님). 어림 비용 이미지 1장+영상 4초 ≈ $0.44(공식 $0.10/초, 실청구는 콘솔). 영상 쪽 단가 표(`VIDEO_MODELS` perSec 0.1)와 일치. 후속 후보: 루프 이음매 끝 0.3초 교차 페이드(무료).

- 2026-11-22 미배포 대기 — `npm test` 정비(MOV-AVS-NPM-TEST-SCRIPT, CC-MOVIE-01): 따옴표 없는 `tests/*.test.mjs`를 18개 파일 이름 나열로 바꿈. 윈도우 cmd는 글롭을 펼치지 않아 Node 자체 글롭 지원에 기대던 부분을 없앰(맥·리눅스 sh와 같은 동작). `--conditions=react-server --import tsx`는 그대로. 새 `tests/*.test.mjs`를 만들면 이 목록에도 추가.
