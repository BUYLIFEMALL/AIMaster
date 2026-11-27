# ENGINE-089 보호 설치 두 안의 영향 비교 (읽기 전용)

- 작성: 2026-11-27 Claude-music `CC-MUSIC-01` · 지시 Codex-master `msg_ee4c5994957c`
- 대상 안: **A** 관리자 설치(Program Files) + 도구(ffmpeg) 설치판 포함 / **B** 지금처럼 사용자별 위치 + 실행 때 검증.
- 근거: 현재 저장소 코드(`desktop/package.json`·`desktop/build/installer.nsh`·`desktop/main.cjs`·`engine/src/{main,tools,download,modelRoot}.mjs`), 고정 helper 트리 `ccb3bb8667a1cb3c70f82dfcc91f1fe9f76c09fb`(YuE2 정확 기준 묶음의 git pack을 scratchpad 임시 저장소에서 읽기만, 끝나고 삭제), 메인 PC의 실제 폴더 권한 읽기(`Get-Acl`). 정책 선택·설치·실기·빌드·서명·발행 0.

## 0. 먼저 알아야 할 사실 — 지금 신뢰 검사는 두 안 모두 그대로는 통과하지 못함

- `owner_lease_executable_guard_windows.go`는 **드라이브 뿌리(`C:\`)부터** `…\resources\engine\bin`까지 모든 폴더와 `fms-owner.exe`를 읽기 공유만 허용한 핸들로 열어 쥔다. `owner_guardian_trust_windows.go`의 `verifyOwnerGuardianWindows`는 그 **모든 폴더**에 `ownerTrustProtectedACL`을 적용한다: 소유자가 SYSTEM(`S-1-5-18`)·Administrators(`S-1-5-32-544`)이고, 그 둘이 아닌 SID의 허용 항목에 변경 권한(쓰기·추가·삭제·DACL/소유자 변경·GENERIC_ALL/WRITE 등)이 하나도 없어야 한다. **상속 전용 표시는 보지 않는다**(GetAce 헤더 flags 미사용).
- 메인 PC 실측(2026-11-27):
  - `C:\` — Authenticated Users에 `AppendData`(폴더 추가) 허용 → 검사 실패.
  - `C:\Program Files` — 소유자 TrustedInstaller(목록 밖), TrustedInstaller FullControl·CREATOR OWNER GENERIC_ALL(상속 전용) → 실패.
  - Program Files 아래 일반 설치 폴더(예: `C:\Program Files\Citro Labs`) — 상속된 TrustedInstaller FullControl·CREATOR OWNER GENERIC_ALL → 실패.
  - 현재 엔진 설치 폴더 `%LOCALAPPDATA%\Programs\free-music-engine-desktop`(+`resources`) — 사용자(`GT1_MEGA\Administrator`)와 앱 능력 SID `S-1-15-3-600613-…`에 FullControl → 실패.
- 결론: **A·B 어느 쪽이든 검사 동작 규칙(어느 SID·어느 상위 폴더까지를 보호로 인정할지)을 다시 정해야** 「배치 보호」가 참이 될 수 있다. A는 설치 폴더에 명시 ACL을 박고 상위 폴더 기준을 완화하면 충족 가능, B는 사용자 쓰기 권한이 있으므로 정의상 「보호」는 불가하고 「무결성 확인」만 가능하다.

## 1. 두 안의 영향 비교

| 항목 | 지금(0.8.8) | A 관리자 설치 + 도구 포함 | B 사용자 위치 + 실행 때 검증 |
|---|---|---|---|
| 설치 위치·권한 | `%LOCALAPPDATA%\Programs\free-music-engine-desktop`, `perMachine:false`, `oneClick:true`, 관리자 승인 없음 | `C:\Program Files\…`, `perMachine:true`, 설치·업데이트·제거 때마다 UAC 승인. **관리자 권한이 없는 회원 PC는 설치 불가** | 그대로, 승인 없음 |
| 0.8.8 → 0.8.9 업그레이드 | 같은 위치 덮어쓰기 | 다른 위치에 새로 설치 — 사용자별 옛 설치(HKCU 제거 항목·사용자 시작 메뉴·바탕화면 바로가기)는 **남는다**. 옛 설치 처리(그대로 둠/안내/제거) 별도 결정 | 같은 위치 덮어쓰기, 변화 없음 |
| 동시 실행 | `requestSingleInstanceLock()` 하나, 엔진 포트 47821 하나 | 옛·새 실행 파일이 둘 다 존재. 잠금은 같은 앱 이름의 userData 기준이라 동시 실행은 막히지만, 자동 실행(HKCU Run `electron.app.AI 무료음악 자동화 엔진`)과 프로토콜 `freemusic-engine`(HKCU)이 **마지막으로 실행한 쪽 경로**를 가리켜 옛 판이 켜질 수 있음 | 변화 없음 |
| 설치 중 실행 엔진 종료 | `installer.nsh`가 `taskkill /F /T /IM <실행 파일 이름>` | 같은 이름이라 옛·새 모두 끔(관리자 권한으로) | 변화 없음 |
| 업데이트 경로 | 트레이가 `engine-latest.json`을 읽어 다운로드 페이지만 엶 | 매 업데이트 UAC. 회원 안내 문구 수정 필요 | 변화 없음 |
| 제거 | 사용자 권한, `deleteAppDataOnUninstall:false` | 관리자 권한 필요, 데이터 보존은 같음 | 변화 없음 |
| 데이터·모델·결과 위치 | 데이터 `%LOCALAPPDATA%\FreeMusicEngine`(`main.mjs` 51~55), 모델 루트 기본 `LOCALAPPDATA`(`modelRoot.mjs` 36~39), desktop 설정은 userData | **바뀌지 않음**(엔진은 같은 사용자로 실행, 경로는 사용자 폴더 기준). 엔진은 설치 폴더에서 `py/`·카탈로그를 읽기만 하고 쓰는 줄은 코드에서 못 찾음(실기에서 재확인) | 바뀌지 않음 |
| ffmpeg 위치 | 처음 켤 때 zip을 받아 SHA 확인 후 **데이터 `tools/`**에 풀고 PATH 맨 앞에 넣음(`tools.mjs` 1~3·28·36행). 푼 뒤 exe·DLL 재확인 없음 | 설치판 `resources\…`에 포함 → `tools.mjs`의 PATH 우선순위를 설치판 쪽으로 바꾸는 코드 변경 필요. 옛 `tools/`는 지우지 않고 남김(무변경 원칙) | 데이터 `tools/` 유지 + 실행마다 exe·DLL 목록 SHA 대조 코드 추가 |
| 설치판 크기 | ffmpeg 미포함 | ffmpeg LGPL shared(exe+DLL) 만큼 증가 + LGPL 고지 위치 필요 | 변화 없음 |

## 2. 실행 파일·함께 읽는 DLL·상위 폴더 — 보호 충족 여부(증거만)

| 대상 | 지금 상태 | A에서 | B에서 |
|---|---|---|---|
| Go 보조 파일 3개(`fms-owner.exe`·`-guardian`·`-launcher`) | 설치판에 아직 없음(`resources\engine\bin` 없음, 실측) | 배치 후 명시 ACL이면 충족 가능(상위 폴더 기준 재정의 전제). 표준 라이브러리 정적 실행 파일이라 함께 읽는 비시스템 DLL 없음 | 사용자 쓰기 가능 → 「보호」 불가, 핸들 쥔 동안 무결성만 |
| Electron 본체 `FreeMusicEngine.exe` | 무서명(`Get-AuthenticodeSignature` = NotSigned), 같은 폴더 DLL 6개(`ffmpeg.dll`·`d3dcompiler_47.dll`·`dxcompiler.dll`·`dxil.dll`·`vk_swiftshader.dll`·`vulkan-1.dll`) | 폴더 ACL로 보호되나 현재 검사 대상 목록에 없음 | 사용자 쓰기 가능, 검사 대상 아님 |
| ffmpeg(BtbN shared) | `tools/<id>/bin`에 exe + avcodec 등 DLL, 실행 뒤 재검증 없음 | 설치 폴더 ACL로 보호 가능. 단 **같은 폴더 DLL을 실행 때 함께 읽으므로** 검사 대상에 DLL 전부 포함해야 함 | 사용자 쓰기 가능. DLL까지 목록 SHA + 핸들 보유 필요 |
| tar | `System32\tar.exe`(bsdtar 3.8.9) | 두 안 공통으로 OS 보호 위치, Microsoft 서명 대조만 | 같음 |
| 엔진이 읽는 파이썬 스크립트(`resources\engine\src\py`) | 사용자 쓰기 가능 | 폴더 ACL로 보호 | 사용자 쓰기 가능 |

## 3. 「SHA 비교」와 「실행 전후 같은 객체」는 다른 보장이다

- **SHA만 비교**: 비교한 그 순간의 내용만 증명한다. 비교 뒤 실행 전에 파일을 바꿔치기하면 알 수 없다(TOCTOU). 지금 `tools.mjs`는 zip을 받을 때 한 번만 비교하고, 풀린 exe·DLL은 다시 보지 않는다.
- **같은 객체 보장**(고정 helper의 방식): `fms-owner.exe`와 뿌리부터의 상위 폴더를 **읽기 공유만 허용한 핸들로 쥔 채** SHA를 계산·대조하고, `current()`로 쥔 핸들의 정체성·경로가 그대로인지 다시 본다. 쥐고 있는 동안은 다른 프로세스가 그 파일을 쓰거나, 이름을 바꾸거나, 지울 수 없고 상위 폴더 이름도 바꿀 수 없으므로, 같은 경로로 띄운 프로세스는 대조한 그 객체를 쓴다. 단 ① 쥐기 **전에** 이미 바뀐 것은 SHA 불일치로 막을 뿐이고 ② 핸들을 놓은 뒤에는 보장이 끝나며 ③ **쥐지 않은 DLL**(ffmpeg 공유 DLL, Electron DLL)은 이 보장 밖이다.
- 따라서 B로 「무결성」을 주장하려면 ffmpeg 작업마다 exe와 같은 폴더 DLL **전부**를 같은 방식(읽기 공유만, 작업 종료까지 보유)으로 쥐고 대조해야 하며, 그래도 같은 사용자 권한의 악성 프로그램이 엔진 프로세스 자체에 손대는 경우는 막지 못한다(위협 범위 밖으로 명시 필요).

## 4. 어느 안이든 결정·변경이 필요한 것(구현은 하지 않음)

1. 신뢰 검사의 상위 폴더 기준: 드라이브 뿌리·Program Files처럼 OS가 소유한 상위 폴더를 「이름 변경·삭제만 막으면 됨」으로 다르게 볼지, TrustedInstaller·CREATOR OWNER(상속 전용)를 인정할지.
2. A라면: 설치 폴더 명시 ACL(SYSTEM·Administrators만 변경, Users 읽기·실행), 옛 사용자별 설치·자동 실행·프로토콜 등록 정리 방식, 관리자 권한 없는 회원 안내, ffmpeg 포함과 LGPL 고지, `tools.mjs` 우선순위.
3. B라면: 「보호」 대신 「무결성 확인」으로 증거 이름·합격 기준을 바꾸고, ffmpeg exe+DLL 목록 SHA·핸들 보유 범위를 정의.
4. 서명자: Go 보조 파일·Electron 본체 서명 여부(`pin.expectedSignerHash`가 필수라 무서명이면 검사가 성립하지 않음).

## 5. 하지 않은 것

설치·제거·실기 실행, 권한 변경, 빌드·서명·발행, 제품 코드 편집, 기존 종료 검수 계획(`PLAN_20261127_ENGINE089_REAL_TOOL_EXIT_QA.md`) 반복. 권한은 `Get-Acl` 읽기만, helper 소스는 scratchpad 임시 저장소에서 읽은 뒤 삭제했다.
