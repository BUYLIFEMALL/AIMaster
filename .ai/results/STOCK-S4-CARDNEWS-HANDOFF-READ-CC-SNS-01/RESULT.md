# 주식 시황 카드뉴스 초안 → INSTA 카드뉴스 「연결 B」 대조 (읽기만, CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_675bccb18aa2` (taskId STOCK-S4-CARDNEWS-HANDOFF-READ). 기존 앱 파일·권한·예약·공용 파일·계정·DB·비용·빌드·배포 변경 0. 같은 근거의 기존 결과 없음(`.ai/results`에 STOCK 결과 0).
대상: 주식 `f5fdcb912` `stock-market-dashboard/docs/HANDOFF_S4_DRAFT_SPEC.md` §3 연결 B, `src/lib/{drafts,draftGuard}.mjs` ↔ INSTA `insta_auto_poster/src/lib/cardnews/{types,sanitize,defaults,presets}.ts`, `src/app/api/projects/route.ts`.

## 1. INSTA 입력 규칙(HEAD 실제 값)
| 칸 | `sanitizeProject` 동작 | 주식 명세와 차이 |
|---|---|---|
| 전체 | `plan`·`style`·`pages[]` 없으면 **거부**, `pages` 11장 이상 **거부** | 명세는 pages·caption만 → 가져오기 쪽이 `defaultProject()`의 plan·style로 감싸야 함 |
| `plan.pageCount` | `PAGE_COUNTS = [4,5,6,7,8,9,10]` 밖이면 기본값으로 바꿈(장 배열은 그대로) | 초안이 1~3장이면 장 수 표시와 실제 장 배열이 어긋남 → 4장 미만이면 가져오기 거부 또는 4장으로 보충 결정 필요 |
| `title` | 80자 **잘라냄** | 같음 |
| `headline`·`sub` | 120·300자 **잘라냄** | 같음 |
| `list`·`vs` 점 | 4개(vs 2개)까지 잘라냄, title 60·desc 200 잘라냄, **최소 개수 검사 없음** | 명세의 「1개면 일반 카드로」는 INSTA가 안 해 줌 → 주식 쪽(또는 가져오기)에서 처리 |
| `number` | value 16·label 60 잘라냄 | 같음 |
| `caption` | hook 200·body 1500·cta 300·fullCaption 2500 잘라냄, hashtags 문자열만 35개, **태그 길이·# 형식 검사 없음** | 명세는 35개만 언급 |
| 이미지 | `imageUrl(s)`는 이 회원 저장소 접두사만 통과, 나머지 버림 | 초안은 이미지 없음 → 앱 기본 배경 |
| 저장 | `POST /api/projects`: `authorize()`(로그인+이용권) → 본문 300KB 상한 → 회원당 100개 상한 → `cns_projects`에 본인 user_id로 저장(RLS) | 서버 라우트 새로 만들 필요 없음 |
- ⚠ 수치 보존 위험: INSTA는 **넘치면 조용히 잘라낸다**. 숫자가 든 문장이 한도 끝에서 잘리면 수치가 바뀐 채 저장될 수 있다 → 가져오기 전에 한도 초과를 **거부**(잘라내지 않음)해야 한다.

## 2. 최소 접점(권장)
1. 주식 대시보드 미리보기의 「카드뉴스로 보내기」가 `https://auto-instagram-posting.buylife.xyz/cardnews?…#stock-draft=<base64url JSON>`을 새 탭으로 연다 — `#` 뒤라 서버·로그로 가지 않음(기존 `refHandoffHash` 넘기기와 같은 방식).
2. INSTA 카드뉴스 홈(`src/app/(dashboard)/cardnews/page.tsx`)이 `#stock-draft`를 읽고 즉시 주소에서 지움 → 새 순수 함수(예: `src/lib/cardnews/stockDraftImport.ts`)가 ① `kind === "stock-daily-facts"`·`schemaVersion === 1`·필수 칸·형식 검사 ② 칸별 한도 **초과 시 거부**(잘라내지 않음) ③ 권유 표현 검사(주식 `draftGuard`의 `BANNED_PHRASES` — 아래 의존성) ④ 1~3장이면 거부 안내, `list` 1개면 일반 카드로 ⑤ `defaultProject()`로 plan·style을 채워 `ProjectData` 생성(AI 호출 없음, `startMode: "topic"`, `remake` 없음).
3. 회원이 미리보기 화면에서 확인 → 기존 `POST /api/projects`로 저장(서버 `sanitizeProject` 한 번 더) → 문구 화면으로 이동. 게시는 회원이 기존 흐름대로.
- 서버 쪽에서도 권유 표현을 다시 막으려면 선택 B: 새 `POST /api/cardnews/import/stock`(로그인·이용권 → 같은 검사 → `sanitizeProject` → 저장). 회원 본인 초안이라 화면 검사만으로도 다른 회원 피해는 없지만, 「권유 표현 없는 초안만 들어온다」를 보장하려면 B가 안전.

## 3. 검수 조건(구현 때)
| 구분 | 기대 |
|---|---|
| 보안·접근 | 로그인·이용권 없는 회원 → 저장 401/403·DB 0, 다른 회원 user_id는 요청에 실어도 무시(세션 회원), `#` 값은 서버 요청·로그에 없음, 300KB 초과 413 |
| 형식 | `kind`·`schemaVersion` 다름·JSON 깨짐·필수 칸 없음 → 거부 안내, 저장 0 |
| 권유 표현 | `BANNED_PHRASES` 각 1개·띄어쓰기 변형 → 거부, 면책 문구(`disclaimer`) 캡션에 유지 |
| 누락·초과 | 장 0·1~3·11장, 칸 한도 +1자, 해시태그 36개 → 거부(잘라내지 않음), 한도 정확히 = 통과 |
| 수치 보존 | 합성 fact set의 모든 숫자 문자열이 저장된 `ProjectData`에 바이트 그대로(새 숫자 0, 잘린 숫자 0) |
| AI | 가져오기·저장 과정 AI 호출 0(문구 재작성 없음) |
| 기존 동작 | 일반 카드뉴스 만들기·떡상 리메이크·예약 게시 흐름 변화 0 |

## 4. 의존성
- 권유 표현 목록: 주식 `stock-market-dashboard/src/lib/draftGuard.mjs`(프로그램끼리 서로 불러오기 금지 → **공용 기준 코드로 등록 후 INSTA에 사본**, 예: 공용 이름 `stock-draft-guard`, 기준은 주식 담당).
- 초안 모양: 주식 `src/lib/drafts.mjs`가 `draft.pages`·`caption` 모양과 한도를 INSTA 값(위 표)과 같게 유지 — 바뀌면 `schemaVersion` 올림.
- 주식 쪽 시험은 「tests not run - Mac mini」 상태(f5fdcb912 메시지) → 먼저 주식 담당 시험 통과가 전제.
- INSTA 담당 승인(명세 「카드뉴스 담당 승인 필요」) — SNS 담당이 INSTA 범위이므로 구현 배정 시 SNS가 맡을 수 있음.

## 5. 구현 예정 경로(아직 만들지 않음)
- INSTA: `src/lib/cardnews/stockDraftImport.ts`(새), `src/lib/cardnews/stockDraftGuard.ts`(공용 사본, 새), `src/app/(dashboard)/cardnews/page.tsx`(해시 읽기·미리보기 띠), `tests/cardnews/stockDraftImport.test.mjs`(새), 선택 B면 `src/app/api/cardnews/import/stock/route.ts`(새).
- 주식: 미리보기 「카드뉴스로 보내기」 버튼(`public/drafts.mjs`), 공용 기준 등록(`docs/SHARED_MODULES.md`·`scripts/check-shared-modules.mjs` — 공용 문서라 safe-commit).
