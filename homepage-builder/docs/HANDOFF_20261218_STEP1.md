# 인수인계 — 홈페이지 제작 자동화 1단계 (2026-12-18, [역할: CC-REF-01] Claude-dev)

## 끝난 일
- 0단계: 원본 자료 수집·흔적 삭제 사본·이미지 원본 해상도 webp 변환(저장소 밖 `D:/PDS/_tmp/CLAUDE-DEV-*-20261218/clean`).
- 1단계 v1.01: 앱 뼈대·권한 판정·블록 서재(템플릿 79·블록 983)·템플릿/블록 미리보기(PC·태블릿·휴대폰)·사용 매뉴얼·0번 규칙 고지.
- Storage(운영 DB ref esgxyikcnnvmlhygjkth): 비공개 `homepage-builder-blocks` 983개, 공개 `homepage-builder-assets` 4,434개(이미지·영상·썸네일). 빠졌던 아이콘 1개(템플릿 87 회색 +)를 새로 그려 넣음.
- Vercel: 새 프로젝트 `homepage-builder`(prj_fkMVCtPPKterfuxtyI0bYGo3awHu), 환경변수 3개(값은 루트 .env.local에서 표준입력으로만), 도메인 `homepage-builder.buylife.xyz` 연결.
- 커밋: fabb3587a58, b4140b28b76 (푸시는 묶음 끝).

## 검증
- tsc 0, 단위 시험 3/3, 내 PC 빌드 성공(모든 화면 동적).
- 로그인 안 하면 서재 → 로그인 화면, 미리보기 API 401.
- 「기업 웹사이트」 조립 문서: 자원 83개 모두 200, 이미지 95장 깨짐 0. ego lite에서 주인님 확인 완료.
- 블록 코드 공개 주소 접근 400(비공개 확인), 이미지 공개 주소 200.

## 남은 일과 주의
- DB `programs` 등록 완료(2026-12-18 주인님 「2승인」, 기록 `supabase/migrations/20261218_register_program.sql`). 카탈로그 썸네일은 아직 없음.
- 운영 배포 완료: 빌드 1회 Ready(dpl_HKbJWSYHTAt87aJjpkBoCWotmgdr), 주인님 직접 승인 「1승인」(Master 답 지연, 사후 보고). https://homepage-builder.buylife.xyz
- 다음 첫 단계: 로그인한 운영 화면 검수(서재·미리보기·휴대폰 폭) → 2단계 편집 스튜디오(`docs/IMPROVEMENT_BACKLOG.md`).
- 업로드를 다시 할 때: `HB_CONCURRENCY=2 HB_SOURCE=<사본> node scripts/upload-storage.mjs`(동시 6개는 네트워크 끊김이 잦았음).
- 저장소에는 원본 표기를 넣지 않는다(검사: 폴더 안 grep 0건 유지).
