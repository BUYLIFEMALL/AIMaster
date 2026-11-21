# MOV-SVS-SIDEBAR-SPACING-LOCAL — 결과 (CC-MOVIE-01, 2026-11-21)

- 배정: CMD-20261121-035 (Master msg_e9d223672d25, 수락 msg_0c0cae92adaa), A1. 시작 기준 `b9f8113f5`.
- 변경 커밋: **`bc7480675`** (2파일, +7 −1). 미배포 — 다음 SVS 배포(v2.02)에 함께.

## 착수 전 확인
- `git status --porcelain` 두 허용 파일 미커밋 0, 점유표 shorts-viral-studio 줄은 모두 CC-MOVIE-01 이전 작업(겹치는 다른 세션 점유 없음).

## 변경
| 파일 | 차이 |
|---|---|
| `shorts-viral-studio/src/components/layout/Sidebar.tsx:75` | `nav` 클래스 `flex-1 overflow-y-auto …` → `flex-1 lg:flex-none overflow-y-auto …` (한 단어 추가) |
| `shorts-viral-studio/docs/IMPROVEMENTS.md` 맨 아래 | 「2026-11-21 미배포 대기 — 왼쪽 메뉴 계정·로그아웃 위치」 기록 6줄 |
- 두 파일 모두 `git diff`로 내가 쓴 줄만 있음을 확인 후 `commit-paths.mjs`로 경로 지정 커밋.

## 정적 근거
- Tailwind `^4`, 별도 `screens` 설정 없음 → `lg` = 1024px 기본값.
- 데스크톱 `aside`(201행)는 `hidden … flex-col … lg:flex` → `lg` 이상에서만 보임. 여기서 `nav`가 `flex-none`이 되어 내용 높이만큼만 차지하고, 계정 묶음(`shrink-0 border-t pt-3 mt-2`)이 `nav` 바로 뒤 `mt-2`(8px)에 옴 → 표준 8~16px.
- 모바일 드로어(229~236행)는 `fixed inset-0 z-40 lg:hidden` 안 `fixed inset-y-0 … flex-col` → `lg` 미만에서만 그려지므로 `lg:flex-none`이 적용되지 않음. 기존 `flex-1` + `overflow-y-auto`(드로어 높이 안 메뉴 스크롤)·계정 하단 고정 그대로.
- 메뉴 항목·계정 문구·`signOutAction` 폼·권한 코드 변경 0.
- 배포 키트 `KIT/debrand.json`의 Sidebar 찾기 문장 2개(다른 프로그램 링크·원스톱 상자)는 `nav` 줄을 포함하지 않음 → 포장 영향 없음.
- 예상(실측 아님): 운영 측정값 기준 마지막 메뉴 영역 끝 근처 바로 아래로 계정이 올라와, 1365×768 흉내에서 화면 밖이던 계정(843~887)이 첫 화면 안으로 들어올 것으로 봄.

## NOT_RUN·한계
- 자동 시험·tsc·dev·build: NOT_RUN(배정상 금지). 클래스 한 단어라 타입 영향 없음.
- 실화면(데스크톱 높은/낮은 화면, 휴대폰 ☰ 드로어): NOT_RUN — 미배포라 운영에 없음. 배포 뒤 확인 항목: 데스크톱 1585×1274·낮은 화면에서 메뉴-계정 간격 8~16px, 휴대폰 폭 드로어 메뉴 스크롤·계정 표시.
- 1024px 바로 위 폭에서 본문보다 메뉴가 길 때 데스크톱 `nav` 스크롤은 이제 페이지 스크롤로 대신함(원래도 `min-h-screen` 틀이라 `nav` 스크롤은 작동하지 않았음).

## 하지 않은 것
- version·regions·test-script·lock 변경 0, 운영 화면·DB·env 0, 빌드·배포·push 0. 비용 0.
