WORK.md) — 동시 작업 | `esm-register/` (새 프로그램) | [역할: ecommerce-image] Claude Code(윈도우, ego) · 세션 `claude-win-sdp` | 2026-11-15 | G마켓·옥션 등록기 트랙 1(크롬 확장) 단계 1 웹 뼈대 v1.01 → 단계 2 확장. 플랜 `docs/PLAN_20261115_ESM_EXTENSION.md` |
방지




> [역할: blog] **후속: 반복 설정 저장·후보 동의 초기화 로컬 완료 / 실제 실행 미완료** (2026-10-28T14:28:35.542Z) — 8번 반복 주기·KST시간대 저장/재조회·예상시각(실제실행아님), 동시수정revision검사·RLS/API입력검증 구현. 5번 후보주소/제목/본문수정시이전권한/AI동의/선택초기화. 단위180·격리DB10(137SQL,네트워크none)·타입/로컬빌드통과. 운영SQL은누적3개미적용·웹/ZIP묶음미배포, 실제예약/반복실행기와6/7번실행기는미완료. 기존Edge21169596 새탭만사용하여최신확장재로드/본인이웃우선배치실확인, /neighbors로그인정상·0명반영/기존43명expired확인. 팝업버튼native대상상실로실제새읽기683b74de만직접요청; 활성요청91fa9442는해결. 새수신/최종저장미완료·AI/검색/원격빌드0·전체읽기/소통OFF유지.


> [역할: blog] **독립 작업 진행: 8번 중단관리·9번 문장정리·1/4번 안내 개선 — 로컬완료/미배포** (2026-10-28T13:12:36.994Z)
> 사용자 “할수있는것은하고안되는것만요청/9번까지계속” 후속: 1번실읽기대기와분리해 ①8번작업조회·취소API/설정UI/가이드, draft·ready·claimed중단/claimed예약반환·armed는uncertain+회원OFF·성공/불확실중복방지유지·늦은성공보고수용 ②9번소통문장30일정리(신규bnc_work_cleanup,회원설정→작업잠금/바쁜회원건너뜀·100회원×500작업상한,문장/승인/관찰/허가만정리·claimed반환·armed불확실/예약유지·최초기한/타회원미만료유지) ③1번웹확인기한표시/열린상태만료시반영차단·확장본인이웃관리시동의/읽기상단배치 ④4번AI거절/형식/저장실패안내구분(본문/키비노출·동일불확정요청재호출차단) 구현. 단위174/174,격리PostgreSQL17.11 DB8/8(잠긴회원건너뜀·다른회원정리·다음회정리 실제동시성포함)(2가상회원,네트워크none·호스트포트0)·타입/로컬Next빌드통과. 신규migration20261028123000/20261028124500은미적용: 다음승인묶음때두RPC/index먼저적용후웹배포해야함. 운영메타읽기확인:소통작업0·신규이웃run0·기존43명expired·새RPC없음·전체읽기/소통OFF. 버전v1.02유지/웹·ZIP미배포/푸시없음·이번실AI/검색/원격빌드0. 확장3파일기존설치소스·보조폴더동기화, 최종다시로드는Edge활성거절로미완료(이전cd292d2b1다시로드와구분). 요청91fa9442:현재Edge창한번클릭맨앞으로. 실제43명최종저장·다중/빈목록·실AI성공·후보전체흐름·실신청수락/공감댓글답방답글·예약반복·운영Cron/배포는미완료.








2026-10-16 주인님 지시. **같은 프로젝트·같은 서브프로그램(폴더)을 두 CLI가 동시에 작업하지 않는다.** 윈도우 PC·맥미니의 Claude Code·Codex·Antigravity CLI(`agy`) 모두 적용한다. 규칙 원문: 루트 `CLAUDE.md`·`AGENTS.md` 최상단.

## 사용법

1. **시작 전 확인** (셋 다 비어 있어야 시작):
   - 아래 표에 내가 맡을 폴더가 있는가
   - `git status --porcelain -- <폴더>` — 다른 CLI의 미커밋 변경이 있는가
   - `docs/HANDOFF.md` 맨 위 — 그 폴더를 "진행 중"으로 남긴 항목이 있는가
   - 하나라도 해당하면 **시작하지 않고 주인님께 알린다**("○○가 `<폴더>` 작업 중").
2. **시작할 때**: 표에 내 줄을 추가한다(이 파일은 두 PC가 같은 폴더로 보므로 저장만 하면 바로 보인다. 시작 시점에 커밋할 필요는 없다).
   - **「에이전트(장비)」 칸 맨 앞에 역할 ID를 넣는다(2026-10-24)** — ``[역할: blog] Claude Code(윈도우, 크롬) · 세션 `…` ``. 역할 ID는 `docs/roles/` 역할 파일 이름(전담이 없으면 `[역할: 미지정]`). 상세: [`docs/roles/README.md`](roles/README.md) 「역할 이름으로 기록하기」.
   - **「에이전트(장비)」 칸에 세션 이름을 꼭 넣는다(2026-10-23)** — `` Claude Code(윈도우, 크롬) · 세션 `claude-win-20261023-작업` `` 형식(이름은 멀티세션 규칙 §2 `<CLI>-<장비>-<날짜>-<작업>`, 커밋 도우미 `--as`와 같은 이름). 다른 세션이 「이 폴더 쓰는 세션」을 정확히 찾아 메시지를 보낼 수 있다. 빠진 줄은 세션 시작 점검(`node scripts/index-watch.mjs session-check`)에 ⚠로 나온다.
   - **줄을 올리면 주소도 등록(Claude Code, 2026-10-23)** — `node scripts/index-watch.mjs register <세션명>` 한 번. 아직 커밋 전이어도 다른 세션이 `node scripts/index-watch.mjs who <세션명>`으로 메시지 주소를 보고 바로 문의할 수 있다(주소는 같은 장비에서만 통함, Codex·agy는 주소가 없어 이름만 남음).
   - **폴더의 일부 파일만 맡으면 범위를 적는다(선택, 2026-10-23)** — 폴더 칸 끝에 `(범위: package.json·package-lock.json·src/lib/version.ts)`처럼 **폴더 안 경로를 `·`로 이어** 적는다(여러 폴더면 모든 폴더에 같은 경로로 적용, 폴더 경로도 됨 예 `src/app`). 세션 점검의 「다른 세션이 이 폴더를 고침」 경고가 그 경로를 고친 커밋만 본다. 「잠금 파일만」 같은 말로 적으면 스크립트가 알아보지 못해 폴더 전체로 본다.
3. **끝날 때**: 작업 내용·인수인계 문서(폴더 `AGENTS.md`/`README.md` + `docs/HANDOFF.md` 맨 위 항목)를 남기고, 표에서 **내 줄을 지운 뒤** 작업 커밋에 이 파일도 함께 넣는다.
4. **오래된 줄**: 시작한 지 24시간이 넘었고 그 폴더에 미커밋 변경도 없으면, 지우지 말고 주인님께 확인한다.
5. 루트 공용 문서(`CLAUDE.md`·`AGENTS.md`·`GEMINI.md`·`docs/HANDOFF.md`·`docs/ERROR_LESSONS.md`·이 파일)는 여러 CLI가 함께 쓴다 — 표에 올리지 않고, 내 항목만 추가한다(남의 내용 삭제·덮어쓰기 금지).

## 작업 중

> **[역할: blog] 점유 해제 · Codex(Blog) CC-BLOG-01 · 2026-11-27** — `docs/HANDOFF_20261126_BLOG_TO_CODEX_BLOG.md` 역인수인계 문서 `1f4eb75e1`. 제품 편집 범위 없음.




| 폴더 | 에이전트(장비) | 시작 | 작업 |
|---|---|---|---|
| `stock-market-dashboard/` · `docs/analysis-stock-20261128/` | [역할: stock] Claude Code(Sub PC) · 세션 `claude-substock-20261128` `CC-STOCK-01` | 2026-11-28 | 합성 단계 완료: S3 트리맵·S1 조건 레이더·S4 초안·D6 합성 동작 규칙·초안 파일 저장 v0.4.0(`70e4c0bbd`) 모두 맥미니 통과. 지금 점유: 없음(공시 공개 전 확인은 읽기만, 결과는 계획 문서에). 실제 데이터 연결은 Master 조율 3가지 뒤. 받는 쪽 카드뉴스 가져오기는 SNS 담당 경로. |
| `shorts-onestop-studio/src/components/views/TopicView.tsx`(넘겨받은 상품 요약 줄 → 카드) · `shorts-onestop-studio/src/app/globals.css`(카드 국소 클래스) · 새 `shorts-onestop-studio/src/lib/productHandoffCard.ts`·`tests/productHandoffCard.test.ts` · `shorts-onestop-studio/package.json`(test 목록 한 줄) | [역할: video] Claude-video `CC-MOVIE-01` · GT1 `term_04e0c718` | 2026-11-28 | MOV-ONESTOP-PRODUCT-HANDOFF-CARD-IMPLEMENT(Master `msg_c18279e6fe4c`, 시안 `.ai/results/MOV-ONESTOP-PRODUCT-HANDOFF-CARD-DESIGN-AG-UI-01.md`). 제품 변경·시험·tsc만, 빌드·배포·운영·유료 0 |
| `ai-work-workspace/src/litpage/server/db.ts`(lockRecords 공유 잠금 변형만) · `ai-work-workspace/src/litpage/server/api/modules/requests.ts`(resolvePage·resolveGuestInvite만) · 새 시험 `ai-work-workspace/tests/integration/ancestorDecisionLock.test.ts` | [역할: workspace] Claude-macworkspace(맥미니) | 2026-11-28 | WS-ANCESTOR-LOCK-IMPLEMENT(Master `msg_2c43b85210c4`) 구현 중 — 승인 두 경로 조상 FOR SHARE. detachMemberTx.test.ts 건드리지 않음. 빌드·배포·운영 0 |
| `music`(범위: `lib/ai/suno.ts`·`lib/remixSync.ts`·`app/api/webhooks/suno/route.ts`·`lib/actions/remix.ts` 리믹스 동기화 부분·`components/remix/RemixCard.tsx` 문구·`supabase/migrations/20261120_remix_variant_lyrics.sql`·`tests/` 국소) + `lyric-video-studio`(범위: `src/lib/suno.ts`·`src/lib/remixLyrics.ts`(사본)·`src/app/api/suno/*`·`src/components/studio/SunoImportCard.tsx` 안내 1곳·`tests/`) + 공용 사본 `ai-music-studio/lib/ai/suno.ts`·`shots/src/lib/ai/suno.ts`(--sync만) — 리믹스 가사 1차 로컬 구현, DB 적용·빌드는 보고 뒤 / + 고지 307: `playlist-channel-studio`·`music-video-studio`의 `src/proxy.ts` matcher·`tests/` 국소(배포·push 없음) | [역할: music] Claude Code(윈도우) `claude-win-20261024-music` | 2026-11-20 | 주인님 「진행해」 승인 |
| `crm-google-form` v1.18 실검수 | Claude Code(윈도우) `[역할: mall-builder]` CC-B2B-BACK-01 claude-sub-20261119-b2bbackend (Sub) | 2026-11-18 | 운영 배포 완료. 사용자 본인 시험 접수 신호 뒤 지정 1건 운영 읽기 확인 대기. 신규 DB 쓰기·배포 범위 없음. |
| `mall-builder` 메이커 M1(범위: `src/app/s/[store]/admin/products/page.tsx`·새 `banana-send.tsx`·새 `src/lib/mallPhotoJob.ts`+`tests/mallPhotoJob.test.mjs`·공용 사본 `src/lib/productPhotoHandoff.ts`(sync 생성)·`scripts/check-shared-modules.mjs`·`docs/SHARED_MODULES.md` 사본 칸) | Claude Code(윈도우) `[역할: mall-builder]` CC-B2B-BACK-01 claude-sub-20261119-b2bbackend (Sub) | 2026-11-19 | d81238310 Mac 12/12, 로컬 수락·미배포. 단독 배포 및 새 편집 점유 없음. |
| 루트 `supabase/migrations/0077_storage_measure_mall_owner.sql`(최상위 `begin;`·`commit;` 두 줄 삭제만) · `mall-builder/docs/REVIEW_20261120_0077_MIGRATION.md` | Claude Code(윈도우) `[역할: mall-builder]` CC-B2B-BACK-01 claude-sub-20261119-b2bbackend (Sub) | 2026-11-20 | Master msg_24982e86d67d(사용자 선택 c 승인) — 기준 592b7484a, 두 줄 외 변경 0. SQL 적용·배포 0 |
| `mall-builder` 메이커 M2 데이터 계층(범위: 새 `supabase/migrations/0106_photo_proposals.sql`·새 `scripts/scenario-0106-photo-proposals.sql`·새 `scripts/check-0106-local.mjs`·`docs/PLAN_20261119_MAKER_M2_PROPOSALS.md`) | Claude Code(윈도우) `[역할: mall-builder]` CC-B2B-BACK-01 claude-sub-20261119-b2bbackend (Sub) | 2026-11-19 | Master msg_ad4382dd5bb2 승인 — 격리 Docker 구현·시험만(Lab·운영·빌드·배포 0) |
| `mall-builder` 메이커 M2 화면 연결(범위: 새 `src/lib/mallPhotoSave.ts`·`src/lib/mallPhotoJob.ts`·`src/app/s/[store]/admin/products/{page,banana-send}.tsx`·새 `admin/products/proposals/{page,preview}.tsx`·`src/app/s/[store]/supplier/products/page.tsx`·새 `tests/mallPhotoSave.test.mjs`·`tests/mallPhotoJob.test.mjs`) | Claude Code(윈도우) `[역할: mall-builder]` CC-B2B-BACK-01 claude-sub-20261119-b2bbackend (Sub) | 2026-11-19 | 7bf4efb2f 로컬 제품 수락·단언 검증 18/18. 실제 Storage·Lab 미검증, 미배포. 새 편집 점유 없음. |
| `mall-builder` 메이커 M3 1차 데이터 계층(범위: 새 `supabase/migrations/0107_photo_apply.sql`·새 `src/lib/applySignature.ts`·새 `tests/applySignature.test.mjs`·새 `scripts/scenario-0107-photo-apply.sql`·새 `scripts/check-0107-local.mjs`·`docs/PLAN_20261119_MAKER_M2_PROPOSALS.md`) | Claude Code(윈도우) `[역할: mall-builder]` CC-B2B-BACK-01 claude-sub-20261119-b2bbackend (Sub) | 2026-11-19 | Master msg_617ae29305b4 승인 — 격리 Docker·합성 열쇠만(sharp·라우트·Storage·Lab·운영·빌드 0) |
| `mall-builder` 메이커 M3 서버 적용 경로 로컬 후보(범위: 새 `src/lib/mallPhotoApply.ts`·새 `tests/mallPhotoApply.test.mjs`·새 `src/lib/mallPhotoApplyRoute.ts`·새 `src/lib/mallPhotoDecode.ts`·새 `tests/mallPhotoApplyRoute.test.mjs`·새 `src/lib/mallPhotoApplyOrigins.ts`·새 `tests/mallPhotoApplyOrigins.test.mjs`(B2B-M3-R1-TRUSTED-ORIGINS, Master msg_235604de02db)·새 `docs/HANDOFF_20261120_MAINPC_0076_0077_S70.md`·`docs/PLAN_20261119_MAKER_M2_PROPOSALS.md` — 활성 라우트(src/app)·sharp 설치·빌드·키·DB·Lab·실 Storage 0, Master msg_c33cf9f00099 라우트 연결 후보) | Claude Code(윈도우) `[역할: mall-builder]` CC-B2B-BACK-01 claude-sub-20261119-b2bbackend (Sub) | 2026-11-19 | Master msg_1984d921b251 승인 — 합성 파일·가짜 Storage/RPC·모의 디코더만(헤더만 검사해 게시하는 경로 금지) |
| **점유(격리 구현)** `insta_auto_poster/src/lib/cardnews/stockDraftImport.ts`(새) · `src/app/api/projects/route.ts` · `src/app/(dashboard)/cardnews/page.tsx` · `tests/cardnews/stockDraftImport.test.mjs`(새) · `tests/fixtures/stock-cardnews-2026-11-27-synthetic.json`(새) · `docs/roles/sns.md` | [역할: sns] Claude Code(윈도우) · 호칭 Claude-sns · `term_76f22608` · `CC-SNS-01` | 2026-11-28 | **주식 카드뉴스 초안 파일 가져오기**(Master `STOCK-S4-IMPORT-FILE` `msg_c74bba6e6c2d` 5경로 승인) — 엄격 검사·서버 재검사·원문 보존, 격리 사본 구현·모의 저장까지, 실제 게시·DB·빌드·배포 0. 오늘 배포 완료: AIF v1.44·Threads v1.38·INSTA v1.76·웹툰 v1.35. |
| `threads/` (범위: 독립 모드 스위치·`KIT/` 신규 — `src/lib/version.ts`는 남의 미커밋이라 안 건드림) → 다음 `insta_auto_poster/KIT`·`ai-auto-blog` | [역할: support] Claude Code(윈도우) · Claude(Support) `CC-SUPPORT-01` · 세션 `claude-win-20261112-policy` | 2026-11-16 | 수강생 배포 키트 3종 — 지금: Threads 키트(`auto-threads-posting`) 신규 작성. 운영 동작 변화 없음·배포 없음 |
| `mall-builder/` (옛 `labs/mall-builder/`) | Claude Code(윈도우) `[역할: mall-builder]` CC-B2B-BACK-01 claude-sub-20261119-b2bbackend (Sub) | 2026-11-10 | 백엔드 역할 이관 완료. 운영 DB 0100, 0101~0104 Lab 반영·운영 대기. QA037 로그인 후 기존 맥미니 읽기 검수. 이 역할 표기로 제품 경로를 점유하지 않음. |
| `mall-builder/` 프런트 디자인 빌더 | [역할: mall-design-builder] CC-B2B-FRONT-01 · `codex-sub-20261119-mall-design` (SubPC) | 2026-11-19 | FRONT-20261119-QUICKBAR-TABLET P3 폭 전환 `4fb95eaba`, 자체 시험 30/30·격리 Chrome 확인, Master 제출 `msg_f077e01c19e9`. Mac 독립 재검수 대기·미배포. 제품 파일 점유 없음. |
| `mall-builder` M3-S4 판매 승인제(범위: 새 `supabase/migrations/0115_reseller_sale_approval.sql`·새 `scripts/scenario-0115-reseller-sale-approval.sql`·새 `docs/PLAN_20261128_M3_S4_SALE_APPROVAL.md`, 화면은 경로 합의 뒤) + 0114 부분 취소 통합 완료 `ef8841072`(범위: `src/app/s/[store]/admin/orders/[id]/{page,partial-cancel-form}.tsx`·`src/lib/order-actions.ts`·새 `tests/partial-cancel-contract.test.mjs`·새 `supabase/migrations/0113_*`·`0114_*`·새 `scripts/scenario-0113-*`·`scenario-0114-*`) | Claude Code(맥미니) `[역할: mall-builder]` CC-B2B-BACK-MAC-01 CLaude-b2bbackend · `term_e7db280b` | 2026-11-28 | Codex-backend 인계 `B2B-BACKEND-MACMINI-20261128` 수락. 위 Sub 줄의 `orders/[id]` 2파일 미커밋분(PendingButton)은 조율본에 포함해 승계. 주인님 「진행해」로 저장소 커밋만(맥미니 수준), Lab/운영 DB·빌드·배포 0. |
| `instagram-comment-reply/` → `threads-comment-reply/` → `threads/` (2026-11-16 주인님 「그 줄 지워」로 쇼핑제휴 항목만 뺌 — v1.86 11-06 배포·v1.87 배포 완료, 세션 목록에 없음, 정리 `claude-win-sdp`) | [역할: 미지정] Claude Code(윈도우, ego) · 세션 `claude-win-20261106-ytreply` | 2026-11-06 | **연속 배포 중(4개, 주인님 「순서대로 진행해」)** — 미배포 대기 묶음(모델 교체 A/B·30일 열외·설정 바로가기)을 프로그램당 빌드 1회로 순서대로 배포. 지금: 쓰레드 쇼핑제휴 v1.86 |
