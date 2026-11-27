# 읽기 점검 — 게시 표식 실제 후보·임시 사진 보호 사유 (2026-11-27, Claude-sns `CC-SNS-01`)

- 근거: Master `msg_34d249a702aa`(실제 게시 후보와 임시 사진 보호 사유 읽기 점검), 설계 `DESIGN_20261125_ORPHAN_TEMP_PHOTOS.md`·`DESIGN_20261124_MARKPOSTED_RECORD_ACTIVATE_SPLIT.md`.
- 방법: 운영 DB(`esgxyikcnnvmlhygjkth`) **select만**, 개수만 집계(회원 ID·경로 원문 출력 0). 쓰기·삭제·표식·백필·활성화·배포 0. 점검 시각 2026-11-27 19시대 KST.

## 1. 임시 사진(고아 후보) — 버킷 `insta-post-images`, prefix `{UUID}/influencer-insta/`, `.jpg`

| 항목 | 개수 |
|---|---|
| 묶음 / 파일 / 회원 | 1 / 1 / 1 |
| 보호 — 게시 기록(`aif_insta_posts.image_paths`·`aif_platform_posts.media_paths`) 참조 | 0 |
| 보호 — 보관 예외 회원(`retention_exempt`) | 1 |
| 보호 — 최근 24시간 | 0 |
| 보호 — 불확실(묶음 안 생성 시각 1시간 넘게 차이) | 0 |
| **정리 후보** | **0 묶음 / 0 파일** |

→ 지금 운영에는 지울 임시 사진이 없다. 정리 기능을 켜도 첫 회차 삭제 0이 예상된다(보관 예외 1묶음은 결정 B 전까지 보호).

## 2. 게시 표식 실제 후보

| 기록 | 상태 | 경로 수 | 버킷에 아직 있음 | 표식 있음 |
|---|---|---|---|---|
| `aif_insta_posts` | — | 0행 | — | — |
| `aif_platform_posts` blogger(`aif-blog/` 폴더) | published | 1 | 1 | 0 |
| `aif_platform_posts` reels(`influencer-insta/`) | published | 1 | 0 | 0 |
| `aif_platform_posts` threads(`influencer-insta/`) | published | 3 | 0 | 0 |

- 버킷 전체 파일(모든 앱) 57 · 이 버킷 표식(`member_posted_assets`) 0행 · 추적 버킷 등록(`storage_posting_tracked_buckets`) 0행(게이트 전 상태 그대로).
- **표식 백필 실제 후보는 1파일**(구글 블로그로 게시된 사진, 아직 버킷에 있음). 릴스·쓰레드 게시 경로 4개는 이미 버킷에서 사라졌다(기존 정리로 지워진 것으로 보임 — 게시 기록은 남음).
- 주의: 구글 블로그 사진은 「공개 저장소·발행 1년」 경로(`aif-blog/`)라 1절 임시 사진 범위(`influencer-insta/`) 밖이다. 표식 백필을 할 때는 이 1파일만 대상이 된다.

## 3. 결론·다음

1. 임시 사진 정리: 현재 후보 0 → 켜는 순번이 와도 위험 낮음. 결정 A(최근 기준 시간)·B(보관 예외 포함 여부)는 여전히 주인님·Master 결정.
2. 게시 표식: 활성화 전 사전 상태 확인(설계 시험 17)의 「등록 0줄」 충족, 「이 버킷 최근 게시 파일 중 표식 없음」은 1파일 → 백필 1건 뒤 활성화가 맞다. 운영 SQL·백필·활성화는 Master 순번 + 주인님 확인 창.
3. 다시 확인할 때 같은 조회로 개수만 비교한다(조회문은 이 점검 세션 기록, 회원 정보 미출력).
