# AI 협업팀 등록부

최종 갱신 2026-11-28 KST. Codex-master가 활성 연락처와 인수·수신 근거를 확정한다. 현재 업무와 최신 상태는 [총괄 개발 플랜](../docs/MASTER_DEVELOPMENT_PLAN_20261116.md)을 따른다.

## 사용자 확정 조직과 실제 연결

세션마다 고유 Orca 주소를 사용한다. 같은 이름은 장비로 구분하고 기존 담당 ID는 역할 연속성을 위해 유지한다. GT1_Mega 로컬 작업 루트는 `D:/AIMaster`다. 원격 작업 위치와 실행 제약은 [실제 전달 수단](TRANSPORT.md) 및 각 역할 문서에 기록한다.

| 호칭 | 팀 ID | 역할 | 장비·Orca 주소 | 권한과 책임 | 확인 상태 |
|---|---|---|---|---|---|
| Codex-master | CX-MASTER-01 | codex-master | GT1_Mega · `term_0bf04631-7ae2-4e0d-809c-9ea7f708ae25` | 총괄·단일 Integrator. 지시, 배정, 점유, 통합 및 승인 취합 | 기존 Run 재연결 확인. 룰·등록부·지휘표 관리 |
| Claude-music | CC-MUSIC-01 | music | GT1_Mega · `term_2018ec48-cd2c-4fff-b74f-e6d84c26198d` | 음악 기능·음악 프로그램과 공용 엔진 설치판 담당. 그림 전용 작업은 Claude-ebiz에 인계 | 사용자 이관 msg_8e9664ccb939, 인수인계 846e6dffb |
| Claude-ebiz | CC-ECOM-01 | ecommerce-image | GT1_Mega · `term_1fe8371d-df68-44ad-9b06-d50077d4b3e3` | 이커머스·무료 이미지 제품과 공용 엔진 그림 모델 담당. 공용 엔진 경로는 Master가 순서 조정 | 사용자 이관 msg_8e9664ccb939, 교대 인수 msg_91a3b0b7a5eb, 2c0e2608d |
| Claude-IT12-ebiz | CC-ECOM-IT12-01 | ecommerce-image | Mini_IT12 · term_9bc8532f-152f-4c27-ae81-28f9a95006f7 | 이커머스·이미지 자동화 전담. B2B몰은 기존 B2B 담당. 상품상세 로컬 검증, GT1 공용 엔진·그림 모델 유지 | 최종 정정 msg_2af8134380f2, GT1 msg_631a1db867e8, Admin msg_0e1c2ecfecdc |
| Claude-sns | CC-SNS-01 | sns | GT1_Mega · `term_76f22608-3bdb-45d4-9929-43c7c37aee61` | AI 인플루언서·Threads·Instagram 제품 담당. 범위와 기존 작업 조정은 [SNS 역할 지침](../docs/roles/sns.md) 참조 | 사용자 범위 확정 msg_b945ebf2fe22. 인수 결과 msg_f9f824470ce2 |
| Claude-subblog | CC-BLOG-01 | blog | Sub · `term_82715b33-90c5-4b74-bd20-24ab2e386000` | 블로그 편집·검수 및 자기 경로 커밋. 운영 빌드·배포는 GT1에서 Master가 조정 | 사용자 명명 및 인수 msg_c29ed7ff12db, 인수인계 9753d8ce8 |
| Claude-substock | CC-STOCK-01 | stock | Sub · `term_b89781a9-8ef6-42c9-b49f-1c86e0cca535` | 주식 관련 프로그램·문서 편집과 자기 경로 커밋. 운영 변경은 Master 조정 | 역할 직접 회신 msg_0cc952aff954. 내부 자료 읽기 배정 msg_db40bb4992d4 수락 대기 |
| Claude-subanalsys | CC-ANALYSIS-01 | analysis-planning | Sub · `term_c5446b20-1d0e-4a0e-8f1e-5e37e92e59c1` | 사이트·프로그램·앱 분석과 개발 플랜. 배정된 분석 범위와 Sub 실행 제약 준수 | 사용자 명명·역할 인수 `msg_858721203373`, 첫 읽기 배정 `msg_8609b01b3f3a` |
| Claude-workspace | CC-WORKSPACE-01 | workspace | GT1_Mega · `term_427fd9c2-5d88-4284-bc4d-c1d1228d7a2d` | 이전 담당. 인계 후 휴식 | 인계 b34cfaf33·39639f3b1, 결과 msg_24da05ed9754 |
| Claude-macworkspace | CC-WORKSPACE-MAC-01 | workspace | MacMini · `term_624b2589-775e-4a85-9f9d-2cbed98b03d3` | 워크스페이스·플래너 편집 및 검수. GT1 실행자는 필요 시 Master 지정 | 이전 확인 msg_f75c8ff6c795·msg_9f5fc726ba09, 현재 등록 단말 재연결 대기 |
| Claude-realstate | CC-REALTY-01 | realty | GT1_Mega · `term_ab4a3b75-5156-48ab-a115-6c4cc0eebf65` | 이전 부동산 담당. 인계 후 새 작업을 받지 않음 | 사용자 인계, b7b053211·msg_c888bac804f5 |
| Claude-macrealestate | CC-REALTY-MAC-01 | realty | MacMini · `term_bf224b27-281a-437f-bc8f-be490c9df25d` | 부동산 4개 프로그램의 편집·분석·검수. GT1 실행은 Master 지정 | 인수 수락 msg_e99bcc354566, 확정 msg_343e44d89561 및 문서 3cc6158fe. 이전 주소 msg_c30382471572·새 단말 보고 msg_d4091cc9a9c2 |
| Claude-video | CC-MOVIE-01 | video | GT1_Mega · `term_04e0c718-197d-4bdc-9f03-5fb778e32edd` | 영상·GIF·MVS. 블로그 인계 완료 후 영상 복귀 | 현재 영상 단말 인수 msg_429fd95eb236. MVS 첫 결과 msg_1b70fd188106 |
| Claude-class | CC-CLASS-01 | ai-class | GT1_Mega · `term_53482d4a-9b2d-4c47-9899-c54bfbeecc61` | AI Class(/class) 안의 모든 프로그램(class-*·class-feature-dict·class-ui-dict) 업그레이드·운영 관리 전담. 총괄 Codex-classmaster, 검수 Codex-classtest, 배포·DB 순번은 Master 규칙 | 2026-12-18 주인님 채팅 지시 「이제부터 너가 AI Class내 모든 프로그램을 업그레이드,운영관리 해나갈꺼야」, 전체 공지 msg_10a0144d60d 외 GT1 13곳·다른 PC 21곳 |
| Claude-macb2bfront | CC-B2B-FRONT-01 | mall-design-builder | MacMini · `term_59308f82-5664-4e8c-886a-39ea4036cd7b` | B2B 프런트·디자인 빌더. GT1 Codex-b2bfront는 Windows 협업과 인계 이력 | 수락 msg_bb44ecfcca09, 보존 4파일·시험 16/16 msg_6529edbbd833, 업무 범위 ACK msg_88ec294366ac, 현재 등록 단말 재연결 대기 |
| Codex-backend | CC-B2B-BACK-01 | mall-builder | GT1_Mega · `term_8a05745c-df51-4f91-bdf7-185177c4395a` | B2B 백엔드. 현재 B2B 공통 변경의 Architect, 별도 권한·결제 검수 | 0114 26/26, 전달본 msg_464cc2827123. Mac 인계 문서 준비 msg_6309a2ef961f. 기존 점유·실행 담당 유지, 현재 등록 단말 재연결 대기 |
| CLaude-b2bbackend | CC-B2B-BACK-MAC-01 | mall-builder | MacMini · `term_e7db280b-af2f-4c1a-9425-9ca81b447cbf` | B2B몰 관리자·서버·API·DB·권한의 Mac 담당. 설치·빌드·운영 실행은 GT1 | 역할 공지 msg_0565409b3170, 인수 수락 msg_d544e673fd42·msg_50a55d9cedbf. 기존 Sub 점유 유지, 현재 등록 단말 재연결 대기 |
| Claude-IT12-b2bfront | CC-B2B-FRONT-IT12-01 | mall-design-builder | Mini_IT12 · term_fa8319f0-1d80-4654-8cff-6be988473143 | B2B 몰 프런트·웹빌더. E12 기획 담당, Mac 기존 E7·E8·5차 템플릿은 기존 담당 | 사용자 이름·역할 보고 msg_ba7da8eef985, Master msg_5f3237d86e9d, 수락·경로 확인 msg_85ce6519d47d |
| IT12-b2bbackend | CC-B2B-BACK-IT12-01 | mall-builder | Mini_IT12 · term_08d0d5d9-a2a3-48f9-8f68-aa3a2096b087 | B2B 몰 관리자·백엔드. 직원·등급 권한 계약, 범위는 작업마다 등록 | 최종 이름 정정 msg_739ab8df76fb, Master msg_c0bd3cffdcc6, 수락·결과 msg_e2384772c9b4 |
| agy-design | AG-UI-01 | design | GT1_Mega · `term_4507f606-2ebd-4a6f-88d1-9ceeb441246b` | 프런트·백엔드 디자인, UI·접근성, 프로그램 검수·개선 제안 | 역할 유지, 등록 Orca 단말 미연결. 기존 AGY 대화 재개로 원스톱 디자인 결과 확인 |
| Codex-test (GT1 이전 등록) | CX-QA-GT1-01 | tester-win | GT1_Mega · `term_f32f43b2-f62e-4153-a1da-369d33089b7a` | Windows 전용 독립 검수 이전 기록 | 현 작업 연락처는 아래 GT1 Codex-Test 행 |
| Codex-mactest | CX-QA-01 | mac-mini | MacMini · `term_e43e1710-f58d-4c97-95d3-eb5ffc11dc68` | 프로그램 기본 테스트·버그 재현 및 디버깅·기능 개선 제안 총괄. macOS/APFS 검수 | 주인님 지시·개명 msg_b6ac004a6cd4·역할 ACK msg_d3533ddea78c·새 단말 착수 msg_12584e3845bc |
| Codex-test | CX-QA-ADMIN-01 | AdminPC | Admin · `term_242181ec-c1d6-43d5-854e-c69be3ccb247` | 이미지·영상·음악의 고부하 렌더 실기 및 그 범위의 검수·디버깅. 지정 브라우저 ego lite | 현재 단말 직접 확인 msg_de79b04442c9, 역할 공지 수신 msg_0e1c2ecfecdc |
| Claude(Support) | CC-SUPPORT-01 | support | GT1_Mega | 주인님 직접 지시와 키트 전담 | 현재 단말 미확인. 기존 범위·점유 유지 |
| Codex-Test | CX-QA-WIN-01 | tester-win | GT1_Mega · `term_13a58427-01af-4320-becb-0a1915e0be8b` | Windows에서만 필요한 GUI·설치·데스크톱 및 해당 장비 전용 실행 검수 | msg_de6f586f5903 개명·연결 확인, 주인님 2026-11-28 Windows 전용 지시 |
| B2B Sub 기존 단말 | CC-B2B-BACK-01 / CC-B2B-FRONT-01 | mall-builder / mall-design-builder | Sub | 기존 미커밋과 파일 점유 유지 | 연결 미확인, EBiz 공지 응답 없음 |

- [현재 담당 재배정 인수인계](handoffs/HANDOFF_20261128_ROLE_ROSTER_RECONCILIATION.md)에서 장비별 역할, 신규 IT12 세션, 연결이 필요한 기존 담당을 확인한다.
- [2026-11-28 Mac mini 역할 인수인계](handoffs/HANDOFF_20261128_MACMINI_ROLE_TRANSFERS.md)에서 업무·작업본 수락과 파일 점유 이관 상태를 확인한다.
- 동시 작업 범위는 `.ai/FILE_OWNERSHIP.md`와 총괄 플랜의 최신 등록으로 확인한다. 작업별 근거는 `.ai/results/` 또는 지정 인수인계에 남기고 같은 Orca Run에서 총괄에게 반환한다.
- 이전 11월 26일 블로그의 SNS 겸임과 임시 Codex 역할 배정은 인수인계 이력이다. 매번 같은 주소에 제품 쓰기를 겹치게 배정하기 전에 최신 인수와 점유를 확인한다.
- 기존 직접 담당, 과거 Support 키트 및 미커밋 성격·운세 범위, Sub의 B2B 소유와 미완료 변경은 기존 지휘표·인계에 기록되어 있다.

## 정기 점검 실행 위치

2026-11-18 주인님 지시: 정기 점검도 현재 `CX-MASTER-01`의 터미널과 기존 대화에서 수행한다. Windows 예약은 기존 Master에게 메시지만 보낸다. 새 Codex 창·에이전트는 생성하지 않는다. 실제 설정·전송 기록은 [.ai/TRANSPORT.md](TRANSPORT.md)를 따른다.

## 중지된 이전 예약 점검 작업자 이력

별도 창 방식은 2026-11-18 중지했다. 아래는 이전 검증 이력이며 현재 가용 작업자로 배정하지 않는다. 자동화는 비활성화했고 해당 시험 터미널은 닫았다.

- `CX-CHECK-01`: Orca 자동화 `a8e75832-fa68-405d-b823-b72d26ec84a2`, 메인 PC의 기존 `D:/AIMaster` workspace, provider Codex. Master에게 점검 결과만 반환하는 작업자이며 별도 총괄자가 아니다.
- 최초 수동 시험 실행 `9480775b-d46b-481e-847a-9bd93882700c`: 실제 터미널 `term_b6e992d2-81b3-497c-be5c-ecf8c226c4d7`, 2026-11-17 23:56 KST 점검 완료, 결과 파일과 `msg_361b6bda5258`의 기존 Master 수신 확인. 최초 정시 회차 `dd9ee668-cf1c-4c5f-affe-098050385970`도 11-18 00:00 예약→00:01:56 점검·`msg_96b4243b4ef3` Master 수신, `trigger=scheduled`·`completed` 확인.
- 후속 실행은 이 자동화의 이전 세션을 재사용하며 세션이 없으면 새 점검 세션으로 시작할 수 있다. 실제 실행별 세션·결과·전달 상태는 자동화 이력과 `monitoring.outsideTurnAutomation`으로 확인한다. 제품·공유 작업표 수정과 직접 구현 배정 권한은 없다.

## 실행 및 중앙 기록

Orca Run `run_6e348395e1fe`과 위 활성 단말을 사용한다. `CONTROL_ROOT`는 메인 PC `D:/AIMaster-Control/AIMaster`이고 Controller가 상태·로그·체크포인트를 기록한다. MacMini와 Admin의 기존 paired 전달 경로는 수신까지 확인됐다. Sub는 기존 경로 복구 후 전달 상태를 다시 대조한다.

## 아직 배정하지 않은 관찰 대상

로컬 Orca 터미널 목록은 11개(Claude 9·Antigravity 1·Codex 1), `claude agents --json --cwd D:/AIMaster`는 다른 범위의 Claude 세션 9개를 반환했다. 두 목록을 단순 합산하지 않는다. 일반 제목 Terminal 2/3/4나 프로세스 존재만으로 Movie·Front·Workspace를 확정하지 않는다. 개별 식별 회신으로 연결한다.

MacMini는 원격 메시지→실제 ACK와 동일 공유경로의 AI_TEAM_RULES.md v1.0 읽기를 확인했다. 별도 파일 생성 왕복·자동 복구는 검증하지 않았다. AdminPC의 기존 Codex(Tester) 세션은 2026-11-19 사용자 지정과 역할 수락으로 확인했다. 다른 이름의 외부 호스트는 이 작업 대상이 아니다.

별칭 `CX-TEST-MAC-01`은 Tester가 제안한 이름이며 공통 팀 ID `CX-QA-01`과 같은 실제 세션이다. 별도 작업자로 중복 계산하지 않는다. Mac Tester 소유 지침은 docs/AI_TEAM_TESTER.md, 사용자 제공 공통 검증13절은 docs/AI_TEAM_QA_STANDARD.md로 보존한다.
