<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# 멀티미디어 분석 자동화 (`multimedia-analyzer`)

저장소 공통 지침은 루트 `CLAUDE.md`·`AGENTS.md`를 먼저 읽습니다. 담당: Claude-dev `CC-REF-01`.
상태(2026-12-19): **운영 중** https://multimedia-analyzer.buylife.xyz · Vercel `multimedia-analyzer`(서울) · 운영 DB 설치와 `programs` 등록 완료.

## 1. 사용 목적과 대상
- 이미지·오디오·영상(쇼츠) 한 개를 분석해 다시 만들 수 있는 프롬프트와 기획 자료로 바꾸는 회원 프로그램입니다.
- 대상: 참고 자료의 화풍·음악·쇼츠 구성을 자기 콘텐츠에 응용하려는 제작자와 마케터.
- 회원 본인 계정과 본인 API 키만 씁니다. 운영자나 다른 회원의 키로 대신하지 않습니다.

## 2. 기술 구성
- Next.js 16(App Router)·React 19·TypeScript·zod·pg·sharp·Supabase 로그인, 화면은 CSS Modules.
- 오디오 분석은 서버 FFmpeg를 씁니다(`scripts/prepare-reference-media.mjs`가 빌드 때 준비).
- AI: Gemini(분석), OpenAI·Anthropic(이미지 분석 엔진 선택), YouTube Data API(쇼츠 찾기), fal·Replicate·OpenAI(이미지 결과 테스트).

## 3. 기능·구조·장단점
| 화면 | 하는 일 | 저장 |
|---|---|---|
| `/` | 세 기능 소개 | 없음 |
| `/image` | 이미지 분석 → 프롬프트 보정 → 결과 테스트(유료 생성) → 원본과 비교 → 보관함 | `multimedia_style` |
| `/audio` | 오디오 업로드(최대 100MB) → 음향·음악 분석 결과 | `multimedia_audio` |
| `/shorts` | 쇼츠 찾기·분석 → 아이디어 → 대본 → 장면·배경음악 프롬프트 → 보관함 | `multimedia_shorts` |
| `/settings` | API키등록·플랫폼연동(모델 선택·연결 시험) | 키는 공용 `user_api_keys`, 설정은 `multimedia_settings` |
| `/guide` | 사용매뉴얼 | 없음 |

- 권한: `proxy.ts`가 모든 화면·API에서 메인 로그인과 공용 판정(`lib/auth/aimaster-access.ts`)을 확인합니다. API 주소 `/api/admin/…`은 옮겨 온 이름일 뿐 관리자 전용이 아닙니다.
- DB 연결: `lib/db/multimedia-pool.ts` 하나(`MULTIMEDIA_DB_URL`, 전용 계정 `multimedia_app`). 저장소 코드는 `lib/reference-analysis/*-store.ts`.
- 장점: 세 가지 분석을 한 곳에서, 같은 유료 요청은 두 번 실행하지 않음, 회원별 강제 RLS.
- 파일 저장: 이미지와 오디오 조각은 비공개 버킷 `multimedia-files`의 `<회원 id>/…`에 두고 DB에는 지문과 크기만 남깁니다(`lib/storage/member-files.ts`). 메인의 회원 사용량·저장 구독 정리에 자동으로 잡힙니다. DB에 줄이 없어진 파일은 매시 43분 `/api/cron/files`가 지웁니다.
- 저장공간 확인: 이미지 분석·생성과 오디오 업로드 전에 공용 컴포넌트 `lib/storage/storageQuota.ts`로 확인하고, 가득 찼으면 `storage_full`로 멈춥니다(유료 호출 전).

### 환경변수(이름만)
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`(또는 `…_ANON_KEY`), `SUPABASE_SECRET_KEY`(또는 `SUPABASE_SERVICE_ROLE_KEY`), `MULTIMEDIA_DB_URL`, `MULTIMEDIA_DB_CA`, `CRON_SECRET`(남은 파일 정리 예약용), `DREAM_SITE_URL`(허용 사이트 주소, 이름은 옮겨 온 그대로)

### DB
- 설치 `supabase/migrations/0001` → 전용 계정에 비밀번호·LOGIN 지정 → 예약 `0002`. 되돌리기는 `supabase/rollback/`(데이터가 있으면 멈춤).
- 30일 정리: `multimedia_settings.purge_expired()`가 매시 실행되고 `profiles.retention_exempt` 회원은 뺍니다.
- 생성 모델을 더하면 `style-dna-contract.ts`와 DB 제약 `style_generation_model_bound`를 함께 바꿉니다(시험이 두 목록을 비교).

### 검사
`npx tsc --noEmit` · `npx eslint lib tests app components` · `npx vitest run` · `npm run build`. 실제 PG17 시험은 `docs/QA_REQUEST_20261219_DB_PG17.md`.

## 4. 버전
- v1.03(2026-12-19): 이미지 생성 순서를 OpenAI, Gemini, Replicate, fal로 변경, Gemini 생성 카드 추가, 생성 모델 추가(Grok Imagine 2·1, Ideogram v4 Turbo·Quality, Recraft v4.1은 Replicate 키, Nano Banana 3는 Gemini 키). DB `0003_generation_models_20261219.sql` 적용 뒤 배포.
- v1.02(2026-12-19): 다른 프로그램에서 등록한 Gemini·OpenAI·Claude 키를 모델 저장 없이 기본 모델로 바로 사용, 종료된 `gemini-4-argon` 선택지 제거.
- v1.01(2026-12-19 첫 배포): 드림 체험의 세 분석 기능을 분리, 공용 키·공용 권한, 새 화면 틀, 통합 DB 설치 파일.

## 5. 남은 일
`docs/IMPROVEMENT_BACKLOG.md`

## 6. 다른 프로그램 연계
- 이미지 프롬프트 → `ai-image-studio`, 쇼츠 대본·장면 프롬프트 → `shots`, 음악 프롬프트 → 음악 프로그램으로 보내기.
- 비슷한 기능: `style-dna-analyzer`(이미지 화풍), `ai-audio-analyzer`(오디오). 이 프로그램은 세 분석을 한 화면 흐름과 한 보관 규칙으로 묶은 점이 다릅니다.

## 7. 화면 규칙
`docs/DESIGN_HANDOFF.md`. 한 가지 어두운 테마만 쓰고 흰 바탕 상자를 넣지 않습니다.
