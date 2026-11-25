# PLAN 2026-11-26 — Perplexity 모델 선택·등급 제한 복구 (PPLX-TIER, A안)

- 작성: [역할: blog] Claude(Blog) CC-BLOG-01(윈도우)
- 출처: 주인님 직접 요청 → Tester 인계 `msg_b274f608e04b` → 주인님 범위 결정 「A안 먼저」(2026-11-26 채팅)
- 상태: **플랜(코드 변경 0)**. Master 착수 승인 뒤 구현. B안은 A안 완료 뒤 별도 플랜.

## 1. 지금 상태 (코드 읽기)

| 위치 | 현재 |
|---|---|
| `utils/ai/collector.ts` `searchPerplexityTrending` | `POST https://api.perplexity.ai/chat/completions`, 모델 `sonar-pro` 고정. 실패하면 `(${status}) ${응답 원문}`을 오류 문구에 그대로 붙임 → 화면에 원문(계정 정보 가능) 노출 |
| `app/api/candidates/perplexity/route.ts` | 모든 실패를 HTTP 500 `{error}`로. Perplexity 실패 시 OpenAI 구조화·후보 저장은 일어나지 않음(유지할 장점) |
| `app/candidates/page.tsx` | 주제·카테고리 입력 → `/api/candidates/perplexity` 호출. 모델 선택 없음 |
| `app/settings/ApiKeyRow.tsx` | Perplexity 키 등록만 |

## 2. A안 범위

1. **모델 선택(글감 수집 화면)**: Perplexity 방식 입력 칸 옆에 모델 선택 — 허용 목록(서버와 화면이 같은 상수)만. 기본값은 지금과 같은 `sonar-pro`(기존 회원 동작 불변). 각 항목에 「필요 등급」 표시(Tier 0 가능 / Tier 1 이상 필요).
   - 허용 목록과 등급 표기는 **구현 첫 단계에서 공식 문서로 확정**한다(Sonar 계열: `sonar`, `sonar-pro`, `sonar-reasoning-pro` 후보). Orchestrator·Agent 전용 모델은 A안에 넣지 않는다(구형 Sonar 주소에 그대로 보내지 않음 — 인계서 지적).
   - 고른 값은 **브라우저에 기억**(`localStorage`, 실패해도 기본값) → 요청 본문 `model`로 전달. **DB 변경 없음.**
2. **서버 검사**: `route.ts`가 `model`을 허용 목록으로 검사(없거나 모르는 값이면 기본값, 다른 회원 값 없음). `searchPerplexityTrending(topic, key, model)`.
3. **오류 분기(응답 원문 미노출)**: 공용 형식 `{ error, code, status }`로 돌려주고 화면이 코드별 안내.
   - 401 → 키 인증 실패: 키 확인·재발급 후 설정에 다시 등록
   - 402 → 잔액 부족: Perplexity 결제·크레딧 확인(등급 문제로 말하지 않음)
   - 403 → 권한·설정: 키가 속한 API 프로젝트의 사용 권한 확인
   - 429 → 호출 한도: 잠시 뒤 다시
   - **모델 등급 제한**(제공자 응답이 모델 사용 불가·등급을 명시할 때만, 상태·오류 코드·짧은 키워드로 판정) → 「선택한 모델은 현재 계정 등급에서 쓸 수 없습니다」 + 쓸 수 있는 모델(허용 목록 중 Tier 0 가능 항목) 안내
   - 그 밖 → 「Perplexity 검색이 실패했습니다(상태 번호)」
   - 응답 본문은 서버 로그에도 앞부분만(키·계정 정보 없이) 남기고 화면에는 보내지 않는다.
4. **복구 UX**: 실패해도 주제·카테고리 입력값을 지우지 않는다. 등급 제한이면 모델 선택 칸을 강조하고 「모델 바꿔 다시 실행」 버튼. **사용자가 누르기 전에는 다른 모델로 자동 재호출하지 않는다**(유료).
5. **비활성화**: 등급 제한 오류를 한 번 받은 모델은 그 화면에서 「현재 계정에서 사용 불가」로 비활성(새로고침하면 초기화 — 서버 저장 없음).
6. 실패 시 OpenAI 구조화·후보 저장 0을 그대로 유지(시험으로 고정).

하지 않는 것(B안): Search API 이전, Orchestrator `GET /models` 등급별 목록, 심층 분석 모델 조합, 실계정 4종 유료 검수.

## 3. 바꿀 파일

| 파일 | 내용 |
|---|---|
| 새 `utils/ai/perplexityModels.ts` | 허용 목록·필요 등급·기본값·`pickModel()`·오류 분류 `classifyPerplexityError(status, bodyText)` (순수 함수) |
| `utils/ai/collector.ts` | `searchPerplexityTrending(topic, key, model)`, 실패 시 분류된 오류(`PerplexityRequestError{code,status}`)를 던짐, 원문 미포함 |
| `app/api/candidates/perplexity/route.ts` | 모델 검사·전달, 분류 오류는 알맞은 상태와 `{error, code}`로 |
| `app/candidates/page.tsx` | 모델 선택·등급 표시·코드별 안내·재실행 버튼·입력 보존 |
| 새 `tests/perplexity-model-tier.test.cjs` | 아래 시험 |

## 4. 시험(먼저 쓰고 실패 확인 → 구현, 모의만)

1. 허용 목록 밖 모델·빈 값 → 기본값, 허용 모델은 그대로 요청 본문 `model`에 실림(fetch 모의로 본문 확인).
2. 오류 분류: 401/402/403/429/모델 등급 제한/기타 → 각각 다른 코드, 문구에 응답 원문 표식이 없음.
3. route: Perplexity 실패 시 OpenAI 호출 0·후보 insert 0(가짜 DB), 성공 시 각 1회.
4. 화면 정적: 실패 뒤 주제·카테고리 setState 초기화 없음, 자동 재호출 코드 없음, 재실행은 버튼 클릭에서만.
5. 기존 시험 전체·tsc·ESLint.

## 5. 비용·배포·검수

- 개발·시험: 비용 없음(모의). 실제 Perplexity 호출 0.
- 실계정 검수(선택): 시험 계정 본인 Perplexity 키로 기본 모델 1회 — 하려면 그때 승인 요청.
- 배포: 작은 수정 → 다음 ai-auto-blog 배포 때 버전 +0.01과 함께(확장 변경 없음).
- 독립 검수: Mac 모의 검수(Master 조정).
