# Threads 포스팅 자동화 — Perplexity 17경로 격리 고정·합성 검수 (CC-SNS-01, 2026-11-28)

배정: Codex-master msg_fd1045a4638d. 검수 Codex-mactest. 새 API 실제 호출·공용 파일·운영·빌드·비용 0. INSTA는 별도 대기(손대지 않음).

## 1. 고정본
- 운영 기준 `2fb899f11`(앱 트리 `022aea50c1aa9cf12d8fef3350bba8ed7226b718`, 운영 배포 `dpl_2UpSg6n1wieYU4sWE7ZYQTejMtsa` 125/125 일치)
- + 공유 HEAD 블롭 그대로 17경로(`files.txt`) → 앱 트리 `11a9dab499aa5859fae5456de712934d871f3068`
- + 새 합성 시험 1개 `tests/perplexity-models-status.test.cjs`(blob `ae12684ebc448bb0b2f9deba443cc54c26d38dd9`) → **확정 앱 트리 `2a5d2f69d79dce6646f39fb5491f0cb1060e6d9e`**
- 패치 `threads_perplexity_candidate.patch` sha256 `e954a74930c710c93a867a68680a7295932e56ee303183a98df403326fd25a18`(18파일), `2fb899f11`에 apply --cached로 같은 트리 재현
- 프로그램 코드(src) 변경 0, `version.ts` v1.37 그대로(배포 때 올림)

## 2. 시험
| 항목 | 결과 |
|---|---|
| `tsc --noEmit` | 0 |
| 기존 시험 3파일(가상 화면 jsdom 없이) | 13 중 12 통과·1 건너뜀(화면 시험 jsdom 없음) |
| 같은 시험 + jsdom 연결(`AIMASTER_JSDOM_PATH`=ai-work-workspace 설치본 읽기, 새 설치 0) | **19/19** |
| 새 합성 시험 포함 전체 | **28/28** |

## 3. 검수 범위별
- **기존 보호 유지**: 바뀐 src 파일에서 권한·캐시·본인 키·회원 조건 줄 삭제 0, 보호 줄 수 운영본과 동일(candidates page 4·settings 1·actions 14), 서버 작업 5개 모두 `requireProgramAccess()`로 시작.
- **모델 선택**: 설정 없음 → 원래 Sonar 요청 그대로, 검색·선택 모델은 선택한 주소만 호출, 빈 검색이면 모델·후보 생성 전 중단, 다른 회원·다른 앱 설정 불러오지 않음(화면 6개).
- **401·403**: 기본 수집 경로 401=키 인증·재발급·설정, 403=API 프로젝트 권한(구독·잔액 단정 없음, 원문 비노출). 새 모델 목록 주소: 401→401 auth · 403→403 forbidden(프로젝트) · 402 등급 명시→tier · 402 이유 없음→tier_or_balance · 429→429 · 500→502, 모두 `private, no-store`·원문 비노출·회원 본인 키만, 권한 없음/키 없음이면 외부 호출 0, 연결 실패 502.

## 4. 변형 검증
| 변형 | 실패 수 |
|---|---|
| 수동 선택 모델 무시(항상 sonar-pro) | 1 |
| 모델 목록 회원 확인 제거 | 1 |
| 모델 목록 이용 권한 확인 제거 | 1 |
| 공용 분류에서 403을 401로 | **기존 시험 0(공백)** → 새 시험 추가 후 1 |
| 모델 목록 응답에 업체 원문 붙이기 | 6 |
- 발견: 기본 수집 경로는 `candidates.ts`가 상태 403을 직접 보고 자체 문장을 내서 공용 분류를 거치지 않음. 공용 분류(`perplexityErrors.ts`)의 403 처리는 새 모델 목록 주소에서만 결과를 바꾸는데 기존 시험이 없었다 → 새 시험으로 보완. 프로그램 동작은 정상(코드 수정 불필요).

## 5. 남은 일
Codex-mactest 독립 검수 → 빌드 1회(주인님 승인·Master 순번) → 운영 v1.38·DB 버전. 화면 시험 실행 시 jsdom 경로(`AIMASTER_JSDOM_PATH`) 필요.

## 증거
`files.txt`, 패치, 새 시험 사본, `logs/`(tsc·tests·tests-jsdom·models-status·tests-final·mut-*·mut2-*). 공유 폴더 변경 0, 정션 해제.
