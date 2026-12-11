# 블로그 공용 사본 불일치 2건 판정 (Claude-blog, 2026-12-11 18:26)

지시: Codex-submaster msg_b7dce56a9b58(Claude-sns msg_b0774bf8899d). 읽기 대조만 했다. `--sync`, 소스·매니페스트 변경은 하지 않았다.
참고: 이 Sub PC의 UNC 경로에서는 `check-shared-modules.mjs --module`이 기준 파일을 찾지 못해 「MISSING」을 낸다. 그래서 `git diff --no-index`로 직접 비교했다.

## 1. naver-member-api-keys (+3줄) — 제안: 기준 유지, 사본 동기화는 안전(급하지 않음)

| 항목 | 내용 |
|---|---|
| 기준 | `blog-keyword/src/lib/apiKeys.ts` (운영 입력 = HEAD `e69adfe32`) |
| 사본 | `blog-neighbor-care/src/lib/search/memberNaverKeys.ts` |
| 차이 | 기준의 `KEY_PROVIDERS`에 `"perplexity"`·`"youtube_api_key"`와 주석 1줄이 더 있다(`b8d282ea2`, 11-28 키워드 v1.14 운영 맞춤) |
| 사본 호출자 | `blog-neighbor-care/src/app/api/candidates/search/route.ts` 13행 하나. `getUserApiKeys(userId, ['naver_client_id','naver_client_secret'])`만 부른다. `isKeyProvider`·`saveUserApiKey`·`deleteUserApiKey`는 쓰지 않는다 |
| 영향 | 사본을 기준과 같게 만들면 타입과 목록만 넓어지고 동작은 같다. 지금 두는 경우에도 위험이 없다 |
| 제안 | 공용 기준은 지금 그대로 blog-keyword로 둔다. 사본 3줄 동기화는 blog-neighbor-care를 다음에 고치거나 배포할 때 그 담당이 함께 넣는다. 앱 전용 분리는 필요 없다 |

## 2. perplexity-shared-models (에이전트 +47/−7) — 제안: 지금은 차이 유지(일괄 sync 금지), 다음 순번에 「등급 기능은 기준으로 승격, 문구는 별도 결정」

| 항목 | 내용 |
|---|---|
| 기준 | `ai-auto-blog/utils/ai/perplexityModels.ts` (운영 입력 = HEAD `b31871edb`) |
| 사본 8개 | 7개(티스토리·카페·threads·threads-content-ops·insta·카카오·threads-affiliate)는 기준과 같다. `naver-blog-agent/src/lib/perplexityModels.ts`만 다르다(운영 입력 = HEAD `e06ff1836`) |
| 차이 출처 | `9d6acbebc`(11-28 「Perplexity usage-tier selectable models」), 문구는 Master msg_7d52f1ef3a07(공용 표시 문구는 앱 중립) |
| 차이 내용 | 1. 추가: `PERPLEXITY_TIERS`·`PERPLEXITY_TIER_SOURCE`·`isPerplexityTier`·`perplexityTierLabel`·`perplexityModelsForTier`. 2. 검사 결과 확장: 성공에 `tier`, 실패 사유에 `'tier'`(저장값의 등급보다 높은 모델은 호출 전에 거절, 등급이 없는 예전 저장값은 그대로 통과). 3. 문구: 「지금처럼 OpenAI로 정리」 → 「본인 정리 AI 키로 정리」(2곳) |
| 호출자 | 등급 기능: 에이전트 `src/components/settings/PerplexityPreference.tsx`·`src/lib/perplexitySetting.ts`만. 다른 7앱에는 거절 사유로 분기하는 코드가 없다 |
| 기존 합의 | `check-shared-modules.mjs` 809행(11-26 Master msg_c37d55ec0cf7): 공용 기준 = 「모델·최소 등급 허용 목록·검증, 오류 분류」, 저장 키·인증·앱 주소 = 각 앱 소유 |

판단:
- **일괄 `--sync` 위험**: 기준으로 에이전트 사본을 덮으면 `PerplexityPreference.tsx`가 가져오는 등급 함수가 사라져 에이전트 빌드가 깨진다. 이 모듈은 sync 대상에서 빼야 한다.
- **등급 기능(1·2)**: 합의상 「최소 등급 검증」은 공용 기준의 몫이다. 추가만 하는 변경이고, 등급이 없는 저장값은 지금처럼 통과하므로 다른 7앱의 동작은 같다. 따라서 **기준으로 승격**하는 것이 합의에 맞다. 다만 9개 파일 중 8개를 바꾸므로 각 앱의 배포 순번이 필요하다.
- **문구(3)**: 앱 중립 문구는 Master 결정이지만, 정리에 실제로 OpenAI를 쓰는 앱에서는 지금 문구도 사실이다. 승격할 때 같이 바꿀지는 따로 결정할 일이다(화면 문구 변경이라 각 앱 화면 검수가 필요함).
- **앱 전용 분리 안**: 등급 함수를 에이전트 전용 파일로 옮기면 사본은 기준과 같아진다. 하지만 검사 함수 안의 등급 거절까지 옮겨야 해서 에이전트 코드 변경이 커진다. 승격보다 이점이 적다.

제안 순서: 1. 지금은 차이를 유지하고, 검사기에서 이 모듈을 「알려진 차이」로 두어 일괄 sync를 막는다(검사기 변경은 승인 뒤). 2. 다음 블로그 배포 순번에 등급 기능(1·2)을 기준과 7개 사본에 올린다. 문구(3)는 주인님 또는 Codex-master가 결정한다. 3. 이후 에이전트 사본은 기준과 같아진다.

## 3. 덧붙임: 키워드 v1.16 판 패치(msg_70dc202def04) 반영 목록 대조

- `origin/master..HEAD`에 `blog-keyword/src/lib/version.ts`를 바꾸는 커밋은 없다. HEAD는 `v1.14`다. 단일 반영 목록(`a2a491a1c`)의 키워드 커밋 `74243211b`·`10567713b`·`f5a0f1c5b`는 판 파일을 건드리지 않는다. `04d1edd8`은 이 저장소에 없는 이름이다.
- 결론: 이미 예정된 동기화가 아니다. 중복도 없다. 패치 `PDS/_tmp/BLOG-KEYWORD-V116-VERSION-SYNC-SUBM/blog-keyword-v116-version.patch` sha256 `0d1cd1b3…a0233`(1줄 v1.14→v1.16)은 HEAD에 적용 가능하다(`apply --check --cached` 통과).
