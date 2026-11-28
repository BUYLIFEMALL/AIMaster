# [역할: blog] CC-BLOG-01 작업 이전 인수인계 (2026-11-28)

> 주인님 지시(2026-11-28): 「너가 하던 작업을 다른 세션으로 이전할꺼야. 하던 작업 마무리되면 인수인계 문서 만들어줘」.
> 넘기는 세션: Claude-blog, 세션 이름 `claude-win-sdp`(윈도우 메인 PC). Orca 연락처는 `term_1fe8371d-df68-44ad-9b06-d50077d4b3e3`.
> 지휘: Codex Master `term_0bf04631-7ae2-4e0d-809c-9ea7f708ae25`.
> 맥미니 검수 CX-QA-01(`term_2fdeb224…`)은 이 PC에서 직접 보내면 `terminal_not_found`가 나므로 **Master를 거쳐** 보낸다.
> 윈도우 테스터는 Codex-Test(`term_13a58427-01af-4320-becb-0a1915e0be8b`).

## 0. 한눈에 보기

| 일 | 상태 | 다음 첫 단계 |
|---|---|---|
| 1. 블로그 에이전트 퍼플렉시티 비용 상한(재시도 0·출력 상한) | 격리 후보 제출 완료(`msg_ded0b6624f33`), Master 반영·배포 순번 대기 | Master 지시 오면 정확 2경로 공유 반영 → v2.33 빌드 1회(주인님 비용 승인) |
| 2. 에이전트 v2.32 퍼플렉시티 등급별 실호출 검수(맥미니) | **보류**. 실호출 0회, 비용 0 | 1번이 배포된 뒤 새 비용 상한으로 주인님 재승인 → Master 통해 CX-QA-01 재배정 |
| 3. 티스토리 v2.04 배포 | 배포 준비 후보 완료, Master 배포 순번 대기 | 순번 오면 3절 절차대로 빌드 1회 + DB 버전 |
| 4. 실계정 미검수 항목 | 그대로 남음 | 5절 |

공용 저장소에는 이 문서와 같은 커밋 말고는 이번 작업의 제품 코드를 커밋하지 않았다(모두 격리 후보 → 패치 제출 방식).
시험 스크립트·보고서 사본: `.ai/handoffs/CC-BLOG-01-TRANSFER-20261128/scratch/`(미추적, 임시 폴더 원본은 세션 종료 때 사라질 수 있어 옮겨 둠).

---

## 1. 블로그 에이전트 — 퍼플렉시티 수집 비용 상한 (BLOG-AGENT-PPLX-COST-CAP)

- **배경**
  - 운영 v2.32에서 수집 1회에 숨은 호출이 많았다.
    - 퍼플렉시티 1~2회 + 정리 AI(OpenAI `gpt-4o-mini` → Gemini → Claude 대체).
    - OpenAI·Anthropic SDK 기본 `maxRetries` 2 때문에 최악 8~9 HTTP까지 갈 수 있었다.
    - orchestrator·OpenAI·Gemini에는 출력 상한이 없어 최대 비용을 입증할 수 없었다.
  - 읽기 대조 보고: `msg_aa160deaf446`(사본 `scratch/pplx-cost-read-20261128.md`).
  - 주인님 결정: 첫 번째 안(재시도 끄기 + 모든 호출에 출력 상한), 「진행해」.
- **격리 후보**
  - 위치: `D:/agent-pplx-cap-20261128`. `node_modules`는 운영 폴더로 연결(junction)했다. 지울 때 연결만 지우고 대상 폴더는 지우지 않는다.
  - 기준: 커밋 `c101186`, 앱 트리 `541e97c9` = v2.32 기록 `b79893490`.
  - 결과: 커밋 `2b347d7`, 앱 트리 `bcf280f817304322d2effa00e407b5536bc9f6ae`.
- **바뀐 경로(2개, LF 유지)**
  - `naver-blog-agent/src/lib/collector.ts`
    - `COLLECT_OUTPUT_CAPS = { perplexityAgent: 2000, perplexityModel: 2000, structure: 4096 }`
    - `/v1/agent`에 `max_output_tokens`. 공식 how-to의 「max_tokens is renamed to max_output_tokens」 근거. 요청 스키마 페이지는 찾지 못했다.
    - orchestrator에 `max_completion_tokens`. 공식 API 참조 근거.
    - 정리 호출: `new OpenAI({ apiKey, maxRetries: 0 })` + `max_tokens`, Gemini `maxOutputTokens`, `new Anthropic({ apiKey, maxRetries: 0 })`.
    - 공급자 순서·대체·저장 규칙은 그대로다.
  - `naver-blog-agent/tests/perplexity-manual.test.cjs`: 요청 본문 상한 확인 2곳 + 새 시험 「structuring callers disable SDK retries and cap output for every provider」.
- **패치**: `.ai/handoffs/BLOG-AGENT-PPLX-COST-CAP/agent-pplx-cost-cap-onto-541e97c9.patch`
  - 패치 SHA-256: `ff76bba4a81693eaa6882c023cc863bbe8677d945e5b925e566be35b2dc02184`
  - `paths.txt` SHA-256: `ea3a264352ee644ebddbe3f1a09bed1f6d7daa1004f70098005bb94e0b5dad53`
- **검증**
  - `AIMASTER_JSDOM_PATH=D:/AIMaster/ai-work-workspace/node_modules/jsdom node --test tests/perplexity-manual.test.cjs tests/perplexity-manual-screen.test.cjs` → 15/15 통과.
  - `npx tsc --noEmit` 통과. `next build`는 미실행.
- **효과**
  - 수집 1회 최대 HTTP가 기본 방식 4, 선택 모델 5로 줄었다(전 8·9).
  - 같은 정리 함수를 쓰는 다른 수집 방식(주소·메모·쇼츠)에도 적용된다.
- **남은 일**
  - Master 공유 반영 지시를 받는다.
  - 공유 반영: 점유 등록 → 정확 2경로 복사 → `commit-paths.mjs` → 트리 대조 → 점유 해제. 세션 이름은 새 세션 것을 쓴다.
  - 배포 때 버전 v2.33을 올린다(`version.ts`·manifest·확장 ZIP). ZIP 스크립트는 이전 버전 ZIP을 지우지 않는 방식이며 v2.32에서 이미 반영됐다.
  - DB `programs.version`·`extension_version`·`extension_download_url`, `check-extension-release`.
  - 빌드 1회 비용은 주인님께 먼저 여쭌다.
- **Master 검토(`msg_49bb3dc12b41`)**: 두 경로와 패치 SHA를 확인했다. 공유 적용은 **독립 검수 뒤**에 한다.
- **비용 근거 보강 회신** `msg_5c2617ce4e72`(사본 `scratch/pplx-cost-basis-20261128.md`). 공식 문서 4곳 기준이다.
  - `/v1/agent` `max_output_tokens`는 실행 전체 출력 예산이다.
  - Search API는 성공 요청 1건당 $0.005이다.
  - Orchestrator는 출력 전에 실패한 요청과 402·429를 과금하지 않는다.
  - Anthropic 추론 모델은 `max_completion_tokens`를 넘겨 보고될 수 있다. 시도 4 `claude-opus-5-5`가 여기에 해당한다.
  - **4회 합계**: 정상 약 $0.12, 최악 약 $0.57이다. 둘 다 시도 1 Agent API 금액(미확정)은 빠진 값이다. 시도 1의 모델·단가·도구 횟수가 문서에 없고, opus의 추론 초과분에는 상한이 없다. 그래서 「검증된 상한」은 나오지 않고 **추정으로 표기**한다. 앞서 말한 $0.40~0.45는 이 값으로 정정한다.
  - **입증 가능하게 만들 선택지(결정 필요)**
    1. `max_steps`를 지정하고 Agent API Models 페이지에서 단가를 확인한다.
    2. 실호출에서 시도 1·4를 뺀다.
    3. 시험 계정 정리 키를 OpenAI 하나로 둔다. 주인님이 판단할 일이다.
- **범위 밖 기록**: 글 생성 경로 `src/lib/ai/models.ts:70·83`도 SDK 기본 재시도(`new Anthropic/OpenAI({ apiKey })`)다. 손대지 않았고 Master께 기록만 남겼다.
- **개선 제안(미배포 대기 후보)**: 설정 화면 기본 선택지 이름 「현재 방식(Sonar Pro, 기본)」은 실제로 Agent API를 부른다(`collector.ts` 기본 분기). 「기본(Agent API)」처럼 바꾸자는 제안이다. 맥미니 검수가 이 이름 때문에 한 번 멈췄다.

## 2. 에이전트 v2.32 퍼플렉시티 실호출 검수 (BLOG-AGENT-V232-PPLX-LIVE-QA) — 보류

- **흐름**
  - 요청서 `msg_aabab6111fb0`(사본 `scratch/pplx-qa-request-20261128.md`).
  - 주인님 「4회·$0.10 미만」 승인: `msg_f76b05e40fe8`. 상한 숫자는 처음엔 내 제안이었고, 이후 주인님이 「진행해」로 승인했다.
  - CX-QA-01 1차 보고 `msg_b9fc528bd902`: 화면에 「Agent API」 글자가 없어 멈췄다. 정상이다. 정정 `msg_84d7088b5d0d`.
  - CX-QA-01 2차 보고 `msg_00e394b945c8`: 정리 호출·대체·DB 저장 때문에 $0.10을 입증할 수 없어 멈췄다. 맞는 지적이다.
  - 재산정 `msg_ef0d4a60e212` → 읽기 대조 → 1번 후보로 이어졌다.
- **지금 상태**: 실호출 0/4, 비용 0, 시험 계정 설정 변경 0. 주인님께 여쭌 「4회·최대 $0.50」은 입증 불가라서 보류를 권했다.
- **재개 조건**
  1. 1번 후보가 운영에 배포된다.
  2. 주인님께 새 상한으로 재승인을 받는다.
     - 정상 약 $0.05~0.10, 계산 상한 약 $0.40~0.45.
     - 퍼플렉시티 Agent API·Search 요청 자체 요금은 단가표에 없어 별도로 적는다.
  3. Master를 통해 CX-QA-01에 정정 절차(`msg_84d7088b5d0d`)로 재배정한다.
     - 기본 방식 1회.
     - 「검색 + 선택 모델(Orchestrator)」 0·1·2등급 최저가 모델 1회씩: `perplexity/glm-5.3-flash`, `openai/gpt-5-nano`, `anthropic/claude-opus-5-5`.
     - 끝나면 기본 방식으로 되돌린다.
- 시험 결과(수집 글감)는 시험 계정 `buylifemall@naver.com` 자료로 남긴다(보관 열외 계정).

## 3. 티스토리 v2.04 배포 준비 (BLOG-TISTORY-V204-RELEASE-READY) — Master 배포 순번 대기

- **격리 저장소** `D:/tistory-img-20261128`(갈래 보존, 지우지 말 것)
  - 기준 `e580314` = 운영 v2.03 사본, 트리 `dd908287`.
  - 배포 후보 갈래 `v203release` `eb6cd36`, 앱 트리 `0a2f3f3a8ffdc9b98d86002cf56afbbf2418ec92`, 운영 대비 17경로.
    - 통합 14경로(`v203combo` `a52d643`)
    - ZIP 스크립트 구버전 삭제 제거(`archive-preserve` `9718f9d`)
    - `public/downloads` v2.03·latest = 공개 원본 바이트 `1eb90dd9…`
  - 기능 갈래: `f2` `e1499e7`(F2 구조), `f4opt1` `79542a6`(F4 1안), `f4` `7b562e1`(F4 PDF), `master` `83f435a`(이미지 재감시).
  - Mac 검수 통과: F2 14/14, F4 24/24.
- **패치**: `.ai/handoffs/BLOG-TISTORY-V204-RELEASE-READY/tistory-release-ready-17paths-onto-dd908287.patch`
  - 패치 SHA-256: `7a7609673050fa4b827d7ffe7d0bbb592caea14aef3736e8894446b1c19fa43a`
  - paths SHA-256: `e987dd48170670ce006db94f3b1a8afdb8c2c2e387680ed1d6873d86c286f3ff`
  - 이전 개별 패치: `BLOG-TISTORY-F2-STRUCTURE`, `-F4-OPTION1`, `-BROKEN-IMAGE-REWATCH`, `-V203-VERIFIED-COMPOSITION`, `-ARCHIVE-PRESERVE-PREFLIGHT`.
- **공개 v2.03 ZIP 주의**
  - 운영 공개본 SHA `1eb90dd9b2d6a30c49a482d01d03a1a06b0d5cbce42bf36e3856453201039178`, 저장소 blob `e9829212…`.
  - 내용은 같고 ZIP 안 날짜만 다르다. 운영 prebuild가 ZIP을 다시 만들기 때문이다.
  - 공개 원본을 보존하려면 후보처럼 `1eb90dd9` 바이트를 넣는다.
- **v2.04 빌드 모의**(`scratch/tistory-v204-dryrun.sh`, 사본 `D:/tistory-v204-dryrun-20261128`)
  - manifest 2.4.0/v2.04.
  - v2.03 `1eb90dd9` 보존, 다운로드 폴더는 latest·v2.03·v2.04.
  - `next build` 통과.
- **순번이 오면**
  1. 후보 트리 + `utils/version.ts`만 v2.04로 깨끗한 archive를 만들어 빌드 1회. 주인님 비용 승인을 먼저 받는다.
  2. 사전 확인: Vercel 대기열 0, 정식 별칭 `dpl_GygRaqv58uvMzAtpZdV6TmxpP2jf` Ready, DB 버전 v2.03.
  3. 배포 뒤 확인:
     - v2.03 ZIP `1eb90dd9` 유지
     - latest·v2.04 `version_name`
     - 저작권 고지 3파일·저장공간 위젯
     - 비로그인 경계
     - `node scripts/check-extension-release.mjs tistory-auto-blog`
  4. DB `programs.version`·`extension_version` = v2.04.
  5. 공유 저장소 기록은 Master 점유 지시에 따라 한다.
- **모의 시험 사본**: `scratch/tistory-img-mock/unmount.test.cjs`, `scratch/tistory-f4-mock/f4opt1.fixture.test.cjs`, `scratch/tistory-archive-mock/archive-preserve.test.mjs`, `scratch/tistory-f2-mock/`(esbuild 모의 서버).
  - 모의 시험이 옆 폴더 `naver-blog-seo-studio/lib`의 기준 파일(`sourceUrl.ts`·`narrativeStructure.ts`·`package-lock.json`)을 읽는다. 격리 저장소에는 해당 커밋 시점 blob을 두었다.

## 4. 이미 끝난 일(참고)

- 에이전트 v2.32 운영: `dpl_714iY96Bk3n57KpzXUzXRumAETym`.
  - 기록 `b79893490`. ZIP latest·v2.32 = `48bf6b40`, v2.31 = `dd73af59`.
  - 퍼플렉시티 등급 모델·Agent API `9d6acbebc`, 공용 글감 `5e2aa7574`.
- 키워드 v1.14, SEO 공유 반영 `105dd74eb`, 워드프레스 수집 이식: 각 프로그램 문서 참고.

## 5. 실계정 미검수(그대로 남음)

- 로그인 화면 실화면, 실 AI·Gemini 생성, 30일 만료 이미지 동작(티스토리).
- 퍼플렉시티 등급별 실호출(2절).

## 6. 새 세션이 지킬 것

- 격리 후보는 공용 커밋하지 않고 패치로 제출한다. 빌드·유료 호출·운영 DB 쓰기는 주인님 승인 + Master 순번 뒤에 하고, 동시 빌드는 하지 않는다.
- `.env*` 쓰기 금지. 다른 세션 미커밋 파일(PENDING_DEPLOYS·HANDOFF 등) 비침범. stash·reset --hard·force 금지.
- 공유 반영은 점유 → 정확 경로 복사 → `commit-paths.mjs` → 트리 대조 → 해제 순서로 한다. 줄바꿈은 원래 방식(에이전트 LF, 티스토리 스크립트 CRLF)을 유지한다.
- Master 보고는 `orca orchestration send --to term_0bf04631-…`로 한다.
- 비용 추정에는 따라 붙는 호출(정리 AI·대체·SDK 재시도)까지 모두 넣는다. 이번에 이것을 빠뜨려 맥미니 검수가 두 번 멈췄다.
