# 인수인계 2026-11-27 — Claude-blog(CC-BLOG-01) → 다음 세션

- 넘기는 쪽: [역할: blog] **Claude-blog** `CC-BLOG-01`(윈도우, Orca `term_115f7ed6-c046-4f6d-b033-d5f06078dbf4`)
- 이유: 주인님 지시 「다른 세션에서 이어갈테니 인수인계 문서로 만들어놔」(2026-11-27)
- 지휘: Codex-master `CX-MASTER-01`(Orca `run:run_6e348395e1fe`). 배정·수락·공식 완료는 Master.
- 이 문서 작성 시점: **제품 파일 편집 0 · 점유 0 · 공유 작업 폴더 미커밋 0**(제품 경로). 진행 중 작업은 저장소 밖 격리 위치에서만 했고, 그 변경은 이 폴더의 패치로 보존했다.

## 1. 이름·역할
- 호칭 **Claude-blog**(2026-11-27 주인님 지정, 이전 Claude(Blog)). 블로그 자동화 담당. SNS(인플루언서·웹툰·4컷)는 **Codex-sns(CC-SNS-01)** 정식 담당이라 겸임 해제.
- 지금은 Master 교차 배정으로 `competitor-analysis`(키워드·경쟁사 분석, 마케팅)도 맡고 있다.
- 먼저 읽을 것: 루트 `CLAUDE.md` 최상위 규칙, `AI_TEAM_RULES.md`, `docs/roles/blog.md`, `docs/HANDOFF_20261126_BLOG_TO_CODEX_BLOG.md`(끝의 역인수인계 절 포함).

## 2. 진행 중인 작업 — 경쟁사 분석 「방금 실행의 부분 실패 안내」 격리 후보

### 2-1. 배정
- Master `msg_8c4504ccfd49`(등록 `2b3893c9b`). **기준 커밋 `00679423e`**(앱 트리 `b5fd3da62d8ad1891a3e7e6acf3b784e69c3ee84`).
- **정확 6경로**(그 밖은 고치지 않음):
  1. `competitor-analysis/lib/actions/analysis.ts`
  2. `competitor-analysis/components/keywords/KeywordActions.tsx`
  3. `competitor-analysis/components/keywords/JobListSidebar.tsx`
  4. 새 `competitor-analysis/components/keywords/ResearchFailureNotice.tsx`
  5. `competitor-analysis/app/(dashboard)/keywords/[id]/jobs/[jobId]/page.tsx`
  6. 기존 `competitor-analysis/tests/perplexity-errors.test.mjs`
- **반드시**: 실제 공유 worktree에 파일 작성·커밋 없이 **격리 패치 생성만**. 외부 API·배포·다른 영역 변경 0. 공용 사본 등록은 Master 보류.
- **금지**: 회사 프로필이 없는 것을 실패로 추정, 주소 쿼리(`?research_failed=`), DB 영속, 응답 원문·키 노출.
- **보고할 것**: 패치 SHA-256, 결과 blob(파일별), 모의 시험 근거 해시(시험 출력 등).

### 2-2. 지금까지 한 것(격리 위치)
- 격리 사본: 저장소 밖 scratchpad `ca-notice-iso-00679423e/competitor-analysis`(`git archive 00679423e competitor-analysis` + `node_modules` 정션). 세션 임시 폴더라 사라졌을 수 있다 → 아래 2-4로 다시 만든다.
- **시험만 먼저 썼다(구현 전)**: 이 폴더의 [`competitor-notice-tests-wip.patch`](competitor-notice-tests-wip.patch)(91줄, SHA-256 `05d4a7beb6c8955cffe8a8fa3f3f7b7b2a15ec925aab1a720ae3d684684c0184`, 기준 파일에 `git apply --check` 통과). 기존 4개 시험 뒤에 새 시험 5개:
  1. 한 도메인이 402 등급 실패면 결과가 `{ jobId, researchFailures: { failed: 1, codes: { tier: 1 } } }`, 원문·도메인 없음 / 실패가 없으면 `{ jobId }`(지금과 같음)
  2. `stashResearchFailures(storage, jobId, f)` → `takeResearchFailures(storage, jobId)`가 그 작업에만 한 번 돌려주고 지움, 다른 jobId는 null
  3. 저장소 차단·null이면 예외 없이 false(이동은 계속), 깨진 값·허용 밖 코드·음수 제거, 실패 0이면 null
  4. `researchFailureLines(f)` — 허용 코드별 고정 한국어 안내(「회사 조사 n곳」·등급·잔액/크레딧·「다시 분석」), 모든 코드에 2줄 이상
  5. 화면 정적: 두 진입점에서 `stashResearchFailures(`가 기존 `router.push(\`/keywords/${keywordId}/jobs/${result.jobId}\`)`보다 앞, 쿼리 문자열 없음 / 결과 화면에 `<ResearchFailureNotice jobId={params.jobId} />`가 「분석 · 총 검색결과」 줄 뒤, `searchParams` 없음 / 컴포넌트는 `sessionStorage`만(localStorage·fetch·supabase 없음)
- 결과: 기존 4개 통과, 새 시험은 구현이 없어 실패(정상 — 빨간 단계 확인 완료).

### 2-3. 구현 설계(다음 세션이 할 일)
- `analysis.ts`
  - 15~19행 `RunAnalysisState`에 `researchFailures?: { failed: number; codes: Partial<Record<PerplexityErrorCode | "other", number>> }`
  - 112~125행 도메인별 catch(123행)에서 허용 코드만 세기(`isPerplexityRequestError(err) ? err.code : "other"`), 도메인·원문 없음. 기존 로그 한 줄·성공 저장 그대로
  - 160행 `return { jobId: job.id }` → 실패가 있을 때만 `researchFailures` 포함
- 새 `ResearchFailureNotice.tsx`("use client")
  - 키 `researchRunKey(jobId) = "competitor-analysis:research-run:" + jobId`
  - `stashResearchFailures(storage, jobId, f): boolean`(try/catch, 실패 false), `takeResearchFailures(storage, jobId)`(읽고 즉시 삭제, 형식 검사, 허용 코드만, 실패 0이면 null), `researchFailureLines(f): string[]`(고정 안내)
  - 기본 내보내기 컴포넌트 `({ jobId })`: 마운트 때 `window.sessionStorage`로 한 번 take → 있으면 노란 안내 칸, 없으면 아무것도 안 그림
  - 허용 코드: `auth·balance·tier·tier_or_balance·forbidden·rate_limit·model·setting·upstream·other`(`lib/ai/perplexityErrors.ts`의 `PerplexityErrorCode` + other)
- 두 진입점(`KeywordActions.tsx` 26~27행, `JobListSidebar.tsx` 36~37행): `else if (result.jobId)` 안에서 `if (result.researchFailures) stashResearchFailures(tabStorage(), result.jobId, result.researchFailures)` 뒤 기존 push 그대로(저장 실패해도 push)
- 결과 화면(`page.tsx`): 83~85행 분석 시각 `<p>` 바로 뒤에 `<ResearchFailureNotice jobId={params.jobId} />`, import 추가. 서버 화면은 이미 job을 회원 본인 것만 조회(35·43행)
- 시험 모의: 시험 파일은 esbuild로 실제 코드를 묶고 `react`·`react/jsx-runtime`을 가짜 모듈로 바꿔 순수 함수만 검사한다(위 패치에 들어 있음)

### 2-4. 이어서 하는 순서
1. 격리 위치 다시 만들기(저장소 밖): `git archive 00679423e competitor-analysis | tar -x -C <격리폴더>` → `<격리폴더>/competitor-analysis/node_modules`에 `D:\AIMaster\competitor-analysis\node_modules` 정션
2. 격리 폴더에서 `git apply`로 [`competitor-notice-tests-wip.patch`](competitor-notice-tests-wip.patch) 적용(줄 끝 차이가 있으면 `--ignore-whitespace`)
3. 격리 폴더 루트에서 `node competitor-analysis/tests/perplexity-errors.test.mjs` → 새 시험 실패 확인 → 2-3대로 구현 → 9/9 통과
4. 격리 폴더에서 `npx tsc --noEmit -p competitor-analysis`, 바꾼 파일 ESLint, 기존 `tests/retention.mjs`·`expansion.mjs`·`partners.mjs`·`partners-database.mjs`
5. 기준 대비 패치 생성(줄 끝은 `--strip-trailing-cr`), 패치 SHA-256·파일별 결과 blob(`git hash-object`)·시험 출력 해시를 Master에 회신(`orca orchestration reply --id msg_8c4504ccfd49 …`)
6. **공유 worktree에는 쓰지도 커밋하지도 않는다**(Master 지시). 공유 반영은 Master가 따로 지시할 때만.

## 3. 그 밖의 상태
- **완료·커밋됨**: 경쟁사 분석 서버 오류 원문 차단 `00679423e`(Master 「격리 후보」 요청이었는데 공유 HEAD에 직접 커밋함 — Master 확인 `msg_e4b2df230790`, 이후 공유 편집 금지 지시). 시험 4/4.
- **공용 사본 등록 보류**: `scripts/check-shared-modules.mjs` 808행 `perplexity-shared-errors` copies와 `docs/SHARED_MODULES.md` 84행에 `competitor-analysis/lib/ai/perplexityErrors.ts` 추가 예정. 두 파일은 `docs/ACTIVE_WORK.md` 52행 mall-builder M1(CC-B2B-BACK-01, Sub PC, 11-19~)이 점유 중 → Master 조정 대기.
- **BLOG-PPLX 확대**: Perplexity 호출 앱 13개 중 9개 처리 끝, shots는 영상 담당 처리, 남은 부동산·워크스페이스는 각 담당 몫(Master 회신 `msg_977cc256c020`).
- **배포 승인 대기**: AI 자동 블로그 `e9eca638`(복귀 `dpl_7h5EbsMUng9JbAtuZ9ykXFpEwu2t`)·티스토리 `345bc333`(복귀 `dpl_DNztLs9bY2gyL5ieC3emoK3MPpzw`) — 빌드·공개 전환·실계정 4종 모두 주인님 승인 필요. 재검수·배포 금지(Master).

## 4. 작업 규칙(요약)
- 편집 전 점유, 커밋은 `node scripts/commit-paths.mjs`·공용 문서는 `safe-commit.mjs`(새 파일은 commit-paths — safe-commit은 새 파일을 빈 내용으로 커밋할 수 있음), push·stash·force·`--no-verify` 금지, `git add/rm`으로 공용 스테이징 직접 수정 금지
- 회신 파일은 매번 새 이름, 보내기 전 첫 줄 제목·대상 SHA 확인
- 유료 호출·운영 DB 쓰기·배포는 주인님 승인 뒤, `.env*`에 아무것도 쓰지 않음
- 주인님께는 쉬운 한국어 존댓말(「계약」 대신 「동작 규칙」, 동그라미 숫자 금지), 끝에 비용 리포트

## 이어받은 세션 작업 기록
(다음 세션이 날짜·한 일·SHA·남은 일을 여기에 추가)

- **2026-11-27 · 새 Claude-blog 세션 인수** — 주소 `term_24c8cab8-06b6-4288-b3c7-661414b7ccd5`. 이 문서·역인수인계 `1f4eb75e1`·역할 문서·마스터 플랜 18:30/18:50 줄을 읽고 수락했다. 공지 Master `msg_e34fa60ff86e`·이전 단말 `msg_8accac287477`·맥미니 `msg_948529e5e037`(Codex(Blog) 단말은 닫혀 있어 전송 불가, 반납 완료라 영향 없음). 제품 편집 0. 남은 일: Master 재개 지시를 받으면 §2-4 순서로 경쟁사 격리 구현.
- **2026-11-27 · 경쟁사 부분 실패 안내 격리 구현 완료(공유 worktree 제품 편집 0)** — 재개 알림 Master `msg_71822ae6f3fa`. 기준 `00679423e` 깨끗한 사본에 시험 초안(05d4a7be…0184)을 적용해 빨간 단계 확인 → 설계 §2-3대로 구현. 결과 패치 [`competitor-notice-impl-6paths.patch`](competitor-notice-impl-6paths.patch)(정확 6경로, 248줄 추가·3줄 삭제, SHA-256 `05609815474fccb509d89c8b7fd6e4972821d7befe828343618c6d7e209451f3`, 기준에 `git apply --check` 통과·패치만 적용한 별도 사본에서도 9/9).
  - 파일별 결과 blob: `analysis.ts` e6aae07a · `KeywordActions.tsx` 8cbab98e · `JobListSidebar.tsx` 9efce7cf · 새 `ResearchFailureNotice.tsx` e032a4e8 · 결과 화면 `page.tsx` 6c013e8a · 시험 e685e2d6.
  - 시험: 원문 차단 시험 9/9(출력 [`competitor-notice-test-out.txt`](competitor-notice-test-out.txt), SHA-256 `1ed95e65fef817ebaaf629e326d8b1798c311d24c685e4ba59d026f1f600255c`), `tsc --noEmit` 0, 바꾼 5파일 ESLint 0(앱에 설정 파일이 없어 `eslint-config-next/core-web-vitals`를 임시 지정), 기존 retention·expansion·partners 9·partners-database 8 통과. 외부 API·DB·배포 0.
  - 주의: 격리 사본에서 retention 시험이 `docs/evidence/member-retention-actions.json`을 다시 써서 패치에서 뺐다(6경로만).
  - 남은 일: 맥미니 독립 검수 → Master 판정 → 공유 반영 지시가 있을 때만 반영. 화면 실물(375px 포함) 확인은 반영 후.
- **2026-11-27 · 맥미니 P3 지적 보완(Master `msg_1bf515b314a8`)** — 맥미니 `msg_d98e10b0edb7`의 두 P3(개발 Strict Mode 효과 재실행 때 안내가 사라짐, 삭제 실패 저장소에서 새로고침 때 다시 보임)를 `ResearchFailureNotice.tsx`·시험 파일 두 경로만 고쳤다. 보완판 패치 [`competitor-notice-impl-6paths-v2.patch`](competitor-notice-impl-6paths-v2.patch)(기준 `00679423e`, 294줄 추가·3줄 삭제, SHA-256 `cf33b23a7f61bd75dc2c3c69f92a7f0a2cdce814076103de3b2a7a662c39faea`, `git apply --check` 통과).
  - 바뀐 blob: `ResearchFailureNotice.tsx` e032a4e8 → `b849347514a90826a38b5def5ee1de358ebe7b0e`, 시험 e685e2d6 → `38900a6cb327dca8a13014ba6880a087bb0d7000`. 나머지 4경로 blob 그대로.
  - 고친 내용: 효과가 빈 결과를 받으면 덮어쓰지 않음, 상태에 jobId를 함께 담아 다른 작업에는 예전 안내를 보이지 않음, `removeItem` 실패 때는 표시하지 않음.
  - 단위 시험 11/11(새 2개는 각각 구현 전 실패 확인) — 출력 [`competitor-notice-test-out-v2.txt`](competitor-notice-test-out-v2.txt) SHA-256 `e3fedb0e3a1b5fcde03846aaa3e0294a3e849b8ee92d2c9e1de06ec15969912b`. tsc 0, 컴포넌트 ESLint 0, retention·expansion·partners·partners-database 통과.
  - 실제 React 회귀: 설치된 React 18.3.1 개발판 `<StrictMode>` + Playwright 실제 Edge(보이는 창) [`strict-mode-check/`](strict-mode-check/). 고치기 전 `result-before.json` A 안내 0·C 지우기 실패 때 1(결함 재현) → 고친 뒤 `result-after.json` A 1·B 0·C 0·D 0, 외부 요청 0, pass true.
- **2026-11-27 · v3 — Windows 독립 검수 A→B→A 경계 보완(Master `msg_3a18a2d6b8b7`, Codex-test `msg_859eb7cc7ec4`)** — v2는 같은 인스턴스에 job A→B→A를 주면 이미 소비한 안내를 다시 표시했다([1,0,1]). 효과에서 꺼낸 값이 없을 때 같은 job이면 유지, 다른 job이면 지우도록 고쳤다(`ResearchFailureNotice.tsx`·시험 두 경로만). v3 패치 [`competitor-notice-impl-6paths-v3.patch`](competitor-notice-impl-6paths-v3.patch)(기준 `00679423e`, 302줄 추가·3줄 삭제, SHA-256 `6fbbcbd6640cd1eeb0d51293d21dd421cce09218290cce19680f2b698c3d77a1`, `git apply --check` 통과).
  - blob: `ResearchFailureNotice.tsx` `e7ff810015e8d0220b31f19043f4018d44b4c69b`, 시험 `c47001349687c362d2cf35c0c04e2767fa19301b`, 나머지 4경로 그대로(e6aae07a·8cbab98e·9efce7cf·6c013e8a).
  - 단위 11/11(A→B→A 단계는 구현 전 실패 확인), 출력 SHA-256 `07018ed57b6ed444910ad48b0b51a439eba23aca1cd3d38cc4b62860db1db3c0`. tsc 0, 컴포넌트 ESLint 0, 기존 시험 4종 통과.
  - 실제 React 18.3.1 개발 StrictMode + 실제 Edge: [`strict-mode-check/result-before-v3.json`](strict-mode-check/result-before-v3.json)(v2: E 1,0,1) → [`result-after-v3.json`](strict-mode-check/result-after-v3.json)(A 1·키 소비·B 0·C 삭제 실패 0·D 다른 job 0·원래 키 보존·E 1,0,0·F 읽기 실패 0, 외부 요청 0, pass). 두 분석 버튼 [`entry-check/result-entry-v3.json`](entry-check/result-entry-v3.json): 정상·저장 실패·sessionStorage 접근 실패 모두 두 버튼 이동 1회, 정상만 저장, 외부 요청·화면 오류 0, pass.
- **2026-11-27 · v3 Windows 독립 검수 통과** — Codex-test `msg_3a43d32548fd`: `00679423e` + v3 패치(`6fbbcbd6…77a1`)를 자체 React StrictMode/Edge 하네스로 재시험해 PASS. 같은 인스턴스 A→B→A v2 [1,0,1] → v3 [1,0,0], 재마운트 [1,0,0], 최초 표시·키 소비·새로고침·다른 작업·삭제/읽기 오류 통과, 두 분석 버튼 정상·setItem 실패·getter 실패 모두 이동하고 정상만 안내. 외부 요청·페이지 오류 0, 공유 파일 변경 0. 결과 GT1 `%TEMP%/codex-test-competitor-p3-kYhyry/result.json` SHA-256 `4cc77fa400a8d7770fe53c9b2af7d1d51fc29c50f8bba9d098259df09f8028c8`. 격리 검수 수락 권고 — 공유 반영 판정은 Master. 실제 Next 라우터·운영은 미검증.
- **2026-11-27 · 공유 반영 완료(Master `msg_896cac7c202e`)** — v3 정확 6경로를 공유에 반영, 제품 커밋 `1784b2766`(blob 격리와 일치). 공유 폴더 시험 11/11·tsc 0. 격리 `D:/ca-next-1784b2766-claudeblog`(`.env` 없음, node_modules 정션 — 지울 때 정션만 먼저 해제)에서 실제 `next build` 통과, 가짜 연결값으로 `next start` 비로그인 결과 화면 307→`/login?redirect=…`·서버 오류 0. 미배포 기록 `74e6c779e`·`5f66340d4`, 회신 `msg_f9c5ed6bd56a`. 남은 일: 배포 승인(버전 +0.01, DB `extension_version` v1.13 불일치 정리), 로그인 뒤 실제 화면.

## 다음 블로그 담당에게 — Claude-blog(`term_24c8cab8`) → 다음 블로그 담당 (2026-11-27 저녁)

주인님 지시(2026-11-27): 「넌 영상 담당인데 경쟁사분석과 블로그 관련 내용을 왜 얘기하지?」「블로그 담당에게 인수인계하고 전달해」. 이 단말 `term_24c8cab8-06b6-4288-b3c7-661414b7ccd5`는 영상 담당(Claude-video `CC-MOVIE-01`)으로 돌아간다. 블로그 `CC-BLOG-01`은 새 담당 지정 대기(Master 결정).

### 1. 넘기는 시점의 상태
- 제품 파일 편집 0 · 점유 0 · 공유 미커밋 0(이 세션 경로). 푸시 없음.
- **경쟁사 분석 부분 실패 안내 — 공유 반영 완료·미배포**: 제품 커밋 `1784b2766`(정확 6경로, Master 수락 `msg_896cac7c202e`), 그 앞 원문 차단 `00679423e`도 미배포. 미배포 기록 `competitor-analysis/docs/IMPROVEMENTS.md` 맨 위 🟡(`74e6c779e`), `docs/PENDING_DEPLOYS.md` 한 줄(`5f66340d4`). Master 회신 `msg_f9c5ed6bd56a`, 최종 통합 판정은 Master.
  - 배포 때: 버전 +0.01, 운영 DB `programs.version` v1.14 ≠ `extension_version` v1.13 불일치를 manifest·ZIP·DB 함께 맞춤, 저장공간 위젯 한 줄 함께. 배포(빌드 비용)는 주인님 승인 뒤.
  - 미검증: 로그인 뒤 실제 결과 화면 안내 표시(375px 포함) — 배포 뒤 시험 계정으로.
  - 격리 폴더 `D:/ca-next-1784b2766-claudeblog`(실제 next build·start 확인용, `.env` 없음). **`competitor-analysis/node_modules`가 공유 폴더 정션이므로 지울 때 정션부터 해제**(통째 삭제하면 공유 의존성이 지워질 수 있음).
- **AI 자동 블로그 `e9eca638`·티스토리 `345bc333`**: 빌드·공개 전환·실계정 4종 주인님 승인 대기(변경 없음).

### 2. 하다가 멈춘 일 — 블로그 미배포 대조표(읽기 전용, 비용 없음)
운영 DB(11-27 읽기): 운영 중 블로그 7개 = `ai-auto-blog` v1.92 · `blog-keyword` v1.13 · `blog-neighbor-care` v1.22 · `naver-blog-agent` v2.31 · `naver-blog-seo-studio` v2.30 · `tistory-auto-blog` v2.02 · `wp-blogger-auto` v1.05. 「백업」(개발 중지, 배포 제외) 5개 = `naver-blog-allinone`·`blog-workroom`·`blog-content-maker`·`naver-blog-auto-poster`·`naver-blog-auto-poster-web`.
지금까지 찾은 것:
1. **AI 자동 블로그 고정 후보 `e9eca638`에 미배포 `cdc437ce9`(글쓰기 화면 모델 안내·`tests/model-hint-ui.test.cjs`)가 빠져 있다** — 후보 `D:/aiab-e9eca638-browser-slai79zx/ai-auto-blog/app/write/ai-form/page.tsx` blob `519367cb` ≠ `cdc437ce9`의 `b2f32449`, 시험 파일 없음. 후보 그대로 배포하면 계속 대기로 남는다(Master에 알림).
2. `docs/PENDING_DEPLOYS.md`의 `naver-blog-agent` 줄 「v2.31 묶음(`66f94b05f`~`cdf926cce`)도 아직 미배포」는 v2.31이 11-20 배포돼 낡은 문구로 보인다. 실제 대기분은 11-23~24 커밋(`bb377fb32`·`a724b8d57`·`e56d6d2e1`·`2a9eecb02`·`50dfcb2e2`·`c71b60668`) → v2.32 대상. 고치기 전 v2.31 배포 소스 커밋을 다시 확인할 것.
3. 남은 대조: 티스토리 대기 10여 줄 중 v2.02/`345bc333` 후보에 들어간 것과 남은 것, SEO(`69a95fb5f`·`50dfcb2e2` → v2.31), 키워드(`c5ccbd79f`), 워드프레스(`50dfcb2e2`), 이웃 소통 대기 여부. 끝나면 주인님 배포 승인 자료로 정리.

### 3. 다음 첫 단계
1. Orca 수신함과 `node scripts/dev-requests.mjs list --role blog` 확인, Master에 인수 수락 보고(새 주소 포함).
2. 위 2번 대조표를 이어서 마무리해 Master·주인님께 승인 자료로 올린다.
3. 경쟁사 분석 배포는 주인님 승인이 나면 위 1번 주의사항대로.
