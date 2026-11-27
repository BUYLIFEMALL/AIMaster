# FREE-IMAGE-MODEL-FAMILY-WEB-LOCAL — 무료 이미지 새 그림 모델 계열 화면 격리 후보 (CC-ECOM-01 Claude-ebiz, 2026-11-28)

- 지시: Master `msg_b4fc0dc610f4`. 엔진 동작 규칙: Music `31087c355` `.ai/results/ENGINE-IMAGE-MODEL-FAMILY-CONTRACT-CC-MUSIC.md` 「웹 협조 사항」.
- **격리 후보 — 공용 작업 폴더의 앱 코드는 바꾸지 않았습니다.** 임시 사본에서만 고치고 패치로 제출합니다.
- 공용 엔진 편집·모델 다운로드·그리기·실제 API 호출·빌드·배포는 하지 않았습니다(비용 0).
- v1.14 묶음(일괄 삭제·세부 구성 선택·프롬프트 변환)과는 분리된 별도 패치입니다.

## 산출물

- 패치: `free-image-studio/docs/patches/20261128-family-web-isolated.patch`
  - sha256 `6a73fb82b4528662c481e5f68e09bfd821e45b68275a7f4b837428a35548d8c0`, CR 0
  - 기준 커밋 `38397290b`(무료 이미지 폴더는 그 뒤 `a10bdb527`까지 변경 없음)
  - `git apply --check` 통과: 공용 HEAD, **그리고 A1 제외 고정 사본의 v1.11 `engine.ts`(fb2b5514f)에도 `engine.ts` 부분이 그대로 붙음**
  - 10파일, +274 −35

| 파일 | blob(앞 12자리) | 내용 |
|---|---|---|
| `src/lib/engine.ts` | `719e1f270de6` | `IMAGE_MODELS_ALL_PATH = "/image-models?families=all"` 한 주소만 허용, `getImageModels({ all })` — A1이 건드리지 않은 줄만 |
| `src/lib/studio/modelFamilies.ts`(새) | `d23afbdb1423` | `wantsAllFamilies`·`familyButtons`·`familyListed`·`familyKind`·`familySizeIds`·`effectiveSizeId`·`downloadText`·`wordCount` |
| `src/lib/studio/presets.ts` | `849796a5e55d` | `ModelFamily` 형(tier·kind·use·sizes·license 선택 칸) |
| `src/lib/studio/engineView.ts` | `91583d8af973` | SDXL 사용 조건, `familyInfo`(모르는 새 계열은 엔진 use로 상업/개인), 새 계열 카드에 받는 양 |
| `src/components/studio/CreateScreen.tsx` | `d07347c12c5f` | 모델 버튼 동적화, 크기 제한, 짧은 글 경고, 사라진 계열 자동 복귀, 변환 형식 kind 우선 |
| `src/components/studio/EngineScreen.tsx` | `244fc92357d3` | 기능 표시가 있을 때만 all, 새 계열은 「기본 엔진으로」 버튼 없음 |
| `tests/modelFamilies.test.mjs`(새, 10개) | `f9051963aa3d` | 구/신 엔진 모의 |
| `tests/engineScreen.test.mjs` | `50d7527e600a` | 소스 검사 기대값만(인자 있는 호출도 허용) |
| `tests/folderView.test.mjs` | `d9d10f8e62ae` | 같음 |
| `tests/convertMode.test.mjs` | `79668610bd70` | 같음(형식 결정이 kind를 먼저 봄) |

## 동작

| 항목 | 구 엔진(0.9.1, 기능 표시 없음) | 신 엔진(0.9.2 후보, `image-families`) |
|---|---|---|
| 모델 목록 요청 | `GET /image-models`(예전 그대로) | `GET /image-models?families=all` |
| 생성 화면 모델 버튼 | 자동 + Z-Image + FLUX.2 — **글자까지 예전 그대로** | + 「🆕 SDXL-Lightning 4-step」(상업용 가능·사용 제한 적용 · 정사각 1024만 · 처음 쓸 때 받기 약 7.3GB · 직접 고를 때만) |
| 자동(용도 프리셋) | 기존 두 계열 | **바뀌지 않음** — 새 계열을 고르지 않음(PRESETS 불변, 문구에 「새 모델은 직접 고를 때만」) |
| 비율 | 세 가지 | SDXL을 고르면 정사각만 켜짐 + 안내. **회원이 고른 비율(저장 값)은 바꾸지 않고** 이번 그림만 정사각, 다른 모델로 돌아가면 원래 비율 |
| 짧은 글 | — | SDXL(kind `unet-ckpt`)이면 프롬프트가 60단어를 넘을 때 경고(보내기는 막지 않음), 한글 변환은 짧은 문구 형식 |
| 사용 조건 | — | 엔진 `use`: commercial → 상업용 / personal → 「개인용(비상업)」, 모르면 「사용 조건 확인 전」 |
| 엔진 화면 | 예전 그대로 | SDXL 카드(CreativeML Open RAIL++-M, 사용 제한 적용 · 받는 양 약 7.3GB), 새 계열엔 「기본 엔진으로」 없음(엔진이 거절하는 일) |
| 되돌리기 | — | 새 계열을 고른 뒤 엔진이 목록에서 빼면 자동으로 「용도에 맞게」로 돌아감(계산값, 회원 선택은 덮지 않음) |
| 접수 | `task.variantId` 그대로 | 그대로(엔진이 저장 모양을 바꿈) |

- 받는 양은 엔진이 알려 준 `downloadBytes`(십진 GB)로 계산합니다. Music 확인(msg_8a8b3075a31d): 엔진 값에는 그림 실행 파일이 아직 없을 때 그 크기까지 더해져, NVIDIA 첫 설치는 약 8.2GB로 보일 수 있습니다(GT1 Vulkan 실측 7,302,805,752B). 화면은 엔진 값을 그대로 씁니다. 화면 코드에 용량 숫자를 적지 않는다는 기존 규칙(`screens.test` 사양 문구)도 지켰습니다.

## 모의 결과

| 조합 | 시험 | 타입 | eslint |
|---|---|---|---|
| 공용 HEAD + 패치 | 301개 중 299 통과, 실패 0, 건너뜀 2(기존) | 통과 | 바뀐 파일 0 |
| **A1 제외 고정 사본**(v1.11 `engine.ts`·`engine.test.mjs` + 패치) | 291개 중 289 통과, 실패 0, 건너뜀 2 | 통과 | — |

- 새 시험 10개: 구 엔진 버튼 글자 동일, 신 엔진 SDXL 버튼·크기·받는 양, 개인용 표시, 엔진 카드, 비율 저장값 보존, 프리셋 불변, 되돌리기, 모의 엔진 실제 호출 주소(`""`→`?families=all`), 화면 연결.
- 실제 화면·실제 엔진·Admin 실기·브라우저는 검수하지 않았습니다.

## 반영 순서 제안

1. Mac 독립 검수(패치 sha·구/신 모의).
2. Music 0.9.2 채택과 같은 묶음 또는 그 전에 웹 배포 — 구 엔진에서는 화면 변화 0이라 웹을 먼저 내도 안전합니다.
3. 배포 때는 A1 제외 고정 사본에 이 패치 전체를 적용합니다(`engine.ts` 부분도 v1.11 blob에 붙음).
4. Admin 실기 때 신 엔진 화면 확인 4개(SDXL 카드·받기, 정사각 1장 갤러리 완료, Z-Image 비교, 0.9.1 PC에서 버튼 없음).

## 비용

- 없음(다운로드·그리기·빌드·배포·유료 호출 0).

## 다시 만든 패치 v2 (2026-11-28, 생성 장수 표시 커밋 5a00c3eaf 뒤)

- 이유: 같은 `CreateScreen.tsx` 가져오기 줄이 붙어 v1 패치가 `5a00c3eaf` 이후 HEAD에 붙지 않음(내용 충돌 없음, 3방향 병합으로 다시 만듦).
- 패치: `free-image-studio/docs/patches/20261128-family-web-isolated-v2.patch` sha256 `43e500d9e66bd684b28154ff9439c3eb65e5e8fe90865af0a055f696fd278d35`, CR 0, 기준 `9094b80fb`(앱 변경은 `5a00c3eaf`까지), 10파일 +274/−35(v1과 같은 변경).
- 결과: HEAD + v2 시험 307개 중 305 통과·실패 0·건너뜀 2, tsc·eslint 0. **앞으로는 v2를 씁니다**(v1은 기록용, Mac 49/49는 v1 기준).

## 별건: 생성 장수 표시·변환 AI 목록 375px 확인 페이지 검수 (FREE-IMAGE-CREATE-COUNT-CLARITY, Master msg_c670cd0f6fa5)

- 방식: 저장소 밖 임시 페이지(제품 파일·계정·엔진·변환·빌드 0). 커밋 `5a00c3eaf` 소스에서 클래스 문자열을 **그대로 뽑아**(`CreateScreen` 장수 상자·줄·버튼, `ConvertPanel` select·OPTION) 앱 `globals.css` + Tailwind 4.3.3로 CSS를 만들고 ego lite(크로미움)에서 열었다. 가짜 상태: 한 줄 2장 / 세 줄 1·2·1장 / 변환 모델 6개 + 「모델을 골라 주세요」.
- 결과(375px 폭 고정)
  - 넘치는 요소 0개, select 오른쪽 끝 363px(안쪽 여백 12px).
  - 장수 버튼 8개 모두 56×42px(누르기 쉬운 크기), 세 줄 모두 한 줄 높이 42px — 줄바꿈·겹침 없음.
  - 합계: 한 줄 「2장을 그립니다 · 지금 2장 · 24장까지」, 세 줄 「3줄 · 모두 4장을 그립니다 · 지금 4장 · 24장까지」.
  - 변환 AI 목록: select `color-scheme: dark`, 펼친 목록 항목 7개 모두 글자 rgb(241,245,249) / 바탕 rgb(19,26,41), **명암비 15.88:1**(기준 4.5:1). 순서·이름 그대로.
- 한계: 브라우저 기본 펼침 창 자체는 화면 캡처에 잡히지 않아 같은 항목 스타일을 `size=7`로 화면 안에 펼쳐 측정했다. 캡처 파일은 ego 창이 앞에 보이지 않아 두 번 시간 초과로 만들지 못했다(재시도 중단). 실제 계정·엔진 화면은 다음 배포 뒤 확인.
