# 네이버 블로그 올인원 자동화(naver-blog-allinone) 개선사항 및 추가 고도화 제안

> **⏳ 미배포 대기(2026-11-24, CC-BLOG-01 · 공통 로그인 정책 2-1·2-2, `docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md`)**: 로그아웃은 이 기기만(`src/lib/actions/auth.ts` `signOut({ scope: "local" })`), 서버 Supabase 클라이언트가 브라우저 User-Agent를 넘긴다(`src/lib/supabase/server.ts`). 시험 `tests/login-policy.test.mjs` 2개(실패 먼저 확인)를 `npm test`에 포함, tsc 0. NOT_RUN: 빌드·브라우저 로그아웃 화면. 다음 배포 때 함께(저장공간 위젯 한 줄도 그때).

> **⏳ 미배포 대기(2026-11-23, CC-BLOG-01, 주인님 채팅 요청 · ALLINONE-LOGIN-NOTICE) — 키워드 조회 중 로그인이 풀리면 안내**: 401이면 「조회 실패」 대신 로그인 안내와 「로그인하러 가기」(메인 사이트 로그인 → 지금 주소로 복귀)를 보여 준다(`src/lib/loginNotice.ts`). 시험 4개를 `npm test`에 포함. NOT_RUN: 빌드·브라우저 화면.

> **⏳ 미배포 대기(2026-11-23, CC-BLOG-01, Master 착수 보고 msg_66a80264cce0 · ALLINONE-KEYWORD-ROUTES) — 키워드 조회 API 공통 판정 통일**: `src/app/api/keywords/` 아래 두 API가 다른 API와 같은 `authorize()`·동적 렌더 선언을 쓴다(화면 변경 없음). 시험: `tests/keyword-routes-access.test.mjs` 6개(실패 먼저 확인)를 `npm test`에 포함, 44/44, tsc 0. NOT_RUN: ESLint(이 폴더에 설정 파일 없음), 빌드, 실제 로그인 화면.

> **🗓️ 보관 규칙 「발행 1년 · 생성만 30일」 적용 요청 — 블로그 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시)**: 발행 칸이 없음 — 에이전트 확장의 발행 결과를 이 표가 받는지 먼저 확인한 뒤 결정(`src/app/api/cron/cleanup/route.ts:31-44`). 관리자·시험 계정(`retention_exempt`) 열외 유지. 다음에 이 프로그램을 손댈 때 적용하고, 끝나면 `docs/TOP_RULE_PERSONAL_ACCOUNT_API.md` §8 「모든 발행형 프로그램 공통」 줄 비고에 「적용: naver-blog-allinone vX.YY(날짜)」를 적어 주세요. 전체 표·공통 주의: `docs/HANDOFF_20261111_RETENTION_PUBLISH_1Y.md`
> **❌ 위 「발행 1년」 요청 취소 (2026-11-11 주인님 최종 결정, 세션 `claude-win-rea`)**: 일반 회원은 **발행 여부와 상관없이 30일**, 연장은 **저장 구독·등급·관리자 지정**으로 DB가 자동 처리한다(연장 회원은 `profiles.retention_exempt`가 매일 자동으로 켜짐, 기간 초과 파일은 메인 사이트 중앙 정리). **이 프로그램의 30일 정리 코드는 지금처럼 「`retention_exempt` 회원 제외」만 유지하면 되고 발행 1년 조건을 넣지 않는다.** 근거: `docs/TOP_RULE_PERSONAL_ACCOUNT_API.md` §0 ⚠️ 최종 개정, `docs/PLAN_20261111_MEMBER_STORAGE_QUOTA.md`.

> **🗂️ 「내 자료함」 연동 안내 — 블로그 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시)**: 운영 DB `supabase/migrations/0061_member_assets_video_text.sql`로 이 프로그램의 원고(`aio_posts`)이(가) 공용 자료 목록 `member_assets`에 자동 등록되고, **원본 줄을 지우면 자료함 줄도 함께 지워집니다**(보관 기간 = 이 프로그램 정리 규칙, 발행된 원고는 「발행 1년」 규칙 대상). **이 프로그램 코드·배포는 바꾸지 않았습니다.** 칸 이름·저장 경로(`{user_id}/…`)·상태 값을 바꾸면 트리거 함수 `member_assets_sync_aio`도 함께 고쳐 주세요(트리거 오류 = 원본 저장 실패). 화면: https://www.buylife.xyz/library · 플랜 `docs/PLAN_20261111_MEMBER_LIBRARY.md` §9

- **프로그램명**: 네이버 블로그 올인원 자동화 (`naver-blog-allinone`)
- **현재 버전**: `v1.49`
- **배포 URL**: https://naver-blog-allinone.buylife.xyz
- **작업 일시**: 2026-10-18

---

## 1. 금번 작업 완료 내역 (`v1.49`)
1. **플로우 위저드 라이트 (네이버 그린) 디자인 테마 통일**:
   - `bg-[#f8fafc]` 슬레이트 배경, `#ffffff` 카드 서피스, 네이버 그린(`#03c75a`) 포인트.
2. **비주얼 사용 매뉴얼 (`GuideSection.tsx`) 신설**:
   - 환영 마스코트 배너, 4단계 파이프라인, 스마트에디터 ONE 크롬 확장 1초 설치 안내, C-Rank/D.I.A.+ 노하우, FAQ.
3. **사이드바 메뉴 및 모바일 반응형 완비**:
   - `Sidebar.tsx` 내 `📖 연동 & 사용 매뉴얼` 탭 추가.
   - 375px 모바일 햄버거 토글 슬라이드 오버레이 드로어 연결.
4. **버전 및 크롬 확장 패키징 일괄 동기화**:
   - `package.json`, `manifest.json`, `version.ts`, DB `version` / `extension_version` `v1.49` 일치.
5. **검증 및 배포**:
   - 31개 단위 테스트 100% 통과, Next.js 빌드 완료, Vercel 프로덕션 배포 1회 완결.
   - Microsoft Edge 포그라운드 실세션 검수 5종 캡처 보존.

---

## 2. 추가개선 제안 (타 프로그램 탐색 기반 필수 3대 항목)

### 1) 프로그램 로직 및 기능 개선
- **다중 이미지 일괄 멀티모달 비전 분석 고도화**:
  - 현재 스마트폰 사진 개별/소수 업로드에서 최대 10장의 사진을 한 번에 드래그앤드롭하여, 사진 촬영 시간/순서에 맞춰 '매장 외관 → 인테리어/메뉴판 → 메인 요리 → 디저트/총평'으로 문단을 자동 배치하는 '타임라인 자동 정렬 비전' 기능 도입 검토.
- **네이버 형태소 분석기 기반 키워드 밀도 실시간 체커**:
  - 원고 작성 및 편집 시 본문 내 타겟 키워드의 반복 횟수와 백분율 밀도(1.5%~2.5% 적정 범위)를 실시간 게이지 바로 표시하여 어뷰징 방지.

### 2) 사용자 인터페이스/UI 가독성 및 사용편리성 개선
- **스마트에디터 ONE 실제 미리보기 뷰어 모드**:
  - 모바일 네이버 블로그 앱 화면 프레임(375px)으로 생성된 글이 어떻게 보이는지 가상 폰 뷰어로 실시간 프리뷰를 제공하여 발행 전 줄바꿈과 폰트 크기를 직관적으로 확인.
- **원클릭 클립보드 서식 복사 토스트 피드백 강화**:
  - [HTML 복사], [텍스트 복사], [마크다운 복사] 버튼 클릭 시 복사 완료 알림 팝업 및 네이버 블로그 글쓰기 새 탭 바로가기 링크 제공.

### 3) 현재 만들어져 있는 다른 자동화 프로그램과의 연계 가능한 기능
- **AI 이미지 스튜디오 (`ai-image-studio`) 연동**:
  - 사용자가 촬영한 사진이 부족할 경우, 본문 문맥에 맞는 대표 썸네일이나 일러스트 이미지를 `ai-image-studio`의 최신 이미지 생성 엔진과 연동하여 고화질 생성.
- **인스타 카드뉴스 스튜디오 (`cardnews-studio`) 및 스레드 포스팅 (`threads-posting`) 연계**:
  - 네이버 블로그에 포스팅한 원고를 바탕으로 핵심 요약 5장 카드뉴스 및 스레드 홍보용 숏 텍스트로 원클릭 변환하여 멀티채널 트래픽 유입 극대화.
- **유튜브 쇼츠 생성기 (`shorts-remaker`) 연동**:
  - 맛집/여행 블로그 글을 기반으로 60초 숏폼 릴스/쇼츠 대본으로 변환하여 숏폼 영상 제작까지 원스톱 확장.

## 2026-10-22 (Claude Code 윈도우·웨일) — BC-05 보관함 30일 자동 삭제 ⏳ 미배포 대기
- **처리:** AGENTS.md 맨 위 「미배포 대기」 항목. 운영 `CRON_SECRET` 추가(주인님 승인, Sensitive라 값은 다시 받을 수 없음 — 배포 뒤 확인은 Vercel 대시보드 Cron Jobs 「Run」으로).
- **검수:** 시험 33 통과(보관 규칙 2 새로), tsc·로컬 빌드 통과. 운영 배포·화면·Cron 실행은 다음 배포 때.
- **참고(BLC-13 후보):** 이 프로그램에도 `src/lib/blog/yearPolicy.ts`가 따로 있음 — 2026-10-22 등록한 공용 기준 `year-policy`(naver-blog-agent)와 같은지 비교해 사본으로 맞출 후보.

## 2026-10-23 (Claude Code 윈도우, 블로그 전담 `claude-win-20261023-seo-bg`) — ⏳ 미배포 대기: 30일 정리 회원별 기록
- 매일 30일 정리 크론이 **실제로 지운 것만** 회원별로 세어 `usage_logs`(action `cleanup_expired`)에 한 줄씩 남김 — 메인 관리자 「30일 자동 정리」 표·「운영 상태」 진행률용. 공용 기준 `cleanup-usage-log`(기준 `four-cut-comics/src/lib/cleanupUsageLog.ts`) 사본을 `check-shared-modules.mjs --sync`로 받음(직접 고치지 않음). 미리 보기(`?dry=1`)는 기록 안 함, 기록 실패해도 정리는 계속. 다음 배포 때 함께(버전 +0.01).

## 2026-10-26 v1.54 — 보안 업데이트·운영 반영(Codex)

- Next.js/eslint-config-next16.4.2·sharp0.35.5 적용, React19.2.4 유지. 코드 d490b437a; 새 UI/게시 엔진을 만들지 않았고 기존 작업을 보존했습니다.
- 무료 검사33개·tsc·로컬빌드 통과 → 팀 빌드0 확인 뒤 한 곳씩 배포 → READY/공식alias·HTTP 버전·인증 응답·DB/확장/라이브ZIP v1.54 OK. 최근15분 운영 오류 기록0.
- Vercel 빌드1회(인수인계 앱별1회 승인), AI/이미지/영상 생성0. 운영 ref esgxyikcnnvmlhygjkth의 programs 해당1행만 이전버전/예상다운로드URL 조건으로 갱신했고 배포 도우미의 ops집계 갱신 포함. 회원원고/키/연결/권한/스키마 변경0, 실제 입력/발행/예약0.
- [세 앱 공통 근거](../../docs/analysis-blog-consolidation-20261020/evidence/blog-security-batch-20261026.json)·[이 앱 검사](../../docs/analysis-blog-consolidation-20261020/evidence/naver-blog-allinone-security-tests-20261026.json). 실제 회원 화면/확장 설치본 검수는 별도입니다.

## 2026-11-01 API 키 저장 정리 — 브라우저 → 회원 본인 계정 (맥미니 `claude-mac-20261101-blog`, ✅ v1.56 배포·화면 검수 2026-11-01)
- ✅ 키를 `localStorage`에 저장하지 않고 `user_api_keys`(본인 계정)를 원본으로, 예전 브라우저 키는 설정 창에서 계정으로 옮기기. 시험 4/4·tsc. 상세 [IMPROVEMENT_HANDOFF_20261101.md](IMPROVEMENT_HANDOFF_20261101.md).
- 후보(미구현): AI 호출을 서버로 옮겨 키가 브라우저 메모리에도 오지 않게 하기 — 신규 개발 중단 원칙상 보류.
- 참고: 맥미니에서는 `npm test`가 안 됨(윈도우용 esbuild) → 윈도우에서 전체 시험.
- 화면 검수(2026-11-01, 맥미니 크롬, 시험 계정): 설정 창 「계정 키 사용 중」·계정 키 자동 채움·「내 계정에 저장」(값이 같으면 다시 보내지 않고 설정만 저장)·브라우저 저장소에 키 없음 확인. 예전 키 옮기기 안내는 계정에 키 4종이 모두 있어 화면 재현 안 함(단위 시험 4/4로 갈음). 글 1편 생성·보관함 자동 저장 정상.
- 남은 문구(미수정): 상단 「Gemini API 연동 완료 (사용자 브라우저 격리 보관)」·바닥글 「개인 API 키 격리 보관」 표현이 v1.56 이후 사실과 다름 → 「내 AIMaster 계정 키 사용 중」으로 고칠 후보.

## 2026-11-01 🐞→✅ 본문 이미지 「없음」을 골라도 2장이 만들어짐 (맥미니 화면 검수 중 발견, v1.57 수정·배포 `naver-blog-allinone-99flpqnff`·맥 화면 재확인 완료)
- 증상: 대표 이미지 끔 + 본문 이미지 수 「없음」 + 「글 완성 후 이미지 자동 생성」 켜짐 상태로 글을 만들면 본문 이미지 2장이 자동 생성됨(회원 키 과금). 시험 계정에서 NanoBanana 2-2K 2장이 실제로 만들어짐.
- 원인: `src/lib/blog/imagePlan.ts` `clampImageCount`가 `Number(0) || 2`라 0을 2로 바꾸고 최솟값도 1. `PostCreationSection.tsx`는 `imageCount: 0`을 보내지만 결과에 이미지 칸 2개가 생기고 `autoImages && result.images.length`로 전체 생성이 실행됨. 같은 줄의 이미지 키 확인(`bodyImages > 0`)도 건너뛰어, 이미지 키가 없는 회원은 글 생성 뒤 이미지 오류를 보게 됨. `PlacesVisionSection.tsx:359`도 같은 함수를 거침.
- 수정(v1.57): `clampImageCount`를 0~5로(값이 없거나 숫자가 아니면 기본 2). 0장이면 파이프라인의 기존 조건(`needScenes`·`result.images.length`)으로 장면 계획·자동 생성·이미지 키 요구가 모두 건너뛰어짐. 시험 기대값 0→0으로 고치고 경계값·빈 계획 시험 추가(맥 노드 단독 시험 통과·tsc 통과, 전체 `npm test`는 윈도우). 같은 배포에 상단 문구 「사용자 브라우저 격리 보관」→「내 AIMaster 계정 키 사용 중」. 처음 고칠 방향: 0을 허용(0~5)하고 0이면 이미지 계획을 비우기, 자동 생성 조건을 「실제 이미지 칸 수 > 0」으로. 시험 케이스 추가. 회원 비용이 걸린 버그라 다음 배포 묶음이 아니라 바로 배포 대상(CLAUDE.md 배포 예외).
- 배포 뒤 재확인(2026-11-01, 맥 크롬·시험 계정): 대표 끔 + 「없음」 + 자동 생성 켜짐 그대로 글 생성 → 「이미지 0/0장」, 이미지 요청 없음(`/api/posts` 저장만), 보관함 「이미지 0장」 카드 표시·다시 열기 정상. 상단 「내 AIMaster 계정 키 사용 중」 확인.

## 2026-11-01 v1.58 이동 안내 띠 (맥미니 `claude-mac-20261101-blog`, ✅ 배포·맥 화면 검수 완료)
- 블로그 9→5 정리: 이 프로그램의 기능은 블로그 에이전트·키워드(으)로 옮겨졌다는 띠를 화면 맨 위에 넣음(`src/components/MovedNotice.tsx`, 닫기 판단 `src/lib/movedNotice.ts`, 시험 `tests/moved-notice.test.mjs`). 닫으면 이 브라우저에서 7일 숨김. 원본은 계속 사용 가능(주소·저장 글 유지), 새 기능은 옮겨 간 곳에만. 이 프로그램은 주인님이 백업 카테고리로 옮길 예정.
- 검수: 맥 노드 단독 시험·tsc 통과. 전체 `npm test`·빌드·화면 검수는 배포 때.
- 화면 검수(맥 크롬·시험 계정): 띠 표시·버튼 이동(로그인 유지)·7일 닫기(새로고침 뒤에도 숨김) 정상. 폭 390px 틀에서 가로 밀림 없음. 후보: 「7일 동안 닫기」 버튼 높이 19px → 손가락 기준 24px 이상으로 키우기(다음에 이 프로그램을 고칠 때).

## 2026-11-01 쓰이지 않던 `requireProgramAccess`의 비공개 통과 수정 (맥미니 `claude-mac-20261101-blog`, ⏸ 미배포 대기)
- `src/lib/access.ts` `requireProgramAccess`가 프로그램이 비공개(`is_active=false`)·없음이면 `return user`로 모두 통과시키던 것을 「권한 없음」 이동으로 바꿈(루트 `checkProgramAccess`의 not_found와 같은 결과). 지금은 어디서도 불리지 않아 실제 영향 없음(실제 권한은 `apiAccess.ts`가 루트 사본으로 판정). 주인님 지시 「처리하고 나중에 모았다가 진행해」 → 버전 올리지 않고 다음 올인원 배포 때 함께. tsc 통과.
