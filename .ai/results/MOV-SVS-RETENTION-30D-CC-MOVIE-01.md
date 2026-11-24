# MOV-SVS-RETENTION-30D — SVS 프로젝트 30일 자동 삭제 (CC-MOVIE-01, 2026-11-24)

- 발견: 운영 `cron.job`에 SVS 정리 작업 없음, `svs_projects` 30일 넘은 일반 회원 행 2건 남아 있음(30일 규칙 위반).
- 1차안 `0f01976a5`은 `svs_saved_prompts`도 지웠으나 0004 정책(회원이 직접 지울 때까지 보관)과 충돌 — Master `msg_083012ba2739` 지적으로 `svs_projects`만으로 축소 `eff9dc0da`.
- 적용(주인님 채팅 「SVS 정리 적용해」): 운영 DB(ref esgxyikcnnvmlhygjkth) 마이그레이션 `svs_retention_30d` success. 함수 `cleanup_svs_generated_data()`(security definer, search_path '', public·anon·authenticated 실행 권한 회수), 예약 작업 `svs-generated-data-retention-30d` `41 * * * *` active=true.
- 즉시 1회 실행: removed 2 → `svs_projects` 0건, `svs_saved_prompts` 0건(대상 아님).
- 관리자·시험 계정(`profiles.retention_exempt`) 행은 제외 조건 유지(이번 2건은 모두 일반 회원).
- 앱 코드·빌드·배포 없음, 비용 0.
