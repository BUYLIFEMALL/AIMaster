# 「포스팅됨」 표식 2단계 — 격리 변경표·회귀 후보 (CC-SNS-01, 2026-11-30)

- 근거: Master `msg_bb8542e4d1f3`(INSTA 표식 책임 = SNS, 웹툰·네컷 과거 백필 0건·활성화 전 신규 업로드/게시 경로 각각 검증, 2단계 격리 변경표·회귀 후보부터). 1단계 운영 적용 `20261130111204`(커밋 `ed68cf91f`).
- 범위: 읽기 조사와 계획만. 제품 코드·공용 파일·운영 DB·배포 변경 0.

## 1. 조사 결과(읽기)

| 항목 | 사실 |
|---|---|
| 공용 `markPosted` | 기준 `lib/storage/markPosted.ts` + 사본 3개(`smartstore-register`·`esm-register`·`elevenst-register`), 4개 blob 모두 `d9c3a12e`. 호출자는 이커머스 3개 프로그램뿐, 모두 `member_mark_posted`(다른 버킷) |
| `insta-post-images` 업로더 | 인플루언서(인스타·쓰레드·쇼츠/릴스·매일 예약·루틴 예약), 웹툰(슬라이드), 네컷(피드), INSTA 포스팅(직접 첨부·카드뉴스·AI 이미지), 감성 글귀 `emotion-writer`(INSTA로 넘기기, 이커머스·이미지 담당) |
| 게시 처리 공용 사본 | `src/lib/instagram/posting.ts` — 인플루언서·웹툰·네컷 3개 blob `88ec4cae` 동일, `docs/SHARED_MODULES.md` 65행 `insta-posting` 묶음 |
| 게시 성공 지점(사본) | `dispatchDuePosts`의 `finish({status:"published"…})` 2곳(같은 글 이미 게시됨 확인 130행, 새 게시 143행) 직후 `removeImagesKeepThumb` 전. 즉시 게시는 각 앱 `api/instagram/publish/route.ts` |
| 게시 성공 지점(INSTA) | `insta_auto_poster/src/lib/posts/publish-core.ts` `publishPost` 65~67행(`status:"published"`, `ig_permalink`) |

## 2. 결정 — 공용 `markPosted`는 고치지 않는다

- 설계 §6의 「공용 `markPosted`를 기록 전용으로」를 이번에는 하지 않는다. 사본 3개가 이커머스 담당 프로그램이고 다른 버킷을 쓰며, Master v2 판정(기존 RPC 계약 유지, 새 함수는 인스타 버킷 전용)과 맞지 않기 때문이다.
- 대신 SNS 범위에 **인스타 버킷 전용 기록 컴포넌트**를 새로 두고 `member_record_posted`만 부른다.

## 3. 변경표(후보, 격리에서만 작성)

| 순서 | 대상 | 변경 | 담당·점유 |
|---|---|---|---|
| 1 | 공용 기준 `insta-posting`(기준 위치는 SHARED_MODULES 65행 기준 프로그램) | 새 함수 `recordPostedInsta(userId, paths, program, permalink, postedAt)` — `member_record_posted` 호출, 오류는 기록만 하고 게시 결과를 바꾸지 않음(실패해도 게시 성공 유지). `dispatchDuePosts` 성공 2곳에서 `removeImagesKeepThumb` **전에** 남길 첫 장만 기록 | SNS(인플루언서 기준) — 사본 동기화로 웹툰·네컷 반영 |
| 2 | 각 앱 즉시 게시 `api/instagram/publish/route.ts`(인플루언서·웹툰·네컷) | 즉시 게시 성공 직후 같은 함수 호출(남길 첫 장만) | SNS |
| 3 | 인플루언서 쓰레드·릴스 게시 기록(`aif_platform_posts` 성공 처리) | 쓰레드·릴스 사본이 같은 버킷이면 성공 시 같은 함수 | SNS |
| 4 | `insta_auto_poster` `publish-core.ts` | 게시 성공 직후 같은 동작의 INSTA 쪽 함수(INSTA는 `insta-posting` 사본이 아니므로 별도 파일) | SNS(Master 지정) |
| 5 | 감성 글귀 `emotion-writer` | 업로드만 하고 게시는 INSTA가 함 → INSTA 게시 성공 시 4번이 기록하므로 변경 없음 | 이커머스·이미지(변경 없음, 알림만) |

- 게시 실패·취소는 기록하지 않는다. 예약은 실제 게시 성공 시각을 `p_posted_at`으로 넘긴다(보관 기간 계산은 가안대로 업로드 시각 기준 — 설계 §10-3 결정, 이 값은 기록용).
- 이 단계는 게이트가 꺼져 있어 기록만 쌓이고 보관·삭제 동작은 바뀌지 않는다.

## 4. 회귀 시험 후보

| 번호 | 시험 | 확인 |
|---|---|---|
| R1 | 공용 사본 일치 | `node scripts/check-shared-modules.mjs` — 3개 사본 동기화 뒤 blob 동일 |
| R2 | 예약 게시 성공(새 게시) | 기록 1회, 첫 장 경로만, `program` = 실제 앱 slug, `p_posted_at` = 게시 시각, 그 뒤 나머지 사본 삭제 순서 |
| R3 | 이미 게시됨 확인 경로 | 같은 글 중복 게시 0, 기록 1회(on conflict로 중복 행 0) |
| R4 | 게시 실패·연결 필요·취소 | 기록 0, 기존처럼 사본 전부 삭제 |
| R5 | 기록 RPC 오류 | 게시 결과 `published` 유지, 오류는 로그만, 사본 처리 기존과 같음 |
| R6 | 즉시 게시(3개 앱) | 성공 시 기록 1회, 실패 시 0 |
| R7 | INSTA `publishPost` | 성공 기록 1회, 실패 0, 기존 `insta_posts` 갱신 그대로 |
| R8 | 다른 버킷 호출 금지 | 새 함수가 `insta-post-images` 외 경로를 넘기지 않음(함수 쪽 22023 거절도 모의) |
| R9 | 기존 시험 | 각 앱 `tests/` 전체 기준 대비 새 실패 0, `tsc --noEmit` 0 |

## 5. 다음 단계(각각 Master 판정 뒤)

1. 이 변경표 판정 → 2. 격리 사본에서 구현·R1~R9 → 3. 독립 검수 → 4. 공용 반영 → 5. 앱별 배포(4개, 빌드 비용) → 6. 웹툰·네컷 신규 업로드/게시 경로 실제 기록 검증 → 7. 인스타 포스팅 게시 사진 백필(근거 있는 것만) → 8. 정리 목록 미리 보기 → 9. 게이트 등록(승인 회차 고정 SQL).
