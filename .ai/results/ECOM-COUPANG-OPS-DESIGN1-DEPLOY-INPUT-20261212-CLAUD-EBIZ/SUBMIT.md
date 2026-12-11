# coupang-ops 1안 디자인 배포 입력 (Claud-ebiz, 2026-12-12) — 승인 전

적용·커밋·빌드·배포·DB 쓰기 0.

## 원본과 대상
- 운영 원본 기준: 7c096fec62de6eda1d76b18b4f43a07045c382bd (2026-12-10 배포 원본 반영 커밋). 앱 트리 c9f0ce1e75b06e4b0ec224d8f9f3b7315342eea3
- 대상: 540731cc4bbab95b578d8858be32497f016c492d (a5d0e28e6 + 540731cc4). 앱 트리 85361e95e92f5caa4b207bed3f2f1e73f60f1694
- 두 커밋은 이미 master에 있음. 기준~대상 사이 coupang-ops 변경은 아래 7파일뿐.

## 패치
| 파일 | sha256 |
|---|---|
| design1.patch (운영 원본 위, 7파일) | 5cc77ad2429e0bc4609cdede8cf87e3be9640f6d6ab94dd83862382ee18b5dfb |
| version-v122.patch (src/lib/version.ts v1.21→v1.22) | 26ad342b27dcec9192c9f3b74e095e87557ed9ac35dc34d6cf5f8450fb6da65c |

## 경로별 (blob 앞12 기준→대상, 대상 커밋 바이트 sha256)
| 경로 (coupang-ops/src/) | 기준 | 대상 | sha256 |
|---|---|---|---|
| app/(auth)/login/page.tsx | 283561277e39 | ab032164a704 | 314e19aa4f4550e970097556a75cd36bf4b3ad9ff96de204e1350ff8cd36bf29 |
| app/(dashboard)/home/page.tsx | f2916747b67f | 60fb86f39240 | 6615f8753700c836f1de59b0bca700e3ad443747aba8548de6d0eed990e6c841 |
| app/globals.css | 15e6ac8045cd | dfa18e35c86e | 6f8eb86589bc27aebcbbd076d2d90ca0ff04bea4007e50a38f8db7f6f553b77d |
| components/RejectedBoard.tsx | cb46260fcdfe | 304dc4cca916 | d04ab7c0a5045238f767ea29f58c5919815529090e31fd1998fd180bb21ceb92 |
| components/TodayBoard.tsx | c6654720c598 | 43d9fc5dd015 | eb87f1bf4b60aef449ec277fbd56c76c0c8cb741d8fc9fdfb5db4b5d24ec1403 |
| components/layout/Sidebar.tsx | bb803903920a | e56edecb9131 | 5062e589c906d6fe4b979fc8d4e0c3eaee81e295cea2b919447f89e8b01e367f |
| components/ui/PageHeader.tsx | 2f2426cc00a6 | 03be45ff1896 | 4c80e0f70a1a10c714b00c1c4f7f4c46971d67ce104ed2c34a8ec8816cd64816 |

## 되돌림 지점
현재 운영(기록 기준) v1.21 dpl_DmouVWiibHZAQwvjygr9EVihuUPz (CODEX-MASTER-20261210-ECOM-SEVEN/RESULT.md). 그 뒤 coupang-ops 배포 기록은 찾지 못함. Vercel 조회는 하지 않았으니 실행자가 배포 직전 현재 ID를 확인.

## 검사 (실행자)
격리 사본에서 tsc, `npm test` 150/150(바깥 shop-order-report/src/lib 필요), build. 배포 뒤 /login·robots·AI 고지 200, 375·1280px 넘침 0, KPI 네 칸 왼쪽 선 4px, 로그아웃 단추 가림 없음.

## 버전·DB
version.ts v1.21→v1.22, 카탈로그 programs.version(slug coupang-ops) v1.22 갱신 필요 — 운영 DB 쓰기라 주인님 승인 필요.

## devtest 기록의 알려진 차이 (COUPANG-OPS-DESIGN1-QA, KPI-FIX-QA)
- 처음 결함(KPI 4색 선 안 보임)은 540731cc4로 합격.
- 테두리는 같은 회색의 다른 표기, shadow-sm 카드의 그림자가 그 값으로 바뀜.
- 색 지정이 있는 카드는 마우스 올림 때 테두리 색 변화가 이제 안 나타남.
- 캡처 시간 초과로 눈 확인 없음(계산된 스타일 기준). 저장공간 위젯 겹침 미확인.
- 로그인 입력 2칸 16px 미만(아이폰 확대) — 이번 묶음에 수정 없음.
