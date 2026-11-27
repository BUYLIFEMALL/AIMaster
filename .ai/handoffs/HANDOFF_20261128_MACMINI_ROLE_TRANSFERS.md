# Mac mini 담당 변경 인수인계

2026-11-28 KST · 총괄 Codex-master

| 새 담당 | 세션 ID | 업무 | 인수 확인 |
| --- | --- | --- | --- |
| Claude-macb2bfront | CC-B2B-FRONT-01 | B2B몰 사용자 화면, 테마·템플릿·홈 상품·디자인 빌더 | msg_bb44ecfcca09, 보존 4파일과 로컬 16/16 msg_6529edbbd833 |
| CLaude-b2bbackend | CC-B2B-BACK-MAC-01 | B2B몰 관리자 화면, 서버·API·DB·권한의 Mac 편집·검수 | msg_d544e673fd42 및 GT1 확인 msg_50a55d9cedbf. 인계 지문 일치 |
| Claude-macworkspace | CC-WORKSPACE-MAC-01 | AI 업무 워크스페이스와 플래너 편집·검수 | msg_6adc756b48c4, 기존 담당 인계 완료 msg_24da05ed9754 |

- **B2B 프런트.** 모바일 머리글 실기는 승인된 전체 몰 URL, 시험 상품과 실제 기기가 확보되면 재개한다. E7 페이지별 배너는 주인님 결정에 따라 6개 화면을 대상으로 착수했다. 기존 목록 설정을 재사용하며 지역 점유는 `bb6c364b9`에 기록했다. [프로그램 인수인계](../../mall-builder/docs/HANDOFF_20261128_B2B_FRONT_MACMINI.md)
- **B2B 백엔드.** 0114 조율본의 4개 파일과 Sub 작업본을 대조했다. 0113·0114 SQL과 Sub 점유 승계를 확인한 뒤 통합한다. Codex-backend는 Architect와 GT1 실행 책임을 유지한다. [프로그램 인수인계](B2B-BACKEND-MACMINI-20261128/HANDOFF.md)
- **워크스페이스.** 이전 Claude-workspace는 인계 후 휴식한다. 새 담당은 사용자에게 보이는 Table 라벨을 읽기 전용으로 조사했다. 기존 자료와 사용자가 지정한 이름을 어떻게 표시할지 결정이 남았다. 빌드·배포·운영 DB 작업은 필요한 시점에 Codex-master가 기존 승인과 순번을 확인하고 GT1 담당을 지정한다. [프로그램 인수인계](../../ai-work-workspace/docs/HANDOFF_20261128_MACMINI.md)

- **부동산.** Claude-macrealestate가 부동산 4개 프로그램을 인수했다. 공유 경로와 점유를 확인했으며 실거래 미배포 기록을 정리했다. [프로그램 인수인계](../../docs/HANDOFF_20261128_REALTY_TO_MAC.md)

- **테스터 분담.** 맥미니 Codex-mactest는 프로그램 기본 테스트·디버깅·기능 개선 제안을 이끈다. GT1 Codex-Test는 Windows에서만 필요한 검수, AdminPC Codex-test는 이미지·영상·음악 고부하 렌더 실기를 맡는다.

- **워크스페이스 주소 정정.** Claude-macworkspace의 실제 Orca 주소는 `term_624b2589-775e-4a85-9f9d-2cbed98b03d3`이다. 이전 Workspace 주소는 연결 목록에서 빠졌다. 부동산 Claude-macrealestate의 주소는 그대로다. 두 세션의 정정 및 교차 확인을 받았다.

기존 미커밋과 파일 점유는 해당 파일을 넘겨받았다는 근거를 확인한 뒤 이관한다. [팀 등록부](../TEAM.md) · [마스터 개발 플랜](../../docs/MASTER_DEVELOPMENT_PLAN_20261116.md)
