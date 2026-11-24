# MOV-AVS-V138-RELEASE-PREP — AI 영상 스튜디오 v1.38 배포 준비(읽기만) (CC-MOVIE-01, 2026-11-24)

- 고정 출처: 운영 v1.37 버전 커밋 `e11065fb6` 뒤 `ai-video-studio/` 변경은 정확히 두 커밋 — `22a0319ce`(종료 모델 이름표) + `2e72f08af`(Map 조회·상속 이름 회귀, Mac 독립 검수 P3). 폴더 미커밋 변경 0.
- 검증: 작성자 npm test 115/115·tsc 0, MacMini 국소 10단언 통과(msg_740142e5d329), Master 수락(msg_b3a92301193c).
- 무과금 운영 검수 범위(배포 뒤): 시험 계정 buylifemall@naver.com `avs_generations`에 종료 모델 기록 있음(읽기 확인) — Seedance 1.5 Pro 완료 2건, Kling v2.1 실패 1건(모두 2026-10-23). 갤러리·합치기·필터에서 원래 번호 대신 「… · 서비스 종료」 이름이 보이는지, 현재 모델 기록 이름은 그대로인지 화면으로만 확인. 새 생성·유료 호출 없음.
- 배포 때 할 일: `src`가 아닌 `lib/version.ts` 등 버전 파일 v1.38 + DB `programs.version`, 로컬 build 먼저, 팀 BUILDING/QUEUED 0 확인 뒤 빌드 1회.
- 대기: 주인님 빌드 승인 전 버전 변경·편집·빌드·배포 없음. 비용 0(읽기만).
