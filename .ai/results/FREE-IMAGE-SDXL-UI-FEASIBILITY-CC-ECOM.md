# FREE-IMAGE-SDXL-UI-FEASIBILITY — 무료 이미지 웹 쪽 SDXL-Lightning 반영 검토 (CC-ECOM-01 Claude-ebiz, 2026-11-28)

- 지시: Master `msg_cfdde95dc938`(taskId FREE-IMAGE-SDXL-UI-FEASIBILITY). 읽기 검토만 — 코드·운영·다운로드·설치·생성 0, 비용 0.
- 근거: 음악 설계 `.ai/results/ENGINE-IMAGE-NEW-MODEL-LOCAL-PREFLIGHT-CC-MUSIC.md`(`4d87543a1`), Admin 조사 `.ai/results/FREE-IMAGE-LOCAL-MODEL-PLATFORM-RESEARCH-CODEX-TEST.md`, 무료 이미지 소스(HEAD, 미배포 `65cccbc7c` 세부 구성 선택 포함).

## 결론

엔진 API 모양(`publicImageModels`)은 그대로 써도 된다. 그러나 **웹은 「카드 1개 추가」로 끝나지 않는다.** 모델 이름·설명이 코드에 고정된 곳이 두 군데 있고, SDXL 계열은 글 인코더(CLIP) 길이 한계와 학습 크기가 달라 생성 화면에 모델별 처리가 필요하다.

## 1. 웹에서 고칠 곳

| # | 위치 | 지금 | 필요한 것 |
|---|---|---|---|
| W1 | `src/components/studio/CreateScreen.tsx` 21·297행 | 모델 버튼이 `auto`·`z-image-turbo`·`flux2-klein-4b` 3개로 **고정** → 엔진이 SDXL을 알려도 생성 화면에서 고를 수 없음 | 엔진 `families`에 있는 계열만 버튼으로(알려진 계열은 기존 설명, 새 계열은 설명표에서). 엔진에 없는 계열 버튼은 숨김 → 미지원·구버전 엔진에서 새 모델 선택 자동 차단 |
| W2 | `src/lib/studio/engineView.ts` 101행 `FAMILY_INFO` | 두 계열만 있어 새 계열은 「사용 조건 확인 전」으로 표시 | `sdxl-lightning-4step`: 상업용(Open RAIL++-M, **부록 A 사용 제한 적용** 링크), 받는 양 약 7.3GB, 실측 시간은 첫 실기 뒤 채움 |
| W3 | `src/lib/studio/presets.ts` `PRESETS[].family` | 용도별 자동 모델이 두 계열 중 하나 | **바꾸지 않음** — 음악 제안대로 처음에는 자동 추천 제외. 「✨ 용도에 맞게(권장)」는 기존 두 계열만 |
| W4 | 생성 화면 비율(`SIZE_CHOICES`) | 1280×720·1024²·720×1280 | SDXL 학습 버킷과 다른 16:9·9:16은 첫 실기 결과 전까지 **SDXL을 고르면 정사각만** 허용(다른 비율 버튼 꺼짐 + 안내). 실기에서 괜찮으면 해제 |
| W5 | 프롬프트(`buildPrompt`·최종 프롬프트 칸, 900자 한도) | Z-Image용 긴 자연어 문단 + 화풍·용도 문구를 **뒤에** 덧붙임 | SDXL CLIP은 약 77토큰까지만 읽어 뒤 문구가 잘림. SDXL을 고르면 ① 앞부분 핵심 우선 순서(화풍·용도 → 주제) ② 길이 안내(약 60단어 초과 시 경고)를 넣음. 아래 3절 「영문 프롬프트 변환」과 같은 작업에서 모델별 형식으로 처리 |
| W6 | 세부 구성 선택(`65cccbc7c`) | `familyVariants`·`resolveVariantId`가 계열 무관하게 동작 | 그대로 됨(SDXL은 `:fp16` 한 판 → 「자동」과 그 판 하나) — 변경 없음 |

## 2. 구버전·미지원 엔진과 기존 작업 복구

| 경우 | 웹 동작 | 판정 |
|---|---|---|
| 0.9.1 이하 엔진(SDXL 없음) | W1대로 `families`에 없으면 버튼 숨김 → 선택 불가 | 안전 |
| 새 엔진에서 SDXL 고른 뒤 옛 엔진으로 되돌림 | `resolveVariantId`가 목록에 없는 판을 무시하고 자동으로 돌아감(`65cccbc7c`) | 새 접수는 안전 |
| 되돌린 엔진에 남은 SDXL 접수 기록 | 웹 기록의 `task.variantId`가 엔진에 없는 판 → 「다시 보내기」 시 엔진 400 → 웹은 넣기 전 거절(rejected)로 처리, 자동 재전송 0 | 웹 쪽 안전 |
| **엔진 대기열 쪽** | 음악 설계 4절: 옛 엔진이 모르는 판 id 작업 기록을 보면 범위 대기열 전체를 닫음(failClosed) | **엔진 보완 필요 — 「모르는 판 작업만 실패로 낮추고 대기열은 유지」(음악 8절 ②안)를 권함.** 안내만으로는 회원이 되돌린 뒤 무료 이미지 전체가 멈춤 |

## 3. 함께 진행할 웹 작업 — 한글 → 모델별 최적 영문 프롬프트 변환 (주인님 2026-11-28 지시)

- 현재: 「한글로 적고 영문으로 바꾸기(선택)」(`ConvertPanel`, 회원 본인 AI 키·1회 호출)가 줄마다 번역한다. 엔진은 `cleanArtPrompt`로 ASCII만 남겨 한글이 그대로 가면 지워진다.
- 계획: 변환 지시문을 **고른 그림 모델별 형식**으로(Z-Image/FLUX: 장면·조명·렌즈 자연어 문단 / SDXL: 앞부분 핵심 쉼표 구분 짧은 문구, 약 60단어 이내), 최종 프롬프트에 한글이 남아 있으면 일괄 시작 전에 변환을 안내(지금은 엔진이 조용히 지움). 상세 플랜은 무료 이미지 `docs/PLAN_20261128_PROMPT_CONVERT_PER_MODEL.md`로 따로 제출.

## 4. 파일 분담 제안 (Music 설계 5절 보완)

| 담당 | 파일 | 내용 |
|---|---|---|
| CC-MUSIC-01 | `engine/src/imageArt.mjs`·테스트·버전 | 음악 설계 5절 그대로 + **모르는 판 작업은 실패로 낮추고 대기열 유지**(2절) |
| CC-ECOM-01 | `free-image-studio/src/lib/studio/engineView.ts` | W2 설명표 |
| CC-ECOM-01 | `free-image-studio/src/components/studio/CreateScreen.tsx`·`src/lib/studio/presets.ts` | W1 계열 버튼 동적화, W4 SDXL 정사각 제한, W5 SDXL 프롬프트 길이·순서 |
| CC-ECOM-01 | `free-image-studio/src/lib/convert/*`·`ConvertPanel.tsx` | 3절 모델별 변환 |
| CC-ECOM-01 | `free-image-studio/tests/` | 아래 5절 모의 시험 |
| 변경 없음 | 엔진 `gateway.mjs`·`security.mjs`, 웹 `src/lib/engine.ts` | API 모양 그대로 |

## 5. 웹 인수 조건

**모의(웹 반영 커밋에서)**
1. 엔진 `families`에 SDXL이 없으면 생성 화면 버튼 3개(기존 그대로), 있으면 4개. 알려진 두 계열 설명은 바이트 단위로 그대로.
2. SDXL 선택 시 비율은 정사각만 켜지고, 다른 비율이 골라져 있었으면 정사각으로 바뀌며 안내가 나온다.
3. 「✨ 용도에 맞게」는 SDXL을 고르지 않는다(PRESETS 불변).
4. 엔진 화면 SDXL 카드: 상업용 배지·Open RAIL++-M·사용 제한 링크·받기 약 7.3GB.
5. SDXL 고른 상태에서 엔진이 SDXL을 목록에서 빼면 자동으로 돌아가고 「직접 고름」 표시가 사라진다.
6. SDXL 프롬프트가 약 60단어를 넘으면 경고(보내기는 막지 않음).

**첫 실기(음악 설계 6절 실기와 같은 1회, Admin CUDA, 승인 뒤)**
1. 엔진 화면에 SDXL 카드가 보이고 받기 진행·해시 일치 후 「받아 둠」.
2. 생성 화면에서 SDXL을 골라 정사각 1장을 맡기고 갤러리에 완료·저장까지.
3. 같은 시드·프롬프트로 Z-Image Q8_0과 비교(시간·VRAM·결과 PNG).
4. 0.9.1 엔진 PC에서 SDXL 버튼이 보이지 않음.

## 6. 남은 결정(Master)

1. 반영판 범위(음악 8절 ①) — 웹은 W1·W2를 먼저 넣어도 엔진이 SDXL을 알리기 전까지 화면 변화 0이라 엔진보다 먼저 배포해도 안전.
2. 되돌리기 위험(음악 8절 ②) — 엔진 보완 권함(2절).
3. 첫 실기 승인(다운로드 약 7.3GB, 그림 1~3장, 유료 0).
