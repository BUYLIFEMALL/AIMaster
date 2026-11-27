# ENGINE-IMAGE-NEW-MODEL-LOCAL-PREFLIGHT — 공용 엔진 새 무료 그림 모델 1순위(SDXL-Lightning 4-step) 호환성 설계 (CC-MUSIC-01 Claude-music, 2026-11-28)

- 지시: Master `msg_0a194997ec5b`. CC-MUSIC-01 단독 읽기 설계이고, CC-ECOM-01이 협조하며 Master가 검수한다.
- 근거: Admin 조사 `.ai/results/FREE-IMAGE-LOCAL-MODEL-PLATFORM-RESEARCH-CODEX-TEST.md`
- 대조 대상
  - 현재 엔진 `free-music-studio/engine/src/imageArt.mjs`(0.9.1, 커밋 `20e54be85` 이후 동일)
  - 고정 그림 엔진 stable-diffusion.cpp `master-956-1b0ba10`(커밋 `1b0ba10893f4e2e0656103011fc1c4645a02a734`)
  - SDXL-Lightning 공식 저장소(HF API, 리비전 `c9a24f48e1c025556787b0c58dd67a091ece2e44`)
- **엔진 파일 편집·모델 다운로드·설치·생성·유료 호출·배포 0.** 공개 문서·HF API·GitHub 원문만 읽었다.

## 결론

- SDXL-Lightning 4-step은 고정 엔진 `1b0ba10`의 SDXL 경로(`-m` 단일 체크포인트)로 돌릴 수 있다.
- 다만 지금 `imageArt.mjs`는 모든 그림 모델이 **세 파일 구조(본체 `--diffusion-model` + `--vae` + 글 인코더 `--llm`)**라고 가정한다. 샘플러·스케줄러도 넘기지 않는다.
- 그래서 그대로 넣으면 돌지 않거나, 기본값 `euler_a`로 공식 권장과 다르게 그린다.
- 필요한 것: 계열별 실행 방식(kind) 분기와 계열별 샘플러·스케줄러 칸. `imageArt.mjs` 한 파일과 시험이고, 서버·웹 API 모양은 그대로다.

## 1. 정확한 체크포인트

| 항목 | 값 |
|---|---|
| 저장소 | `ByteDance/SDXL-Lightning` (게이트 없음 `gated:false`, 리비전 `c9a24f48e1c025556787b0c58dd67a091ece2e44`) |
| **채택 파일** | `sdxl_lightning_4step.safetensors` — 6,938,040,682B, sha256 `e0d996ee0013e79d9d3561f50fcafb9a17e3ff07b780358e3b66d67932c4d490`. 공식 카드에 「All-in-one checkpoint, for ComfyUI」로 적혀 있다(UNet+CLIP-L/G+VAE). |
| 채택하지 않음 | `sdxl_lightning_4step_unet.safetensors` 5,135,149,736B `39a90a8a…`: UNet만 들어 있어 SDXL Base의 CLIP·VAE가 따로 필요하다. `…_lora.safetensors` 393,854,592B `bf56cf26…`: SDXL Base 6.94GB가 함께 필요해 오히려 크다. |
| **VAE(권장 동반)** | `madebyollin/sdxl-vae-fp16-fix` `sdxl_vae.safetensors` — 334,641,162B, sha256 `235745af8d86bf4a4c1b5b4f529868b37019a10f7c0b2e79ad0abca3a22bc6e1` |

- VAE를 따로 쓰는 이유: SDXL 원본 VAE는 fp16 계산에서 NaN(검은 그림)이 날 수 있다.
- 고정 엔진 문서(`docs/sd.md`)의 SDXL 예시도 `-m sd_xl_base_1.0.safetensors --vae sdxl_vae-fp16-fix.safetensors`다.
- 저장소 리비전을 URL에 고정하는 것을 권한다(`resolve/<sha>/…`). 지금 엔진의 `hf()`는 `resolve/main`이다. 해시 검증이 있어 바뀌면 받기 실패로 끝나지만, 고정하면 실패 자체를 막는다.

## 2. 설치 정책과 라이선스

| 항목 | 판정 |
|---|---|
| 라이선스 | CreativeML **Open RAIL++-M**(카드 `license: openrail++`, LICENSE.md 14,143B) |
| 상업 이용 | 가능하다(로열티 없는 영구 라이선스). |
| 재배포 | 가능하다(SaaS 호스팅 포함). 단, **부록 A 사용 제한을 하위 이용자에게도 걸어야 한다.** |
| 우리 방식 | 엔진이 회원 PC에서 원본 HF 주소로 직접 받는다. 우리 서버가 파일을 재배포하지 않는다. 설치 화면에 라이선스 이름과 「부록 A 사용 제한 적용」 링크를 기존 `license` 칸으로 표시한다. |
| VAE fp16-fix | 저장소 라이선스 MIT(madebyollin)다. 실제 반영 전에 카드 원문을 다시 확인할 것. |
| 게이트·토큰 | 둘 다 없음. 회원 로그인이나 동의 처리가 필요 없다. |
| 디스크 | 6.94 + 0.33 = 약 7.3GB(약 6.8GiB). 기존 판별 여유 계산(`needGB*1.1+1`)을 그대로 쓴다. |
| 기존 모델과 파일 공유 | 없다. Z-Image·FLUX.2의 Qwen3 인코더·VAE와 겹치지 않는다. 지울 때 `keep` 계산은 기존 그대로 맞다. |

## 3. 실행 프로필 (공식 권장 ↔ 고정 엔진 인자)

| 항목 | 공식 권장 | 고정 엔진 `1b0ba10` 인자 | 현재 엔진 |
|---|---|---|---|
| 모델 지정 | 전체 체크포인트 | `-m sdxl_lightning_4step.safetensors` | ✖ `--diffusion-model`·`--llm` 고정 |
| VAE | (ComfyUI 내장) | `--vae sdxl_vae.safetensors`(fp16-fix) | ○ `--vae` 있음 |
| 글 인코더 | 체크포인트 내장 CLIP-L/G | 없음(넘기지 않음) | ✖ `--llm` 항상 넘김 |
| 샘플러 | Euler | `--sampling-method euler` | ✖ 미지정 → SDXL 기본 **`euler_a`**(옵션 설명 「default: euler for Flux/SD3/Wan, euler_a otherwise」) |
| 스케줄 | trailing(Diffusers) / **sgm_uniform**(ComfyUI 권장) | `--scheduler sgm_uniform`(고정 판 목록: discrete·karras·exponential·ays·gits·sgm_uniform·simple·smoothstep·kl_optimal·lcm·bong_tangent) | ✖ 미지정 → 모델별 기본 |
| 단계 | 4(체크포인트와 반드시 일치) | `--steps 4` | ○ 계열 `steps` |
| CFG | 0 = 끔(Diffusers) | `--cfg-scale 1`(sd.cpp에서 1 = 부정 프롬프트 없이 끔) | ○ 계열 `cfgScale` |
| 크기 | 1024px 기준 | `-W/-H` | 1024×1024 ○. 1280×720·720×1280은 SDXL 학습 버킷(1344×768 등)과 달라 품질 확인 필요 |
| 기타 | — | `--offload-to-cpu`·`--diffusion-fa`·`-s`·`-o` | `--diffusion-fa`의 SDXL UNet 동작은 미검수. 첫 실기에서 켬/끔 비교 |
| 글 | 영어 | `-p` | ○ `cleanArtPrompt`가 ASCII만 남긴다(SDXL CLIP도 영어). 한글 그리기는 별도 기능 |

## 4. VRAM·실패 복구

| 항목 | 설계 |
|---|---|
| 판 | 한 판(`sdxl-lightning-4step:fp16`). 양자화 GGUF 공식본은 없다. 커뮤니티본은 출처 확인 전 제외한다. |
| minVramGB / recVramGB | 제안 **8 / 12**(Admin 조사 8–12GB). `--offload-to-cpu`로 6GB급은 「느림」 판정이 되도록 기존 `localImageChoices` 규칙을 그대로 쓴다. |
| weightsGB 계산 | 지금은 `diffusion + textEncoder`라 SDXL에는 맞지 않는다. 계열이 정한 파일 합계(체크포인트+VAE)로 바꿔야 한다. |
| 메모리 부족 | `isImageOom` 문구는 그대로 쓸 수 있다. `smallerImageVariant`는 같은 계열의 더 작은 판만 고르는데 판이 하나라 null이다. 그러면 기존 오류 안내만 나오고 다른 계열로 넘어가지 않는다(의도대로 안전). |
| 받기 실패·손상 | 기존 `downloadVerified`와 그림 직전 sha256 재확인을 그대로 쓴다(6.9GB라 재확인 시간이 수십 초 걸릴 수 있다. 기존 mtime 기록으로 한 번만 한다). |
| 멈춤 | 기존 무응답 5분(CPU 30분) 종료를 그대로 쓴다. |
| 추천 | 처음에는 **자동 추천에 넣지 않는다.** `recommended`는 기존 Z-Image→FLUX.2 순서를 유지하고, 회원이 고를 때만 쓴다. 실기 품질 확인 뒤 추천 여부를 정한다. |
| **되돌리기 위험** | 새 그림 사이트 작업 기록은 `isScopedArtJob`가 `findImageVariant(variantId)`로 검사한다. 새 판으로 작업을 쌓은 뒤 옛 엔진으로 되돌리면, 옛 엔진이 판을 몰라 그 대기열 전체를 닫는다(failClosed). 그래서 반영판 공개 전에 ① 되돌리기 안내 또는 ② 모르는 판 작업만 「실패」 처리로 낮추는 보완 중 하나를 결정해야 한다. |

## 5. 파일 분담 (반영 단계 제안, 이번에는 편집 0)

| 담당 | 파일 | 내용 |
|---|---|---|
| CC-MUSIC-01(엔진) | `engine/src/imageArt.mjs` | 계열 칸 `kind: "unet-ckpt"\|"diffusion-llm"` 추가. kind별 `files` 구성(ckpt+vae)과 인자(`-m`/`--diffusion-model`·`--llm` 분기). 계열 `sampler`·`scheduler` 칸(기존 두 계열은 지금처럼 넘기지 않아 동작 불변). weightsGB 계열별 합계. HF 리비전 고정. |
| CC-MUSIC-01 | `engine/tests/imageArt.test.mjs` 등 | 아래 6절 모의 시험 |
| CC-MUSIC-01 | `engine/src/main.mjs`·`desktop/package.json` | 엔진 버전(반영판) |
| CC-ECOM-01(무료이미지 웹) | 엔진 화면 그림 모델 목록 | 새 계열 카드 1개. 이름·라이선스(「Open RAIL++-M, 사용 제한 적용」)·용량. 기존 `publicImageModels` 칸만 쓰므로 엔진 API 모양 변경은 없다. |
| CC-MUSIC-01(무료음악 웹) | 앨범 그림 판 고르기 | 같은 목록을 그대로 표시한다. 추가 수정은 실기 뒤에 판단한다. |
| 변경 없음 | `gateway.mjs`·`security.mjs` | `publicImageModels` 허용 칸(id·family·quant·minVramGB 등)이 그대로 맞다. |

## 6. 인수 조건

**모의(반영 커밋에서, 모델·GPU 없이)**
1. `imageVariants()`에 `sdxl-lightning-4step:fp16`이 있다. files는 [체크포인트, VAE] 정확히 2개이고 해시·크기는 위 표와 같다.
2. 가짜 `spawnImpl`로 받은 인자가 `-m …/sdxl_lightning_4step.safetensors --vae …/sdxl_vae.safetensors --sampling-method euler --scheduler sgm_uniform --steps 4 --cfg-scale 1`을 포함한다. `--diffusion-model`·`--llm`은 없다.
3. 기존 Z-Image·FLUX.2 인자는 바이트 단위로 그대로다(회귀). 샘플러·스케줄러 인자가 추가되지 않는다.
4. `localImageChoices`: VRAM 6/8/12/16GB에서 각각 느림/가능-빠듯/가능/가능. 추천 계열은 바뀌지 않는다.
5. 지우기: 새 판 지울 때 다른 계열 파일 keep, 기존 판 지울 때 새 판 파일을 건드리지 않음.
6. 작업 검증: 새 판 id를 가진 범위 작업이 `isScopedArtJob` 통과. 모르는 판 id 기록은 4절 결정대로 동작.

**첫 실기(Admin CUDA, 승인 뒤 1회 — 다운로드 약 7.3GB, 그림 1장, 유료 0)**
1. 설치: 두 파일을 받고 해시가 일치한다. 받는 중 진행 표시가 나오고, 재시작 뒤 재사용한다.
2. 1024×1024, 고정 시드, 영어 상품 사진 프롬프트 1개로 1장을 그린다. 냉간(첫 로딩)과 같은 엔진에서의 두 번째 생성 시간을 따로 잰다. 최대 VRAM, 출력 PNG 유효성(`checkPng`)을 확인한다.
3. 같은 시드·프롬프트로 Z-Image Turbo Q8_0과 나란히 비교한다(Admin 0.9.0 기준 39초·VRAM 7GB).
4. `--diffusion-fa` 켬/끔 결과 차이(검은 그림·오류 여부).
5. 1280×720 한 장의 구도·왜곡 확인. 나쁘면 SDXL 계열만 1024×1024로 제한하는 방안을 검토한다.
6. 실패 시: 오류 문구가 한국어로 나오는지, 대기열에 다음 작업이 진행되는지, 0.9.x 기존 판이 영향받지 않는지.

## 7. Chroma1-HD·PixArt-Σ — 선행 의존과 비용 차이만

| 후보 | 선행 의존 | 고정 엔진 인자 | 받는 양·비용 차이 |
|---|---|---|---|
| Chroma1-HD Q4 | T5-XXL 인코더(`--t5xxl`) + FLUX VAE. 지금 엔진의 Qwen3 `--llm`과 다른 인코더 경로라 SDXL과 같은 kind 분기에 **세 번째 kind**가 필요하다. 커뮤니티 GGUF(silveroxides)의 원본·리비전·해시 확인이 선행된다. | `--diffusion-model … --vae … --t5xxl …`(고정 판 `docs/chroma.md`) | 본체 약 6GB + T5-XXL(fp16 약 9.8GB, 양자화본 약 3–5GB) + VAE 0.3GB = **약 10–16GB**, 단계 많아 1장 시간이 김 |
| PixArt-Σ XL/2 1024 MS | T5-XXL + SDXL 계열 VAE. 본체는 0.6B로 가볍지만 인코더가 대부분을 차지한다. Chroma와 T5를 공유하면 둘째 모델부터 추가 용량이 줄어든다. | `--diffusion-model … --vae … --t5xxl …`(`docs/pixart.md` 변형 지정) | 본체 약 1.2GB + T5-XXL + VAE = **약 5–11GB**, 20단계 예시 |
| 공통 | T5 경로 kind 하나를 만들면 둘 다 쓸 수 있다. 한글은 둘 다 `cleanArtPrompt` 입력 경로 문제가 먼저다. | — | 유료 0. 비용은 회원 디스크·다운로드 시간뿐 |

- 권장 순서: SDXL-Lightning(kind 2개째, 받는 양 최소·게이트 없음) → T5 kind(Chroma·PixArt 공용) → 각 모델이다.

## 8. 남은 결정 (Master 취합)

1. 반영판 범위: SDXL-Lightning 한 계열만 넣을지, kind 구조만 먼저 넣을지.
2. 4절 되돌리기 위험 처리: 안내만 할지, 모르는 판 작업을 실패로 낮추는 보완을 넣을지.
3. 첫 실기 승인: Admin 다운로드 약 7.3GB와 그림 1~3장. 유료 호출은 없다.
