# ENGINE-IMAGE-MODEL-FAMILY-CONTRACT — 그림 모델 계열 데이터 규칙 + SDXL-Lightning 첫 격리 후보 (CC-MUSIC-01 Claude-music, 2026-11-28)

- 지시: Master msg_4acd454ca805. 이어받은 근거는 4d87543a1(새 모델 사전 점검)과 6b18217d4입니다.
- 범위: 설계와 격리 모의 시험만 했습니다.
  - 모델 설치·다운로드·그리기, 공유 엔진 편집, 빌드·배포, 실제 API 호출은 하지 않았습니다.
  - 공유 작업 폴더의 엔진 코드는 그대로입니다.
- 결과: **후보 패치 완성. 격리 사본에서 엔진 시험 1,107개 중 실패 0개입니다**(건너뜀 27개는 기존과 같은 수).

## 산출물

- 패치: `free-music-studio/docs/patches/20261128-engine-092-image-family-contract.patch`
  - sha256 `366c4917aa926c182e2054cd16f7c022cd46cc12aa5c02b1195390afeee35a08`
  - 기준 커밋 `1aad180b9`(엔진 마지막 변경 `20e54be85` = 공개 0.9.1)
  - `git apply --check` 통과. 적용 결과는 시험한 트리와 내용이 같습니다(CR 0).
- 바뀐 파일 blob(앞 12자리)

| 파일 | blob |
|---|---|
| `src/imageArt.mjs` | `46833cd96b35` |
| `src/gateway.mjs` | `56d0871d9657` |
| `src/security.mjs` | `287bc0840d8d` |
| `src/main.mjs` | `69fb127b8676` |
| `tests/imageFamilies.test.mjs`(새 파일, 시험 11개) | `574646617ed7` |
| `tests/imageArt.test.mjs` | `79b48214a377` |
| `tests/scopedImage.test.mjs` | `3b4ec7334b9b` |

- 버전(`main.mjs` VERSION·`desktop/package.json`)은 올리지 않았습니다. 채택되면 0.9.2로 올리는 커밋에서 함께 바꿉니다.

## 계열 데이터 규칙 (새로 정한 칸)

| 칸 | 값 | 뜻 |
|---|---|---|
| `kind` | `diffusion-llm` | 본체 `--diffusion-model` + `--vae` + 글 이해 모델 `--llm`(기존 Z-Image·FLUX.2) |
| | `unet-ckpt` | 전체 체크포인트 `-m` + `--vae`(SDXL 계열, 글 인코더는 체크포인트 안) |
| | `t5`(예약) | `--diffusion-model` + `--vae` + `--t5xxl`(Chroma·PixArt 등). Codex-test 후보 데이터셋 결과를 받은 뒤 추가 |
| `tier` | 없음 / `2` | 없음 = 기존 계열(모든 화면) · 2 = 새 계열(기능 `image-families`를 확인하고 `?families=all`로 묻는 화면에만) |
| `sampler`·`scheduler` | 문자열 또는 없음 | 없으면 인자를 넘기지 않습니다(엔진 기본, 기존 계열 그대로) |
| `sizes` | 크기 목록 또는 없음 | 없으면 기존 허용 크기 3개 전부 |
| `use` | `commercial` / `personal` | `personal` = 비상업 가중치. 화면에 「개인용」 표시(W2) |
| 파일 주소 | `resolve/<40자리 리비전>` | 새 계열은 리비전을 고정합니다. 기존 계열은 `resolve/main` 그대로(주소 불변) |

## 계열별 인자

| 계열 | kind | 파일 | 인자 |
|---|---|---|---|
| Z-Image Turbo(기존 4판) | diffusion-llm | 본체·VAE·Qwen3 | 0.9.1과 **바이트 단위로 같은 배열**(시험으로 고정) |
| FLUX.2 klein 4B(기존 4판) | diffusion-llm | 본체·VAE·Qwen3 | 0.9.1과 바이트 단위로 같은 배열 |
| SDXL-Lightning 4-step `sdxl-lightning-4step:fp16`(새) | unet-ckpt | 체크포인트 + fp16-fix VAE | `-m <체크포인트> --vae <VAE> -p <설명> --sampling-method euler --scheduler sgm_uniform --cfg-scale 1 --steps 4 -W 1024 -H 1024 --offload-to-cpu --diffusion-fa -s <시드> -o <출력>` |

- SDXL-Lightning 파일(리비전 고정)
  - 체크포인트: `ByteDance/SDXL-Lightning@c9a24f48e1c025556787b0c58dd67a091ece2e44` `sdxl_lightning_4step.safetensors`, 6,938,040,682B, sha256 `e0d996ee…c4d490`. 라이선스 Open RAIL++-M(사용 제한 적용), 게이트 없음, `use: commercial`
  - VAE: `madebyollin/sdxl-vae-fp16-fix@207b116dae70ace3637169f1ddd2434b91b3a8cd` `sdxl_vae.safetensors`, 334,641,162B, sha256 `235745af…22bc6e1`. MIT, 게이트 없음
  - 최소 그래픽카드 8GB, 권장 12GB(자리 값, Admin 실기로 확인할 항목)
  - 크기는 1024×1024 정사각형만 허용합니다(W4). 1280×720 요청은 접수 단계에서 400입니다.
  - 77토큰 제한(W5)은 엔진이 자르지 않습니다. 설명문 길이 안내는 웹 몫입니다.

## 구 / 신 동작 규칙 비교

| 항목 | 0.9.1(구) | 후보 0.9.2(신) |
|---|---|---|
| 판 목록 `imageVariants()` | 8개 | 9개(기존 8 + SDXL 1). 기존 8개 값·순서 불변 |
| `GET /image-models`(기존 연결 문) | 두 계열 | **두 계열 그대로**(`legacyImageState`로 새 계열·설치·기본·추천 제외, 키 집합 불변) |
| 범위 `GET /image-models` | 두 계열 | 기본은 두 계열 그대로. `?families=all`일 때만 세 계열 + `tier·kind·use·sizes` |
| 기존 화면·출처(무료음악·이미지 자동화) | — | `?families=all`을 보내도 두 계열만 |
| 기능 표시 | … `queue-pause` | + `image-families` |
| 자동 추천·판 미지정 작업 | 기존 계열 | 새 계열은 **절대 쓰지 않음**(회원이 직접 고를 때만, W3) |
| 기본 판 지정 | 모든 판 | 새 계열은 거절(「새 그림 모델은 기본 판으로 정할 수 없습니다」) |
| 기존 대기열 그림 접수 | 판 저장 | 새 계열 판은 저장하지 않음(기본 판으로) |
| 범위 대기열 새 계열 작업 저장 | — | `{prompt: 안내문(ASCII 0자), promptV2: 영어 설명, variantKey: 판}` |
| 범위 대기열 기존 계열 작업 저장 | `{prompt, variantId, …}` | 그대로 |
| 저장 기록 검사 `isScopedArtJob` | 모르는 판 id면 손상 → 대기열 전체 닫힘 | 형식이 맞으면 기록 보존, 그 작업만 실행 때 「이 엔진에 없는 그림 모델입니다. 엔진을 최신으로 업데이트해 주세요.」. 형식이 깨진 판은 기존대로 손상 |

## 되돌리기(새 엔진 → 0.9.1) 안전성 — 모의 검증

- **새 엔진이 저장한 새 계열 작업을 0.9.1이 읽으면**
  - `isScopedArtJob` 통과 → 대기열을 닫지 않습니다(일반 큐·다른 그림 작업 계속).
  - 그 작업만 `runOnce` 첫 줄 `cleanArtPrompt(안내문)`에서 「영어 3단어」 오류로 실패합니다. 모델 받기·그리기 전이라 파일·그래픽카드를 쓰지 않습니다.
  - 기록은 지우지 않습니다(실패 기록으로 남음).
- 비교: 같은 작업을 `variantId`로 저장했다면 0.9.1은 대기열 전체를 닫았을 것입니다(시험으로 확인).
- 이 시험은 공개 0.9.1 커밋 `372040318`의 엔진 소스를 `git archive`로 꺼내 실제 옛 코드로 돌렸습니다(`FMS_OLD_ENGINE_GIT`, git이 없으면 건너뜀 — 이번에는 실제로 돌았습니다).
- 기본 판을 새 계열로 정하지 못하게 한 이유: 옛 엔진으로 되돌리면 모르는 기본 판 때문에 판 미지정 그림이 모두 실패하기 때문입니다.
- 남는 한계: 0.9.1에서 새 계열 파일(약 7.3GB)은 그대로 디스크에 남습니다. 0.9.1 화면에는 보이지 않으므로 지우려면 새 엔진으로 다시 올려 지워야 합니다.

## 새 시험 11개(`tests/imageFamilies.test.mjs`)

1. SDXL 데이터 규칙(두 파일·리비전·크기·해시·kind·sampler·scheduler·use), 기존 계열엔 새 칸 없음
2. 기존 8판 인자 = 0.9.1 배열(바이트 단위), SDXL 인자 배열 고정, `--diffusion-model`·`--llm` 없음
3. 크기: SDXL 정사각형만, 기존 계열 그대로
4. 추천·판 미지정: 새 계열 안 씀
5. 기존 화면용 상태: 새 계열 제외, 없던 칸 안 만듦, 공개 목록 확장 칸은 요청 때만
6. 기본 판: 새 계열 거절
7. 저장 기록: 형식 맞는 모르는 판 보존, 깨진 판 손상
8. 되돌리기: 실제 0.9.1 코드로 그 작업만 실패, 대기열 유지
9. 연결 문: `?families=all` 새 그림 사이트만 세 계열, 기존 출처는 두 계열
10. 연결 문 접수: 새 계열 저장 모양, 1280×720 400, 기존 계열 저장 모양 불변, 기존 대기열은 새 계열 판 버림
11. 기능 표시 `image-families`

- 기존 시험 두 개는 동작 규칙이 바뀐 만큼만 고쳤습니다.
  - `imageArt.test.mjs`: 「8개 판」 → 「기존 두 가족 8개 판 + 새 계열 리비전 고정」
  - `scopedImage.test.mjs`: 「모르는 모델 판 = 손상」 → 「판 이름 형식 손상」(모르는 판 보존은 새 시험이 봄)

## 첫 Admin 실기 조건 (배정 뒤, 지금은 하지 않음)

1. 엔진: 이 패치 + 버전 0.9.2로 만든 설치판(고정 실행 후보 sha 확정 뒤). 빌드는 Master 순번·비용 승인 뒤.
2. 장비: Admin PC(NVIDIA, 그래픽카드 용량을 먼저 기록). 8GB 미만이면 「느림」 판정이 나오는지 먼저 봅니다.
3. 디스크: 그림 모델 폴더에 여유 8GB 이상. 다운로드 약 7.3GB(회원과 같은 경로, 비용 없음, Hugging Face 게이트 없음).
4. 순서
   - 기존 Z-Image 1장을 먼저 그려 기존 동작 불변을 확인합니다.
   - 새 그림 사이트(무료이미지, 웹 W1~W5 배포 뒤)에서 `?families=all` 목록에 SDXL이 보이는지 봅니다.
   - SDXL 설치 → 1024×1024 1장 → PNG·시간·그래픽카드 최대 사용량을 기록합니다.
   - 1280×720 요청이 거절되는지 봅니다.
   - 무료음악·이미지 자동화 화면에는 SDXL이 보이지 않는지 봅니다.
   - 0.9.1로 되돌려 대기열이 열리고 새 계열 작업만 실패하는지 봅니다(선택, 시간 여유가 있을 때).
5. 결과 기록: 생성 시간, 최대 VRAM, 품질 캡처, 실패 문구.

## 웹(Claude-ebiz) 협조 사항

- 새 계열을 받으려면 범위 목록을 `GET /image-models?families=all`로 부르고, 기능 표시 `image-families`가 있을 때만 그렇게 합니다.
- 계열 칸 `tier·kind·use·sizes`로 버튼·크기 선택·「개인용」 표시를 만듭니다(W1·W2·W4).
- 새 계열 작업은 기존처럼 `task.variantId`로 보내면 됩니다. 엔진이 저장 모양을 알아서 바꿉니다.
- 자동 추천·기본 판은 엔진이 기존 계열만 돌려주므로 웹에서 따로 막지 않아도 됩니다(W3). 다만 화면 문구는 웹 몫입니다.

## 남은 일

- T5 계열(`kind: "t5"`)은 Codex-test 후보 데이터셋 결과를 받은 뒤 같은 규칙으로 추가합니다.
- 채택되면 버전 0.9.2 커밋 → Mac 검수 → 설치판 → Admin 실기 순서입니다.

## 비용

- 없음. 다운로드·그리기·빌드·배포·유료 호출 없음. Hugging Face 공개 정보(리비전·라이선스)만 읽었습니다.
