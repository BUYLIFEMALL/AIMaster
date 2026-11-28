# aif-assets 발행 표시 → 추적 등록 순서 (읽기 설계, CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_3f7c9f59a2a2` (taskId AIF-POSTED-TRACKING-RELEASE-SEQUENCE). 제품 편집·공유 DB·버킷 쓰기·실 삭제·배포·활성화 0. 운영은 함수 정의 메타데이터 읽기 1회. Instagram 버킷(`insta-post-images`) 게이트 승인 대기와 겹치지 않게 AIF 범위만.

## 1. 확인한 사실
| 항목 | 근거 | 뜻 |
|---|---|---|
| 기존 `public.member_mark_posted` | `supabase/migrations/0068_storage_posted_retention.sql` 본문; 운영 md5 `1f61f3b5…`, EXECUTE service_role만 | `p_program`이 있으면 **첫 호출 때 그 버킷을 `storage_posting_tracked_buckets`에 자동 등록**. aif-assets에 프로그램 이름과 함께 한 번만 불려도 버킷 전체가 「추적」으로 바뀜 |
| 공용 분리 게이트 후보 | `ai-influencer-studio/tests/sql/candidates/markposted_gate_candidate.sql`, 설계 `ai-influencer-studio/docs/DESIGN_20261124_MARKPOSTED_RECORD_ACTIVATE_SPLIT.md` | 기록 함수 `member_record_posted`는 **상수 `insta-post-images` 전용**(다른 버킷이면 예외), 구 RPC 차단도 `insta-post-images`만 → **aif-assets는 게이트 범위 밖**(자동 등록 그대로) |
| AIF 발행 성공 지점 | 인스타 `src/app/api/instagram/publish/route.ts:38`(`insta_posts` published), 블로그 `src/lib/blog/blogPublish.ts:133·151`(`aif_platform_posts` `media_paths`), 쓰레드·예약도 `aif_platform_posts` | 발행 사진은 모두 **`insta-post-images` 사본**(`{uid}/influencer-insta/…` 임시, `{uid}/aif-blog/{rowId}.{ext}`). 발행 코드에 자산 id·aif-assets 경로 **0건** |
| 원본 ↔ 발행 연결 | 생성 응답은 저장 ON일 때 `assetId` 반환(`src/lib/assets/generations.ts`), 히스토리 `src/app/api/history/route.ts` 자산 연결 0(§14-B 15) | **지금은 어떤 발행 지점에서도 본인 원본 id/path를 얻을 수 없다** |
| aif-assets 현재 객체 | 저장 모드 off, W00 §14-L 「행 0·객체 0」(11-19 기록, 오늘 재집계 안 함 — 회원 데이터 범위) | 지금 등록해도 조기 정리될 기존 원본이 없을 가능성이 큼(확인 필요) |
| 중앙 만료 실측 | `.ai/results/AIF-CENTRAL-RETENTION-BOUNDARY-QA-CC-SNS-01/` PGlite 6/6 | 미추적 = 연장 회원 원본 전부 포스팅 기간(길게 보관, 손실 없음), 추적 = 표시 없는 원본은 생성 기간 |

## 2. 안전한 기본값
- **지금 상태(미추적)가 안전한 쪽**: 표시가 빠져도 원본이 일찍 지워지지 않는다(연장 회원이 약속보다 오래 보관될 뿐). 따라서 연결이 준비되기 전에는 **등록하지 않는다**.
- 발행 표시 실패 시: 발행은 막지 않고, 표시만 「재시도 대기」로 남긴다. 추적 등록 **뒤**에는 표시 누락이 곧 조기 정리이므로, 등록 전에 표시 보정(재조정) 작업이 먼저 있어야 한다.
- AIF 코드에서 `member_mark_posted(..., p_program 있음)`을 aif-assets로 부르는 경로를 만들지 않는다(자동 등록 방지) — `p_program=null` 우회도 쓰지 않는다(11-24 Master 방향).

## 3. 순서(제안)
| 단계 | 할 일 | 종류 | 승인 |
|---|---|---|---|
| A | 원본 ↔ 발행 연결: 생성 응답의 `assetId`를 히스토리·갤러리 항목에 저장 → 인스타·블로그·쓰레드 발행 요청에 그 항목의 `assetId`를 함께 보냄 → 서버가 본인 소유(`aif_assets` id+user_id) 확인 | 앱 코드(격리 후보) | 코드 검수 |
| B | AIF 전용 기록 함수(예: `aif_asset_record_posted(p_user, p_asset, p_program, p_url, p_posted_at)`): `aif_assets`에서 본인·ready 확인 후 `member_posted_assets`에 `(aif-assets, path)` 표식만, **추적 표는 건드리지 않음**, EXECUTE service_role만(명시 revoke) | 새 migration — 공용 후보(insta) 파일 수정 0 | 운영 DB 쓰기(주인님+Master) |
| C | AIF 발행 성공 지점에서 B 호출(성공 시각 기록, 실패는 재시도 대기) | 앱 코드 + 배포 | 빌드 1회 |
| D | 보정 점검: 연장 회원의 aif-assets 객체 중 30일 넘었고 표식 없는 것 = 0인지, 발행 이력(`insta_posts`·`aif_platform_posts`)의 자산 id와 표식 대조 | 읽기 SQL(개수만) | 운영 읽기 승인(회원 자료 개수) |
| E | 추적 등록 1줄(`aif-assets`, `ai-influencer-studio`) — 공용 게이트가 적용되면 그 활성화 함수로, 아니면 단일 insert | 운영 DB 쓰기 | 주인님+Master |
| F | 사후 확인: 같은 PGlite 시험으로 등록 뒤 기대(표시분 90·미표시 30) 재확인 + 운영 다음 정리 회차 건수 관찰 | 시험·읽기 | — |
- 대안(더 단순): 저장 ON 전, **객체가 0인 지금** E만 먼저 하는 방법 — 이 경우 A~C가 없으면 발행한 원본도 생성 기간에 지워지므로, 연장 회원 「포스팅 90일」 약속을 지키지 못함 → 권장하지 않음.
- Instagram 쪽과의 관계: 공용 게이트 후보는 수정하지 않는다. 그 게이트가 나중에 「게이트 대상 버킷 목록」으로 일반화되면 aif-assets를 넣는 것은 그때 별도 판단.

## 4. 확인 방법
- 정적 시험(무료): AIF `src`에 `member_mark_posted` 호출 0 유지 + 발행 경로가 새 기록 함수만 부르는지.
- PGlite(무료): 기존 `central_expired_aif_assets.test.mjs`에 B 함수를 더해 「표시 → 등록」 순서와 「등록 → 표시 누락」 위험을 각각 재현.
- 운영(승인 뒤): D 개수 점검 0 확인 후 E.

## 5. 근거 보존 상태
- `.ai/results/AIF-CENTRAL-RETENTION-BOUNDARY-QA-CC-SNS-01/`: `central_expired_aif_assets.test.mjs`(9,528B, sha256 `dae19ab5851d…`)·`RESULT.md`(`81b40ce5b932…`) — 미커밋(`??`), 오늘 재실행 6/6.
- `.ai/results/AIF-FINAL-STAGE-READ-PLAN-CC-SNS-01/`: RESULT·R1·R2·R3·R4_R5·MOCK_QA 6개 — 미커밋. 커밋은 Master 지시 때.
