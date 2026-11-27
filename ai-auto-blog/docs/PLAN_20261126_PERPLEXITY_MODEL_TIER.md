# PLAN 2026-11-26 — Perplexity 모델 선택·등급 제한 복구 (PPLX-TIER)

- 작성: [역할: blog] Claude(Blog) CC-BLOG-01(윈도우)
- 출처: 주인님 직접 요청 → Tester 인계 `msg_b274f608e04b` → 주인님 「A안 먼저」(2026-11-26) → Master 배정 `BLOG-PPLX-TIER-A`(`msg_92b26dfd6c81`, 13개 프로그램 중 ai-auto-blog 첫 적용)
- 상태: 1차 A·보완 완료, **③ S1~S6 로컬 구현·모의 종단 검증 완료(2026-11-26, 미배포)** — 다음은 Mac 독립 검수 → 실계정 검수(별도 승인) → 배포(별도 승인). 유료 호출·운영 쓰기·배포·다른 프로그램 편집 0.

## 1. 지금 상태 (코드 읽기, 수정 전)

**사이드바 계정 표시 수정 점유(2026-11-27).** Codex-master가 `BLOG-SIDEBAR-AUTH-STALE-EMAIL`의 유일한 작성자로 Codex(Blog) `CC-BLOG-01`을 등록한다. 대상은 `ai-auto-blog/app/_components/BlogSidebar.tsx` 한 경로다. 기준 blob `b7615a41356d26392106ed3eb72160b42cd7dd9c`, 기대 blob `71455fde703b9090f7741a8b8ae6e4aadb917362`, 고정 패치 SHA-256 `1fe94efc62d0077738cf3090d6140ceb0c1c1cae221b65589b846367afe20c0e`. 공용 표의 기존 변경을 보존하며 착수 직전 다른 작성자·파일 상태·기준을 재확인한다. 정확한 한 경로 결과 커밋을 제출한 뒤 점유 해제를 기록한다. 실계정 확인과 배포는 별도다.

**사이드바 점유 해제.** 공유 반영 `cbe775cf89ac4b1cecccf6ef972457ac54d422b7`의 한 경로와 기대 blob을 확인했다. 담당은 점유를 해제했다(`msg_5db1c679361a`). 기준 근거는 MacMini 독립 정적 검수와 담당의 격리 합성·Edge 결과다.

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

## 4-1. 보완(Master msg_45e63faeeb37) — 결정 사항

- **② 빠른 검색은 단독 출시하지 않는다.** ③의 한 단계(검색 자료 수집)로만 들어간다.
- **설정 왕복 입력 복원(구현함)**: 새 `utils/collectDraft.ts` — 「설정에서 Perplexity 확인하기」를 누를 때 이 탭의 sessionStorage에 회원별 키(`aiab.collectDraft.<회원 id>`)로 방식·주제·카테고리를 보관, 같은 회원이 후보 화면에 돌아오면 한 번 채우고 지운다. 다른 회원이 열면 모든 초안 삭제, 30분 경과·형식 다름·모르는 방식은 버림, 정상 수집 뒤 삭제. 저장소를 못 쓰면 조용히 건너뜀. 복원 뒤 자동 수집 0(회원이 다시 「수집」).
- **등급 판정 보강(구현함)**: 402 본문에 「requires usage tier <숫자>」가 있을 때만 등급 거부. 「usage tier」 단어만 있는 잔액 안내(예: higher usage tier 구매 권유)는 잔액으로 분류.

## 4-2. ③ 모델 선택 → 호환 API 호출: 단계별 로컬 범위(mock 검증, 실계정·유료·배포 0)

**붙는 제공자 제품**: Perplexity **Orchestrator API**(`POST /orchestrator/v1/chat/completions`, `model`은 전체 ID 예 `perplexity/glm-5.3`, 결과 `choices[0].message.content`). Orchestrator에는 웹 검색 옵션이 문서에 없으므로 **검색은 Search API(`POST /search`)로 먼저 받고**, 그 결과(제목·주소·요약·날짜)를 선택 모델에 넣어 「72시간 화제 정리」를 만든다. 정리된 글은 지금처럼 회원 OpenAI 구조화 → 후보 저장으로 이어진다. 기본값은 현재 Sonar 그대로(설정 안 바꾼 회원은 동작·요청 바이트 동일).

| 단계 | 내용 | mock 검증 |
|---|---|---|
| S1 ✅ | 모델·최소 등급 허용 목록(`utils/ai/perplexityModels.ts`): 공식 표 전체 ID 49개(Tier 0 12·Tier 1 32·Tier 2 5)·가격·확인 날짜 2026-11-26·근거 주소, 화면 묶음 「Tier 0」/「Tier 1 이상」(Tier 2 모델은 이름 옆 「Tier 2 이상 필요」), 접근 보장 아님 안내, `validatePerplexityModel`(접두사 없음·오타·미지원 = 명시적 설정 오류, 조용한 대체 없음), `validatePerplexitySetting`(저장 설정 없음만 Sonar) | `tests/perplexity-models.test.cjs` 5개: 공식 ID·등급 고정 대조, 묶음·Tier 2 표기, 안내 문구, 모델·설정 검증 |
| S2 | 설정 Perplexity 카드: 「검색 방식」(현재 방식 Sonar=기본 / 검색 + 선택 모델) + 모델 선택(등급 묶음 표시). 저장은 기존 `contentModels.ts`처럼 브라우저 | 저장·복원·모르는 값 처리, 기본값이면 요청 본문에 새 필드 없음 |
| S3 | 「내 키로 사용 가능 모델 확인」 버튼 → 서버가 회원 본인 키로 `GET /orchestrator/v1/models`(공식: 「그 사용 등급이 부를 수 있는 모델」). **목록에 있어도 조직·프로젝트 API 접근 설정이 막을 수 있어 실제 호출 보장이 아님** — 「등급상 가능」으로만 표시. 회원별로만 보관(다른 회원과 공유·서버 캐시 없음) | 목록 대조, 401/402/403 분류 재사용, 원문 미노출 |
| S4 | S3가 402/403·빈 목록이면 원인을 단정하지 않는다(가입 크레딧만·등급 부족·조직/프로젝트 접근 설정·잔액 중 무엇인지 문서로 구분 불가). 안내: 「이 키로는 모델 선택을 확인하지 못했습니다 — Perplexity 등급·크레딧·프로젝트 API 설정을 확인하거나, 검색만(Search API) + 지금처럼 OpenAI 정리로 계속」 + 그 선택지(모델 칸은 비활성이 아니라 「확인 안 됨」 표시) | 목록 실패 시 검색만 선택지 노출, 모델 호출 0 |
| S5 | collector 모드: `sonar`(지금) / `search`(Search만 → OpenAI 정리) / `search_model`(Search → Orchestrator 모델 → OpenAI 정리). 서버가 허용 목록 재검사 | 모드별 주소·본문, 실패 시 다음 단계 호출 0·저장 0, 응답 1회만 |
| S6 | 오류·재시도: 같은 분류 재사용. 429만 「Retry-After 뒤 다시」 안내(자동 재시도 0), 키·잔액·등급·권한은 설정 링크(+설정 왕복 복원), 모델 404는 「모델 목록 다시 확인」 | 각 코드별 안내·자동 재호출 0 |

**가격 안내(선택 칸 아래, 공식 표 2026-11-26 확인)**: Search API 성공 요청당 표준 $5/1천 건, 빠른(fast) $1/1천 건, 실패·429는 과금 없음. 모델은 토큰 단가(예 Tier 0 `perplexity/glm-5.3` 입력 $1.40·출력 $4.40 / 100만 토큰, `glm-5.3-flash` $0.15·$0.50). 검색과 모델은 같은 크레딧 잔액에서 각각 차감. `GET /orchestrator/v1/models` 호출 자체의 과금 여부는 문서에 없음 → S3 실계정 검수 때 확인.

**수동 재시도 조건**: 회원이 「수집」을 다시 누를 때만. 429는 안내 시간 뒤, 키·잔액·등급·권한은 설정에서 고친 뒤(입력 복원됨), 모델 404는 모델 확인 뒤. 결과가 불확실한 요청(시간 초과)은 자동으로 다시 보내지 않는다.

**S2~S6 로컬 구현 결과(2026-11-26, Master msg_af77ea257874, 미배포)**

| 단계 | 구현 | 위치 |
|---|---|---|
| S2 ✅ | 설정 Perplexity 카드 「글감 검색 방식」(현재 Sonar 기본 / 검색만 / 검색+선택 모델) + 「정리 모델」(Tier 0 / Tier 1 이상 묶음, Tier 2 모델은 「Tier 2 이상 필요」, 모델별 가격) + 방식별 비용 안내. 브라우저 저장 `ai-auto-blog:perplexity-setting`, 저장 전 검사(잘못된 값 저장 안 함), 모델을 고르기 전에는 저장하지 않음 | `components/settings/PerplexityPreference.tsx`, `app/settings/ApiKeyRow.tsx`, `utils/ai/perplexityModels.ts` |
| S3 ✅ | 「내 키로 사용 가능 모델 확인」 → `GET /api/perplexity/models`(회원 본인 키로 `GET /orchestrator/v1/models` 1회, `private, no-store`, 저장·공유 없음). 「이 키 목록에 있음/없음」 표시, 목록에 없는 모델을 고르면 경고(선택은 막지 않음 — 목록은 호출 보장이 아니므로) | `app/api/perplexity/models/route.ts` |
| S4 ✅ | 목록 확인이 거절(401/402/403)되거나 빈 목록이면 「원인은 단정할 수 없습니다(사용 등급·크레딧·조직 또는 프로젝트의 API 접근 설정)」 + 「검색만으로 바꾸기」 버튼. 「가입 크레딧만」이라고 단정하는 문구 없음 | 같은 카드 |
| S5 ✅ | `searchPerplexityTrending(topic, key, setting?)`: 설정 없음·sonar = 지금 Sonar 요청과 바이트 동일 / search = `POST /search`(query, max_results 10, recency week) 결과를 정리용 원문으로 / search_model = 검색 → `POST /orchestrator/v1/chat/completions`(선택 모델, 검색 자료만 근거). 선택 모델은 어떤 요청보다 먼저 검사(접두사 없음·오타·미지원 = 설정 오류, 요청 0). 검색 결과 0건이면 모델 호출 전 중단. 후보 라우트가 화면이 보낸 저장 설정을 다시 검사해 잘못되면 400 `setting`(제공자 요청·구조화·저장 0). 후보 화면은 저장 설정이 있을 때만 `perplexitySetting`을 보내고, 잘못된 저장값이면 요청 없이 설정 안내 | `utils/ai/collector.ts`, `app/api/candidates/perplexity/route.ts`, `app/candidates/page.tsx` |
| S6 ✅ | 오류 분류 보강: Orchestrator 경로의 이유 없는 402 = `tier_or_balance`(등급·잔액 단정 안 함), 「requires usage tier N」 402 = `tier`, 404 `Invalid model` 문장도 `model`, 403은 「사용 등급과 별개로 조직·프로젝트 API 사용 권한·접근 설정」 안내, 저장 설정 오류 = `setting`(400). 모든 실패는 한 번만 보내고 자동 재시도·자동 다른 모델 대체 없음, 원문·키는 화면·로그에 없음. 키·잔액·등급·권한·설정 오류는 설정 링크(+입력 복원) | `utils/ai/perplexityErrors.ts` |

**회원별 저장 보완(2026-11-26, Master msg_614e378ebc2d)**: 같은 브라우저에서 회원 A의 유료 모델 선택을 회원 B가 이어받던 문제(전역 키) 수정. 저장 키를 `ai-auto-blog:perplexity-setting:<회원 id>`로 바꾸고, 설정 페이지가 로그인 확인한 회원 id를 Perplexity 카드까지 전달(회원 id 없으면 카드 미표시·읽기/쓰기 0), 회원이 바뀌면 카드의 선택·목록 확인 결과를 비우고 늦게 온 목록 응답은 버림. 후보 화면은 로그인 확인한 회원 id로만 읽고, 요청 직전 현재 로그인 회원이 같을 때만 보냄(다르면 요청 0·새로고침 안내). 소유자를 모르는 예전 공용 키 값은 적용·이관하지 않음. 회원 B 첫 설정 없음 → 지금 Sonar, A 재로그인 → A 값만 복원, 유료 모델은 명시 저장 전 사용 0.

**요청 회원 일치 확인(2026-11-26, Master msg_e93e638ed8fa)**: 화면이 확인한 회원 id를 요청 머리글 `x-expected-member`로 보내고(주소·본문·로그·응답에 없음), 서버가 키 조회·외부 호출 전에 서버 인증 회원과 직접 비교(`utils/expectedMember.ts`). 수집 POST는 저장 설정(새 방식)을 보낸 요청이면 머리글 필수·일치 필수, 설정 없는 예전 Sonar 요청은 머리글을 보냈을 때만 비교(호환). 새 GET 모델 목록은 머리글 필수·일치 필수. 어긋나면 409 `member_mismatch` + 「계정이 바뀌었습니다, 새로고침, 입력은 그대로」 — 키 조회·Perplexity/OpenAI 호출·저장 0.

**후보 화면 계정 전환 정리(2026-11-26, Master msg_0250056eceab · Mac msg_07fa4c7f41f0 반례 2건)**: 새 `utils/memberScreenGate.ts`(주인 회원 추적: first/keep/switch/logout + 작업 표(ticket)). 후보 화면이 `onAuthStateChange`를 구독(해제 포함)해, 실제 회원 id가 바뀌거나 사용자가 없어질 때만 후보·카테고리·선택·입력·결과·NewsBlur 표시를 모두 비우고(`resetScreen`) 새 회원 자료만 한 번 조회, 로그아웃은 기존 로그인 화면 이동. 같은 회원 토큰 갱신·설정 왕복은 그대로(본인 초안 유지). 콜백 안에서는 판단만 하고 auth 호출·대기는 다음 차례(setTimeout)로 미뤄 재진입을 피함. 후보·카테고리·NewsBlur 조회, 수집 결과, 이동·삭제 결과는 시작 때 받은 작업 표가 지금 회원과 같을 때만 화면에 반영(늦은 A 응답은 B 화면에 안 들어감). 쇼츠 검색은 회원별로 새로 만듦(`key={userId}`). POST 머리글·서버 검증·자동 수집 0 유지.

**초기 인증 응답과 최신 이벤트 순서(2026-11-26, Master msg_b1eef0fe9d9c · Mac msg_00db92c73aac)**: 처음 getUser 조회는 `beginInitial()` 표와 `acceptInitial()`로 대조 — 조회 중 인증 이벤트가 오면 늦은 결과(회원 진입·로그인 이동 모두)를 버리고(stale) 이벤트 결정을 따른다. 이벤트의 first(초기 조회보다 먼저 온 회원)도 진입시키고, 아직 아는 회원이 없는데 사용자도 없으면 anonymous → 로그인 이동(그사이 회원이 확인됐으면 이동 안 함). 같은 회원 토큰 갱신은 keep. 검증된 최신 회원만 한 번 진입·조회.

**빠른 로그아웃·다른 회원 로그인 사이 초기화(2026-11-26, Master msg_7c0e0a98edba · Mac msg_993c0c5a7d65)**: 화면에 실제로 그려진 회원(`markDisplayed`)을 따로 기억하고, 뒤로 미룬 인증 처리는 실행 시점 상태로 `planAfterAuth`(reset·redirect·enter)를 계산. 초기화 책임을 로그인 이동과 분리 — 그려진 회원이 지금 회원·들어갈 회원과 다르면 무조건 먼저 초기화, 로그인 이동은 아는 회원이 없을 때만, 진입은 최신 ticket일 때만. enterMember도 다른 회원 자료가 남아 있으면 요청·표시 전에 초기화.

**모의 종단 시험**(`tests/perplexity-flow.test.cjs` 12개): 설정에서 모델 선택·저장 → 후보 화면 입력(주제·카테고리) 보관 → 설정 다녀와 복원 → 「수집」 → 라우트 → 실제 요청 주소·본문(`/search` query, Orchestrator model, 회원 본인 키) → 구조화 1회·저장 1회(주제·카테고리) → 저장 설정을 지우면 다시 Sonar 요청. 외부 호출 0.

**출처·예약 동작 유지**: 후보 저장 형식(`source_type='perplexity'`, `source_input`=주제, 카테고리)은 그대로이고, Perplexity 수집에는 예약 기능이 없어 영향 없음.

**S1에서 함께 확인한 공식 FAQ 사항(다음 단계 반영)**: ① 402는 FAQ상 「등급 부족」으로 설명되고 잔액 부족 형식은 문서에 없음 — 1차 A의 「usage tier 숫자 없는 402 = 잔액」 분류는 Sonar 경로 기준이며, Orchestrator 경로에서는 「등급 또는 잔액」으로 함께 안내하도록 S6에서 조정 ② 없는 모델 ID는 HTTP 404 「Invalid model …」이고 Chat Completions 형식에는 `model_not_found` 코드가 없음 — S5/S6에서 404+「Invalid model」 문구도 model로 분류 ③ 접두사 없는 ID가 가장 흔한 실패(`gpt-6-luna` ✗ / `openai/gpt-6-luna` ✓) — S1 검증이 제공자 요청 전에 막음 ④ 403은 ZDR 제외·조직 접근 설정·접근 제한·안전 식별자 차단 등 여러 원인 ⑤ Orchestrator는 제공사(OpenAI 등) 키를 받지 않고 Perplexity 키·크레딧만 사용.

**실계정 검수(별도 승인 필요)**: 가입 크레딧만 / Tier 0 / Tier 1 / Tier 2 계정에서 S3 목록·S4 안내·S5 호출 각 1회.

## 5. 자동화 기준(처음 설정·매일 조작·동의)

- 1차 A: 처음 설정 추가 0단계(기존 키 등록 그대로) · 매일 조작 추가 0번(실패했을 때만 설정 이동 1번) · 동의 0번.
- 설정 왕복 복원: 추가 단계 0 · 실패 후 설정 다녀오면 입력 재입력 0번.
- ③: 처음 설정 +2단계(검색 방식·모델 고르기, 「모델 확인」 1번; 기본값이면 0단계) · 매일 0번 · 동의 0번(선택 칸에 과금 안내).

## 6. 1차 검증 결과 (모의, 실제 호출 0)

- 새 `tests/perplexity-errors.test.cjs` 7개(분류 7종·문구에 원문 없음·등급 숫자는 읽은 것만·성공 경로 주소/모델/키 불변·실패 1회만 요청·로그에 원문/키 없음·route 실패 시 구조화/저장 0·성공 시 각 1회와 주제/카테고리 저장·화면 입력 보존/설정 링크/자동 재호출 없음) — 구현 전 실패 확인 → 7/7.
- ai-auto-blog 전체 `node --test tests/*.test.cjs` 311/311, `tsc --noEmit` 0, 바꾼 파일 ESLint 오류 0(경고 1 `userEmail` 미사용은 원래 있던 것).
- 배포: 작은 수정 → 다음 ai-auto-blog 배포 때 버전 +0.01과 함께(확장 변경 없음).
