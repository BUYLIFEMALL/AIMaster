# 인수인계 2026-11-26 — Claude(Blog) → Codex(Blog) 임시 담당

> 정정(2026-11-26): 처음엔 받는 쪽을 Codex(Video)로 적었으나 주인님 지시로 **Codex(Blog)**로 바뀜(이전 파일 `HANDOFF_20261126_BLOG_TO_CODEX_VIDEO.md` → 이 파일).

- 넘기는 쪽: [역할: blog] Claude(Blog) `CC-BLOG-01`(윈도우, Orca 터미널 `term_75d65694-bb37-4a9e-a9ca-4f8b93be7b56`) — 크레딧 소진으로 일시 중단
- 받는 쪽은 **Codex(Blog)** `codex-win-20261126-blog`(Orca `term_a0dd371d-0091-493a-a192-618940a3c97e`)다. 주인님 지시로 블로그와 기존 SNS 겸임 업무를 임시로 맡으며, Master가 등록을 확인했다(`msg_49701a3a8978`).
- 지휘: Codex Master `CX-MASTER-01`(Orca `run:run_6e348395e1fe`). 작업 배정·수락·공식 완료는 Master가 한다.
- 기준 시각: 2026-11-26 밤. 이 문서 작성 시점에 **진행 중인 편집 0 · 점유 0 · 미커밋 0**(아래 §6 참고).

---

## 1. 먼저 읽을 것(순서대로)

1. 루트 `CLAUDE.md`·`AGENTS.md` 맨 위 최상위 규칙(0번 저작권 고지, 협업 핵심, 저장소 대량 삭제 재발 방지, `.env*` 금지, 비용 사전 승인, 작은 수정은 모았다 배포)
2. [`AI_TEAM_RULES.md`](../AI_TEAM_RULES.md) — Master 지휘 체계, 보고 방식
3. 역할 파일 [`docs/roles/blog.md`](roles/blog.md) 맨 위 「현재 요약」과 [`docs/roles/sns.md`](roles/sns.md)
4. 이 문서 §3(진행 중인 일)부터

## 2. 맡는 범위

- **블로그 담당**: `ai-auto-blog`(블로그 포스팅 자동화, 교육용 레퍼런스 — 병합·정지 대상 아님) · `tistory-auto-blog` · `naver-blog-agent` · `naver-blog-seo-studio` · `blog-neighbor-care` · `web-crawler`·`web-crawler-saas`(데이터수집 문서 조정, T-12) 등. 상세는 역할 파일.
- **SNS 담당 겸임(2026-11-26 주인님 「너가 sns담당자야」)**: `ai-influencer-studio` · `ai-webtoon-studio` · `four-cut-comics`. 「SNS 몫」이라고 미루지 않고 직접 처리한다.
- **범위 밖**: 백업 카테고리 프로그램(작업 전 운영 DB `programs.is_active`·카테고리 확인), `blog-keyword`(agy 담당).

## 3. 지금 진행 중인 일 — BLOG-PPLX(Perplexity 등급별 모델 선택), 13개 블로그 앱 확대

### 3-1. 배경
주인님 직접 요청: Perplexity 글감 수집에서 회원이 **사용 등급(Tier)에 맞는 모델을 고르고**, 등급·잔액·권한 오류를 정확히 안내받게 한다. Master가 13개 블로그 앱에 한 앱씩 적용하도록 배정했다.

### 3-2. 공식 근거(2026-11-26 확인)
- 모델·등급: https://docs.perplexity.ai/docs/orchestrator/models#access-by-usage-tier · FAQ https://docs.perplexity.ai/docs/orchestrator/faq
- 요지: Sonar Chat Completions는 2026-09-27 지원 종료(Agent API로 자동 변환 중) · 등급은 누적 구매액(T0 $0 / T1 $50 / T2 $250…) · Orchestrator 모델 49개(Tier 0 12 · Tier 1 32 · Tier 2 5) · 등급 부족 = 402 「requires usage tier N…」 · 없는 모델 = 404 「Invalid model …」(Chat Completions에는 `model_not_found` 코드 없음) · 403은 조직·프로젝트 접근 설정 등 여러 원인 · 가입 크레딧만으로는 Orchestrator 불가 · Search API 요청당 $5/1천(fast $1)·모델 파라미터 없음 · 모델 목록 조회 자체의 과금 여부는 문서에 없음.

### 3-3. 앱별 상태

| 앱 | 상태 | 핵심 커밋 |
|---|---|---|
| `ai-auto-blog`(기준 앱) | **로컬 완료·Master 수락(Mac 화면 모의 2/2)·미배포** | 오류 분류 `99b90f475` → 입력 복원·등급 판정 `554af801a` → 모델 표 S1 `0efec8f9b` → S2~S6 `7d3a43087` → 회원별 저장 `936fbf504` → 서버 회원 일치 `17d727b48` → 화면 계정 전환 `5f7b98d52` → 초기 인증 순서 `04536e9cc` → 로그아웃·재로그인 사이 초기화 `8b5e0682f` → 공용 분리 `dc0369038` |
| `tistory-auto-blog`(첫 재사용) | **Mac 재검수 3/3·Master 로컬 수락·미배포** | 코드 `dc0369038`, 공용 등록 `ccd215961`, 보완 `e260f01e1` |
| `naver-blog-agent`(수동 화제 검색) | **Mac 독립 검수 통과·Master 로컬 수락·미배포** | 앱 `66692a4b8`, 공용 등록 `8ded79558` |
| `naver-cafe-poster`(수동 글감 수집) | **Mac 독립 검수 통과·Master 로컬 수락·미배포** | 앱 `ea904c8e9`, 공용 등록 `8e8447921` |
| `threads`(수동 글감 수집) | **Mac 재검수 4/4·Master 로컬 수락·미배포** | 앱 `2f913f6a7`, 공용 등록 `21020ab0c`, 보완 `31a6f4f14` |
| `threads-content-ops`(웹 수동 글감 수집) | **Mac 독립 검수 통과·Master 로컬 수락·미배포** | 앱 `c4cd79d6a`, 공용 등록 `1260fca1d` |
| `insta_auto_poster`(수동 주제 수집) | **Mac 모의 19/19·독립 4/4·Master 로컬 수락·미배포** | 앱 `7fdc3bb1e`, 공용 등록 `cb27ffbab`, 보완 `bb951c67a` |
| `kakao_auto_poster`(수동 리포트) | **Mac 집중 9/9·독립 11/11·기존 예약 대조 5건·Master 로컬 수락·미배포** | 앱 `0b4283d06`, 공용 등록 `5d9545d22`, 게재일 보완 `85f104160` |
| `web-crawler`(한 페이지 수동 AI 목록 분석) | **로컬 구현·모의 45/45·Mac 독립 검수 대기·미배포** | 앱 `af2ee5b3b`, 공용 등록 `a8b07bc4c` |
| 나머지 4개 | **미착수** — Master가 한 앱씩 배정 | — |

### 3-4. 공통/앱별 경계(재사용 방법)
- **공용 사본 4개**(글자까지 동일, 기준 `ai-auto-blog`): `utils/ai/perplexityModels.ts`(모델 49·최소 등급·검증·방식별 비용 안내) · `utils/ai/perplexityErrors.ts`(원문 없는 오류 분류) · `utils/memberScreenGate.ts`(화면 주인 회원·늦은 응답 무시·실행 계획) · `utils/expectedMember.ts`(화면 확인 회원 = 서버 인증 회원). 등록 `scripts/check-shared-modules.mjs`, 표 `docs/SHARED_MODULES.md` `perplexity-shared-*`.
  - 검사: `node scripts/check-shared-modules.mjs --module perplexity-shared` (전체 검사에는 이번과 무관한 기존 문제 10건이 있어 반드시 `--module`로)
  - 고칠 때: 기준(ai-auto-blog)만 고치고 `--module perplexity-shared --sync`, 사본 앱 시험 다시.
- **앱 전용**(앱마다 따로): `utils/ai/perplexitySetting.ts`(브라우저 저장 키 `<앱>:perplexity-setting:<회원 id>`) · `utils/collectDraft.ts`(탭 저장 접두사, ai-auto-blog `aiab.` / tistory `tab.`) · `components/settings/PerplexityPreference.tsx` · 설정 화면(회원 id 전달)·키 행(카드) · 후보 화면 · `app/api/candidates/perplexity/route.ts`(후보 표 이름) · `app/api/perplexity/models/route.ts` · `utils/ai/collector.ts`의 Perplexity 부분.
- **다음 앱 적용 순서(티스토리에서 쓴 방법)**: 0번 고지 확인 → ACTIVE_WORK에 경로 공개 점유 → 공용 4개 등록·`--sync` → 앱 전용 파일 옮기기(표 이름·오류 문구 함수·앱 고유 기능 유지) → 기준 앱 시험 5파일(`perplexity-errors`·`perplexity-models`·`perplexity-flow`·`member-screen-gate`·`collect-draft`) 그대로 실행 → 앱 전체 시험·tsc·ESLint·로컬 빌드 → 커밋 → 점유 해제 → Master 회신. 스크립트 예: 저장소 밖 scratchpad의 `port_tistory_pplx_20261126.py`(세션 임시 폴더라 없을 수 있음 — 이 문서 내용으로 재작성).

### 3-5. 반드시 지킬 동작(Master가 반례로 확인한 것들)
- 회원 본인 키만, 저장 설정이 없으면 **지금 Sonar 요청과 바이트 동일**
- 잘못된·접두사 없는 모델은 **제공자 요청 전** 설정 오류(400 `setting`), 조용한 대체 금지
- 자동 재시도·자동 다른 유료 모델 대체 0, 원문·키는 화면·로그에 0
- 402 이유 불명은 `tier_or_balance`로 단정 금지, 「가입 크레딧만」이라고 단정 금지, 등급과 프로젝트 권한을 분리 안내
- 설정은 **회원별 키**로만(같은 브라우저 다른 회원 이어받기 금지, 예전 공용 키 이관 금지)
- 수집·모델 목록 요청에 머리글 `x-expected-member`(화면 확인 회원), 서버는 **키 조회 전에** 서버 인증 회원과 비교(새 방식·새 경로 필수, 예전 Sonar 호환) → 다르면 409 `member_mismatch`
- 후보 화면: 로그인 상태 구독, 실제 회원 변경·로그아웃만 초기화(토큰 갱신·설정 왕복은 유지), 늦은 이전 회원 응답 무시, 초기 조회 중 먼저 온 이벤트 우선, 화면에 그려진 회원과 다르면 무조건 먼저 초기화
- 최초 후보 페이지의 서버 JSX props에도 후보·건수·키 등록 상태·계정 연동 자료를 싣지 않는다. 브라우저 회원 확인 뒤 회원 전용 조회를 보내고, 서버는 기대 회원과 이용 권한을 확인한 뒤에만 자료를 읽는다. 인스타 보완 `bb951c67a` 참고.

### 3-6. 남은 일·승인 필요
1. **Master 후속 배정**을 확인한다. 웹 크롤러 수동 AI 목록 분석 `af2ee5b3b`의 Mac 독립 검수 결과에 따라 보완하거나 다음 앱 한 개를 배정받는다.
2. **실계정 검수(유료, 별도 승인)**: 가입 크레딧만 / Tier 0 / Tier 1 / Tier 2 계정에서 모델 목록·거절 안내·실제 호출 각 1회
3. **배포(빌드 비용, 별도 승인)**: ai-auto-blog·tistory는 다음 배포 때 버전 +0.01(확장 코드 변경 없음 → manifest·ZIP·DB 버전만, `node scripts/check-extension-release.mjs <slug>`)
4. **로컬 빌드 주의(tistory)**: 작업 중 package.json이 잠깐 깨졌던 내용이 `tistory-auto-blog/.next` Turbopack 캐시에 남아 기본 빌드만 실패. 다른 세션과 겹칠 수 있어 지우지 않았음. 로컬 Turbopack 빌드 전 `.next/cache` 비우기(또는 `npx next build --webpack`으로 확인). Vercel 빌드는 영향 없음.

## 4. 그 밖의 미배포 대기(다음 그 앱 배포 때 함께)
- `threads` Perplexity 401/403 안내 분리 `9b8e91c79`(Master 후보 수락, 다음 Threads 묶음)
- `naver-blog-agent` 연결 기기 표시 `ee572635f`·`d43219384`(검수 수락 `0460b0f2a`)
- `tistory-auto-blog` v2.02는 **배포 완료**(대표 이미지·두 창 전송·로그인 검수 통과) — 이번 Perplexity와 묶지 않음
- 전체 목록: `docs/PENDING_DEPLOYS.md`(다른 세션 미커밋이 있을 수 있어 편집 전 `git diff` 확인)

## 5. SNS 겸임 남은 일
- `ai-influencer-studio` 문서 v1.37 시험 줄에 「두 창 전송 통과」 기록(SNS 겸임 정리 뒤로 미뤄 둠)
- AI 인플루언서 P3의 개별 배정은 기존 `CC-SNS-01`이 맡는다(`msg_49701a3a8978`). SNS 관련 파일을 편집할 때는 `docs/ACTIVE_WORK.md`와 `git status`를 먼저 확인한다.
- SNS Lab은 지정 DEV가 정해질 때까지 보류

## 6. 작업 방식(이 팀의 규칙)
- **보고**: Master에게 `orca orchestration send --to run:run_6e348395e1fe --from "$ORCA_TERMINAL_HANDLE" --type status --subject … --body-file <파일>`, 배정 메시지 회신은 `orca orchestration reply --id <msg> --from … --body-file <파일>`. 수신함 `orca orchestration check --terminal "$ORCA_TERMINAL_HANDLE" --full`. 맥미니 `CX-QA-01`: `--to term_2fdeb224-7ad6-496e-b231-fd85571af95a`.
- **회신 파일 사고 교훈(2026-11-26)**: 같은 이름의 옛 파일이 남아 엉뚱한 보고가 나간 적이 있다 → 회신 파일은 **매번 새 이름**(예: `reply_<주제>_<SHA>.txt`), 보내기 전 첫 줄 제목·대상 SHA를 `grep`으로 확인한 뒤 전송.
- **편집 순서**: `docs/ACTIVE_WORK.md`에 경로 공개 점유(공용 문서는 `node scripts/safe-commit.mjs --begin docs/ACTIVE_WORK.md --as <세션>` → 편집 → `safe-commit.mjs "<msg>" docs/ACTIVE_WORK.md --as <세션>`) → 편집 → 커밋 → 점유 해제 → 회신. 후속 보완도 다시 점유.
- **커밋**: 일반 파일 `node scripts/commit-paths.mjs "<msg>" <내 경로>... --as <세션>`, 공용 문서(`check-shared-modules.mjs`·`SHARED_MODULES.md`·HANDOFF 등)는 `safe-commit.mjs`. 커밋 SHA는 `git log -1 --format=%h -- <내 경로>`로 확인. **push·force·`--no-verify`·`git stash`·fetch 금지**(push는 Master 순번).
- **남의 것**: `ai-auto-blog/supabase/.temp/` 등 남의 미커밋 파일은 넣지 않는다. 다른 세션 점유 경로는 고치지 않는다.
- **시험**: TDD(시험 먼저 → 실패 확인 → 구현). 외부 호출은 모의 fetch로(실제 유료 0). 앱 전체 `node --test tests/*.test.cjs`, `npx tsc --noEmit -p .`, 바꾼 파일 `npx eslint <파일>`, 로컬 빌드.
- **운영**: 운영 DB(`esgxyikcnnvmlhygjkth`)는 기본 읽기만. 비용·빌드·배포·운영 쓰기는 주인님 사전 승인. `.env*`에 아무것도 쓰지 않는다. 티스토리 로그인·확장 폴더 선택·실제 첨부·유료 생성은 회차마다 승인·주인님 직접.
- **주인님 대상 글**: 쉬운 한국어 존댓말, 「계약」 대신 「동작 규칙」, 동그라미 숫자 금지, 끝에 비용 리포트.

## 7. 다음 첫 단계(임시 담당)
1. `orca orchestration check --terminal "$ORCA_TERMINAL_HANDLE" --full`로 웹 크롤러 수동 AI 목록 분석 `af2ee5b3b`의 Mac 검수 결과와 Master 후속 배정을 확인한다.
2. 다음 앱을 배정받으면 §3-4 순서를 따른다.
3. Claude(Blog) 복귀 시 아래 작업 기록에 커밋 SHA·시험 결과·남은 일을 갱신해 인계한다.

## 임시 담당 작업 기록

- **2026-11-26 · Codex(Blog) 인수** — Master 통보 `msg_c211bcab31f3`, 등록 확인 `msg_49701a3a8978`. 고정 티스토리 후보 `dc0369038`과 공용 등록 `ccd215961`을 대조했다. 메인 PC에서 모의 시험 46/46, 공용 사본 4/4, ai-auto-blog·티스토리 0번 고지를 확인했다. 남은 일은 Mac 독립 검수 결과와 후속 배정 확인, 별도 승인 범위인 실계정 검수·배포다.
- **2026-11-26 · 티스토리 설정 왕복 보완** — Mac 첫 검수 `msg_38bcc3f1f95d`에서 일반 설정 링크의 입력 손실을 발견했다(4/5). Master 배정 `msg_816ac8fd1e51`에 따라 두 설정 링크에 같은 초안 저장을 연결했다(`e260f01e1`). 메인 PC 모의 시험 49/49로 같은 회원의 한 번 복원, 다른 회원의 미복원, 자동 수집 0을 확인했다. 결과 `msg_88cc7b7fefa9` 제출, Mac 재검수와 후속 배정 대기.
- **2026-11-26 · 티스토리 수락과 네이버 재사용** — 티스토리 Mac 재검수 `msg_b96adb50ab63` 3/3, Master 로컬 수락 `msg_3781e6c4c203`. 해당 배정으로 네이버 수동 검색만 구현했다. 앱 `66692a4b8`, 공용 `8ded79558`. 모의 22/22, 타입 검사 통과, 네이버·티스토리 사본 8/8 일치, 0번 고지 확인. Master 제출 `msg_e8f354dabcd9`. 맥미니 독립 검수와 후속 배정 대기. [네이버 변경 기록](../naver-blog-agent/docs/IMPROVEMENTS.md)
- **2026-11-26 · 네이버 블로그 수락과 카페 재사용** — 네이버 블로그 Mac 검수 `msg_76b5f402c848`, Master 수락과 카페 배정 `msg_0a063effecef`. 카페 수동 수집 앱 `ea904c8e9`, 공용 `8e8447921`. 모의 11/11, 타입 검사 통과, 공용 사본 12/12 및 0번 고지 확인. 예약 엔진의 Sonar 요청·초안 저장·실패 처리는 고정 모의로 호환 확인. Master 제출 `msg_31854ebb2f39`. 맥미니 독립 검수와 후속 배정 대기. [네이버 카페 변경 기록](../naver-cafe-poster/docs/IMPROVEMENTS.md)
- **2026-11-26 · 네이버 카페 수락과 Threads 재사용** — 카페 Mac 검수 `msg_3ab668f332d5`, Master 수락과 Threads 배정 `msg_a7d334de0466`. Threads 수동 수집 앱 `2f913f6a7`, 공용 `21020ab0c`. 모의 16/16, 타입 검사 통과, 공용 사본 16/16 및 0번 고지 확인. 기존 401·403·OpenAI 안내에서 회귀 없음, 계정 불일치 시 후보와 늦은 결과를 제외함을 모의 확인. Master 제출 `msg_5e28db990553`. 맥미니 독립 검수와 후속 배정 대기. [Threads 변경 기록](../threads/docs/IMPROVEMENTS.md)
- **2026-11-26 · Threads 최초 화면 보완** — Mac 검수 `msg_57cdfc009599`에서 회원 확인 전 이전 후보가 표시되는 경우를 찾았다. Master 배정 `msg_595600acdefa`로 첫 서버 출력과 브라우저 확인 대기에 안내만 표시하도록 수정했다(`31a6f4f14`). 새 회귀 3개 수정 전 실패·수정 뒤 통과, 집중 시험 19/19·타입 검사 통과·0번 고지 확인. Master 제출 `msg_45b847e9bee7`, Mac 국소 재검수 대기.
- **2026-11-26 · Threads 수락과 Threads 콘텐츠 운영 재사용** — Threads 보완 Mac `msg_481eaace61a6` 4/4, Master 수락 및 다음 배정 `msg_3f8f590ce593`, 경로 승인 `msg_762b62bdd693`. Threads 콘텐츠 운영 웹 수동에 Sonar Pro 기본과 Search 두 방식을 연결했다. 앱 `c4cd79d6a`, 공용 `1260fca1d`, 제출 `msg_2618d3759c7b`. 계정 확인 대기와 전환, 두 설정 링크의 1회 입력 복원, 명시적 재실행을 포함해 모의·회귀 52/52, 타입 검사, 공용 사본 20/20, 0번 고지 확인. 맥미니 검수와 후속 배정 대기. [Threads 콘텐츠 운영 변경 기록](../threads-content-ops/docs/IMPROVEMENTS.md)
- **2026-11-26 · Threads 콘텐츠 운영 수락과 인스타 재사용** — Threads 콘텐츠 운영 Mac `msg_ff9b83d11726`, Master 수락 및 인스타 배정 `msg_f17676af8949`, 범위 승인 `msg_836900b217b4`. 인스타 수동 주제 수집 앱 `7fdc3bb1e`, 공용 `cb27ffbab`, 제출 `msg_493b46e720d7`. 기존 Sonar Pro 72시간 요청·후보 출처·글쓰기 연결, 등급·비용 안내, 계정 확인·전환과 두 설정 링크에서 방식·시드 복원을 모의 시험 13/13으로 확인했다. 타입·ESLint·0번 고지 통과, 공용 사본 24/24 일치. 맥미니 검수와 후속 배정 대기. [인스타 변경 기록](../insta_auto_poster/docs/IMPROVEMENTS.md)
- **2026-11-26 · 인스타 초기 후보 서버 응답 보완** — Mac `msg_fe1fb73336c1`은 첫 HTML에 자료가 없더라도 서버 JSX props에 회원 자료가 포함되는 경우를 확인했다. Master `msg_6d84f8fdff96` 배정으로 최초 페이지와 회원 확인 뒤 자료 조회를 나눴다. 보완 `bb951c67a`, 제출 `msg_b4153289f1e0`. 모의 19/19로 초기 자료 조회 없음, 409에서 후보·키·NewsBlur 조회 없음, 전환 뒤 지연 응답 폐기, 수집 뒤 목록 갱신 및 기존 연결을 확인했다. 타입·ESLint·0번 고지 통과. 실제 Next Flight 전송은 미검증이며 Mac 재검수 대기.
- **2026-11-26 · 인스타 로컬 수락과 카카오 재사용** — 인스타 Mac `msg_42487266f6cb` 모의 19/19·독립 4/4, Master 수락과 카카오 배정 `msg_b9280464c001`, 카카오 범위 승인 `msg_4466a64afdcd`. 카카오 수동 리포트 앱 `0b4283d06`, 공용 `5d9545d22`, 제출 `msg_63aecd721d3e`. 한국 날짜 조회 기간, 같은 회원 자료 조회, 설정 복원, 불명확한 결과의 같은 탭 재실행 제어, 예약 Sonar 바이트·이미지·저장·발송 순서를 모의 15/15로 확인했다. 타입·ESLint·0번 고지 통과, 사본 28/28 일치. 실제 API·발송과 배포는 별도이며 카카오 Mac 독립 검수 대기. [카카오 변경 기록](../kakao_auto_poster/docs/IMPROVEMENTS.md)
- **2026-11-26 · 카카오 게재일 보완과 수락** — Mac `msg_6a7d0cb5bdcf` 반례로 승인 경로 두 곳에서 실제 달력 날짜를 검증했다. 보완 `85f104160`, 제출 `msg_2512dae7acb9`, Mac 재검수 `msg_3ca75a27e68f` 집중 9/9·독립 11/11·기존 예약 비교 5건 일치, Master 로컬 수락 `msg_c19e1773db0c`.
- **2026-11-26 · 웹 크롤러 수동 AI 목록 분석** — 조사 `msg_aaaaaceb2bd9`, 승인 `msg_e9d0a5ce9c22`, 앱 `af2ee5b3b`, 공용 `a8b07bc4c`, 제출 `msg_9480fc88c542`. 같은 회원을 확인한 뒤 제공자 이름 조회와 기존 Sonar·Sonar Pro의 본인 키 요청을 연결했다. 설정 복귀 시 URL과 모델만 한 번 복원한다. 합성 모의 45/45, 타입·0번 고지 통과, ESLint는 카카오 Next 설정 지정으로 통과, 사본 31/31 일치. 실제 사이트·API·배포 없이 맥미니 독립 검수 대기. [웹 크롤러 변경 기록](../web-crawler/IMPROVEMENTS.md)
