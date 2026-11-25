# P3 — 페르소나 「회원이 지울 때까지 보관」 중앙 정리 예외 준비 (2026-11-26, CC-SNS-01)

- 근거: 주인님 「ㄴ으로 하고 회원이 지울 때까지 보관해」(설계 `docs/DESIGN_20261125_PERSONA_RETENTION.md`), Master `msg_583801fe0ee2`(준비만 — 공용 함수 운영 적용은 Master가 범위 점유 확인 뒤 별도 배정).
- 상태: **운영 미적용.** 이 문서와 `tests/sql/candidates/aif_persona_keep_*.sql` 3파일만 만들었다.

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
1. 직전: `aif_persona_keep_postcheck.sql` → `state=original`, 다른 쓰기 0.
2. 확인 창 1회 → `aif_persona_keep_candidate.sql` 그대로 `apply_migration`(이름 예: `aif_persona_keep_expired_skip`).
3. 사후: 같은 확인 SQL → `state=candidate`, security_definer·search_path·anon/authenticated 실행 false 유지, 조건식 3개 true.
4. 원복: `aif_persona_keep_rollback.sql`(본문 md5 9c16f51c… = 운영 원문) → `state=original`.

## 5. 남은 것
- 공용 함수(다른 담당·0077과 같은 영역) 편집이라 운영 적용 순번·범위 점유는 Master 결정.
- 장소·프롬프트를 같은 예외에 넣을지는 미결정(지금 결정은 「ㄴ = 페르소나만」).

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
