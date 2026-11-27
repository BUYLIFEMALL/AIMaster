# RealVisXL V5.0 · Animagine XL 4.0 데이터 격리 후보 (CC-MUSIC-01 Claude-music, 2026-11-28)

- 지시: Master msg_21945c1186bf
  - 두 모델 데이터만 별도 격리 모의 후보로 만듭니다.
  - RealVisXL 50단계·Karras, Animagine은 카드 설정, 크기는 1024만 씁니다.
  - 제외어(negative)·크기 버킷 변경은 이번에 넣지 않습니다.
  - 실기를 통과한 375efda5/78dfe39bb의 SDXL VAE 경로는 그대로 둡니다.
  - 공용 VAE와 지우기·재사용 회귀는 별도 설계 근거만 씁니다.
- 범위
  - 저장소 밖 격리 사본에서만 작업했습니다.
  - 다운로드·실제 그리기·버전 변경·공유 엔진 편집·배포는 하지 않았습니다.

## 산출물

- 패치: `free-music-studio/docs/patches/20261128-engine-sdxl-realvis-animagine-data.patch`
  - sha256 `4a988a5af1efb5d71d8f45ccfa1181c65c293f0b88fc1f98e762a67a2b307f69`
  - 기준: HEAD `5841e0d88`, 엔진 tree `375efda5f7f8b5bdf1172f59e3ed8af550897965`(78dfe39bb와 같음)
  - CR 0개, `git apply --check` 통과(읽기만)
- **결과 엔진 tree `495269a3c79a5c6ee542036e0b8a7c3fae35ca43`**
  - 새로 푼 기준 사본에 패치를 적용해 같은 트리가 다시 나오는 것을 확인했습니다.
- 바뀐 파일 3개

| 파일 | blob | 내용 |
|---|---|---|
| `src/imageArt.mjs` | `51b6374110a0` | `IMAGE_FAMILIES_V2` 끝에 두 계열 **데이터만** 추가. 함수·인자 코드는 바뀌지 않았습니다 |
| `tests/imageFamilies.test.mjs` | `04fdabc6936a` | `?families=all` 기대값만 3계열 → 5계열로 변경 |
| `tests/imageFamiliesSdxlData.test.mjs`(새 파일) | `2dbaf48f2b0c` | 시험 6개 |

- 버전은 바꾸지 않았습니다(`main.mjs` VERSION·`desktop` 그대로).

## 고정 데이터

| 칸 | RealVisXL V5.0 | Animagine XL 4.0 |
|---|---|---|
| 판 id | `realvisxl-v5:fp16` | `animagine-xl4:fp16` |
| 체크포인트 | `SG161222/RealVisXL_V5.0@ac93e0dda1f6d448cae19bbfab8c5e720a5e48bc` `RealVisXL_V5.0_fp16.safetensors` 6,938,065,488B sha256 `6a35a7855770ae9820a3c931d4964c3817b6d9e3c6f9c4dabb5b3a94e5643b80` | `cagliostrolab/animagine-xl-4.0@2b7c1b397761bf5bd3cc42e5b39ec99314a75a96` `animagine-xl-4.0.safetensors` 6,938,434,056B sha256 `1d5b43ff75b6ab598502d4c779d2fbfa3dceca51c60c3b609640a60772333916` |
| VAE | `madebyollin/sdxl-vae-fp16-fix@207b116d…` 334,641,162B sha256 `235745af…22bc6e1`, 폴더 `realvisxl-v5/` | 같은 파일, 폴더 `animagine-xl4/` |
| 라이선스·게이트 | CreativeML Open RAIL++-M(사용 제한 적용), `use: commercial`, 게이트 없음 | 같음 |
| 인자 | `--sampling-method dpm++2m --scheduler karras --cfg-scale 5 --steps 50` | `--sampling-method euler_a --cfg-scale 5 --steps 28`(스케줄러는 엔진 기본) |
| 크기 | 1024×1024만 | 1024×1024만 |
| 그래픽 메모리 | 최소 8, 권장 12(SDXL-Lightning 실측 5.6GiB, 같은 구조) | 같음 |

- 받을 양: 두 판 모두 체크포인트 + VAE로 약 7.27GB입니다. 그림 실행 파일이 아직 없으면 그만큼 더 받습니다.

## 시험 결과 (격리 사본, Node 26, 실제 0.9.1·78dfe39bb 코드로 되돌리기 시험)

- 엔진 시험 전체 **1,113개 중 실패 0개**, 건너뜀 27개(격리 사본 기준과 같음)
- 새 시험 6개(`imageFamiliesSdxlData.test.mjs`)
  1. 데이터: 두 판의 리비전 고정 두 파일·크기·sha256·카드 설정을 확인합니다. VAE는 계열마다 자기 폴더입니다.
  2. 인자: 두 판의 정확한 배열을 확인합니다. `--diffusion-model`·`--llm`·`-n`이 없어야 합니다.
  3. 기존 9판 불변
     - SDXL-Lightning 인자와 경로(`sdxl-lightning-4step/…`)가 78dfe39bb와 같습니다.
     - 판 순서는 새 판이 맨 뒤에만 붙습니다.
     - 기존 8판의 바이트 단위 비교는 기존 시험이 계속 맡습니다.
  4. 크기·추천
     - 1024²만 허용하고 1280×720은 거절합니다.
     - 자동 추천·판 미지정 작업에 새 판을 쓰지 않고, 직접 고르면 그 판으로 그립니다.
  5. 지우기
     - RealVisXL을 지우면 그 두 파일만 지워집니다.
     - SDXL-Lightning·Animagine 파일은 남습니다.
     - 새 판은 기본 판으로 정할 수 없습니다.
  6. 되돌리기
     - 0.9.1(`372040318`)과 78dfe39bb 둘 다 새 두 판 작업을 손상으로 보지 않습니다. 그래서 대기열을 닫지 않습니다.
     - 0.9.1은 그 작업만 안내문 때문에 실패합니다.
     - 78dfe39bb는 그 작업만 「이 엔진에 없는 그림 모델입니다」로 실패합니다. 모델 받기·그리기 전에 실패합니다.

## 모의 완료 조건 (Mac 독립 검수 기준으로 제안)

1. 기준 `5841e0d88`(엔진 tree 375efda5)에 패치 sha `4a988a5a…`를 적용합니다.
2. 결과 tree가 `495269a3c79a5c6ee542036e0b8a7c3fae35ca43`이고, 바뀐 경로는 위 3개뿐이어야 합니다.
3. `imageFamiliesSdxlData`·`imageFamilies`·`imageArt`·`scopedImage`·`engine090` 시험에서 실패 0, 되돌리기 시험은 건너뜀 0이어야 합니다(git이 있는 사본).
4. SDXL-Lightning의 VAE 경로·파일이 78dfe39bb와 같아야 합니다(Admin 실기 결과 유지).
5. 기존 화면 목록은 두 계열, `?families=all`은 다섯 계열이어야 합니다.

## 별도 설계 근거 — 공용 VAE (이번 후보에는 넣지 않음)

- **지우기는 이미 공유에 안전합니다.**
  - `remove(id)`는 남아 있는 다른 판이 쓰는 파일(`폴더/파일이름`)을 모아 두고, 그 목록에 없는 파일만 지웁니다(`imageArt.mjs` `remove`).
  - 그래서 세 SDXL 계열이 같은 `sdxl-vae/sdxl_vae.safetensors`를 가리켜도, 하나를 지울 때 남은 계열의 VAE는 남습니다.
- **재사용도 이미 지원합니다.**
  - `install(id)`는 `presentFiles`(이미 있는 `폴더/파일이름`)를 빼고 받습니다.
  - 그래서 공용 폴더로 바꾸면 두 번째 SDXL 계열부터는 VAE를 다시 받지 않습니다.
- **공용 폴더로 바꿀 때 생기는 일**
  1. SDXL-Lightning의 VAE 경로가 `sdxl-lightning-4step/` → `sdxl-vae/`로 바뀝니다. 이 줄과 인자 기대값을 고쳐야 하므로 375efda5 실기 결과와 트리가 달라져 재검수가 필요합니다.
  2. 이미 받은 사용자(지금은 Admin 시험 폴더뿐)는 옛 폴더에 VAE가 있어도 새 경로에서는 「없음」으로 보입니다. 그래서 한 번 다시 받거나, 옮기기 코드(옛 경로에 같은 sha 파일이 있으면 옮김)가 필요합니다.
  3. 시험할 것
     - 세 계열을 설치하고 하나를 지워도 공용 VAE가 남는지
     - 마지막 계열까지 지우면 공용 VAE도 지워지는지
     - 공용 VAE가 이미 있을 때 두 번째 계열을 설치하면 VAE를 받지 않는지
     - 옛 폴더를 옮기는지
- **추천 시점**: 0.9.2를 회원에게 공개하기 전에 하는 것이 가장 쌉니다. 공개 뒤에는 2번의 옮기기 코드가 꼭 있어야 합니다. 이번 지시대로 두 모델 후보와 분리해 Master 결정 뒤 따로 진행합니다.
- 절약 효과: 세 계열을 모두 받으면 약 0.67GB(VAE 두 번 분)를 아낄 수 있습니다.

## 비용

- 없음. 다운로드·그리기·빌드·배포·유료 호출 없음.
