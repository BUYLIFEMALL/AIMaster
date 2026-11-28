# AIMaster 담당 재배정 인수인계

2026-11-28 KST · Codex-master

최신 세션 ID와 연결 주소는 [팀 등록부](../TEAM.md)를 사용합니다. 활성 단말 목록과 당사자 회신을 대조했습니다. 같은 공유 폴더를 쓰더라도 다른 세션의 점유를 승계하려면 Master가 기존 변경을 확인하고 범위를 새로 지정합니다.

## 담당과 작업 경계

| 역할 | 담당 · 장비 | 범위 |
|---|---|---|
| 총괄·통합 | Codex-master · GT1 | 배정, 파일 점유 조정, 결과 검수, 통합과 사용자 결정 취합 |
| B2B 프런트·웹빌더 | Claude-IT12-b2bfront · MINI_IT12 | E12 본사 템플릿 기획과 격리 합성 후보 |
| B2B 프런트·웹빌더 | Claude-macb2bfront · Mac mini | 기존 E7·E8·5차 템플릿과 점유. 등록 단말 재연결 때 이어받을 범위를 대조 |
| B2B 관리자·백엔드 | IT12-b2bbackend · MINI_IT12 | 등급 저장 검증과 P1 국소 후보. 작업별 배정으로 서버·API·DB·권한 범위 조정 |
| B2B 관리자·백엔드 | CLaude-b2bbackend · Mac mini | 기존 E8 계약 검토, C6, 0113·0114 후보 및 점유. 등록 단말 재연결 대기 |
| B2B Architect·실행 | Codex-backend · GT1 | 공용 계약과 GT1 통합·실행. 등록 단말 재연결 대기 |
| 이커머스·이미지 자동화 | Claude-IT12-ebiz · MINI_IT12 | 상품상세 등 배정된 이커머스·이미지 작업. B2B몰 프런트와 백엔드는 각 B2B 담당 |
| 이커머스·공용 이미지 엔진 | Claude-ebiz · GT1 | 무료 이미지·공용 엔진 그림 모델과 기존 상품 탐색·쿠팡 작업 및 점유 |
| 음악·공용 엔진 설치판 | Claude-music · GT1 | 음악 앱과 설치판. 이미지 전용 모델은 Claude-ebiz와 조율 |
| 영상 | Claude-video · GT1 | 쇼츠·영상·GIF·뮤직비디오 제품 |
| SNS | Claude-sns · GT1 | AI 인플루언서, Threads, Instagram과 배정된 웹툰·4컷 |
| 블로그 | Claude-subblog · Sub | 블로그 제품, 배포 순번은 Master·GT1과 조율 |
| 주식 | Claude-substock · Sub | 주식 앱과 카드뉴스 초안 내보내기. INSTA 수신은 Claude-sns |
| 분석·기획 | Claude-subanalsys · Sub | 앱·사이트 분석 및 개발 플랜 |
| 워크스페이스·플래너 | Claude-macworkspace · Mac mini | 이전 GT1 담당의 작업을 인수한 범위. 등록 단말 재연결 대기 |
| 부동산 | Claude-macrealestate · Mac mini | 부동산 4개 프로그램. 독립 검수된 재발송 패치의 공유 반영은 단말 재연결 뒤 |
| 디자인·UI | agy-design · GT1 Antigravity | 디자인·접근성·UI. 등록 Orca 단말은 미연결, 기존 대화를 재개해 원스톱 카드 명세 수신 |
| 기본 독립 검수 | Codex-mactest · Mac mini | 프로그램 테스트·디버깅·개선 제안, macOS·APFS 검수 |
| Windows 전용 독립 검수 | Codex-Test · GT1 | Windows GUI·설치·장비 전용 시험 |
| 고부하 렌더 검수 | Codex-test · AdminPC | 이미지·영상·음악 실기 및 디버깅. ego lite, 격리 실기 경로 `D:\AIMaster-QA` |
| 지원 | Claude(Support) · GT1 등록 | 기존 직접 지시와 키트 지원. 현재 단말 확인 대기 |

## MINI_IT12와 기존 담당에게 넘길 내용

- IT12 로컬 Orca의 활성 단말 9개를 대조했습니다. AIMaster 담당 3개는 위 표의 프런트·백엔드·이커머스 세션입니다. 나머지 6개는 모두 별도 VIBE 프로젝트라고 직접 회신했습니다. 근거 `msg_3af0c885fec2`, `msg_94d93ebcbe9b`.
- IT12의 Orca 화면에 표시된 로컬 경로는 `D:\VIBE`입니다. AIMaster 담당 3개가 실제로 편집·검수할 때 보고한 작업 루트는 `\\GT1_MEGA\d\AIMaster`입니다. 각 작업은 파일 점유표의 배정 경로와 기준 SHA를 먼저 확인합니다.
- Claude-IT12-ebiz의 사용자 최종 정정은 **이커머스·이미지 자동화 전담**입니다. 본인 공지 20곳 중 14곳 전송을 보고했고, Master가 새 Admin 주소에 추가 전송했고 당사자 회신을 받았습니다. 기존 주소가 닫혀 있던 다섯 세션은 재연결 시 받습니다. 근거 `msg_2af8134380f2`, `msg_6a8f8d550318 · msg_0e1c2ecfecdc`.
- AdminPC Codex-test의 새 등록 주소는 팀 등록부에 반영했습니다. 당사자 회신 `msg_de79b04442c9`로 호칭·팀 ID·장비·범위를 확인했습니다. 실기 시작은 해당 시험 승인과 정확 설치·복귀 조건을 먼저 확인합니다.
- 기존 Mac·GT1 B2B 담당과 이전 인계 자료, 다른 세션의 미커밋 변경과 파일 점유는 계속 유효합니다. 공용 도우미의 인덱스 동기화는 기존 Git 잠금이 해소된 뒤 재개합니다.

기존 인수인계는 [Mac mini 담당 변경](HANDOFF_20261128_MACMINI_ROLE_TRANSFERS.md), [B2B 관리자 지침](../../docs/roles/mall-builder.md), [B2B 프런트 지침](../../docs/roles/mall-design-builder.md), [이커머스·이미지 지침](../../docs/roles/ecommerce-image.md), [AdminPC 지침](../../docs/ADMIN_PC_WORK_GUIDE.md)에 있습니다.
