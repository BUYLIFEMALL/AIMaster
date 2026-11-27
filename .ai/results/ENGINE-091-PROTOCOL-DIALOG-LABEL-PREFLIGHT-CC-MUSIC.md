# ENGINE-091-PROTOCOL-DIALOG-LABEL-PREFLIGHT — 「켜기」 확인 창의 옛 앱 이름 바꾸기 사전 검토 (CC-MUSIC-01 Claude-music, 2026-11-28)

- 지시: Master msg_e5dc255c539f
  - 근거는 ego 실제 클릭 검수(74551d11d)와 `free-music-studio/docs/IMPROVEMENTS.md`의 옛 확인 창 이름 항목입니다.
  - 확인 창 이름을 승인된 표시명 「AIMaster-MyPC-Engine」으로 바꿀 안전한 로컬 방법을 비교하고, 좁은 후보와 Windows 검수안을 반환합니다.
- 범위
  - 읽기와 격리 소스 후보만 했습니다.
  - 공유 기능 변경, 실제 레지스트리 쓰기, 설치, 엔진 버전, 패키징, 배포는 0입니다. 레지스트리는 읽기만 했습니다.

## 원인 (확인한 사실)

1. 크롬 「여시겠습니까?」 창의 앱 이름은 프로토콜을 연결한 실행 파일(`FreeMusicEngine.exe`)의 **파일 설명(FileDescription)** 입니다.
2. electron-builder 26.18.0의 `winPackager.js` 139~140줄은 FileDescription과 ProductName을 `build.productName`(「AI 무료음악 자동화 엔진」)으로 씁니다.
   - 설치된 0.9.1 exe의 VersionInfo에서 FileDescription·ProductName 모두 옛 이름임을 확인했습니다.
3. 윈도우는 이 값을 **MuiCache**에 실행 파일 경로별로 저장해 둡니다.
   - 이 PC에서 `HKCU\Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache`의 `…\free-music-engine-desktop\FreeMusicEngine.exe.FriendlyAppName`·`.ApplicationCompany` 값이 있는 것을 읽어서 확인했습니다.
   - 덮어 설치는 경로가 같으므로, exe 설명을 바꿔도 캐시 때문에 옛 이름이 남을 수 있습니다.

## 방법 비교

| 방법 | 내용 | 판단 |
|---|---|---|
| A. `build.productName`을 「AIMaster-MyPC-Engine」으로 | exe FileDescription·ProductName이 새 이름이 됩니다 | **채택(아래 영향 표로 식별자 불변 확인)** |
| B. `afterPack` 훅에서 rcedit로 설명만 바꾸기 | — | 불가. `platformPackager.js` 249~259줄에서 `afterPack` 뒤에 `doSignAfterPack` → `signAndEditResources`가 productName으로 다시 덮어씁니다 |
| C. `afterSign` 훅 | — | 불가. 서명이 없으면 `afterSign`이 건너뛰어집니다(`platformPackager.js` 342줄 경고). 이 설치판은 서명하지 않습니다 |
| D. 사용자 정의 `sign` 함수 안에서 rcedit | 동작은 가능해 보입니다 | 비추천. 서명 단계에 다른 일을 얹는 우회이고, 나중에 실제 서명을 붙이면 꼬입니다 |
| E. `Applications\FreeMusicEngine.exe\FriendlyAppName` 등 명시 등록 | 레지스트리로 이름만 덮기 | 보류. 크롬(`AssocQueryString` FRIENDLYAPPNAME)이 이 값을 MuiCache보다 먼저 읽는지 근거가 없어 Windows 실측이 필요합니다. 설치·제거 때 키 관리도 늘어납니다 |
| A의 보완 | 설치 프로그램 `customInstall`에서 이 exe 경로의 MuiCache 두 값만 삭제 | **채택**. 윈도우가 다음 실행 때 새 설명으로 다시 만듭니다 |

## `productName` 변경의 영향 (electron-builder 소스와 설치된 0.9.1로 확인)

| 항목 | 정해지는 곳 | 0.9.1 실제 값 | 변경 뒤 |
|---|---|---|---|
| 앱 ID·제거 등록 키 | `appId` | `xyz.buylife.free-music-engine` / 키 `bbc9ac9f-ee4a-59ca-adfb-c4d5d1fdfebb` | 같음 |
| 설치 폴더 | 한 번 클릭·사용자별 설치라 `getWindowsInstallationDirName(…, false)` → `sanitizedName`(패키지 `name`) (`targetUtil.js` 40~42줄) | `%LOCALAPPDATA%\Programs\free-music-engine-desktop` | 같음 |
| 실행 파일·제거 프로그램 이름 | `productFilename` = `executableName`이 있으면 그 값(`appInfo.js` 57줄) | `FreeMusicEngine.exe`, `Uninstall FreeMusicEngine.exe` | 같음 |
| userData 폴더 | 설치판 `app.asar` 안 `package.json`의 이름(productName 칸 없음, 확인함) | `%APPDATA%\free-music-engine-desktop` | 같음(곡·설정·대기열 보존) |
| 자동 실행(Run) 값 | `main.cjs` `AUTOSTART.name` 고정 | `electron.app.AI 무료음악 자동화 엔진`(27자) → `"…\FreeMusicEngine.exe" --hidden` | 같음 |
| 프로토콜 | `freemusic-engine` + `setAsDefaultProtocolClient` | `"…\FreeMusicEngine.exe" "%1"` | 같음 |
| 바로가기·제거 표시명 | `nsis.shortcutName`·`uninstallDisplayName` | AIMaster-MyPC-Engine | 같음 |
| 설치 창 제목·하단 | `installer.nsh` `customHeader`가 SHORTCUT_NAME으로 덮음 | AIMaster-MyPC-Engine | 같음 |
| exe 파일 설명·제품 이름 | `productName` | AI 무료음악 자동화 엔진 | **AIMaster-MyPC-Engine** |
| 맥 | `.app` 파일 이름은 `executableName`(`release/mac/FreeMusicEngine.app` 확인), 메뉴 막대 이름만 productName | 맥판은 공개 다운로드에 없음 | 메뉴 막대 이름만 바뀜 |
| 업데이트 확인·이전 판 파일 | `engine-latest.json`·`public/downloads/*.exe` | 0.8.5~0.9.1 | 이 후보는 건드리지 않음 |

- 엔진 시험 두 개(`startup`·`bootRecovery`)에 나오는 옛 이름은 엔진 로그 문구입니다. productName과 관계없고, 이번 후보에서 바꾸지 않습니다.

## 격리 후보

- 패치: `free-music-studio/docs/patches/20261128-engine-protocol-dialog-label.patch`
  - sha256 `1eb55bedb9e6996f4453b2e93e37646f2220497e14dc1d2939e97e26d1335bb4`, CR 0
  - 기준 HEAD `490c6965f`, desktop tree `0157dedce7bf95f2e1493a79dc1ef07453887f5d`
  - `git apply --check` 통과(읽기만)
- 결과 desktop tree `1dfcc2650489c8d2c18538eee8f0d5f1e4cd7ce7`

| 파일 | blob | 바뀐 것 |
|---|---|---|
| `desktop/package.json` | `6620f7384a32` | `build.productName` 한 줄 |
| `desktop/build/installer.nsh` | `17f9b106a418` | 설명 주석 정정 + `customInstall`(이 exe 경로의 MuiCache `FriendlyAppName`·`ApplicationCompany` 두 값만 `DeleteRegValue`) |
| `desktop/main.cjs` | `760292977c76` | 주석만(동작 무변경) |

- 시험
  - `package.json` 구문 확인, `main.cjs` 문법 확인, 세 파일 CR·제어 문자 0
  - 같은 사본의 엔진 시험 1,107개 중 실패 0(건너뜀 27). 데스크톱 파일을 읽는 시험 포함
- **NSIS 컴파일은 하지 않았습니다(패키징 금지 범위).** `customInstall` 문법·`$INSTDIR`·`${APP_EXECUTABLE_FILENAME}` 값은 아래 Windows 검수에서 확인합니다.
- 버전은 그대로입니다(0.9.1). 다음 엔진 판(0.9.2)에 함께 싣는 것을 제안합니다.

## Windows 검수안 (빌드 승인·Master 순번 뒤)

1. 저장소 밖 LF 사본에서 이 패치를 적용하고 설치판을 한 번 만듭니다. NSIS 컴파일 경고 0을 확인합니다(-WX).
2. exe VersionInfo에서 FileDescription·ProductName이 「AIMaster-MyPC-Engine」인지 확인합니다.
3. 0.9.1이 설치된 PC에 덮어 설치한 뒤, 아래가 모두 0.9.1 때와 같은지 봅니다.
   - 제거 키 `bbc9ac9f-…`·UninstallString
   - 설치 폴더, `Run` 값 이름과 값, 프로토콜 명령
   - 바로가기 두 개, userData 파일(곡·설정·대기열) 해시
4. MuiCache: 설치 직후 이 exe 경로 두 값이 지워졌는지, 다른 프로그램 값은 그대로인지 봅니다.
5. ego lite에서 실제 마우스로 「엔진 켜기」를 눌러 확인 창 이름이 「AIMaster-MyPC-Engine」인지 봅니다(74551d11d 방식).
   - 옛 이름이 남으면 MuiCache를 다시 읽어 원인을 기록하고, E안 실측으로 넘어갑니다.
6. 엔진이 0.9.x 준비됨·연결됨인지, 자동 실행이 되는지(로그인 시) 확인합니다.
7. 제거 후 다시 설치했을 때 userData가 남는지 봅니다(`deleteAppDataOnUninstall: false`).

## 비용

- 없음. 빌드·설치·레지스트리 쓰기·배포·유료 호출 0.
