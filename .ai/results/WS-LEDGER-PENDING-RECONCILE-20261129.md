# WS-LEDGER-PENDING-RECONCILE-20261129 — 워크스페이스 원장 「미배포 대기」 실제 배포 여부 대조

- 작성: Claude-workcpace(Sub PC, [역할: workspace]), 2026-11-29. 읽기만(제품 코드·DB·빌드·배포 0). 비용: 없음.
- 기준: v1.69 운영 배포(`dpl_EYEKtai3zD7SaX3hDo4cRLbKuaXJ`)의 버전 커밋 `2f23bfbcf`.
- 방법: `ai-work-workspace/docs/IMPROVEMENTS.md`의 「(미배포 대기」·「(로컬 후보」 줄에서 커밋 번호를 뽑아 `git merge-base --is-ancestor <커밋> 2f23bfbcf`로 확인. 번호가 없는 줄은 작업 ID(`git log --grep`) 또는 날짜와 핵심어로 커밋을 찾아 같은 방법으로 확인.

## 결과

### v1.69에 이미 포함(운영에 나감) — 원장 표기만 늦음

| 항목 | 커밋 |
|---|---|
| WS-GUEST-INVITE-DECISION | `4e2319249`·`884e18dc3` |
| WS-IDLE-SNAPSHOT-EDIT-PRIORITY(·LOCAL·STAGE1·SKIP) | `951d651e4`·`50cb7eddd`·`63abb0182`·`345c34d40`·`886c9bd59` 등 |
| WS-PAGE-REQUEST-DECISION(·A2) | `41ae5a77f`·`b8849e665` |
| WS-RESTORE-GUEST-LOCK-ORDER | `e70752d2a` |
| WS-TEAM-JOIN-REQUEST-DECISION·LOCK | `4bf44bd79`·`45b397d61` |
| WS-SPACE-SETTINGS-LOCK | `c6b493454`·`82b0533d1` |
| WS-SPACE-PERMISSIONS-LOCK | `7040bb942`·`24cb7caff` |
| WS-MEMBER-REQUESTS-LOCK | `d4fa77aee`·`cb6c850d3` |
| WS-USER-ROOT-SPACE-VIEWS(·LOCAL) | `e49a65ad6`·`98649f9a7`·`29fe78918`·`cb0d3df1f` 등 |
| API 키 화면 모델 목록(11-23) | `0fb4eaeeb`·`85c138e1a` |
| WS-ENSURE-MEMBER-FIRST-CREATE | `2eb00aac3`·`7a13d538c`·`f2aa9a5ff` |
| WS-SUPPORT-ACCESS-EXPIRY(·SPACE) | `7fe376351`·`391debdb5`·`704e31a6f` |
| WS-PREFERENCE-WRITERS-LOCAL | `faa60bb10` |
| WS-INBOX-FIRST-CREATE-LOCAL | `2fd9bb2b1` |
| WS-CONTENT-CALENDAR-CREATE-LOCAL | `031abe473` |
| WS-LECTURE-KEY·DASHBOARD·IMPORT-UI·CONFIRM·PREVIEW-ONLY | `6a266567d`·`8e6e3eac6`·`124a284c9`·`656d9c10d`·`30523f97d` 등 |
| WS-20261118-02 | `3b8dd71d2` 외 7 |
| WS-TIMER-ERROR-BUCKETS | `53add833c` |
| WS-20261117-22·24·25 | `d7895f6d4`·`e668caf32`·`3c820f2b6` 등 |

### 실제 미배포(다음 워크스페이스 배포 묶음 후보)

1. 「Table」→「표」 표시 `d7a2f92b1` (CX-QA-01 검수 통과)
2. 최근 본 페이지 공간 경계 `4e4525af7` + 후속 `0ed34ccd9`·`57187701c` (독립 검수 대기)
3. 새 워크스페이스 기본 이름 `a41e685ba` (Codex-mactest 통과)
4. 보기 추가 「+」 늘 보이기 `40bd4fc8d` (Codex-mactest 통과)
5. 상위 페이지 판정 잠금 `934710277` (Windows PG 29건 통과, 남은 V3·V4·E1-1 13건은 Windows 시험 담당 연결 복구 뒤 — Master `msg_cb370dffd17e`)

## 한계

- 배포 트리는 Master 규칙상 특정 커밋의 제품 경로로 만들므로, 「`2f23bfbcf`의 조상 = 운영 반영」으로 보았다. v1.68·v1.69 인계 문서의 같은 방식 확인과 일치.
- 원장 줄은 지우거나 고치지 않고, 「미배포 대기」 맨 위에 요약 한 줄만 추가했다.
