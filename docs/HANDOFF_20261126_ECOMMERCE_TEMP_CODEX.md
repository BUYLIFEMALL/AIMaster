# 인수인계 — 이커머스·이미지 담당 임시 인계 (Claude(eCommerce) → Codex(eCommerce))

- 작성: 2026-11-26, Claude Code(윈도우) 세션 `claude-win-sdp`, 역할 ID `ecommerce-image`(CC-ECOM-01)
- 사유: 주인님 지시 「Claude(eCommerce)가 크레딧이 다되어서 Codex(eCommerce) 임시로 업무를 인수 인계 받아 작업을 할꺼야」
- 인계 범위: 이 역할이 맡던 일 전부(무료 이미지 자동화가 지금 가장 활발). Claude가 돌아오면 이 문서 맨 아래 「되돌려 줄 때」대로 다시 넘긴다.
- 기준 커밋: `2621d8bb4`(작성 시점 HEAD)

---

## 0. 가장 먼저 읽을 것 (순서대로)

1. 루트 `AGENTS.md`(Codex 공통 지침) · `CLAUDE.md` 맨 위 규칙(0번 저작권 고지, 협업 핵심, `.env*` 금지, 대량 삭제 사고 재발 방지)
2. `AI_TEAM_RULES.md` — Master(CX-MASTER-01)가 작업을 배정·승인, 공식 완료는 Master
3. 역할 파일 `docs/roles/ecommerce-image.md` — 「지금 하는 일」 표·「다음 첫 단계」
4. 무료 이미지: `free-image-studio/AGENTS.md`, `free-image-studio/docs/IMPROVEMENTS.md`(맨 위 미배포 대기), `free-image-studio/docs/PLAN_20261125_ENGINE_MODEL_ROOT.md`(8~10절 주인님 결정)
5. 엔진 계약(음악 담당 소유, 읽기만): `free-music-studio/docs/PLAN_20261125_ENGINE_MODEL_ROOT.md` 10~13절(13-1 폴더 이름, 13-2 `shown` 경로 표시)

## 1. 작업 규칙 요약 (이 역할에서 실제로 지켜 온 방식)

| 항목 | 방법 |
|---|---|
| 시작 전 | `docs/ACTIVE_WORK.md`·`git status --porcelain -- <경로>`로 남의 미커밋 확인 → `.ai/FILE_OWNERSHIP.md`에 점유 줄 추가(아래 명령) |
| 점유 등록·해제 | `node scripts/safe-commit.mjs --begin .ai/FILE_OWNERSHIP.md --as <세션>` → 파일 끝에 「<작업ID> / <담당> 등록: 경로…」 한 줄 → `node scripts/safe-commit.mjs "chore(ownership): …" .ai/FILE_OWNERSHIP.md --as <세션>`. 끝나면 같은 방식으로 「해제」 한 줄 |
| 커밋 | 일반 파일 `node scripts/commit-paths.mjs "<메시지>" <경로>… --as <세션>`(시험 통과 뒤). 공용 문서(`docs/HANDOFF.md`·`docs/PENDING_DEPLOYS.md`·`docs/PROGRAM_CAPABILITY_MAP.md` 등)는 `safe-commit.mjs --begin` 후 `safe-commit.mjs`. `git add`/`git commit` 직접 사용 금지 |
| 커밋 뒤 확인 | `git ls-files \| wc -l`과 `git ls-tree -r HEAD --name-only \| wc -l`이 같은지(대량 삭제 사고 방지) |
| 푸시 | 하지 않음(Master 순번). 배포는 아래 절차 |
| 시험 | 무료 이미지: `cd free-image-studio && npm test`(현재 262/262) · `npx tsc --noEmit` · `npx eslint <파일>` · 필요 시 `npm run build` |
| Master 보고 | `orca orchestration send --to run:run_6e348395e1fe --from <내 터미널> --subject "…" --body-file <파일> --json` — 본문은 파일로(따옴표 사고 방지). 작업마다 착수·고정 SHA·시험 결과·점유 해제를 보고 |
| 음악 담당 직접 연락 | 터미널 `term_a82723b0-4354-402c-82e5-4b5d315badfd`(엔진 계약·0.8.9 협의). 사본은 Master |
| 비용 | 빌드·유료 호출은 주인님 승인 뒤(질문 창). 작업 끝에 비용 리포트 |
| 말투 | 주인님께는 쉬운 한국어 존댓말, 동그라미 숫자 금지 |
| 브라우저 | Codex는 Microsoft Edge 실제 창(포그라운드). (Claude가 쓰던 ego lite·크롬은 쓰지 않음) |

**주의(이 세션에서 실제로 난 사고)**: bash 한 줄에 한글·따옴표가 많은 `node -e`를 넣으면 「unexpected EOF」로 명령 전체가 실행되지 않음(커밋도 안 됨). 긴 수정·본문은 임시 폴더에 `.cjs`/`.md` 파일로 쓰고 실행할 것.

## 2. 무료 이미지 자동화 (`free-image-studio`) — 지금 상태

- 운영: **v1.10** (2026-11-26, `free-image-studio-4u4enfpmr`, DB `programs.version` v1.10) https://free-image-studio.buylife.xyz
- 최근 배포: v1.08(엔진 화면 무료음악 맞춤·0.8.9 폴더 화면·작업 대기열 `/queue`·썸네일/편집창 범위 보호) → v1.09(이 PC 자동 검사 최대 2회) → v1.10(폴더 드라이브 「?:」 회귀 수정·폴더 버튼 하나로·첫 상태 「확인하는 중」·0.8.9 폴더 안내·루트 확인 문구)
- 엔진: 회원 PC 엔진은 무료음악과 같은 프로그램(`free-music-studio/engine`, 이름 AIMaster-MyPC-Engine). 공개 최신 **0.8.8**. 0.8.9는 음악 담당이 만드는 중(미공개).

### 2-1. 미배포 대기 (다음 무료 이미지 배포 때 함께 — 엔진 0.8.9 공개 때가 자연스러움)

| 커밋 | 내용 |
|---|---|
| `83212de64` | 엔진 `shown`(사용자 이름만 가린 전체 경로) 표시 — 드라이브 글자 경로만·제어 글자 제거·260자, 미가림 `X:\Users\<이름>`·UNC는 버림 |
| `5163f5b66` | `shown` 맥 경로(`/…`)도 같은 검사로 받음 |
| `0f2d042ea` | 엔진이 `name`을 생략할 때 「드라이브 … (폴더 이름 숨김)」 |
| `4d2a63be5` | 옮기기 기록 상태(recovering) 문구 「폴더 옮기기 상태 확인 중」 |

엔진 0.8.8에서는 위 4건 모두 화면 변화 0(기능 표시 `model-root`·`image-output`이 있을 때만 새 칸).

### 2-2. 엔진 0.8.9 관련 — 결정·계약·진행

- 주인님 결정(2026-11-25~26, `free-image-studio/docs/PLAN_20261125_ENGINE_MODEL_ROOT.md` 8~10절):
  - 모델 루트 하나 아래 `Image_Model`·`Music_Model`·`Image_Output`·`Music_Output`(이름 확정), 엔진 프로그램은 C 기본 설치 그대로
  - 사용자마다 각 폴더를 원하는 위치로 따로 바꿀 수 있음, 따로 고른 폴더는 루트를 바꿔도 따라가지 않음
  - 기존 회원은 버튼으로만 옮기기(자동 이동·이름 바꾸기 없음)
  - 화면에는 전체 경로, 사용자 이름만 가림(`shown`)
- 엔진 쪽(음악 담당, 미배포·0.8.9 묶음): 계약 13-1 `fd604633b`, 13-2 `213303880`, `shown` 연결 `650c9978b`, root 칸 `25e79d157`·`5e835f53d`, root 계약 모양 보완 `43411378f`(modelsTogether·outputsUnderRoot·move 확실할 때만, 아니면 root 칸 생략)
- 이 역할의 통합 대조 결과(Master 수락 msg_ab08dbf1a76d): 43411378f 모양과 화면 해석 일치. recovering 문구만 바꿈(`4d2a63be5`).
- **다음 할 일**: 음악 담당이 0.8.9 후보를 고정하면 Master 배정에 따라 화면(root 카드·버튼·개인정보 표시) 통합 대조 → 0.8.9 공개와 맞춰 무료 이미지 미배포 4건 배포(빌드 1회, 주인님 승인) → Admin PC에서 `E:\Free_AI_Model` 실제 옮기기·저장 확인.
- **주인님께 이미 안내한 주의**: 지금 엔진 0.8.8의 「그림 모델 폴더 옮기기」는 고른 폴더 **안에 `ImageModels`를 새로 만들어** 옮김. v1.10 확인창에 「옮겨질 위치: … \ ImageModels」로 미리 보여 줌. 주인님이 고르신 `E:\Free_AI_Model\Image_Model`은 0.8.9 전까지 옮기지 않도록 안내함.

### 2-3. 기다리는 일 (다른 담당·장비)

| 일 | 기다리는 것 |
|---|---|
| 0.8.9 폴더 기능 실제 확인 | 음악 담당 0.8.9 후보 → Admin PC |
| 실기기: 문구 넣기·Esc·실제 모델 지우기, 대량 시험(세 크기·24장 두 묶음·재시작·취소) | Master Admin PC 배정(`msg_3e1a555c2d0e`) |
| 로그인 세션 갱신 실제 확인 | 운영 확인 기회 |

### 2-4. 배포 절차 (승인 받은 뒤만)

1. 점유 등록(`free-image-studio/src/lib/version.ts`, 문서들) → `version.ts` 버전 +0.01 → 시험 → `commit-paths.mjs`로 버전 커밋
2. Vercel 팀 `buylife` 대기열 확인(BUILDING·QUEUED·INITIALIZING 0) — 동시 빌드 금지
3. Master께 「배포 시작」 알림
4. `node scripts/deploy.mjs free-image-studio --go --from-head` → `node scripts/deploy.mjs free-image-studio --version-only --set-version`(DB 버전·비교표)
5. 운영 화면 확인(Edge) → `docs/PENDING_DEPLOYS.md` 줄 추가 + `docs/PROGRAM_CAPABILITY_MAP.md`는 `safe-commit.mjs "…" docs/PENDING_DEPLOYS.md docs/PROGRAM_CAPABILITY_MAP.md --as deploy-free-image-studio`(배포 도구가 떠 둔 기준 사본), `free-image-studio/docs/IMPROVEMENTS.md` 미배포 줄 → 완료로 이동
6. 점유 해제 → Master 결과 보고 → 주인님께 비용 리포트

## 3. 다른 담당 프로그램 — 미배포 대기·기다림 (운영 버전)

| 프로그램 | 운영 | 대기 |
|---|---|---|
| 바나나 캔버스 `banana-canvas` | v1.51 | 결과 카드 「🧽 무료 지우기로」 `5019f9b6b`(다음 배포 때) · v1.49 메이커 대표사진 합성 운영 검수만 남음 |
| 상세페이지 `shop-detail-page` | v1.50 | 쇼츠 주소 이모지 잘림 수정 — HEAD에 미검수 상품 영상 코드 있어 **배포 방식 Master 결정** |
| 셀러 라벨 `seller-label-docs` | v1.05(`5db71776a`, 배포 `seller-label-docs-nulyi6r3u`, 2026-11-20) | **예상 v1.06 묶음 — 미배포, 주인님 빌드 1회 승인 필요**: 미리보기 확대·축소 `7b37c4ecb`·A2 `3134f4bf0` · 끌어서 순서 바꾸기 `f3afc2f92`·A2 `d385c07fd` · 0번 고지 `/robots.txt`·`/ai.txt` 로그인 통과 `f8b31fde9` · 사용법 팁 문구 `02ae55ac6`(디자인 담당). 2026-11-27 Claude-ebiz 읽기 확인(Master `0447359f3`): 여섯 건 모두 v1.05 뒤, 대상 파일 그 뒤 변경 0, 폴더 미커밋 0. **끌기 합성 브라우저 검수(2026-11-27 Claude-ebiz, 보고 `msg_f30553f95f27`, Master 접수 `3670f6fee`)**: 고정 tree `18d42d0809670e915fac15db34239e4a72939036` 제품 컴포넌트를 127.0.0.1 전용으로 띄워 ego `dragAndDrop`으로 시험, 통과 6 — 이름 목록 c,a,b → ZIP 01=c·02=a·03=b, 사진→PDF c,a,b → PDF 같은 순서, 페이지 정리 3쪽 맨 앞 → PDF 500x500·300x400·400x300, 세 목록 밖 놓기·같은 칸 놓기는 그대로. 결과 SHA-256 ZIP `459a9b725cf093ffc9fb19f96570140aec65133c63fe71f56468a2366d85b363`·사진 PDF `14276af92b1bd1efd45bd7224e62531932d53fb48d400328f615667ce08d8edb`·페이지 PDF `046e52c7f00f482c101d94fa11384f8b0b6cbc9fd8fa05fb09404ed94906fe05`(스크래치 `C:/Users/ADMINI~1/AppData/Local/Temp/claude/79d92c8f8cffe9a2/661e2b4d-9c1f-4c60-b5d3-83bb80acb29f/scratchpad/label-drag-qa-20261127/REPORT.md`). **아직 확인 못 한 것**: Esc 끌기 취소, 화면 캡처(ego 시간 초과), 로그인한 실제 앱 화면·운영 주소, 아이폰 HEIC 실물 1장. 라벨 여백 보정은 보류(주인님 재지시 때) |
| 주문 리포트 `shop-order-report` | v1.07 | 기간 빠른 선택·날짜 경계 · 마켓별 열 이름 보정은 주인님 실제 주문 파일 대기 |
| 쿠팡 `coupang-ops` | v1.20 | Next 16.4.6 보안 패치(로컬 빌드 Master 순번) · 실제 주문 쓰기 시험은 주문이 들어온 뒤 · 임시저장 상품 16433545652 중지 유지(삭제 금지) |
| 11번가 `elevenst-register` | v1.09 | `/robots.txt`·`/ai.txt` 로그인 리디렉트 수정(다음 배포 때) |
| ESM `esm-register` · 스마트스토어 `smartstore-register` | v1.03 · v1.29 | Next 16.4.6 보안 패치 |
| 감성 글귀 `emotion-writer` | — | 모델 선택지 최신화(급하지 않음) · 실제 「글자 없는 그림」 품질 확인 |
| 메인 사이트 「API 설정」 Cloudflare 2키 카드 | — | 소스 완료(Mac PASS), Master 푸시·배포 순서 대기 |

각 프로그램 상세: 그 폴더 `docs/IMPROVEMENTS.md`·`AGENTS.md`, 일괄 확인 `node scripts/pending-check.mjs <폴더>`.

## 4. 주인님께 여쭐 것 (남아 있는 것)

- `free-image-studio`: 통과 판정 평가 23번 시드 4004 한 장 고르고 다시 저장(판정 영향 없음, 기록 마감용) — 역할 파일 「주인님께 여쭐 것」

## 5. 되돌려 줄 때 (Codex → Claude)

- 이 문서 아래 「인계 중 한 일」 표에 한 줄씩(날짜·작업·커밋·배포·남은 일) 남기고, 역할 파일 `docs/roles/ecommerce-image.md` 「지금 하는 일」·「다음 첫 단계」를 갱신해 주세요.
- 점유(`.ai/FILE_OWNERSHIP.md`)는 모두 해제한 상태로 넘겨 주세요.

### 인계 중 한 일 (Codex(eCommerce) 기록)

| 날짜 | 작업 | 커밋·배포 | 남은 일 |
|---|---|---|---|
| 2026-11-26 | Codex(eCommerce) 임시 인수. 관리자 요청 대기 0건, 웹 기준 `4d2a63be5`와 미배포 4건 확인, 무료 이미지 단위 시험 262/262 및 저작권 고지 점검 통과. Master에 착수·다음 배정 요청 `msg_ba566b0bd44d`. | 문서 기록만, 빌드·배포·유료 호출 0건 | 음악 담당의 0.8.9 공개용 후보가 확정되면 Master 배정에 따라 웹과 대조. 빌드 1회 승인 뒤 배포하고 Admin PC에서 폴더 이동·결과 저장 확인. |
| 2026-11-26 | 엔진 연동 검수 준비 수락 `msg_476f79e550c3`. 운영 v1.10 `50aca63b1`, 화면 후보 `4d2a63be5`(프로그램 트리 `78aad3e1`), 바나나 v1.51 수신 `8e571c5bd`를 대조. 집중 시험 무료 이미지 43/43·바나나 1/1. | 문서 기록만, 실생성·설치·배포·운영 저장 0건 | Master가 고정 0.8.9 설치판과 허용 주소·시험 계정·범위를 지정하면 Admin PC Edge에서 0.8.8 호환 → 0.8.9 폴더·저장 및 대량 시험 순으로 진행. 바나나 실제 저장 한 장은 별도 승인 및 같은 회원의 두 앱 권한 필요. |
| 2026-11-26 | 연결 진단(`msg_3582e91660bd`). 사용자 캡처는 무료 이미지 v1.10·엔진 0.8.8 「준비됨」, 브라우저 「연결 코드 입력 필요」. 하단 「그림 모델」의 연결 오류와 촬영 PC 미확인. 메인 PC 0.8.9-test.1은 상태 조회 200·연결 사전 요청 204. 별도 모의 시험 웹 35/35·엔진 27/27. 공개 설치 목록은 0.8.8(`6206fc24a`), 정규 0.8.9 설치판 증거 대기. | 문서 기록만. 사용자 기기 조작·설치·빌드·배포·실저장 0건 | 같은 PC의 버튼 직후 오류 문구가 확인되면 원인 판정. 고정 0.8.9 설치판과 별도 승인 뒤 폴더·대량 시험, 바나나 실저장은 별도 승인. 상세페이지 직접 업로드 용량 검수는 기존 `f3576d6a0` 배정 유지. |
| 2026-11-27 | 주인님 지시로 순서대로 재개. 메인 Edge에서 해당 화면 미확인, Admin 화면 읽기 권한 없음, 연결 오류 문구 요청. 관리자 요청함 대기 0건 및 Master 플랜 확인. 다음 배포 후보 고지 6/6·대표 커밋 10/10, 바나나·라벨·주문·상품소싱·11번가 집중 시험 57/57. | 문서 기록만. 기기 조작·운영 쓰기·설치·빌드·배포·유료 호출 0건 | 연결 오류 문구 대기. 병행할 다음 작업으로 연결 칸에 오류 표시하는 국소 보완을 Master에 요청(`msg_809aad8c4dd3`). |
| 2026-11-27 | 상세페이지 v1.50 `d65acdff7` 검수 준비를 Master에 전달(`msg_9b20421f831c`). 운영 로그아웃 조건에서 합성 영상 주소로 GET → 307, 포장된 원래 경로·쿼리 두 값 정확히 보존, 로그인 페이지 200. 영상 수신 관련 단위 시험 6/6, 공개 고지 두 경로 200. | 제품 변경·로그인 제출·붙이기/HTML POST·빌드·배포 0건 | 새 Edge InPrivate 창에서 지정 일반 시험 회원이 직접 로그인한 뒤 동일 주소·누락 안내·붙이기 버튼 없음 확인. HTML 내보내기는 이후 지정 합성 상품·회원 본인 Gemini 키·실행 승인 확인. 무료 이미지 연결 안내 초안은 별도 담당 범위 확인까지 저장소 밖 패치로 보관. |
| 2026-11-27 | 주인님 지시로 Codex-ebiz(`term_c5678ec1-5b91-41e0-bde2-5e24f6f3f7f6`)에 인계. 고정 `d65acdff7`에서 로그인 복귀 2건과 HTML 내보내기 8건을 합성 입력으로 시험해 10/10 통과. HTML 401·403·키/이미지 없음 400·상품 없음 404·정상 200·불완전 응답 502·오류 500을 확인. | 제품 변경·실제 로그인·HTML POST·Gemini 호출·DB 쓰기·배포 0건 | 지정 일반 회원 로그인 뒤 실제 주소 복귀 → 별도 승인 범위에서 HTML 내보내기 → 기존 용량 독립 검수 결과 회수 순. 0.8.9는 정식 설치 후보와 무료 이미지 담당 범위 확정 대기. |
| 2026-11-27 | Codex-ebiz 인수 수락 `msg_7bac14d17cb2` 확인. Codex-master에게 수락 공유 `msg_a15d27299d93`, 상품소싱기 매뉴얼 변경 추가 전달 `msg_e37ee4a63150`. 역할 문서의 현재 담당과 다음 작업을 갱신. | 문서 갱신만 | 0.8.9 설치 후보 확정 뒤 Admin PC 실제 렌더링·실기기 검수 연락은 Codex-test `--on Admin term_5f551a09-8a06-491b-9a11-4c17c468bf04`. 팀 등록부의 공식 연락처는 Codex-master 정리 대기. |
| 2026-11-27 | Codex-ebiz 자율 진행. 요청함 0건 확인 후 총괄 플랜 AGY-Q-07의 이미지 고지와 매뉴얼 후속을 처리했다. `b181c096e`는 이미지 변환 스튜디오·이미지 스타일 분석기의 `/robots.txt`·`/ai.txt`만 로그인 검사 없이 통과시킨다. 경로 시험 30/30, 기존 시험 89/89, 타입 검사 및 0번 고지 확인 통과. | 미배포. 두 앱은 운영 목록에서 활성 이미지 프로그램으로 확인(`v1.27`, `v1.39`). | 두 앱 다음 승인 배포에서 공개 파일 HTTP 200·본문과 회원 경로 로그인 리디렉트를 확인한다. 대기표 점검에서 두 앱의 저장공간 위젯·로그아웃 범위·로그인 기기 정보 공통 항목이 남아 있다. 셀러 라벨·주문 리포트 `02ae55ac6`, 상품소싱기 `06645156a`, 바나나·이미지 스튜디오·패션·4컷·인물사진 `8e645862e`의 매뉴얼 변경은 각 앱의 다음 승인 배포에 포함한다. |
| 2026-11-27 | Codex-ebiz가 요청함 0건과 총괄 플랜을 확인한 뒤 이미지 변환·이미지 스타일 두 앱의 위젯·현재 브라우저 로그아웃·서버 로그인 기기 정보 후보를 준비했다. 두 앱 각각 `src/app/layout.tsx`, `src/app/api/auth/logout/route.ts`, `src/lib/actions/auth.ts`, `src/lib/supabase/server.ts`만. 독립 설치 모드의 위젯·로그아웃·기기 정보 동작을 모의 검증에 포함했다. | 격리 사본 검증 36/36, 원본 작업 환경 후보 검증에서 기존 단위 89/89·타입 2/2·0번 고지 2/2 통과. 공유 8경로는 HEAD와 바이트 일치, Git clean. 운영·배포·키트 재포장 없음. | 메인 PC 임시 폴더 `aimaster-ebiz-image-common-5c7bc2dd/image-common.patch`, SHA-256 `1b1c8ddc7327683ecebf2596b5cedb5d3dd2fc8d72a0d73bb76bbba653f763f0`, `b66858600`에서 적용 검사 통과. Codex-master의 공유 반영 순서 확정 뒤 적용하고 다음 승인 배포에 함께 포함한다. |
