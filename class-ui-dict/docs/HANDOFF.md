# 바이브코딩 디자인/UI사전 (class-ui-dict) 인수인계

## 00. 2026-12-16 밤 v2.11 운영 — 새 분류 3개·항목 20개 (Claude-class)
- 주인님 지시 「새분류 만들어 넣어」「니가 직접 해」: 분류 `chat`(대화·AI 화면 6)·`account`(회원·계정·설정 7)·`shop`(쇼핑·미디어 7) 추가, 전체 321→341. 파일 `lib/catalog/chat.ts`(UI-1201~)·`account.ts`(UI-1301~)·`shop.ts`(UI-1401~), 연결 `categories.ts`·`index.ts`
- 새 공용 견본 동작 `data-act="keep:클래스"`(`content/app.js`): 클래스를 붙이고 이 탭 sessionStorage `swn-demo-keep:<slug>`에 기억, 다시 그려도 유지, 「처음으로」만 지움(상담 버튼 읽은 배지에 사용)
- 검수: R17 지적 3건(입력창이 입력한 글 대신 예문 전송, 상담 배지 재등장, 설정 화면 390px 넘침) → R18 수정, Codex-classtest R18 독립 PASS(D:/PDS/_tmp/CODEX-CLASSTEST-CLASS-UI-DICT-R18/REPORT.md)
- 운영: 순번 1216-UIDICT-R18, `dpl_4whrLkTNkvSYAYH7iPLQSBXvEjEW`(복귀 기준 `dpl_GtLe9mogBV2RDm9eomLRLLERwrf5` v2.10). 시험 계정 운영 확인 통과, programs 1행 version v2.10→v2.11
- 결과·지문: `.ai/results/CLASS-UI-DICT-MIGRATION-20261216/RESULT-1216-UIDICT-R18.md`, R17·R18 SHA 목록·diff, `r18-fix-check.mjs`
- 주의: 후보 배포 주소는 Vercel 보호 뒤 앱이 운영 주소로 308 이동시켜 후보 단독 화면 확인이 안 된다 — 격리 사본 검수 지문으로 대신한다
- 원격 반영: 4397c109161(순번 1216-UIDICT-R18-GIT), 메인 빌드 건너뛰기 확인
- 2026-12-17 `scripts/cat-check.mjs` 개선(주인님 승인): 누름으로 안 바뀌면 휴대폰 폭·견본 안 스크롤로도 확인, 조작할 것 없는 견본은 「보기전용」으로 따로 표시. 실행 `{ echo 'globalThis.CHECK={cat:"layout"};'; cat scripts/cat-check.mjs; } | ego-browser nodejs`(ego 실행 환경에는 셸 환경변수가 넘어가지 않음). 레이아웃 오판 17→0, 움직임 15→7(남은 7은 누르는 순간·끌기·애니메이션 도중에만 바뀌는 견본이라 이 방식으로는 못 잡음)

## 0. 2026-12-16 AI Class 이관·v2.10 운영 (Claude-class, 담당)
- 폴더 `class-ui-dict`(옛 `screen-word-note` 폴더는 삭제 승인 전까지 보존), 운영 주소 https://class-ui-dict.buylife.xyz . 정책 `docs/AI_CLASS_PROGRAM_POLICY.md`
- 운영 배포 `dpl_9ZL8FqgW8aJnF5cCQED8MX2vJfSJ`(Vercel 프로젝트 이름은 그대로 `screen-word-note`, 도메인 두 개). 복귀 기준 `dpl_4Q1B9x7jX3T7jSGYYBnsAT3ntNGv`(v2.08 R5)
- 옛 주소: 화면 GET·HEAD만 307 + no-store로 새 주소(경로·쿼리 유지). `/api/*`·`/logout`·`/sync`는 옛 주소 그 자리 처리. `/sync`는 그 브라우저에 남은 옛 즐겨찾기를 회원이 「더하기」로만 복구하는 좁은 경로
- v2.10 화면: 위 제목 띠 + 아래 왼쪽 서브 메뉴 + 오른쪽 상세, 메뉴 머리 `← AI Class 보기`
- 즐겨찾기 저장: 마지막 확인 서버 목록(swn-fav-base:<계정>) 대비 더한 것·뺀 것만 최신 서버 목록에 얹음, 조회 직렬화, 순수 취소, 기준 없는 옛 대기는 자동 저장·삭제 없이 제안만. 주문서·설정·움직임은 계정별 키, 계정 구분 없는 예전 키는 보존만
- DB slug는 `screen-word-note` 유지. programs 1행(app_url → 새 주소, version → v2.10)은 로그인 운영 검수 뒤 반영 예정(실행자 Claude-class)
- 검수: Codex-classtest R6 독립 PASS(D:/PDS/_tmp/CODEX-CLASSTEST-CLASS-UI-DICT-R6/REPORT.md), 운영 비로그인 확인 PASS, 운영 로그인 검수 대기
- 결과·지문·시험 장치: `.ai/results/CLASS-UI-DICT-MIGRATION-20261216/` (RESULT-R2-R3·R4·R5·R6, fav-r6-check.mjs, mw-redirect-check.mjs)
- 아래 1절부터는 이관 전 원문(이름·주소는 옛 기준)


이 프로그램을 이어받는 세션은 이 문서를 먼저 읽는다. 작성: Claude-analysis(Dev), 2026-12-15.

## 1. 무엇인가
- 정식 이름: **바이브코딩 디자인/UI사전** (주인님 결정). 폴더·slug·주소는 옛 이름 그대로 `screen-word-note`, https://screen-word-note.buylife.xyz
- 메인 사이트 Class 분류 프로그램, FREE 배지, 1/2/3개월 1만/2만/3만원. programs 행 id `ae6a3cad-45b6-4629-baff-47834ca8e2ce`
- 화면 부품(UI 패턴)을 분류별로 모아, 이름·쓰임·잘못된 예/좋은 예·AI에게 줄 주문서·도면·직접 눌러 보는 견본을 보여 준다
- 출처·소유권은 **BUYLIFE만** 표기. 외부 사이트 구조를 참고했을 뿐 글·그림·견본은 모두 새로 작성(복제 금지, 2026-12-15 주인님 선택 「1번 방식」)

## 2. 폴더 구성
| 위치 | 내용 |
|---|---|
| `app/` | Next 경로. `/`·`/guide`·`/u/[slug]`는 HTML을 직접 돌려주는 route, `/login`만 Next 레이아웃 |
| `content/` | 공용 셸(`shell.html`), 화면 글(`guide.html`), 스타일(`style.css`), 화면 동작(`app.js`) |
| `lib/catalog/` | 항목 자료. 분류마다 한 파일, `index.ts`가 모두 연결, `categories.ts`가 분류·하위 갈래 |
| `lib/compose.ts` | 셸에 자료를 넣어 화면을 만든다(운영·미리보기 공용) |
| `lib/access.ts`, `middleware.ts` | 로그인·이용 권한 |
| `scripts/` | 로컬 미리보기·자료 검사·화면 검사 도구(아래 4절) |
| `docs/` | 이 문서와 개선 목록 |

## 3. 항목 추가 규칙
- **개수 목표 없음**: 계속 늘어난다(주인님 「갯수는 중요한게 아니니 계속 추가될꺼야」). 화면 개수는 자동으로 센다
- **중복 금지**: 넣기 전에 기존 항목의 `keys`(검색어)·`summary`와 겹치는지 먼저 본다. 겹치면 넣지 않는다(원그래프=도넛, 달력 진하기=히트맵 이유로 삭제한 전례)
- 새 묶음은 분류 파일을 하나 더 만들고(`chart2.ts`처럼) `index.ts`에 연결
- id: `UI-` + 분류별 100칸 번호대(레이아웃 100번대 … 차트 700번대, 업무 800, 움직임 900, 로딩 1000, 검색 1100). 칸이 차면 새 번호대를 정한다
- 견본 규칙: 맨 바깥 요소는 반드시 `class="X"` 하나로 시작(시스템이 `dm-root dm-<slug>`로 바꿈). 사이트 공용 이름(`.ln`, `.chip`, `.tag`, `.card`, `.grid`, `.btn`, `.badge`, `.toast` 등) 피하기. 사람·상품·숫자는 모두 가상
- 공통 저장공간 위젯: `content/shell.html`과 `app/layout.tsx`에 한 번씩(경로가 겹치지 않음). 지우지 말 것

### 도면 움직임 (목록의 움직이는 미리보기)
- 자료는 `content/app.js`의 `MOTION`(인터랙션 분류)과 `MOVES`(나머지 분류). 한 줄이 `"항목": "커서|조각=움직임 …"`이고 쓰는 법은 표 바로 위 주석에 있다
- 움직임 이름은 `content/style.css`의 `.mv-이름`. 표에 없는 새 항목은 `autoMotion`이 분류 규칙으로 대신 움직이므로, 항목을 넣을 때 `MOVES`에 한 줄을 함께 적는다
- 도면(`wire`)의 조각 순서를 바꾸면 `MOVES`의 조각 번호도 같이 고친다
- 자리를 옮기는 움직임(go·walk·step2·drop)은 맨 위에 그린다. 움직임을 끄는 규칙(`.mo-off`)은 움직임 이름들보다 뒤에 둔다
- 도면 조각의 너비나 높이가 음수면 (x,y)와 (x+w,y+h)를 잇는 선으로 그린다. 내려가는 선은 `[오른쪽 x, 아래 y, -너비, -높이]`처럼 적는다
- 「움직임 켜기·끄기」 단추: 처음에는 기기의 동작 줄이기 설정을 따르고, 누르면 선택을 `swn-motion`에 기억한다. 목록 그림에만 적용되고 상세의 큰 견본은 기기 설정을 그대로 따른다. 원격 데스크톱이나 Windows 「애니메이션 효과」 끔 상태에서는 처음에 멈춰 보이는 것이 정상

## 4. 검사 방법
```
node scripts/validate.mjs "file:///<프로그램 폴더>/lib/catalog/index.ts"   # 기대: 문제 []
npx tsc --noEmit && npm run build
node scripts/preview.mjs            # http://localhost:4815 로그인 없이 화면
CAT=chart SPACE=<ego 공간> ego-browser nodejs < scripts/cat-check.mjs     # 분류별 화면 검사
```
- 미리보기는 자료를 기억하므로 카탈로그를 고치면 껐다 켠다. 끝나면 PID로 끄고 포트 닫힘 확인
- 자동 검사가 못 잡는 견본(올리기·스크롤·시간·움직임 줄이기): `.ai/results/SCREEN-WORD-NOTE-V2-DEPLOY-20261215/qa-support/README.md` 5절
- 큰 빌드는 `D:/PDS/_tmp/<세션이름>/` 사본에서

## 5. 배포 기록
- v1.00 운영: dpl_4tXQuBdEXNg4RVneLVRVyPG75Lg2 (소스 58f6517f4d1) — 되돌릴 지점
- v2 배포 입력(2026-12-15): 318개 `5d918211aba` + 위젯 `e0b813af377`. Codex-master 단일 순번, Claude-B2Btest 독립 검수(SCREEN-WORD-NOTE-318-QA-20261215)
- 배포 뒤: 검수(HANDOFF 5절) → programs 한 행 name·version(v2.00) 변경으로 활성화
- 자세한 기록: `.ai/results/SCREEN-WORD-NOTE-V2-DEPLOY-20261215/HANDOFF.md`
- 2026-12-16 묶음 상태(Claude-devback)
  - v2.04 R2 운영 승인 대기: `f8438e247c`, 목록 `95d01024…0c2e`. 이 입력은 바꾸지 않음
  - v2.05 후속 묶음 보관: 그래프 선 수정 `394dec218cd`, 목록 `1ddaaed1…94ab` (`.ai/results/UI-DICT-V205-PREP-20261216/`)
  - 새 항목 3개 `95e2068ca55`(UI-744~746, 전체 321개): 어느 묶음에도 아직 안 넣음, 독립 검수 전 (`.ai/results/UI-DICT-NEW3-20261216/`)
  - 첫 화면 흐름 개선(app.js·style.css·shell.html): 어느 묶음에도 아직 안 넣음, 독립 검수 전 (`.ai/results/UI-DICT-HOMEFLOW-20261216/`). 주소 `/?view=all`이 전체 보기
- 2026-12-16 오후 상태(Claude-devback, 16:25 KST)
  - 운영: v2.06 `a1003583b5c`, 목록 `51756233…f573` (dpl_GtdDHK7PmcDfN1ti3v8Q1xfVbGP4), programs 목록 v2.06
  - v2.07 R1 `4bcc42059d4`(목록 3e98f1dd…f76e)은 보류: 390 가로 넘침·즐겨찾기 키보드 초점 이탈
  - v2.07 R2 `890888c218a`, 목록 `30631213…6f13` — 움직임 단추 오른쪽 위, 즐겨찾는 UI(`/?view=fav`), 두 결함 수정. Codex-test 독립 검수 대기, 주인님 12 승인(검수 PASS 조건 배포) (`.ai/results/UI-DICT-V207-R2-20261216/`)
  - 즐겨찾기 서버 저장 `d8d6c0db7e5`: 표 `ui_dict_favorites`(마이그레이션 20261216160000), `/api/favorites`, 주인님 13 승인. 표 생성 전이면 API 503 → 브라우저 저장만. v2.08 후보로 묶어 검수 예정 (`.ai/results/UI-DICT-FAVDB-20261216/`)
  - 고정 후보 폴더는 절대 덮어쓰지 않음. 시험은 새 경로에서, 넘침은 clientWidth 기준

### 2026-12-16 저녁 상태 (Claude-devback)
- 운영: v2.07 (dpl_DnKPRyhLjJAfycArjtRJXZtcgsQd). 즐겨찾기 서버 저장 표 `ui_dict_favorites`는 아직 운영 DB에 없음
- v2.08(즐겨찾기 서버 저장) 후보 변천: R1 030dcea0 → R2 f7037bd1(장애 중 변경 계정별 대기 표시 `swn-fav-pending:<계정>`) → R3 f2d81e02(겹친 저장 재전송, 새로고침 경우 실패) → **R4 9f44feaa**(소스 f5f8599, ref `refs/claude-devback/ui-dict-v208-r4`)
  - R4 규칙: GET·PUT이 순서 표식 `at`(=updated_at)을 돌려줌. PUT `{slugs, at}`는 서버 at과 같을 때만 한 문장 UPDATE로 씀, 다르면 409 `{conflict, slugs, at}`. at null = 줄 없을 때만 insert. at 없음 = 예전 upsert(호환). 화면은 409면 새 at으로 최신 목록 재전송(연속 3번까지)
  - 결과·증거: `.ai/results/UI-DICT-V208-R4-20261216/` (시험용 가짜 API `preview-fav3.mjs`가 route.ts와 같은 규칙)
  - Codex-test 재검수 대기. 실제 DB의 timestamptz 비교·RLS는 미확인
- 가운데 창: 전체 UI 둘러보기에서 가운데 = 즐겨찾는 UI, 오른쪽 = 전체 321 (master b70fe7747, 주인님 요청). 예전 v2.09 후보 0e86024d는 폐기. 추가 UI 보완(AGY-classdesign, 12-16): `/?view=all`에서 가운데 하단 링크가 자기 자신(`/?view=all`)을 가리키던 문제를 `/?view=fav`(「즐겨찾는 UI 크게 보기 →」)로 바꾸고, `/?view=all`↔`/?view=fav` 전환 시 하단 링크가 즉시 갱신되도록 수정(`content/app.js` renderMid, 1920·1366·390 Ego Lite 확인, 넘침 0)
- 다음: R4 검수 통과 → 그 입력 위에 가운데 창 변경·보완을 얹어 새 격리 v2.09 후보·지문 제출 및 운영 반영(Codex-classmaster / Codex-devmaster 연계)
- 고정 후보 폴더(D:/PDS/_tmp/claude-uidict/UI-DICT-*)는 덮어쓰지 않음. 공용 스테이징은 묵어 있어 `D app/api/favorites/route.ts`가 보이지만 파일은 HEAD와 같음
