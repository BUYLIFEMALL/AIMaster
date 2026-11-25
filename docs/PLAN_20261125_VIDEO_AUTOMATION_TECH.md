# 개발 플랜 — 영상 자동화 신기술 적용 (병합 4건 · 개별 개발 2건 · 다른 분야 활용) [역할: video]

- 작성: 영상 담당 Claude(Movie) `CC-MOVIE-01`(세션 `claude-win-video`) · 2026-11-25
- 근거: 인수인계 [`docs/HANDOFF_20261125_VIDEO_AUTOMATION_TECH.md`](HANDOFF_20261125_VIDEO_AUTOMATION_TECH.md)(Tester `CX-QA-WIN-01`, `f49c636a3`), Master 접수 `msg_d96bf00d145c`, 주인님 채팅 지시(2026-11-25 「다시 자세히 검토해 개발 플랜 → 마스터 플랜」「병합건과 개별 개발건으로 나누어」「다른 섹션·카테고리에서도 활용할 수 있는 건 자세히 정리」)
- 상태: **플랜(주인님 결정 대기, 요청함 `6a9b6314-fd54-4632-858e-95dcce2486c6`·`84f27203-08ec-478c-929f-ff1c80d760ed` — 공용 DB `admin_dev_requests` `kind=owner_action`·`status=open`, `node scripts/dev-requests.mjs ask --as claude-win-video`로 등록, 관리자 화면 「수정 요청함 › 🙋 내가 해 줄 일」).**
- 보완: Master `msg_70464a5693da`(2026-11-25) — N1 Chrome 권한·사용자 동작 조건, M2 목표값·측정 검수 조건 보완. 코드·DB·빌드·배포 변경 0. 착수는 현재 영상 대기(원스톱 상품 출처 판정 · Next 16.4.6 묶음 · 공용 인코더 사본 · AVS 이용권 안내 배포) 뒤.
- 운영 DB 확인(2026-11-25, 읽기만): 아래 후보는 모두 `programs.is_active = true`. 「백업」 카테고리(`cardnews-studio`·`auto-detail-page`·`seo-thumbnail-pro`·`yt-playlist-studio`·`youtube-channel-consultant`·`naver-blog-auto-poster(-web)`·`suno-music-studio` 등)는 후보에서 뺐습니다.

---

## 0. 인수인계 재검토 — 실제 코드와 대조한 결과(정정 4건)

| 항목 | 인수인계 문서 | 실제 코드(2026-11-25 확인) | 플랜 반영 |
|---|---|---|---|
| M2 소리 크기 | 실행기 `audio` 명령을 영상 최종 단계에 연결 | 실행기(`video-to-gif/local-renderer/host/host.ps1` v1.30) `audio` 명령은 **`-vn`으로 영상을 버리고 소리 파일(mp3·aac·flac·wav)만** 만든다. 그대로 연결하면 영상이 사라진다 | **브라우저 측정·맞춤으로 변경**: 원스톱은 소리를 `OfflineAudioContext`로 미리 섞은 뒤 인코딩(`src/lib/render/mp4Encoder.ts` 28줄)하므로, 인코딩 직전에 소리 크기를 재고 배율만 곱하면 된다. 실행기·확장 갱신 0 |
| M2 대상 | 원스톱·AVS 최종 단계 | AVS 「영상 합치기」는 Remotion `renderMediaOnWeb`(`components/edit/EditStudio.tsx` 595줄)이 안에서 섞어 인코딩 전 버퍼에 손댈 수 없다 | AVS는 **트랙별 측정 → 각 트랙 볼륨 자동 제안**(Remotion `<Audio volume>`)으로 2단계. 1단계는 원스톱만 |
| 브라우저 소리 크기 코드 | 언급 없음 | 저장소에 **브라우저용 LUFS 측정 코드가 없다**(음악 프로그램은 모두 내 PC 엔진·실행기 ffmpeg `loudnorm`으로 잼: `free-music-studio/src/lib/engine.ts`, `ai-mastering-studio/src/lib/pcAudio.ts`) | 새 공용 모듈 `browser-loudness`(ITU-R BS.1770 K-가중·게이팅, 순수 함수) 신설 — 다른 분야 재사용 가치가 큼(§3) |
| N1 확장 | 기존 「내 PC 고속 변환」 확장에 추가(추천) | 그 확장(`video-to-gif/extension/manifest.json`)의 권한은 **`nativeMessaging` 하나뿐**. 녹화에는 새 권한이 필요하고, 필수 권한(`permissions`)으로 추가하면 경고가 있는 권한일 때 크롬이 이미 설치한 회원의 확장을 끄고 재승인을 요구할 수 있다(고속 변환까지 멈출 위험). 또 Chrome 공식 문서상 `tabCapture` 녹화는 **확장에 대한 사용자 동작(확장 아이콘 클릭 등)이 있어야** 하고, 다른 탭을 지정(`targetTabId`)하려면 그 탭에 `activeTab`이 부여돼 있어야 한다 — **주소 입력만으로 새 탭을 자동 녹화하는 무동작 방식은 보장되지 않는다** | 결정 3의 추천을 **「같은 확장 + 선택 권한(`optional_permissions`, `permissions.request`는 사용자 동작 안에서만)」**으로 바꿔 여쭘. 필요한 최소 권한(`tabCapture`·`activeTab` 등)은 사전 검증에서 정하고, 범용 `tabs`·광범위 사이트 접근이 필수라고 미리 단정하지 않는다. 근거: https://developer.chrome.com/docs/extensions/reference/api/tabCapture · https://developer.chrome.com/docs/extensions/reference/api/permissions |
| 원스톱 받아쓰기 | whisper-1 → Gemini 대체 | 원스톱 목록은 이미 `gemini-3.8-flash`·`gemini-3.5-flash-lite`·`gpt-transcribe`(`src/lib/transcribeModels.ts`), AVS는 `whisper-1` 포함(`lib/clip/transcribe.ts`) — 두 목록이 다르다 | M3에서 ElevenLabs를 넣으면서 **두 목록의 형식(공급자·단가·추천 표시)을 맞춘다**(공용화 여부는 M3 플랜에서 판단) |

그대로 맞는 것: M1 기준값(`ai-video-studio/lib/clip/clipPlan.ts` `SILENCE_DB=-35`·`SILENCE_MIN_S=1.2`·`KEEP_GAP_S=0.3`, 화면 문구 「1.2초 넘는 무음을 0.3초로」 `ClipStudio.tsx` 223줄), M4 기반(`video-to-gif/lib/eraseRegion.ts` — ffmpeg.wasm `delogo` 사각형, 순수 계산 시험 있음), GIF V4 화면 녹화(`video-to-gif/lib/screenRecord.ts` — `getDisplayMedia` 사람 선택 15초), `pc-renderer-client` 공용 등록(`docs/SHARED_MODULES.md` 68줄), ~~원스톱 내레이션 파일 올리기(`RenderView.tsx` 188줄)~~ → **정정(2026-11-25, Master `msg_6f9bf8701679`)**: 188줄은 **배경음악(BGM) 올리기**(`uploadBgm`)이며, 원스톱 내레이션은 **장면별 TTS 조각**뿐이다(녹음·올린 내레이션 경로 없음). 근거 `.ai/results/MOV-M1-ONESTOP-NARRATION-READ-CC-MOVIE-01.md`.

---

## 1. 병합 개발 — 기존 프로그램에 합치는 4건

순서(결정 1, 추천): **M1 → M2 → M4 → M3**. 무료 3건을 먼저 하고 유료 시험이 필요한 M3를 마지막에 둔다. 배포는 각 프로그램 대기 묶음에 합쳐 추가 빌드 0회 목표(실행 전 승인).

### M1. 쉼 자동 컷 설정 + 공용 모듈 `browser-silence-trim`

| 항목 | 내용 |
|---|---|
| 회원이 얻는 것 | 「말 사이 긴 무음 줄이기」의 기준을 고를 수 있음: 자를 쉼 0.2~1.2초(기본 1.2 그대로), 남길 쉼 0.1~0.3초(기본 0.3 그대로). 기본값이 같아 기존 결과는 바뀌지 않음 |
| 기준(새 공용) | `ai-video-studio/lib/clip/silenceTrim.ts`(새) — `findSilences`·`buildPieces`의 무음 부분을 옵션(`minSilence`, `keepGap`, `db`)을 받는 순수 함수로 분리. `clipPlan.ts`는 이 모듈을 불러 쓰고 기존 상수는 기본값으로 남김 |
| 사본 | `shorts-onestop-studio/src/lib/silenceTrim.ts` — **정정: 대상은 장면별 TTS 조각 안의 긴 쉼**(올린 내레이션 아님). 적용하려면 쉼을 뺀 새 음성 파일로 `Voice`(path·dur 재측정·words 앞당김)를 바꿔 끼워야 장면 길이·자막·미리보기·MP4가 맞음(경로 대조 `.ai/results/MOV-M1-ONESTOP-NARRATION-READ-CC-MOVIE-01.md`). **보류 — 실효성 확인 기준**: 시험 계정에 이미 있는 원스톱 장면 음성(읽기만)을 내 PC에서 `findSilences`로 재서, 기준 0.2~1.2초에서 장면당 줄어드는 초와 전체 영상 기준 줄어드는 비율을 표로 확인. 장면당 평균 0.3초 이상 또는 영상 길이 5% 이상 줄 때만 구현을 검토하고, 아니면 보류 유지(대안: 장면 사이 고정 간격을 회원이 고르게 — 별도 판단) |
| 화면 | AVS `ClipStudio.tsx` 체크 상자 옆 「자세히」 접기 안에 슬라이더 2개(드문 설정은 접기 — 자동화 지침), 원스톱 내레이션 올리기 칸에 체크 1개 |
| 시험 | 순수 함수: 기본값이면 기존 `clipPlan.test.mjs` 결과와 같음(회귀), 0.2초·0.5초·1.2초 경계, 남길 쉼 0.1/0.3, 소리 없음·전체 무음 파일, 최대 조각 수 20 |
| 등록 | `docs/SHARED_MODULES.md`·`docs/SHARED_FEATURE_MAP.md`에 `browser-silence-trim`(기준 AVS) 등록, `node scripts/check-shared-modules.mjs` 사본 일치 |
| 비용·버전 | 0 · AVS·원스톱 각 +0.01(다음 배포 때) |

### M2. 최종 영상 소리 크기 맞춤(-14 LUFS) + 공용 모듈 `browser-loudness`

| 항목 | 내용 |
|---|---|
| 회원이 얻는 것 | 영상마다 소리 크기가 들쭉날쭉하지 않게 **제안 목표값 -14 LUFS**(우리가 정한 기본값, 회원이 바꿀 수 있게 검토)로 맞춤. 특정 플랫폼의 공식 공통 규격이라고 표시하지 않는다. 완성 화면에는 측정값만 사실대로 표시(예: 「통합 소리 크기 -13.8 LUFS · 샘플 피크 -1.2 dBFS」). **확정(Master `msg_dbb6dea31c9d`): 첫 배포는 기본 끔, 회원이 켜면 기본 목표 -14 LUFS**(기존 회원의 다음 렌더 소리가 말없이 바뀌지 않게) |
| 기준(새 공용) | **확정: 첫 사용처 `shorts-onestop-studio/src/lib/audio/loudness.ts`**(2026-11-25 구현, 처음 계획한 AVS 위치에서 변경 — AVS는 2단계에서 사본): `measureLufs(channels, rate)` — ITU-R BS.1770(최신판 BS.1770-5 기준) K-가중 필터 2단 + 400ms 블록(75% 겹침) + 절대(-70 LUFS)·상대(-10 LU) 게이팅, 채널 가중치(좌·우 1.0), `samplePeak`, `gainForTarget(lufs, target=-14, peakCeiling=-1 dBFS)`(피크가 넘으면 배율을 줄임 — 리미터 없이 안전하게). **true peak(4배 오버샘플링)는 1단계에서 계산하지 않으며 화면·코드에서 「샘플 피크」와 「true peak」를 구분해 이름 붙인다**(true peak 표시는 계산을 넣을 때만). 근거: https://www.itu.int/rec/R-REC-BS.1770 |
| 1단계 적용 | 원스톱 `src/lib/render/export.ts` — `withSfx()`(효과음) 뒤·`encodeMp4()` 앞 한 곳에서 측정 → 배율 곱함. **공용 인코더 `mp4Encoder.ts`는 고치지 않음**(원스톱이 기준인 공용, 사본 4곳). 읽기 근거 `.ai/results/MOV-M2-ONESTOP-LOUDNESS-READ-CC-MOVIE-01.md`. 진행(2026-11-25): 측정 모듈 `051a381b8`→입력 경계 `51c19cb43`·`81bf6cecf`(Mac 수락) → 출력 연결 `84bb7de66`(Mac 연결 5건 통과) → 화면 옵션·결과 표시 `d45159d1c`(Mac 화면 검수 통과 msg_23865c0cf76d) → **격리 합성 MP4 1회 통과**(MOV-M2-1-RENDER: 제품 exportMp4·encodeMp4 그대로, 최종 혼합 PCM -15.60 LUFS·샘플 피크 -14.00 dBFS(+12 dB 상한) / MP4 디코드 ebur128 -15.6 LUFS, 근거 내 PC 임시 폴더 m2render). **미검수: 실계정 화면 클릭 MP4**(운영 배포 뒤, 시험 계정). 미배포 |
| 2단계 적용 | AVS 「영상 합치기」 — 트랙(영상 소리·배경음악·내레이션)별로 측정해 볼륨을 제안(회원 확인 뒤 적용). 렌더러 내부는 건드리지 않음. 읽기 준비 `.ai/results/MOV-M2-2-AVS-LOUDNESS-READ-CC-MOVIE-01.md` — 기존 볼륨 상태는 배경음악만 있어 원음·내레이션 볼륨 칸 추가 여부 Master 확정 대기 |
| 시험·검수 조건 | 아래 「M2 시험·검수 조건」 다섯 가지(참조 실측 대조 ±0.1 LU · 모노/동일 신호 스테레오 · ffmpeg 참조 ±0.5 LU · 샘플 피크 표기 · 경계 값) |
| 비용·버전 | 0 · 원스톱 +0.01(1단계), AVS +0.01(2단계) |

**M2 시험·검수 조건**

첫째, **참조 실측값과 대조**(Master 실측 `msg_624821fb43ef`, 2026-11-25, Windows ffmpeg `ebur128`, 입력: 997Hz 사인파 · 48kHz · 4초 · 채널마다 같은 피크 진폭, 4건 모두 종료 코드 0):

| 입력 | 채널 | 측정 결과(통합 소리 크기) |
|---|---|---|
| 0 dBFS 피크 | 모노 1채널 | -3.0 LUFS |
| 0 dBFS 피크 | 같은 신호 스테레오(좌·우 동일) | 0.0 LUFS |
| -20 dBFS 피크 | 모노 1채널 | -23.0 LUFS |
| -20 dBFS 피크 | 같은 신호 스테레오(좌·우 동일) | -20.0 LUFS |

브라우저 측정값이 위 실측과 ±0.1 LU 안이면 통과(절대값은 이 참조 실측 기준으로 표기). 둘째, **모노와 동일 신호 스테레오를 따로 시험**(같은 진폭에서 모노가 스테레오보다 약 3 LU 낮은 것이 정상 — 위 표와 같음. 원스톱 혼합 경로가 모노인지 스테레오인지 코드로 확인해 기대값을 정함). 셋째, **참조 계산과 대조**: 같은 WAV 견본 2~3개를 ffmpeg `ebur128`(또는 `loudnorm` 측정 출력)로 잰 통합 소리 크기와 ±0.5 LU 안에서 일치(내 PC 무료 시험, 결과 표를 결과 파일에 남김). 넷째, 샘플 피크 값과 표시 이름 확인(true peak로 표기하지 않음). 다섯째, 무음 = 측정 불가(배율 1), 400ms 미만 파일, 피크 상한 동작, 목표값을 바꿨을 때 배율

### M4. 개인정보 자동 찾기 → 지울 칸 제안 (GIF 변환 V5 지우기)

| 항목 | 내용 |
|---|---|
| 회원이 얻는 것 | 화면 녹화·영상에 찍힌 전화번호·이메일·주민번호 모양·카드번호 모양을 자동으로 찾아 지울 사각형을 미리 그려 줌. 회원이 확인·수정한 뒤 기존 「지우기」 실행(자동으로 지우지 않음) |
| 대상 | `video-to-gif` `components/EraseStudio.tsx` + 새 순수 모듈 `lib/privacyScan.ts`(글자 → 개인정보 패턴 판정·사각형 합치기) + 글자 읽기 모듈 `lib/ocr.ts`(브라우저 안) |
| 글자 읽기 엔진 | 후보 비교 뒤 하나: Tesseract.js(Apache 2.0, 한국어 데이터 약 수 MB 처음 1회 받기) vs 이미지 쪽 PP-OCRv4(외부 분석표 EXT-IMG-01). 판정 기준: 한국어 숫자·이메일 인식률, 첫 실행 받는 크기, 프레임당 시간 |
| 동작 | 영상에서 1초마다 1장(최대 30장) 뽑아 읽기 → 같은 자리 사각형은 합쳐 한 칸으로 → 화면에 노란 칸으로 표시 |
| 시험 | 순수 함수: 010-1234-5678·01012345678·이메일·주민번호 모양(앞 6 + 뒤 7)·카드 16자리 판정, 오탐 방지(날짜·가격·버전), 사각형 합치기·화면 밖 자르기(`clampRect` 재사용) |
| 비용·버전 | 0(브라우저) · GIF 변환 +0.01 |
| 개인정보 | 읽은 글자는 브라우저 메모리에서만 쓰고 서버·DB에 보내지 않음 |

### M3. ElevenLabs Scribe 받아쓰기 선택지 (유료 시험 승인 필요)

| 항목 | 내용 |
|---|---|
| 회원이 얻는 것 | 받아쓰기 세 번째 선택지 — 낱말 시각을 주는 모델(whisper-1 2027-02-26 종료 뒤 대안 후보). 원스톱에서 이미 등록한 ElevenLabs 키(목소리용, `user_api_keys` provider `elevenlabs`)를 그대로 재사용 |
| 대상 | `ai-video-studio/lib/clip/transcribe.ts`(목록에 `elevenlabs` 공급자 추가) ↔ `shorts-onestop-studio/src/lib/transcribeModels.ts`. 실패하면 기존 순서로 대체, 유료 호출 자동 재시도 0 |
| 선행 | ElevenLabs 공식 가격표 확인(날짜 기록) → 시험 계정 본인 키로 1~2분 파일 1회 시험 비용을 적어 **주인님 별도 승인** |
| 시험 | 응답 → 문장·낱말 시각 변환 순수 함수(저장한 응답 견본으로), 한국어 낱말 시각 오차를 기존 기록(최대 0.7초)과 비교 |
| 비용·버전 | 시험 1회 유료(승인 뒤) · 회원은 본인 ElevenLabs 요금 · AVS·원스톱 각 +0.01 |

---

## 2. 개별 개발 — 새로 만드는 2건

### N1. 사이트 자동 화면 캡처 엔진 (회원 브라우저 확장, 서버 녹화 없음)

| 단계 | 할 일 | 완료 조건 |
|---|---|---|
| 1. 확장 사전 검증(확장 폴더 규칙 준수) | **저장소 밖 임시 폴더를 쓰지 않는다** — 결정 3에 따라 기존 확장이면 `video-to-gif/extension/`(같은 확장 + 선택 권한), 새 확장·새 프로그램이면 `<새 프로그램>/extension/` 안에서만 시험판을 만든다(루트 AGENTS·CLAUDE 확장 작업 폴더 규칙). 시험 흐름: 회원이 녹화할 사이트 탭을 열고 → 그 탭에서 **확장의 「이 탭 녹화」 버튼(사용자 동작)** → 선택 권한 요청·허용 → 정해진 스크롤·대기 → 녹화 → WebM을 프로그램으로 전달. `chrome.tabCapture`(소리 포함) vs `captureVisibleTab` 연속 캡처(소리 없음) 비교 | 아래 「사전 검증 조건」 모두 기록 |
| 사전 검증 조건 | 첫째, **선택 권한 부여** 흐름(처음 1회 요청, 거부하면 녹화만 안 되고 나머지 정상). 둘째, **대상 탭 녹화 버튼**이 사용자 동작으로 인정되는지(`activeTab`·`targetTabId` 조건). 셋째, **취소**(녹화 중 중단·권한 창 취소)와 **권한 거부**(안내 문구, 재시도 경로). 넷째, **고속 변환 회귀**(권한 없는 상태·권한 준 상태 모두 기존 `gif`·`audio`·`loop`·`normalize`·`compress` 정상). 다섯째, **최소 필요 권한 목록 확정** — 범용 `tabs`·광범위 사이트 접근 없이 되는지 먼저 시험하고, 꼭 필요한 것만 남긴다. 여섯째, 30초 녹화 화질·끊김·CPU, 로그인 필요한 사이트에서의 동작 | 조건별 통과·실패를 결과 파일에 기록, 실패 시 결정 3을 다시 여쭘 |
| 2. 확장 기능(결정 3) | 추천: 「AIMaster 내 PC 고속 변환」 확장에 **선택 권한**으로 추가(처음 쓸 때만 권한 요청, 기존 회원 영향 없게 — 사전 검증 넷째 조건으로 확인). 팝업은 「이 탭 녹화」 큰 버튼 하나 + 상태 + 중단 | 기존 고속 변환 시험 통과, 권한 없는 상태에서 고속 변환 정상 |
| 3. 첫 사용처(결정 2) | 추천: 원스톱 장면 종류 「사이트 화면」 — 회원이 녹화할 사이트를 열고 확장 버튼으로 녹화 → 녹화본이 장면으로 들어가고 대본·목소리·자막은 기존 흐름. **주소만 넣으면 자동으로 녹화되는 무동작 방식은 약속하지 않는다**(사전 검증 결과로 가능한 범위를 다시 정함). 새 프로그램이면 이름 후보(인수인계 §5): **AI 화면소개 영상 자동화**(`screen-tour-video`) 추천 | 처음 설정: 확장 갱신 1번·권한 허용 1번, 매일: 사이트 열기 + 녹화 버튼 1번 |
| 지킬 것 | 회원 본인 브라우저에서만 녹화(우리 서버 0) · 로그인·보안문자 나오면 멈추고 알림(우회 금지) · 남의 사이트 내용은 소개·리뷰 목적 캡처로만, 코드·디자인 복제 금지(원칙 21) · 녹화 길이 상한 · 확장은 새 창 금지, 같은 창 새 탭 | — |
| 비용 | 개발 0, 확장 ZIP·manifest·DB 버전 함께 갱신(핵심 원칙 10), 첫 사용처 배포 1회(승인) | — |

### N2. HyperFrames 렌더 사전 검증 (채택 여부 판단 자료만)

| 항목 | 내용 |
|---|---|
| 목적 | HTML로 만든 자막·모션그래픽을 영상으로 굽는 HyperFrames(Apache 2.0)가 우리 방식(브라우저 렌더 + 회원 PC 실행기)에 들어올 수 있는지 판단 |
| 할 일 | 이 PC에서만(저장소 밖): 한국어 글꼴(Noto Sans KR) 단어 강조 자막 3종(원스톱 v1.57과 같은 모양) 렌더 → 품질·시간·설치 부담(Node 22·헤드리스 크롬·FFmpeg) 기록 |
| 판단 기준 | 회원 PC 실행기 2세대(헤드리스 크롬 포함)를 만들 가치가 있는지 · 지금 Canvas·Remotion보다 나은 점이 있는지 · 회원 설치 단계가 늘어나는지 |
| 하지 않음 | 운영 코드 연결, Remotion 일괄 교체, 서버 렌더 |
| 비용 | 0 |

---

## 3. 다른 분야(카테고리) 활용 분석 — 같은 기술을 어디에 더 쓸 수 있나

> 원칙: 영상 담당이 **기준(공용 모듈)** 을 만들고, 다른 분야 프로그램은 **각 담당이 다음에 손댈 때 사본으로 가져다 쓴다**(공용 기준 코드 규칙·일괄 수정 금지). 아래는 「쓸 수 있는 곳」 분석이며 구현 승인은 아니다. 각 담당께는 해당 프로그램 `docs/IMPROVEMENTS.md` 「○○ 담당께」로 제안을 남긴다(플랜 승인 뒤).

### 3-1. 기술별 공용 모듈과 활용처

| 기술(공용 모듈) | 영상 분야(1차) | 다른 분야 활용처(운영 중 프로그램만) | 활용 효과 | 우선 |
|---|---|---|---|---|
| **소리 크기 측정·맞춤** `browser-loudness`(M2, 목표값은 제안값 -14 LUFS·프로그램별 조정) | 원스톱, AVS 합치기 | **음악**: 뮤직비디오(`music-video-studio`)·LP 턴테이블(`vinyl-lp-studio`)·뮤직 플레이어(`music-player`, 곡마다 재생 크기 맞춤)·AI 음악/무료음악(엔진 없이 미리듣기 크기 표시) · **영상**: 가사영상(`lyric-video-studio`)·무한루프(`infinite-loop-video`) · **유튜브**: 플레이리스트(`playlist-channel-studio`)·Shots(`auto-shorts-posting`) · **인스타**: AI 인플루언서 쇼츠(`ai-influencer-studio`) | 영상·곡마다 일정한 소리 크기를 서버·실행기 없이(목표값은 프로그램별 제안값). 음악 분야는 엔진이 없는 회원도 측정값을 봄 | 높음 |
| **쉼 자동 컷** `browser-silence-trim`(M1) | AVS 긴 영상→쇼츠, 원스톱 내레이션 | **인스타**: AI 인플루언서(본인 목소리 녹음 쇼츠) · **유튜브**: Shots·쇼츠 떡상 대본(`shorts-viral-studio`, 녹음 대본 다듬기) · **업무자동화**: AI 슬라이드(`ai-slide-builder`, 발표 녹음 정리)·워크스페이스(`ai-work-workspace`, 회의 녹음 앞뒤 무음 정리) · **부동산**: 중개사무소 고객관리(`realty-client-desk`, 상담 녹음 정리) | 녹음 파일을 짧고 듣기 좋게. 받아쓰기 비용도 줄어듦(무음 시간 제외) | 중간 |
| **개인정보 자동 찾기** `privacy-ocr-scan`(M4) | GIF 변환 지우기 | **이커머스**: 스마트스토어·11번가·G마켓 등록기(`smartstore-register`·`elevenst-register`·`esm-register`) — 상품 이미지 속 **전화번호·외부 주소는 마켓 금지 사항**이라 등록 전 경고, 상품소싱(`trending-product-finder`, 해외 이미지의 연락처·워터마크 표시), 상세페이지(`shop-detail-page`) · **부동산**: 고객관리(`realty-client-desk`, 계약서·신분증 사진의 주민번호 가림) · **이미지**: 이미지 변환(`image-convert-studio`, 공유 전 가리기)·바나나 캔버스 · **블로그·SNS**: 네이버 블로그 에이전트·티스토리·워드프레스(`naver-blog-agent`·`tistory-auto-blog`·`wp-blogger-auto`)와 INSTA·Threads 포스팅 — 올리는 캡처 이미지의 개인정보 발행 전 경고 · **업무자동화**: 문서번역(`document-translator`, 스캔 문서) | 회원 실수로 개인정보가 공개되는 사고 예방. 이커머스는 등록 반려 예방 | **높음**(이커머스·부동산) |
| **사이트 화면 녹화** N1 엔진(회원이 대상 탭에서 확장 버튼을 누르는 방식) | 원스톱 장면 「사이트 화면」 | **블로그**: 리뷰·사용기 글의 사이트 캡처 이미지·움짤 자동 생성(블로그 핵심 지침 ①: 웹에서 완성) · **이커머스**: AI 쇼핑몰 빌더(`mall-builder`, 내 쇼핑몰 소개 영상)·상세페이지(내 상품 페이지 미리보기 영상) · **마케팅**: 키워드·경쟁사 분석(`competitor-analysis`, 경쟁사 **공개** 페이지 변화 기록 캡처 — 분석 참고용, 복제 금지) · **디자인**: 랜딩페이지 기획(`landing-architect`, 완성 랜딩 스크롤 영상) · **SNS**: INSTA·Threads 포스팅(사이트 홍보 릴스) · **데이터수집**: 웹 크롤링(`web-crawler-saas`, 수집 근거 화면) | 「사이트를 열고 버튼 한 번으로 소개 영상·캡처」를 여러 분야가 같은 확장 하나로 | 높음(블로그·쇼핑몰) |
| **낱말 시각 받아쓰기** M3 공급자 | AVS·원스톱 | **영상**: 가사영상(`lyric-video-studio`, 노래 가사 타이밍 자동 맞춤) · **음악**: 뮤직비디오(가사 자막) · **업무자동화**: 워크스페이스·할 일 관리(회의록), 문서 챗봇(`ai-doc-chatbot`, 음성 자료) · **부동산**: 고객관리(상담 녹음 → 기록) · **유튜브**: 쇼츠 떡상 대본(본인 영상 받아쓰기) | whisper-1 종료 대비를 영상 밖으로도. 회원 ElevenLabs 키 1개로 목소리+받아쓰기 | 중간(M3 시험 뒤) |
| **HTML 모션그래픽** N2(검증 통과 시만) | 원스톱 자막·제목 | **인스타**: INSTA 포스팅 카드 움직이는 버전·AI 웹툰(`ai-webtoon-studio`, 컷 스크롤 영상) · **업무자동화**: AI 슬라이드(슬라이드 → 발표 영상) · **이미지**: 감성 글귀(`emotion-writer`, 글귀 영상) · **디자인**: 랜딩페이지 기획 | HTML로 만든 화면을 그대로 영상으로 | 낮음(검증 뒤 판단) |

### 3-2. 분야별로 다시 본 표 (각 담당이 볼 것)

| 분야 | 쓸 수 있는 것 | 가장 효과 큰 한 가지 | 담당(요청 위치) |
|---|---|---|---|
| 이커머스 | 개인정보 찾기, 사이트 캡처 | 등록 전 상품 이미지의 전화번호·외부 주소 경고(반려 예방) | ecommerce 담당 · 각 등록기 `docs/IMPROVEMENTS.md` |
| 부동산 | 개인정보 찾기, 쉼 컷, 받아쓰기 | 계약서·신분증 사진 주민번호 가림 + 상담 녹음 기록 | 부동산 담당 · `realty-client-desk/docs/IMPROVEMENTS.md` |
| 블로그 | 사이트 캡처, 개인정보 찾기 | 리뷰 글용 사이트 캡처·움짤을 웹에서 완성 | blog 담당 · `naver-blog-agent` 등 |
| 음악 | 소리 크기, 받아쓰기 | 엔진 없이 브라우저에서 LUFS 표시·맞춤 | 음악 담당 · `music-video-studio`·`music-player` 등 |
| 인스타·쓰레드 | 소리 크기, 쉼 컷, 개인정보 찾기, 사이트 캡처 | 인플루언서 쇼츠 소리 크기 맞춤 | SNS 담당 · `ai-influencer-studio` |
| 유튜브 | 소리 크기, 쉼 컷, 받아쓰기 | Shots·플레이리스트 업로드 기준 맞춤 | 영상 담당(유튜브 영상 계열) |
| 업무자동화 | 쉼 컷, 받아쓰기, 모션그래픽 | 회의 녹음 정리·회의록 | Workspace 담당 |
| 마케팅·디자인·데이터수집 | 사이트 캡처 | 경쟁사 공개 페이지 변화 기록(참고용) | 각 담당 |
| 이미지 | 개인정보 찾기 | 공유 전 개인정보 가리기 | ecommerce-image 담당 |

### 3-3. 다른 분야에 쓰기 전 공통 조건

1. 공용 모듈은 **화면·서버와 무관한 순수 함수**로 만들고 시험을 함께 둔다(사본이 그대로 동작).
2. 개인정보 찾기 결과·녹음·캡처는 **회원 브라우저 안에서만** 처리하고 서버로 보내지 않는다(저장이 필요하면 회원별 격리·30일 보관 규칙).
3. 남의 사이트 캡처는 소개·리뷰·참고용이며 코드·디자인·문구 복제에 쓰지 않는다(0번 규칙·원칙 21). 로그인·보안문자는 우회하지 않는다.
4. 다른 분야 적용은 그 담당이 그 프로그램을 다음에 손댈 때 한다(일괄 수정·일괄 배포 금지).

---

## 4. 순서·검수·비용

| 순서 | 묶음 | 독립 검수(Mac `CX-QA-01`) | 비용 |
|---|---|---|---|
| 0 | 현재 영상 대기 배포 끝 | — | 승인된 범위 |
| 1 | M1(공용 쉼 컷) | 순수 함수 회귀·경계, 기본값 결과 불변 | 0 |
| 2 | M2-1단계(원스톱 소리 크기) | BS.1770 참조 사인파(모노·동일 신호 스테레오 구분), ffmpeg `ebur128` 참조 측정과 ±0.5 LU, 샘플 피크 표기, 실제 렌더 1회 측정값 | 0 |
| 3 | M4(개인정보 찾기) | 패턴 판정·오탐, 격리 화면 375/1440 | 0 |
| 4 | M2-2단계(AVS 트랙 볼륨 제안) | 트랙별 측정·제안 | 0 |
| 5 | M3(ElevenLabs) | 응답 견본 변환, 시험 1회 결과 | **유료 시험 승인 뒤** |
| 6 | N1(확장 폴더 안 사전 검증 → 확장 → 첫 사용처) | 선택 권한 부여·대상 탭 녹화 버튼·취소/권한 거부·고속 변환 회귀·최소 권한 목록 | 개발 0, 배포 승인 |
| 7 | N2(사전 검증 보고) | 보고서 확인 | 0 |
| 이후 | §3 다른 분야 제안을 각 담당 `IMPROVEMENTS.md`에 남김 | 각 담당 | 각 담당 판단 |

- 배포: 작은 수정은 모아 배포(대기 묶음에 합침), 빌드는 팀 한 번에 하나, 실행 전 승인.
- 매 단계: 점유 등록 → **그 단계에 맞는 스킬을 먼저 불러 최신 사용법 확인(§7)** → 플랜(프로그램 폴더 `docs/PLAN_YYYYMMDD_*.md`) → 구현 → 시험·tsc → 내 경로 커밋 → Master 보고 → Mac 독립 검수.
- 완료 때 갱신: `docs/SHARED_MODULES.md`·`docs/SHARED_FEATURE_MAP.md`(새 공용 3개), `docs/PROGRAM_CAPABILITY_MAP.md` 카드, `docs/EXTERNAL_PROGRAM_ANALYSIS_REGISTRY.md`(HyperFrames·Remotion 스킬·Tesseract.js 카드).

## 5. 주인님 결정 대기 (Master 취합)

요청함 항목(공용 DB `admin_dev_requests`, `kind=owner_action`, `status=open`, 등록 세션 `claude-win-video`, 확인 명령 `node scripts/dev-requests.mjs asks`):
- `6a9b6314-fd54-4632-858e-95dcce2486c6` — 아래 1~4번(2026-11-25 16:02 등록)
- `84f27203-08ec-478c-929f-ff1c80d760ed` — 아래 6번(2026-11-25 16:11 등록)

1. 병합 순서 M1 → M2 → M4 → M3 승인
2. N1 첫 사용처: 원스톱 장면 「사이트 화면」(추천) / 새 프로그램(`screen-tour-video`) — 어느 쪽이든 회원이 대상 탭에서 확장 버튼을 누르는 방식(무동작 자동 녹화는 약속하지 않음)
3. N1 확장: 기존 「내 PC 고속 변환」 확장 + **선택 권한**(추천, §0 정정 — 기존 회원 확장이 꺼지지 않게, 사전 검증 조건 통과가 전제) / 별도 확장
4. N2 HyperFrames 사전 검증 진행 여부
5. M3 유료 시험(가격 확인 뒤 따로)
6. (새) §3 다른 분야 활용 제안을 플랜 승인과 함께 각 담당께 남겨도 되는지

## 6. 하지 않는 것

서버 Puppeteer·서버 렌더 / 실행기 `audio` 명령으로 영상 소리 바꾸기(영상이 사라짐, §0) / 립싱크 검사 / HeyGen / Remotion → HyperFrames 일괄 교체 / 남의 영상 내려받기(`yt-dlp`) / 백업 카테고리 프로그램 적용 / 다른 분야 프로그램 일괄 수정.

## 7. 새로 설치한 영상 스킬·플러그인 활용 계획 (2026-11-25 주인님 질문 「스킬·플러그인 활용도 고려되는 플랜인가」 반영)

> 스킬·플러그인은 **개발하는 에이전트가 쓰는 도구**(최신 API 사용법·모범 사례·검사 방법 안내)이며 회원 화면에 들어가는 기능이 아니다. 각 단계 시작 때 해당 스킬을 불러 공식 사용법과 우리 코드를 대조하고, 스킬이 권하는 방식이 이 저장소 규칙(서버 렌더 금지·회원 본인 키·0번 규칙·확장 폴더 규칙)과 부딪히면 저장소 규칙을 따른다.

- 설치 상태(2026-11-25 확인): **Remotion 공식 스킬 14개는 이 세션에서 사용 가능**. **HyperFrames 플러그인(`hyperframes@hyperframes` 0.9.93)은 설정에서 켜져 있지만 현재 세션에는 불러와지지 않음** → Claude Code를 다시 시작한 새 세션에서 쓴다(N2 착수 전 확인).
- 우리 코드 기준: `ai-video-studio`·`music-video-studio` 모두 `remotion`·`@remotion/web-renderer` 4.0.538, `mediabunny` 1.62.0.

| 스킬·플러그인 | 쓰는 단계 | 어떻게 쓰나 | 주의 |
|---|---|---|---|
| `remotion-best-practices`(안내 시작점) | M2-2단계·M3·AVS 「영상 합치기」를 손댈 때마다 | 어느 세부 스킬을 볼지 고르고 Composition 작성 모범 사례를 `components/edit/Composition.tsx`와 대조 | — |
| `remotion-multimedia`(Mediabunny) | M1·M2-2단계·N1 | AVS가 이미 쓰는 `mediabunny`로 긴 영상의 소리만 뽑아 무음 찾기(M1), 렌더된 MP4의 소리를 풀어 소리 크기 재기(M2 검수), 녹화 WebM을 MP4로 바꾸기(N1) — 새 라이브러리 추가 없이 | 브라우저 안에서만(서버 변환 금지) |
| `remotion-markup`·`remotion-interactivity` | M2-2단계 | 트랙별 `<Audio volume>` 자동 제안 값을 넣을 때 Remotion Studio에서 편집 가능한 구조로 작성 | — |
| `remotion-captions` | M3 | 받아쓰기(Gemini·ElevenLabs) 낱말 시각 → Remotion 자막 형식 변환과 낱말 강조 자막 표시 방식을 공식 방식과 대조(AVS 해설·쇼츠 자막) | 낱말 시각 오차(최대 0.7초) 때문에 기본은 문장 단위 유지 |
| `remotion-render` | M2-2단계·AVS 배포 전 | `renderMediaOnWeb` 사용·설정 점검(브라우저 렌더) | 서버 렌더·Lambda 안내는 쓰지 않음 |
| `remotion-elements` | AVS·뮤직비디오 다음 개선(별도 플랜) | 제목·배경·자막 스타일 같은 기성 컴포넌트를 「영상 합치기」 템플릿 후보로 검토 | 컴포넌트마다 라이선스 확인, 외부 코드 이식 규칙 준수 |
| `remotion-license` | 모든 Remotion 작업 전 | 무료 조건(직원 3명 이하 회사) 재확인 — 주인님 확인(2026-11-25) 유지, 인원 변화·5.0 업그레이드 때 다시 확인 | — |
| `remotion-upgrade` | 별도 작업(승인 필요) | 4.0.538 → 최신 업그레이드 영향 점검. 빌드가 들어가므로 따로 여쭘 | 두 프로그램 같은 버전 유지 |
| `remotion-docs` | 수시 | API 정확한 이름·인자 확인(추측 금지) | — |
| `remotion-studio` | M2-2단계 확인 | 내 PC에서 Composition 미리보기(개발용, 운영 영향 없음) | 개발 서버는 끝나면 끔 |
| `remotion-create`·`remotion-saas`·`remotion-maps` | 지금 쓰지 않음 | 새 Remotion 프로젝트·SaaS 구조·지도 애니메이션은 이번 플랜 범위 밖 | — |
| HyperFrames `hyperframes`·`hyperframes-cli`·`media-use` | N2 | 사전 검증에서 한국어 자막 3종 렌더 방법·명령을 이 스킬 안내대로 실행 | 새 세션에서만, 저장소 밖 결과는 문서로만 |
| HyperFrames `style-sampling` | N2 | 우리 원스톱 자막 스타일을 그대로 재현할 수 있는지 시험 | 남의 영상 스타일 복제에는 쓰지 않음 |
| HyperFrames `slideshow` | §3 다른 분야(AI 슬라이드) 검토 자료 | 슬라이드 → 영상 가능성만 N2 보고서에 기록 | 구현은 그 담당 몫 |
| HyperFrames `remotion-to-hyperframes` | 쓰지 않음 | Remotion 일괄 교체는 하지 않기로 함(§6) | — |
| HyperFrames `reverse-any-video` | 원칙적으로 쓰지 않음 | 남의 영상을 분석해 재현하는 도구 — 0번 규칙·원칙 21과 충돌 소지. 쓰려면 우리 영상·허락된 영상만, 주인님 확인 뒤 | — |
| HyperFrames `figma`·`hyperframes-registry` | 지금 쓰지 않음 | 디자인 파일 연동·등록부는 이번 범위 밖 | — |

- 결과 기록: 각 단계 결과 파일에 「쓴 스킬과 그 안내에서 바꾼 점」을 한 줄로 남기고, 완료 때 `docs/EXTERNAL_PROGRAM_ANALYSIS_REGISTRY.md`에 Remotion 스킬·HyperFrames 카드를 만든다(§4).
