# STOCK-WEB-SCAFFOLD-LOCAL-CANDIDATE — 주식 웹 앱 뼈대 1단계 격리 후보 (CC-STOCK-01, 2026-11-29)

- 배정: Master `msg_3ed00a6f95aa`. 계획: `.ai/results/STOCK-WEB-SCAFFOLD-PREFLIGHT-CC-STOCK-01/RESULT.md`(SHA256 `a4a22f52…`, 미스테이징).
- **격리 후보만 만들었다.**
  - 공용 저장소에서 한 일은 `git apply --check`(읽기)와 이 결과 폴더에 파일 두 개를 쓴 것뿐이다(미스테이징).
  - 공용 Git·인덱스 쓰기 0, 패키지 설치 0, 실제 키 0, `.env*` 파일 0, Supabase 연결 0, 실데이터 0, DB 등록 0, Vercel 0, 빌드·배포 0, D9 확장 0.
- 격리 사본: `D:/PDS/_tmp/stock-web-scaffold`(Sub에서 `\\GT1_MEGA\d\PDS\_tmp\stock-web-scaffold`).
  - 공용 작업 파일 36개를 바이트 그대로 복사했다. 사본 저장소는 `core.autocrlf=false`이다.
  - 커밋: base `de4a527` → `e3053b4` → `5b0dfab`(package.json CRLF 보존).

## 1. 기준과 패치

| 항목 | 값 |
|---|---|
| 기준 HEAD | `9969d6463fa2349e25c649543af7c4f8fa097384` (주식 폴더 작업 파일 36개 = HEAD, `38e1b20fd` 이후 주식 변경 커밋 0) |
| 패치 | `.ai/results/STOCK-WEB-SCAFFOLD-LOCAL-CANDIDATE-CC-STOCK-01/stock_web_scaffold_stage1.patch` |
| SHA256 | `3d4033d2bb8800d25a85214264e4e1a1029103ed427193a5bd1bbb444df95c86` |
| 크기 | 32 files, **+793 −0** (새 파일 30, 기존 2개는 줄 추가만) |
| 공용 저장소 `git apply --check -v` | 통과(종료코드 0, 오류 줄 0) |

## 2. 경로·blob (후보, 모두 `stock-market-dashboard/` 아래)

blob은 **Git LF 기준**(공용 저장소가 커밋 때 저장하는 값, `tr -d  | git hash-object --stdin`). 기준 blob은 공용 HEAD와 같다(`AGENTS.md` `361d38a47e`, `package.json` `18d7015768`). 참고 원본 작업 파일이 CRLF라 사본 바이트가 CRLF인 10개(`AGENTS.md`·`package.json`·`src/lib/{access,auth,programAccess}.ts`·`src/lib/supabase/*` 4개·`src/lib/utils/phone.ts`)는 바이트 해시가 다르다 — 예: `programAccess.ts` 바이트 `24e11160fb` / LF `2ed29679f2`.

| 경로 | 기준 blob | 후보 blob | 줄 | 출처 |
|---|---|---|---|---|
| `AGENTS.md` | `361d38a47e` | `cf963a346c` | +9 | 「웹 뼈대 1단계」 절 + 변경 기록 한 줄(CRLF 유지) |
| `package.json` | `18d7015768` | `c47408e345` | +18 | `dev`·`build`·`start` + 의존성(§3). `test`·`preview`·`type: module`·`version 0.4.0` 그대로, CRLF 유지 |
| `.env.example` | 새 파일 | `d3bb984016` | +5 | markdown-studio 그대로(Supabase 플랫폼 인증 이름 3개, 값 없음) |
| `.gitignore` | 새 파일 | `568300cc6f` | +8 | markdown-studio에서 `public/fonts/` 한 줄만 뺌 |
| `README.md` | 새 파일 | `bbf4311048` | +39 | 설계 이유·재사용·환경변수·배포·남은 일(루트 규칙) |
| `next.config.ts` | 새 파일 | `bc1f27d857` | +14 | markdown-studio에서 글꼴 캐시 줄 뺌. `turbopack.root`를 `process.cwd()`로 바꿈(아래 §5-2) |
| `tsconfig.json` · `vercel.json` | 새 파일 | `90efcad74c` · `f92a3f8a93` | +21 · +3 | markdown-studio 그대로(`allowJs: true`) |
| `public/ai.txt` · `public/robots.txt` | 새 파일 | `1f111924f1` · `960335d5c7` | +11 · +67 | markdown-studio 그대로(루트 0번 규칙 고지) |
| `src/proxy.ts` | 새 파일 | `853e9a47dd` | +29 | markdown-studio 그대로 |
| `src/lib/programAccess.ts` | 새 파일 | `2ed29679f2` | +157 | markdown-studio 그대로(four-cut-comics 사본과도 같음) |
| `src/lib/access.ts` | 새 파일 | `86bb7bc184` | +49 | markdown-studio, `THIS_PROGRAM_SLUG = "ai-stock-analysis"` 한 줄만 |
| `src/lib/auth.ts` · `config.ts` · `utils/phone.ts` | 새 파일 | `a08b85393a` · `d11bfa240e` · `1639dc7448` | +29 · +3 · +21 | markdown-studio 그대로 |
| `src/lib/supabase/server.ts` · `client.ts` · `admin.ts` · `cookieDomain.ts` | 새 파일 | `7e4406af4f` · `101749c576` · `b5aba0167b` · `42c7cce01f` | +36 · +17 · +18 · +8 | markdown-studio 그대로 |
| `src/lib/version.ts` | 새 파일 | `1bcc29dfa2` | +4 | `v1.01` · 「AI 주식분석 자동화」 · `ai-stock-analysis` |
| `src/app/layout.tsx` | 새 파일 | `b03680fcf6` | +16 | 새로 씀(테마 스크립트 없음) |
| `src/app/globals.css` | 새 파일 | `afecc1db61` | +60 | 새로 씀. 셸·로그인 클래스 + 767px 세트 + 어두운 화면 |
| `src/app/page.tsx` | 새 파일 | `afb7bd576c` | +4 | `/dashboard`로 이동 |
| `src/app/login/page.tsx` · `src/components/auth/LoginForm.tsx` | 새 파일 | `93d14a3e12` · `81a4538525` | +12 · +18 | four-cut-comics, 이동 대상 `/studio` → `/dashboard`만 |
| `src/app/setup/page.tsx` · `src/app/api/auth/logout/route.ts` | 새 파일 | `182dfd7aaf` · `fcf1edb4de` | +6 · +12 | markdown-studio 그대로 |
| `src/app/(workspace)/layout.tsx` | 새 파일 | `0fb3a0f83c` | +8 | `requireProgramAccess()` + 캐시 금지 두 줄 |
| `src/app/(workspace)/dashboard/page.tsx` | 새 파일 | `bb5fd15a69` | +24 | **합성 안내 화면 1개**(자료 불러오기 0) |
| `src/components/layout/Shell.tsx` | 새 파일 | `e7c6e8410c` | +13 | four-cut-comics 그대로 |
| `src/components/layout/Sidebar.tsx` | 새 파일 | `8601372d32` | +54 | four-cut-comics 틀, 메뉴는 「대시보드」 하나 |

- 원본 대조: 그대로 복사한 17개는 원본과 `cmp` 바이트 동일(17/17).
- 바꿔 복사한 4개(`access.ts`, `login/page.tsx`, `LoginForm.tsx`, `.gitignore`)는 `diff`로 위의 한 줄씩만 다르다.

## 3. 의존성 (기록만, 설치 안 함)

- `dependencies`
  - `@supabase/ssr 0.12.7`, `@supabase/supabase-js 2.117.3`, `lucide-react 1.48.0`
  - `next ^16.4.2`, `react 19.3.0`, `react-dom 19.3.0`, `server-only 0.0.1`
- `devDependencies`
  - `@types/node 26.6.5`, `@types/react 19.3.0`, `@types/react-dom 19.2.3`, `typescript 5.9.3`

두 참고 프로그램과 같은 문자열이다. Tailwind·AI SDK·Playwright는 넣지 않았다.

## 4. 라우트·정적 증거

라우트(`src/app`):

```
./page.tsx                          /            → /dashboard
./layout.tsx                        루트 레이아웃
./login/page.tsx                    /login       (설정 없음 → /setup, 로그인 상태 → /dashboard)
./setup/page.tsx                    /setup
./api/auth/logout/route.ts          POST /api/auth/logout (origin 확인)
./(workspace)/layout.tsx            requireProgramAccess()
./(workspace)/dashboard/page.tsx    /dashboard   합성 안내
```

| 확인 | 결과 |
|---|---|
| 문법 | 이미 설치된 `markdown-studio/node_modules/typescript`(5.9.3)를 읽기만 하는 `transpileModule`로 확인. `src/**/*.ts(x)` 21개 + `next.config.ts`, **문법 오류 0/22**. 타입 검사는 의존성이 없어 NOT_RUN |
| 캐시 금지 두 줄 | `page.tsx`·`(workspace)/layout.tsx`·`dashboard/page.tsx`·`login/page.tsx`·`setup/page.tsx`·`logout/route.ts` 6개 모두 `dynamic = "force-dynamic"`·`fetchCache = "force-no-store"` 각 1 |
| 권한 경계 | `src/lib/access.ts`에 `requireProgramAccess()`·`checkProgramAccessApi()` 둘 다 있음. 판정은 루트 규칙 사본 `programAccess.ts`(정지 → 관리자 → 핸드폰 → FREE → 구독 → 등급+사용기간) |
| 고지(0번 규칙) | `NOTICE`·`public/ai.txt`·`public/robots.txt` 있음. `robots.txt` 검색엔진 차단 없음. `middlewareNoticeProblem("stock-market-dashboard", 사본)` = 없음(`scripts/apply-source-notice.mjs`의 export 함수로 사본 루트에서 확인. `--check <폴더>`는 저장소 루트 상대 경로만 받아 사본에는 쓸 수 없었음) |
| 비밀값 | `NEXT_PUBLIC_`은 `SUPABASE_URL`·`SUPABASE_PUBLISHABLE_KEY`·`SUPABASE_ANON_KEY`·`MAIN_SITE_URL`(참고 프로그램과 같음)뿐. `OPENDART`·`DATA_GO_KR`·AI 키 이름, `apis.data.go.kr`·`opendart.fss` 주소, 판정 표현 0 |
| 기존 보존 | `public/` 기존 8개, `src/lib/*.mjs`, `src/data/*`, `tests/*`, `scripts/serve.mjs` 변경 0(`git diff --name-only`). `public/`에는 `ai.txt`·`robots.txt` 두 파일만 더함 → `npm run preview` 경로·허용 목록 그대로 |
| 화면 문구 | 배너 「합성 데이터 — 실제 종목·시세가 아닙니다」, 「사실만 보여 줍니다. 매수·매도 판정, 목표가는 제공하지 않습니다…」 |

## 5. NOT_RUN과 실행 명령

설치가 막혀 있어 다음은 **NOT_RUN**이다.

| 항목 | 명령 (승인 뒤, `stock-market-dashboard/`에서) |
|---|---|
| 의존성 설치 | `npm install` (→ `package-lock.json`·`node_modules/` 생성, `node_modules`는 `.gitignore`) |
| 타입 검사 | `npx tsc --noEmit` |
| 빌드 | `npm run build` (Supabase 값 없이도 빌드는 되어야 함. 화면은 `/setup`으로) |
| 실행 | `npm run dev -- -p <Master 지정 포트>` → `/`·`/dashboard`·`/login`이 `/setup`으로 가는지(설정 없음), `/setup` 200, `/robots.txt`·`/ai.txt` 200 text/plain |
| 기존 시험 | `npm test` → 93/93 그대로 기대 |
| 옛 미리보기 | `npm run preview` → `http://127.0.0.1:8000/public/index.html` 등 그대로 |

확인이 필요한 점(판단·미확인):

1. Next 개발 서버로 `public/index.html`·`radar.html`·`drafts.html`을 열면 동작하지 않는다. 그 HTML은 `../src/lib/*.mjs`를 import하는데 Next는 `src/`를 내보내지 않는다. 그래서 옛 미리보기는 `npm run preview`로만 연다(README에 적음). 미리보기 이전은 Master 지시대로 별도로 계획한다.
2. `next.config.ts`의 `turbopack.root`를 `process.cwd()`로 바꿨다. 이 폴더는 `"type": "module"`이라 참고 설정의 `__dirname`이 ES 모듈에서 정의되지 않을 수 있다. 빌드 때 확인해야 한다.
3. 루트의 `public/index.html`과 앱 `/` 페이지는 경로가 달라(`/index.html` 대 `/`) 충돌하지 않을 것으로 본다. 빌드 때 확인해야 한다.
4. `programs`에 `ai-stock-analysis` 행이 없으면, 로그인 뒤 `/dashboard`는 관리자도 `need_access`로 막힌다. 실화면 검수는 등록 뒤에 한다.

## 6. 범위 밖 (그대로)

- 미리보기 세 화면을 앱 안으로 옮기기
- `programs` 등록 SQL·DB, Vercel, `.env.local`, 키(`OPENDART_API_KEY` 포함)
- 「API키등록·플랫폼연동」 화면, D9 확장, 실데이터

## 7. 적용 방법 (Master 판정 뒤)

1. 점유를 등록한다.
2. `git apply .ai/results/STOCK-WEB-SCAFFOLD-LOCAL-CANDIDATE-CC-STOCK-01/stock_web_scaffold_stage1.patch`
3. 위 §2 후보 blob(LF 기준)과 대조한다.
4. `commit-paths`로 32개 경로만 커밋한다.
5. 점유를 해제한다.

잠금 검토가 끝난 뒤에 한다.
