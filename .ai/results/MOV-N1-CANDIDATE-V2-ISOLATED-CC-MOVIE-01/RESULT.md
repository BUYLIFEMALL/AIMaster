# MOV-N1-CANDIDATE-V2-ISOLATED — 「이 탭 녹화」 후보 v2 격리 보완 (CC-MOVIE-01, 2026-11-29)

- 지시: Master `msg_f7b9a46057d0`. 담당 CC-MOVIE-01, 검수 CX-QA-WIN-01, 최종 판단 Master.
- 작업 위치: 별도 폴더 `D:/PDS/_tmp/mov-n1-candidate-v2`(`orig`=정식 v1.35, `v1`=1차 후보 `0443a4ab6` = 실기한 `N1-QA`와 같음, `v2`, `test`, `out`).
- 하지 않은 것: 실제 녹화, 제품 파일, 기존 승인 사본(`N1-QA`·`.n1-gt1-qa-*`), 정식 프로필, ZIP, 배포 변경은 0이다. 저장소 `video-to-gif/extension`의 추적 파일 변경도 0이다.
- 산출물(이 폴더):
  - `n1-extension-v2.patch`: 정식 v1.35 기준, 7개 파일, 추가 497줄, 삭제 0줄, `git apply --check` 통과.
  - `v1-to-v2.diff`: 1차 후보와의 차이. 6개 파일, +245/−35.
  - `n1v2.test.mjs`: 이번 시험.

## 1. 수정 내용 (승인된 7개 경로 안)

| 요구 | 수정 | 파일 |
|---|---|---|
| 녹화 대상 탭 명확화 | 팝업을 열면 「녹화할 탭: <탭 제목>」을 보여 준다. 웹페이지(`http`·`https`·`file`)가 아니면 노란 경고를 띄우고 시작 버튼을 끈다. 그래도 누르면 `RESTRICTED` 안내만 하고 녹화하지 않는다(1차 실기에서 `ego://extensions`가 녹화된 문제). 탭 제목·주소를 읽으려고 `activeTab`을 **선택 권한**에 추가해, 녹화 권한과 같은 요청으로 묻는다 | `manifest.json`(1줄), `recordPlan.js` `describeTarget`·`isRecordableUrl`, `popup.*` |
| 완료 뒤 새 녹화와 옛 파일 구분 | 완료 상태에서도 「● 이 탭 새로 녹화」를 보여 준다. 완료 문구를 「녹화 완료: 「탭 이름」 00:21:27 · 14.6초 · 4.5MB」로 바꿨다. 「새로 녹화하면 위 녹화 파일은 지워집니다. 필요하면 먼저 내려받아 주세요.」 안내를 넣었다. 새 녹화를 시작하면 옛 blob 주소를 해제하고, 녹화 중에는 옛 결과가 보이지 않는다(1차 실기 2회차에서 옛 파일을 다시 받은 문제). 파일 이름은 끝난 시각 기준이다 | `offscreen.js`(title·endedAt 저장), `background.js`(title 전달 1줄), `recordPlan.js` `doneText`, `popup.*` |
| WebM duration 보정 | `MediaRecorder` WebM의 Segment>Info에 Duration(0x4489, float64, TimecodeScale 단위)을 넣고 Info 크기를 8바이트 형식으로 고친다. Segment 크기가 정해져 있으면 그것도 늘린다. 구조가 예상과 다르거나 이미 있으면 원본을 그대로 둔다(파일을 망가뜨리지 않음). 녹화를 멈춘 뒤 「저장 중」 상태로 보정하고, 실패하면 원본을 쓴다 | `recordPlan.js` `fixWebmDuration`, `offscreen.js` |

기존 고속 변환 중계 `background.js` 59줄은 글자 그대로다. 필수 권한은 `nativeMessaging` 하나 그대로다.

## 2. 검증 (정적·합성, 브라우저·설치·녹화 없음)

| 시험 | 결과 |
|---|---|
| `n1v2.test.mjs` | **13/13 통과**: manifest 추가 키 2개·선택 권한 3개 = 팝업 요청 권한, 중계 59줄 그대로, 녹화 대상 판단(제한 화면 6종 막음, 웹 3종 허용), 완료 문구, 합성 WebM 보정(추가·중복 방지·WebM 아님·길이 0·뒤쪽 바이트 보존·Segment 크기·TimecodeScale), **실기 녹화 파일 보정**, 오프스크린 흐름(녹화→저장 중→완료, 탭 이름·시각·Duration 포함, 완료 뒤 바로 새 녹화·옛 주소 해제·BUSY), 팝업 흐름 4가지(가짜 화면: 탭 이름 표시·권한 3개 요청·제한 화면 막기·거부 안내·완료 상태 버튼과 문구), 인라인 스크립트·외부 전송 없음 |
| 1차 `n1.test.mjs`를 v2에 실행 | 8/9: 고속 변환 중계 회귀(권한 없음·허용 두 상태 × `ext-hello` + 렌더러 명령 7개)와 녹화 분기 시험은 모두 그대로 통과했다. manifest 1건이 실패한 것은 `activeTab` 추가 때문이고, 의도한 변경이다(v2 시험에서 새 기대값을 확인) |
| 실기 파일 보정 | 3회차 녹화 `D:\PDS\tab-recording-20261129-002127.webm`(읽기만 함): duration이 `N/A`에서 **14.625초**가 됐다. 크기는 +18바이트, 프레임 436 그대로, 전체 디코드 오류 0, 두 번째 적용 때는 바꾸지 않음. 보정본은 `D:/PDS/_tmp/mov-n1-candidate-v2/out/fixed-3rd.webm` |
| `node --check` | v2 JS 4개 통과 |

v2 파일 지문(SHA-256 앞 16자): `background.js 205e9f6c97e900ac` · `manifest.json 8710759a25f76d11` · `NOTICE b963720d5bffad5a` · `offscreen.html 92adfd3d7bc05cd2` · `offscreen.js cdb043fa756dd33a` · `popup.html 9877c48cf6a0f248` · `popup.js a7ab847d626bf244` · `recordPlan.js 5f6d889b4362136d`

## 3. 따로 판단할 항목 — 1080p 고정 (이번 v2에는 넣지 않음)

근거는 3회차 실기 녹화(5120×1440, 14.6초, 4.77MB)를 다시 인코딩해 얻었다. 브라우저 실시간 인코딩과 비슷하게 `libvpx-vp9 -deadline realtime -cpu-used 8 -b:v 2500k`를 썼고, 출력은 `D:/PDS/_tmp`에만 썼다.

| 크기 | 경과(디코드 포함) | 파일 | SSIM(1920×540에서 원본 대비) |
|---|---|---|---|
| 원래 5120×1440 | 4.8초 | 4,121,232바이트 | 0.9991 |
| 가로 1920(1920×540, 비율 유지) | 2.8초 | 3,304,241바이트 | 0.9994 |

- 같은 비트레이트에서 크기를 줄이면 인코딩 시간이 약 40% 줄고, 파일은 약 20% 작아진다. 이 합성 페이지에서는 화질 손실이 보이지 않았다.
- 원래 크기 쪽 CPU 시간은 프로세스 종료 시점 때문에 읽지 못했다. 그래서 경과 시간만 비교했다. 실제 브라우저 CPU는 미측정이다.
- 주의할 점: 「고정 1080p」로 하면 32:9 창에서 1920×540이 되거나 검은 띠가 생긴다. 글자가 많은 실제 사이트는 축소하면 글씨가 작아질 수 있다. 그래서 「1080p 고정」보다 **「가로가 1920을 넘을 때만 비율을 지켜 줄이기(`maxWidth: 1920`)」**를 추천하되, 판단은 Master께 맡긴다. 넣을 때는 `offscreen.js` `getUserMedia` 제약 한 줄이 바뀐다.

## 4. 미검수로 유지하는 것

| 항목 | 상태 |
|---|---|
| 권한 **거부** 실제 경로 | 미검수(실기). 정적으로는 팝업 거부 안내·녹화 안 함을 확인함 |
| 고속 변환 명령 7개 실회귀 | 미검수(실기). 정적으로는 권한 없음·허용 두 상태 모두 통과 |
| 30초 자동 종료 | 미검수(실기). 정적으로는 30초 상한(`clampMaxSec`)과 타이머 설정만 확인함 |
| `activeTab`을 선택 권한으로 두는 것 | 공식 문서로 「사용자가 누른 탭의 제목·주소를 읽게 하고 경고는 없음」까지 확인했다. **선택 권한 목록에 넣어도 Chrome/ego가 받아들이는지, 허용 직후 같은 클릭에서 제목이 읽히는지는 실기 미검수**다. 실패하면 제목 대신 「앞에 보이는 탭」 안내로 돌아가고 녹화는 된다(`describeTarget` known=false 경로) |
| 녹화 중 스피커로 소리가 계속 들림 | 1차 실기 때 주인님 회신이 없어 미확인 |

출처: activeTab https://developer.chrome.com/docs/extensions/develop/concepts/activeTab , 권한 목록 https://developer.chrome.com/docs/extensions/reference/permissions-list

비용: 없음. 빌드·배포·ZIP·DB·유료·외부 호출 0. 공식 문서 검색 1회.

## 5. 보완 2건 (Master `msg_73a02234b0f8`, Windows 독립 검수 `msg_8aead2998332` 반영, 2026-11-29)

| 경계 | 보완 | 파일 |
|---|---|---|
| 권한 허용 뒤에도 대상 탭을 확인할 수 없음 | 팝업 시작 클릭에서 권한을 허용한 뒤 탭을 다시 읽는다. 제목·주소를 모르면(`known=false`) 제한 화면과 같이 `RESTRICTED` 안내로 멈추고 `rec-start`를 보내지 않는다. 권한을 묻기 전 처음 열 때는 「앞에 보이는 탭」 안내와 시작 버튼을 그대로 둔다(첫 권한 요청을 위해) | `popup.js` 1줄 |
| 새 캡처 시작 전 실패 때 이전 결과 보존 | 오프스크린 `start`는 화면 획득(`getUserMedia`)과 녹화기 생성(`MediaRecorder`)이 **둘 다 성공해 `recorder.start` 한 뒤에만** 이전 blob 주소를 해제하고 상태를 바꾼다. 실패하면 새로 잡은 트랙만 끊고, 이전 `done` 상태·결과(주소·파일 이름·탭 이름·시각)는 그대로 둔다. 시작이 진행되는 동안(`starting`) 다시 시작하거나 지우면 `BUSY`다 | `offscreen.js` |

녹화 ID 받기(`tabCapture.getMediaStreamId`)가 실패하면 팝업이 오프스크린에 아무 요청도 보내지 않으므로, 이전 결과는 그대로 남는다.

시험: `n1v2.test.mjs` **19/19 통과**. 새로 더한 6개:
- 화면 획득 실패 → 이전 결과 그대로, 주소 해제 0
- 녹화기 생성 실패 → 새 트랙 끊음, 이전 결과 그대로
- 시작 중 다시 시작·지우기 BUSY, 이전 결과 유지, 성공 뒤에만 해제
- 실패 뒤 성공하면 그때 해제하고 새 결과
- 권한 허용 + 탭 정보 없음 → `rec-start` 없음·제한 안내
- 녹화 ID 실패 → 시작·지우기 요청 없음·이전 내려받기 유지

1차 `n1.test.mjs`를 v2에 실행한 결과는 8/9다. 고속 변환 중계 회귀(권한 없음·허용 × `ext-hello` + 명령 7개)와 녹화 분기는 모두 통과했다. manifest 1건은 `activeTab` 의도 변경 때문이다. 필수 권한은 `nativeMessaging` 하나, `activeTab`은 선택 권한이다.

갱신된 패치: `n1-extension-v2.patch`(정식 v1.35 기준 7개 파일, 추가 508줄, 삭제 0, `git apply --check` 통과, SHA-256 앞 16자 `b8bac37521a0899b`).

갱신 지문(SHA-256 앞 16자, 바뀐 것은 굵게):
`background.js 205e9f6c97e900ac` · `manifest.json 8710759a25f76d11` · `NOTICE b963720d5bffad5a` · `offscreen.html 92adfd3d7bc05cd2` · **`offscreen.js f613d792a14842bd`** · `popup.html 9877c48cf6a0f248` · **`popup.js fb03923e08338c27`** · `recordPlan.js 5f6d889b4362136d`

정식·평소 프로필, 제품 소스, 실기, ZIP, 빌드, 배포 변경은 0이다. 비용도 0이다.

## 6. 보완 R3 — MediaRecorder.start 예외 (Master `msg_b185dd3e9e31`, 독립 반례 `msg_89ed7fb1ba9d` 반영, 2026-11-29)

- 고친 점: `offscreen.js` `start`에서 화면 획득(`getUserMedia`) → 소리 다시 들려주기(`AudioContext`) → 녹화기 생성(`MediaRecorder`) → **녹화 시작(`recorder.start`)**을 모두 한 `try` 안에서 지역 변수로 한다. 어느 단계든 예외가 나면 새 트랙과 새 오디오 자원만 정리하고 `starting`을 푼다. 전역 `stream`·`recorder`·`audioCtx`·`state`와 이전 blob은 **성공한 뒤에만** 바꾼다. `onstop`은 자기 녹화기(`newRecorder`)만 참조한다.
- 시험: `n1v2.test.mjs` **20/20 통과**. 새로 더한 1개: `start` 예외 → 새 트랙·오디오 정리, 이전 완료 파일·상태 유지, 주소 해제 0, 지우기 가능, 다시 성공. 단계별 정리 확인: 획득 실패(정리할 새 자원 0) · 생성 실패(트랙·오디오 정리) · 직접 start 실패(트랙·오디오 정리). 성공한 뒤에만 이전 blob을 해제하는 것과 활성 탭 판정 회귀(제한 화면·권한 허용 + 탭 정보 없음·녹화 ID 실패)는 그대로 통과했다.
- 1차 `n1.test.mjs`를 v2에 실행: 8/9, 중계 회귀는 전부 통과했다(manifest 1건은 activeTab 의도 변경).
- 고정 패치: `n1-extension-v2.patch` 정식 v1.35 기준 7개 파일, 삭제 0, `git apply --check` 통과, 패치 SHA-256 앞 16자 `01bcac4744657b4e`. 바뀐 파일 지문은 `offscreen.js d225997d93c1795e`, 나머지 7개는 §5와 같다.
- 실녹화·프로필·설치·제품·ZIP·배포 변경은 0이다. 비용도 0이다.
