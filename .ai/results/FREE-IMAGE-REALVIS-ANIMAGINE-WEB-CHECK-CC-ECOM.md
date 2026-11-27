# RealVisXL V5 · Animagine XL 4 — 무료 이미지 화면 표시 대조 (CC-ECOM-01 Claude-ebiz, 2026-11-28)

- 지시: Master `msg_2936916b8d35`. 읽기·격리 모의만(실 모델·렌더·공유 반영·빌드 0, 비용 0).
- 대조: Music 엔진 후보 트리 `495269a3`(`bc9997209`)의 실제 함수 `localImageChoices` → `publicImageModels`(구 응답 = `legacyImageState` 거친 것 / 신 응답 = `extended: true`)를 그대로 만들어 웹 v2(`9094b80fb` + 패치 `43e500d9…`)의 `familyButtons`·`familySizeIds`·`familyKind`·`familyListed`·`engineCards`·`PRESETS`에 넣었다. PC 3가지(NVIDIA 16GB 실행 파일 없음/있음, 6GB).
- 스크립트: 저장소 밖 `compare-rvan-20261128.mjs`(결과 아래 표).

## 결론: 핵심 조건은 지금 동적 화면으로 충분 — 코드 변경 없이 동작. 보완 2건은 선택

| 조건 | 결과 |
|---|---|
| 이름 | 🆕 RealVisXL V5.0 / 🆕 Animagine XL 4.0 (엔진 name 그대로) |
| 받는 양 | 실행 파일 있음 약 7.3GB(7,272,706,650B / 7,273,075,218B), 없음 약 8.2GB — 엔진 downloadBytes 그대로 |
| 1024 정사각 | 둘 다 `familySizeIds` = `["square"]` → 다른 비율 버튼 꺼짐 |
| 글 형식 | 둘 다 kind `unet-ckpt` → 한글 변환이 짧은 문구, 60단어 경고 |
| 자동 추천 제외 | 추천 z-image-turbo(16GB Q8_0, 6GB Q3_K), 기본 null, 용도 프리셋 계열 z-image·flux2만 |
| 구버전 미노출 | 구 응답 계열 2개·버튼 2개, 구 응답에서 realvis 고르기 불가(자동 복귀) |
| 6GB PC | 판 status `slow` → 세부 구성 버튼에 「느림」 표시(기존 화면) |
| 사용 조건 | 둘 다 use commercial → 「상업용」 배지 |

## 보완 제안(코드 변경이 필요한 것만, 정확 근거·파일)

1. **라이선스 이름이 안 보임** — 엔진 공개 목록 계열 칸에 `license`·`description`이 없다(`security.mjs` 62~66행이 id·name·tier·kind·use·sizes·variants만 내보냄). 웹 `familyInfo`의 「엔진 license 사용」 경로는 실제로 쓰이지 않는다. 그래서 엔진 카드가 「그림 만들기 · 상업용 사용 가능 · 받는 양 약 7.3GB」로만 나오고 「CreativeML Open RAIL++-M(사용 제한 적용)」이 빠진다(SDXL-Lightning은 웹 표에 있어 나옴).
   - 웹만으로: `free-image-studio/src/lib/studio/engineView.ts` `FAMILY_INFO`에 `realvisxl-v5`·`animagine-xl4` 두 줄(라이선스·정사각 1024만·직접 고를 때만, RealVisXL은 「50단계라 한 장이 더 오래 걸림」).
   - 또는 엔진에서: `publicImageModels` 확장 응답에 `license`(짧은 글) 칸 추가 — 엔진 몫(Music). 어느 쪽으로 할지 Master 결정.
2. **세 SDXL 모델 버튼 설명이 이름 빼고 똑같음** — 모두 「상업용 가능(사용 제한 적용) · 정사각 1024만 · 받기 약 7.3GB · 직접 고를 때만」. 회원이 무엇이 다른지 모른다(사실적 인물·풍경 / 애니·일러스트 / 빠름).
   - 웹만으로: `free-image-studio/src/lib/studio/modelFamilies.ts` `familyButtons`가 위 `FAMILY_INFO`의 짧은 강점(예: 「📷 사실적 인물·풍경」「🎨 애니·일러스트, 태그식 짧은 글」「⚡ 4단계 빠름」)을 앞에 붙이게.
   - 시험: `tests/modelFamilies.test.mjs`에 두 계열 버튼·카드 문구 각 1건.

- 엔진 쪽 참고(웹 변경 아님): 공용 VAE(0.33GB)를 계열마다 따로 받아 세 모델을 다 받으면 VAE가 세 번 내려받아짐 — Music 「공용 VAE 별도 설계」와 같은 건.

## 비용

- 없음(다운로드·렌더·빌드·유료 호출 0).
