# PLAN 2026-11-26 — Perplexity 모델 선택·등급 제한 복구 (PPLX-TIER)

- 작성: [역할: blog] Claude(Blog) CC-BLOG-01(윈도우)
- 출처: 주인님 직접 요청 → Tester 인계 `msg_b274f608e04b` → 주인님 「A안 먼저」(2026-11-26) → Master 배정 `BLOG-PPLX-TIER-A`(`msg_92b26dfd6c81`, 13개 프로그램 중 ai-auto-blog 첫 적용)
- 상태: **1차(A: 오류 분류·후보 화면 복구) 로컬 구현·모의 검증 완료**(아래 §6). **2차(모델·검색 방식 선택) 설계 — Master 확정 대기.** 유료 호출·운영 쓰기·배포·다른 프로그램 편집 0.

## 1. 지금 상태 (코드 읽기, 수정 전)

| 위치 | 수정 전 |
|---|---|
| `utils/ai/collector.ts` `searchPerplexityTrending` | `POST https://api.perplexity.ai/chat/completions`, 모델 `sonar-pro` 고정, 회원 본인 키. 실패하면 `(${status}) ${응답 원문}`을 오류 문구에 그대로 붙여 화면에 노출 |
| `app/api/candidates/perplexity/route.ts` | 모든 실패를 HTTP 500 `{error}`. Perplexity 실패 시 OpenAI 구조화·후보 저장은 일어나지 않음(유지) |
| `app/candidates/page.tsx` | 실패 문구만 빨간 글씨. 주제·카테고리는 지워지지 않음(유지) |
| `app/settings/ApiKeyRow.tsx` | Perplexity 키 등록만, 모델 선택 없음 |

## 2. 공식 문서 확인 (2026-11-26, docs.perplexity.ai)

- **Sonar(`/chat/completions`)**: 「Sonar Chat Completions support ended on September 27, 2026」 — 동기 요청은 모델별로 **Agent API 요청으로 자동 변환되어 계속 동작**(agent-api/migrate-from-sonar). 전체 Sonar 모델 목록과 **모델별 등급 제한은 문서에 없음**.
- **사용 등급**: 누적 크레딧 구매액 기준 Tier 0 $0 / Tier 1 $50+ / Tier 2 $250+ / Tier 3 $500+ / Tier 4 $1,000+ / Tier 5 $5,000+, 한번 오르면 내려가지 않음(admin/rate-limits-usage-tiers).
- **Orchestrator 모델**(`GET /orchestrator/v1/models`, 응답은 「그 조직 등급이 부를 수 있는 모델만」, 등급 전용 필드 없음):
  - Tier 0: `xai/grok-4.7`·`4.6`·`4.5`, `google/gemini-3.8-flash`·`3.7-flash`·`3.6-flash`·`3.5-flash`·`3.5-flash-lite`, `perplexity/glm-5.3`·`glm-5.3-flash`·`deepseek-v4-pro-0813`·`kimi-k3`
  - Tier 1+: OpenAI 전 모델, `google/gemini-4-neon`·`gemini-4-hydrogen`, Anthropic 대부분(sonnet·haiku·opus-4.x)
  - Tier 2+: `anthropic/claude-opus-5`·`opus-5-5`·`fable-5`·`fable-5-1`·`fable-5-2`
- **Agent API `GET /v1/models`**: 등급별 선별 여부는 문서에 없음.
- **Search API**(`POST /search`): 모델 없음, 결과 `results[]`(title·url·snippet·date). 성공 요청당 과금 표준 $5/1K, `search_type: "fast"` $1/1K, 토큰 과금 없음, 실패·429는 과금 없음. Tier 0 사용 가능 여부는 명시 없음(속도 한도는 전 등급 공통).
- **가입 크레딧**: 60일 만료. **가입 크레딧만으로는 Agent API·Orchestrator API를 열 수 없음**.
- **오류**: 401 `invalid_api_key` / Orchestrator 등급 부족은 **HTTP 402 + 「requires usage tier N or higher, and your organization is on tier M」** / 잔액 부족 402의 형식은 문서에 없음 / 403 「Your organization does not have access to this model.」 / 404 `model_not_found` / 429 `request_rate_limit_exceeded`·`Retry-After`.
- **과금 경계**: Search API(요청당)와 Orchestrator(모델 토큰)는 같은 크레딧 잔액에서 각각 차감. 함께 쓸 때 별도 규칙은 문서에 없음(각각 적용).

## 3. 1차 A — 오류 분류·후보 화면 복구 (구현함)

- 새 `utils/ai/perplexityErrors.ts`: `classifyPerplexityError(status, body)` → `auth`(401·invalid_api_key) / `tier`(**402이면서 본문에 「usage tier」가 명시된 경우만**, 숫자가 있으면 필요·현재 Tier 추출) / `balance`(그 밖의 402) / `forbidden`(403) / `rate_limit`(429) / `model`(404 model_not_found) / `upstream`(그 밖). 문구는 원문 없이 코드별 고정 문장, 등급 숫자는 읽어낸 것만. 화면용 상태는 의미별 고정(401·402·403·429·502).
- `collector.ts`: 실패 시 `PerplexityRequestError`를 던짐(원문은 분류에만 쓰고 문구·로그에 넣지 않음, 로그는 상태·코드만). 자동 재호출 없음. **성공 경로(주소·`sonar-pro`·회원 키)는 그대로.**
- `route.ts`: 분류된 실패는 `{error, code}`와 해당 상태로. 실패는 자료 수집 단계에서 멈추므로 OpenAI 구조화·후보 저장으로 넘어가지 않음(시험으로 고정).
- `candidates/page.tsx`: 오류 코드가 키·잔액·등급·권한이면 「입력한 주제와 카테고리는 그대로 남아 있습니다. 설정에서 Perplexity 확인하기」 링크. 주제·카테고리는 지우지 않고, 다시 실행은 회원이 「수집」을 누를 때만.
- **레거시 Sonar에 Orchestrator 등급을 붙이지 않음**(등급 문구는 제공자가 명시한 402에서만).

## 4. 2차 — 모델·검색 방식 선택 (설계, Master 확정 대기)

**선택 위치**: 설정의 Perplexity 카드(주인님 요청). **저장**: 이 프로그램의 기존 방식(`utils/ai/contentModels.ts` — 설정 화면 플랫폼별 모델 선택을 브라우저에 기억, 11-19 BLOG-20261119-MODELS)과 같게 → DB 변경 없음. 요청 본문에 실어 보내고 서버가 허용 목록으로 다시 검사(모르는 값은 기본값).

| 경로 | 무엇 | 장점 | 단점·과금 |
|---|---|---|---|
| ① 현재 방식(기본) | Sonar `sonar-pro` 그대로 | 기존 회원 동작·결과 불변 | 9/27 지원 종료 후 자동 변환 중 — 언제까지 동작할지 문서 보장 없음, 등급 정보 없음 |
| ② 검색만(Search API) **추천 후보** | `POST /search`(모델 없음) → 결과를 지금처럼 회원 OpenAI 키로 구조화 | 모델 등급 문제 자체가 없음, 요청당 $1(fast)~$5/1K로 저렴·예측 가능, 이미 있는 OpenAI 구조화 재사용 | Tier 0·가입 크레딧 사용 가능 여부 문서 미기재(실계정 1회 확인 필요), 「72시간 화제 정리」는 OpenAI 쪽 지시문으로 옮겨야 함 |
| ③ Search + Orchestrator 모델 | 검색 결과를 회원이 고른 Orchestrator 모델로 정리 | 등급별 모델 선택(주인님 원래 요청)에 가장 가까움 | 가입 크레딧만으로 열리지 않음, 검색·모델 토큰 각각 과금, 실제 목록은 회원 키로 `GET /orchestrator/v1/models`를 불러야 정확 → 실계정 검수 4종 필요 |

**등급 표시 원칙**: ③을 할 때만 Tier 0 / Tier 1+ / Tier 2+ 묶음을 표시하고, 실제 회원 키의 `GET /orchestrator/v1/models` 결과에 없는 모델은 비활성. ①②에는 등급 표시를 붙이지 않는다.

**다음 최소 로컬 범위 제안(확정 요청)**: ②만 추가 — 설정 Perplexity 카드에 「검색 방식」(현재 방식 Sonar Pro=기본 / 빠른 검색 Search API fast) 선택 + 브라우저 기억 + 요청 `perplexityMode` + 서버 허용 목록 + collector의 Search API 호출(결과 → 구조화용 텍스트) + 같은 오류 분류 재사용. **모의 검증**: 모드별 요청 주소·본문(기본은 지금과 바이트 단위 동일), 모르는 값→기본값, Search 결과 0건 처리, 실패 시 구조화·저장 0, 원문·키 미노출, 자동 재호출 0. ③은 그 뒤 별도(실계정 검수 승인 필요).

## 5. 자동화 기준(처음 설정·매일 조작·동의)

- 1차 A: 처음 설정 추가 0단계(기존 키 등록 그대로) · 매일 조작 추가 0번(실패했을 때만 설정 이동 1번) · 동의 0번.
- 2차 ②: 처음 설정 +1단계(검색 방식 고르기, 기본값이면 생략) · 매일 0번 · 동의 0번(과금 방식이 바뀌므로 선택 칸에 요청당 비용 안내).

## 6. 1차 검증 결과 (모의, 실제 호출 0)

- 새 `tests/perplexity-errors.test.cjs` 7개(분류 7종·문구에 원문 없음·등급 숫자는 읽은 것만·성공 경로 주소/모델/키 불변·실패 1회만 요청·로그에 원문/키 없음·route 실패 시 구조화/저장 0·성공 시 각 1회와 주제/카테고리 저장·화면 입력 보존/설정 링크/자동 재호출 없음) — 구현 전 실패 확인 → 7/7.
- ai-auto-blog 전체 `node --test tests/*.test.cjs` 311/311, `tsc --noEmit` 0, 바꾼 파일 ESLint 오류 0(경고 1 `userEmail` 미사용은 원래 있던 것).
- 배포: 작은 수정 → 다음 ai-auto-blog 배포 때 버전 +0.01과 함께(확장 변경 없음).
