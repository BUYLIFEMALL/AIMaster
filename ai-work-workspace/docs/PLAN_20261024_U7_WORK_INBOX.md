# U7 업무 받은편지함 — 상세 개발 플랜 (2026-10-24)

> **현재 상태(2026-11-13 점검)**: ✅ 완료 — 공용 표 `work_inbox`(승인·적용) + 「📨 받은 업무」 화면 v1.18 배포(2026-10-25).

- 대상: AI 업무 워크스페이스 자동화(`ai-work-workspace`) · ① AIMaster 운영 · DB ref `esgxyikcnnvmlhygjkth`
- 역할: `workspace` · 세션 `claude-win-20261024-workspace`
- 근거: 확장 로드맵 `docs/PLAN_20261024_EXPANSION_ROADMAP.md` §3-1(연계 방식)·§5(U7)
- 상태: **주인님 승인 대기**(공용 DB에 표 1개 추가 = 스키마 변경)

## 1. 무엇을 만드나 (한 줄)
다른 AIMaster 자동화 프로그램의 결과물(회의 분석·할 일·번역본·수집 자료 등)이 **회원 본인의 「받은 업무」함에 모이고**, 워크스페이스에서 버튼 하나로 **페이지로 만들거나 데이터베이스 표의 행으로 넣는** 기능입니다. 노션에 없는 AIMaster만의 차별점(로드맵 §2-4)입니다.

## 2. 왜 공용 표인가
- AIMaster 규칙상 프로그램끼리 서로의 API를 부르지 않고 각자 독립 배포합니다. 그래서 공용 DB에 **회원별 받은편지함 표 하나**를 두고, 보내는 프로그램은 표에 한 줄을 넣기만, 워크스페이스는 읽기만 합니다.
- 회원 연동 정보 공용 규칙(`docs/MEMBER_INTEGRATIONS.md`)처럼, 나중에 다른 프로그램도 같은 표를 재사용합니다(U8~U10).

## 3. DB 설계 (승인 필요)
```sql
create table public.work_inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_slug text not null check (source_slug ~ '^[a-z0-9-]{2,60}$'),   -- 보낸 프로그램 programs.slug
  kind text not null default 'note' check (kind in ('note','task','meeting','document','table','link')),
  title text not null check (char_length(title) between 1 and 200),
  body_md text not null default '' check (char_length(body_md) <= 200000), -- 본문(마크다운)
  data jsonb not null default '{}'::jsonb,                                -- 표 행으로 넣을 구조 데이터(선택)
  source_url text,                                                         -- 원본 결과 화면 주소(선택)
  created_at timestamptz not null default now(),
  imported_at timestamptz,                                                 -- 워크스페이스로 가져간 때
  imported_ref text                                                        -- 만든 페이지 id
);
create index work_inbox_user_created on public.work_inbox (user_id, created_at desc);
alter table public.work_inbox enable row level security;
create policy work_inbox_select_own on public.work_inbox for select using (auth.uid() = user_id);
create policy work_inbox_update_own on public.work_inbox for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy work_inbox_delete_own on public.work_inbox for delete using (auth.uid() = user_id);
-- insert 정책 없음: 보내기는 각 프로그램 서버가 로그인 회원을 확인한 뒤 서버 키로만 넣는다(내용 검증을 서버 한곳에서)
```
- **회원 데이터 격리**: 모든 읽기·고치기·지우기는 본인 줄만(RLS). 서버 코드도 항상 `user_id`로 거른다.
- **30일 자동 삭제**: 받은편지함 줄은 생성일 기준 30일 뒤 삭제(가져가지 않았어도). 워크스페이스로 가져가 만든 페이지는 회원 업무 자료라 삭제 대상이 아닙니다(1단계 결정 §7-1과 같음). 삭제는 워크스페이스의 하루 1회 운영 정리 작업(`/api/cron/jobs`)에 붙입니다.
- 마이그레이션 파일: `ai-work-workspace/supabase/migrations/20261024001700_work_inbox.sql`(승인 뒤 크롬 SQL 편집기에서 적용).

## 4. 워크스페이스 화면
1. 좌측 메뉴에 **「📨 받은 업무」**(새 항목 수 배지). 기존 「보관함」(알림)과 이름이 겹치지 않게 했습니다.
2. 목록: 보낸 프로그램 이름·종류 아이콘·제목·받은 때·가져감 표시. 위에 「안 가져간 것만 보기」.
3. 항목을 누르면 오른쪽에 본문 미리보기 + 3D 버튼 3개
   - **「페이지로 만들기」**: 「내 페이지」 아래(또는 고른 위치)에 새 페이지를 만들고 본문 마크다운을 블록으로 넣음 → 만든 페이지로 이동
   - **「표에 행으로 넣기」**: 데이터베이스를 고르면 제목 = 이름, `data`의 키가 같은 이름의 속성으로 들어감(없는 속성은 본문으로)
   - **「삭제」**
4. 비어 있을 때: 「다른 자동화 프로그램에서 『업무 워크스페이스로 보내기』를 누르면 여기로 모입니다」 안내와 연계 예정 프로그램 목록.
5. 매뉴얼(`/guide`)에 「받은 업무」 사용법 구역 추가(3단계 카드).

## 5. 다른 프로그램이 쓰는 방법 (U8 이후, 이번에는 문서·기준 코드만)
- 기준 코드 `ai-work-workspace/src/lib/workInbox.ts`의 `sendToWorkInbox({ userId, sourceSlug, kind, title, bodyMd, data, sourceUrl })` — 서버 전용, 길이·형식 검사, 서버 키로 insert.
- 다른 프로그램은 이 파일을 사본으로 가져가 결과 화면에 「업무 워크스페이스로 보내기」 버튼을 답니다(공용 기준 코드 규칙, `docs/SHARED_MODULES.md` 등록).
- 사용 안내 문서: `docs/WORK_INBOX.md`(표 구조·보내는 법·주의).

## 6. 시험 방법
- 아직 보내는 프로그램이 없으므로, **시험 계정에 시험 항목 2개를 SQL로 넣어** 확인합니다(메모 1개, 할 일 표 데이터 1개). 시험 뒤 지웁니다.
- 연결부 시험: 다른 회원 줄이 안 보임(격리), 가져가기 뒤 `imported_at` 기록, 30일 지난 줄 삭제.
- 크롬(시험 계정): 받은 업무 목록 → 페이지로 만들기 → 페이지 내용 확인 → 표에 행으로 넣기 → 행 확인.

## 7. 순서
1. 승인 → SQL 적용(운영 DB, 크롬 SQL 편집기) + 마이그레이션 파일
2. 서버: 받은편지함 목록·가져가기·삭제 명령(로그인 + 프로그램 권한 확인, `user_id` 필터), 30일 삭제를 운영 정리 작업에 추가, `sendToWorkInbox` 기준 코드
3. 화면: 좌측 메뉴·목록·미리보기·버튼·매뉴얼
4. 시험(연결부·로컬 빌드) → 배포 → 크롬 확인 → 문서(공용 안내 `docs/WORK_INBOX.md`, 비교표, 아이디어 표, 인수인계)

## 8. 비용
| 항목 | 내용 | 비용 |
|---|---|---|
| 개발·시험 | 유료 AI 호출 없음 | 없음 |
| 배포 | Vercel 빌드 1회(v1.18) | 빌드 1회 |
| 운영자 인프라 | 공용 DB 표 1개(작은 글 데이터, 30일 삭제) | 사실상 없음 |
| 회원 부담 | 없음 | 없음 |

## 9. 주인님 결정 필요
1. **공용 DB에 `public.work_inbox` 표 추가**(위 SQL) — 승인 여부
2. 가져간 줄도 30일 뒤 받은편지함에서 지우는 방식(만든 페이지는 남음) — 추천안 그대로 갈지

## 10. 받은 업무 「표에 넣기」 재시도 중복 방지 — 서버 전용 receipt 설계안 (2026-11-21, WS-INBOX-RECEIPT-DOC, Master `msg_9126a84d07bf`, [역할: workspace])

> 상태: **설계안(읽기 기반)**. 코드·DDL 작성/실행·정책 확정·운영·빌드·배포 없음. 아래 「결정 필요」가 정해진 뒤 별도 승인으로 구현한다.
> 적용 범위: **기본 표(`aww_work_inbox_db`)로 가는 새 가져오기만**, 같은 회원·같은 받은 업무 항목·같은 기본 표. 회원이 고른 표(`dbId`)·페이지·캘린더 가져오기와 기존 `markImported` 호출자는 그대로.

### 10-1. 왜 필요한가
- 행 추가(로컬 PG 거래)와 「가져감」 표시(`markImported`, Supabase `work_inbox`, 커밋 뒤 외부 호출)가 한 거래가 아니다.
- 중복이 생기는 경우: 표시가 `error`를 돌려줌(지금은 확인하지 않아 200으로 넘어감) / 표시 중 예외 / 표시는 됐지만 응답 유실 / 같은 항목 동시 두 요청.
- 채택하지 않은 근거: `block.format` 숨은 표식(편집자가 쓰고 복제·이동으로 퍼질 수 있음), `imported_ref` 단독 조기 차단(행 존재·권한·출처를 입증하지 못함), 기존 `applied_tx`(클라이언트 거래 재전송 방지용·id를 클라이언트가 정함·2일 정리·재허용 불가), `import_jobs`(큰 ZIP 작업 상태, 의미·정리 주기 다름).

### 10-2. receipt 표(제안 구조 — 실행하지 않음)
| 열 | 뜻 |
|---|---|
| `user_id` | 회원 |
| `inbox_id` | 받은 업무 항목 id(Supabase `work_inbox.id`) |
| `table_id` | 넣은 기본 표 블록 id |
| `row_ids` | 그 거래에서 만든 행 블록 id 목록(JSON 글자) |
| `created_time` | epoch **밀리초** |

- 기본키 (`user_id`, `inbox_id`, `table_id`). 다른 로컬 표처럼 SQLite 문법으로 쓰면 `pg/translate.ts`가 바꾼다 — `created_time INTEGER`는 **`BIGINT`로 번역**된다(epoch ms는 32비트 정수를 넘으므로 BIGINT여야 함; translate.ts L8·L108 `INTEGER→BIGINT`).
- 서버 전용: `records` 밖이라 편집 거래·복제(`TreeCopier`)·내보내기·검색에 나오지 않고, 회원 RPC로 읽거나 쓰는 경로를 만들지 않는다.

### 10-3. 실제 잠금과 조건
- **최초 생성**(이미 구현, `2fd9bb2b1`): 한 거래에서 `space`→`space_view`→`user_settings` FOR UPDATE(`lockRecords` 정렬). 이 거래에서 표·행·receipt를 함께 쓴다. 새 표 id라 receipt 충돌이 없다.
- **기억된 표·동시 승자에 넣기**: 지금 `mergeCsv` 거래가 표 블록(`block`)→`collection`→보기들(`collection_view`) FOR UPDATE 후 `databaseOrThrow`·`spaceOrThrow`를 다시 확인한다(import.ts L1063~). receipt 판단은 이 잠금 안에서 한다 — 같은 표에 넣는 두 요청은 표 블록 잠금으로 줄을 선다.
- **행 삭제·이동은 표 잠금을 공유하지 않는다**: 일반 편집 거래(`applyTransactions`)는 연산 대상 포인터만 잠근다(records.ts L268) — 행을 휴지통에 보내거나 다른 표로 옮기면 **그 행 블록**(과 이동 대상)만 잠기고 표 블록은 잠기지 않는다. 그래서 「receipt의 행이 살아 있다」를 표 잠금만으로 판단하면 그 사이 삭제와 경합한다.
  - 대책: receipt를 먼저 읽어 `row_ids`를 얻고, **표 블록·컬렉션·보기·receipt 행 블록들을 한 번의 `lockRecords`로**(키 정렬 → 전역 순서 유지) 잠근 뒤 receipt를 다시 읽는다. 그사이 receipt가 바뀌었으면 409(되돌림, 다시 시도 안내). 행 삭제·이동 거래는 행 블록 하나만 잠그므로 교착이 없다.
  - 이 잠금 뒤 판단: receipt가 있고 `row_ids` 중 하나라도 `alive`이고 `parent_id`가 그 표 컬렉션이면 **건너뜀**(행 추가·가져오기 횟수 차감 0) → 표시만 다시.
- **`ON CONFLICT`는 직렬화를 대신하지 못한다**: 잠금 없이 두 거래가 모두 「receipt 없음」을 보면 둘 다 행을 넣고, `ON CONFLICT DO UPDATE`면 두 번째가 receipt를 덮어써 **행 중복이 그대로 남는다**. 그래서
  - 새 receipt는 **그냥 INSERT**(충돌하면 거래 전체 실패·되돌림 → 마지막 방어선),
  - 재허용 때는 **읽은 `row_ids`와 같을 때만 UPDATE**(비교 후 교체, 바뀐 줄 수 0이면 409),
  - 직렬화의 근거는 어디까지나 표 블록·행 블록 FOR UPDATE다.

### 10-4. 재허용 규칙
- 다시 넣음: receipt의 행이 모두 **삭제(`alive=false`)** 되었거나 **다른 표로 이동**(`parent_id`가 그 표 컬렉션이 아님)된 것이 확인된 경우에만.
- **정책 예외(안내만)**: 삭제 뒤 다시 넣은 다음 휴지통에서 옛 행을 **복원**하면 같은 항목 행이 둘이 될 수 있다 — 자동으로 막거나 지우지 않는다.
- 같은 표 안 복제본: receipt에 없는 행이라 판단에 쓰지 않는다(원본만 지우면 다시 넣음).
- 기본 표가 지워졌거나 다른 공간으로 옮겨져 새 기본 표가 생기면 `table_id`가 달라 새 receipt.

### 10-5. 보존·정리(고정하지 않음 — 비교만)
| 항목 | 원본 받은 업무(`work_inbox`) | receipt 후보 |
|---|---|---|
| 보존 | 생성 365일(`WORK_INBOX_RETENTION_DAYS`, 2026-11-11 보관 예외) | 원본보다 짧으면 원본이 남아 있는 동안 재시도 중복이 다시 가능 → 원본 이상 필요 |
| 관리자·시험 계정 | `retention_exempt` 회원은 지우지 않음(`runWorkInboxRetention` exempt) | 같은 예외를 따라야 함(아니면 원본은 남고 receipt만 사라짐) |
| 탈퇴 | 회원 정리 경로(account.ts 회원 삭제 구간: sessions·passwords 등) | 같은 목록에 추가 필요 |

- 후보: (가) 원본 정리 기준(365일 + exempt)에 맞춰 같이 정리, (나) 원본 행이 이미 없어진 receipt만 정리(외부 조회 필요), (다) 고정 일수(예: 400일). **400일 고정은 보류.**

### 10-6. 권한·비용·오류
- 권한: 잠근 뒤 `databaseOrThrow`(편집 권한)·`spaceOrThrow`·기억된 표가 지금 공간의 `collection_view_page`인지 다시. 받은 업무 항목은 `loadRow`가 `user_id`로 거른다.
- 비용: 가져오기 1회당 receipt 기본키 조회 1~2회·행 블록 잠금(보통 1개)·쓰기 1행. 정리 작업은 생성 시각 범위 삭제 1회. AI 호출 없음.
- 오류: 잠금 뒤 receipt가 바뀜·비교 후 교체 실패 → 409(되돌림, 다시 시도). 기본키 충돌 → 거래 되돌림·409. 그 밖은 지금 오류 계약 그대로.

### 10-7. 응답 계약(기본 경로만, 표시 실패는 200)
| 경우 | 응답 |
|---|---|
| 새로 넣음·표시 성공 | 200 `{ pageId, url, recordMap, status: "imported", marked: true }` |
| 새로 넣음·표시 실패(`error` 반환 또는 예외) | 200 `{ …, status: "imported", marked: false, notice: "표에 넣었습니다. 받은 업무의 「가져감」 표시는 저장하지 못했습니다. 다시 누르면 행을 더 넣지 않고 표시만 다시 합니다." }` — 중요 안내 |
| 이미 넣은 항목 | 200 `{ …, status: "already_imported", marked: true 또는 false, notice: "이미 이 표에 넣은 항목입니다(새 행 없음)." }` |

- 기존 선택 표·페이지·캘린더 응답과 기존 `markImported`는 바꾸지 않는다(기본 경로용 확인 버전만 새로). 화면(`InboxBoard`)에 notice를 띄우는 일은 별도.

### 10-8. 구현·공용 변경 최소 경계(승인 대상)
- `workInbox.ts`: 기본 경로 receipt 조회·판단·응답 상태, 표시 결과 확인.
- 공용 `import.ts`: `mergeCsv` 거래 본문을 호출자 거래 안에서 동기로 부를 수 있게 나누고(만든 행 id 반환), `mergeCsv` RPC 계약·동작은 그대로 — **별도 승인**. receipt 표 생성 SQL — **새 DB 구조, 별도 승인**.
- 정리 작업·탈퇴 정리 목록에 receipt 추가 — 보존 결정 뒤.

### 10-9. 시험안
1. 응답 유실: 같은 요청 두 번 → 행 1·차감 1·같은 pageId·두 번째 `already_imported`.
2. 표시 `error` 반환·예외 주입 → 200 `marked:false`·행 1 → 다시 → `already_imported`·`marked:true`·행 1.
3. 동시: 별도 연결이 표 블록을 쥔 채 receipt+행 커밋 → 대기 뒤 건너뜀.
4. 삭제 경합: 별도 연결이 receipt 행 블록을 쥔 채 휴지통 처리 커밋 → 대기 뒤 재허용으로 넣음(행 1 새로).
5. receipt 읽은 뒤·잠그기 전 다른 거래가 receipt 교체 → 409·0쓰기.
6. 다른 표로 이동·삭제 뒤 재허용 / 같은 표 안 복제는 판단 불변 / 복원 시 두 행(정책 예외 확인).
7. 행 추가 직후 실패 주입 → 행·receipt 모두 없음, 최초 생성 거래 실패 → receipt 없음.
8. 기본키 충돌 강제 → 되돌림·409.
9. 다른 회원·다른 표·선택 표·페이지·캘린더·`mergeCsv` RPC 기존 시험 불변.
10. receipt가 편집 거래·복제·내보내기·검색에 나오지 않음, `created_time`이 BIGINT로 만들어짐.
11. 정리: 결정된 기준·exempt·탈퇴만 지움.

### 10-10. 결정 필요
1. receipt 새 로컬 표(새 DB 구조) 승인.
2. 보존 기준(가·나·다)과 `retention_exempt`·탈퇴 정리 포함.
3. 재허용(삭제·이동 확인 시)과 복원 시 두 행 정책 예외 수용.
4. 공용 `mergeCsv` 본문 분리(행 id 반환) 승인.
5. 응답 `status`·`marked`·`notice` 문구, 화면 notice 표시 여부(별도 UI 작업).
