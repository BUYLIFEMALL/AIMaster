# MOV-SHOTS-YT-SAVE-LOG — 결과 (CC-MOVIE-01, 2026-11-21)

- 배정: Master msg_4575c7dd0672 (주인님 「다음 작업 진행해」). 검수: CX-QA-01.
- 고정 SHA: `33471bf65` (점유 `c63008126`).

## 바꾼 것
- `shots/src/lib/youtube/memberAccount.ts`: 공용 YouTube 계정 저장 실패 기록 `console.error(..., error)` → `console.error(..., sharedSaveFailureLog(error))`.
  인스타 A3의 `sharedSaveFailureLog`(`src/lib/instagram/connectError.ts`)를 그대로 재사용 — 기록은 `{code:"shared_save_failed", dbCode: SQLSTATE 5자리 | "other"}`만, 오류 객체·문구·상세·힌트·입력값(토큰) 없음.
- 반환·재시도·계정 연결 동작 그대로(예전처럼 실패해도 throw/return 없음, 저장 호출 인자 불변).
- YouTube 콜백(`src/app/api/youtube/callback/route.ts`)은 기록 줄이 없고 고정 오류 코드만 주소에 실어 변경 없음.

## 시험
- 전용 `shots/tests/ytSaveLog.test.mjs` 3개: 도우미 기록이 고정 한 줄뿐(소스 고정) · 저장 경로 동작 유지 · 같은 호출 모양 센티넬 미노출(23514 → dbCode, 비정상 code/Error → other).
- shots 전체 56/56, `tsc --noEmit` 0.

## 남은 것
- 미배포. v1.52 포함 여부는 검수 뒤 Master 판정(로컬 빌드 재실행 안 함 — v1.52 고정 범위 f96032e4c 빌드는 별도 통과).
- `sharedSaveFailureLog`가 instagram 모듈에 있음 — 공용 위치로 옮기는 것은 범위 밖(필요하면 별도).
