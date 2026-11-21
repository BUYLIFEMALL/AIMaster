# MOV-SVS-SIDEBAR-LOW-HEIGHT-READONLY — 결과 (CC-MOVIE-01, 2026-11-21)

- 배정: CMD-20261121-033 (Master msg_365a93b73120, 수락 msg_3b0de08c7d81), A1.
- 판정: **NOT_RUN — 실제 낮은 화면(1365×768)으로 창을 줄이지 못함.**

## 시도한 것
- ego lite 작업 공간 53, `https://shorts-viral-studio.buylife.xyz/` 첫 화면(시험 계정, 화면 버전 v2.01).
- 원래 창: `left 3526, top 7, width 1601, height 1392, windowState normal`, 화면 안 크기 1585×1274.
- 1회차: `Browser.setWindowBounds`로 1365×768 화면이 되도록 바깥 크기(1381×886)를 요청 → **오류 없이 끝났지만 창 크기·`innerWidth/innerHeight` 모두 그대로(1585×1274)**.
- 2회차(응답 확인용 1번): 같은 명령 앞의 `Browser.getWindowForTarget`에서 `Error: No web contents in the target`으로 중단.
- 해석(추정): AI 조작 중인 ego lite 창은 크기 변경이 잠겨 있는 것으로 보임. 지침상 막힌 동작을 우회해 반복하지 않고 멈춤.
- 화면 크기를 흉내 내는 방식(`Emulation.setDeviceMetricsOverride`)은 「실제 낮은 화면」이 아니라서 쓰지 않음.

## 이번 회차에서 다시 얻은 값(높은 화면, 참고)
- 1585×1274에서 `nav` clientHeight 1099 = scrollHeight 1099(넘침 없음), 메뉴 칸 휠 스크롤 뒤에도 scrollTop 0.
- 마지막 메뉴 bottom 678, 계정 1216~1260, 로그아웃 버튼 1232~1258 모두 화면 안, 간격 538px — MOV-SVS-SIDEBAR-READONLY(8aa57b414)와 같은 값.

## 낮은 화면 결과를 얻는 방법(Master 판단)
1. 주인님이 ego lite 창을 손으로 줄여 두면(바깥 약 1381×886), 같은 읽기 측정 스크립트로 재관찰.
2. 또는 화면 크기 흉내(`Emulation.setDeviceMetricsOverride` 1365×768)로 측정하고 「흉내 값」으로 구분해 보고 — 실제 창 결과로는 인정하지 않음.
- 참고(코드로 본 것, 화면 아님): `src/app/(dashboard)/layout.tsx:16` 틀은 `flex min-h-screen`(고정 높이 `h-screen` 아님), `Sidebar.tsx:201` `aside`에는 `sticky`·고정 높이가 없음. 따라서 `nav`의 `overflow-y-auto`는 거의 작동하지 않고, 본문이 화면보다 길면 사이드바가 페이지 길이만큼 늘어나 계정·로그아웃이 첫 화면 아래(페이지 스크롤해야 보이는 곳)로 내려갈 가능성이 있음. 1274px 화면에서 문서 높이가 화면과 같았던 것(scrollHeight 1274)은 본문이 짧았기 때문. 실제 확인 아님.

## 정리
- 창 크기: 원래 값 그대로(`1601×1392`, normal) 확인. 화면 흉내 설정 남은 것 없음.
- 캡처: 이번 회차 캡처 2장은 높은 화면 그대로라 쓸모가 없고 이메일이 보여 삭제함. 저장소에 넣은 캡처 없음.
- 작업 공간 53 닫음. 주인님 소유 공간 30은 건드리지 않음.

## 하지 않은 것
- 클릭·입력·저장·업로드·게시·로그아웃 0(메뉴 칸 위 휠 1회만). 환경변수·DB·유료 호출·빌드·배포·push 0. 소스 수정 0. 비용 0.

## 추가 회차 (2026-11-21, Master msg_5a3ac70c5280) — **SIMULATED VIEWPORT + SIMULATED CANDIDATE**
- 수정본 `bc7480675`은 미배포라 운영에 없음 → 운영 v2.01 첫 화면(시험 계정)에서 화면 크기 흉내 1365×768(`Emulation.setDeviceMetricsOverride`, 응답 `{}`) 후, 브라우저 메모리 안에서만 `aside nav` 인라인 `flex: none`(= `lg:flex-none` 계산값 `0 0 auto`)을 씌워 측정. 서버·저장·클릭·입력 0. 실제 수정본 빌드 결과가 아니며 실제 낮은 창도 아님.

| 항목 | 운영 v2.01 (flex `1 1 0%`) | 흉내 수정본 (flex `0 0 auto`) |
|---|---|---|
| nav top~bottom | 109~835 | 109~689 |
| nav clientHeight / scrollHeight | 726 / 726 | 580 / 580 (넘침 없음) |
| 마지막 메뉴 링크 「영상 제작 스튜디오 열기 ↗」 | 655~678 | 655~678 |
| 계정 묶음 | 843~887 · 화면 밖 | **697~741 · 화면 안** |
| 로그아웃 버튼 | 859~885 · 화면 밖 | **713~739 · 화면 안** |
| 마지막 링크 → 계정 | 165px | 19px (마지막 메뉴 상자 바닥 689 → 계정 697 = 8px, 상자 안쪽 여백 10px+1px 포함) |
| 문서 높이 | 901 (본문 길이) | 901 (본문 길이, 사이드바 무관) |

- 해석: 1365×768에서는 수정본으로 계정·로그아웃이 첫 화면 안. 단 CX-QA 지적(msg_3aa6b3ec0121)대로 `aside`에 높이 상한이 없고 `nav`는 줄어들지 않으므로, 화면 높이가 계정 바닥(약 741px)보다 낮으면 계정은 다시 첫 화면 밖으로 나가고 페이지 스크롤로만 보임(메뉴 칸 자체 스크롤 아님). 이 경계(약 750px 미만)는 남는 P3로 보며 이번 회차에서 실측하지 않음.
- 복구: 인라인 스타일 제거 → `clearDeviceMetricsOverride` 응답 `{}`, 화면 1594×1274로 돌아옴. 작업 공간 닫음(`finish keep:[]`), 주인님 공간 30 미접촉. 캡처 없음(계정 이메일 노출 방지).
- 하지 않은 것: 소스 수정·dev·build·배포·push·DB·env·클릭·입력·로그아웃 0. 비용 0.
