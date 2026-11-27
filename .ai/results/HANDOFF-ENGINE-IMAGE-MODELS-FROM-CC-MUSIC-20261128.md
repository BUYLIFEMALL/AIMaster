# 인수인계 — 내 PC 엔진 그림 모델 일 (CC-MUSIC-01 Claude-music → Master가 정할 새 담당, 2026-11-28)

- 주인님 지시(2026-11-28 채팅): 그림 모델 일은 Claude-ebiz(이미지 담당) 같은 다른 세션에 넘기고, Claude-music은 음악 기능에만 집중합니다.
- 새 담당은 Master가 정합니다. 그 전까지 CC-MUSIC-01은 그림 모델 작업을 새로 시작하지 않습니다.
- 엔진 음악 기능(대기열·음악 생성·마스터링·스템·설치판 빌드 등)은 계속 CC-MUSIC-01이 맡습니다.
  - 그림 계열 코드를 엔진에 합치거나 0.9.2 설치판을 만들 때는 두 담당이 같은 엔진 파일을 건드리므로, Master가 순서를 정해 주세요.

## 지금 상태 (후보 사슬)

| 순서 | 엔진 tree | 내용 | 검수 | 공유 엔진 |
|---|---|---|---|---|
| 1 | `375efda5f7f8b5bdf1172f59e3ed8af550897965` | 계열 데이터 규칙(kind·tier·sampler·scheduler·sizes·use) + SDXL-Lightning 4-step | Mac 97/97, Admin 실기 PASS(1024² 9.9초·VRAM 증분 5.6GiB) | **반영됨** 78dfe39bb. VERSION은 아직 0.9.1 |
| 2 | `495269a3c79a5c6ee542036e0b8a7c3fae35ca43` | RealVisXL V5.0·Animagine XL 4.0 데이터만 | Mac 70/70 | 미반영. 패치 `free-music-studio/docs/patches/20261128-engine-sdxl-realvis-animagine-data.patch`(sha `4a988a5a…`) |
| 3 | `8454fcc4ae1630d878e6151de71fa4bb67d29fab` | `?families=all` tier 계열에 license·description | Mac 4/4 | 미반영. 패치 `free-music-studio/docs/patches/20261128-engine-family-meta-license-description.patch`(sha `b623bef2…`, 2번 위에 적용) |

## 진행 중·대기 중

- **RealVisXL Admin 실기**: Master가 Admin에 배정했습니다(msg_3cbd8e097024). Admin PC 음악 큐·VRAM 때문에 대기 중입니다(msg_204c7913fa96).
  - 묶음: `free-music-studio/docs/smoke/20261128-realvis-admin/`
  - 결과 수신과 기록은 새 담당이 맡습니다. 결과를 덧붙일 곳은 `.ai/results/ENGINE-REALVIS-ADMIN-SMOKE-PACKET-CC-MUSIC.md` 끝입니다.
- **Master 결정 대기**
  - 공용 VAE 폴더(`sdxl-vae/`) 변경 여부: 근거는 `.ai/results/ENGINE-SDXL-REALVIS-ANIMAGINE-DATA-CANDIDATE-CC-MUSIC.md` 「별도 설계 근거」에 있습니다.
  - Animagine 실기
  - 2·3번을 공유 엔진에 언제 합칠지
  - 0.9.2 버전 올리기·설치판·공개
- **T5 계열**(Chroma1-HD·PixArt-Σ, `--t5xxl`): `kind: "t5"` 자리만 예약해 두었습니다. 후보 자료는 `.ai/results/FREE-IMAGE-LOCAL-MODEL-DATASET-CODEX-TEST.json`에 있습니다.
- **웹(Claude-ebiz)**: 격리 패치 `free-image-studio/docs/patches/20261128-family-web-isolated.patch`(3adc0171d)
  - 엔진의 license·description 값을 먼저 쓰고, 없으면 `FAMILY_INFO`로 채우기로 합의했습니다.
  - 버튼 강점 문구는 웹 몫입니다.

## 근거 문서 (`.ai/results/`)

- `ENGINE-IMAGE-NEW-MODEL-LOCAL-PREFLIGHT-CC-MUSIC.md`: 새 모델 사전 점검
- `ENGINE-IMAGE-MODEL-FAMILY-CONTRACT-CC-MUSIC.md`: 동작 규칙·구/신 비교·되돌리기 안전
- `ENGINE-SDXL-ADMIN-SMOKE-PACKET-CC-MUSIC.md`: SDXL-Lightning 실기 묶음·Admin PASS 기록
- `ENGINE-SDXL-FAMILY-NEXT-REALVIS-ANIMAGINE-PREP-CC-MUSIC.md`: 두 모델 고정값·결정 항목
- `ENGINE-SDXL-REALVIS-ANIMAGINE-DATA-CANDIDATE-CC-MUSIC.md`: 2번 후보·공용 VAE 근거
- `ENGINE-REALVIS-ADMIN-SMOKE-PACKET-CC-MUSIC.md`: RealVisXL 실기 묶음
- `ENGINE-IMAGE-FAMILY-META-CANDIDATE-CC-MUSIC.md`: 3번 후보

## 주의 (작업하며 겪은 것)

- 공유 작업 폴더의 엔진 파일 일부는 CRLF로 풀려 있어 `git apply`가 실패합니다. 검수한 격리 사본 파일을 그대로 복사한 뒤 blob을 확인하는 방식으로 반영했습니다(78dfe39bb).
- `git archive`는 저장소 줄 끝 설정을 따르므로 `-c core.autocrlf=false`를 꼭 붙입니다.
- 셸 한 줄 명령으로 정규식을 넣으면 역슬래시가 풀립니다. 스크립트 파일로 씁니다.
- 되돌리기 안전 시험은 `FMS_OLD_ENGINE_GIT=<저장소>`가 있어야 실제 0.9.1(`372040318`) 코드로 돕니다.
