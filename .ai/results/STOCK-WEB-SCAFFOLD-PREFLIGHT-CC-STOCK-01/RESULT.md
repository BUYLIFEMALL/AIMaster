# STOCK-WEB-SCAFFOLD-PREFLIGHT — 주식 웹 앱 뼈대 계획 (CC-STOCK-01, 2026-11-29)

- 배정: Master `msg_e795e3428fd0` (단일 담당). 근거: 계획 문서 §8-8 10번, §5 재사용 표, D9 `5a42c12a1`(이름 「AI 주식분석 자동화」, slug `ai-stock-analysis`).
- **계획만 세웠다.** 기존 파일을 읽기만 했다. 공용 Git 쓰기·스테이징·버전 변경 0, 프로젝트 생성 0, 설치 0, 실제 API 0, DB 0, Vercel 0. 이 보고서도 스테이징하지 않았다(잠금 검토 중).
- 읽은 것
  - 루트 `CLAUDE.md`: Platform-hub, 새 서브프로젝트, 멀티테넌시 1·5·6번, 이용 권한 판정 순서, 버전 규칙(새 프로그램 `v1.01`), 19번 모바일 767px
  - `markdown-studio`·`four-cut-comics`: `package.json`, `src/lib/{access,auth,config,programAccess,version}.ts`, `src/lib/supabase/*`, `src/proxy.ts`, 레이아웃·셸·사이드바·로그인, `next.config.ts`, `vercel.json`, `.env.example`, `0001_register_program.sql`
  - 주식 폴더 전체 구조

## 1. 이미 있는 것 — 겹치는 뼈대 없음

| 확인 | 결과 |
|---|---|
| 주식 폴더의 Next 앱·라우트·권한 코드 | **없음.** `stock-market-dashboard/`에는 `AGENTS.md docs NOTICE package.json public scripts src tests`만 있다. `src/`에는 화면과 상관없는 순수 계산(`src/lib/*.mjs` 10개, `src/data/*.mjs` 2개)만 있다. `package.json`은 `type: module`, 스크립트는 `test`·`preview`뿐이다 |
| 루트 앱·다른 프로그램의 주식 화면 | **없음.** `git grep`(stock-market·ai-stock-analysis·stock_disclosures·stock_watchlist, 대상 app·lib·components·`*/src`)에서 걸린 것은 `insta_auto_poster/src/lib/cardnews/stockDraftImport.ts`(S4 카드뉴스 가져오기, 이미 운영 중, 이번 범위 밖)와 주식 폴더 자신뿐이다 |
| 합성 미리보기 | `public/index.html`(S3)·`radar.html`(S1)·`drafts.html`(S4) + 화면 그리기 `app.mjs`·`radar.mjs`·`drafts.mjs` + `ui.mjs`·`base.css`, 서버 `scripts/serve.mjs`(127.0.0.1, 허용 목록 19개). 계산은 전부 `src/lib/*.mjs`에 있고 DOM이 없다 |
| 시험 | `tests/*.test.mjs` 9개, 맥미니 93/93(`38e1b20fd`) |

## 2. 위치 — 주식 폴더 자체를 Next 앱으로 (추천)

- 루트 규칙은 「`<프로그램>/`(또는 `<프로그램>/web/`) 독립 Next 앱」이다.
- **추천: `stock-market-dashboard/`를 그대로 Next 앱 루트로 쓴다.** 기존 `src/lib/*.mjs`·`src/data/*.mjs`를 같은 `src/` 안에서 바로 import할 수 있다.
- `web/` 하위 폴더 방식은 맞지 않는다. 참고 프로그램들은 `turbopack.root`를 앱 폴더로 고정하고, 그 바깥(`../src/lib`)을 import한다. 그러면 계산 코드를 복사하거나 경로 설정을 따로 해야 해서 두 벌이 생긴다(판단).
- 폴더 이름은 `stock-market-dashboard`를 그대로 쓴다(Master 지정). 회원에게 보이는 이름·slug만 D9 값이다.

## 3. 재사용 선택 (버전 호환)

두 참고 프로그램은 버전이 같다: `next ^16.4.2`, `react`·`react-dom 19.3.0`, `@supabase/ssr 0.12.7`, `@supabase/supabase-js 2.117.3`, `lucide-react 1.48.0`, `server-only 0.0.1`, 개발용 `typescript 5.9.3`·`@types/node 26.6.5`·`@types/react 19.3.0`·`@types/react-dom 19.2.3`. **같은 버전으로 맞춘다.** Tailwind·AI SDK·Playwright는 넣지 않는다.

| 부분 | 가져올 곳 | 이유 |
|---|---|---|
| `src/lib/programAccess.ts` | 둘 중 아무거나(두 파일 내용 같음, diff 0) | 루트 판정 규칙의 사본. 고치지 않고 그대로 |
| `src/lib/access.ts` | `markdown-studio`(49줄) — `THIS_PROGRAM_SLUG = "ai-stock-analysis"`만 바꿈 | `requireProgramAccess()`·`checkProgramAccessApi()` 둘 다 처음부터 있음(규칙 1번) |
| `src/lib/auth.ts`·`config.ts`·`utils/phone.ts`·`supabase/{server,client,admin,cookieDomain}.ts`·`src/proxy.ts` | `markdown-studio` | 세션 갱신·`x-pathname`·`Cache-Control: private, no-store`가 이미 들어 있음 |
| `src/app/login/page.tsx` + `components/auth/LoginForm.tsx` | **`four-cut-comics`**(12+18줄) | 기존 AIMaster 계정 로그인만. `markdown-studio` 로그인(468줄, 가입·테마 포함)은 너무 큼. 로그인 뒤 가는 곳만 `/treemap`으로 바꿈 |
| `components/layout/Shell.tsx` | `four-cut-comics`(13줄) | `markdown-studio`의 `StudioShell`은 문서 저장소(`WorkspaceProvider`·`DriveProvider`)에 묶여 있어 맞지 않음 |
| `components/layout/Sidebar.tsx` | `four-cut-comics`(63줄) 틀 + 메뉴만 주식용으로 | 제목 밑 `{APP_VERSION}`, 휴대폰 위쪽 ☰ 메뉴 마크업 포함 |
| `src/app/globals.css` | 셸·사이드바·**767px 전환 세트**는 `markdown-studio` 줄 5 방식, 색 변수는 주식 `public/base.css` | 규칙 19번: 위쪽 메뉴 마크업과 767px CSS를 한 세트로 |
| `next.config.ts`·`vercel.json`·`tsconfig.json` | `markdown-studio`(글꼴 캐시 줄은 뺌) | `nosniff`·`Referrer-Policy` 머리 포함 |
| `.env.example` | `markdown-studio` 3줄 그대로 | Supabase 플랫폼 인증만. **`OPENDART_API_KEY`는 넣지 않음**(키 등록은 막혀 있음) |

## 4. 파일 목록 (구현 준비 완료)

경로는 모두 `stock-market-dashboard/` 아래다.

**새로 만들 파일 (33개)**

| 파일 | 내용 |
|---|---|
| `next.config.ts` · `tsconfig.json` · `vercel.json` · `.env.example` · `.gitignore` | 위 §3. `tsconfig`에 `allowJs: true`, `checkJs: false`(기존 `.mjs`를 import) |
| `src/proxy.ts` | 세션 갱신. matcher에서 `setup`·정적 파일 제외 |
| `src/lib/version.ts` | `APP_VERSION = "v1.01"`, `APP_NAME = "AI 주식분석 자동화"`, `PROGRAM_SLUG = "ai-stock-analysis"`, `MAIN_SITE` |
| `src/lib/config.ts` · `auth.ts` · `access.ts` · `programAccess.ts` · `utils/phone.ts` | §3 |
| `src/lib/supabase/server.ts` · `client.ts` · `admin.ts` · `cookieDomain.ts` | §3 |
| `src/app/layout.tsx` | 제목 `AI 주식분석 자동화 \| AIMaster` |
| `src/app/globals.css` | §3 |
| `src/app/page.tsx` | `/treemap`으로 이동. 캐시 금지 두 줄 |
| `src/app/setup/page.tsx` | 환경변수 없을 때 안내 |
| `src/app/login/page.tsx` | §3. 캐시 금지 두 줄 |
| `src/app/api/auth/logout/route.ts` | 로그아웃 |
| `src/app/(workspace)/layout.tsx` | `requireProgramAccess()` + `export const dynamic = "force-dynamic"` + `export const fetchCache = "force-no-store"` |
| `src/app/(workspace)/treemap/page.tsx` · `radar/page.tsx` · `drafts/page.tsx` | 세 화면(서버 컴포넌트는 틀만, 내용은 아래 클라이언트 컴포넌트) |
| `src/components/auth/LoginForm.tsx` · `layout/Shell.tsx` · `layout/Sidebar.tsx` | §3. 메뉴: 「업종 트리맵」 `/treemap` · 「조건 레이더」 `/radar` · 「시황 초안」 `/drafts` |
| `src/components/stock/TreemapView.tsx` · `RadarView.tsx` · `DraftsView.tsx` | 합성 미리보기를 옮긴 클라이언트 컴포넌트(§5) |
| `README.md` | 왜 이렇게 만들었는지, 환경변수, 배포, 남은 일(루트 규칙: 서브프로젝트 설계 기록) |

**고칠 파일 (4개)**

| 파일 | 바꿀 것 |
|---|---|
| `package.json` | `scripts`에 `dev`(포트는 다른 프로그램과 겹치지 않게 Master 지정)·`build`·`start` 추가, `test`·`preview`는 그대로. `dependencies`·`devDependencies` 추가(§3 버전). `name`은 그대로. `version` 0.4.0은 기술 버전이라 그대로 두고, 회원에게 보이는 버전은 `version.ts` `v1.01` |
| `scripts/serve.mjs` | 미리보기 시작 파일 위치를 `public/` → `preview/`로(§5) |
| `AGENTS.md` | 구조 표·미리보기 여는 법·변경 기록에 웹 뼈대 추가 |
| `public/` → `preview/` (이동 8개 = `public/` 전체) | `index.html`·`radar.html`·`drafts.html`·`app.mjs`·`radar.mjs`·`drafts.mjs`·`ui.mjs`·`base.css`. 이유는 §5 |

**그대로 둘 파일**: `src/lib/*.mjs`·`src/data/*.mjs`(계산, 한 글자도 안 바꿈), `tests/*.test.mjs` 9개, `NOTICE`, `docs/`.

## 5. 합성 미리보기를 가져오는 방법

1. **계산은 다시 쓰지 않는다.** 세 화면 모델은 이미 DOM 없는 함수다. 새 컴포넌트가 그대로 import한다.
   - S3: `src/lib/dashboard.mjs`·`treemap.mjs` + `src/data/synthetic.mjs`
   - S1: `src/lib/radar.mjs` `buildRadarView` + `src/data/syntheticWatchlist.mjs`
   - S4: `src/lib/drafts.mjs`·`draftGuard.mjs`
   - 확인한 사실: `dataConnectionContract.mjs`는 지금 화면에서 쓰이지 않는다(범위 읽기 `19cfc48ee`). 이번에도 연결하지 않는다.
2. **그리기만 React로 옮긴다.** 지금 `public/app.mjs`·`radar.mjs`·`drafts.mjs`가 하는 DOM 만들기(`h()`/`el()`)를 JSX로 바꾼다.
   - 기준일 입력, 「충족 있는 종목만」, 표 보기, 초안 파일 저장(`buildCardNewsExport`, 서버 전송 0)
   - 배너 「합성 데이터 — 실제 종목·시세가 아닙니다」, 아래 안내 문구(점수 n/4 설명 포함)
   - 문구는 지금 미리보기와 **글자 그대로** 둔다.
3. **옛 미리보기는 `preview/`로 옮겨 계속 쓴다.**
   - Next는 `public/`을 그대로 공개한다. 그런데 옛 HTML은 `../src/lib/*.mjs`를 import하므로 Next에서는 깨진 페이지가 된다.
   - 그래서 `public/`에서 빼고, `npm run preview`(127.0.0.1 전용)로만 연다. 새 화면과 옛 화면의 숫자를 나란히 대조하는 기준으로 쓴다.
   - 대조가 끝나 Master가 판정하면 지운다(별도 작업).
4. `public/`에는 이번 범위에서 아무것도 넣지 않는다(이미지·글꼴 없음).

## 6. 완료 기준 (검수 — 맥미니)

| 구분 | 기준 |
|---|---|
| 빌드 | `next build` 통과, 타입 오류 0. 기존 `npm test` 93/93 그대로 |
| 설정 없음 | Supabase 환경변수가 없으면 모든 화면이 `/setup`으로 감(작업 화면이 열리지 않음) |
| 로그인·권한 | 로그인 안 함 → `/login?redirect=…`. 권한 없음 → 메인 사이트 `programs/ai-stock-analysis?need_access=1`. 핸드폰 없음 → `need_phone=1`. 정지 → `error=suspended`. `(workspace)/layout.tsx`·`page.tsx`·`login/page.tsx`에 캐시 금지 두 줄 |
| 세 화면 | `/treemap`·`/radar`·`/drafts`가 옛 미리보기와 같은 결과를 냄(합성 기준일 2026-11-27: 트리맵 칸 수·등락 문구, 레이더 카드 5장 `2/4·2/4·2/4·0/4·0/4`·계산 가능 `4·4·3·4·0`, 초안 장 수·문구·내보내기 파일 SHA `fe33da2c…`) |
| 표시 원칙 | 「합성 데이터」 배너, 매수·매도 판정·목표가·추천 표현 0 |
| 외부 요청 | 화면에서 Supabase 인증 말고는 외부 요청 0(공공데이터·KRX·OpenDART 호출 0) |
| 모바일 | 767px 이하에서 좌측 메뉴 숨김 + 위쪽 ☰ 메뉴, 항목·순서·계정 위치는 데스크톱과 같음. 320·1200px × 밝은·어두운 화면에서 가로 넘침 0 |
| 버전 | 사이드바 제목 밑 `v1.01` |
| 비밀값 | `NEXT_PUBLIC_`은 Supabase URL·공개 키만. 운영자·회원 키 칸 0 |
| 옛 미리보기 | `npm run preview`가 `preview/`에서 그대로 열림, 허용 목록 밖 404 |

## 7. 이번 범위 밖 (확인)

- **자산**: 이미지·아이콘 파일·글꼴·썸네일 없음(`lucide-react` 아이콘만)
- **API 키**: `OPENDART_API_KEY` 포함 어떤 키도 등록·입력·호출 안 함. 「API키등록·플랫폼연동」 화면은 키 연결 작업 때 따로
- **DB**: `programs` 등록 SQL·새 테이블(`stock_watchlist` 등)·이주 없음. `supabase/migrations/`도 만들지 않음
- **Vercel**: 프로젝트 생성·환경변수·배포·도메인 없음
- **D9 크롬 확장** 구조 복사: 별도 작업
- **실제 데이터**·회원 PC 보관(1년)·알림: 별도

## 8. 필요한 승인·설치

1. **의존성 설치 승인**: `stock-market-dashboard/`에서 `npm install`로 §3의 버전을 정확히 맞춰 받는다. `package-lock.json`과 `node_modules/`가 새로 생긴다(`node_modules`는 `.gitignore`).
2. **로컬 환경변수**: 개발 서버로 로그인·권한을 실제로 보려면 기존 AIMaster Supabase 값 3개를 `.env.local`에 넣어야 한다. `markdown-studio/.env.example` 안내대로 승인이 필요하다. 승인이 없으면 `/setup` 경로까지만 검수한다.
3. **권한 판정의 전제**: `checkProgramAccess`는 `programs`에 `slug = ai-stock-analysis` 행이 없으면 **관리자도 막는다**(`not_found`, `.single()`). 그래서 로그인 뒤 세 화면을 실제로 열어 보는 검수는 `programs` 등록(DB, 이번 범위 밖, Master·주인님 승인) 뒤에만 가능하다. 그 전에는 빌드·`/setup`·`/login`·이동 규칙·세 화면 컴포넌트 결과(합성 데이터)를 확인한다.
4. **개발 서버 포트**: 다른 프로그램과 겹치지 않는 번호를 Master가 지정한다.
5. **공용 Git 쓰기**: 잠금 검토가 끝나고 Master가 허락한 뒤에 한다. 구현은 격리 사본(`\\GT1_MEGA\d\PDS\_tmp\stock-web-scaffold`)에서 하고 패치로 낸다.

## 9. 구현 순서 (배정되면)

1. 격리 사본을 만든다. 공용 작업 파일을 바이트 그대로 복사하고 `core.autocrlf=false`로 둔다.
2. 1단계: 뼈대(설정·인증·권한·레이아웃·로그인·setup)와 `public/` → `preview/` 이동을 한다.
3. 2단계: 세 화면 컴포넌트를 만든다.
4. 3단계: `README.md`·`AGENTS.md`를 정리한다.
5. 맥미니 독립 검수(§6)를 받고, Master 판정 뒤 적용한다.
