# BLOG-PPLX-DEFAULT-AGENT-WP-ISOLATED — 결과 (CC-BLOG-01 Claude-subblog)

- 날짜: 2026-11-29
- 근거: 주인님 진행 지시와 카페 정책 결정(「수동만 먼저」). Master에 착수를 알림(`msg_4d929b937494`). 사전 비교 `msg_b8acb1a38cf0`.
- 범위: `wp-blogger-auto` 한 앱. Perplexity 기본 수집(설정 없음, 「현재 방식」 `sonar`)을 공식 Agent API로 바꾸는 최소 후보입니다.
- 한 것: 격리 사본에서 후보만 만들었습니다.
- 하지 않은 것: 공유 제품·공용 문서 수정, API 실호출, 빌드, 배포, DB, 회원 키 접근은 모두 0입니다.

## 1. 사전 확인

- 0번 고지: `NOTICE`, `public/ai.txt`, `public/robots.txt`가 모두 있었습니다.
- 점유: `docs/ACTIVE_WORK.md`와 `.ai/FILE_OWNERSHIP.md`에 수집 코드를 잡고 있는 항목은 없었습니다.
- 공유 작업본:
  - `wp-blogger-auto/docs` 아래에 다른 세션이 커밋하지 않은 문서 변경 3개와 그림 2개가 있습니다. 제 대상 경로가 아니라 손대지 않았습니다.
  - 공유 `src/lib/collector/collector.ts`는 제출 전에 작업 파일과 HEAD가 모두 `d2c03775`로 같았습니다.

## 2. 후보

- 격리 위치: `D:/PDS/_tmp/BLOG-PPLX-DEFAULT-AGENT-WP-ISOLATED` (GT1)
- 기준: 공유 HEAD `67a27abdb`, 앱 트리 `4d7ebeea`. 격리 기준 커밋은 `7bffc12`이고 앱 트리가 같습니다. `git -c core.autocrlf=false archive`로 꺼냈습니다.
- 후보 커밋: `81c8dbd`, 앱 트리 `4d7ebeea` → `70d5ea36`
- 패치: `candidate.patch` 307줄, sha256 `b274e9c2f149dd301b985b47f145725390676cd21d607182814c833bad118755`, CR 0
- 바뀐 파일: 정확히 3개, +236/−14

| 파일 | 후보 blob | 변경 |
|---|---|---|
| `src/lib/collector/collector.ts` | `129e27e4` | 기본 분기를 `/v1/agent` 1회로 바꾸고 `readAgentReport`를 추가(+87/−11) |
| `tests/collector.test.mjs` | `0acc5950` | CO05의 가짜 응답과 주소 기대값을 Agent 형식으로 갱신(3줄) |
| `tests/perplexity-agent-default.test.mjs` | `7b3bc1ae` | 새 시험 8개 |

- `package.json`은 바꾸지 않았습니다. `npm test`가 `tests/*.test.mjs`를 모두 돌리므로 새 시험이 자동으로 포함됩니다.
- 공유 HEAD `9d92c5625`(앱 트리는 같은 `4d7ebeea`)에서 `git apply --check`가 통과했습니다.

## 3. ai-auto-blog v2(488a40dda)와 같은 점과 다른 점

- **같은 점**: 요청 내용과 응답 읽기 규칙이 같습니다.
  - 요청: `effort: "fast"`, `instructions`, `input: "주제: …"`, `max_output_tokens: 2000`, temperature와 model 없음
  - 출처 규칙: URL 파서로 읽히는 http/https 주소만, 같은 주소 1번, 최대 10개. 제공자 번호를 지키고, 번호가 없거나 겹치면 빈 번호를 씁니다. `search_results`가 없으면 annotations를 씁니다.
  - 중단 규칙: `incomplete`는 끊김 안내, `failed`와 빈 답변은 오류로 멈춥니다.
- **다른 점**: 이 앱은 결과를 `{ text, citations }`로 돌려주고, 출처를 글감의 `source_urls`로 따로 저장합니다(`service.ts` 174~178줄).
  - 그래서 출처를 글 끝 「출처:」로 붙이지 않고 `citations` 배열로 돌려줍니다. 순서는 번호 순입니다.
  - 정리 AI에 넘기는 `rawText`는 답변 글만입니다. 예전 Sonar 응답의 `text`, `citations` 구성과 같습니다.
- ai-auto-blog 사본이 아니라 따로 짠 코드(차이 937줄)라서 패치를 그대로 옮기지 않고 이 앱 구조에 맞춰 새로 썼습니다.

## 4. 기존 동작 보존 근거

- **회원 키 경로**: 기존 `postPerplexity(path, apiKey, body, context, fetchImpl)`를 그대로 쓰고, 60초 제한과 `cache: "no-store"`도 그대로입니다. `service.ts`의 회원 키 조회(`getMemberKey`)와 키 없음 안내는 바꾸지 않았습니다(CO05의 키 없음 400, 외부 호출 0 통과).
- **모델 선택**: 「검색만」(`/search`)과 「검색 + 모델」(`/orchestrator/v1/chat/completions`) 분기, 모델 검사(`validatePerplexityModel`), 설정값은 diff에 없습니다. 새 시험 8번이 두 분기의 주소, 모델, 결과를 확인합니다.
- **오류 처리**: 제공자 오류는 기존 `'sonar'` 맥락의 `PerplexityRequestError`로 분류합니다. 401은 `auth`, 402는 `balance`이고 호출은 1회입니다. 새 응답 상태(끊김·실패·빈 답변)는 일반 오류로 던져 `service.ts`의 기존 catch가 응답합니다.
- **저장 경계**: 끊김·실패·빈 답변에서 정리 호출 0, 저장 0인 것을 확인했습니다. 끊김은 안내 문구가 응답에 그대로 나갑니다.

## 5. 합성 검증 (API 실호출 0, 네트워크 0)

- 후보 판 `tests/*.test.mjs` 전체: 97/97 통과, 실패·건너뜀 0(기존 89 + 새 8).
- 대조(수집 코드만 기준 판):
  - 새 시험 파일: 불러오기 단계부터 실패합니다(새 함수 없음).
  - 고친 CO05: 12개 중 1개가 실패합니다.
  - 나머지 77개: 기준과 후보 모두 통과합니다.
- 실행 환경: 격리 사본에 `node_modules`가 없어서 QA 전용 해석 도우미 `_qa/shared-resolve.mjs`를 썼습니다. 제품이 아니고 git 제외 목록에 있습니다.
  - 동작: `module.registerHooks`로 못 찾은 패키지만 공유 `wp-blogger-auto/node_modules`에서 읽기만 합니다. CommonJS 쪽은 `NODE_PATH`로 같은 위치를 지정했습니다.
  - junction과 복사는 없습니다.
  - 실행 명령: `node --conditions=react-server --import ../_qa/shared-resolve.mjs --import <공유 tsx> --test tests/*.test.mjs`

## 6. 확인하지 못한 위험

1. 실제 API는 부르지 않았습니다. 응답 형태는 공식 문서와 `naver-blog-agent`·`ai-auto-blog` 기준의 합성 응답으로만 확인했습니다. 배포 뒤 실계정 기본 수집 1회가 필요하며, 비용은 회원 본인 키로 듭니다.
2. 타입 검사(tsc)와 빌드는 하지 않았습니다. 맥 독립 검수 때 확인해야 합니다.
3. 출처 번호와 본문 표시: 답변 글 안의 `[n]` 표시는 제공자 번호를 따릅니다. 제공자 번호가 1부터 이어지지 않으면(예: 1, 3) `citations` 배열 위치와 글 안 번호가 어긋날 수 있습니다. 예전 Sonar는 배열 위치가 곧 번호였습니다. 저장되는 출처 주소 자체는 정확합니다.
4. 화면: 수집 화면 안내 문구는 「Sonar」라는 이름이 없어 그대로 맞습니다. 공용 설정 이름 「현재 방식(Sonar Pro, 기본)」은 모든 앱 전환 뒤 함께 고칩니다.
5. 출력 상한 2000에 걸리면 끊김 안내로 멈춥니다. 예전에는 상한이 없었습니다.

## 7. 다음 단계

1. Master 검토 → 맥 독립 검수(패치 적용 뒤 `npm test`, tsc) → 정확히 3경로 공유 반영 → 미배포 등록
2. `naver-cafe-poster`: 주인님 결정대로 회원 화면 수동 수집(`searchPerplexityManually`) 기본 분기만 전환합니다. 예약 수집 `searchPerplexityTrending`은 Sonar 그대로 두고, 응답 시간 확인 뒤 별도 1건으로 합니다.
