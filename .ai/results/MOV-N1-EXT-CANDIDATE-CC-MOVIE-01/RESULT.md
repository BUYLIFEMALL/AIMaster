# MOV-N1-EXT-CANDIDATE — 「이 탭 녹화」 기존 확장 + 선택 권한 격리 패치 후보 (CC-MOVIE-01, 2026-11-28)

- 지시: Master `msg_a861d0cdd6ae`. 승인된 「기존 확장 + 선택 권한」 안의 격리 패치 후보만 준비한다. 범위는 `video-to-gif/extension`의 manifest·background와 녹화 전용 popup/offscreen 파일 제안뿐이다. 공유 제품 파일 편집, 실제 배포, 설치, 권한 요청, 녹화, GIF V4, 실계정, 렌더, ZIP, 빌드, 비용, 장면 간격 변경은 모두 0회다.
- 기준: 공유 HEAD `38aa3fd15`. 확장 폴더 마지막 변경은 `ed5f8ef2b`(v1.35)이고, 미커밋 변경은 0이다. 점유 MOV-01은 CC-MOVIE-01 본인 줄이다. 저장소의 `video-to-gif/extension`은 이번 작업에서 **수정하지 않았다**(`git status` 0줄).
- 산출물(이 폴더):
  - `n1-extension.patch`: 7개 파일, 추가 287줄, 삭제 0줄. `git apply --check` 통과.
  - `n1.test.mjs`: 정적 시험. `N1_EXT`·`N1_BASE` 환경 변수로 후보 폴더와 기준 폴더를 지정한다.

## 1. 바뀌는 파일 (정확한 경로)

| 경로 | 종류 | 내용 |
|---|---|---|
| `video-to-gif/extension/manifest.json` | 2줄 추가 | `"action": { default_popup: "popup.html" }` · `"optional_permissions": ["tabCapture", "offscreen"]`. `key`·`permissions: ["nativeMessaging"]`·`externally_connectable`·버전은 그대로다 |
| `video-to-gif/extension/background.js` | 맨 아래 40줄 추가 | 기존 59줄은 글자 그대로 둔다. 녹화 전용 `chrome.runtime.onMessage` 분기를 붙인다. 이 분기는 이 확장 자신이 보낸 `target:"background"` 메시지만 받는다. 오프스크린 문서를 만들거나 닫고, 메시지를 전달하는 일만 한다 |
| `video-to-gif/extension/popup.html` · `popup.js` | 새 파일 | 「이 탭 녹화 시작 / 녹화 중단 / 내려받기 / 새로 녹화하기」. 권한 요청과 탭 스트림 ID 받기는 **버튼 클릭 안에서만** 한다 |
| `video-to-gif/extension/offscreen.html` · `offscreen.js` | 새 파일 | 탭 영상·소리를 `MediaRecorder` webm으로 녹화한다(최대 30초). 탭 소리는 그대로 다시 들려준다. 탭이 닫히면 거기까지 녹화하고 끝낸다. 결과는 확장 안 blob 주소로만 둔다 |
| `video-to-gif/extension/recordPlan.js` | 새 파일 | 순수 함수: 30초 상한, 녹화 형식 고르기, 메시지 거르기(남의 확장·웹페이지 탭·받는 곳 다름·모르는 종류 차단), 오류 문구, 파일 이름 |

손대지 않는 것: `NOTICE`, `components/ScreenRecorder.tsx`·`lib/screenRecord.ts`(GIF V4), `ConverterWorkspace`, `shop*`, `lib/version.ts`, `public/downloads/*`, SQL, 렌더러(`local-renderer`).

## 2. 필요 권한과 근거

| 권한 | 둔 곳 | 근거 |
|---|---|---|
| `nativeMessaging` | 필수(기존 그대로) | 고속 변환 렌더러 연결. 바꾸지 않는다 |
| `tabCapture` | **선택** | Chrome 권한 목록상 설치 경고가 「Read and change all your data on all websites」다. 필수 권한에 두면 기존 회원의 업데이트 때 경고가 뜨고 확장이 꺼질 수 있다. 그래서 선택 권한으로 두고, 사용자가 누를 때만 요청한다. 또 tabCapture는 사용자가 확장을 실행한 뒤(액션·팝업 클릭)에만 쓸 수 있다고 문서에 나와 있다 |
| `offscreen` | 선택 | 경고는 없다. 팝업이 닫혀도 녹화를 이어 가려고 오프스크린 문서가 필요하다. 녹화를 쓰지 않는 회원에게는 권한을 늘리지 않으려고 같은 요청에 묶었다 |
| 넣지 않은 권한 | — | `tabs`(활성 탭 id만 쓰므로 필요 없음), `downloads`(팝업의 `<a download>`로 대신함), `scripting`·`activeTab`(자동 스크롤은 이번 범위 밖), `storage`(상태는 오프스크린 문서가 들고 있음), `host_permissions`·`content_scripts` 없음 |

출처: Chrome 권한 목록 https://developer.chrome.com/docs/extensions/reference/permissions-list , 선택 권한 https://developer.chrome.com/docs/extensions/reference/api/permissions , 권한 선언 https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions , tabCapture https://developer.chrome.com/docs/extensions/mv2/reference/tabCapture

## 3. 사용자 동작·동의·중단 (승인 조건 대조)

| 승인 조건 | 후보 동작 |
|---|---|
| 사용자 클릭 | 팝업 「● 이 탭 녹화 시작」 클릭 안에서 `chrome.permissions.request` → `chrome.tabCapture.getMediaStreamId`. 자동 시작 없음 |
| 동의 | 처음 누를 때 Chrome 권한 창이 뜬다. 거부하면 「권한을 허용하지 않아 녹화하지 않았습니다. 고속 변환은 그대로 쓸 수 있습니다.」 |
| 중단 | 「■ 녹화 중단」, 30초 자동 종료, 탭 닫힘·공유 끊김 때 자동 종료. 「새로 녹화하기」를 누르면 결과를 지우고 오프스크린 문서를 닫는다 |
| 파일이 밖으로 나가지 않음 | 팝업·오프스크린·recordPlan에 `fetch`·`XMLHttpRequest`·`WebSocket`·`connectNative`·`windows.create`가 없다(시험으로 확인) |
| 기존 nativeMessaging 경로 보존 | 기존 59줄 그대로, 웹페이지(`onConnectExternal`)는 녹화 분기에 닿지 않음, 권한 없음/허용 두 상태 모두 `ext-hello` + 렌더러 명령 7개 그대로 전달(시험) |

## 4. 정적 시험 결과 (이 PC, 브라우저·설치 없음)

`node --test n1.test.mjs` → **9/9 통과**. `node --check` 4개 파일 통과.

1. manifest에는 `action`·`optional_permissions` 두 키만 추가됐고, 기존 키는 모두 같다.
2. background.js의 기존 내용이 글자 그대로 앞부분에 있다.
3. 권한 없음 상태: `ext-hello` 버전 `v1.35`, 렌더러 명령 7개(`ping`·`gif`·`audio`·`loop`·`normalize`·`compress`·`encode`)가 그대로 전달되고, 남의 주소는 연결이 끊긴다.
4. 권한 허용 상태도 3과 같다.
5. 권한이 없으면 `NO_PERMISSION`을 돌려주고, 오프스크린 문서를 만들지 않는다.
6. 남의 확장·웹페이지 탭·받는 곳이 다른 메시지·모르는 종류·빈 메시지는 무시한다.
7. 녹화 시작 때 오프스크린 문서를 1개만 만들고(두 번째 시작 때 다시 만들지 않음), 지우기 뒤 닫는다.
8. recordPlan: 30초 상한, 녹화 형식 고르기, 오류 문구, 파일 이름.
9. HTML에 인라인 스크립트·인라인 이벤트가 없고(MV3 보안 정책), 같은 폴더 파일만 불러오며, 외부 전송이 없다.

시험 중 고친 것 하나: `fileName`의 날짜 확인을 `instanceof Date`에서 `getFullYear` 함수가 있는지 보는 방식으로 바꿨다. 실행 공간이 다르면 받은 날짜를 무시하던 문제이고, 후보 코드 안에서만 고쳤다.

## 5. 정적 시험으로 확인할 수 없는 것 — Windows 실기(CX-QA-WIN-01, GT1 별도 Chrome 시험 프로필)

시험판 설치 방법: 이 패치를 적용한 폴더를 **별도 Chrome 시험 프로필**에 「압축해제된 확장 로드」로 올린다. 고정 `key`라 확장 ID가 같아 렌더러 연결이 유지된다. 회원 배포 ZIP·`version_name`·운영 DB는 바꾸지 않는다.

| 번호 | 확인할 것 | 위험·대안 |
|---|---|---|
| 1 | 처음 클릭 때 권한 창이 뜨는지, 허용/거부 각각, 재설치 없이 동작하는지 | — |
| 2 | 허용 직후 같은 서비스 워커에서 `chrome.offscreen`이 바로 생기는지 | 안 생기면 `NO_PERMISSION` 안내가 나온다. 그때는 허용 뒤 한 번 더 누르도록 안내하거나, `offscreen`(경고 없음)을 필수 권한으로 옮기는 안을 검토한다 |
| 3 | **팝업에서 받은 스트림 ID를 오프스크린 문서가 쓸 수 있는지** | Chrome 공식 예시는 서비스 워커에서 `getMediaStreamId`를 부른다. 실패하면 ID 받기를 background로 옮긴다(팝업 클릭 직후 같은 흐름, 수정 범위 background·popup) |
| 4 | 팝업을 닫아도 녹화가 이어지는지, 다시 열면 「녹화 중 n초」가 보이는지 | — |
| 5 | 탭 소리가 녹화 중에도 계속 들리는지, 녹화 파일에 소리가 들어가는지(`ffprobe`) | — |
| 6 | 오프스크린의 blob 주소를 팝업 「내려받기」로 저장할 수 있는지 | 안 되면 오프스크린에서 내려받기를 시작하도록 바꾼다 |
| 7 | `chrome://` 화면 등 녹화할 수 없는 탭에서 「이 탭은 녹화할 수 없습니다」가 뜨는지 | — |
| 8 | 권한 없음·허용 두 상태에서 GIF·음악 고속 변환 명령 7개와 `ext-hello` 회귀 (`local-renderer/test/host-harness.mjs`) | — |
| 9 | 30초 품질·CPU 측정 (`MOV-N1-CAPTURE-PREFLIGHT-READ` §5 계획) | 로컬 합성 페이지만 쓴다 |

## 6. 남은 것·차단

- 차단 없음(후보 준비 기준). 실기 시험판 설치는 Master 순번 배정 뒤 Windows Codex-test가 맡는다.
- 실제 반영(저장소 적용·버전 +0.01·ZIP·DB·배포)은 실기 통과와 별도 승인 뒤에 한다. 첫 사용처(원스톱 「사이트 화면」으로 녹화 파일 넘기기)는 다음 단계다.

비용: 없음. 저장소 제품 파일·설치·권한 요청·녹화·빌드·배포·외부 호출 0. 공식 문서 검색 1회.
