# AI 인플루언서 — 「AI 같지 않은」 실사 인물 이미지 모델 조사·추천 (2026-11-23)

- 작성: [역할: sns] Claude(SNS) · `claude-win-20261118-sns` · `CC-SNS-01`
- 주인님 지시: 「AI같지 않은 자연스러운 실제 인물 같은 이미지생성에 특화된 모델이 뭔지 자세히 모든 이미지 생성 플랫폼을 조사하고 분석한 후에 추가할 이미지 생성 모델을 추천해줘 분석결과도 같이 정리해서 보고해」
- 범위: 웹 문서·공개 데이터·저장소·운영 DB(키 허용 목록과 개수) 읽기만. 유료 생성·코드 수정·DB 쓰기·배포 없음.
- 상태: **주인님 승인 「추천대로 진행」(2026-11-23). 적용 순서·조건은 `docs/HANDOFF_20261123_IMAGE_REALISM_MODELS.md` 4절.** `PLAN6_SUPPLEMENT_20261119.md` 「R3-실사」의 사진 부분을 갱신한다.
- 표기: [원자료] 직접 내려받아 계산 · [문서] 공식 문서 원문 · [시험] 제3자 시험 원문 · [검색] 검색 요약만 봄 · [추정] 우리 해석

## 1. 결론

1. 근거가 가장 강한 모델은 **GPT Image 2.5 Sunburst**(인물 1위·실사 1위·여러 장 편집 1위)와 **2.5 Flare**(인물 3위·실사 2위)다. 둘 다 저장소에는 연결됐고 미배포다. 단 지금은 참고 사진이 있어야만 쓸 수 있다.
2. 가성비는 **Nano Banana 2.1**이다. 지금 기본인 Gemini 3 Pro보다 세 분야 순위가 모두 높고 1K 값은 약 1/4이다.
3. 새로 추가할 모델은 **MAI-Image-2.7 → Seedream 5.0 Pro → Grok Imagine Image 2.0** 순으로 추천한다. 셋 다 `fal`에 있고, Seedream·Grok은 Replicate에도 있다(MAI는 fal만).
4. 「실사 인물 전용」을 내세우는 Higgsfield Soul·Phota·Magnific Mystic·Enhancor가 상위 범용 모델보다 낫다는 독립 근거는 찾지 못했다.
5. 최신 모델별로 「사람이 실제 사진으로 착각한 비율」을 잰 공개 연구는 찾지 못했다. 아래 순위는 선호도와 제3자 시험이므로 **최종 확정은 블라인드 비교 시험**으로 한다.

## 2. 근거 자료

| 자료 | 재는 것 | 한계 |
|---|---|---|
| Arena 공개 데이터셋 2026-11-20(생성)·11-17(편집), 생성 87개 모델 [원자료] | `portraits`·`photorealistic` 분야 선호 투표, `multi_image_edit` 여러 장 편집 | 선호도이지 「진짜로 착각」이 아님. 생성 분야는 참고 사진 없이 만든 결과. 2.6은 Medium 화질 |
| Artificial Analysis v2.1 [원자료] | 전체 생성·편집 선호도, 값 | 인물 전용이 아님. OpenAI는 max 화질 |
| getimg.ai 25개 모델 시험(2026-10 갱신) [시험] | 젊은 여성 근접 피부·64세 남성·같은 인물 유지 | 판매사 시험, 지시문마다 1장, MAI·Kling·Reve·Krea 3 없음 |
| arXiv 2603.24048·2608.30210 [검색·초록] | 사람·AI의 가짜 인물 판별 | ChatGPT-4o·Imagen 3뿐이라 지금 모델 선택에는 못 씀 |

## 3. 핵심 비교

「기본 대비」는 Arena 인물 점수로 계산한, 지금 기본(Gemini 3 Pro)과 1:1로 붙었을 때 더 선호될 확률이다.

| 모델 | 인물 순위 | 실사 순위 | 여러 장 편집 | 인물 점수(오차·표) | 기본 대비 | 피부·나이·같은 인물 [시험] |
|---|--:|--:|--:|---|--:|---|
| GPT Image 2.5 Sunburst | 1 | 1 | 1 | 1463 (±9·11,898) | 77% | 최상·최상·최상 |
| GPT Image 2.6 Sunburst (Medium) | 2 | 3 | — | 1441 (±19·1,194) | 74% | 시험 없음 |
| GPT Image 2.5 Flare | 3 | 2 | 2 | 1441 (±9·11,546) | 74% | 최상·최상·최상 |
| GPT Image 2.6 Flare (Medium) | 4 | 4 | 5 | 1439 (±21·1,121) | 74% | 시험 없음 |
| GPT Image 2 (Medium) | 5 | 6 | 4 | 1427 (±7·20,750) | 73% | 최상·최상·최상 |
| MAI-Image-2.7 | 6 | 5 | 3 | 1388 (±26·598) | 68% | 시험 없음 |
| Grok Imagine Image 2.0 | 8 | 8 | — | 1334 (±14·1,936) | 61% | 좋음·좋음·보통 |
| Reve 2.1 | 10 | 9 | — | 1319 (±15·1,551) | 59% | 시험 없음 |
| Nano Banana 2.1 | 11 | 10 | 6 | 1293 (±8·9,140) | 55% | 최상·최상·최상 |
| Muse Image | 12 | 13 | 9 | 1286 (±7·11,620) | 54% | 시험 없음 |
| Seedream 5.0 Pro | 13 | 14 | 8 | 1285 (±6·22,482) | 54% | 좋음·좋음·최상 |
| Qwen-Image-3.0-Pro | 15 | 17 | — | 1282 (±13·2,238) | 54% | 좋음·좋음·보통 |
| **Gemini 3 Pro Image(지금 기본)** | **18** | **16** | **13** | 1255 (±5·40,718) | 기준 | 좋음·좋음·좋음 |
| Gemini 3.1 Flash-Lite Image | 21 | 18 | 20 | 1243 (±11·3,508) | 48% | 보통·보통·좋음 |
| MiniMax H3-Image | 25 | 23 | 11 | 1201 (±24·573) | 42% | 시험 없음 |

읽을 때 주의: 「기본 대비」는 점수를 Elo 400 척도로 본 어림값이다. 같은 모델의 다른 판도 순위에 들어 있어 번호가 건너뛴다. 1~4위는 오차가 일부 겹친다. MAI는 표가 598개라 바뀔 수 있다.

## 4. 플랫폼 전수표 (제작사·전문 서비스 29 + 중계 3)

공개적으로 확인되는 주요 플랫폼 기준이다. **확인 깊이는 같지 않다**: 공식 명세·가격까지 읽은 것은 1~7·9·12·26·27·30, 검색 요약만 본 것은 8·17·19·20·28이다. 나머지는 순위표·제공 목록만 봤고 「API 경로」 칸은 쓰기 전에 다시 확인한다. 지역 전용 소규모 서비스와 개인 배포 파생 모델은 제외했다.

| # | 플랫폼 | 대표 모델 | 실사 인물 근거 | API 경로 | 판정 |
|--:|---|---|---|---|---|
| 1 | OpenAI | GPT Image 2.5·2.6 | 인물 1~4위 | 직접·fal·OpenRouter | **채택(연결됨)** |
| 2 | Google | Nano Banana 2.1·Pro·Lite | 11·18·21위 | 직접 | **2.1 채택**, Pro 유지, Lite 제외 |
| 3 | Microsoft | MAI-Image-2.7 | 6위, AA 편집 1위 | Foundry·fal·OpenRouter(미리보기) | **추가 1순위** |
| 4 | ByteDance | Seedream 5.0 Pro·5.5 | 13위·인물 유지 최상 / 5.5 인물 자료 없음 | Replicate·fal·OpenRouter | **5.0 Pro 추가 2순위**, 5.5 보류 |
| 5 | xAI | Grok Imagine Image 2.0 | 8위, 인물 유지 보통 | 직접·Replicate(사진 1장)·fal(5장) | **추가 3순위** |
| 6 | Kling | Image 4.0 | AA 생성 7·편집 6위, 인물 자료 없음 | fal | 시험 후보 |
| 7 | Black Forest Labs | FLUX 3·FLUX.2 max | 유지 최상, 피부 보통 / max 38위 | 직접·fal | 시험 후보 |
| 8 | Reve | 2.1 | 10위 | 중계, 약 $0.20~0.25 [검색] | 보류(값·경로 불확실) |
| 9 | Meta | Muse Image | 12위, 장당 $0.01 | fal·OpenRouter | 보류(저가 예비) |
| 10 | Alibaba | Qwen 3.0 Pro·Wan 2.7·Z-Image | 15·53·47위 | fal 등 | 제외 |
| 11 | MiniMax | H3-Image | 25위 | OpenRouter | 제외(영상 H3는 별도) |
| 12 | Krea | 2·3 | 2는 39위, 3은 편집 자료만 | fal | 보류 |
| 13 | Ideogram | 4.0·4.5 | 26위 | 직접·중계 | 제외(글자·디자인 중심) |
| 14 | Recraft | V4.1 | 30위 | 직접·중계 | 제외(디자인 중심) |
| 15 | Luma | UNI-1.1 | 29위 | 직접 | 제외 |
| 16 | Runway | Gen-4 Image | 80위 | 직접·Replicate | 제외 |
| 17 | Leonardo | Lucid Origin·Realism | Origin 76위 | 직접·중계 | 제외 |
| 18 | Stability AI | SD 3.5 Large | 85위 | 직접·중계 | 제외 |
| 19 | Midjourney | V8.2 | 공개 인물 점수 없음 | **공식 API 없음·자동화 금지** [검색] | 제외 |
| 20 | Adobe | Firefly Image 5 | 인물 점수 없음 | 기업 계약 중심 [검색] | 제외 |
| 21 | Canva | Craft | AA 생성 12위, 인물 점수 없음 | 공개 API 미확인 | 제외 |
| 22 | Tencent | HunyuanImage 3.0·3.5 | 3.0은 41위 | 중계 | 제외 |
| 23 | NVIDIA | Cosmos3 | 28위 | 자체 운영 중심 | 제외 |
| 24 | HiDream | I1·O1 | 62위 | 중계 | 제외 |
| 25 | Bria | Fibo 2.0 | AA 32위, 인물 점수 없음 | 직접·중계 | 제외 |
| 26 | Higgsfield | Soul 2 | 자사 주장·소규모 후기뿐 | 직접(720p $0.0032부터) [문서·검색] | 보류(새 키 종류·DB 변경 필요) |
| 27 | Phota Labs | Phota | 독립 점수 없음 | fal $0.09, 학습 $2.90·사진 30~50장 [문서] | 보류(바탕이 남의 모델) |
| 28 | Magnific(옛 Freepik) | Mystic·Skin Enhancer | 독립 점수 없음 | 선불·기업 요금제로 변경 [검색] | 제외 |
| 29 | Enhancor | 피부 보정 | 근거·공식 명세 못 찾음 | 미확인 | 제외 |
| 30 | 중계 fal | 위 상위 모델 다수 | — | `fal` 키, 운영 DB 허용됨 | **선택 경로로 채택** |
| 31 | 중계 OpenRouter | 다수(Kling 없음) | — | `openrouter` 키, 운영 DB 허용됨 | 예비 |
| 32 | 중계 Replicate | GPT 2.5·Nano 2.1·Seedream 5 Pro·Grok 2.0·FLUX 3(MAI 없음) | — | `replicate` 키, 운영 DB 허용됨 | **중심 경로로 채택** |

## 5. 추천 모델 명세

| 모델 | 경로 | 참고 사진 | 9:16 | 장당 비용 | 주의 |
|---|---|--:|---|---|---|
| GPT Image 2.5 Sunburst·Flare | OpenAI 키 | 16 | 정확히 가능(864x1536) | max 약 $0.21 [AA], high는 그보다 낮음 + 입력 사진 | 조직 인증이 필요할 수 있음 |
| Nano Banana 2.1 | Gemini 키 | 인물 4 | 가능 | 1K $0.0336·2K $0.0504 | 무료 등급 없음 |
| MAI-Image-2.7 | `microsoft/mai-image-2.7/edit` | 5 | `portrait_16_9` | 1K·사진 1장 약 $0.043 | 미리보기, 인물 정책 미확인 |
| Seedream 5.0 Pro | `bytedance/seedream/v5/pro/edit` | 10 | `{width:1080,height:1920}` 직접 지정 | $0.0675(1536² 이하, 기본 `auto_2K`는 $0.135 구간 가능), 추가 사진 $0.0045 | 실제 인물 사진 거절 가능성 [검색] |
| Grok Imagine Image 2.0 | `xai/grok-imagine-image/v2.0/edit` | 5 | `9:16` | 1K medium $0.06 + 사진당 $0.01 | 같은 인물 유지가 약함 |
| (시험) Kling Image 4.0 | `kling/v4/image-to-image` | 10 | `9:16` | 2K $0.063 + 사진당 $0.003 | 인물 자료 없음 |
| (시험) FLUX 3 | `blackforestlabs/flux-3/edit-image` | 10 | `9:16` | 1K $0.048 | 눈이 인형 같다는 시험 결과 |

## 6. 연결 전에 해결할 것

1. **첫 인물 만들기**: OpenAI 경로가 편집 API뿐이라 참고 사진 없이는 1위 모델을 못 쓴다. 2.5 Sunburst·Flare에 생성 API 경로를 더해야 한다(새 키 없음).
2. **fal 키**: 운영 DB는 `fal`을 이미 허용한다. DB 변경 없이 이 앱 설정 화면에 키 칸과 안내만 더한다. 11-20에 보류한 xAI 키 문제도 fal 경유면 사라진다.
3. **기준 코드**: `ai-image-studio`의 fal 어댑터는 참고 사진·비율을 보내지 않는다. 기준 담당과 협의한다.
4. **개인정보**: fal은 요청 내용을 기본 90일 보관한다 [문서]. `X-Fal-Store-IO: 0`과 파일 만료 머리글을 보내고, 결과는 바로 내려받는다. 학습 사용 여부는 미확인이다.
5. **이중 과금**: 재시도 0. 시간 제한은 300초 안.
6. **표시 의무**: 가상인물 광고는 2026-06-01부터 「가상인물」 표시가 필요하다는 보도가 있다 [검색]. 광고/공구 모드 적용 전에 법령·공정위 원문을 확인한다.

## 7. 모델만 바꿔서는 안 없어지는 「AI 티」 (우리 코드에서 확인, 효과는 [추정])

| 자리 | 지금 | 제안 |
|---|---|---|
| `influencer-engine.ts` 3인칭 시점 | 폰카·파파라치를 골라도 항상 「고급 전문 패션 화보」 | 고른 카메라에 따라 스냅·화보 분리 |
| `SKIN_TEXTURES` | 도자기·완벽히 균일한 톤·8K·소프트 포커스·광택·벨벳이 실사 선택지와 섞임 | 「보정된 느낌」으로 분리, 실사 묶음에는 미포함 |
| `MASTER_NEGATIVE_PROMPT` | 모든 글자·간판·로고·라벨 금지 | 일상 배경의 자연스러운 글자는 허용. 광고 모드의 「라벨 동일」과도 충돌 |
| 기본 피부·필름 | 「깨끗한 피부」·「깨끗한 센서」 | 폰 실사 묶음: 미세 노이즈·비대칭·약간 어긋난 구도·깊은 초점·혼합 조명 |
| 장소 사진 | 그림은 사진, 캡션은 장소 글을 따름 | 둘을 일치 |

지시문 내용은 프로그램 고유이며 `docs/IMAGE_PROMPT_RULES.md`를 따른다. 이번에는 고치지 않았다.

## 8. 확정용 비교 시험안 (승인 전 실행 안 함)

- 모델 7개: GPT 2.5 Sunburst·Flare, Nano Banana 2.1, Gemini 3 Pro(기준), MAI 2.7, Seedream 5.0 Pro, Grok 2.0.
- 장면 4개: 폰 전면 셀카, 실내 저조도, 야외 전신·손, 상품을 든 사진. 같은 가상 인물 기준 사진·같은 지시문, 각 1장.
- 총 28장, **약 $3.5 안팎**(OpenAI를 max로 잡은 어림값). fal 잔액 충전은 별도.
- 판정: 모델명을 가리고 실제 사진과 섞어 「실제 같은가」·「같은 인물인가」·「손·글자 오류」·「거절 여부」를 주인님과 채점.
- 통과 기준 제안: 4장 중 3장 이상이 「실제 같음」이면서 「같은 인물」.

## 9. 11-20 조사에서 바뀐 판단

| 11-20 | 이번 |
|---|---|
| 실사 인물 전용 순위를 못 찾음 | Arena 공개 데이터셋에 있음(잘못 놓침) |
| Gemini 3 Pro가 얼굴 유지에 강함 → 기본 유지 | 인물 18위, 유지 시험도 2.1보다 낮음 → 기본 변경 추천 |
| Seedream 제외 | 5.0 Pro는 유지 시험 최상 → 추가 |
| MAI·Kling은 API 미확인 | fal에서 명세·가격 확인 |
| xAI는 키 저장소 때문에 보류 | fal 키로 우회 없이 정식 연결 가능 |
| 2.6 Sunburst를 1순위 | 인물·실사·여러 장 편집 1위는 2.5 Sunburst |

## 10. 미확인

- 최신 모델의 「착각률」, 한국인 얼굴만의 성능, 모델별 가상 성인 인물 허용 정책.
- OpenAI 2.5 high의 정확한 장당 값, fal의 학습 사용 약관, 국내 표시 의무 원문.
- 실제 생성 결과(이번 조사에서는 한 장도 만들지 않음).

## 출처 (2026-11-23 확인)

- 순위: [Arena 공개 데이터셋](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) · [AA 생성](https://artificialanalysis.ai/image/leaderboard/text-to-image) · [AA 편집](https://artificialanalysis.ai/image/leaderboard/editing)
- 시험·연구: [getimg.ai 25개 시험](https://getimg.ai/blog/ai-realism-test-comparing-realistic-image-generation-models) · [사람의 판별](https://arxiv.org/abs/2603.24048) · [AI의 판별](https://arxiv.org/abs/2608.30210)
- 공식: [OpenAI 이미지](https://developers.openai.com/api/docs/guides/image-generation) · [OpenAI 가격](https://developers.openai.com/api/docs/pricing) · [MAI 2.7](https://microsoft.ai/news/introducing-mai-image-2-7/) · [Higgsfield API](https://higgsfield.ai/blog/higgsfield-api) · [fal 보관](https://fal.ai/docs/documentation/model-apis/media-expiration.md) · [OpenRouter 모델](https://openrouter.ai/api/v1/images/models)
- fal 명세: [MAI](https://fal.ai/models/microsoft/mai-image-2.7/edit/llms.txt) · [Seedream](https://fal.ai/models/bytedance/seedream/v5/pro/edit/llms.txt) · [Grok](https://fal.ai/models/xai/grok-imagine-image/v2.0/edit/llms.txt) · [Kling](https://fal.ai/models/kling/v4/image-to-image/llms.txt) · [FLUX 3](https://fal.ai/models/blackforestlabs/flux-3/edit-image/llms.txt) · [Phota](https://fal.ai/models/fal-ai/phota/edit/llms.txt)
- 검색으로만 확인: [Midjourney 규칙](https://docs.midjourney.com/docs/community-guidelines) · [Magnific API 요금](https://www.magnific.com/api/pricing) · [Seedream 제한](https://piapi.ai/docs/seedream-api/seedream-5) · [국내 AI 광고 표시](https://koreatechtoday.com/koreas-ai-advertising-rules-could-create-a-new-market-for-creative-compliance/)

## 고정한 근거와 정정 (2026-11-23)
- 원자료: `tools/image-realism-evidence-20261123.json`(Arena CC BY 4.0). 다시 받기: `tools/refresh-image-realism-evidence.mjs <새 파일>`.
- 정정 1: FLUX 3 참고 사진은 4장이 아니라 **10장**, 9:16 지원(다른 칸의 범위 0~4를 잘못 읽음).
- 정정 2: Seedream 9:16은 크기를 직접 지정해야 $0.0675 구간이 보장된다.
- 정정 3: 32곳 모두의 API 명세·가격을 본 것이 아니다. 확인 깊이를 4절에 적었다.
- 정정 4: Nano Banana 2.1의 「약 1/4 값」은 1K 기준이다(4K는 약 1/2).
- 정정 5: **Replicate를 확인 없이 「구형·파생 다수·보류」로 적은 것은 오판**이었다. 공식 모델 페이지에서 GPT 2.5·Nano Banana 2.1·Seedream 5.0 Pro·Grok 2.0·FLUX 3을 확인했다. 없는 것은 MAI 2.7이다.
- 정정 6: 결과를 바로 내려받아 저장하므로 플랫폼 보관 기간은 선택 이유가 아니다(주인님 지적).
- 정정 7: Replicate는 256KB 넘는 입력 사진을 파일 API로 올린 주소로 받는다. Seedream 지시문은 4000자까지, Grok 편집은 사진 1장이고 비율 칸을 무시한다.
