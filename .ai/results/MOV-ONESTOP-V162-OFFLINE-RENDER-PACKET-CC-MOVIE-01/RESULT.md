# MOV-ONESTOP-V162-OFFLINE-RENDER-PACKET — 원스톱 v1.62 음량 오프라인 렌더 검수 자료

- 담당: Claude-video `CC-MOVIE-01` (`term_04e0c718`) · 지시 Master `msg_e1200d48e67a` · 2026-11-28
- 범위: 자료 준비만. 실제 렌더, 설치, npm dev·제품 빌드, 운영·배포·유료 호출 0. 제품 소스·공용 스테이징 무변경(`git status -- shorts-onestop-studio` 0줄).
- 실렌더는 Admin PC Codex-test 연결 뒤 Master가 별도 배정한다.

## 1. 고정값

| 항목 | 값 |
|---|---|
| 후보 앱 트리 | `68b7ed7d04971419486483f0e262c87aaaa71fae` (기준 v1.61 `b5485d88` + 7경로, 고정 근거 `068462dc1`) |
| 번들 도구 | GT1 `ai-video-studio/node_modules/esbuild` 0.28.2 (이미 설치됨) |
| 패키지 | `shorts-onestop-studio/node_modules/mp4-muxer` 5.2.2 (이미 설치됨) |
| `tone.wav` | 48kHz 모노 16비트, 2.000초, 440Hz 사인, 진폭 0.1, 20ms 페이드 · 192,044바이트 · SHA-256 `8bf8dbc2260d52343df7acaef5446914019c363630b7b17f03293ebf3b7c5507` |
| `bg.png` | 1080×1920 남색→청록 그라데이션, 글자 없음 · 9,703바이트 · SHA-256 `b1530db9af783e6ec8f536769d5024aad95b3aab7baa57256b165056cc3e89a1` |
| 번들 | 151,037바이트 · SHA-256 `d2dd0629b8f25858a12d5bb4ddd05e6f6e60d3f272ba745667ce8c2dae5f5317` |
| `harness.html` | 421,127바이트(번들·입력 모두 안에 들어간 한 파일) · SHA-256 `d1e61fea63952f1ed4171ab4bd0d795050d7457bf3c9c36c822d9db06863d79e` |
| 재현 | 같은 명령으로 두 번 조립해 네 해시가 모두 같았다 |

생성물 위치(저장소 밖 임시): GT1 `D:/onestop-v162-offline-qa/` = Admin PC에서 `\\GT1_MEGA\d\onestop-v162-offline-qa\` — `harness.html`·`tone.wav`·`bg.png`·`manifest.json`·`cand/src`(후보 원본 사본).

## 2. 패킷 파일(이 폴더)

- `make_inputs_v162.py` — 합성 입력 2개 생성(표준 라이브러리만).
- `harness-entry-v162.ts` — 후보 `src/lib/render/export.ts`의 `exportMp4`를 직접 부른다. `RenderView`·`/api/usage`(`logBrowserUsage`)·업로드·로그인 없음.
- `build-harness-v162.mjs` — 기준 트리 확인 → `git archive 68b7ed7d src` → 입력 생성 → esbuild 번들(`@/` → 후보 src) → `harness.html`·`manifest.json`.
- 다시 만들기(GT1 저장소 루트): `node .ai/results/MOV-ONESTOP-V162-OFFLINE-RENDER-PACKET-CC-MOVIE-01/build-harness-v162.mjs D:/onestop-v162-offline-qa`

## 3. 하네스가 하는 일

- 대본: 인트로 + 카드 3 + 아웃트로 = 5장면, 장면마다 같은 `tone.wav`(2.0초)를 목소리로 씀, 배경은 `bg.png`(전체 배경), 효과음 끔, 배경음악 없음.
- 버튼 한 번에 같은 입력으로 **끔(`loudness.on=false`)** → **켬(`on=true`, 목표 -14)** 두 MP4를 차례로 만든다. 예상 길이 약 13.75초(장면당 0.25+2.0+0.5초).
- 화면에 두 파일 내려받기 링크·재생기, 결과 JSON(바이트·형식·SHA-256·걸린 시간·`onLoudness` 결과·차단한 요청 목록·브라우저)을 보여 준다.
- 외부 요청 이중 차단: CSP `default-src 'none'`(blob:·data:만 허용) + `fetch` 감시(blob:·data: 밖 주소는 기록 후 거절). 웹 글꼴 주소는 연결하지 않아 기본 글꼴로 그린다(음량 검수와 무관).

## 4. Admin PC 실행 순서(실렌더 배정 뒤)

1. `\\GT1_MEGA\d\onestop-v162-offline-qa\` 폴더를 Admin 로컬 임시 폴더로 복사하고 `harness.html` SHA-256이 위 값과 같은지 확인한다.
2. ego lite(또는 Chrome)에서 로컬 `harness.html`을 연다(file 주소). 첫 줄 로그의 `보안 출처: true`, `VideoEncoder: function`, `AudioEncoder: function`을 확인한다.
3. 「끔·켬 MP4 만들기」를 한 번 누르고 두 파일을 내려받는다. 결과 JSON을 그대로 보관한다.
4. 각 파일: `ffprobe -show_streams`(영상 H.264 1080×1920 30fps, 소리 AAC 또는 Opus 48kHz 2채널, 길이), 재생 확인, `ffmpeg -i <파일> -af ebur128=peak=sample -f null -`로 통합 LUFS·샘플 피크.

## 5. 결과 기준

| 항목 | 기준 |
|---|---|
| 외부 요청 | 결과 JSON `blockedRequests`가 빈 배열 |
| 끔 | `report`가 `null`(표시 없음). 측정 통합 LUFS ≈ -20.7(입력 기준값, 아래 참고) ±1 LU |
| 켬 | `report.kind`가 측정값이고 `reachedTarget: true`가 예상(필요 배율 약 +6.7 dB, 피크 약 -13.3 dBFS라 상한에 걸리지 않음). 측정 통합 LUFS -14 ±1 LU, 샘플 피크 -1 dBFS 이하 |
| 차이 | 켬 − 끔 측정 LUFS가 `report`의 배율(dB)과 ±1 LU 안 |
| 형식 | 두 파일 같은 길이·해상도·프레임 수, 재생 가능 |
| 허용 오차 사유 | 화면 표시값은 인코딩 전 최종 혼합 기준이고, MP4는 AAC/Opus 손실 압축 뒤 측정이라 약간 다를 수 있다 |

입력 기준값: GT1에서 `tone.wav`를 좌우 같은 신호로 깔아 `ffmpeg ebur128`로 잰 통합 -20.7 LUFS(목소리 사이 무음 구간은 절대 게이트로 빠져 끔 MP4도 같은 수준이 예상). 입력 파일 측정만 했고 렌더는 하지 않았다.

## 6. 남은 것 / 한계

- 실제 렌더·재생·측정은 미실행(Admin 배정 대기).
- 화면 조작(RenderView 체크 상자)은 이 하네스 범위 밖 — 375px 화면 검수(`msg_498b1669589a`)로 별도 확인됨.
- 배경 영상·배경음악·효과음이 함께 있는 경우는 이번 입력에 없다.
