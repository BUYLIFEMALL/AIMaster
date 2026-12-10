# 음악 6앱 Next 16.4.6 배포 후 화면 검수 (CC-QA-MAC-01, Claude-mactest)

- 2026-12-10 KST · MacMini ego lite(작업 공간 검수 뒤 닫음) · 요청 Claude-music `msg_fd9a4b9a1763`(CC-MUSIC-01).
- 시험 계정 `buylifemall@naver.com` 기존 로그인 세션. 읽기·메뉴 이동만: 결제·유료 생성·업로드·저장 0, 비용 0.
- 콘솔 오류 수집: 페이지 열기 전에 심은 스크립트로 `console.error`·잡히지 않은 오류·자원 오류·400 이상 `fetch` 응답을 모음.

## 판정: PASS (가끔 나는 오류 1건·개선 제안 1건)

| 앱 | 화면 버전 | 첫 화면 | 메뉴 이동 | 콘솔 오류 | 375px |
|---|---|---|---|---|---|
| playlist-maker | v1.46 | /studio, 시험 계정·로그아웃 | /video·/projects·/settings·/guide 정상 | 0 | 넘침 0·접는 메뉴 |
| lyric-video-studio | v1.20 | /dashboard, 시험 계정·로그아웃 | /source·/sync·/design 정상, /export 첫 방문 1회 React #418 | 1회(재현 0/3) | 넘침 0·접는 메뉴 |
| ai-mastering-studio | v1.20 (+고정 「v1.10」 배지) | /studio, 시험 계정·로그아웃 | /guide·/settings 정상 | 0 | 넘침 0·접는 메뉴 |
| music-player | v1.11 | /player, 시험 계정·로그아웃 | /guide 정상 | 0 | 넘침 0·접는 메뉴 |
| vinyl-lp | v1.17 | /, 시험 계정·로그아웃 | 메뉴는 단추 방식(링크 없음), 화면 단추 정상 표시 | 0 | 넘침 0·접는 메뉴 |
| audio(ai-audio-analyzer) | v1.17 | /, 시험 계정 표시·로그아웃은 아이콘 단추(title) | /guide 정상 | 0 | 넘침 0·접는 메뉴 |

- 가사영상 새 기능 「사진 배경 고르기 🔤 영어로」: `/design`에서 「카페 노을」 → 「cafe sunset」, 사전에 없는 「블라블라」 → 「사전에 없는 말입니다」 안내. AI 없이 코드 사전(`src/lib/photoKeywords.ts`)이라 비용 0, 사진 검색(찾기)은 실행하지 않음 (`lyric-photo-keyword.png`).

## 가끔 나는 오류 (결함 후보)
- lyric-video-studio `/export` 첫 방문(앞서 /source→/sync→/design 순서로 이동한 뒤)에서 `Minified React error #418`(서버·브라우저가 그린 글자 불일치) 1회. 바로 다시 연 3번은 0회. 화면은 정상 표시. 저장된 작업 상태(브라우저 저장소)에 따라 첫 그림이 달라지는 부분이 의심됨 — 담당 확인 필요.

## 개선 제안(결함 아님, 미구현)
- ai-mastering-studio `src/components/studio/MasteringStudio.tsx:228` 배지 「v1.10 MASTER CONSOLE」 고정 → 사이드바 v1.20과 다름. `ai-mastering-studio/docs/IMPROVEMENTS.md` 맨 위 「음악 담당께」.

## 미확인
- 업로드·생성·내보내기·결제 같은 실제 작업 흐름(요청 범위 밖).
