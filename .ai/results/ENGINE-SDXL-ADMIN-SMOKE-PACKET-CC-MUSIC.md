# ENGINE-SDXL-ADMIN-SMOKE-PACKET — SDXL-Lightning Admin PC 실기 준비 묶음 (CC-MUSIC-01 Claude-music, 2026-11-28)

- 지시: Master msg_cdb8785758f1.
  - Mac 독립 검수 97/97과 0.9.1 되돌리기 모의를 수용했다는 회신입니다.
  - 검수한 엔진 트리 `375efda5f7f8b5bdf1172f59e3ed8af550897965`를 Admin PC에서 기존 설치·회원 작업을 건드리지 않고 실행할 수 있게 준비하라는 지시입니다.
- 범위
  - 준비와 무료 단계 시험만 했습니다.
  - 다운로드·설치·실제 그리기·버전 전환·운영 빌드·배포는 하지 않았습니다.
  - Admin 실제 렌더 범위는 Master가 배정합니다.

## 묶음 파일 (`free-music-studio/docs/smoke/20261128-sdxl-admin/`)

| 파일 | 하는 일 |
|---|---|
| `make-bundle.ps1` | 저장소는 읽기만 합니다. 기준 커밋 `1aad180b9`의 엔진을 `git archive`로 꺼냅니다. 패치(sha256 `366c4917…`)를 확인하고 적용합니다. **트리 해시가 `375efda5…`와 같을 때만 `BUNDLE_OK`**를 냅니다. 쓰는 곳은 `-Out` 폴더뿐이고, npm·빌드·네트워크는 쓰지 않습니다 |
| `sdxl-smoke.mjs` | 번들의 그림 기능(`createImageArt`)만 직접 부릅니다. **연결 문(포트 47821)·음악 엔진·짝짓기·대기열을 켜지 않으므로** 설치된 엔진과 포트·폴더가 겹치지 않습니다 |

- 시험 도구가 시작 전에 확인하는 것
  1. 번들 핵심 4파일의 git blob이 검수한 값과 같은지 봅니다(`imageArt 46833cd96b35`, `gateway 56d0871d9657`, `security 287bc0840d8d`, `main 69fb127b8676`). 다르면 멈춥니다.
  2. `--data`가 설치된 엔진 폴더(`%LOCALAPPDATA%\FreeMusicEngine`)나 그 하위이면 거절합니다. 폴더를 만들기 전에 판정합니다.
  3. `--data`가 비어 있거나 이 도구가 만든 폴더(`.sdxl-smoke-owned` 표시)일 때만 진행합니다.
  4. 모든 파일은 `--data\engines\image-sdcpp\` 아래에만 씁니다.

## Admin PC 실행 순서 (배정 뒤)

```powershell
# 1. 묶음 만들기 (저장소 읽기만, 무료)
powershell -ExecutionPolicy Bypass -File "\\GT1_MEGA\d\Antigravity\AIMaster\free-music-studio\docs\smoke\20261128-sdxl-admin\make-bundle.ps1" -Repo "\\GT1_MEGA\d\Antigravity\AIMaster" -Out "C:\FMS-SDXL-SMOKE"
#    → BUNDLE_OK tree=375efda5f7f8b5bdf1172f59e3ed8af550897965

# 2. 무료 확인 3단계 (네트워크·그래픽카드 안 씀)
$T = "\\GT1_MEGA\d\Antigravity\AIMaster\free-music-studio\docs\smoke\20261128-sdxl-admin\sdxl-smoke.mjs"
$E = "C:\FMS-SDXL-SMOKE\bundle\free-music-studio\engine"
node $T plan   --engine $E --data "C:\FMS-SDXL-SMOKE\data"
node $T legacy --engine $E --data "C:\FMS-SDXL-SMOKE\data"
node $T reject --engine $E --data "C:\FMS-SDXL-SMOKE\data"

# 3. 내려받기 (Master 배정 뒤, 약 7.3GB + 그림 실행 파일)
node $T install --engine $E --data "C:\FMS-SDXL-SMOKE\data"

# 4. 한 장 그리기 (Master 배정 뒤)
node $T render  --engine $E --data "C:\FMS-SDXL-SMOKE\data"
```

- 끝내는 방법: 각 단계는 끝나면 스스로 끝납니다. 도중에 멈추려면 Ctrl+C를 누르면 그림 도구도 함께 멈춥니다.
- 정리: `C:\FMS-SDXL-SMOKE` 폴더를 지우면 끝입니다. 설치된 엔진·레지스트리·자동 실행은 건드리지 않습니다.
- 필요한 것: Node 20 이상(`node -v`), git, `tar.exe`(윈도우 기본). 설치할 패키지는 없습니다(엔진 `package.json`에 의존 패키지가 없음).
- 설치된 엔진(0.9.1)은 켜 둔 채로 해도 됩니다. 다만 그래픽 메모리 측정이 정확하려면 그 시간에 음악 생성 작업이 없어야 합니다. 측정은 시작 시점과의 차이로 잽니다.

## 고정 파일 (모두 SHA-256 확인 후 사용)

| 구분 | 파일 | 크기 | sha256 |
|---|---|---|---|
| 그림 실행 파일 (NVIDIA) | `sd-master-1b0ba10-bin-win-cuda12-x64.zip` + `cudart-sd-bin-win-cu12-x64.zip` | 337,974,452 + 563,452,046 | `144b9631…65d69` / `fe203668…0f38d` |
| 그림 실행 파일 (AMD·Arc) | `sd-master-1b0ba10-bin-win-vulkan-x64.zip` | 30,123,908 | `9e8b9baf…09725` |
| 그림 실행 파일 (CPU) | `sd-master-1b0ba10-bin-win-cpu-x64.zip` | 17,543,461 | `39c2ea1c…db6fb` |
| 체크포인트 | `ByteDance/SDXL-Lightning@c9a24f48…` `sdxl_lightning_4step.safetensors` | 6,938,040,682 | `e0d996ee0013e79d9d3561f50fcafb9a17e3ff07b780358e3b66d67932c4d490` |
| VAE | `madebyollin/sdxl-vae-fp16-fix@207b116d…` `sdxl_vae.safetensors` | 334,641,162 | `235745af8d86bf4a4c1b5b4f529868b37019a10f7c0b2e79ad0abca3a22bc6e1` |

- 실행 파일은 0.9.1과 같은 고정판(`master-956-1b0ba10`)입니다. 장비에 맞는 것 하나만 받습니다(NVIDIA는 두 파일).

## 합격 조건

| 단계 | 합격 |
|---|---|
| 묶음 | `BUNDLE_OK tree=375efda5…` |
| plan | `ok:true`. 장비 판정(`build`)·SDXL `status`·`downloadBytes`·여유 용량을 기록합니다. 여유 용량이 8GB 이상이어야 합니다. `unavailable`이면 install로 가지 않습니다 |
| legacy | `ok:true`. 기존 화면 목록 = `z-image-turbo,flux2-klein-4b`, 기존 8판, `argsSameAs091:true` |
| reject | `ok:true`, 「이 그림 모델이 그릴 수 없는 크기입니다.」(그래픽카드 사용 없음) |
| install | `ok:true`, `installed`에 `sdxl-lightning-4step:fp16`. SHA 불일치면 엔진이 스스로 실패합니다 |
| render | `ok:true`. PNG `dims` 1024×1024, `result.seconds`·`result.vramPeakGb`(NVIDIA일 때) 기록. 사람이 PNG를 눈으로 보고 품질을 판정합니다 |
| 구버전 안전 | 설치된 0.9.1 엔진이 시험 전후로 그대로입니다(버전·준비됨 상태, `%LOCALAPPDATA%\FreeMusicEngine` 미변경). 되돌리기 시 대기열 안전은 Mac 모의(97/97)와 제 1,107/0으로 확인했습니다 |

## 이 PC(GT1, Intel Arc)에서 무료 단계 직접 시험 결과

- `make-bundle.ps1`(`-Repo D:\AIMaster`, 저장소 밖 출력): `BUNDLE_OK tree=375efda5f7f8b5bdf1172f59e3ed8af550897965`
- plan: `ok:true`, `build: win-vulkan`
  - SDXL `status: slow`. 그래픽 메모리 크기를 알 수 없어 4GB로 본 결과입니다.
  - `downloadBytes` 7,302,805,752입니다.
- legacy: `ok:true`(두 계열, 8판, `argsSameAs091: true`)
- reject: `ok:true`(「이 그림 모델이 그릴 수 없는 크기입니다.」)
- 금지 폴더(`%LOCALAPPDATA%\FreeMusicEngine\x`): `DATA_DIR_FORBIDDEN`. 폴더는 만들지 않았습니다.
- 시험 폴더는 저장소 밖 임시 폴더에만 만들었고, 시험 뒤 지웠습니다.

## 남은 일

- Master 배정 뒤 Admin PC에서 install·render를 합니다. GT1 Intel Arc는 「느림」 판정이라 품질 비교용 보조로만 씁니다.
- 실기 통과 뒤 버전 0.9.2 커밋 → 설치판 → 무료이미지 웹 연결(Claude-ebiz W1~W5) 순서입니다.

## 비용

- 없음. 다운로드·그리기·빌드·배포·유료 호출 없음.

## Admin PC 첫 실기 결과 (Admin msg_31b004c81477, 2026-11-28) — 통과

- 묶음과 시험 도구의 SHA가 일치했고, 무료 단계 plan·legacy·reject 3개가 모두 통과했습니다.
- 설치는 한 번에 145초 걸렸습니다.
  - 받은 합계는 8,174,108,342B입니다. 그중 모델·VAE가 7,272,681,844B이고, 나머지는 CUDA 그림 실행 파일 `1b0ba10`입니다.
  - 두 가중치의 SHA를 다시 대조했고 일치했습니다.
- 그림 1장
  - 1024×1024 PNG, 2,048,643B, sha256 `1971ee713464414a5a16ac748c27c56491181c206b88845cbaf83af14b530fc2`
  - seed 20261128, 4단계 중 4단계 완료, **9.9초**
  - 그래픽 메모리 최대 증가량 **5.6GiB**(RTX 5080, 그리기 직전 여유 12,141MiB)
  - 화면으로 호숫가 오두막과 물 반사를 확인했습니다.
- 구버전 안전
  - 설치된 엔진(포트 47821, PID 28508, 0.9.1)의 준비됨·연결됨·CUDA 상태가 시험 전후로 같았습니다.
  - 두 대기열 모두 진행·대기 0이었습니다.
- 추가 그리기, 기존 설치 변경, 운영·유료 작업은 없었습니다.

### 실기에서 얻은 개선 후보 (채택 전)

- 최소 그래픽 메모리 값 `minVramGB: 8`은 자리 값이었습니다. 실측 최대 증가량이 5.6GiB이므로, 다른 장비 측정을 한 번 더 한 뒤 6~8GB 사이로 조정할지 정합니다.
- NVIDIA 첫 설치는 실행 파일을 포함해 약 8.2GB로 보입니다(화면 표시는 엔진 값을 그대로 쓰므로 정상).
