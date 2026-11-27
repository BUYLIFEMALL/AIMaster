# RealVisXL V5.0 · Animagine XL 4.0 — 같은 실행 방식(unet-ckpt) 다음 후보 읽기 준비 (CC-MUSIC-01 Claude-music, 2026-11-28)

- 지시: Master msg_4a8278c8a00d 후반부입니다. 「같은 실행 구조의 RealVisXL·Animagine 후보는 정확 라이선스/리비전/해시·모의 인수 조건을 읽기로 준비」하라는 내용입니다.
- 범위: 읽기만 했습니다. 엔진 코드 수정·다운로드·그리기는 하지 않았습니다.
- 근거
  - Codex-test 데이터셋 `.ai/results/FREE-IMAGE-LOCAL-MODEL-DATASET-CODEX-TEST.json`(id `realvisxl`, `animagine-xl4`, kind `sd_single`)
  - Hugging Face 공개 API `paths-info`(고정 리비전의 LFS sha256)와 고정 리비전의 모델 카드 README
  - 고정판 sd.cpp `1b0ba10`의 `src/stable-diffusion.cpp` 이름 목록(`euler_a`·`dpm++2m`·`karras`·`sgm_uniform` 있음)
- 기준 엔진: 78dfe39bb(tree `375efda5`). 이미 있는 `kind: "unet-ckpt"` 규칙에 데이터만 더하면 됩니다.

## 고정 값

| 항목 | RealVisXL V5.0 | Animagine XL 4.0 |
|---|---|---|
| 저장소@리비전 | `SG161222/RealVisXL_V5.0@ac93e0dda1f6d448cae19bbfab8c5e720a5e48bc` | `cagliostrolab/animagine-xl-4.0@2b7c1b397761bf5bd3cc42e5b39ec99314a75a96` |
| 체크포인트 파일 | `RealVisXL_V5.0_fp16.safetensors` | `animagine-xl-4.0.safetensors` |
| 크기 | 6,938,065,488B | 6,938,434,056B |
| sha256 | `6a35a7855770ae9820a3c931d4964c3817b6d9e3c6f9c4dabb5b3a94e5643b80` | `1d5b43ff75b6ab598502d4c779d2fbfa3dceca51c60c3b609640a60772333916` |
| 라이선스 | CreativeML Open RAIL++-M(SDXL 원문 그대로), 사용 제한·재배포 고지 | 같음. 카드에 「상업 사용 허용, 라이선스 사본·변경 표시·고지 유지」 명시 |
| 게이트 | 없음(`gated: false`) | 없음(`gated: false`) |
| `use` | `commercial`(사용 제한 적용) | `commercial`(사용 제한 적용) |
| 카드 권장 샘플러 | DPM++ SDE Karras 30+ **또는** DPM++ 2M Karras 50+ | Euler a |
| 카드 권장 단계·CFG | 위 단계, CFG는 카드에 없음 | 28단계(25~28), CFG 5(4~7) |
| 카드 권장 크기 | (SDXL 기본) | 1024×1024, 1216×832, 832×1216 등 SDXL 버킷 |
| 설명문 방식 | 자연어 | 태그(`1girl, …, masterpiece, high score, great score, absurdres`) |

- 고정판 sd.cpp에는 DPM++ **SDE**가 없으므로 RealVisXL은 `dpm++2m` + `karras`를 씁니다.

## 데이터 초안 (`IMAGE_FAMILIES_V2`에 추가할 값 — 아직 넣지 않음)

| 칸 | RealVisXL V5.0 | Animagine XL 4.0 |
|---|---|---|
| id | `realvisxl-v5` | `animagine-xl4` |
| 판 id | `realvisxl-v5:fp16` | `animagine-xl4:fp16` |
| kind / tier | `unet-ckpt` / 2 | `unet-ckpt` / 2 |
| sampler / scheduler | `dpm++2m` / `karras` | `euler_a` / 없음(엔진 기본 `discrete`) |
| steps / cfgScale | 50(카드값, 결정 2 참조) / 5(일반값, 카드 미기재) | 28 / 5 |
| sizes | `[1024×1024]` | `[1024×1024]` |
| VAE | fp16-fix 공유(결정 1) | fp16-fix 공유(결정 1) |
| minVram / recVram | 8 / 12(SDXL-Lightning 실측 5.6GiB, 같은 구조) | 8 / 12 |

## 모의 인수 조건 (데이터 추가 패치를 만들 때 시험으로 고정할 것)

1. 기존 8판과 SDXL-Lightning 판의 인자 배열이 78dfe39bb와 바이트 단위로 같아야 합니다.
2. 두 새 판의 인자는 아래 배열과 같아야 합니다(seed 7, 1024² 예시).
   - RealVisXL: `-m realvisxl-v5/RealVisXL_V5.0_fp16.safetensors --vae <공유 VAE> -p <설명> --sampling-method dpm++2m --scheduler karras --cfg-scale 5 --steps 50 -W 1024 -H 1024 --offload-to-cpu --diffusion-fa -s 7 -o <출력>`
   - Animagine: `-m animagine-xl4/animagine-xl-4.0.safetensors --vae <공유 VAE> -p <설명> --sampling-method euler_a --cfg-scale 5 --steps 28 -W 1024 -H 1024 --offload-to-cpu --diffusion-fa -s 7 -o <출력>`
3. 파일 주소는 `resolve/<40자리 리비전>`이고, 크기·sha256은 위 표와 같아야 합니다.
4. 기존 화면용 목록(`/image-models`, `?families=all` 없는 범위 목록, 기존 출처)에는 여전히 두 계열만 나와야 합니다.
5. `?families=all`에는 다섯 계열이 순서대로 나오고, 새 계열마다 `tier·kind·use·sizes`가 있어야 합니다.
6. 자동 추천·판 미지정 작업·기본 판 지정에 세 새 계열이 쓰이지 않아야 합니다.
7. 되돌리기 시험(실제 0.9.1 코드)에서 세 새 판 작업 모두 대기열을 닫지 않고 그 작업만 실패해야 합니다.
8. 1280×720 요청은 세 새 판 모두 접수 단계에서 400이어야 합니다.

## Master 결정이 필요한 것

1. **VAE를 공유할지**
   - 지금 SDXL-Lightning VAE는 `sdxl-lightning-4step/` 폴더에 있습니다. 그대로 두면 계열마다 같은 VAE(334,641,162B)를 다시 받습니다.
   - 안 A: 그대로 둡니다. 검수 트리를 바꾸지 않고, 계열당 약 0.33GB가 더 듭니다.
   - **안 B(추천)**: 0.9.2 공개 전에 SDXL VAE 폴더를 공용 `sdxl-vae/`로 바꿉니다. 아직 회원 설치가 없어 지금이 가장 쌉니다. 공개 뒤에는 폴더 구조가 고정돼 옮기기 코드가 필요합니다.
     - 단점: 375efda5에서 한 줄(폴더 이름)과 시험 기대값이 바뀌어 Mac 재검수가 필요합니다. Admin 시험 폴더의 SDXL 파일은 다시 받거나 옮겨야 합니다.
2. **RealVisXL 단계 수**
   - 카드값은 50단계입니다. SDXL-Lightning 4단계가 9.9초였으니 대략 수십 초가 예상되며, 실기로 확인해야 합니다.
   - 안: 50(카드값, 품질 우선) 또는 30(속도 절충, 카드 권장 밖).
   - 추천: 50으로 첫 실기를 하고, 시간이 길면 30과 나란히 비교합니다.
3. **제외어(negative prompt) 칸을 넣을지**
   - 두 카드 모두 제외어를 권합니다. 지금 엔진은 `-n`을 넘기지 않습니다.
   - `unet-ckpt` 계열에만 선택 칸 `negative`를 두면 기존 계열 인자는 그대로입니다.
   - 추천: 첫 실기는 제외어 없이 하고, 품질을 본 뒤 판단합니다.
4. **크기 확장**
   - 지금 엔진 허용 크기(1280×720·720×1280)는 SDXL 버킷이 아닙니다.
   - 세 SDXL 계열은 우선 1024²만 허용합니다. SDXL 버킷(1344×768 등)을 열려면 `IMAGE_SIZES`와 웹을 함께 바꿔야 하므로 별도 일로 둡니다.

## 비용

- 없음. 공개 API·모델 카드 읽기만 했습니다(인증 없음, 다운로드 없음).
