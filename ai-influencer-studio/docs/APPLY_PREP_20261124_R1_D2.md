> **✅ D2 운영 적용 완료(2026-11-26 02:55 KST, 마이그레이션 버전 20261125175534 `aif_quota_state_d2`)** — Master 단독 회차 `msg_316d6c35f4ee`, 주인님 확인 창 승인 1회, 적용판 `tests/sql/candidates/aif_quota_state_apply.sql` 글자 그대로(SHA-256 0635f8ff…a828b4d60, 저장소 기록 `supabase/migrations/20261125175534_aif_quota_state_d2.sql`). 직전 확인 17:54:40Z: 운영 대상·다른 실행 0·state original. 사후 postcheck(d8954ac6…) 17:55:49Z: state=candidate·candidate_ok=true·owner 1·함수 4개 본문 후보 일치·anon/authenticated 실행 false·service_role true·snapshot_callers=[precheck,reserve,usage_estimate]·이력 1건. 0077 귀속 영향 회원 2명 모두 무제한(유한 한도 영향 0). 원복판 `aif_quota_state_rollback.sql` 보존.

> **✅ R1 운영 적용 완료(2026-11-24 16:51 KST, 마이그레이션 버전 20261124075137 `aif_r1_scheduler_default`)** — Master 단독 회차 `msg_3f142cdff6b1`, 적용판 파일 글자 그대로(SHA-256 c943332b…4c68). 사후 확인: state applied·applied_ok true·새 칸 2·표 2·함수 7·인덱스 2·제약 2+2·cascade FK 1·aif_member_scheduler 2행 그대로·기존 행 변경 0. 첫 회차(같은 날)는 확인 창 만료로 0변경·순번 반환. 기록 `supabase/migrations/20261124075137_aif_r1_scheduler_default.sql`. 다음: 0078 → 0077 → D2(다른 담당·별도 순번).

# 운영 DB 적용 준비표 — R1 회원 예약 기본값 · D2 저장 한도 판정 (2026-11-24, SNS 담당 `CC-SNS-01`)

> Master 요청 `msg_99bddc68da48`: 「실행 전 고정 SQL 파일·SHA, 적용/충돌 사전 확인, 각 회차 성공 기준과 중단/복구, 실제 공유 창 10분 가능 시각」.
> 순서(Master `msg_debf9af98198`, 그대로 보존): **R1 → 0078 → 0077 → D2**. 0078(`0078_user_api_keys_xai.sql`)·0077(`0077_storage_measure_mall_owner.sql`)은 다른 담당 몫 — 이 표는 R1·D2만 다룬다. C9k 순번은 별도.
> Master가 중복·창을 확정하기 전 운영 쓰기 0. 대상 DB: 운영 AIMaster `esgxyikcnnvmlhygjkth`.

## 1. 고정 파일과 지문
경로: `ai-influencer-studio/tests/sql/candidates/`. SHA-256은 작업 폴더 파일 그대로, git 블롭은 `git hash-object` 값.

| 회차 | 파일 | 역할 | 기준 커밋 | SHA-256 | git 블롭 |
|---|---|---|---|---|---|
| R1 | `aif_r1_scheduler_apply.sql` | 적용판(원본 670c4f6b3에서 최상위 begin/commit 두 줄만 뺌) | 79a0b50ef | `c943332b8beebdf34d57970f42cb903663f87a8e8664bff279f39cd4f4944c68` | `b6c408403b5be2c243b0ade359328b10cf08bbf0` |
| R1 | `aif_r1_scheduler_postcheck.sql` | 적용 전·후 읽기 전용 확인 | — | `fa4da3530917086b26db4ae69e2820c04d5218ea9e130fceb09efa6b60e3e897` | `d8ed5823793dc7d1070baa1af5108f83004c4a54` |
| R1 | `aif_r1_scheduler_rollback.sql` | 원복(자료가 남아 있으면 멈춤) | — | `05160971aa22bb87534f3aeba2f1b979da2714bd7b5f50e05defff90ef861dac` | `fddfb0704bfd9de7ba86563fa636ff2508ea1558` |
| D2 | `aif_quota_state_candidate.sql` | 후보(최상위 begin/commit **있음** → D2 차례 전에 R1과 같은 방식의 적용판을 따로 만들고 격리 시험) | c1c5c92e5 | `005afeaf550ed5e5f47683effada8f1a64e68d4093a90403423bf668dd2ec060` | `907e2d0e0d2c6969793d943d61eca3549d40af95` |
| D2 | `aif_quota_state_apply.sql` | **적용판(2026-11-24 추가)** — 후보에서 최상위 begin/commit을 빼고 그 자리에 안전 장치 2줄(`set local lock_timeout`·`lock table public.aif_assets in share row exclusive mode`)을 넣음. 원본엔 「감싸기 없으면 멈추는」 문장이 없어 문장마다 확정·반쯤 적용될 수 있었음(판별력 시험으로 실측). 격리 `d2_apply_txn.test.mjs` 6/6 두 번 | 이 커밋 | `0635f8ffb5f4f50de6b6289e7d7bed69cbbf776f3cb4492d18abbc2a828b4d60` | `82fafbfcc7782ba1b895a84bbb83e03bbe48829a` |
| D2 | `aif_quota_state_postcheck.sql` | 읽기 전용 확인 | — | `d8954ac66a072283d888e4836e991736895c30af0798051f19f28a3ed137fcb7` | `40e4076f385cf015aeed88243f28966191eebb80` |
| D2 | `aif_quota_state_rollback.sql` | 원복 | — | `31edfc9530aa1e56a76ecbd3ace3d5d7bae07dd46451192e1584bc1e88785b08` | `f8f12ab3b13d79852fea148070cf8f641b3dd043` |

## 2. 적용·충돌 사전 확인 (2026-11-24 16시, 운영 읽기 전용 1회)
| 항목 | 값 | 판단 |
|---|---|---|
| R1 새 칸(`platform_chosen_at`·`mode_rev`) | 0 | 적용 전 |
| R1 허용 표 2개 | 0 | 적용 전 |
| R1 함수(`aif_platform_scheduler_*`) | 0 | 적용 전 — 이름 겹침 없음 |
| `aif_member_scheduler` 행 | 2 | 적용 뒤에도 2여야 함 |
| D2 `aif_asset_quota_snapshot` | 0 | 적용 전 |
| 운영 마이그레이션 기록에 R1·D2·0077·0078 이름 | 없음 | 0077·0078 적용 여부는 Master 확인 |
| 앱 의존 | 운영 v1.35는 R1 칸·표·함수를 아직 쓰지 않음(연결은 R1 뒤 단계) | R1은 더하기만 — 앱 영향 없음 |

회차 직전에 같은 확인을 다시 한다: `aif_r1_scheduler_postcheck.sql` 결과 `state = not_applied`가 아니면 멈춘다(`partial`이면 즉시 중단·보고).

## 3. 회차별 절차·성공 기준·중단/복구
### R1
1. 직전 확인: postcheck `state = not_applied`, `scheduler_rows = 2`(바뀌었으면 숫자만 기록).
2. 적용: `apply_migration` 1회(이름 `aif_r1_scheduler_default`, 본문 = 적용판 파일 그대로, 실행 도구가 트랜잭션으로 감쌈). 주인님 확인 창 10분 안 승인.
3. 성공 기준: postcheck `state = applied` **그리고** `applied_ok = true`(새 칸 2·표 2·함수 7·인덱스 2·제약 2+2·cascade FK 1·API 권한 기대값), `scheduler_rows`가 적용 전과 같음.
4. 중단: 확인 창 만료·오류 → 트랜잭션이라 0변경. postcheck로 `not_applied` 재확인 후 보고, 다음 창에서 다시.
5. 복구: `applied_ok = false`면 앱 연결 전이므로 원복 파일 실행(자료 0이라 멈추지 않음) → `not_applied` 확인 → 보고.
6. 기록: `ai-influencer-studio/supabase/migrations/`에 적용본 저장·커밋(push는 Master 순번).

### D2
0. ✅ 2026-11-24 적용판 `aif_quota_state_apply.sql` 작성·격리 시험 6/6 두 번(감싸기 안 정상=원본 지문, 끝 실패 전체 취소, 감싸기 없으면 lock table에서 멈춤·0변경, 장치 없으면 반쯤 확정됨을 판별). 적용 때는 이 적용판을 쓴다.
1. 직전 확인: postcheck `state = original`, `original_ok = true`.
2. 적용: `apply_migration` 1회(본문 = 적용판 파일 그대로), 확인 창 10분 안. 잠금 대기 10초를 넘기면 0변경으로 멈춤 → 다시 시도는 다음 창.
3. 성공 기준: postcheck `state = candidate`, `candidate_ok = true`(본문 지문 4개·표식·권한·소유자 실행 권한).
4. 중단: 실패면 0변경, `original` 재확인.
5. 복구: `candidate_ok = false` → 원복 파일 → `original_ok = true` 확인.

## 4. 실제 공유 창
- 주인님 확인 창(10분)이 필요한 회차: R1 1회, D2 1회(각각 따로).
- 가능 시각: **주인님께 여쭤 Master께 전달**(이 문서 작성 시각 기준 주인님 채팅 중).
- 한 회차 걸리는 시간: 직전 확인 1분 + 적용 1분 + 사후 확인 1분 = 약 5분. 회차 사이 다른 DB 작업 없음.

## 5. 비용
없음(DB 구조 추가만, 빌드·유료 호출 0).
