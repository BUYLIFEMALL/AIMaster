# 인수인계 — Claude-test(윈도우 테스터) 2026-11-28

- 세션 이름: **Claude-test**(2026-11-28 주인님 지정, 이전 Claude(Tester)) · 역할 ID `tester-win` · 팀 ID `CX-QA-WIN-01`
- 장비: 윈도우 메인 PC(GT1_MEGA) · Orca 주소 `term_13a58427-01af-4320-becb-0a1915e0be8b`(옛 `term_1df1c0e8…`는 쓰지 않음)
- 역할: 맥미니 Codex(Tester, CX-QA-01)가 못 하는 윈도우 전용 검수(npm build/dev·로컬 서버·ego lite/크롬 실화면·윈도우 데스크톱 앱·설치 마법사 ps1·윈도우 전용 재현). 같은 PC의 Codex-test 역할은 Master가 유지하기로 함(msg_7823358c01e3).

## 오늘 한 일

1. **이름·역할 공지** — Master Run(`msg_c730b1b0c2dc`)과 다른 세션 6곳(이커머스·이미지, 관리자 cmd 창, Claude-ebiz, 블로그 작업 창, Claude-blog, 음악)에 새 이름·역할·새 Orca 주소를 보냄.
2. **이어받기 점검** — 요청함 `tester-win` 대기 0건. 미추적 결과 `.ai/results/QA-AIF-STAGE2-COMPOSITE-CX-QA-WIN-01.md`(작성 Codex(Tester))는 Master 답변: 기존 원장 AIF-STAGE2-COMPOSITE-IDENTITY에서 이미 수락, 현재 HEAD 범위 불일치로 미반영 — **남의 결과 파일이므로 커밋·시험 반복 금지**.
3. **WS-TABLE-GT1-REGRESSION**(Master 배정 msg_7823358c01e3, 수락 msg_3fee9d0e4e29) — `d7a2f92b1` 앱 트리 `c54ba03d` 정확 사본(1,187개 불일치 0)에서 `npm test` 44/44·640/640 PASS, 바뀐 `viewName.test.ts` 6/6 PASS. 브라우저 합성 회귀는 마무리 지시로 NOT_RUN. 결과: [`.ai/results/QA-WS-TABLE-GT1-REGRESSION-CX-QA-WIN-01.md`](../../.ai/results/QA-WS-TABLE-GT1-REGRESSION-CX-QA-WIN-01.md).

## 남은 일과 다음 첫 단계

1. Master께 WS-TABLE-GT1-REGRESSION 결과 회신(이 문서와 같은 턴에 보냄) → Master 판정 대기.
2. Master가 브라우저 회귀를 계속하라고 하면: 격리 폴더 `D:\Tools\ws-table-gt1-qa-050219\src\ai-work-workspace`에 기존 `node_modules`를 junction으로 다시 연결(`New-Item -ItemType Junction`) → `next dev` → ego lite에서 합성 표로 보기 탭 이름(표·보드 등) 확인. 운영 DB·회원 자료가 필요하면 BLOCKED로 기록.
3. 그다음은 Orca 받은 메시지 → `node scripts/dev-requests.mjs list --role tester-win` → 마스터 플랜의 윈도우 전용 검수 순으로 찾아 Master 착수 보고 후 진행.

## 주의

- **격리 폴더의 `node_modules`는 원본 폴더를 가리키는 연결(junction)이다. `rm -rf`로 지우면 원본이 지워질 수 있으니 반드시 `cmd /c rmdir <연결 경로>`로 연결만 끊는다.** 현재는 연결을 끊어 둔 상태다.
- 고정 커밋 사본은 `git archive`로 만들지 않는다(윈도우 줄바꿈 변환으로 바이트가 달라짐). `git cat-file blob` 원본 바이트로 추출한다 — 스크립트 `D:\Tools\ws-table-gt1-qa-050219\extract.mjs`·`verify.mjs`.
- 대괄호(`[...path]`)가 든 경로는 Git Bash 반복문의 `git hash-object`가 못 읽는다 — 대조는 node로 한다.
- 비용: 오늘 유료 호출·빌드·배포 없음.
