# 인수인계 — 영상 자동화 신기술 적용(병합 4건 · 독립 2건) [역할: video]

- 넘기는 이: Claude(Tester) 윈도우 `CX-QA-WIN-01`(세션 `term_1df1c0e8…`) · 2026-11-25
- 받는 이: **영상 담당 Claude(Movie) `CC-MOVIE-01`**(`claude-win-video`)
- 근거 지시: 주인님 채팅(2026-11-25) — 노션 「클로드한테 영상…」 6단계 표(받아쓰기 Whisper → 컷 ffmpeg → 화면 캡처 Puppeteer → 자막·모션그래픽 HyperFrames → 검사 Python·Tesseract → (선택) 목소리·아바타 ElevenLabs·HeyGen)를 보고 「영상 자동화에 쓸 기술·플러그인·스킬 조사 → 기존 프로그램 병합 / 독립 개발 분류 개발 플랜 → 영상 담당에게 맡김」.
- 상태: **플랜 확정 전(주인님 결정 항목 §7 대기).** 코드·DB·배포 변경 0. 이 문서와 플랜 초안 외 수정 없음.
- 플랜 초안 원본: `.ai/results/PLAN-VIDEO-AUTOMATION-TECH-CX-QA-WIN-01.md`(이 문서와 같은 내용, Tester 결과 폴더·미커밋)

## 1. 주인님이 이미 정해 주신 것

| 항목 | 내용 |
|---|---|
| Remotion 라이선스 | 주인님 「직원 3명 이하 나 혼자 회사」(2026-11-25) → **무료 조건 해당**. 기존 기록(2026-10-23, `docs/PLAN_20261023_FREE_VIDEO_RENDERING.md` §8)과 같음. AVS·뮤직비디오의 Remotion 4.0.538 계속 사용 가능. 5.0 업그레이드·인원 증가 때 재확인 |
| 개발용 스킬 설치 | 주인님 「설치해」 → 아래 §2 설치 완료 |
| 담당 | 주인님 「영상 담당에게 맡길꺼니까」 → 이 문서로 인계 |

## 2. 설치된 개발 도구(윈도우 Orca 계정 `468f6e2e…` 설정 폴더 기준)

| 도구 | 버전·구성 | 쓰는 법 | 주의 |
|---|---|---|---|
| HyperFrames 플러그인(HeyGen, Apache 2.0) | `hyperframes@hyperframes` 0.9.93, 스킬 9개: `hyperframes`·`hyperframes-cli`·`hyperframes-registry`·`media-use`·`remotion-to-hyperframes`·`reverse-any-video`·`slideshow`·`style-sampling`·`figma` | 새 세션에서 `/hyperframes` 등 | 매 세션 고정 약 1,000토큰. 마켓 저장소 예시 영상·이미지·HTML 약 220개는 Git LFS 자리표시 파일(스킬 문서는 정상). 렌더하려면 Node 22+·FFmpeg·헤드리스 크롬 필요 |
| Remotion 공식 스킬(`remotion-dev/skills`, 2026-11-24판 `a3f4098`) | 14개: `remotion-best-practices`(라우터)·`captions`·`create`·`docs`·`elements`·`interactivity`·`license`·`maps`·`markup`·`multimedia`·`render`·`saas`·`studio`·`upgrade` | 스킬 이름으로 호출 | 공식 저장소를 내려받아 내용 확인 뒤 설정 폴더 `skills/`에 복사(설치 스크립트 실행 0). 지도용 스크립트 1개는 실행 안 됨 |

- 설치 전 설정 사본: `<설정 폴더>/settings.json.before-hyperframes-20261125`
- **다른 Orca 계정(영상 담당 세션이 다른 계정이면)에는 없습니다.** 필요하면 같은 방법으로 설치: HyperFrames `claude plugin marketplace add heygen-com/hyperframes` → `claude plugin install hyperframes@hyperframes`, Remotion은 `https://github.com/remotion-dev/skills`의 `skills/*` 폴더를 설정 폴더 `skills/`로 복사.

## 3. 지켜야 할 기존 결정(플랜이 따름)

1. **서버 렌더 없음** — 브라우저(회원 PC) 렌더 + 무거운 일은 회원 PC 실행기(「AIMaster 내 PC 고속 변환」 확장 `efgimakonmphcdojhiegemjmpbokpcgk` + 연결 스크립트 `video-to-gif/local-renderer/host/` + ffmpeg). 근거: `docs/PLAN_20261023_FREE_VIDEO_RENDERING.md` §2, `docs/EXTERNAL_PROGRAM_ANALYSIS_REGISTRY.md` §4.
2. **회원 본인 키**, 유료 호출 자동 재시도 0.
3. **whisper-1 2027-02-26 종료**, 낱말 시각을 주는 OpenAI 모델은 whisper-1뿐, Gemini B안 운영 PASS(11-19), 2027-01-05 재확인 유지. 낱말 시각 오차 최대 0.7초라 자막 기본은 문장 단위(`shorts-onestop-studio/docs/PLAN_20261111_WORD_TIMING_AFTER_WHISPER.md`, `ai-video-studio/docs/PLAN_20261106_V1_LONG_TO_SHORTS.md`).
4. 남의 영상 다운로드(`yt-dlp`) 금지 · Sync.so 「필요 없음」(2026-11-12) · HeyGen 「비쌈·후순위」(`ai-video-studio/docs/RESEARCH_20261023_PLATFORMS.md` §3).
5. 작은 수정은 모아서 배포, 빌드·유료 시험은 사전 승인, 외부 원본 코드·프롬프트 이식 금지(허용 라이선스 제외, 원칙 21).

## 4. 6단계 비교(원본 / AIMaster / 채택·이유)

| 단계 | 원본 | AIMaster 현재(근거) | 채택·이유 | 분류 |
|---|---|---|---|---|
| 1 받아쓰기 | Whisper | whisper-1·Gemini 3.8 Flash/Lite 선택(AVS v1.31 `lib/clip/transcribe.ts`), 원스톱 whisper-1→Gemini 대체(v1.59 `src/lib/transcribeModels.ts`) | 유지 + **ElevenLabs Scribe v2를 세 번째 선택지로 검토**(낱말 시각·한국어, 회원 ElevenLabs 키 재사용) | 병합 M3 |
| 2 컷 | ffmpeg | AVS Web Audio 무음 줄이기 1.2초↑ → 0.3초(v1.27 `lib/clip/clipPlan.ts`) | 유지(브라우저·무료). 쉼 기준 0.2~1.2초·남길 쉼 0.1~0.3초 설정 + 공용화 | 병합 M1 |
| 3 사이트 화면 캡처 | Puppeteer(서버) | 없음(GIF V4 사람 클릭 화면 녹화만 `video-to-gif/lib/screenRecord.ts`) | 서버 방식 불채택. **회원 브라우저 확장으로 탭 열기·스크롤·녹화** | **독립 N1** |
| 4 자막·모션그래픽 | HyperFrames | Canvas(원스톱 `src/lib/render/scene.ts`·Shots·가사·플레이리스트), Remotion(AVS·뮤비), 단어 강조 자막 3종(원스톱 v1.57) | 유지. HyperFrames는 실행 환경이 달라(Node 22·헤드리스 크롬) **사전 검증만** | 독립 N2 |
| 5 검사 | Python, Tesseract | 실행기 `audio` 명령 LUFS 측정·맞춤(loudnorm, 영상 화면엔 미연결), GIF `/erase` 사각형 수동 지우기(V5 `delogo`) | 소리 크기: **기존 실행기 명령을 영상 최종 단계에 연결**. 개인정보: **브라우저 OCR → `/erase` 사각형 자동 제안**. 립싱크 검사는 하지 않음 | 병합 M2·M4 |
| 6 목소리·아바타 | ElevenLabs, HeyGen | ElevenLabs·OpenAI·Gemini TTS, 목소리 복제(원스톱 v1.26), 무료 브라우저 TTS(v1.42), Kling 립싱크(AVS v1.30 `lib/postprocess.ts`) | 이미 있음. HeyGen 보류 유지 | 해당 없음 |

## 5. 할 일

### 병합 4건(기존 프로그램)

| ID | 할 일 | 대상(기준 → 사본) | 비용 | 버전 |
|---|---|---|---|---|
| M1 | 쉼 자동 컷 설정 + 공용 모듈 `browser-silence-trim`(신규, `docs/SHARED_MODULES.md` 등록) | 기준 `ai-video-studio/lib/clip/clipPlan.ts` → 사본 `shorts-onestop-studio`(직접 녹음·업로드 음성) | 0 | 각 +0.01, 다음 배포 묶음에 |
| M2 | 최종 영상 소리 크기 맞춤(-14 LUFS) — 실행기 `audio` 호출, 실행기 없으면 브라우저 측정값만 표시 | `pc-renderer-client` 사본(`ai-video-studio/lib/pcRenderer.ts`, 기준 `ai-mastering-studio/src/lib/pcRenderer.ts`) → 원스톱·AVS 최종 단계 | 0 | 각 +0.01 |
| M4 | 개인정보(전화번호·이메일·주민번호 모양) 자동 찾기 → 지울 사각형 제안, 회원 확인 뒤 기존 `/erase` | `video-to-gif` V5. OCR은 Tesseract.js(Apache 2.0)와 이미지 쪽 PP-OCRv4(레지스트리 EXT-IMG-01) 비교 후 선택 | 0 | +0.01 |
| M3 | ElevenLabs Scribe v2 받아쓰기 세 번째 선택지(실패 시 기존 순서로 대체) | `shorts-onestop-studio/src/lib/transcribeModels.ts` ↔ `ai-video-studio/lib/clip/transcribe.ts` | 시험 호출 유료(시험 계정 키, 수 분) — **공식 가격 확인 뒤 사전 승인** | 각 +0.01 |

### 독립 2건

| ID | 할 일 | 단계 |
|---|---|---|
| N1 | 사이트 자동 화면 캡처 엔진: 확장이 지정 주소 탭을 열고 정해진 스크롤·대기로 녹화(WebM, `chrome.tabCapture`/`captureVisibleTab` 비교) → 프로그램으로 전달 | ① 사전 검증 페이지(저장소 밖, 내 PC) → ② 확장 기능(결정 3) → ③ 첫 사용처(결정 2) |
| N2 | HyperFrames 렌더 사전 검증: 이 PC에서 한국어 글꼴·단어 강조 자막 블록 3개 렌더, 품질·시간·설치 부담 기록 | 검증 보고 → 채택 여부(실행기 2세대 필요 여부 판단 자료) |

- N1 새 프로그램 이름 후보(결정 2에서 「새 프로그램」일 때): **AI 화면소개 영상 자동화**(추천, `screen-tour-video`) · AI 사이트 리뷰 영상 자동화(`site-review-video`) · AI 튜토리얼 영상 자동화(`tutorial-video-studio`) · AI 웹페이지 쇼츠 자동화(`web-shorts-studio`). 카드 한 줄 예: 「주소만 넣으면 사이트를 직접 돌아보며 녹화하고, 대본·목소리·자막까지 붙인 소개 영상을 만듭니다.」

### 하지 않는 것

서버 Puppeteer·서버 렌더 / 립싱크 「검사」(무료 도구 미확인) / HeyGen / Remotion → HyperFrames 일괄 교체(근거 없음).

## 6. 순서·비용

- **영상 담당 현재 대기 뒤 시작 추천**: 원스톱 상품 출처 판정, Next 16.4.6 배포 묶음, 공용 인코더 사본 배포, AVS 이용권 안내 배포(`docs/roles/video.md`, `docs/MASTER_DEVELOPMENT_PLAN_20261116.md` Movie 행).
- 1단계 M1 → M2 → M4(무료, 대기 배포 묶음에 합쳐 빌드 추가 0~3회 목표·실행 전 승인) → 2단계 M3(유료 시험 승인) → 3단계 N1 → 4단계 N2.
- 자동화 지침 수치: M1·M2·M4 처음 설정 0단계(기본 켬·끌 수 있음)·매일 조작 0~1번, N1 첫 설치 1번(확장 갱신)·주소 입력 1번.
- 비용: 개발·로컬 시험 0, 운영자 인프라 0, 유료 API는 M3 시험만, 회원 부담은 M3 선택 시 회원 ElevenLabs 요금.

## 7. 주인님 결정 대기(영상 담당이 착수 전에 확인)

1. 병합 4건 순서(M1→M2→M4→M3) 승인
2. N1을 원스톱 장면 종류 「사이트 화면」으로(추천) / 새 프로그램으로
3. N1 녹화 기능을 기존 「내 PC 고속 변환」 확장에 추가(추천, 설치 1개 유지) / 별도 확장
4. N2 HyperFrames 사전 검증 진행 여부
5. M3 유료 시험(가격 확인 뒤 별도 여쭘)

## 8. 영상 담당 첫 단계

1. 이 문서·`docs/roles/video.md`·대상 프로그램 `docs/IMPROVEMENTS.md` 읽기, `node scripts/dev-requests.mjs list --role video`
2. Master께 착수 가능 시점과 §7 결정 확인 요청(주인님 결정은 Master가 취합)
3. 결정 뒤 M1부터 프로그램별 플랜(`docs/PLAN_YYYYMMDD_*.md`) 작성 → 승인 → 구현
4. 공용 모듈 신설(M1) 시 `docs/SHARED_MODULES.md`·`docs/SHARED_FEATURE_MAP.md` 등록, 완료 시 `docs/PROGRAM_CAPABILITY_MAP.md` 카드·외부 분석표(HyperFrames·Remotion 스킬 카드 신설) 갱신

## 9. 출처(조사 2026-11-25)

- HyperFrames: https://github.com/heygen-com/hyperframes · https://developers.heygen.com/hyperframes-overview · https://claude.com/plugins/hyperframes
- Remotion 스킬·라이선스: https://www.remotion.dev/docs/ai/skills · https://raw.githubusercontent.com/remotion-dev/remotion/HEAD/LICENSE.md · https://remotion.dev/pricing · https://www.remotion.dev/docs/license-pricing-compliance/faq
- ElevenLabs 받아쓰기: https://elevenlabs.io/speech-to-text/korean · https://elevenlabs.io/ko/speech-to-text-api
- 무음 자르기: https://github.com/wyattblue/auto-editor
