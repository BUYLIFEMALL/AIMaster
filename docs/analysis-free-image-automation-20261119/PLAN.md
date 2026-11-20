# AI 무료 이미지 자동화 개발 플랜

2026-11-19 · IMG-20261119-PLAN · Codex Master

**상태** 개발 방향 승인 · 주인님 담당자 지정 대기. 첫 착수는 P0 Windows 실기 비교다. 담당 범위, 검수 결과 양식과 MiniMax 허가 신청 절차는 [인수인계](HANDOFF.md)에 있다.

## 제품 결정안

AI 무료음악 자동화처럼 웹에서 작업을 정하고 회원 PC에서 실행하는 독립 프로그램이다. 가칭 「AI 무료 이미지 자동화」, 폴더 후보 `free-image-studio`. 생성·프롬프트 작성·한글 문구 합성·저장은 모두 키 없이 동작해야 한다. 모델·런타임을 처음 내려받을 때 인터넷이 필요하고, 생성 시에는 회원 PC의 연산과 디스크를 사용한다. 무료 배포와 회원의 이커머스·콘텐츠 상업 활용을 함께 고려해, 조건이 명확한 공개 가중치와 구성 파일을 기본 채택한다. 회원의 API 키·외부 AI 계정 등록 단계는 0회다.

**1차 모델 후보는 Z-Image Turbo와 FLUX.2 klein 4B다.** 둘 다 기존 엔진에 있고, Apache 2.0이다. 설치된 모델을 우선 사용하고, 설치 모델이 없으면 PC 검사와 실측 결과를 바탕으로 한 가지 구성만 추천한다. 사진형에는 Z-Image Turbo, 빠른 시안에는 FLUX.2 klein 4B를 검증한다. 두 모델의 기본값과 사양 등급은 P0 실측 후 확정한다. [Z-Image Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) · [FLUX.2 klein 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B)

Artificial Analysis v2.1의 2026-11-19 확인값은 생성에서 Z-Image Turbo **937±11**, ERNIE-Image-Turbo **915±10**, FLUX.2 klein 4B **840±12**, 편집에서 FLUX.2 klein 4B **941±15**다. 생성 사용자 선호는 Z-Image Turbo가 앞섰다. FLUX.2 klein 4B의 채택 근거는 작은 구성과 편집 경로이며, 한국어 작업·양자화·PC 속도는 자체 실측으로 판단한다. [독립 생성 평가](https://artificialanalysis.ai/image/leaderboard/text-to-image/open-weights) · [독립 편집 평가](https://artificialanalysis.ai/image/leaderboard/editing/open-weights)

**첫 품질 비교 모델은 ERNIE-Image-Turbo다.** Apache 2.0이고 Baidu가 공개한 GenEval에서 프롬프트 확장 없이 0.8667을 기록했다. Z-Image-Turbo의 0.8233과 같은 공개 표 안에서 비교할 수 있다. 이 점수는 Baidu 측 재평가이며 실제 AIMaster 양자화 설정의 결과는 P0에서 측정한다. 편집은 FLUX.2 klein 4B 참조 이미지 지원을 먼저 연결하고, 회원 PC에서 감당할 수 있을 때 Qwen-Image-Edit-2511을 품질 비교에 넣는다. Qwen-Image-2512는 고사양 텍스트 생성 대조군이다. [Baidu 평가표](https://ernie.baidu.com/research/posts/ernie-image/) · [ERNIE-Image-Turbo 라이선스](https://huggingface.co/baidu/ERNIE-Image-Turbo/blob/main/LICENSE) · [Qwen-Image-Edit-2511](https://huggingface.co/Qwen/Qwen-Image-Edit-2511) · [Qwen-Image-2512](https://huggingface.co/Qwen/Qwen-Image-2512)

상위권 허용 라이선스 모델도 PC 요건을 함께 본다. Ming-Image-0.1-Design은 MIT로 공개됐으며 독립 평가 생성 Elo 1001이지만, 제작사 검증 환경은 VRAM 80 GiB다. 고사양 디자인 비교에만 둔다. MOSS-Image-SFT는 Apache 2.0이고 최신 `stable-diffusion.cpp`에 지원이 있어 추후 후보로 두되, 별도 9B 텍스트 인코더를 포함한 실제 메모리와 비교 품질을 먼저 확인한다. [Ming 모델 카드](https://huggingface.co/inclusionAI/Ming-Image-0.1-Design) · [MOSS 모델 카드](https://huggingface.co/OpenMOSS-Team/MOSS-Image-SFT) · [독립 생성 평가](https://artificialanalysis.ai/image/leaderboard/text-to-image/open-weights)

별도 런타임을 추가할 가치가 있는지도 확인한다. Boogu-Image-0.1-Turbo는 Apache 2.0이고 ImageBench V1.2의 전체 점수 64.3, 과제 통과율 62.0%를 기록했다. 공식 저장소는 생성 모델의 12GB 오프로딩 구성을 제시한다. HiDream-O1-Image는 MIT 가중치이며 독립 평가 생성·편집 Elo가 각각 979·952다. 두 모델은 기존 엔진 기반 P0 이후의 비교 후보로 둔다. [ImageBench V1.2](https://imagebench.ai/imagebench-v1) · [Boogu 실행 환경](https://github.com/boogu-project/Boogu-Image) · [HiDream 모델 카드](https://huggingface.co/HiDream-ai/HiDream-O1-Image)

MiniMax H3-Image는 Artificial Analysis 공개 가중치 부문 생성·편집 1위였으나 공개 라이선스 적용 지역에 대한민국이 포함되지 않는다. Qwen-Image-2.1은 상업 이용에 별도 라이선스가 필요하다. FLUX 3 Image Klein은 생성과 편집의 유력 비교 모델이지만 모델 가중치에 게이트와 별도 조건이 있다. 공식 모델 카드는 계열사 포함 연환산 총매출 500만 달러 미만 등 자격 요건을 충족한 사용자의 상업적 출력 생성 예외를 명시한다. 세 모델은 출시 후보에서 제외한다. [생성 평가](https://artificialanalysis.ai/image/leaderboard/text-to-image/open-weights) · [편집 평가](https://artificialanalysis.ai/image/leaderboard/editing/open-weights) · [H3-Image 라이선스](https://huggingface.co/MiniMaxAI/MiniMax-H3-Image/blob/main/LICENSE) · [Qwen 라이선스](https://huggingface.co/Qwen/Qwen-Image-2.1/blob/main/LICENSE) · [FLUX 3 가중치 모델 카드](https://huggingface.co/black-forest-labs/flux-3-image-klein)

세부 인기도·성능·라이선스 근거는 [모델 조사](MODEL_RESEARCH.md)를 참조한다.

## 기존 구현과 채택 범위

| 항목 | 기존 방식 | 무료 이미지 자동화 채택안 |
|---|---|---|
| 실행 | 무료음악은 웹 + 로컬 엔진. 음악 엔진의 이미지 작업은 `stable-diffusion.cpp` 고정 릴리스가 실행 | 기본 추론 엔진과 설치·진단·실행 흐름을 공용화. 이미지 사용자는 설치 과정에서 음악 모델 다운로드 없이 그림 구성만 준비 |
| 연결 | 이미지 스튜디오는 6자리 코드를 통해 같은 로컬 엔진에 연결. 기존 이미지 사이트에서 허용되는 엔드포인트와 작업 타입을 제한 | 새 사이트와 기존 사이트의 권한을 명시적으로 등록. 로컬 엔진에서 사이트·회원에 연결된 작업과 결과만 조회·다운로드·취소 가능하도록 검증. 설치 버전에 따라 새 화면에서 가능한 기능을 표시 |
| 모델 | `ImageModels`에 모델·VAE·텍스트 인코더 저장. 파일 크기·SHA-256, 이어받기, 설치 영수증, GPU별 양자화 안내 | 캐시·검증 로직 재사용. 이미 받은 동일 파일은 한 번만 저장. 모델 항목마다 배포처·리비전·해시·라이선스·필요 공간 기록. 옵션 추가 전에 기존 캐시와 데이터 호환 확인 |
| 생성 | 현지 이미지 작업은 영어 프롬프트 중심, 1024×1024 PNG 한 장. 유료 스튜디오는 1단계 프롬프트 보강, 2단계 여러 공급자 선택과 생성 | 한 화면에서 한국어 설명·용도·비율·장수 선택. 무료 프리셋과 사용자 편집 가능 프롬프트 제공. 1:1·16:9·9:16은 엔진에서 각 비율로 직접 생성하고 필요할 때 목표 픽셀로 맞춤 |
| 대기열 | 무료음악은 대기·진행·완료·실패·취소·중단 상태를 디스크에 기록하고 재시작 때 진행 중인 작업을 중단으로 처리 | 접수 ID로 중복 방지, 항목별 시드·모델·상태 보존, GPU 한 번에 한 작업. 웹 탭을 닫아도 엔진이 켜져 있으면 진행. 진행 여부가 불확실한 항목은 자동 재생성 없이 기존 상태부터 확인 |
| 저장 | 무료음악은 내 PC 보관. 이미지 스튜디오의 내 PC 그림은 PNG 다운로드와 웹 갤러리 저장을 제공 | 지정 폴더로 자동 저장하고 프로젝트·프롬프트·시드·모델 버전 기록. 생성물·참조 이미지·프롬프트 본문은 서버 업로드 0으로 설계. 로컬 작업 기록과 임시 파일의 기한 및 사용자가 저장한 최종 파일의 수명을 매뉴얼에서 안내 |
| 한글 | 이미지 모델별 글자 품질 편차 | 한글 제목·가격·CTA는 사용자가 입력한 문자열을 로컬에서 이미지 위에 렌더링. 그림 자체에 글을 생성하는 성능은 별도로 평가 |

근거는 [무료음악 개발 지침](../../free-music-studio/AGENTS.md), [로컬 이미지 실행기](../../free-music-studio/engine/src/imageArt.mjs), [대기열](../../free-music-studio/engine/src/queue.mjs), [연결 범위](../../free-music-studio/engine/src/security.mjs), [이미지 대시보드 화면 코드](../../ai-image-studio/app/(dashboard)/dashboard/page.tsx), [1장 생성 패널](../../ai-image-studio/components/LocalPcImagePanel.tsx), [이미지 스튜디오 배포 기록](../../ai-image-studio/AGENTS.md)이다. Aside로 [운영 대시보드](https://ai-image-studio.buylife.xyz/dashboard)를 열었을 때 로그인 화면으로 이동했고, 로그인 내부 화면은 저장소의 화면 코드와 배포 기록으로 확인했다.

## 추론 엔진

| 런타임 | 역할 | 선택 이유 |
|---|---|---|
| [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) · MIT | 회원용 기본 엔진 | 기존 설치·캐시·작업 실행 재사용. Windows CUDA를 첫 검증 대상으로 삼고 Vulkan·Metal·CPU는 경로별 실측 후 지원 표시. 기존 고정 버전과 신규 후보 릴리스는 같은 파일과 같은 시드로 비교 |
| [ComfyUI](https://github.com/Comfy-Org/ComfyUI) · GPL-3.0 | 연구·성능 비교용 별도 실행 환경 | 공식 워크플로를 재현해 참조 편집과 신규 모델을 먼저 확인. 출시 패키지에 편입될 경우 라이선스·패키징을 별도로 결정 |
| [Diffusers](https://github.com/huggingface/diffusers) · Apache 2.0 | 모델 카드 기준 출력 비교 | 공식 파이프라인으로 같은 모델의 양자화 전후를 비교하는 데 사용. 설치 크기와 복잡도를 실측하고 기본 설치 범위를 결정 |

호환성은 최신 업스트림 지원, 고정 빌드의 실제 동작, UI 노출의 세 단계로 확인한다. `stable-diffusion.cpp`의 최신 편집 경로가 있어도 현재 AIMaster 로컬 작업이 참조 이미지를 받는다는 뜻은 아니다. 기존 고정 실행 파일의 참조 이미지 옵션과 인코더 구성을 먼저 검증한다. [업스트림 편집 기능](https://github.com/leejet/stable-diffusion.cpp/blob/master/docs/edit.md)

## 1차 사용자 흐름

1. **시작하기**에서 엔진 열기·연결, PC에 맞는 모델 준비, 저장 폴더 확인. 기존 엔진과 모델이 있으면 설치를 건너뛴다.
2. **만들기**에서 블로그 대표 이미지·유튜브 썸네일·상품 배경 중 선택한다. 한 줄 설명이나 여러 줄의 목록을 붙여 넣고 비율·장수를 설정한다. 한 프로젝트에서 프리셋과 설정을 다시 사용한다.
3. **일괄 시작** 후 내 PC 대기열에서 실행·검사·PNG 저장이 이어진다. 1차 상한은 실행당 24장으로 잡고 실측 후 조정한다. 시안 비교는 같은 요청에서 모델 또는 시드만 다르게 한 결과를 나란히 본다.
4. **작업 기록**에서 진행률·실패 원인·실제 이미지 파일을 확인하고, 실패·중단 항목만 골라 다시 시작한다. 전체 일시정지와 개별 취소를 제공한다. 파일이 저장된 항목은 재실행 시 중복 저장을 방지한다.

처음 설정 최대 **3단계** · 작업당 **시작 1회** · 실행 중 **조작 0회** · 연결 승인 **1회** · 유료 AI 호출 동의 **0회**. 엔진이나 기기가 꺼지면 실행이 중단되고, 운영체제의 절전이나 로그인 여부도 시작 가능 조건에 표시한다. 브라우저를 닫아도 실행할 수 있는 대기열을 1차 자동화로 정의한다. PC가 켜져 있을 때의 예약 실행과 폴더 감시는 2차 검토에 둔다.

## 작업 순서와 완료 조건

| 단계 | 구현·검증 범위 | 완료 조건 |
|---|---|---|
| P0 · 실제 모델 선발 | Windows 실기에서 Z-Image Turbo·FLUX.2 klein 4B·ERNIE-Image-Turbo 비교. 기존 이미지 결과도 동일 평가표의 참고 자료로 사용 | 4·6·8·12·16GB 이상 구간 중 확보한 장비와 GPU 이름·드라이버·런타임·모델 리비전·양자화·VRAM·RAM·디스크 실측을 기록. 실제 검증 구간만 지원 표기 |
| P1 · 이미지 생성 제품 | 기존 엔진 연결·모델 관리·프리셋·3개 비율·일괄 작업·로컬 보관·일시정지 및 재개 | 새 설치와 기존 무료음악 설치 모두에서 생성, 다운로드 중단/이어받기, 24장 두 묶음, 새로고침·탭 종료·엔진 재시작, 저장 권한 오류, 중복 접수, 다른 계정 격리 통과. 기존 음악·앨범 이미지·이미지 스튜디오 단건 정상 |
| P2 · 참조 편집과 내보내기 | FLUX.2 klein 4B 참조 기반 편집, 한글 오버레이, PNG·JPG·WebP·ZIP, 필요한 경우 바나나 캔버스·변환 스튜디오 연결 | 원본 보존, 명시적 파일 내보내기, 동일 참조·시드 기록, 독립 사용 검수. Qwen-Image-Edit-2511은 품질 개선과 사양 적합성이 확인될 때 추가 |
| P3 · 반복 업무 | 작업 설정 저장, 목록 처리 예약, 선택적 폴더 감시, 추가 플랫폼 검증 | 사용자가 명시적으로 켠 자동 실행에 일시정지·실행 상한·작업 기록을 적용. 무인 상태의 실패와 저장 공간 부족을 시험 |

### P0 품질·속도 시험

- 자체 테스트 24개로 시작한다. 실사·블로그, 상품 배경, 썸네일 구도, 일러스트를 각각 6개로 구성하고 세 비율을 나눠 쓴다. 원본 이미지와 프롬프트는 고정하고 모델당 두 시드를 사용한다. 편집용 참조 사진·상품 12개는 P2에 별도 사용한다.
- 모델명과 양자화 설정을 가리고 두 사람이 **요청 준수, 시각 품질, 결과 사용 가능 여부**를 평가한다. 편집은 인물/상품 일관성과 수정 외 영역 보존을 추가한다. 한국어 원문과 영문 확장본은 기록을 나누고, 정확한 한글 오버레이는 사람이 문구와 대조한다.
- 첫 다운로드·모델 로드, 생성 p50/p95, 최대 VRAM·RAM, 장당 저장까지 걸린 시간, 배치 성공률, 오프라인 생성, 취소 및 재시작 후 중복 파일을 측정한다. 공개 벤치마크 점수는 참고하고, 자사 데이터의 성능값은 이 표에 직접 기록한다.
- 첫 출시 후보 통과 기준은 기본 모델의 결과 사용 가능률 80% 이상, 검증 장비별 24장 두 묶음에서 미설명 실패 0건 및 중복/다른 계정 데이터 노출 0건이다. 대체 후보를 기본으로 올리는 기준은 사용 가능률 10%p 이상 개선과 목표 등급의 메모리·지연 허용 여부다. 속도 한도는 첫 실측을 보고 장비 등급별로 정한다.

## 개발·배포 경계

- 한국어 프롬프트 자동 확장은 프리셋·직접 편집부터 제공한다. 별도 무료 로컬 언어 모델은 P0 이후 품질과 설치 비용을 비교하고, 배포하기로 하면 가중치 이용 조건을 확인한다.
- 서버 이미지 저장과 별도 운영 DB 추가는 1차 범위에서 제외한다. 출시할 때 메인 회원 권한을 연동하고 무료 생성 기능에서 외부 AI 키 호출·요금이 없는지 네트워크와 코드로 확인한다. 최종 결과를 다른 서비스에 저장하는 기능은 회원이 명시적으로 실행할 때 해당 서비스의 보관·용량 규칙을 적용한다.
- 첫 프로그램 구현 시 `NOTICE`·`public/ai.txt`·`public/robots.txt`와 설치본 고지를 적용한다. 공개 소개는 검색·광고·AI 검색에 허용하고 로그인 작업 화면은 검색 제외한다. 배포 전 저작권 검사와 저장공간 위젯 점검을 수행한다. 엔진·모델별 원 라이선스 고지도 설치본 및 모델 정보에서 확인할 수 있게 한다.
- 담당 지정 후 P0에서 고정 엔진과 현재 모델 구성의 실제 성능을 확인한다. 기존 엔진 수정 범위와 외부 런타임 편입은 P0 결과를 바탕으로 확정한다. H3-Image는 별도 허가 범위가 확인되면 재검토한다. 기존 프로그램 두 곳은 저작권 고지 검사 0건을 확인했다. 제품 폴더 생성, 실기 이미지 생성, 운영 배포는 아직 시작하지 않았다.
