# RE-PPLX-ERROR-SCOPE — 실거래 분석의 Perplexity 오류 원문 차단: 최소 범위 확인(읽기 전용)

- 역할: CC-REALTY-01 · 세션 `claude-win-20261024-realty` · 2026-11-27
- 지시: Master `msg_1b8b7a70016f`(진행 확인 `msg_ffe11a6fcf74`), 착수 보고 `msg_85d1fa175659`
- 기준: 지시의 고정 `90fc94af9` = 현재 HEAD `3670f6fee`와 대상 파일 동일(`git log 90fc94af9..HEAD -- real_estate_sales/src/lib/ai real_estate_sales/src/app` 0건), `real_estate_sales` 미커밋 0, ACTIVE_WORK에 다른 세션 점유 없음.
- 이번 범위: **읽기만**. 제품 편집·실 API·DB·회원·예약·빌드·배포 0. 결과는 이 문서 1개.

## 1. 원문이 화면까지 가는 경로(확인함)

| 단계 | 파일·줄 | 동작 |
|---|---|---|
| 1 | `real_estate_sales/src/lib/ai/sentiment.ts:71-73` | `res.ok`가 아니면 `throw new Error(\`Perplexity 요청 실패 (${res.status}): ${body}\`)` — **응답 본문 전체를 문구에 넣음** |
| 2 | 같은 파일 `:41`(fetch), `:76`(`res.json()`) | 연결 실패(`TypeError: fetch failed`)·JSON 해석 실패(`SyntaxError`)는 감싸지 않아 영어 원문 그대로 던짐 |
| 3 | 같은 파일 `:8-36` `getDistrictSentiment` | 잡지 않고 위로 넘김(캐시 저장 `upsert`는 성공 뒤에만 실행 → 실패는 저장 안 됨) |
| 4 | `real_estate_sales/src/lib/actions/analysis.ts:61-64` | `Promise.all([getDistrictSentiment, ensureLandInfo])`가 거부 |
| 5 | 같은 파일 `:135-137` | `catch (err) → { error: err.message }` — 원문을 그대로 돌려줌 |
| 6 | 같은 파일 `:203-205` `reanalyzeListingAction` | `{ error }`를 화면 상태로 반환 |
| 7 | `real_estate_sales/src/components/listings/ReanalyzeButton.tsx:22` | `{state.error}`를 회원 화면에 그대로 표시 |

- 예약 수집 경로(`src/lib/realestate/collect.ts:409` → `ensureListingAnalysis` `analysis.ts:169`)는 결과를 버리므로 **회원 화면·텔레그램·카카오 알림에는 원문이 나가지 않는다.** 다만 이 경로는 실패 사실도 로그에 남지 않는다(아래 §4 선택 항목).
- 하류 영향(지금 코드 그대로): Perplexity가 실패하면 `Promise.all`이 먼저 거부돼 **OpenAI 분석(`analyzeListing`)은 호출되지 않고**, `real_estate_analyses` 저장·`real_estate_user_matches` 갱신도 없다. `ensureLandInfo`는 동시에 돌아 공공데이터 캐시(`real_estate_land_info`)만 채울 수 있다(무료, 기존 동작). Perplexity 자동 재시도는 0회다.
- 이전 점검(`.ai/results/RE-ERROR-TEXT-EXPOSURE-AUDIT-CC-REALTY-01.md`)에는 이 Perplexity 경로가 빠져 있었다(OpenAI 쪽만 `openaiErrors.ts`로 처리됨, 2026-11-21).

## 2. 최소 수정 범위(제안 — 이번에 편집하지 않음)

| 순서 | 파일 | 할 일 | 보존할 것 |
|---|---|---|---|
| 1 | 새 파일 `real_estate_sales/src/lib/ai/perplexityErrors.ts` | 공용 기준 `ai-auto-blog/utils/ai/perplexityErrors.ts`의 **사본**(새로 짜지 않음). 실행 시점 import 없는 순수 파일이라 그대로 옮길 수 있음 | 기준 파일 내용 그대로(사본 직접 수정 금지) |
| 2 | `scripts/check-shared-modules.mjs` `perplexity-shared-errors` copies + `docs/SHARED_MODULES.md` 해당 줄 | 사본 경로 1개 추가 후 `node scripts/check-shared-modules.mjs --sync --module perplexity-shared-errors` | 공용 스크립트·문서는 safe-commit, 기준 담당(Claude-blog `CC-BLOG-01`)·Master에 사본 추가 알림 |
| 3 | `real_estate_sales/src/lib/ai/sentiment.ts` `fetchMarketSentiment`만 | `!res.ok` → `throw new PerplexityRequestError(res.status, body, "sonar")`(401·402·403·429·404 별 고정 한국어 안내, 그 밖은 「검색이 실패했습니다(상태)」). 연결 실패·JSON 해석 실패는 고정 한국어 문구로 감싸 던짐. 서버 로그는 상태·분류 코드만(본문·키 조각 없음) | Sonar 요청 본문(`model: "sonar"`·`temperature`·`search_recency_filter`·프롬프트), 회원별 캐시 조회·저장(`user_id`+`sgg_nm`+`sentiment_date`), 성공 때만 저장, 빈 응답 문구, 재시도 0 |

- `analysis.ts`·`collect.ts`·`ReanalyzeButton.tsx`·OpenAI 경로·회차/카카오 관련 파일은 **손대지 않는다.** sentiment가 던지는 문구가 모두 고정 한국어가 되면 `analysis.ts:136`이 그대로 전달해도 원문이 나가지 않는다.
- 공용 사본의 402 처리: Sonar 경로(`"sonar"`)에서는 「usage tier N」이 적힌 402만 등급 문제, 나머지 402는 잔액 부족 안내. 403은 키 권한·조직 설정 안내. 지시의 「401/403/402 공통 안전 안내」를 같은 기준 문구로 맞춘다(블로그·쓰레드 등 다른 사본과 같은 안내).
- 버전: 다음 배포 때 한 번만 올림(작은 수정 → 미배포 대기). 빌드·배포·DB 쓰기 없음.

## 3. 가상 시험(외부 호출 0, 제안)

새 시험 파일 `real_estate_sales/tests/perplexitySentiment.test.mjs`:

1. 사본 일치: `node scripts/check-shared-modules.mjs --module perplexity-shared-errors`가 OK.
2. 원문 무노출: 가짜 `fetch`가 401·402(잔액)·402(「requires usage tier 3」)·403·429·500·HTML 본문을 돌려주면, 던진 오류 문구에 본문 조각·`sk-`/`pplx-` 키 모양·영어 문장이 없고 기대한 고정 안내와 같다. 연결 실패·JSON 깨짐도 고정 문구.
3. 하류 0: 가짜 Supabase로 `getDistrictSentiment` 실패 때 `upsert` 호출 0, `fetch` 호출 정확히 1(재시도 0). 실패 뒤 같은 날 다시 부르면 캐시가 없으므로 다시 1회(회원이 누른 경우만).
4. 성공·캐시 호환: 같은 회원·자치구·날짜 캐시가 있으면 `fetch` 0회·캐시 내용 그대로, 없으면 1회 호출 후 `upsert` 1회(키 `user_id,sgg_nm,sentiment_date`)·반환값 동일. 요청 본문 JSON(모델·옵션·프롬프트)이 수정 전과 같다(수정 전은 `git show HEAD:…` 사본으로 비교).
5. 경로 모양: `analysis.ts`가 sentiment 실패 때 `analyzeListing`을 부르지 않는 순서(`Promise.all` 뒤 호출)가 유지된다(파일 읽기 검사, 기존 `openaiErrors.test.mjs` 방식).
- `sentiment.ts`는 `import "server-only"`가 있어 그대로 불러오면 실패한다 → `node --conditions=react-server --test tests/perplexitySentiment.test.mjs`로 실행(구현 때 먼저 확인, 안 되면 `fetchMarketSentiment`를 순수 파일로 나누는 쪽을 Master에 먼저 보고).
- 기존 시험(`openaiErrors`·`accessBatch`·`molit` 등)과 `npx tsc --noEmit` 함께.

## 4. 이번 범위 밖(발견만, 편집 안 함)

- `analysis.ts:125` 분석 저장 실패 때 `insertError.message`(DB 원문)를 그대로 돌려줌 — 같은 노출 종류, 별도 승인 필요.
- `analysis.ts:136`의 일반 `catch`는 OpenAI 쪽 연결 실패(`fetch failed`)·`res.json()` 해석 실패 같은 영어 원문도 그대로 넘김 — 허용 목록 방식(우리가 만든 안전 오류만 전달, 나머지는 고정 문구)은 OpenAI 경로를 함께 건드리므로 따로 결정.
- 예약 수집 경로가 분석 실패를 로그에도 남기지 않음(`ensureListingAnalysis`가 결과를 버림) — 진단이 어렵지만 회원 노출은 없음.

## 5. 충돌 확인

- `real_estate_sales` 미커밋 0, 대상 3개 파일을 기준 뒤 고친 커밋 0, ACTIVE_WORK에 다른 세션 점유 없음.
- 공용 사본 추가는 기준 담당 Claude-blog(`CC-BLOG-01`)의 `perplexity-shared-errors` 묶음(「미배포 대기」)에 사본 1개를 더하는 일이라, 구현 승인 때 Master가 그 세션과 순서를 맞춰야 한다.
- 비용: 없음(파일 읽기만, 외부 호출·빌드·배포·DB 0).
