**SIMULATED VIEWPORT(화면 크기 흉내) — 실제 낮은 창·기기 결과 아님**

# MOV-SVS-SIDEBAR-EMULATED-HEIGHT — 결과 (CC-MOVIE-01, 2026-11-21)

- 배정: CMD-20261121-034 (Master msg_abb237c9e4e3, 수락 msg_e779f3509fb9), A1. CMD-033(실제 창 크기)은 NOT_RUN(528d3ec01).
- 결론(SIMULATED VIEWPORT): **1365×768 흉내에서 계정·로그아웃은 첫 화면 밖(아래 75~119px 넘침), 페이지를 스크롤해야 보임. 메뉴 칸 자체는 넘치지 않음.** 실제 낮은 창 PASS/FAIL이 아님.

## 조건
- ego lite 작업 공간 54, `https://shorts-viral-studio.buylife.xyz/` 첫 화면(시험 계정, 화면 버전 배지 v2.01).
- `Emulation.setDeviceMetricsOverride { width 1365, height 768, deviceScaleFactor 1, mobile false }` → 응답 `{}`(거절 없음), 적용 확인 `innerWidth 1365 · innerHeight 768 · dpr 1`.
- 측정 뒤 `Emulation.clearDeviceMetricsOverride` → 응답 `{}`, 화면 1594×1274로 돌아옴(실제 창 그대로).

## 측정(SIMULATED VIEWPORT 1365×768)
| 항목 | 값 |
|---|---|
| `aside` | display flex · top 0 · bottom 901 |
| `nav` | top 109 · bottom 835 · clientHeight 726 · scrollHeight 726 · 넘침 없음 |
| 마지막 메뉴 「영상 제작 스튜디오 열기 ↗」 | 655~678 · 화면 안 |
| 계정 묶음 | 843~887 · **화면 밖** |
| 로그아웃 버튼 | 859~885 · **화면 밖** |
| 마지막 메뉴 → 계정 간격 | 165px (표준 8~16px) |
| 문서 높이 / 화면 높이 | 901 / 768 → 페이지 스크롤 133px 필요 |

- 해석: `(dashboard)/layout.tsx:16` 틀이 `min-h-screen`이고 `aside`에 고정 높이·`sticky`가 없어, 사이드바가 본문 길이(901)만큼 늘어나고 `nav`(`flex-1`)가 그 사이를 채움. 그래서 `nav`의 `overflow-y-auto`는 작동하지 않고 계정이 첫 화면 아래로 밀림. 높은 화면(1585×1274, 8aa57b414)에서는 계정이 보였지만 538px 떨어져 있었음.

## 캡처
- `C:\Users\Administrator\AppData\Local\Temp\claude\79d92c8f8cffe9a2\c8458bcb-60cb-41ba-a2f9-3de295da338e\scratchpad\svs-sidebar\emu-1365x768-noemail.png` — 계정 칸이 화면 밖이라 이메일이 찍히지 않음(가릴 정보 없음). 저장소 미포함.

## 하지 않은 것
- 클릭·입력·저장·업로드·게시·로그아웃 0, 페이지 스크롤도 하지 않음. 실제 창 크기 변경 0. 환경변수·DB·유료 호출·빌드·배포·push·소스 수정 0. 비용 0. 작업 공간 54 닫음, 주인님 공간 30 미접촉.
