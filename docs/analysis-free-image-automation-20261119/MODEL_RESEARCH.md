# AIMaster 로컬 이미지 모델 조사

2026-11-19 KST 공개 자료 기준. Hugging Face 가중치를 받아 회원 기기에서 추론할 때 외부 제공자에게 지불하는 **생성 건당 요금은 0원**이다. 첫 다운로드, 디스크, 전력, GPU·메모리 및 자체 서버 운영 비용은 발생할 수 있다. 아래 비교는 공개 자료 조사이며 AIMaster 장비에서 설치·생성·속도 측정을 수행하지 않았다.

## 제품 적용 판단

- **신규 생성 기본 후보는 Z-Image-Turbo, 참조 이미지 편집 기본 후보는 FLUX.2 [klein] 4B.** 둘 다 Apache 2.0이며 ComfyUI에서 로컬 워크플로로 운용할 수 있다. 동일한 독립 평가에서 Z-Image-Turbo가 4B보다 생성 선호도가 높았고, 4B는 한 모델로 생성과 다중 참조 편집을 지원한다. [Z-Image](https://github.com/Tongyi-MAI/Z-Image) · [BFL 모델 카드](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) · [Artificial Analysis 생성](https://artificialanalysis.ai/image/leaderboard/text-to-image/open-weights)
- **24GB GPU의 1차 생성 비교군은 ERNIE-Image-Turbo.** Apache 2.0, 8단계이며 복수 객체·배치 요구 검증에 적합하다. Baidu가 보고한 GenEval에서 Z-Image-Turbo보다 높았고, 독립 AA의 종합 선호도에서는 Z-Image-Turbo가 높았다. [Baidu GenEval](https://github.com/baidu/ERNIE-Image#geneval) · [Artificial Analysis 생성](https://artificialanalysis.ai/image/leaderboard/text-to-image/open-weights)
- **후속 품질 비교는 HiDream-O1-Image와 Boogu-Image-0.1 Turbo/Edit-Turbo.** HiDream은 공식 MIT 가중치로 생성·편집을 한 모델에서 처리한다. Boogu는 Apache 2.0과 공식 저메모리 설정이 있고 독립 ImageBench에서 경쟁력이 확인됐다. 긴 문구와 배치가 핵심이면 MOSS-Image-SFT도 추가한다. Qwen-Image-2512/Edit-2511은 메모리 여유 장비의 품질 비교군이다. [HiDream](https://huggingface.co/HiDream-ai/HiDream-O1-Image) · [Boogu](https://github.com/boogu-project/Boogu-Image) · [ImageBench](https://imagebench.ai/) · [MOSS](https://huggingface.co/OpenMOSS-Team/MOSS-Image-SFT) · [Qwen](https://github.com/QwenLM/Qwen-Image)
- **최신 공개 가중치의 벤치마크 상위권은 별도 라이선스 검토 대상이다.** MiniMax H3는 공개 조건이 대한민국을 제외한다. Qwen-Image-2.1은 연구·평가만 허용한다. FLUX 3 Image Klein은 일정 매출 미만 사용자의 상업적 결과물 생성을 허용하는 제한형이며, AIMaster 회원 기능·모델 재배포에 해당 권한을 곧바로 적용할 근거는 확보하지 않았다. [MiniMax 라이선스](https://huggingface.co/MiniMaxAI/MiniMax-H3-Image/blob/main/LICENSE) · [Qwen 라이선스](https://huggingface.co/Qwen/Qwen-Image-2.1/blob/main/LICENSE) · [BFL 모델 카드의 라이선스 설명](https://huggingface.co/black-forest-labs/flux-3-image-klein/blob/main/README.md)

## 상용 허용 가중치

Apache 2.0과 MIT 모델의 배포 시 실제 모델·인코더·VAE·LoRA·변환 파일 각각의 조건과 고지를 확인한다. 아래 수치는 공식 문서에 적힌 시험 조건 또는 설정값이며, 전체 디스크 사용량이나 임의의 장비에서 허용되는 최저 VRAM을 뜻하지 않는다. [Apache 2.0 §4](https://www.apache.org/licenses/LICENSE-2.0) · [MIT 원문](https://opensource.org/license/mit)

| 공식 가중치 | 라이선스 | 용도와 실행 근거 | AIMaster 검증 위치 |
| --- | --- | --- | --- |
| [Tongyi-MAI/Z-Image-Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) | Apache 2.0 | 6B 디노이저. 생성, 인물 실사 및 영어·중국어 텍스트. 작성팀은 8단계로 설명하며 Diffusers 예제는 `num_inference_steps=9`를 사용한다. 공식 기술 보고서의 1초 미만은 H800 결과이고, 소비자 GPU에서 16GB 미만으로 동작한다고 보고했다. 공식 Z-Image-Edit와 Omni-Base는 [저장소 표](https://github.com/Tongyi-MAI/Z-Image)에서 공개 예정으로 표기된다. [기술 보고서](https://arxiv.org/abs/2511.22699) | 1차 T2I 기본값. 한글, 반복 배치, 콜드 스타트 측정 |
| [black-forest-labs/FLUX.2-klein-4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) · [base-4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-base-4B) | Apache 2.0 | 증류 4단계 및 Base 50단계. 생성·다중 참조 편집. 모델 카드 약 13GB VRAM과 [BFL 자체 비교표](https://bfl.ai/models/flux-2-klein)의 8.4GB 수치는 서로 다른 자료의 값이다. 배포 최소 장비는 AIMaster 워크플로에서 결정한다. | 1차 참조 편집과 배치 지연 측정. 증류 4B 기본, Base는 선택 비교 |
| [Qwen/Qwen-Image-2512](https://huggingface.co/Qwen/Qwen-Image-2512) · [Qwen/Qwen-Image-Edit-2511](https://huggingface.co/Qwen/Qwen-Image-Edit-2511) | Apache 2.0 | 생성·편집 별도 모델. Qwen-Image 계열 20B 디노이저와 7B 인코더 기준. 생성 카드의 기본 예제는 50단계이고, 편집 카드가 설명하는 개선은 복수 참조·인물 일관성·형상 변경 등이다. Invoke의 2512 FP8 모델 파일 약 20.4GB이며 실행 시 작업 메모리와 인코더가 더 필요하다. [Qwen 보고서](https://qianwen-res.oss-cn-beijing.aliyuncs.com/Qwen-Image/Qwen_Image.pdf) · [Invoke 메모리 문서](https://v7.invoke.ai/users-guide/models/local-models/qwen-image/) | 고메모리 장비에서 텍스트 정확도·제품 디테일·편집 유지율 검증 |
| [HiDream-ai/HiDream-O1-Image](https://huggingface.co/HiDream-ai/HiDream-O1-Image) · [HiDream-O1-Image-Dev](https://huggingface.co/HiDream-ai/HiDream-O1-Image-Dev) | MIT | 2026-05, 8B 픽셀 공간 통합 모델. 외부 VAE 없이 최대 2048×2048, 생성·편집·피사체 참조. 개발팀 자체 DPG-Bench 집계 89.83와 GenEval 등 공개. [모델 저장소](https://github.com/HiDream-ai/HiDream-O1-Image) | 상용 허용 통합 모델의 품질·메모리 비교 1순위 |
| [Boogu/Boogu-Image-0.1-Turbo](https://huggingface.co/Boogu/Boogu-Image-0.1-Turbo) · [Boogu/Boogu-Image-0.1-Edit-Turbo](https://huggingface.co/Boogu/Boogu-Image-0.1-Edit-Turbo) | Apache 2.0 | 2026-06~07 생성·편집 계열. 공식 표는 T2I 12GB에서 순차 CPU 오프로딩 또는 FP8+오프로딩 옵션을 명시한다. 편집은 2026-07-08 공식 수정 리비전이 있고 생성용 설정과 별도 장비 검증이 필요하다. [저장소 및 VRAM 표](https://github.com/boogu-project/Boogu-Image) · [논문](https://arxiv.org/abs/2607.13125) | 저·중 VRAM 대체 후보. 편집 모델 리비전과 실제 소요 시간 확인 |
| [OpenMOSS-Team/MOSS-Image-SFT](https://huggingface.co/OpenMOSS-Team/MOSS-Image-SFT) · [MOSS-Image-Base](https://huggingface.co/OpenMOSS-Team/MOSS-Image-Base) | Apache 2.0 | 2026-10, 5B 디노이저와 Qwen3.5-9B 인코더. 긴 영어·중국어 글자와 레이아웃 생성. 논문의 LongLongTextBench 96.3% 평균 텍스트 커버리지는 저자 평가다. 공개된 공식 SFT/Base는 T2I이며 커뮤니티 편집 LoRA는 각각 출처·라이선스를 확인한다. [기술 보고서](https://arxiv.org/abs/2610.23374) · [공식 Comfy 보급본](https://huggingface.co/Comfy-Org/MOSS-Image) | 카드뉴스·포스터 비교. 프롬프트 증강 없는 조건과 한글을 각각 측정 |
| [inclusionAI/Ming-Image-0.1-Design](https://huggingface.co/inclusionAI/Ming-Image-0.1-Design) | MIT | 2026-09, 디자인·레이아웃·문구 후보. 공식 모델 카드에서 BF16 12단계, 1024 또는 2048, 단일 CUDA 80GiB를 검증한 구성으로 제시한다. [저장소](https://github.com/inclusionAI/Ming-Image) | 가용 고메모리 장비에서 디자인 대조군으로 평가 |
| [baidu/ERNIE-Image-Turbo](https://huggingface.co/baidu/ERNIE-Image-Turbo) | Apache 2.0 | 2026-04, T2I 8단계. Baidu 문서는 24GB 소비자 GPU 실행 및 자체 벤치마크의 프롬프트 증강 유무 결과를 제공한다. [공식 저장소](https://github.com/baidu/ERNIE-Image) | 24GB에서 비교. 외부 API 없는 기본 프롬프트 경로 확인 |
| [speridlabs/iris-3b](https://huggingface.co/speridlabs/iris-3b) · [Sana_Sprint_0.6B_1024px](https://huggingface.co/Efficient-Large-Model/Sana_Sprint_0.6B_1024px) | Apache 2.0 | Iris는 2026-10 3B 픽셀 공간 모델로 Turbo 4단계와 별도 인코더를 사용한다. NVIDIA SANA-Sprint는 1~4단계 계열이며 SANA 설치 문서는 4비트 구성에서 8GB 미만을 제시한다. 수치를 다른 체크포인트까지 적용하기 전에 확인한다. [Iris MLX 지원](https://github.com/mflux-community/mflux) · [SANA 설치·메모리](https://nvlabs.github.io/Sana/docs/installation/) | 저사양 폴백 후보. 실제 한국어 무문구 이미지와 실패율 우선 측정 |

## 조건부·상용 제한 가중치

| 모델 | 모델 가중치 조건 | 판단과 공식 근거 |
| --- | --- | --- |
| [MiniMaxAI/MiniMax-H3-Image](https://huggingface.co/MiniMaxAI/MiniMax-H3-Image) | 2026-11-10 Community License. 대한민국·EU·영국·미국 제외. 적용 지역 밖 모델 및 결과물 이용 등도 제한한다. | 국내 기본 후보에서 제외. [약관 I.3~5, V.4, Exhibit A](https://huggingface.co/MiniMaxAI/MiniMax-H3-Image/blob/main/LICENSE) |
| [Qwen/Qwen-Image-2.1](https://huggingface.co/Qwen/Qwen-Image-2.1) · [2.1-Turbo](https://huggingface.co/Qwen/Qwen-Image-2.1-Turbo) | Qwen Research License. 비상업 연구·평가 한정이며 상용에는 별도 계약이 필요하다. | 2.1은 통합 생성·편집, 최대 2K급 종횡비 및 RGBA 생성이 강점. 2512/Edit-2511의 Apache 2.0과 조건이 다르다. [2.1 약관 §1i·§2](https://huggingface.co/Qwen/Qwen-Image-2.1/blob/main/LICENSE) · [Turbo 약관](https://huggingface.co/Qwen/Qwen-Image-2.1-Turbo/blob/main/LICENSE) |
| [black-forest-labs/flux-3-image-klein](https://huggingface.co/black-forest-labs/flux-3-image-klein) | 2026-10 FLUX Kommunity v1.0. 모델 카드는 관계사 합산 연환산 총매출 US$5M 미만인 적격 사용자의 상업적 결과물 생성과 해당 용도의 운영을 명시한다. 가중치 다운로드는 동의가 필요하다. | 5.6B로 생성·편집과 최대 참조 10장. 16단계 증류 및 로컬 프롬프트 업샘플러를 포함한 조합을 검토한다. 상용 용도의 모델 재배포·서비스 이용 권한은 약관 적용을 별도로 확인한다. [공식 발표](https://bfl.ai/blog/flux-3-image-klein) · [BFL 모델 카드](https://huggingface.co/black-forest-labs/flux-3-image-klein/blob/main/README.md) |
| [black-forest-labs/FLUX.2-klein-9B](https://huggingface.co/black-forest-labs/FLUX.2-klein-9B) · [FLUX.2-dev](https://huggingface.co/black-forest-labs/FLUX.2-dev) | 모델 가중치는 FLUX 비상업 조건. 코드 GitHub 라이선스와 구별해야 한다. | Apache 2.0인 klein 4B를 회원 기능 후보로 유지. [BFL 모델별 표](https://bfl.ai/models/flux-2-klein) · [공식 가중치 약관](https://huggingface.co/black-forest-labs/FLUX.2-dev/blob/main/LICENSE.md) |
| [krea/Krea-2-Turbo](https://huggingface.co/krea/Krea-2-Turbo) · [briaai/Fibo-2.0-dev](https://huggingface.co/briaai/Fibo-2.0-dev) | Krea는 계열사 포함 최근 12개월 총매출 US$1M 미만만 상용 허용. Bria dev는 비상업용. | 회원 기본값의 자유로운 상용 후보와 구분. [Krea §2.3](https://github.com/krea-ai/krea-2/blob/main/docs/KREA-2-COMMUNITY-LICENSE) · [Bria 모델 카드](https://huggingface.co/briaai/Fibo-2.0-dev) |
| [nvidia/Cosmos3-Super-Text2Image-4Step](https://huggingface.co/nvidia/Cosmos3-Super-Text2Image-4Step) | OpenMDW 1.1, NVIDIA 카드는 상용 지원 명시. | 64B, 4~8개 H100/H200 또는 단일 B200 기준. 일반 회원 PC 경로에 비현실적이므로 서버급 비교 자료로만 활용. [NVIDIA 모델 카드](https://huggingface.co/nvidia/Cosmos3-Super-Text2Image-4Step) · [OpenMDW 1.1](https://openmdw.ai/license/1-1/) |

## 독립 평가와 개발팀 발표

아래는 2026-11-19 확인한 Artificial Analysis v2.1 `open-weights` 화면의 Elo와 95% 구간 반폭이다. 각 열은 동일 작업 안에서 비교한다. `—`는 확인한 화면에 해당 체크포인트의 정확한 행을 찾지 못했거나 해당 작업을 지원하지 않는 경우다. AA의 Open weights 필터에는 별도 상용 조건이 있는 모델도 들어가며, 표시된 API 단가는 로컬 추론 가격과 무관하다. [T2I 원본](https://artificialanalysis.ai/image/leaderboard/text-to-image/open-weights) · [편집 원본](https://artificialanalysis.ai/image/leaderboard/editing/open-weights) · [평가 방법](https://artificialanalysis.ai/methodology/image)

| 모델 | 텍스트 → 이미지 | 이미지 편집 |
| --- | ---: | ---: |
| MiniMax H3-Image | 1066 ± 14 | 1135 ± 16 |
| Qwen-Image-2.1 | 1047 ± 12 | 1082 ± 13 |
| FLUX 3 Image Klein | 1041 ± 11 | 1069 ± 13 |
| Fibo 2.0 | 1037 ± 11 | 1086 ± 13 |
| Ming-Image-0.1-Design | 1001 ± 9 | — |
| HiDream-O1-Image | 979 ± 10 | 952 ± 13 |
| Z-Image-Turbo | 937 ± 11 | — |
| FLUX.2 [klein] 9B | 931 ± 10 | 1013 ± 12 |
| ERNIE Image Turbo | 915 ± 10 | — |
| Qwen Image (초기 행) | 908 ± 16 | — |
| FLUX.2 [klein] 4B | 840 ± 12 | 941 ± 15 |

- Baidu가 게시한 GenEval 종합 점수는 ERNIE-Image-Turbo 0.8667(프롬프트 증강 미사용), 0.8510(사용), Z-Image-Turbo 0.8233이다. 독립 AA에서는 Z-Image-Turbo 937±11과 ERNIE-Image-Turbo 915±10이다. GenEval은 객체·배치 조건을, AA는 사람의 종합 선호도를 측정하므로 두 결과가 각각 적용되는 용도가 다르다. [Baidu GenEval](https://github.com/baidu/ERNIE-Image#geneval) · [AA T2I 원본](https://artificialanalysis.ai/image/leaderboard/text-to-image/open-weights)
- AA의 `Qwen Image Edit Plus 2511` 행은 996 ± 16이다. 정확한 로컬 체크포인트 `Qwen/Qwen-Image-Edit-2511`과 동일한 실행 구성이라는 근거가 없어 대체 점수로 사용하지 않는다. [AA 편집 원본](https://artificialanalysis.ai/image/leaderboard/editing/open-weights) · [로컬 모델 카드](https://huggingface.co/Qwen/Qwen-Image-Edit-2511)
- ImageBench V1은 별도 평가에서 로컬 Boogu Image Turbo 64.3/통과율 62%, 로컬 Qwen Image 2512 59.6, 로컬 Krea 2 Turbo 59.1을 게시한다. Arena의 사람 투표는 다른 프롬프트와 점수 척도를 사용하며, 해당 표에서는 Qwen-Image-2.1 1227±6(잠정), Z-Image-Turbo 1082±5, FLUX.2 klein 4B 1030±3 순서다. [ImageBench V1](https://imagebench.ai/) · [Arena T2I](https://arena.ai/leaderboard/image/text-to-image?license=open-source)
- Z-Image 개발팀의 2025-12-08 AA 8위/공개 가중치 1위는 당시 순위다. MOSS의 96.3%는 개발팀이 만든 영어·중국어 긴 문장 평가다. 이런 결과와 샘플 갤러리를 한국어 상품명·광고 문구 정확도나 AIMaster 작업 처리량으로 환산할 근거는 없다. [Z-Image 발표 이력](https://github.com/Tongyi-MAI/Z-Image) · [MOSS 기술 보고서](https://arxiv.org/abs/2610.23374)

## 공식 GitHub·Hugging Face 인기 스냅샷

2026-11-19 공개 원본의 `stargazers_count`/`forks_count`, Hub `downloads`/`likes` 값. Hub 다운로드는 최근 월간 집계이며 설치 회원 수, 실행 건수, 품질 점수와 별개다. 가중치 제작자와 Comfy 배포본 수치는 따로 읽는다. [GitHub API 문서](https://docs.github.com/en/rest/repos/repos#get-a-repository) · [Hub 다운로드 집계 문서](https://huggingface.co/docs/hub/models-download-stats)

| GitHub 공식 저장소 | 별 | 포크 | HF 정확한 ID 및 최근 월간 다운로드 / 좋아요 |
| --- | ---: | ---: | --- |
| [Tongyi-MAI/Z-Image](https://api.github.com/repos/Tongyi-MAI/Z-Image) | 12,165 | 835 | [Tongyi-MAI/Z-Image-Turbo](https://huggingface.co/api/models/Tongyi-MAI/Z-Image-Turbo) 807,620 / 5,629 · [Tongyi-MAI/Z-Image](https://huggingface.co/api/models/Tongyi-MAI/Z-Image) 56,548 / 1,307 |
| [black-forest-labs/flux2](https://api.github.com/repos/black-forest-labs/flux2) | 2,880 | 227 | [black-forest-labs/FLUX.2-klein-4B](https://huggingface.co/api/models/black-forest-labs/FLUX.2-klein-4B) 437,305 / 1,128 · [base-4B](https://huggingface.co/api/models/black-forest-labs/FLUX.2-klein-base-4B) 710,603 / 198 · [9B](https://huggingface.co/api/models/black-forest-labs/FLUX.2-klein-9B) 110,247 / 1,856 |
| [QwenLM/Qwen-Image](https://api.github.com/repos/QwenLM/Qwen-Image) | 8,487 | 568 | [Qwen/Qwen-Image](https://huggingface.co/api/models/Qwen/Qwen-Image) 373,868 / 2,699 · [2512](https://huggingface.co/api/models/Qwen/Qwen-Image-2512) 39,105 / 995 · [Edit](https://huggingface.co/api/models/Qwen/Qwen-Image-Edit) 150,355 / 2,585 · [Edit-2511](https://huggingface.co/api/models/Qwen/Qwen-Image-Edit-2511) 240,756 / 1,568 · [2.1](https://huggingface.co/api/models/Qwen/Qwen-Image-2.1) 288,581 / 3,685 · [2.1-Turbo](https://huggingface.co/api/models/Qwen/Qwen-Image-2.1-Turbo) 30,481 / 1,146 |
| [OpenMOSS/MOSS-Image](https://api.github.com/repos/OpenMOSS/MOSS-Image) | 2,964 | 175 | [OpenMOSS-Team/MOSS-Image-SFT](https://huggingface.co/api/models/OpenMOSS-Team/MOSS-Image-SFT) 21,055 / 978 · [Base](https://huggingface.co/api/models/OpenMOSS-Team/MOSS-Image-Base) 12,339 / 682 · [Comfy-Org/MOSS-Image](https://huggingface.co/api/models/Comfy-Org/MOSS-Image) 6,356,810 / 730 |
| [HiDream-ai/HiDream-O1-Image](https://api.github.com/repos/HiDream-ai/HiDream-O1-Image) | 1,344 | 41 | [HiDream-ai/HiDream-O1-Image](https://huggingface.co/api/models/HiDream-ai/HiDream-O1-Image) 40,994 / 564 |
| [boogu-project/Boogu-Image](https://api.github.com/repos/boogu-project/Boogu-Image) | 1,007 | 56 | [Boogu/Boogu-Image-0.1-Turbo](https://huggingface.co/api/models/Boogu/Boogu-Image-0.1-Turbo) 684 / 72 · [Edit-Turbo](https://huggingface.co/api/models/Boogu/Boogu-Image-0.1-Edit-Turbo) 224 / 56 |
| [inclusionAI/Ming-Image](https://api.github.com/repos/inclusionAI/Ming-Image) | 235 | 15 | [inclusionAI/Ming-Image-0.1-Design](https://huggingface.co/api/models/inclusionAI/Ming-Image-0.1-Design) 872 / 442 |
| [baidu/ERNIE-Image](https://api.github.com/repos/baidu/ERNIE-Image) | 518 | 36 | [baidu/ERNIE-Image-Turbo](https://huggingface.co/api/models/baidu/ERNIE-Image-Turbo) 2,801 / 413 |
| [black-forest-labs/flux-3-image-klein](https://api.github.com/repos/black-forest-labs/flux-3-image-klein) | 203 | 19 | [black-forest-labs/flux-3-image-klein](https://huggingface.co/api/models/black-forest-labs/flux-3-image-klein) 151,721 / 1,051 |
| [MiniMax-AI/MiniMax-H3-Image](https://api.github.com/repos/MiniMax-AI/MiniMax-H3-Image) | 420 | 23 | [MiniMaxAI/MiniMax-H3-Image](https://huggingface.co/api/models/MiniMaxAI/MiniMax-H3-Image) 759,661 / 1,580 |
| [krea-ai/krea-2](https://api.github.com/repos/krea-ai/krea-2) | 987 | 80 | [krea/Krea-2-Turbo](https://huggingface.co/api/models/krea/Krea-2-Turbo) 83,304 / 2,031 |

## 로컬 실행 엔진

| 실행 엔진 | GitHub 별 / 포크 | 접점과 적용 |
| --- | ---: | --- |
| [ComfyUI](https://api.github.com/repos/Comfy-Org/ComfyUI) | 147,524 / 17,640 | GPL 3.0. Windows 패키지와 모델별 워크플로. `/prompt` 검증·큐, `prompt_id`, `/ws`, `/history/{prompt_id}`, `/view`, `/interrupt`로 로컬 작업을 제어한다. 기본 경로는 로컬 노드만 포함한 검수된 그래프를 사용하고, 엔진 자체를 동봉할 때 GPL 제3자 의무를 별도 검토한다. [ComfyUI 저장소](https://github.com/Comfy-Org/ComfyUI) · [공식 API 문서](https://docs.comfy.org/development/comfyui-server/comms_routes) |
| [Hugging Face Diffusers](https://api.github.com/repos/huggingface/diffusers) | 34,941 / 7,490 | Apache 2.0. PyTorch 파이프라인, 공식 가중치 연동, 모델 CPU 오프로딩과 양자화 옵션. 고정된 모델과 코드 버전으로 재현성을 관리하는 Python 워커 후보. [공식 메모리 최적화](https://huggingface.co/docs/diffusers/optimization/memory) · [저장소](https://github.com/huggingface/diffusers) |
| [InvokeAI](https://api.github.com/repos/invoke-ai/InvokeAI) | 29,117 / 3,121 | Apache 2.0. 자체 편집 UI가 필요한 경우의 대안과 Qwen 로컬 메모리 실측 문서 출처. [저장소](https://github.com/invoke-ai/InvokeAI) · [Qwen 모델 문서](https://v7.invoke.ai/users-guide/models/local-models/qwen-image/) |
| [stable-diffusion.cpp](https://api.github.com/repos/leejet/stable-diffusion.cpp) | 8,069 / 975 | MIT. ggml 기반 C/C++ 및 양자화 선택지. FLUX.2, Z-Image, Qwen 등 지원 목록과 원하는 편집 모드별 기능을 확인한다. [지원표 및 백엔드](https://github.com/leejet/stable-diffusion.cpp) |
| [mflux](https://api.github.com/repos/mflux-community/mflux) | 2,626 / 216 | MIT. Apple Silicon MLX 기반 CLI/Python, Z-Image 및 FLUX.2 klein 4B 생성·편집/양자화 경로를 제공한다. Mac의 통합 메모리와 NVIDIA VRAM 수치는 직접 대입할 수 없다. [공식 지원표](https://github.com/mflux-community/mflux) · [FLUX.2 지원 문서](https://github.com/mflux-community/mflux/blob/main/src/mflux/models/flux2/README.md) |

비교 실행 시 고정 모델 ID·리비전, 인코더·VAE 파일, 정밀도, 엔진 버전, 노드, 해상도, 스텝과 seed를 기록한다. 상품 실사·한글 홍보 배너·참조 이미지 편집을 각각 비교하며 첫 실행과 반복 실행의 p50/p95, 최대 GPU/호스트 메모리, 실패율을 기록한다. 한글 정확성 책정에는 OCR과 육안 검수를 병행하며, 글자가 정확해야 하는 결과물은 텍스트를 별도 합성하는 방식과도 품질을 비교한다.
