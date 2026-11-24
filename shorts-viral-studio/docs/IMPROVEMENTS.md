# 🚀 [개선사항 & 아이디어] 쇼츠 떡상 분석·대본 자동화 (shorts-viral-studio)

> **✅ 운영 DB 적용 완료(2026-11-24 주인님 「SVS 정리 적용해」, 마이그레이션 `svs_retention_30d`, 예약 작업 `svs-generated-data-retention-30d` 매시 41분 active, 첫 실행 2건 삭제·남은 프로젝트 0·저장 프롬프트 영향 없음) — 회원 생성 데이터 30일 자동 삭제 (2026-11-24, 영상 담당 `CC-MOVIE-01`, Master msg_c20bf798b908)**: 운영 DB에 SVS 정리 예약 작업이 없어 30일 넘은 일반 회원 프로젝트 2건이 남아 있음(읽기 확인). `supabase/migrations/0010_retention_30d.sql` — 함수 `cleanup_svs_generated_data()`(열외 계정 제외, `svs_projects`만 — `svs_saved_prompts`는 0004 정책대로 회원이 지울 때까지 보관, Master msg_083012ba2739로 범위 축소) + 예약 작업 `svs-generated-data-retention-30d` 매시 41분. 앱 코드·배포 변경 없음. 운영 적용은 주인님 승인 뒤(적용 즉시 2건 삭제됨).

> **⏳ 미배포 대기 (2026-11-23, 영상 담당 `claude-win-video`, MOV-VIRAL-REF-COPY-SYNC, Master msg_08219aa83bee)**: `src/lib/reference.ts`를 원스톱 기준(`389604fe9`, blob 663bfb32)과 맞춤 — 레퍼런스 대사·보낸 곳 이름을 자를 때 이모지 반쪽(짝 없는 서로게이트)이 남으면 `encodeURIComponent`가 URIError로 멈추던 결함(넘기기 버튼을 그리는 중 멈추면 화면 전체가 멈출 수 있음, 코드 판단). 수정 전 새 시험 `tests/referenceHandoff.test.mjs` 3개 실패 → 수정 뒤 통과, npm test 62/62, tsc 0. 옛 주소·정상 이모지·길이 경계 회귀 포함. 다음 배포 때 함께 나감(빌드·배포 0). 실화면 미검수.

> **작성일**: 2026-10-18  
> **작성자**: Antigravity CLI (agy, 윈도우)  
> **프로그램**: 쇼츠 떡상 분석·대본 자동화 (`shorts-viral-studio`, `v1.11`)

---

> **⏳ 미배포 대기 (2026-11-20, 영상 담당 `claude-win-video`, MOV-SVS-RELEVANCE-FILTER-INTEGRATION)** — 쇼츠 검색 결과 관련성·언어·종교 거르기. 공용 기준 코드 `youtube-relevance-filter`(기준 `youtube-viral-studio/src/lib/youtube/relevanceFilter.ts`) 사본 `src/lib/youtube/relevanceFilter.ts`(직접 고치지 말 것, `--sync`). 검색 순서를 순수 함수 `src/lib/youtube/shortsSearch.ts` `runShortsSearch`로 옮겨(`api.ts` `searchShorts`는 호출만) 영상 상세를 받은 직후 거르고 남은 영상의 채널만 조회 — YouTube 호출 수·검색 조건 그대로(search 1·videos 1·channels 1, 다 걸러지면 channels 0). 결과는 `{videos, excluded}`(사유별: 도배·다른 언어·검색어 무관·종교). 화면 `SearchStep.tsx`: 「종교 영상 제외」 토글(기본 켬, 검색어가 종교 단어면 자동으로 남김, 프로젝트 `search.includeReligion`에 저장), 결과 머리에 「제외 N건(…)」, 다 걸러지면 「조건에 맞는 쇼츠가 없습니다 — 제외 N건…」 안내. 시험 `node --test tests/relevance.test.mjs` 6/6, 기존 `npm test` 17/17, `tsc` 통과. **다음 SVS 배포 때 함께**(버전 v2.01→v2.02, 그때 빌드 승인) → 배포 뒤 시험 계정 본인 YouTube 키로 검색 1회(약 102유닛)·제외 줄 확인. **2026-11-20 문구 보강(MOV-SVS-RELEVANCE-UI-CLARITY, 맥미니 P2·P3)**: 토글 옆 「다음 검색부터 적용 · 다시 검색하면 할당량 약 102유닛 사용」, 다 걸러졌을 때 안내는 결과 카드 한 곳에만(`emptyResultMessage`, 위 오류 띠 중복 제거), 종교로 뺀 영상이 0건이면 토글 조언을 숨김. 시험 8/8. **A2(맥미니 잔여 P2)**: 검색 조건 아래 안내를 「영상 길이·최소 조회수·최대 구독자 필터 = 지금 결과에 바로·할당량 0」 / 「도배·다른 언어·무관 = 검색할 때 자동 제외」 / 「종교 영상 제외 = 다음 검색부터」로 나눔(`SEARCH_HELP_LINES`), 결과가 0개면 머리글 제외 요약을 숨겨 본문 안내 한 곳에만(`headerExcludedSummary`). 시험 10/10.

> **⏳ 미배포 대기 (2026-11-20, 영상 담당 `claude-win-video`, MOV-SVS-YVS-LOCAL-DEPS)** — Next.js 보안 업그레이드: `next`·`eslint-config-next` `^16.4.2` → `^16.4.6`(`package.json`·`package-lock.json`만, 커밋 `77987f7f2`, 권고 7건 영향 범위 16.4.4 이하 해소). 내 PC `npm run build` exit 0(16.4.2 때 `SecurityFatalError` 정지 해소)·`npm test` 17/17·`tsc` 0, 맥미니 정적 검수 PASS. 운영 배포·Vercel 빌드 미실행 — **다음 SVS 배포 때 함께**(결과 `.ai/results/MOV-SVS-YVS-LOCAL-DEPS-CC-MOVIE-01.md`).
> **⏳ 미배포 대기 (2026-11-20, MOV-SVS-COMMON-PREP)** — 배포 공통 3가지 미리 반영: 저장공간 위젯 한 줄(`src/app/layout.tsx`), 로그아웃 `signOut({ scope: "local" })`(`src/lib/actions/auth.ts`, 비밀번호 재설정 화면 없음), 서버 Supabase `User-Agent` 전달(`src/lib/supabase/server.ts`). `tsc` 0·`npm test` 17/17·`pending-check` 공통 경고 0. 다음 SVS 배포 때 함께(버전은 그 배포에 포함).
> **⏳ 미배포 대기 (2026-11-20, MOV-SVS-PROMPT-COPY-ALL)** — 프롬프트 단계에 「🖼️ 이미지 프롬프트 전체 복사」「🎥 영상 프롬프트 전체 복사」 버튼(씬 번호 순서, 빈 프롬프트 건너뜀, 누르면 2초간 「복사됨」). 순수 함수 `src/lib/promptCopy.ts` `formatScenePrompts`, 화면 `PromptsStep.tsx`. 시험 `node --test tests/promptCopy.test.mjs` 4/4, `npm test` 17/17, `tsc` 0. AI·외부 호출 변화 없음. 실화면(복사 동작·좁은 화면)은 배포 뒤 확인. **A2(2026-11-20, 맥미니 P3 보완)**: 복사 표시 상태를 순수 함수(`CopyState`·`copySucceeded`·`copyFailed`·`copyExpired`)로 분리 — 실패 뒤 성공하면 복사 오류가 지워짐, 같은 버튼을 연달아 눌러도 앞 타이머가 새 「복사됨」을 일찍 지우지 않음(순번 대조), 복사 오류는 프롬프트 생성 오류(`error`)와 별도 상태·버튼 아래 별도 줄, 프롬프트를 새로 만들면 복사 상태 초기화. 시험 9/9. **A3(2026-11-20, 맥미니)**: 프롬프트 결과가 바뀐 뒤 이전 복사가 늦게 끝나(성공·실패 모두) 새 화면에 상태를 쓰던 문제 — 복사 요청 순번을 `createCopyGate`로 빼서 결과 변경/초기화 때 `invalidate()`, 완료 처리 `settleCopy`는 최신 요청일 때만 반영. 양방향 회귀 포함 시험 14/14. **A4(2026-11-20, 맥미니)**: 결과 교체 렌더와 초기화 효과 사이에 이전 성공·오류가 잠깐 남던 문제 — 효과로 지우는 방식을 없애고 복사 상태에 대상 결과(`target` = `data.promptsResult` 객체 참조)를 찍어 `visibleCopy(state, 지금 결과)`로 파생. 다른 결과에서는 첫 렌더부터 숨김, 같은 결과의 재렌더·연속 복사·타이머는 그대로. `createCopyGate`의 `invalidate`는 필요 없어져 제거. 교체 전/후에 끝난 성공·실패 4방향 회귀 포함 시험 18/18.
> **⏳ 미배포 대기 (2026-11-20, MOV-SVS-SPEECH-ESTIMATE)** — 대본 단계에 씬마다 「N자 · 약 X초」와 전체 「나레이션 N자 · 예상 약 X초 / 목표 M초」 줄(목표보다 15% 넘게 길면 주황색으로 줄이라는 안내). 공백·문장 부호를 뺀 글자 기준, 초당 약 6자 어림(`SPEECH_CHARS_PER_SEC`, 측정값 아님 — 화면에 어림값이라고 밝힘). 순수 함수 `src/lib/speechEstimate.ts`, 화면 `ScriptStep.tsx`(수정하면 바로 다시 계산). 시험 `node --test tests/speechEstimate.test.mjs` 6/6, `npm test` 17/17, `tsc` 0. 실화면·실제 음성 길이와의 차이는 미확인(배포 뒤, 차이가 크면 기준값 조정).
> **미배포 대기(2026-11-20, 영상 담당 `claude-win-video`, MOV-VIDEO-NOTICE-307)**: 0번 규칙 고지 파일 `/robots.txt`·`/ai.txt`가 미들웨어 로그인 검사에 걸려 `/login`으로 307 되던 문제 — `src/lib/noticeFiles.ts`(정확히 두 경로만) + `src/proxy.ts` 맨 앞에서 통과(기준 방식 `f8b31fde9`, ECOM 확인 msg_56591af3321f). 비슷한 이름·하위 경로·대소문자는 통과하지 않음, 로그인·API·공개 경로 경계는 그대로(이 앱은 `/`와 `api/`도 로그인 검사 대상 — 바꾸지 않고 시험으로 고정). 시험 `node --test tests/noticeFiles.test.mjs` 4/4. 운영 확인(두 주소가 200·검색 로봇 허용)은 다음 배포 뒤.

## 1. 2026-10-18 디자인 리뉴얼 작업 완료 내역
- **플로우 위저드 스타일 (다크 차콜)** 전면 일관 적용 (`#0d1117` 배경, `#161b22` 카드, `#30363d` 보더, `#ef4444` 쇼츠 레드 포인트).
- 375px 모바일 전용 56px 고정 상단 헤더 및 오버레이 슬라이드 드로어 메뉴 구축 완료.
- 비주얼 연동 & 사용 매뉴얼 (`/guide`) 신설 및 사이드바 내 유틸리티 메뉴 표준 등록.
- 로컬 빌드/테스트, Vercel 배포 (`dpl_899YCsdANXknWcSeaQM64Qbpeef1`), Edge 브라우저 포그라운드 실세션 검수(5종 캡처) 완결.

---

## 2. 향후 추가 개선 제안 (3대 핵심 분야)

### 1) 프로그램 로직 및 엔진 기능 개선
- **오래된 프로젝트 정기 삭제 Vercel Cron 연결**:
  - 현재는 사용자가 프로젝트 목록을 조회할 때(`listProjectsAction`) 30일 경과 데이터를 삭제하고 있습니다.
  - 사용자가 장기간 접속하지 않을 때도 유튜브 API 정책을 준수할 수 있도록 `/api/cron/cleanup-projects` 엔드포인트를 신설하고 `vercel.json`에 주간 크론을 등록하는 방안을 제안합니다.
- **영상 다중 분석 시 병렬 처리 최적화**:
  - 3개 영상을 동시에 분석할 때 Gemini 영상 분석 API의 응답 속도를 개선하기 위해 `Promise.all` 기반 병렬 호출 및 진행 상태 퍼센트 프로그레스바 지원.

### 2) 사용자 인터페이스(UI) 가독성 및 사용 편의성 개선
- **대본 에디터 실시간 글자수 & 예상 발화 시간 인디케이터**:
  - 각 씬의 나레이션 텍스트 박스 하단에 한국어 음절 수(글자 수)와 평균 발화 속도(초당 4~5음절) 기준의 실시간 예상 재생 시간(예: `18자 · 약 3.8초`)을 뱃지로 표기하면 사용자가 목표 시간에 맞추어 대본을 수정하기 훨씬 용이해집니다.
- **프롬프트 원클릭 일괄 복사 툴바**:
  - 6단계 프롬프트 화면에서 씬별로 일일이 복사할 필요 없이 '모든 이미지 프롬프트 복사', '모든 영상 프롬프트 복사' 원클릭 액션 버튼 추가.

### 3) 다른 자동화 프로그램과의 연계 기능 제안
- **`ai-image-studio` (34번 AI 이미지 스튜디오)와의 즉시 생성 연계**:
  - 6단계에서 생성된 미드저니/DALL-E 이미지 프롬프트를 복사하여 붙여넣지 않고도, "AI 이미지 스튜디오에서 바로 생성하기" 버튼을 통해 해당 프롬프트를 쿼리 파라미터나 상태로 전달하여 즉시 9:16 이미지를 생성할 수 있도록 브릿지 연동 구축.
- **`music-automation` / `suno-music-studio` (54번·18번 Suno 음악 자동화) 연계**:
  - 추출된 Suno BGM 프롬프트(`sunoPrompt`, `genreAndMood`, `bpm`)를 곧바로 수노 음악 생성 스튜디오로 넘겨 배경음악 음원을 즉시 추출할 수 있는 파이프라인 연계.
- **`auto-shorts-posting` (58번 YOUTUBE Shorts 자동화) 연계**:
  - 완성된 대본과 썸네일/비디오 프롬프트를 바탕으로 유튜브 쇼츠 예약 업로드 자동화로 직결되는 풀오토 퍼블리싱 체계 구축.

## 2026-10-19 플랫폼 분석 — 추가 검토·개발 제안 (미구현)

F-005: 쇼츠 프로젝트 직접 조회의 30일 경계 누락 — 제안·미수정. 운영 설정/코드/조건부를 구분한 [분석 인수인계](IMPROVEMENT_HANDOFF_20261019_ANALYSIS.md)와 공통 보고서의 검수/승인 기준을 확인합니다. 이미 구현된 내용은 새 결함으로 되돌리지 않습니다.
- **미배포 대기(2026-10-23, 커밋 `22c6cda35`)**: 좌측 메뉴 계정·로그아웃이 화면 맨 아래로 밀리던 것을 마지막 메뉴 바로 아래(8~16px)로 — `docs/SIDEBAR_LAYOUT_STANDARD.md` 「계정 이메일·로그아웃 위치」(메뉴 `flex-1`/틀 `justify-between`/계정 `mt-auto` 제거). 클래스만 바꿈, tsc 통과. **다음 배포 때 함께 내보내고(버전 +0.01) 데스크톱·휴대폰 폭에서 계정 위치 확인 후 이 줄과 `docs/PENDING_DEPLOYS.md` 줄 지우기.** (Claude Code 윈도우, YOUTUBE Shots v1.38과 같은 수정)

## 2026-11-13 전체 점검에서 발견 (정책 담당 세션 `claude-win-20261112-policy`)

### 1) 프로그램 로직·기능
- **30일 정리에 예외 회원 제외가 없음** — 근거 `src/lib/actions/projects.ts:63-64`(본인 `svs_projects` 중 30일 지난 행을 조건 없이 삭제). 영향: 관리자·시험 계정(`profiles.retention_exempt`)과 저장 구독으로 보관이 연장된 회원의 프로젝트도 30일에 지워짐. 우선순위 높음. 상태: 제안(다른 프로그램의 `lib/retentionExempt.ts` 방식 참고).
- **30일 정리가 목록을 열 때만 실행됨** — 근거 같은 줄, `vercel.json`에 crons 없음. 영향: 오래 접속하지 않은 회원의 프로젝트가 30일 뒤에도 DB에 남음. 이 문서 2절 1)의 크론 제안과 같은 내용이라 다시 적지 않고, 위 예외 회원 제외와 함께 처리할 것만 덧붙임. 우선순위 중간. 상태: 대기.
- **프롬프트 보관함은 기간 제한 없이 보관** — 근거 `src/lib/actions/savedPrompts.ts:7`(회원당 200세트 한도), `src/components/studio/VaultPanel.tsx:75`(「직접 삭제할 때까지 보관」). 영향: 「생성 자료 30일」 기본 규칙과 다름(프롬프트 글만 저장, 유튜브 수집 자료 아님). 우선순위 중간. 상태: 제안 — 주인님 결정 필요(그대로 둘지, 30일·저장 구독 규칙에 맞출지).
- **모델 목록에 옛 모델이 남아 있음** — 근거 `src/lib/ai/models.ts:22-23`(gpt-4o·gpt-4o-mini), `:29`(claude-3-5-sonnet-latest), `:35`(gemini-2.0-flash), `:36`(gemini-3.1-pro-preview, 미리보기). 영향: 루트 `docs/AI_MODEL_CATALOG.md`의 「넣지 않는 모델」에 해당하는지 대조 필요(이번에 대조하지 않음 — 미확인). 우선순위 중간. 상태: 제안.

### 2) 화면·가독성·사용 편의
- **설정 화면 아래 「📖 키 발급 가이드」 상자의 버튼이 어두운 색** — 근거 `src/components/settings/GuideLinkButton.tsx:17`(`#21262d` 배경 — v1.11 다크 테마 때 색). 영향: 흰색 화면에서 그 버튼만 검게 보임. 우선순위 낮음. 상태: 제안(항목 옆 버튼은 이번에 기존 `btn-create-key` 밝은 스타일로 추가).
- **좌측 메뉴 5번 이름 「15·30·60s 대본」과 실제 입력이 다름** — 근거 `src/components/layout/Sidebar.tsx:26`, `src/components/studio/ScriptStep.tsx:108-117`(목표 길이 10~180초 숫자 입력). 영향: 15·30·60초만 되는 것으로 읽힘. 우선순위 낮음. 상태: 제안.
- **좌측 메뉴 6번 설명 「미드저니 & 영상 NLE 직결」** — 근거 `Sidebar.tsx:27`. 실제는 프롬프트 글을 만들어 복사·저장하는 기능이고 외부 도구로 직접 보내지 않음(`PromptsStep.tsx`). 우선순위 낮음. 상태: 제안(문구만).

### 3) 다른 자동화 프로그램과 연계
- 이미 있는 연계(코드 확인): 분석의 영상 대사 → AI 쇼츠 원스톱(`AnalyzeStep.tsx:12,176`), 대본 → AI 쇼츠 원스톱·AI 썸네일·SEO 자동화(`ScriptStep.tsx:11-12,173,182`). 새 제안은 이 문서 2절 3)과 겹쳐 추가하지 않음.

### 4) 매뉴얼과 실제 기능의 차이 (이번에 고친 것 / 남은 것)
- 이번에 고침(미배포) — `src/app/(dashboard)/guide/page.tsx`:
  - 1단계 「키워드나 벤치마킹 채널」 → 검색 화면에는 검색어 입력만 있어(`SearchStep.tsx:176`) 채널 문구를 빼고 실제 조건(기간·정렬·길이·최소 조회수·최대 구독자, 최대 3개 선택)으로 수정.
  - 보관 FAQ의 「암호화되어 저장」(코드에서 확인되지 않음)을 빼고 코드대로(프로젝트 30일·목록 열 때 삭제, 보관함은 직접 지울 때까지·최대 200세트) 수정.
  - 「영상은 어떻게 만드나요」 FAQ를 실제 버튼 세 개(쇼츠 영상 제작하기·썸네일 만들기·.md 저장) 설명으로 수정, 「10분 만에 MP4 완성」 표현 삭제.
  - 메뉴 이름 「설정 > API키등록」 → 「API키등록·플랫폼연동」. 6단계가 프롬프트 글만 만든다는 점 명시. 「재시청률 120% 달성」 수치 삭제.
  - 「시작 전 준비」 카드 3장, FAQ 2개(분석 개수·비용, PC 1곳 + 모바일 1곳 로그인) 추가.
- 남은 것: 매뉴얼 머리의 디자인 템플릿 이름 배지(「24. 유튜브 쇼츠 크리에이터 …」)는 회원에게 의미 없는 내부 이름 — 우선순위 낮음, 제안. `README.md`가 v1.11·다크 테마 기준으로 남아 있음 — 우선순위 낮음, 대기.

### 5) 정책 점검 (pending-check 결과)
- 저작권·분석 금지 고지: 경고 없음(`NOTICE`·`public/ai.txt`·`public/robots.txt` 있음).
- 저장공간 위젯 한 줄: 미적용 — 다음 배포 때 레이아웃에 함께. 상태: 대기.
- 범위 없는 `signOut()` 1곳: `src/lib/actions/auth.ts:44` → `signOut({ scope: "local" })`. 상태: 대기(`docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md`).
- 서버 로그인 기기 정보(`User-Agent` 전달): 미적용. 상태: 대기(같은 문서 2-2절).
- 30일 정리 예외 회원: 미적용(위 1) 첫 항목).
- 미배포 대기 1줄(좌측 메뉴 계정 위치 `22c6cda35`): v2.00에서 사이드바를 다시 만들어(`Sidebar.tsx:170` 계정 묶음 `shrink-0`, `mt-auto` 없음) 이미 반영된 것으로 보이나, 메뉴 `nav`에 `flex-1`이 있어(`:72`) 화면이 높으면 계정이 아래로 밀릴 수 있음 — 화면 확인은 하지 않음(미확인). 상태: 대기.
- 설정 화면 링크 버튼: 키 4종(YouTube Data API·Gemini·OpenAI·Claude) 항목 옆에 「📖 발급 방법」 추가 — 이번에 고침(미배포).

---

## 2026-11-20 🟡 미배포 대기 — 다른 계정 이식용 배포 키트 `Shorts_Viral_Studio_Kit_v1.01` (Claude Code 윈도우 · 세션 `claude-win-20261120-analyzer-kits`) — 영상 담당께
- 주인님 지시: 분석 프로그램 3종(이미지·음악·영상) 배포 키트, 범위는 「떡상 검색·분석·소재·대본·프롬프트 전체」, 「aimaster 관련 정보와 내용은 싹 빼」「api키 정보, 연동값도 싹 빼」. 영상 원본 조정은 주인님 「이전후 수정할꺼야 그냥 작업해」로 바로 진행(작업 시작 때 미커밋 변경 없음 확인).
- 원본: 독립 모드 스위치 `src/lib/deployment.ts`(`NEXT_PUBLIC_STANDALONE_MODE=true`일 때만) — 권한=로그인만(`access.ts`), 자체 가입 `signUpAction`+`/api/auth/confirm`(프록시에서 독립 모드일 때만 로그인 없이 통과 — `PUBLIC_PATHS` 줄은 시험이 보므로 그대로), 로그아웃 뒤 내 로그인 화면, 로그인 화면 배지·안내·비밀번호 찾기·약관 줄, 탭 제목 `brandTitle`, 저장공간 위젯·카탈로그 링크·쇼츠 원스톱 배너·원스톱/썸네일 넘기기 버튼·설정 「발급 방법」 링크 숨김, 내보내기 서명. **운영(변수 없음)은 동작 같음** — 다음 배포 때 함께(버전 +0.01은 그때).
- `KIT/` 신규: `kit.json`(`checkTable` `svs_projects`)·`schema.sql`(키·보관함·프로젝트 3표)·`env.example`·`vercel.json`·`README.md`·`PLATFORMS.md`(YouTube Data API 발급 포함)·`debrand.json`(20규칙)+`debrand/files/`.
- **이 프로그램을 고칠 때 주의**: `KIT/debrand.json`의 `find` 문장(로그인 화면·사이드바·설정·Analyze/Script 링크 블록·layout 위젯 줄 등)이 바뀌면 다음 포장이 멈춥니다 → 규칙을 맞춘 뒤 `python scripts/make_lecture_kit.py --version v1.02 --name Shorts_Viral_Studio_Kit --programs shorts-viral-studio --out D:\PDS\AIMater_KIT`.
- 검수: tsc 0, 자동 시험 55/55, 포장(흔적 0줄·비밀값·DB 대조), Lab DB 임시 스키마 실행 후 되돌림(표 3·정책 3), 새 폴더 `npm ci`·`npm run build`·`next start` 응답 확인. 실제 마법사 설치·YouTube/AI 실호출 미실시.

## 2026-11-21 🟡 미배포 대기 — 왼쪽 메뉴 계정·로그아웃 위치 (영상 담당 `claude-win-video`, MOV-SVS-SIDEBAR-SPACING-LOCAL, Master CMD-20261121-035)
- 문제: 데스크톱 `aside` 안 `nav`가 `flex-1`이라 남는 높이를 모두 차지 → 운영 v2.01 실화면 1585×1274에서 마지막 메뉴와 계정 사이 538px(8aa57b414), 화면 크기 흉내 1365×768에서는 계정·로그아웃이 첫 화면 밖·페이지 133px 스크롤 필요(b9f8113f5, 흉내 값). 틀이 `min-h-screen`이고 `aside`에 고정 높이가 없어 `nav`의 `overflow-y-auto`는 데스크톱에서 작동하지 않았음.
- 수정: `src/components/layout/Sidebar.tsx` `nav`에 `lg:flex-none` 한 단어 추가 — 데스크톱(`lg` 1024px 이상)에서만 내용 높이만큼만 차지해 계정 묶음(`shrink-0 mt-2`)이 마지막 메뉴 바로 아래 8px에 옴. 모바일 드로어(`lg:hidden`, `fixed inset-y-0 flex-col`)는 `lg:` 폭에서 그려지지 않으므로 기존 `flex-1`·스크롤 그대로. 메뉴·계정 내용·권한·로그아웃 동작 불변. 배포 키트 `KIT/debrand.json` 찾기 문장과 겹치지 않음.
- 검수: 정적 근거만. 시험·tsc·빌드·실화면 NOT_RUN(배정 범위). 배포 뒤 데스크톱 높은 화면·낮은 화면에서 메뉴-계정 간격 8~16px, 휴대폰 폭 ☰ 드로어 스크롤·계정 표시 확인.
- 배포: 다음 SVS 배포(v2.02)에 함께, 버전 +0.01은 그때.

## 2026-11-21 🟡 미배포 대기 — `npm test`가 시험 6개 중 2개만 실행 (영상 담당 `claude-win-video`, MOV-SVS-TEST-SCRIPT, Master 착수 보고 msg_01206ee6449f)
- 문제: `package.json` `test`가 `tests/access.test.mjs`·`tests/youtubeData.test.mjs` 2개만 지정 → `noticeFiles`·`promptCopy`·`relevance`·`speechEstimate` 4개는 `npm test`로 돌지 않았음(전체 55개 중 17개만 실행, RECHECK 5211475f5에서 발견).
- 수정: `"test": "node --test"`(인자 없음, Master msg_2f8eb9ff30b8) — node 기본 탐색이 `node_modules` 밖 `*.test.mjs` 등을 찾음. 처음 넣은 `"tests/*.test.mjs"` 글롭 인자(17e5ef557)는 Node 20.10부터라 Next 16 최저 Node 20.9에서 실패할 수 있어 바꿈. 기본 탐색은 Node 20.9에도 있음(공식 문서 기준, 20.9 실측 아님). 새 시험 파일도 자동 포함.
- 검수: 정적 목록상 탐색 대상은 `tests/` 6개뿐(`node_modules`·`.next` 제외), bash·윈도우 cmd `npm test` 55/55(node v26.13.0). 앱 코드·의존성·lock·version·regions 변경 0. Vercel 빌드는 `test`를 실행하지 않아 배포 영향 없음.
- 배포: 운영 동작 변화 없음 — 다음 SVS 배포(v2.02)에 함께 나감.
