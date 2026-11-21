# MOV-SVS-SIDEBAR-READONLY — 결과 (CC-MOVIE-01, 2026-11-21)

- 배정: CMD-20261121-032 (Master msg_8c9df258cb2d, 수락 msg_1ceb446e4293), A1, 검수 책임 CX-MASTER-01.
- 판정: **PASS(관찰 완료) — 계정·로그아웃은 화면 안에 보임. 다만 마지막 메뉴 바로 아래가 아니라 창 맨 아래에 붙음(표준 위반 재현, P3).**

## 관찰 조건
- 브라우저: ego lite(Claude Code 메인), 작업 공간 52 하나, 끝난 뒤 닫음(`finish({ keep: [] })`).
- 주소: `https://shorts-viral-studio.buylife.xyz/` (첫 화면, 로그인 유지 상태로 바로 열림)
- 계정: 시험 계정 `buy***@naver.com`(왼쪽 아래 표시로 확인, 캡처에서는 가림)
- 화면에 보이는 버전: `v2.01`(왼쪽 위 배지)
- viewport: 1585 × 1274 CSS px, devicePixelRatio 1 (데스크톱 `aside` display=flex)

## 측정(페이지 안 `getBoundingClientRect`, 읽기만)
| 항목 | 값 |
|---|---|
| `aside` | top 0 · bottom 1274 |
| `nav` 클래스 | `flex-1 overflow-y-auto space-y-1 pr-1` |
| `nav` 영역 | top 109 · bottom 1208 (높이 1099, 늘어남) |
| 마지막 메뉴 링크 | 「영상 제작 스튜디오 열기 ↗」 top 655 · bottom 678 |
| 계정 묶음 | top 1216 · bottom 1260 |
| 계정이 화면 안에 있음 | 예 |
| 마지막 메뉴 → 계정 간격 | **538px** (표준 8~16px) |

- 결론: `src/components/layout/Sidebar.tsx:75`의 `flex-1` 때문에 `nav`가 남는 높이를 모두 차지하고, 계정이 창 아래 끝으로 밀림. 높은 화면에서는 계정이 보이기는 하지만 메뉴와 떨어져 있음. 낮은 화면에서 잘리는지는 이번 범위에서 보지 않음.

## 캡처(민감정보 가림)
- 전체: `C:\Users\Administrator\AppData\Local\Temp\claude\79d92c8f8cffe9a2\c8458bcb-60cb-41ba-a2f9-3de295da338e\scratchpad\svs-sidebar\svs-desktop-masked.png`
- 사이드바 아래쪽 잘라낸 것: `C:\Users\Administrator\AppData\Local\Temp\claude\79d92c8f8cffe9a2\c8458bcb-60cb-41ba-a2f9-3de295da338e\scratchpad\svs-sidebar\svs-sidebar-crop-masked.png`
- 이메일 칸은 회색 상자로 가림. 가리지 않은 원본은 삭제함. 캡처는 저장소에 넣지 않음(배정 범위가 결과 파일 1개).

## 하지 않은 것
- 클릭·입력·저장·업로드·게시·로그아웃 0. 페이지 이동은 첫 화면 열기 1회뿐.
- 환경변수·DB 접근·유료 호출·빌드·배포·push 0. `Sidebar.tsx`·`vercel.json`·`package.json` 수정 0. 비용 0.
