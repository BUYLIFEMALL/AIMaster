# MOV-N1-CAPTURE-PREFLIGHT-READ — 사이트 화면 녹화(N1) 본 착수 전 준비 확인 (CC-MOVIE-01, 2026-11-28)

- 지시: Master `msg_23601afae142`. 읽기와 무료 단위 시험만. 확장 설치·권한 요청·실제 녹화·로그인·소스/배포 ZIP 수정·빌드·외부 전송·유료 0. 검수 CX-MASTER-01.
- 대상 트리: 공유 HEAD 기준 `video-to-gif/extension/`(미커밋 변경 0), `video-to-gif/lib/localRenderer.ts`, `components/ScreenRecorder.tsx`, `local-renderer/`.
- 근거 플랜: `docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md` N1(2026-11-28 승인: 첫 사용처 원스톱 「사이트 화면」, 같은 확장 + 선택 권한).

## 1. 지금 확장의 실제 모습(읽은 결과)

| 항목 | 현재 값 | N1에 주는 뜻 |
|---|---|---|
| `manifest.json` | MV3, `version_name` v1.35, `key` 고정(확장 ID 고정), `permissions: ["nativeMessaging"]`, `externally_connectable: https://*.buylife.xyz/*` | `optional_permissions`·`action`(팝업)이 **없다** |
| 팝업 | **없음**(파일 3개: `background.js` 59줄·`manifest.json`·`NOTICE`) | 플랜의 「확장 팝업의 『이 탭 녹화』 버튼(사용자 동작)」은 팝업·`action`을 새로 만들어야 함 |
| `background.js` | 웹 ↔ 내 PC 렌더러(`xyz.buylife.gif_renderer`) 중계만. 허용 출처 검사 → `ext-hello` 응답 → 나머지는 렌더러로 그대로 | 녹화 메시지를 넣으면 이 중계와 분리해야 회귀가 안 남 |
| 웹 쪽 연결 | `lib/localRenderer.ts`가 `ext-hello`·`ping`·`begin/chunk/end`·`encode`·`release` 사용 | 확장 버전 비교는 `ext-hello` 응답의 `version` |
| 렌더러 명령 | `host.ps1`/`host.pl`: `ping`·`gif`·`audio`·`loop`·`normalize`·`compress`·`encode` | 회귀 대상 7개 |
| 기존 화면 녹화(GIF V4) | `components/ScreenRecorder.tsx` + `lib/screenRecord.ts`: 웹 `getDisplayMedia`(`audio: false`, 무음) + `MediaRecorder`, 최대 15초, webm vp9→vp8 | **확장 없이** 회원이 고른 탭을 녹화하는 경로가 이미 있음(아래 §4) |

## 2. 사전 검증 6항목 근거 표

| 항목(플랜) | 확인 근거 | 지금 판정 | 본 검증 때 확인할 것 |
|---|---|---|---|
| 첫째, 선택 권한 부여 흐름 | manifest에 `optional_permissions` 없음. Chrome 문서상 `permissions.request`는 사용자 동작 안에서만 호출 가능 | 미구현(설계 가능) | 팝업 버튼 클릭 안에서 요청 → 허용/거부 각각, 재설치 없이 동작 |
| 둘째, 대상 탭 녹화가 사용자 동작으로 인정되는지 | `tabCapture`는 확장 사용자 동작(아이콘·팝업 클릭) 뒤에만 현재 탭 캡처. 팝업이 없어 지금은 동작을 받을 곳이 없음 | **준비 미충족**(팝업·`action` 필요) | 팝업에서 `tabCapture.getMediaStreamId` → 오프스크린 문서 녹화 경로 |
| 셋째, 취소·권한 거부 | 거부 시 안내 문구·재시도 경로가 아직 없음 | 미구현 | 녹화 중 중단, 권한 창 취소, 거부 뒤 고속 변환 정상 |
| 넷째, 고속 변환 회귀 | 단위 시험 `npm test` **59/59 통과**(오늘 실행, 무료). 렌더러 시험 `local-renderer/test/host-harness.mjs`·`video-matrix.mjs`·`loop-matrix.mjs`, 표본 `samples/silent.mp4`·`with-audio.mp4` 있음 | 시험 도구 준비됨 | 권한 없음/권한 줌 두 상태에서 명령 7개 + `ext-hello` |
| 다섯째, 최소 권한 목록 | 후보 `tabCapture`(+ 오프스크린 녹화면 `offscreen`). 정해진 스크롤 자동화까지 하려면 `scripting` + `activeTab` 추가 필요 | 확정 전 | 각 권한의 설치 경고 유무를 공식 문서로 다시 확인(이번에는 확인하지 않음, 미확인으로 둠) — 경고가 있는 권한은 반드시 선택 권한 쪽 |
| 여섯째, 30초 품질·CPU·로그인 사이트 | 기존 V4 상한 15초(30초 경로 없음) | 계획만 | 아래 §5 |

## 3. 겹치지 않는 로컬 검수 경로·파일 범위(제안)

- **겹치는 점유(건드리지 않음)**: GIF V4 `components/ScreenRecorder.tsx`·`lib/screenRecord.ts`, 웹 화면 `ConverterWorkspace.tsx`·`ProductVideoStudio.tsx`, 상품 연동 `lib/shopInbox.ts`·`shopPayload.ts`, 릴리스 범위(`lib/version.ts`·`public/downloads/local-renderer/*`·버전 SQL).
- **본 사전 검증의 파일 범위(배정 시)**: `video-to-gif/extension/manifest.json`(`action`·`optional_permissions`만 추가), 새 파일 `extension/popup.html`·`popup.js`·`offscreen.html`·`offscreen.js`, `background.js`는 녹화 메시지 분기만 추가(기존 중계 줄 수정 없음), 순수 함수 시험 `lib/tabCapturePlan.ts`·`.test.ts`(새).
- **ID 문제(중요)**: 내 PC 렌더러는 고정 `key`의 확장 ID만 허용한다. `key`를 뺀 복사본은 ID가 달라 **고속 변환 회귀를 시험할 수 없다**. 그래서 같은 `key`의 시험판을 **별도 Chrome 프로필**(주인님 평소 프로필이 아님)에 압축 해제 설치해 시험한다. 회원 배포 ZIP과 공식 `version_name`은 사전 검증 중 바꾸지 않는다.
- 검수 순서: 단위 시험 → 시험 프로필에 시험판 설치 → 권한 없음 상태 회귀(명령 7개) → 권한 허용 → 녹화 → 권한 거부·취소 → 다시 회귀.

## 4. 판단이 필요한 발견 — 확장 없이도 되는 경로

- 웹 `getDisplayMedia`는 회원이 크롬 공유 창에서 **다른 탭을 직접 골라** 녹화할 수 있다(GIF V4가 이미 쓰는 방식, 권한 추가·확장 갱신 0). **정정(Master `msg_492872ae2afc`)**: 현재 GIF V4 `ScreenRecorder.tsx` 50줄은 `audio: false`라 **지금은 소리 없이 녹화**한다. 탭 소리는 앞으로 `audio`를 요청하도록 바꾸면 가능할 수 있는 정도이며, 현재 동작으로 확인된 것이 아니다(미검증).
- 차이: 확장 `tabCapture`는 버튼 한 번으로 현재 탭을 바로 잡고, 정해진 스크롤 같은 자동 조작(`scripting`)을 붙일 수 있다. 웹 방식은 회원이 탭 고르기 1번이 더 필요하고 자동 스크롤은 못 한다.
- 제안: 원스톱 「사이트 화면」 1차는 **웹 `getDisplayMedia` 방식**(기존 V4 사본, 확장·권한 변경 0)으로 시작하고, 자동 스크롤이 꼭 필요할 때만 확장 선택 권한으로 넓힌다. 이 선택은 주인님 승인 내용(같은 확장 + 선택 권한)과 달라지므로 Master 판단 뒤 주인님께 여쭐 항목이다.

## 5. 30초 품질·CPU 계획(실행하지 않음)

- 대상: 동의한 본인 탭 또는 합성 자료만 — 로컬 `127.0.0.1` 정적 합성 페이지(움직이는 도형 + 1kHz 음, 외부 요청 0). 로그인 사이트는 시험 계정이 직접 로그인한 본인 페이지로 한정, 자동 로그인 없음.
- 측정: 30초 녹화 1회씩(웹 방식·확장 방식) → `ffprobe`로 해상도·fps·실제 프레임 수(끊김 = 예상 대비 부족 프레임)·소리 유무, 녹화 중 크롬 프로세스 CPU를 PowerShell `Get-Counter`로 1초 간격 평균·최대.
- 통과 기준(제안): 720p 이상, 끊김 5% 이하, 소리 있음, CPU 평균은 기록만(장비별 차이).

- **Master 결정(`msg_492872ae2afc`)**: 웹 경로 전환은 결정하지 않음. 승인된 「기존 확장 + 선택 권한」 경로와 영상 착수 순서를 유지한다. 이후 사전 검증은 고정 ID 시험판을 GT1의 별도 Chrome 시험 프로필에 격리하는 안으로, MOV-01 점유와 네이티브 호스트 경계 확인 뒤 실제 Windows 확인은 CX-QA-WIN-01이 맡는다.

## 6. 준비 조건 판정

- **차단 1**: 팝업·`action`이 없어 확장 방식의 「사용자 동작」 조건을 시험할 곳이 없다 → 해소 주체: 영상 담당(본 사전 검증 배정 시 위 §3 파일 범위로 추가).
- **차단 2**: 고정 `key` 시험판을 올릴 별도 Chrome 프로필 → 해소 주체: 주인님 또는 Master(어느 장비·프로필에서 할지 지정. 맥미니는 Intel이라 무관).
- **판단 1**: §4 웹 방식 우선 여부 → Master 판단, 필요하면 주인님께.
- 그 밖에 회귀 시험 도구와 단위 시험은 준비됨(59/59).

비용: 없음. 코드·확장·ZIP·DB·빌드·배포·설치·권한 요청·녹화·외부 전송·유료 0.
