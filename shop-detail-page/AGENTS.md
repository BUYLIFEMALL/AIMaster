# 🤖 AI Agent 협업 가이드라인 (AGENTS.md)

이 문서는 **AI 상세페이지 이미지 자동생성기(shop-detail-page)** 프로젝트에서 AI Agent(Claude Code 등)가
협업할 때 준수해야 할 필수 가이드라인 및 규칙입니다.

---

## 🛡️ 에이전트 실행 및 안전 수칙 (Mandatory Rules)

### 1. 자율 진행 허용 작업
다음 작업은 사용자 사전 승인 없이 자율적으로 수행합니다:
- 파일 생성 및 코드 수정
- 패키지 설치 (`npm` 등)
- 로컬 테스트 및 빌드 실행
- 스키마 추가/마이그레이션 (기존 threads/insta_auto_poster/auto-detail-page와 동일하게 자율 진행 가능)

### 2. 사전 승인 필수 작업 (🚨 승인 없이 금지)
> **2026-10-16 주인님 지시로 정리**: Git 커밋·푸시와 프로덕션 배포는 **사전 승인 없이** 메인 지침(`CLAUDE.md` 원칙 12 「작업 완료 절차」: 검수 → 커밋 → 푸시 → 배포 → 배포 후 확인 → 결과·라이브 링크 보고)대로 진행한다. 초기 템플릿에 있던 「Git push·배포 사전 승인」은 폐지. 아래 항목만 여전히 사전 승인이 필요하다.
다음 작업은 실행하기 전 **반드시 사용자에게 명확히 확인 및 승인**을 받으세요:
1. **파일이나 폴더 삭제**
2. **데이터베이스 데이터 삭제**
3. **환경변수와 API 키 변경**
4. **유료 API 호출** (Gemini 상품분석/나노바나나 이미지 생성 등)

---

## 🎯 프로젝트 목적

상품 이미지와 정보를 입력하면 AI가 분석 후, 헤더/핵심특징/스펙/사용법/후기 등 커머스 상세페이지에
필요한 섹션별 이미지 15장을 자동 생성하고, 한 장의 긴 상세페이지 이미지로 병합해주는 프로그램.

**기존에 n8n + Airtable로 운영하던 자동화 파이프라인(`D:\PDS\#0~#6 상세페이지 자동화*.json`)을
AIMaster 서브프로젝트로 이식한 것**이다 — 자세한 배경은 README.md "설계 배경" 참고.

이 프로젝트는 `auto-detail-page`(Claude로 상세페이지 *HTML*을 생성하는 도구)와는 **완전히 별개의
독립 프로젝트**다(2026-08-13 사용자 확정). 다만 멀티테넌시 스캐폴딩(로그인/API 키 정책/Supabase
클라이언트 등)은 auto-detail-page의 검증된 패턴을 그대로 재사용했다.

---

## 📂 프로젝트 작업 디렉토리

- **메인 모듈 경로**: `shop-detail-page/`
- 모든 관련 소스 코드(Next.js App Router), API 라우트, 서버 액션은 `shop-detail-page/` 폴더 내에서
  개발 및 관리합니다.

---

## 🔗 AIMaster 플랫폼 공통 원칙

shop-detail-page는 AIMaster 저장소 안의 서브프로젝트다. 개발/유지보수 시 루트의 `../CLAUDE.md`를
**메인 지침**으로 반드시 함께 읽을 것 — "Communication"(답변은 쉬운 한글로 작성), "Platform-hub 구조",
"멀티테넌시 원칙" 섹션을 포함한 전체 내용이 이 서브프로젝트에도 그대로 적용된다. 핵심 요약:

- shop-detail-page는 개발자 전용 도구가 아니라, AIMaster 회원 중 이 프로그램
  (`programs.slug = "shop-detail-page"`) 이용 권한(구독/개별부여/등급)이 있는 모든 사용자가
  각자 자신의 계정으로 동일하게 쓸 수 있어야 한다.
- 페이지는 `requireProgramAccess()`(권한 없으면 redirect), API route(`app/api/*/route.ts`)는
  반드시 redirect 대신 결과 객체를 반환하는 `checkProgramAccessApi()`로 로그인 여부뿐 아니라
  프로그램 이용 권한까지 확인한다.
- 사용자 소유 데이터 테이블(`shop_products`, `shop_product_images`, `shop_page_exports`,
  `shop_prompt_templates`)은 `user_id` + RLS owner-only 정책으로 격리한다. `shop_prompt_templates`만
  예외적으로 `user_id is null`인 시스템 기본 템플릿을 전체 공개 읽기로 허용한다.
- API 키는 공용 `user_api_keys` 테이블(`resolveApiKey()`: 본인 키만, 관리자 키로 폴백 없음)을
  그대로 쓴다. 이 프로그램은 `gemini` provider만 사용한다(상품분석 + 나노바나나 이미지 생성).
  본인 키가 없으면 `/settings`로 안내하고 생성을 막는다.
- 상품 원본이미지/생성이미지/병합이미지는 전부 `shop-detail-images`(**v1.15부터 비공개** — 화면은 `/api/image` 서명 주소, 서버는 `lib/storageImage.ts` download) Storage 버킷의
  `{user_id}/products/{productId}/...` 경로에 저장한다. 클라이언트에서 Storage로 직접 업로드하는
  패턴(`lib/uploadImageClient.ts`)을 쓰는데, 이는 Vercel 서버리스 함수 요청 본문 크기 제한을
  우회하기 위함이다(insta_auto_poster/threads에서 검증된 패턴, 2026-08-13).

## 📦 n8n 파이프라인 이식 현황 (Phase 진행 상태)

| Phase | n8n 대응 | 상태 |
|-------|---------|------|
| 1 | #0 상품분석, #1 이미지생성(템플릿), #6 이미지병합 | ✅ 구현 완료 |
| 2 | #2 커스텀 이미지생성(섹션별 재생성) | ✅ 구현 완료 — 섹션 카드 「🔄 재생성」·「✨ 생성」(v1.18)·직접 등록·버전 목록 |
| 3 | #3 다국어생성 | ⏸ 보류 — 회원 요청 시 착수(2026-10-23 주인님 결정) |
| 4 | #4 자유생성, #5 로고합성 | ⏸ 보류 — 회원 요청 시 착수(2026-10-23 주인님 결정) |

한 번에 다 만들지 않고 Phase별로 하나씩 붙여나가기로 사용자와 합의함(2026-08-13). 새 Phase를
시작할 때는 이 표를 갱신할 것.
- v1.04 (2026-10-12): 핸드폰 번호 필수 정책 적용 — 핸드폰 번호가 없는 회원(관리자 제외)은 이용할 수 없고 메인 사이트 설정에서 번호를 등록하도록 안내합니다. 공용 규칙은 루트 `lib/utils/phone.ts`, 상세는 `docs/HANDOFF.md` 2026-10-12 항목.


## 2026-10-16 DB 연동 변수 호환 — v1.05 (shop-detail-page)

작업 전 [최상위 데이터베이스 연동 지침](../docs/DATABASE_CONNECTION_POLICY.md)과 [전체 전환 인수인계](../docs/DATABASE_CONNECTION_HANDOFF.md)를 먼저 읽습니다. 공개 키는 새 PUBLISHABLE 이름 우선·기존 ANON 이름 호환, 서버 키는 새 SECRET 이름 우선·기존 SERVICE_ROLE 이름 호환입니다. 새 값 없음/공백일 때만 같은 종류의 기존 값을 사용하며, 인증 실패 후 다른 키로 재시도하지 않습니다. 기존 변수·실제 키·회원 권한·Cron은 유지합니다. 배포·회원 검수 결과는 전체 인수인계의 프로그램별 기록에서 확인합니다. 기존 변수 삭제와 실제 키 폐기는 별개이며 안정화 확인 전 삭제하지 않습니다.

## 2026-10-16 UI/UX 디자인 리뉴얼 — v1.06 (shop-detail-page)

- **스타일 템플릿**: `이커머스 셀러 스튜디오 스타일 (E-commerce Seller Studio Style)`
- **테마/배경색**: Clean Pure White (`#ffffff` & `#f8fafc`) 기반 네이버 스마트스토어/쿠팡 셀러센터 감성의 화이트 커머스 스튜디오.
- **주요 작업 내용**:
  1. **비주얼 가이드북 (`CommerceUsageGuide.tsx`)**: 4단계 자동화 파이프라인(등록 ➔ 분석 ➔ 15단 생성 ➔ 병합) 시각화 및 15개 섹션 블록 맵, 셀러 꿀팁 아코디언 탑재.
  2. **셀러 사이드바 리뉴얼 (`Sidebar.tsx`)**: 브랜드 헤더, v1.06 배지, 01~03 번호 스텝퍼, 하단 Gemini 15단 엔진 배너, 모바일 햄버거 토글 메뉴 탑재.
  3. **대시보드 메인 (`products/page.tsx`)**: 비주얼 가이드북 상단 접이식 탑재, 3D 패키지 빈 화면 일러스트, 상품 카드 그리드 리뉴얼.
  4. **신규 분석/등록 폼 (`products/new/page.tsx`, `ProductAnalyzeForm.tsx`)**: 점선 드래그앤드롭 업로더, 소구점 분석 폼, 알약형 모델 선택기 개선.
  5. **15단 섹션 뷰어 (`products/[id]/page.tsx`, `SectionImageGrid.tsx`)**: 15개 섹션 넘버링 배지(`01~15`), 썸네일 히스토리 바, 개별 재생성 버튼, 하단 고정 롱 이미지 병합 다운로드 바 구축.
- **인수인계 문서**:
  - 디자인 상세 인수인계: [`docs/DESIGN_HANDOFF.md`](docs/DESIGN_HANDOFF.md)
  - 개선사항 목록: [`docs/IMPROVEMENTS.md`](docs/IMPROVEMENTS.md)
- **검수 브라우저**: Microsoft Edge 전용 (`msedge.exe`) — 데스크톱 (1440x900) 및 모바일 (375x812) 반응형 정상 검수 완료.
## 2026-10-16 사이드바 밀착 배치 및 직관적 아이콘 표준화 — v1.07 (shop-detail-page)

- **주인님 지시**:
  - "좌측메뉴의 접속계정,로그아웃 부분을 메뉴 밑으로 바로 붙여줘"
  - "이모티콘을 해당메뉴를 직관적으로 이해할수 있는 이모티콘으로 사용해줘"
  - "이모티콘 색상은 해당 프로그램 스타일에 맞게 수정해도되, 디자인 지침에 관련 내용추가해줘, 인수인계 문서에도 남겨두고"
- **주요 작업 내용**:
  1. **접속 계정/로그아웃 밀착 배치**: 기존 `mt-auto` 하단 고정을 제거하고, 유틸리티 메뉴 바로 아래 `border-t border-slate-200 pt-3` 위치에 바짝 밀착.
  2. **직관적인 Lucide 아이콘 표준화 & 프로그램 스타일 맞춤 색상화**:
     - 1단계: `ScanSearch` 상품 및 상세페이지 분석 (`text-blue-600` 스마트스토어 블루)
     - 2단계: `LayoutGrid` 상세페이지 생성·관리 (`text-indigo-600` 상세 섹션 인디고)
     - 유틸리티: `KeyRound` API키등록·플랫폼연동 (`text-amber-500` 골드 키)
     - 유틸리티: `BookOpen` 사용 안내 (`text-blue-600` 가이드북 블루)
     - 계정/로그아웃: `LogOut` (`text-slate-400` -> hover 시 `text-rose-500`)
     - 브랜드: `ShoppingBag` (`bg-blue-600 text-white`)
  3. **전용 가이드 페이지 신설**: `app/(dashboard)/guide/page.tsx` 라우트 신설로 메뉴에서 `사용 안내` 클릭 시 바로 가이드북 열람 가능.
  4. **디자인 메인 지침 개정**: 루트 `DESIGN.md` 원칙 7번 및 `docs/PROGRAM_DESIGN_STANDARD.md` 목표 5번에 "이모티콘 및 아이콘의 프로그램 스타일 맞춤 색상화" 공식 지침 추가.
- **배포 및 검수**:
  - Vercel 프로덕션 배포 완료 (`dpl_4qSahV4g5yfHH9mZbECzhUKMPotv`).
  - Microsoft Edge 전용 실세션(`buylifemall@naver.com`) 데스크톱/모바일 검수 완료 (`edge_shop_detail_sidebar_v107.png`, `edge_shop_detail_mobile_v107.png`).
- **라이브 URL**: `https://shop-detail-page.vercel.app`

## 2026-10-16 가이드북(/guide) 전면 고도화 및 5단계 실전 매뉴얼 구축 — v1.08 (shop-detail-page)

- **주인님 지시**:
  - "프로그램 사용방법을 더 자세하고 디테일하게 각 스텝마다 해야 하는것을 프로그램 로직 파악 후 매뉴얼 작업페이지를 보강해줘"
- **주요 작업 내용**:
  1. **실제 소스코드 기반 3대 인터랙티브 탭 구축 (`CommerceUsageGuide.tsx`)**:
     - `📋 5단계 완벽 실전 가이드`: STEP 00 (API키 등록) ~ STEP 04 (세로 롱 이미지 병합) 스텝별 필수/선택 입력값, 주의사항, 권장 이미지 사양(정방형 누끼) 반영.
     - `🧱 15대 필수 섹션 상세 가이드`: 01. 인트로 헤더부터 15. 구매전환 CTA까지 15개 섹션별 추천 구성 및 기획 의도 아코디언 탑재.
     - `💡 셀러 성공 꿀팁 & FAQ`: 고화질 정방형 누끼 촬영 팁, 섹션별 개별 재생성 & 히스토리 롤백, 사용자 직접 이미지 교체, 과대광고 심의 안내를 포함한 4대 실전 꿀팁 및 5대 트러블슈팅 FAQ 아코디언 탑재.
  2. **모바일 반응형 최적화**: 375px 모바일 뷰에서도 탭 버튼과 단계별 카드, 15개 섹션 아코디언이 가로 잘림 없이 1열 카드 구조로 매끄럽게 반응하도록 설계.
  3. **버전 및 DB 동기화**: 코드 `lib/version.ts` `APP_VERSION = "v1.08"` 및 Supabase DB `programs.version = 'v1.08'` 동기화 완료.
- **배포 및 검수**:
  - Vercel 프로덕션 배포 완료 (`dpl_35BMWwMcKgnYyQ27Bn6fTMAdaMFx`).
  - Microsoft Edge 전용 실세션(`buylifemall@naver.com`) 검수 완료:
    - `edge_shop_detail_guide_steps_v108.png` (5단계 가이드)
    - `edge_shop_detail_guide_sections_v108.png` (15대 섹션 가이드)
    - `edge_shop_detail_guide_faq_v108.png` (셀러 꿀팁 & FAQ)
    - `edge_shop_detail_guide_mobile_v108.png` (모바일 375px)
- **라이브 URL**: `https://shop-detail-page.vercel.app/guide`

## 2026-10-16 도메인 통일(SSO) — v1.09 (Claude Code 윈도우)
- 새 주소 `https://shop-detail-page.buylife.xyz`, `programs.app_url` 갱신(마이그레이션 `supabase/migrations/20261016_sso_domain*.sql`). 로그인 쿠키 `.buylife.xyz` 공유(`cookieDomain.ts` + 브라우저·서버 클라이언트·미들웨어, 기준 `stepmail`). 옛 `*.vercel.app` 화면 → 새 주소 308(API 제외, 옛 주소 유지). 자기 주소 기본값(환경변수 없을 때)만 새 주소로, Vercel 환경변수는 변경 안 함.
- 검수: 옛 주소 → 새 주소 /products 재로그인 없이 열림(시험 계정 표시)
- 플랜: `docs/DOMAIN_SSO_MIGRATION_PLAN_20261016.md`

## v1.10 (2026-10-17) 이미지 모델 최신 교체 — Claude Code(윈도우)
- `lib/ai/imageModels.ts` : 구형(gemini-2.5-flash-image·gemini-3.1-flash-image·*-preview·Imagen) → 최신 정식(`gemini-nano-banana-2.1`·`gemini-3-pro-image`), 주소 v1beta (기준: ai-image-studio v1.11 `lib/providers/adapters/gemini.ts`).
- 실제 이미지 생성 시험은 하지 않았습니다 — 이미지 생성 오류가 나면 그때 테스트 검증합니다(주인님 지시).

## 2026-10-17 v1.11 — 이미지 생성 호출·모델 목록을 공용 기준 코드로 (4묶음 A 직접 호출형, Claude Code 윈도우)
- `lib/ai/gemini.ts` `generateSectionImageWithGemini()`가 공용 사본으로 위임(원본 이미지 조각·비율·화질 그대로, 온도는 원래처럼 미지정). `imageModels.ts`의 두 모델 이름을 공용 등급표 2K·Pro 등급에서 가져옴(값 동일). 키가 주소(`?key=`)에서 머리글로 바뀜. 시간 제한 240초·**재시도 없음**(재시도하면 함수 한도 300초 초과). 첫 조각만 보던 문제 수정.
- 공용 사본이 주는 것: 키 머리글 전송, 시간 제한, 응답의 모든 조각에서 **최종** 이미지 선택(gemini-3-pro-image의 중간 초안 `thought` 조각 제외), 안전 차단·한도·키 오류 구분, 키 가리기. 프롬프트·비율·화질은 그대로.
- 검수: tsc 0·기존 테스트 통과, Vercel 프로덕션 배포·DB 버전, 크롬 화면 버전 확인. 실제 이미지 생성 시험은 하지 않음 — 오류가 나면 그때 검증(주인님 지시).
- **주의(다음 CLI)**: `geminiImage.ts`·`nanoBananaModels.ts`는 공용 기준 코드 사본이다(기준: `ai-image-studio/lib/providers/`). 직접 고치지 않는다. 이 프로그램만 결과를 다르게 해야 하면 `getNanoBananaConfig()`/`NANO_BANANA_MODEL_CONFIGS` 결과를 호출하는 쪽에서 덮어써 보완한다. 지도: 루트 `docs/SHARED_FEATURE_MAP.md` §3.

## 2026-10-17 v1.12 — 이미지 생성 시간 초과 안내 문구 통일 (Claude Code 윈도우)
- 공용 기준 `gemini-image-client`(ai-image-studio)의 시간 초과 안내를 「이미지 생성이 N초 안에 끝나지 않았습니다. 이미지가 이미 만들어졌을 수 있으니 잠시 뒤 결과를 확인한 다음 다시 시도해 주세요.」로 바꿔 사본을 `--sync`로 다시 받음. 시간 초과여도 구글 쪽에서는 이미지가 만들어져 회원 키에 요금이 나갔을 수 있어, 바로 다시 눌러 이중 과금되는 일을 줄이려는 목적이다. 프롬프트·모델·화질·시간 제한 값은 그대로.
- 검수: 기준 테스트 8개 통과(문구 확인 추가), `check-shared-modules` 전부 OK, Vercel 프로덕션 배포·DB 버전, 크롬 화면 버전. 실제 이미지 생성 시험은 하지 않음(비용).

## 2026-10-18 v1.13 — 이미지 시간 초과 자동 재시도 중단(이중 과금 방지) (Claude Code 윈도우)
- 공용 기준 `gemini-image-client`(ai-image-studio)이 **시간 초과(TIMEOUT)는 자동으로 다시 보내지 않도록** 바뀌어 사본을 `--sync`로 다시 받음. 시간 초과여도 구글 쪽에서는 이미지가 만들어져 회원 키에 요금이 나갔을 수 있어, 자동 재시도가 이중 과금의 원인이 될 수 있었다. 서버 오류·혼잡(429)·연결 실패는 그대로 1회 재시도. 프롬프트·모델·화질·시간 제한 값·안내 문구는 그대로이고, 시간 초과 안내가 재시도 대기 없이 더 빨리 뜬다.
- 이 프로그램은 이미 `retries: 0`이라 동작 변화 없음(버전만 맞춤).
- 검수: 기준 테스트 8개 통과(시간 초과 1회 요청·연결 실패 2회 요청 확인), `check-shared-modules` 전부 OK, Vercel 프로덕션 배포·DB 버전, 크롬 화면 버전. 실제 이미지 생성 시험은 하지 않음(비용).

## 2026-10-18 v1.14 — 이미지 시간 초과 안내를 「Google 사용량 확인」으로 정정 (Claude Code 윈도우)
- 공용 기준 `gemini-image-client`(ai-image-studio)의 시간 초과 안내를 정정해 사본을 `--sync`로 다시 받음: 「…결과를 받지 못했습니다. 구글 쪽에서는 이미 생성되어 요금이 나갔을 수 있으니, 바로 다시 누르기 전에 Google AI Studio 사용량(https://aistudio.google.com/usage)을 확인해 주세요.」 이전 문구 「잠시 뒤 결과를 확인」은 틀린 안내였다 — 시간 초과는 우리 서버가 요청을 끊는 것이라 이미지가 프로그램(보관함 등)에 저장되지 않고, 회원이 확인할 수 있는 것은 본인 Google 사용량(요금)뿐이다.
- 검수: 기준 테스트 8개 통과(사용량 주소 포함 확인), `check-shared-modules` 전부 OK, Vercel 프로덕션 배포·DB 버전, 크롬 화면 버전. 실제 이미지 생성 시험은 하지 않음(비용).

<!-- DETAILED_PROGRAM_REVIEW_20261019 -->
## 2026-10-19 Codex — 프로그램별 상세 개선 분석(구현 아님)

[세부 개선안·필요 이유·근거·시험 조건](docs/DETAILED_REVIEW_20261019.md) · [전체 83개 분석](../docs/program-reviews-20261019/INDEX.md) · [공통 아이디어 표](../docs/PROGRAM_IDEA_BACKLOG.md). 이 프로그램 3개 검토 항목입니다. 코드·DB·환경변수·배포는 바꾸지 않았습니다. 작업 전 최신 개선 원장·ACTIVE_WORK와 대조하고 이미 해결된 기능은 보존합니다. 후속 작업 후 처리 ID·증거·미완료·새 인사이트·프로그램 링크를 기록합니다.
<!-- /DETAILED_PROGRAM_REVIEW_20261019 -->

## 2026-10-21 v1.15 — 이커머스 병합 E0: 비공개 저장소 + 30일 자동 정리 (Claude Code 맥미니, 보조 계정 · 배포 대기)
- 근거: 이커머스 병합 분석 [`../docs/analysis-ecommerce-consolidation-20261021/REPORT.md`](../docs/analysis-ecommerce-consolidation-20261021/REPORT.md) E0(주인님 승인 「E0부터 E2까지 순서대로」). 이 앱이 E1(12단)·E2(자동생성기)를 받아들일 기준 앱이라 먼저 최상위 규칙 위반을 없앰.
- **비공개 저장소**: 마이그레이션 `supabase/migrations/20261021_private_bucket_v1_15.sql`(버킷 `public=false`, 전체 읽기 정책 → 본인 폴더 읽기). DB에 저장된 기존 공개 주소 문자열은 그대로 두고 **경로 식별자**로만 씀(데이터 이전 없음, 저장 주소 117개 전부 본인 폴더 경로로 해석됨을 확인).
  - 화면: `lib/imageSrc.ts` `imageSrc()` → `/api/image?p=<경로>`(`app/api/image/route.ts`: 로그인 + 본인 폴더 확인 후 1시간 서명 주소로 302, 브라우저 캐시 50분). `<img>` 6곳 교체.
  - 서버: `lib/storageImage.ts` `downloadImageAsBase64()` — 세션 클라이언트 `download()`(RLS 본인 폴더). 상품 분석·섹션 생성·긴 PNG 합치기 3곳 교체. **우리 버킷 밖 주소는 거부**(화면에서 넘어온 임의 주소를 서버가 대신 받아오던 빈틈 제거). 옛 `fetchImageAsBase64()` 삭제.
- **30일 자동 정리**: `app/api/cron/cleanup-generated/route.ts` + `vercel.json`(매일 UTC 19:10 = 한국 04:10, `CRON_SECRET`). 30일 지난 상품의 폴더 파일·대표/참고 이미지 → 상품 행 삭제(섹션 이미지·내보내기 행은 cascade), 상품 없이 30일 지난 업로드 파일 정리. 회원 프롬프트 템플릿은 대상 아님. **유예**: 2026-10-21 이전 자료(상품 4·파일 103, 9월 작성)는 바로 지우지 않고 `RETENTION_GRACE_END` 2026-11-21 KST까지 아무것도 지우지 않음(주인님 결정). 목록 화면에 30일·유예 안내.
- 그 밖: `lib/ai/gemini.ts` 키를 주소(`?key=`) 대신 `x-goog-api-key` 머리글로. 섹션 이미지 DB 저장 실패 시 방금 올린 파일 삭제(D-48-01 고아 파일 일부 해결 — 동시 생성 이력 덮어쓰기는 남음).
- 검수(맥미니): tsc 0. 저장 주소 해석 무료 시험(117/117). 정리 대상 읽기 전용 모의 집계(파일 106 중 30일 지난 103, 상품 4/4 — 유예로 지금은 0건 삭제). 빌드·배포·실제 화면은 윈도우. AI 호출 0.
- **윈도우 CLI 다음 첫 단계**: [`docs/IMPROVEMENT_HANDOFF_20261021.md`](docs/IMPROVEMENT_HANDOFF_20261021.md).

## 2026-10-21 v1.16 — 이커머스 병합 E1: AI 12단 상세페이지 기능 이관 (Claude Code 맥미니, 보조 계정 · 배포 대기)
- **상세페이지 규격**: 상품마다 `기본 15섹션 / 쿠팡 로켓배송형 12단 / 스마트스토어 감성 후기형 9단` 선택(`lib/layoutPresets.ts`, 저장 후 변경 불가). 마이그레이션 `supabase/migrations/20261021_layout_presets_v1_16.sql` — `shop_prompt_templates.layout_preset`·`shop_products.layout_preset`(기본 `shop15`, 기존 행 영향 없음) + 시스템 템플릿 12단 12행·9단 9행(장면 구성은 12단 `detailEngine.ts` 시퀀스, 프롬프트는 이 앱 `{{변수}}` 형식으로 새로 씀 — 근거 없는 가격·인증·수치 금지 지침 포함). 상품 화면은 상품 규격의 템플릿만 불러옴. 화면의 「15」 고정 문구를 실제 섹션 수로.
- **사양서 분석**: 「📄 사양서 불러오기」 — TXT·MD는 원본 정보 칸에 내용을 붙이고, **PDF는 본인 폴더(`<회원id>/products/docs/`)에 올려 분석 때 Gemini에 문서(`application/pdf`)로 넘김**(12단은 PDF를 `readAsText`로 읽어 사실상 분석이 안 됐음). 관리용 상품명을 이름 힌트로 함께 보냄. 분석 프롬프트에 「확인할 수 없는 인증·수치는 지어내지 말고 확인 필요」 추가, 분석 결과 위에 「AI 추정 — 실제와 맞춰 고치기」 안내(D-50-01 대응).
- **모바일 미리보기**: 상품 화면 「📱 모바일 미리보기」 — 휴대폰 틀 안에서 선택된 섹션 이미지를 세로로 스크롤(긴 PNG 폭은 원래 860px이라 그대로).
- **12단 자료 가져오기**: `/products/import`(`components/products/LegacyImportForm.tsx` + `importLegacyProductAction`). 12단 화면에서 받은 JSON 백업을 올리면 실제 이미지(data: 주소의 PNG·JPEG·WEBP)만 본인 폴더에 올려 상품(쿠팡 12단/스토어 9단 규격) + 장면 이미지(장면 순번 = 섹션 순서)로 저장. SVG 대체 그림·기본 예시 프로젝트·외부 주소는 건너뜀. AI 호출 없음. 12단의 장면 카피 문구는 이미지 밖에 얹던 방식이라 옮기지 않음(화면에 안내). 목록에 「📦 12단 자료 가져오기」 버튼.
- 검수(맥미니): tsc 0. 가져오기 판단 로직 무료 시험(기본 예시 제외·실제 장면 1·SVG/외부 주소 null). AI 호출 0.
- 하지 않은 것: 사진 없이 상품명만으로 상품 만들기(12단은 가능했으나 이 앱은 실제 상품 사진을 기준으로 이미지를 만드는 구조라 유지), 12단 장면 카피 이관.

## 2026-10-21 v1.17 — 이커머스 병합 E2: HTML 상세페이지 내보내기 (자동생성기 v1에서 이관, Claude Code 맥미니 · 배포 대기)

- **이름 변경(2026-10-22 주인님 확정)**: 「상세페이지 자동화(15p)」 → **「AI 상세페이지 자동화」**. 화면(사이드바·로그인·탭 제목·사용 안내·권한 오류 문구)과 12단·자동생성기 이동 안내 문구를 함께 바꿨고, 같은 v1.17 배포에 포함한다(버전 추가 상승 없음). DB `programs.name`은 `E2_hide_auto_detail_and_catalog.sql`에 들어 있다.
- 상품 화면 아래 `components/products/HtmlExportPanel.tsx` 「🧾 HTML 상세페이지로 내보내기」: 쿠팡·스마트스토어·프리미엄 스타일 중 고르면 `POST /api/products/[id]/export-html`이 이미 만든 섹션 이미지 + 상품 정보로 HTML을 작성(**Gemini 텍스트 1회** `gemini-3.5-flash`, 이미지 생성 없음, `lib/ai/htmlDetailPrompt.ts`).
- 서버는 `[IMAGE_N]` 자리와 `/api/image` 주소만 돌려주고(응답 한도 4.5MB), 브라우저가 `/api/image?…&w=860`(서버가 sharp로 860px JPEG로 줄여 같은 주소에서 보냄 — 교차 출처 제한 회피)을 받아 HTML 안에 넣은 뒤 파일로 내려받음. 결과는 서버에 저장하지 않음. 미리보기는 `sandbox` iframe(스크립트 실행 안 함, D-49-01).
- 자동생성기 프롬프트에서 **버린 것**: 판매량·만족도·후기·재구매율을 「AI 추정값」으로 채우고 후기를 「자동 생성」하던 지시(허위 광고 위험) → 정보가 없으면 그 블록을 빼도록. 카운트다운·카운트업 JavaScript → 정적 HTML/CSS만(모델이 넣어도 `sanitizeGeneratedHtml`이 `<script>`·`on*` 속성 제거). Claude 키 필수 → 이 앱의 Gemini 키. Puppeteer 서버 PNG는 옮기지 않음(이 앱의 긴 PNG 내보내기가 있음).
- 검수(맥미니): tsc 0. 정리 함수 무료 시험(스크립트·on 속성 제거, `[IMAGE_1]` 치환이 `[IMAGE_10]`을 건드리지 않음). AI 호출 0.
- 카탈로그 설명 갱신안: `../docs/analysis-ecommerce-consolidation-20261021/E2_hide_auto_detail_and_catalog.sql`(표준 형식, 보이는 글자 478자).

## 2026-10-22 v1.18 — 실제 생성 시험 후속: 개별 섹션 생성·규격 중립 문구·근거 없는 혜택 문구 차단 (Claude Code 맥미니 · 배포 대기)
- **개별 생성 버튼(S-22-01)**: `SectionImageGrid.tsx` — 아직 만들지 않았거나 실패한 섹션 헤더에 「✨ 생성 · 약 $0.10」(선택 모델 단가) 버튼. 전에는 처음 만들 때 「N개 섹션 전체 자동 생성」뿐이라 한 장만 만들 수 없었다. 전체 생성 중에는 비활성.
- **규격 중립 문구(S-22-02)**: 좌측 메뉴 「15단 섹션 생성」「15-Section Commerce Studio」「Gemini 15단 생성 엔진」·새 상품 화면 「15개 섹션 이미지」 → 12단·9단에도 맞는 문구.
- **근거 없는 혜택 문구 차단(S-22-03)**: `lib/actions/images.ts` `NO_PRICE_PROMOTION_GUIDE` — 할인가가 비어 있으면 모든 템플릿(시스템·회원, 전 규격)에 「가격·할인·특가·한정·이벤트·사은품 문구 금지」를 붙임. 마이그레이션 `supabase/migrations/20261022_promo_templates_v1_18.sql` — 쿠팡 12단 `cp_promotion`·9단 `ss_hook_promo` 시스템 행의 「한정 혜택 강조」「런칭 특가 허용」 지시 제거 + `programs.version` v1.18.
- 검수(맥미니): tsc 0. AI 호출 0.
- **윈도우 CLI 다음 첫 단계**: ① `20261022_promo_templates_v1_18.sql` 적용(옛 코드 영향 없음) → ② `shop-detail-page` 배포 → ③ 크롬에서 상품 화면 대기 섹션의 「✨ 생성」 버튼·좌측 메뉴 문구 확인(생성 버튼은 누르지 않음).

## 2026-10-22 v1.19 — 이력 원자적 추가·사용 안내 3규격 기준·상품소싱 연결 (Claude Code 맥미니 · 배포 대기, v1.18 미배포분 포함)
- **이력 덮어쓰기 방지(D-48-01 남은 부분)**: 새 DB 함수 `shop_append_section_image`(`supabase/migrations/20261022_append_section_image_v1_19.sql`, `security invoker` — 회원 본인 RLS 그대로, `user_id = auth.uid()` 고정)가 `insert … on conflict do update set image_urls = 기존 || 새것` 한 문장으로 붙인다. 전에는 읽은 뒤 upsert라 같은 섹션을 두 창에서 동시에 만들면 한쪽 이력(비용 낸 이미지)이 사라질 수 있었다. `lib/actions/images.ts` `appendSectionImage()`를 AI 생성·직접등록 두 곳이 같이 쓰고, 함수가 아직 없는 DB(`PGRST202`·`42883`)에서는 예전 방식으로 동작(배포 순서가 바뀌어도 생성이 멈추지 않음). `types/database.types.ts` `Functions`에 타입 추가.
- **사용 안내(/guide)**: 15섹션 고정 문구 → 15섹션·쿠팡 12단·스마트스토어 9단 기준. 규격 탭 맨 위에 규격 3종 카드(`lib/layoutPresets.ts` 값 그대로), 모델 단가는 `IMAGE_MODEL_COST_USD`에서 읽어 규격별 합계 표시(예전 「Gemini 2.5 Flash 장당 $0.038」 등 옛 값 제거), 「✨ 생성」 버튼·모바일 미리보기·HTML 내보내기(비용 10원 안팎·저장 안 됨) 설명, FAQ 2개(규격 고르기·롱 이미지와 HTML 차이) 추가.
- **상품소싱 연결**: `/products/new?from=sourcing&name=…&source=…`이면 상품명(≤100자)·원본 정보(≤1000자)를 채우고 안내 띠를 보여 준다(`ProductAnalyzeForm` `initialLabel`·`initialSourceText`). 가격은 받지 않음(도매가가 할인가로 오해되면 혜택 문구가 생김), 사진은 회원이 직접. 보내는 쪽: `trending-product-finder` v1.23 `lib/shopDetailLink.ts`.
- **추가(같은 v1.19)**: ① 상품소싱 마진 계산기의 추천판매가를 `price`(1~9자리 숫자)로 받으면 **「정상가」 칸에만** 채운다 — 「할인가 / 판매가」는 비워 두므로 `NO_PRICE_PROMOTION_GUIDE`가 붙어 이미지에 가격·특가 문구가 생기지 않는다. 분석 결과가 가격 칸을 덮어쓰지 않음을 확인. ② 사용 안내 규격 탭: 규격 카드를 누르면 그 규격의 섹션별 전략 카드(쿠팡 12단 12개·스마트스토어 9단 9개, 이름·순서는 DB 시스템 템플릿과 같음)로 바뀐다. 15섹션 #15 CTA 안내의 「오늘만 한정 혜택·사은품·한정 수량」 권장을 「실제 진행 중인 혜택만」으로 바로잡음.
- 검수(맥미니): tsc 0, `next lint`(바뀐 파일) 0. AI 호출 0, 비용 0.
- **추가 2(같은 v1.19, S-22-10 1단계)**: 섹션 카드 버전 줄 오른쪽 「🧵 쓰레드 홍보글」(완료된 섹션만) — 선택한 이미지 1장의 **비공개 버킷 안 위치**와 본문 초안(상품명·핵심 특징 최대 3줄·할인가가 있을 때만 가격, `lib/threadsLink.ts`)을 쓰레드 쇼핑제휴 `/posts/new`로 새 창에 넘긴다. 서명 주소는 넘기지 않고, 받는 쪽(threads-affiliate-poster v1.81 `src/lib/shopDetailImport.ts`)이 본인 폴더인지 확인한 뒤 자기 공개 저장소로 복사한다. AI 호출 없음. 인스타는 받는 화면이 없어 2단계로 남김.
- **윈도우 CLI 다음 첫 단계**: v1.18이 아직 배포 전이면 한 번에 — ① SQL `20261022_promo_templates_v1_18.sql`(이미 적용했으면 건너뜀) → ② SQL `20261022_append_section_image_v1_19.sql` → ③ `shop-detail-page` 배포 1회(v1.19) → ④ 크롬 확인(생성 버튼은 누르지 않음): `/guide` 규격 카드·단가, `/products/new?from=sourcing&name=시험상품&source=원본 링크: https://example.com` 미리 채움, 대기 섹션 「✨ 생성」 버튼.

## 2026-10-22 ✅ v1.18·v1.19 배포됨 (Claude Code 윈도우 — 맥미니 세션 대기분)
- 운영 DB(`esgxyikcnnvmlhygjkth`, 주인님 크롬 SQL 편집기 새 쿼리·저장): v1.18 템플릿 2행(`cp_promotion`·`ss_hook_promo`) 문구 + v1.19 함수 `shop_append_section_image`(security invoker) + `programs.version` v1.19 — 결과 2행·함수 1개·v1.19 확인, 조회로 다시 확인. (편집기의 「WHERE 없는 UPDATE」 경고는 함수 안 `on conflict … do update`를 가리킨 것 — 세 update 문은 모두 `where` 있음)
- 상세페이지 v1.19 → 상품소싱 v1.23 → 쓰레드 쇼핑제휴 v1.81 순서로 배포(각 READY). tsc·로컬 build 통과.
- 크롬(시험 계정 `buylifemall@naver.com`, 생성·게시 버튼은 누르지 않음): ① 상세페이지 v1.19, 완료 섹션(쿠팡 12단 `cp_promotion`)의 「🧵 쓰레드 홍보글」 → 새 창 쓰레드 쇼핑제휴 `/posts/new` v1.81에 공개 저장소 `post-images/<회원id>/from-shop-detail/<해시>.jpg` 이미지 1장(정상 표시)·초안(상품명+특징 3줄, 할인가 없어 가격 줄 없음)·초록 안내 ② 새로고침해도 이미지 1장·같은 파일 이름(복사본 늘지 않음) ③ 주소의 회원 ID를 다른 값으로 바꾸면 빨간 「⚠️ 본인이 만든 상세페이지 이미지만 가져올 수 있습니다.」·이미지 0장. 상품소싱 `/sourcing` v1.23 오류 없이 열림(「📄 상세페이지」 버튼은 소싱 결과가 있어야 보여 미확인 — 검색 비용).
- 비용: Vercel 빌드 3회(주인님이 붙여 주신 순서대로), AI 호출 0회.

## 2026-10-22 v1.20 — 「📸 인스타 홍보글」 (S-22-10 2단계, Claude Code 맥미니 · 배포 대기)
- 섹션 카드 버전 줄의 「🧵 쓰레드 홍보글」 옆에 「📸 인스타 홍보글」(완료된 섹션만). 같은 초안(`threadsDraftText`)을 `caption`으로, 이미지는 비공개 버킷 안 **위치만** `shopImage`로 INSTA 포스팅 자동화 `/posts/new`에 새 창으로 넘긴다(`lib/threadsLink.ts` `instaPostUrl`). 받는 쪽 `insta_auto_poster` v1.53 `src/lib/shopDetailImport.ts`가 본인 폴더 확인 후 「직접 첨부」와 같은 공개 버킷 `insta-post-images/<본인>/sd-<해시>.<확장자>`로 복사. 버튼 줄은 좁은 카드에서 줄바꿈(`flex-wrap`). AI 호출 없음.
- 버전 v1.20(`lib/version.ts`, SQL `supabase/migrations/20261022_insta_link_v1_20.sql` — 버전만). 검수: tsc 0.
- **윈도우 CLI 다음 첫 단계**: ① INSTA SQL `insta_auto_poster/supabase/migrations/20261022220000_shop_detail_import_v1_53.sql` → `insta_auto_poster` 시험 `npm run test:import`(맥미니는 esbuild가 윈도우용이라 실행 불가) → 배포 1회 ② Ready 뒤 상세페이지 SQL `20261022_insta_link_v1_20.sql` → `shop-detail-page` 배포 1회 ③ 크롬 확인(생성·게시 버튼은 누르지 않음): 「📸 인스타 홍보글」 → INSTA 새 글에 이미지 1장·캡션 초안·초록 안내 / 새로고침해도 1장 / 회원 ID를 바꾸면 빨간 안내.

## 2026-10-22 v1.20 배포 완료 (Claude Code 윈도우, 웨일 — 맥미니 커밋분)
- INSTA v1.53(이미지 받기 포함)은 해시태그 세션이 먼저 배포(13:32 Ready) → INSTA는 다시 배포하지 않음. `npm run test:import` 2/2 통과.
- 상세페이지: tsc → 운영 배포 `dpl_Gjdn2NwhHp7k8sL9fLDPJFseFhTN` Ready → DB `shop-detail-page` v1.20(SQL `20261022_insta_link_v1_20.sql`과 같은 버전 갱신만).
- 화면 확인(웨일, **관리자 계정** `buylifemall@gmail.com`, 생성·게시 버튼 누르지 않음): ① 완료 섹션 15개 모두 「📸 인스타 홍보글」 → INSTA 새 글에 이미지 1장(`insta-post-images` 본인 폴더 복사)·캡션 초안 284자·초록 안내 ② 새로고침 뒤 이미지 1장 유지 ③ 주소 `shopImage`의 회원 ID를 다른 회원으로 바꾸면 이미지 0장·빨간 안내 「본인이 만든 상세페이지 이미지만 가져올 수 있습니다.」
- **시험 계정(`buylifemall@naver.com`) 확인 완료**(웨일, 「시험용 스테인리스 텀블러 500ml」 완료 섹션 1개): ① 이미지 1장(`insta-post-images/4a82ff77…` 본인 폴더)·캡션 초안 96자·초록 안내 ② 새로고침 뒤 이미지 1장·캡션·안내 유지 ③ `shopImage` 회원 ID를 관리자 ID로 바꾸면 이미지 0장·빨간 안내 「본인이 만든 상세페이지 이미지만 가져올 수 있습니다.」
- 남은 일: 맥미니 크롬 시험(맥미니 세션).
- 비용: Vercel 빌드 1회(상세페이지), AI 0회.

## 2026-10-22 ✅ v1.20 시험 계정·맥미니 크롬 확인 (Claude Code 맥미니) — S-22-10 완료
- 맥미니 크롬, **시험 계정 `buylifemall@naver.com`**(생성·게시 버튼 누르지 않음): 상세페이지 v1.20 완료 섹션에 「🧵 쓰레드 홍보글」·「📸 인스타 홍보글」 한 줄로 나란히(카드 안), 인스타 주소 값은 `from`·`shopImage`(저장 위치)·`caption` 세 가지 → ① INSTA v1.53 새 글에 `sd-<해시>.jpg` 이미지 1장(정상 표시)·캡션 초안(상품명+특징 3줄)·초록 안내·「AI 생성 없이」 안내 ② 새로고침 뒤 같은 이름 1장 ③ 회원 ID를 다른 값으로 바꾸면 빨간 「본인이 만든 상세페이지 이미지만…」·이미지 0장. 윈도우 「남은 일」 두 가지 끝. 비용 없음.

## 2026-10-22 v1.21 — 긴 PNG 서명 주소 내려받기 · 섹션별 860px ZIP (Claude Code 맥미니 · 배포 대기, 이커머스 2차 재비교 작업 ①)
- **발견**: `app/api/products/[id]/export/route.ts`가 합친 긴 PNG를 서버 응답 본문으로 바로 보냄 → Vercel 함수 응답 한도 4.5MB. 12~15장을 합친 860px PNG는 넘을 가능성이 큼(실제 실패는 아직 재현 안 함 — 지금까지 시험은 1장).
- **수정**: 새 `lib/exportDownload.ts` — 회원 본인 폴더(`<회원>/products/<상품>/merged/`)에 저장한 뒤 회원 세션으로 60초 서명 주소(`download` 이름 지정)를 만들어 303으로 보냄. 저장·서명이 안 되면 예전처럼 본문으로 보냄(작은 페이지는 계속 됨).
- **새 기능**: `app/api/products/[id]/export-zip/route.ts` — 선택된 섹션 이미지를 가로 860px JPG(품질 90)로 맞춰 `01_섹션이름.jpg` 순서로 ZIP 하나에(**공용 기준 코드 `store-zip` 사본 `lib/zip.ts`** — 기준 `portrait-photo/src/lib/portrait/zip.ts`, 직접 고치지 말고 기준 수정 후 `node scripts/check-shared-modules.mjs --sync`. 처음엔 자체 `lib/zipStore.ts`로 만들었다가 같은 시각 등록된 공용 모듈을 발견해 바꿈). 화면: 내려받기 줄 오른쪽 「📦 섹션별 ZIP」(좁은 화면은 아래로). AI 호출 없음. 저장 위치가 상품 폴더라 기존 30일 정리(`cleanup-generated`)가 상품과 함께 지움.
- 버전 v1.21(`lib/version.ts`, SQL `supabase/migrations/20261022_zip_export_v1_21.sql` — 버전만). 검수: tsc 0, `check-shared-modules` 모든 사본 일치, ZIP 시험(공용 `createZip`으로 한글 이름 2개 파일 → Python `zipfile` 오류 없음·이름 정상, 자체 도구 때 CRC 표준값 `cbf43926`·`unzip -t` 통과 — 맥 기본 `unzip` 화면은 UTF-8 표시를 무시해 이름이 깨져 보이나 파일은 정상).
- **윈도우 CLI 다음 첫 단계**: SQL `20261022_zip_export_v1_21.sql` → `shop-detail-page` 배포 1회 → 크롬(시험 계정, 생성 버튼 누르지 않음): 섹션이 여러 장 있는 상품에서 ① 「📥 … 병합 & 다운로드」가 PNG로 받아지는지(주소가 Supabase 서명 주소로 바뀜) ② 「📦 섹션별 ZIP」을 풀어 01·02… 순서·가로 860px·한글 이름 확인.

## 2026-10-22 ✅ v1.21 배포 · v1.22 내려받기 한글 이름 수정 (Claude Code 윈도우 — 맥미니 v1.21 마무리)
- v1.21: 공용 사본(`store-zip` `lib/zip.ts`) 일치·tsc·로컬 build → 배포 READY → DB v1.21(`20261022_zip_export_v1_21.sql`과 같은 버전 갱신만).
- 크롬(시험 계정, 생성 버튼 누르지 않음): 「📥 … 병합 & 다운로드」 → Supabase 서명 주소(`/object/sign/`·token)로 이동해 PNG(가로 860·세로 1152, 1.3MB) · 「📦 섹션별 ZIP」 → `application/zip`, 안에 `01_프로모션_배너.jpg`(가로 860, UTF-8 이름 표시 켬). 시험 계정 상품은 완료 섹션이 1개라 01·02… 여러 장 순서는 코드로 확인(`section_order` 오름차순 + 01부터 번호).
- **발견·수정(v1.22)**: 받은 파일 이름이 한글 대신 `%EC%8B%9C%ED%97%98…_sections_860px.zip`로 저장됨. 원인: `createSignedUrl(path, 60, { download: 이름 })`(storage-js 2.112.3)이 이름을 **두 번 인코딩**해 저장소 서버가 한 번 풀면 `%EC…`가 그대로 파일 이름이 됨. `lib/exportDownload.ts` `redirectToDownload`: 이름 없이 서명 주소를 만들고 `&download=encodeURIComponent(이름)`을 직접 붙임 → 서버가 `filename*=UTF-8''…`로 보내 한글 이름 저장(서명 유효, 206 확인). 저장소 전체에서 같은 패턴은 이 파일뿐. 커밋 `0b5182080`, 배포 READY, DB v1.22(`20261022_download_name_v1_22.sql`).
- 수정 뒤 크롬에서 두 버튼 다시 눌러 `D:\PDS`에 `시험용 스테인리스 텀블러 500ml_merged_detail.png`·`…_sections_860px.zip` 한글 이름으로 저장 확인. (시험으로 받은 파일 3개가 `D:\PDS`에 남아 있음 — 지워도 됨)
- 비용: Vercel 빌드 2회(v1.21 붙여 넣은 순서 1회 + v1.22 수정 1회 — 주인님 승인), AI 호출 0회.

## 2026-10-22 ✅ v1.22 맥미니 크롬 확인 (Claude Code 맥미니) — 이커머스 2차 재비교 작업 ① 완료
- 맥미니 크롬, 시험 계정(파일을 컴퓨터에 저장하지 않고 화면 안에서 받아 내용만 확인): 화면 v1.22, 버튼 2개(아래 고정 줄에 긴 PNG 버튼 + 오른쪽 「📦 섹션별 ZIP」). ① 긴 PNG → 서명 주소(`/object/sign/`)로 이동, `download` 값이 한글 이름 그대로 「시험용 스테인리스 텀블러 500ml_merged_detail.png」(한 번만 인코딩됨 — v1.22 수정 확인), PNG 860×1152·1.3MB ② ZIP → 서명 주소·`application/zip`·이름 「…_sections_860px.zip」, 안에 `01_프로모션_배너.jpg`(UTF-8 이름 표시 켬, JPEG 860×1152). 완료 섹션이 1개라 01·02… 여러 장 순서는 코드 확인만(윈도우 기록과 같음).
- 이번 확인으로 시험 계정 상품 폴더 `merged/`에 PNG·ZIP 1개씩이 더 저장됨(상품과 함께 30일 정리). 비용 없음.

## 2026-10-22 v1.23 — 「📝 사진 없이 상품명으로 먼저 채우기」 (Claude Code 맥미니 · 배포 대기, 이커머스 2차 재비교 작업 ②, A안)
- AI 12단의 `autoSearchProductInfo`(상품명 → 스펙·설명·타겟·톤) 장점을 옮김. 주인님 결정 A안: **입력칸 채우기만**, 저장·섹션 이미지 생성에는 지금처럼 실제 대표이미지 필요(사진 없는 상품 그림으로 구매자가 오해하지 않게). 12단의 추천 할인율·긴급 프로모션 문구는 옮기지 않음(v1.18 혜택 표기 원칙).
- 코드: `lib/ai/productAnalysisPrompt.ts` `buildNameAnalysisPrompt`(당해 연도 규칙, 확인할 수 없는 수치·인증 「확인 필요」, 가격·혜택 문구 금지, 원본 정보가 있으면 우선) · `lib/actions/products.ts` `analyzeByNameAction`(권한 확인 → 회원 본인 Gemini 키 → 기존 `analyzeProductWithGemini`에 이미지 0장으로 글만 분석) · `components/products/ProductAnalyzeForm.tsx` 분석 버튼 아래 「📝 사진 없이 상품명으로 먼저 채우기」(상품명 칸이 있어야 켜짐) + 결과 칸 위 「상품명만으로 AI가 추정한 값」 안내. 결과 형식에는 가격 칸이 없음.
- 버전 v1.23(`lib/version.ts`, SQL `supabase/migrations/20261022_name_fill_v1_23.sql` — 버전만). 검수: tsc 0, eslint(바꾼 3파일) 0, 프롬프트 무료 점검 6항목 통과(연도·혜택 금지·확인 필요·원본 유무·예시).
- **윈도우 CLI 다음 첫 단계**: SQL `20261022_name_fill_v1_23.sql` → `shop-detail-page` 배포 1회. 그 뒤 맥미니가 크롬(시험 계정 본인 Gemini 키)으로 상품명 채우기 1회 실검수(글만 분석, 수 원).

## 2026-10-22 ✅ v1.23 배포됨 — 사진 없이 상품명으로 먼저 채우기 (Claude Code 윈도우 — 맥미니 `a88c0e186` 마무리)
- 맥미니 커밋이 v1.22 수정(`0b5182080`) 위에서 작업됨·내려받기 이름 수정 보존 확인. 새 서버 동작 `analyzeByNameAction`: `requireProgramAccess()` + 회원 본인 Gemini 키(없으면 등록 안내, 대신 쓰는 키 없음) 확인.
- tsc·로컬 build → 배포 READY → DB v1.23(`20261022_name_fill_v1_23.sql`과 같은 버전 갱신만).
- 크롬(시험 계정): `/products/new` v1.23, 「📝 사진 없이 상품명으로 먼저 채우기」 버튼 — 상품명 비면 꺼짐, 입력하면 켜짐, 대표이미지는 계속 「필수」. **분석 버튼은 누르지 않음**(비용 — 맥미니 세션이 시험 계정 본인 키로 1회 시험 예정). 상품은 저장하지 않음.
- 비용: Vercel 빌드 1회, AI 0회.

## 2026-10-22 ✅ v1.23 실검수 — 상품명으로 먼저 채우기 1회 (Claude Code 맥미니) — 이커머스 2차 재비교 작업 ② 완료
- 맥미니 크롬, 시험 계정 `buylifemall@naver.com` 본인 Gemini 키, 글만 분석 1회(수 원): `/products/new`에 상품명 「스테인리스 진공 텀블러 500ml」만 입력 → 「📝 사진 없이 상품명으로 먼저 채우기」 → 약 15~20초 뒤 칸 11개 채움(상품명·카테고리·핵심특징·상세스펙·사용방법·타겟·색상·배경·글꼴·배치). 치수/중량·원산지·인증/수상은 「확인 필요」, 정상가·할인가 칸은 비어 있음(예시 글자만), 혜택 문구 없음. 결과 칸 위 「상품명만으로 AI가 추정한 값」 안내 표시. 저장은 하지 않음(상품 생성 없음).
- 발견(작음, 다음 배포 때 함께): 상품명 추정일 때도 기존 안내 「AI가 사진·사양서로 추정한 내용」이 함께 보여 문구가 어긋남 → `isNameEstimate`일 때 기존 안내 숨기기(`docs/IMPROVEMENTS.md` S-22-14).

## 2026-10-22 v1.24 — 섹션 순서 바꾸기(「↑」「↓」) · 상품명 추정 안내 정리 (Claude Code 맥미니 · 배포·DB 대기, 이커머스 2차 재비교 작업 ③, 주인님 A안 승인)
- **DB(승인됨, 아직 미적용)**: `shop_products.section_sequence text[]` 칸 추가(비어 있으면 템플릿 기본 순서). 칸 추가만이라 기존 데이터 영향 없음, 기존 RLS(본인 행만) 그대로. SQL `supabase/migrations/20261022_section_sequence_v1_24.sql`(되돌리기 문 주석 포함, 버전 v1.24 포함). `types/database.types.ts`에 칸 추가.
- 코드: `lib/sectionOrder.ts` `applySectionSequence`(목록에 있는 섹션은 그 순서, 없는 섹션은 원래 순서로 뒤에) · `lib/actions/products.ts` `saveSectionSequenceAction`(권한 확인, 회원 본인 상품만 `user_id` 조건, 1~100자·최대 40개·중복 없음, `null`이면 기본 순서) · 상품 화면이 정렬된 목록을 넘김 · `SectionImageGrid.tsx` 섹션 카드 제목 줄 「↑」「↓」(바꾸면 바로 저장, 실패하면 되돌리고 빨간 안내), 번호 `#01`은 화면 위치 순서, 목록 위 안내와 「↺ 기본 순서로」, 「전체 자동 생성」·모바일 미리보기도 이 순서 · 긴 PNG(`export`)·섹션 ZIP(`export-zip`)·HTML 내보내기(`export-html`)도 이 순서.
- 함께: S-22-14 — 상품명만으로 채웠을 때 기존 「AI가 사진·사양서로 추정」 안내 숨김(`ProductAnalyzeForm.tsx`).
- 버전 v1.24. 검수: tsc 0, eslint(바꾼 8파일) 0, 순서 함수 무료 시험 6가지 통과(빈 값·전체·일부·없는 이름·원본 불변).
- **윈도우 CLI 다음 첫 단계(순서 중요)**: ① **SQL 먼저** `20261022_section_sequence_v1_24.sql`(긴 PNG·ZIP 경로가 새 칸을 읽으므로 칸 없이 코드가 먼저 나가면 두 내려받기가 「상품을 찾을 수 없습니다」로 실패) → 결과 칸 1행·v1.24 확인 ② `shop-detail-page` 배포 1회 ③ 크롬 확인은 맥미니가 시험 계정으로(순서 바꾸기 → 새로고침 유지 → ZIP 번호가 바뀐 순서 → 기본 순서로).

## 2026-10-22 ✅ v1.24 배포됨 — 상품별 섹션 순서 「↑」「↓」 (Claude Code 윈도우 — 맥미니 `d1ab6b107` 마무리)
- 사전 확인: 새 서버 동작이 `requireProgramAccess()` + `.eq("user_id", user.id)`로 본인 상품만 고침. tsc·로컬 build 통과.
- ① 운영 DB(`esgxyikcnnvmlhygjkth`, 주인님 크롬 SQL 편집기 **새 쿼리** — 처음 열린 탭은 다른 세션의 `sda_analyses` 쿼리라 덮어쓰지 않고 「+」로 새로 만듦, 저장 후 닫음): `alter table shop_products add column if not exists section_sequence text[]` + 버전 v1.24 → 결과 `section_sequence`(ARRAY) 1행·v1.24 확인. ② 그 뒤 배포 READY(칸 먼저 → 코드 순서 지킴).
- 크롬(시험 계정): 상품 화면 v1.24, 섹션 12개에 「↑」「↓」 24개·안내 문구 표시(누르면 바로 저장되므로 누르지 않음). 긴 PNG·섹션 ZIP 내려받기 둘 다 200·서명 주소·한글 이름 정상(「상품을 찾을 수 없습니다」 없음).
- 비용: Vercel 빌드 1회, AI 0회.

## 2026-10-22 ✅ v1.24 맥미니 크롬 실검수 — 섹션 순서 (Claude Code 맥미니) — 이커머스 2차 재비교 작업 ③ 완료
- 시험 계정 상품(쿠팡 12단, 섹션 12개): 기본 순서(#01 프로모션 배너·#02 메인 후킹)·「기본 순서로」 없음 → 「프로모션 배너」 「↓」 → #01 메인 후킹·#02 프로모션 배너, 오류 없음, 「↺ 기본 순서로」 나타남 → **새로고침 뒤에도 유지**(DB 저장 확인) → 섹션 ZIP 200·서명 주소 정상(새 칸 읽기 문제 없음) → 「↺ 기본 순서로」 → 새로고침 뒤 기본 순서·버튼 사라짐(시험 전 상태로 복구, `section_sequence` 빈 값).
- 미확인: 완료 이미지가 1장뿐이라 ZIP·긴 이미지에서 「바뀐 순서대로 01·02…」는 화면으로 확인하지 못함(코드·순서 함수 시험 6가지로 확인). 이미지가 2장 이상인 상품이 생기면 확인.
- 비용 없음(AI 0회).

## 2026-10-22 v1.25 — 생성 이미지 위 문구 고치기(브라우저 편집기) (Claude Code 맥미니 · 배포 대기, 이커머스 2차 재비교 작업 ⑤, 주인님 A안 승인)
- 완료된 섹션 카드 제목 줄 「✏️ 문구」(「🔄 재생성」 옆) → 편집 창 `components/products/ImageTextEditor.tsx`: 이미지 위를 끌어 사각형 지정(마우스·손가락, `touch-none`) → 덮는 색은 사각형 바로 바깥 픽셀 평균으로 자동(원본 이미지 기준, 바꿀 수 있음) → 새 문구(여러 줄)·글자 크기·색·굵게·정렬 → 「이 부분 적용」을 여러 번 → 「↶ 마지막 수정 되돌리기」 → 「💾 새 버전으로 저장」(JPEG 0.95, 원본 해상도 그대로).
- 저장은 기존 「직접 등록」과 같은 길: `SectionImageGrid.tsx`에서 업로드 처리 본문을 `saveCustomFile(template, file)`로 나눠 파일 선택·편집기 둘 다 사용(본인 폴더 업로드 → `addCustomSectionImageAction`으로 버전 추가). 원본은 버전 목록에 남음. 서버·DB 변경 없음, AI 호출 없음.
- 이미지는 `imageSrc` 주소를 받아(서명 주소로 이동) `createImageBitmap`으로 캔버스에 그림. 글꼴은 기기 한글 고딕(Pretendard·Apple SD Gothic Neo·맑은 고딕·Noto Sans KR 순).
- 한계: 배경이 복잡한 곳은 덮은 자리가 티 날 수 있음(단색·그라데이션 배경에 적합). 글자는 사각형 안 가운데 높이에 맞춰 그림(넘치면 가로로 줄여 맞춤).
- 버전 v1.25(SQL `supabase/migrations/20261022_text_edit_v1_25.sql` — 버전만). 검수: tsc 0, eslint 0. 실제 편집·저장은 배포 뒤 맥미니 크롬에서 시험 계정으로 확인 예정.
- **윈도우 CLI 다음 첫 단계**: SQL `20261022_text_edit_v1_25.sql` → `shop-detail-page` 배포 1회.

## 2026-10-22 ✅ v1.25 배포 (Claude Code 윈도우 — 맥미니 v1.25 이미지 문구 고치기 마무리)
- 맥미니 커밋 `ae1fe84ca`(생성 이미지 위 문구 고치기 — 영역 선택·주변 색으로 덮기·새 문구 쓰기·새 버전으로 저장, AI 호출 없음) 마무리.
- 공용 사본(`store-zip`·`gemini-image-client`·`gemini-image-models`) 일치·tsc 통과 → 배포 READY(`shop-detail-page-eulp5kld0-buylife.vercel.app`) → 운영 DB `programs.version` v1.25(`20261022_text_edit_v1_25.sql`과 같은 버전 갱신만, DB 구조 변경 없음).
- 크롬(메인 크롬): `/products` 화면에 v1.25 표시 확인. **문구 고치기 실제 시험은 맥미니 세션에서 진행 예정**(미확인).
- 비용: Vercel 빌드 1회(붙여 넣은 순서 범위), AI 호출 0회.

## 2026-10-22 ✅ v1.25 문구 고치기 실검수 (Claude Code 맥미니, 크롬, 시험 계정 buylifemall@naver.com)
- 상품 `82deeddc-…` #01 프로모션 배너: 「✏️ 문구」 → 편집 창에 원본 이미지 표시 → 「런칭 특가」 영역을 끌어 지정 → 주변 색으로 덮임 → 「오늘만 특가」 입력·「이 부분 적용」(적용한 수정 1곳) → 「↶ 마지막 수정 되돌리기」로 원본 복귀·저장 버튼 꺼짐 확인 → 다시 적용 → 「💾 새 버전으로 저장」.
- 결과: VERSIONS (2) — 원본 `generated/cp_promotion-….jpg` + 새 버전 `custom/cp_promotion-….jpeg`, 새로 불러와도 유지. 확인 뒤 시험 상품은 원본(버전 1)을 다시 선택해 둠.
- 관찰: 녹색 둥근 배지처럼 글자 뒤에 도형이 있으면 도형까지 바깥 색으로 덮여 배지가 사라짐(설계상 한계, 단색 배경용). 개선 후보: 「덮는 색」 기본값을 사각형 안쪽 가장자리 색으로 고르는 선택지.
- 비용: 없음(AI 호출 0회, 저장소 업로드 1건).

## 2026-10-22 문서 정리 (Claude Code 맥미니, 코드 변경 없음)
- 작업 대기 목록 [`docs/IMPROVEMENT_BACKLOG.md`](docs/IMPROVEMENT_BACKLOG.md) 새로 만듦(필수 6종 중 빠져 있던 문서) — 완료 v1.15~v1.25, 대기 S-22-17(덮는 색 선택지)·여러 장 순서 화면 확인·2026-11-21 정리 확인·Phase 표 정리, GIF 연계, 보류 F2·장면 카피.
- `docs/IMPROVEMENTS.md`: S-22-01~09의 「배포 대기」를 실제 기록(v1.18·v1.19 배포·SQL 적용)대로, S-22-16을 완료로 고치고 S-22-17 추가, §2 옛 백로그 3개에 처리 버전 표시.

## 2026-10-22 v1.26 — 문구 고치기 덮는 색 선택지 + 사용 안내 FAQ (Claude Code 맥미니 · 배포 대기, S-22-17, 주인님 승인)
- 플랜: [`docs/PLAN_20261022_COVER_COLOR.md`](docs/PLAN_20261022_COVER_COLOR.md). v1.25 실검수에서 배지보다 넓게 지정하면 배지까지 바깥 색으로 덮이던 문제.
- `components/products/ImageTextEditor.tsx`: 덮는 색 칸 아래 「바깥 색」「안쪽 색」「💧 찍기」(찍는 동안 영역을 새로 잡지 않고 그 자리 3×3 점 색, 안내 띠·노란 테두리). 자동 색은 평균 대신 가장 많은 색(새 `lib/dominantColor.ts`, 채널당 16단계로 묶음). 원본만 그린 임시 캔버스는 한 번 만들어 재사용(`baseContext`).
- `components/guide/CommerceUsageGuide.tsx`: FAQ 「이미지 속 글자(가격·행사 문구)만 고칠 수 있나요?」(사용법·배지 살리는 법·복잡한 배경 한계).
- 버전 v1.26(SQL `supabase/migrations/20261022_cover_color_v1_26.sql` — 버전만). 검수: tsc 0, eslint 0, `dominantColor` 시험 5/5. 서버·DB·AI 변경 없음.
- **윈도우 CLI 다음 첫 단계**: SQL `20261022_cover_color_v1_26.sql` → `shop-detail-page` 배포 1회. 그 뒤 맥미니 크롬 실검수.

## 2026-10-22 ✅ v1.26 배포 (Claude Code 윈도우 — 맥미니 v1.26 덮는 색 선택지·FAQ 마무리)
- 맥미니 커밋 `7667dc6f1`(문구 고치기 덮는 색 선택지 — 바깥 색·안쪽 색 버튼·💧 이미지에서 색 찍기, 자동 색은 평균 대신 가장 많은 색 + 사용 안내 FAQ) 마무리.
- 공용 사본(`store-zip`·`gemini-image-client`·`gemini-image-models`) 일치·tsc 통과 → 배포 READY(`shop-detail-page-46vyfunhr-buylife.vercel.app`) → 운영 DB `programs.version` v1.26(`20261022_cover_color_v1_26.sql`과 같은 버전 갱신만, DB 구조 변경 없음).
- 크롬(메인 크롬): `/products` 화면에 v1.26 표시, 「셀러 성공 꿀팁 & FAQ」 탭에 「Q. 이미지 속 글자(가격·행사 문구)만 고칠 수 있나요?」 확인. **덮는 색 버튼·💧 실제 시험은 맥미니 크롬에서 진행 예정**(미확인).
- 비용: Vercel 빌드 1회(붙여 넣은 순서 범위), AI 호출 0회.

## 2026-10-22 v1.26 크롬 실검수 → v1.27 💧 찍기 결함 수정 (Claude Code 맥미니 · v1.27 배포 대기)
- v1.26 운영 확인(시험 계정, 저장 없음): 화면 v1.26, 덮는 색 칸 아래 「바깥 색」「안쪽 색」「💧 찍기」 표시. 배지 안쪽만 지정 → 자동·바깥·안쪽 모두 녹색(`#1d6b5b`·`#1e6b5b`) 정상. 💧 찍기 → 노란 테두리·안내 띠 정상, 찍기 모드도 꺼짐.
- **결함**: 💧로 배지 안쪽(원본 색 `#1d6b5d` 확인)을 찍어도 덮는 색이 회색 `#f1f2f1` 그대로. 원인: 찍기는 `onPointerDown`에서 처리했지만 손을 뗄 때 `onPointerUp`이 무조건 작성 중 영역의 덮는 색을 바깥 색으로 다시 계산해 덮어씀. 같은 이유로 영역을 지정해 둔 뒤 끌지 않고 한 번 누르기만 해도 고른 색이 바깥 색으로 돌아갔다.
- 수정(v1.27): `dragMoved` 표시 — 실제로 끌었을 때만 뗄 때 처리(영역 확정·바깥 색 계산). SQL `supabase/migrations/20261022_eyedropper_fix_v1_27.sql`(버전만). 검수: tsc 0, eslint 0.
- **윈도우 CLI 다음 첫 단계**: SQL `20261022_eyedropper_fix_v1_27.sql` → `shop-detail-page` 배포 1회(주인님 승인 후). 그 뒤 맥미니 크롬에서 💧 찍기·저장·원본 복구 확인.

## 2026-10-22 ✅ v1.27 배포 (Claude Code 윈도우 — 맥미니 v1.27 💧 찍기 결함 수정 마무리)
- 맥미니 커밋 `3ddd59df5`(문구 고치기 💧로 찍은 색이 손을 뗄 때 바깥 색으로 다시 덮이던 결함 수정 — 실제로 끌었을 때만 영역 확정) 마무리. 주인님이 빌드 1회 추가 승인(v1.26 승인분은 이미 사용).
- 공용 사본(`store-zip`·`gemini-image-client`·`gemini-image-models`) 일치·tsc 통과 → 배포 READY(`shop-detail-page-adjappfdi-buylife.vercel.app`) → 운영 DB `programs.version` v1.27(`20261022_eyedropper_fix_v1_27.sql`과 같은 버전 갱신만, DB 구조 변경 없음).
- 크롬(메인 크롬): `/products` 화면에 v1.27 표시·FAQ 「이미지 속 글자만 고칠 수 있나요?」 그대로 확인. **💧 찍기·새 버전 저장 실제 시험은 맥미니 크롬에서 진행 예정**(미확인).
- 비용: Vercel 빌드 1회(주인님 추가 승인), AI 호출 0회.

## 2026-10-22 ✅ v1.27 크롬 실검수 — 덮는 색 선택지 완료 (Claude Code 맥미니, 시험 계정) — S-22-17 완료
- 화면 v1.27. 배지보다 넓게 지정 → 자동(바깥) 색 회색 `#f1f2f1` → 「💧 찍기」(노란 테두리·안내 띠) → 배지 안쪽 클릭 → 덮는 색 녹색 `#1d6a5d`, 찍기 모드 꺼짐(v1.26 결함 해결) → 끌지 않고 이미지를 한 번 더 눌러도 녹색 유지 → 흰 글자 「오늘만 특가」 적용(적용한 수정 1곳) → 「새 버전으로 저장」 → VERSIONS (3). 원본(버전 1) 다시 선택, 새로 불러와도 원본 표시.
- `/guide` FAQ 「이미지 속 글자(가격·행사 문구)만 고칠 수 있나요?」 펼침·💧 찍기 설명 확인.
- 관찰: 배지보다 넓게 지정하면 덮은 자리가 각진 녹색 사각형이 됨 → 안내 한 줄 S-22-18(다음 배포 때 함께).
- 비용: Vercel 빌드 2회(v1.26 승인 범위 1회 + v1.27 추가 승인 1회), AI 0회, 시험 저장 1건.

## 2026-10-22 v1.28 — GIF 받기(GIF 자동화 → 섹션) · 섹션 GIF · ZIP 원본 GIF · S-22-18 (Claude Code 맥미니 · 배포 대기, 주인님 승인)
- 플랜: [`docs/PLAN_20261022_GIF_INBOX.md`](docs/PLAN_20261022_GIF_INBOX.md). 2-3 작업(GIF v1.14와 한 쌍).
- 새 `/products/gif-inbox`(`GifInbox.tsx`): GIF 자동화 창이 보낸 GIF를 받아 상품·섹션을 골라 넣음(기존 직접 올리기 경로 그대로). 약속은 공용 기준 코드 `gif-handoff` = `lib/gifHandoff.ts`(사본 `video-to-gif/lib/gifHandoff.ts`, 기준만 고치기).
- 섹션 이미지 GIF 허용(10MB), 섹션 ZIP은 GIF 원본 그대로 `.gif`, 긴 PNG·HTML은 첫 장면(안내 한 줄), GIF 섹션은 「✏️ 문구」 숨김. S-22-18 배지 안내 한 줄(편집 창·FAQ), FAQ에 GIF 항목.
- 버전 v1.28(`lib/version.ts`, SQL `supabase/migrations/20261022_gif_inbox_v1_28.sql` — 버전만). 검수: 메시지 검사 시험 12가지, tsc 0, eslint 0.
- **윈도우 CLI 다음 첫 단계**: SQL → `shop-detail-page` 배포 1회 → (Ready 뒤) `video-to-gif` v1.14 배포. 그 뒤 맥미니 크롬 실검수.

## 2026-10-22 ✅ v1.28 배포 (Claude Code 윈도우 — 맥미니 GIF 받기 마무리)
- 맥미니 커밋 `a2f2378c5`(GIF → 상세페이지 섹션 보내기) 마무리. 공용 모듈 `gif-handoff`(기준 `shop-detail-page/lib/gifHandoff.ts`, 사본 `video-to-gif/lib/gifHandoff.ts`) OK. **배포 순서: 상세페이지 → GIF**(앞 배포 Ready 확인 뒤).
- 배포 전 코드 점검(윈도우): GIF 업로드는 브라우저 → 저장소 직접 올리기(`uploadCustomSectionImage`, 서버 요청 크기 제한 해당 없음), 크기 한도 10MB 한 값(`GIF_MAX_BYTES`), 저장 주소는 기존 직접 올린 섹션 이미지와 같은 방식.
- tsc·로컬 build 통과(`/products/gif-inbox` 경로 생성) → DB `programs.version` v1.28(`20261022_gif_inbox_v1_28.sql`과 같은 버전 갱신만) → 배포 READY(`shop-detail-page-od5o4dmx5-buylife.vercel.app`).
- 크롬(메인 크롬, 관리자 로그인): `/products/gif-inbox` 직접 열기 → 「GIF 받기」 화면과 「GIF 자동화에서 🛍 상세페이지로를 눌러 주세요」 안내·GIF 자동화 열기 링크 표시, 사이드바 v1.28 확인. 실제 보내기·섹션 넣기·ZIP·500px 확인은 맥미니 크롬에서 진행 예정(미확인).
- 비용: Vercel 빌드 1회(이번 묶음 2회 중), AI 0회.

## 2026-10-22 ✅ v1.28 맥미니 크롬 실검수 — GIF 받기·섹션 GIF·ZIP 원본 GIF·S-22-18 (Claude Code 맥미니) — 2-3 완료
- 시험 계정 `buylifemall@naver.com`, 맥미니 크롬(창 폭 500px). 상세 v1.28·GIF v1.14 표시 확인.
- 받는 화면 직접 열기 → 「GIF 자동화에서 「🛍 상세페이지로」를 눌러 주세요」 안내 확인.
- GIF: 화면 안에서 만든 2.5초 시험 영상(1초마다 색·「GIF 0/1/2」) → 변환 98KB. 500px 폭 완료 줄: 크기·「완료 (98 KB)」 한 줄, 버튼 묶음은 아래 줄(v1.13 끊김 해결).
- 실제 마우스로 「상세페이지로」 → 새 탭 `/products/gif-inbox` 열림 → GIF 도착(`보내기시험.gif` 0.10MB, 가로 560, 미리보기 움직임). GIF 창 안내 「보냈습니다…」 표시.
- 상품을 바꾸자 섹션 목록이 그 상품 규격(12단)으로 바뀜. 시험 상품 「시험용 스테인리스 텀블러 500ml」 → 「07. 라이프스타일 컷」 → 「이 섹션에 넣기」 → 「✅ … 넣었습니다」·상품 화면 링크.
- 상품 화면: 그 섹션 그림 = GIF 원본(`GIF89a`, `image/gif`, 100,693바이트), 그 카드에 「✏️ 문구」 없음(다른 일반 섹션은 그대로 1개), 「🎞️ 움직이는 GIF는…」 안내 한 줄.
- 섹션 ZIP(페이지 안에서 받아 목록만, 컴퓨터 저장 없음): `01_프로모션_배너.jpg` + `02_라이프스타일_컷.gif`(100,693바이트, 원본과 같은 크기, `GIF89a`). 세로 롱 이미지: PNG 860×1797 정상(GIF는 첫 장면, 기능 원래대로 본인 폴더에 합친 PNG 1개 저장).
- `/guide` 「💡 셀러 성공 꿀팁 & FAQ」: 「Q. 움직이는 GIF도 섹션에 넣을 수 있나요?」 답, 「Q. 이미지 속 글자…」 답 안의 배지 안내(S-22-18) 확인.
- 미확인: 편집 창 안 배지 안내 문구(코드 확인만), 팝업 차단·로그인 만료 중 보내기(안내 문구는 코드 확인만), 실제 휴대폰.
- 저장된 시험 데이터: 시험 상품 07 섹션 GIF 새 버전 1개(원래 이미지는 버전 목록), 합친 PNG 1개 — 30일 정리 대상. 비용: 이번 검수 AI 0회.

## 2026-10-22 ✅ 여러 장 순서 화면 확인 (Claude Code 맥미니 크롬, 비용 없음)
- 시험 상품 「시험용 스테인리스 텀블러 500ml」(완료 2장: 프로모션 배너 JPG·라이프스타일 컷 GIF). 「라이프스타일 컷」 ↑ 6번 → 맨 위, 새로 불러도 유지(`section_sequence` 저장).
- 섹션 ZIP 번호가 순서를 따름: `01_라이프스타일_컷.gif`(원본 GIF)·`02_프로모션_배너.jpg`. 세로 롱 이미지(860×1797) 맨 위 픽셀이 GIF 첫 장면 빨간색 → 순서 반영.
- ↓ 6번으로 원래 순서 복구 → ZIP `01_프로모션_배너.jpg`·`02_라이프스타일_컷.gif` 확인. 순서 정보는 기본 순서와 같은 목록으로 저장된 상태.
- 관찰: ① 첫 ↑ 직후 로그인 화면으로 넘어감 — 다시 로그인 뒤 같은 동작 10여 번은 정상이고 첫 누름도 저장돼 있어 세션 만료로 판단(결함 아님) ② 저장 중에는 ↑↓가 눌리지 않음(중복 저장 방지, 의도된 동작).

## 2026-10-23 v1.29 — 회원 입장 점검 급한 것 5건 (Claude Code 맥미니 · 배포 대기, 주인님 승인)
- 플랜: [`docs/PLAN_20261023_MEMBER_FIXES.md`](docs/PLAN_20261023_MEMBER_FIXES.md). S-23-01 남은 섹션만 생성·전체 다시 생성은 두 번 누름 / S-23-02 실패 시 「완성」 안 함 / S-23-03 상품 목록 맨 위·매뉴얼 접기 / S-23-06 매뉴얼 별표·개수·버튼 이름 / S-23-07 새 상품 화면 비용 안내.
- 새 `lib/generatePlan.ts`(`sectionsToGenerate`·`statusAfterGenerate`). 버전 v1.29(`lib/version.ts`, SQL `supabase/migrations/20261023_member_fixes_v1_29.sql` — 버전만). 검수: 함수 시험 7가지, tsc 0, eslint 0.
- **윈도우 CLI 다음 첫 단계**: SQL → `shop-detail-page` 배포 1회. 그 뒤 맥미니 크롬 실검수(AI 버튼은 누르지 않음).

## 2026-10-23 ✅ v1.29 배포 (Claude Code 윈도우 — 맥미니 v1.29 마무리)
- 맥미니 커밋 `2601629aa`(남은 섹션만 생성·실패 시 완성 표시 안 함·상품 목록 위로·매뉴얼 문구·새 상품 비용 안내) 마무리.
- 공용 사본(`store-zip`·`gemini-image-client`·`gemini-image-models`) 일치·tsc·로컬 build 통과 → 운영 DB `programs.version` v1.29(`20261023_member_fixes_v1_29.sql`과 같은 버전 갱신만) → 배포 READY(`shop-detail-page-mfavhc7d6-buylife.vercel.app`).
- 크롬(메인 크롬, 시험 계정): `/products` 사이드바 v1.29, 「제작된 상품 목록(총 2개)」이 매뉴얼보다 위, 「프로그램 소개 · 실전 매뉴얼 펼치기」 접힘 확인. 생성 버튼은 누르지 않음 — 남은 섹션 버튼 문구·전체 다시 생성 확인 문구·비용 안내·500px 폭은 **맥미니 크롬 실검수 예정**(미확인).
- 비용: Vercel 빌드 1회(붙여 넣은 순서 범위), AI 호출 0회.

## 2026-10-23 ✅ v1.29 맥미니 크롬 실검수 — 회원 점검 급한 것 5건 (Claude Code 맥미니, AI 버튼 누르지 않음)
- `/products` v1.29: 「제작된 상품 목록」 226px 지점(예전 2699px), 소개·매뉴얼 접힘(`<details>`), 페이지 높이 842px. 펼치면 「▾ … 접기」, 매뉴얼 별표 0·「11」 0·「12개」 4곳·버튼 이름 「[Gemini AI로 상품 소구점 분석하기]」.
- 텀블러(2/12): 큰 버튼 「남은 섹션 10개 생성 (약 $1.01)」, 비용 안내 「남은 10장만 약 $1.34 / $1.01」. 「전체 다시 생성」 실제 마우스 1회 → 「정말 12장 모두 다시 만들까요? 약 $1.21 — 한 번 더 누르면 시작」, 6초 뒤 원래대로, 생성 시작 없음(2/12 그대로). 두 번째 누름은 하지 않음.
- `/products/new`: 분석 버튼 아래 「회원 본인 Gemini 키로 분석 1회(…소액)」, 모델 아래 금액표가 규격 따라 바뀜(15단 $2.01·$1.52 → 9단 $1.21·$0.91).
- 500px: 새 상품·목록 가로 넘침 없음(493px), 목록 288px 지점.
- 미확인: 실패 시 상태(생성해야 재현 — 함수 시험·코드 확인만). 텀블러의 기존 잘못된 「상세페이지 완성」은 다음 생성 때 바로잡힘. 비용: 이번 검수 없음.

## 2026-10-23 v1.30 — 휴대폰·연계 묶음 (Claude Code 맥미니 · 배포 대기, 주인님 승인 「진행해」 — 빌드 1회)
- 플랜 [`docs/PLAN_20261023_MOBILE_LINK.md`](docs/PLAN_20261023_MOBILE_LINK.md).
- S-23-04 `SectionImageGrid.tsx`: 하단 고정 내보내기 줄을 휴대폰 폭에서 한 줄(`flex-row`)·작은 버튼(`py-2.5`, `text-xs`), 큰 버튼 문구는 휴대폰에서 「롱 이미지 병합 받기」(전체 문구는 `title`과 넓은 화면). `bottom-2`/`sm:bottom-4`.
- S-23-05 `ImageTextEditor.tsx`: `createPortal(…, document.body)` — 어떤 겹침 묶음 안에서 열어도 하단 고정 버튼보다 위.
- S-23-08 `ProductAnalyzeForm.tsx`: 상품명 `*`, 저장 때 상품명·관리용 상품명이 모두 비면 「상품명을 입력하거나 AI 분석으로 채운 뒤 저장해 주세요.」, 대표이미지가 없으면 저장 버튼 아래 조건 안내.
- S-23-09: 사이드바 「영상→GIF 만들기 ↗」(`GIF_SENDER_ORIGIN/dashboard`, 새 탭), 섹션 목록 아래 「제품 영상을 움직이는 섹션으로 넣으려면 상세페이지 GIF 자동화 ↗에서 변환한 뒤 「🛍 상세페이지로」…」.
- 버전 v1.30(SQL `supabase/migrations/20261023_mobile_link_v1_30.sql` — 버전만). 검수: tsc 0, eslint(바꾼 4파일) 0. 서버·DB 구조·AI 변경 없음.
- **윈도우 CLI 다음 첫 단계**: SQL → `shop-detail-page` 배포 1회. 그 뒤 맥미니 크롬 실검수.

## 2026-10-23 ✅ v1.30 배포 (Claude Code 윈도우 — 맥미니 v1.30 마무리)
- 맥미니 커밋 `124a7fe62`(휴대폰 하단 버튼 한 줄·문구 고치기 창 `createPortal`·상품명 `*`/저장 조건 안내·GIF 자동화 링크) 마무리.
- 점검: 공용 사본 일치·`tsc`·로컬 `npm run build` 통과 → 운영 DB `programs.version` v1.30(`20261023_mobile_link_v1_30.sql`, 버전만) → `deploy.mjs --go` 배포 Ready `shop-detail-page-4sp0aci7v`, `shop-detail-page.buylife.xyz` 연결.
- 크롬(메인 크롬, 시험 계정): 사이드바 v1.30·「영상→GIF 만들기」(→ `video-to-gif.buylife.xyz/dashboard`) 확인, `/products/new`에 상품명 `*`와 「저장하려면 1. 대표이미지와 상품명(*)이 필요합니다.」 확인.
- 남은 것(맥미니 실검수): 휴대폰 폭 하단 버튼 높이, 문구 고치기 창이 버튼 위에 그려지는지, 섹션 아래 GIF 안내 링크(섹션 있는 상품 필요). AI 버튼은 누르지 않음.
- 비용: Vercel 빌드 1회(승인 범위 안), AI 호출 0회.

## 2026-10-23 ✅ v1.30 맥미니 크롬 실검수 — 휴대폰·연계 묶음 (Claude Code 맥미니, AI 버튼 누르지 않음)
- `/products` v1.30, 사이드바 「영상→GIF 만들기 ↗」 → `https://video-to-gif.buylife.xyz/dashboard`, 새 탭(`_blank`).
- 텀블러 상품: 섹션 아래 「🎞️ 제품 영상을 움직이는 섹션으로 넣으려면 상세페이지 GIF 자동화 ↗…」 링크 같은 주소. 하단 버튼 줄 넓은 화면 88px(기존 문구), **500px 틀 58px·화면의 8.3%**(예전 24%), 문구 「📥 롱 이미지 병합 받기 / 📦 섹션별 ZIP」 한 줄.
- 「✏️ 문구」 → 편집 창이 `body` 바로 아래, 「섹션별 ZIP」 자리의 맨 위 요소가 편집 창(하단 버튼은 어두운 배경 뒤) — S-23-05 해결. 「닫기」로 닫음, 저장 안 함.
- `/products/new`: 상품명 `*`, 저장 버튼 꺼짐 + 「저장하려면 1. 대표이미지와 상품명(*)이 필요합니다.」. 상품명 빈 채 저장 안내는 사진을 올려야 재현돼 코드로만 확인.
- 500px 틀: 새 상품·상품 화면 문서 폭 493px(넘침 없음). 창이 최대화라 iframe으로 측정.
- 비용: 이번 검수 없음(AI 0회, 저장 0건).

## 2026-10-26 ✅ v1.35 — 섹션 「✂ 누끼」 → 바나나 무료 이미지 도구 (Claude Code 윈도우 `claude-win-sdp`, [역할: ecommerce-image])
- 완료된 섹션 카드(GIF 제외) 제목 줄 「✏️ 문구」 옆 「✂ 누끼」 → `https://banana-canvas.buylife.xyz/tools?from=shop-detail` 새 창 → 그 창이 「준비됨」을 보내면 `/api/image`로 받은 섹션 이미지를 넘김(새 공용 모듈 **`nukki-handoff`** 사본 `lib/nukkiHandoff.ts` — 기준 `banana-canvas/src/lib/nukkiHandoff.ts`, 직접 고치지 말 것). 서버·DB·AI 변경 없음. 진행 안내는 카드 안 보라색 한 줄. 이번에는 보내기만(누끼 결과는 회원이 받아 「📤 직접 등록」).
- 함께 나감: 공용 `browser-free-erase` 사본 동기화(`baf4a88e6`, 동작 같음).
- 배포 전 작업 중 표의 agy `shop-detail-page` 줄(「✅ v1.34 완료」)을 주인님 승인(「끝난 것으로 보고 진행」)으로 뺌. 커밋 `6d7575a5f`, 배포 `shop-detail-page-3h85sy7og`. 운영 크롬 확인: 「#01 프로모션 배너」 「✂ 누끼」 → 바나나 새 창에 그림 도착, 이 카드에 「✂ 보냈습니다…」.

## 2026-10-26 ✅ v1.36 — 누끼 결과 되돌려 넣기 (Claude Code 윈도우 `claude-win-sdp`, [역할: ecommerce-image])
- 「✂ 누끼」가 섹션 키를 함께 보내고, 바나나 창의 「↩ 상세페이지에 넣기」 결과(`nukki-handoff` `readNukkiResult`, 바나나 주소·섹션 키·PNG/JPG·10MB)를 받으면 그 섹션에 `saveCustomFile`로 새 버전 저장(원본은 버전 목록). 공용 `browser-free-erase` 사본도 동기화(글자 읽기 모델 항목 추가, 상세페이지는 쓰지 않음). 커밋 `38180d0d9`, 배포 `shop-detail-page-7rl68h9iw`. 운영 크롬: VERSIONS 3→4 저장 확인 후 원본 다시 선택.

## 2026-10-26 ✅ v1.37 — E3 상세페이지 편집 보강 (Claude Code 윈도우 `claude-win-sdp`, [역할: ecommerce-image])
- 플랜 [`docs/PLAN_20261026_E3_EDIT_BLOCKS.md`](docs/PLAN_20261026_E3_EDIT_BLOCKS.md). HTML 상세페이지 블록 편집(↑↓·🗑·그 자리 글 고치기·처음대로, 브라우저에서만)·🚚 배송·교환·환불 안내 카드(브라우저에만 기억, 860px PNG 받기, HTML 끝에 표 블록 넣기)·「📋 HTML 코드 복사」「📝 글만 복사」·✍️ 상품 문구 말투 5종(상품명 후보 3·한 줄 소개·본문·SNS 2, 회원 본인 Gemini 글 1회, 근거 없는 판매량·후기·한정 문구 서버에서 제거).
- 새 파일: `lib/detailBlocks.ts`(배송 안내 정리·표 HTML·말투·위험 문구 거르기), `lib/ai/copyTonePrompt.ts`, `app/api/products/[id]/copy/route.ts`(`checkProgramAccessApi`·본인 키·`user_id` 조건), `components/products/HtmlBlockEditor.tsx`·`ShippingNoticeCard.tsx`·`CopyTonePanel.tsx`. `HtmlExportPanel.tsx`: 편집·복사 버튼, 미리보기 iframe `key`(srcDoc만 바꾸면 크롬이 다시 그리지 않던 문제).
- 서버 저장·DB 변경 없음(배송 안내는 `localStorage` `sdp-shipping-notice-v1`, 주인님 결정 ①). 블록 편집은 `DOMParser`라 브라우저 전용(서버 렌더 금지 — 편집 화면은 버튼을 눌러야 열림).
- 검수: 시험 5개(`node --experimental-strip-types --test scripts/test-e3.mts`), tsc·build, 로컬 크롬(블록 이동·글 고치기·안내 블록·PNG 860×264), 운영 크롬(시험 계정: 쿠팡 HTML 생성 → 블록 10개 → 안내 넣어 11개 → 글 복사, 친근한 말투 문구 — 위험 문구·가격 없음). 커밋 `7be8c9583`, 배포 `shop-detail-page-lkgk3d8zf`, DB v1.37.
- 남은 일(미배포 대기): 사용 안내(/guide) FAQ에 블록 편집·배송 안내·말투 문구 설명 추가, 복사 안내 「글을(를)」 조사 다듬기. 디자인 담당(agy)에게 편집 화면 다듬기 인계.

## 2026-10-26 ✅ v1.38 — E3 편집 화면 고도화 및 이커머스 셀러 스튜디오 스타일 3D 엠보싱 버튼 장착 (Antigravity `agy-win-20261025-ext3d`, [역할: design])
- 디자인 테마: **7. 이커머스 셀러 스튜디오 스타일** 일체화 및 3D 엠보싱 버튼 탑재.
- 컴포넌트 고도화:
  1. `ShippingNoticeCard.tsx`: 접이식 세련화(입력 개수 뱃지·그리드 반응형·포커스 링·3D 다크 버튼 `.btn-3d-slate`). 브라우저 `localStorage` 키 `sdp-shipping-notice-v1` 100% 보존.
  2. `HtmlBlockEditor.tsx`: 블록 행 가독성 향상(2자리 고유 번호 태그·유형별 뱃지·글 요약 말줄임·인라인 텍스트 `onBlur` 편집기). 모바일(375~390px) 터치 타깃 최적화 및 `whitespace-nowrap`/`shrink-0` 줄바꿈 방지.
  3. `CopyTonePanel.tsx`: 5종 말투 칩셋 및 피드백 강화, 3D 셀러 버튼(`.btn-3d-seller`), 전체 묶음 복사 3D 블루 버튼(`.btn-3d-blue`) 장착. Gemini 1회 비용 안내 문구 보존.
  4. `HtmlExportPanel.tsx`: 3D 셀러 생성 버튼, 3D 다운로드 버튼, 고유 `previewKey` 및 `sandbox=""` 격리 iframe 보존, 지연 렌더링 유지.
  5. `globals.css`: 셀러 오렌지 3D 버튼(`.btn-3d-seller` / `.btn-3d-orange`), 인디고(`.btn-3d-indigo`), 슬레이트 다크(`.btn-3d-slate` / `.btn-3d-dark`) 공식 등재.
- 검증 및 배포: 로컬 `npm run build` 통과, Vercel 프로덕션 배포 완료 (`https://shop-detail-page.buylife.xyz`, READY), DB `programs.version` v1.38 동기화.
- 자산 적재: `D:\Antigravity\Design\07_이커머스_셀러_스튜디오_스타일\shop-detail-page` 영구 저장 완료.

## 2026-10-27 이커머스 한 흐름 — 검토 완료·마켓 등록 (Claude Code 윈도우 `claude-win-sdp`, [역할: ecommerce-image])
- 상품 화면 맨 아래 `components/products/MarketRegisterPanel.tsx`: 「✅ 검토 완료」(서버 동작 `setProductReviewedAction`, `requireProgramAccess` + `user_id`, DB `shop_products.reviewed_at`), 검토 뒤에만 마켓별 「○○에 등록하기 ↗」, 회원 본인 등록 기록(`smartstore_register_jobs`, RLS 본인 행·읽기만)에서 등록됨/임시저장됨·상품번호 표시. **마켓 목록은 `lib/markets.ts`** — 쿠팡·11번가·G마켓·옥션 등록기가 생기면 한 줄 추가.
- 목록 카드 「✅ 검토 완료」 배지. 새 상품 화면이 `category` 주소 값을 받음(분석 결과가 있으면 분석 우선). 흐름 띠 사본(`lib/shopFlow.ts`·`components/ShopFlowBar.tsx`) — `?flow=shop`일 때만 보임.
- 배포 `shop-detail-page-5az2ls9nr` Ready(크롬 확인: 검토 저장·유지·등록 버튼·상품번호·흐름 띠). **버전 숫자를 올리지 않고 배포해 화면은 v1.38 — 다음 배포 때 v1.39 + DB(미배포 대기)**.
- **v1.39 배포(같은 날)**: 버전 숫자 맞추기 + 넘어온 카테고리보다 분석 카테고리 우선. `shop-detail-page-3h5v9rlyd` Ready, DB v1.39, 크롬 v1.39 표시 확인. 미배포 대기 없음.

## 2026-10-29 미배포 대기 — 옛 12단 자료 가져오기 정리 (Claude Code 윈도우 `claude-win-sdp`, 역할 ecommerce-image)
- 주인님 「없어 정리하고」「불필요한 과거 연결고리 정리해」: 옛 AI 12단(`detail-page-12p`, 비공개·구독 0건·사용 기록 0건) 자료 이사 통로를 지움 — 상품 목록 「📦 12단 자료 가져오기」 버튼, `/products/import` 화면, `components/products/LegacyImportForm.tsx`, `importLegacyProductAction`(`lib/actions/products.ts`). 함께 쓰던 `uploadImageDirect`·`addCustomSectionImageAction`은 다른 곳에서 계속 사용.
- 검수: tsc·eslint 통과. 배포: 미배포 대기(작은 소스 수정) — 다음 배포 때 버전 +0.01.
- 옛 `detail-page-12p` 폴더·Vercel 프로젝트·도메인 삭제는 주인님 승인 뒤 별도(폐지 규칙: 백업 폴더 + git 태그 먼저).

## 2026-10-29 미배포 대기 — 나노바나나 2.1 표기·비용 정정 (Claude Code 윈도우 `claude-win-sdp`)
- 주인님 「새로 나노바나나 2.1 모델이 나왔어 … 사용할 수 있도록 반영해줘」: 확인 결과 「Nanobanana2」 선택지는 2026-10-17부터 이미 `gemini-nano-banana-2.1`(공용 `nanoBananaModels.ts` 등급 `nanobanana-2-2k`, 기준 ai-image-studio)로 호출 중 → 화면 이름만 「Nanobanana 2.1(가성비)」로, 장당 비용을 예전 값 $0.101 → 공식가 $0.0504(2K)로 정정(`lib/ai/imageModels.ts`, 매뉴얼 `CommerceUsageGuide.tsx` FAQ). 기본값(Pro)은 그대로.
- 검수: tsc. 배포: 미배포 대기 — 위 12단 정리와 함께 다음 배포(v1.40).

## 2026-10-29 v1.40 배포 — 위 두 미배포 대기분(12단 가져오기 삭제·나노바나나 2.1 표기/비용) 함께 내보냄
- 배포 `shop-detail-page-izoi9n7fk` Ready, DB v1.40(배포 도우미 `--set-version`), 승인 빌드 1회. 로컬 build 통과. 로그인된 화면 확인은 주인님 브라우저(작업 크롬은 이 사이트 로그아웃 상태).
- 옛 `detail-page-12p` 폐지: 백업 `D:/Antigravity/AIMaster_backup/retired-programs/detail-page-12p-20261029`(41개 파일), 태그 `retired/detail-page-12p-20261029`, 저장소 폴더 삭제. Vercel 프로젝트 `detail-page-12p`(도메인 `detail-12p.buylife.xyz`) 는 **지우지 않고 백업으로 유지**(주인님 2026-10-29 「삭제가 아니라 백업이야」). DB 프로그램 줄은 비공개 그대로(기록용).

## 2026-10-31 미배포 대기 — 마켓 등록에 쿠팡 추가 (Claude Code 윈도우 `claude-win-sdp`)
- `lib/markets.ts` 쿠팡 항목·`pickCoupangResult`·상태 라벨, `MarketRegisterPanel`, 상품 화면이 `coupang_ops_jobs`(RLS 본인 행) 최근 상태 표시. tsc 통과. 다음 배포 때 v1.41로 함께 내보내고 크롬 확인.

## 2026-11-06 v1.42 배포 확인·DB 버전 맞춤 ([역할: ecommerce-image] `claude-win-sdp`)
- 다른 세션 커밋 `98c54b278`(「하이퍼 이커머스 셀러 스튜디오」 전면 리뉴얼, 파일 10개)이 16:40께 운영 배포됨(Vercel `shop-detail-page-3l5gu4djr` Ready)인데 DB `programs.version`이 v1.41로 남아 있어 `deploy.mjs --version-only --set-version`으로 v1.42, 비교표 2곳 v1.42(`c3b7a1bb3`).
- `docs/PENDING_DEPLOYS.md` 「내보낸 기록」 줄은 넣지 못함 — 작업 파일에 여러 세션의 미커밋 줄이 섞여 있고 HEAD 줄 일부가 빠져 있어, 커밋하면 남의 기록을 되돌릴 위험(충돌로 중단). 배포한 세션이 기록하거나 다음 정리 때 추가.
- 미확인: 리뉴얼 화면의 운영 동작(상품 만들기·검토·🛒 마켓 등록 연결).

## 2026-11-13 v1.43 배포 ([역할: ecommerce-image] `claude-win-sdp`)
- 11번가 등록기 v1.05와 묶음 배포(주인님 「진행해」): Vercel `shop-detail-page-4iuntur7m` Ready, DB v1.43, 비교표 v1.43. 아래 「마켓 등록에 11번가 추가」 + 저장공간 위젯 한 줄(`app/layout.tsx`)이 함께 나감.

## 2026-11-11 (v1.43에 포함) 마켓 등록에 11번가 추가 (Claude Code 윈도우 `claude-win-sdp`, 역할 ecommerce-image)
- `lib/markets.ts`에 「🟠 11번가」 한 줄(`https://elevenst-register.buylife.xyz/products/<id>?flow=shop`) + `pickElevenstResult`(기록 표 `elevenst_register_jobs`의 registered → 「등록됨」, stopped → 새 상태 「등록됨·전시중지」), 상품 화면에서 결과 읽기(`app/(dashboard)/products/[id]/page.tsx`). tsc·build 통과.
- **11번가 등록기 4단계(실제 보내기) 배포와 같은 묶음으로 배포**(그 전에는 버튼이 검사까지만 되는 화면으로 감). 버전·DB는 배포 때 +0.01. 플랜 `elevenst-register/docs/PLAN_20261111_DETAIL_PAGE_LINK.md`.

## 2026-11-13 v1.44 배포 — 메이커 P2 상품 대표사진 칸 ([역할: ecommerce-image] `claude-win-blog`)
- 상품 목록 「🛍 대표사진 일괄 만들기」(`components/products/MainPhotoBatch.tsx`) → 바나나 합성 → `shop_products.main_image_url`·`main_image_urls`(마이그레이션 `20261113_main_photo_v1_44.sql`, 운영 적용)에 새 버전 저장, 원본 `source_image_url` 보존. 기록 `lib/actions/mainPhoto.ts`, 규칙 `lib/mainPhoto.ts`(시험 `node --test tests/`), 공용 사본 `lib/productPhotoHandoff.ts`(기준 바나나).
- 함께: 로그인 정책 2건(로그아웃 이 브라우저만·서버 로그인 기기 정보). 배포 `shop-detail-page-agt903lj2` Ready, DB v1.44. 운영 실물: 백팩 상품 반환 저장 → 11번가 첫 이미지 → 「원본으로」 복구.
- 남은 것: 저장 용량 사전검사(policy 검토), 화면 디자인(agy). 상세 [`docs/IMPROVEMENT_HANDOFF_20261113_MAKER.md`](docs/IMPROVEMENT_HANDOFF_20261113_MAKER.md).

## 2026-11-14 (미배포 대기) — 「🎬 쇼츠로 만들기」 ([역할: ecommerce-image] Claude Code 윈도우 `claude-win-sdp`)
- 주인님 「순서대로 진행해」(보류 목록 네 번째 「상세페이지와 쇼츠 연결」). 받는 쪽 `shorts-onestop-studio` v1.52가 준비돼 있어 보내는 쪽만 만듦.
- 상품 화면 마켓 등록 영역 아래 `components/products/ShortsHandoffCard.tsx` → `https://shorts-onestop-studio.buylife.xyz/topic#product-name=…&product-point=…&product-offer=…&product-from=AI 상세페이지 자동화&product-id=<상품 id>` 새 창(`lib/shortsLink.ts`). 장점 = 핵심 특징 앞 3줄(글머리표·「3.」 번호만 지움), 혜택 = **할인가가 있을 때만**(정가보다 낮으면 「정가 → 할인가」, 원화만), 도매가·원가·재고는 넘기지 않음, 주소 # 뒤라 서버 기록에 안 남음. **상품 사진은 넘기지 않음** — 쇼츠 2단계(자료함 원본 참조) 뒤에 `product-image` 추가.
- 형식은 받는 쪽 `productShorts.ts`와 같게 여기서 만듦(프로그램끼리 코드를 불러오지 않음) — 시험 `tests/shortsLink.test.mjs`가 받는 쪽 `readProductHandoff`·`readProductExtra`로 다시 풀어 맞는지 확인(한쪽 형식을 바꾸면 이 시험이 깨짐).
- 검사: `node --test tests/` 8개(새 3개)·tsc·build. **화면 확인 전** — 다음 상세페이지 배포(버전 +0.01) 뒤 ego로 버튼 → 쇼츠 화면에 상품 정보 채워지는지(대본 만들기는 누르지 않음).

## 2026-11-14 (미배포 대기) — E2-4 검색 태그 받기 ([역할: ecommerce-image] `claude-win-sdp`)
- 상품소싱 「상품명·태그 초안」 → 새 상품 화면 주소 `tags`(쉼표, 최대 10) → 폼 「검색 태그」 칸(넘어왔을 때만 보임) → `shop_products.search_tags`(text[], 10개 제한 검사, 운영 DB 적용 완료 `supabase/migrations/20261114_search_tags_e2_4.sql`). 정리 규칙 `lib/searchTags.ts`(시험 `tests/searchTags.test.mjs`). 스마트스토어 등록기가 처음 값으로 씀. 시험 10·tsc·build. 커밋 E2-4.

## 2026-11-17 v1.47 ✅ 배포 — 바나나 연결 저장 확인 약속(ECOM-17) (Claud(ecommerce) `claude-win-sdp` [역할: ecommerce-image], 주인님 「상세페이지 먼저 배포해」)
- `components/products/MainPhotoBatch.tsx`: 바나나 결과를 저장한 뒤 보내는 응답에 받은 `resultId`(있을 때만)·`settingsVersion`을 되돌림, 저장 중 예외(`.catch`)에도 실패 응답. 공용 사본 `lib/productPhotoHandoff.ts`는 기준 `banana-canvas/src/lib/productPhotoHandoff.ts`에서 `--module product-photo-handoff --sync`(직접 수정 금지). 커밋 `60860337b`, 버전 `0e418bab9`.
- 운영 바나나 v1.48과 함께 써도 동작 변화 없음(옛 바나나는 resultId를 안 보내 응답에서 생략). 바나나 v1.49를 이 다음에 배포해야 「확인 필요」 없이 정상.
- 배포 `shop-detail-page-6esxwz43i` Ready, DB v1.46→v1.47, 로그인 화면 200, ego(관리자 세션) 상품 화면 v1.47·위젯 확인. 배포 직후에는 실제 저장 응답 왕복이 미검수였음 → 같은 날 아래 줄에서 검수 완료로 해소.
- 2026-11-17 운영 실저장 왕복 검수 ✅(주인님 「진행해」, ego, 시험 계정 `buylifemall@naver.com`): 상세 「대표사진 일괄 만들기」→ 시험용 텀블러 1개 → 바나나 v1.49 새 창 상품 1개 수신·첫 미리보기 → 합성 1/1·「반환 완료 ✓」1·확인 필요 0·응답 대기 0 → 상세 줄 「저장됨」·DB main_image_url 저장 확인 → 같은 설정 재합성은 다시 보내지 않음(저장 1 유지) → 「원본으로」로 복원·DB main_image_url 비움 확인. AI·빌드 비용 0. 남은 미검수: 실기기.

## 2026-11-20 (미배포·운영 DB 미적용) — 상품의 쇼츠 참조 저장 쪽 로컬 후보 (Claud(ecommerce) `claude-win-sdp` [역할: ecommerce-image], MOV-20261119-01-ECOM-RECEIVER-IMPLEMENT A1 `6da8e5d8e` → A2)
- 배경: AI 쇼츠 원스톱에서 유튜브에 올린 쇼츠를 이 상품에 되돌려 붙이는 연결(영상 담당 계약 `.ai/results/MOV-20261119-01-RECEIVER-CONTRACT-CC-MOVIE-01.md`). 주인님 승인 2026-11-20 「DB 표 추가 승인할게 진행해」(새 표 1개).
- **지금 저장소에 있는 것은 표 SQL과 서버 내부 저장 함수뿐이다(A2, Master msg_51c90dbb99f9).** 화면·공개 서버 동작·상품 화면 표시는 없다. 회원에게 보이는 변화 0.
  - 보류 이유 1: 원스톱의 `Cross-Origin-Opener-Policy: same-origin`(`shorts-onestop-studio/next.config.ts`) 때문에 원스톱이 연 창과의 연결이 끊긴다(맥미니 검수).
  - 보류 이유 2: 원스톱의 영상 기록은 회원이 고칠 수 있어 **유튜브 소유·현재 공개 상태의 증거가 아니다**(맥미니 검수). 그래서 「공개」「내 영상」처럼 단정하는 표시를 만들지 않는다.
- 새 표 SQL `supabase/migrations/20261120_product_videos.sql` — `shop_product_videos` = **회원이 자기 상품에 적어 둔 영상 참조**(외부 소유·공개 보증 없음). 정책 2개(본인 행 읽기 + 본인 상품일 때만 넣기), 고치기·지우기 정책 없음, `unique(user_id, product_id, video_id)`, 예약 없는 비공개 거절, 상품 삭제 시 함께 삭제. **운영 DB 미적용**(순번은 Master).
- 규칙 `lib/productVideo.ts`(검사 `checkVideoInput`, 서버 순서 `attachVideo` — 다시 검사 → 본인 상품 확인 → 저장) · 서버 내부 함수 `lib/productVideoStore.ts` `saveProductVideo(supabase, userId, raw)`(`server-only`, **공개 서버 동작 아님**, 부르는 곳 없음 — 들어오는 길이 정해지면 그 서버 코드가 권한 확인 뒤 회원 세션 연결을 넘겨 부른다. 관리자 키 연결을 넘기지 말 것).
- 시험: `node --test tests/` 24개(새 `productVideo.test.mjs` 4개 + 격리 DB `productVideoRls.test.mjs` 6개). 격리 DB 시험은 내장형 Postgres(PGlite)를 **저장소 밖에** 설치하고 `PGLITE_MODULE=<…/pglite/dist/index.js>`로 알려 줄 때만 돈다(없으면 건너뜀). tsc·eslint 통과. 버전 미상향.
- 남은 일: 송수신 계약 확정(들어오는 길·무엇을 보여 줄지) → 그 길과 표시 구현 → 운영 DB 적용 → 배포(v+0.01) → 실화면. 실제 동시 접속 중복(연결 2개)은 내장형 DB가 연결 하나라 미검증(unique 제약으로 방어).

## 2026-11-20 (미배포 대기) — sharp 보안 패치 0.33.5 → 0.35.5 (Claud(ecommerce) `claude-win-sdp` [역할: ecommerce-image], 자체 착수 Master 통지 `msg_623929362c2c`)
- 이유: 서버 라우트 3곳(`app/api/image`·`products/[id]/export`·`export-zip`)이 회원이 올린 이미지를 `sharp`로 해독하는데 0.33.5에 높음 등급 공지 3건(`GHSA-f88m-g3jw-g9cj` libvips · `GHSA-rgj7-g3m4-5g8c` libheif · `GHSA-wq5f-xc86-pv6w` librsvg, 수정 0.35.5). 바꾼 것은 `package.json` 「sharp」 한 줄과 잠금의 sharp·`@img/*`(색상 보조 `color` 계열 4개 → `@img/colour`)뿐, 코드 변경 0. 검사: tsc 0 · `node --test tests/` 통과 · 세 라우트와 같은 호출을 합성 이미지로 실행(860px JPEG·세로 합치기 PNG·mozjpeg·WebP 입력) 정상. **로컬 `next build`·Vercel 운영 빌드·실화면은 미확인**, 버전은 배포 때 한 번. sharp 0.35는 Node 20.9 이상 필요. Next 14.2.35 자체 공지(같은 계열 수정판 없음)는 별도 사안.

## 2026-11-20 ✅ v1.48 배포 — sharp 보안 패치만 (Claud(ecommerce) `claude-win-sdp` [역할: ecommerce-image], 주인님 「진행해」 빌드 1회, Master 지시 「운영 트리 + sharp만」)
- 배포 소스는 **고정 사본**: 운영 v1.47 트리(`0e418bab9`) + `b127e0042`의 `package.json`·`package-lock.json` + 버전 한 줄(`073b4410d`). 저장소 밖에서 조합해 운영 트리와 다른 파일이 정확히 3개임을 확인, 사본에서 `npm ci`·tsc·로컬 build 통과 뒤 `shop-detail-page-5wctig2ui` Ready, DB v1.48. **지금 master HEAD에는 상품 영상 코드(`6da8e5d8e`·`cb8e2230e`)가 있지만 운영에는 나가지 않았다** — 다음 배포 때 `--from-head`를 쓰면 함께 나가므로, 그 코드의 검수·운영 DB 표 적용 여부를 먼저 확인할 것. 운영 확인(ego, 시험 계정, AI 버튼 누르지 않음): `/api/image?…&w=860` JPEG 860×860, 섹션 ZIP(jpg·gif·webp 3개), 긴 PNG 860×3326 모두 정상 → 리눅스 런타임 sharp 0.35.5 동작 확인. 시험 상품 폴더 `merged/`에 PNG·ZIP 1개씩 저장됨(30일 정리 대상). 남은 사안: Next 14.2.35 자체 공지(같은 계열 수정판 없음, 팀 결정 대기).

## 2026-11-20 (미배포 대기) — 쇼츠 넘기기 주소 이모지 경계 오류 수정 `9243d0edd` (Claud(ecommerce) `claude-win-sdp`, Master `msg_0b933c823983`)
- `lib/shortsLink.ts` `clean()`이 길이 제한으로 이모지 가운데를 자르면 반쪽 글자가 남아 `encodeURIComponent`가 `URIError`로 멈추던 것(원스톱 조사 `dc52806a9` H8) — 자른 뒤 짝 없는 반쪽 글자를 뺀다. 길이 단위·제한(이름 100·장점 60·혜택 80)은 받는 쪽과 같고 그대로. 시험 3개 추가(수정 전 코드는 3개 모두 `URIError`로 실패 확인). **다음 배포 주의**: HEAD에는 미검수 상품 영상 코드가 있으므로 v1.48처럼 고정 사본으로 낼지 Master 결정.

## 2026-11-22 (미배포·운영 DB 미적용) — 원스톱 쇼츠 받는 화면·붙이기·상품 화면 목록 (Claud(ecommerce) `claude-win-sdp` [역할: ecommerce-image], MOV-20261119-01-ECOM-RECEIVER-UI, 착수 보고 msg_b7fa12a47ff0)
- 영상 담당 요청(msg_36860ece8069, `docs/IMPROVEMENTS.md` 끝) 1~3. 계약 `.ai/results/MOV-20261119-01-RECEIVER-CONTRACT-CC-MOVIE-01.md` A6.
- `/products/video-inbox?item=<원스톱 항목>&video=<영상 번호>` 확인 카드(저장 0) → 「🛍 이 상품에 붙이기」 → `attachProductVideoAction`(권한 → 주소 검사 → 회원 세션으로 원스톱 행 재조회 → `saveProductVideo`) → 상품 화면 「🎬 붙인 쇼츠」(`ProductVideos`, 본인 행·예약 전 링크 숨김). 유튜브 조회·관리자 키 0, 내보내기·복사·마켓 등록에는 섞지 않음.
- 시험 43개 중 실패 0(격리 DB 6개 건너뜀), tsc·eslint·로컬 build 통과. 버전 미상향.
- **다음 배포 주의**: 운영 DB에 `supabase/migrations/20261120_product_videos.sql`이 적용돼야 붙이기가 저장된다(주인님 승인 필요). 적용 전에 배포해도 상품 화면은 그대로(목록은 빈 값으로 숨김). 받는 화면이 배포되면 영상 담당께 알려 원스톱 `PRODUCT_INBOX_ENABLED`를 켜고 시험 계정 왕복 검수.

## 2026-11-22 ✅ 상품 쇼츠 받는 화면 운영 반영 — 운영 DB 표 적용 + 배포 `shop-detail-page-ouugrcorl` (Claud(ecommerce) `claude-win-sdp`, 주인님 채팅 승인·Master msg_362f564a5f27)
- 운영 DB(`esgxyikcnnvmlhygjkth`): `20261120_product_videos.sql` 1회 적용(마이그레이션 이름 `shop_product_videos_20261120`) → 권한 정책 켜짐, 정책 2개(읽기·넣기), 고치기·지우기 0, 행 0.
- 배포는 **고정 사본**: 운영 v1.48 소스(`0e418bab9` 트리 + `b127e0042` 패키지 + `073b4410d` 버전)에 상품 영상 3커밋(`6da8e5d8e`·`cb8e2230e`·`f132cc4c8`) 파일만 얹음. **이번에 나가지 않은 미배포 대기**: 업로드 전 저장공간 확인(`f3576d6a0`·`fc4695bec`), 섹션 이미지 소유 확인(`69b50d2d2`·`5b89ea692`), 쇼츠 넘기기 이모지 수정(`9243d0edd`) — 다음 배포 때 함께.
- 버전은 Master 지시로 올리지 않음(화면·DB 모두 v1.48). 사본 tsc·build 통과, 운영 `/products/video-inbox` 비로그인 → 로그인 화면(쿼리 유지) 확인. 남은 것: 원스톱 링크 켜기·배포(영상 담당) 뒤 시험 계정 왕복 검수.

## 2026-11-23 ✅ 쇼츠 붙이기 운영 왕복 검수 통과 + 원화 기호 수정(미배포) (Claud(ecommerce) `claude-win-sdp`, [역할: ecommerce-image])
- 맥미니 CX-QA-01 실제 화면(`.ai/results/MOV-20261119-01-MAC-ROUNDTRIP-CX-QA-01.md`, 961478fa7): 정상·상품 화면 표시·중복·390px 통과. 운영 DB 읽기 대조: 01:37:35 0행 → 첫 클릭 01:40:37 → 저장 01:40:41.746 → 중복 클릭 01:41:32 → 01:42:13에도 1행, 저장 시각은 첫 클릭 직후 그대로. 상품·영상·출처 항목·일부 공개 일치, 세 기록의 소유자는 모두 시험 계정.
- 미실행: 로그아웃 상태에서 로그인 뒤 복귀(비로그인 307·쿼리 유지까지만 확인), 권한 없는 계정, 실기기 휴대폰.
- **미배포 대기 추가** `5bdd55254`: DB 통화 기본값 `₩`를 쇼츠·쓰레드 넘기기가 원화로 보지 않아 할인가가 빠지거나 외화처럼 나가던 것. 통화를 비교할 때는 `KRW`와 `₩`를 모두 원화로 볼 것. 시험 49/49·tsc·eslint 통과.
- 시험 영상 `UJDJnEsKTdM`(일부 공개)과 붙인 기록 1행은 남겨 둠(기록 지우기 기능 없음).
- **작업 교훈(2026-11-23)**: `docs/HANDOFF.md`에 남의 미커밋 줄이 있는 채 `safe-commit`으로 맨 위에 항목을 넣자 「HEAD + 내 변경 덩어리」 방식으로 병합되며 바로 앞 세션 항목 5줄이 중복됐다(`8478cfcd5` → `11a76db3b`로 중복만 제거). 도우미가 이 안내를 출력하면 푸시·보고 전에 `git show`로 들어간 줄을 전부 확인할 것. `docs/ERROR_LESSONS.md`는 남의 미커밋이 있어 Master께 옮겨 적기를 요청.

## 2026-11-23 (미배포) v1.49 배포 후보 `d3e199f94` 준비 (Claud(ecommerce) `claude-win-sdp`, [역할: ecommerce-image])
- 묶음: 원화 기호 할인가 `5bdd55254` · 이모지 경계 `9243d0edd` · 섹션 이미지 소유 확인 `69b50d2d2`·`5b89ea692` · 업로드 전 저장공간 확인 `f3576d6a0`·`fc4695bec` · 그 사전 검사 실패 처리 `d3e199f94`. DB 변경은 버전 숫자뿐.
- 결함 수정: 사전 검사 서버 동작이 거부되거나 값 없이 끝나면(Next 14: 네트워크·5xx·배포 교체·redirect) 예외로 「올리는 중」에서 멈추던 것 → 안내 문구로 돌려줌. 시험 `tests/uploadPrecheck.test.mjs`는 업로드 함수 원본을 부른다. **서버 동작 반환값은 undefined일 수 있다고 보고 처리할 것.**
- 확인: 저장소 밖 사본 시험 55/55·tsc·build, 운영 DB `member_storage_check` 인자·실행 권한, 기존 직접 등록 주소 5/5와 템플릿 키 36/36이 새 소유 검사 형식에 맞음, 할인가 있는 상품 4/4가 `₩`.
- 배포 방법: `d3e199f94`의 `git archive` 고정 사본 + 버전 한 줄. 상품 영상 코드는 이미 운영에 있으므로 빼낼 파일이 없다. `public/ort`는 git에 없고 `prebuild`(`scripts/copy-ort.mjs`)가 만든다.
- 미실행: 독립 검수, 실제 업로드 화면. 배포 뒤 시험 계정으로 섹션 업로드 1회·쇼츠 넘기기 할인가 확인.

## 2026-11-23 ✅ v1.49 배포 (Claud(ecommerce) `claude-win-sdp`, [역할: ecommerce-image])
- 주인님 「배포 승인」(요청함 `fc6fc646` 닫음) 빌드 1회, `shop-detail-page-q9fb8nwc7` Ready · DB v1.49. 배포 소스 = `d3e199f94` `git archive` 사본 + `lib/version.ts` 한 줄(사본과 커밋 트리 대조 일치).
- 묶음: 원화 기호 할인가 `5bdd55254` · 이모지 경계 `9243d0edd` · 섹션 이미지 소유 확인 `69b50d2d2`·`5b89ea692` · 업로드 전 저장공간 확인 `f3576d6a0`·`fc4695bec` · 사전 검사 실패 처리 `d3e199f94`.
- 운영 확인(ego 시험 계정): 사이드바 v1.49, 시험 상품 섹션 2번 직접등록 1장 정상 표시(버전 1개 추가), 쇼츠 링크에 「정가 19,900원 → 할인가 15,900원」 포함.
- 미실행: 독립 검수(Master 요청 중), 권한 없는 계정·휴대폰 실기기.
