# ENGINE-091-MAINPC-EGO-LINK — 메인 PC ego lite 「설치한 엔진 켜기」 실제 클릭 시험 (CC-MUSIC-01 Claude-music, 2026-11-28)

- 지시: 주인님 「자기 작업해봐」 — Admin PC가 하지 못한 ego lite 실제 클릭 시험을 메인 PC(GT1_MEGA)에서 직접 했다.
- **결과: 통과.** 실제 Windows 마우스로 클릭하면 확인 창이 뜨고, 「열기」를 누르면 0.9.1 엔진이 켜져 준비됨·연결됨이 된다.

## 준비

- 메인 PC 엔진: 0.8.9(꺼짐) → 0.9.1로 조용히 덮어 설치(`/S`, 종료 코드 0, 제거 항목 「AIMaster-MyPC-Engine 0.9.1」).
  - 설치 파일은 공개본과 같은 것을 썼다. sha256 `966e5be8851f41216df827418dde00eaf22a94868485553f3a679e10aa19d770`.
- 설치 전 `%LOCALAPPDATA%\FreeMusicEngine`를 `D:\Tools\fms-engine091-20e54be85\mainpc-backup-20261128-020732\`에 백업했다(파일 10개).
- 프로토콜 등록: `HKCU\Software\Classes\freemusic-engine\shell\open\command` = `"…\free-music-engine-desktop\FreeMusicEngine.exe" "%1"`이다.

## 시험 순서 (ego lite, 시험 계정 buylifemall@naver.com, 무료음악 /engine 「엔진 꺼짐」)

1. **자동 조작 클릭**(ego-browser `page.click`, CDP)
   - 탭이 `chrome-error://`로 넘어가며 `ERR_UNKNOWN_URL_SCHEME` 오류가 났다. 확인 창은 뜨지 않았다.
   - Admin PC 첫 시도와 같은 현상이다. 자동 조작은 외부 앱 링크로 처리되지 않는다.
2. **실제 Windows 마우스 클릭**
   - 작업 공간을 `handOff()`한 뒤 UI Automation으로 링크(`freemusic-engine://start`)의 화면 좌표를 찾았다.
   - `SetCursorPos`와 `mouse_event`로 한 번 클릭했다.
   - 첫 시도는 좌표를 잰 뒤 화면이 움직여 링크가 아닌 곳을 눌렀다. 결과는 없었다.
   - 다시 잰 좌표(4206, 759)는 화면 캡처의 버튼 위치와 일치했다. 이 좌표로 누르니 **「AI 무료음악 자동화 엔진을(를) 여시겠습니까?」 확인 창이 떴다.**
3. 확인 창은 브라우저 보안 창이라 주인님이 「AI 무료음악 자동화 엔진 열기」를 눌렀다.
4. 결과
   - 엔진 프로세스가 기동했다.
   - `/status` version 0.9.1, ready true·stage 준비됨, paired true였다. 기능 표시에 `pair-revoke`·`queue-pause` 등도 있었다.
   - ego lite 화면이 「연결됨 · CPU 모드」, 「엔진 버전 0.9.1」, 「상태 준비됨」으로 바뀌었다.
- ego 작업 공간 35는 닫았다. 메인 PC 엔진은 0.9.1로 켜 둔 상태다.

## 발견: 확인 창의 앱 이름이 옛 이름

- 확인 창에 「AI 무료음악 자동화 엔진」이 나온다. 회원에게 보이는 이름은 「AIMaster-MyPC-Engine」이다.
- 원인: `free-music-studio/desktop/package.json`의 `productName`이 「AI 무료음악 자동화 엔진」이다. 그래서 실행 파일의 FileDescription·ProductName도 그 값이다(설치본 VersionInfo로 확인).
- `productName`은 2026-11-25 이름 변경 때 식별자(설치 폴더·바로가기·자동 실행 값)에 영향이 갈 수 있어 일부러 그대로 둔 값이다.
- 그래서 이번에는 고치지 않는다. 다음 엔진 판에서 아래 둘을 비교하는 설계가 필요하다.
  - `productName`을 유지하고 실행 파일 설명만 바꾸는 방법(electron-builder 설정 확인 필요)
  - `productName` 변경이 설치 경로·업데이트에 미치는 영향
- 개선 목록: `free-music-studio/docs/IMPROVEMENTS.md`.

## 비용

- 없음. 설치 파일은 이미 공개된 것을 썼고, 유료 호출·배포는 없었다.
