# ENGINE-092-WINDOWS-INSTALLER-INPUT-REVIEW — 공용 엔진 0.9.2 설치판 포장 입력 (CC-MUSIC-01 Claude-music, 2026-11-28)

- 지시: Master msg_8c5dfeb9ecf4(검수 CX-MASTER-01)
  - Claude-ebiz 사슬(375efda5 → 495269a3 → 8454fcc4 → 402c5bb1)과 제 대기열·확인 창 패치를 읽기로 대조합니다.
  - 공개 0.9.1 롤백, 필요한 EXE/SHA, 무료음악·무료이미지 양쪽 검수, Animagine 실기 미실행을 분리해 정리합니다.
  - 하나의 포장 입력과 승인 비용을 제시합니다.
- 범위
  - 저장소 밖 격리 사본에서만 적용·시험했습니다.
  - 새 엔진 적용(공유 폴더), 다운로드, 설치판 빌드, 운영 변경은 0입니다.

## 하나의 포장 입력

- 기준: HEAD `cb9999fe3`
  - 엔진 tree `375efda5f7f8b5bdf1172f59e3ed8af550897965`: 공유 반영 78dfe39bb, Mac 97/97, Admin SDXL 실기 PASS
  - desktop tree `0157dedce7bf95f2e1493a79dc1ef07453887f5d`
- 아래 순서로 `git apply -p1`(저장소 밖, `core.autocrlf=false`)합니다. 단계마다 트리를 확인했습니다.

| 순서 | 패치 | sha256 | 담당 | 결과 엔진 tree | 결과 desktop tree | 독립 검수 |
|---|---|---|---|---|---|---|
| 1 | `free-music-studio/docs/patches/20261128-engine-sdxl-realvis-animagine-data.patch` | `4a988a5a…7f69` | 그림(이관 전 작성) | `495269a3c79a…` | 그대로 | Mac 70/70 |
| 2 | `free-music-studio/docs/patches/20261128-engine-family-meta-license-description.patch` | `b623bef2…1a85` | 그림(이관 전 작성) | `8454fcc4ae16…` | 그대로 | Mac 4/4 |
| 3 | `free-image-studio/docs/patches/20261128-engine-image-installed-only-isolated.patch` | `44964f47…d162` | Claude-ebiz | `402c5bb1919e314445e30fe93ee4f82b7f4ee73d` | 그대로 | (ebiz 결과 문서, 음악 겹침 확인 1130/0) |
| 4 | `free-music-studio/docs/patches/20261128-engine-music-queue-mixed-regression.patch` | `87f90a5f…948f` | 음악(시험 파일만) | `4c0e675031c04d040ec6bfb6b0e418dfc98dd7b9` | 그대로 | 미배정 |
| 5 | `free-music-studio/docs/patches/20261128-engine-protocol-dialog-label.patch` | `1eb55bed…5bb4` | 음악(desktop 3파일) | 그대로 | `1dfcc2650489c8d2c18538eee8f0d5f1e4cd7ce7` | Master 읽기 확인(msg_6f581d29134f) |
| 6 | 버전 커밋(포장 때) | — | 음악 | `main.mjs` `VERSION` 0.9.1→0.9.2 한 줄 | `package.json` `version` 0.9.2 한 줄 | — |

- 1~5 묶음 결과: 엔진 시험 **1,130개 중 실패 0**(건너뜀 27). 되돌리기 시험은 `FMS_OLD_ENGINE_GIT`로 실제 0.9.1(`372040318`) 코드로 돌렸습니다.
- 4번은 시험 파일만이라 설치판 안 `engine/src`에는 영향이 없습니다(설치판에 들어가는 것은 `engine/src`·`package.json`·`NOTICE`). 넣는 이유는 공유 저장소에 회귀 시험을 남기기 위해서입니다.
- 6번 버전 값은 1~5를 공유 엔진에 반영하는 커밋 다음에 올립니다(0.9.0·0.9.1과 같은 방식). 그 뒤 저장소 밖 LF 사본에서 설치판을 만듭니다.

## 만들 것 (빌드 승인 뒤 기록할 값)

- 설치판: `AI-Free-Music-Engine-Setup-0.9.2.exe` + `.blockmap`
  - 저장소 밖 `git -c core.autocrlf=false archive`(1~6 반영 커밋) → `make-icon` → `electron-builder --win nsis --x64` 1회
- 기록할 값
  - exe 크기·sha256, `SHA256SUMS`, `win-unpacked` 파일 해시 목록
  - exe VersionInfo: FileDescription·ProductName = `AIMaster-MyPC-Engine`(5번 확인)
- 공개 파일
  - `public/downloads/AI-Free-Music-Engine-Setup-0.9.2.exe` 추가(0.8.5~0.9.1은 그대로 남김)
  - `engine-latest.json` 0.9.2(크기·sha·날짜)
  - 무료음악 `version.ts` v1.77, DB `programs.version`

## 공개 0.9.1 롤백

- 지금 공개: `engine-latest.json` 0.9.1, sha `966e5be8851f41216df827418dde00eaf22a94868485553f3a679e10aa19d770`, 106.9MB
  - 무료음악 v1.76 배포 `dpl_74e6E6n6bX4EqcvafrbtEty1yrGk`(`free-music-studio-7aiyeil76`)
- 되돌리는 방법: Vercel에서 v1.76 배포를 다시 올립니다(빌드 0). 그러면 `engine-latest.json`이 0.9.1로 돌아갑니다. 0.9.1 exe는 `public/downloads`에 그대로 있습니다.
- 회원 PC 엔진은 자동으로 내려가지 않습니다. 0.9.1 exe를 다시 받아 덮어 설치하면 됩니다.
  - 덮어 설치에서 바뀌지 않는 것(5번 검토로 확인): 설치 폴더, userData, 제거 키 `bbc9ac9f-…`, Run 값, 프로토콜
- 0.9.2가 저장한 새 계열 그림 작업을 0.9.1이 읽어도 대기열은 닫히지 않습니다. 그 작업만 실패합니다(Mac 97/97·70/70, 제 1,107/0과 1,113/0의 되돌리기 시험).

## 양쪽 검수 (분리)

| 구분 | 무엇 | 담당 | 상태 |
|---|---|---|---|
| 엔진 묶음 독립 검수 | 1~5 적용 결과 tree `4c0e6750…`·`1dfcc265…` 재현, 엔진 시험 전체, 4번 혼합 대기열 시험 | Codex-mactest(맥) | **필요(미배정)** |
| 무료음악(윈도우) | 0.9.1 위 덮어 설치 → 식별자·userData 해시 불변, MuiCache 두 값, ego lite 실제 클릭 확인 창 이름, 음악 짧은 곡 1곡·대기열 정상 | Codex-Test(GT1) 또는 Admin | 필요. 설치판이 나온 뒤 |
| 무료이미지(웹) | 웹 v3/v5 격리 패치(비교·installedOnly·계열 표시)와 0.9.2 엔진 연결 | Claude-ebiz | 그림 담당 일정 |
| SDXL-Lightning 실기 | Admin 1024² 9.9초·VRAM 5.6GiB | Admin | **완료(PASS)** |
| RealVisXL 실기 | 묶음 `38c8c7dfc`, Admin 배정됨 | Admin | **대기(미실행)** |
| **Animagine 실기** | — | — | **미실행·미배정** |

### Animagine 처리 (결정 필요)

- 1번 패치에는 Animagine 데이터가 들어 있어, 0.9.2를 내면 `?families=all`에 Animagine이 보입니다. 실제 그리기는 아직 한 번도 확인하지 않았습니다.
- 안 A(추천): RealVisXL·Animagine Admin 실기를 0.9.2 포장 전에 끝냅니다. 무료이고, 각 약 7.3GB 다운로드입니다.
- 안 B: 실기 없이 냅니다. 실패하더라도 그 작업만 실패하고 다른 작업과 대기열은 그대로입니다(시험으로 보장). 다만 회원이 처음 고를 때 실패할 수 있습니다.
- 안 C: Animagine을 빼고 냅니다. 1번 패치에서 Animagine 줄을 빼야 하므로 tree가 495269a3과 달라지고, 2·3번과 재검수가 다시 필요합니다. 비용이 큽니다.

## 승인 비용 (사전 보고)

| 항목 | 횟수 | 계정 | 비용 |
|---|---|---|---|
| 로컬 설치판 빌드(electron-builder) | 1 | 메인 PC | 무료 |
| 무료음악 Vercel 배포(exe·engine-latest·v1.77) | 1 | 팀 buylife | 빌드 1회 |
| 무료이미지 Vercel 배포(웹 패치) | 1 | 팀 buylife(Claude-ebiz 담당) | 빌드 1회 |
| Admin 실기 다운로드(RealVisXL·Animagine, 실행 파일은 이미 있음) | 각 1 | Admin PC | 무료(대역폭만) |
| 유료 AI 호출 | 0 | — | 없음 |

- 합계: Vercel 빌드 2회(음악 1, 이미지 1). 나머지는 무료입니다.

## 이번 작업

- 저장소 밖 사본에서 적용·시험만 했습니다. 공유 엔진·설치판·배포·다운로드·비용은 0입니다.

## 정정 (Master msg_ad0092ada438, 같은 날)

- **RealVisXL 실기 PASS**: Admin msg_ec2fff5b3dca, 1024² 1장 27.9초. Animagine은 계속 미검수입니다.
- **설치판 공개에 무료이미지 빌드는 필요 없습니다.**
  - 무료이미지(v1.15 공개 중)는 엔진 최신 정보를 무료음악 사이트의 `https://free-music-studio.buylife.xyz/downloads/engine-latest.json`에서 실행할 때마다 읽습니다(`free-image-studio/src/lib/studio/engineDownload.ts` 5~6줄, 자체 `/api/engine-latest`).
  - 무료음악 배포 한 번으로 `engine-latest.json`이 0.9.2가 되면, 무료이미지의 「새 엔진」 안내와 받기 주소도 빌드 없이 0.9.2로 바뀝니다.
  - 무료이미지 웹 빌드는 새 계열 화면·비교 installedOnly 같은 **웹 기능 배포**를 위한 것입니다. 설치판 공개와 분리하고, 그림 담당(Claude-ebiz) 일정과 승인으로 따로 진행합니다.
- **설치판 공개 승인 요청 비용: Vercel 빌드 1회(무료음악)**. 로컬 설치판 빌드 1회와 다운로드는 무료이고, 유료 호출은 0입니다.

## 반영·빌드 결과 (주인님 「진행해」, 2026-11-28)

- 공유 반영(점유 e0c8a43f7 → 해제 341c05aec)
  - `f642f448f`: 5패치 결과 12경로 그대로. engine `4c0e6750…`·desktop `1dfcc265…`로 검수 트리와 같습니다.
  - `e6fe2c3f2`: `tests/musicQueueMixed.test.mjs` 한 줄. 시험 안 새 그림 대기열에 `retryDelays: [20, 20, 20]`을 넣었습니다.
    - 원인: 윈도우에서 시험이 `queue-scoped.json`을 읽는 순간 저장(이름 바꾸기)이 `EPERM`으로 막히면, 기본 재시도 5초가 확인 대기 5초를 넘겼습니다. 전체 시험 약 3번에 1번 실패했고, 오류 기록을 넣어 실패 회차에만 `EPERM`이 나온 것을 확인했습니다.
    - 시험 파일만 바뀌었고 제품 코드는 그대로입니다. 보완 뒤 전체 시험 5번 모두 실패 0입니다.
  - `31ad47e25`: 버전 0.9.2 두 줄(`main.mjs` VERSION, `desktop/package.json` version). engine `8ff2b62b…`·desktop `f0b1ef51…`.
  - 엔진 시험 1,130개 중 실패 0(건너뜀 26).
- 설치판(로컬 1회, 무료)
  - `31ad47e25`을 `git -c core.autocrlf=false archive`로 꺼낸 저장소 밖 사본, `-c.electronDist`, 아이콘은 커밋본(`make-icon` 생략).
  - `AI-Free-Music-Engine-Setup-0.9.2.exe` **112,168,235바이트, sha256 `5e03c7fdce063b706684a6e2d4a66256a5f6ea5abf824a64f4c0f60fb8bfd90b`**, blockmap `7c519237…0403`.
  - 보관: `free-music-studio/desktop/release/0.9.2-31ad47e25/`(SHA256SUMS, win-unpacked 88개 파일 해시 목록, git 제외 폴더).
  - 확인한 것
    - `FreeMusicEngine.exe` FileDescription·ProductName = `AIMaster-MyPC-Engine`, FileVersion 0.9.2.
    - 설치판 안 `resources/engine/src` 63개 파일·`engine/package.json`·`engine/NOTICE`가 커밋본과 같습니다(줄바꿈 제외). VERSION 0.9.2.
    - `app.asar` package.json name `free-music-engine-desktop`(곡·설정 폴더 그대로), version 0.9.2, `DISPLAY_NAME` `AIMaster-MyPC-Engine`.
    - 빌드 경고 0(서명 생략 안내만).
  - 아직 안 한 것: 덮어 설치, MuiCache 두 값 삭제 확인, ego lite 실제 클릭 확인 창 이름, 음악 1곡. 윈도우 검수 배정을 기다립니다.
- 공개(`public/downloads`·`engine-latest.json`·v1.77·Vercel 빌드)는 0입니다. 윈도우 검수 통과와 주인님 승인 뒤 합니다.
