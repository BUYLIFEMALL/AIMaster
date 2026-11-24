# markPosted 사전 확인 — 공유 버킷 insta-post-images (2026-11-24, CC-SNS-01, Master msg_951de1819573 ②)

- 범위: **읽기만**. marker 기록·백필·운영 활성화·코드 변경 0. 운영 DB는 읽기 조회만(ref esgxyikcnnvmlhygjkth).

## 1. 동작 원리(운영 함수 원문 읽기)
- `member_mark_posted(p_user, p_bucket, p_names, p_program, p_url)`: `member_posted_assets`에 표시를 넣고(같은 파일이면 `posted_at`은 **처음 값 유지**, `post_url`은 새 값 우선), **`p_program`이 null이 아니면** `storage_posting_tracked_buckets`에 그 버킷을 등록(`on conflict do nothing` → 처음 부른 프로그램 이름이 남음).
- 공용 `lib/storage/markPosted.ts`는 `program`을 **항상** 넘긴다 → 첫 호출 = 버킷 등록 = 활성화.
- `member_storage_expired_files`(중앙 정리 목록, 읽기 함수): 대상은 **`retention_exempt = true`이고 `retention_exempt_manual = false`인 회원(유료 저장 연장)만**. 파일 나이는 **`storage.objects.created_at`(업로드 시각)** 기준 — `posted_at`은 쓰지 않음. 표시가 있거나 **버킷이 등록 안 됨** → 포스팅 기간, 등록됐는데 표시 없음 → 생성 기간.
- 일반 회원 30일 정리는 각 프로그램 코드가 따로 한다(이 활성화와 무관).

## 2. 운영 현재 값(2026-11-24 읽기)
| 항목 | 값 |
|---|---|
| 버킷 파일 | 58개(최근 30일 7개) |
| 등록된 버킷(`storage_posting_tracked_buckets`) | 없음 |
| 표시(`member_posted_assets`) | 0건 |
| **영향받는 회원(연장·수동 아님)** | **0명** — 지금 활성화해도 지워질 파일 0. 유료 저장 구독이 생기는 순간부터 영향 |

## 3. 활성 업로더와 경로(코드 읽기) — 경로로 프로그램을 가를 수 있음
| 프로그램 | 경로 | 비고 |
|---|---|---|
| `insta_auto_poster`(INSTA 포스팅) | `{uid}/{uuid}.{ext}`, `{uid}/sd-{hash}.{ext}`(상세페이지 가져오기) | **접두어 없이 회원 폴더 바로 아래** — 현재 58개 중 대부분 |
| `ai-influencer-studio` | `{uid}/influencer-insta/…`(피드·쓰레드·릴스·매일 예약, 게시 뒤 삭제되는 임시), `{uid}/aif-blog/…`(구글 블로그 사진, 발행 1년 보관 결정) | 현재 3개 |
| `ai-webtoon-studio` | `{uid}/webtoon-insta/…` | 0개 |
| `four-cut-comics` | `{uid}/fourcut-insta/…` | 0개 |
| `emotion-writer` | 인스타 포스팅으로 넘김(`instaHandoff`) | 직접 업로드 경로 미확인 |
| `kakao_auto_poster` | 마이그레이션 0007에 이 버킷 언급 | 실제 업로드 여부 미확인 |
| `labs/kit-insta` | 별도 Lab DB | 대상 아님 |

## 4. 이력 매핑(백필 근거 — 아직 쓰지 않음)
- 인플루언서: `aif_insta_posts.image_paths`(게시 성공 행), `aif_platform_posts`(블로그 사진은 `{uid}/aif-blog/{rowId}`) → 파일 이름 1:1.
- 인스타 포스팅·웹툰·네컷: 각자 게시 표의 사진 주소(미확인 — 각 담당이 확인).
- 백필 없이 활성화하면, 연장 회원의 **이미 게시된 옛 파일**이 표시가 없어 생성 기간으로 줄어든다.

## 5. 단일 활성화 게이트 계획(제안)
- **게이트 = `storage_posting_tracked_buckets`에 `insta-post-images` 한 줄**. 이 한 줄 전에는 어떤 프로그램도 버킷을 등록하지 않게 한다.
- 문제: 공용 `markPosted`가 늘 `program`을 넘겨 첫 호출이 곧 등록. 선택지(Master·메인 사이트 담당 결정):
  - 가) 공용 기준에 「등록하지 않고 표시만」 옵션 추가(`p_program` 대신 등록 여부 분리 — 기준 코드·DB 함수 변경, 메인 사이트 담당)
  - 나) 게이트 전까지 이 버킷 호출만 `p_program = null`로 부르는 얇은 호출(각 사본 쪽, 기준 변경 0). 표시는 쌓이고 등록은 안 됨 — 단 `program_slug`가 비어 기록됨
- 순서:
  1. 업로더별로 발행 성공 직후 표시 기록을 넣어 배포(등록 없음 → 정리 동작 변화 0, 배포 순서 무관)
  2. 백필(각 게시 표 → 표시, 운영 쓰기·별도 승인)
  3. 범위 점검: 최근 N일 게시된 파일 중 표시 없는 것 0 확인(경로 접두어별)
  4. 미리 보기: `member_storage_expired_files`를 읽기로 불러 지워질 목록 확인(지금은 대상 회원 0명이라 빈 목록)
  5. 게이트 한 줄 넣기(주인님 확인 창) → 다음 정리 주기 관찰
- 인플루언서 쪽 메모: `influencer-insta/` 임시 사진은 게시 뒤 바로 지우므로 표시 대상이 적다. 실제로 의미 있는 것은 `aif-blog/` 사진(발행 1년 보관)과 릴스 영상.

## 6. 미확인
- `emotion-writer`·`kakao_auto_poster`의 실제 업로드 여부, 인스타 포스팅·웹툰·네컷의 게시 표와 사진 주소 칸.
- 연장 회원이 생긴 뒤의 실제 정리 주기(cron)와 지우는 주체(메인 중앙 정리).
