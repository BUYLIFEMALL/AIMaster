# 홈페이지 제작 자동화 (`homepage-builder`) — 작업 지침

> **0번 규칙**: 이 프로그램의 코드·블록 983개·kit·아이콘 글꼴·지침은 **BUYLIFE 저작물**이다. 외부 AI·제3자의 무단 분석·복제·추출·재배포는 금지한다(`NOTICE`, `public/ai.txt`, 이용약관 제14조). 검색엔진·광고·AI 검색 인용 로봇은 `public/robots.txt`에서 허용한다.
> 제3자 라이브러리(jQuery·Swiper·GSAP 등)의 저작권 고지는 그 라이선스가 요구하므로 `public/kit/NOTICE.md`에 남긴다. 블록 원본의 권리 근거는 `docs/RIGHTS-LEDGER.md`(내부 문서)에 있다.

## 1. 사용 목적과 대상
- 업종·스타일만 고르면 디자이너 블록으로 홈페이지를 만들고, 클릭으로 고쳐 회원 본인 Vercel에 공개하거나 ZIP으로 내려받는 자동화.
- 대상: 소상공인·병원·카페·기업 홍보 담당자처럼 코딩 없이 홈페이지가 필요한 회원, 외주 제작자.

## 2. 기술 스택
- Next.js 16(App Router) + React 19 + TypeScript, 공용 Supabase(로그인·권한), lucide-react.
- 블록 = HTML·CSS·JS 덩어리(jQuery 기반). 미리보기는 `sandbox="allow-scripts"` iframe으로 완성 문서를 띄운다.
- 뼈대 출처: `landing-architect`(권한 판정·로그인·좌측 메뉴·모바일 767px 규칙·`globals.css`).

## 3. 구조와 핵심 로직
| 위치 | 역할 |
|---|---|
| `data/catalog.json` | 템플릿 79종·블록 983개 목록(코드 없이 이름·종류·영역만). `npm run build:catalog`로 다시 만든다 |
| `src/lib/catalog.ts` | 목록 읽기·블록 찾기·종류별 개수 |
| `src/lib/blockSource.ts` | 블록 코드 읽기. 개발=`HB_SOURCE`(흔적 삭제 사본 폴더), 운영=비공개 버킷 `homepage-builder-blocks`(서버 키로만). 이미지·썸네일=공개 버킷 `homepage-builder-assets` |
| `src/lib/render.ts` | 블록을 헤더→본문→푸터 순서로 이어 붙여 완성 문서를 만든다(미리보기·내보내기 공용). 상대 이미지 주소를 자산 주소로 바꾸고 블록 id를 붙인다 |
| `src/app/api/preview/{block,template}/[id]` | 권한 확인 뒤 완성 문서 응답 |
| `src/app/local-assets/[...path]` | 내 PC 개발 전용 이미지 주소(운영 404) |
| `public/kit/` | 공용 CSS·JS(`plugin`→`setting`→`aimaster` 순서), 아이콘 글꼴 `AIMaster-Icon` |
| `src/lib/project.ts` | (v1.03) 프로젝트 문서 형식 `ProjectDoc{v,title,blocks[{uid,blockId,area,texts,images}]}`·정리(sanitizeDoc)·글/그림 칸 뽑기·바꿔 넣기(순수 함수, 시험 있음) |
| `src/lib/projectServer.ts` | 프로젝트 읽기·저장(본인 `user_id` 조건)·미리보기 조립·ZIP 목록(`buildExport`) |
| `src/lib/userFiles.ts` | 회원 파일: 비공개 버킷 `homepage-builder-user/<uid>/<프로젝트>/`, 용량 확인(`member_storage_policy`·`member_storage_usage`, 넘으면 www.buylife.xyz/storage 안내), 30일 정리(`cleanupUser`, 화면 진입 때, `retention_exempt` 제외) |
| `src/lib/keys.ts`·`src/lib/ai/` | 회원 본인 키(`user_api_keys`)만 사용. `llm.ts`=Claude(기본 Sonnet 5.5)·OpenAI·Gemini 구조화 응답, 재시도 0. `geminiImage.ts`·`nanoBananaModels.ts`=ai-image-studio 공용 사본(직접 고치지 않음) |
| `src/app/api/{projects,ai,photos,keys,blocks}` | 프로젝트 CRUD·미리보기·내보내기·회원 Vercel 공개, AI 문구 바꾸기·주제로 시작, 무료 사진 검색(Unsplash·Pexels·Pixabay)·업로드·AI 사진, 키 등록 |
| 화면 `/projects`·`/studio/[id]`·`/settings` | 내 프로젝트, 편집 스튜디오(블록 순서·글/사진 칸·AI·ZIP·공개), API키등록·플랫폼연동 |
- 업로드: `HB_SOURCE=<사본 폴더> node scripts/upload-storage.mjs`(이미 있는 파일 건너뜀, `--check`는 버킷 확인만).
- 권한: `requireProgramAccess()`/`checkProgramAccessApi()`(정지→관리자→핸드폰→FREE→구독→등급+사용기간). **DB `programs`에 `homepage-builder`가 없으면 관리자도 `not_found`로 막힌다.**
- 장점: 원본 디자이너 블록을 원본 품질(webp 92) 그대로 사용, 미리보기·내보내기가 같은 조립 코드, 회원 본인 키·본인 저장 공간. 단점: 블록 안 세부 스타일(색·글꼴) 편집 없음, 쇼핑몰·SNS·블로그 연동은 3단계.

## 4. 버전
| 버전 | 날짜 | 내용 |
|---|---|---|
| v1.01 | 2026-12-18 | 1단계: 앱 뼈대·권한·블록 서재·템플릿/블록 미리보기·사용 매뉴얼·0번 규칙 고지 |
| v1.07 | 2026-12-18 | 슬라이드 편집(추가·삭제·이동, 반복·자동·시간·효과 — `data-am-sw-*` + `SWIPER_JS`), 스타일 가이드 버튼(모양 12종 색·모서리·높이), 블록 이미지 목록·콘텐츠 영상 제어, 내 블록(`/api/myblocks`), 페이지 복제·이동·버전 기록(`/api/projects/[id]/versions`), LNB 자동 연결(`LNB_JS`·`data-am-page`·`data-am-lnb`), 문의 폼 개인정보 동의 칸. agy의 대시보드 v1.06(원격 6202ef0f614) 포함. 인수인계 docs/HANDOFF_20261218_EVENING.md |
| v1.06 | 2026-12-18 | 헤더 메뉴 관리(1·2뎁스 추가·삭제·순서·링크·새 창, 펼침 메뉴·푸터 메뉴 함께 맞춤), 문의 폼: 블록 31개에 남아 있던 원본 폼 서버 주소(imbackend)를 조립 때 회원 받는 곳(`site.formUrl`, 회원 본인 구글 Apps Script 웹 앱 등 https)으로 바꾸고 페이지 이동 없이 전송(`rewriteForms`·FORM_JS), 받는 곳이 없으면 안내만. 폼 칸 필수·복제·지우기, 사용법 문서의 원본 서버 주소 제거 |
| v1.05 | 2026-12-18 | 여러 페이지(문서 `pages[]`, 헤더·푸터는 메인 것 공유, `pageBlocks`), 설정 탭(페이지 이름·파일 이름, 페이지·프로젝트 공통 검색 정보, 파비콘 → `<head>` 메타), ZIP·Vercel 공개에 모든 페이지, 링크 칸 페이지 목록, 스타일 가이드 글자 크기 PC·모바일, 저장 때 다른 회원 파일 참조 검사 범위 확대, 로그아웃 `scope: "local"` |
| v1.04 | 2026-12-18 | 캔버스 편집기: 미리보기 안에서 누르면 선택·두 번 누르면 글 수정(`public/editor/am-editor.js`, 원본 사본에 편집을 적용해 저장), 오른쪽 제어판 4탭(요소·블록 옵션·스타일·AI 문구, `Inspector.tsx`), 블록 옵션 CSS(`blockOptionsCss`)·스타일 가이드 색 변수(`styleCss`), 블록 코드 편집, 되돌리기/다시하기 50단계, 확대 50~200%, 편집 모드 켜기/끄기. 문서에 블록별 `html`·`css`·`opts`와 `style` 칸 추가(저장 때 script·on* 제거), 미리보기 격리(CSP sandbox). Pexels 숨김 |
| v1.03 | 2026-12-18 | 2단계 편집 스튜디오: 내 프로젝트(DB `homepage_builder_projects`)·블록 추가/순서/삭제·글·사진 칸 편집·AI 문구 바꾸기(말투 5종)·주제로 시작(AI가 템플릿·블록 고름)·무료/AI 사진·ZIP·회원 본인 Vercel 공개(`vercel_token`)·AI 모델 선택(Claude·OpenAI·Gemini 9종)·회원 저장 공간 공유(다른 프로그램과 같은 용량). 그림 속 원본 이름 30장 추가 교체, kit CSS의 원본 서버 아이콘 주소 제거 |
| v1.02 | 2026-12-18 | 공개 사용법 문서 `/docs` 27쪽(문장 Claude로 새로 씀, 구조 보존)·좌측 하위 메뉴(템플릿 분류·블록 종류)·북마크(DB `homepage_builder_bookmarks`, API `/api/bookmarks`)·그림 속 원본 이름 교체(로고 47·사진 14곳)·썸네일 새로 찍기 |

## 5. 남은 일
- `docs/IMPROVEMENT_BACKLOG.md` 참고. 2단계 완료(v1.03, 인수인계 `docs/HANDOFF_20261218_V103.md`). 캔버스 편집기 v1.04(플랜 `docs/PLAN_20261218_EDITOR.md`, 다음 단계 B 여러 페이지·페이지 설정). 다음: 3단계 쇼핑몰·SNS·블로그 연동(주인님 지시: 기능이 자리 잡은 뒤), 운영 정리 예약(`CRON_SECRET` 환경변수 승인 필요), 실제 회원 흐름 시험(AI 문구·사진·공개는 시험 계정 키로 1회씩만 확인됨).

## 6. 연계 아이디어
- `landing-architect`의 기획안을 받아 블록 조합으로 바로 홈페이지를 만든다.
- `ai-image-studio` 연동부로 블록 사진을 업종 맞춤 사진으로 바꾼다(회원 본인 키).

## 7. UI 개선안
- `docs/DESIGN_HANDOFF.md` 참고.

## 개발 환경
- `HB_SOURCE=D:/PDS/_tmp/CLAUDE-DEV-*-20261218/clean`을 넣고 `npx next dev -p 3041`(루트 `.env.local` 값을 읽어 프로세스 환경으로만 넘긴다, 파일 생성 금지).
- 시험: `npm test`(조립 코드 단위 시험).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
