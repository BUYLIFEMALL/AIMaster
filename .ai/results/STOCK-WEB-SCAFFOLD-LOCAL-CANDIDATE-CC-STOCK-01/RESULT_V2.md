# STOCK-WEB-SCAFFOLD-LOCAL-CANDIDATE v2 — 환경 파일·배포 설정 제외 (CC-STOCK-01, 2026-11-29)

- 배정: Master `msg_3136ebef5907`(v1 해시 대조 뒤 v2 요청).
- **v1은 그대로 둔다:** `RESULT.md`(SHA256 `75e90a4a…`)와 `stock_web_scaffold_stage1.patch`(SHA256 `3d4033d2…c95`)는 바꾸지 않았다.
- 이번에도 하지 않은 것: 공용 Git·인덱스 쓰기, 설치, 실제 값, Supabase·DB, Vercel 프로젝트, 배포.
- 격리 사본: `D:/PDS/_tmp/stock-web-scaffold`, 커밋 `de4a527`(base) → `5b0dfab`(v1) → **`86b8a64`(v2)**.

## 1. 고정 기준

| 항목 | 값 |
|---|---|
| 기준 | `9969d6463fa2349e25c649543af7c4f8fa097384` |
| 지금 공용 HEAD | `ccfa561e6`. `9969d6463` 이후 `stock-market-dashboard` 변경 커밋 0, 작업 파일 36개 = 기준 blob(차이 0) → 기준 유지 |

## 2. v1 → v2 바뀐 점

| 파일 | v2 |
|---|---|
| `.env.example` | **뺌.** 환경 파일은 범위 밖 |
| `vercel.json` | **뺌.** 내용은 `{"framework": "nextjs"}` 하나다. 함수·경로·헤더·예약 작업 설정이 없어 로컬 실행에 필요하지 않다. 배포 준비용이라 배포 작업으로 미룬다 |
| `.gitignore` | 없어진 파일을 가리키던 `!.env.example` 한 줄을 뺌. `.env*` 무시는 그대로 |
| `README.md` | 「환경변수」 절에 이름·자리표시 값 표를 넣음(실제 값 없음). 「배포」 절에 「`vercel.json`도 배포 작업 때 만든다」 |

README에 적은 변수(코드가 실제로 읽는 이름만):

| 이름 | 자리표시 값 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (또는 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | `<공개 키>` |
| `SUPABASE_SERVICE_ROLE_KEY` (또는 `SUPABASE_SECRET_KEY`) | `<서버 전용 키>` |
| `NEXT_PUBLIC_MAIN_SITE_URL` (선택) | `https://www.buylife.xyz` |

## 3. v2 패치

| 항목 | 값 |
|---|---|
| 파일 | `.ai/results/STOCK-WEB-SCAFFOLD-LOCAL-CANDIDATE-CC-STOCK-01/stock_web_scaffold_stage1_v2.patch` |
| SHA256 | `5f1e9d15ef19872e877f4195f110122f595575e9019e8d1851d965608eb31cb5` |
| 범위 | `git diff de4a527 86b8a64`(기준 대비), **30 files +792 −0** (새 28, 기존 `AGENTS.md`·`package.json`은 줄 추가만) |
| 공용 저장소 `git apply --check -v` | 통과(종료코드 0, 오류 줄 0) |

후보 blob(Git LF 기준, `stock-market-dashboard/` 아래). v1과 다르거나 기존 파일인 것은 괄호에 비교 값을 붙였다.

```
.gitignore                         c3461eb7c0   (v1 568300cc6f)
AGENTS.md                          cf963a346c   (기준 361d38a47e)
README.md                          d1890676e2   (v1 bbf4311048)
next.config.ts                     bc1f27d857
package.json                       c47408e345   (기준 18d7015768)
public/ai.txt                      1f111924f1
public/robots.txt                  960335d5c7
src/app/(workspace)/dashboard/page.tsx  bb5fd15a69
src/app/(workspace)/layout.tsx     0fb3a0f83c
src/app/api/auth/logout/route.ts   fcf1edb4de
src/app/globals.css                afecc1db61
src/app/layout.tsx                 b03680fcf6
src/app/login/page.tsx             93d14a3e12
src/app/page.tsx                   afb7bd576c
src/app/setup/page.tsx             182dfd7aaf
src/components/auth/LoginForm.tsx  81a4538525
src/components/layout/Shell.tsx    e7c6e8410c
src/components/layout/Sidebar.tsx  8601372d32
src/lib/access.ts                  86bb7bc184
src/lib/auth.ts                    a08b85393a
src/lib/config.ts                  d11bfa240e
src/lib/programAccess.ts           2ed29679f2
src/lib/supabase/admin.ts          b5aba0167b
src/lib/supabase/client.ts         101749c576
src/lib/supabase/cookieDomain.ts   42c7cce01f
src/lib/supabase/server.ts         7e4406af4f
src/lib/utils/phone.ts             1639dc7448
src/lib/version.ts                 1bcc29dfa2
src/proxy.ts                       853e9a47dd
tsconfig.json                      90efcad74c
```

v1에서 빠진 것: `.env.example`(`d3bb984016`), `vercel.json`(`f92a3f8a93`).

## 4. 앱 루트 해석 — 의도한 실행 위치

- `next.config.ts`는 `turbopack: { root: process.cwd() }`로 둔다(v1과 같음). 이 폴더는 `"type": "module"`이라 참고 설정의 `__dirname`을 피했다.
- **의도한 실행 위치는 `stock-market-dashboard/`의 npm 스크립트뿐이다**(`npm run dev` · `npm run build` · `npm run start`). npm은 스크립트를 그 `package.json`이 있는 폴더에서 실행한다(npm 문서상 동작, 판단). 그래서 `process.cwd()`는 앱 폴더가 된다.
  - 그 결과 상위 저장소 루트의 `package.json`·`package-lock.json`을 작업 공간 루트로 잡지 않는다. 이것이 참고 프로그램들이 `turbopack.root`를 고정하는 이유다.
- 배포 때는 Vercel 프로젝트의 Root Directory를 `stock-market-dashboard`로 두면 같은 결과가 나온다(배포 작업 몫).
- **의도하지 않은 실행:** 저장소 루트 같은 다른 폴더에서 `next`를 직접 부르면(예: `npx next build stock-market-dashboard`) 루트가 그 폴더로 잡힌다. 그래서 README·AGENTS에 적은 대로 앱 폴더의 npm 스크립트로만 실행한다.
- 이 해석은 설치가 막혀 있어 실제로 실행해 확인하지 못했다(**NOT_RUN**). 확인 명령은 앱 폴더에서 `npm install` 뒤 `npm run build`이다. 「multiple lockfiles / inferred workspace root」 경고가 없어야 한다.

## 5. 범위·라우트 (v1과 같음)

- 범위
  - 최소 Next 틀, 의존성 기록(두 참고와 같은 버전)
  - 권한 경계: `access.ts` 두 함수, `programAccess.ts`(루트 사본)
  - 합성 안내 `/dashboard` 1개, 고지 `NOTICE`·`public/ai.txt`·`public/robots.txt`
- 보존: `public/` 기존 8개, `src/lib/*.mjs`, `src/data/*`, `tests/*`, `scripts/serve.mjs` 변경 0 → `npm run preview` 그대로.
- 라우트: `/` → `/dashboard`, `/login`, `/setup`, `POST /api/auth/logout`, `(workspace)/layout`(`requireProgramAccess`), `/dashboard`. 캐시 금지 두 줄은 6/6.

## 6. 문법 (있는 도구로)

- `markdown-studio/node_modules/typescript` 5.9.3을 읽기만 했다(설치 없음).
- `transpileModule`로 `src/**/*.ts(x)` 21개와 `next.config.ts`를 확인했고, `tsconfig.json`·`package.json`은 `JSON.parse`로 확인했다. **오류 0**(22 + JSON 2).
- 타입 검사·빌드·실행·`npm test`는 **NOT_RUN**(설치 승인 필요). 명령은 v1 `RESULT.md` §5와 같다.
