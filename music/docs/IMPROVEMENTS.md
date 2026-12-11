# 음악(SUNO)자동화 (music/) 개선사항 및 백로그 (IMPROVEMENTS.md)

> **✅ 배포됨 v1.58(2026-11-16 `music-b8m2pihnu`, ego 새 기획 화면 켜진 메뉴 1개 확인)** — 원래 표시: **⏳ 미배포 대기 (2026-11-14, [역할: music] `claude-win-20261024-music`)**: 왼쪽 메뉴 두 개가 함께 선택되던 문제 — `/plannings/new`가 「빠른 음악 기획」과 「음악 생성 · 트랙 관리」(`/plannings`) 둘 다에 걸림. `components/layout/Sidebar.tsx`에서 주소에 맞는 메뉴 중 가장 긴 것 하나만 켜도록 고침. tsc 통과, 버전 그대로(v1.57) — 다음 배포 때 함께 나가며 그때 +0.01.

> **✅ (배포됨 v1.57, 2026-11-14)** 공통 보완 `b4403e8bd` — 로그아웃 `signOut({ scope: "local" })` · 서버 클라이언트 `User-Agent` 전달.

> **🗂️ 「내 자료함」 연동 안내 — 음악 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 승인)**: 운영 DB에 `member_assets`(공용 자료 목록)와 트리거를 달았습니다(`supabase/migrations/0059_member_assets.sql`). `ams_generations`(완성 곡)·`music_track_variants`(곡 버전)·`free_music_tracks`(휴지통 제외)가 생기거나 바뀌면 자료함 줄이 자동으로 생기고, **원본 줄을 지우면 자료함 줄도 함께 지워집니다**(30일 정리를 그대로 따름). **음악 프로그램 코드는 바꾸지 않았고 재배포도 필요 없습니다.** 주의: (1) 위 세 표의 칸 이름(`outputs[].path`·`title`·`durationS`, `audio_url`, `trashed_at`·`title`)이나 저장 경로 규칙(`{user_id}/…`)을 바꾸면 트리거 함수(`member_assets_sync_ams/suno/fms`)도 같이 고쳐야 합니다. (2) 표를 지우거나 이름을 바꾸기 전에 트리거를 먼저 확인해 주세요. 화면: https://www.buylife.xyz/library · 플랜 `docs/PLAN_20261111_MEMBER_LIBRARY.md`

> **✅ v1.50 배포 끝(2026-11-12, 메인 PC `claude-win-20261024-music`, 승인 빌드 1회 `music-h16rgt8o9`)**: 아래 리믹스 → 가사 영상 링크 + **저장공간 위젯 적용(v1.50)**(`app/layout.tsx` `5e9fea2d2`). ego lite 시험 계정 확인: 화면 v1.50·왼쪽 아래 💾 표시·리믹스 결과 카드 변주 2개에 링크 2개·링크를 누르면 가사 영상 v1.13이 리믹스 곡(「빗속의 다짐 (매시업)」)을 음악 파일로 넣음. 미배포 대기 없음.

> **🎬 음악 담당께 (2026-11-12, Admin PC `claude-admin-20261112-music`)**: (배포됨 v1.50) 리믹스 → 가사 영상 링크 `6d5f6d711` — `components/remix/RemixCard.tsx` 변주곡 `<audio>` 아래에 「🎬 가사 영상 만들기 →」(`https://lyric-video-studio.buylife.xyz/source?remix=<variant.id>`, 리믹스 종류 상관없이 표시). 버전은 그대로(v1.49) — 배포 때 v1.50으로. Admin PC에서는 `tsc`·빌드 안 함. 공용 스테이징 맞추기 `git add -- music/components/remix/RemixCard.tsx` 부탁.

작성일시: 2026-10-16  
작업 CLI: Antigravity (Windows)  
버전: `v1.07` (이전 v1.06)

---

## 1. 완료된 개선 내역 (v1.08 - 2026-10-16)
1. **사이드바 사용 매뉴얼 메뉴 연동 & 계정 밀착 배치 (주인님 지시)**:
   - 좌측 사이드바 `UTILITY_ITEMS`에 `📚 연동 & 사용 안내` (`/guide`) 메뉴 신설 및 오렌지 액센트 적용.
   - 접속 계정 및 로그아웃 버튼을 유틸리티 메뉴 바로 아래(`border-t border-[#23232f] pt-3 px-1`)에 바짝 밀착 배치 (최신 사이드바 표준 반영).
2. **Suno AI 음악 자동화 전용 가이드북(/guide) 전면 신설**:
   - `app/(dashboard)/guide/page.tsx` 라우트 신설 (`requireProgramAccess()` 보안 권한 체크 적용).
   - `components/guide/MusicUsageGuide.tsx` 신설:
     - **3대 인터랙티브 탭**: `4단계 실전 마스터 가이드`, `Suno 스타일 & 메타 태그 비법`, `사운드 꿀팁 & FAQ`.
     - STEP 00 (API키 등록) ~ STEP 04 (Remix 스튜디오) 실제 소스코드 로직 100% 반영.
     - 4대 인기 장르 프리셋 코드, 6대 가사 메타 태그 아코디언, 4대 사운드 꿀팁 및 5대 FAQ 아코디언 탑재.
3. **버전 및 DB 동기화**: 코드 `lib/version.ts` `v1.08` 및 Supabase DB `programs.version = 'v1.08'` 동기화 완료.

## 2. 완료된 개선 내역 (v1.07)
1. **Suno v6 최신 엔진 지원 문구 및 배지 반영**:
   - 좌측 사이드바 하단 배너: `✨ Suno v4 ~ v6 최신 엔진 탑재`로 최신화.
   - 곡 기획·트랙 관리 헤더 배지: `Suno v4 ~ v6 Engine`으로 최신화.
   - 버전 `v1.07` (코드 및 Supabase DB `programs.version`) 동기화 완료.

## 2. 완료된 개선 내역 (v1.06)
1. **Suno 본사이트 오리지널 다크 스튜디오 리뉴얼**:
   - `사이버 수노 다크 스튜디오 스타일` 전면 적용 (`globals.css`, `tailwind.config.ts`, `Sidebar.tsx`, `layout.tsx`).
   - 기존 파스텔 화이트/블루 테마에서 퓨어 딥 블랙(`#09090b`) & 앰버 오렌지(`#f97316`) 네온 테마로 탈바꿈.
2. **비로그인 로그인/회원가입 화면 다크 테마 일관화**:
   - `app/(auth)/layout.tsx`, `app/(auth)/login/page.tsx`, `app/(auth)/signup/page.tsx` 다크 스튜디오화.
   - 비로그인 사용자가 `/remix`나 보호된 페이지 진입 시에도 고급스러운 다크 감성을 즉시 체감할 수 있도록 개선.
3. **Suno 비주얼 사용 가이드 & 프로세스 맵 신설**:
   - `components/guide/SunoUsageGuide.tsx` 신설 및 `remix/page.tsx`, `plannings/page.tsx`에 연동.
   - STEP 1(컨셉&가사) ➔ STEP 2(고음질 생성) ➔ STEP 3(Remix) 3단계 프로세스 시각화.
4. **알약형(Pill) 태그 칩 및 액션 버튼 디자인 업그레이드**:
   - `TagChips.tsx`를 다크 알약 버튼으로 개편.
   - 트랙별 연장, 리믹스, MR 분리, WAV 다운로드 버튼의 시인성 및 그루핑 강화.

---

## 3. 향후 제안 및 기능 개선사항 (다음 CLI 이관용 백로그)

### 🚨 [최우선] Suno v6 모델 선택 및 API 호출 연동 로직 구현
> **✅ 구현됨(2026-11-29 코드 대조 정정, [역할: music])** — 아래는 10-16 기록이 남은 것. 지금 코드: `lib/ai/suno.ts` `SUNO_MODELS`(V6·V6 Wild·V6 Mini), `DEFAULT_SUNO_MODEL = "V6"`, 곡 생성 화면 `GenerateTracksPanel.tsx` 모델 선택 칸 → `generateTracksAction`에 전달(10-21 v1.19 `e6b9db5bd`). ~~남은 것: 리믹스 V6 고정~~ **✅ v1.67 배포(2026-11-29 `music-469t7qk3l`)**: 「새 리믹스」에 Suno 엔진 선택(커버·보컬 추가·반주 추가, 매시업은 V6 고정) — [플랜](PLAN_20261129_REMIX_MODEL_SELECT.md). 운영 화면 확인 끝(AGENTS.md v1.67).
- **발견 배경**: 화면 배너/배지에는 "Suno v4 ~ v6 최신 엔진 탑재"로 표시되어 있으나, 실제 백엔드 API 연동 로직을 점검한 결과 **v6 모델 선택 및 호출 로직이 미구현** 상태임.
- **현재 구현 분석**:
  1. `music/lib/ai/suno.ts`: `export const DEFAULT_SUNO_MODEL = "V5_5";` 로 하드코딩되어 있음.
  2. `music/lib/actions/tracks.ts` 및 `music/lib/actions/remix.ts`: 곡 생성·리믹스 시 사용자가 모델을 선택할 수 없고 무조건 `DEFAULT_SUNO_MODEL` ("V5_5")로 DB 저장 및 API 전송됨.
  3. UI (`GenerateTracksPanel.tsx`, `RemixForm.tsx`): 엔진 모델(v4, v5.5, v6) 선택 UI(라디오 버튼/드롭다운)가 없음.
- **구현 과제 (다음 CLI 작업 가이드)**:
  1. **API 파라미터 확인**: 서드파티 Suno API(`api.sunoapi.org`) 명세에서 Suno v6 모델의 식별자 값(예: `V6`, `V6_0` 등) 확인 및 허용 모델 상수 정의 (`SUNO_ENGINE_MODELS = [{ id: "V6", label: "Suno v6 (최신 플래그십)" }, { id: "V5_5", label: "Suno v5.5" }, { id: "V4", label: "Suno v4" }]`).
  2. **UI 모델 셀렉터 추가**:
     - `components/plannings/GenerateTracksPanel.tsx`: 곡 생성 옵션에 "엔진 버전 선택 (Suno v6 / v5.5 / v4)" 라디오/알약 칩 추가.
     - `components/remix/RemixForm.tsx`: 리믹스 생성 옵션에도 엔진 모델 선택 제공.
  3. **Server Actions 및 DB 연동**:
     - `generateTracksAction`, `createRemixAction` 파라미터에 `sunoModel` 추가.
     - `music_tracks.suno_model`, `music_track_remixes.suno_model`에 사용자 선택 모델 반영 및 `requestSunoGeneration`, `requestSunoRemix`에 전달.

---

### 일반 제안 과제
1. **오디오 웨이브폼 비주얼라이저 (파형 시각화)**:
   - 현재는 브라우저 기본 `<audio controls />` 태그를 사용 중임.
   - `wavesurfer.js` 등을 도입하여 Suno 본사이트처럼 세련된 오렌지 파형 재생 바로 업그레이드하면 시각적 몰입감이 배가됨.
   - **✅ v1.67 배포(2026-11-29 `music-469t7qk3l`, [역할: music])**: 곡 카드 변주에 파형 재생 바(`components/WaveformAudio.tsx`, 계산은 AI 음악 스튜디오 `lib/peaks.ts` 사본 — 새 의존성 없음). 리믹스 카드는 배지 후보 검수 뒤. [플랜](PLAN_20261129_WAVEFORM_PLAYER.md). 운영 화면 확인 끝.
2. **플레이리스트 큐 & 하단 미니 플레이어**:
   - 페이지를 이동해도 백그라운드에서 끊김 없이 음악이 연속 재생되는 글로벌 하단 고정 오디오 플레이어 바 도입 추천.
   - **처리(2026-11-29, [역할: music], ~~미배포 대기~~ ✅ 운영 반영 — 추가 커밋 `a0ec79e1f`, 운영 v1.75 배포 기준 `4c8f27c8a`에 `components/player/MiniPlayer.tsx` 포함, 2026-12-04 확인)**: 곡 카드 변주 「🎧 이어 듣기」 → 화면 아래 미니 플레이어(반복·무작위·이전/다음, 메뉴 이동 중 계속 재생, 기본 재생기와 서로 멈춤, 재생 중 곡 카드 파형 연동). AI 음악 스튜디오 v1.12 `PlayerProvider`·`MiniPlayer`·`lib/playerOrder.ts` 사본(새 의존성 없음). 리믹스 카드는 배지 후보 검수 뒤 파형과 함께. [플랜](PLAN_20261129_MINI_PLAYER.md). 시험 506 통과·tsc 0·eslint 0·빌드 0, 화면 확인은 배포 뒤.
3. **보컬 및 악기 Stem 개별 분리 기능 (Phase 3 백로그)**:
   - 보컬/반주 2트랙 외에 드럼, 베이스, 기타, 건반 등 멀티트랙 스템 분리 UI 추가 고려.
   - **이미 있음(2026-11-29 확인)**: 곡 카드 「악기별 12트랙 분리」(`lib/actions/mr.ts` `split_stem`, 50크레딧).
- 2026-10-21 v1.30: 기획 목록 여러 기획 곡 → 플레이리스트(완료). 다음 제안: 플레이리스트 쪽에서 곡 순서를 끌어 바꾸기(지금은 고른 순서·화면 순서).
  - **✅ 이미 구현됨(2026-11-29 코드 대조 정정, [역할: music])**: 플레이리스트 v1.24(`cf0a29627`, 10-21)부터 곡 목록(`playlist-channel-studio/src/components/video/MediaCenter.tsx`)에서 끌어서 옮기기 + 위·아래 버튼(휴대폰용). 이 제안 줄이 옛 상태로 남아 있었음 — 새로 만들 것 없음.

## 2026-10-21 Claude Code(윈도우) — v1.29·v1.32 작업 중 발견
- [x] (v1.33 처리) **커버 파일 정리 누락**: 「이 커버로 바꾸기」(v1.31) 뒤 이전 커버(`{user}/{track}/cover.jpg`)를 가리키는 행이 없어 30일 정리(`app/api/cron/cleanup`)가 지우지 못함 → 정리 작업이 트랙 폴더(`{user}/{track}/`) 목록을 지우는 방식 검토. 영향: 저장 용량 소량. 우선순위 낮음.
- [x] (v1.33 처리) **구간 수정본 커버 공유**: 구간 수정본(v1.29)은 원곡 커버 파일 주소를 그대로 쓴다. 원곡이 먼저 30일 정리되면 수정본 커버가 깨질 수 있음(수정본은 원곡보다 늦게 생성돼 보통 함께 오래 남지 않음). 대안: 수정본 저장 때 커버 파일을 자기 폴더로 복사. 우선순위 낮음.
- [x] (v1.33 처리) **Suno 영상 오류 안내 한국어화**: Suno가 보내는 실패 문구(「Internal Error, Please try again later.」)가 그대로 보인다 → `translateSunoErrorMessage` 확장 검토.

## 2026-10-22 Claude Code(윈도우) — v1.34 실호출 검수 중 발견
- [x] (v1.35 처리) MR에서 가져온 원곡이 리믹스 목록·원곡 화면에서 「업로드 원곡」으로 표시 → 「MR 분리 음원」.
- [x] (v1.35 처리) 매시업 두 번째 곡 후보에 원곡과 같은 곡의 다른 변주가 남아, 고르면 서버가 거절 → 같은 곡 변주 전부 제외.
- [x] (v1.36 처리) 매시업 두 번째 곡도 원곡 그룹(`music_remix_sources`)이 만들어져 리믹스 목록에 「리믹스 0개」 묶음으로 따로 보인다(리믹스는 첫 곡 그룹에만 달림). 목록에서 리믹스 0개 그룹을 숨기거나, 두 번째 곡 그룹 개수에 매시업을 함께 세는 방안 검토. 영향: 화면 혼동만, 우선순위 낮음.
- [x] (v1.38 처리) 매시업 후보 목록이 곡 제목 + (번호) + 길이만 보여 같은 제목 곡이 많으면 구분이 어렵다 → 만든 날짜를 함께 표시 검토.
- [x] (v1.36 처리) 사용 가이드(`components/guide/MusicUsageGuide.tsx` STEP 04)에 리믹스 방식 4가지(스타일 커버·보컬 추가·반주 추가·매시업)와 곡 카드 MR 바로가기 설명 추가 — 문구만이라 다음 배포 때 함께.

## 2026-10-22 Claude Code(윈도우) — v1.37
- [x] (v1.37 처리) D-68-01 Suno 콜백 신뢰 확인 — 웹훅 4개 모두 회원 키 record-info 재조회 결과로만 저장·실패 처리. 가짜 성공·실패 콜백 운영 시험으로 막힘 확인.
- [x] (2026-10-22 WAV 1회로 확인) 진짜 콜백 끝단 확인: 다음 실제 생성(곡·리믹스·MR·커버·영상·WAV 중 무엇이든) 때 정상 저장되는지 확인. 특히 WAV는 이번에 처음 재조회 경로를 탐(시험 계정 WAV 기록 0건).
- [x] (v1.39 처리) D-68-02 「생성 완료」와 「우리 저장소 보관 완료」 구분 — 곡 변주·리믹스·MR·WAV.
- [x] (v1.41 처리) D-68-02 후속: 12트랙·Suno 커버·영상에도 임시 보관 표시, 저장 실패 원인 = 프로젝트 업로드 한도 50MB(약 4분 20초 넘는 곡의 WAV).
- [x] (결정 2026-10-22) 업로드 한도 50MB 유지 — 50MB는 Supabase 지출 상한(spend cap) 때문의 최대치라 올리려면 상한을 꺼야 함(공용 프로젝트 추가 요금 위험). 주인님 결정 A: 상한 유지, 긴 곡 WAV는 「임시 보관」 안내로 회원이 14일 안에 직접 내려받음.
- [ ] (선택 후보) 50MB 넘는 WAV를 우리 저장소에 두려면 코드 방식 필요(예: 나눠 저장, 다른 저장소) — 필요해지면 플랜부터.
- [x] (v1.40 처리) D-68-03 완성 곡 제작 묶음 — 기획 목록에서 고른 곡의 CSV·영상 설명용 목차 내보내기.
- [x] (v1.42 처리) D-68-03 후속: 기획 상세·리믹스 결과에도 같은 내보내기(공용 컴포넌트 `components/SongListExport.tsx`).
- [x] (v1.43 처리) D-68-03 후속: 기획 상세에서 곡마다 넣을 버전(#1·#2·빼기)을 골라 플레이리스트·목차·CSV로.
- [x] 리믹스 카드 바로가기 — 가사 영상 ✅ v1.50(`?remix=`), **플레이리스트 ✅ v1.59 배포(2026-11-20 `music-1l6k8gsjh`, 운영 클릭 확인)**: `lib/remixShortcuts.ts` `playlistRemixUrl(status, variantId)` — 완료 + 올바른 변주 번호일 때만 `https://playlist-channel-studio.buylife.xyz/video?remix=<번호>`(받는 쪽 v1.43 운영 확인 끝), 시험 `tests/remixShortcuts.test.mjs`. 배포는 별도 승인(빌드 1회). 원래 항목: 리믹스 카드에 「가사 영상 만들기·플레이리스트」 바로가기 — **대기(주인님 지시 2026-10-22: 세 프로그램 중 하나를 다음에 다른 작업으로 빌드할 때 함께 빌드·시험)**. 플랜 [PLAN_20261022_REMIX_SHORTCUTS.md](PLAN_20261022_REMIX_SHORTCUTS.md). 음악 쪽 링크는 가사 영상·플레이리스트 배포 뒤에 켠다.

## 2026-10-23 ✅ 배포됨(v1.44, 정리 기록) — Claude Code(윈도우), 커밋 `4cafe5eb3`
- 곡 30일 정리(`/api/cron/cleanup`, 2026-10-28까지 유예)가 회원별 `usage_logs` `cleanup_expired`(tracks=지운 곡 수) 기록. 메인 관리자 「🛠️ 운영 상태」의 「30일 정리 기록」 진행률(23곳 중)에 들어가고, 정리 결과가 「30일 자동 정리」 표에 회원 수·지운 개수로 나온다. 기록 실패해도 정리는 계속(오류 로그만).
- 작은 소스 수정이라 배포하지 않음 — **다음에 이 프로그램을 배포하는 CLI가 함께 내보내고 버전 +0.01**, 이 항목을 「배포됨(버전)」으로 바꿀 것(`docs/PENDING_DEPLOYS.md` 줄도 정리).

## 2026-10-23 ✅ 배포됨(v1.44) — 휴대폰 폭에서 좌측 메뉴가 숨지 않고 본문 위에 쌓임 (Claude Code 윈도우, `scripts/check-mobile-account.mjs`)
- `components/layout/Sidebar.tsx`의 `<aside className="flex w-full flex-col … md:w-72 …">`가 767px 이하에서 숨지 않고 화면 위쪽에 통째로 쌓인다(계정·로그아웃은 보임). 모바일 레이아웃 지침(루트 CLAUDE.md 원칙 19, `docs/SIDEBAR_LAYOUT_STANDARD.md` 「모바일 레이아웃」: 767px 이하는 좌측 메뉴를 숨기고 위쪽 ☰ 펼침 메뉴로)과 다르다.
- 고칠 때: 기준 `markdown-studio`·`four-cut-comics`처럼 휴대폰 머리줄(☰) + 펼침 메뉴(계정 포함)로. 작은 화면 수정이라 미배포 대기로 모았다가 다음 배포 때 함께. 확인: 크롬 390px 폭.
- **처리(2026-10-23, Claude Code 윈도우, ~~미배포 대기~~ ✅ v1.44에 실림 — `music/AGENTS.md` 「2026-10-23 ✅ 배포됨(v1.44)」, 11-18 정정)**: `Sidebar.tsx`에 휴대폰 머리줄(SUNO·이름·버전·☰ 버튼, `md:hidden`)을 넣고, 메뉴 본문은 767px 이하에서 접었다가 ☰로 펼침(계정·로그아웃 포함 같은 메뉴, 페이지 이동 시 자동 접힘). 데스크톱(`md:` 이상)은 그대로. tsc·eslint 통과, `check-mobile-account.mjs` 후보 0곳. **배포 뒤 크롬 390px 폭에서 ☰ 펼침·계정 표시 확인 필요.**

## 2026-10-23 ✅ 정상(오판 정정) — 휴대폰 폭에서 기획 목록 선택 막대(sticky)가 화면 아래에 붙지 않음 (Claude Code 윈도우, v1.45 검수 중)
- 재현: 크롬 390px(iframe)에서 `/plannings` 기획 하나 체크 → 「기획 1개 · 곡 1개 …」 막대(`components/plannings/PlanningListWithPicker.tsx` `sticky bottom-4`)가 목록 맨 끝(아래끝 1492px)에 있고 창(697px) 아래에 붙지 않는다. 데스크톱(1278px)에서는 창 아래 16px에 정상 고정.
- 원인 미확정: `<main>`의 `overflow-x-clip`을 껐을 때도 같아 v1.45 수정과 무관. 계산값 `body` overflow `hidden/auto`(전역 `body { overflow-x: hidden }` 때문에 y가 auto로 바뀜), 휴대폰 폭에서 좌측 메뉴·본문이 세로로 쌓이는 배치(`flex-col`)와의 관계를 먼저 확인.
- 다음 첫 단계: 390px에서 `globals.css`의 `body { overflow-x: hidden }`을 화면 안에서만 꺼 보고 막대가 붙는지 확인 → 붙으면 그 줄을 지우고(가로 넘침은 이미 `<main>` `overflow-x-clip`이 막음) 미배포 대기로. 비용 없음(코드), 배포는 다음 music 배포 때.
- **정정(2026-10-23, 같은 세션)**: 문제 아님. 막대는 목록 묶음(`space-y-3`) 맨 앞에 있어 `sticky`가 그 묶음 안에서만 움직인다. 휴대폰 폭에서는 위쪽 안내가 길어 목록이 1362px부터 시작하므로, 스크롤 0에서는 목록 시작점에 있는 것이 정상. 390px에서 스크롤 1000px → 막대 아래끝 681px(창 697px − 16px)로 화면 아래에 붙음 확인. `body { overflow-x: hidden }`을 꺼도 결과 같음 → 코드 변경 없음. 교훈: sticky 확인은 해당 구역까지 스크롤한 뒤 잰다.

- ~~미배포 대기~~ ✅ v1.61(2026-11-22)에 실림: 30일 정리 리믹스 단계에 리믹스 폴더 `{user}/remix/{remix}/` 지우기 추가(`lib/remixCleanup.ts`·`app/api/cron/cleanup/route.ts`, 리믹스 가사 보존 5단계). 6단계 본 연결 배포 때 함께 내보내고 버전 +0.01.
- ~~미배포 대기~~ ✅ v1.61(2026-11-22)에 실림: 리믹스 저장 본 연결(6단계) — 웹훅·수동 확인을 잡기 잠금·CAS 핵심으로, 카드 「저장 확인 필요」 표시(`lib/remixEntry.ts`·`lib/remixCallbackWiring.ts`·웹훅·`lib/actions/remix.ts`·`RemixCard.tsx`). 5단계와 함께 v1.61로.
- ~~미배포 대기~~ ✅ v1.62(2026-11-23)에 실림: `73e856a39` 가사 칸 판정 순수 부분을 `lib/remixLyricsColumns.ts`로 분리(동작 같음). 다음 music 배포 때 함께.
- ~~발견·미구현~~ ✅ v1.62(2026-11-23, 실호출 미확인): 리믹스 자동 연장이 곡 끝 3초 전 지점을 보냄(일반 곡은 10-21 실패 뒤 30초 전으로 수정됨) + 연장 실패 시 저장된 곡이 있어도 리믹스 전체 실패 표시. 플랜: `docs/PLAN_20261120_REMIX_LYRICS_PERSISTENCE.md` 끝. 주인님 확인·빌드 1회 승인 대기.
- ~~발견·미구현~~ ✅ v1.63(2026-11-23, 매시업 재실측 통과): 가사를 비운 리믹스(커버·매시업·보컬 추가)와 리믹스 자동 연장이 영어 지시문을 가사로 보냄 — 실측으로 확인. 플랜 v1.63: `docs/PLAN_20261120_REMIX_LYRICS_PERSISTENCE.md` 끝. 승인 대기.
- **✅ v1.64로 배포(2026-11-23) `88711f7f9`([역할: music])**: 원곡 변주의 실제 길이를 목표로(`lib/remixSourceDuration.ts`, 시험 5). 원래 발견: 「기존 원곡 묶음에 리믹스 추가」(`sourceId` 경로)는 원곡 길이를 모르고 목표 180초로 둔다(`lib/actions/remix.ts`) → 짧은 원곡의 커버가 불필요한 유료 자동 연장을 탈 수 있음. 다음 첫 단계: 그 묶음의 원곡 변주 길이를 읽어 목표로.
- ~~정리 대상~~ **✅ v1.65(2026-11-24 `music-4lo8qtc7t`)에 실림**: `lib/remixSync.ts`의 옛 `saveSunoRemixResult`·자동 연장(3초·영어 지시문) 삭제, `markRemixFailed`만 남김. 전용 시험 `tests/server/remixSyncExtendIdempotent.test.mjs` 삭제, 상수 대조는 값 직접 확인으로. 동작 변화 없음(제품 코드가 부르지 않던 함수). [플랜](PLAN_20261123_REMIXSYNC_DEAD_CODE.md).
- ~~플랜·미구현~~ **✅ v1.64 배포(2026-11-23, `281f48a4c`, [역할: music])**: Next.js 14.2.35 → 15.5.29 업그레이드(Server Action CPU 소모 권고) — [플랜](PLAN_20261123_NEXT15_UPGRADE.md). 주인님 확인·빌드 2회 승인 대기.
- **발견(2026-11-23, [역할: music], 낮음 — 주인님 몫)**: `music/.env.local`에 Supabase 주소·키가 없어(Vercel 연결 토큰 한 줄뿐) 내 PC 운영 모드에서 DB 화면 검수가 안 됨. 세션은 `.env*`를 쓰지 않으므로, 필요하면 주인님이 `vercel env pull`로 채워 주시면 다음 업그레이드 때 로컬 검수가 가능.

- ~~플랜·결정 대기~~ **✅ 끝(2026-11-29 정정)**: 11-24 `6cbab7a4f`로 교체·실호출 3회 통과, music v1.65 · AI 음악 스튜디오 v1.19 · 마스터링 v1.19 · 플레이리스트 v1.45 모두 11-24 배포(`docs/PENDING_DEPLOYS.md`). 원래 기록(2026-11-24, [역할: music]): `gpt-4o-mini`(2027-01-14 종료)가 `lib/ai/musicPrompts.ts`·`lib/ai/openai.ts`에 고정 — 대체 `gpt-6-luna` 권장, 시험 호출 3회 승인 대기. 마스터링·플레이리스트·AI 음악 스튜디오 포함. [플랜](PLAN_20261124_GPT4O_RETIREMENT.md).

## 2026-11-28 Claude-music — 리믹스 유료 재시험에서 발견(파일 올리기 리믹스가 1MB 넘으면 실패)
- **발견·미구현(회원 영향 있음)**: 「새 리믹스 생성」에서 오디오 파일을 직접 올리면 서버 액션(`lib/actions/remix.ts` `createRemixAction`)이 파일을 본문으로 받는데, Next.js 서버 액션 기본 한도 1MB에 걸려 413 「Body exceeded 1 MB limit」로 거절된다. 화면은 「최대 50MB」라고 안내하고 오류도 보이지 않는다(버튼만 다시 눌림). 운영 업로드 원곡은 2026-08-17 1건뿐 — 사실상 쓸 수 없는 기능. 증거 `docs/evidence/remix-paid-retest-20261128.json`.
- 설정 한 줄로는 해결 불가: `serverActions.bodySizeLimit`을 올려도 Vercel 함수 요청 본문 한도(약 4.5MB)에 다시 걸린다. **해결안: 브라우저가 Supabase Storage 서명 업로드 주소(`createSignedUploadUrl`, 본인 폴더 `{user}/remix-sources/`)로 파일을 바로 올리고, 서버 액션에는 저장 경로만 넘김** + 화면 오류 표시. ~~플랜·빌드 승인 대기~~ **✅ v1.66 배포(2026-11-28 `music-b5upg8xkc`)로 해결** — 3.45MB 실업로드 413 없음·같은 파일 재제출 중복 차단(증거 `docs/evidence/remix-upload-live-20261128.json`).
- **남은 확인(무비용, 2026-11-29 기록)**: 일반 회원의 24시간 지난 고아 업로드 정리. 11-29 운영 저장소 읽기 결과 `remix-sources` 파일은 시험 계정(열외) 1개뿐이고 원곡 행이 가리킴 → 일반 회원 대상 0개라 지울 것이 없음. v1.66 배포 뒤 첫 정리 실행(매일 18:00 UTC)도 아직 전. **→ 2026-11-29 확인**: 11-28 18:00:16 UTC `GET /api/cron/cleanup`이 v1.66 배포본(`music-b5upg8xkc`)에서 info로 실행됨(오류 없음, `vercel logs`). 같은 시점 `remix-sources` 파일은 시험 계정(열외) 1개뿐·일반 회원 0개라 지울 대상 없음 — `usage_logs` `cleanup_expired` 새 기록 없음(지운 게 있을 때만 남음, 마지막 11-21)과 맞음. 정리 단계 자체는 정상 동작. 다음 확인: 일반 회원 업로드가 생긴 뒤 정리 실행 기록(`/api/cron/cleanup`)과 저장소 파일 수를 대조. 새 고아 파일은 만들지 않음(Master msg_7a3338d383f5).
- 같은 시험에서 커버(내 곡 원곡) PASS — 원곡 가사 633자 그대로, 지시문 0. 자동 연장은 목표 길이를 채워 일어나지 않음(실호출 미확인 그대로).

## 2026-11-29 Claude-music — 보컬 추가 실측 중 발견(표시만)
- ~~**발견·미구현(낮음, 표시만)**~~ **✅ 반영 `0da71889d`(2026-11-29, Mac 18/18, 미배포 — v1.68 포함 여부 Master 결정)**: 30일 삭제 열외 계정(시험 계정)의 원곡 페이지에서 10-21 리믹스 카드에 「🗓️ 자동 삭제 D-0」 배지가 보인다. 실제 정리는 `retention_exempt` 회원을 건너뛰므로 지워지지 않지만, 배지(`lib/remixDisplayState.ts` `showRetention` → `RetentionBadge`)는 열외 여부를 보지 않아 삭제 예정처럼 안내한다. 일반 회원에게는 맞는 표시. 고칠 때: 페이지에서 회원 열외 여부를 읽어 배지를 숨기거나 「보관 기간 제한 없음」으로. 작은 화면 수정 — 미배포 대기 대상, 플랜 먼저. 증거 `docs/evidence/remix-addvocals-live-20261129.json`.

## 2026-11-29 Claude-music — 사용 안내서(/guide) 최신화 (미배포 대기)
- `components/guide/MusicUsageGuide.tsx`: 10-22(v1.36) 뒤 나온 기능을 안내에 추가 — 엔진(V6·Wild·Mini)·다양성, 파형 재생 바·이어 듣기, 악기별 12트랙(50크레딧), 가사 타이밍 LRC·SRT, 구간 다시 만들기, 페르소나, Suno 커버·뮤직비디오, 내 PC로 저장, 가사 영상·플레이리스트 바로가기, 리믹스 엔진 선택(매시업 V6)·원곡 50MB. WAV 「24-bit」 근거 없는 표현 삭제, 50MB(약 4분 20초) 저장 한도 안내 추가. tsc·eslint 0. 화면 확인은 배포 뒤 시험 계정으로. 다음 music 배포(v1.68 묶음) 때 함께.

## 2026-11-29 Claude-music — 미니 플레이어 후속 (미배포·후보)
- ✅ 반영(미배포 v1.68): BUG-MP-01 파형 넘김 `9c28315fc`, 리믹스 카드 파형·이어 듣기 `311572f57`(Mac 63/63). 상세 `AGENTS.md` 「2026-11-29 미배포 대기 추가」.
- ~~**격리 후보(미반영)**~~ **✅ 반영·배포됨(2026-12-09 Claude-music 대조: Master `32ca77719`(11-30)로 들어가 v1.70~v1.75 운영 — `playLatest` 순번 거절·`error` 멈춤·`tests/playerProvider.test.mjs`, 현재 시험 586+39 통과)**: 하단 플레이어 재생 실패 처리 — 재개 `play()` 거절 미처리, 받기 실패(`error`)에도 「재생 중」, 곡을 빨리 넘기면 앞 곡의 늦은 거절이 새 곡 표시를 끔. 가짜 Audio로 3건 재현·`PlayerProvider.tsx` 최소 교정 패치 `.ai/results/MUSIC-PLAYER-PLAYFAIL-CANDIDATE-CC-MUSIC-01/`. Master 검토·Mac 검수 대기.
- **제안(낮음, 범위 밖으로 남김)**: 서명 주소(1시간)가 만료된 뒤 하단 플레이어가 실패하면 「화면을 새로 고쳐 주세요」 안내 또는 주소 다시 받기. 생성이 끝난 화면은 자동 새로고침이 없어 오래 두면 만료됨(근거 `.ai/results/MUSIC-REMIXCARD-WAVEFORM-BOUNDARY-CC-MUSIC-01/RESULT.md`). 실기에서 실패 모양을 먼저 확인.
