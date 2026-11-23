# 실사 인물 이미지 모델 — 레퍼런스·인수인계 (2026-11-23)

> 주인님 지시(2026-11-23): 「조사내용 저장해놓고 이후 이미지 자동화 모델 작업할때 레퍼런스 참고 자료로 사용할수 있도록 하고 인수인계 문서로 남겨놔」 · 「추천대로 진행하고 자료로 남겨 나도 볼수 있게」
> 작성: [역할: sns] Claude(SNS) · `CC-SNS-01` · 세션 `claude-win-20261118-sns`
> **실사 인물 이미지 모델을 고르거나 바꾸는 모든 CLI는 이 문서부터 읽는다.**
> 영상(사진 → 움직이는 인물) 모델은 [`HANDOFF_20261123_VIDEO_REALISM_MODELS.md`](HANDOFF_20261123_VIDEO_REALISM_MODELS.md)(2026-11-23 추가).

## 1. 자료 위치

| 자료 | 파일 |
|---|---|
| 분석 보고서(비교·32곳 판정·명세·한계·출처) | [`IMAGE_REALISM_MODEL_RESEARCH_20261123.md`](analysis-ai-influencer-20261118/IMAGE_REALISM_MODEL_RESEARCH_20261123.md) |
| 고정한 원자료(Arena 222행·fal 명세 10개) | [`image-realism-evidence-20261123.json`](analysis-ai-influencer-20261118/tools/image-realism-evidence-20261123.json) |
| 원자료 다시 받기(무료·키 없음) | `node docs/analysis-ai-influencer-20261118/tools/refresh-image-realism-evidence.mjs <새 파일.json>` |
| 첫 적용 플랜 | [`PLAN_20261123_REALISM_MODELS.md`](../ai-influencer-studio/docs/PLAN_20261123_REALISM_MODELS.md) |
| 일반 이미지 모델 선택 기준 | [`AI_MODEL_CATALOG.md`](AI_MODEL_CATALOG.md) 2절 |
| 연동 코드 기준 | `ai-image-studio/lib/providers/` |
| 지시문 규칙 | [`IMAGE_PROMPT_RULES.md`](IMAGE_PROMPT_RULES.md) |

## 2. 용도별로 고르기

| 용도 | 1순위 | 다음 | 회원 본인 키 |
|---|---|---|---|
| 최고 실사 인물 | `gpt-image-2.5-sunburst` | `gpt-image-2.5-flare` | `openai` |
| 가성비 실사·기본값 | `gemini-nano-banana-2.1` | `microsoft/mai-image-2.7/edit` | `gemini` / `fal`(MAI는 fal만) |
| 같은 얼굴 유지 | GPT 2.5 · Nano Banana 2.1 | `bytedance/seedream/v5/pro/edit` | `openai`·`gemini` / `replicate` 또는 `fal` |
| 다른 느낌의 실사 | `xai/grok-imagine-image/v2.0/edit` | 시험 뒤 Kling 4.0·FLUX 3 | `replicate`(사진 1장) 또는 `fal`(5장) |
| 실사 인물에 쓰지 않음 | Gemini Flash-Lite, 구형 GPT·FLUX·Qwen, Z-Image | — | — |

`AI_MODEL_CATALOG.md`의 「최상급」(Gemini 3 Pro·GPT Image 2)은 일반 등급이다. **실사 인물에서는 이 표가 더 구체적인 기준**이다.

## 3. 작업 전 점검표

1. 근거 날짜가 30일을 넘었으면 원자료를 새 파일로 다시 받아 순위·가격·명세를 대조한다(기존 파일은 보존).
2. 선호 순위를 「사람이 진짜로 착각함」으로 바꿔 말하지 않는다.
3. 생성(사진 없음)과 편집(참고 사진 있음) 경로를 따로 확인한다.
4. 모델 ID는 공식 API 명세의 값만 쓴다. 순위표 표시 이름을 그대로 보내지 않는다.
5. 회원 본인 키만 쓰고, 유료 생성은 재시도 0, 제한 시간은 300초 안으로 둔다.
6. fal은 `X-Fal-Store-IO: 0`과 파일 만료 머리글을 보낸다(기본 90일 보관).
7. Seedream은 크기를 직접 지정한다. 기본 `auto_2K`는 1536×1536 면적을 넘어 값이 2배가 될 수 있다(9:16은 1080×1920).
8. 지시문은 프로그램마다 따로 만든다. 이 자료에서 공유하는 것은 모델·호출·명세뿐이다.
9. 기본값은 같은 인물·같은 지시문의 블라인드 비교를 통과한 뒤에 바꾼다.
10. 저장소는 공개 상태다. 키·계정별 등록 현황·시험 인물 사진을 커밋하지 않는다.

## 4. 주인님 결정 (2026-11-23 「추천대로 진행」)

| 결정 | 조건 |
|---|---|
| 비교 시험 28장·약 $3.5 | 모델명을 가리고 주인님과 채점 |
| MAI 2.7·Seedream 5.0 Pro·Grok 2.0 추가, GPT 첫 인물 경로 | 시험 탈락 모델은 선택지에서 제외 |
| 기본값을 Nano Banana 2.1로 변경 | **시험에서 확인된 뒤에만** |
| 「폰으로 찍은 실사」 지시문 | AI 인플루언서 전용, 회원 선택형 |

운영 배포(빌드)는 승인에 포함되지 않는다.

**뒤이은 주인님 결정(같은 날, 위 표보다 우선)**: Replicate 중심 + fal 선택, GPT Image는 OpenAI 키로 직접, MAI·Grok 여러 장은 fal 키 안내. 첫 구현은 `ai-influencer-studio/src/lib/hostedImage.ts`(모의 시험만, 실제 호출 미확인).

이 구현에서 배운 호출 규칙:
- fal 동기 호출은 `X-Fal-No-Retry: 1`을 보낸다. `sync_mode: true`면 결과가 data URI로 온다.
- Replicate는 256KB 넘는 사진을 `POST /v1/files`로 올리고 끝나면 지운다. 조회 주소는 응답 값을 믿지 말고 직접 만든다.
- 결과 주소는 `replicate.delivery`·`fal.media` 계열 https만 받는다.
- Vercel 응답 4.5MB 때문에 base64로 돌려주는 사진은 약 3MB가 한계다. 큰 원본은 `ai-influencer-studio/docs/PLAN_20261123_ORIGINAL_LARGE.md`.

## 5. 진행 상태와 다음 첫 단계

진행 상태는 첫 적용 플랜의 「진행」 표 한 곳에서만 갱신한다. 다음 담당은 그 표에서 「완료」가 아닌 첫 줄부터 시작한다.

## 6. 다른 담당께

- **이미지 담당**: `ai-image-studio` fal 어댑터는 참고 사진(`image_urls`)·비율을 보내지 않는다. 실사 편집 모델을 넣을 때 기준 쪽 보강이 필요하다(`ai-image-studio/docs/IMPROVEMENTS.md`).
- **다른 프로그램**: 이 조사를 근거로 기존 모델을 일괄 교체하지 않는다. 그 프로그램을 손볼 때 주인님 결정으로 적용한다.
