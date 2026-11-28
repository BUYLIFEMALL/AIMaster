# 공용 엔진 0.9.2 AdminPC 덮어 설치 검수

Codex-test · CX-QA-ADMIN-01 · 요청 `msg_8a7635134776` · AdminPC RTX 5080

**판정: 설치·호환·무료음악 실기 통과. ego lite의 실제 프로토콜 확인창과 선택 항목인 0.9.1 되돌리기 검수는 남아 있다.**

| 항목 | 결과 |
|---|---|
| 설치 전 조건 | 공개 0.9.1(설치 EXE 0.9.1.0), 47821 준비·연결·CUDA. 활성 큐 0, 별도 렌더 프로세스 0, 하나의 엔진 프로세스 트리 확인. |
| 후보 및 실행 | 31ad47e25의 `AI-Free-Music-Engine-Setup-0.9.2.exe`, 112,168,235바이트. SHA-256 `5e03c7fdce063b706684a6e2d4a66256a5f6ea5abf824a64f4c0f60fb8bfd90b`. 로컬 사본 해시 재확인. 숨김 모드 명령은 자동 검토에서 차단되어 실행되지 않았다. Orca의 일반 설치 화면을 한 번 열어 설치를 검수했다. |
| 설치·등록 비교 | 제거 등록 키 한 개, 설치와 제거 경로, Run 한 개, `freemusic-engine` 등록값, 바로가기 두 개의 대상·인자 모두 일치. 설치된 EXE 제품 버전 0.9.2.0. |
| MuiCache | 설치 전 `FriendlyAppName`과 `ApplicationCompany` 두 값 존재, 설치 직후 두 값 모두 제거. 기존 다른 값 1,447개의 변경·삭제 0. 새로 생긴 두 값은 실행한 설치 프로그램 자체의 캐시였다. |
| 사용자 데이터 | 음악 시험 제출 전 10개 파일 비교에서 9개 SHA 일치. 연결 토큰 파일 두 개, 큐 파일 두 개, 엔진 설정·라이브러리 인덱스 등 기존 데이터 유지. `desktop-settings.json`은 설치 전후 해시가 달랐고 설치 뒤 `lastVersion=0.9.2`와 `autoStartInitialized` 설정을 확인했다. |
| 준비·연결·기능 | 47821에서 0.9.2 `ready=true`, `paired=true`, `device=cuda`. 기존 기능 누락 0. `image-families`, `image-installed-only` 둘 다 확인. |
| 새 그림 계열 | 기존 연결을 유지한 범위 응답 `GET /image-models?families=all`에서 `sdxl-lightning-4step`, `realvisxl-v5`, `animagine-xl4` 모두 확인. 기본 요청에는 기존 두 계열만 표시. 새 모델 설치 0. |
| 무료 음악 1회 | 기존 로컬 ACE-Step으로 악기곡 한 건. 고유 대기열 작업 `42f5ee9f-f543-4234-ae6c-ab511122f49e` 1건, 완료 137.87초. 보관함 원음 FLAC 30.000초, 48kHz, 스테레오, 2,167,745바이트, SHA-256 `4ec4204de40311db4dc5940f25eb1ccbc2867cf64894ebe28ed6757d881475dd`. |
| ego lite 확인창 | 지정 브라우저의 전용 시험 탭에서 로컬 `freemusic-engine://start` 링크를 시도했다. 브라우저 창이 최소화된 상태에서 네이티브 확인창을 관찰하지 못했고 페이지는 Chromium 오류 문서로 이동했다. 시험 탭의 제어를 사용자에게 넘겼다. |
| 0.9.1 되돌리기 | 복귀용 EXE 해시 `966e5be8851f41216df827418dde00eaf22a94868485553f3a679e10aa19d770` 확인. 프로토콜 확인창 검수가 남아 있어 0.9.2에서 유지했다. 새 계열 작업을 실기 큐에 제출하지 않았다. |

공유 저장소에는 결과 문서만 추가했다. AdminPC 로컬 증거는 `D:/AIMaster-QA/engine-092-upgrade-20261128/`에 보관했다. Animagine 렌더, 유료 호출, 회원 키 변경, 공개 다운로드 교체, 운영 배포는 0건이다.

