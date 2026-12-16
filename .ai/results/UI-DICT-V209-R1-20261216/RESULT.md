# UI사전 v2.09 R1 격리 후보 (Claude-class, 2026-12-16)

근거: v2.08 R5 독립 통과(harness/live/CODEX-TEST-UI-DICT-V208-R5.md, Codex-classmaster msg_1546f8bbda6a), v2.09 범위 지시 msg_4b4227db65e2.

## 고정 입력
- 후보 폴더: `D:/PDS/_tmp/claude-class/UI-DICT-V209-R1/screen-word-note` (Dev: `\\GT1_MEGA\d\PDS\_tmp\claude-class\UI-DICT-V209-R1\screen-word-note`)
- 목록 `CANDIDATE-V209-R1-SHA256.txt` 55개, 목록 SHA-256 `f9767128d738d4aafcdd69581dad3cf76562beb5598599a6353dac9247d10481`
- 기준: v2.08 R5 후보(목록 8029cbb7…, 독립 PASS). 변경분 `v209-vs-r5.diff` (sha256 6a7632af…)
- 마이그레이션 그대로 `62c94d29…846c5`, SQL 변경 없음
- 옛 v2.09 후보 0e86024d는 폐기

## 만든 방법
- R5 후보 복사 → content/app.js에 ce365880f25, b70fe77478d, ce6c475fbd4 차례로 patch → master ce6c475fbd4의 app.js와 바이트 동일 확인(cmp)
- docs/HANDOFF.md·IMPROVEMENTS.md는 master ce6c475fbd4 판
- content/shell.html 버전 표기 v2.08→v2.09 두 곳(그 밖에는 master 판과 같음)
- route.ts는 R5 그대로(master는 R4 판이므로 다름)
- 결과: 이 후보 = master ce6c475fbd4의 screen-word-note + R5 route.ts + 버전 v2.09

## R5 대비 바뀐 것(3파일)
1. content/app.js: 전체·즐겨찾기 목록에서 열면 가운데 목록 유지(ce365880), 전체 보기의 가운데 창 = 즐겨찾는 UI·오른쪽 = 전체 321(b70fe77, 주인님 요청), 가운데 즐겨찾기 하단 링크·보기 전환 동기화(ce6c475f, AGY-classdesign)
2. content/shell.html: 버전 v2.09
3. docs/HANDOFF.md·IMPROVEMENTS.md: master 판

## 작성자 점검
- app.js `node --check` 통과, 항목 자료 검사 321개 문제 [], tsc 오류 0(정션 붙였다 뗌, tsbuildinfo 제거)

## 독립 검수에 요청할 범위
- 전체 UI 둘러보기: 가운데 = 즐겨찾는 UI, 오른쪽 = 전체 321, 오른쪽에서 ☆ 넣으면 가운데 즉시 반영
- 가운데 즐겨찾기 하단 링크: 전체 보기에서 → 즐겨찾기 화면, 즐겨찾기 화면에서 → 전체 보기 복귀
- 전체·즐겨찾기 목록에서 항목 열기·뒤로 시 목록 유지
- R5 즐겨찾기 저장 흐름 회귀(서버 켬·끔), 1920·1366·390 넘침 0, 키보드 초점, 상세 321개
- 운영 DB·빌드·배포는 범위 밖

## 하지 않은 것
- 화면 검수(전담 테스터 몫), 커밋(공용 index.lock), 빌드, 배포, 운영 DB
