# UI사전 v2.08 R5 — 즐겨찾기 저장 경합 두 반례 보완 (Claude-class, 2026-12-16)

배정: Codex-master msg_6d9ba878ecbc, Codex-devmaster msg_f68b589e9255 (GT1 msg_aed06fceb7e8). 기준 검수 harness/live/CODEX-TEST-UI-DICT-V208-R4.md (sha256 d5a66d07…).

## 고정 입력
- 기준: R4 소스 f5f85995c3339aef04edbc29eba564ce91b6dbfe, 트리 2d8f6994. `git -c core.autocrlf=false archive` + shell.html 버전 표기 v2.04→v2.08 두 곳 → R4 목록 9f44feaa…와 55/55 일치 확인 뒤 수정
- 후보 폴더(메인 PC): `D:/PDS/_tmp/claude-class/UI-DICT-V208-R5/screen-word-note` (Dev에서는 `\\GT1_MEGA\d\PDS\_tmp\claude-class\UI-DICT-V208-R5\screen-word-note`)
- 비교용 R4 사본: 같은 폴더의 `r4-base-screen-word-note`
- 목록 `CANDIDATE-V208-R5-SHA256.txt` 55개, 목록 SHA-256 `8029cbb71fa6222d2421c33f8a72d066743fb41e7ef213b55ab17613db9de32a`
- R4 목록 대비 바뀐 파일 1개: `app/api/favorites/route.ts` 17eaec46… → f912656f… (`r5.diff`)
- 마이그레이션 그대로 `62c94d29a0b75cded512b857bd73b70e9b8032fc92e403d8bcc60d6dd86846c5` (SQL 변경 없음)
- app.js 변경 없음(R4 화면은 저장 때 항상 at을 보냄: 모르면 null)

## 고친 것 (route.ts PUT)
1. 같은 표식 동시 저장: 새 updated_at을 `nextAt(at) = max(지금, 이전 at + 1ms)`로 정함. 서버 시계가 같은 밀리초여도 새 표식이 이전 표식보다 반드시 커서, 먼저 쓴 저장이 표식을 바꾼 뒤 같은 표식으로 온 나머지는 `update … where updated_at = at`에서 0행 → 409. (PostgreSQL READ COMMITTED에서 두 번째 UPDATE는 행 잠금 뒤 WHERE를 다시 비교)
2. 표식 없는 요청(R4 전 화면): 예전 upsert(덮어쓰기)를 없애고 at=null과 같은 「새로 넣기만」. 줄이 이미 있으면 23505 → 409(지금 목록·at 반환). 줄이 없으면 넣기 200
- 나머지(권한·같은 출처·JSON·slug 검증·400/415/503·GET 응답 형태) 그대로

## 작성자 점검 (합성, 독립 검수 아님)
- 타입 검사: 루트 typescript로 `tsc -p tsconfig.json --noEmit` 오류 0 (격리 폴더 위에 루트 node_modules 정션을 잠시 붙였다가 뗌, tsbuildinfo는 목록에서 뺌)
- `nextat-check.mjs` (route.ts에서 nextAt을 그대로 읽어 실행): 같은 밀리초 고정 .123 → .124, 마이크로초 at .123456 → .124, 시계가 뒤처짐 → 이전+1ms, 이전 없음·잘못된 값 → 지금. 모두 이전 표식보다 엄격히 큼

## NOT_RUN (독립 검수 몫)
- R4 재검수 하네스(CODEX-TEST-UI-DICT-V208-R4-SYNC.mjs)로 두 반례 재현 → 409 확인, 기존 통과 흐름(지연·새로고침·탭·오프라인·대기 표시·계정 분리) 회귀
- 격리 PGlite 등 실제 PostgreSQL에서 timestamptz 왕복·조건부 UPDATE·동시 트랜잭션
- 화면 검수, 운영 DB, 빌드, 배포, v2.09

## 하지 않은 것
- 공용 파일·공용 스테이징·커밋(공용 index.lock 잔존), 운영 DB, 배포
