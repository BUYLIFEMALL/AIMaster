> **📋 음악 담당 이어받기 대기(2026-10-24, Claude Code 윈도우 `claude-win-dotori`) — Lyricbi 1.9.0 남은 기능 묶음 L-1~L-5(노래방 로마자 · LP판 · 무료 사진 배경 · 꾸밈 확장 · 렌더 진단):** 같은 파일을 2026-10-21에 이미 분석 → 현재 코드와 대조해 남은 것만 추림. 문서만, 코드 변경 없음, **범위·순서·비용 승인 전.** [인수인계](docs/IMPROVEMENT_HANDOFF_20261024_LYRICBI_RECHECK.md) · [플랜](docs/PLAN_20261024_LYRICBI_L1_L5.md) · [재확인](../docs/analysis-lyricbi-20261021/RECHECK_20261024.md)

# AI 가사영상 자동화 (`lyric-video-studio`) — 에이전트 인수인계

> 루트 `CLAUDE.md`·`AGENTS.md`를 먼저 읽는다. 대상: ① AIMaster 운영(DB ref `esgxyikcnnvmlhygjkth`).
> 서비스: https://lyric-video-studio.buylife.xyz · Vercel 프로젝트 `lyric-video-studio`(팀 `buylife`) · 현재 **v1.19**
> 출발점: 외부 상용 앱 Lyricbi 1.9.0 분석([`docs/analysis-lyricbi-20261021/REPORT.md`](../docs/analysis-lyricbi-20261021/REPORT.md)) — **코드는 옮기지 않고** 기능·흐름만 참고해 새로 만들었다.

## 1. 사용 목적과 대상
- 음악 파일 + 가사로 「지금 부르는 줄」이 강조되며 흐르는 **가사 영상(리릭 비디오) MP4**를 설치 없이 브라우저에서 만든다.
- 대상: Suno 등 AI로 곡을 만드는 회원, 자작곡·커버곡을 올리는 회원, 음악·플레이리스트 채널 운영자.
- 참고 앱의 가장 큰 불편(가사 시간 파일을 직접 만들어야 함)을 「탭 싱크」로 풀고, 2차에서 음악(SUNO) 자동화 곡의 시간 가사를 자동으로 받아오는 것이 목표.

## 2. 기술 스택·도구
- Next.js 16(App Router) + React 19 + TypeScript, 스타일은 순수 CSS(`src/app/globals.css`), 아이콘 `lucide-react`.
- 로그인·권한: 공용 Supabase(`@supabase/ssr`), `src/lib/access.ts`(루트 판정 사본 `programAccess.ts`), 쿠키 `.buylife.xyz` 공유.
- 영상: Canvas 2D 그리기(`src/lib/render/draw.ts`) + **공용 기준 코드 `browser-mp4-encoder` 사본**(`src/lib/render/mp4Encoder.ts`, 기준 `shorts-onestop-studio`, 직접 수정 금지 → `node scripts/check-shared-modules.mjs --sync`) + `mp4-muxer`.
- 소리 반응: 디코딩한 `AudioBuffer`에서 프레임 시각마다 FFT(`src/lib/render/spectrum.ts`) — 미리보기·내보내기 같은 값.
- 서체: Google Fonts 한글 6종(`src/lib/design.ts` `FONTS`).
- AI·유료 API: 없음(키 불필요). 유튜브 올리기만 회원 본인 Google OAuth 앱 + 공용 연결 계정(다른 유튜브 프로그램에서 연결). Remotion은 라이선스·서버 비용 때문에 쓰지 않는다.

## 3. 기능·구조·장단점
| 화면 | 파일 | 내용 |
|---|---|---|
| 대시보드 | `src/components/views/DashboardView.tsx` | 4단계 흐름, 최근 작업 4개 |
| 1 음악·가사 넣기 | `SourceView.tsx` + `studio/SunoImportCard.tsx` | **음악(SUNO) 자동화 곡 가져오기**(v1.05: 내 완성 보컬 곡 목록 `/api/suno/tracks`, 변주 선택 → 1시간 서명 주소로 음악·커버 받아 `loadAudio`·`loadCover`, 제목, 회원 본인 Suno 키로 시간 가사 `/api/suno/timed-lyrics` → `lib/sunoAlign.ts`가 단어 시각을 줄 시간표로; 실패하면 구간 표시 뺀 가사 글. `/source?suno=<변주 id>`로 자동 실행 — 음악 곡 카드 링크), 음악(디코딩 48kHz)·커버·제목·아티스트, 가사 `.srt`/`.lrc`/`.txt`·붙여넣기(UTF-8 실패 시 EUC-KR 재시도) |
| 2 가사 싱크 | `SyncView.tsx` + `studio/Waveform.tsx` | 곡 파형(전체/20초 확대) 위 줄 구간·번호 표시 — 번호를 끌면 그 줄 시작 이동(`moveStart`, 앞뒤 줄을 넘지 않음), 빈 곳을 누르면 그 위치로 이동.  스페이스바 탭 싱크(엔터 = 지금 줄 끝, 백스페이스 되돌리기), 줄별 끝 시각 칸(비우면 다음 줄 시작까지), 손 반응 보정 0~0.3초, 줄별 ±0.1초·시간 직접 입력·문구 수정·줄 추가/삭제, 전체 ±0.5초, `.srt` 받기 |
| 3 디자인 | `DesignView.tsx` + `studio/PresetThumb.tsx` | 프리셋 카드마다 지금 곡으로 그린 실제 미리보기(`drawFrame`), 가로 6·세로 4 프리셋, 배치 2, 현재 줄 강조 7, 서체 6, 색 4, 스펙트럼 4, 움직이는 빛, 표시 토글 |
| 4 MP4 내보내기 | `ExportView.tsx` | 준비 점검 4개, 24/30fps, 진행률·취소, 결과 재생·내려받기(서버에 남지 않음). 크롬·엣지는 「💾 파일로 바로 저장」(공용 엔진 `encodeMp4ToFile`, 30분까지, 8분 넘는 곡은 기본 켜짐) |
| 유튜브 올리기 | `studio/YoutubeUploadCard.tsx` + `/api/youtube/status`·`/api/youtube/upload-session` + `lib/youtube/*` | MP4를 만든 뒤 내 채널에 올리기(기본 비공개·예약 공개, 제목 「아티스트 - 곡 (Lyrics)」, 설명 = 가사 전문, 세로는 #Shorts, 카테고리 음악). 다른 유튜브 프로그램에서 연결한 공용 계정(`member_platform_accounts`)·회원 본인 Google 앱만 사용, 영상은 브라우저→유튜브 직접. 「파일로 바로 저장」한 경우 저장한 MP4를 골라 올림. 공용 사본: `memberIntegrations.ts`(member-integrations), `youtube/client.ts`(youtube-upload-client) |
| 내 보관함 | `LibraryView.tsx` + `/api/items` | 가사 시간표·디자인·제목만 저장(표 `lyric_video_items`, RLS 본인만, **30일 자동 삭제** `pg_cron` `lyric-video-studio-retention`) |
| 매뉴얼 | `GuideView.tsx` | 8대 매뉴얼 스타일(메타 바·개요·Step 1~4·팁·주의 배너) |

- 확인 상자: 브라우저 `confirm()` 대신 `src/components/ui/Confirm.tsx`(`useConfirm`, 위험 작업은 「취소」에 초점·상자 안 키는 밖으로 안 새게).
- 상태: `src/components/studio/StudioContext.tsx`가 작업 화면 전체를 감싼다. **메뉴는 반드시 `next/link`** — `<a href>`로 바꾸면 페이지가 새로 열려 넣은 음악이 사라진다.
- 가사 처리: `src/lib/lyrics.ts`(형식 오류에 너그러운 `.srt`, 다중 시간표 `.lrc`, `stampLine`·`clearFrom`·`timeline`·`lineAt`·`toSrt`). 시험 `npm test`(6개).
- 장점: 설치·키 불필요, 파일이 서버로 가지 않음, 미리보기 = 결과, 20초 1080p를 약 6초에 생성(이 PC 실측).
- 단점·한계: Suno 곡이 아닌 음악·커버는 저장 안 됨(다시 선택 — Suno 곡은 v1.06부터 다시 열 때 자동으로 받음). Suno 시간 가사는 Suno가 정렬한 결과라 반복 후렴 등에서 한두 줄 어긋날 수 있음(싱크 화면에서 고침). 음악·커버는 저장 안 됨(다시 열면 다시 선택), 기본 방식 12분·파일로 바로 저장 30분 제한(디코딩한 소리가 메모리에 있어야 함), 휴대폰·사파리는 인코딩·파일 저장 미지원일 수 있음, 노래방 발음 표기·LP·플레이리스트 없음.

## 4. 버전·변경 기록
- v1.13(2026-11-07, 무료음악 D-1): **AI 무료음악 자동화에서 곡 받기** — `?fms=<곡 번호>`(`FmsImportCard`), 제목·가사·가사 시간은 `/api/fms/song`(`lib/fms.ts`, 공용 DB `free_music_tracks` 회원 본인 곡만 읽기)·`lib/fmsLyrics.ts`(cues → 줄 시간, 빈 끝은 다음 줄·곡 길이), 음원은 회원 PC 엔진에만 있어 무료음악 창이 `postMessage`로 건넴(「lvs-ready」 → 「fms-audio」, 출처·창 확인, 30초 안 오면 직접 넣기 안내, 서버 업로드 없음). 시험 30.
| 버전 | 날짜 | 내용 |
|---|---|---|
| v1.14 | 2026-11-13 | 3차(플랜 `docs/PLAN_20261113_PHASE3.md`, 주인님 승인 빌드 1회, `lyric-video-studio-asrxw52s4`, DB v1.14, [역할: music]): **채널 로고**(디자인 「🏷️ 채널 로고」 — 회원 PC 그림만·서버 업로드 없음·저장 안 함, 3×3 위치·크기 5~30%·투명도, `src/lib/overlay.ts` `logoRect`) · **프레임** 4종(없음·얇은 선·둥근 카드·필름 띠, 색·두께, 필름 띠면 로고가 띠 안쪽) — 미리보기와 MP4가 같은 `drawFrame`. 프리셋을 바꿔도 로고·프레임 값 유지. **유튜브 제목·설명 AI 제안(선택)**: 올리기 카드 「✨ AI로 제목·설명 제안받기」 → `POST /api/youtube/meta`(`src/lib/llm.ts`, 회원 본인 키 Claude → Gemini → OpenAI 순, 저가 모델 `claude-haiku-5-5`·`gemini-3.5-flash-lite`·`gpt-6-luna`, 재시도 0, 40초 제한, 키 없으면 등록 안내) — 제목 3개·설명·해시태그 5개, 고르면 칸에 채움(`src/lib/ytMeta.ts` 프롬프트·해석, 당해 연도 지침). 함께: 공통 보완 `b4403e8bd`(로그아웃 local·저장공간 위젯). 시험 36(새 6)·로컬 빌드. ego 시험 계정: v1.14·위젯·로고·필름 띠 미리보기 확인, AI 호출 1회 200(본인 Claude 키, 제목 3·해시태그 5), JSON 아닌 요청 400. **못 한 것**: 로고·프레임을 넣은 실제 MP4 저장과 올리기 카드의 AI 버튼 화면 클릭(음악·가사가 있는 작업이 필요 — 같은 그리기 함수라 미리보기와 같음, 다음 실제 작업 때 확인). |
| v1.12 | 2026-11-06 | `?remix=<리믹스 변주 id>`: 음악(SUNO) 리믹스 결과를 회원 본인 것만 가져오기(`suno.ts` `ownVariant`가 `music_track_remix_variants`·`music_track_remixes`로 이어짐, 제목=원곡 제목+방식 이름, 보컬 방식만 가사·시간 가사 — 반주 추가·연주곡은 없음). `/source`가 `?suno=`와 같은 흐름으로 받음(플랜 `music/docs/PLAN_20261022_REMIX_SHORTCUTS.md`) |
| v1.12 | 2026-11-06 | Lyricbi L-5 렌더 진단 기록: 새 `src/lib/render/diagnostics.ts` — 이 PC가 고를 인코더를 공용 인코더와 같은 순서로 미리 살핌(H.264 High→Main→Baseline, AAC→Opus, 그래픽 가속 여부), 메모리 어림(디코딩 소리 + 메모리 방식 결과)·대체·인코더 없음은 만들기 전 「⚠️」 안내. 내보내기 동안 단계 바뀔 때·완료(걸린 시간·재생 대비 배속)·취소·실패(오류 이름·내용)를 기록, 「🩺 렌더 진단 기록」 접기 칸 + 「📋 진단 복사」(브라우저·코어·메모리·인코더·해상도·fps·저장 방식·프리셋·LP·사진 포함). 공용 인코더 사본은 고치지 않음. 시험 4개 `tests/diagnostics.test.ts`(전체 28)·tsc |
| v1.12 | 2026-11-06 | Lyricbi L-4 꾸밈 확장(우리 값): 강조 「앞 점」·「모서리 괄호」, 소리 반응 「점 막대」·「가는 선」, 한글 글꼴 주아·개구·송명, 프리셋 LP 라운지·파스텔 팝(가로)·세로 LP·세로 일기장(세로). **함께 고친 오류**: `ensureFonts`가 「가나다ABC」 글자 묶음만 미리 받아 한글 웹 글꼴의 나머지 글자가 늦게 받아지는 동안 기본 글꼴로 섞여 그려짐(MP4 앞부분에도 해당) → 실제 제목·가사 글자(`sceneText`)로 미리 받기(미리보기·프리셋 그림·내보내기 3곳). 시험 24·tsc, ego 확인 페이지로 새 프리셋 4개·글꼴 확인 |
| v1.12 | 2026-11-06 | Lyricbi L-3 무료 사진 배경: 디자인 「🖼️ 무료 사진 배경」(`PhotoPicker`) — 회원 본인 Pixabay·Pexels 키(공용 `user_api_keys`, 다른 프로그램에서 등록한 키 그대로, 없으면 칸 안에서 검색 1회로 확인 후 저장). 공용 기준 코드 사본 `src/lib/photoSearch.ts`(`free-photo-search`)·`src/lib/photoKeywords.ts`(`photo-keywords`, 「🔤 영어로」), 가로 영상이면 가로 사진·한글 검색어면 한국어 검색을 부르는 쪽(`src/lib/photos.ts`)에서 덧붙임. `/api/photos`(키 여부·검색·저장), `/api/photos/file`(제공처 주소만 우리 서버로 받아 같은 출처 — 캔버스 MP4 내보내기 가능, 저장 안 함). 디자인 `bgPhoto`(주소·작가만, 프리셋 바꿔도 유지), 배경 위에 어둡게 덮고 오른쪽 아래 작가·출처 작게. 시험 2개 `tests/bgPhoto.test.ts`(전체 24)·tsc·사본 검사, ego 확인 페이지로 가로·세로 사진 배경 확인. 실제 Pixabay 검색은 배포 뒤 시험 계정 키로 |
| v1.12 | 2026-11-06 | Lyricbi L-2 LP판 회전: 디자인 「💿 커버 뒤 LP판 회전」(`Design.vinyl`, 배치 「커버 + 가사」에서만, 기본 끔 — 저장된 작업 모양 그대로). `drawVinyl`(`src/lib/render/draw.ts`): 홈은 크기마다 한 번 그려 캐시, 커버를 넣은 라벨만 회전, 빛 반사는 고정. 각도 `src/lib/vinyl.ts` `vinylAngle(t)`(33⅓ RPM, 재생 시간만으로 → 미리보기·MP4 같은 각도), 시험 3개 `tests/vinyl.test.ts`(전체 22 통과)·tsc. 가로는 판 오른쪽 끝 약 W 0.445(가사 칸 0.46과 안 겹침), 세로는 커버를 왼쪽으로 옮겨 판까지 가운데. ego 확인 페이지(같은 drawFrame)로 가로·세로·커버 없음·0.45초 1/4바퀴 확인. |
| v1.11 | 2026-10-25 | Lyricbi L-1 노래방 로마자 발음: 새 `src/lib/romanize.ts`(국립국어원 로마자 표기법 기본 규칙 — 연음·받침 대표음·비음화·ㄹ 겹침·ㅎ 거센소리, AI 없음, 시험 5개 `tests/romanize.test.ts`), 디자인 「노래방 로마자 발음: 끔/가사 위/가사 아래」(`Design.roman`, 기본 끔 — 저장된 작업 모양 그대로), `drawLyrics`가 지금 줄 위·아래에 작게(박스 강조는 박스 밖). 한글 없는 줄은 표시 안 함. 플랜 `docs/PLAN_20261024_LYRICBI_L1_L5.md` |
| v1.06 | 2026-10-21 | Suno 곡 작업을 저장하면 변주 번호(`sunoVariantId`)도 남겨, 보관함에서 다시 열 때 음악·커버를 자동으로 다시 받음(`lib/sunoClient.ts`, Suno 조회 없음). 곡 목록에 보관함 저장 변주 「✓ 보관함」(누르면 그 작업 열기)·이번 접속에서 받은 변주 「✓ 받음」(재조회 없음). 플랜 `docs/PLAN_20261021_V1_06_SUNO_RESTORE.md` |
| v1.07 | 2026-10-21 | 유튜브 카드: 배경(커버) 그림이 있고 가로 영상이면 1280×720 JPG(가운데 잘라 맞춤, 2MB 이하) 미리보기·「⬇ 썸네일 내려받기」·「🖼 올릴 때 배경 그림을 썸네일로 지정」(기본 켬). 업로드 뒤 `/api/youtube/thumbnail`(`guard`·회원 공용 유튜브 연결 토큰만) → `lib/youtube/thumbnail.ts`(`thumbnails.set`, 플레이리스트 v1.23에서 복사·공용 기준 코드는 그대로). 세로(쇼츠)는 지정 안 함. 검수: 시험 11개·tsc·build·배포 Ready·DB v1.07, 크롬(관리자): 400·400·없는 영상 502 안내, 2초 시험 MP4 만든 뒤 카드에 미리보기 1280×720·32KB·체크·내려받기 표시(실제 업로드는 하지 않음 — 같은 함수는 플레이리스트에서 200 확인). 비용: Vercel 빌드 1회. 플랜 `docs/PLAN_20261021_V1_07_THUMBNAIL.md` |
| v1.08 | 2026-10-21 | 유튜브 「올릴 채널」 선택(개선 제안 C5, 플레이리스트 v1.24 `listYoutubeChannels`·`load(userId, accountId)` 그대로 복사 — 회원 본인 채널만, 연결한 순서 고정). `/api/youtube/status?account=`·업로드 주소·썸네일 API가 `accountId`를 받음. 카드: 채널 2개 이상이면 선택 칸(연결 상태가 나빠도 다른 채널로 바꿀 수 있게 항상 표시). 검수: 시험 11개·tsc·build·배포 Ready·DB v1.08, 크롬(시험 회원·유튜브 미연결): 채널 목록 비어 있고 선택 칸 없이 연결 안내만(다른 회원 채널로 대신하지 않음). 관리자 2채널 선택 확인은 관리자 로그인 뒤 확인 예정. 비용: Vercel 빌드 1회 |
| v1.09 | 2026-10-21 | (관리자 확인 완료: 채널 2개 선택 칸·전환 → 상태 배지 바뀜, 썸네일 고르기 1280×720·171KB 미리보기 — 썸네일 1장은 주인님 승인으로 관리자 본인 키 1회 생성)  유튜브 카드에 「🎨 『AI 썸네일·SEO 자동화』에서 고르기」(플레이리스트 v1.26 `thumbnailPicks.ts` 복사·`/api/youtube/thumbnail-picks`, 회원 본인 행만·서명 주소 1시간). 고르면 1280×720으로 맞춰 미리보기·지정, 「↩ 배경 그림으로 되돌리기」. 검수: tsc·시험 11개·build·배포 Ready·DB v1.09, 크롬(시험 회원) API 200·빈 목록. 그림이 있는 계정 화면 확인은 남음. 비용: Vercel 빌드 1회 |
| v1.05 | 2026-10-21 | 2차: 음악(SUNO) 자동화 곡 가져오기 + Suno 시간 가사 자동(`src/lib/suno.ts`·`sunoAlign.ts`, API 2개, 시험 11개). `music/` v1.22 곡 카드 「🎬 가사 영상 만들기 →」. 플랜 `docs/PLAN_20261021_V1_05_SUNO.md` |
| v1.04 | 2026-10-21 | 추가개선 3-a: 유튜브 바로 올리기(원스톱 v1.19~v1.21 구현을 가져옴, 공용 사본 2개 등록) |
| v1.03 | 2026-10-21 | 추가개선 2: 파형 위 줄 시작 끌기(`Waveform.tsx`·`moveStart`, 시험 8개), 프리셋 카드 실제 미리보기(`PresetThumb.tsx`), 화면 안 확인 상자 6곳(`Confirm.tsx`) |
| v1.02 | 2026-10-21 | 추가개선 1: 줄 끝 시각 따로 정하기(끝 칸·엔터 키·간주), 앞 줄과 맞닿은 끝만 ±0.1초에 따라 움직임. 「파일로 바로 저장」 — 공용 엔진 기준 코드에 `encodeMp4ToFile` 추가(기존 `encodeMp4` 동작 같음), 길이 한도 30분. 플랜 `docs/PLAN_20261021_V1_02_TO_V1_04.md` |
| v1.01 | 2026-10-21 | 첫 공개: 4단계 흐름·탭 싱크·프리셋 10·강조 7·브라우저 MP4·보관함(30일)·매뉴얼. DB 등록(카테고리 음악, NEW, 권한 부여 방식, VIP 자동 부여 체크), 썸네일. 플랜 `docs/PLAN_20261021_V1_01.md` |

## 5. 남은 작업
- 백로그: [`docs/IMPROVEMENT_BACKLOG.md`](docs/IMPROVEMENT_BACKLOG.md) · 개선 제안: [`docs/IMPROVEMENTS.md`](docs/IMPROVEMENTS.md)
- **2차 남은 것**: 노래방 로마자 발음 표기, LP판(곡 가져오기·시간 가사·곡 카드 링크는 v1.05 완료).
- **주의(시간 가사)**: `music_tracks`↔`music_track_variants` 관계가 2개(연장 원곡)라 조회 때 `music_track_variants!music_track_variants_track_id_fkey`로 지정. 저장소 `music-audio`는 비공개(music v1.20) — 음악·커버는 서버에서 서명 주소로만. 음악 v1.21의 30일 자동 삭제로 지워진 곡은 410 안내.
- 3차: 플레이리스트(여러 곡·앨범 카드·챕터), Pexels(본인 키, 공용 연동 항목), 로고·프레임, 선택 AI(제목·설명).

## 6. 다른 프로그램과의 연계 아이디어
- `music-automation`(`music/`): 곡 표 `music_tracks.task_id`·변형 `suno_audio_id`로 시간 가사를 받아 무입력 가사 영상(2차).
- `playlist-channel-studio`: 플레이리스트 영상에 이 프로그램의 「가사 층」(lyrics.ts + drawLyrics)을 사본으로 얹는 확장 가능.
- `shorts-onestop-studio`·`shots`: 같은 MP4 엔진 사본을 쓰므로 세로 쇼츠 업로드(유튜브 공용 연동)를 가져오기 쉬움.
- `vinyl-lp-studio`: LP 회전 연출을 패널 디자인에 추가.

## 7. UI/UX 개선안
- 미리보기 위에서 가사 줄을 끌어 위치 조정, 줄별 끝 시각 따로 정하기, 파형(waveform) 위에서 시간 끌어 맞추기.
- 프리셋 썸네일을 실제 그리기 함수로 작게 렌더해 카드에 보여 주기.
- 휴대폰에서는 「내보내기는 PC에서」 안내를 맨 위에 띄우기.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 2026-10-23 v1.10 — AI 음악 스튜디오 곡 가져오기(?ams=) (Claude Code 윈도우)
- `/source?ams=<생성 번호>&i=<곡 순서>`로 들어오면 한 번만 가져온다(`src/components/studio/AmsImportCard.tsx`, 음악 넣기 화면 위). 서버 `src/lib/ams.ts` + `GET /api/ams/song` — 공용 DB `ams_generations`를 회원 본인 행만 읽기, 비공개 저장소 `ai-music-studio` 1시간 서명 주소. **Lyria 시간 가사(`[0.0:3.7] 가사`)는 `src/lib/amsLyrics.ts`(공용 모듈 `ams-timed-lyrics` 기준, 시험 3개)로 줄 시간표로 바꿔 그대로 넣음**, 없으면 가사 글(구간 표시 제거), 연주곡은 빈 가사. 외부 AI 호출 없음. 기존 `?suno=` 흐름은 그대로.
- 검수: 시험 14·tsc·build, 배포 `lyric-video-studio-ewv8hq0sy` Ready·DB v1.10, 크롬 시험 계정 — Lyria 3 Clip 곡으로 들어가 음악·제목과 시간 가사 8줄 자동 입력 확인. 비용: Vercel 빌드 1회.

## 2026-11-16 v1.15 — 미배포 묶음 배포 (Claud(Music) `claude-win-20261024-music`, 주인님 「미배포 묶음 배포 진행해」 승인 빌드 5회 중 1회)
- 내보낸 것: 공통 보완 `b4403e8bd` + 공용 사본 `browser-mp4-encoder` 안정화(`4faaadaf2` 하드웨어 가속 우선·화면 꺼짐 방지, `44db8e230` 멈춤 10초 감지) + `youtube-upload-client` `containsSyntheticMedia`(`0807cf180`). 시험 36·tsc 통과, 배포 `lyric-video-studio-71roglhks` Ready·DB v1.15, ego lite 화면 v1.15·위젯 확인. **남은 확인**: 운영에서 MP4 1회 만들어 보기(인코더 변경, 회원 비용 없음).

## 2026-11-19 v1.17 — 취소 안내·공용 인코더 탭 단위 멈춤 기억 배포 (Claud(Music) `claude-win-20261024-music`, 주인님 「진행해」 승인 빌드 1회)
- 내보낸 것: `fe402b1df` MP4 내보내기 「■ 취소」 → 오류 상자 대신 일반 안내(`role=status`), 진짜 실패는 그대로 오류 상자 · `2b9a06c9c` 공용 `browser-mp4-encoder` 사본 — 가속 멈춤 뒤 기본 방식 대체가 성공하면 같은 탭의 다음 내보내기는 기본 방식부터(10초 대기 생략), 새로고침 때 초기화
- 검증: 시험 36·tsc·공용 사본 OK. 배포 `lyric-video-studio-eiliu83hu` Ready·DB v1.17, 운영 ego(시험 계정) 메뉴 v1.17. 운영 실물(11-19, ego·시험 계정·20초 WAV·가사 3줄): MP4 만들기 3.5초 뒤 「■ 취소」 → 오류 상자 없이 `role=status` 「⏹ 영상 만들기를 취소했습니다…」 / 바로 다시 만들기 → 안내 지워짐, 1920×1080 30fps 메모리 방식 100%·5초·4.0MB 완성(작성자 쪽 확인, 독립 검증 아님)

## 2026-11-16 v1.16 — 「파일로 바로 저장」 인코더 멈춤 대체 배포 (Claud(Music) `claude-win-20261024-music`, 주인님 「가사영상 v1.16 배포 진행해」 승인 빌드 1회)
- 내보낸 것: 공용 `browser-mp4-encoder` 사본 수정 `4936c5e72`(영상 담당 MOV-20261116-05) — 파일 저장 방식에서 그래픽 가속 인코더가 멈추면 이전 쓰기를 버리고 같은 파일 핸들에 새 쓰기를 열어 기본 방식으로 1번 다시 쓴다(`export.ts` `reopenStream`). 취소·멈춤 아닌 오류는 다시 시도하지 않음. 버전 커밋 `d65c40617`.
- 검증: 시험 36·tsc·로컬 build, 독립 검증 MUS-20261116-06(격리 시험 페이지 A/B/D/E/F/G·작성자 시험 7/7). 배포 `lyric-video-studio-38f1zi7y1` Ready·DB v1.16. **운영 ego(시험 계정·6초 합성음)**: 메모리 MP4 180프레임·디코드 0 / 파일 저장 open1→close1 180프레임·디코드 0 / 파일 저장+가속 멈춤 흉내 open1→abort1→open2→close2, hardware→software, 11.4초, 180프레임·디코드 0(v1.15에서 실패하던 조건) / 저장 중 취소 abort1·0바이트.
- 미검증: 실제 저장 위치 창·사용자 폴더(OPFS로 대체), 맥 실제 하드웨어, 30분 곡, 소리 인코더 멈춤.

## 2026-11-23 v1.18 — 리믹스 가사 읽기·L5·U3 배포 (Claud(Music), 주인님 승인 빌드 1회)
- 내보낸 것: `18cf482cd` 리믹스 가사(회원 원문 우선, Suno 미검증 가사 안내) · `8f1eae339` L5 재생 실패 안내·U3 휴대폰 안내 · `f8ea2e531` 사본을 `src/lib/remixLyricsColumns.ts`(기준 `music/lib/remixLyricsColumns.ts`)로 교체.
- 검증: 시험 56·tsc·로컬 build(**정정 11-23: eslint는 설정 파일이 없어 실행되지 않았음**). 배포 `lyric-video-studio-fz6mmfpdp` Ready·DB v1.18. 운영 ego(관리자): /source v1.18, 1594px 안내 숨김·390px 안내 표시·가로 넘침 없음. 비로그인 /source 307·/api/suno/tracks 401.
- 미검증: 새 칸에 가사가 든 실제 리믹스 가져오기(8단계 실측), L5 재생 차단 상황 실물.
- 주의: 로컬 build 첫 회가 Next.js 16.4.1 보안 권고로 멈추는 일이 2번 있었음(다시 돌리면 통과). 업그레이드는 하지 않음 — 별도 작업·승인 필요.

## 2026-11-23 v1.19 — 옛 리믹스의 지시문 가사 거르기 (Claud(Music), 주인님 「둘다 진행해」 빌드 1회)
- `src/lib/remixInstructionLines.ts`: 리믹스 시간 가사에서 우리 영어 지시문 줄만 뺌, 남는 줄이 없으면 안내. 커밋 `3245c7e25`, 배포 `lyric-video-studio-nlbkbq4t7`, DB v1.19.
- 검증: 시험 57·tsc·build. 운영: v1.63 새 리믹스 45줄 정상 수신. 옛 곡 거르기는 단위 시험만. ESLint는 설정이 없어 NOT_RUN.
