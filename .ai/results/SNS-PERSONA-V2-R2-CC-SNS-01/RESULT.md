# 캐릭터 저장 v2 — R2 회수 연결(스위치 꺼짐) + 4-2 read 모드 버튼 숨김 + 3·5번 빌드 입력 (CC-SNS-01, 2026-11-30)

- 지시: 주인님 채팅 「4번 진행」「4-2 진행」「4-1 진행」「3진행」「5진행」「7번 진행」(2026-11-30). Master 보고 `msg_4796c2992b40`, Master 답 `msg_cf86e533b085`(4·4-2 격리만 계속, 3·5 입력 등록, 실행은 GT1 순번).
- 지킨 것: 공용 작업본·운영 DB 쓰기·환경변수·배포·푸시 0. 운영 DB는 읽기 3회(칸 구성·백필 집계·게이트/시험 계정). 비용 0.
- 격리 `D:\PDS\_tmp\sns-persona-r2`(기준 공용 HEAD `f6b3c5941`의 `ai-influencer-studio`). 격리 사본이 CRLF로 풀려, 고칠 파일은 먼저 LF로 맞춰 **공용 blob과 같음을 확인한 뒤**(reclaim.ts `db403736`, versioned.ts `4db43af5`, library route `9283a8b5`, LibraryView `64222e6c`) 그 위에 변경을 커밋했다.

## 1. R2 — 회수 예약 라우트 + 스위치 `AIF_LIBRARY_RECLAIM`(기본 꺼짐)

| 경로(`ai-influencer-studio/`) | 새 blob | 변경 |
|---|---|---|
| `src/lib/library/reclaim.ts` | `d6f3e89c` | `reclaimEnabled`(정확히 `"on"`만 켜짐) · `handleReclaimRequest`(인증 실패 401 → 꺼짐이면 `{ok,skipped}`·의존성 생성 0 → 켜짐이면 `runReclaim` 1회, 응답은 개수만, 예외는 500 `reclaim_failed` 고정 문구) |
| `src/app/api/library/reclaim/route.ts` | 새 `41c80d6b` | GET, `Authorization: Bearer <CRON_SECRET>`(기존 `bearerOk` 재사용, 주소 비밀값 받지 않음), `force-dynamic`·`force-no-store`, `maxDuration 300`, 관리자 클라이언트는 켜졌을 때만 생성 |
| `tests/libraryReclaimRoute.test.mjs` | 새 `225a2474` | 6개 — 스위치 값 8종, 401(의존성 0), 꺼짐(의존성 0), 켜짐(회수 1회·응답에 경로·번호 0), 예외 500, 라우트 소스·`vercel.json` 예약 미등록 |

- **예약 실행(vercel.json crons)은 등록하지 않음.** 켜기 전 관문: Lab에서 Supabase `remove`(없는 객체)·`list(search)` 응답 모양 확인(Lab 재개 필요 — 4-1, 주인님 대시보드 몫) → 운영 스위치 `on` + 예약 등록은 별도 승인.
- 시험: 구현 전 5/6 실패(함수 없음) 확인 → 구현 뒤 새 6 + 기존 회수 11 = 17/17.

## 2. 4-2 — read 모드에서 새 표 항목 수정·삭제 버튼 숨김

| 경로 | 새 blob | 변경 |
|---|---|---|
| `src/lib/library/versioned.ts` | `9eb549eb` | `markReadOnly(body)` — `versioned: true` 항목에만 `readOnly: true`(목록 `{items}`·한 건 모두, 원본 불변, 그 밖 값 그대로) |
| `src/app/api/library/route.ts` | `fcce2b07` | GET: `mode === "read" && v.status === 200`일 때만 `markReadOnly` 적용(v2·off 그대로, 서버 409 차단 그대로) |
| `src/components/LibraryView.tsx` | `9c8c0b3e` | `readOnly` 항목은 수정·삭제 버튼 대신 「점검 중이라 수정·삭제를 잠시 막아 두었습니다. 불러와서 사용은 됩니다.」 — Fragment를 쓰지 않음(기존 `characterCreation` 시험의 가짜 jsx-runtime에 Fragment 없음, 첫 시도에서 그 시험이 통째로 깨져 버튼별 조건으로 고침) |
| `tests/libraryReadOnlyUi.test.mjs` | 새 `a84d8acc` | 5개 — 목록·한 건·이상한 값·라우트 소스·화면 소스 |

- 시험: 구현 전 5/5 실패 → 구현 뒤 관련 8개 파일 118/118, `characterCreation`+새 시험 47/47.

## 3. 검증(전체 회귀, 기준본과 비교)

| 단계 | 기준 | 후보 | 후보 전용 실패 | tsc |
|---|---|---|---|---|
| R2 | 1319/16 (140 파일) | 1325/16 (141) | 0 | 0/0 |
| 4-2(기준 = R2 반영본) | 1325/16 (141) | 1330/16 (142) | 0 | 0/0 |

기존 실패 16은 기준·후보 동일(`tests/sql/*` 격리 Postgres 없음 등, 이번 변경 무관).

## 4. 제출물

| 파일 | 내용 | SHA256 |
|---|---|---|
| `sns_persona_v2_r2.patch` | R2, 3파일 +140 (공용 `f6b3c5941`에 `git apply --check` 0) | `063235985B535666B6C2C086C8901C521BBAE13D4CCE88D0BED7B6861AB2695E` |
| `sns_persona_v2_4-2.patch` | 4-2, 4파일 +60/-6 (R2와 겹치는 파일 0, 공용에 단독 `apply --check` 0) | `D372B98D56876F9470621EEF7A167430B60A387DD1AB9E41814CECAF5BE54492` |
| `regression-cand-tap.txt` | 4-2 후보 전체 시험 TAP 로그 | `B2A386E1AF9B9BA43ACE464481650AAA9EC16F4E9D35226B4D01F2FFC3846884` |

## 5. 3·5번 빌드 입력 (Master `msg_cf86e533b085` 요청, 실행은 GT1 순번)

### 5-1. 현재 운영 배포(2026-11-30 읽기, `vercel api /v6/deployments`)

| 앱 | 운영 배포 ID | 만든 시각 |
|---|---|---|
| ai-influencer-studio | `dpl_AZqBtUzyANrgTuiwW8ufafcgnMJv` | 11-30 19:56 (오늘 — 포함 커밋은 GT1이 대조 필요) |
| ai-webtoon-studio | `dpl_A5pSoQCW94D34jCqCP3ffpZPZHWJ` | 11-28 15:58 |
| four-cut-comics | `dpl_59hWVRQSL9AwpddWVZ1Vs3RnjHkZ` | 11-23 20:13 |
| insta_auto_poster | `dpl_4qEdgGT8NF2uxabmANgUhKUZQFoH` | 11-28 17:04 |

### 5-2. 「포스팅됨」 2단계 경로(공용 `d8be0a963`, 15경로) — 그 뒤 이 경로 변경 커밋 0, 미커밋 0
앱별 `src/lib/instagram/posting.ts`·`src/app/api/instagram/publish/route.ts`·시험 2개(인플루언서·웹툰·4컷) + INSTA `src/lib/posts/publish-core.ts`·`recordPosted.ts`·시험. 누적 지문 `12FA9853…`(SNS-MARKPOSTED-STAGE2 RESULT).

### 5-3. 백필 사전 집계(운영 읽기, `insta-post-images`)

| 앱(표) | 상태 | 글 | 첫 사진 남음 | 백필 대상(기록 없음) |
|---|---|---|---|---|
| 인플루언서 `aif_insta_posts` | published | 1 | 1 | **1** |
| 웹툰 `wts_insta_posts` | — | 0 | 0 | 0 |
| 4컷 `fcc_insta_posts` | — | 0 | 0 | 0 |
| INSTA `insta_posts` | published 3 · draft 11 | 14 | 0 | 0 |

- `member_posted_assets`(insta-post-images) 기록 0건, 버킷 파일 58개. 백필 대상 합계 **1건**.

### 5-4. 게이트 조건(제안)
- 지금 `storage_posting_tracked_buckets` 0행(게이트 꺼짐).
- 순서: 앱 배포 → 신규 게시 1건에서 `member_posted_assets` 행 생성 확인(앱별) → 백필 1건 → 정리 목록 미리 보기(게이트 켠 뒤 지워질 파일 수 = 기록 없는 파일, 회원별 보관 예외 제외) → 미리 보기 0건 이상 여부 확인 후 게이트 등록.
- 등록 전 판정 필요: 구글 블로그 사진 `{회원}/aif-blog/`(앱 1년 보관·표식 없음)이 게이트 뒤 중앙 판정과 달라지는 문제(2단계 RESULT §사실).

### 5-5. 틱톡 샌드박스 변수(ai-influencer-studio 운영 환경변수, 주인님 「5진행」 승인)

| 변수 | 값 | 범위 |
|---|---|---|
| `AIF_TIKTOK_MODE` | `sandbox` | 이 값일 때만 틱톡 연결 경로가 판정을 시작(`src/lib/tiktok/config.ts` `resolveTikTokMode`) |
| `AIF_TIKTOK_TEST_MEMBER_IDS` | `4a82ff77-97f7-474d-866e-8e9431858ed3` (시험 계정 `buylifemall@naver.com`) | 쉼표 목록에 든 회원만 sandbox, 그 밖 모든 회원은 `null`(지금과 같음) |

- 콜백 `https://ai-influencer.buylife.xyz/api/tiktok/callback`, 범위 `user.info.basic`·`video.upload`(포털 확인 완료).
- **되돌리기:** 두 변수 삭제(또는 `AIF_TIKTOK_MODE` 제거) 뒤 재배포 1회 → 모든 회원 `null`. 코드 변경 0.
- 묶음 빌드 제안(Master 수락): 인플루언서 1회 = R1 `f84b6555f` + 포스팅됨 2단계 + 틱톡 변수, `AIF_PERSONA_STORE` off 유지. R2·4-2 패치는 검수·공용 반영 전이라 이 빌드에 넣지 않음(R2는 스위치 꺼짐이라 넣어도 동작 변화 0이지만 검수 순서를 지킴).

## 5-1 정정. 운영 기준 재대조 (Master `msg_ea8baa12fb94`, 2026-11-30)

- **INSTA 두 주소:** 공식 `programs.app_url` = `https://auto-instagram-posting.buylife.xyz` → `dpl_4qEdgGT8NF2uxabmANgUhKUZQFoH`(11-28, v1.77, 제출 ID 유지). `insta-auto-poster.buylife.xyz` → `dpl_CqLPBrn9qeddaYRMQPtGgSaQb13K`(11-11, 커밋 `3e55a9457`·dirty)는 같은 프로젝트에 남은 **옛 별칭**(10-23 기록상 「연결 안 된 주소」였으나 실제로는 옛 판을 보여 줌). 코드·설정 참조 0, 옛 문서·`scripts/build_iap_master_showcase.mjs`·`scripts/generate_category_template_map.cjs`에만 남음. 별칭 정리 여부는 별도 판정.
- **운영 원본 파일 대조 방법:** `vercel api /v6/deployments/<id>/files`의 파일별 sha1을 작업 폴더 파일(LF·CRLF 두 형태)과 대조. 줄바꿈만 다른 파일은 같은 것으로 본다(INSTA 75·인플루언서 361·웹툰 24·4컷 0개).

| 앱(운영 배포) | 운영본과 실제로 다른 앱 코드 | 판정 |
|---|---|---|
| INSTA `dpl_4qEd…` | `src/lib/posts/publish-core.ts`, 새 `src/lib/posts/recordPosted.ts` | 승인 경로만 |
| 웹툰 `dpl_A5pS…` | `src/lib/instagram/posting.ts`, `src/app/api/instagram/publish/route.ts` | 승인 경로만 |
| 4컷 `dpl_59hW…` | 위 2개 + **`src/app/(workspace)/guide/page.tsx`**(다른 세션 `8e645862e` 11-27 매뉴얼 개편, 미배포) | **승인 밖 1개 — 포함/제외 Master 판정** |
| 인플루언서 `dpl_AZqB…` | 위 2개 + `src/app/api/library/route.ts`·`src/lib/library/versioned.ts`(운영본 = R1 이전 `4aa7aaa2fd8c`) + R2·4-2(`reclaim.ts`·`LibraryView.tsx`·새 `api/library/reclaim/route.ts`) | **작업 폴더 그대로 빌드하면 R2·4-2가 섞임** |

- 문서·시험·`tsbuildinfo`·`.gitignore` 차이는 빌드 산출물과 무관해 표에서 뺐다(인플루언서 `tests/galleryDeleteLegacyCompat.test.mjs`는 운영 업로드에만 있고 로컬에서 지워진 시험 파일).
- **인플루언서 빌드 원본(R2·4-2 제외안):** 운영본 기준 + `posting.ts`·`instagram/publish/route.ts`(2단계 `d8be0a963`) + `library/route.ts` `9283a8b5`·`versioned.ts` `4db43af5`(R1 = `f6b3c5941` 판). `reclaim.ts`·`LibraryView.tsx`는 운영본 그대로, `api/library/reclaim/route.ts` 없음. → 격리 사본(`git archive f6b3c5941` + 2단계는 이미 포함)에서 빌드하면 정확히 이 조합(`f6b3c5941`은 R1·2단계 포함, R2·4-2 이전).

## 5-6. 맥 검수 결과와 4-2 v2 보완 (Mac `msg_e08053c25a61`·`msg_89c5b4fd01b8`, Master `msg_455bd3c2f7eb`)

- **R2: 맥 격리 검수 통과**(집중 189/189·타입). 기본 꺼짐·예약 없음 유지, Lab `remove`/`list` 응답 확인 전 켜기 보류.
- **4-2 결함:** 실제 한 건 GET 응답은 `{ item: {...}, image }`인데 v1 `markReadOnly`는 목록과 최상위 항목만 검사 → `body.item.readOnly` 없음. v1 단위 시험이 항목을 최상위에 둬서 놓침.
- **보완:** `markReadOnly`는 실제 모양 두 가지만 처리 — 목록 `{ items }`는 각 항목, 한 건 `{ item }`은 `item`에만 표시. 최상위 항목 모양·배열·그 밖 값은 그대로.
- **회귀 추가(`tests/libraryReadMode.test.mjs`, 실제 `route.GET`):** read 목록 새 표 항목만 표시·구형 없음 / read 한 건 `body.item.readOnly === true`, 최상위 없음 / 구형 한 건 없음 / v2·off 목록·한 건 없음 / 새 표 조회 실패(200 아님)·없는 id 404의 본문에 표시 없음. 보완 전 2건 실패로 재현 확인 → 보완 뒤 18/18.

| 경로 | v1 → v2 |
|---|---|
| `src/lib/library/versioned.ts` | `9eb549eb → ae303622` |
| `tests/libraryReadOnlyUi.test.mjs` | `a84d8acc → bf569290` |
| `tests/libraryReadMode.test.mjs` | 공용 `83fc80ca → e2221527` |
| `src/app/api/library/route.ts` | `fcce2b07`(그대로) |
| `src/components/LibraryView.tsx` | `9c8c0b3e`(그대로) |

| 제출물 | 내용 | SHA256 |
|---|---|---|
| `sns_persona_v2_4-2_v2.patch` | 누적(공용 `f6b3c5941` 기준), 5파일 +102/-6, 공용 `apply --check` 0, R2와 파일 겹침 0 | `C0DEE316B80F93DFBEE4CBFEA1D6F3EB37833E16026ED1130174B8F6B9E1930D` |
| `sns_persona_v2_4-2_v1_to_v2.patch` | 증분(v1 → v2), 3파일 +50/-8 | `BD4CDB95B837704D374BF423F278F329E635F3AF9DF941F2C8364EE12EC3E0D9` |
| `regression-cand-tap-4-2-v2.txt` | 후보 전체 시험 TAP | `2C273BA72E5B3C33CBE8A27AF64108FD1D906032997796ED111F379834B27791` |

- 전체 회귀(기준 = R2 반영본): 기준 1325/16 → 후보 1332/16, 후보 전용 0, tsc 0/0. 관련 7개 파일 141/141.
- 격리 사본에서 줄바꿈만 맞춘 커밋(`ca5a821`·`eb9daad`)은 패치에서 뺐다(누적 = 각 파일의 LF 기준 → 최종).

## 6. 남은 일
- Mac 독립 검수(R2·4-2) → 공용 반영. R2 켜기는 Lab 응답 모양 확인 뒤 별도 승인. R3(이관)은 중앙 예외 선행으로 보류.
- 4-1 Lab 재개: 이 세션의 두 Supabase 연결 모두 `rjjtjakljjxsgjelqgek` 권한 없음 → 주인님 대시보드 Restore.
