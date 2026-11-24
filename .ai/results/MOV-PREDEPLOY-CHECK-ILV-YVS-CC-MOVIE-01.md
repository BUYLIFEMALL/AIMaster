# MOV-PREDEPLOY-CHECK-ILV-YVS — 영상 미배포 2곳 배포 전 로컬 점검 (CC-MOVIE-01, 2026-11-24)

- 범위: 읽기·시험만(편집·빌드·배포·DB 쓰기 없음), 비용 0.
- infinite-loop-video (운영 v1.10 → 다음 v1.11): `npm test` 19/19, `tsc --noEmit` 0, 0번 고지 고칠 곳 0. 대기분: 공통 3가지(위젯·signOut local·User-Agent), 고지 경로 307 해소, Next 16.4.6.
- youtube-viral-studio (운영 v1.30 → 다음 v1.31): `npm test` 91/91, `tsc --noEmit` 0, 0번 고지 고칠 곳 0. 대기분: 참고 사본 동기화 `c507e5eca`, 고지 경로 `b654c1017`, 설정 문구, 30일 열외 조회 코드. 별도 승인 필요: 운영 DB 마이그레이션 `20261113120000_yvs_favorites_retention_exempt.sql` 미적용.
- ai-video-studio v1.38(`22a0319ce`)은 Master 독립 QA 대기라 이번 점검에서 뺌.
- 마스터 플랜 정정 요청(Master 소유 파일, 고치지 않음): Shots IG 안내 `f46d962aa`·YT 로그 `9f0bfc7f5`는 Shots v1.52(11-24)에, `c507e5eca`의 SVS 몫은 SVS v2.02(11-24)에 실림.
- 남은 일: 빌드는 주인님 승인 뒤 한 번에 하나씩(Next 16.4.6 포함이라 각 앱 `npm run build` 로컬 확인 먼저).
