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
(맥미니가 여기에 추가)
