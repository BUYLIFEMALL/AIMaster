# 한글 → 모델별 최적 영문 프롬프트 변환 — 플랜·결과 (2026-11-28)

- 요청: 주인님 「한글 텍스트를 넣으면 최상의 결과물을 만들 수 있는 영문 프롬프트 변환 기능을 넣어서 구현해줘」 → 「플랜대로 순서대로 작업해」
- 담당: Claude-ebiz(CC-ECOM-01) · 상태: 로컬 구현·시험 완료, **미배포 대기** · 웹만 수정(엔진 변경 0)

## 배경

- 그림 엔진(stable-diffusion.cpp)은 영어만 읽는다. 웹은 한글이 든 줄을 시작 전에 막는다(`checkArtInput`·`batch.ts`).
- 기존 「한글로 적고 영문으로 바꾸기」는 뜻만 옮기고 장면 묘사를 일부러 넣지 않았다 → 짧은 한글을 넣으면 짧은 영문이 되어 그림 품질이 낮았다.

## 동작

| 항목 | 내용 |
|---|---|
| 바꾸는 방식 | 「✨ 최적화(권장)」 = 뜻은 그대로(주제·수·색·장소·분위기 보존, 새 사람·상품·글자 금지), 구도·카메라 각도·조명·재질·배경·분위기 묘사를 더함. 화풍·매체는 넣지 않음(화면이 고른 화풍·용도를 뒤에 붙임). 「그대로 번역」 = 예전 방식 |
| 모델별 형식 | Z-Image·FLUX = 자연스러운 영어 문단(30~60단어). SDXL 계열(엔진 추가 예정) = 핵심 먼저 쉼표 구분 짧은 문구, 50단어 이내(CLIP 약 75토큰). 생성 화면에서 고른 모델 가족으로 자동 결정(`convertTargetFor`) |
| 기억 | 방식은 회원별 따로 저장(`fis.convertMode.v1:<회원>`, 기본 최적화). 기존 설정 칸(v1) 모양은 그대로 |
| 예전 화면 호환 | 서버는 방식·형식이 없는 요청을 예전 동작(뜻만 옮기기·문단)으로 처리 — 지시문도 바이트 단위 동일 |
| 공통 규칙 유지 | 올해 기준, 국적 없으면 한국인, ASCII만, 요청 없는 글자·로고 없음, 줄 수·순서·ID 그대로, 400자 이하, 회원 본인 AI 키로 1회 호출(재시도 0) |
| 한글 줄 안내 | 한글이 남아 막힌 줄 목록 아래 「✨ 최적화로 한 번에 바꿀 수 있습니다」 안내 |

## 파일

- `src/lib/convert/protocol.ts` — `CONVERT_MODES`·`CONVERT_TARGETS`·`TAGS_WORD_LIMIT`·`convertTargetFor`, `validateRequest`(mode·target), `buildMessages(items, year, { mode, target })`
- `src/lib/convert/service.ts` — 방식·형식 전달
- `src/lib/convert/client.ts` — `requestConversion(..., opts)`, `loadConvertMode`·`saveConvertMode`
- `src/components/studio/ConvertPanel.tsx` — 방식 버튼, SDXL 안내
- `src/components/studio/CreateScreen.tsx` — 형식 연결, 한글 줄 안내
- 새 `tests/convertMode.test.mjs` 7개, 기존 시험 3곳 기대값 보정(새 칸 추가분만)

## 검수

- LF 사본: 시험 291개 중 289 통과·실패 0·건너뜀 2(기존), `tsc --noEmit --incremental false` 통과, 변경 파일 eslint 0
- **실제 변환 품질 시험(2026-11-28, 주인님 승인)**: 시험 계정 본인 Claude 키·Claude Haiku 5.5·2회(같은 두 줄을 그대로/최적화), 재시도 0

| 한글 | 그대로 번역 | ✨ 최적화 |
|---|---|---|
| 카페 창가에 앉아 노트북을 보는 여성 | A Korean woman sitting by a cafe window looking at a laptop (12단어) | A woman sitting by a cafe window and looking at a laptop screen, a Korean woman with a relaxed posture, soft natural daylight falling across the wooden table, blurred street outside the glass, warm and calm cafe atmosphere with a coffee cup nearby (43단어) |
| 나무 식탁 위에 놓인 빨간 사과 세 개 | Three red apples on a wooden dining table (8단어) | Three red apples resting on a wooden dining table, shot from a slightly elevated angle, visible grain and natural texture of the wood, soft diffused light from a window creating gentle highlights on the glossy apple skins, plain neutral background with a quiet homely mood (45단어) |

  - 판정: 뜻(대상·수·색·장소) 보존, 화풍 단어 없음, 한국인 규칙·ASCII·400자 이하 지킴, 구도·조명·재질 묘사 추가 → 통과. 응답 2.8초 / 2.0초.
  - 관찰: 최적화 첫 줄에 「a woman … a Korean woman」 반복, 소품(커피잔) 추가 — 장면 소품은 허용 범위로 보고 그대로 둠. 실제 그림 비교는 Admin PC 실기 때

## 배포·비용

- 다음 무료 이미지 배포(v1.14 묶음)에 함께, 엔진 0.9.0 A1은 계속 고정 사본으로 제외
- 비용: 개발·모의 시험 0. 실제 변환 1회는 Claude Haiku 기준 한 줄당 1원 미만(회원 키)
