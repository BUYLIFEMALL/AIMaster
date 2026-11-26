# P3 — 페르소나 「회원이 지울 때까지 보관」 중앙 정리 예외 준비 (2026-11-26, CC-SNS-01)

- 근거: 주인님 「ㄴ으로 하고 회원이 지울 때까지 보관해」(설계 `docs/DESIGN_20261125_PERSONA_RETENTION.md`), Master `msg_583801fe0ee2`(준비만 — 공용 함수 운영 적용은 Master가 범위 점유 확인 뒤 별도 배정).
- 상태: **2026-11-26 19:46 KST 운영 적용 완료.** 이력 `20261126104630 aif_persona_keep_expired_skip`.

## 1. 현재 운영 중앙 정리 함수 (읽기 대조 2026-11-26)
- `public.member_storage_expired_files(max_rows integer default 500)` — sql·stable·security definer·`search_path ''`, 본문 md5(CR 제거) **9c16f51cae3a25bb623b7e9f47c64df3**.
- 대상: `profiles.retention_exempt and not retention_exempt_manual`(저장 구독으로 기간이 늘어난 회원) 중 `member_storage_policy`의 보관 일수가 있는 회원의 파일. 포스팅 여부로 일수를 고른 뒤 기간이 지난 것만.
- 기존 예외(이력): `0073_storage_expired_skip_workspace_files`(20261114163356, `workspace-files` 버킷) · `0076_storage_expired_skip_mall_private`(20261120015854, `mall-builder-private` 버킷).
- 일반 회원(30일)·관리자/시험 계정은 이 함수 대상이 아니다 — 인플루언서 앱 자체 30일 정리는 `history/`·`videos/`만 보며 `library/`는 원래 정리하지 않는다.

## 2. 후보 (한 줄 추가) — 2026-11-26 경계 보완판(Master `msg_6a2afa94ffa0`)
```sql
and not (o.bucket_id = 'aif-history' and o.name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/library/persona/')
```
- 파일: `tests/sql/candidates/aif_persona_keep_candidate.sql`, 본문 md5 **b74bac3208eaf8f2bdea8023e728c465**. 원문과 diff는 이 1줄뿐(나머지 글자 동일).
- 이전 초판(본인 접두 `starts_with(o.name, e.id || '/library/persona/')`, md5 7b4e7376…)은 6절 시험에서 「B 폴더 파일 이름에 A 번호가 있으면 A 귀속 행으로는 여전히 정리 후보」가 드러나 대체. 지금 판은 첫 폴더가 정규 소문자 UUID이고 바로 `library/persona/`가 이어지면 **귀속 회원과 무관하게** 제외한다.
- 정규식은 대소문자를 구분(`~`)하므로 대문자 UUID·길이가 다른 폴더·`{UUID}x/`·`library/` 없이 `persona/`·중간 폴더를 거친 `…/library/persona/`는 보호하지 않는다(6-1 경계 시험). 첫 초안의 `left(name, 52)`(접두 길이 53과 어긋남)는 지문 계산 중 발견해 이미 버렸다.

## 3. 대조 결과 (운영 읽기, 쓰기 0)
| 경우 | 제외? | 기대 |
|---|---|---|
| 본인 페르소나 JSON `{회원}/library/persona/{항목}/r-….json` | 예 | 보관 |
| 본인 페르소나 사진 `…/p-….jpg` | 예 | 보관 |
| 본인 장소·프롬프트(루트 `{회원}/library/{항목}.r-….json`) | 아니오 | 지금처럼 정리 |
| 본인 구형 원본 `{회원}/library/{항목}.json` | 아니오 | 지금처럼(구형은 이관 대상) |
| 본인 `history/` | 아니오 | 지금처럼 |
| 다른 버킷 같은 경로 | 아니오 | 지금처럼 |
| 다른 회원 폴더 안에 이 회원 번호 | 아니오 | 지금처럼(본인 접두만) |
| 비슷한 이름 `library/personax/` | 아니오 | 지금처럼 |
- 운영 현재: 정리 후보 0건, 이 예외로 빠질 파일 0건, aif-history 페르소나 객체 0개 → 적용해도 당장 바뀌는 결과 0.
- 회귀: 0073·0076 예외 두 줄과 보관 일수 판정은 글자 그대로 유지(diff 1줄).

## 4. 적용·원복 절차 (Master 배정 시)

운영 사전·사후 확인은 아래 카탈로그 조회를 사용한다. `aif_persona_keep_postcheck.sql`은 격리 시험 전용이다. 그 파일은 정리 후보를 최대 100,000행씩 두 번 조회하므로 운영에서 실행하지 않는다. 아래 조회는 정리 함수를 호출하지 않고 Storage 객체도 조회하지 않는다. 2026-11-26 03:46 KST 운영 읽기 결과는 Master 회신 `msg_f0ad96f94168`에 기록했다.

```sql
select md5(replace(p.prosrc, E'\r', '')) as body_md5,
       l.lanname as language, p.prosecdef as security_definer,
       p.provolatile as volatility, p.proconfig as settings,
       pg_get_userbyid(p.proowner) as owner, p.proacl::text as acl,
       pg_get_function_arguments(p.oid) as arguments,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_execute,
       exists (
         select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
         where a.grantee = 0 and a.privilege_type = 'EXECUTE'
       ) as public_execute,
       strpos(p.prosrc, $$o.bucket_id <> 'workspace-files'$$) > 0 as workspace_excluded,
       strpos(p.prosrc, $$o.bucket_id <> 'mall-builder-private'$$) > 0 as mall_excluded,
       strpos(p.prosrc, '/library/persona/') > 0 as persona_marker,
       (select count(*) from supabase_migrations.schema_migrations
        where name = 'aif_persona_keep_expired_skip') as p3_migrations
from pg_catalog.pg_proc p
join pg_catalog.pg_language l on l.oid = p.prolang
where p.oid = to_regprocedure('public.member_storage_expired_files(integer)');
```

| 확인 항목 | 적용 직전 | 적용 직후 |
|---|---|---|
| 본문 MD5(CR 제거) | `9c16f51cae3a25bb623b7e9f47c64df3` | `b74bac3208eaf8f2bdea8023e728c465` |
| 함수 속성 | `sql`, `STABLE`(`s`), `SECURITY DEFINER`, 빈 `search_path`, 소유자 `postgres`, `max_rows integer DEFAULT 500` | 동일 |
| 권한 | ACL `{postgres=X/postgres,service_role=X/postgres}`, `service_role` 실행 가능, `PUBLIC`·`anon`·`authenticated` 실행 불가 | 동일 |
| 보관 예외 | `workspace_excluded`·`mall_excluded` `true`, `persona_marker` `false` | 두 버킷 예외 `true`, `persona_marker` `true` |
| `aif_persona_keep_expired_skip` 이력 | 0건 | 1건 |

1. **직전 확인.** Master가 공유 DB 적용 순번과 작업자 한 명을 확정한다. 그 작업자가 대상 프로젝트와 적용판 SHA-256 `f97a39b407f635fbc572c3195c3eb8adb86f879388aa9661769efb3074d03a05`를 확인하고, 위 조회 결과가 한 행이며 적용 직전 기대값과 일치하는지 확인한다. `pg_stat_activity`에서 관련 실행이 0건인지 확인하되, 이는 조회 시점의 보조 근거다. 기대값 불일치나 겹치는 실행이 있으면 보류하고 Master에게 보고한다.
2. **적용과 사후 확인.** 지정 작업자만 사용자 확인 창에서 승인받은 뒤 `tests/sql/candidates/aif_persona_keep_candidate.sql`을 그대로 `apply_migration`으로 한 번 적용한다. 이름은 `aif_persona_keep_expired_skip`으로 지정한다. 같은 조회로 적용 직후 기대값을 확인하고 적용 시각·실제 마이그레이션 버전·확인 결과를 이 계획에 남긴다.
3. **중단.** 적용 요청이 실패하거나 응답이 불명확하면 먼저 같은 조회로 함수와 이력을 대조한다. 자동 재시도 없이 후속 작업을 보류하고 관측값을 Master에게 보고한다. 적용 직후 결과가 기대값과 다를 때도 다음 단계로 넘어가기 전에 다른 변경이 있었는지 Master와 확인한다.
4. **원복.** 별도 운영 승인과 Master 순번을 받은 지정 작업자가 `tests/sql/candidates/aif_persona_keep_rollback.sql`의 SHA-256 `2499d80361038085ea54709a6213f51fa58dc77c21a0d33af19c61ab64e3c97c`를 대조한 뒤 적용한다. 같은 조회로 원문 MD5·함수 속성·ACL·두 버킷 예외·`persona_marker=false`를 확인하고 원복 이력을 별도로 남긴다. 원복 SQL은 함수 정의를 돌려놓으며 ACL 자체의 변경은 복구하지 않는다. ACL이 다르면 별도 조정이 필요하다.

## 5. 남은 것
- v1.40에서 저장 코드를 꺼 둔 상태로 배포했다. 이관·임시 파일 회수 연결, 보호 조건 검증, 기능 활성화가 남아 있다.
- 보관 예외 적용 범위는 페르소나다. 장소·프롬프트는 별도 결정 대기다.

### 5-1. 운영 적용 결과 (2026-11-26)

주인님 진행 지시와 Master 첫 순번 `msg_e0a0906ccd3f`. 적용 직전 원문 MD5 `9c16f51cae3a25bb623b7e9f47c64df3`, ACL, 기존 두 버킷 예외, 관련 실행 0을 확인했다. 고정 후보 SHA-256 `f97a39b407f635fbc572c3195c3eb8adb86f879388aa9661769efb3074d03a05`를 1회 적용했다.

사후 조회에서 후보 MD5 `b74bac3208eaf8f2bdea8023e728c465`, 페르소나 경로 예외, 이력 1건, 두 기존 버킷 예외, `service_role` 실행 권한 및 일반 역할의 실행 불가를 확인했다. v1.40의 기존 자료 목록은 시험 계정에서 HTTP 200과 항목 3건으로 확인했다.

## 6. 격리 실제 함수 시험 결과 (2026-11-26, Master `msg_620d38bac117`)
- 시험: `tests/sql/persona_keep_p3.test.mjs` — 로컬 Docker `aww-pg-test`(`_fixtureGuard` 지문 확인)에 전용 새 DB `qa_aif_p3_keep_20261126`, 끝나면 oid 확인 뒤 삭제(잔류 0 확인). 운영 접속 0.
- 대역: profiles·정책 함수(보관 30일/포스팅 90일)·포스팅 기록·추적 버킷·`storage.objects`, 운영 ACL `{postgres=X, service_role=X}` 재현. 원복판·후보판·확인판은 고정 SHA-256로 묶음.
- 결과 7/7, 두 번:
  1. 원문(=원복판) 본문 md5 9c16f51c…·ACL·속성(security definer·stable·search_path "") 운영과 같음, 확인 SQL `original`.
  2. 원문 실제 실행 — 만료된 기간 연장 회원의 persona JSON·사진·personax·장소/프롬프트 루트·구형 원본·history·다른 버킷 모두 후보. 0073(workspace-files)·0076(mall-builder-private)·최근 5일·포스팅 90일 미만·수동 열외·일반 회원은 제외.
  3. 후보 적용 — 본문 md5 7b4e7376…, ACL·속성 그대로(create or replace가 권한 유지), 확인 SQL `candidate`.
  4. 후보 실제 실행 — 원문 대비 **빠진 행 = 각 회원 자기 persona 접두 행만**(A의 JSON·사진, B의 자기 폴더 2건), 새로 생긴 행 0. personax·장소/프롬프트·구형·history·다른 버킷은 그대로.
  5. max_rows 1·2 상한 지킴, 본문에 정렬 없음(원문과 같음 — 호출부 순서는 보장되지 않음).
  6. anon·authenticated 실행 `permission denied`, service_role 허용.
  7. 원복 — md5·ACL·속성·결과 집합 원문과 같음, 확인 SQL `original`.
- **짚어 둘 점(기존 동작, 후보가 바꾸지 않음)**: 중앙 함수는 「이름에 회원 번호가 들어 있으면 그 회원 파일」로 본다(`like '%uid%'`). 그래서 B의 persona 폴더 파일 이름에 A의 번호가 들어 있으면, B 쪽 행은 후보로 빠지지만 **A 귀속 행으로는 여전히 정리 후보**다. 우리 경로의 항목·요청 번호는 무작위 UUID라 다른 회원 번호와 겹칠 일은 사실상 없지만, 완전히 막으려면 「aif-history에서 `^{UUID}/library/persona/` 모양이면 누구 귀속이든 제외」로 넓히는 대안이 있다 — 결정은 Master.

### 6-1. 경계 보완판 재시험 (2026-11-26, Master `msg_6a2afa94ffa0`)
- 같은 전용 격리 DB(`qa_aif_p3_keep_20261126`, 시작 전 없음·종료 시 oid 확인 뒤 삭제, 잔류 0)에서 실제 함수 7건 재실행 — **7/7 두 번**.
- 경계 사례 추가(모두 이름에 A 번호를 품어 원문에서는 A 귀속 후보): 대문자 UUID 폴더 · `{UUID}x/` 폴더 · `{UUID}/persona/`(library 없음) · `{UUID}/history/library/persona/`(중간 폴더) → **후보에서도 그대로 정리 후보**(보호 안 함).
- 후보 실행에서 빠진 행 = 정규 UUID 폴더 바로 아래 `library/persona/` 행 전부 5건: A의 JSON·사진, B 자기 폴더, **B 폴더 안 A 번호를 품은 파일의 A 귀속·B 귀속 둘 다**. 새로 생긴 행 0. personax·장소/프롬프트·구형 원본·history·다른 버킷·0073·0076·최근·포스팅 판정은 원문과 같음.
- ACL `{postgres=X/postgres,service_role=X/postgres}`·security definer·stable·search_path "" 후보·원복 모두 유지, anon·authenticated `permission denied`, 원복 뒤 본문 md5 9c16f51c…·결과 집합 원문과 동일, 확인 SQL `original → candidate → original`.
