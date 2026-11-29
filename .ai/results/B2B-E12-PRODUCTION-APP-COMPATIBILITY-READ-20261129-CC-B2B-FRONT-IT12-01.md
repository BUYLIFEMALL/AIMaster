# B2B E12 — 운영 0083과 프런트 앱 호환 읽기 대조 (CC-B2B-FRONT-IT12-01, Claude-IT12-b2bfront)

- 배정: Orca task_f7dd63ad47f1 / ctx_a3e4fdfe2a7b, Master msg_e0003622542f (수락 msg_0e80fdf3e370)
- 기준
  - 0083 원문: `mall-builder/supabase/migrations/0083_mall_builder_hq_templates.sql`. blob 02edab45086aeb93fdc407785cf16391d0ae9481이 01edc0636과 HEAD에서 같다. LF sha256은 2cf46661f30aa6624636e543dfc337466c322d6072757327432b1954fdc2945f로, 런북이 적용한 원문과 같다.
  - 운영 결과: Master msg_4db41e58f526. ref esgxyikcnnvmlhygjkth, precheck 11/11, version 20261129065806, verify 15/15.
  - 프런트: HEAD의 12개 파일(아래 표). 작업본 내용(CR 제거 뒤 hash-object)이 HEAD blob과 12/12 같다. 공용 스테이징에 `D`/`??`로 보이는 것은 index.lock 때문에 남은 옛 상태이고, 파일은 그대로 있다.
- 방법: 정적 읽기만 했다. 실제 계정·브라우저·DB·API·is_admin·공유 제품 변경·stage/commit·배포는 0건이다. 이미 닫힌 백엔드·SNS 대조와 기존 시험 묶음은 다시 돌리지 않았다. 새로 실행한 것은 Node `Date.parse` 형식 확인 한 번뿐이다(아래 3-6).

## 1. 함수 8개와 프런트 호출 대응표

| # | 0083 공개 함수(서명) | 반환 | 프런트 호출 위치 | 인자 이름 | 결과 처리 | 판정 |
|---|---|---|---|---|---|---|
| 1 | `mall_builder_is_hq_admin()` | boolean | `src/lib/builder/hq-store.ts:12` isHqAdmin ← `hq/templates/page.tsx:15`, `actions.ts:23` gate | 없음 | `!error && data === true`. 오류·함수 없음이면 false(fail-closed) | 일치 |
| 2 | `mall_builder_hq_template_save(p_id uuid, p_template_key text, p_meta jsonb, p_design jsonb, p_source_store_id uuid = null, p_timesale_days jsonb = '{}')` | uuid | `actions.ts:42` rpcSave ← capture(71)·saveMeta(87)·newVersion(103) | p_id, p_template_key, p_meta, p_design, p_source_store_id, p_timesale_days (6/6) | `data as string`를 새 id로 쓴다. error.message를 화면에 그대로 보인다 | 일치 |
| 3 | `mall_builder_hq_template_submit(p_id uuid)` | void | `actions.ts:121` | p_id | error만 본다 | 일치 |
| 4 | `mall_builder_hq_template_reject(p_id uuid, p_reason text)` | void | `actions.ts:126` | p_id, p_reason | 앱이 trim 뒤 1~200자로 먼저 막는다. SQL도 trim 뒤 1~200자 | 일치 |
| 5 | `mall_builder_hq_template_publish(p_id uuid, p_checklist jsonb, p_revision integer)` | void | `actions.ts:133` | p_id, p_checklist, p_revision | 점검표 5키와 양의 안전 정수 revision을 앱이 먼저 확인한다 | 일치 |
| 6 | `mall_builder_hq_template_withdraw(p_id uuid)` | void | `actions.ts:136` | p_id | error만 본다 | 일치 |
| 7 | `mall_builder_hq_template_republish(p_id uuid)` | void | `actions.ts:139` | p_id | 화면 조건 `checklistMatches(checklist, revision)`이 SQL 조건 `checklist->'revision' = to_jsonb(revision)`과 같다(아래 3-4) | 일치 |
| 8 | `mall_builder_hq_templates_published()` | jsonb 배열 | `admin/design/templates/page.tsx:24`(갤러리), `admin/design/page.tsx:42`(편집기 `?template=hq-…`), `hq-store.ts:19` getPublishedHqRows | 없음 | 갤러리·편집기는 try/catch와 error를 null로 받아 `galleryHqCards`/`openHqTemplate`로 넘긴다. getPublishedHqRows는 오류면 []를 돌려주고, 화면 연결 경로에서는 쓰지 않는다 | 일치 |

- 모든 쓰기 동작(2~7)은 `transition()`/`rpcSave()` 안에서 `gate()`를 거친다. gate는 로그인 확인 뒤 1번 함수를 부르고, id는 `/^[0-9a-f-]{36}$/i`로 막는다. SQL도 8개 함수 모두 첫 줄에서 `mall_builder_is_hq_admin()`을 다시 확인하므로(42501) 이중으로 막힌다.
- 표를 직접 읽는 곳은 두 군데다: `hq-store.ts:50` listHqTemplates와 `:58` getHqTemplate. 읽는 칸 18개(`id, template_key, version, status, name, description, industries, moods, default_color, color_picker, design, timesale_days, revision, source_store_id, checklist, reject_reason, updated_at, published_at`)는 모두 0083 표에 있다(18/18). RLS 정책 `mall_builder_hq_templates_read`(SELECT, authenticated, is_hq_admin)에 따라 본사 관리자에게만 행이 보이고, 관리 화면은 관리자가 아니면 404다. verify 3번(정책은 SELECT/{authenticated} 2개뿐)과 맞는다.
- service role(관리자 키)을 쓰는 곳은 0개다. 모두 로그인한 사람의 `createClient()`(server)로 부른다.
- anon: SQL은 8개 모두 anon에서 실행 권한을 거둔다(verify 10번 0). 프런트의 8번 호출 경로는 모두 로그인과 직원 확인 뒤에만 실행된다(갤러리 `templates/page.tsx:16-17`과 편집기 `design/page.tsx:27`은 `getStaffStore(slug, 돌아올 주소)`로 확인하고, 직원이 아니면 `<NoPermission />`을 돌려준다. RPC는 그 뒤 24행과 42행에서 부른다).

## 2. 갤러리 RPC 반환 칸과 프런트 읽기 대응

| SQL `jsonb_build_object` 칸 | 프런트 읽는 곳 | 프런트 규칙 | 판정 |
|---|---|---|---|
| `id` | `hq-open.ts:33` validHqRows | UUID 정규식, 등록표 id와 겹치면 버린다 | 일치(gen_random_uuid) |
| `key` | `hq-gallery.ts` readHqGalleryRows | `KEY` `^[a-z0-9-]{1,40}$` | 일치(표 check와 같은 식) |
| `version` | 같은 곳 | 안전 정수 ≥1 | 일치(check version>=1) |
| `status` | 같은 곳 | 없거나 `published`만 받는다 | 일치(where status='published') |
| `name` | 같은 곳 | 1~30(UTF-16 길이) | 일치. 앱 저장이 같은 기준으로 먼저 막는다(3-1) |
| `description` | 같은 곳 | 80자로 자른다 | 일치 |
| `industries` | 같은 곳 | INDUSTRIES 8개에 든 것만, 중복 제거, 1~3개 | 일치(SQL check 목록이 앱 INDUSTRIES와 같은 8개, 순서도 같음) |
| `moods` | 같은 곳 | 1~20자, 5개까지 | 일치(SQL은 개수 ≤5만 본다. 길이는 앱 readHqMeta가 저장 전에 막는다) |
| `default_color` | 같은 곳 | `findColor`에 있는 값만, 없으면 null | 일치(COLOR_PRESETS 12개 id가 모두 SQL 식 `^[a-z0-9-]{1,30}$`에 맞음) |
| `colorPicker` | 같은 곳 | boolean만, 없으면 true | 일치(not null boolean) |
| `design` | 같은 곳·validHqRows의 verifyHqDesign | 7조각 객체, 저장 경계와 같은 검사 | 일치(SQL hq_template_check·structure. 앱 HQ_SHAPE와 같은 JSON인지는 기존 hq-templates-sql 시험이 맡으며, 이번에 다시 돌리지 않음) |
| `timesaleDays` | `hq-open.ts:36` readTimesaleDays | 타임세일 블록 id만, 정수 1~30 | 일치(SQL도 같은 규칙. JSON 정수 표기만 받음) |
| `published_at` | 같은 곳 | `Date.parse`가 유한해야 하고, 최신 판 고르기에 쓴다 | 일치(3-6 참고) |

돌려주지 않는 칸(source_store_id, created_by/reviewed_by/published_by, checklist, reject_reason, 기록)은 프런트 갤러리·편집기도 읽지 않는다. 내보내지 않는 칸에 기대는 곳은 0개다.

## 3. 세부 대조(어긋남 후보를 하나씩 확인)

1. **이름·설명 길이:** 앱 `readHqMeta`는 JS `trim()` 뒤 UTF-16 길이로 이름 1~30, 설명 ≤80을 본다. SQL은 `trim()`(공백만) 뒤 `char_length`(코드 포인트)로 본다. 앱 기준이 같거나 더 엄격하다. 앱이 통과시켰는데 DB가 거절하는 경우는 정적으로 보이지 않는다.
2. **업종:** 앱 `INDUSTRIES = [b2b, general, fashion, beauty, food, living, digital, kids]`가 SQL `industries <@ array[…]`와 8/8 같다. 앱이 중복을 없애고 1~3개를 보낸다. SQL은 중복을 없애지 않지만 앱 입력이 이미 중복 없는 값이다.
3. **템플릿 key:** 앱 `KEY`, 갤러리 `KEY`, SQL 표 check, save 함수 검사가 모두 `^[a-z0-9-]{1,40}$`이다. 앱은 trim한 값을 보낸다.
4. **점검표·판 번호:** 앱 `HQ_CHECKLIST` 키 `m375, d1280, identity, claims, contrast`가 SQL publish 검사 배열과 5/5 같다. publish는 점검표를 `{5키: true, revision}`으로 저장한다. 화면의 `checklistMatches`(5키 모두 true + `revision` 숫자 === 행 revision)와 SQL republish 조건(`checklist is not null and checklist->'revision' = to_jsonb(revision)`)은 publish가 남긴 값에 대해 같은 결론을 낸다. SQL은 5키를 다시 보지 않지만, publish 말고는 checklist를 채우는 경로가 없다(save와 reject는 null로 지움).
5. **타임세일 일수:** 앱 `Number.isInteger`, 1~30. SQL `jsonb_typeof = number`, 텍스트 `^[0-9]+$`, 1~30. JS가 보내는 정수는 `JSON.stringify`로 `1` 같은 정수 표기가 되므로 SQL 텍스트 검사를 통과한다. 앱이 `1.0` 같은 표기를 보낼 경로는 없다.
6. **공개 시각 형식:** 0083은 `published_at`(timestamptz)을 jsonb로 돌려준다. Postgres 표기는 마이크로초 6자리다(예: `2026-11-29T06:58:06.123456+00:00`). Node v26.13.1에서 `Date.parse`를 시험하니 6자리, 자리 없음, 1자리, 공백 구분 `+00` 네 형식이 모두 유한한 값이었다. 브라우저가 아니라 서버(Next.js server component)에서 해석하므로 같은 런타임 계열이다. 다만 운영 Vercel의 Node 판이 같은지는 확인하지 않았다(미확인 2).
7. **오류 문구:** SQL `raise exception`의 한국어 문구가 PostgREST `error.message`로 와서 `{ ok:false, error }`로 화면에 그대로 보인다. 42501 코드가 HTTP 403이 되어도 message는 같다. 앱이 특정 문구에 기대어 분기하는 곳은 0개다.
8. **동시성:** 같은 key의 공개 판은 하나뿐이다(부분 고유 색인 + advisory lock). 앱 화면의 `otherPublished` 표시는 안내용이고, 실제로 막는 것은 SQL이다. 그래서 어긋나도 데이터가 틀어지지 않는다.

## 4. 어긋남(정확한 위치)

- **기능 어긋남: 0건.** 8개 함수의 이름·인자·반환·권한 흐름, RPC 반환 칸 13개, 표 직접 읽기 칸 18개가 모두 맞는다.
- 문서·주석 어긋남 3건(동작 영향 없음. 이번 배정은 코드 변경 금지라 고치지 않았다):
  1. `0083_mall_builder_hq_templates.sql:4` 머리 주석의 「함수 10개(공개 8 + 내부 2)」는 실제와 다르다. 실제 내부 함수는 5개다(hq_template_log, hq_template_shape, hq_shape, hq_template_structure, hq_template_check). 런북 verify 6번은 5개로 검사하고 15/15 통과했다. 적용된 원문의 지문이 바뀌므로 이 파일은 고치지 말고, 고칠 일이 생기면 플랜 문서에서 바로잡는 것을 권한다.
  2. `hq-store.ts:5`, `actions.ts:3`, `hq/templates/page.tsx:12`의 「0083 가칭」, 「적용 전에는 404」 주석은 이제 지난 내용이다(0083은 운영 20261129065806에 적용됨).
  3. `.ai/results/B2B-IT12-E12-0083-READINESS-CC-B2B-FRONT-IT12-01.md` 4절 A1의 「기존 39종」, 「레이아웃 39종」은 지금 코드와 다르다. 갤러리 문구는 `레이아웃 {LAYOUTS.length}종`으로 수를 세어 만들고, 5차 묶음(5affff592)까지 들어간 지금은 수가 더 많다. 인수 때는 「숫자가 그 배포의 LAYOUTS 수와 같다」로 판정해야 한다.

## 5. 미확인

1. **운영 앱에 E12 코드가 있는지:** 이것이 가장 중요하다. 운영 앱 v1.18(`dpl_54qyBQfPaG5ZQAs8ShBhPPhXJ6kw`, 2026-11-28)의 기록 범위는 「v1.17 기준 + 0118 호환 3경로 + 버전 한 줄」이다. E12 커밋 01edc0636(11-28 22:53)과 76a89ffaa(11-28 23:56)는 origin/master에 아직 올라가지 않았다(IT12 확인). 기록된 제품 트리 `d35ad4b1`은 이 저장소에서 객체를 찾을 수 없어 직접 대조하지 못했다. 그래서 지금 운영 앱이 0083 함수를 부르는 코드를 가졌는지는 확인하지 못했다. 정황으로는 갖고 있지 않을 가능성이 크다. 그렇다면 0083 적용은 지금 운영 화면에 영향이 없고, 화면 인수 A·B는 E12가 들어간 배포 뒤에만 의미가 있다.
2. 운영 Vercel 함수의 Node 판과 `Date.parse` 동작(3-6)
3. 실제 PostgREST가 jsonb 반환 함수(8번)의 결과를 배열로 그대로 주는지. 정적으로는 `returns jsonb`라 배열 하나를 그대로 받는다. 실제 호출은 금지 범위라 하지 않았다.
4. 운영에서 1번 함수 결과: 운영 `profiles.is_admin`을 가진 계정이 있는지는 계정 정보라 조회하지 않았다.

## 6. READINESS 4절 A·B 전제 조건

공통(A·B 모두)
1. 0083 운영 적용: **충족**(20261129065806, verify 15/15)
2. E12 코드가 든 앱 배포: **미충족·미확인**. 대상 커밋은 01edc0636(관리 화면·규칙·저장소), 76a89ffaa(갤러리·편집기 연결 4경로), 그리고 갤러리 문구에 영향을 주는 5affff592다. push와 배포 순서는 Master가, 운영 배포 승인은 주인님이 정한다.
3. 인수 대상 몰 `<slug>`와 그 몰의 직원 시험 계정. 일반 회원 계정과 비로그인 상태(A5·A7)도 필요하다. 계정 준비와 로그인은 IT12 범위 밖이다(주인님 또는 Master가 준비).
4. ego-lite 계정이 그 앱 주소에 로그인한 상태. IT12는 로그인을 시도하지 않는다.
5. 「39종」 문구를 바꾼 판정 기준(4-3)

A(공개본 없음)에 더 필요한 것
- 운영 공개 판 0개. verify 15번 「자료 0줄」로 적용 직후 충족됐다. 인수 직전에 Master 읽기 1회로 다시 확인한다.
- A6에는 본사 관리자가 아닌 계정이 필요하다. 지금 운영에 is_admin=true 계정이 있으면 그 계정은 A6 대상에서 뺀다.

B(공개본 있음)에 더 필요한 것
- 본사 관리자 판정이 참인 시험 계정(운영 `profiles.is_admin = true`). 운영 쓰기이므로 주인님의 별도 승인과 Master 실행이 필요하다.
- 공개 판 1개 이상. 관리 화면에서 원본 몰 사본 → 검토 → 공개를 해야 하고, 이것도 운영 쓰기다. 공개하면 모든 몰의 갤러리에 보이므로 주인님 승인이 필요하다. B5에는 타임세일 블록이 있는 판, B6에는 색 고르기를 끈 판, B7에는 철회한 판이 필요하다.
- 인수가 끝난 뒤 시험 공개 판을 철회할지, is_admin을 되돌릴지 미리 정해야 한다.

## 7. 결론

- 0083(운영 적용본)과 HEAD 프런트 코드는 정적으로 호환된다. 기능 어긋남은 0건이다.
- 문서 어긋남 3건은 동작에 영향이 없다.
- 가장 큰 미확인은 「운영 앱에 E12 코드가 배포되지 않았을 수 있음」이다. 화면 인수 A·B는 그 배포가 끝난 뒤에 해야 하고, B는 is_admin 지정과 시험 공개라는 운영 쓰기 두 가지가 별도로 승인돼야 한다.
- 이번 작업에서 IT12가 한 변경은 이 문서 하나다. stage/commit은 하지 않았다.
