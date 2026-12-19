# 멀티미디어 분석 자동화 (`multimedia-analyzer`) — 1단계 인수인계 (2026-12-18)

담당: Claude-dev `CC-REF-01`(term_9775bc39). 플랜·주인님 결정: `.ai/results/REF-MULTIMEDIA-ANALYSIS-PLAN-20261218/PLAN.md`. **미배포, 운영 DB·Vercel 손대지 않음.**

## 끝난 것
- 드림 운영 판(`dpl_35Wh6mGX…`) 소스에서 이미지(스타일 DNA)·오디오·영상(쇼츠) 분석 + 키 설정 + 매뉴얼의 import 범위 273파일과 관련 시험·DB 설치 SQL을 복사(`a7b086e17`).
- 패키지는 필요한 것만(next·react·zod·sharp·pg·uuid·file-type·Supabase). Remotion·SQLite 없음. `next.config.ts`는 이 앱 경로만.
- 로그인·권한을 AIMaster 일반 회원 프로그램 방식으로 바꿈:
  - `lib/auth/aimaster-access.ts`: slug `multimedia-analyzer`, 서버 키 연결로 공용 판정(`aimaster-program-access.mjs`의 `checkProgramAccess` — 정지→관리자→내부 카테고리→핸드폰→FREE→구독→등급+사용기간).
  - `lib/auth/config.ts`: 로그인 생략 모드 없음, AIMaster 방식 고정, 서버 키 없으면 닫힘.
  - `proxy.ts`: 모든 화면·API = 메인 로그인 + 권한(401 메인 로그인, 403 안내, API JSON).
  - 시험 `tests/auth/program-access.test.ts` 6개.
- 0번 규칙 고지(NOTICE·public/ai.txt·public/robots.txt), `lib/version.ts` v1.01.
- 검사: tsc 0, 시험 842+6 통과(드림 허브 화면 파일을 찾는 옛 시험 6개 실패 — 새 셸에서 정리 예정).

## 남은 일(순서)
1. 키 설정을 공용 `user_api_keys`로 전환(제공자 이름: `gemini`·`openai`·`youtube_api_key`·`replicate`·`fal`). 지금은 드림의 자체 암호화 표(`dream_gemini_credentials`) 코드 그대로.
2. 새 화면 틀: 첫 화면 `/`, 상단 메뉴 = 이미지 분석·오디오 분석·영상 분석·API키등록·플랫폼연동·사용매뉴얼, `← 다른 프로그램 보기`, 모바일 메뉴, 저장공간 위젯 한 줄. 드림 `/admin` 허브 의존 시험 정리. 작업실 연결(장면 후보 등록·작업실 복귀)·공개 게시 제거.
3. DB: 기능별 DB 주소 5개를 하나로, 공용 DB 새 스키마 SQL(이미지 기록·미디어, 오디오 업로드, 쇼츠 보관) — 소유자 RLS·30일 정리(관리자·시험 계정 제외). 파일만 쓰고 격리 검수 → 실행 직전 주인님 승인.
4. AGENTS.md·README.md(7대 항목), 프로그램 비교표 카드.
5. 승인·순번 뒤: 운영 DB 적용, Vercel 새 프로젝트·환경변수·도메인, `programs` 등록(v1.01·요금제 3단계·설명), 시험 계정 실화면 확인.

## 주의
- 오디오는 서버 FFmpeg 필요: 빌드 때 `scripts/prepare-reference-media.mjs`가 리눅스용 고정 판을 받음(윈도우 로컬 빌드에서는 실패하는 것이 정상).
- 이미지 결과 테스트는 회원 본인 OpenAI·Replicate·fal 키(유료). 시험은 가장 저렴한 모델·실행 직전 승인.

## 2단계-1 키 공용화 (2026-12-18, Claude-dev CC-REF-01) — 플랜 `docs/PLAN_20261218_STEP2_KEYS_UI_DB.md`
- `lib/reference-analysis/analysis-credential-store.ts` 다시 씀: 키 값 = 공용 `public.user_api_keys`(provider `gemini`·`youtube_api_key`·`openai`·`anthropic`·`fal`·`replicate`, 회원 본인 줄만, 서버 키 연결), 키 아닌 설정(모델·마지막 시험·기본 생성 모델·칸별 rev) = `multimedia_settings.member_settings`(전용 DB 계정 `multimedia_app`, 주소 `MULTIMEDIA_DB_URL`). 드림 자체 암호화 표·키링(`DREAM_ANALYSIS_CREDENTIALS_*`) 안 씀. 함수 모양(`openRuntime*Store`)은 그대로.
- 운영자 환경변수 키 경로 4곳 차단(`environmentGemini`·`imageSemanticConfig`·`geminiMusicProvider`·`readModelConfig`는 항상 없음). 실제 route 는 원래 회원 설정(`currentGeminiSettings`)만 썼다.
- 이미지 생성 공급자 `byteplus`·`bfl` 제거(주인님 「빼」).
- 시험: 새 `tests/reference-analysis/member-credential-store.test.ts`(회원 간 분리·공용 이름·env 대체 없음 등 8개), 옛 시험 기대값 갱신. tsc 0 · vitest 846 통과 / 16 실패(옛 허브·`/admin/login` 화면 시험 3파일 — 새 화면 틀 단계에서 교체).
- 주의: 공용 키 표는 행 잠금을 못 써서 `whileCurrent`는 실행 전 버전 확인으로 대신한다. `member_settings` SQL 은 아직 없음(3단계에서 작성·격리 검수).
