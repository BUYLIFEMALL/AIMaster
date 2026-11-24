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

## 6-1. 실제 비교 시험 결과 (2026-11-23 21:17~21:27, 주인님 「영상 비교 시험해」)

같은 화보 1장(AI로 만든 한국인 여성 셀카, 페르소나 「하린」)·5초·세로·소리 없음·움직임 지시 없음. AI 인플루언서 앱 정상 경로(내 PC 개발 서버, 운영 DB, 시험 계정 본인 키), 모델마다 1회·재시도 0. 영상은 시험 계정에 보관(30일 예외 계정).

| 모델 | 걸린 시간 | 크기 | 얼굴 유지 | 움직임 | 요금 | 판정 |
|---|---|---|---|---|---|---|
| Kling 3.0 Standard (fal) | 100초 | 720×1280 | **가장 좋음** — 끝까지 같은 얼굴 | 작고 자연스러움(고개 기울임·입 움직임), 셀카 구도·손 유지 | $0.42 | **1순위(사람다움)** |
| MiniMax H3 768P (fal) | 120초 | 768×1344 | 좋음 | 셀카 팔이 사라지고 앉은 자세로 바뀜, 미소 자연스러움 | $0.30 | 2순위(가성비) |
| Gemini Omni Flash (구글) | 51초 | 720×1280 | 비슷함(얼굴이 약간 둥글어짐) | 카메라가 다가가며 미소 | $0.50 | 3순위(가장 빠름) |
| Seedance 1 Lite (Replicate) | 70초 | 1088×1920 | 약함 — 옆얼굴에서 다른 사람처럼 보임 | 가장 큼(옆 보기·팔짱), 셀카 구도 깨짐 | $0.18 | 움직임 큰 장면용 |
| Seedance 2.0 720p (fal) | 30초 | — | — | **업체 거절**: 「실제 사람 얼굴이 담긴 사진은 시작 장면으로 받지 않음」(AI 인물도 실제 사람으로 판정) | 거절(청구 없을 것으로 봄, 사용 내역 확인 필요) | 실사 인물 불가 |

- 판정은 장면 3개(0.3·2.5·4.7초) 정지 화면 비교 기준이다. 움직임의 매끄러움은 영상을 직접 봐야 한다(시험 계정 작업 갤러리 「AI 영상」).
- 비교 그림은 시험 인물 사진이라 공개 저장소에 넣지 않았다(주인님 PC `D:PDS인물영상_비교시험_장면_20261123.jpg`).
- 결론: **실사 인물 셀카 영상 기본값 후보는 Kling 3.0 Standard**, 저렴한 대안 MiniMax H3. Seedance 2.x는 실사 인물 사진에 쓰지 않는다. 기본값 변경은 주인님 결정 뒤.
- 앱 반영: 세 모델을 선택지에 추가(`8814dc2b3`, 미배포). 시험 중 발견: 작업 갤러리에 영상이 있으면 자동 조작 도구의 화면 캡처가 「페이지 이동 대기」로 막힘(회원 사용에는 영향 미확인, 조사 필요).

## 6-2. Seedance 2.x가 실사 인물을 거절하는 이유 (2026-11-23 조사)

- 바이트댄스 공식 문서(BytePlus ModelArk)를 인용한 여러 자료: 「Seedance 2.5·2.0 계열은 실제 사람 얼굴이 담긴 참고 사진·영상을 직접 올리는 것을 지원하지 않는다」. 목적은 딥페이크·초상 무단 사용 방지. 정교한 AI 얼굴도 걸린다는 보고(우리 실측과 같음). Seedance 1.x는 해당 없음.
- 예외(인용 기준): 같은 ModelArk 계정에서 30일 안에 바이트댄스 모델로 만든 얼굴 결과물, 실존 인물 인증을 거친 자료. → 쓰려면 fal이 아닌 BytePlus 직접 연동 + 같은 계정 생성이 필요(미확인).
- 우리 앱 판정: `ai-influencer-studio/src/lib/video/videoProviders.ts`가 업체 문구 「likeness of real people」을 쉬운 안내로 바꿈. **결정(주인님 2026-11-23)**: Seedance 2.0을 선택지에서 빼고 Kling 3.0 Standard를 맨 위 추천으로.
- 출처: [Yingtu](https://yingtu.ai/en/blog/seedance-2-0-human-face) · [SeedRouter](https://seedrouter.ai/blog/seedance-real-person-error) · [Sume](https://www.sume.com/blog/seedance-real-human-face-reference-images-rejected-2-5-and-2-0-what-to-do-on-sume) · [Ruoqijin](https://ruoqijin.com/blog/seedance-access-and-face-policy) · [Seedance.tv(Firefly)](https://www.seedance.tv/blog/seedance-firefly-real-faces-blocked) · [ReAPI](https://reapi.ai/blog/seedance-not-eligible-explained)

## 6-3. 움직임 예시 「살짝 미소」 시험 (2026-11-24 10:53, 주인님 승인 「진행하고」)

6-1과 같은 사진(작업 갤러리 첫 장, 11-23 Kling 영상의 원본 사진 번호로 확인)·Kling 3.0 Standard·5초·세로. 차이는 움직임 지시 하나: 11-23은 지시 없음, 11-24는 앱의 새 예시 「살짝 미소」(커밋 `7fa7a4a80`, 미배포 — 내 PC 개발 서버). 시험 계정 본인 fal 키, 1회·재시도 0, 100초, 720×1280, 약 $0.42.

업체로 간 프롬프트(작업 갤러리 「생성 정보」에 저장됨):

```
She looks at the camera and slowly breaks into a soft, natural smile. Keep the same face, hairstyle and outfit as the first frame. Photorealistic real person, natural blinking and subtle breathing, stable facial features, no face morphing, no distorted hands. Bring the still image to life with natural, subtle motion. Gentle cinematic camera movement, vertical 9:16 short-form video, no text, no captions, no logos.
```

| 장면(초) | 11-23 지시 없음 | 11-24 살짝 미소 |
|---|---|---|
| 0.3 | 정면, 무표정 | 자연스러운 눈 깜빡임 |
| 1.5 | **입이 벌어져 말하는 듯한 모양** | 정면, 입 다묾 |
| 2.5 | 입 조금 벌어짐 | 정면, 차분함 |
| 3.5 | 고개 살짝 기울임, 옅은 미소 | **또렷한 자연스러운 미소 시작** |
| 4.7 | 고개 기울임 유지 | 미소 유지 |

- 판정: 지시대로 움직임(미소가 천천히 번짐), 지시 없음 때의 「말하는 입 모양」이 사라짐, 얼굴·머리·옷·셀카 팔 구도는 두 영상 모두 끝까지 같음. **움직임 예시는 효과 있음.** 다만 1회 비교라 다른 예시(걸어오기 등 큰 움직임)는 아직 확인하지 못함.
- 비교 그림은 시험 인물 사진이라 저장소에 넣지 않음(주인님 PC `D:PDS인물영상_Kling_살짝미소_비교_20261124.jpg`). 영상은 시험 계정 작업 갤러리 「AI 영상」에 보관.
- 시험 중 확인: 자동 조작 캡처의 「페이지 이동 대기」 막힘은 시험 스크립트가 따로 만든 영상 요소로 장면을 뽑을 때만 생김(앱 갤러리 화면은 정상). 장면은 페이지 안 캔버스로 합쳐 파일로 저장하는 방식으로 우회.

## 7. 출처(2026-11-23 조회)

- 순위: [Artificial Analysis I2V](https://artificialanalysis.ai/video/leaderboard/image-to-video) · [AA 공개 모델](https://artificialanalysis.ai/video/leaderboard/image-to-video/open-weights) · [Arena](https://arena.ai/leaderboard/video/image-to-video?license=open-source) · [Magic Hour](https://magichour.ai/model-leaderboard/image-to-video) · [Lumenfall](https://lumenfall.ai/arena/image-to-video) · [BenchmarkList](https://benchmarklist.com/arenas/artificial_analysis_image_to_video/)
- 비교: [Krea: Seedance 2.5 vs Kling 3.0](https://www.krea.ai/blog/seedance-2-5-vs-kling-3-0-which-ai-video-model-should-you-choose) · [Vmake](https://vmake.ai/blog/seedance-2-5-vs-minimax-h3-vs-kling-3) · [Incarn](https://www.incarn.co/en/blog/seedance-vs-kling) · [Seedance 2.5 시험기](https://seedance2-video.com/blog/seedance-2-5-tested-2026) · [Quietfluence](https://www.quietfluence.com/blog-seedance-2-5-vs-kling-3-motion-continuity/) · [HitPaw](https://www.hitpaw.com/ai-model-tips/seedance-vs-kling.html) · [AIFreeAPI](https://www.aifreeapi.com/en/posts/seedance-2-vs-kling-3-vs-sora-2-vs-veo-3) · [Atlas Cloud](https://www.atlascloud.ai/blog/guides/seedance-vs-kling-vs-sora-vs-veo) · [Kadr](https://kadr-ai.ru/en/blog/video-from-photo-with-ai) · [Starrd](https://www.getstarrd.app/blog/seedance-vs-kling-vs-veo)
- Hailuo: [CuriousRefuge](https://curiousrefuge.com/blog/minimaxh3-review) · [fal H3 인물 LoRA](https://huggingface.co/fal/MiniMax-H3-Realism-People-LoRA) · [MakeAIVideo](https://makeaivideo.ai/blog/best-minimax-hailuo-review-2026)
- 요금: [TeamDay 11월](https://www.teamday.ai/blog/best-ai-video-models-2026) · [fal 가격](https://www.teamday.ai/blog/fal-ai-pricing-2026) · [fal vs Replicate](https://www.teamday.ai/blog/ai-image-video-api-providers-comparison-2026) · [ModelsLab](https://modelslab.com/best-ai-video-api-2026) · [Infer](https://tryinfer.com/pricing/cheapest-ai-video-api)
