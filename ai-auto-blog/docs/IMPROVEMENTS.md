> **⏳ 미배포 대기(2026-11-28, CC-BLOG-01 Claude-subblog, Master msg_29d3fd98d731·msg_990f5b0f1bd1) — Perplexity 기본 수집을 공식 Agent API로**: 운영은 v1.93(옛 Sonar `/chat/completions`, 9/27 지원 종료 뒤 제공자 자동 변환 중). `utils/ai/collector.ts` 기본 분기(설정 없음·`sonar`)를 `POST /v1/agent` 1회로 — `effort: "fast"`, `instructions`, `input`, `max_output_tokens` 2000, 회원 본인 키, 자동 재호출 없음. `readAgentReportText`: 답변 글 + 「출처:」 최대 10개(URL 파서로 읽히는 http/https·호스트 있는 주소만, 같은 주소 1번만, search_results 명시 번호 보존·무번호/겹친 번호는 빈 번호, 없으면 annotations), `incomplete`는 끊김 안내·`failed`·빈 답변은 오류로 정리·저장 전 중단. 「검색만」·「검색 + 모델」, 설정값 `sonar`, 화면 이름표 「현재 방식(Sonar Pro, 기본)」은 그대로(공용 사본 — 모든 앱 전환 뒤 함께). 시험: `tests/perplexity-agent-default.test.cjs` 새로(`test:perplexity-errors`), flow·errors 옛 Sonar 기대값 갱신. 작성자 전체 367/367, 맥 독립(CX-QA-01 msg_3138bb74cd98) 관련 46/46·독립 7/7·tsc 0. 공유 반영 `488a40dda`(격리 v2 `c9146a7`, 앱 트리 7260b407→7aa2c610). **실제 API 미실행** — 배포 뒤 실계정 기본 수집 1회 확인 필요. 다음 배포 때 버전 +0.01.

> **✅ v1.93 배포됨(2026-11-27 `ai-auto-blog-noinr60cs`) · 이전 표시 ⏳ 통합 완료·미배포 대기 (2026-11-27, Master `6c79018a0`) — Perplexity 독립 QA 3건 보완**: 인증 확인이 지연된 연속 제출은 수집 1회만 허용하고, 회원 전환 후 이전 회원의 늦은 인증·키·모델 응답과 설정 저장을 무시하며, 두 설정 링크에서 같은 회원의 주제·카테고리 초안을 한 번 복원합니다. 고정 후보 Windows 독립 검수 `msg_6253c526eed6`: 집중 50/50, 회귀 149/149, TypeScript 통과, 추가 모의 재현 통과. 고정 수정 tree `d014ee0df36237ed1f727183d29ecd1c332b6d5a`, 전체 patch SHA-256 `bbd4f84a3d150bdc0ed848ac276aeb5e274a6e87e658f8a35cdd2e866a608663`; Browser/Flight·회원/제공자 API·DB·설치·build·배포·push는 미실행. 버전 변경 없이 다음 승인 배포 묶음에 포함합니다.

> **⏳ 미배포 대기(2026-11-26, CC-BLOG-01, Master msg_c37d55ec0cf7) — Perplexity 공용 사본 기준 분리**: 티스토리 재사용을 위해 `utils/ai/perplexityModels.ts`에서 브라우저 저장 부분을 새 `utils/ai/perplexitySetting.ts`로 떼어냄(동작 같음). 공용 사본 `perplexity-shared-*` 4개(모델·오류·화면 회원·요청 회원)의 기준이 이 앱. 시험 350/350.

> **⏳ 미배포 대기(2026-11-26, CC-BLOG-01, Master msg_7c0e0a98edba) — 후보 화면 빠른 로그아웃→다른 회원 로그인 초기화**: `utils/memberScreenGate.ts` markDisplayed·planAfterAuth, A 화면에서 로그아웃·B 로그인이 같은 차례여도 B 조회 전에 A 후보·초안·카테고리·오류·결과 초기화, B 조회 1회, 로그인 이동 0. 시험 `tests/member-screen-gate.test.cjs` 13개. 다음: Mac 재검수.

> **⏳ 미배포 대기(2026-11-26, CC-BLOG-01, Master msg_b1eef0fe9d9c) — 후보 화면 초기 인증 응답 순서**: 처음 getUser(A)가 늦는 사이 인증 이벤트 B가 먼저 오면 늦은 A(진입·로그인 이동)를 버리고 B만 한 번 진입(`utils/memberScreenGate.ts` beginInitial·acceptInitial·anonymous). 시험 `tests/member-screen-gate.test.cjs` 10개(Mac 순서 A 지연→B 먼저→A 도착, 이후 로그아웃·같은 회원 갱신 회귀). 다음: Mac 재검수.

> **⏳ 미배포 대기(2026-11-26, CC-BLOG-01, Master msg_0250056eceab) — 후보 화면 계정 전환 시 이전 회원 자료 제거**: 새 `utils/memberScreenGate.ts` + 후보 화면 로그인 상태 구독, 실제 회원 변경·로그아웃 때만 화면 초기화(같은 회원 토큰 갱신·설정 왕복은 유지), 늦은 이전 회원 응답 무시. 시험 `tests/member-screen-gate.test.cjs` 6개(Mac 반례 2건: A→B 느린 A 조회, 로그아웃 뒤 늦은 수집 결과). 다음: Mac 두 반례 재검수.

> **⏳ 미배포 대기(2026-11-26, CC-BLOG-01, Master msg_e93e638ed8fa) — Perplexity 요청과 서버 인증 회원 일치 확인**: 새 `utils/expectedMember.ts`, 수집 POST·모델 목록 GET이 머리글 `x-expected-member`를 서버 인증 회원과 키 조회 전에 비교(새 방식·새 경로는 필수, 예전 Sonar는 보냈을 때만), 어긋나면 409 `member_mismatch`(키 조회·외부 호출·저장 0, 입력 보존). 시험: 브라우저 A·서버 B 모의, 누락, 같은 회원 정상, 예전 Sonar 회귀(`tests/perplexity-flow.test.cjs`). 다음: Mac 독립 검수 1회.

> **⏳ 미배포 대기(2026-11-26, CC-BLOG-01, Master msg_614e378ebc2d) — Perplexity 검색 방식 설정 회원별 저장**: 저장 키 `ai-auto-blog:perplexity-setting:<회원 id>`(예전 공용 키 값은 적용·이관 안 함), 설정 페이지 → 카드에 확인한 회원 id 전달, 회원 전환 시 카드 상태 초기화·늦은 목록 응답 무시, 후보 화면은 요청 직전 현재 회원 재확인. 시험 `tests/perplexity-flow.test.cjs` 13개(같은 브라우저 두 회원 시험 추가). 다음: Mac 독립 검수 1회.

> **⏳ 미배포 대기(2026-11-26, CC-BLOG-01, Master msg_af77ea257874 · 주인님 「진행해」) — Perplexity 등급별 모델 선택 S2~S6**: 설정 Perplexity 카드에 「글감 검색 방식」(현재 Sonar 기본 / 검색만 / 검색+선택 모델)·「정리 모델」(Tier 0 / Tier 1 이상, Tier 2 이상 필요 표기, 모델별 가격)·방식별 비용 안내·「내 키로 사용 가능 모델 확인」(`GET /api/perplexity/models`, 회원 본인 키 1회·저장 없음), 거절·빈 목록은 원인 단정 없이 「검색만으로 바꾸기」. 수집은 저장 설정이 없으면 지금 Sonar와 같은 요청, 검색만=`/search`, 검색+모델=`/search` → Orchestrator. 잘못된 모델·설정은 제공자 요청 전 설정 오류(400 `setting`), 자동 재시도·자동 대체 0, 402 이유 불명은 `tier_or_balance`, 404 Invalid model 분류. 시험 `tests/perplexity-flow.test.cjs` 12개(모의 종단 포함), 전체 334/334, tsc 0, 로컬 빌드 통과. 다음: Mac 독립 검수 → 실계정 검수·배포는 별도 승인. 상세 `docs/PLAN_20261126_PERPLEXITY_MODEL_TIER.md` §4-2.

> **⏳ 미배포 대기(2026-11-26, CC-BLOG-01, Master msg_52d17e9ab43a · 주인님 「진행해」) — Perplexity 모델 선택 S1**: 새 `utils/ai/perplexityModels.ts` — Orchestrator 공식 표 전체 ID 49개·최소 등급·가격·확인 날짜 2026-11-26, 화면 묶음 Tier 0 / Tier 1 이상(Tier 2 이상 필요는 모델별 표기), 접근 보장 아님 안내, 모델·설정 검증(접두사 없음·오타·미지원 = 명시적 오류, 저장 설정 없음만 Sonar). 아직 화면·수집 호출에 연결하지 않음(S2~S6). 시험 `tests/perplexity-models.test.cjs` 5개.

> **⏳ 미배포 대기(2026-11-26, CC-BLOG-01, Master 보완 msg_45e63faeeb37) — Perplexity 1차 보완**: 새 `utils/collectDraft.ts`로 후보 화면 → 설정 → 돌아오기 때 방식·주제·카테고리 복원(탭 sessionStorage·회원별 키·한 번만·30분·다른 회원이면 삭제·정상 수집 뒤 삭제·자동 수집 0), 402 등급 판정은 「requires usage tier <숫자>」가 있을 때만(잔액 안내의 tier 단어는 잔액). 시험 `tests/collect-draft.test.cjs` 6개 + 오류 시험 보강. ③(Search + Orchestrator 모델, 설정 카드 Tier 표시) 단계별 범위는 `docs/PLAN_20261126_PERPLEXITY_MODEL_TIER.md` §4-2.

> **⏳ 미배포 대기(2026-11-26, CC-BLOG-01, Master 배정 msg_92b26dfd6c81 · BLOG-PPLX-TIER-A, 주인님 직접 요청 → Tester msg_b274f608e04b) — Perplexity 글감 수집 오류 분류·복구 1차**: 새 `utils/ai/perplexityErrors.ts`(401 키 · 402 잔액 · 402+「usage tier」 명시일 때만 등급(필요·현재 Tier 숫자는 읽은 것만) · 403 권한 · 429 한도 · 404 model_not_found · 그 밖), `collector.ts`는 실패 시 원문 없이 분류 오류(로그는 상태·코드만, 자동 재호출 0, 성공 경로 `sonar-pro`·회원 키 그대로), `route.ts`는 `{error, code}`와 의미별 상태(실패 시 구조화·저장 0), `app/candidates/page.tsx`는 키·잔액·등급·권한 오류면 「주제·카테고리 그대로 · 설정에서 Perplexity 확인하기」 링크(다시 실행은 회원 클릭만). 시험 `tests/perplexity-errors.test.cjs` 7개(구현 전 실패 확인 → 7/7), 전체 311/311, tsc 0, ESLint 오류 0. 2차(설정 Perplexity 카드의 검색 방식·모델 선택)는 `docs/PLAN_20261126_PERPLEXITY_MODEL_TIER.md` §4 — Master 확정 대기. 다음 배포 때 버전 +0.01.

> **⏳ 미배포 대기(2026-11-24, CC-BLOG-01, 주인님 플랜 승인) — 글 모델 성격·상대 비용·GPT-5 계열 지연 안내**: AI 글쓰기 화면 모델 선택 칸 바로 아래에 OpenAI 모델일 때만 「모델 성격: … · 비용 …」(누르면 설명)과 GPT-5·GPT-6 계열 지연 안내를 보여 줍니다. 2026-10-20 주인님 결정 사항이며 티스토리(`app/write/ai-form/page.tsx:721`)와 같은 공용 사본 함수(`utils/ai/openaiRequestParams.ts`, 직접 수정 없음)를 씁니다. 시험 `tests/model-hint-ui.test.cjs` 3개(`test:models`에 포함, 52개 통과)·security 39·generation 8·tsc 0. 화면 확인은 배포 뒤 맥미니 CX-QA-01.

> **✅ 배포됨 v1.92(2026-11-24, `ai-auto-blog-7dtyqijfe`) — 작성 2026-11-24, CC-BLOG-01, 주인님 채팅 「A안」 승인 · DRAFT-IMPORT) — 다른 프로그램이 만든 글 받기 입구**: 새 받는 화면 `app/write/import/page.tsx`(정해진 보내는 사이트·자기를 연 창의 메시지만 받음, 받을 때까지 1초마다 「준비됨」 알림, 30초 안에 못 받으면 직접 붙여넣기 안내, 제목·본문을 보고 고친 뒤 「원고로 저장」) + 새 API `app/api/posts/import/route.ts`(이용 권한 → JSON 요청만 → 같은 규칙으로 다시 검사 → 본인 작성자·본인 소유로 저장, `mdLiteToHtml`이 꺾쇠·주소를 거름, AI·외부 호출 0, `private, no-store`) + 공용 기준 `draft-import`(`ai-auto-blog/utils/draftImport.ts` → 사본 `tistory-auto-blog/utils/draftImport.ts`: 보내는 사이트 목록 `https://ai-influencer.buylife.xyz`, 메시지 모양, 제목 1~200자·본문 100~50,000자). 교차 출처 API는 열지 않음. 시험 `tests/draft-import.test.cjs` 5개(옛 코드 실패 확인), 전체 301 통과·tsc 0·새 파일 ESLint 0. 확장 변경 없음. 실제 창끼리 전달은 보내는 쪽(AI 인플루언서) 버튼이 바뀐 뒤 확인. 다음 배포 때 버전 +0.01과 함께. 플랜 `docs/PLAN_20261124_EXTERNAL_DRAFT_IMPORT.md`.

# BLOG(원문)생성 자동화 (ai-auto-blog) 개선사항 및 발전 과제 (IMPROVEMENTS.md)

> **✅ 배포됨 v1.92(2026-11-24) — 작성 2026-11-23, CC-BLOG-01, 주인님 채팅 「진행해」 · SOURCE-PASTE) — 원문 붙여넣기 칸**: AI 글쓰기 화면 참고 URL 아래 「원문 붙여넣기」(선택, 100~20,000자) + 출처 주소(선택, `https://` 자동 보정). 새 파일 `utils/news/sourcePaste.ts`(티스토리 `utils/news/sourceUrl.ts`의 `readPaste`·붙여넣기 지시문과 같은 규칙·같은 문장) → `app/api/auto-post/route.ts`가 생성 전에 검사(틀리면 400) → `utils/news/generator.ts` 지시문 「사용자 세부 맞춤 옵션」에 근거 자료 줄(최대 3,000자, 문장 그대로 옮기지 말 것·자료 속 지시문 따르지 말 것). 이 프로그램은 참고 URL 본문을 읽지 않으므로(주소 글자만 넘김) 「읽지 못함」 안내는 없음. 시험 `tests/source-paste.test.cjs` 5개 + `generation-rules` 가짜 import 1줄, 전체 296 통과·tsc 0·ESLint 늘어난 오류 0. 확장 변경 없음. 다음 배포 때 버전 +0.01과 함께(배포 키트에도 같은 코드가 들어감).

> **📮 블로그 담당께 — 다른 프로그램이 만든 블로그 글 받기 입구 (2026-11-23, SNS 담당 `CC-SNS-01`, 요청만·코드 변경 없음)**: 주인님 결정 「AI 인플루언서의 네이버·티스토리 글은 블로그 자동화로 보내기」. 지금은 AI 인플루언서가 제목+본문을 클립보드에 복사하고 이 프로그램(https://ai-auto-blog.buylife.xyz)을 새 탭으로 여는 데까지만 합니다(`ai-influencer-studio/src/lib/platformTexts.ts` `BLOG_TARGETS`, 커밋 `c7988bd60`, 미배포). 회원이 붙여 넣지 않아도 되도록 「외부 글 받기」 입구(예: 로그인 회원 본인 소유로 원고 초안을 만드는 API 또는 글쓰기 화면의 붙여넣기 전용 칸)를 검토해 주세요. 원문·이미지는 웹에서 완성 → 확장 입력 → 회원이 고른 발행 방식이라는 블로그 핵심 지침은 그대로입니다. 입구가 생기면 SNS 담당이 버튼을 그 입구로 바꿉니다.
> **↪ 블로그 담당 회신(2026-11-24, CC-BLOG-01)**: 검토했습니다. 받는 쪽에는 AI 없이 글을 그대로 저장하는 길이 없어 새 입구가 필요합니다. 추천은 A안 — 인플루언서가 `/write/import` 창을 열고 `postMessage`로 제목·본문을 넘기면(양쪽 출처 고정 목록 확인) 받는 화면에서 회원이 보고 「원고로 저장」(같은 사이트 새 API, AI 호출 0). 교차 출처 API를 열지 않아 보안 범위가 늘지 않습니다. 플랜·결정 항목: `ai-auto-blog/docs/PLAN_20261124_EXTERNAL_DRAFT_IMPORT.md`. **주인님 방식 결정 뒤** 받는 쪽을 만들고, 보내는 쪽 버튼 변경은 SNS 담당께 규칙 파일과 함께 넘기겠습니다.

> **✅ 배포됨 v1.91(2026-11-23 CC-BLOG-01) · 처음 기록(2026-11-23, CC-BLOG-01, 주인님 채팅 요청 · SAFE-FETCH-SWITCH) — 주소 읽기를 공용 `safe-fetch` 사본으로**: `utils/safeFetch.ts`(사본, 직접 고치지 않음)와 `undici` 7.30.0. `utils/ai/collector.ts` `fetchHtml`을 티스토리와 같은 방식(15초·3MB·오류 안내)으로. 시험: 새 10개 포함 291/291, tsc·ESLint 0. **배포 키트는 같은 원본을 쓰므로 다음 포장 때 포함(Support 담당께: 재포장 필요).** NOT_RUN: 빌드, 실제 네트워크 연결(undici 고정 연결), 로그인 화면 — **배포 직후 실제 주소 1건 읽기를 반드시 확인.**

> **✅ 배포됨 v1.91(2026-11-23 CC-BLOG-01) · 처음 기록(2026-11-22, CC-BLOG-01, 주인님 채팅 「진행해」 · 결정 요청 msg_e19a6e973b02 · 착수 보고 msg_b83b8cc5a490) — 편집 화면 코드 모드 저장 깨짐 수정(A안 + 서버 방어)**: 예전에는 편집 화면에서 「코드 (HTML)」 탭으로 바꾼 뒤 저장하면 `contentFormat: 'markdown'`으로 보내져, 서버 PUT이 `mdLiteToHtml`로 태그를 모두 글자(`&lt;h2&gt;…`)로 바꾼 채 본문을 덮어썼다(되돌리기 없음, 시험으로 재현). 이제 첫째, 코드 모드를 **HTML 원문 편집**으로 정의해 저장을 항상 `'html'`로 보내고(`app/posts/[id]/edit/page.tsx`), 서식 버튼(굵게·기울임·H2·H3·인용·목록·링크)은 마크다운 기호 대신 HTML 태그를 넣으며, 코드 모드 글자 수는 새 `htmlCodeBodyCharCount`(`utils/bodyCharCount.ts`, 서버와 같은 첨부 치환 뒤 HTML 계수)로 센다. 둘째, **서버 방어** — PUT이 `contentFormat`이 html이 아닌데 본문이 블록 HTML 태그로 시작하면(`utils/editContentFormat.ts` `isHtmlBlockContent`) DB 조회·변환 전에 400으로 거절해, 배포 전의 옛 화면에서 와도 본문이 깨지지 않는다. 비주얼 모드 저장·DB 형식·확장·패키지 변화 없음. 시험 `node --test tests/code-mode-save.test.cjs` 5개(결함 재현·판정 함수·서버 방어 위치·화면 저장/버튼/링크/계수 연결·HTML 계수) + 기존 시험 기대값만 갱신(`body-char-count` 23: 새 계수 함수 이름, `security` 39: 가짜 모듈 목록에 새 순수 함수 연결) + extension-api 38·generation-rules 8·work-inbox 4·broken-image 6+4·openai-request 30·model-preference 14·save-notice 5·tsc 0. ESLint 오류 5·경고 3은 모두 바꾸지 않은 줄의 기존 것. 이미 깨진 채 저장된 글이 있는지는 2026-11-24 CC-BLOG-01이 운영 DB 읽기 조회로 확인 — blog_posts 18건 모두 정상 HTML, 글자로 바뀐 태그(&lt;)가 든 글 0건·0명(쓰기·복구 불필요). 실제 화면 확인은 NOT_RUN. 다음 배포 때 코드·manifest·ZIP·DB 함께(확장 코드 변경 없음).

> **✅ 배포됨 v1.91(2026-11-23 CC-BLOG-01) · 처음 기록(2026-11-21, CC-BLOG-01, Master 배정 msg_0e912ac14d8f) — 글 보기에서 이미지를 못 불러오면 30일 보관 안내**: 30일 정리(cleanup-images)는 글은 published_at(날짜), 이미지는 파일 생성 시각으로 따로 판정해 같은 날짜의 글이 이미지보다 하루 가까이 늦게 지워질 수 있다(읽기 비교 msg_d02a9f6b3de9, 티스토리와 같은 구조). 30일 상한은 그대로 두고 화면에서만 알린다. `utils/brokenImageWatch.ts` — 본문 칸에서 이미지 error를 캡처 단계로 받아 실패한 이미지의 대체 설명(alt, 없으면 「설명 없는 이미지」)을 모은다(감시 전 실패 포함, 주소 없는 이미지·다른 요소 제외). `app/posts/[id]/page.tsx` — 본문 칸 ref, 실패가 1개 이상일 때만 본문 위에 role=status·aria-live=polite 안내와 「불러오지 못한 이미지: …」 목록. 본문 HTML·이미지 요소 변경·재시도·삭제·대체 이미지 없음, 정리·Storage·API·DB·보관 기준 변경 0. 시험 `npm run test:broken-image` 6(가짜 DOM), tsc 통과, ESLint는 수정 전과 같은 기존 오류 2·경고 3. 실제 화면 확인은 배포 뒤. 유료 호출·빌드·배포·DB 0. **후속(2026-11-22, Master `msg_ae02844207f5`, CX-QA-01 지적 A1)**: 같은 글을 다시 불러오면 로딩 화면 뒤 본문 칸이 새로 생기는데 감시는 `post?.content`만 보고 다시 붙지 않아 새 칸을 감시하지 못하고 이전 안내가 남을 수 있었다 → `useBrokenImageWatch(html)` 훅(콜백 ref로 실제 칸을 받아 칸·HTML이 바뀔 때마다 이전 감시 정리·안내 비움·새 칸에 다시 연결)으로 교체, 화면은 본문 HTML 문자열과 `{__html}` 객체를 `useMemo`로 고정. 시험 `tests/broken-image-watch-react.test.cjs` 4개(React 19 + jsdom 실제 렌더링: 실패 이미지당 안내 1개, 다른 상태로 다시 그려도 img 요소 유지·본문 칸 변경 0, 같은 HTML 재조회 새 칸에 감시 1개·이전 안내 비움·옛 칸 오류 무시, 닫으면 리스너 0, HTML 변경 시 다시 셈 — 예전 방식은 재조회 시험 실패 확인). jsdom은 설치하지 않고 다른 폴더 사본을 경로로 찾으며 없으면 건너뜀(NOT_RUN), `package.json` 시험 스크립트에는 아직 넣지 않음(허용 범위 밖).

> **✅ 배포됨(2026-11-20 v1.90, dpl_HH1G5FH1u5LUvBAwUCPVLEjDdb3c — 이전 표기: 2026-11-20, CC-BLOG-01, 다음 배포 v1.90 때 코드·manifest·ZIP·DB 함께 — 확장 코드 변경 없음)**: 편집 화면 「본문 글자수(공백 제외) N자」 한 줄 — `933b2755c`(처음 구현) → Mac 독립 검수 반례로 `42fad456f`(HTML을 `cheerio/slim`으로 판독: 속성 안 `>`·잘못된 숫자 엔티티에도 화면이 멈추지 않음, 코드 모드는 저장과 같은 `mdLiteToHtml` 변환 뒤 계수) → `c7ba5f25c`(변환 뒤 이미지 프롬프트 섹션 제외, 알려진 `[첨부이미지 N]`은 이미지로 취급해 설명 글 미계수) → `2d4fdd7be`(코드 모드 계수를 서버 저장 변환과 같게: 정확한 표시만 치환, 편집 진입 때의 DB 원본 첨부 기준, 혼자 있는 표시는 저장되는 대로 계수) → `98ae3b73c`(큰 첨부 주소 계산에서 원고 글자와 겹칠 수 있던 자리값 찾기를 없앰) → `ec97ed257`(첨부 주소 안에 다른 첨부 표시가 든 경우는 실제 주소로 계수) → `1635c8b87`(모든 첨부 주소가 형식 검증된 base64일 때만 빠른 계산, 그 밖에는 서버와 같은 순서·실제 주소). 기준은 생성 목표와 같은 `countChars`(공백 제외), 시험 `npm run test:body-char-count` 23개. Mac 격리 수락 26/26(msg_ee8966e2f1c6, 1635c8b87 기준) — 실제 화면·운영 미실행, Master 배포 순서 대기. **별도 발견(미수정, 기존 문제)**: 비주얼 모드에서 코드 모드로 바꾼 뒤 저장하면 `contentFormat: 'markdown'`으로 보내져 서버(`app/api/posts/[id]/route.ts` PUT)가 `mdLiteToHtml`로 태그를 글자로 바꿔 저장한다(`app/posts/[id]/edit/page.tsx` `switchToCode`·`handleSubmit`) — 저장·변환 계약을 건드리는 일이라 별도 작업으로 결정 필요. → 2026-11-22 맨 위 항목(코드 모드 저장 깨짐 수정)으로 처리, 미배포.

> **✅ 배포됨(2026-11-19 v1.88, 커밋 bfd56fcd1, CC-BLOG-01 묶음 배포 · 저장공간 위젯 한 줄과 Next.js 16.4.6 보안 업데이트는 같은 날 v1.89 787c837b2로 배포) — 설정 화면 플랫폼별 모델 선택 (2026-11-19, CC-BLOG-01, 주인님 지시 「왜 여기 플랫폼별 모델을 선택할수 없게 되어 있지? 확인하고 조치해」)**: API 키 설정 화면은 키 저장만 있고 모델 선택은 AI 글쓰기 화면에만 있었으며, OpenAI 카드 제목이 「OpenAI (GPT-4o)」로 고정돼 모델이 정해진 것처럼 보였다. → OpenAI·Claude·Gemini 카드마다 「본문 생성 모델」 선택(Gemini 카드는 「이미지 생성 모델」도), 제목은 「OpenAI」. 고른 값은 브라우저에 플랫폼별로 기억(`ai-auto-blog:model-by-provider`, 서버 저장·DB 변경 없음)되고 AI 글쓰기 화면에서 그 플랫폼을 고르면 먼저 선택된다(글쓰기에서 바꿔도 같이 기억). 파일: `app/settings/ApiKeyRow.tsx`·`app/settings/page.tsx`·`app/write/ai-form/page.tsx`·`utils/ai/contentModels.ts`. 검수: tsc·test:generation·test:security 통과, 로컬 빌드 산출물 생성(종료 코드 1은 Next 16.4.2 보안 취약점 안내 때문 — 기존 문제, 다음 배포 전 Next 업그레이드 확인 필요). 화면 확인은 배포 뒤. **보완(같은 날, Master `msg_e75e68c7f151`·맥미니 반례 3건)**: 첫 진입과 플랫폼 전환이 같은 규칙(`readPreferredContentProvider`·`readPreferredContentModel`)을 쓰고, 예전 전역값(`model-selection`)만 있는 회원은 그 플랫폼 칸에 옮겨 보존하며, 브라우저 저장이 막히면 저장 함수가 false를 돌려 설정 화면이 실패를 안내한다. 회귀 시험 `npm run test:models` 6개(고치기 전 코드는 5개 실패 확인). **2차 보완(Master `msg_2888acb4d0d4`)**: 첫 진입 값을 `readInitialModelSelection()`이 플랫폼·모델·이미지·장수를 서로 독립적으로 읽어 한 저장값이 손상돼도 나머지를 버리지 않고, 저장 결과를 saved/partial/failed로 돌려 설정 카드가 맞게 안내(플랫폼별 기억 실패 시 마지막 선택은 건드리지 않음). 시험 12개(이전 코드는 10개 실패). **3차 보완(Master `msg_963f5dc087ca`)**: 설정 카드 저장 안내 타이머를 `app/settings/saveNotice.ts`로 분리 — 새 결과가 오면 이전 성공 타이머를 취소해 최신 실패·부분 저장 안내가 지워지지 않고, 화면이 사라지면 타이머 정리. 가짜 시계 시험 `tests/save-notice.test.cjs` 5개(예전 방식은 3개 실패), `npm run test:models` 17개. **4차(같은 날, 주인님 지시 「최신 모델순으로 선택」「플랫폼별 모델 업그레이드 먼저 조사」)**: 본문 모델 목록을 플랫폼마다 최신순으로 재정렬하고 새 모델(GPT-6.1 Terra·Claude Fable 5.2/Opus·Sonnet·Haiku 5.5·Gemini 4 Carbon/Neon/Argon/Hydrogen) 추가, 종료 예정·자동 연결 모델(gpt-4.1·gpt-4o·gpt-4o-mini·claude-haiku-4-5·gemini-3.5/3.7-flash) 제거 — 저장돼 있던 값은 대체 모델로 읽힘. **기본값 변경**: OpenAI gpt-4.1→gpt-6.1-terra, Claude haiku-4-5→sonnet-5-5, Gemini 3.5-flash→3.8-flash(모델 선택표 「중가 균형」). 새 모델 ID는 공식 문서로만 확인했고 실제 호출은 아직 — **배포 전 각 플랫폼 짧은 호출 1회 확인 필요(회원 키, 유료 소액·사전 승인)**. 시험 `test:models` 19개. **정정(같은 날, Master `msg_77eaa7b278fe`)**: GPT-6.2 Astra·Sol을 「API 미확인」으로 뺐던 판단이 틀림 — OpenAI 공식 모델 문서에 ID·Chat Completions/Responses 지원이 있어 OpenAI 목록 맨 위에 추가(기본값은 GPT-6.1 Terra 그대로). 요청 구성 순수 시험 `tests/openai-request.test.cjs`(온도·max_tokens·추론 강도 미전송, Responses 대체 1회). `test:models` 24개. **실제 호출 확인 완료(2026-11-19, 주인님 승인 9회)**: 모델 조회(무료) OpenAI 9·Claude 6·Gemini 8개 모두 200, 짧은 생성 9회(gpt-6.2-astra·gpt-6.2-sol·gpt-6.1-terra·claude-fable-5-2·claude-sonnet-5-5·gemini-4-carbon·neon·hydrogen·3.8-flash) 모두 성공·JSON 응답, 대체 호출 0회, 실제 프로그램 호출 코드(contentJson) 그대로 사용. 키: Claude·Gemini 시험 계정 본인 키, OpenAI는 시험 계정에 없어 관리자 계정 키(관리자·시험 계정 공유 지침 2026-11-18). 대체 호출 조건 보완 `d88fb7bfd`·`2614a18e2`·`4a337ead6`(명시 전환 문구만). **다음 배포 때 버전 +0.01·확장 ZIP·DB 함께, 이 줄을 「배포됨」으로.**

> **🗓️ 보관 규칙 「발행 1년 · 생성만 30일」 적용 요청 — 블로그 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시)**: 실제 발행 칸이 없음(`naver_input_status`는 입력 단계, `published_at`은 생성일) → 확장이 발행 성공(주소·시각)을 돌려주는 칸부터 추가 후 `app/api/cron/cleanup-images/route.ts` 조건을 발행 1년 / 나머지 30일로. 관리자·시험 계정(`retention_exempt`) 열외 유지. 다음에 이 프로그램을 손댈 때 적용하고, 끝나면 `docs/TOP_RULE_PERSONAL_ACCOUNT_API.md` §8 「모든 발행형 프로그램 공통」 줄 비고에 「적용: ai-auto-blog vX.YY(날짜)」를 적어 주세요. 전체 표·공통 주의: `docs/HANDOFF_20261111_RETENTION_PUBLISH_1Y.md`
> **❌ 위 「발행 1년」 요청 취소 (2026-11-11 주인님 최종 결정, 세션 `claude-win-rea`)**: 일반 회원은 **발행 여부와 상관없이 30일**, 연장은 **저장 구독·등급·관리자 지정**으로 DB가 자동 처리한다(연장 회원은 `profiles.retention_exempt`가 매일 자동으로 켜짐, 기간 초과 파일은 메인 사이트 중앙 정리). **이 프로그램의 30일 정리 코드는 지금처럼 「`retention_exempt` 회원 제외」만 유지하면 되고 발행 1년 조건을 넣지 않는다.** 근거: `docs/TOP_RULE_PERSONAL_ACCOUNT_API.md` §0 ⚠️ 최종 개정, `docs/PLAN_20261111_MEMBER_STORAGE_QUOTA.md`.

> **🗂️ 「내 자료함」 연동 안내 — 블로그 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시)**: 운영 DB `supabase/migrations/0061_member_assets_video_text.sql`로 이 프로그램의 원고(`blog_posts`, 숫자 id → md5 고정 번호)이(가) 공용 자료 목록 `member_assets`에 자동 등록되고, **원본 줄을 지우면 자료함 줄도 함께 지워집니다**(보관 기간 = 이 프로그램 정리 규칙, 발행된 원고는 「발행 1년」 규칙 대상). **이 프로그램 코드·배포는 바꾸지 않았습니다.** 칸 이름·저장 경로(`{user_id}/…`)·상태 값을 바꾸면 트리거 함수 `member_assets_sync_blog`도 함께 고쳐 주세요(트리거 오류 = 원본 저장 실패). 화면: https://www.buylife.xyz/library · 플랜 `docs/PLAN_20261111_MEMBER_LIBRARY.md` §9

> **최초 작성**: 2026-10-19  
> **상태**: 지속 누적 관리 문서 (Living Improvement Backlog)  
> **프로그램**: 59번 BLOG(원문)생성 자동화 (`ai-auto-blog`, `https://ai-auto-blog.buylife.xyz`)

---

## 2026-11-07 ✅ v1.88로 배포됨(2026-11-20 정정: c44499682 → bfd56fcd1) — 「📨 업무 워크스페이스로 보내기」 (U10 2차, [역할: workspace] Claude Code 윈도우)
- 글 보기(`app/posts/[id]/page.tsx`) 관리 버튼 줄에 버튼(`components/SendToWorkspaceButton.tsx`, 독립 설치본은 숨김) → `POST /api/work-inbox`(출처 확인 → `checkProgramAccessApi` → 회원 본인 `blog_posts` 다시 읽기 → 공용 사본 `lib/workInbox.ts`(`work-inbox-client`, **직접 고치지 말 것** — 기준 `ai-work-workspace/src/lib/workInbox.ts` 수정 후 `--sync`)). 연결 파일 `lib/supabase/admin.ts`(사본이 부르는 경로, 기존 서버 클라이언트 재내보내기).
- 내용: `utils/workInboxContent.ts` — 제목, 본문(요약 첫 줄 + HTML → 마크다운, 이미지·이미지 프롬프트 구역 제외), 구조 데이터 `{ 채널: 네이버 블로그, 상태: draft|failed, 예약일 }`. 이 프로그램은 네이버 발행을 회원이 직접 누르고 발행 주소가 없어 「발행 완료」로 보내지 않는다 — 날짜는 네이버 입력일(없으면 작성일), 워크스페이스 캘린더에서 회원이 상태를 고친다.
- 검수: `npm run test:work-inbox` 4개, `test:extension-api` 38, tsc 0, 새 파일 eslint 0. 다음 배포 때 함께(버전 +0.01·DB·확장 ZIP 버전 맞춤, 화면에서 버튼 → 워크스페이스 받은 업무 → 캘린더 넣기 확인).
- 발견(기존, 이번 변경과 무관): `npm run test:security`의 카테고리 시험 6개가 실패 — v1.84에서 카테고리를 회원별(관리자 분기 제거)로 바꾼 뒤 시험이 옛 「관리자만 변경」 기대값으로 남아 있음. 시험 기대값을 새 규칙으로 고쳐야 함(blog 역할). → ✅ 해결(2026-11-20 정정: 15f5fa64e 시험 기대값 수정, 재실행 security 39/39 통과)

---

## 1. 프로그램 로직 및 비즈니스 기능 개선 과제

1. **실시간 트렌드 키워드 크롤러 및 토픽 추천 확장**:
   - 현재 HTTP, RSS, Perplexity, 쇼츠 기반 글감 수집 외에 네이버 실시간 검색 트렌드 및 구글 트렌드 일일 인기 급상승 검색어 자동 수집 엔진 보강.
   - 수집된 키워드의 검색량 및 경쟁강도를 자동 산출하여 '상위 노출 유망 글감' 라벨 부여.

2. **나노바나나 다중 섹션 이미지 자동 배치 고도화**:
   - 현재 본문 문맥에 따라 생성된 나노바나나 이미지를 서론/본론/결론의 최적 위치에 자동으로 분산 삽입하는 스마트 앵커링 로직 강화.
   - 이미지 캡션 및 대체 텍스트(alt tag) 자동 생성으로 검색엔진 SEO 점수 극대화.

3. **네이버 블로그 원클릭 클립보드 서식 복사 엔진 탑재**:
   - Tiptap 에디터에서 작성된 글과 이미지를 네이버 스마트에디터 ONE의 HTML/클립보드 규격에 맞춰 원클릭 복사할 수 있는 전용 복사 클립보드 직렬화 모듈 탑재.

---

## 2. 사용자 인터페이스(UI) 및 가독성·편의성 개선 과제

1. **에디터 전체 화면 포커스 모드(Zen Mode) 지원**:
   - 글 작성 및 수정 화면(`posts/[id]/edit`)에서 좌측 사이드바와 상단 바를 일시 숨기고 오직 글쓰기에만 집중할 수 있는 무소음 작성 모드 지원.

2. **본문 실시간 글자수 및 형태소 분포 인디케이터**:
   - 네이버 블로그 최적 기준(1,500자~2,500자) 달성 여부 및 핵심 키워드 반복 횟수를 시각적 프로그레스 바로 실시간 피드백.

3. **모바일 뷰포트에서의 Tiptap 툴바 가로 스크롤 최적화**:
   - 모바일(375px~390px) 환경에서 에디터 툴바가 2단 이상으로 깨지지 않고 가로 스와이프 가능한 스크롤 바로 부드럽게 작동하도록 방어.

---

## 3. 플랫폼 내 타 자동화 프로그램과의 연계 가능 기능

1. **49번 롱테일 키워드분석 (`longtail-keyword-expander`) 및 50번 경쟁사 분석 (`competitor-analysis`) 연계**:
   - 발굴된 황금 키워드 리스트를 `ai-auto-blog`의 글감 후보(`/candidates`)로 1클릭 전송하여 즉각적인 고수익 블로그 글 초안 작성 파이프라인 형성.

2. **22번 AI 유튜브 썸네일 프로 (`seo-thumbnail-pro`) 연계**:
   - 작성된 블로그 본문의 제목과 핵심 키워드를 기반으로 블로그 썸네일 및 카드뉴스 이미지를 1클릭으로 제작해 자동 삽입.

3. **26번 네이버 블로그 올인원 (`naver-blog-allinone`) 및 29번 네이버 블로그 에이전트 (`naver-blog-agent`) 연계**:
   - 완성된 원문 블로그 글을 크롬 확장 프로그램 또는 네이버 에이전트 큐로 자동 발송하여 원클릭 예약 발행 연동.

## 2026-10-23 (Claude Code 윈도우) — 소제목 반복 제거 적용(✅ v1.79로 배포됨, 2026-11-20 정정: c9a09ce45 → 873da1202)
- 티스토리 글 18번에서 찾은 「### 작은 제목이 바로 위 ## 소제목을 그대로 되풀이」 문제가 같은 생성기 구조인 이 프로그램에도 해당되어 같은 방식으로 고쳤습니다(지시문 1줄 + 조립 때 `dropRepeatedHeading`). 티스토리는 고친 뒤 실검수(글 19번)에서 반복 0건이었습니다.
- 이 프로그램의 실제 생성 확인은 다음 배포 뒤 글 1편으로 합니다(AI 비용은 그때 주인님께 먼저 여쭙기).

## 2026-10-23 (Claude Code 윈도우, 블로그 전담 `claude-win-20261023-seo-bg`) — ✅ v1.80으로 배포됨(2026-11-20 정정: 6cd2b9783 → b83d352e3): 30일 정리 회원별 기록
- 매일 30일 정리 크론이 **실제로 지운 것만** 회원별로 세어 `usage_logs`(action `cleanup_expired`)에 한 줄씩 남김 — 메인 관리자 「30일 자동 정리」 표·「운영 상태」 진행률용. 공용 기준 `cleanup-usage-log`(기준 `four-cut-comics/src/lib/cleanupUsageLog.ts`) 사본을 `check-shared-modules.mjs --sync`로 받음(직접 고치지 않음). 미리 보기(`?dry=1`)는 기록 안 함, 기록 실패해도 정리는 계속. 다음 배포 때 함께(버전 +0.01).

## 2026-10-26 v1.83 — 보안 업데이트·운영 반영(Codex)

- Next.js/eslint-config-next16.4.2·sharp0.35.5 적용, React19.2.4 유지. 코드 6728a83ab; 새 UI/게시 엔진을 만들지 않았고 기존 작업을 보존했습니다.
- 무료 검사188개·tsc·로컬빌드 통과 → 팀 빌드0 확인 뒤 한 곳씩 배포 → READY/공식alias·HTTP 버전·인증 응답·DB/확장/라이브ZIP v1.83 OK. 최근15분 운영 오류 기록0.
- Vercel 빌드1회(인수인계 앱별1회 승인), AI/이미지/영상 생성0. 운영 ref esgxyikcnnvmlhygjkth의 programs 해당1행만 이전버전/예상다운로드URL 조건으로 갱신했고 배포 도우미의 ops집계 갱신 포함. 회원원고/키/연결/권한/스키마 변경0, 실제 입력/발행/예약0.
- [세 앱 공통 근거](../../docs/analysis-blog-consolidation-20261020/evidence/blog-security-batch-20261026.json)·[이 앱 검사](../../docs/analysis-blog-consolidation-20261020/evidence/ai-auto-blog-security-tests-20261026.json). 실제 회원 화면/확장 설치본 검수는 별도입니다.

## 2026-10-30 배포 키트 작업 중 발견 (Claude Code 윈도우, 세션 `claude-win-20261029-statusbar`)
- **시험 기대값 낡음(✅ 처리 2026-11-10 15f5fa64e, 재실행 security 39·shorts 18 통과 — 2026-11-20 정정)**: `npm run test:security` 6개(categories POST/PATCH/DELETE·GET canManage·관리자 이름 바꾸기·관리자 조회 실패)와 `npm run test:shorts` 1개(analyze 저장)가 실패 — v1.84(10-28) 카테고리 회원별 전환으로 「관리자만 수정·공용 카테고리」 기대가 맞지 않게 됨. 코드 결함이 아니라 시험 기대값을 회원 본인 소유 규칙으로 고쳐야 함(기대값만 수정, 시험 삭제 금지). 우선순위 중간.
- **독립 모드(배포 키트) 스위치 추가**: `lib/deployment.ts` — 자세한 내용은 `AGENTS.md` 맨 위와 `KIT/README.md`.

## 2026-11-01 v1.85 사용법 「✨ 새로 생긴 기능」 카드 (맥미니 `claude-mac-20261101-blog`, 주인님 승인 바로 배포)
- 블로그 정리 뒤 남은 프로그램의 소구점을 사용법(/guide) 맨 위 카드로 안내(기능·설명·「📍 어디서」 실제 메뉴 이름·💡 팁·⚠️ 주의). 컴포넌트 `GuideHighlights.tsx`(블로그 5개 공통 사본, 인라인 스타일). 메인 사이트 소개 문구도 같은 소구점으로 갱신(SQL `docs/program-descriptions/blog-copy-2026-11-01.sql`, DB만). tsc 통과.
