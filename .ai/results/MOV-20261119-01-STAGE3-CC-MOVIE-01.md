# MOV-20261119-01 3단계 — 원스톱 v1.60 붙이기 링크 켜기·거부 검수 (CC-MOVIE-01, 2026-11-22)

- 근거: CC-ECOM-01 Ready msg_70a7cebffe37(운영 DB `shop_product_videos` RLS·정책 2개, `shop-detail-page-ouugrcorl` Ready). 주인님 4단계 「진행해」 승인.
- 코드 `ce035b8c4`: `PRODUCT_INBOX_ENABLED=true`, 시험 기본값(켜짐·enabled=false면 숨김), v1.60. 시험 126·tsc 통과.
- 배포 `shorts-onestop-studio-6ih5u1eyq` Ready(빌드 1회, 팀 빌드 0건 확인 뒤), DB v1.60, `icn1`, robots.txt·ai.txt 200. 대기 3건 함께. 문서 `PENDING_DEPLOYS`·`HANDOFF`·비교표 커밋.

## 시험 계정(buylifemall@naver.com) ego lite 검수 — 받는 화면 GET
| 경우 | 결과 |
|---|---|
| 남의 링크(관리자 프로젝트 c87102ac·KFxAhTxQ9sI) | 「영상을 찾을 수 없습니다.」 붙이기 버튼 없음 — PASS |
| 본인 프로젝트·상세페이지 출처 아님·예약 없는 비공개(c65b750c·TH6NxZzJIcA) | 「상세페이지에서 만든 쇼츠가 아닙니다.」 버튼 없음 — PASS(출처 검사가 먼저 걸림, 비공개 단독 거부는 시험 `productInbox`·이커머스 시험 범위) |
| 주소 형식 틀림 / 값 없음 | 「주소가 올바르지 않습니다.」 — PASS |
| GET만 4회 뒤 `shop_product_videos` 행 | 0 — PASS |

## NOT_RUN
- 정상 붙이기·중복: 시험 계정에 「상세페이지 상품 쇼츠 + 유튜브 업로드」 프로젝트가 0건(13개 중 업로드 1건은 출처 없음·비공개). 만들려면 회원 키 AI 대본·음성 생성(소액) + **시험 채널에 실제 유튜브 업로드(외부 공개 동작)**가 필요 → 주인님 결정 대기.
- 비용: 빌드 1회(승인 범위). AI 호출·업로드 0. push 0.

## 2026-11-23 정상·중복 왕복 — 실행 전 중단(BLOCKED, 주인님 생성·일부 공개 업로드 1회 승인 뒤)

| 항목 | 확인 | 상태 |
|---|---|---|
| ego lite 로그인 | 관리자 계정으로 로그인됨(시험 계정 아님) | 주인님 로그인 전환 필요 |
| 업로드 채널 | 시험 계정의 유튜브 연결은 1개(`UCLDCAqEKX838fp7yjH2Bd6w`, BUYLIFE ACADEMY)이고 관리자 계정 기본 채널과 같은 채널. 시험 전용 채널로 지정된 기록은 찾지 못함 | 이 채널에 올려도 되는지 결정 필요 |
| 토큰 | 시험 계정 행은 `needs_reconnect=false`, 마지막 갱신 2026-11-20. 갱신 토큰이 지금 유효한지는 NOT_RUN | 로그인 뒤 상태 API로 확인, 만료면 재연결 |
| 검수 분담 | CC-ECOM-01 msg_0f52dc9cbab4: 첫 저장·중복은 맥미니 CX-QA-01로 남겨 달라는 조정안 | 주인님 결정 전까지 저장 보류 |
| 모의 실행 | 시험 상품 `82deeddc-58c8-4b14-9d59-66728bb876af` 실제 값 + 실제 순수 함수로 「내 대본 + 상품 정보 넣기」는 링크 표시·수신 검사 통과, 정보 넣기를 빼면 둘 다 거부 | PASS(모의, 화면 아님) |
| 실제 생성·업로드·붙이기 | 실행 0 | NOT_RUN |

재개 순서: 로그인 계정·채널 확인 → 위 상품 「쇼츠로 만들기」 → 「내 대본으로 만들기」 장면 만들기 → 「AI로 만들기」 탭의 「🛍 지금 대본에 상품 사진·정보 넣기」(AI 호출 0) → 저장 → MP4(음성·음악·사진 없음, AI 표기 켬) → 제목 `[시험]` 시작·일부 공개·예약 끔 → 업로드 1회(실패·불확실하면 재실행 안 함) → 분담 결정대로 붙이기 또는 인계.

## 2026-11-23 01:36 KST 실제 생성·업로드 — 완료, 첫 붙이기는 CX-QA-01로 인계(ready_review)

주인님 「로그인했어 추천대로 진행해」: BUYLIFE ACADEMY에 [시험] 일부 공개 1편, 첫 붙이기·중복은 맥미니.

| 인계 값 | 값 |
|---|---|
| item | `c00482e3-c1c0-4e8b-a480-796aacf3b442` |
| videoId | `UJDJnEsKTdM` |
| productId | `82deeddc-58c8-4b14-9d59-66728bb876af`(시험용 스테인리스 텀블러 500ml) |
| 공개 범위 | unlisted, publishAt 없음 |
| 붙이기 링크 | https://shop-detail-page.buylife.xyz/products/video-inbox?item=c00482e3-c1c0-4e8b-a480-796aacf3b442&video=UJDJnEsKTdM |
| 영상 | https://youtube.com/shorts/UJDJnEsKTdM |

| 검수(운영, ego, 시험 계정) | 판정 |
|---|---|
| 상세페이지 v1.48 「쇼츠로 만들기」 → 원스톱 v1.60: 상품명·장점 3·상품 번호·출처 채움 | PASS |
| 넘긴 할인가 | FAIL(알려진 결함, 5bdd55254 미배포) |
| 내 대본 + 상품 정보 넣기 → 저장, DB product.id·from 일치 | PASS(운영은 e11bd8d19 미배포라 우회 경로) |
| MP4 16.4초 1080×1920, 5장면 눈 확인, AI 표기 | PASS |
| 유튜브 업로드 1회, 업로드 기록·붙이기 링크 표시(target _blank, noopener noreferrer) | PASS |
| 유튜브 실제 값: 채널 UCLDCAqEKX838fp7yjH2Bd6w, isUnlisted true, 16초 | PASS |
| 링크 클릭 → 새 탭 확인 카드(상품명·제목·일부 공개·영상 번호·안내문) | PASS |
| 확인 카드 열람 뒤 shop_product_videos 0행 | PASS |
| 원스톱 /render crossOriginIsolated true | PASS(무료 음성 실제 생성은 NOT_RUN) |
| 첫 붙이기·중복·상품 화면 목록 | NOT_RUN — CX-QA-01(저장 버튼 누르지 않음) |

비용: AI 0, 빌드 0, push 0, 유튜브 업로드 1회(무료 할당량 약 1,600단위). 검수 뒤 영상 삭제 여부는 주인님 결정.

## 2026-11-23 맥미니 결과 대조 · 계약 A6 5절 판정(CC-MOVIE-01, ready_review)

맥미니 `961478fa7` 나-1~5 PASS를 운영 DB 읽기로 대조: 1행(`1701eaa6-7f89-46cd-b798-7587e04a3a1b`), 회원·상품·영상·제목·unlisted·source_item_id·uploaded_at이 원스톱 기록과 일치. `created_at` 01:40:41 KST = 첫 누름(01:40:37 보고) 직후이고, 01:41:32 중복 누름 뒤에도 1행·첫 시각 그대로.

| A6 5절 묶음 | 판정 | 근거 |
|---|---|---|
| 순수 함수·만료·변경 | PASS(자동 시험) | `productVideo`·`productVideoInbox` 11/11 재실행. 운영에서 값을 바꿔 보는 시험은 안 함 |
| 권한(격리 DB) | 기존 결과 유지 | `a451b7b42` 6건. 이번에 재실행하지 않음 |
| 중복 | PASS(운영, 순차 2회) | 맥미니 화면 + DB 1행. 동시 2회는 자동 시험 범위 |
| 노출 | PASS(코드 대조) | 표를 읽는 제품 코드는 상세페이지 productVideo 계열뿐, 내보내기 경로 참조 0. 내보낸 파일 실물은 NOT_RUN |
| 실화면 링크 → 카드 → 붙이기 → 목록 → 다시 | PASS | 맥미니 나-1~5, 390px 포함 |
| COOP·COEP 보존 | PASS(운영 헤더) | `/`·`/design`·`/topic` same-origin·credentialless, `/fms-bgm` 없음, `/render` crossOriginIsolated true |
| 로그아웃 링크 → 로그인 뒤 같은 카드 | NOT_RUN | 주인님 로그인 필요 |
| 권한 없는 계정 → 안내·저장 0 | NOT_RUN | 권한 없는 시험 계정 없음(새 계정은 만들지 않음) |
| 무료 음성 여러 줄 실제 생성·무료음악 창 연결 | NOT_RUN | 실동작 미실행 |

결론: 정상·중복 왕복은 PASS. 위 NOT_RUN과 미배포 수정 2건(`e11bd8d19`·`5bdd55254`)은 남음. 최종 판정은 Master. 시험 영상을 지우면 붙은 행(DELETE 정책 없음)의 링크만 깨지므로 일부 공개로 유지를 추천.

- 2026-11-23 주인님 결정: 시험 영상 UJDJnEsKTdM(일부 공개)과 붙인 기록 1행은 **유지**. 다른 세션도 지우지 않는다(요청함 acb8f5e6 닫음).
