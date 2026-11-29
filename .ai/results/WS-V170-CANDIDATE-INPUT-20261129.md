# WS-V170-CANDIDATE-INPUT-20261129 — 워크스페이스 v1.70 후보 고정 입력 표(읽기 전용)

- 작성: claude-subworkspace(Sub PC, [역할: workspace]), 2026-11-29. Master 지시 `msg_0fd4312404f5`.
- 읽기만 했습니다. 제품 코드·DB·빌드·배포·시험 실행 0. 저장소 파일 변경 없음(임시 인덱스는 scratchpad, 트리 객체 계산만). 비용: 없습니다.
- 검수자: Master / 맥미니. 타 세션 미커밋은 포함하지 않았습니다.

## 1. 기준 운영 입력(v1.69)

| 항목 | 값 |
|---|---|
| 운영 배포 | `dpl_EYEKtai3zD7SaX3hDo4cRLbKuaXJ` (v1.69, 2026-11-28) |
| 버전 커밋 | `2f23bfbcf` |
| 운영 앱 트리(`ai-work-workspace/` 하위) | `8800298baca7f919dfc6b68390c11e4fdc41ed3b`, 파일 1,184개 |
| 운영 트리 vs `2f23bfbcf:ai-work-workspace` | 차이는 문서 2개(`AGENTS.md`·`docs/IMPROVEMENTS.md`)뿐 — 제품 경로 동일 |
| 운영 트리 vs `HEAD:ai-work-workspace`(`844fe769c` 시점) | 제품 16경로 + 문서 3경로(`AGENTS.md`·`docs/IMPROVEMENTS.md`·`docs/HANDOFF_20261128_MACMINI.md`) |

## 2. 후보 트리(재현 방법과 값)

- 방법: 임시 `GIT_INDEX_FILE`에 `git read-tree 8800298b…` → 아래 16경로만 `HEAD` blob으로 `update-index --cacheinfo` → `write-tree`. 문서 경로는 v1.69 운영 내용 그대로 둡니다.
- **후보 앱 트리: `529089ee01b1847c69553038a75cef7a5fe946ff`, 파일 1,188개**(새 파일 4개). `git diff --stat 8800298b 529089ee` = 16 files, +687/−25.
- 버전 파일 `src/lib/version.ts`는 아직 v1.69 blob `c1f5b611…`입니다. v1.70 버전 한 줄은 배포 순번이 정해진 뒤 따로 더하므로, 최종 트리 값은 그때 다시 계산합니다.
- `934710277` 이후 `ai-work-workspace`를 건드린 커밋은 `5e26427e3`(video 역할, `docs/IMPROVEMENTS.md` 문서만) 하나입니다. 제품 경로에는 영향이 없습니다.

## 3. 제안 7커밋과 제품 경로

| 커밋 | 작업 | 제품 경로(문서 제외) |
|---|---|---|
| `d7a2f92b1` | WS-MAC-TABLE-LABEL A — 영어 기본 보기 이름 표시 번역 | `src/litpage/shared/database/viewName.ts`(새) · `web/features/agents/TriggerModal.tsx` · `web/features/database/automations/builder.tsx` · `web/features/database/chrome/LinkedSourcePicker.tsx` · `web/features/database/chrome/ViewTabs.tsx` · `web/features/database/views/dashboard/DashboardView.view.tsx` · `tests/unit/viewName.test.ts`(새) |
| `4e4525af7` | WS-MAC-RECENT-PAGES-SPACE-GUARD — 전환 시 이전 공간 최근 본 페이지 숨김 | `web/features/home/library/data.ts` · `web/features/shell/sidebar/Sections.tsx` · `tests/integration/recentPagesSpaceGuardDom.test.ts`(새) · `tests/vitest.unit.config.mjs` |
| `0ed34ccd9` | 위 후속 — `useRecentVisits` 반환값 정리 | `web/features/home/library/data.ts` |
| `57187701c` | 위 후속 — DOM 시험 matchMedia/act 준비 | `tests/integration/recentPagesSpaceGuardDom.test.ts` |
| `a41e685ba` | WS-MAC-DEFAULT-WS-NAME — 새 워크스페이스 기본 이름 번역 키 | `web/features/shell/sidebar/WorkspaceDialogs.tsx` |
| `40bd4fc8d` | WS-MAC-VIEW-ADD-VISIBLE — 보기 추가 「+」 늘 보이기(CSS만) | `web/features/database/database.css` |
| `934710277` | WS-ANCESTOR-LOCK-IMPLEMENT — 승인 두 경로 조상 FOR SHARE | `server/api/modules/requests.ts` · `server/db.ts` · `tests/integration/ancestorDecisionLock.test.ts`(새) |

(`web/…`·`server/…`·`shared/…` 앞에는 `src/litpage/`가 붙습니다.)

### 16경로 blob 대조(v1.69 → 후보)

| 경로(`ai-work-workspace/` 기준) | v1.69 blob | 후보 blob |
|---|---|---|
| src/litpage/server/api/modules/requests.ts | `f1844de5` | `56e37a10` |
| src/litpage/server/db.ts | `5a000e7c` | `ea455118` |
| src/litpage/shared/database/viewName.ts | 없음 | `55b6e285` |
| src/litpage/web/features/agents/TriggerModal.tsx | `ca5597d0` | `c1ad8781` |
| src/litpage/web/features/database/automations/builder.tsx | `dcc0f74f` | `c6df7971` |
| src/litpage/web/features/database/chrome/LinkedSourcePicker.tsx | `d375542f` | `d1cedc3d` |
| src/litpage/web/features/database/chrome/ViewTabs.tsx | `0fd687ec` | `95644175` |
| src/litpage/web/features/database/database.css | `089ed429` | `6f3bf84e` |
| src/litpage/web/features/database/views/dashboard/DashboardView.view.tsx | `6f8634bd` | `0148b8f8` |
| src/litpage/web/features/home/library/data.ts | `edf7db4b` | `b6b4679e` |
| src/litpage/web/features/shell/sidebar/Sections.tsx | `4cd60513` | `e12299ae` |
| src/litpage/web/features/shell/sidebar/WorkspaceDialogs.tsx | `8c5f0cbd` | `15ee4baa` |
| tests/integration/ancestorDecisionLock.test.ts | 없음 | `5f1d3377` |
| tests/integration/recentPagesSpaceGuardDom.test.ts | 없음 | `a9e63506` |
| tests/unit/viewName.test.ts | 없음 | `21b1e9a3` |
| tests/vitest.unit.config.mjs | `e78984e6` | `bbca043c` |

## 4. 이미 검수한 것

| 항목 | 검수 | 근거 |
|---|---|---|
| `d7a2f92b1` Table→표 | CX-QA-01 독립 검수 통과(Node 14/14) | `msg_8d74400782cb` |
| `a41e685ba` 기본 이름 | Codex-mactest 통과(실제 WorkspaceDialogs + 번역 모의) | `msg_fac815c3f536` |
| `40bd4fc8d` 「+」 | Codex-mactest 통과(격리 Chromium 데스크톱 평시·마우스 올림, 375·390 터치) | `msg_fac815c3f536` |
| `4e4525af7`+`0ed34ccd9`+`57187701c` 최근 본 페이지 | 맥 작성자 시험 7/7. **CX-QA-01 독립 검수는 기록상 대기** | `a41e685ba` 커밋 문구, `IMPROVEMENTS.md` 37줄 |
| `934710277` 조상 잠금 | Master 수용(Windows PostgreSQL 독립 검수 + 후속 대조, 누적 42/42). 반복하지 않음 | `msg_0fd4312404f5` |

## 5. 아직 필요한 것(배포 순번 전)

1. **전체 회귀(후보 트리 529089ee 고정 입력으로)**: `typecheck` 0, 단위 전체(v1.69 기준 634건 + 새 단위 시험), 통합 전체(v1.69 기준 1,574 통과/9 건너뜀 + 새 2개 파일), 고지 0, 로컬 `build` 통과. 통합 중 PostgreSQL이 필요한 것은 Windows 담당(Docker). 맥미니는 PG 없는 범위.
2. **최근 본 페이지 독립 검수**: 워크스페이스 A→B 전환 직후 A의 최근 본 페이지가 안 보이는지, 늦게 온·실패한 응답이 버려지는지 확인. 데스크톱(1280 이상) 좌측 사이드바 + 홈 라이브러리.
3. **375px / 데스크톱 화면 확인(실제 브라우저, 로그인 시험 계정)**
   - 데이터베이스 보기 탭: 「Table」 등 영어 기본 이름이 「표」·「보드」 등으로 보이는지(탭·연결 원본 선택·대시보드·자동화·에이전트 트리거). 375px에서 탭 줄 넘침과 「+」 위치.
   - 「+」: 375px 터치에서 늘 보이는지, 읽기 전용 보기에서는 안 보이는지.
   - 새 워크스페이스 만들기 창: 기본 이름이 한국어로 나오는지(375px 창 잘림 포함).
   - 사이드바 최근 본 페이지: 375px 서랍 메뉴 열고 전환할 때도 이전 공간 목록이 남지 않는지.
4. **참고(범위 밖, 같은 묶음 고려)**: `934710277`의 새 서버 오류 2개가 영어 문구입니다(`requests.ts:250`·`:259`, `.ai/results/WS-SERVER-ERROR-KO-GAP-20261129.md`). 이번 고정 입력에는 넣지 않았고, 넣을지는 Master 판단입니다.

## 6. 점유

- 이 표는 읽기 전용이라 새 점유는 등록하지 않았습니다. `docs/ACTIVE_WORK.md` 57줄(WS-ANCESTOR-LOCK-IMPLEMENT) 완료 해제는 Master 처리로 알고 있습니다.
- 작업 폴더의 미커밋 `ai-work-workspace/docs/IMPROVEMENTS.md` 한 줄(36줄, 11-29 대조 요약)은 이 Sub 세션이 앞서 쓴 문서 줄입니다. 후보 트리에는 포함하지 않았습니다.
