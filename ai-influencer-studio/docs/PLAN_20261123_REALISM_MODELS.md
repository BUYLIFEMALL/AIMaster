# AI 인플루언서 — 실사 인물 모델 적용 플랜 (2026-11-23)

- 담당: [역할: sns] `CC-SNS-01`
- 승인: 주인님 「추천대로 진행」(2026-11-23). 운영 빌드·배포는 별도 승인.
- 근거: [`HANDOFF_20261123_IMAGE_REALISM_MODELS.md`](../../docs/HANDOFF_20261123_IMAGE_REALISM_MODELS.md)

## 진행

| 순서 | 일 | 파일 | 검수 | 비용 | 상태 |
|---|---|---|---|---|---|
| 1 | GPT로 사진 없이 첫 인물 만들기 | `src/lib/openaiImage.ts`·`imageModels.ts`·`components/ControlPanel.tsx` | 모의 응답·tsc·전체 시험 | 없음 | 대기 |
| 2 | fal 3개 모델과 본인 키 칸 | 새 `src/lib/falImage.ts`, `imageModels.ts`·`gemini.ts`·`apiKeys.ts`·설정 화면 | 모의 응답, 재시도 0, 보관 끄기·만료 머리글, 키 폴백 0 | 없음 | 대기 |
| 3 | 「폰으로 찍은 실사」 선택지 | `src/lib/influencer-engine.ts`·`src/data/influencer-options.ts` | 고르지 않으면 지시문이 글자까지 그대로 | 없음 | 대기 |
| 4 | 블라인드 비교 시험 | 내 PC 개발 서버, 시험 계정 로그인 | 주인님과 채점 | 약 $3.5(승인됨) | 1~3 뒤, 주인님 동행 |
| 5 | 기본값·최종 선택지 확정 | `imageModels.ts` | 전체 시험 | 없음 | 4 뒤 |
| 6 | v1.28 배포 | 미배포 묶음 전체 | 실제 화면 | 빌드 1회 | 별도 승인 |

## 규칙

- 1단계: 참고 사진이 없으면 `POST /v1/images/generations`, 있으면 기존 `/v1/images/edits`. 화질·크기 규칙과 재시도 0은 그대로.
- 2단계: 이 앱 전용 호출로 만들고 기준 어댑터 보강은 이미지 담당께 넘긴다. DB 변경 없음(`fal`은 이미 허용된 키 종류).
  - MAI: `image_size: portrait_16_9`, 1K.
  - Seedream: 9:16은 `{width:1080,height:1920}`(값 2배 구간 방지).
  - Grok: `aspect_ratio: 9:16`, `resolution: 1k`, `quality: medium`.
  - 참고 사진이 없을 때는 각 모델의 생성 경로 명세를 먼저 읽고 연결한다.
- 3단계: 회원이 고르는 방식. 기존 스타일·기본 지시문은 바꾸지 않는다.
- 4단계: 키 값을 읽거나 꺼내지 않는다. 앱이 로그인 회원 본인 키로 부르는 정상 경로로만 시험한다. 결과 사진·기준 사진은 저장소에 넣지 않는다.
- 5단계 통과 기준: 4장 중 3장 이상이 「실제 같음」이면서 「같은 인물」.
