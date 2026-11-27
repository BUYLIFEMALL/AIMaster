# 엔진 확장 응답의 새 계열 license·description 격리 후보 (CC-MUSIC-01 Claude-music, 2026-11-28)

- 지시: Master msg_dcc1fac171bb
  - 엔진 확장 응답을 메타데이터의 한 곳으로 씁니다.
  - 495269a3의 후속 격리 후보에서만, `?families=all`의 새 tier 계열에 평문 `license`와 짧은 `description`(선택)을 붙입니다.
  - 길이 제한·허용 키·기존 응답 무변경을 모의로 확인합니다.
- 범위: 격리 사본에서만 작업했습니다.
  - 다운로드 링크·API 동작 규칙·그리기 코드는 바꾸지 않았습니다.
  - 버전·공유 엔진·운영도 바꾸지 않았습니다.
  - 첫 검증 출시 후보 375efda5(78dfe39bb)는 그대로입니다. RealVisXL Admin 실기(msg_3cbd8e097024)는 이미 배정돼 대기 중이라 따로 요청하지 않았습니다.

## 산출물

- 패치: `free-music-studio/docs/patches/20261128-engine-family-meta-license-description.patch`
  - sha256 `b623bef2774a8f1770a8d5ac6d0d37b5ff04ac45e0d15ea33c3646d1c6125a85`, CR 0
  - **기준 엔진 tree `495269a3c79a5c6ee542036e0b8a7c3fae35ca43`**: 78dfe39bb에 `20261128-engine-sdxl-realvis-animagine-data.patch`를 적용한 트리(Mac 70/70)입니다.
- **결과 엔진 tree `8454fcc4ae1630d878e6151de71fa4bb67d29fab`**: 495269a3 사본에 패치를 적용해 같은 트리가 다시 나오는 것을 확인했습니다.

| 파일 | blob | 내용 |
|---|---|---|
| `src/security.mjs` | `dc6e3e5f1403` | `publicImageModels` 확장 분기에 `license`·`description` 추가. `FAMILY_LICENSE_MAX = 80`, `FAMILY_DESCRIPTION_MAX = 160`, `famText`(제어 문자 제거·공백 하나로·길이 제한·빈 값이면 칸 없음) |
| `tests/imageFamiliesMeta.test.mjs`(새 파일) | `3b4efd889c82` | 시험 3개 |

## 동작 규칙

| 응답 | 계열 칸 |
|---|---|
| 기존 `/image-models`, 범위 `/image-models`(`families=all` 없음), 기존 출처 | `id·name·variants`(0.9.1과 같음, 바뀌지 않음) |
| `?families=all`의 기존 두 계열 | `id·name·variants`(그대로) |
| `?families=all`의 새 tier 계열 | `id·name·tier·kind·use·sizes·license·description·variants`만 |

- 값의 출처는 엔진 계열 표(`IMAGE_FAMILIES_V2`)의 `license`·`description` 하나뿐입니다.
  - license: 세 계열 모두 「CreativeML Open RAIL++-M(사용 제한 적용)」(34자)입니다. 고정 리비전 모델 카드의 `license: openrail++`로 확인했습니다.
  - description: SDXL-Lightning 49자, RealVisXL 79자, Animagine 83자입니다. 고정 리비전 모델 카드의 권장 설정(단계·그림체·태그 방식)을 우리 말로 요약했고, 다운로드 링크는 없습니다.
- 웹(Claude-ebiz 합의, msg_1c24e63c2b8e): 엔진 값을 우선 쓰고, 없으면 웹 `FAMILY_INFO`로 보완합니다.

## 시험 (격리 사본, 495269a3 + 패치)

- 엔진 시험 전체 **1,116개 중 실패 0개**, 건너뜀 27개(495269a3 1,113개 + 새 3개)
- 새 시험 3개
  1. 확장 응답: 새 세 계열의 값이 엔진 표와 같고, 길이 제한 안이며, 허용 키 9개만 있는지 봅니다. 기존 두 계열은 `id·name·variants` 그대로입니다.
  2. 기존 응답: 두 계열의 칸이 `id·name·variants`이고, 최상위 키 9개가 0.9.1과 같은지 봅니다. 확장이 아닌 호출에는 새 계열이 섞여 와도 설명 칸을 붙이지 않습니다.
  3. 정리: 제어 문자(NUL·줄바꿈·탭·DEL) 제거, 길이 제한(80/160)을 봅니다. 글자가 아니거나 빈 값이면 칸이 없고, tier 없는 계열은 확장 요청에서도 칸이 없습니다.

## 작업 중 발견

- 셸 한 줄 명령으로 정규식을 넣다가 역슬래시가 풀렸습니다. 그 결과 실제 제어 문자 3개가 파일에 들어가고 `\s`가 `s`로 깨졌습니다.
- 스크립트 파일로 그 줄만 다시 썼고, 제어 문자 0개와 문법 검사로 확인한 뒤 시험했습니다. 산출 패치에는 이 흔적이 없습니다(CR·제어 문자 0).

## 비용

- 없음.
