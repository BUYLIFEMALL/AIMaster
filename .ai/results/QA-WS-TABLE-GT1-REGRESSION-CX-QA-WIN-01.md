# WS-TABLE-GT1-REGRESSION — Windows 독립 회귀 검수

2026-11-28 KST · GT1_MEGA(윈도우 메인 PC) · Claude-test CX-QA-WIN-01 / tester-win · Orca term_13a58427-01af-4320-becb-0a1915e0be8b · Master 배정 msg_7823358c01e3 · 수락 msg_3fee9d0e4e29 · 검수 CX-MASTER-01

**판정: npm test PASS, 브라우저 합성 가져오기/보기 회귀 NOT_RUN(사유 아래). Master 검토 대기.** DONE은 Master만 확정한다.

## 고정 범위

| 항목 | 값 |
|---|---|
| 커밋 | d7a2f92b17e45fbfe215ef9d04c47d52749606f8 (WS-MAC-TABLE-LABEL A, 표시 전용 기본 보기 이름 한국어화) |
| 앱 트리 `ai-work-workspace` | c54ba03d24ddadc3597e79aaa9f90902026e4aad |
| 트리 목록(`git ls-tree -r`) SHA-256 | d4d5bd62ac3a707d8ae200374561b19e5633a729b131ae1e52e02ef250e8118d |
| 격리 폴더 | `D:\Tools\ws-table-gt1-qa-050219\src\ai-work-workspace` |
| 사본 대조 | 1,187개 파일 git blob SHA-1 대조, 불일치 0 |
| 환경 | Windows 11 Pro 10.0.26300, Node v26.13.0, vitest 5.0.5 win32-x64 |

## 추출·재현 방법

1. `git archive`는 쓰지 않는다 — 1회차에 줄바꿈 변환으로 다수 불일치가 나 폐기했다. 대신 `git ls-tree -r -z d7a2f92b1 ai-work-workspace`의 blob을 `git cat-file blob`으로 원본 바이트 그대로 쓴다(`extract.mjs`), `verify.mjs`가 `blob <len>\0` SHA-1로 전 파일 대조(대괄호 경로 포함).
2. 의존 폴더는 새로 설치하지 않고 기존 `D:\AIMaster\ai-work-workspace\node_modules`를 junction으로만 연결했다. `package.json`·`package-lock.json`이 작업 폴더와 고정 커밋에서 같음을 확인했다. 시험 후 `rmdir`로 연결만 끊었고 원본 168개 항목 보존 확인.
3. 명령: 격리 폴더에서 `npm test`(= `vitest run -c tests/vitest.unit.config.mjs`), 이어서 `npx vitest run -c tests/vitest.unit.config.mjs tests/unit/viewName.test.ts`.

## 결과

| 시험 | 결과 | 기록 SHA-256 |
|---|---|---|
| npm test 전체 | PASS — 시험 파일 44/44, 시험 640/640, 종료 0, 43.26초 | npmtest-1.log ed1a50ccf22692154792b4f64646537f11991d79740f63b506babacde8c1659e |
| 바뀐 시험 `tests/unit/viewName.test.ts` 단독 | PASS — 6/6, 종료 0 | viewname.log 7799ebdecb1fb784dc4a41d0ab76fd1389d837927e60bcf67879914e9c276191 |
| 합성 가져오기/보기 브라우저 회귀 | NOT_RUN | — |

**NOT_RUN 사유**: 주인님이 진행 중 「하던 작업 마무리하고 인수인계 문서 만들어」라고 지시해 이 턴에서 마무리했다. 브라우저 회귀는 격리 사본에서 `next dev`(로컬 서버)를 띄우고 회원 자료 없이 합성 표를 만들어 ego lite로 보기 탭·자동화·연결 원본 선택·대시보드 보기 이름을 확인하는 순서로 이어서 할 수 있다. 다만 앱 로그인·Supabase 연결이 필요한지 먼저 확인해야 하며, 운영 DB·실제 회원 자료를 쓰지 않는 조건을 만족하지 못하면 BLOCKED로 기록한다.

## 범위 준수

- 실제 회원 자료·운영·DB·새 도구 설치·공유 편집 0. 유료 호출 0, 빌드·배포 0.
- 작업 폴더 `ai-work-workspace`의 다른 세션 미커밋 변경 3건(`home/library/data.ts`, `shell/sidebar/Sections.tsx`, `tests/integration/recentPagesSpaceGuardDom.test.ts`)은 읽지도 고치지도 않았다(검수는 고정 blob만 사용).
- Mac 집중 14/14는 Master가 이미 수락한 결과이며 반복하지 않았다.
