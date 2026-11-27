# ENGINE-REALVIS-ADMIN-SMOKE-PACKET — RealVisXL V5.0 한 모델 Admin PC 실기 준비 묶음 (CC-MUSIC-01 Claude-music, 2026-11-28)

- 지시: Master msg_d85e6aa8bb74
  - Admin용 RealVisXL 한 모델만 먼저 준비합니다.
  - 기존 폴더나 `.git`을 지우지 않는 Git archive 방식으로 만들고, 드라이버는 바꾸지 않습니다.
  - 고정 SHA·그리기 조건·RTX 사전 확인을 넣고, 기존 엔진을 보존합니다.
- 범위
  - 다운로드·그리기·운영 실행은 하지 않았습니다.
  - 새 두 모델은 공유 엔진에 넣지 않았습니다. 출시 후보는 78dfe39bb(tree 375efda5) 그대로입니다.
  - VAE 공유 경로 변경과 Animagine 실기는 별도 후속입니다.

## 묶음 파일 (`free-music-studio/docs/smoke/20261128-realvis-admin/`)

| 파일 | 하는 일 |
|---|---|
| `make-bundle.ps1` | 아래 「묶음 만드는 순서」를 따릅니다. 끝나면 `BUNDLE_OK files=172 tree=495269a3…`를 냅니다 |
| `tree-495269a3.blobs.txt` | 검수 트리 495269a3의 파일 172개 `blob 경로` 목록(Mac 70/70 통과 트리와 같음) |
| `realvis-smoke.mjs` | 번들의 그림 기능만 직접 부릅니다. 연결 문 47821·음악 엔진·짝짓기·대기열을 켜지 않으므로 설치된 0.9.1과 겹치지 않습니다. 아무것도 지우지 않습니다 |

- 묶음 만드는 순서(`make-bundle.ps1`)
  1. `-Out` 폴더가 이미 있으면 거절합니다.
  2. 패치 sha256(`4a988a5a…`)을 확인합니다.
  3. 기준 `78dfe39bb`의 엔진을 `git archive --format=zip`으로 꺼내 풉니다. 이때 `core.autocrlf=false`로 바이트를 LF 그대로 둡니다.
  4. 저장소 밖에서 `git apply`로 패치를 적용합니다(저장소를 만들지 않고 patch처럼 적용).
  5. 모든 파일을 해시 목록과 대조합니다. 목록에 없는 파일, 빠진 파일, 해시가 다른 파일이 하나라도 있으면 거절합니다.

- 지키는 것: 저장소는 읽기만 하고, `.git`은 만들지도 지우지도 않으며, 어떤 파일도 지우지 않습니다. 기준 zip도 `-Out` 안에 남겨 둡니다.

## Admin PC 실행 순서 (Master 배정 뒤)

```powershell
$R = "\\GT1_MEGA\d\Antigravity\AIMaster"
$P = "$R\free-music-studio\docs\smoke\20261128-realvis-admin"
powershell -ExecutionPolicy Bypass -File "$P\make-bundle.ps1" -Repo $R -Out "C:\FMS-REALVIS-SMOKE"
#  → BUNDLE_OK files=172 tree=495269a3c79a5c6ee542036e0b8a7c3fae35ca43
$E = "C:\FMS-REALVIS-SMOKE\bundle\free-music-studio\engine"
$D = "C:\FMS-REALVIS-SMOKE\data"
node "$P\realvis-smoke.mjs" plan    --engine $E --data $D   # 무료: 사전 확인 pass 여부
node "$P\realvis-smoke.mjs" legacy  --engine $E --data $D   # 무료
node "$P\realvis-smoke.mjs" reject  --engine $E --data $D   # 무료
node "$P\realvis-smoke.mjs" install --engine $E --data $D   # 배정 뒤: 사전 확인 통과 때만 내려받음
node "$P\realvis-smoke.mjs" render  --engine $E --data $D   # 배정 뒤: 1024² 한 장
```

- 끝내기: 각 단계는 스스로 끝납니다. 도중에는 Ctrl+C를 누르면 그림 도구도 같이 멈춥니다.
- 정리: 사람이 `C:\FMS-REALVIS-SMOKE`를 지우면 됩니다. 도구는 지우지 않습니다.
- 필요한 것: Node 20 이상, git, PowerShell 5.1의 `Expand-Archive`.
- 설치된 엔진(0.9.1)은 켜 둔 채로 둡니다. 그래픽 메모리를 정확히 재려면 그 시간에 음악·그림 작업이 없어야 합니다.

## RTX 사전 확인 (`plan`이 출력, `install`은 통과 때만 진행)

| 항목 | 조건 |
|---|---|
| `nvidia` | 그래픽카드 이름에 NVIDIA와 RTX가 있음 |
| `cudaBuild` | 엔진 판정이 `win-cuda12` |
| `vram` | 그래픽 메모리 8GB 이상 |
| `disk` | 시험 폴더 드라이브 여유 9GB 이상(체크포인트 6.94 + VAE 0.33 + CUDA 실행 파일 약 0.9 + 여유) |

## 고정 파일 (엔진이 SHA-256을 확인한 뒤 사용)

| 구분 | 파일 | 크기 | sha256 |
|---|---|---|---|
| 그림 실행 파일 | `sd-master-1b0ba10-bin-win-cuda12-x64.zip` + `cudart-sd-bin-win-cu12-x64.zip` | 337,974,452 + 563,452,046 | `144b9631…65d69` / `fe203668…0f38d` |
| 체크포인트 | `SG161222/RealVisXL_V5.0@ac93e0dda1f6d448cae19bbfab8c5e720a5e48bc` `RealVisXL_V5.0_fp16.safetensors` | 6,938,065,488 | `6a35a7855770ae9820a3c931d4964c3817b6d9e3c6f9c4dabb5b3a94e5643b80` |
| VAE(폴더 `realvisxl-v5/`) | `madebyollin/sdxl-vae-fp16-fix@207b116dae70ace3637169f1ddd2434b91b3a8cd` `sdxl_vae.safetensors` | 334,641,162 | `235745af8d86bf4a4c1b5b4f529868b37019a10f7c0b2e79ad0abca3a22bc6e1` |

- 라이선스: CreativeML Open RAIL++-M(사용 제한 적용), 상업 가능, 게이트 없음.

## 그리기 조건

- 1024×1024, 50단계, `--sampling-method dpm++2m --scheduler karras --cfg-scale 5`, seed 20261128
- 기본 설명문: 한국인 인물 사실 사진입니다(인물 묘사 기본 원칙). `--prompt`로 바꿀 수 있습니다.
- 제외어 없음, 크기 버킷 없음(지시대로)

## 합격 조건

| 단계 | 합격 |
|---|---|
| 묶음 | `BUNDLE_OK files=172 tree=495269a3…` |
| plan | `ok:true`, `precheck.pass:true`. 아니면 install로 가지 않습니다 |
| legacy | `ok:true`(기존 두 계열, 8판, `argsSameAs091`, `sdxlLightningArgsSame`) |
| reject | `ok:true`(「이 그림 모델이 그릴 수 없는 크기입니다.」) |
| install | `ok:true`, `installed`에 `realvisxl-v5:fp16` |
| render | `ok:true`, PNG 1024×1024. `result.seconds`·`result.vramPeakGb`를 기록하고, 사람이 눈으로 품질을 판정합니다 |
| 기존 엔진 보존 | 47821 엔진의 PID·버전 0.9.1·준비됨·연결됨이 시험 전후로 같고, `%LOCALAPPDATA%\FreeMusicEngine`는 바뀌지 않습니다. 두 대기열은 진행·대기 0입니다 |

## 이 PC(GT1, Intel Arc)에서 직접 시험한 것

- `make-bundle.ps1`
  - 첫 시도: 패치가 맞지 않았습니다. `git archive`가 저장소의 줄 끝 설정 때문에 CRLF로 썼기 때문이고, `-c core.autocrlf=false`로 고쳤습니다.
  - 두 번째 시도: 해시 대조에서 경로가 잘못 잘렸습니다. 8.3 짧은 경로 때문이고, 실제 전체 경로로 고쳤습니다.
  - 고친 뒤 결과: `BUNDLE_OK files=172 tree=495269a3…`, `.git` 없음
  - 같은 `-Out`으로 다시 실행하면 `OUT_EXISTS`로 거절했습니다.
- plan
  - `ok:true`, `precheck.pass:false`(nvidia·cudaBuild·vram false, disk true)
  - 판정: `win-vulkan`, RealVisXL `slow`, 받을 양 7,302,830,558B, 50단계·dpm++2m·karras
- legacy: `ok:true`, reject: `ok:true`
- install: `PRECHECK_FAILED`로 멈췄습니다. 내려받기는 0입니다.
- 시험 폴더는 저장소 밖 임시 폴더에만 만들었습니다.

## 비용

- 없음. 다운로드·그리기·빌드·배포·유료 호출 없음.
