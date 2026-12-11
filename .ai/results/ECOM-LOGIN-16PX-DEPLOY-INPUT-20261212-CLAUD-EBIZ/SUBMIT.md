# 로그인 16px·favicon 배포 입력 2앱 (Claud-ebiz, 2026-12-12)

기준 HEAD b88369191. 적용·커밋·빌드·배포 0. 주인님 배포 승인 전.

| 앱 | 버전 | 패치 | sha256 |
|---|---|---|---|
| shop-order-report | v1.09 → v1.10 | deploy-shop-order-report.patch | 7bc8cc97a43a23cdeefd6ab56993f5ffae1227b9566ae5e3a61fd7353db5aded |
| shop-detail-page | v1.54 → v1.55 | deploy-shop-detail-page.patch | 8c670bcb1561ac2082ee7b9903cd19b7e45291d67fda17dd321fcefabf0f2b47 |

- 두 패치 모두 현재 작업본에 `git apply --check` 통과.
- CSS·favicon은 devtest 실측 합격분(ECOM-LOGIN-CAND-2APPS-QA, ECOM-ORDER-REPORT-LOGIN-CAND-QA)과 같음. 이번에 더한 것은 버전 한 줄이며, 버전을 올린 상태의 build는 다시 하지 않음.
- 배포 시 카탈로그 programs.version 두 건 갱신이 필요(운영 DB 쓰기 — 주인님 승인 필요).

## 보류: 스마트스토어(78f142e0…)
웹 버전을 올리면 확장 manifest·ZIP 버전도 같이 올려야 해서(scripts/build-extension-archive.mjs) 회원에게 확장 새 버전 알림이 뜬다. CSS만의 변경이라 다음 스마트스토어 배포에 취소 단추 후보(51647ddf…)와 함께 싣는 것을 권고.
