# SHOTS-V152-RELEASE 운영 이력 대조

2026-11-26 Codex(Video) · `CC-MOVIE-01` · `codex-win-20261126-video` · Master 배정 `msg_b1950ee46ad1` · 문서 점유 `d9c5a0db8`

## 확인 근거

| 항목 | 대조 결과 |
|---|---|
| 고정 앱 | `f96032e4c095388875a672e86c459d614dbad272`, Shots 트리 `e040ad1e6874afc65c4e797607525c3abd9f8868`, 화면 버전 v1.51. 총괄표의 작성자 기록은 시험 53/53·타입 검사 통과다. |
| 기존 v1.52 배포 | [배포 기록](../../docs/PENDING_DEPLOYS.md)과 [11-24 인수인계](../../docs/HANDOFF.md)는 `shots-azegwtnkb` Ready·DB v1.52를 기록한다. Git에서 `f96032e4c`가 버전 기록 `c7ec72c36`의 조상이고, 인스타 안내 `f46d962aa`와 유튜브 로그 `9f0bfc7f5`도 둘 다 조상임을 확인했다. 고정판과 버전 기록 사이 Shots 경로는 13개가 다르다. 총괄표의 「v1.52 대기·유튜브 로그 후속」 항목은 이 운영 기록과 달라 Master 정정이 필요하다. |
| 운영 0078 | [총괄표](../../docs/MASTER_DEVELOPMENT_PLAN_20261116.md)와 [SNS 인계](../../docs/roles/sns.md)의 11-24 기록이 일치한다. AIMaster 운영 이력 `20261124075515:user_api_keys_xai_0078`, 보고 `msg_bf422136e71c`, `vworld_domain` 바로 뒤 `xai`, 단일 CHECK. 담당은 기존 336행 유지도 확인했다. 이번 회차는 이 기록을 대조했다. |
| 0079 입력 후보 | [공용 키 허용값 초안](../../shots/docs/drafts/user_api_keys_facebook_login_config_id.sql)의 예약 근거는 `msg_2ff540cc0fca`다. `f96032e4c`의 초안 블롭 `392f937befa891fe40af2dca4aeb95f20c9314d9`과 보강 `e6ae2c512`의 블롭 `fd7395d667a91683f22448c049e2c8e5e2afe21f`는 다르다. 보강본은 0078 배치 확인, 잠금 및 변경 후 검사를 추가했고 작성자 격리 기록은 19/19다. 예정된 루트 마이그레이션 파일과 0079 운영 적용 이력은 확인한 자료에서 찾지 못했다. 쇼핑몰 하위 폴더의 0079는 다른 마이그레이션이다. |
| 독립 검수 | [OAuth 설계 문서](../../shots/docs/PLAN_20261120_OAUTH_STATE.md)에 과거 `f96032e4c` 범위의 맥 정적 수락이 기록돼 있다. 이번 배정의 독립 검수 회신과 0079 보강 SQL의 독립 실행 결과는 미확인이다. |

## 필요한 확인과 권한

1. 보강 초안의 문서 순서는 `R1 → 0078 → 중앙 0077 → 0079`다. R1·0078의 기록이 있으며, 최신 총괄표는 중앙 0077을 별도 회차로 두고 있다. 0077 운영 완료 또는 Master가 승인한 순번 변경 근거를 확보한다.
2. 0078과 R1에는 운영 적용 이력이 있다. [운영 실행 경로 검토](../../docs/analysis-ai-influencer-20261118/W00_BASELINE.md)는 MCP `apply_migration`과 Supabase Management API 경로의 성공 이력과 실패 시 이력·변경이 함께 되돌아가는 보장을 구분한다. 0079에 사용할 실행 도구, 수행자, 최종 SQL 지문 및 이력 이름은 미확인이다.
3. 0079가 필요하면 AIMaster 운영 프로젝트 `esgxyikcnnvmlhygjkth`의 공용 DB 단독 순번과 사용자 승인, 승인된 적용 도구 및 `public.user_api_keys` 제약 변경 권한을 가진 수행자를 확정한다. 적용 경로에서 이력 기록 방식도 확정한다. 운영 v1.52 배포 기록과 0079의 필요성은 Master가 별도로 판단한다.
4. 빌드·배포 또는 실제 Edge 검수가 필요한 후속 건은 정확한 후보와 승인 범위를 확인한다. 이 회차는 문서와 Git·Orca 이력으로 대조했으며 운영 DB 실행, 빌드, 배포, 실제 Edge, 유료 호출, push 모두 0회다. Shots 저작권·분석 금지 고지 검사를 통과했다.
