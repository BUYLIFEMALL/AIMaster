# 「포스팅됨」 3단계·틱톡 묶음 빌드 — 앱 4개 고정 입력 (CC-SNS-01, 2026-11-30)

- 지시: Master `msg_10342b4fd362` — 네 앱 각각 **실제 운영 업로드 원본에 승인 경로만 얹은 고정 입력** 준비까지. 4컷 가이드 `8e645862e` 제외, 인플루언서는 포스팅 2경로·R1 2경로만(R2·4-2 제외), 틱톡 환경변수 두 건은 승인 순번에서만. 이전 대조 `.ai/results/SNS-PERSONA-V2-R2-CC-SNS-01/RESULT.md` §5-1 정정.
- 지킨 것: 빌드·배포·운영 DB/환경변수 쓰기·백필 0. Vercel은 읽기만(배포 파일 목록·파일 내용). 비용 0.
- 고정 입력 위치: `D:\PDS\_tmp\sns-release-inputs\<앱>\`(저장소 밖). 파일 목록(sha1·경로)은 이 폴더의 `<앱>.manifest.tsv`.

## 1. 만드는 법(재현 가능)
1. `vercel api /v6/deployments/<운영 배포 ID>/files`의 `src/` 아래 파일마다 sha1을 받는다.
2. 각 파일을 운영과 **같은 바이트**로 복원: 작업 폴더 파일이 sha1과 같으면 그대로, 줄바꿈만 다르면(LF·CRLF) 운영 형태로 맞춤, 그 밖은 `/v7/deployments/<id>/files/<sha1>`로 내려받아 sha1 재확인(불일치면 중단).
3. 승인 경로만 지정 커밋의 git blob 원문으로 덮어쓴다.
4. 최종 목록을 운영 목록과 비교 — 바뀐/새/없어진 파일이 정확히 승인 경로인지(`outsideApproved=0`) 확인.
5. 검수: `node_modules` 연결 → 승인 경로 시험 파일을 잠깐 넣어 실행 → `tsc --noEmit --incremental false` → 시험 파일 제거·연결 해제 → 파일 목록을 다시 계산해 **변경 없음** 확인.

## 2. 앱별 고정 입력

| 앱 | 운영 배포(공식 주소 기준) | 원본 파일 | 복원(같음/줄바꿈/내려받기) | 승인 경로 | 바뀜/새/없어짐 | 범위 밖 | 목록 SHA256 |
|---|---|---|---|---|---|---|---|
| INSTA `auto-instagram-posting` | `dpl_4qEdgGT8NF2uxabmANgUhKUZQFoH` | 295 | 216/75/4 | `src/lib/posts/publish-core.ts`(`93e7b77d`), 새 `src/lib/posts/recordPosted.ts`(`367b3470`) — `d8be0a963` | 1/1/0 | 0 | `E73E46F69980541645BA382A8FF08AD450AE1F292FCCA183FF22B29F99BE1F91` |
| 웹툰 `ai-webtoon-studio` | `dpl_A5pSoQCW94D34jCqCP3ffpZPZHWJ` | 114 | 87/24/3 | `src/lib/instagram/posting.ts`(`523f71e1`), `src/app/api/instagram/publish/route.ts`(`da492a50`) — `d8be0a963` | 2/0/0 | 0 | `F930C0551C26FB96CA6D82E33F7C1167FFAFA7E8DB9C15BCA482DB0354C29677` |
| 4컷 `four-cut-comics` | `dpl_59hWVRQSL9AwpddWVZ1Vs3RnjHkZ` | 142 | 138/0/4 | `src/lib/instagram/posting.ts`(`523f71e1`), `src/app/api/instagram/publish/route.ts`(`38d97126`) — `d8be0a963` | 2/0/0 | 0 (가이드 `8e645862e`는 운영본 그대로) | `A17008E34419918BDBCE32147EF37937F1ABBD6EB0B311C7EBD815FF277D1F39` |
| 인플루언서 `ai-influencer-studio` | `dpl_AZqBtUzyANrgTuiwW8ufafcgnMJv` | 463 | 90/361/12 | 포스팅 `posting.ts`(`523f71e1`)·`instagram/publish/route.ts`(`bc8f3e61`) — `d8be0a963`; R1 `api/library/route.ts`(`9283a8b5`)·`lib/library/versioned.ts`(`4db43af5`) — `f84b6555f` | 4/0/0 | 0 (R2·4-2 없음: `reclaim.ts`·`LibraryView.tsx` 운영본, `api/library/reclaim/route.ts` 없음) | `04DB16C87F04CAAAD210AA4182FF9EDFA38FB51060A8EEE5966047CC10739885` |

## 3. 검수

| 앱 | 승인 경로 시험(잠깐 넣어 실행) | 결과 | tsc | 검수 뒤 목록 |
|---|---|---|---|---|
| INSTA | `tests/recordPosted.test.mjs` | 6/6 | 0 | 그대로 |
| 웹툰 | `tests/recordPostedInsta.test.mjs`·`recordPostedInstaRoute.test.mjs` | 8/8 | 0 | 그대로 |
| 4컷 | 같은 2개 | 8/8 | 0 | 그대로 |
| 인플루언서 | 같은 2개 + R1 `tests/libraryReadMode.test.mjs`·`libraryVersioned.test.mjs` | 72/72 | 0 | 그대로 |

## 4. 빌드 때 주의(GT1)
- 이 입력은 **저장소 작업 폴더가 아니라** `D:\PDS\_tmp\sns-release-inputs\<앱>\`에서 빌드해야 승인 경로만 나간다(작업 폴더 인플루언서에는 R2·4-2, 4컷에는 가이드 변경이 있음). 빌드 직전 `<앱>.manifest.tsv` SHA256을 위 표와 대조.
- 각 앱 `.vercel/project.json`이 업로드 원본에 없으면 `vercel deploy --prod --cwd <입력 폴더>` 때 프로젝트 연결이 필요(GT1 절차).
- 버전 올리기(`lib/version.ts`·`programs.version`)는 이 입력에 넣지 않았다 — 버전 커밋을 승인 경로로 추가할지 GT1 판정.
- 틱톡 변수 두 건(`AIF_TIKTOK_MODE=sandbox`, `AIF_TIKTOK_TEST_MEMBER_IDS=4a82ff77-97f7-474d-866e-8e9431858ed3`)·되돌리기는 SNS-PERSONA-V2-R2 RESULT §5-5, 백필 집계(대상 1건)·게이트 순서는 §5-3·§5-4.
