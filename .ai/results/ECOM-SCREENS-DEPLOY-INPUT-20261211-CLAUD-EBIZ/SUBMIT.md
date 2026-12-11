# 수정 화면 3앱 배포 입력

2026-12-11, Claud-ebiz. 주인님 지시 「지금까지 수정한 화면들 배포해」. 배포·DB 쓰기 0. 고정 기준 master 76214c66f352ea9c74cedad708775f05d58e72d5 (격리 사본, LF).

## shop-detail-page
- 패치 deploy-shop-detail-page.patch sha256 eb4534c70f2cbb26e2f39a8eec80d843488711491b1cb825be99a7b8ac8e5812
- 적용 후 앱 트리 7863fd788a18674a90ab8b636f52798c805575f5
- 변경 경로: shop-detail-page/components/layout/Sidebar.tsx shop-detail-page/lib/version.ts 
## smartstore-register
- 패치 deploy-smartstore-register.patch sha256 75ac76e5a6e221f5bb3c527ffa7e76fe38cea2129d0d9a7d0300977427faa1ce
- 적용 후 앱 트리 efd5dd2dacf3a494302f70e947f89e450a03c490
- 변경 경로: smartstore-register/extension/manifest.json smartstore-register/src/app/(dashboard)/history/page.tsx smartstore-register/src/components/layout/Sidebar.tsx smartstore-register/src/lib/version.ts 
## trending-product-finder
- 패치 deploy-trending-product-finder.patch sha256 55425eb95134bdd450327bc918f3a2bc86ff90da4ac56edce654065b0dd7c40d
- 적용 후 앱 트리 8ef634cce73eb29008fdff127b646d01e26008f3
- 변경 경로: trending-product-finder/components/layout/Sidebar.tsx trending-product-finder/extension/manifest.json trending-product-finder/lib/marketFees.ts trending-product-finder/lib/version.ts 

## 버전·프로젝트·복구 대상 (공개 /login 에서 읽음)
| 앱 | 버전 | 프로젝트 | 현재 운영(복구) |
|---|---|---|---|
| shop-detail-page | v1.53→v1.54 | shop-detail-page | dpl_8gwVQevQVHKDsqSNotCJRKjtDBqi |
| smartstore-register | v1.30→v1.31 | smartstore-register | dpl_H4J28W4ie83FesRRSTFwpnoJryY2 |
| trending-product-finder | v1.41→v1.42 | trending-product-finder | dpl_8tgqhpV7CuVkdf4iuAPuP5Xa9Nuc |

## 격리 검사
- shop-detail: tsc 0, 시험 61 통과·0 실패·12 건너뜀, build 0
- smartstore: tsc 0, 38/38, build 0
- trending: tsc 0, 88/88, build 0 (test:fixtures 는 별건 후보 b32556fa 없이 기존 원인으로 실패 — 이 입력에는 안 넣음)

## trending v1.42 내용
- 사이드바(이름·로고·확장 버튼·대시보드 항목 이름·도구 제목·구분선) + 승인된 판매가 계산 수정(lib/marketFees.ts) + 버전·manifest. 
- 이전 고정 입력 candidate-trending-v142.patch 를 대체(manifest 기준이 1.41→1.42).

## 남은 것
- 독립 화면 검수(devtest), 순번(총괄), 카탈로그 DB 버전 쓰기 3건(주인님 승인 전).
- smartstore·trending 은 UI 변경이지만 버전 규칙에 따라 확장 ZIP도 새 버전이 됨(기존 확장 사용자에게 새 버전 안내가 뜸). 확장 기능 코드는 변화 없음.
- smartstore-register ZIP: 11파일, manifest 1.31.0/v1.31, 원본과 불일치 [], sha256 7915d47020924a3f73689bba4ebc1093791d538a69de86cec1f1ea80d89748ae (재빌드마다 달라질 수 있음)
- trending-product-finder ZIP: 16파일, manifest 1.42.0/v1.42, 원본과 불일치 [], sha256 8e95c85e13b4ebabd467c72cd7245063c3848cbcc1135f6e1adf8e075033a407 (재빌드마다 달라질 수 있음)


## 정정 (20:1x)
- shop-detail-page 앱 트리는 7863fd788a18674a90ab8b636f52798c805575f5. 처음 값 6d45e526…은 격리 임시 저장소의 기준 커밋에서 추적 파일 .env.local.example 1개가 ignore 규칙으로 빠진 채 계산한 것. 패치 3개와 smartstore·trending 트리는 변동 없음. 격리 build·시험에 쓴 작업 파일에는 그 파일도 있었음(예시 파일, 실행에 영향 없음).
