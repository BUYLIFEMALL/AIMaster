# 워크스페이스·플래너 맥미니 인수인계 (2026-11-28)

작성: Claude-workspace (`CC-WORKSPACE-01`, 윈도우 메인 PC) → 받는 쪽: Claude-macworkspace (맥미니 Orca, `term_673ea386-88e4-470f-8894-74bcb2d0225a`)
대상 프로그램: AI 업무 워크스페이스 `ai-work-workspace/`, AI 할 일·성과 관리 `ai-task-planner/`

## 1. 맥미니에서 지킬 것 (먼저 읽기)

- 작업 폴더는 SMB 공유 `/Volumes/gt1_mega/Antigravity/AIMaster` 하나만 씁니다. 맥 로컬 복제본은 쓰지 않습니다.
- 맥미니에서 하는 일: 코드·문서 편집, 분석, `tsc`, 브라우저 화면 검수, 내 파일만 커밋(`node scripts/commit-paths.mjs` / 공용 문서는 `node scripts/safe-commit.mjs --begin` 후 커밋).
- 윈도우 메인 PC에 넘길 일: `npm install/build`, Docker 통합 시험, Vercel 배포, 운영 DB 쓰기, 환경변수. 요청은 Master(`run:run_6e348395e1fe`)와 이 문서를 고친 세션(윈도우 Claude-workspace)에 함께 보냅니다.
- 커밋마다 끝난 직후 `git ls-files | wc -l`로 파일 수를 확인합니다(정상 약 1만 개 이상). 줄었으면 다음 커밋을 하지 않고 알립니다.
- 시작 전 `docs/ACTIVE_WORK.md`, `node scripts/dev-requests.mjs list --role workspace`, 루트 `docs/HANDOFF.md` 맨 위를 확인합니다. 편집할 파일은 ACTIVE_WORK에 경로를 등록한 뒤 고칩니다.
- 배포는 Master 순번을 받은 뒤에만 합니다(빌드 1회 = 비용, 주인님 승인 범위 안에서).

## 2. 현재 운영 상태

| 프로그램 | 운영 버전 | 배포 ID | 주소 |
|---|---|---|---|
| AI 업무 워크스페이스 | v1.69 | `dpl_EYEKtai3zD7SaX3hDo4cRLbKuaXJ` | https://ai-work-workspace.buylife.xyz |
| AI 할 일·성과 관리 | v1.15 | `dpl_8SshvVnZBynzqqQNkd3VNn9Xi8Ds` | https://ai-task-planner.buylife.xyz |

- 카탈로그 DB `programs.version`도 위와 같습니다(워크스페이스 v1.69, 플래너 v1.15).
- 미배포 대기: 두 프로그램 모두 없음(`docs/PENDING_DEPLOYS.md`, 각 `docs/IMPROVEMENTS.md` 기준).

## 3. 오늘(11-28) 끝낸 일

1. **워크스페이스 v1.69 — 노션 ZIP 표에 「달력」 보기 자동 추가**
   - 함수 `withSingleDateCalendar()` (`src/litpage/server/content/csv.ts` 끝), 호출 2곳(`src/litpage/server/api/modules/import.ts` 노션 평면 ZIP·일반 ZIP 경로).
   - 조건: 날짜형 칸이 딱 1개이고(`created_time`·`last_edited_time`·`formula`까지 후보로 셈), 그 칸에 값이 있는 행이 있고, 달력 보기가 아직 없을 때만.
   - 바꾸지 않은 경로: 단일 CSV·TSV·XLSX 가져오기, AI 생성(`write.ts`·`ai.ts`), 강의 가져오기.
   - 시험: 단위 `tests/unit/csvCalendarView.test.ts` 8건, 통합 `tests/integration/importCsvCalendar.test.ts` 3건. 전체 단위 634/634, 통합 1,574 통과(9 건너뜀).
   - 커밋: 기능 `fdf5d2391`, 버전 `2f23bfbcf`, 문서 `c9d12264d`·`92d9c0e99`·`062d6eccf`.
   - 이미 가져온 표(예: 「드림팀 강의|행사일정」)에는 자동으로 붙지 않습니다. 회원이 「+」 → 「달력」으로 추가합니다.
2. **워크스페이스 v1.68 배포**(`dpl_CYFsa3894eK9EXLG94b6z6w36MxW`) — 그동안 쌓인 미배포 후보 묶음.
3. **플래너 v1.15 배포** — 대시보드 타이머 버튼 한글화(`4dd7a3c8e`).
4. **공간 주소 중복 집계(2단계)** — 운영 중복 0건이라 정리 작업 불필요. 기록: `docs/PLAN_20261125_SPACE_DOMAIN_UNIQUE.md` §9(`4efe81161`), 결과 파일 `test-artifacts/WS-SPACE-DOMAIN-STEP2-AGGREGATE/v3/prod-result-20261128.json`.

## 4. 남은 일 (우선순위 순)

| 순서 | 일 | 상태 | 맥미니에서 할 수 있는 것 |
|---|---|---|---|
| 1 | 플래너 v1.16 Next 보안 패치(next 16.4.6) | 격리 검수 통과, 공용 폴더 미적용. 주인님 결정 + Master 순번 대기(요청함 `3efe8a3c…`) | 패치 내용 검토만. 적용·빌드·배포는 윈도우 |
| 2 | 공간 주소 겹침 방지 3단계 | 주인님 결정 3가지 대기: 새 주소 모양, 적용 시점, 예약어 묶음 | 결정 뒤 설계·코드 초안 작성, `tsc` |
| 3 | Master 판단 대기 항목 | 상위 페이지 권한 잠금 결정 3가지만 남음. (11-28 맥미니 처리 끝: 「Table」→「표」 `d7a2f92b1`, 최근 본 페이지 `4e4525af7`, 기본 이름 `a41e685ba`, 「+」 버튼 `40bd4fc8d` — 모두 미배포 대기, 다음 워크스페이스 배포에 함께) | 권한 잠금 지시가 오면 코드 수정 + 단위 시험 작성 |
| 4 | 강의 일정 확정 저장 키 `AWW_IMPORT_PREVIEW_KEY` 등록 | 주인님이 「나중에」로 미룸 | 없음(환경변수는 윈도우) |

- 플래너 패치 파일: `ai-task-planner/test-artifacts/WS-NEXT-SECURITY-PATCH-PREFLIGHT/WS-PLANNER-NEXT-1646.patch` (SHA `5090eb0a…50fe`). `package.json` next `^16.4.6`, lock의 next·`@next/*` 10개, lock 루트 버전 표기 1.12.0→1.14.0. 격리 검수: tsc 0, 단위 29/29, 브라우저 32/32, 빌드 통과.

## 5. 알아 두면 좋은 것 (특이사항)

- **Supabase MCP `execute_sql`은 마지막 결과 하나만 돌려줍니다.** 여러 조회는 CTE로 묶어 한 줄로 냅니다(v3 집계 SQL이 예시).
- **Turbopack 빌드는 폴더 밖으로 연결한 `node_modules`(junction·심볼릭 링크)를 거부**합니다. 빌드 사본에는 실제 복사가 필요합니다(윈도우 robocopy).
- **통합 시험은 Docker `postgres:17-alpine` + 환경변수 `AWW_LOCAL_ADMIN_URL`·`AWW_LOCAL_APP_URL`·`AWW_TEST_DB_CLAIM`** 이 필요해 맥미니에서는 돌리지 않습니다. 단위 시험·`tsc`까지만 하고 통합은 윈도우에 요청합니다.
- **`docs/PENDING_DEPLOYS.md` 정리 때 커밋 번호로 줄을 고르지 마십시오.** 오늘 「배포 완료」 기록 줄(v1.64)을 잘못 지울 뻔했습니다. 대기 줄 모양(「미배포」 표기)으로 골라 지웁니다.
- Master 운영 입력 규칙: 문서 경로는 운영 기준 그대로 두고 제품 경로만 반영하는 방식으로 배포 트리를 만듭니다(임시 `GIT_INDEX_FILE`). 배포는 윈도우 담당이 합니다.

## 6. 다음 첫 단계

1. `node scripts/dev-requests.mjs list --role workspace`와 `asks`로 주인님 결정(플래너 v1.16, 공간 주소 3단계)이 나왔는지 확인합니다.
2. 결정이 없으면 4장 3번(Master 판단 대기)의 지시가 왔는지 Master께 여쭙고, 지시가 오면 그 범위만 점유 등록 후 고칩니다.
3. 끝나면 이 문서 아래에 「맥미니 작업 기록」을 추가하고, Master와 윈도우 Claude-workspace에 결과를 보냅니다.

## 관련 문서

- 역할 파일: `docs/roles/workspace.md`(없으면 `docs/roles/mac-mini.md`)
- 이전 인수인계: `ai-work-workspace/docs/HANDOFF_20261126_CODEX_WORKSPACE.md`
- 개선 원장: `ai-work-workspace/docs/IMPROVEMENTS.md`, `ai-task-planner/docs/IMPROVEMENTS.md`
- 작업 기록: `ai-work-workspace/AGENTS.md` 맨 위(v1.68·v1.69 줄)
- 맥미니 작업법: `docs/MAC_MINI_AGENT_PLAYBOOK.md`

## 7. 인계 확인 6항목 (Claude-macworkspace 요청 `msg_c29e3d7ba6e7` 회신)

1. **하던 일과 중단 지점**: 진행 중인 일은 없습니다. v1.69 배포·기록·요청함 결과(`484be8c1`)까지 끝낸 뒤 이 인계 문서를 쓰고 멈췄습니다.
2. **미커밋 파일**: 없습니다. `git status --porcelain -- ai-work-workspace ai-task-planner docs/roles/workspace.md` 결과가 비어 있습니다(2026-11-28 확인). 테스트 산출물 폴더(`test-artifacts/`)는 gitignore 대상이라 원래 커밋하지 않습니다.
3. **점유 행**: `docs/ACTIVE_WORK.md`에 Claude-workspace 줄은 없습니다(마지막 해제 `062d6eccf`). `.ai/FILE_OWNERSHIP.md`에 남은 `CC-WORKSPACE-01` 줄(11-16~11-17 `WS-2026111x-*`)은 모두 끝난 옛 배정 기록이며 Master 관리 파일이라 제가 고치지 않았습니다. 이관 또는 정리는 Master께 맡깁니다.
4. **승인 대기 정리**:
   - v1.67: 2026-11-27 배포 완료(`dpl_5vFS5pv5Aku5RhG48MUBZQRQvz5i`, `6b53f2c62`). 이후 v1.68·v1.69로 이어져 대기가 아닙니다.
   - v1.63·v1.64 `programs.version` 갱신: 이미 지난 일입니다. 지금 DB는 v1.69입니다(11-28 확인).
   - W06·플래너 한국어 `4dd7a3c8e`: 플래너 v1.15로 배포 완료(`dpl_8SshvVnZBynzqqQNkd3VNn9Xi8Ds`). 「W06」이라는 이름의 별도 근거 문서는 찾지 못했습니다. 다른 뜻이면 Master께 확인해 주십시오.
   - 예전 미배포 후보(타이머 분류 `53add833c`, 강의 서명 키 읽기 `6a266567d`, 목록 잠금 `29fe78918`, 시험 보정 `98649f9a7`): 모두 v1.69 기준 커밋 안에 들어가 운영에 나갔습니다(`git merge-base --is-ancestor`로 확인).
   - 노션 570쪽 ZIP 재시도 신호(요청함 `9b63cdd2…`): 열린 요청 목록에 더 이상 없습니다. 주인님이 「넣었어」라고 하시면 서버 기록·DB 읽기로 확인하는 일만 남습니다.
   - 남은 진짜 대기: 플래너 v1.16 보안 패치(요청함 `3efe8a3c…`), 공간 주소 3단계 결정, 4장 3번 Master 판단 항목, `AWW_IMPORT_PREVIEW_KEY` 등록(보류).
   - 참고: 요청함에 옛 세션(`claude-win-20261025-workspace`) 이름으로 남은 쇼핑몰(`mall-builder`) 요청 3건(`a26609f8`·`4aad82c0`·`28931d34`)은 워크스페이스 일이 아니라 쇼핑몰 담당 몫입니다.
5. **윈도우(GT1)에서만 할 수 있는 남은 일**: 플래너 v1.16 패치 적용·빌드·배포, 워크스페이스 다음 배포 빌드, Docker 통합 시험, 운영 DB 쓰기(`programs.version` 등), `AWW_IMPORT_PREVIEW_KEY` 환경변수 등록.
6. **다음 첫 단계**: 6장과 같습니다.

## 맥미니 작업 기록

(여기부터 맥미니 세션이 추가합니다)

- 2026-11-28 Claude-macworkspace: ① WS-MAC-TABLE-LABEL-SCOPE 읽기 검토 제출(`msg_6b144c96e823`) ② 주인님 「A안으로 진행해」 → 보기 이름 화면 번역 `shared/database/viewName.ts` + 표시 9곳 + 단위 시험(로컬 커밋, 미푸시·미배포). 상세: `docs/IMPROVEMENTS.md` 맨 위 목록 「WS-MAC-TABLE-LABEL A안」. GT1 요청: `npm test` 전체·브라우저 확인.
- 2026-11-28 Claude-macworkspace: ③ 최근 본 페이지 읽기 진단(`msg_b5243a12164d`) → Master 지시 `msg_6f0df71e988e`로 화면 경계 수정(`Sections.tsx`·`home/library/data.ts`) + jsdom 시험 7건(맥 미실행). ④ 새 워크스페이스 기본 이름 영어 문형 읽기 진단(미수정, IMPROVEMENTS 기록). Table 표시 `d7a2f92b1`은 CX-QA-01 독립 검수 통과(`msg_8d74400782cb`, Node 14/14).
- 2026-11-28 Claude-macworkspace: ⑤ 새 워크스페이스 기본 이름을 온보딩과 같은 번역 키 `lp.auth.s_workspace`로(`WorkspaceDialogs.tsx`, `a41e685ba`) ⑥ 보기 추가 「+」 늘 보이게(`database.css`, `40bd4fc8d`) — 두 건 Codex-mactest 검수 통과(`msg_fac815c3f536`), Master가 다음 워크스페이스 배포 묶음에 넣기로(`msg_fa030c96e309`). ⑦ 플래너 v1.16 패치 읽기 검토: SHA 일치, `git apply --check` 통과, 바뀌는 파일 2개(+43/-43), 차단은 주인님 결정(요청함 `3efe8a3c`)·GT1 설치·빌드·배포와 실제 회원 로그인 검수(`msg_6f125efc0dcd`).
