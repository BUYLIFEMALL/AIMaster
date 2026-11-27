# 임시 인수인계 — Claude(Workspace) → Codex(Workspace) (2026-11-26)

> 사유: Claude(Workspace) `CC-WORKSPACE-01`(세션 `claude-win-20261025-workspace`)의 크레딧 소진. Codex(Workspace)가 **임시로** `ai-work-workspace/` 업무를 이어받는다. 크레딧이 회복되면 Claude가 다시 맡을 수 있으니, 진행한 내용은 이 문서 아래 「인계 이후 기록」과 역할 파일에 남겨 주십시오.

## 0. 먼저 읽을 것(순서)

1. 루트 `CLAUDE.md`·`AGENTS.md` 맨 위 규칙(0번 저작권 고지, 협업 핵심, 공용 스테이징, `.env*` 금지, 한국어 보고).
2. `AI_TEAM_RULES.md` — **Codex(Master) `CX-MASTER-01`이 지휘**. 모든 작업은 Master 배정·보고로 움직인다.
3. 역할 파일 `docs/roles/workspace.md` — 「다음 첫 단계」 맨 위 몇 줄이 현재 상태.
4. `ai-work-workspace/docs/IMPROVEMENTS.md` 「미배포 대기」 맨 위 10여 줄 — 최근 변경과 검수 근거.
5. 이 문서의 §2~§4.

## 1. 담당 범위와 운영 규칙

- 담당 폴더: `ai-work-workspace/`(AI 업무 워크스페이스 자동화, 운영 v1.66), `ai-task-planner/`.
- **Master 소통**: 보내기 `orca orchestration send --to run:run_6e348395e1fe --subject "…" --body "…"`, 받은 메시지 확인 `orca orchestration check --terminal <내 터미널>`, 답장 `orca orchestration reply --id <msg> --from <내 터미널> --body "…"`. Claude 쪽 터미널 id는 `term_286f3f6b-a2f3-431d-a2bf-438247b7a39a`였다 — Codex 터미널 id로 바꿔 쓰고, 첫 보고에 「Codex(Workspace) 임시 인수」라고 밝힐 것. 본문에 작은따옴표·백틱이 많으면 셸이 깨지므로 본문은 파일로 써서 `--body "$(cat 파일)"`.
- **편집 전 점유 등록 → 편집 → 커밋 → 점유 해제**: `docs/ACTIVE_WORK.md`는 `node scripts/safe-commit.mjs --begin docs/ACTIVE_WORK.md --as <세션>` 뒤 내 줄 추가 → `node scripts/safe-commit.mjs "<메시지>" docs/ACTIVE_WORK.md --as <세션>`.
  - **알려진 현상**: 줄을 **추가**하면 도우미가 표 안에 빈 줄 2개를 함께 넣는 경우가 자주 있다(삭제·수정 때는 없음, Master가 별도 확인 중). `git show HEAD -- docs/ACTIVE_WORK.md | grep -c "^+$"`가 2면, 작업 폴더가 아닌 **HEAD에서만** 빈 줄을 지우는 커밋을 임시 인덱스로 만든다(작업 폴더엔 Master 미커밋 줄이 있어 일반 커밋 불가). Claude는 스크립트(세션 임시 폴더의 `aw_fix.sh`)로 처리했다 — 절차: `git show HEAD:docs/ACTIVE_WORK.md`에서 내 줄 앞뒤 빈 줄 제거 → `git hash-object -w --no-filters` → `GIT_INDEX_FILE=<임시> git read-tree HEAD; git update-index --cacheinfo …; git write-tree; git commit-tree … -p HEAD; git update-ref refs/heads/master <새> HEAD` → 공용 인덱스에도 같은 blob `git update-index --cacheinfo`. 어렵다면 Master에게 알리고 넘어가도 된다.
- **커밋은 내 경로만**: `node scripts/commit-paths.mjs "<메시지>" <경로>... --as <세션>`. 보고하는 SHA는 공용 HEAD가 아니라 **`git log -1 --format=%h -- <내 경로>`**(2026-11-25 HEAD 번호를 잘못 보고한 사례 있음).
- **금지**: `.env*` 쓰기, stash/reset/checkout ., `--no-verify`, 운영 DB 쓰기, 푸시·배포(Master 순번·주인님 승인), 비용 작업 무단 실행. 백업 카테고리 프로그램 손대지 않음.
- 0번 규칙 고지 확인: `node scripts/apply-source-notice.mjs --check ai-work-workspace`(현재 고칠 곳 0).

## 2. 시험 방법(2026-11-25부터 바뀜 — 중요)

- `npm test` = DB 없는 시험만(`tests/vitest.unit.config.mjs`, 42파일·619개). 초기화 0.
- 통합 시험은 **실행기로만**: 세 값을 지정하고 `npm run test:integration [-- <파일> -t <이름>]`.
  ```
  AWW_LOCAL_ADMIN_URL=postgres://postgres:<비번>@127.0.0.1:55432/aww_<이름>
  AWW_LOCAL_APP_URL=postgres://aww_app:<비번>@127.0.0.1:55432/aww_<이름>
  AWW_TEST_DB_CLAIM=aww_<이름>
  ```
  - DB 이름은 `aww_`로 시작, 밑줄 두 개·끝 밑줄 금지, 40자 이하. 주소에 `?`·`#` 금지, port 명시, `PGHOST`·`PGPORT` 등 접속 환경변수는 비울 것.
  - 판정만: `npm run test:integration:check`. 공용 `aww`·원격·다른 작업자 사용 중이면 실행 전 거부.
  - **새 개인 일회성 DB 권장**: Docker PG(127.0.0.1:55432)에서 `create database "aww_<새이름>"` → 시험 → 끝나면 그 DB만 `drop database … with (force)`. Gmail 보조 DB는 `awwaux_<뒷부분>__<용도>`로 자동 생성·삭제(같은 이름이 남아 있으면 거부 — 확인 뒤 직접 지움). 기존·공유 DB(`aww`, 다른 사람 DB)는 절대 대상으로 쓰지 않는다. Claude가 쓰던 `aww_zip1119_wf`는 관리 연결 시작점으로만 썼다.
- 고치기 전 코드와 비교할 때: 그 파일만 `git show HEAD:<경로> > <경로>`로 잠시 바꿔 실행 → 미리 떠 둔 사본으로 복원 → `sha256sum`으로 같은지 확인(**stash 금지**).
- 타입 검사 `npx tsc --noEmit -p .`, 빌드 `npm run build`(로컬, 무료).

## 3. 현재 상태(2026-11-26 기준)

### 3-1. v1.67(다음 배포) — 대기
- 운영: v1.66. 범위 문서 `ai-work-workspace/docs/PLAN_20261125_V167_SCOPE.md`(§1~§11)가 전부다.
- Master 판정: 검수 후보 = **(나)** = 런타임 고정 `951d651e4` + `requests.ts` blob `f1844de56ca9` + `idleSnapshotQueue.ts` blob `9f791f6742d3`. **검증 소스 고정 `174c14d031bfd0e85687b3a9bb34007a6ed9235f`(앱 트리 `3c7a12acc99204ace803031fbe6ec9f626634c8e`)**, 같은 트리 로컬 빌드 성공(§11). 그 뒤 앱 폴더 변경은 문서뿐.
- **운영 제출 전 남은 조건(모두 미충족)**: ① 570쪽 노션 ZIP 실제 화면 확인(주인님 재업로드 필요, 요청함 `9b63cdd2…`) ② 운영 강의 키 `AWW_IMPORT_PREVIEW_KEY` 등록 여부·확정 저장 활성화 선택(주인님) ③ 주인님 Vercel 빌드 1회 승인. 이 셋 전에는 배포하지 않는다. 배포는 Master 순번.
- 검수 상태(§10): Windows 독립 PG 12/12(F D49~D52·페이지 C15), Mac: A 타이머 31/31, C-1 23 관찰, 편집 우선 7/7, P 실패 하한 7/7, B 강의 키 14/14. 남은 것: C 반복 부담 개선 운영 판정(첫 바퀴 계측만 있음).

### 3-2. 2026-11-24~25 로컬 커밋(모두 미배포, (나)에 포함)
- 잠금 묶음 F: `e49a65ad6`..`e70752d2a`(space·team 통째 저장 제거, 팀 가입·게스트 초대 한 번 결정, 되살리기·게스트 잠금 순서).
- 빌드 수정 `951d651e4`(보조 파일을 `api/modules/` 밖으로 — 그 폴더의 `.ts`는 전부 서버 기능으로 등록됨, 새 보조 파일 넣지 말 것).
- 시험 진입점 `7741f015e`→가드 A2 `ef0a2bd52`→A3 `107edf902`(Mac 44/44 수락).
- 페이지 접근·편집 요청 한 번 결정 `41ae5a77f` + `expectRole` 검증 `b8849e665`(Mac 모의 19/19 수락). `decideAccessRequest`에 `intent`(생략=결정, `change_role`=바꾸기+`expectRole`) 호출 규칙 — 화면은 아직 `intent`를 보내지 않음(생략=결정으로 호환).
- 유휴 스냅숏 P 실패 하한 `701074ed2`(실패 끝 시각 기준).

### 3-3. 설계 문서만 있고 구현 미배정
- 도메인 중복 막기 `docs/PLAN_20261125_SPACE_DOMAIN_UNIQUE.md`: 1단계 코드(advisory·try-lock) → 2단계 기존 중복 정리 → 3단계 고유 식 색인. 2026-11-27 격리 PostgreSQL로 잠금·무효 인덱스 동작과 `pg_get_expr`의 검색 경로 차이를 확인해 인덱스 판정 SQL을 보완했다. 결정 항목 6개 대기.
- 상위 페이지 권한 잠금 `docs/PLAN_20261125_ANCESTOR_PERMISSION_LOCK.md`(최신 `f373d2fe6`): 결정형 명령 2곳만 조상 공유 잠금 제안. 페이지 요청 결정 부분은 이미 구현됨(`41ae5a77f`).
- 유휴·타이머 근거 색인 `docs/EVIDENCE_20261125_IDLE_TIMER_CANDIDATES.md`.

### 3-4. 오래된 대기(역할 파일 참조)
- 시험 진입점 외 설계 `testentry`는 구현 완료. 노션 강의 일정 가져오기(v1.65 후보 일부)·Gmail 켜기(주인님 GCP 설정 대기)·볼타(테스트용만) 등은 역할 파일 「대기 중」 그대로.

## 4. Codex가 바로 할 일

1. `orca orchestration check`로 Master 메시지 확인 → Master에게 「Codex(Workspace) 임시 인수, 근거 이 문서」 보고하고 다음 지시 요청.
2. 지시가 없으면 **무비용 읽기만**. 배포·운영 DB·키 등록·빌드 승인 요청은 Master 지시와 주인님 승인 뒤에만.
3. v1.67 배포 지시가 오면: 고정 소스 `174c14d03` 기준(이후 문서 커밋 포함 여부는 Master 판단) → 로컬 `npm run build` 재확인 → 주인님께 빌드 1회 승인 요청(비용 사전 보고) → 버전 `v1.67`은 배포할 때만 올림(`src/lib/version.ts` + DB `programs.version`) → 배포 뒤 화면 확인·인수인계·개선 문서 「미배포 대기」 정리.

## 5. 인계 이후 기록(Codex가 이어 씀)

| 날짜 | 한 일 | 커밋/메시지 |
|---|---|---|
| 2026-11-26 | Codex(Workspace) 임시 인수. 역할 파일과 인수인계 확인, 두 프로그램 저작권 고지 보완 0건, v1.67 고정 소스 `174c14d03` 앱 트리 확인. Master에 첫 작업 범위와 검수 기준 요청. 새 배정 대기 중이며 통합 시험·빌드·배포 미실행. | `msg_a3071bc645cd` (Orca 접수) |
| 2026-11-26 | Master가 임시 담당과 회신 주소를 등록함. v1.67 재개 조건은 `174c14d03` 기준, 570쪽 ZIP 재업로드 뒤 승인된 시험 화면 확인, 운영 강의 키와 확정 저장 선택, 주인님 빌드 1회 승인, 주인님의 중단 지시 해소. 이번 배정은 두 문서의 인수·재개 조건 기록으로 완료. 통합 시험·시험 DB·제품·환경·브라우저·빌드·배포 작업 미실행. | `msg_7bb81db38904` (Master 회신) |
| 2026-11-27 | 요청함과 총괄 플랜을 대조하고 570쪽 ZIP 원본 대기 중 가능한 로컬 회귀를 실행했다. 고정 소스 `174c14d03`과 시험·실행 코드가 일치한다. `npm test -- importPanelDom lectureImportUiDom lectureImportPreviewToken workDashboardLectureDom` 4파일 68/68 통과. 가져오기 완료·일부 표시 누락 안내·자동 재가져오기 없음, 강의 미리보기 표식에 따른 확정 저장 및 현황판을 확인했다. 570쪽 실화면, 운영 강의 저장과 빌드 승인은 대기 중이다. | Master `msg_d64d9f13d0d9` · MacMini Codex(Tester) `msg_6f9a7b087376` |
| 2026-11-27 | 다운로드·바탕 화면까지 탐색했으나 570쪽 원본 ZIP을 찾지 못했다. 고정본 `174c14d03`과 같은 실행·시험 코드로 격리 PostgreSQL 17에서 `IMPORT_PERF_PAGES=571 npm run test:integration -- importPerfDiag`를 실행했다. 합성 ZIP 333,931바이트(Markdown 571쪽·CSV 10개), `importFiles` HTTP 200·111.094초·블록 13,691개·표 10개 저장·응답 1,994바이트. 첫 실행은 기본 출력에서 측정값을 회수하지 못해 새 일회성 DB에서 `IMPORT_PERF_OUT`으로 재측정했다. 두 시험 컨테이너를 제거했다. 운영 원본·실화면 검수는 계속 대기다. | Codex-master `msg_918cfed085ca` · MacMini Codex(Tester) `msg_1eac9bc9855b` |
| 2026-11-27 | 주인님 지정 실제 노션 ZIP으로 고정본 `174c14d03`의 대형 ZIP 전처리와 로컬 저장을 검수했다. 입력 122,605,699바이트, SHA-256 `95997533060cb52d9382ff306b77dd9c84fc692cec8ade1ba4f9e6083b7612a3`, Markdown 571·CSV 7·엑셀 2. 격리 DB 두 회차에서 HTTP 200, 서버 처리 24.411초·22.487초, 응답 2,047바이트. 최상위 1개와 일반 페이지 총 4개, 표 5개·1,160행, 본문 있는 표 행 9개. 원본의 본문이 있는 Markdown 13개와 CSV 일반 보기/전체 보기 2쌍을 수량으로 대조했다. 10,627바이트 엑셀 첨부 1개 저장, 50MiB 초과 엑셀 1개는 제외 안내, 끊긴 내부 링크 0. 일회성 DB·컨테이너 정리 완료. 이 대형 파일은 이전 약 510KB ZIP과 별개다. 고정본과 일치하는 승인 URL·시험 계정·빈 공간이 확인되면 실제 화면을 검수한다. | Codex-master `msg_9efb2fcc651f` · MacMini Codex(Tester) `msg_44831f12baa4` |
| 2026-11-27 | 관리자 요청함·총괄 플랜 대조 뒤 강의 일정 저장을 검수했다. `174c14d03`과 같은 실행·시험 소스에서 `node scripts/test-integration.mjs lectureImportKey lectureImportPreviewRpc lectureImportPreviewRoute lectureImportConfirm lectureImportCommitEffects workDashboardLectureRoute` 6파일 83/83 통과(129.33초). 키 없음은 미리보기 판정만 제공하고 확정은 503·파일 읽기/차감/쓰기 0이며, 유효 표식으로 저장한 뒤 반복 요청 시 중복 행·표가 생기지 않았다. 중간 실패 되돌림·알림 0과 현황판 읽기 0쓰기를 확인했다. 일회성 PostgreSQL 17 컨테이너·볼륨 제거 완료. 운영 키 선택과 승인된 시험 화면은 대기다. | Codex-master `msg_16ed72a95970` · MacMini Codex(Tester) `msg_5963007c5219` |
| 2026-11-27 | Gmail 출시 전 확인표와 실제 상태를 대조했다. `722a3ba99`·v1.58 배포 `9ea979de9`, v1.66 기반 `54183605c`와 고정 `174c14d03`의 ON 소스, 운영 DB의 활성 카탈로그·유효 고유 인덱스·RLS·RPC 및 서비스 역할의 제한 권한을 읽기 확인했다. 0074·0075 로컬 SHA-256 일치. 초기 일회성 DB의 시험 역할 누락을 보완한 뒤 `node scripts/test-integration.mjs gmailAddDb gmailF03Db gmailHandlers gmailApiAdapter gmailInboxPanelDom gmailInbox` 6파일 276/276 통과. 보조 DB 잔여 0, 일회성 컨테이너·볼륨 제거. 실제 OAuth 콜백·받은 업무 저장·브라우저는 남았다. | Codex-master `msg_b90d3fe8d465` · MacMini Codex(Tester) `msg_163ce88c3b4a` |
| 2026-11-27 | 주인님 순차 진행 지시에 따라 ZIP 실제 브라우저 검수의 준비 상태를 Vercel에서 읽기 확인했다. `buylife/ai-work-workspace`에서 고정 SHA `174c14d03` 배포 0건, 11월 25일 KST 이후 새 배포 0건. 공식 별칭은 v1.66 `dpl_6eyo7LFQ5qZQUSFoxHSW91vmtg2x` READY. 운영과 프리뷰 프로젝트 환경변수 목록에는 `AWW_IMPORT_PREVIEW_KEY`가 없었다(복호화 없이 확인). 승인 시험 주소·시험 계정·빈 공간 조합 확인을 요청했다. | Codex-master `msg_1aedfd8c8402` · MacMini Codex(Tester) `msg_8832725d4661` |
| 2026-11-27 | **Claude-workspace 담당 복귀 뒤 v1.67 배포·570쪽 ZIP 실화면 검수(주인님 직접 지시).** 배포 `dpl_5vFS5pv5Aku5RhG48MUBZQRQvz5i`(고정 `174c14d03` + 버전 1바이트, 빌드 1회). ego lite로 시험 계정 `buylifemall@naver.com`에 새 워크스페이스 「v1.67 ZIP 검수 1127」(주소 `v167zip11278464`)를 만들고 설정 › 가져오기(`?target=import`)에서 원본 `D:\PDS\2ebcd551-…zip`(122,605,699바이트, SHA-256 `95997533…`)을 한 번 올림. 약 130초(업로드 포함) 뒤 「가져오기 완료 🎓BUYLIFE ACADEMY」, 504 없음, 운영 요청 기록 `POST /api/rpc/importFiles` info·오류 0. 운영 DB 읽기: 표 5개·행 541/541/26/26/26=1,160, 페이지 블록 1,166(행 1,160 + 일반 4 + 시작하기·팀 홈), 첨부 1 — 로컬 검수와 같음. 발견: 50MiB 초과 엑셀 제외 안내가 완료 화면에 안 보임, 새 워크스페이스 기본 이름이 「…'s Workspace」 영어 문형(IMPROVEMENTS 맨 위). 결과 워크스페이스는 시험 계정 자료로 보존. | Master `msg_46c2285aa6ea` |
| 2026-11-27 | **정정(진단 WS-ZIP-LARGE-ATTACHMENT-NOTICE, 읽기만)**: 위 줄의 「큰 엑셀 제외 안내가 안 보임」은 부정확 — 안내는 최상위 페이지 본문 10/11번째 글 블록으로 저장·연결돼 있음(운영 DB 읽기). 눈에 보이는 완료 창에 빠진 파일 요약이 없고 토스트 한 번뿐인 것이 실제 문제. 상세 IMPROVEMENTS 맨 위. | Master `msg_d0220315acf8` |
