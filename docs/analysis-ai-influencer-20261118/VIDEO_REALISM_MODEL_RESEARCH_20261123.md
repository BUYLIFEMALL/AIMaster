# 사진 → 실제 사람 같은 영상(image-to-video) 모델 비교 조사 (2026-11-23)

> 작성: [역할: sns] Claude(SNS) · `CC-SNS-01` · 세션 `claude-win-20261118-sns` · 주인님 지시 「최종 인물 이미지를 베이스로 움직이는 영상을 제작할 때 가장 실제 사람과 같은 자연스럽고 사실적인 영상을 만드는 플랫폼을 자세히 검색해 비교분석」「레퍼런스 자료로 남겨서 다른 세션에서도 검토할 수 있게」.
> 입구 문서: [`docs/HANDOFF_20261123_VIDEO_REALISM_MODELS.md`](../HANDOFF_20261123_VIDEO_REALISM_MODELS.md)
> **★ 이 문서의 한계**: 웹 검색(정밀 7회)으로 모은 자료다. 공개 순위표는 날짜마다 1위가 다르고, 인물 사실감 비교 글 대부분은 광고·제휴성 블로그다. 우리가 직접 돌린 실제 생성은 **Seedance 1 Lite 1회뿐**이다. 모델을 정하기 전에 같은 사진으로 직접 비교 시험한다(6절).

## 1. 결론

- 실제 사람 같은 자연스러움은 **Seedance 2.5 · Kling 3.0 · MiniMax Hailuo H3**가 앞선다. 최고 화질·소리·입모양까지 필요하면 **Veo 3.1**.
- 얼굴이 바뀌지 않는 정도(같은 캐릭터 유지): **Seedance 2.5**가 가장 자주 앞선다고 평가됨.
- 가까운 얼굴·피부 질감, 복잡한 몸동작: **Kling 3.0** 평이 좋음.
- 표정 연기·가성비: **Hailuo H3**.
- **Sora 2는 API 종료(2026-09-24)로 제외.** fal의 Veo 주소는 2026-11-17 종료 → Veo는 구글 직접 연결.

## 2. 비교표

| 모델 | 사람다움 강점 | 약점·주의 | 대략 요금(초당) | 근거 |
|---|---|---|---|---|
| **Seedance 2.5** (바이트댄스·Dreamina) | Artificial Analysis 사진→영상(AA-Video-I2V v2.1) 1위 Elo 1162. 얼굴 유지 강함, 참고 사진 여러 장 | 일부 서비스는 실존 인물 사진을 거절한다는 보고 | 약 $0.15~0.68(화질·서비스별 큰 차이) | AA, Krea, Seedance 2.5 시험기, Incarn(2.0 기준) |
| **Kling 3.0** (콰이쇼우) | 근접 얼굴·피부, 복잡한 동작. 사람 사진에 너그러움 | 얼굴 기준은 첫 장면뿐(참고 시트 불가). 옛 버전 피부가 플라스틱 같다는 평 | 약 $0.084~0.126(fal Pro $0.112) | Krea, HitPaw, Kadr, TeamDay |
| **MiniMax Hailuo H3** | 일부 순위 1위(Arena 9월, AA 미러 9월 H3 Max 1201). 표정 자연스러움, 저렴 | 질감 흔들림·얼굴 일그러짐 리뷰도 있음 | 약 $0.067~0.08(2.3/02 기준) | Arena, CuriousRefuge, fal H3 인물 LoRA |
| **Veo 3.1** (구글) | 전체 화면 사실감 최상급, 소리·입모양 | 비쌈, fal 주소 11-17 종료 | $0.20(소리 없음)/$0.40(소리) | TeamDay, AIFreeAPI |
| Gemini Omni Flash (구글) | AA 한 페이지의 소리 없는 부문 1위(Elo 1366) | 12-03부터 1.2 자동 전환 | 5초 약 $0.50 | AA, 구글 가격 |
| Sora 2 | 사실감 평가 좋았음 | **API 9-24 종료 → 제외** | — | AIFreeAPI |
| Wan 3.0 | 공개 모델, 저렴 | 사실감 한 단계 아래 | 약 $0.07~0.10 | TeamDay |

## 3. 순위표가 서로 다른 이유

| 순위표 | 시점 | 1위 |
|---|---|---|
| Artificial Analysis 공식(AA-Video-I2V v2.1) | 최신 | Seedance 2.5 (1162) |
| AA 미러 | 2026-09-02 | MiniMax H3 Max (1201), Seedance 2.0 2위 |
| AA 소리 없는 부문(한 페이지) | 미상 | Gemini Omni Flash (1366) |
| Arena | 2026-09-21 | MiniMax H3 |
| Lumenfall | 2026-07 | Seedance 2.0 (1162) |

측정 방식(소리 포함 여부·공개 모델만)과 날짜가 달라 1위가 다르다. **사람 얼굴 사실감만 따로 잰 공인 순위는 없다.**

## 4. 우리 앱 현황(AI 인플루언서 v1.31)

- 선택지: Seedance 1 Lite(Replicate, 5초 약 $0.18) · Kling O3 Standard(fal, $0.084/초) · Gemini Omni Flash(구글, 5초 약 $0.50). 코드 `ai-influencer-studio/src/lib/video/videoChoices.ts`(공용 사본 `videoModels` 등은 직접 수정 금지).
- 2026-11-23 실제 시험: Seedance 1 Lite 5초 1회 성공 — AI로 만든 한국인 인물 사진, 거절 없음, 1088×1920, 같은 얼굴 유지.
- fal Seedance 1.5 Pro는 2026-11-11 종료(이 앱 목록에서 제외, 영상 담당께 공용 목록 정리 요청).

## 5. 고를 때 기준

1. 같은 캐릭터를 계속 써야 함 → Seedance 2.5 먼저.
2. 얼굴 클로즈업·피부가 중요 → Kling 3.0.
3. 저렴하게 자주 → Hailuo H3(품질은 직접 확인).
4. 광고·고급 결과물, 말하는 영상 → Veo 3.1.
5. 실존 인물 사진은 서비스별 거절 규칙이 다르다 — 우리 앱은 AI 생성 인물 사진을 쓴다.
6. 회원 본인 키만(운영자·다른 키 대신 쓰기 금지), 유료 생성은 재시도 0.

## 6. 다음 단계(제안, 요금 승인 필요)

같은 화보 1장으로 5초 세로 영상을 4개 만들어 나란히 비교: Seedance 2.5(약 $0.75~1.5) · Kling 3.0 Pro(약 $0.56) · Hailuo H3(약 $0.4) · Veo 3.1 소리 없음(약 $1.0) → **합계 약 $3**. 판정: 얼굴 유지, 피부 질감, 몸동작 자연스러움, 세로 비율·릴스 호환, 거절 여부. 이긴 모델을 앱 선택지에 추가.

## 7. 출처(2026-11-23 조회)

- 순위: [Artificial Analysis I2V](https://artificialanalysis.ai/video/leaderboard/image-to-video) · [AA 공개 모델](https://artificialanalysis.ai/video/leaderboard/image-to-video/open-weights) · [Arena](https://arena.ai/leaderboard/video/image-to-video?license=open-source) · [Magic Hour](https://magichour.ai/model-leaderboard/image-to-video) · [Lumenfall](https://lumenfall.ai/arena/image-to-video) · [BenchmarkList](https://benchmarklist.com/arenas/artificial_analysis_image_to_video/)
- 비교: [Krea: Seedance 2.5 vs Kling 3.0](https://www.krea.ai/blog/seedance-2-5-vs-kling-3-0-which-ai-video-model-should-you-choose) · [Vmake](https://vmake.ai/blog/seedance-2-5-vs-minimax-h3-vs-kling-3) · [Incarn](https://www.incarn.co/en/blog/seedance-vs-kling) · [Seedance 2.5 시험기](https://seedance2-video.com/blog/seedance-2-5-tested-2026) · [Quietfluence](https://www.quietfluence.com/blog-seedance-2-5-vs-kling-3-motion-continuity/) · [HitPaw](https://www.hitpaw.com/ai-model-tips/seedance-vs-kling.html) · [AIFreeAPI](https://www.aifreeapi.com/en/posts/seedance-2-vs-kling-3-vs-sora-2-vs-veo-3) · [Atlas Cloud](https://www.atlascloud.ai/blog/guides/seedance-vs-kling-vs-sora-vs-veo) · [Kadr](https://kadr-ai.ru/en/blog/video-from-photo-with-ai) · [Starrd](https://www.getstarrd.app/blog/seedance-vs-kling-vs-veo)
- Hailuo: [CuriousRefuge](https://curiousrefuge.com/blog/minimaxh3-review) · [fal H3 인물 LoRA](https://huggingface.co/fal/MiniMax-H3-Realism-People-LoRA) · [MakeAIVideo](https://makeaivideo.ai/blog/best-minimax-hailuo-review-2026)
- 요금: [TeamDay 11월](https://www.teamday.ai/blog/best-ai-video-models-2026) · [fal 가격](https://www.teamday.ai/blog/fal-ai-pricing-2026) · [fal vs Replicate](https://www.teamday.ai/blog/ai-image-video-api-providers-comparison-2026) · [ModelsLab](https://modelslab.com/best-ai-video-api-2026) · [Infer](https://tryinfer.com/pricing/cheapest-ai-video-api)
