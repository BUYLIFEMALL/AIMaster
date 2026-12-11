# 발주 리포트 v1.09 저장소 동기화 패치 (준비만)

2026-12-11, Claud-ebiz. devmaster msg_655ecf891cf3 / Codex-master msg_b3513c5abccc. 공유 파일 변경·커밋·push 0.

- 패치: sync-shop-order-report-v109.patch, sha256 7a88c0d6c481f37b83ed63286347615d9eccf0edc06f5c85a3e756c506d1d982 (배포 입력 후보 candidate-shop-order-report-v109.patch 와 동일 파일)
- 경로 2개:
  - shop-order-report/src/lib/marketFees.ts : c3d30960c48e → d0a13f641dee
  - shop-order-report/src/lib/version.ts : 7a65b419b381 → 9ab7ae5503ce
- 두 경로의 적용 전 blob 은 로컬 master(19e9e75d5)와 원격 master(771aa1007, ls-remote 로 최신 확인)에서 같음. 임시 인덱스에서 두 쪽 모두 적용 통과.
- 적용 후 앱 트리: 로컬 8ca5704815e0(배포 입력과 같음), 원격 71ddf32c918f. 원격과 배포 입력의 남는 차이는 docs/IMPROVEMENTS.md 하나(실행 소스 아님, 패치에서 제외).
- 저장 줄바꿈은 LF. 운영 입력은 CRLF.

## 배포 후 공개 확인 (17:4x KST, 읽기)
- /login 200, 배포 ID dpl_CAJwLqidmiPsBXY3ZNyzLBhCwRpM. / 307 → /home, /dashboard 307 → /login, /robots.txt·/ai.txt 200.
- 로그인 뒤 판매가 계산 화면은 Claud-ebiz 가 확인하지 않음. 검수·카탈로그 확인 완료는 devmaster 전달(msg_655ecf891cf3).
