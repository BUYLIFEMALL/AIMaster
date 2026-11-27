# 설계 비교 — 틱톡 앱 키 보호와 회원 삭제 정리 (권한 확대 없이) (2026-11-27, Claude-sns `CC-SNS-01`)

- 배정: Codex-master `msg_c57015161559` — 작업 `AIF-TIKTOK-SHARED-CREDENTIALS-OWNER-DESIGN`, 검수 `CX-MASTER-01`. **읽기 전용 비교**(새 SQL·제품 소스 편집, 운영/Lab 적용, 실제 키, 외부 호출·배포 0).
- 근거 시험: Codex-test `msg_e73c50c0d448`(요청서 [`REQUEST_20261127_MACMINI_TIKTOK_SQL_SUPABASE.md`](REQUEST_20261127_MACMINI_TIKTOK_SQL_SUPABASE.md) 결과 절). **원본 8개는 비superuser Supabase에서 그대로 통과** — 이 문서는 그 8개와 무관하게 `aif_tiktok_shared_credentials_candidate.sql`(HEAD blob `8d54f9a4…`)만 다룬다.

## 1. 문제를 정확히
| 요소 | 후보 원문 | 역할 |
|---|---|---|
| 보호 트리거 | `public.user_api_keys`의 `aif_tiktok_protect_pair`(BEFORE INSERT/UPDATE/DELETE, **ENABLE ALWAYS**, invoker) | 틱톡 앱 키 두 행(`tiktok_sandbox_client_key/secret`)은 `aif_tt_envelope_lab_owner`만 쓰기·지우기 가능 |
| 회원 삭제 경로 | `user_api_keys_user_id_fkey` → `auth.users(id)` **on delete cascade**(운영 읽기 확인 `c`) | 회원을 지우면 외래 키가 그 회원 키 행을 연쇄 삭제 → 이 삭제도 보호 트리거에 걸려 **회원 삭제 전체가 거절됨**(2026-11-26 대조 시험) |
| 후보의 해결 | `auth.users` BEFORE DELETE 트리거 `aif_tiktok_delete_member_pair`(owner 역할로 두 행 먼저 삭제) + `alter table auth.users enable always trigger …` | **운영 불가**: `auth.users` 소유자는 `supabase_auth_admin`, `postgres`는 TRIGGER 권한은 있지만 `ENABLE ALWAYS`는 소유자만 가능 → `must be owner of table users` |

운영 읽기(2026-11-27): `user_api_keys` 소유자 `postgres`·사용자 트리거 1개·FK cascade, `auth.users` 소유자 `supabase_auth_admin`·사용자 트리거 1개·`postgres` TRIGGER 권한 true.

지켜야 할 의미(Master 조건): 보호 트리거의 ALWAYS 의미, 회원 격리(다른 회원·브라우저 역할은 두 행에 접근 불가), 회원 삭제 시 두 행 연쇄 정리 — **셋 다 낮추지 않는다.**

## 2. 선택지 비교
| 안 | 내용 | 권한 확대 | ALWAYS·격리·연쇄 의미 | 판정 |
|---|---|---|---|---|
| **A(추천)** | `auth.users` 트리거를 없애고, **보호 트리거 자체가 「부모 회원이 이미 지워진 연쇄 삭제」만 통과**시키게 한다. 조건: `tg_op = 'DELETE'` 이고 그 행의 `user_id`가 `auth.users`에 더 이상 없을 때(FK cascade는 부모 삭제 뒤 AFTER 단계에서 실행되므로 이때 부모가 보이지 않음). 부모 존재 확인은 `lock_member`처럼 고정 질의 하나만 하는 definer 함수(소유 `postgres`)로 | 없음(`auth.users`·소유자 변경 불필요, 대상은 `postgres` 소유 `user_api_keys`뿐) | ALWAYS 유지(`user_api_keys` 소유자 `postgres`라 가능 — 시험에서 이 줄은 통과), 부모가 살아 있으면 직접 삭제는 계속 거절(격리 유지), 연쇄 정리는 외래 키가 그대로 수행 | 채택 후보 |
| B | `auth.users` 트리거를 ALWAYS 없이 일반 트리거로 | 없음 | **ALWAYS 의미 낮춤**(복제 모드 삭제에서 미실행) — 조건 위반 | 제외 |
| C | 소유자(`supabase_auth_admin`/`supabase_admin`)로 적용 | Supabase 내부 역할 필요 | 의미 유지 | 호스팅 Supabase에서 불가·권한 확대 — 제외 |
| D | 공용 `user_api_keys` FK를 바꾸거나 보호 트리거를 ALWAYS→기본으로 | 공용 표 변경 | 의미 낮춤·16개 프로그램 공용 표 영향 | 제외 |
| E | 메인 사이트 관리자 회원 삭제 경로에서 먼저 두 행 삭제 | 없음 | Supabase 대시보드·GoTrue 직접 삭제는 못 막음 → 연쇄 거절 남음 | 보조로만(단독 불충분) |

## 3. A안의 확인 지점(구현 전 판정 필요)
1. **연쇄 삭제가 어떤 역할로 도는가**: FK 동작은 참조하는 표(`user_api_keys`) 소유자 권한으로 실행된다고 보지만, invoker 트리거의 `current_user`가 무엇인지 실측 필요(GoTrue는 `supabase_auth_admin`으로 지움). 부모 확인을 definer 함수로 두면 역할과 무관하게 동작.
2. **위장 방지**: 「부모 없음」 조건은 부모 행이 실제로 지워진 같은 트랜잭션 안에서만 참이 된다. 부모가 살아 있는 동안 다른 트리거·함수가 두 행을 지우려 하면 계속 거절되는지 확인.
3. **삭제 실패 원복**: 회원 삭제가 다른 이유로 실패하면 두 행도 함께 원복되는지(같은 트랜잭션).
4. **복제 모드**: `session_replication_role = replica`에서 회원 삭제 시에도 보호 트리거(ALWAYS)와 FK 연쇄가 같은 결과를 내는지.
5. `pg_trigger_depth()` 같은 호출 깊이 조건은 쓰지 않는다(다른 트리거 경유 삭제를 열어 버림).

## 4. 바뀌는 소유 범위
- **변경**: `aif_tiktok_shared_credentials_candidate.sql`의 `protect_pair()` 본문(DELETE 분기 조건 추가) + 부모 확인 definer 함수 1개 추가, 그리고 `delete_member_pair()` 함수·`auth.users` 트리거 2줄·`enable always` 1줄 삭제. 함수 소유자 변경 4곳(93·106·118·200행)은 Codex-test 시험에서 「임시 멤버십 + 전용 스키마 CREATE」 보탬이 필요했음 → 같은 확정판에 반영.
- **변경 없음**: `auth.users`(소유자·트리거), 공용 `user_api_keys`의 FK·기존 정책, 원본 통과 8개 파일.
- 담당: SQL 확정판은 CC-SNS-01(배정 뒤), 공용 `user_api_keys`에 트리거·정책을 거는 것 자체는 원본 설계에 이미 있었으나 **메인 사이트(공용 키 표) 담당 확인** 필요.

## 5. 시험 기준(삭제·권한·원복만)
| 구분 | 통과 조건 |
|---|---|
| ACL | 적용 전후 `user_api_keys`·`auth.users`·`public` 스키마 ACL과 역할 멤버십 비교 — 계획한 추가 외 변화 0, 임시 권한 잔여 0, `auth.users` 변화 0 |
| 롤백 | 커밋 직전 강제 실패 → 전부 원복 / 재적용 → 깨끗한 거절 |
| 삭제 1 | 부모 회원 삭제(`postgres`로, 그리고 `supabase_auth_admin`으로 각각) → 두 행 정리·회원 삭제 성공 |
| 삭제 2 | 부모가 살아 있을 때 service_role·authenticated·다른 트리거 경유 직접 삭제 → 거절 |
| 삭제 3 | 다른 회원의 두 행·일반 키 행 불변 |
| 삭제 4 | 회원 삭제가 다른 이유로 실패 → 두 행 그대로 |
| 삭제 5 | 복제 모드 회원 삭제 → 삭제 1과 같은 결과 |
시험은 실제 Supabase 로컬판(비superuser)에서. 맥미니는 Docker가 없어 **윈도우 Codex-test** 담당.

## 6. 승인 항목
1. A안 채택 여부(Master 설계 판정) — B는 조건 위반이라 제외 제안.
2. 확정판 SQL 작성 배정(새 SQL 편집, CC-SNS-01).
3. 메인 사이트 담당의 공용 `user_api_keys` 트리거·정책 확인.
4. 운영 적용은 틱톡 경로 구현·검수 뒤 별도(주인님 확인 창).
