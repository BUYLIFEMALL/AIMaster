# AI 무료 이미지 자동화 개발 담당자 인수인계

2026-11-19 · IMG-20261119-PLAN · Codex Master

## 현재 상태

| 항목 | 상태 |
|---|---|
| 주인님 결정 | 무료 후보로 개발 진행. 개발 담당자는 주인님이 지정. MiniMax H3-Image의 신청 방법은 별도 조사 |
| 개발 담당자·검수 담당자 | 구현 CC-ECOM-01 · 검수 CX-QA-01 (IMG-20261119-PLAN, `.ai/master-status.json` 기준. 2026-11-21 정정 — 이 문서 작성 당시는 미지정) |
| 작업 상태 | 검토 중. P0 실기 비교 완료([P0 결과](P0_RESULTS.md)), 새 웹 플랜([P1 웹 플랜](P1_WEB_PLAN.md))에 따라 `free-image-studio/` 모의 시험 단계. 늦게 끝나는 변환을 흉내 낸 모의 검수는 맥미니 13/13 수락(`af10c9cd8`). **가짜 변환 지연을 지원하는 격리 브라우저 환경이 없어 실제 React 화면 검수는 보류.** 프로그램 등록·실제 AI 호출은 대기. 배포·운영 DB 변경 없음 |
| 첫 착수 | P0 실기 비교. Z-Image Turbo와 FLUX.2 klein 4B로 기존 엔진 기준값 확보 |

## 첫 작업

1. `AI_TEAM_RULES.md`와 최신 `docs/ACTIVE_WORK.md`, [.ai/FILE_OWNERSHIP.md](../../.ai/FILE_OWNERSHIP.md), 팀 인수인계를 읽는다. 담당 범위의 점유와 `git status --porcelain`·`git diff`를 대조한 뒤 자기 범위를 등록한다.
2. [무료음악 로컬 이미지 실행기](../../free-music-studio/engine/src/imageArt.mjs), [작업 대기열](../../free-music-studio/engine/src/queue.mjs), [연결·허용 범위](../../free-music-studio/engine/src/security.mjs), [이미지 스튜디오 연결 코드](../../ai-image-studio/lib/localEngine.ts), [단건 UI](../../ai-image-studio/components/LocalPcImagePanel.tsx)를 읽는다. 로컬 엔진 고정 릴리스, 다운로드 영수증, 기존 `ImageModels` 위치와 설치판을 기록한다. 테스트 대상으로 합의되지 않은 다른 사용자의 작업·엔진·데이터는 그대로 둔다.
3. 검증 가능한 Windows GPU에서 Z-Image Turbo와 FLUX.2 klein 4B로 기존 1024×1024 경로의 1장 생성과 결과 저장을 확인한다. 모델과 런타임을 고정하고, 생성용 24개 작업·각 2개 시드로 품질·속도·메모리를 비교한다. 현재 경로가 정사각형 중심이므로 16:9·9:16은 실제 크기를 지정할 수 있는 시험 경로가 갖춰졌을 때 측정하고, 그 전에는 미검증으로 기록한다.
4. 여유 GPU가 있으면 ERNIE-Image-Turbo를 공개 가중치의 품질 대조군으로 추가한다. 기존 고정 엔진의 모델 지원을 확인하고, 필요한 경우 검증용 런타임에서 별도로 돌린다. 생성 모델 인기도, 공개 벤치마크, 자체 실기 결과를 각각 기록한다. 가용 장비·메모리에서 못 돌린 후보는 근거와 함께 미검증으로 남긴다.
5. Windows 실측 결과로 기본 모델·권장 양자화·지원 사양·우선 구현 범위를 제안한다. 기존 무료음악과 이미지 스튜디오 양쪽이 공용 엔진을 사용하므로 수정 전 영향 파일과 기존 회원 호환 검증을 Master에 공유한다.

### 다음 구현 범위

| 단계 | 개발 범위 | 검수 증거 |
|---|---|---|
| P0 | 실제 모델·GPU 비교 | 모델·양자화·시드·런타임 리비전, GPU/VRAM/RAM, 콜드/웜 시간, p50/p95, 장당 저장 시간, 성공률, 대표 결과 및 실패 원인 |
| P1 | 설치/재연결, 장치 추천, 프리셋, 1:1·16:9·9:16, 일괄 생성, 자동 저장 | 24장 두 묶음, 앱 재접속·탭 종료·엔진 재시작, 동시 시작·접수 중복 방지·취소·저장 오류, 회원/사이트 격리, 기존 음악·이미지 동작 |
| P2 | 참조 이미지 편집, 한글 문구 합성, 파일 내보내기 | FLUX.2 klein 4B 실제 참조 입력과 편집, 원본 보존, 문자열 일치, 지원 형식과 ZIP 확인 |
| P3 | 예약·폴더 감시, 대상 기기 확장 | 사용자가 설정한 기간·횟수 안에서 작동, 일시정지·실패 상태 표시, 사양별 실기 |

무료 생성 경로는 API 키 0개, 유료 AI 호출 0건, 서버 이미지 업로드 0건이 기준이다. 처음 설정은 최대 3단계, 반복 생성은 시작 1회, 실행 중 추가 조작 0회를 목표로 한다. 새 프로그램 폴더를 만들 때 `NOTICE`와 웹 공개 고지를 적용·점검하고, 실제 설치본·배포 전 검색 노출, 제3자 라이선스, 저장공간 위젯을 확인한다.

### 담당자 반환 양식

- 작업 ID / 역할·세션명 / 작업한 파일 / 기준 및 결과 Git SHA
- 사용한 장비와 GPU, 엔진·모델·양자화 리비전, 테스트 실행 조건
- 모델별 결과 링크, 품질 판정과 p50/p95·최대 VRAM·실패 수, 미검증 항목
- 기존 무료음악·이미지 스튜디오 영향 및 다음에 필요한 범위·결정

## MiniMax H3-Image 한국 개인 사용 허가 신청

**허가 요청 대상**은 `MiniMaxAI/MiniMax-H3-Image`의 **한국 내 개인 로컬 실행 및 비상업 개발 검증**이다. H3 영상 모델과 H3-Image는 모델 및 약관이 각각 있다. H3-Image 라이선스 §I.5·§II·§V.4는 대한민국을 적용 지역에서 제외하고, 제외 지역의 신청자는 MiniMax에 별도 허가를 문의할 수 있다고 안내한다. [H3-Image 모델 카드](https://huggingface.co/MiniMaxAI/MiniMax-H3-Image) · [H3-Image 라이선스](https://huggingface.co/MiniMaxAI/MiniMax-H3-Image/blob/main/LICENSE)

1. MiniMax 계정으로 [공식 Licensing 콘솔](https://platform.minimax.io/console/license)을 연다. 모델 카드에서도 이 콘솔을 별도 서면 승인 신청 경로로 연결한다. 2026-11-19 미로그인 브라우저에서 확인했을 때 로그인 화면으로 이동했으며, 로그인 이후의 항목은 확인하지 않았다. 제품을 지정할 수 있으면 **MiniMax H3-Image**, 지역은 **South Korea / Republic of Korea**, 목적은 **personal, non-commercial local evaluation**으로 명시한다. 모델 또는 개인 유형 선택이 없으면 문의 내용에 직접 쓴다.
2. 본인 실제 이름과 회신 이메일, 신청 국가, 사용 환경, 기간, 활용 범위를 적는다. 비공개 개인 테스트인 경우 본인 소유 PC 1대, 서버/API 제공 없음, 제3자 배포 없음, 결과물 외부 공개 없음 등 실제 범위를 알린다. 텍스트 인코더와 VAE, 필요하면 공식 프롬프트 보강 모델의 접근·사용 권한도 함께 확인한다.
3. 콘솔에서 한국 개인 접수를 지원하는지 확인하기 어려우면 MiniMax 공식 API 지원 연락처 `api@minimax.io`에 **H3-Image 전용 신청 링크와 개인 접수 방법**을 문의한다. 공개 [H3 제외지역 양식](https://platform.minimax.io/h3-license)은 연결된 약관이 H3 모델이고 회사명·업무 이메일·매출 항목을 요구한다. H3-Image·개인 신청에 적용된다는 안내를 받으면 그 안내에 따라 작성한다. 개인 신청에 회사 정보를 임의로 기입하지 않는다. [MiniMax 지원 연락처](https://platform.minimax.io/protocol/privacy-policy)
4. 회신에서 **허용 모델과 구성 파일, 국가, 기간, 사용료·라이선스 비용, 결과물 활용 조건**을 확인한다. 허가가 개인 비공개 평가에 한정되면 사용자 배포와 상업적 활용은 별도 범위로 신청한다. 신청자의 의무와 안전조치, 제3자 이용 약관 승계 여부를 실제 적용 범위에 맞춰 확인한다.

문의 문구 예시

> **Subject — MiniMax-H3-Image license request for personal local use in South Korea**
>
> I am an individual developer based in South Korea. Does MiniMax accept license requests from individuals for MiniMaxAI/MiniMax-H3-Image? I would like written permission to run the model on my own computer in South Korea for private, non-commercial development and evaluation. There would be no hosted service, redistribution, or public sharing of outputs. Please let me know which application form to use, what information you require, and whether any fees or additional terms apply. Please also confirm whether permission covers the required text encoder and VAE.

**신청 상태** 공식 콘솔의 로그인 전 경로 확인까지 완료. 개인 접수 가능 여부·심사 기간·비용은 MiniMax 회신으로 확인한다. 신청서 제출과 MiniMax에 대한 연락은 하지 않았다. 제품 P0·P1은 이 허가와 독립적으로 진행할 수 있다.
