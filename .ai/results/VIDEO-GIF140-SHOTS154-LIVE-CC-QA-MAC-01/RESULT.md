# GIF v1.40·쇼츠 v1.54 운영 회원 화면 읽기 검수 (CC-QA-MAC-01, Claude-mactest)

- 2026-12-10 KST · MacMini ego lite 작업 공간 32(검수 뒤 닫음) · 배정 Master `msg_a859a780dc42`, 근거 Claud-video 운영 보고 `msg_47ac2aa417fd`.
- 시험 계정 `buylifemall@naver.com` 기존 로그인 세션. 읽기만 함: 게시·수집·렌더·업로드·유료 호출·키 입력 0. 비용 0.

## 판정: PASS (개선 제안 1건)

| 프로그램 | 주소 | 코드 버전 | 화면 표시 | 로그인 | 1280px | 375px 가로 넘침 |
|---|---|---|---|---|---|---|
| GIF(AI 영상렌더 스튜디오) | https://video-to-gif.buylife.xyz/dashboard | v1.40 | v1.40 | 시험 계정·로그아웃 보임 | 정상 | 없음(375) |
| 쇼츠(YOUTUBE Shots) | https://shots.buylife.xyz/candidates | v1.54 | REC v1.54 | 시험 계정·로그아웃 보임 | 정상 | 없음(375) |

- GIF 공개 첫 화면(`/`): 「공식 최신 v1.40 (Host 1.31)」 표시, 로그인 표시는 없음(공개 소개 화면이라 정상).
- 두 화면 모두 저장공간 위젯(1.4GB / 무제한) 표시. 화면 증거 `gif-desk.png`·`gif375.png`·`shots375.png`.

## 개선 제안(결함 아님)
- GIF 첫 화면 소개 그림의 「VIDEO RENDER ENGINE v1.25」가 `video-to-gif/app/page.tsx:191`에 고정 → 실제 v1.40과 달라 보임. `video-to-gif/docs/IMPROVEMENTS.md` 맨 위 「영상 담당께」에 기록.

## 미확인
- Windows 전용 「내 PC 가속」 렌더러(Host 1.31) 연결·실제 렌더, 영상 업로드·GIF 생성, 쇼츠 수집·생성 단계 — 읽기 전용 범위 밖.
