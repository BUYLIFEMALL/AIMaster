# 🤖 AI Agent 협업 가이드라인 (AGENTS.md)

이 문서는 **AI 음악 자동생성기(music)** 프로젝트에서 AI Agent(Claude Code 등)가 협업할 때
준수해야 할 필수 가이드라인 및 규칙입니다.

---

## 🛡️ 에이전트 실행 및 안전 수칙 (Mandatory Rules)

### 1. 자율 진행 허용 작업
다음 작업은 사용자 사전 승인 없이 자율적으로 수행합니다:
- 파일 생성 및 코드 수정
- 패키지 설치 (`npm` 등)
- 로컬 테스트 및 빌드 실행
- 스키마 추가/마이그레이션 (기존 threads/insta_auto_poster/shop-detail-page와 동일하게 자율 진행 가능)

### 2. 사전 승인 필수 작업 (🚨 승인 없이 금지)
다음 작업은 실행하기 전 **반드시 사용자에게 명확히 확인 및 승인**을 받으세요:
> **2026-10-16 주인님 지시로 정리**: Git 커밋·푸시와 프로덕션 배포는 **사전 승인 없이** 메인 지침(`CLAUDE.md` 원칙 12 「작업 완료 절차」: 검수 → 커밋 → 푸시 → 배포 → 배포 후 확인 → 결과·라이브 링크 보고)대로 진행한다. 초기 템플릿에 있던 「Git push·배포 사전 승인」은 폐지. 아래 항목만 여전히 사전 승인이 필요하다.
1. **파일이나 폴더 삭제**
2. **데이터베이스 데이터 삭제**
3. **환경변수와 API 키 변경**
4. **유료 API 호출** (GPT 곡 기획/가사 생성, Suno 곡 생성 등)

### 3. Supabase 타입·의존성 동기화 (2026-09-24 확인)

음악 프로젝트에서 `music_plannings` 또는 `music_tracks` 조회 결과가 TypeScript상 `{}`로
추론되어 `title`, `status`, `planning_id` 등의 컬럼 오류가 연쇄 발생하면 **DB 컬럼이 즉시
사라졌다고 판단하지 말 것**. 먼저 아래 순서로 점검한다.

1. 반드시 `music/` 폴더에서 `npm install`을 실행한다. 이 프로젝트 전용 의존성이 설치되지
   않으면 상위 AIMaster 폴더의 오래된 `@supabase/supabase-js`/`@supabase/ssr`을 잘못 참조할 수
   있다. 실제로 `supabase-js 2.95.3`, `ssr 0.8.0`이 참조되어 타입 추론이 깨진 사례가 있었다.
2. 설치 후 `node -e "console.log(require('@supabase/supabase-js/package.json').version)"`으로
   음악 폴더의 버전이 `music/package-lock.json` 기준인지 확인한다. 2026-09-24 정상 기준은
   `supabase-js 2.112.3`, `@supabase/ssr 0.12.4`이다.
3. `npm run build`를 실행한다. 2026-09-24에는 위 의존성 동기화만으로 전체 타입 오류가
   해결됐다.
4. 실제 원격 DB 스키마 확인이 필요하면 서비스 키를 브라우저에 노출하지 않는 서버 환경에서
   `music_plannings`와 `music_tracks`의 사용 컬럼을 `select(...).limit(1)`로 조회한다.
5. `supabase gen types`로 원격 타입 파일을 완전 재생성하려면 Supabase CLI 로그인 토큰이
   필요하다. 토큰이 없는 상태에서는 임의의 타입 파일을 만들거나 DB 스키마를 변경하지 말고,
   위 의존성·빌드·실제 컬럼 조회 결과를 먼저 확인한다.

`music/.env.local`은 로컬에서 값이 비어 있을 수 있다. 이 경우 DB 확인에는 루트 AIMaster의
서버 전용 환경변수를 사용하되, 키 값을 출력하거나 클라이언트 코드에 넣지 않는다.

---

## 🎯 프로젝트 목적

곡 설명(주제/분위기)을 입력하면 AI가 장르 스타일·제목·가사를 기획하고, Suno API로 실제 곡
(보컬판/인스트루멘탈판)을 자동 생성해주는 프로그램. 가사만 수정해서 재생성할 수도 있다.

**기존에 Make.com(Integromat) + Airtable로 운영하던 자동화 시나리오
(`D:\PDS\01/02/03/31/41 🟡🎵Suno자동화*.blueprint.json`)를 AIMaster 서브프로젝트로 이식한
것**이다 — 자세한 배경은 README.md "설계 배경" 참고. 멀티테넌시 스캐폴딩(로그인/API 키
정책/Supabase 클라이언트 등)은 shop-detail-page의 검증된 패턴을 그대로 재사용했다.

shots(유튜브 쇼츠)의 기존 Suno 연동(`shots/src/lib/ai/music.ts`)과는 목적이 다르다 — shots는
쇼츠 한 편의 배경음악(인스트루멘탈 전용, 폴링 방식)만 만드는 부속 기능이고, music은 가사가
있는 완성곡을 포함해 독립적으로 곡을 기획·생성·관리하는 전용 프로그램이다.

---

## 📂 프로젝트 작업 디렉토리

- **메인 모듈 경로**: `music/`
- 모든 관련 소스 코드(Next.js App Router), API 라우트, 서버 액션은 `music/` 폴더 내에서
  개발 및 관리합니다.

---

## 🔗 AIMaster 플랫폼 공통 원칙

music은 AIMaster 저장소 안의 서브프로젝트다. 개발/유지보수 시 루트의 `../CLAUDE.md`를
**메인 지침**으로 반드시 함께 읽을 것 — "Communication"(답변은 쉬운 한글로 작성), "Platform-hub
구조", "멀티테넌시 원칙" 섹션을 포함한 전체 내용이 이 서브프로젝트에도 그대로 적용된다. 핵심 요약:

- music은 개발자 전용 도구가 아니라, AIMaster 회원 중 이 프로그램
  (`programs.slug = "music-automation"`) 이용 권한(구독/개별부여/등급)이 있는 모든 사용자가
  각자 자신의 계정으로 동일하게 쓸 수 있어야 한다.
- 페이지는 `requireProgramAccess()`(권한 없으면 redirect), API route(`app/api/*/route.ts`)는
  반드시 redirect 대신 결과 객체를 반환하는 `checkProgramAccessApi()`로 로그인 여부뿐 아니라
  프로그램 이용 권한까지 확인한다. **단, `app/api/webhooks/suno/route.ts`는 예외다** — Suno가
  보내는 진짜 외부 콜백이라 로그인 세션 자체가 없으므로 이 검사를 쓸 수 없다(아래 "웹훅 설계"
  참고).
- 사용자 소유 데이터 테이블(`music_plannings`, `music_tracks`, `music_track_variants`,
  `music_track_mr`, `music_track_wav`, `music_track_remixes`, `music_track_remix_variants`)은
  `user_id` + RLS owner-only 정책으로 격리한다.
- API 키는 공용 `user_api_keys` 테이블(`resolveApiKey()`: 본인 키만, 관리자 키로 폴백 없음)을
  그대로 쓴다. 이 프로그램은 `openai`(곡 기획/가사 생성) + `suno`(실제 곡 생성) 두 provider를
  쓴다. 본인 키가 없으면 `/settings`로 안내하고 생성을 막는다.
- 생성된 오디오/커버이미지는 전부 `music-audio`(public) Storage 버킷의
  `{user_id}/{trackId}/{variantIndex}.{mp3|jpg}` 경로에 저장한다.

### 웹훅 설계 (AIMaster 최초의 진짜 외부 웹훅 수신 라우트)

Suno(`api.sunoapi.org`)는 곡 생성이 끝나면 우리가 넘긴 `callBackUrl`(`/api/webhooks/suno`)로
POST 콜백을 보낸다. 이 라우트는:
- 로그인 세션이 없으므로 `checkProgramAccessApi()`를 못 쓰고, `task_id`가 우리 DB의 실제
  `music_tracks` 레코드와 매칭되는지로만 신뢰성을 확보한다(Suno/Make.com 원본도 별도 서명
  검증이 없다).
- `createAdminClient()`(service role, RLS 우회)로 taskId 매칭 후 `record.user_id` 기준으로만
  갱신한다.
- Suno 콜백은 `callbackType`이 `text` → `first` → `complete` 순으로 여러 번 오므로,
  **`complete`일 때만 최종 저장 처리**하고 나머지는 무시한다(중간 콜백에서 빈 데이터로 잘못
  덮어쓰는 걸 방지 — 원본 Make.com 시나리오보다 안전하게 구현한 부분).
- `/api/webhooks/suno-vocal-removal`은 "MR(보컬제거) 만들기" 전용 웹훅이다. Suno의
  `/vocal-removal/generate`는 `/generate`, `/generate/extend`와 콜백 페이로드 구조가 완전히
  달라서(`callbackType`/`data` 배열이 없고 `vocal_removal_info` 하나만 옴) 별도 라우트로
  분리했다. `task_id` 매칭 방식과 admin 클라이언트 사용은 동일한 원칙을 따른다. 이 API는
  상태 조회(폴링)용 엔드포인트가 문서에 없어서, 웹훅이 도달하지 못하면(로컬 개발 환경 등)
  수동으로 복구할 방법이 없다 — 배포 환경에서만 실사용 가능.
- `/api/webhooks/suno-wav`는 "WAV로 변환" 전용 웹훅이다. Suno의 `/wav/generate`도 페이로드
  구조가 달라서(`audioWavUrl` 하나만 옴) 별도 라우트로 분리했다. 단, vocal-removal과 달리
  이 API는 `/wav/record-info?taskId=`로 상태 조회가 가능해서, `syncWavStatusAction()`으로
  곡 생성과 동일하게 수동 동기화 버튼을 제공한다(로컬 개발 환경에서도 폴링으로 테스트 가능).

## 📦 Make.com 시나리오 이식 현황 (Phase 진행 상태)

| Phase | 대응 시나리오 | 상태 |
|-------|---------|------|
| 1 | `01`(기획+생성호출), `02`(음악저장/웹훅), `03`(가사수정 재생성) | ✅ 구현 완료 |
| 2 | `31`(대량생성 — "생성 개수(대량생성)" 1~10곡 옵션으로 구현) | ✅ 구현 완료 |
| 2 | `41`(리믹스 — 업로드 오디오를 새 스타일로 커버, `createRemixAction()`, Suno `/generate/upload-cover`, 기존 `/api/webhooks/suno`가 task_id로 `music_track_remixes`도 함께 매칭하도록 확장. 완성곡 카드의 "🎛️ 이 곡으로 리믹스" 버튼으로 업로드 없이도 재사용 가능) | ✅ 구현 완료 (2026-08-17) |
| 3 | 곡 연장(Extend) — `extendTrackAction()`, Suno `/generate/extend`, `defaultParamFlag:true`로 continueAt/style/prompt 명시. **2026-08-29 추가 관찰**: 원곡 생성 완료 직후(약 1~2분 이내) 연장을 시도하면 Suno가 웹훅으로 `"File fetch failed. Check access settings..."` 오류를 보내는 사례를 확인함(요청 파라미터 자체는 정상 — 2026-08-15에 이미 검증된 안전한 형식). Suno 서버가 방금 만든 오디오를 아직 못 찾는 것으로 추정되어, `translateSunoErrorMessage()`(`lib/ai/suno.ts`)로 이 패턴을 감지해 "잠시 후 다시 시도해달라"는 한글 안내를 덧붙이도록 개선함(`markTrackFailed`/`markRemixFailed` 공통 적용). 확정된 원인은 아니라 재발 시 추가 조사 필요 | ✅ 구현 완료 |
| 3 | MR(보컬제거) 만들기 — `createMrAction()`, Suno `/vocal-removal/generate`(`type: separate_vocal`), 전용 웹훅 라우트 | ✅ 구현 완료 |
| 3 | WAV 변환 — `createWavAction()`/`syncWavStatusAction()`, Suno `/wav/generate` + `/wav/record-info` 폴링, 전용 웹훅 라우트 | ✅ 구현 완료 |
| 3 | Suno API 크레딧 조회 — `checkSunoCreditsAction()`, `/settings` 페이지 하단, GET `/api/v1/generate/credit` | ✅ 구현 완료 (2026-08-17) |
| 3 | 악기별 Stem 분리(`split_stem`), 보컬-반주 추가(Add Vocals/Instrumental), 타임스탬프 가사 등 | ✅ 구현 완료(v1.23 가사·v1.24 12트랙·v1.34 보컬/반주 추가·매시업) |

한 번에 다 만들지 않고 Phase별로 하나씩 붙여나가기로 사용자와 합의함. 새 Phase를 시작할 때는
이 표를 갱신할 것.
- v1.04 (2026-10-12): 핸드폰 번호 필수 정책 적용 — 핸드폰 번호가 없는 회원(관리자 제외)은 이용할 수 없고 메인 사이트 설정에서 번호를 등록하도록 안내합니다. 공용 규칙은 루트 `lib/utils/phone.ts`, 상세는 `docs/HANDOFF.md` 2026-10-12 항목.


## 2026-10-16 DB 연동 변수 호환 — v1.05 (music-automation)

작업 전 [최상위 데이터베이스 연동 지침](../docs/DATABASE_CONNECTION_POLICY.md)과 [전체 전환 인수인계](../docs/DATABASE_CONNECTION_HANDOFF.md)를 먼저 읽습니다. 공개 키는 새 PUBLISHABLE 이름 우선·기존 ANON 이름 호환, 서버 키는 새 SECRET 이름 우선·기존 SERVICE_ROLE 이름 호환입니다. 새 값 없음/공백일 때만 같은 종류의 기존 값을 사용하며, 인증 실패 후 다른 키로 재시도하지 않습니다. 기존 변수·실제 키·회원 권한·Cron은 유지합니다. 배포·회원 검수 결과는 전체 인수인계의 프로그램별 기록에서 확인합니다. 기존 변수 삭제와 실제 키 폐기는 별개이며 안정화 확인 전 삭제하지 않습니다.

## 2026-10-16 디자인 리뉴얼 — v1.06 (music-automation)

- **스타일 템플릿**: `사이버 수노 다크 스튜디오 스타일 (Cyber Suno Dark Studio Style)`
- **작업 내용**: Suno 본사이트(`suno.com`)의 딥 다크 블랙(`#09090b`) & 앰버 오렌지(`#f97316`) 네온 테마 전면 적용.
- **개편 범위**: 사이드바(`Sidebar.tsx`), 레이아웃(`layout.tsx`), 로그인/회원가입(`app/(auth)/`), 리믹스 허브(`app/(dashboard)/remix/`), 트랙 기획/관리(`app/(dashboard)/plannings/`), 알약형 태그칩(`TagChips.tsx`), 비주얼 사용 매뉴얼(`SunoUsageGuide.tsx`) 신설.
- **DB 동기화**: `programs.version = 'v1.06'` 반영 완료.
- **검수**: Microsoft Edge (`msedge`) 브라우저 전용 실세션 검수 완료 (데스크톱 1440px / 모바일 375px 스크린샷 5장 캡처).
- **상세 문서**: [docs/DESIGN_HANDOFF.md](docs/DESIGN_HANDOFF.md), [docs/IMPROVEMENTS.md](docs/IMPROVEMENTS.md)

## 2026-10-16 Suno v6 최신 엔진 반영 — v1.07 (music-automation)

- **작업 내용**: 사용자 지시(Suno v6 출시 대응)에 따른 Suno 엔진 버전 표기 최신화.
- **개편 범위**:
  - `components/layout/Sidebar.tsx`: 좌측 사이드바 하단 배너 "Suno v3.5 & v4 엔진 탑재" ➔ "Suno v4 ~ v6 최신 엔진 탑재"로 갱신.
  - `app/(dashboard)/plannings/page.tsx`: 곡 기획·트랙 관리 헤더 배지 "Suno v3.5 & v4" ➔ "Suno v4 ~ v6 Engine"으로 갱신.
  - `lib/version.ts`: `APP_VERSION = "v1.07"` 판올림.
- **DB 동기화**: `programs.version = 'v1.07'` 반영 완료 (`scratch/update_db_version.js` 실행).
- **검수**: Microsoft Edge (`msedge`) 브라우저 전용 실세션 검수 완료 (`edge_suno_plannings_v107.png`).
- **상세 문서 및 백로그**:
  - 개선사항 목록: [`docs/IMPROVEMENTS.md`](docs/IMPROVEMENTS.md)
  - **Suno v6 모델 연동 인수인계서**: [`docs/IMPROVEMENT_HANDOFF_20261016.md`](docs/IMPROVEMENT_HANDOFF_20261016.md) (v6 파라미터 연동 및 UI 선택 기능 미구현 분석 및 구현 가이드 포함)

## 2026-10-16 가이드북(/guide) 전면 신설 및 사이드바 연동 — v1.08 (music-automation)

- **주인님 지시**:
  - "https://music-rho-virid-22.vercel.app/ 좌츠게 사용방법 메뉴얼 메뉴와 매뉴얼페이지 작업이 안되어 있어"
- **주요 작업 내용**:
  1. **사이드바 유틸리티 메뉴 보강 및 계정 밀착 배치 (`components/layout/Sidebar.tsx`)**:
     - `UTILITY_ITEMS`에 `📚 연동 & 사용 안내` (`/guide`) 메뉴 신설 및 오렌지 틴트 액센트 적용.
     - 접속 계정 정보 및 로그아웃 버튼을 유틸리티 메뉴 바로 아래(`border-t border-[#23232f] pt-3 px-1`)에 바짝 밀착 배치 (최신 사이드바 표준 완벽 준수).
  2. **가이드북 라우트 신설 (`app/(dashboard)/guide/page.tsx`)**:
     - `requireProgramAccess()` 탑재로 회원 세션 및 등급/이용권한 철저 검증.
     - 상단 헤더 배너: "🎵 Suno AI 음악 자동화 사용 가이드북" 및 "Cyber Suno Studio Guide" 배지 탑재.
  3. **3대 인터랙티브 탭 컴포넌트 신설 (`components/guide/MusicUsageGuide.tsx`)**:
     - `📋 4단계 실전 마스터 가이드`: STEP 00 (API키등록) ➔ STEP 01 (새 음악 기획) ➔ STEP 02 (Suno AI 생성·2트랙 동시생성) ➔ STEP 03 (프로 후가공: 곡 연장 Extend, MR/보컬 분리, 방송용 무손실 WAV 추출) ➔ STEP 04 (음악 Remix 스튜디오).
     - `🎛️ Suno 스타일 & 메타 태그 비법`: 4대 인기 스타일 프리셋 코드 블록 및 6대 가사 메타 태그(`[Intro]`, `[Verse]`, `[Pre-Chorus]`, `[Chorus]`, `[Bridge]`, `[Outro]`) 아코디언 탑재.
     - `💡 사운드 꿀팁 & FAQ`: 프로 사운드 4대 꿀팁(한글 발음 최적화, 곡 연장 이음매 맞추기 등) 및 5대 트러블슈팅 FAQ 아코디언 탑재.
  4. **버전 및 DB 동기화**:
     - 코드 `lib/version.ts`: `APP_VERSION = "v1.08"`
     - Supabase 공유 DB: `programs.version = 'v1.08'` (slug: `music-automation`) 업데이트 완료.
- **배포 및 검수**:
  - Vercel 프로덕션 배포 완료 (`dpl_BX2dEv8K8btS5SEcTbXSDEu6N84E`, `https://music-rho-virid-22.vercel.app`).
  - Microsoft Edge (`msedge.exe`) 전용 실세션(`buylifemall@naver.com`) 검수 완료:
    - `edge_music_guide_steps_v108.png` (4단계 가이드 & 사이드바 메뉴/계정 밀착)
    - `edge_music_guide_styles_v108.png` (스타일 & 메타 태그 비법)
    - `edge_music_guide_faq_v108.png` (사운드 꿀팁 & FAQ)
    - `edge_music_guide_mobile_v108.png` (모바일 375px)
- **라이브 URL**: `https://music-rho-virid-22.vercel.app/guide`

## 2026-10-16 도메인 통일(SSO) — v1.09 (Claude Code 윈도우)
- 새 주소 `https://music-automation.buylife.xyz`, `programs.app_url` 갱신(마이그레이션 `supabase/migrations/20261016_sso_domain*.sql`). 로그인 쿠키 `.buylife.xyz` 공유(`cookieDomain.ts` + 브라우저·서버 클라이언트·미들웨어, 기준 `stepmail`). 옛 `*.vercel.app` 화면 → 새 주소 308(API 제외, 옛 주소 유지). 자기 주소 기본값(환경변수 없을 때)만 새 주소로, Vercel 환경변수는 변경 안 함.
- 검수: 새 주소 / → /plannings 재로그인 없이 열림(시험 계정 표시), 옛 주소 화면 → 새 주소
- 플랜: `docs/DOMAIN_SSO_MIGRATION_PLAN_20261016.md`

## 2026-10-16 v1.10 — 옛 vercel.app 삭제 대비: Suno 콜백 주소 새 주소 (Claude Code 윈도우)
- 플랜: `../docs/OLD_DOMAIN_RETIREMENT_PLAN_20261016.md` 항목 G. `lib/ai/suno.ts`의 Suno `callBackUrl` 기준을 `NEXT_PUBLIC_SITE_URL`(옛 주소) 대신 `SUNO_CALLBACK_ORIGIN = https://music-automation.buylife.xyz`로 고정(요청마다 주소를 넘기므로 이후 생성분부터 새 주소로 결과 수신). 환경변수 없음 오류 분기(5곳)는 불필요해져 정리.
- 검수: 빌드·배포, 새 주소 `/api/webhooks/suno` POST 200(경로 동작). 실제 Suno 생성은 유료라 미시험.

## v1.11 (2026-10-17) 이미지 모델 최신 교체 — Claude Code(윈도우)
- `lib/ai/nanobanana.ts` `scripts/backfill-album-cover.mjs` : 구형(gemini-2.5-flash-image·gemini-3.1-flash-image·*-preview·Imagen) → 최신 정식(`gemini-nano-banana-2.1`·`gemini-3-pro-image`), 주소 v1beta (기준: ai-image-studio v1.11 `lib/providers/adapters/gemini.ts`).
- 실제 이미지 생성 시험은 하지 않았습니다 — 이미지 생성 오류가 나면 그때 테스트 검증합니다(주인님 지시).

## 2026-10-17 v1.12 — 이미지 생성 호출·모델 목록을 공용 기준 코드로 (3묶음 단일 주소형, Claude Code 윈도우)
- `lib/ai/nanobanana.ts` 앨범 커버 생성이 공용 사본(`lib/ai/`)으로 위임하고, 주석대로 공용 목록의 **Pro 등급**을 쓴다 → 모델 `nano-banana-2.1` → `gemini-3-pro-image`(4K·온도 0.4 그대로, 1장 가격 약 $0.113 → $0.24, 회원 본인 키). 운영자용 `scripts/backfill-album-cover.mjs`는 TS 사본을 불러올 수 없는 스크립트라 그대로 둠.
- 개선: 키 머리글 전송, 시간 제한, 서버 오류·혼잡 1회 재시도, 응답의 모든 조각에서 이미지 탐색, 안전 차단·한도·키 오류 한국어 안내, 키 가리기. 프롬프트·비율·화질은 그대로.
- 검수: tsc·eslint(바뀐 파일) 0, build, 배포·DB 버전, 크롬 화면 버전. 실제 이미지 생성 시험은 하지 않음 — 오류가 나면 그때 검증(주인님 지시).
- **주의(다음 CLI)**: `geminiImage.ts`·`nanoBananaModels.ts`는 공용 기준 코드 사본이다(기준: `ai-image-studio/lib/providers/`). 직접 고치지 않는다. 이 프로그램만 결과를 다르게 해야 하면 `getNanoBananaConfig()` 결과를 호출하는 쪽에서 덮어써 보완한다. 지도: 루트 `docs/SHARED_FEATURE_MAP.md` §3.

## 2026-10-17 v1.13 — 공용 이미지 기준 코드 갱신 반영 (Claude Code 윈도우)
- 기준 `gemini-image-client`(ai-image-studio)이 바뀌어 사본을 `--sync`로 다시 받음: ① 응답에서 **최종** 이미지를 고름 — gemini-3-pro-image가 함께 보내는 중간 초안(`thought: true`) 이미지를 결과로 잘못 쓰던 위험 제거 ② 사용량(usageMetadata) 함께 반환 ③ 선택적 요청 취소 신호(`signal`) 지원(쓰지 않으면 동작 같음). 이 프로그램 코드·프롬프트는 바꾸지 않음.
- 검수: tsc 0, Vercel 프로덕션 배포·DB 버전, 크롬 화면 버전 확인. 실제 이미지 생성 시험은 하지 않음(주인님 지시).

## 2026-10-17 v1.14 — 이미지 생성 시간 초과 안내 문구 통일 (Claude Code 윈도우)
- 공용 기준 `gemini-image-client`(ai-image-studio)의 시간 초과 안내를 「이미지 생성이 N초 안에 끝나지 않았습니다. 이미지가 이미 만들어졌을 수 있으니 잠시 뒤 결과를 확인한 다음 다시 시도해 주세요.」로 바꿔 사본을 `--sync`로 다시 받음. 시간 초과여도 구글 쪽에서는 이미지가 만들어져 회원 키에 요금이 나갔을 수 있어, 바로 다시 눌러 이중 과금되는 일을 줄이려는 목적이다. 프롬프트·모델·화질·시간 제한 값은 그대로.
- 검수: 기준 테스트 8개 통과(문구 확인 추가), `check-shared-modules` 전부 OK, Vercel 프로덕션 배포·DB 버전, 크롬 화면 버전. 실제 이미지 생성 시험은 하지 않음(비용).

## 2026-10-18 v1.15 — 이미지 시간 초과 자동 재시도 중단(이중 과금 방지) (Claude Code 윈도우)
- 공용 기준 `gemini-image-client`(ai-image-studio)이 **시간 초과(TIMEOUT)는 자동으로 다시 보내지 않도록** 바뀌어 사본을 `--sync`로 다시 받음. 시간 초과여도 구글 쪽에서는 이미지가 만들어져 회원 키에 요금이 나갔을 수 있어, 자동 재시도가 이중 과금의 원인이 될 수 있었다. 서버 오류·혼잡(429)·연결 실패는 그대로 1회 재시도. 프롬프트·모델·화질·시간 제한 값·안내 문구는 그대로이고, 시간 초과 안내가 재시도 대기 없이 더 빨리 뜬다.
- 검수: 기준 테스트 8개 통과(시간 초과 1회 요청·연결 실패 2회 요청 확인), `check-shared-modules` 전부 OK, Vercel 프로덕션 배포·DB 버전, 크롬 화면 버전. 실제 이미지 생성 시험은 하지 않음(비용).

## 2026-10-18 v1.16 — 이미지 시간 초과 안내를 「Google 사용량 확인」으로 정정 (Claude Code 윈도우)
- 공용 기준 `gemini-image-client`(ai-image-studio)의 시간 초과 안내를 정정해 사본을 `--sync`로 다시 받음: 「…결과를 받지 못했습니다. 구글 쪽에서는 이미 생성되어 요금이 나갔을 수 있으니, 바로 다시 누르기 전에 Google AI Studio 사용량(https://aistudio.google.com/usage)을 확인해 주세요.」 이전 문구 「잠시 뒤 결과를 확인」은 틀린 안내였다 — 시간 초과는 우리 서버가 요청을 끊는 것이라 이미지가 프로그램(보관함 등)에 저장되지 않고, 회원이 확인할 수 있는 것은 본인 Google 사용량(요금)뿐이다.
- 검수: 기준 테스트 8개 통과(사용량 주소 포함 확인), `check-shared-modules` 전부 OK, Vercel 프로덕션 배포·DB 버전, 크롬 화면 버전. 실제 이미지 생성 시험은 하지 않음(비용).

<!-- DETAILED_PROGRAM_REVIEW_20261019 -->
## 2026-10-19 Codex — 프로그램별 상세 개선 분석(구현 아님)

[세부 개선안·필요 이유·근거·시험 조건](docs/DETAILED_REVIEW_20261019.md) · [전체 83개 분석](../docs/program-reviews-20261019/INDEX.md) · [공통 아이디어 표](../docs/PROGRAM_IDEA_BACKLOG.md). 이 프로그램 3개 검토 항목입니다. 코드·DB·환경변수·배포는 바꾸지 않았습니다. 작업 전 최신 개선 원장·ACTIVE_WORK와 대조하고 이미 해결된 기능은 보존합니다. 후속 작업 후 처리 ID·증거·미완료·새 인사이트·프로그램 링크를 기록합니다.
<!-- /DETAILED_PROGRAM_REVIEW_20261019 -->

## 2026-10-21 v1.17 — 음악 병합 M1 1단계: 정밀 기획 엔진·DB (Claude Code 윈도우)
- 플랜: [docs/PLAN_20261021_MERGE_M1_SUNO_STUDIO.md](docs/PLAN_20261021_MERGE_M1_SUNO_STUDIO.md) · 분석: [../docs/analysis-music-consolidation-20261021/REPORT.md](../docs/analysis-music-consolidation-20261021/REPORT.md). Suno 음악기획 자동화(`suno-music-studio`)를 이 앱으로 합치는 4단계 중 1단계(화면은 2단계).
- **엔진 이관**: `suno-music-studio/src/lib/studio/*`(설정·카탈로그 461 프리셋·빌더·워크플로·검증·웹 검색·대표곡·프롬프트·AI 3사 `callModel`, 메타데이터 JSON 4개)를 `lib/studio/`로 그대로 복사(원본과 같은 파일, 이 앱에서 고쳐 쓰기 시작). 테스트 `tests/*.test.mjs` 51개(옛 앱 권한 사본 테스트 2개 제외) — `npm test`(`node --import tsx --test`), `tsx` 개발 의존성 추가.
- **API**: `app/api/studio/generate`(곡·앨범·제안 생성)·`app/api/studio/search`(탐색·웹 검색 출처·대표곡) — `lib/studioApiGuard.ts`(이용 권한·다른 사이트 요청 차단·본문 48KB·`private, no-store`·공급사 오류 원문 숨김) + 회원 본인 키(`resolveApiKey`, 폴백 없음).
- **키**: 설정 화면에 Claude(`anthropic`) 키 칸, 저장 허용 목록에 `anthropic` 추가, 키 이름표 문구 정리.
- **DB(승인)**: `supabase/migrations/0013_studio_tables_storage_listing.sql` — 새 표 `music_studio_styles`(내 Style, 자동 삭제 없음)·`music_studio_projects`(곡·앨범 기획, 수정 30일 뒤 안 보이고 `pg_cron` `music-studio-projects-retention-30d` 매시 17분 삭제), 회원별 RLS. **`music-audio` 저장소 조회 정책을 본인 폴더로 좁힘**(`music_audio_select_public` → `music_audio_select_own`) — 공개 키로 다른 회원 파일 목록을 훑어볼 수 없게(주인님 결정). 공개 주소 재생·다운로드·기존 공유 링크는 그대로.
- `tsconfig.json`에 `"target": "ES2017"`(옮긴 코드의 `Set` 반복 문법). 타입 검사 결과 캐시(`tsconfig.tsbuildinfo`)가 옛 설정을 기억해 같은 오류가 계속 나면 그 파일을 지우고 다시 검사.
- 검수: 테스트 51 통과·tsc·lint·build, Vercel 프로덕션 Ready, 운영 DB(크롬 SQL 편집기) 적용 후 확인 쿼리로 표 2·정책·버전 v1.17·예약 작업 확인. 공개 키 목록 조회 0개·기존 곡 공개 주소 HEAD 200. 크롬(일반 회원) 설정 화면 Claude 칸·버전 v1.17, `/api/studio/*`가 권한 통과 뒤 입력 검사 400·`no-store`. **AI 실제 생성은 2단계 화면과 함께 시험**.
- 주의: 시험 계정에 **Suno 키가 등록돼 있지 않음** — 3단계 Suno 실제 생성 시험 전에 주인님이 시험 계정에 본인 Suno 키 등록 필요.
- 기존 곡(`music_tracks`·Storage)의 30일 자동 삭제는 이번 범위에서 제외(주인님 결정 2026-10-21).

## 2026-10-21 v1.18 — 음악 병합 M1 2단계: 정밀 기획 스튜디오 화면 (Claude Code 윈도우)
- 새 화면 `/studio`(사이드바 1단계 「🎚️ 정밀 기획 스튜디오」, 기존 「음악 기획」은 「빠른 음악 기획」으로 2단계): 옛 `suno-music-studio` 화면 부품 15개를 `components/studio/`로 옮김(빌더·앨범 3~12곡·프리셋 461·탐색·댄스 200·보관함·스튜디오 매뉴얼). 옛 사이드바 대신 위쪽 구역 탭 `StudioTabs.tsx`. 화면 안 이동 주소 `/?section=` → `/studio?section=`.
- CSS: 옛 `globals.css`를 `.suno-studio` 범위로 자동 변환한 `app/(dashboard)/studio/studio.css`(다른 화면과 클래스 충돌 없음) + 탭·여백 추가. `lucide-react` 의존성 추가.
- **저장**: 작성 중 초안은 이 브라우저(localStorage), **보관함·내 Style은 서버 표**(`music_studio_projects`·`music_studio_styles`)에 자동 저장(`lib/studio/library.ts` 바뀐 항목만 골라 0.8초 뒤 `POST /api/studio/library`, 2MB 단위로 나눔). 옛 백업 JSON 가져오기 → 서버로 올라감(uuid가 아닌 옛 ID는 새로 바꿈). 보관함 기획은 수정 30일 뒤 자동 삭제(화면에 안내).
- 검수: 테스트 51·tsc·lint·build, 배포 Ready(비용: Vercel 빌드 1회), DB v1.18. 크롬 일반 회원: 사이드바 메뉴·버전, 좁은 화면(500px)에서 빌더 표시, **곡 기획 생성 1회 성공**(`gemini-3.5-flash-lite` 1회, 6.2초, 제목·Style·가사 54줄), 보관함 API 저장·조회·삭제·잘못된 ID 400, **화면 「현재 작업 보관」 → 서버 자동 저장 → 새로고침 뒤 보관함에 그대로**. 시험 항목 「검수용 화면 저장 시험」은 3단계 시험용으로 남김. 데스크톱 폭 화면은 크롬 창 크기를 바꿀 수 없어 미확인.
- sunoapi.org 최신 문서 정리: [docs/SUNOAPI_REFERENCE.md](docs/SUNOAPI_REFERENCE.md) — V5_5 지원 종료·V6 기본, 연장 prompt=가사, MR `taskId` 필수, 웹훅 15초·중복 안전, 새 파라미터 `variety` 등. **3단계에서 반영 예정.**

## 2026-10-21 v1.19 — 음악 병합 M1 3단계: 「Suno로 생성」 + sunoapi.org V6 최신화 (Claude Code 윈도우)
- 근거 문서: [docs/SUNOAPI_REFERENCE.md](docs/SUNOAPI_REFERENCE.md)(주인님 지시: sunoapi.org 문서 기준으로 엔드포인트·모델 호출·스키마 최신화, V6 확장 기능 참고).
- **모델**: 기본 `V5_5`(지원 종료) → **`V6`**, `SUNO_MODELS`(V6·V6_WILD·V6_MINI). 「음악 생성」 패널과 정밀 기획 모두 엔진 선택. 연장은 원곡 `suno_model` 그대로(문서: 원곡과 같은 모델). 사이드바·목록의 「v4 ~ v6」 문구를 「V6 엔진」으로 정정.
- **새 선택값**: `variety`(결과 다양성 0~4), `styleWeight`·`weirdnessConstraint`(0~1, 코드 준비·화면은 다양성만). 모델별 글자 수 한도로 prompt·style·negativeTags 자름. 응답 코드별 한국어 안내(`sunoStatusHint`: 401·405·413·429 크레딧 부족·430·455).
- **곡 연장**: 문서상 연장 `prompt`는 이제 「가사」 → 영어 지시문(`buildExtendDirection`, 사용 중지) 대신 `generateExtendLyrics()`(회원 본인 OpenAI 키, gpt-4o-mini)로 이어 부를 새 가사 구간([Bridge]·[Final Chorus]·[Outro])을 만들어 보냄 + 원곡 `taskId`. 보컬판 연장은 OpenAI 키가 필요해짐.
- **MR**: 문서상 필수인 원곡 `taskId`를 함께 보냄(`mr.ts`).
- **웹훅**: 15초 응답 한도·중복 콜백 대응 — 행 잠금(`lib/syncLock.ts`, `error_message='__syncing__'`, 5분 지나면 다시 차지 가능) 뒤 즉시 200, 저장(커버 생성·파일 복사)은 `waitUntil`(@vercel/functions)로 뒤에서. 회원의 「상태 확인」 버튼도 같은 잠금. 상태 조회는 snake_case·camelCase 둘 다 읽음.
- **「Suno로 생성」**: 정밀 기획 곡 편집기(빌더·보관함·앨범 곡 공통, `components/studio/SendToSuno.tsx`)에서 모델·다양성 고르고 보내면 `sendStudioTrackToSunoAction`(`lib/actions/studioSuno.ts`)이 기획 1건을 만들고 `generateTracksAction`의 `fixedPrompt` 경로로 **GPT 재작성 없이** 제목·Style·제외 스타일·가사 그대로 생성 → 결과는 「음악 생성 · 트랙 관리」(연장·MR·WAV·리믹스)로 이어짐. 실패하면 방금 만든 기획을 지움. 보컬 설정의 여성/남성은 성별로, 혼성은 기록만.
- 검수: tsc·lint·테스트 51·build, 배포 Ready(비용: Vercel 빌드 1회), DB v1.19. 크롬 일반 회원: 정밀 기획에 「Suno로 생성」 묶음(모델 3·다양성 5) 표시, 빈 곡일 때 버튼 꺼짐, 채운 뒤 누르면 Suno 키 없음 안내 + 남은 기획·트랙 0건. **Suno 실제 생성·웹훅 저장·연장·MR은 시험 계정에 sunoapi.org 키가 없어 미검수**(주인님 등록 대기, 승인된 실제 생성 1회 남음).
- **2026-10-21 Suno 실제 생성 검수 완료(승인 1회)**: 크롬 일반 회원(시험 계정 본인 sunoapi.org 키)으로 정밀 기획 빌더 → 「Suno로 생성」(V6, 다양성 기본). DB: 트랙 `suno_model=V6`, 기획 가사 그대로(`[Verse 1]`…), 약 60초에 웹훅 도착 → 잠금(`__syncing__`) 상태로 뒤에서 저장 → 약 90초에 `completed`·잠금 해제, 곡 2개 **181초·177초**(문서의 「duration 기본 20초」는 이 경로에선 해당 없음), 음원 우리 저장소 저장, 커버 생성. 트랙 관리 화면에서 두 오디오 모두 재생 준비 완료(readyState 4, 오류 없음). 비용: Suno 1회(2곡) + 커버(gpt-4o-mini 1 + gemini-3-pro-image 1장). 곡 연장·MR은 아직 실호출 미검수(크레딧 절약, 필요 시 1회씩).

## 2026-10-21 v1.20 — `music-audio` 저장소 비공개 + 서명 주소 (Claude Code 윈도우, 주인님 결정)
- 저장소 `music-audio`를 `public=false`로 전환(`supabase/migrations/0014_music_audio_private.sql`, 크롬 SQL 편집기). 1단계(v1.17)에서 이미 「파일 목록 훑어보기」 조회 정책을 본인 폴더로 좁혔고, 이번에 **개별 파일 공개 주소도 막음**.
- `lib/storageSign.ts`: DB에는 공개 주소 형식을 그대로 두고 「파일 위치」로만 씀. 서버 페이지(`plannings/[id]`·`remix`·`remix/[sourceId]`)가 회원 본인 행을 넘기기 직전 그 안의 저장소 주소를 **1시간짜리 서명 주소**로 바꿈(`withSignedStorageUrls`, 관리자 키로 일괄 서명). Suno 리믹스 원곡(`uploadUrl`)은 Suno 서버가 받아 가도록 **24시간짜리**(`remix.ts`).
- 검수: 배포 Ready(비용 Vercel 빌드 1회), 크롬 일반 회원 트랙 화면 음원 2·커버 2가 `/object/sign/` 주소로 재생·표시, 전환 뒤에도 동일, 가장 오래된 곡의 옛 공개 주소 HEAD **400**.
- 영향·주의: 회원이 밖에 붙여 둔 옛 공개 링크는 열리지 않음(승인된 영향). 생성 중 자동 새로고침 때 서명 주소가 바뀌어 재생 중인 곡이 다시 로드될 수 있음(생성 중일 때만). **다른 프로그램이 음악(SUNO) 곡을 쓰려면(예: lyric-video-studio 2차 연결) 공개 주소가 아니라 서버에서 서명 주소를 만들어야 함.** 리믹스 실제 호출은 미검수(크레딧).

## 2026-10-21 v1.21 — 기존 곡 30일 자동 삭제(7일 유예) (Claude Code 윈도우, 주인님 결정)
- 규칙 `lib/retention.ts`: 생성일 + 30일에 삭제, 단 **2026-10-28 23:59(KST)까지 유예**(이미 30일 지난 기존 곡 보호). 결정 당시 30일 지난 데이터: 곡 33/58(회원 5명)·음원 60/110·기획 18/43·WAV 7·리믹스 6(결과 16·원곡 3).
- 정리 작업 `app/api/cron/cleanup`(Vercel cron `vercel.json` 매일 03:00 KST = `0 18 * * *`, `Authorization: Bearer CRON_SECRET` — 비밀값 비면 거부): 생성 중이 아닌 곡 → 음원·커버·MR·WAV 파일을 Storage API로 먼저 지우고 트랙 행 삭제(변형·MR·WAV cascade) → 곡 없는 기획 → 리믹스(결과 파일) → 리믹스 없는 원곡(직접 올린 파일만). 1회 최대 100건씩. 유예 중에는 `skipped: grace period`.
- **환경변수 추가(승인)**: `CRON_SECRET`(music Production, Sensitive, 무작위 생성·출력 안 함).
- 화면: 곡·리믹스 카드에 「🗓️ 자동 삭제 D-n」(3일 이하 빨강), 곡 목록·곡 상세·리믹스 목록 위 안내(`components/RetentionBadge.tsx`).
- 검수: tsc·lint·build, 배포 Ready(비용 Vercel 빌드 1회), DB v1.21, 정리 주소 비밀값 없음·틀림 401, 크롬 일반 회원 D-30·안내 표시. **정상 비밀값 실행은 값을 출력하지 않아 직접 시험 못 함 — 첫 실제 삭제는 2026-10-29 03:00 KST 실행분부터. 그날 이후 Vercel cron 로그와 DB 건수로 확인 필요.**

## 2026-10-21 v1.22 — 곡 카드 「🎬 가사 영상 만들기 →」 (Claude Code 윈도우)
- `components/plannings/TrackCard.tsx`: 보컬 곡의 Suno 번호가 있는 변주마다 AI 가사영상 자동화로 넘기는 새 창 링크(`https://lyric-video-studio.buylife.xyz/source?suno=<변주 id>`). 그쪽이 회원 본인 행만 읽어 음악·커버(서명 주소)·제목과 **Suno 시간 가사**(본인 Suno 키, `get-timestamped-lyrics`)를 자동으로 넣는다. 이 앱의 DB·저장소·Suno 호출은 바꾸지 않음.
- 제안서 `docs/PLAN_20261021_SUNO_V6_FEATURES.md` 1순위 「타임스탬프 가사」를 이 앱에 만들 때는 `lyric-video-studio/src/lib/sunoAlign.ts`(단어 → 줄 변환, 시험 3개)를 기준으로 쓰면 된다(응답 단어 안에 `\n`·`[Verse 1]`가 섞여 옴).
- 검수: tsc·build, 배포 Ready, DB v1.22, 크롬 일반 회원 곡 화면에 링크 2개·새 창·주소 확인, 링크로 연 가사영상에서 21줄 자동.

## 2026-10-21 v1.23 — Suno V6 1차 ①: 타임스탬프 가사(LRC·SRT) (Claude Code 윈도우)
- 제안서 [docs/PLAN_20261021_SUNO_V6_FEATURES.md](docs/PLAN_20261021_SUNO_V6_FEATURES.md) ①. (참고: 같은 날 다른 세션이 v1.22로 곡 카드에 「가사 영상 만들기 →」(lyric-video-studio 연결)을 넣음 — 그대로 둠.)
- `lib/ai/suno.ts` `requestSunoTimestampedLyrics`(`/generate/get-timestamped-lyrics`, 즉시 응답), `lib/sunoAlign.ts`(**사본** — 원본 `lyric-video-studio/src/lib/sunoAlign.ts`, 실제 응답으로 검증된 줄 묶기), `lib/lyricsFormat.ts`(LRC·SRT), `lib/actions/timedLyrics.ts`(본인 Suno 키, DB 저장 없음, 사용 기록), 곡 카드 보컬판 「🎤 가사 타이밍(LRC·SRT)」(`components/plannings/TimedLyricsButton.tsx`: 줄별 시각 미리보기 + LRC·SRT 내려받기). 시험 `tests/lyricsFormat.test.mjs` 2개.
- 검수: 테스트 53·tsc·lint·build, 배포 Ready(비용 Vercel 빌드 1회), DB v1.23. 크롬 일반 회원 시험 곡 「빗속의 다짐」 **실제 호출 1회(승인)** → 21줄, 0:10~2:29 시각, 구간 표시 제거 확인. 내려받기 버튼은 파일 저장이라 누르지 않음(형식은 단위 시험).

## 2026-10-21 v1.24 — Suno V6 1차 ②: 악기별 12트랙 분리 (Claude Code 윈도우)
- **DB(승인)** `supabase/migrations/0015_track_mr_stems.sql`: `music_track_mr`에 `type`(`separate_vocal` 기본 | `split_stem`)·`stems`(jsonb) 추가(크롬 SQL 편집기 적용·확인), `types/database.types.ts` 반영.
- `lib/ai/suno.ts` `SUNO_STEMS`(12개: vocal·backing_vocals·drums·bass·guitar·keyboard·percussion·strings·synth·fx·brass·woodwinds — 콜백 `<key>_url`), `requestSunoVocalRemoval({type})`. `lib/actions/mr.ts` `createMrAction(variantId, type)`.
- MR 웹훅(`app/api/webhooks/suno-vocal-removal`): 행의 type으로 분기 — split_stem이면 12개 파일을 `{user}/{variant}/stem-<key>.mp3`로 복사해 `stems`에 저장. 곡 웹훅과 같이 **잠금(`syncLock` 표에 `music_track_mr` 추가) → 즉시 200 → waitUntil**(12개 복사가 15초를 넘으므로). 기존 MR(보컬/반주)도 같은 방식.
- 곡 카드: 「🎚️ 악기별 12트랙 분리 (50크레딧)」(같은 곡 재요청도 매번 과금 — 버튼 설명), 진행/실패 안내, 완료 시 트랙별 재생(preload none)·⬇ 내려받기. 서명 주소·30일 정리에 stems 포함.
- 검수: tsc·lint·테스트 53·build, 배포 Ready(비용 Vercel 빌드 1회), DB v1.24. **실제 호출 1회(승인, 50크레딧)** 시험 곡 「빗속의 다짐」 곡 #1 → 약 3분 반 뒤 콜백, 잠금 뒤 저장, 12트랙 모두 저장, 화면 「악기별 트랙 12개」·서명 주소 재생 확인(앞 3개 181초).

## 2026-10-21 v1.25 — 곡 연장·기존 MR 실제 호출 시험 (Claude Code 윈도우)
- **MR(보컬 제거, separate_vocal) 성공**: 시험 곡 #2, 약 60초 뒤 콜백 → 잠금 뒤 저장, 반주·보컬 파일 생성(10크레딧).
- **⚠️ 곡 연장(V6) 실패 — 미해결**: 시험 곡 #1(181초, `continueAt` 178)로 4회 시도 모두 Suno가 `GENERATE_AUDIO_FAILED` "Task failed - credits refunded. Possible causes: the extending lyrics are empty, too short, or malformed. Please check the lyrics field and retry."(크레딧 환불). `record-info`의 `param`으로 실제 요청 확인: 가사 196~227자([Bridge]·[Final Chorus]·[Outro]) 전달됨.
  - 시도한 수정(모두 유지 — 문서와 일치): ① `prompt`와 함께 `lyrics` 칸에도 같은 가사(문서상 V6는 lyrics 우선) ② 줄 끝 공백·빈 줄 정리 ③ V6 연장에서 문서에 없는 `defaultParamFlag` 제외(옛 V5_5 곡 연장은 유지). 넷 다 같은 오류.
  - 남은 의심: `continueAt`이 곡 끝 3초 전(EXTEND_TAIL_MARGIN 3초)이라 V6에서 「이어 부를 구간이 너무 짧다」로 판정될 가능성, 또는 연장 가사 분량 하한. **다음 첫 단계**: continueAt을 곡 끝 30초 전쯤으로 앞당겨 1회 시험(실패 시 환불), 그래도 실패하면 sunoapi.org 지원에 문의. **회원 영향: 지금 V6 곡 연장은 실패(크레딧 환불)** — 화면에 Suno 오류 원문이 표시됨.
- 비용: Vercel 빌드 3회, gpt-4o-mini 4회(연장 가사), Suno 연장 4회(전부 환불), MR 10크레딧.

## 2026-10-21 v1.26 — 기획 상세 「🎞️ 플레이리스트 영상 만들기 →」 (Claude Code 윈도우)
- `app/(dashboard)/plannings/[id]/page.tsx`: 완성 곡마다 첫 변주 번호(최대 20)를 `https://playlist-channel-studio.buylife.xyz/video?suno=id1,id2…`로 넘기는 새 창 링크. 플레이리스트(v1.20)는 그 곡들을 미리 선택만 하고 회원이 「선택한 곡 추가」(시간 가사·커버 배경은 그쪽 옵션). 이 앱 DB·Suno 호출 변경 없음.
- 검수: tsc·build, 배포 Ready, DB v1.26, 크롬 일반 회원 「빗속의 다짐」 기획 화면에 「완성 곡 1개로 플레이리스트 영상 만들기 →」(새 창, 주소 확인) → 플레이리스트에서 미리 선택 확인.

## 2026-10-21 v1.27 — Suno V6 2차 ③: 페르소나(같은 목소리로 새 곡) (Claude Code 윈도우)
- 제안서 [docs/PLAN_20261021_SUNO_V6_FEATURES.md](docs/PLAN_20261021_SUNO_V6_FEATURES.md) ③. (v1.26은 같은 날 다른 세션의 「플레이리스트 영상 만들기」 링크 — 그대로 둠.)
- **DB(승인)** `supabase/migrations/0016_music_personas.sql`: 새 표 `music_personas`(Suno 페르소나 ID·이름·설명·스타일·원곡 변주 `on delete set null`·원곡 제목, 회원별 RLS, anon 권한 없음). 회원 설정 성격이라 **30일 자동 삭제 대상 아님**(원곡이 지워져도 Suno 페르소나 ID는 계속 쓸 수 있음). 크롬 SQL 편집기로 적용.
- `lib/ai/suno.ts` `requestSunoPersona`(`/generate/generate-persona`, 콜백 없이 즉시 `personaId`, 구간 10~30초, 곡 하나당 1번 — 409를 한국어 안내로), 곡 생성에 `personaId` + `personaModel: "style_persona"`.
- `lib/actions/personas.ts`(만들기·목록·내 목록에서 지우기 — sunoapi.org에 페르소나 삭제 API가 없어 Suno 쪽은 남음), `generateTracksAction` 옵션 `personaId`(우리 표 id → 본인 행 확인 → **보컬판에만** 적용).
- 화면: 곡 카드(보컬) 「🧑‍🎤 이 목소리 페르소나로 저장」(`components/plannings/PersonaButton.tsx`: 이름·설명·30초 구간 선택, 이미 만든 곡은 「페르소나 저장됨: 이름」), 생성 패널 「🧑‍🎤 내 페르소나 (보컬판)」, 정밀 기획 「Suno로 생성」에도 페르소나 선택(보컬 곡만).
- 검수: tsc·lint·테스트 53·build, 배포 Ready, DB v1.27. **실제 호출(승인 2회)**: 시험 곡 「빗속의 다짐」 #1로 페르소나 생성 성공(행 저장·버튼이 「저장됨」으로 바뀜) → 그 페르소나로 보컬 곡 생성 → 약 2분 뒤 완료 2곡(205초·211초), sunoapi.org `record-info`의 요청 값에 `model V6`·`personaModel style_persona`·저장한 페르소나 ID가 그대로 들어간 것 확인, 화면 서명 주소 재생 확인. 소리(목소리 유사도)는 사람이 들어 판단할 부분이라 주인님 확인 필요.

## 2026-10-21 v1.28 — 정밀 기획에서 보낸 기획도 「음악 생성」 패널로 다시 만들기 (Claude Code 윈도우)
- 결함(v1.19부터): 정밀 기획 「Suno로 생성」이 만든 기획은 제외 스타일이 `""`(제외 없음)인데, 생성 패널의 「기획 완료」 검사가 빈 값을 미완료로 보고 항상 「기획이 아직 완료되지 않았습니다」로 막았다(Suno 호출 전이라 비용 없음). 페르소나 시험 중 발견.
- 수정 `lib/actions/tracks.ts`: 제외 스타일이 `null`(GPT 기획이 아직 안 채움)일 때만 미완료로 본다. 빠른 기획의 실패 판정은 그대로.
- 검수: tsc·lint·build, 배포 Ready, DB v1.28, 크롬 일반 회원 같은 기획에서 패널 생성 성공(위 페르소나 곡).
- 비용(v1.27~v1.28): Vercel 빌드 2회, Suno 페르소나 1회 + 곡 생성 1회(2곡), 보컬 가사·커버(gpt-4o-mini·gemini-3-pro-image 1장, 기존 생성 경로 그대로).
- **다음 순서**: ④ 구간 다시 만들기(`/generate/replace-section`) → Suno 커버·뮤직비디오 → 보컬/반주 추가·매시업. 곡 연장 V6 실패(v1.25)는 여전히 미해결.

## 2026-10-21 v1.29 — Suno V6 2차 ④: 구간 다시 만들기 (Claude Code 윈도우)
- 플랜 [docs/PLAN_20261021_REPLACE_SECTION.md](docs/PLAN_20261021_REPLACE_SECTION.md). sunoapi.org `POST /api/v1/generate/replace-section`(기존 곡 모드: `taskId`+`audioId`, `model` 없음). 구간 10초 이상·원곡 길이 50% 이하(`lib/replaceRange.ts` + 시험 `tests/replaceRange.test.mjs` 2개).
- **DB(승인)** `supabase/migrations/0017_track_replace_section.sql`: `music_tracks.replaced_from_variant_id`(원곡 변주, `on delete set null`)·`replace_start_s`·`replace_end_s`. 크롬 SQL 편집기 적용(실행 뒤 Save로 저장하고 닫음 — `docs/ERROR_LESSONS.md` 2026-10-21).
- `lib/ai/suno.ts` `requestSunoReplaceSection`(가사 줄 끝 정리, 페르소나 지원), `lib/actions/replaceSection.ts`(본인 변주·원곡 작업 ID 확인 → 새 트랙 `generating` → 요청 → 실패 시 트랙 실패 표시), 콜백은 곡 생성과 같은 형식이라 `/api/webhooks/suno` 그대로.
- **커버 재사용**: `lib/trackSync.ts` — `replaced_from_variant_id`가 있으면 원곡 변주 커버를 그대로 쓰고 새 커버(gpt-4o-mini + 이미지)를 만들지 않음(회원 비용 절약). 웹훅·수동 상태 확인 조회에 칸 추가.
- 화면: 곡 카드(보컬·연주곡 모두) 「✂️ 구간 다시 만들기」 컴포넌트 `components/plannings/ReplaceSectionButton.tsx` — 재생기(`id="audio-<변주 id>"`) 현재 위치로 시작·끝, 범위 즉시 검사, 구간 가사·전체 가사(원래 가사로 채워 둠), 페르소나 선택. 결과 제목 「✂️ 구간 수정본(0:10~0:30) · …」.
- 검수: tsc·lint·테스트 55·build, 배포 Ready, DB v1.29. **실제 호출 1회(승인)**: 크롬 시험 계정 「빗속의 다짐」 #1(181초)의 0:10~0:30을 1절 둘째 줄만 바꿔(「하나둘」) 요청 → 약 1분 반 뒤 완료 2곡(둘 다 181초 — 길이 그대로), 커버는 원곡 파일 재사용, sunoapi.org `record-info`에 `infillStartS 10`·`infillEndS 30`·바뀐 가사(구간·전체) 확인, 화면 제목·재생 확인. 실제 소리(이음매 자연스러움)는 주인님 귀로 확인 필요.
- 비용: Vercel 빌드 1회, Suno 구간 다시 만들기 1회(시험 계정 본인 키).
- **다음 순서**: 곡 연장 V6 실패(v1.25) 해결 시험 → Suno 커버·뮤직비디오 → 보컬/반주 추가·매시업.

## 2026-10-21 v1.30 — 기획 목록에서 여러 기획의 곡을 플레이리스트로 (Claude Code 윈도우)
- 플레이리스트 v1.20 보고 추가개선 2. `app/(dashboard)/plannings/page.tsx`가 기획별 완성 곡(곡마다 첫 변주, `music_track_variants!track_id`)을 함께 읽어 새 화면 부품 `components/plannings/PlanningListWithPicker.tsx`에 넘김. 줄 왼쪽 체크(완성 곡 없는 기획은 비활성) → 아래 고정 막대 「기획 N개 · 곡 M개 · 🎞️ 플레이리스트 영상 만들기 →」(새 창, 고른 순서, 최대 20곡 — 넘치면 앞 20곡). 주소 형식은 기획 상세 링크(v1.26)와 같은 `/video?suno=id1,id2…`, 플레이리스트는 미리 선택만.
- 검수: tsc·lint·build, 배포 Ready, DB v1.30. 크롬(관리자 계정, 본인 데이터) 기획 10개 체크 가능, 2개 체크 → 「기획 2개 · 곡 3개」, 링크로 연 플레이리스트에서 「고른 곡 3개를 선택해 두었습니다」·「선택한 곡 추가 (3)」. 비용: Vercel 빌드 1회.
- ⚠️ **다른 세션 확인 필요(2026-10-21 Claude Code 윈도우)**: 커밋 `441212cf`(v1.30 기획 목록)에 다른 세션이 작업 중이던 **곡 연장 수정**(`lib/actions/tracks.ts` 연장 시작 지점 끝 30초 전·1분 미만은 절반, `components/guide/MusicUsageGuide.tsx` 문구)이 공유 스테이징으로 함께 들어갔다. 내용은 그 세션이 쓴 그대로이고 **운영에는 아직 배포되지 않았다**(v1.30 배포는 이 변경 전). 버전 v1.30은 기획 목록 기능이 이미 썼으므로, 연장 수정을 배포할 때는 **v1.31**로 올려 주세요.
  - **정정(2026-10-21 Claude Code 윈도우, 연장 수정 담당 세션)**: 위 기록 직후 연장 수정 세션이 작업 폴더 그대로 배포(`music-q02d9vmb3`, Ready)해서 **운영에는 기획 목록 기능 + 곡 연장 수정이 모두 들어가 있다.** 같은 v1.30 번호로 두 번 배포된 상태(코드·DB 모두 v1.30)이며, 번호만 올리려고 빌드하지 않고 **다음 배포를 v1.31**로 한다.

## 2026-10-21 v1.30 — 곡 연장(V6) 실패 해결: 이어 붙일 지점을 곡 끝 30초 전으로 (Claude Code 윈도우)
- v1.25의 미해결 문제 해결. 원인은 가사가 아니라 `continueAt`(곡 끝 3초 전 = 페이드아웃 구간)이었다.
- 확인 방법(승인 1회): 실패한 요청의 `record-info` `param`을 그대로 가져와 `continueAt`만 178→151로 바꿔 시험 계정 본인 키로 `/generate/extend` 직접 호출 → `SUCCESS`, 2곡 223·234초. (API 직접 호출이라 앱 DB에는 저장되지 않음 — 웹훅이 모르는 작업 번호로 무시.)
- 수정: `lib/actions/tracks.ts` `EXTEND_TAIL_MARGIN_SECONDS` 3→30, 1분 미만 곡은 절반 지점. 가이드(`components/guide/MusicUsageGuide.tsx`) 「원하는 초 지점」(실제로는 고르는 칸 없음) → 「곡 끝 30초 전 지점부터 AI가 만든 새 가사로」.
- 검수: tsc·lint·테스트 55·build, 배포 Ready, DB v1.30, 크롬 가이드 문구·버전 확인. **앱 버튼으로 하는 연장은 다시 시험하지 않음**(승인 1회를 API 직접 시험에 사용) — 다음에 회원·주인님이 「곡 연장하기」를 쓸 때 성공하는지 확인 필요.
- 참고: 연장 결과는 이어 붙인 지점(151초) 앞부분을 다시 쓰므로, 원곡 마지막 30초(아웃트로)는 새 파트로 바뀐다.
- 비용: Suno 연장 1회, Vercel 빌드 1회.

## 2026-10-21 v1.31~v1.32 — Suno V6 3차 ⑦⑧: Suno 커버 이미지 · 뮤직비디오(MP4) (Claude Code 윈도우)
- 플랜 [docs/PLAN_20261021_SUNO_COVER_VIDEO.md](docs/PLAN_20261021_SUNO_COVER_VIDEO.md). sunoapi.org `POST /api/v1/suno/cover/generate`(곡 작업당 1번, 다시 부르면 400+기존 작업 번호 → 그대로 이어 받음)·`POST /api/v1/mp4/generate`(`taskId`+`audioId`, 선택 `author`). 상태 조회 `/suno/cover/record-info`(successFlag 0 대기·1 성공·2 생성 중·3 실패)·`/mp4/record-info`(PENDING·SUCCESS·…FAILED·CALLBACK_EXCEPTION).
- **DB(승인)** `supabase/migrations/0018_track_media.sql`: 새 표 `music_track_media`(kind `suno_cover`|`video`, task_id, status, urls jsonb, updated_at 트리거, 회원별 RLS). 곡 삭제 시 cascade, 30일 정리(`app/api/cron/cleanup`)에 파일 포함. 저장소 파일 한도 200MB 확인. SQL 편집기의 「삭제성 작업 포함」 경고는 `drop trigger if exists`·`revoke` 때문(기존 데이터 영향 없음).
- 코드: `lib/ai/suno.ts`(`requestSunoCover`·`requestSunoVideo`·`checkSunoMediaStatus`), `lib/mediaSync.ts`(우리 저장소 `{user}/{track}/suno-cover-N.png`·`{user}/{variant}/suno-video.mp4` 복사), `app/api/webhooks/suno-media/route.ts`(잠금 `syncLock` 표 추가 → 즉시 200 → waitUntil), `lib/actions/media.ts`(요청·상태 확인·커버 바꾸기), 화면 `components/plannings/SunoMedia.tsx`(곡 단위 `SunoCoverPanel`, 변주 단위 `SunoVideoButton`), 기획 상세 조회에 `music_track_media(*)`·생성 중 자동 새로고침.
- **v1.32 결함 수정**: 「이 커버로 바꾸기」 — `music_track_variants`에 회원 수정 정책이 없어 0건 수정 → 본인 확인 뒤 관리자 클라이언트 + 바뀐 건수 확인(`docs/ERROR_LESSONS.md` 2026-10-21).
- 검수: tsc·lint·테스트 55·build, 배포 Ready(v1.31·v1.32), DB v1.32. **실제 호출(승인 2회)**, 크롬 시험 계정 「빗속의 다짐」 원곡: ① 커버 — 약 2분 뒤 2장 저장, 화면 표시, 두 번째 커버로 바꾸기 → 변주 2개 모두 `suno-cover-1.png`(원래 `cover.jpg`) ② 영상 — 약 11분 뒤 Suno가 `GENERATE_MP4_FAILED`(500 「Internal Error, Please try again later.」)로 실패 알림 → 우리 쪽 정상 수신·실패 저장(크레딧 환불 대상). **영상 성공 경로(파일 복사·재생)는 아직 미검수** — 재시도는 주인님 승인 대기.
- 알려진 한계: 커버를 바꾸면 이전 커버 파일(`cover.jpg`)은 어디서도 가리키지 않게 되어 30일 정리에서 지워지지 않는다(용량 작음). 구간 수정본(v1.29)이 원곡 커버 파일을 같이 쓰므로, 원곡이 먼저 30일 정리되면 수정본 커버가 빈칸이 될 수 있다 → `docs/IMPROVEMENTS.md`.
- 비용: Vercel 빌드 2회, Suno 커버 1회·영상 1회(실패).

## 2026-10-21 v1.33 — 작은 개선 3가지 (Claude Code 윈도우)
- **Suno 실패 문구 한국어화**: `translateSunoErrorMessage`(`lib/ai/suno.ts`)에 「Internal Error」·「extending lyrics are empty / lyrics field」·「credits refunded」 안내 추가(원문은 괄호로 유지). 곡·리믹스 실패(기존)와 커버·영상 실패(`lib/mediaSync.ts` `markMediaFailed`)에 적용. ※ `suno.ts`가 `server-only`를 불러와 단위 시험 파일로는 검사 불가 — 실제 실패 행으로 확인.
- **30일 정리 폴더 삭제**: `app/api/cron/cleanup` — 곡 삭제 때 `{user}/{track id}/`·`{user}/{variant id}/` 폴더 안 파일을 모두 지움(행이 가리키지 않게 된 예전 커버 등). 저장 경로 규칙상 이 두 폴더는 그 곡·변주 전용이다(리믹스는 `remix/`, 올린 원곡은 `remix-sources/`).
- **구간 수정본 커버 복사**: `lib/trackSync.ts` `copyCoverToTrack` — 원곡 커버를 수정본 폴더로 저장소 복사(실패하면 원래 주소). 폴더 삭제로 원곡이 먼저 지워져도 수정본 커버 유지.
- 검수: tsc·lint·테스트 55·build, 배포 Ready, DB v1.33. 정리 작업의 실제 삭제는 첫 실행(2026-10-29 03:00 KST 이후) 때 확인 필요.
- 비용: Vercel 빌드 1회.
- **2026-10-21 영상 재시도 성공(승인 1회)**: 크롬이 관리자 로그인이라, 시험 계정 본인 키로 `/mp4/generate` 직접 1회 + 시험 계정 결과 행(`music_track_media`)을 미리 만들어 실제 웹훅 경로로 확인. 약 5분 뒤 Suno `SUCCESS` → `/api/webhooks/suno-media`가 우리 저장소 `{user}/{variant}/suno-video.mp4`(MP4 8.3MB)로 복사·완료 저장. 서명 주소 200, 공개 주소 400(비공개 유지). **곡 카드 화면 재생은 시험 계정 로그인 때 확인 필요.** (첫 1회는 Suno 서버 오류였음)

## 2026-10-21~22 v1.34~v1.35 — Suno V6 3차 ⑤⑥: 보컬 추가 · 반주 추가 · 매시업 (Claude Code 윈도우)
- 플랜 [docs/PLAN_20261021_ADD_VOCALS_MASHUP.md](docs/PLAN_20261021_ADD_VOCALS_MASHUP.md). sunoapi.org `add-vocals`(`uploadUrl`·`style`·`negativeTags`, 선택 `lyrics`·`vocalGender`·`audioWeight` 등)·`add-instrumental`(`uploadUrl`·`tags`·`negativeTags`)·`mashup`(`uploadUrlList` 2개·`model`, 선택 `style`·`duration` 10~360초). 콜백은 곡 생성과 같은 형식이라 기존 `/api/webhooks/suno`가 task_id로 `music_track_remixes`를 찾아 저장.
- **DB(승인)** `supabase/migrations/0019_remix_modes.sql`: `music_track_remixes.mode`(cover 기본·add_vocals·add_instrumental·mashup)·`second_source_id`(`on delete set null`)·`second_source_audio_url`, `music_remix_sources.kind`에 `mr` 추가. 기존 리믹스 6건 모두 cover.
- 코드: `lib/ai/suno.ts` `requestSunoRemixMode`(세 방식 하나로, 제목 80자·가사 5000자, 가사가 없을 때만 prompt), `lib/actions/remix.ts`(방식·MR 원곡·두 번째 곡, 곡별 원곡 그룹 재사용 `sourceFromVariant`, 같은 곡 매시업 거절, 자동 연장은 cover만), 화면 `components/remix/RemixForm.tsx`(방식 4개 버튼, 매시업 두 번째 곡 선택, 반주 추가는 가사·보컬 칸 숨김), `app/(dashboard)/remix/new/page.tsx`(`fromMrId`·`part`·`mode`), 곡 카드 MR 결과 아래 「🎤 이 반주로 보컬 추가 →」·「🎹 이 보컬로 반주 추가 →」, 결과 카드 제목에 방식 표시.
- **v1.35(검수 중 발견 2건)**: 리믹스 목록·원곡 화면에서 MR에서 가져온 원곡이 「업로드 원곡」으로 보이던 것 → 「🎚️ MR 분리 음원」. 매시업 두 번째 곡 후보에 원곡과 같은 곡의 다른 변주가 남아 고르면 거절되던 것 → 같은 곡 변주 전부 제외.
- 검수: tsc·lint·테스트 55·build, 배포 v1.34 `music-17ojqvwkp`·v1.35 `music-27h01bym4` Ready, DB v1.35. **실제 호출 3회(승인, 크롬 시험 계정 본인 키)**: ① 보컬 추가(「빗속의 다짐」 MR 반주, 여성) 약 1분 뒤 176·176초 ② 반주 추가(같은 MR 보컬) 178·177초 ③ 매시업(빗속의 다짐 두 곡) 177·177초 — 모두 우리 저장소 저장·서명 주소로 재생 정보 확인, `record-info`로 요청 값(`V6`, `uploadUrl`/`uploadUrlList` 서명 주소, `vocalGender f`, `tags`, `duration 177`, 제목 뒤 Vocal/Band/Mashup) 확인. 같은 로그인으로 곡 카드 **Suno 뮤직비디오 재생 확인**(3:03, 412×732, 서명 주소). 소리 품질은 주인님 귀로 확인 필요.
- 비용: Vercel 빌드 2회, Suno 3회 + gpt-4o-mini 3회(스타일 문장, 시험 계정 본인 키).

## 2026-10-22 v1.36 — 매시업 두 번째 곡 묶음 정리 · 가이드에 리믹스 방식 설명 (Claude Code 윈도우)
- 리믹스 목록(`app/(dashboard)/remix/page.tsx`): 매시업을 두 번째 원곡(`second_source_id`) 묶음에도 함께 센다 → 두 번째 곡 묶음이 「리믹스 0개」로 보이던 문제 해결. 원곡 화면(`remix/[sourceId]`)도 `source_id` 또는 `second_source_id`가 그 원곡인 리믹스를 모두 보여 줌(같은 매시업이 두 곡 화면 모두에 나옴).
- 가이드(`components/guide/MusicUsageGuide.tsx` STEP 04): 리믹스 방식 4가지 카드 + 곡 카드 MR 바로가기 설명, 「좌측 3단계」→「좌측 4단계」(사이드바 순서와 맞춤).
- 검수: tsc·lint·테스트 55·build, 배포 `music-osypvg3pk` Ready·운영 주소 연결, DB v1.36. **크롬 화면 확인은 크롬 로그인이 풀려 대기**(주인님 재로그인 후). 비용: Vercel 빌드 1회.
- **2026-10-22 v1.36 화면 확인·곡 연장 앱 버튼 실사용 확인(승인 1회)**: 크롬 시험 계정에서 리믹스 목록의 매시업 두 번째 곡 묶음이 「리믹스 1개」, 그 화면에 「"빗속의 다짐" 매시업」·재생기 2개. 가이드(관리자 계정) STEP 04 문구 확인. **「곡 연장하기」(원곡 #1 181초, 변주 `4fd131ed`)를 앱 버튼으로 1회** → `record-info`의 요청 값 `continueAt 151`(끝 30초 전)·새 가사(Bridge·Final Chorus·Outro)가 `prompt`와 `lyrics`에 함께·`V6` → 약 2분 뒤 Suno `SUCCESS`, 우리 DB 완료, 2곡 222초·219초, 화면 「🔁 연장본」 재생 정보 정상. **v1.25 곡 연장 실패 문제는 앱 경로까지 해결 확인.** 비용: Suno 연장 1회 + gpt-4o-mini 1회(시험 계정 본인 키).

## 2026-10-22 v1.37 — Suno 콜백 신뢰 확인(D-68-01): 콜백 본문 대신 회원 키 재조회 결과로만 저장 (Claude Code 윈도우)
- 문제: sunoapi.org 콜백에는 서명이 없어, 작업 번호만 알면 가짜 음원 주소를 저장시키거나(가짜 성공) 생성 중인 곡을 「실패」로 바꿀 수 있었다(가짜 실패). 웹훅 4개 모두 콜백 본문의 `code`·결과 주소를 그대로 믿었다.
- 수정: 웹훅 4개(`/api/webhooks/suno` 곡·리믹스, `suno-vocal-removal` MR·12트랙, `suno-media` 커버·영상, `suno-wav`)가 콜백을 「끝났다는 신호」로만 받고, **회원 본인 Suno 키로 record-info를 다시 조회한 결과로만** 저장·실패 처리. 조회가 아직 진행 중이면 잠금만 풀고 아무것도 바꾸지 않음(회원 「상태 확인」 버튼이나 다음 콜백이 처리). 공용 도우미 `lib/sunoVerify.ts` `waitForSettled`(4번·5초 간격, WAV는 2번·3초 — WAV 웹훅은 잠금 없이 응답 전에 처리하므로 15초 안). 새 함수 `checkSunoVocalRemovalStatus`(`/vocal-removal/record-info`, 낙타 표기 `backingVocalsUrl` → 콜백과 같은 `backing_vocals_url`로 변환). 쓰이지 않게 된 `extractSunoWavUrl` 삭제. 회원 키가 없으면(지웠으면) 아무것도 바꾸지 않음.
- 검수: tsc·lint·테스트 55·build, 배포 `music-owpcfw9uv` Ready, DB v1.37. **운영 가짜 콜백 시험**: 시험 계정에 화면에 안 보이는 시험 리믹스 행(원곡 없음, 가짜 작업 번호)을 만들어 가짜 성공 콜백(가짜 음원 주소) → 25초 뒤 그대로 「생성 중」·결과 0개·잠금 풀림, 가짜 실패 콜백 → 그대로 「생성 중」. 시험 행은 삭제. 새 MR 조회 함수를 시험 계정 실제 작업으로 확인: 12트랙 12/12, 보컬·반주 2/2 칸 채움, 곡 조회 매시업 2곡. **진짜 콜백으로 저장되는 끝단 흐름은 유료 생성이 필요해 다음 실제 생성 때 확인**(조회 함수는 회원 「상태 확인」 버튼에서 이미 쓰던 것).
- 비용: Vercel 빌드 1회. Suno 생성 호출 없음(상태 조회만).
- **2026-10-22 v1.37 진짜 콜백 끝단 확인(승인 WAV 1회)**: 크롬 시험 계정에서 「WAV 고음질」(빗속의 다짐 #2) 1회 → 새 WAV 웹훅 경로(회원 키 `/wav/record-info` 재조회)로 완료·우리 저장소 저장. WAV 상태 확인 버튼(`syncWavStatusAction`)은 누르지 않았고 화면 자동 새로고침은 화면만 다시 그리므로 웹훅으로 저장된 것. 비용: Suno WAV 1회.

## 2026-10-22 v1.38 — 매시업 후보에 만든 날짜·시각 표시 (Claude Code 윈도우)
- `app/(dashboard)/remix/new/page.tsx`: 「섞을 두 번째 곡」 후보 이름 뒤에 만든 날짜·시각(한국 시간, `10/22 02:29`)을 붙여 같은 제목 곡 구분.
- 검수: tsc·lint·테스트 55·build, 배포 `music-2yzmt4hln` Ready, DB v1.38, 크롬 시험 계정에서 후보 8개 모두 날짜 표시 확인. 비용: Vercel 빌드 1회.
- **리믹스 카드 「가사 영상·플레이리스트」 바로가기는 보류**: 두 프로그램(`lyric-video-studio/src/lib/suno.ts`, `playlist-channel-studio/src/lib/sunoTracks.ts`)이 `music_track_variants`만 읽어, 리믹스 결과(`music_track_remix_variants`)를 넘기면 찾지 못한다. 두 프로그램도 고쳐야 하는 일이라(배포 2회 추가) 별도 플랜으로 진행.

## 2026-10-22 v1.39 — D-68-02: 「Suno 생성 완료」와 「내 보관함 저장 완료」 구분 (Claude Code 윈도우)
- 원인: `persistSunoAssetToStorage`(`lib/trackSync.ts`)는 우리 저장소 복사에 실패하면 **Suno 임시 주소를 그대로 저장**하고 화면은 「완료」로 보였다(임시 주소는 약 14일 뒤 만료). 운영 DB 조회(2026-10-22): 곡 변주 118·리믹스 변주 22·MR 2는 모두 우리 저장소, **WAV 2개 중 1개(다른 회원)가 임시 주소**. 2곡 중 1곡만 도착한 완료 곡은 0/59.
- 수정(DB 변경 없음): 화면 컴포넌트 `components/StorageNotice.tsx`(`isTemporaryUrl` — 우리 저장소 주소는 `/storage/v1/object/`를 포함), 곡 변주·MR·WAV(곡 카드)와 리믹스 결과(리믹스 카드)가 임시 주소면 「⚠️ 임시 보관 …(약 14일 뒤 만료)」 + 「📥 내 보관함에 다시 저장」. 서버 액션 `lib/actions/storageRestore.ts` `restoreToStorageAction(kind, id)`: 회원 본인 행만, 임시 주소인 칸만 다시 받아 저장(실패를 임시 주소로 덮지 않음), 만료면 「다시 만들어 주세요」. 저장 경로는 곡/변주/리믹스 폴더 안이라 30일 정리 대상 그대로.
- 범위 밖(다음): 악기별 12트랙(`stems` jsonb)·Suno 커버·영상(`music_track_media.urls`)은 이번에 표시하지 않음. 저장 실패 자체의 원인(대용량 WAV 복사 시간 등) 조사도 남음.
- 검수: tsc·lint·테스트 55·build, 배포 `music-9j7cnnka1` Ready, DB v1.39. 크롬 시험 계정: WAV 주소를 실제 Suno 임시 주소로 잠시 바꿈 → 안내·버튼 1개 표시 → 누르니 원래 경로로 다시 저장(33.9MB, 주소 원래와 같음), 안내 사라짐. 없는 임시 주소로 바꿈 → 「이미 만료돼 받을 수 없었습니다. 다시 만들어 주세요」, 주소 그대로 → 원래 주소로 되돌림. 다른 회원의 실제 사례는 건드리지 않음(그 회원 화면에 안내·버튼이 보임). 비용: Vercel 빌드 1회.

## 2026-10-22 v1.40 — D-68-03: 고른 곡의 제작 목록 내보내기(CSV·영상 설명용 목차) (Claude Code 윈도우)
- 배경: 상세 리뷰(10-19 작성) 이후 v1.22·v1.26·v1.30에서 곡 번호를 가사 영상·플레이리스트로 바로 넘기게 되어 「다시 입력」 문제는 대부분 해결됨. 남은 「고른 결과를 개인 파일로 내보내기」를 구현.
- `lib/songListExport.ts`(순수 함수 — `formatClock`·`startTimes`·`buildChapters`·`buildCsv`·`suggestedFileName`), 시험 `tests/songListExport.test.mjs` 3개(같은 제목 2곡·길이 모름·따옴표/쉼표·파일명 금지 글자). 기획 목록(`app/(dashboard)/plannings/page.tsx`)이 곡 제목·버전·길이·스타일을 함께 넘기고, 선택 막대(`components/plannings/PlanningListWithPicker.tsx`, `PickerSong`)에 「📋 영상 설명용 목차 복사」(「0:00 제목」, 길이를 모르는 곡 뒤는 시각 없이)·「⬇ 곡 목록 CSV」(BOM, 열: 순서·기획·곡 제목·버전·길이·영상 안 시작·스타일·권장 파일명 `01 - 제목.mp3`). 키·Suno 작업 번호·저장소 주소는 넣지 않음. 내보내기는 고른 곡 전부(플레이리스트 넘기기는 앞 20곡 그대로).
- 검수: tsc·lint·테스트 58·build, 배포 `music-6ienlp6io` Ready, DB v1.40. 크롬 시험 계정 기획 2개 고름 → 「기획 2개 · 곡 5개」, 목차 복사 결과 5줄(0:00·3:27·6:28·9:53·12:54) 확인(복사 함수를 가로채 확인 — 브라우저 클립보드 읽기는 권한 창 때문에 하지 않음). CSV 버튼은 파일 내려받기라 누르지 않음(내용은 단위 시험). 비용: Vercel 빌드 1회.

## 2026-10-22 v1.41 — 저장 실패 원인(프로젝트 업로드 한도 50MB) · 임시 보관 표시를 12트랙·Suno 커버·영상까지 (Claude Code 윈도우)
- **원인 확인**: 운영 Supabase 프로젝트 전체 업로드 한도가 **50MB**(버킷 `music-audio` 한도 200MB보다 먼저 걸림). 시험 계정 폴더에 시험 파일 45MB 성공·60MB/100MB `413 The object exceeded the maximum allowed size`(시험 파일은 바로 삭제). WAV는 약 11.5MB/분이라 **약 4분 20초보다 긴 곡의 WAV는 항상 저장 실패 → Suno 임시 주소로 남음**(운영 사례: 2026-08-15 8분 곡 WAV, 임시 주소 이미 만료 404). MP3·12트랙·영상(약 8MB)은 영향 없음.
- **근본 해결 검토 → 유지 결정(2026-10-22)**: 대시보드 Storage 설정 확인 결과 50MB는 **지출 상한(spend cap) 때문의 최대치**(「Reduced max upload file size limit due to spend cap」, 상한을 끄면 500GB까지). 상한은 공용 프로젝트 전체의 추가 요금 안전장치라 주인님 결정 A로 **한도 50MB·상한 유지**, 설정 변경 없음. 개별 한도가 없는 저장소 16개(대부분 이미지)도 그대로 50MB가 실질 한도.
- 코드: `lib/actions/storageRestore.ts` 실패 이유 구분(만료 404/403/410 · 크기 초과 413 · 그 밖) → 크기 초과면 「50MB를 넘어 저장할 수 없음 — 임시 주소 만료 전(약 14일) 직접 내려받기」. 종류 추가 `stems`(12트랙 jsonb, `stem-<key>.mp3`)·`media`(Suno 커버 `suno-cover-<i>`·영상 `suno-video.mp4`, `lib/mediaSync.ts`와 같은 경로). 화면: 12트랙 묶음(`TrackCard.tsx`), Suno 커버 패널·뮤직비디오(`SunoMedia.tsx`)에 `TemporaryStorageNotice`.
- 검수: tsc·lint·테스트 58·build, 배포 `music-ms761y9qa` Ready, DB v1.41. 크롬 시험 계정: 12트랙 리드 보컬 주소를 실제 Suno 임시 주소로 → 안내·버튼 → 다시 저장(원래 경로 `stem-vocal.mp3`), 영상 주소를 없는 임시 주소로 → 「이미 만료」 안내 → 원래대로 되돌림. 크기 초과 안내는 50MB 넘는 임시 파일이 없어 화면 시험 못 함(413 판별은 위 업로드 시험 오류 값 기준). 비용: Vercel 빌드 1회.

## 2026-10-22 v1.42 — 기획 상세·리믹스 결과에도 곡 목록 내보내기 (Claude Code 윈도우)
- 공용 컴포넌트 `components/SongListExport.tsx`(「📋 영상 설명용 목차 복사」·「⬇ 곡 목록 CSV」, `lib/songListExport.ts` 사용) — 기획 목록 선택 막대(`PlanningListWithPicker.tsx`)도 이 컴포넌트로 교체.
- 기획 상세(`plannings/[id]`): 플레이리스트 링크 아래 「완성 곡 N개 내보내기」(곡마다 첫 변주 — 플레이리스트 링크와 같은 묶음, 개수 제한 없음). 리믹스 원곡 화면(`remix/[sourceId]`): 완성 리믹스마다 카드에 보이는 최신 결과 묶음, 오래된 순, 제목 「원곡 제목 방식 #n」(매시업 두 번째 곡 화면에도 같은 매시업이 나옴).
- 검수: tsc·lint·테스트 58·build, 배포 `music-oz0lwcx28` Ready, DB v1.42. 크롬 시험 계정 목차 복사(복사 함수 가로채기): 기획 상세 4곡(0:00·3:01·6:26·9:27), 매시업 화면 2곡(「빗속의 다짐 매시업 #1·#2」 0:00·2:57), 기획 목록 2개 선택 5곡(v1.40과 같음). CSV 버튼은 파일 내려받기라 누르지 않음. 비용: Vercel 빌드 1회.
- 참고(커밋 섞임): 직전 커밋 `652b186b`(v1.41)에 다른 세션(AI 쇼츠 원스톱 v1.24)의 `docs/HANDOFF.md` 항목 4줄이 함께 들어감 — 내용은 그 세션이 쓴 그대로, 되돌리지 않음.

## 2026-10-22 v1.43 — 기획 상세에서 곡마다 넣을 버전 고르기 (Claude Code 윈도우)
- 새 컴포넌트 `components/plannings/PlanningExportPicker.tsx`: 완성 곡마다 「#1 길이 · #2 길이 · 빼기」(기본 #1, 연장본·구간 수정본 표시), 고른 결과로 플레이리스트 링크(최대 20곡)·「📋 영상 설명용 목차 복사」·「⬇ 곡 목록 CSV」를 함께 만든다. 화면 안에서만 고르고 저장하지 않음. 기획 상세(`plannings/[id]/page.tsx`)의 기존 플레이리스트 링크(v1.26)·내보내기(v1.42)를 이 컴포넌트로 교체. 기획 목록의 여러 기획 고르기(v1.30·v1.40)는 그대로 곡마다 첫 변주.
- 검수: tsc·lint·테스트 58·build, 배포 `music-q6h59rgx0` Ready, DB v1.43. 크롬 시험 계정 「빗속의 다짐」: 4곡 줄(구간 수정본·연장본 표시), 첫 곡 #2·두 번째 곡 빼기 → 「고른 곡 3개」, 목차 0:00·2:57·5:58, 플레이리스트 링크 3곡. 비용: Vercel 빌드 1회.
- ⚠️ **같은 폴더 동시 작업**: 이 작업 중 다른 Claude Code(윈도우) 세션이 `docs/ACTIVE_WORK.md`에 「좁은 칸 버튼 줄바꿈/잘림 수정 B안」으로 `music/`를 등록하고 `components/settings/ApiKeyRow.tsx`(CSS 3줄: `gap-3`·`min-w-0`·`shrink-0 whitespace-nowrap`)를 고쳐 둔 상태였고, **이 미커밋 변경이 v1.43 운영 배포에 함께 들어갔다**(화면 배치만 바뀌는 변경이라 되돌리지 않음). 그 파일은 이 커밋에 넣지 않았다 — 그 세션이 자기 커밋으로 올리면 된다(운영에는 이미 반영됨).

## 2026-10-22 ✅ 배포됨(v1.43에 함께 포함 — 아래 v1.43 항목 참고) — 좁은 칸 버튼 줄바꿈/잘림 수정 (Claude Code 윈도우, 커밋 f0871e568)
- components/settings/ApiKeyRow.tsx: 버튼·짧은 문구에 whitespace-nowrap, 버튼 묶음 shrink-0(필요하면 flex-wrap). 기능·문구 변경 없음. **급하지 않아 배포하지 않음(주인님 B안) — 다음에 이 프로그램을 배포하는 CLI가 함께 내보내고 버전 +0.01, 이 항목을 「배포됨(버전)」으로 바꿀 것.** 근거: 루트 docs/UI_WRAP_AUDIT_20261022.md, 규칙 DESIGN.md 원칙 19.

## 2026-10-23 ✅ 배포됨(v1.44) — 공용 Suno 코드에 콜백 주소 선택값 `callbackOrigin` (Claude Code 윈도우, 커밋 acccf06eb)
- `lib/ai/suno.ts`(공용 모듈 `suno-api-client` 기준) `RequestSunoGenerationInput.callbackOrigin?` 추가 — 비우면 지금처럼 이 앱 주소. 사본을 쓰는 AI 음악 스튜디오 v1.03이 자기 웹훅으로 신호를 받으려고 넣음. **이 앱의 동작은 바뀌지 않아 배포하지 않음** — 다음에 이 프로그램을 배포하는 CLI가 함께 내보내고 버전 +0.01, 이 항목을 「배포됨(버전)」으로 바꿀 것.

## 2026-10-23 ✅ 배포됨(v1.44) — 휴대폰 폭 ☰ 펼침 메뉴 (Claude Code 윈도우)
- `components/layout/Sidebar.tsx`: 767px 이하에서 메뉴가 본문 위에 통째로 쌓이던 것을 머리줄(로고·버전·☰) + 펼침 메뉴로(원칙 19). 데스크톱 그대로. **다음에 이 프로그램을 배포하는 CLI가 함께 내보내고 버전 +0.01, 크롬 390px에서 ☰ 펼침·계정 확인 뒤 이 항목을 「배포됨(버전)」으로 바꿀 것.** 상세: `docs/IMPROVEMENTS.md` 맨 아래.

## 2026-10-23 v1.44 — 미배포 3건 묶음 배포 (Claude Code 윈도우, 주인님 승인 빌드 1회)
- 내보낸 것: ① 공용 Suno 코드 `callbackOrigin` 선택값(`acccf06eb`, 이 앱 동작 변화 없음) ② 곡 30일 정리가 회원별 `usage_logs` `cleanup_expired` 기록(`4cafe5eb3`) ③ 휴대폰 폭 ☰ 펼침 메뉴(`2fcddccb7`).
- 배포 `music-36j3lwxcj` Ready·운영 주소 연결, DB `programs.version` v1.44, 역량 지도 목록·카드 v1.44.
- 검수(크롬 시험 회원 `buylifemall@naver.com`, 같은 주소 390px iframe): 접힌 상태 메뉴 높이 73px·메뉴 본문 숨김 → ☰ 누르면 메뉴·접속 계정 이메일·로그아웃 표시, ✕로 다시 접힘. 화면 버전 v1.44. ①은 Suno 생성(유료)을 하지 않아 실호출 미확인(동작 변화 없는 선택값), ②는 정리 유예가 2026-10-28까지라 **2026-10-29 03:00 KST 첫 실제 삭제 뒤** 관리자 「30일 자동 정리」 표에 `music` 줄이 생기는지 확인.

## 2026-10-23 ✅ 배포됨(v1.45) — 휴대폰 폭 가로 넘침(배경 장식) (Claude Code 윈도우)
- v1.44 검수 중 발견: 390px 폭에서 문서 폭 495px(가로 넘침). 원인은 이번 메뉴가 아니라 `app/(dashboard)/layout.tsx`의 배경 번짐 장식(`w-[400px]`, `left-1/4`)이 화면 밖으로 나간 것(예전부터). 수정: `<main>`에 `overflow-x-clip`(가로만 잘라냄, 기획 목록 아래 고정 막대 `sticky`는 유지). tsc·build 통과. ~~다음 배포 때 함께 내보내고 버전 +0.01, 390px에서 가로 넘침 없음(문서 폭 = 화면 폭) 확인.~~ (✅ 2026-11-20 음악 담당 확인: v1.45 배포 `music-4n6o3dlzo`에 실림 — 아래 「v1.45」 절, 390px 확인 기록 포함)

## 2026-10-23 v1.45 — 휴대폰 폭 가로 넘침 수정 배포 (Claude Code 윈도우, 세션 `claude-win-music-v145`, 주인님 승인 빌드 1회)
- `app/(dashboard)/layout.tsx` `<main>`에 `overflow-x-clip`. 배포 `music-4n6o3dlzo` Ready·운영 주소 연결, DB·프로그램 비교표 v1.45.
- 검수(크롬 시험 회원, 390px iframe): 수정 전 운영에서는 `window.scrollTo(200,0)` 뒤 창이 114px 밀렸고(`body { overflow-x: hidden }`이 있어도), 수정 뒤 `scrollX` 0·문서 폭 382px(화면 387px). 데스크톱 폭에서 기획 목록 아래 고정 막대(`sticky bottom-4`) 정상(창 아래 16px).
- (정정) 휴대폰 폭 선택 막대 「안 붙음」은 스크롤 없이 잰 오판 — 목록까지 스크롤하면 화면 아래에 붙음(정상). 상세·다음 첫 단계: `docs/IMPROVEMENTS.md` 맨 아래.

## 2026-10-24 v1.46 — 곡 변주마다 「⚡ 내 PC로 저장」 (Claude Code 윈도우 · 음악 담당 `claude-win-20261024-music`)
- 로드맵 5단계(`../docs/analysis-pc-renderer-20261024/ROADMAP.md`). 곡 카드(`TrackCard.tsx`) 변주 재생기 아래 「내 PC로 저장(MP3·FLAC)」(`components/plannings/PcSaveButton.tsx`, AI 음악 스튜디오와 같은 동작·주황 색) — 서명 주소 곡을 브라우저가 받아 회원 PC 실행기로 MP3·AAC·FLAC·WAV24 + -14 LUFS 맞춤. 곡 파일을 못 받으면(만료된 Suno 임시 주소 등) 「먼저 저장소에 저장」 안내.
- 공용 기준 코드 사본: `lib/pcRenderer.ts`·`lib/pcAudio.ts`(기준 `ai-mastering-studio`). 직접 고치지 말 것.
- 검수: 시험 58·tsc·build · 배포 `music-8xq1thby3` Ready·DB v1.46 · 크롬 시험 계정 「빗속의 다짐」 단추 2개, 첫 곡(207초) → MP3(ID3, 8.3MB), 음량 -13.3 → -14.0 LUFS·최대 -1.4 dBTP. 커밋 `3e625741c`. 플랜 `../ai-music-studio/docs/PLAN_20261024_PC_SAVE.md`.

## 2026-11-01 v1.48 — AI 기획 모델 추가 (Claude Code 윈도우 · 음악 담당)
- AI 공급사 순서를 OpenAI·Claude·Gemini로 변경, GPT-6.1 Sol·6 Astra·6.1 Terra·6 Luna·Claude Opus 5.5·Fable 5.1 추가, 출력 한도 8192 → 16000. 기본값은 Gemini 3.8 Flash 유지. 곡 기획 실제 호출(시험 계정 본인 키, 7회): 6개 통과 10.7~42.9초. gemini-4-argon은 HTTP 402로 실패해 목록에서 제외(원인 미확인, 앨범 생성 길이는 미시험).
- 검수: 시험 58·tsc·build, 배포 Ready, DB v1.48, 크롬 화면 v1.48. 커밋 `2a6c922e0`·`73704b95e`.

## 2026-11-03 30일 정리 대조 → 정리 코드 수정 — `3f3bac612` (Claude Code 윈도우 · 음악 담당, ~~미배포 대기~~ (✅ 2026-11-13 음악 담당 확인: 이후 배포에 실림, 현재 v1.50)
- 대조(운영 DB 읽기만): 첫 실제 삭제 2026-10-29 03:00 KST, 회원 5명 곡 34개(`usage_logs` `cleanup_expired` 5줄). 그 뒤 30일 넘은 항목이 남음: 곡 2개(9/9·9/16, 50일 넘게 「생성 중」에 멈춘 행)·그 곡의 기획 2개·리믹스 원곡 3개(8/17·9/4, 리믹스 연결 없음).
- 원인 1: 곡·기획·리믹스 조회에 `.neq("status","generating")` — 생성은 몇 분이면 끝나므로 30일 지난 「생성 중」은 멈춘 행인데 영원히 남음 → 조건 삭제.
- 원인 2: 원곡 조회 `music_track_remixes(id)` — v1.37(0019)에서 `second_source_id` 연결이 생겨 PostgREST가 PGRST201(어느 연결인지 모름)로 실패, 오류를 확인하지 않아 4단계가 통째로 건너뛰어짐 → `main:music_track_remixes!source_id(id), second:…!second_source_id(id)`로 나눠 받고 둘 다 비었을 때만 삭제. 네 조회 모두 오류면 멈추게 함.
- 확인: 고친 조회식 4개를 운영 DB에서 읽기로 실행(곡 2·기획 2(곡 삭제 뒤 비게 됨)·리믹스 0·원곡 3), tsc·시험 58 통과. **배포 뒤 다음 03:00 정리에서 곡 2·기획 2·원곡 3이 지워지는지 확인.**
- **같은 날 보강 `f4ac53ba3` — 관리자·시험 계정 제외(주인님 지적)**: 정리 라우트 네 단계 모두 `profiles.retention_exempt` 회원 제외(기준 코드 `naver-blog-agent/src/lib/retentionExempt.ts` 사본 `lib/retentionExempt.ts`, 목록을 못 읽으면 아무것도 안 지움), 시험 3개 추가(총 61). 보관함 기획 pg_cron은 0052에서 이미 반영. 운영 DB 대조: 앞 수정만으로는 지워질 뻔한 리믹스 원곡 3개가 **모두 두 계정 것** → 이제 대상 곡 2·기획 2(다른 회원의 멈춘 행)만. **10-29 첫 삭제 때 두 계정 곡 23개는 이미 지워짐**(예외 승인 11-01 전, 복구 불가). 두 계정 남은 곡은 10-21부터라 **배포 안 하면 11-20부터 지워짐**.
- **v1.49 배포(2026-11-03, 승인 빌드 1회) `0a2ce932f`**: 위 두 수정 + API 키 암호화 문구 `b16550ad4`. 시험 61·tsc, DB v1.49, 크롬 시험 계정 화면 v1.49. **다음 할 일: 2026-11-04 03:00(KST) 정리 뒤 30일 넘은 행 0개(다른 회원 곡 2·기획 2 삭제)·두 계정 자료 유지·`usage_logs` `cleanup_expired` 새 줄 대조.**
- **대조 완료(2026-11-06, 운영 DB 읽기만, ego lite SQL 편집기)**: 제외 계정을 뺀 30일 넘은 곡 0·기획 0·리믹스 0·리믹스 원곡 0 — `usage_logs` `cleanup_expired` 11-04 03:00 `{"tracks": 2}`(멈춘 곡 2개 삭제, 그 기획 2개도 함께 비워 삭제). 관리자·시험 계정은 곡 11개(30일 넘은 것 0)·리믹스 원곡 3개(30일 넘음) 그대로 유지 — 제외 규칙 동작 확인. v1.49 정리 수정은 이것으로 검수 끝.
- **v1.50 배포(2026-11-12, 승인 빌드 1회 `music-h16rgt8o9`)**: 리믹스 결과 카드 「🎬 가사 영상 만들기 →」(`?remix=<variant.id>`, Admin PC 커밋 `6d5f6d711`) + 저장공간 위젯 한 줄(`5e9fea2d2`). 로컬 tsc·`npm run build` 통과, DB v1.50, ego lite 시험 계정으로 화면 v1.50·💾 위젯·리믹스 카드 링크 2개·가사 영상 쪽 곡 받기 확인. 0번 규칙 고지 점검: 고칠 곳 0.

## 2026-11-13 v1.51 — 가사 생성·수정·저장 뒤 곡 생성 (Claude Code 윈도우 · 음악 담당)
- 기획 상세 「📝 가사 만들기 · 수정」(`components/plannings/PlanningLyricsCard.tsx`, `lib/actions/planningLyrics.ts`): AI 가사 생성(본인 OpenAI 키, gpt-4o-mini, 기존 작사 프롬프트) → 수정 → 저장. **DB** `music_plannings.lyrics`(`supabase/migrations/20261113_v1_51_planning_lyrics.sql`, 운영 적용). 저장 가사가 있으면 생성 콘솔 「위에서 저장한 가사로 보컬 버전 만들기」(기본 켬, `useSavedLyrics`) → `generateTracksAction`이 보컬판에 그대로 사용(대량생성은 가사 같고 스타일만 다름). 비우면 예전처럼 자동 작사.
- 정밀 기획 빌더: 가사 칸 바로 아래 「이 곡 가사 생성」(`Workspace.tsx` `builderLyrics` — 제목·Style 그대로, 곡 설명이 비면 곡 제목·요약으로).
- 검수: 시험 61·tsc·lint·build, 배포 `music-qs47n803e` Ready, DB v1.51, ego lite 시험 계정으로 가사 생성 1회·수정·저장·새로고침 유지·콘솔 체크·스튜디오 버튼 확인. Suno 실제 생성은 하지 않음.
- ~~미배포 대기~~ **`d29041221`** (✅ 2026-11-20 음악 담당 확인: v1.52와 함께 나감 — `docs/PENDING_DEPLOYS.md` 148줄 「v1.52 … DB v1.52 … `d29041221` — v1.52 세부 기획(`3a98fc4c6`)과 함께」·`docs/HANDOFF.md` 876·877줄. 배포 ID 기록 없음): AI 가사의 `**`·줄 끝 공백 정리(`lib/lyricsClean.ts`, 시험 2개 — 자동 작사·연장 가사 포함, 예전부터 섞여 Suno로 가던 것), 스튜디오 버튼이 구간 표시만 있을 때 「이 곡 가사 생성」(`hasSungLyrics`). 다음 배포 때 v1.52로.

## 2026-11-13 v1.52 — 세부 기획: 가사까지 기획 → 수정·확정 → 노래 생성 (Claude Code 윈도우 · 음악 담당)
- 새 기획(`components/plannings/PlanningForm.tsx`): 장르·무드·악기·보컬톤·템포 칩, 후렴 구절·녹일 단어·쓰지 말 단어, 곡 길이(2·3·4분대). **DB** `music_plannings.plan_options` jsonb(`supabase/migrations/20261113_v1_52_planning_options.sql`, 운영 적용). 정리·비교·가사 지시문 `lib/planOptions.ts`(시험 `tests/planOptions.test.mjs`).
- `planMusicAction`: 스타일(온도 0.7, 칩 반영)·제목(후렴·단어 힌트) → **가사까지** 생성해 `lyrics`에 저장(실패해도 기획 저장, 상세에 안내). `generateLyrics`가 회원 원문(`songDescription`)·세부 지시(`directives`)를 받음, 온도 0.8. 작사 프롬프트의 `**[Verse]**` 출력 지시 제거.
- 상세: 가사 카드 「✅ 가사 확정」, 생성 콘솔 칩을 기획 칩으로 미리 채움(`initialOptions`), 서버는 칩이 기획과 같으면(`sameTags`) 기획 스타일을 그대로 사용. 자동 작사·상세 재생성도 원문·세부 지시 사용.
- 함께 나감: v1.51 뒤 미배포 `d29041221`. 검수: 시험 65·tsc·lint·build, 배포·DB v1.52, ego lite 시험 계정 기획 1회(14초)·수정·확정·칩 미리 채움 확인. 남은 것: AI 초안도 곧바로 「확정된 가사」로 보임(별도 확정 상태 없음).

## 2026-11-13 v1.53 — 정밀 기획 스튜디오 AI 버튼 404 수정 (Claude Code 윈도우 · 음악 담당)
- `components/studio/Workspace.tsx`가 `/api/generate`·`/api/search`를 불러 404(10-23 대량 복구 커밋 `237741cc3` 줄 — 그때부터 곡·앨범·제안·가사 생성과 탐색이 실패) → `/api/studio/generate`·`/api/studio/search`. 안내·진행 표시를 화면 위에 붙임(`studio.css` sticky), JSON이 아닌 응답은 한국어 안내.
- 검수: 시험 65·tsc·lint·build, 배포 `music-97h7ogmyg`·DB v1.53, ego lite 시험 계정 빌더 가사 생성 1회 성공. 탐색은 화면 확인 안 함.
- (같은 날 추가 확인) 탐색 화면: 웹 검색 끈 AI 검색 1회 → 진행 표시가 화면 위에 보이고 음악 방향 제안 6개 표시(시험 계정 본인 Gemini 키). 웹 검색 켠 검색·대표곡 참고는 미확인.

## 2026-11-13 v1.54 — 빌더를 「쉽게/디테일하게」 두 색 박스로 구분 (Claude Code 윈도우 · 음악 담당)
- 주인님 「두 영역을 다른 색 박스로 구분」「위는 쉽게, 아래는 디테일하게」. 곡 편집기(빌더)는 주황 「⚡ 쉽게 만들기」, AI 기획·작사 카드는 보라 「🎯 디테일하게 만들기」(`studio.css` `.maker-box`·`.maker-quick`·`.maker-detail`·`.maker-label`).
- 「생성된 가사는 어디에?」 → 디테일 결과는 위 곡 칸(제목·Style·가사)에 채워짐. 생성 뒤 안내 + 위 박스로 자동 스크롤 추가. 커밋 ba1944190, 배포 `music-7ti2ljjxs`·DB v1.54(승인 빌드 1회), ego lite 두 박스 색·제목 확인(AI 호출 없음).
- v1.55(같은 날): 보라 박스 「선택한 항목 생성」 아래에 「✨ 생성 결과」 미리보기(제목·Style·가사, 「↑ 위 곡 칸에서 수정하기」·「미리보기 닫기」, `detailResult`). 미리보기가 생겨 자동 스크롤은 뺌. 커밋 c806c85b1, 배포 `music-d8bi7dwbs`·DB v1.55. 미리보기 실제 표시는 AI 호출이 필요해 미확인.

## 2026-11-13 v1.56 — Suno 공식 장르 225개 전부 (Claude Code 윈도우 · 음악 담당)
- 주인님 「왜 음악 장르가 이것밖에 없어」「suno 확인해서 사용 가능한 장르 전부」「api 문서 참고」. sunoapi.org 문서(generate-music)에는 장르 목록이 없고 style 자유 입력(V6 1000자) → Suno 공식 Music Library › Genres 225개를 기준(`lib/sunoGenres.ts`: 영어 이름·한글·대분류 13·BPM·분위기·악기, 시험 `tests/sunoGenres.test.mjs`, 공식 목록과 225/225 대조).
- 스튜디오: 「음악 분류」·「유형」에 「Suno 공식 장르」, 프리셋 225개(`catalog.ts` type `suno`, 대분류=스타일 그룹), 「장르」 입력 추천 228개. 시험 기대값 661→886.
- 빠른 기획·생성 콘솔·곡 카드: 장르 칩 → `components/plannings/GenrePicker.tsx`(검색·⭐자주 쓰는·대분류 탭), 목록 230개(기존 20개 값 유지 + 공식 225, 겹침 15 합침). 커밋 9076a9317, 배포 `music-91uepa8po`·DB v1.56(승인 빌드 1회), ego lite 화면 확인. AI·Suno 호출 없음.

## 2026-11-14 v1.57 — 기존 프리셋 461개에 Suno 공식 장르 연결 (Claude Code 윈도우 · 음악 담당)
- 주인님 「권장안으로 진행해」(플랜 [docs/PLAN_20261114_PRESET_GENRE_LINK.md](docs/PLAN_20261114_PRESET_GENRE_LINK.md)). 예전에는 그룹 이름을 정규식 묶음(PALETTES)에 맞춰 Style을 골라 461개가 **22가지 조합**뿐이었고 113개가 기본값 pop으로 떨어졌다.
- `lib/studio/presetGenreLink.ts`: 프리셋 이름 먼저, 없으면 그룹 이름에서 글자상 가장 앞에 나오는 장르(같은 위치면 긴 이름)를 고름. 공식 이름 + 한국어·세부 장르 별칭(트로트→엔카+태그 trot, 소리는 아코디언·브라스 유지 등), 약한 별칭(가요·OST)은 배지만. 사람 검토로 고정한 `OVERRIDES`(Daft Punk·Prince·크라잉넛·서태지·지브리 등 10개). 검토표 `docs/REVIEW_20261114_PRESET_GENRE_LINK.md`(다시 만들기: `node --import tsx scripts/preset-genre-link-report.mjs --md <파일>`).
- `lib/studio/catalog.ts`: 확실한 연결은 장르 칸 「태그, 공식 이름」 + 그 장르 분위기·악기(원본 BPM 우선), 약한 연결·연결 없음은 예전 팔레트. `LibraryPreset.sunoGenre` 추가. 결과: 확실 447 · 약함 4 · 없음 10(연대별 템플릿), Style 조합 **161가지**, 기본값 pop **10개**. 프리셋 id·이름·그룹·시대 변화 0.
- 화면 `components/studio/LibraryGallery.tsx`: 카드에 「🔗 Suno 공식 장르: 한글 · 영어」(약한 연결은 점선 「(참고)」), 누르면 「Suno 공식 장르」 분류 + 그 장르 카드로. 라이브러리 안내 한 줄.
- 검수: 시험 71(새 `tests/presetGenreLink.test.mjs` 5개)·tsc·lint·build, 배포 `music-h7adu4ta4` Ready·DB v1.57, ego lite 시험 계정: 화면 v1.57, 한국 가요 카드 배지·Style, 트로트 배지 → 엔카 카드 1개로 이동. Suno 실제 생성 시험은 하지 않음(바뀐 Style 소리는 다음 실제 생성 때 확인). 비용: Vercel 빌드 1회.
- 커밋 `fd5a19180`. 별칭을 고칠 때는 검토표를 다시 만들어 틀린 연결이 없는지 보고 시험의 고정 사례를 함께 늘린다.

## 2026-11-16 v1.58 — 미배포 메뉴 수정 배포 (Claud(Music) `claude-win-20261024-music`, 주인님 「미배포 묶음 배포 진행해」 승인 빌드 5회 중 1회)
- 내보낸 것: 왼쪽 메뉴 두 개 동시 선택 수정 `db08afdd6`(`/plannings/new`에서 「빠른 음악 기획」 하나만). 시험 71·tsc 통과, 배포 `music-b8m2pihnu` Ready·DB v1.58. ego lite: 화면 v1.58·💾 위젯, 새 기획 화면 켜진 메뉴 1개(빠른 음악 기획)·목록 화면 1개(음악 생성) 확인.

## 2026-11-20 v1.59 — 리믹스 카드 「플레이리스트 영상 만들기 →」 (Claud(Music) `claude-win-20261024-music`, 주인님 「배포해」 승인 빌드 1회)
- `lib/remixShortcuts.ts` `playlistRemixUrl(status, variantId)`: 완료된 리믹스 + 올바른 변주 번호(소문자로 맞춤)일 때만 `https://playlist-channel-studio.buylife.xyz/video?remix=<번호>`(공식 app_url playlist-maker와 같은 프로젝트 별칭, 기획 화면 기존 링크와 같은 주소). `RemixCard.tsx` 가사 영상 링크 옆. 시험 `tests/remixShortcuts.test.mjs`(6), Mac 독립 검수 수락. 커밋 `fa1909039`·`56211df73`·버전 `af14ca3e0`.
- 배포 `music-1l6k8gsjh` Ready, DB v1.59. 운영 ego(시험 계정): 화면 v1.59, 보컬 추가 리믹스 화면 변주 2개마다 「🎬 가사 영상」+「🎞️ 플레이리스트 영상 만들기 →」(새 창, `?remix=<소문자 변주 id>`), 플레이리스트 링크 실제 클릭 → 새 탭 playlist v1.43 「보낸 곡 1개 중 1개를 찾아 미리 선택」·선택 1. 유료 0. 생성 중·실패 리믹스 링크 숨김은 운영 해당 행 0이라 모의 시험만. 받는 쪽 플레이리스트 v1.43(2026-11-19).

## 2026-11-21 v1.60 — 리믹스 저장 호환 릴리스 (Claud(Music) `claude-win-20261024-music`, 주인님 「진행해」 승인 빌드 1회)
- 공용 `lib/syncLock.ts` 잡기 조건(`syncLockClaimFilter`): 리믹스 새 저장 흐름 표시 `__rsync__:`·`__rins__:`는 만료돼도 잡지 않음 — 나머지는 옛 조건과 같아 곡·MR·미디어 표 동작 변화 없음. 공식 PostgREST v14.5(=Lab 버전) 로컬 Docker로 옛 조건과 나란히 11경우 실측 14/14(`tests/integration/syncLockClaim.integration.mjs`).
- `lib/remixSync.ts` 자동 연장 갱신에 `extend_hop_count`·`status`·(알면)`task_id` 조건(멱등), 웹훅 리믹스 조회에 `task_id` 추가. 서버 시험 `tests/server/remixSyncExtendIdempotent.test.mjs`.
- 배포 `music-qo2c0b78r` Ready·운영 주소 연결, DB v1.60. 운영 웹훅에 없는 작업 번호로 시험 요청 → 200 「unknown task_id」 무시 확인. 화면 변화 없음(브라우저 확인 생략). 커밋 `12167a302`(변경)·`86dcf1fd9`(버전).
- 다음: 진행 중 요청 소진 뒤 4단계 DB 칸 3개(설계 `docs/PLAN_20261120_REMIX_LYRICS_PERSISTENCE.md` 「최종 통합 체크리스트」).
- 2026-11-21 4단계 DB 칸: 운영 `music_track_remix_variants`에 `suno_task_id`·`lyrics`·`lyrics_status`(기본 unknown, 5값 체크) 추가 — `supabase/migrations/20261120_remix_variant_lyrics.sql`, 기존 6행 unknown·정책 그대로·웹훅 200 확인. 코드는 아직 이 칸을 쓰지 않음(6단계 본 연결에서).

## 2026-11-22 v1.61 — 리믹스 저장 본 연결 + 30일 정리 폴더 (Claud(Music), 주인님 「배포해」 빌드 1회)
- 웹훅·수동 「상태 새로고침」이 잡기 잠금·CAS 핵심(`lib/remixEntry.ts`·`lib/remixCallbackWiring.ts`)으로 저장 — 겹쳐도 한 번만 저장·연장. 카드 「저장 확인 필요」 표시(`remixDisplayState`). 30일 정리가 `{user}/remix/{remix}/` 폴더도 지움(`lib/remixCleanup.ts`).
- 배포 `music-7ondmmite` Ready·운영 주소 연결, DB v1.61. 운영 확인: 웹훅 완료 콜백(없는 작업 번호) 200 1.4초·중간 콜백 200·리믹스 화면 로그인 이동 307·정리 작업 비밀값 없이 401. ego로 로그인 상태 리믹스 화면 열림·v1.61 표시·내부 표시 노출 없음(관리자 계정은 리믹스 0건이라 카드 없음, 시험 계정 3건 화면은 미확인). 커밋 `c3349327b`·`047aad92b`·`2681d9d1a`.
- 다음: 7단계 가사 영상 릴리스(빌드 1회 승인), 8단계 실제 리믹스 실측(Suno 유료 승인).

## 2026-11-23 v1.62 — 리믹스 자동 연장 지점·실패 처리 + 실제 생성 실측 (Claud(Music), 주인님 「둘다 진행해」 빌드 1회)
- `lib/remixSaveFlow.ts` 연장 지점 30초 전(60초 이하 절반) · hop 1 이상 실패는 `completeFromLock`으로 완료+안내. 커밋 `94f40bd11`, 배포 `music-c7gm1wkql`, DB v1.62, 시험 430+23.
- 실측 매시업 1회(시험 계정, 12.5크레딧+OpenAI 1회): 웹훅 저장·가사 영상 연결 정상. **✅ v1.63에서 해결(아래): 가사를 비운 리믹스는 영어 지시문이 그대로 가사가 된다**(커버·매시업·보컬 추가·자동 연장, 문서상 `prompt`=가사). 플랜 v1.63: `docs/PLAN_20261120_REMIX_LYRICS_PERSISTENCE.md` 끝.

## 2026-11-23 v1.63 — 리믹스에 지시문을 가사로 보내지 않음 (Claud(Music), 주인님 「둘다 진행해」 빌드 1회)
- **규칙: Suno의 `prompt`·`lyrics`에는 부를 글만, 지시는 `style`에.** 판단은 `lib/remixLyricsSource.ts` 한 곳(회원 입력 → 같은 언어 원곡 가사 → 회원 OpenAI 새 작사). 자동 연장은 새 구간 가사를 만들고 못 만들면 요청 없이 완료.
- 커밋 `a77b9f73b`, 배포 `music-9xr1fx4nf`, DB v1.63, 시험 439+24. 재실측: 매시업 가사 709자 = 원곡, 시간 가사 45줄 전부 한국어.
- 미확인: 커버·보컬 추가·새 작사·자동 연장 실호출, 귀로 듣기.

## 2026-11-23 v1.64 — Next.js 15.5.29·React 19 보안 업그레이드 (Claud(Music), 주인님 「업그레이드 진행해」 빌드 1회)
- 왜: 14.2.35에 남은 Server Action CPU 소모 권고(높음, 우회책 없음). 플랜 `docs/PLAN_20261123_NEXT15_UPGRADE.md`.
- 바꾼 것: `next`·`eslint-config-next` 15.5.29, `react`·`react-dom`·타입 19. `plannings/[id]`·`remix/new`·`remix/[sourceId]` 페이지의 `params`·`searchParams`를 Promise로. 미배포였던 `88711f7f9`(원곡 묶음 리믹스 목표 길이)도 함께 나감.
- 커밋 `281f48a4c`, 배포 `music-kixfw5if3` Ready, DB `music-automation` v1.64. 시험 444+24·tsc·eslint 종료 0·build.
- 운영 확인: 비로그인 6개 화면 → 로그인 이동, 정리 작업·스튜디오 생성 401, 웹훅 4종 빈 본문 200 무시. ego(시험 계정) 기획 목록·상세(음원 2)·스튜디오·리믹스 목록·원곡 묶음(음원 4)·매시업 새로 만들기·설정·도움말 v1.64 오류 0.
- 한계: 유료 생성은 안 함 — 웹훅 뒤 저장(`waitUntil`)은 다음 실제 생성 때 확인. **내 PC `.env.local`에는 Supabase 값이 없어(9월부터 Vercel 연결 토큰 한 줄) 로컬 운영 모드에서 DB 화면은 500** — 업그레이드와 무관, 운영에서 확인함.

## 2026-11-24 v1.65 — gpt-4o-mini 종료 대비 gpt-6-luna 교체 + 리믹스 동기화 정리 (Claud(Music), 주인님 「진행해」 빌드 1회)
- 플랜·결과: [docs/PLAN_20261124_GPT4O_RETIREMENT.md](docs/PLAN_20261124_GPT4O_RETIREMENT.md) 7절. 기본 OpenAI 글 모델 `DEFAULT_OPENAI_TEXT_MODEL = "gpt-6-luna"`(`lib/ai/openai.ts`), GPT-5·6·o 계열 매개변수 규칙 `lib/ai/openaiParams.ts`(temperature 빼고 `max_completion_tokens` 최소 4000). 스튜디오 `gpt-4.1` 계열 선택지 제거, 저장값은 `LEGACY_MODEL`로 새 모델(`lib/studio/config.ts`·`validation.ts`).
- 함께 나감: `lib/remixSync.ts` 죽은 코드 정리 `46e211648`(동작 변화 없음).
- 검수: 시험 447·tsc·eslint·build, 실제 호출 3회 통과(스타일 4.4초·가사 9.7초 등), 배포 `music-4lo8qtc7t` Ready·DB v1.65, 운영 robots/ai.txt 200·웹훅 200·정리 401·화면 로그인 이동. 브라우저 화면 확인은 안 함. 커밋 `6cbab7a4f`·`1645d287f`.
- **주의(다음 CLI)**: OpenAI 새 모델로 바꿀 때 `temperature`·`max_tokens`를 직접 보내지 말고 `openAiGenerationParams`를 거친다.

## 2026-11-28 v1.66 — 리믹스 업로드 413 수정(서명 주소 직접 업로드) 배포 (Claude-music, 주인님 「리믹스 v1.66도 배포해」 빌드 1회, Master 순번 msg_16084318fbc4)
- 내용: 원곡을 서버 함수를 거치지 않고 서명 주소로 저장소에 바로 올려 큰 파일 413을 막음(최대 50MB). 유료 Suno 요청은 이동 잠금으로 한 번만, 마감 재확인, 결과 모르면 「확인 필요」, 남은 업로드 파일 정리(5단계). 커밋 `da0c1e0ab`·`7b4f62c0b`, 버전 `9863f1f7b`.
- 배포 방식(Master 지시): 공유 폴더를 직접 올리지 않고 임시 폴더에 v1.65 `1645d287f` music 트리 + 실행 경로 9개·`version.ts`만 HEAD 판으로 고정(해시 10개 대조). `UsageGuide`·별도 문서·유료 시험 기록은 빠짐 → 다음 배포 때 함께.
- 검수: 임시 트리 시험 466+22·tsc 0, 대기열 0 확인, `--skip-domain` 운영 후보 `music-b5upg8xkc`(`dpl_CXSzt86nhLej4Y1R1NvUedev9DCg`) Ready → `vercel promote`(빌드 없음), DB v1.66. 공식 주소 /login·robots·ai.txt 200, 위젯 있음, ego 시험 계정 /remix/new v1.66·「최대 50MB」 표시. **실제 회원 업로드·Suno 실호출은 안 함**(별도 유료 승인).
- 되돌리기: `vercel promote music-4lo8qtc7t-buylife.vercel.app --scope buylife` + DB v1.65.
- **운영 실시험(2026-11-28, 주인님 「진행해」, 유료 1회)**: 시험 계정 ego lite로 합성음 3.45MB 커버·새 작사 제출 → 413 없이 원곡 행·claimed 파일, 73초 뒤 변주 2개(180초)·새 한국어 가사 731자. 응답 유실 흉내 뒤 같은 파일 재제출 → 3초 「이미 접수된 제출」, 행·과금 늘지 않음. 창 닫기(고아 파일)는 Master 지시로 함수 시험 대체. 증거 `docs/evidence/remix-upload-live-20261128.json`. 비용: Suno 1회(약 12크레딧)+OpenAI 1회.

## 2026-11-29 미배포 대기 — 하단 미니 플레이어 (Claude-music, 주인님 「다음 음악 작업 진행해」)
- 곡 카드 변주마다 「🎧 이어 듣기」 → 화면 아래 미니 플레이어(`components/player/PlayerProvider.tsx`·`MiniPlayer.tsx`, 순서 규칙 `lib/playerOrder.ts`). AI 음악 스튜디오 v1.12 사본, 음악 쪽 변경: 메뉴 폭 `md:left-72`·주황 강조·「변주곡 #N」 표시·본문 아래 여백·화면 기본 재생기와 서로 멈춤·`register` 고정 함수.
- 대시보드 레이아웃(`app/(dashboard)/layout.tsx`)을 공급자로 감싸 메뉴를 옮겨도 계속 재생. 미니 플레이어가 그 곡을 재생 중이면 곡 카드 파형(`components/WaveformAudio.tsx` `track` 속성)도 진행·막대 이동이 미니 플레이어를 따름. 공급자가 없으면 예전 그대로(기본 재생기 `id="audio-<변주>"` 유지 — 구간 다시 만들기).
- 검수: `npm test` 484+22 통과(새 시험 `tests/playerOrder.test.mjs` 11개: 원본 7 + 연결 4), tsc 0, eslint 0, `npm run build` 0. **화면 확인 안 함**(내 PC `.env.local`에 Supabase 값 없음) — 배포 뒤 ego 시험 계정으로: 이어 듣기 → 다음 곡 자동 → 다른 메뉴 이동 중 계속 → 기본 재생기와 겹치지 않음 → 390px.
- 리믹스 카드는 손대지 않음(배지 후보 기준 파일). 비용 없음. 다음 music 배포 때 함께, 버전 +0.01. [플랜](docs/PLAN_20261129_MINI_PLAYER.md).

## 2026-11-29 v1.67 — 리믹스 Suno 엔진 선택 + 곡 카드 파형 재생 바 (Claude-music, 주인님 「진행해」 빌드 1회 · 「정식 주소로 옮기고 화면 확인까지 진행해」, Master 순번 task_63e889d25778)
- 내용: 새 리믹스 Suno 엔진 선택(V6·V6 Wild·V6 Mini, 매시업은 V6 고정 — `lib/remixModel.ts`) `e4750d624` · 곡 카드 변주 파형 재생 바(`components/WaveformAudio.tsx`, 계산은 `ai-music-studio/lib/peaks.ts` 사본 `lib/peaks.ts`) `24f66f112` · 버전 `b92998416`. 플랜 `docs/PLAN_20261129_REMIX_MODEL_SELECT.md`·`docs/PLAN_20261129_WAVEFORM_PLAYER.md`.
- 배포 방식: `git -c core.autocrlf=false archive b92998416 music` 격리 사본 `D:/PDS/_tmp/music-v167b`(blob 317/317 바이트 동일, `.vercel/project.json`만 추가) → `vercel deploy --prod --skip-domain` 1회 → `dpl_APZxpoyfFJiu1FM4MigBm9HDpiiN`(`music-469t7qk3l`) Ready → `vercel promote`(빌드 없음), DB `programs.version` v1.67. ※ 이 PC는 `core.autocrlf=true`라 그냥 `git archive`는 CRLF로 꺼냄(내용 같음) — 바이트 동일이 필요하면 `-c core.autocrlf=false`.
- 운영 확인(ego lite 시험 계정): /login·robots·ai.txt 200, 위젯 있음. 「새 리믹스」 v1.67·엔진 칸(V6·Wild·Mini, 기본 V6), 매시업 누르면 칸 사라지고 「매시업은 Suno V6 엔진으로 만듭니다」, 보컬 추가로 돌아오면 칸 다시 표시. 곡 기획 화면: 변주 2개에 장식 막대 64개 → 막대 가운데 클릭 → 84초/162초로 이동·재생 → 실제 파형(높이 38가지)·재생분 주황, `audio-<변주 id>`로 같은 위치 읽힘(구간 다시 만들기 유지), 4분의 1 지점 클릭 41초. 390px 폭 문서 폭 390(가로 넘침 없음). 화면 캡처는 ego 캡처가 계속 시간 초과돼 남기지 못함(요소 값으로 판정).
- 미확인: Wild·Mini 리믹스 실제 Suno 호출(유료), 리믹스 카드 파형(배지 후보 검수 뒤).
- 되돌리기: `vercel promote music-b5upg8xkc-buylife.vercel.app --scope buylife` + DB v1.66.

## 2026-11-29 미배포 대기 추가 — 미니 플레이어 결함 수정·보관 배지·리믹스 카드 파형·안내서 (Claude-music, Master 순서 배정)
- **BUG-MP-01 수정 `9c28315fc`**(Mac 18/18): 같은 곡을 하단 플레이어 ↔ 카드 재생기로 넘길 때 파형 진행·막대 이동이 실제로 재생한 쪽을 따름(`components/WaveformAudio.tsx` `#wave-owner` 구간, 시험 `tests/waveformHandoff.test.mjs`). 근거 `.ai/results/MUSIC-MINI-PLAYER-WAVEFORM-HANDOFF-CORRECTION-CC-MUSIC-01/`.
- **보관 예외 배지 `0da71889d`**(Mac 18/18): 30일 삭제 열외 회원(`profiles.retention_exempt === true`)에게만 리믹스 카드 「🗓️ 자동 삭제 D-n」을 숨김(원곡 화면이 본인 값을 읽어 `RemixCard`에 `retentionExempt`로 넘김). 운영 DB 권한·회원 화면 미검수. **v1.68에 넣을지는 Master 결정.**
- **리믹스 카드 파형·이어 듣기 `311572f57`**(Mac 63/63): 변주 재생기 한 곳을 곡 카드와 같은 `WaveformAudio`로 — 보이는 최근 묶음·음원 있는 변주만 미니 플레이어에 등록, 부제 「방식 #n」. 남은 경계(1시간 서명 주소 만료·순서) 대조 `.ai/results/MUSIC-REMIXCARD-WAVEFORM-BOUNDARY-CC-MUSIC-01/`.
- **사용 안내서 `bd3934a1e`·`ff3c9e5e8`**: v1.36 뒤 기능 11가지, 「결과 다양성」 = 기획에 충실할지/과감하게 바꿀지.
- 검수(공용 반영 뒤): `npm test` 493+22, tsc·eslint 0. **실제 화면·소리·390px 미검수** — 배포 뒤 시험 계정으로 이어 듣기 → 다음 곡 자동(곡·리믹스 화면) → 메뉴 이동 중 재생 → 카드로 넘긴 뒤 파형 → `/guide` → 390px.
- ~~**격리 후보(미반영)**~~ **✅ 반영·배포됨(Master `32ca77719`, 11-30 — 2026-12-09 대조)**: 하단 플레이어 재생 실패 처리 `.ai/results/MUSIC-PLAYER-PLAYFAIL-CANDIDATE-CC-MUSIC-01/`(패치 `a9542b20…`) — 재개 거절 미처리·`error`에도 재생 중 표시·앞 곡 늦은 거절이 새 곡 표시를 끄는 3건을 가짜 Audio로 재현·교정. Master 검토·Mac 검수 대기.
- 배포: v1.68(빌드 1회) — 주인님 승인 + Master 순번. 버전은 그때 한 번만 올림.
