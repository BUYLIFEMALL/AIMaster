# 인수인계 — 사진 → 실사 인물 영상 모델 레퍼런스 (2026-11-23)

> 작성: [역할: sns] Claude(SNS) · `CC-SNS-01` · 세션 `claude-win-20261118-sns`
> **AI로 만든 인물 사진을 움직이는 영상으로 만드는 모델을 고르거나 바꾸는 모든 CLI는 이 문서부터 읽는다.** (사진 모델은 [`HANDOFF_20261123_IMAGE_REALISM_MODELS.md`](HANDOFF_20261123_IMAGE_REALISM_MODELS.md))

## 자료 위치

| 자료 | 파일 |
|---|---|
| 비교 보고서(표·순위표 차이·고르는 기준·출처) | [`VIDEO_REALISM_MODEL_RESEARCH_20261123.md`](analysis-ai-influencer-20261118/VIDEO_REALISM_MODEL_RESEARCH_20261123.md) |
| 지금 앱의 영상 선택지 | `ai-influencer-studio/src/lib/video/videoChoices.ts` |
| 영상 모델 공용 기준(영상 담당) | `ai-video-studio/lib/video/videoModels.ts` — 사본 직접 수정 금지 |
| 일반 모델 선택 기준 | [`AI_MODEL_CATALOG.md`](AI_MODEL_CATALOG.md) |

## 한눈에

| 필요 | 1순위 | 다음 |
|---|---|---|
| 같은 캐릭터 얼굴 유지(실측) | **Kling 3.0 Standard** | MiniMax H3 |
| 얼굴 클로즈업·피부 | Kling 3.0 | MiniMax H3 |
| 저렴·표정 | MiniMax Hailuo H3 | Seedance 1 Lite(움직임 큼, 얼굴 흔들림) |
| 실사 인물 사진에 못 씀 | Seedance 2.x(fal) — 업체가 「실제 사람 얼굴」로 거절(2026-11-23 실측) | 조사 자료의 Seedance 2.5 평가는 실사 인물 사진에는 해당 안 됨 |
| 고급·소리·입모양 | Veo 3.1(구글 직접) | Gemini Omni Flash(앱에 있음) |
| 쓰지 않음 | Sora 2(API 종료), fal Veo(11-17 종료), fal Seedance 1.5 Pro(11-11 종료) | — |

## 실제 비교 시험(2026-11-23)

같은 사진 5초: **Kling 3.0 Standard가 얼굴 유지·자연스러움 1위**, MiniMax H3 2위(가성비), Gemini Omni Flash 3위(가장 빠름), Seedance 1 Lite는 얼굴이 흔들림, **Seedance 2.0은 실사 인물 사진을 업체가 거절**. 상세는 보고서 6-1절.

## 움직임 예시 시험(2026-11-24)

- 같은 사진·Kling 3.0에서 「살짝 미소」 예시를 쓰니 지시대로 미소가 번지고, 지시 없음 때의 말하는 입 모양이 사라짐. 얼굴 유지는 같음. 상세 보고서 6-3절. 예시 기능 커밋 `7fa7a4a80`(미배포).

## 주의

- 순위표는 날짜마다 1위가 다르고, 인물 사실감 비교는 대부분 광고성 블로그다. **실제 생성 비교 시험(약 $3, 주인님 승인 필요) 전에는 기본값을 바꾸지 않는다.**
- 요금은 공급처(fal·Replicate·직접)별로 크게 다르다. 넣기 전에 공식 가격 페이지를 다시 확인한다.
- 회원 본인 키만, 유료 생성 재시도 0, 결과 불확실하면 unknown(이 앱 `aiVideo.ts` 규칙).
