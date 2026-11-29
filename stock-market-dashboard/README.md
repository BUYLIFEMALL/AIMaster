# AI 주식분석 자동화 (`stock-market-dashboard`, slug `ai-stock-analysis`)

업종 흐름과 관심종목 조건을 **사실만** 보여 주는 주식 시황 작업실이다. 매수·매도 판정, 목표가, 추천은 넣지 않는다.
결정 근거: 루트 `docs/analysis-stock-20261128/PLAN_20261128_STOCK_PROGRAM.md` §0(D1~D9)·§8.

## 지금 상태 — 웹 뼈대 1단계 (v1.01, 후보)

- **독립 Next 앱**(루트 규칙 「Platform-hub」): 이 폴더가 앱 루트다. 기존 순수 계산(`src/lib/*.mjs`, `src/data/*.mjs`)과 시험(`tests/*.test.mjs`)을 같은 `src/`에 두고 그대로 쓰기 위해서다(`web/` 하위 폴더로 두면 `turbopack.root` 바깥 import가 된다).
- 화면은 합성 안내 1개(`/dashboard`)뿐이다. 자료를 불러오지 않는다.
- **합성 미리보기 `public/*.html`은 그대로 둔다.** `npm run preview`(127.0.0.1 전용)로 연다. 그 파일들은 `../src/lib/*.mjs`를 import하므로 Next 서버에서 직접 열면 동작하지 않는다. 앱 화면으로 옮기는 일은 별도 단계에서 한다.
- 고지(루트 0번 규칙): `NOTICE`, `public/ai.txt`, `public/robots.txt`.

## 재사용한 것

| 부분 | 출처 |
|---|---|
| 이용 권한 판정 `src/lib/programAccess.ts` | 루트 규칙 사본(`markdown-studio`와 같은 파일, 고치지 않음) |
| `src/lib/access.ts` (`requireProgramAccess`·`checkProgramAccessApi`) | `markdown-studio`, slug만 `ai-stock-analysis` |
| 로그인 상태·Supabase 연결 `src/proxy.ts`, `src/lib/{auth,config}.ts`, `src/lib/supabase/*`, `src/lib/utils/phone.ts`, 로그아웃·setup | `markdown-studio` |
| 로그인 화면·셸·사이드바 틀 | `four-cut-comics` (사이드바 메뉴만 주식용) |
| 767px 이하 위쪽 ☰ 메뉴 | 루트 규칙 19번(마크업과 CSS 한 세트) |

의존성 버전은 두 참고 프로그램과 같다(`package.json`). Tailwind·AI SDK는 쓰지 않는다.

## 환경변수

기존 AIMaster Supabase 플랫폼 인증 값만 쓴다(참고 프로그램과 같은 이름). 환경 파일(`.env*`)은 저장소에 두지 않고(`.gitignore`), 값 등록은 승인 뒤 로컬 `.env.local`·Vercel에서 한다. 값이 없으면 모든 화면이 `/setup`으로 간다.

| 이름 | 자리표시 값 | 쓰는 곳 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project>.supabase.co` | 로그인 상태·권한 판정 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (또는 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | `<공개 키>` | 브라우저·서버 로그인 |
| `SUPABASE_SERVICE_ROLE_KEY` (또는 `SUPABASE_SECRET_KEY`) | `<서버 전용 키>` | 권한 표 조회(`createAdminClient`, 서버에서만) |
| `NEXT_PUBLIC_MAIN_SITE_URL` (선택) | `https://www.buylife.xyz` | 권한 없음 안내 주소(없으면 이 값) |

운영자 공시 키 `OPENDART_API_KEY`(서버 전용, Production·Sensitive)는 이름만 정해 두었고 아직 등록·사용하지 않는다.

## 배포

다른 서브프로젝트와 같이 자체 Vercel 프로젝트(`ai-stock-analysis`)에 `vercel deploy --prod`. **아직 프로젝트가 없고 배포하지 않았다.** 배포 설정 파일(`vercel.json`)도 배포 작업 때 만든다.
메인 DB `programs`에 `ai-stock-analysis` 행이 없으면 권한 판정이 관리자까지 막는다(`not_found`). 등록은 Master·주인님 승인 뒤.

## 남은 일

1. 합성 미리보기 세 화면(S3·S1·S4)을 앱 화면으로 옮기기(계산은 그대로 import)
2. `programs` 등록 SQL(`supabase/migrations/`), Vercel 프로젝트, 도메인
3. 공용 공시 목록(D8, 운영자 키) · 회원 본인 키 연결 · 크롬 확장(D9, 상가·토지 확장 구조 복사)
