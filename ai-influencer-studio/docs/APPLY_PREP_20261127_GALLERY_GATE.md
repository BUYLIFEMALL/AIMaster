# 운영 적용 준비 — 갤러리 삭제 보호·영상 회원 점유 DB 함수 (2026-11-27, Claude-sns `CC-SNS-01`)

- 성격: **준비 문서만**. 운영 적용·쓰기·백필·활성화·배포 0. 운영 DB는 select 읽기만 했다(2026-11-27 저녁).
- 근거: Master `msg_e0b3e0d1941c`(고정 SQL 사전 준비는 읽기 전용 유지), 배포 순서 위험 보고 `msg_8d8448c36bc3`(`bf5efad6b`).
- 왜 필요한가: 공유 HEAD는 단계 C(`bee79f7b2`)부터 사진 원본 저장·사진/영상 삭제·AI 영상 시작이 아래 함수를 부른다. 운영에는 아직 없다 → **이 SQL을 먼저 적용해야 HEAD를 배포할 수 있다.** 운영 v1.41(`dpl_DN1sEnTUzx2CMbEXQee6M2wKgHYp`)은 단계 C 이전 소스라 지금은 영향 없음.

## 1. 적용 대상 (고정 지문)

| 순서 | 파일 | git blob | SHA-256 |
|---|---|---|---|
| 1 | `tests/sql/candidates/gallery_delete_gate_candidate.sql` (187줄) | `a3ab64828df50f92e3ce180393f55aed99cbad0b` | `43b00f1dd118722291f324359f1d25753426641724cf943210b1c72563217b57` |
| 2 | `tests/sql/candidates/gallery_video_member_lease_candidate.sql` (52줄) | `2de21fa18a07057c7585c05827f3429024a9e0ad` | `57e15935aac305b6c7759246d99bef0959ab862d2fe433cd9434e9908418e52a` |

순서 고정 이유: 2번 표 `aif_private.video_member_leases`는 1번이 만드는 스키마 `aif_private`와 역할 `aif_gallery_gate_owner`가 있어야 만들어진다. 둘 다 `begin … commit` 한 덩어리라 중간 실패 시 그 파일은 통째로 적용 안 됨.

만드는 것: 역할 `aif_gallery_gate_owner`(nologin·nobypassrls) · 스키마 `aif_private` · 표 `gallery_artifacts`·`video_member_leases`(RLS 켜짐, 일반 역할 권한 0) · 함수 `public.aif_gallery_step`·`aif_video_member_lease_acquire/release/holds`(service_role만 실행) · `aif_history`·`member_assets`에 그 역할 전용 읽기/삭제 정책 4개 · **`public.member_assets` BEFORE INSERT OR UPDATE 트리거 `aif_guard_video_index`**.

## 2. 적용 전 읽기 확인 (2026-11-27 값, 적용 직전에 다시 확인해 같아야 진행)

| 확인 | 기대 | 2026-11-27 실측 |
|---|---|---|
| `pg_namespace` 의 `aif_private` | 0 | 0 |
| 함수 `aif_gallery_step`·`aif_video_member_lease_acquire` | 0 | 0 |
| 역할 `aif_%` | 0 | 0 |
| `member_assets` 사용자 트리거 수 | 0 | 0 |
| `aif_history`·`member_assets` 정책 수 | 기록 값 그대로 | 2 |
| `aif_history` RLS | true | true |
| `aif_history` 행 / `member_assets` aif_videos 행(source_index) | 기록 | 15 / 11(모두 0) |

## 3. ⚠️ 적용 전 해결할 것 (Master·담당 판단)

1. **공용 표 트리거**: `member_assets`는 16개 프로그램이 함께 쓰는 메인 사이트 공용 표다. 트리거는 `source_table <> 'aif_videos'`면 바로 통과하지만, 모든 프로그램의 INSERT/UPDATE마다 실행된다 → **메인 사이트(공용 저장공간) 담당 확인 필요**. aif_videos 행은 read committed가 아니거나 같은 영상 잠금이 겹치면 오류(40001)로 막힌다.
2. **기존 영상 행 11개**: 모두 `source_index = 0`이라 트리거 조건(0만 허용)에 맞는다. 다만 `gallery_artifacts`가 비어 있는 상태에서 기존 사진 15장·영상 11개가 「observe → 없음」 경로로 정상 동작하는지, 영상 색인 백필(`tests/sql/gallery_video_index_backfill.check.mjs`)이 별도 단계인지 Codex-sns 기록으로 확인 필요.
3. **auth.users 외래 키**: 격리 시험은 가짜 `auth.users`(id만)를 만들어 돌렸다(`gallery_video_member_lease.check.mjs` 29행). 운영의 Supabase `auth.users`에서 소유자 `aif_gallery_gate_owner`(권한 거의 없음)인 표의 외래 키 확인이 막히지 않는지 — **Lab(AIMaster_dev)에서 한 번 적용해 보는 것을 권장**(무료, 운영 무변경).
4. **파일 머리 주석**: 1번은 「모든 AIF 저장소 쓰기가 게이트를 쓰고 옛 요청이 끝난 뒤에만 삭제를 켤 것」, 2번은 「합성 DB에만 적용」이라고 적혀 있다 → 운영용 확정판(주석 갱신)으로 다시 고정하고 새 지문을 받는 것이 맞다.

## 4. 적용 순서 (승인 뒤, 주인님 확인 창 + Master 순번)

1. 2절 읽기 확인 재실행 → 값 일치 확인
2. 1번 파일 적용 → 4-1 확인
3. 2번 파일 적용 → 4-2 확인
4. 그 뒤에만 HEAD 기준 배포(빌드 1회, 별도 승인) → 운영에서 사진 생성·원본 저장 1회, 사진 1장 삭제, AI 영상은 시작 전 단계까지(무과금) 확인

4-1/4-2 사후 읽기: 스키마 1, 역할 1, 함수 4, 트리거 1, 정책 +4, 두 표 RLS true, `anon`·`authenticated`의 함수 실행 권한 0(`has_function_privilege`), 기존 `member_assets`·`aif_history` 행 수 불변.

## 5. 되돌리기 (적용 실패·문제 발생 시, 별도 승인)

```sql
begin;
drop trigger if exists aif_guard_video_index on public.member_assets;
drop function if exists public.aif_video_member_lease_acquire(uuid,uuid,uuid), public.aif_video_member_lease_release(uuid,uuid,uuid), public.aif_video_member_lease_holds(uuid,uuid);
drop function if exists public.aif_gallery_step(uuid,text,uuid,text,bigint,uuid,text,text);
drop policy if exists aif_gallery_gate_photo_read on public.aif_history;
drop policy if exists aif_gallery_gate_photo_delete on public.aif_history;
drop policy if exists aif_gallery_gate_video_read on public.member_assets;
drop policy if exists aif_gallery_gate_video_delete on public.member_assets;
revoke all on public.aif_history, public.member_assets from aif_gallery_gate_owner;
revoke usage on schema public from aif_gallery_gate_owner;
drop schema if exists aif_private cascade;
drop role if exists aif_gallery_gate_owner;
commit;
```

되돌린 뒤에는 HEAD(단계 C 이후)를 배포하면 안 된다(함수가 다시 없어짐). 운영은 v1.41 소스로 유지.

## 6. 시험 적용 결과 — 이 PC의 실제 Supabase 로컬판 (2026-11-27 19시대, 주인님 「Lab에 시험 적용 진행해」)

- Lab(AIMaster_dev) 연결은 MCP 「권한 없음」·CLI 미로그인으로 불가(요청함 `12f0acec`와 같은 원인). 대신 Docker로 실제 Supabase 로컬판(PostgreSQL 17.12 + GoTrue 회원 인증, `postgres`는 운영처럼 superuser 아님)을 저장소 밖 임시 폴더에 띄워 시험했다. 운영·Lab 무변경, 비용 0.
- 선행 표는 운영 읽기 구조 그대로(`aif_history`·`member_assets` 열·제약·RLS·정책).

**발견 — 후보 그대로는 Supabase에서 적용 실패(운영도 같은 구조라 같은 실패 예상)**

| 단계 | 결과 | 원인 |
|---|---|---|
| 원본 1번 | `must be able to SET ROLE "aif_gallery_gate_owner"`, 전체 되돌림 | Supabase `postgres`는 superuser가 아니라, 만든 역할의 구성원이어야 `create schema … authorization` 가능 |
| 한 줄 보탠 뒤 | `permission denied for schema public` (`alter function public.aif_gallery_step … owner to aif_gallery_gate_owner`) | 함수 소유자를 바꾸려면 새 소유자가 `public` 스키마 CREATE 권한 필요(후보는 USAGE만) |

**시험용 보탬(저장소 후보 파일은 안 고침 — 확정판 작성은 담당·Master 결정)**
1. 1번 `create role …;` 바로 뒤: `grant aif_gallery_gate_owner to current_user;`
2. 1번 `grant usage on schema public …;` 바로 뒤: `grant create on schema public to aif_gallery_gate_owner;` → `commit` 직전 `revoke create on schema public from aif_gallery_gate_owner;`
3. 2번 `begin;` 바로 뒤 같은 `grant create`, `commit` 직전 같은 `revoke`
- 보탠 사본 SHA-256: 1번 `fd9e0671b4fd0e443feec25d2654ed52a9cb017c730bc575e9d154696259ac10` · 2번 `f67bb5583a5d29b18da5bbbcb0bae4909392905c3b9e633310f01889ce62fac8`

**보탠 사본 시험 결과 — 모두 기대대로**
- 적용: 1번·2번 exit 0, 끝난 뒤 게이트 역할의 `public` CREATE 권한 `f`(회수 확인)
- 만들어진 것: 스키마 1·역할 1·함수 4·트리거 1·정책 2→6
- 실행 권한: anon·authenticated 두 함수 모두 `f`, service_role `t`
- 기존 사진(게이트 기록 없음)·없는 영상 observe → `absent, revision -1`
- **기존 사진 끝까지 삭제**: begin_delete(-1) → storage_pending(원본 경로 정확) → claim_remove → files_removed → finish → deleted, `aif_history` 행 0, 게이트 phase deleted
- 다른 회원 ID로 같은 사진 begin_delete → `missing`(남의 자료 못 건드림)
- 영상 점유: 첫 획득 t · 같은 회원 다른 영상 f · holds t
- 공용 `member_assets` 트리거: 다른 프로그램 행 통과 · aif_videos 색인 0 통과 · 색인 1 → `invalid gallery video index`로 거절
- **회원 삭제(auth.users) 연쇄**: 권한 적은 역할 소유 표(`gallery_artifacts`·`video_member_leases`)까지 함께 지워짐(점유 1→0, 사진 기록 0) → 3절 우려 3번 해소
- 출력 지문: 원본 실패 `d4e131d1…5614` · 보탠 사본 시험 `2865eaea…b2ea` · 기존 사진 삭제 `3cebddc0…7aad`

**다음**: 확정판 SQL(위 보탬 + 머리 주석 「운영 적용용」으로 정리)을 새 지문으로 고정 → 3절 1·2번(공용 트리거 담당 확인, 영상 색인 백필 단계) 정리 → 주인님 확인 창.
