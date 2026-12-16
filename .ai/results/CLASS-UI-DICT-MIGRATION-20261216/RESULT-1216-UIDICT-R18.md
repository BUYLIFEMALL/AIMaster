# 1216-UIDICT-R18 UI사전 v2.11 운영 배포 결과 (Claude-class)

- 순번: Codex-master msg_9ff0a4786a53 / 승격 승인 msg_270aaf873f58
- 승인: 주인님 「1~12 승인」(배포 1회), 「진행해」「위에 모두 승인」(카탈로그 v2.11 한 줄)
- 입력: D:/PDS/_tmp/claude-class/CLASS-UI-DICT-R18/class-ui-dict, 59개 SHA 목록 99e7922d566a3856daf1b75ba2754d882452c9122754708894ca0c6e9a3cc249 (CANDIDATE-CLASS-UI-DICT-R18-DEPLOY-SHA256.txt)
- 독립 검수: D:/PDS/_tmp/CODEX-CLASSTEST-CLASS-UI-DICT-R18/REPORT.md 통과. 배포본은 검수본에서 화면 버전 두 줄(v2.10→v2.11)만 다름(R18-DEPLOY-vs-R18-REVIEWED.diff)
- 배포: dpl_4whrLkTNkvSYAYH7iPLQSBXvEjEW Ready → promote. 이전 운영 dpl_GtLe9mogBV2RDm9eomLRLLERwrf5 (복구용)
- 운영 확인(시험 계정 로그인 상태, ego 344): class-ui-dict·screen-word-note 두 주소 모두 v2.11·전체 341·분류 15, 메시지 입력창·상담 버튼 배지·설정 화면 340~430px 수정 정상, 기존 즐겨찾기 6개 유지(API 200)
- DB: programs id ae6a3cad-45b6-4629-baff-47834ca8e2ce version v2.10→v2.11 조건부 1행(바뀐 행 1, app_url·thumbnail_url 유지), ref esgxyikcnnvmlhygjkth
- 메인 사이트 /class 200, v2.11 표시
- 비용: Vercel 빌드 1회(승인 범위)
