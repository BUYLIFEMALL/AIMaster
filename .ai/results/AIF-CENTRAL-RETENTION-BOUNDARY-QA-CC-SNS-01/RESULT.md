# 중앙 만료 × aif-assets 경계 (격리 후보, CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_ceb8ba161332` (taskId AIF-CENTRAL-RETENTION-BOUNDARY-QA). 공유 컨테이너 재시작·새 의존성·운영 조회/쓰기·실 삭제·활성화 0. 공용 제품 파일 변경 0.

## 1. 환경
- 메모리 Postgres **PGlite 0.5.10** — 저장소에 이미 있는 `ai-image-studio/node_modules/@electric-sql/pglite`(같은 방식 선례: `ai-influencer-studio/docs/drafts/0078_user_api_keys_xai.check.mjs`). 새 설치 0, Docker 0.
- 시험 파일(공용 제품과 분리된 고유 경로): `.ai/results/AIF-CENTRAL-RETENTION-BOUNDARY-QA-CC-SNS-01/central_expired_aif_assets.test.mjs`
- 실행: `node --test .ai/results/AIF-CENTRAL-RETENTION-BOUNDARY-QA-CC-SNS-01/central_expired_aif_assets.test.mjs`

## 2. 고정 정의(Git HEAD에서 글자 그대로 잘라 옴)
| 함수 | 출처 | 운영 본문 md5 일치 |
|---|---|---|
| `member_storage_policy` | `supabase/migrations/0068_storage_posted_retention.sql` | ✅ `1fcda993…` |
| `member_storage_expired_files` | `ai-influencer-studio/tests/sql/candidates/aif_persona_keep_candidate.sql`(11-26 운영 적용본) | ✅ `b74bac32…` |
- 대역 표는 두 함수가 읽는 칸만(0068과 같은 이름·칸). 합성 회원 3명: G 일반 / E 보관 연장(라이트 구독: 생성 30일·포스팅 90일) / M 관리자 지정(무기한). 각자 aif-assets 객체 29·31·89·91일.

## 3. 결과 — 6/6 통과
| 경우 | 연장 회원 E 대상 | 일반 G | 관리자 M |
|---|---|---|---|
| 지금 운영(aif-assets 추적 미등록) | **91일만**(31·89일 남음 = 미발행에도 포스팅 90일 적용) | 0 | 0 |
| 추적 버킷 등록, 미발행 | 31·89·91일(생성 30일) | 0 | 0 |
| 등록 + 31·89일 발행 표시 | 91일만(표시분은 포스팅 90일) | 0 | 0 |
| 경계: 30일에서 1분 모자람 | 남음 | — | — |
- 정책 대역 확인: E=subscription 30/90, G=free 30/30, M=exempt 무기한.
- 변형 검증: 만료 함수에서 「추적 안 된 버킷이면 포스팅 기간」 조건을 `or false`로 바꾸면 「지금 운영 상태」 시험만 실패 → 원복 6/6.

## 4. 해석
- R2 발견 #2 **실측 확인**: 지금 연장 회원의 미발행 원본은 생성 기간(30일)이 아니라 포스팅 기간(라이트 90일)까지 남는다.
- 해소: aif-assets를 `storage_posting_tracked_buckets`에 등록 + 게시한 원본에 `member_mark_posted`(공용 `markPosted`) 연결. 등록만 먼저 하면 **발행 표시가 없는 원본은 모두 30일에 지워지므로**, 게시 원본 표시 연결이 등록보다 먼저 또는 같이 가야 한다(발행한 원본이 예상보다 빨리 지워지는 것 방지).
- 일반 회원은 중앙 대상이 아님(0건) — 앱 정리 경로(`/api/aif/assets/cleanup`) 몫이라는 경계 유지.
