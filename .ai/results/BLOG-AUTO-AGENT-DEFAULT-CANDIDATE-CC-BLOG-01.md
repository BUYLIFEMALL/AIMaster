# BLOG-AUTO-AGENT-DEFAULT-CANDIDATE — AI 자동 블로그 기본 수집을 Agent API로 (격리 후보)

- 담당: Claude-subblog (CC-BLOG-01), 2026-11-28
- 지시: Master msg_652b26acefe1
- 상태: **격리 후보 완료 → 맥 독립 검수 대기**. 공용 적용·빌드·배포·실호출은 하지 않았음.

## 근거
- Perplexity 공식 이전 안내: Sonar Chat Completions 지원 종료(2026-09-27). 동기 요청은 Agent API로 자동 변환 중.
- 공식 대응: sonar-pro → `effort: "fast"`, system → `instructions`, user → `input`, max_tokens → `max_output_tokens`.
- naver-blog-agent v2.33(`2d56204b1`)의 기본 분기와 같은 요청과 중단 동작.

## 격리 저장소
| 항목 | 값 |
|---|---|
| 위치 | `D:/aab-agent-default-20261128` (GT1) |
| 기준 커밋 | `b1c2933` — 앱 트리 `7260b407a550961e9ee0c058607fc473b1c20a3f` (공용 HEAD `ai-auto-blog`와 같음, 확인 시각 2026-11-28) |
| 후보 커밋 | `93918fd27bc2b9fe8dacbc59d80d64e4bbead4ca` |
| 후보 앱 트리 | `438e2e3e696497ad7c13169338d35877612596c3` |
| 패치 | `.ai/results/BLOG-AUTO-AGENT-DEFAULT-CANDIDATE-CC-BLOG-01.patch` (396줄) |
| 패치 sha256 | `c14dc2e6b69de839e2058ef1d827653050313e4277c2c77c52aad3c598667cad` |

## 바뀐 파일 (5개)
1. `utils/ai/collector.ts`
   - 기본(설정 없음 또는 `sonar`) 분기를 바꿨습니다. 이제 `POST /v1/agent`를 1회 보냅니다: `effort: 'fast'`, `instructions`, `input: "주제: …"`, `max_output_tokens: 2000`.
   - 회원 본인 키를 쓰고, 자동 재호출은 하지 않습니다. temperature는 보내지 않습니다.
   - `readAgentReportText`를 새로 넣었습니다.
     - 답변 글(`output_text`) 뒤에 「출처:」 목록을 붙입니다. 최대 10개, 중복 제거, http(s) 주소만 넣습니다.
     - 출처 번호는 search_results의 id를 씁니다. search_results가 없으면 annotations 주소를 쓰고, 중복을 뺀 뒤 순서대로 번호를 매깁니다.
     - `incomplete`이면 끊김 안내를, `failed`이면 실패 안내를, 빈 답변이면 빈 응답 안내를 내고 오류로 멈춥니다. 정리·저장까지 가지 않습니다.
   - 「검색만」·「검색 + 모델」 분기는 바꾸지 않았습니다.
2. `tests/perplexity-flow.test.cjs`: 옛 Sonar 기대값 3곳(기본 방식, 예전 호출, 설정 삭제 뒤)을 Agent API 기대값으로 바꿨습니다.
3. `tests/perplexity-errors.test.cjs`: 성공 경로 기대값을 Agent API로 바꿨습니다.
4. `tests/perplexity-agent-default.test.cjs` (새 파일, 11건): 응답 읽기, 출처 처리, 끊김·실패·빈 응답, 요청 본문 전체 비교, 라우트에서 끊김·실패 때 정리·저장 0회, 401 분류.
5. `package.json`: `test:perplexity-errors`에 새 시험을 넣었습니다.

## 검증 (Sub, 모의만, 외부 호출 0, 비용 0)
| 확인 | 결과 |
|---|---|
| Perplexity 관련 5개 파일 | 43/43 통과 |
| 앱 전체 `tests/` (옛 판) | 354/354 |
| 앱 전체 `tests/` (새 판) | 364/364 (+10, 그중 새 파일 11건, 고친 기존 시험은 이름만 바뀜) |
| 반례: 수집 코드만 HEAD로 되돌림 | 32건 중 13건 실패 (새 기대값이 실제로 잡아냄) |
| 반례에서 찾아 고친 결함 | annotations 출처 번호가 중복 제거 전에 매겨져 [1],[3]으로 건너뜀 → 중복 제거 뒤 번호 |
| tsc | Sub에서는 못 돌림(의존성 연결이 메인 PC D:를 가리킴) → **맥 검수에서 확인 필요** |

참고: `retention-exempt.test.cjs`는 앱 폴더 이름을 프로그램 이름으로 씁니다. 그래서 사본 폴더 이름이 `ai-auto-blog`가 아니면 1건이 실패합니다(환경 탓, 변경과 무관). 폴더 이름을 맞추면 통과합니다.

## 맥 독립 검수 요청 항목
1. 패치 sha256을 맞춘 뒤, 기준 트리 `7260b407`에 적용해 후보 트리 `438e2e3e`가 나오는지 확인합니다.
2. `npx tsc --noEmit`, `npm run test:perplexity-errors`, `npm run test:perplexity-models`, 전체 `node --test tests/`를 돌립니다.
3. 독립 반례를 확인합니다. 출처 11개 이상, 같은 주소 중복, `javascript:` 주소, `status: incomplete`에서 정리·저장이 0회인지 봅니다.
4. 화면 문구 「현재 방식(Sonar Pro, 기본)」은 이번 범위가 아닙니다. 모든 앱이 옮겨진 뒤 바꿉니다.

## 범위 밖 (하지 않음)
실 API 호출, 공용 적용, 빌드·배포, 「검색만」·「검색 + 모델」 분기, 공용 이름표, 다른 앱·SNS.
