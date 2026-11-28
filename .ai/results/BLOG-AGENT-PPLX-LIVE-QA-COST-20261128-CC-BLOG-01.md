# [역할: blog] 에이전트 퍼플렉시티 실호출 검수 — 금액 자료 (2026-11-28, Claude-subblog CC-BLOG-01)

- 목적: v2.33(비용 상한 `2d56204b1`) 배포 뒤 주인님께 실호출 검수 재승인을 받기 위한 금액 정리.
- 실호출 0/4. 이 문서는 읽기·계산만 했고 비용은 0이다.
- 이전 근거: `.ai/handoffs/CC-BLOG-01-TRANSFER-20261128/scratch/pplx-cost-basis-20261128.md`(Master `msg_5c2617ce4e72`). 이번에 시도 1의 빈칸을 채웠다.

## 1. 이번에 새로 확인한 공식 근거 (2026-11-28 읽음)

- `docs.perplexity.ai/docs/agent-api/effort` — `effort: "fast"`의 구성
  - 모델 `openai/gpt-6-luna`, 대체 모델 `openai/gpt-5.6-luna`
  - max_steps 1, 도구는 `web_search`(`search_type: "fast"`)만
  - 「Make at most one tool call before concluding」, `service_tier` "priority"
- `docs.perplexity.ai/docs/agent-api/models` — 100만 토큰당 단가(272k 이하 구간)
  - gpt-6-luna: 입력 $0.10, 출력 $0.50
  - gpt-5.6-luna: 입력 $0.20, 출력 $1.20
- `docs.perplexity.ai/getting-started/pricing`
  - priority 등급은 표시 토큰 단가의 2배
  - Fast Search $0.001/회, fetch_url $0.0005/회
  - 「Output tokens already include reasoning tokens」
  - Agent API는 요청당 요금 없이 토큰 + 도구 요금
- `api-reference/agent-post` — `max_output_tokens`는 「실행 전체 출력 예산」이고, 우리 요청은 2000으로 지정한다.
- **문서에 없는 것:** 끊긴(incomplete) 실행의 토큰 과금 여부. 아래 계산은 과금된다고 보고, 출력 상한 안에서 잡았다.

## 2. 시도별 금액 (비용 상한 코드 기준: 재시도 0, 출력 상한, 끊긴 답변은 정리 전에 멈춤)

가정은 다음과 같다.
- 입력은 1자를 1토큰으로 잡는다.
- Agent 1단계는 생성 2번(도구 호출 + 마무리)으로 보고 입력을 2번 센다.
- 검색 결과 10건 포함 입력은 최대 약 10,000토큰으로 본다.

| 시도 | Perplexity 쪽 | 계산 | 금액 |
|---|---|---|---|
| 1 기본(Agent API fast) | 빠른 검색 1회 + 토큰 | $0.001 + 입력 20k×$0.20/M + 출력 2k×$1.00/M (priority 2배) | 약 $0.007. 대체 모델로 갈 때 약 $0.014 |
| 2 Tier 0 `glm-5.3-flash` | Search + Orchestrator | 이전 근거 | 약 $0.0075 |
| 3 Tier 1 `gpt-5-nano` | Search + Orchestrator | 이전 근거 | 약 $0.0063 |
| 4 Tier 2 `claude-opus-5-5` | Search + Orchestrator | 이전 근거. 추론 토큰이 상한을 넘을 수 있음 | 약 $0.085. 출력 2배 가정 시 약 $0.125, 그 이상은 상한 없음 |

정리 AI(시도마다 1회, 실패하면 다음 공급사)는 다음과 같다.
- gpt-4o-mini(입력 $0.15·출력 $0.60/M): 입력 17k + 출력 4,096 → 약 $0.005. 정상이면 이 값만 든다.
- 최악(셋 다 시도·과금): 약 $0.108. Gemini·Claude 단가는 대리값이다.
- Perplexity 답변이 끊기면 이제 정리 단계로 가지 않으므로 정리 비용은 0이다.

## 3. 4회 합계와 선택지

| 안 | 시도 | 정상 | 최악 | 입증 가능 여부 |
|---|---|---|---|---|
| A. 원래 계획 4회 | 1·2·3·4 | 약 $0.13 | 약 $0.59 | ✗ opus 추론 초과분 상한 없음, 정리 대리 단가 |
| B. opus 빼고 3회 | 1·2·3 | 약 $0.04 | 약 $0.35 | △ 정리 3사 최악값이 대부분 |
| **C. opus 빼고 3회 + 시험 계정 정리 키를 OpenAI 하나만** | 1·2·3 | 약 $0.04 | **약 $0.05** | ○ 모든 항목이 공식 단가와 상한으로 계산됨(끊긴 실행 과금만 문서 미기재, 상한 안에 포함) |
| D. C + opus 1회를 별도 승인 | C + 4 | 약 $0.13 | 약 $0.18 + 추론 초과분 | opus만 「상한 없음」 명시 승인 |

- **권고:** C안. 최대 약 $0.05로 승인하고, opus(Tier 2)는 필요하면 D안으로 따로 묻는다.
- **C안의 사람 조치:** 시험 계정 `buylifemall@naver.com`의 정리 키를 OpenAI만 남기는 것. 키 조작은 주인님 판단이고, 시험 뒤 원래대로 되돌린다.
- **환율:** 1달러 1,400원으로 잡으면 C안 최대 약 70원, A안 최악 약 830원이다.

## 4. 재개 순서 (v2.33 배포 뒤)

1. v2.33 배포를 확인한다. 운영 앱 트리가 `a67cf858`이고 DB가 v2.33인지 본다.
2. 주인님께 위 안 중 하나를 고르시게 하고 금액 승인을 받는다.
3. Master를 거쳐 CX-QA-01에 재배정한다. 정정 절차는 `msg_84d7088b5d0d`를 따르고, 끝나면 기본 방식으로 되돌린다.
4. 결과를 이 파일 아래에 붙이고 Master께 보고한다.
