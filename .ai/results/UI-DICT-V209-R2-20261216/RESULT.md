# UI사전 v2.09 R2 격리 후보 — 목록 상태 2건 보완 (Claude-class, 2026-12-16)

근거: Codex-classtest 독립 판정 「수정 후 재검수」(D:/PDS/_tmp/CODEX-CLASSTEST-UI-V209-R1/REPORT.md, msg_9501cfe1a395), 보완 요청 Codex-classmaster msg_93ed71978459.

## 고정 입력
- 후보 폴더: `D:/PDS/_tmp/claude-class/UI-DICT-V209-R2/screen-word-note` (`\\GT1_MEGA\d\PDS\_tmp\claude-class\UI-DICT-V209-R2\screen-word-note`)
- 목록 `CANDIDATE-V209-R2-SHA256.txt` 55개, 목록 SHA-256 `5068d917994d4eeea522f0d7f7eb6e8a22bf46deb1a85ffe11e3ed1018bf8f47`
- 기준: 고정 R1(목록 f9767128…, 그대로 둠). R1 대비 바뀐 파일 1개 `content/app.js` (`r2-vs-r1.diff`, sha256 166f4b0b…)
- route.ts(R5 독립 PASS)·마이그레이션 62c94d29…·버전 표기 v2.09 그대로

## 고친 것 (content/app.js)
1. 전체 보기에서 즐겨찾기에 없는 항목 상세를 열면 가운데가 분류 목록으로 바뀜
   - 원인: syncSide가 가운데 즐겨찾기 유지를 「그 항목이 즐겨찾기에 있나」로만 판단
   - 수정: renderMid가 가운데 목록을 띄운 보기를 `data-view`에 남김. 가운데가 즐겨찾기이고 `data-view=all`(전체 보기에서 띄움)이면 즐겨찾기 여부와 상관없이 유지. 즐겨찾기 보기에서 띄운 경우는 예전대로(즐겨찾기 항목일 때만 유지)
2. 더 보기로 96개 펼친 뒤 상세 → 뒤로 가면 48개로 초기화
   - 원인: renderList가 매번 shown = STEP(48)으로 시작, 펼친 개수를 기억하지 않음
   - 수정: 목록에서 다른 주소로 이동하기 직전(saveListPlace) 펼친 개수·스크롤 위치를 그 목록의 history.state(swnShown·swnY)에 남김. renderList는 swnShown이 있으면 그 개수로 시작, popstate 뒤 swnY로 스크롤. 필터·검색을 바꾸면(writeQuery) 예전처럼 처음 개수로

## 작성자 점검
- app.js node --check 통과, 항목 321개 문제 []. 화면 재현은 전담 테스터 몫(주인님 지시)

## 재검수 요청 범위
- R1 실패 두 재현(전체 보기 → 미즐겨찾기 두 단 레이아웃 상세 → 가운데 즐겨찾기 유지 / 더 보기 96 → 65번째 북마크 버튼 상세 → 뒤로 → 96개·직전 카드 위치)
- 회귀: 즐겨찾기 보기에서 상세·뒤로, 분류 목록 상세, 하단 링크 양방향, 별 즉시 반영, 키보드 초점, 3폭 넘침, 상세 321, R5 저장 화면, 필터·검색 바꾸면 48개부터

## 하지 않은 것
- 화면 검수, 커밋(공용 index.lock), 빌드, 배포, 운영 DB

## 12-16 운영 상태 정정 (Codex-master msg_53e65ff4250f)
- 운영 표 ui_dict_favorites는 13번 승인으로 이미 생성·권한 확인 완료. SQL 재실행 금지
- 공식 운영 = v2.08 R5 dpl_4Q1B9x7jX3T7jSGYYBnsAT3ntNGv. v2.09의 복귀 기준도 이것(v2.07 아님)
- v2.09: Vercel 운영 빌드 1회 + programs 카탈로그 1행(version v2.09) 주인님 승인 확인 뒤 GT1 단일 순번. 지금은 후보 동결·검수 결과 수락, 접수 없음
- v2.08 운영 인증 읽기·실제 쓰기·분리 연결 검증은 별도 후속
