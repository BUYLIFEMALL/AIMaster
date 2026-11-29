# BLOG-PPLX-DEFAULT-AGENT-TISTORY-ISOLATED — 결과 (CC-BLOG-01 Claude-subblog)

- 날짜: 2026-11-29 · 배정 Master `msg_8b95921ac2d7` · 검수 CX-MASTER-01
- 범위: `tistory-auto-blog` 한 앱. Perplexity 기본 수집(설정 없음, 「현재 방식」 `sonar`)을 공식 Agent API로 바꾸는 최소 후보입니다.
- 한 것: 격리 사본에서 후보만 만들었습니다.
- 하지 않은 것: 공유 제품·공용 문서 수정, API 실호출, 빌드, 배포, DB, 회원 키 접근은 모두 0입니다.

## 1. 사전 확인

- 0번 고지: `tistory-auto-blog/NOTICE`, `public/ai.txt`, `public/robots.txt`, `extension/NOTICE` 네 파일이 모두 있었습니다. 고칠 것은 없었습니다.
- 역할 지침: `docs/roles/blog.md`를 확인했습니다.
- 진행 중 작업과 점유: `docs/ACTIVE_WORK.md`와 `.ai/FILE_OWNERSHIP.md`에 티스토리 수집 코드나 Perplexity 시험을 잡고 있는 항목은 없었습니다.
- 공유 작업본: 시작할 때와 제출 전 두 번 확인했습니다. 티스토리 앱에 커밋하지 않은 변경이 없었고, 공유 `utils/ai/collector.ts`는 작업 파일과 HEAD가 모두 `e0ad7ba2`로 같았습니다.

## 2. 후보

- 격리 위치: `D:/PDS/_tmp/BLOG-PPLX-DEFAULT-AGENT-TISTORY-ISOLATED` (GT1)
- 기준: 공유 HEAD `e4750d624`, 앱 트리 `86d50849`. 격리 기준 커밋은 `14003ed`이고 앱 트리가 같습니다. `git -c core.autocrlf=false archive`로 꺼냈습니다.
- 후보 커밋: `3298038`, 앱 트리 `86d50849` → `e30deb25`
- 패치: `candidate.patch` 492줄, sha256 `75c5ce1fb3ec63b8abff37804f2b0b10f894ea059db4c33ceda6593f7725197b`, CR 0
- 바뀐 파일: 정확히 5개, +336/−32

| 파일 | 후보 blob | 변경 |
|---|---|---|
| `utils/ai/collector.ts` | `9c352bc0` | 기본 분기를 `/v1/agent` 1회로 바꾸고 `readAgentReportText`를 추가(+95/−14) |
| `tests/perplexity-agent-default.test.cjs` | `957ace88` | 새 시험 13개. `ai-auto-blog` 시험과 같은 blob |
| `tests/perplexity-flow.test.cjs` | `096ad594` | 기본 방식 기대값을 Agent 형태로 갱신 |
| `tests/perplexity-errors.test.cjs` | `609b029f` | 성공 시험 기대값을 Agent 형태로 갱신 |
| `package.json` | `d3deb0fa` | `test:perplexity`에 새 시험 1개 추가 |

- 공유 HEAD `fde913d7e`(티스토리 앱 트리는 같은 `86d50849`)에서 `git apply --check`가 통과했습니다. 공유 작업본에는 쓰지 않았습니다.

## 3. ai-auto-blog v2(488a40dda)와 비교한 근거

- 티스토리 `collector.ts`의 Perplexity 부분은 `488a40dda^`의 `ai-auto-blog` 판과 같습니다. 두 파일의 차이 15줄은 모두 Perplexity와 관계없는 곳입니다.
  - OpenAI 정리 모델 `STRUCTURE_MODEL`과 `openAIGenerationParams`
  - 연도 보정 `sanitizeYear`
  - 주석
- 그래서 `488a40dda`의 `collector.ts`와 시험 변경을 경로 이름만 바꿔 적용했습니다. 줄 위치만 6줄 밀렸습니다.
- 수집 코드와 시험의 바뀐 줄(+/− 줄)을 `488a40dda`와 비교한 결과 완전히 같았습니다.
- 다른 점은 `package.json` 하나뿐입니다. 티스토리는 `test:perplexity-errors` 대신 `test:perplexity` 스크립트를 씁니다.
- `collector.ts`는 공용 사본 등록부(`scripts/check-shared-modules.mjs`)에 없습니다. 등록된 `perplexityModels.ts`는 바꾸지 않았습니다.

## 4. 기존 동작 보존 근거

- **회원 키 경로**: `perplexityPost(path, apiKey, body, context)` 호출 방식은 그대로이고, 기본 분기도 같은 `apiKey`를 넘깁니다. 라우트(`app/api/candidates/perplexity/route.ts`)의 회원 일치 검사와 키 조회는 바꾸지 않았습니다.
- **모델 선택**:
  - 「검색만」(`search`)과 「검색 + 모델」(`search_model`, `/orchestrator/v1/chat/completions`) 분기, 모델 확인(`check.ok`), 저장 설정값은 diff에 없습니다.
  - 설정값 `sonar`도 그대로입니다. 기본 분기에서 보내는 내용만 Agent 형식으로 바뀌었습니다.
- **오류 처리**:
  - 제공자 오류는 기존처럼 `perplexityPost`의 `'sonar'` 맥락으로 분류합니다. 시험에서는 401이 인증 오류로 분류되는 것을 확인했습니다.
  - 새 응답 상태 처리: `failed`는 「답변을 만들지 못함」 오류, `incomplete`는 끊김 안내, 빈 답변은 기존 문구 「Perplexity가 빈 응답을 반환했습니다.」를 그대로 씁니다. 세 경우 모두 정리·저장 전에 멈추고, 자동으로 다시 부르지 않습니다.
- **격리와 저장 경계**: 라우트 시험에서 끊김이 나면 정리 호출 0, 저장 0인 것을 확인했습니다. 계정 전환 격리와 회원 화면 게이트 시험(`member-screen-gate`, `collect-draft`)도 통과했습니다.
- **비용 상한**: 한 번 수집할 때 Agent 1회, `effort: "fast"`, `max_output_tokens` 2000입니다. `naver-blog-agent`, `ai-auto-blog`와 같은 값입니다.

## 5. 합성 검증 (API 실호출 0, 네트워크 0)

- Perplexity 묶음(`test:perplexity` 6개 파일): 62/62 통과, 건너뜀 0. jsdom은 `AIMASTER_JSDOM_PATH`로 다른 폴더 사본을 지정했습니다.
- 앱 시험 35개 파일 전체: 344/344 통과, 실패·건너뜀 0.
  - 처음에는 5개가 실패했습니다. 원인은 격리 환경이었습니다. 옆 폴더 `naver-blog-seo-studio`와 공용 `scripts`가 없었고, ESM 시험은 `NODE_PATH`로 `typescript`를 찾지 못했습니다.
  - 이 다섯 파일은 `collector.ts`를 쓰지 않고, 기준 판에서도 같은 5개가 실패했습니다.
  - 그래서 HEAD의 두 폴더를 읽기 전용 참고용으로 격리 사본 옆에 꺼내 두고(git 제외 목록에 등록, 후보에 포함 안 됨), `typescript` 패키지만 복사한 뒤 다시 돌렸습니다. junction은 만들지 않았습니다.
- 대조 시험: 수집 코드만 기준 판으로 되돌리면 관련 시험 3개 파일 35개 중 16개가 실패했습니다. 새 시험이 이번 변경을 실제로 검사한다는 뜻입니다. 확인한 뒤 후보 판으로 복원했습니다.

## 6. 확인하지 못한 위험

1. 실제 API는 부르지 않았습니다. 실제 Agent 응답 형태(`output`, `search_results`, `status`)는 공식 문서와 `naver-blog-agent`·`ai-auto-blog` 기준을 따른 합성 응답으로만 확인했습니다. 배포 뒤 실계정으로 기본 수집을 1회 확인해야 하며, 비용은 회원 본인 키로 듭니다.
2. 타입 검사(tsc)와 빌드는 하지 않았습니다. Sub 격리 사본에는 전체 `node_modules`가 없습니다. 같은 변경이 `ai-auto-blog`에서는 맥 tsc 0이었지만, 티스토리에서도 맥 독립 검수 때 확인해야 합니다.
3. 화면 문구는 그대로입니다. 설정 이름 「현재 방식(Sonar Pro, 기본)」은 공용 사본이라 모든 앱을 바꾼 뒤 함께 고치고, 안내 화면 `app/guide/page.tsx:63`의 「기본 Sonar」와 `app/candidates/page.tsx:88` 주석도 남아 있습니다. `ai-auto-blog` 때와 같은 판단입니다. 실제 동작과 이름이 잠시 어긋납니다.
4. 출력 상한 2000에 걸리면 끊김 안내로 멈춥니다. 예전 Sonar는 상한이 없었으므로, 긴 주제에서는 「주제를 좁혀 다시」 안내를 받는 회원이 생길 수 있습니다.

## 7. 다음 단계 제안

1. 맥 독립 검수: 이 패치를 공유 HEAD의 격리 사본에 적용한 뒤 `test:perplexity`, 전체 시험, tsc를 돌립니다.
2. Master가 공유 반영을 지시하면 정확히 5개 경로만 반영하고, 공용 대기표와 개선 기록에 미배포로 등록합니다.
3. 다음 앱은 `wp-blogger-auto`와 `naver-cafe-poster`입니다. 기본 분기 구조를 먼저 비교하겠습니다.

## 8. 보완판 v2 (2026-11-30, 맥 독립 반례 msg_b586eb57a562, Master msg_65ee86a48e1a)

- 반례: 맥 독립 검수에서 Agent 응답이 다음 세 경우일 때도 `output_text`가 있으면 그대로 본문으로 넘겼습니다(부분 답변이 정리·저장될 수 있음).
  - `status: "in_progress"`
  - 알 수 없는 상태 값
  - 상태 없음
- 보완: `readAgentReportText`가 명시적 `status: "completed"`만 통과시킵니다.
  - 순서: `failed`는 실패 안내, `incomplete`는 끊김 안내(기존 그대로) → 빈 답변은 「빈 응답」(기존 그대로) → 글이 있어도 `completed`가 아니면 새 문구 `PERPLEXITY_NOT_COMPLETED_MESSAGE`(「Perplexity 답변이 완료 상태로 오지 않아 글감으로 정리·저장하지 않았습니다…」)로 멈춥니다.
  - 기존 시험의 빈 응답·잘못된 응답 기대값은 바꾸지 않았습니다.
- 유지한 것: 회원 본인 키, 1회 호출, `effort: "fast"`, `max_output_tokens` 2000, 재시도 0, 「검색만」·「검색 + 모델」 분기.
- 기존 후보 `3298038`은 그대로 두고, 격리 갈래 `v2-completed-only`에 커밋 `e4687f6`을 올렸습니다. 앱 트리는 `605eae03`입니다.
- 제품·시험 파일과 전후 blob:

| 파일 | 이전 후보 `3298038` | v2 `e4687f6` | 변경 |
|---|---|---|---|
| `utils/ai/collector.ts` | `9c352bc0` | `6c505483` | +5(새 문구 상수, completed 검사 1줄) |
| `tests/perplexity-agent-default.test.cjs` | `957ace88` | `3a71b66b` | +38(반례 3종: 응답 읽기, 수집 1회·재시도 0·키 비노출, 라우트 정리 0·저장 0) |

- 패치:
  - `candidate-v2-incremental.patch`(3298038→e4687f6): sha256 `1a97b8b156c6811715d1244f3a7c5b5bd0f73f9941c21e5a8de94fe24678ce54`
  - `candidate-v2-cumulative.patch`(기준 14003ed→e4687f6, 5경로 +379/−32): sha256 `bf5d10b1f94cabb10dbd20205161fe14b8db445be7abd35cb93423a990b1711c`
  - 누적 패치는 공유 HEAD `21abf67dd`(티스토리 앱 트리는 같은 `86d50849`)에서 `git apply --check`가 통과했습니다.
- 시험(API 0):
  - 이전 후보 코드: `perplexity-agent-default` 16개 중 새 반례 3개만 실패(13 통과)
  - v2: `test:perplexity` 묶음 65/65, 앱 시험 35개 파일 344+3 = 347/347, 건너뜀 0
- 검수용 최소 의존(새로 설치한 것 없음):
  - `NODE_PATH`를 공유 `tistory-auto-blog/node_modules`로 지정(`typescript`·`react` 등 CommonJS 시험용)
  - `AIMASTER_JSDOM_PATH`를 `ai-work-workspace/node_modules/jsdom`으로 지정(`collect-draft` 화면 시험)
  - 전체 35개 파일을 돌릴 때만 필요한 것: 공유 HEAD의 `naver-blog-seo-studio/`와 `scripts/`를 격리 사본 옆에 둘 것(읽기 전용, 후보에 포함 안 됨), ESM 시험 `home-topics`용 `typescript` 패키지 복사본
- 같은 패턴이 있는 다른 앱(수정하지 않음, 파일·줄만):

| 앱 | 위치 | 상태 |
|---|---|---|
| `ai-auto-blog`(공유 반영 `488a40dda`, 미배포) | `utils/ai/collector.ts:366-367` | failed·incomplete만 막고 completed 확인 없음 — 같은 반례 |
| `naver-blog-agent`(공유 HEAD, 운영 v2.33) | `src/lib/collector.ts:245-246` | 같음(failed·incomplete만) |
| `blog-keyword`(공유 HEAD) | `src/lib/collector/collector.ts:223` | **failed만 막음 — incomplete(끊긴 답변)도 통과** |
| `naver-blog-seo-studio`(공유 HEAD) | `lib/collector/collector.ts:223` | **failed만 막음 — incomplete도 통과** |
| `wp-blogger-auto` 격리 후보 `81c8dbd` | `src/lib/collector/collector.ts:244-245` | failed·incomplete만, 같은 반례 |
| `naver-cafe-poster` 격리 후보 `ba8e25e` | `src/lib/ai/collector.ts:365-366` | failed·incomplete만, 같은 반례 |

  `blog-keyword`와 `naver-blog-seo-studio`가 운영에 반영됐는지는 이번에 확인하지 않았습니다.

## 9. 같은 패턴 6곳 영향표 (2026-11-30, Master msg_cae9644b7564 — 표만 유지, 제품 변경·반영 없음)

운영 입력은 저장소 기록(배포·운영 맞추기 커밋)으로만 판단했습니다. 운영 DB와 배포 산출물은 직접 열지 않았습니다.

| 앱 | 운영 입력(판단 근거) | 후보 입력 | 상태 검사 위치 | 변경 영향 |
|---|---|---|---|---|
| `naver-blog-agent` | **운영 v2.33에 포함**(release `606c82981`, 공유 `2d56204b1`) | 없음 | `src/lib/collector.ts:245-246` | in_progress·알 수 없음·상태 없음 + 글이 있으면 정리·저장 가능(운영 중) |
| `blog-keyword` | **운영 v1.14 기준으로 맞춘 코드**(`b8d282ea2` 「reconcile shared source with v1.14 production」) — 운영에 있을 가능성 높음, 직접 확인 안 함 | 없음 | `src/lib/collector/collector.ts:223` | failed만 막음. **incomplete(끊긴 답변)도 정리·저장 가능** |
| `naver-blog-seo-studio` | **운영 v2.31 기준으로 맞춘 코드**(`105dd74eb` 「reconcile shared source with v2.31 production」) — 운영에 있을 가능성 높음, 직접 확인 안 함 | 없음 | `lib/collector/collector.ts:223` | failed만 막음. **incomplete도 정리·저장 가능** |
| `ai-auto-blog` | 운영 v1.93에는 없음(Agent 전환 `488a40dda`는 미배포) | 공유 반영 `488a40dda` | `utils/ai/collector.ts:366-367` | 배포하면 같은 반례가 운영에 들어감 |
| `wp-blogger-auto` | 운영은 옛 Sonar | 격리 `81c8dbd` | `src/lib/collector/collector.ts:244-245` | 반영 전 보완 필요 |
| `naver-cafe-poster` | 운영은 옛 Sonar | 격리 `ba8e25e` | `src/lib/ai/collector.ts:365-366` | 반영 전 보완 필요 |

- 위 세 곳(에이전트·키워드·SEO)은 실제 회원 수집에 영향이 있을 수 있습니다. 끊기거나 덜 만들어진 답변이 글감으로 저장될 수 있습니다.
- 보완 방법은 티스토리 v2 `e4687f6`과 같은 1줄 검사(+ 키워드·SEO는 incomplete 검사 1줄)입니다. 착수는 Master 지시를 기다립니다.
