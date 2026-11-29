# MOV-GIF-V4-RENDERER-FIX — 내 PC 렌더러 GIF: 녹화 중 크기가 바뀐 영상도 고른 길이 전부 + 비율 유지 (CC-MOVIE-01, 2026-11-29)

- 지시: Orca `task_79c4cdc07fa8`(검토·수용 CX-MASTER-01). 근거: `.ai/results/MOV-GIF-V4-SHORT-OUTPUT-DIAG-CC-MOVIE-01.md`.
- 상태: 처음에는 검수용으로 미커밋 → **2026-11-29 주인님 지시(「남은 작업 순서대로 진행해」)로 커밋**(작업 트리 = 패치 `f752ed60…` 역적용 확인, 재시험 59/59·tsc 0). 렌더러 새 판 배포는 아직(아래 §3). 버전·ZIP·`public/downloads`·설치·빌드·DB·배포·외부 호출 0. 주인님 녹화 영상은 저장소에 넣지 않음.
- 시작 전 확인: 허용 파일 7개 `git status` 깨끗, 점유표 2114줄에 이 작업 등록, `node scripts/apply-source-notice.mjs --check video-to-gif` → 고칠 곳 0(고지 수정 없음).

## 1. 바뀐 파일 (허용 범위만)

| 파일 | 내용 | SHA-256(작업 트리) |
|---|---|---|
| `video-to-gif/lib/localRenderer.ts` | `EncodeParams`에 선택 값 `canvasHeight` 추가(설명 주석). 옛 렌더러는 모르는 값을 무시 | `338c9300…2831` |
| `video-to-gif/components/ConverterWorkspace.tsx` | `convertLocal` 사다리 단계마다 `gifCanvas(outWidth, job.dims)`(브라우저 경로와 같은 첫 장면 기준 캔버스)를 계산해 `canvasHeight`로 보냄(8192 이하일 때) | `7a9c1f58…666f` |
| `video-to-gif/components/ScreenRecorder.tsx` | 82줄 안내: 「`${seconds}초 녹화본을 대기열에 넣었습니다. 아래 대기열에서 구간을 고른 뒤, 오른쪽(창이 좁으면 아래쪽) 설정 칸 맨 아래 「초고속 렌더 시작」을 누르면 변환됩니다.`」 — 실제 버튼 `ConverterWorkspace.tsx` 1225줄 `초고속 렌더 시작 (N개 대기)`, 오른쪽 `<aside>`(`lg:grid-cols-[1fr_340px]`, 좁으면 아래로) 맨 아래 | `93c961c8…28c3` |
| `video-to-gif/local-renderer/host/host.ps1` | `canvasHeight` 검증(정수 1~8192, `Test-Num`), 값이 있으면 `-reinit_filter 0` + `scale=w='if(lte(round(W*ih/iw)\,H)\,W\,round(H*iw/ih))':h='…':flags=lanczos:eval=frame,format=bgra,pad=W:H:(ow-iw)/2:(oh-ih)/2:eval=frame` | `1229182d…b3b6` |
| `video-to-gif/local-renderer/host/host.pl` | 같은 검증(`num_in` + 정수)·같은 필터·같은 `-reinit_filter 0` | `e1242dfe…e4c` |
| `video-to-gif/local-renderer/test/gif-canvas-matrix.mjs`(새) | 합성 크기 변화 영상 시험(아래 §2) | `69cddae5…c60f` |
| `video-to-gif/docs/IMPROVEMENTS.md` | 맨 위 「미배포 · 검수 대기」 한 줄 | `d2943117…3005` |

패치: `D:/PDS/_tmp/mov-gif-v4-renderer-fix/renderer-fix.patch`(239줄, SHA-256 `f752ed60e838aca1b6fb93fdf9d241da3808783e37694fc8a74d323b4565fde1`, 새 시험 파일 포함). 공용 스테이징은 건드리지 않음(`git add -N` 등 0).

### 설계 판단 — `canvasHeight`가 없을 때는 예전 명령 그대로

첫 시험에서 캔버스 없이 `-reinit_filter 0`만 넣으면, 크기가 바뀌는 합성 영상에서 두 렌더러 모두 ffmpeg가 `Error requesting a frame from the filtergraph: Invalid argument`로 실패했다(고치기 전에는 짧게라도 결과가 나옴 → 더 나빠짐). 그래서 `-reinit_filter 0`은 캔버스 필터와 **함께일 때만** 쓴다. 새 화면은 첫 장면 크기(`job.dims`)를 알면 항상 `canvasHeight`를 보내므로 실제 동작은 고쳐지고, 크기를 모르는 드문 경우와 옛 화면은 예전과 바이트 동일.

## 2. 시험

| 시험 | 결과 |
|---|---|
| `PL_FFMPEG=<ffmpeg> node video-to-gif/local-renderer/test/gif-canvas-matrix.mjs both` — 합성 VP9 WebM(임시 폴더, 640×480 2초 → 960×540 2초 → 360×640 2초, 크기 변화 확인 출력 `640,480 → 960,540 → 360,640`) | **12/12 통과**. 기준(고치기 전 명령): 40장면 2초. ps1·pl 각각: 캔버스 320×240 → **120장면 6초 320×240**, 세로 구간(장면 100) 왼쪽 60px 밝기 **0**(검은 여백)·가운데 128(화면) = 비율 유지 / 캔버스 없음 → 40장면 2초(기준과 같음 = 옛 동작 그대로) / 거절 4종(0, 240.5, 8193, `"240 -f null"`) 모두 `bad params` |
| 크기 고정 영상 회귀: `samples/silent.mp4`(1280×720), ps1 encode 320px·3초, 캔버스 없음 vs `canvasHeight:180` | **바이트 동일**(SHA-256 앞 16자 `b2cd2fd45d8b8ba5` 둘 다) |
| 진단 원본(주인님 녹화 WebM 사본, scratchpad에만, 저장소 반입 0)을 고친 렌더러로: width 336·fps 40·colors 256·duration 15·canvasHeight 259 | ps1 **596장면 14.91초 336×259**, pl **596장면 14.91초 336×259**(고치기 전 실기 168장면 4.21초) |
| `cd video-to-gif && npm test` | 59/59 통과 |
| `npx tsc --noEmit -p .`(video-to-gif) | 0 |

실행하지 않은 것: 맥미니 실기(`host.pl`은 Windows Git의 msys perl 5.38 + `PL_FFMPEG`로만 실행), 실제 확장·Native Messaging 설치본 경유 실화면 변환, 렌더러 설치 ZIP 생성, 기존 `video-matrix.mjs`·`loop-matrix.mjs`(GIF 외 명령은 안 바뀜), 화면 문구의 브라우저 표시 확인.

## 3. 반영에 필요한 것 (범위 밖, Master 판단)

- 회원 PC에는 **렌더러 새 판**이 나가야 효과가 있다(호스트 `hostVersion` 1.30 그대로, `public/downloads/local-renderer/*`·`version.json`·확장 묶음). 옛 렌더러 + 새 화면은 `canvasHeight`를 무시해 예전처럼 짧게 나온다(오류는 없음). 렌더러 릴리스는 N1·M4 묶음과의 순서 결정 뒤.
- 독립 검수 제안: MacMini Codex-test가 실제 맥에서 `gif-canvas-matrix.mjs pl`, Windows Codex-test가 `ps1` + 실제 확장 경유 1회.

비용: 없음.
