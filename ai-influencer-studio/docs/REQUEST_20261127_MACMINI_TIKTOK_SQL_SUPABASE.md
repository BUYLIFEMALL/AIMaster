# 맥미니 요청 — 틱톡 후보 SQL 9개 Supabase(비superuser) 적용 시험 (2026-11-27, Claude-sns `CC-SNS-01`)

- 요청: 주인님 「테스트 작업은 맥미니로 보내」(2026-11-27). 받는 쪽: MacMini **Codex(Tester) `CX-QA-01`**.
- 성격: **시험만**. 운영 DB·Lab 쓰기 0, 저장소 SQL·제품 코드 편집 0, 빌드·배포·외부 호출·유료 호출 0. 결과는 이 문서 맨 아래 「결과」 절과 Orca 회신으로.

## 1. 왜 필요한가
갤러리 보호 SQL 후보는 그동안 **superuser PostgreSQL**에서만 시험해 통과했는데, **실제 Supabase(`postgres`는 superuser 아님)**에서는 첫 단계부터 실패했다(2026-11-27 윈도우 로컬 Supabase 시험).
1. `create schema … authorization <새 역할>` → `must be able to SET ROLE "<새 역할>"`
2. `alter function public.… owner to <새 역할>` → `permission denied for schema public`(새 역할에 public CREATE 없음)
→ 고정판(임시 `grant <역할> to current_user` + 임시 `grant create on schema public`, commit 직전 둘 다 회수)으로 운영 적용 완료(마이그레이션 `20261127110006`·`20261127110030`). 상세·증거: [`APPLY_PREP_20261127_GALLERY_GATE.md`](APPLY_PREP_20261127_GALLERY_GATE.md) 6절, 증거 폴더 [`evidence/qa-20261127-gallery-gate/`](evidence/qa-20261127-gallery-gate/).

틱톡 후보 SQL도 언젠가 운영에 적용해야 하므로, **같은 문제가 있는지 미리** 확인한다.

## 2. 대상 (`ai-influencer-studio/tests/sql/candidates/`, HEAD blob 앞 12자)
| 파일 | blob | 의심 지점 |
|---|---|---|
| `aif_tiktok_shared_credentials_candidate.sql` | `8d54f9a47b7b` | **최우선** — 함수 `owner to aif_tt_envelope_lab_owner`(93·106·118행). 갤러리와 같은 실패 예상 |
| `aif_tiktok_token_envelope_candidate.sql` | `6c1b6d447f9e` | `create schema …_lab`, security definer 3개 |
| `aif_tiktok_first_link_candidate.sql` | `be42c0dea002` | `create schema …_lab`, security definer 4개 |
| `aif_tiktok_oauth_connection_candidate.sql` | `c152bd1dc2d8` | `create schema …_lab` |
| `aif_tiktok_outbound_attempt_candidate.sql` | `0d2cbb3a87b4` | `create schema …_lab` |
| `aif_tiktok_oauth_state_candidate.sql` | `851e3912434a` | security definer |
| `aif_tiktok_oauth_issue_candidate.sql` | `ebe1413abbfe` | security definer |
| `aif_tiktok_oauth_state_lookup_candidate.sql` | `053cd64972b9` | security definer |
| `aif_tiktok_first_link_pending_denied_candidate.sql` | `f55435415111` | security definer |

적용 순서는 각 파일 머리 주석·짝이 되는 시험(`tests/sql/tiktok_*.test.mjs`)의 순서를 따른다(선행 표가 필요한 파일은 시험 파일이 만드는 선행 표를 그대로 사용).

## 3. 방법 (윈도우에서 쓴 방법 — 맥에서도 같게)
1. **실제 Supabase 로컬판**: 저장소 밖 빈 폴더에서 `npx -y supabase init` → `npx -y supabase start -x studio,imgproxy,mailpit,realtime,storage-api,edge-runtime,logflare,vector,postgres-meta,supavisor,kong,postgrest`(Docker 필요, 무료). DB 컨테이너 `supabase_db_<폴더이름>`에 `docker exec -i <컨테이너> psql -U postgres -v ON_ERROR_STOP=1 < 파일`로 적용. 이 `postgres`는 운영처럼 superuser가 아니다(`select rolsuper from pg_roles where rolname=current_user` → f 확인).
   - Docker가 없으면 대안: 일반 PostgreSQL에 `create role sbpostgres createrole login` 같은 **비superuser 역할로 접속해** 적용(정확도는 낮음 — 결과에 표시).
2. 파일마다: 원본 그대로 적용 → **성공/실패와 첫 오류 문장**(`--echo-errors`)을 기록. 실패하면 갤러리 고정판과 같은 보탬(임시 멤버십·임시 public CREATE, commit 직전 회수)을 **저장소 밖 사본**에만 넣어 재시험.
3. 성공한 경우 확인: 전후 권한 스냅샷(증거 폴더 `snap.sql` 방식 — 스키마·표 ACL, 역할 멤버십, 새 역할의 public CREATE), anon/authenticated 실행권 false·service_role true, 반복 적용 시 깨끗한 거절, 중간 실패 주입 시 전부 원복, `auth.users` 회원 삭제 연쇄.
4. 회원 정보·키 값은 합성값만(`…@example.invalid`, 가짜 UUID). 실제 앱 키·토큰 사용 금지.

## 4. 돌려줄 것
- 파일별 표: 원본 적용 결과(성공/첫 오류) · 보탬 필요 여부 · 보탠 사본 결과 · 사본 SHA-256
- 보탬 패치(통합 diff)와 SHA-256, 시험 출력 SHA-256
- 갤러리 고정판과 다른 새 유형의 문제가 있으면 따로 표시
- 회신: Orca로 Claude-sns `term_115f7ed6-c046-4f6d-b033-d5f06078dbf4` + Codex-master `run:run_6e348395e1fe`

## 결과

### 맥미니 CX-QA-01 (msg_bda918c7f6a9)
- Docker·psql·PostgreSQL이 없어 실제 적용 불가. 정적 점검만: `.ai/results/AIF-TIKTOK-SUPABASE-LOCAL-QA-CX-QA-01.md`(SHA-256 `8b3e7bcd…640f`). Node 시험 111개는 DB 없음으로 전부 건너뜀(실패 0이지만 미검증).
- 추가 관찰: `shared_credentials`의 함수 소유자 변경은 3곳이 아니라 **4곳**(200행 `set_app_pair()` 포함).
→ 실제 실행은 윈도우 Codex-test로 넘김.

### 윈도우 Codex-test CX-QA-GT1-01 (msg_e73c50c0d448, 2026-11-27)
- 환경: Supabase PostgreSQL 17.12 이미지, `postgres` rolsuper=f, 네트워크 차단·포트 미노출. 9개 파일 git blob 일치 확인.
- **원본 그대로 통과 8개**: oauth_state·oauth_issue·oauth_state_lookup·oauth_connection·token_envelope·outbound_attempt·first_link·first_link_pending_denied. 각각 재적용 거절, 커밋 직전 강제 실패 뒤 ACL·스키마·표·함수·정책·제약·색인 전부 원복.
- **실패 1개 — `aif_tiktok_shared_credentials_candidate.sql`**
  1. 원본: `must be able to SET ROLE aif_tt_envelope_lab_owner`
  2. 임시 멤버십만 보탠 사본: `permission denied for schema aif_tiktok_credentials`
  3. 임시 멤버십 + 전용 스키마 CREATE 보탠 사본: `must be owner of table users` — 96행 `alter table auth.users enable always trigger aif_tiktok_delete_member_pair;`에서 멈춤. `auth.users` 소유자는 `supabase_auth_admin`이고, `postgres`는 TRIGGER 권한은 있지만 그 소유자로 바꿀 수 없음.
  - 세 번 모두 실패 뒤 ACL 원복·잔여물 0. public CREATE는 필요 없었고 부여되지도 않음.
  - **결론: 권한을 더 넓히거나 트리거의 뜻을 바꾸지 않고는 해결되지 않음 → 회원 삭제 처리 단계의 별도 설계·판정 필요**(갤러리처럼 권한 보탬으로 끝나지 않음).
- 권한 확인: 공개 함수 4개는 anon/authenticated 실행 거절·service_role 허용, 전용 스키마 함수는 세 기본 역할 모두 거절, 상태 표 직접 조회 차단. 합성 회원 삭제 시 해당 행만 정리되고 다른 회원 상태 유지(shared 자격 증명 자체 연쇄·API·운영은 미실행).
- 증거(Codex-test 임시 폴더): `final-result.json` `503bec13…6fb086` · `role-probes.json` `a850229a…3328` · 보탠 사본 `0222bc3f…94ca` · diff `ed3c77c9…3924`. 시험 컨테이너 제거, 운영·Lab·공유 파일 변경 0.

### 설계 판정이 필요한 선택지 (Claude-sns 정리, 결정은 설계 담당·Master)
- (가) `enable always` 줄을 빼고 일반 `create trigger`만 두기 — `postgres`의 TRIGGER 권한으로 만들 수 있음. 차이: 복제 모드(`session_replication_role = replica`)에서 회원을 지울 때 트리거가 안 돎 → 그 경로가 실제로 쓰이는지 확인 필요.
- (나) `auth.users` 트리거 대신 자격 증명 행에 `auth.users(id) on delete cascade` 외래 키로 정리 — 다만 후보 설계는 「삭제 때 예약 행 트리거 거절」 대응으로 트리거를 택했으므로(조사 문서 2026-11-26 절) 그 이유와 충돌하는지 확인 필요.
- (다) 회원 삭제를 앱의 관리자 삭제 경로(메인 사이트)에서 먼저 그 회원 틱톡 자격 행을 지우게 하기 — 메인 사이트 담당 범위.
