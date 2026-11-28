# AI 인플루언서 자동화 (`ai-influencer-studio`) — 개발 플랜·작업 대기 백로그

## 2026-11-27 저녁 작업 리스트 정리 (Claude-sns, 주인님 「인플루언서 자동화 작업을 마무리」「기존 인수인계 문서 확인해서 작업리스트를 업데이트」)

근거: 이 문서 아래 기록 · `docs/roles/sns.md` · 최근 커밋(~`83ebf83b8`) · `docs/HANDOFF.md` SNS 항목. 코드 변경 없이 상태만 맞췄다. 담당 조정(아래 첫 줄)은 Master 결정.

**담당 확인 필요**: Master 기록(`b2b3fc7bc`)상 AI 인플루언서 A~D·v1.41은 Codex-sns(`term_9c2ec534…`)가 진행 중이고, Claude-sns(`term_8cbca402…`)는 웹툰·4컷 담당이다. 2026-11-27 주인님이 이 세션(`term_115f7ed6…`)을 Claude-sns로 지정하고 인플루언서 마무리를 맡겼으므로, 겹치지 않게 Master가 범위를 다시 나눈 뒤 코드 작업을 시작한다.

### 끝난 것 (아래 옛 체크리스트에서 미완료로 남아 있던 항목)
- [x] v1.38 배포(`49adfb41f`, `dpl_CdUB7MjEpUa5wW1Pkwg2an63PHiF`) → v1.39 Seedream 5.5·Z-Image Turbo(`9fbd3db7d`) → v1.40(`f593d2f95`)
- [x] 운영 DB: D2 저장 한도 판정(`bd61c43dc`, 2026-11-25T17:55Z) · 플랫폼별 글 저장 표 `aif_platform_texts`(`325b285b3`, 17:58Z)
- [x] 캐릭터 관리 1~3단계 통합(`1f551fa05`) · 사이드바 이름 「캐릭터 관리」(`f6e51154a`) · 이관 안전장치(`01f73aa04`, 시험 34/34)
- [x] 갤러리 개별 삭제 보호 A~D 격리 후보(`326879f59`·`1f53f9a52`·`bee79f7b2`·`83ebf83b8`, 격리 8개 조건 통과)
- [x] 이미지·영상 실계정 모델 시험 결과 `D:/PDS/AI-Influencer-Model-QA-20261127/검수-결과.md`

- ⚠️ **미배포 대기(2026-11-28, Claude-sns, 주인님 직접 지시 「성별부터 캐릭터를 정의하는 사전 옵션을 다 살리고, 직접 텍스트는 그 밑에 추가했어야지」)** — 캐릭터 관리의 「캐릭터 생성(설명으로/참고 이미지로)」 입력칸에서 숨겨졌던 기존 사전 옵션 5종(성별·국적·나이·헤어스타일·얼굴 분위기)을 다시 항상 보이게 하고, 직접 텍스트 설명은 그 아래 「직접 텍스트로 추가 설명(선택)」으로 둠. 옵션만 골라도 미리보기 생성, 옵션 값은 목록 안 값만 서버(`/api/character-preview`)가 받아 지시문에 「Character options」로 넣고 직접 설명은 그 뒤. 옵션을 바꾸면 이전 미리보기를 지움. 시험 `characterCreation` 새 3개 포함 통과, tsc 0. 피부 질감은 캐릭터 저장 형식(`Look`)에 없어 이번 범위 밖(필요하면 저장 형식 변경을 따로 결정). 기존 실패 1건: `library.test.mjs` 「연결」 시험이 좌측 메뉴 「👤 캐릭터 관리」를 기대하나 `f6e51154a`가 「캐릭터 생성/관리」로 바꿔 실패(이번 변경 전부터, 좌측 메뉴 담당 확인 필요).

- ⚠️ **미배포 대기(2026-11-28 추가, Claude-sns, 주인님 직접 지시 「에디토리얼 패널의 캐릭터 관련 옵션을 다 넣어 · 외형에 대한 것으로 · 조명·장소 필요 없고 · 표정과 포즈는 필요 · 피부 텍스처 디테일 · 출력 설정 · 캐릭터 랜덤 생성 · 레퍼런스 인물 이미지와 없이 두 가지 · 텍스트로 옵션 자동 선택」)** — `74b2bee46`: 캐릭터 생성에 표정·포즈(저장·적용하되 캐릭터 사용 중 고정 안 함)·피부 텍스처 여러 개(`Look.skin` 배열, 목록 id만)·출력 비율/화질(서버는 목록 값만, 모델별 지원은 기존 검사)·🎲 랜덤 외형·두 방식 이름 「레퍼런스 이미지 없이 / 레퍼런스 인물 이미지로 생성」. 자동 선택 커밋(아래): 새 `/api/character-options` + `src/lib/characterOptions.ts` — 적은 글을 회원 본인 글 모델 키(없으면 Claude 균형)로 한 번 보내 목록 id만 받아 칸에 채움(재시도 0, 못 고르면 422). 시험: 관련 121개 중 120 통과(남은 1건은 이전부터의 좌측 메뉴 이름 시험), tsc 0. 화면 실물 확인·배포는 승인 뒤.

### 마무리까지 남은 일 (순서)
1. [x] **(2026-11-29 완료: 운영·코드·DB 모두 v1.44, `be2eefa04`)** ~~v1.41 기록 맞추기~~ — 역할 파일은 「v1.41 운영 전환 `dpl_DN1sEnTUzx2CMbEXQee6M2wKgHYp`」인데 코드 `lib/version.ts`는 v1.40, 운영 카탈로그도 v1.40. 실제 운영 버전 확인 뒤 코드·DB `programs.version`을 같은 값으로(빌드 없이 기록만인지 Master 확인)
2. [x] **(2026-11-29 확인: v1.44로 운영 반영, 비로그인 삭제 401 확인 — 남은 것은 시험 계정 실제 삭제 1회 화면 검수와 `AIF_VIDEO_MEMBER_LEASE` 켜기 전 오래 남은 점유 자동 해제 — holds 함수는 운영에 이미 있음, 정정 2026-11-29)** 갤러리 개별 삭제 연결 — 격리 후보 A~D를 화면·쓰기 경로에 연결, 확인한 항목만 삭제·실패 시 성공 표시 금지 → 독립 검수(맥미니) → 다음 배포 묶음
   - ⚠️ **배포 순서 주의(2026-11-27 Claude-sns 읽기 확인)**: 공유 HEAD는 이미 단계 C(`bee79f7b2`)로 사진 원본 저장(`historyStore.ts` 72행 `aif_gallery_step`, 없으면 「Photo gate unavailable」)·사진/영상 삭제·영상 시작(`video-ai/route.ts` `aif_video_member_lease_*`)이 새 DB 함수를 부른다. 운영 DB에는 `aif_private` 스키마·두 함수·`aif_gallery_gate_owner` 역할이 **모두 0개**. → 후보 SQL(`tests/sql/candidates/gallery_delete_gate_candidate.sql`·`gallery_video_member_lease_candidate.sql`) 운영 적용 **전에** 지금 HEAD로 배포하면 사진 원본 저장·삭제·AI 영상 시작이 막힌다. 다음 배포는 SQL 적용 뒤, 또는 v1.41 운영 소스 기준 별도 묶음으로.
   - ✅ **운영 DB 적용 완료(2026-11-27, 주인님 「그냥 본db에서 작업해」)** — Supabase용 고정판 두 개를 마이그레이션 `20261127110006`(갤러리 보호)·`20261127110030`(영상 점유)으로 적용(기록 `9424b2f7f`). 사후 읽기: 스키마1·함수4·역할1·트리거1·정책 2→6·private 표 RLS on·게이트 행 0·점유 0·사진 15·자산 276 불변·임시 권한 회수(public CREATE f, SET 멤버십 없음)·anon/authenticated 실행권 f·service_role t·없는 사진 observe absent. **이제 HEAD 배포의 DB 선행 조건은 충족**(배포·빌드는 별도 승인).
   - 적용 준비·로컬 Supabase 시험(`docs/APPLY_PREP_20261127_GALLERY_GATE.md`, `61e1c77f3`): **후보 원본은 Supabase에서 실패**(superuser 아닌 `postgres`) → 권한 보탬 2가지로 전부 통과(기존 사진 삭제·회원 삭제 연쇄 포함). 다음: 확정판 SQL 고정 → 공용 `member_assets` 트리거 담당 확인 → 주인님 확인 창.
3. [ ] **캐릭터 자료 이관·새 저장 켜기** — 이관 실행·임시 파일 회수 연결, 중앙 정리 예외(`library/persona/`) 확인 뒤 `AIF_PERSONA_STORE` 켜기(Master 실행 순번)
4. [ ] **페르소나 Lab 확인** — Supabase DEV 연결 권한(주인님, 요청함 `12f0acec`)
5. [ ] **0077 쇼핑몰 용량 귀속**(다른 담당·Master) — 인플루언서 D2와는 독립, 완료 여부만 확인
6. [ ] **결정 대기**: 「포스팅됨」 표식 활성화(Master, 백필 후보 1파일 — `PRECHECK_20261127_POSTED_TEMP_READONLY.md`) · 큰 움직임 영상 시험 최대 $0.42(Master) · 저장공간 집계·임시 사진 정리(Master, 결정 A=30일·B=보관 예외 제외 확정 2026-11-25, 현재 정리 후보 0)
6-1. [ ] **틱톡 올리기** (2026-11-27 Claude-sns 상태 확인 — `docs/RESEARCH_20261124_TIKTOK_OFFICIAL_API.md`)
   - 결정 완료(2026-11-25 주인님 「진행해」): **초안 보내기 `video.upload` + 회원 본인 TikTok 앱**(바로 게시·공용 앱 아님).
   - 코드: `src/lib/tiktok/` 17개 모듈(OAuth 준비·상태 일회성 소비·앱 키 암호화·첫 연결·초안 init 시도 기록 등)이 **모의·격리 DB 시험만 통과, 화면·API 경로 연결 0**(`src/app/api/tiktok/` 없음 — 콜백 `/api/tiktok/callback` 미구현). 운영 DB 틱톡 표·함수·키 행 **모두 0**.
   - 후보 SQL 9개 실제 Supabase 시험 완료(2026-11-27 Codex-test, `docs/REQUEST_20261127_MACMINI_TIKTOK_SQL_SUPABASE.md` 결과 절): **8개 원본 그대로 통과**, **`aif_tiktok_shared_credentials_candidate.sql` 1개 실패** — `auth.users`(소유자 `supabase_auth_admin`)에 `enable always trigger`를 거는 96행은 Supabase `postgres`로 불가. 권한 보탬으로 해결 안 됨 → 회원 삭제 처리 방식 재설계·판정 필요(선택지 3개 문서에 정리, 결정은 설계 담당·Master).
   - ✅ **A안 격리 후보 독립 검수 PASS(2026-11-27)** — 설계 `docs/DESIGN_20261127_TIKTOK_CREDENTIAL_MEMBER_DELETE.md`, Master 승인 `msg_8f676fd3042d`. 후보 사본·패치·증거 `docs/evidence/qa-20261127-tiktok-planA/`(`bd3e025dd`, 후보 blob `3c94d3fc`·SHA `a6816a07…98e4`), 운영 제공자 스냅숏 `6f78ba3be`(운영 67 + 틱톡 2 = 69). 윈도우 Codex-test 독립 하네스 45단계 통과(`msg_ffbb3e29c297`): 기존 67종 합성 행 유지, 강제 실패·재적용 원복, 임시 권한 0, `auth.users` 변화 0, 실제 `postgres`·`supabase_auth_admin` 삭제 연쇄 정상, 부모 생존 중 거절. replica 모드는 FK 자체가 꺼져 고아 발생(모든 연쇄 312개 공통, 실제 진입점은 모두 origin) — 정상 경로 판정에서 제외.
   - 다음: 원본 후보 파일을 A안 확정판으로 바꾸는 공유 SQL 편집(Master 배정 필요) → 운영 적용은 틱톡 연결 화면 구현·검수 뒤 주인님 확인 창.
   - 주인님 차례(조사 문서 표 1~8단계): developers.tiktok.com 로그인 → 앱 만들기(아이콘·약관·개인정보 주소) → Cloudflare에 `buylife.xyz` 소유 TXT → Login Kit·Content Posting API(`user.info.basic`·`video.upload`) → Redirect URI `https://ai-influencer.buylife.xyz/api/tiktok/callback` → Sandbox Target users에 시험 계정 → Client key·secret을 시험 계정 설정에 저장(화면은 구현 단계에서).
   - SNS 차례(승인 뒤): 콜백·연결·초안 보내기 경로·화면 연결 → Mac 검수 → 빌드 1회 → 시험 계정 초안 1회(AI 호출 0) → 시연 영상 → 정식 심사.
   - 2026-11-27 진행(모두 **미배포**, 독립 검수 Mac CX-QA-01 통과): A안 SQL 확정 `02fac1094` · 콜백 결과별 고정 안내 주소 `f68f47a50` · **닫힌 Next 경로** `src/app/api/tiktok/start/route.ts`(언제나 403)·`callback/route.ts`(언제나 303 `/?tiktok=invalid`)·시험 4개(커밋은 아래 기록 줄). 증거 `.ai/results/AIF-TIKTOK-*-CC-SNS-01/`.
   - ⚠️ **미배포 대기 — 배포 영향**: 다음에 AI 인플루언서를 배포하면 `/api/tiktok/start`(POST)·`/api/tiktok/callback`(GET) 두 주소가 운영에 실제로 생긴다. 응답은 항상 거절(403)·고정 안내(303 invalid)이고 세션·DB·키·틱톡 호출이 없어 회원 영향은 없지만, 지금 HEAD(단계 C 갤러리 보호 등)와 같은 묶음으로 나간다. 실제 활성화(DB 직접 연결·열쇠·토큰 받기)와 이 파일들을 포함한 배포는 별도 판정.
7. [ ] **마지막**: 원본 저장 운영 ON(선행 조건 15개) · 상위 모델 품질 비교(P0) · 원격 푸시(Master 순번)

## 2026-11-27 캐릭터 관리 개발 플랜

운영 기준은 v1.40입니다. 아래 캐릭터 관리 변경은 격리 후보입니다.

1. 사이드바와 화면 제목을 「캐릭터 관리」로 통일합니다. 기존 저장 항목과 화면에서 불러오는 동작을 검증합니다.
2. 설명 없이 사진을 넣어 생성하거나, 사진 없이 설명으로 생성할 수 있게 합니다. 미리보기 → 저장 → 적용을 검증합니다. 선택한 이미지 모델과 회원 본인의 같은 플랫폼 키를 사용합니다. 유료 생성 전에 기준 사진 저장에 필요한 1MiB를 확인합니다.
3. 저장 결과가 불확실하면 목록을 확인하도록 안내해 중복 등록을 방지합니다. 화보 생성 중에는 캐릭터와 사진을 함께 적용할 수 있을 때 적용합니다. 늦게 도착한 목록 요청은 최근 결과를 덮어쓰지 않습니다. 저장 캐릭터의 기준 사진이 있을 때는 그 사진에서 성별·나이·얼굴을 따르며 표정·포즈·의상은 기존 설정을 따릅니다.
4. 통합 후보의 독립 검수 후 작업 갤러리의 사진·영상 개별 삭제를 진행합니다. 사용자가 확인한 항목만 삭제하고, 저장소 또는 DB 삭제가 실패하면 성공으로 표시하지 않습니다.
5. 기존 자료 이관과 새 저장 기능 활성화는 중앙 정리 완료 확인 및 별도 실행 순번을 따릅니다.

### 통합 기준과 인수 조건

- 기준 후보는 b14c51a3a입니다. 모델 검증·회원 키·1MiB 검사를 유지하고, 7a80fe962의 저장·적용·목록 보호와 af9c66038의 기준 사진 우선 조건을 적용합니다.
- 두 생성 방식, 모델·키 누락, 한도 거절·조회 실패, 저장 응답 유실, 진행 중 적용 보류, 목록 응답 순서, 기존 저장과 일반 화보 생성을 합성 데이터로 검증합니다.
- 실제 이미지에서 인물 일치 정도의 검수와 운영 배포는 별도입니다.

## 2026-11-26 개발 기록

> **이전 개발 플랜 (2026-11-26 갱신, `CC-SNS-01`, 주인님 「개발 플랜 업데이트하고 남은 작업 확인해」)** — 운영 v1.37. 전체 순번은 Master 총괄 플랜(`docs/MASTER_DEVELOPMENT_PLAN_20261116.md` 10·45행)이 기준이고, 이 문서는 인플루언서 쪽 체크리스트다. 2026-11-26 주인님 공지로 블로그 담당 `CC-BLOG-01`이 SNS를 함께 맡음(인수 확인 회신 `msg_e65037578374`).

## 1. 다음 배포 v1.38 묶음 (코드 완료·미배포, 빌드 1회 주인님 승인 보존)
- [x] 기본 영상 모델 Kling 3.0 + 다른 모델 선택 (`85399ab80`·`86a40619d`)
- [x] 설정에서 등록한 키 지우기 `3dc8aeb2c` · Header.tsx 정리 `aa2655da2` · ControlPanel 분리 `b1e275fb5`
- [x] 플랫폼별 글 저장 코드 `4fd11c42d` (표 없어도 글 결과 영향 0)
- [x] 페르소나·소재 새 저장 방식 — 세 종류·요청 번호·화면 연결 (`1d4e3f510` → Mac 재검수 반영 `38ae35467`·`87036030a`), **스위치 `AIF_PERSONA_STORE` 꺼짐**
- [x] 릴스 영상 앞부분 검사 (`322a1418f` 등), **기본 꺼짐 `AIF_REEL_CHECK`**
- [ ] v1.38 배포 — 아래 2절 순서 뒤. 버전 `lib/version.ts` + DB `programs.version` 함께, 배포 뒤 저장공간 위젯·0번 규칙 고지 확인

## 2. 운영 DB 적용 순서 (Master 순번 + 주인님 확인 창)
- [x] R1 예약 기본값 `aif_r1_scheduler_default` (2026-11-24 적용)
- [x] 0078 xAI 키 칸 (2026-11-24 적용, 다른 담당)
- [ ] 0077 쇼핑몰 용량 귀속 (쇼핑몰 담당·Master 실행, 미적용) — **순서 변경 요청 중**: D2·글 저장 표는 0077 함수와 겹치지 않음(근거 `msg_dbe1064ed55b`), Master 판단 대기
- [ ] D2 저장 한도 판정 수정 (`tests/sql/candidates/aif_quota_state_apply.sql`, `docs/APPLY_PREP_20261124_R1_D2.md`)
- [ ] 플랫폼별 글 저장 표 `aif_platform_texts` (`docs/APPLY_PREP_20261124_PLATFORM_TEXTS.md`)

## 3. 페르소나·소재 새 저장 방식 — 켜기 전 남은 일
- [x] 설계(`docs/DESIGN_20261125_PERSONA_RETENTION.md`), SQL `supabase/migrations/20261125120000_aif_library_items.sql`(격리 28/28), 모의 모듈 예약·이관·회수
- [x] 저장 API·세 종류 조회·화면 요청 번호 연결 (스위치 꺼짐)
- [ ] Lab 확인(저장소 삭제·목록 응답 모양, DB 함수 응답) — **Supabase DEV 연결 권한 문제로 멈춤**, 주인님 연결 확인 필요(요청함 `12f0acec`)
- [ ] 새 저장 표 운영 적용 + 중앙 정리 예외(`library/persona/` 회원이 지울 때까지 보관) — Lab 뒤 별도 승인
- [ ] 예전 페르소나 이관·임시 파일 회수 연결(실행 위치·주기 Master 결정) → 스위치 켜기

## 4. 결정·순번 대기
- [ ] 「포스팅됨」 표식 기록/활성화 (`docs/DESIGN_20261124_MARKPOSTED_RECORD_ACTIVATE_SPLIT.md`) — Master 순번
- [ ] 틱톡 공식 API 초안 보내기 방식 — **주인님 결정**(요청함 `93937f45`, `docs/RESEARCH_20261124_TIKTOK_OFFICIAL_API.md`)
- [ ] 큰 움직임 영상 시험(Kling 3.0·5초, 최대 $0.42) — Master 순번
- [ ] 생성 자료 → 회원 저장공간 집계 연결 · 임시 사진 정리(`docs/DESIGN_20261125_ORPHAN_TEMP_PHOTOS.md`) — Master 순번
- [ ] 원격 저장소 푸시 — Master 순번
- [ ] 원본 저장 운영 ON(선행 조건 15개, `docs/analysis-ai-influencer-20261118/W00_BASELINE.md` §14-B) · 상위 모델 품질 비교(P0, 프로그램 완성 뒤)

## 5. 최근 완료
- [x] 블로그로 보내기 — 네이버 통과(2026-11-24) · 티스토리 두 창 실전송 통과(2026-11-25, 블로그 담당 시험, `f3094bf41`)
- [x] 쓰레드 매일 반복 예약 — 11-24·11-25 자동 게시 확인
- [x] 예전 저장 방식 목록·한도 결함 보완(페이지 끝까지 읽기·이상 항목은 불완전 처리)

---

## 이전 기록 (2026-10 백로그, 보존)

## 인스타 자동 포스팅 (2026-10-19 주인님 지시 — 작업 대기)
- [x] **회원 본인 인스타그램 계정으로 예약·즉시 게시** — 1차 즉시 게시 v1.14 완료(2026-10-20, `docs/PLAN_20261020_INSTA_AUTOPOST.md`), 2차 예약 게시·게시 기록 v1.15 완료(2026-10-20, `docs/PLAN_20261020_INSTA_SCHEDULE.md`, 예약 등록·취소 실검수 / 실제 게시는 첫 회원 사용 때 확인) — 「모든 인스타 자동화 프로그램은 자동 포스팅까지 갖춘다」(주인님 지시). 기준 코드: `insta_auto_poster/src/lib/instagram/client.ts`·`src/lib/posts/publish-core.ts`(회원 본인 Meta 앱·토큰, 캐러셀 게시, 예약 실행·실패 재시도). 공용 기준 코드로 등록한 뒤 사본으로 가져다 쓴다(`docs/SHARED_MODULES.md` 공용화 후보). 결과 이미지는 공개 저장소에 올려 그 주소로 게시(Graph API 요구), 회원 본인 계정 연동은 최상위 규칙대로.
