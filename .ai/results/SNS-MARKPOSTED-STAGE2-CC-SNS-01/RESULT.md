# 「포스팅됨」 표식 2단계 — 격리 구현·R1~R9 결과 (CC-SNS-01, 2026-11-30)

- 배정: Master `msg_ef834bcb7854`(2단계 변경표 승인, SNS 범위 격리 사본에서 인스타 전용 기록 함수와 성공 경로만). 계획 `.ai/results/SNS-MARKPOSTED-STAGE2-PLAN-CC-SNS-01/PLAN.md`.
- 지킨 것: 공용 이커머스 `markPosted`·운영 DB·백필·버킷 활성화·배포·공용 작업본 변경 0. 실제 인스타·DB 호출 0. 비용 0.
- 격리 위치 `D:\PDS\_tmp\sns-markposted-s2`(기준 = 공용 HEAD `21e621279`의 네 폴더, 격리 커밋 `e82fdc5`). 시험 로그 `D:\PDS\_tmp\sns-markposted-s2-logs\`.

## 제출물

| 파일 | 내용 | SHA256 |
|---|---|---|
| `sns_markposted_stage2.patch` | 15파일 +951/-16 | `7D0E95F7983612D7DD1717EC782980FDADC339E0B61DC12013DEF299F01B4717` |

## 앱별 파일(기준 blob → 새 blob)

| 앱 | 파일 | 변경 |
|---|---|---|
| 웹툰(공용 `insta-posting` 기준) | `src/lib/instagram/posting.ts` `fd2f44ae → e33b3b97` | `recordPostedInsta` 추가, 예약 성공 2곳(새 게시·이미 게시됨 확인)에서 첫 장 기록 → 그 뒤 `removeImagesKeepThumb` |
| 인플루언서·4컷(사본) | 같은 경로 `fd2f44ae → e33b3b97` | 기준과 같은 바이트(R1) |
| 웹툰 | `src/app/api/instagram/publish/route.ts` `da27a473 → d943d2da` | 게시 성공 + 게시 기록 저장(`keepThumb`)일 때만 기록 |
| 인플루언서 | 같은 route `708f4313 → d83fc522` | 같음 |
| 4컷 | 같은 route `6c68f985 → 87c60202` | 같음 |
| INSTA | `src/lib/posts/recordPosted.ts` (새 `74bf18ff`) | `instaObjectNames`(공개 주소 → 인스타 버킷·본인 폴더 파일만, 중복 제거) + `recordPostedInstaUrls`(서버 클라이언트로 `member_record_posted`, 프로그램 `auto-instagram-posting`) |
| INSTA | `src/lib/posts/publish-core.ts` `bb417413 → 3d7bfb99` | 게시 성공 저장 직후 기록. INSTA는 게시 뒤 사진을 지우지 않아 그 글의 해당 사진 전부 기록 |
| 시험 | `tests/recordPostedInsta.test.mjs`(`51589206`, 3개 앱 같음) · `tests/recordPostedInstaRoute.test.mjs`(`bb4efbd5`, 3개 앱 같음) · INSTA `tests/recordPosted.test.mjs`(`f3f4da36`) | 새 시험 |

- 기록 오류·예외는 로그만 남기고 게시 결과·사본 처리를 바꾸지 않는다(INSTA DB 타입 정의에 새 함수가 없어 `rpc` 호출 모양만 지정, tsc 0).
- 변경표 3번(인플루언서 쓰레드·릴스): 즉시(`api/threads/publish`·`api/shorts/reels`)와 예약(`platformSchedule.ts` `drop`) 모두 성공·실패 상관없이 사본을 전부 지우므로 남는 파일이 없다 → 기록 대상 없음, 변경 0.

## R1~R9

| 번호 | 결과 |
|---|---|
| R1 사본 일치 | 3개 `posting.ts` blob `e33b3b97` 동일 |
| R2 예약 새 게시 성공 | 기록 1회, `p_names=[첫 장]`, `p_program`=앱 slug, `p_posted_at` ISO, 순서 published → 기록 → 나머지 삭제 |
| R3 이미 게시됨 확인 | 다시 게시 0, 기록 1회, 인스타 게시 시각·permalink |
| R4 실패·연결 없음·권한 없음·24시간 밀림 | 기록 0, 사본 전부 삭제 |
| R5 기록 오류·예외 | `published` 유지, 사본 처리 같음, 로그만(INSTA도 같음) |
| R6 즉시 게시 route | 성공+기록 저장 → 기록 1회 후 썸네일 남김 / 게시 실패·기록 저장 실패 → 기록 0·전부 삭제 |
| R7 INSTA | 본인 폴더·인스타 버킷만(다른 버킷·다른 회원·외부 주소 제외, `%` 인코딩·`?` 처리), 성공 1회·실패 0·대상 없음 0 |
| R8 다른 버킷 금지 | 버킷 상수 `insta-post-images` 고정, 첫 장 외·빈 값 넘기지 않음 |
| R9 전체 회귀 | 아래 표 — 후보 전용 실패 0, tsc 0 |

- 새 시험은 구현 전 실패를 먼저 확인했다(웹툰 1/5·route 2/3 통과, INSTA는 모듈 없음).

| 앱 | 기준 pass/fail | 후보 pass/fail | 후보 전용 실패 | tsc(후보) |
|---|---|---|---|---|
| 웹툰 | 63/3 | 71/3 | 0 | 0 |
| 인플루언서 | 1300/16 | 1308/16 | 0 | 0 |
| 4컷 | 29/3 | 37/3 | 0 | 0 |
| INSTA | 32/5 | 37/5 | 0 | 0(타입 지정 보정 뒤) |

### 기존 실패(기준·후보 동일, 이번 변경과 무관)
- 웹툰 3: 무료 대체 렌더러 연결 · 원문 게시 칸 조회 · 저장 실패 안내 띠(다른 폴더·화면 연결 시험).
- 인플루언서 16: `tests/sql/*` 7개(격리 Postgres 없음), `textModel(s)` 2개, 다른 프로그램 폴더와 바이트 비교 시험 6개(격리 사본에 그 폴더 없음), 콜백 기준 주소 비교 1개.
- 4컷 3: `comic`·`imageSize` 시험 파일, v1.33 넘김 기록.
- INSTA 5: `tests/cardnews/*` 5개.

## 범위 밖 발견(보고만)
- 인플루언서 구글 블로그 사진(`lib/blog/blogPublish.ts`)은 이 버킷에 발행 뒤 1년 남는다 — 게시된 파일이지만 승인 변경표에 없다. 기록 여부는 별도 판정.
- 감성 글귀 `emotion-writer`는 업로드만 하고 게시는 INSTA가 한다 → INSTA 게시 성공 때 R7로 기록됨(변경 0).

## v2 보완 — INSTA R7 출처 검사(맥 독립 검수 `msg_00097470e4af`, Master 수락 `msg_abf921e654b0`)

- 지적: 다른 저장소 출처의 공개 주소도 경로만 맞으면 우리 버킷 파일로 오인됨.
- 보완: `instaObjectNames`가 주소를 `new URL`로 해석해 **출처(프로토콜+도메인) = `NEXT_PUBLIC_SUPABASE_URL`의 출처**이고 **pathname이 `/storage/v1/object/public/insta-post-images/`로 시작**할 때만 인정. 설정이 없거나 잘못되면 아무것도 기록하지 않음(기록 0, 게시 영향 0). 쿼리·해시는 pathname 밖이라 자동 제외.
- 회귀 추가: 다른 저장소 도메인·쿼리 속 경로·같은 도메인 http 출처 제외, 본인 정상 파일 유지, 설정 없음 → 0.

| 경로 | v1 blob → v2 blob |
|---|---|
| `insta_auto_poster/src/lib/posts/recordPosted.ts` | `74bf18ff → 08cce695` |
| `insta_auto_poster/tests/recordPosted.test.mjs` | `f3f4da36 → 01ad6c1b` |

| 제출물 | 내용 | SHA256 |
|---|---|---|
| `sns_markposted_stage2_v1_to_v2.patch` | 증분 2파일 +31/-4 | `6A659499E80E1707C049C5C1BB9D436BDAB20D3781FBD43218E771E7577C51A0` |
| `sns_markposted_stage2_v2.patch` | 누적(기준 `21e621279`) 15파일 +978/-16 | `5C583E272B586D929966BBDA1F884A1A726EC8F60B9B6B72AF4EAA5FBEE1BD6E` |

- INSTA 시험: `recordPosted.test.mjs` 6/6(새 회귀 구현 전 실패 확인), 전체 38/5(기존 실패 5 동일, 후보 전용 0), tsc 0. 다른 세 앱은 변경 없음(v1 결과 그대로).

## v3 보완 — 저장소 설정 http(s)만(맥 재검수 `msg_cb49535583b9` 추가 제안)

- v2 맥 재검수 통과(증분·누적 SHA 일치, 6/6, INSTA 31/5→32/5, tsc 0). 추가 관찰: 웹 주소가 아닌 설정(예 `foo://…`)이면 불투명 출처 `null`끼리 같다고 보아 다른 호스트 `foo://…/storage/v1/object/public/insta-post-images/…`를 받아들임(제품 Supabase 클라이언트는 그런 설정을 거부해 실제 RPC 0).
- 보완: `storageOrigin`이 프로토콜 `https:`·`http:`일 때만 출처를 돌려주고, 그 밖에는 null → 기록 0.
- 회귀: 설정 `foo://proj.supabase.co`·`data:`·`file:`·해석 불가 → 0(구현 전 `foo://`에서 실패 재현 확인).

| 경로 | v2 → v3 |
|---|---|
| `insta_auto_poster/src/lib/posts/recordPosted.ts` | `08cce695 → 367b3470` |
| `insta_auto_poster/tests/recordPosted.test.mjs` | `01ad6c1b → 9685442e` |

| 제출물 | 내용 | SHA256 |
|---|---|---|
| `sns_markposted_stage2_v2_to_v3.patch` | 증분 2파일 +10/-1 | `9F24FB87F4CE31A9CC10860393FE79BCDBED45A4B03A379F79FF2BE22BB79BE4` |
| `sns_markposted_stage2_v3.patch` | 누적(기준 `21e621279`) 15파일 +987/-16 | `12FA98534B979501F6CB44BCD8FC3D32B53BDD4E664BAA88911BE9F223B0DCDD` |

- INSTA: 집중 6/6, 전체 38/5(기존 5 동일, 후보 전용 0), tsc 0. 다른 세 앱 변경 없음.

## v3 맥 재검수 통과
- `msg_3bc8b64aa95e`: 누적 `12fa9853…`·증분 `9f24fb87…` 일치, INSTA 2경로만 변경, 다른 3앱 바이트 동일, 제출 6/6·독립 10/10, INSTA 32/5(기존 5 동명), tsc 0. 결과 `.ai/results/SNS-MARKPOSTED-STAGE2-V3-MAC-QA-CX-QA-01/RESULT.md`.

## 읽기 근거 — 인플루언서 구글 블로그 사진(Master `msg_95b424aad956`, 이번 범위와 분리, 변경 0, 공용 HEAD `ac3d6f0e8`)
- 저장: `ai-influencer-studio/src/lib/blog/blogPublish.ts` 125~134행 — 구글 블로그는 사진 올리기 API가 없어 공개 버킷 `insta-post-images`에 업로드(`upsert:false`, 초안 모드 제외) 후 공개 주소를 본문 맨 위에 넣는다. 경로 규칙 `platformPosts.ts` 60~63행 `{회원}/aif-blog/{게시 기록 id}.{jpg|png|webp}`. 업로드 직후 게시 기록 `media_paths`에 먼저 남긴다(133행).
- 실패 처리: 140~141행 — 결과가 확실한 실패면 사진 삭제, `uncertain`이면 남긴다.
- 보관: `platformPosts.ts` `postRowExpired` 69~76행 — `platform = blogger`이고 사진이 있으면 발행 시각(예약이면 예약 시각)+1년(`BLOG_PHOTO_KEEP_MS` 365일) 뒤 기록·사진 정리, 시각이 없으면 생성+30일. 실제 삭제는 `platformPostsStore.ts` 50~58행(회원별, `retention_exempt` 판정 뒤).
- 표식: 이 사진은 `member_record_posted`로 기록되지 않는다(2단계 후보도 기록하지 않음).
- 게이트와의 관계(사실만): 이 버킷 게이트를 켜면 중앙 정리가 표식 여부로 보관 기간을 나누므로, 표식 없는 `aif-blog/` 사진은 앱이 1년 두려는 것과 중앙 판정이 다를 수 있다. 처리 방식(표식 추가·예외 경로·현행 유지)은 활성화 전 별도 판정 항목.

## 다음(각각 판정 뒤)
독립 검수 → 공용 반영 → 앱별 배포 4개(빌드 비용) → 웹툰·4컷 신규 업로드/게시 실제 기록 검증 → 백필 → 정리 목록 미리 보기 → 게이트 등록.
