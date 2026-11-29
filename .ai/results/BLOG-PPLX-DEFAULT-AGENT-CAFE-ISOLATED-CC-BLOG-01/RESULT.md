# BLOG-PPLX-DEFAULT-AGENT-CAFE-ISOLATED — 결과 (CC-BLOG-01 Claude-subblog)

- 날짜: 2026-11-29
- 근거: 주인님 결정 「수동만 먼저」와 진행 지시. Master에는 `msg_4d929b937494`로 전달했습니다.
- 범위: `naver-cafe-poster` 한 앱. 회원 화면의 **수동 수집**(`searchPerplexityManually`) 기본 분기(설정 없음, 「현재 방식」 `sonar`)만 공식 Agent API로 바꿨습니다.
- 예약 수집(`searchPerplexityTrending`, 회원 cron-job.org 30초 제한)은 기존 Sonar 요청을 그대로 둡니다.
- 하지 않은 것: 공유 제품·공용 문서 수정, API 실호출, 빌드, 배포, DB, 회원 키 접근은 모두 0입니다.

## 1. 사전 확인

- 0번 고지: `NOTICE`, `public/ai.txt`, `public/robots.txt`가 모두 있었습니다.
- 점유: `docs/ACTIVE_WORK.md`와 `.ai/FILE_OWNERSHIP.md`에 이 앱을 잡고 있는 항목은 없었습니다. 공유 작업본에도 이 앱의 커밋하지 않은 변경이 없었습니다.
- 공유 `src/lib/ai/collector.ts`는 제출 전에 작업 파일과 HEAD가 모두 `8d527cc1`로 같았습니다.

## 2. 후보

- 격리 위치: `D:/PDS/_tmp/BLOG-PPLX-DEFAULT-AGENT-CAFE-ISOLATED` (GT1)
- 기준: 공유 HEAD `a390bdd04`, 앱 트리 `3d7e965c`. 격리 기준 커밋은 `27bfb82`이고 앱 트리가 같습니다.
- 후보 커밋: `ba8e25e`, 앱 트리 `3d7e965c` → `2d1fcc28`
- 패치: `candidate.patch` 234줄, sha256 `7d6e1fdd15a7accf4c2cb3ae7f5842621e7a96ab2cc2f3b298adc3d8980edd69`, CR 0
- 바뀐 파일: 정확히 2개, +158/−5

| 파일 | 후보 blob | 변경 |
|---|---|---|
| `src/lib/ai/collector.ts` | `5dfb9029` | 수동 기본 분기만 `/v1/agent` 1회로 바꾸고 `readManualAgentReport`를 추가(+87/−1) |
| `tests/perplexity-manual.test.cjs` | `f7c49f30` | 기본 응답을 주소별로 나눔(`/v1/agent`이면 Agent, 그 밖은 기존 Sonar), 수동 기대값 2곳 갱신, 새 시험 3개(+71/−4) |

- 공유 HEAD `6a1c9674e`(앱 트리는 같은 `3d7e965c`)에서 `git apply --check`가 통과했습니다.

## 3. 같은 점과 다른 점

- **ai-auto-blog v2와 같은 점**:
  - 요청: `effort: "fast"`, `instructions`(기존 시스템 프롬프트), `input: "주제: …"`, `max_output_tokens: 2000`
  - 출처 규칙: 검사, 중복 제거, 10개 제한, 번호 지키기, annotations 대체
  - 결과: 답변 글 끝에 「출처:」를 붙인 문자열. 이 앱도 정리 AI에 문자열 하나를 넘깁니다.
- **이 앱에 맞춘 점**:
  - 끊김·실패·빈 답변은 이 앱의 `emptyManualResponse`(맥락 `sonar`, code `upstream`)로 던집니다. 화면(`candidates.ts`)은 `PerplexityRequestError`일 때만 문구를 그대로 보여 주기 때문입니다. 일반 `Error`로 던지면 「글감 수집 결과를 확인하지 못했습니다…」로 바뀌어 끊김 안내가 사라집니다.
  - 요청은 기존 `requestPerplexity`와 `manualResponse`를 그대로 씁니다. 그래서 제공자 오류 분류와 본문 숨김도 기존 그대로입니다.
- **예약 수집**: `requestSonar` 함수와 `searchPerplexityTrending`, `scheduledSource/engine.ts`는 diff에 없습니다. 기존 시험 「the actual scheduled engine keeps its Sonar request, draft and legacy failure behavior」가 바꾸지 않은 채로 후보 판에서도 통과합니다.

## 4. 기존 동작 보존 근거

- **회원 키 경로**: `resolveApiKey`(perplexity → openai 순서), 회원 일치 검사(`x-expected-member`), 키 없음 안내는 diff에 없습니다. 관련 시험(키 순서, 회원 불일치 시 효과 0)이 통과했습니다.
- **모델 선택**: 「검색만」(`/search`)과 「검색 + 모델」(`/orchestrator/v1/chat/completions`, 모델 검사) 분기는 그대로입니다. 기존 시험이 바꾸지 않은 채로 통과했습니다.
- **오류 처리**: 403은 `forbidden`, 401은 `auth`이고 제공자 본문과 키를 드러내지 않습니다. 호출은 1회입니다.
- **저장 경계**: 끊김·실패·빈 답변에서 정리 0, 저장 0, 화면 새로고침 0입니다. 회원에게 보이는 안내 문구도 확인했습니다.

## 5. 합성 검증 (API 실호출 0, 네트워크 0)

- 후보 판: `tests/perplexity-manual.test.cjs` 10개와 `tests/perplexity-manual-screen.test.cjs` 4개, 합계 14/14 통과, 건너뜀 0. jsdom은 `AIMASTER_JSDOM_PATH`로 지정했고, 이 앱의 `tests` 폴더에는 이 두 파일만 있습니다.
- 기준 판: 같은 두 파일에서 7개 + 4개가 통과했습니다.
- 대조(수집 코드만 기준 판):
  - 수동 수집 시험 10개 중 Agent 관련 5개가 실패했습니다.
  - 예약 수집, 회원 검사, 검색 분기, 모델 목록 시험 5개는 기준과 후보 모두 통과했습니다.

## 6. 확인하지 못한 위험

1. 실제 API는 부르지 않았습니다. 배포 뒤 실계정으로 수동 기본 수집 1회를 확인해야 하며, 비용은 회원 본인 키로 듭니다.
2. 타입 검사(tsc)와 빌드는 하지 않았습니다. 맥 독립 검수 때 확인해야 합니다.
3. 같은 회원이라도 수동 수집(Agent)과 예약 수집(Sonar)의 결과 형식이 잠시 다릅니다. 예약 수집 전환은 응답 시간(cron-job.org 30초)을 확인한 뒤 별도 1건으로 진행합니다.
4. 공용 설정 이름 「현재 방식(Sonar Pro, 기본)」은 모든 앱 전환 뒤 함께 고칩니다.
5. 출력 상한 2000에 걸리면 끊김 안내로 멈춥니다.
