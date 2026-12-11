# 5차 격리 준비 (devmaster msg_119c17d7d3b9 / Codex-master msg_551ced559d0f)

2026-12-11 16:4x KST, Claud-ebiz. 기준 master c1f1723fd4ca6fa6e81ce285d7ae3b19330daa70 (지금 HEAD와 두 앱 폴더 차이 0). 운영 빌드·배포·DB 쓰기·커밋·push 0.

## 1. shop-order-report v1.09 (먼저)
- 후보: candidate-shop-order-report-v109.patch, sha256 7a88c0d6c481f37b83ed63286347615d9eccf0edc06f5c85a3e756c506d1d982
- 파일 2: src/lib/marketFees.ts(승인 패치), src/lib/version.ts(v1.08→v1.09). 적용 후 앱 트리 8ca5704815e0, 72파일.
- 확인: tsc 0, 시험 50/50, 로컬 build 0.
- 복구 ID: dpl_7oSojLcE2apJFXm64F4oQV2j2aod
- 운영 근거 독립 대조(공개 /login 자산 10개): 6개 바이트 동일. CSS 1개는 350규칙 중 색 소수점 끝자리 1건만 다름. JS 3개는 변수 이름·Vercel 전용 코드 차이(빌드 환경). robots.txt·ai.txt 동일.
  - 한계: 로그인 뒤 화면 코드와 서버 코드는 대조하지 못함. 완전한 증명은 GT1에서 Vercel의 dpl_7oSo… 원본 파일 목록과 적용 전 트리 4d73a88f8aec(72파일) 대조가 필요.

## 2. trending-product-finder v1.42 (다음)
- 후보: candidate-trending-v142.patch, sha256 d5535dba4fd330a967301ee5e97075a0a8b9c0b9497bb799a56d6f9f509ae06c
- 승인 패치: lib/marketFees.ts. 버전: lib/version.ts(v1.41→v1.42). 적용 후 앱 트리 0ba9980f9e87, 282파일.
- 확장·ZIP·카탈로그 (패치 기능 외 연동):
  - extension/manifest.json: 원본은 지금 1.40.0/v1.40(운영 v1.41과 어긋남). prebuild가 1.42.0/v1.42로 갱신하며 후보에 포함. 확장 코드 변경 없음.
  - public/downloads ZIP: prebuild가 다시 만듦(추적 파일). 후보 패치에는 넣지 않았고 빌드 산출물 사용. 배포 뒤 저장소 반영은 Master 판단.
  - 카탈로그: programs의 앱·확장 버전 v1.42 갱신 필요(운영 DB 쓰기, 배포 담당·승인 범위 확인).
- 확인: tsc 0, test:trend 88/88(shop-detail-page 사본을 옆에 둔 경우), test:permissions 통과, 로컬 build 0, ZIP manifest v1.42.
  - test:fixtures 1건 실패(0 !== 5): 승인 패치를 뺀 상태에서도 같음(기존).
- 복구 ID: dpl_8tgqhpV7CuVkdf4iuAPuP5Xa9Nuc

## 실행
- 실행 담당(제안): GT1 Codex-master. 신화 레퍼런스 빌드 순번 중 운영 빌드 금지. 한 번에 한 앱.
- 로컬 작업 위치: Dev PC D:/PDS/_tmp/Claud-ebiz/mf5

## 3. 상품소싱 v1.42 재생성 범위 (devmaster msg_d51387d56ead / Codex-master msg_340150c2e0d7)

| 대상 | 바뀌는 것 | 방법 | 운영 DB |
|---|---|---|---|
| lib/marketFees.ts | 승인 패치 | 후보 패치 | 아니오 |
| lib/version.ts | v1.41 → v1.42 | 후보 패치 | 아니오 |
| extension/manifest.json | version 1.40.0 → 1.42.0, version_name v1.40 → v1.42 | prebuild 자동, 후보 패치에 포함 | 아니오 |
| public/downloads/trending-product-finder-extension-latest.zip | 16파일 중 manifest.json 만 다름 (저장소 ZIP 대비) | prebuild 재생성, 후보 패치에는 없음 | 아니오 |
| programs 카탈로그 | 앱·확장 버전 v1.41 → v1.42 (ZIP 주소 유지) | 배포 확인 뒤 별도 SQL | **예 (DB 쓰기, 별도 실행·승인 확인)** |

- 공개 운영 ZIP(v1.41)과 새 ZIP 대조: 16파일 중 manifest.json 만 다름. 확장 코드 변경 없음.

## 4. 패치 전에도 실패하는 fixture (tests/fixtures.mjs, `npm run test:fixtures`)

- 시험 이름: 첫 검사 「실제 대시보드 지표4·연결8·최신 키워드 중복 제거·TOP5」, 11행 앞 tbody tr 수 단언 `0 !== 5`.
- 원인: 시험 데이터(tests/fixture-entry.tsx)의 generated_at 이 2026-10-15·16 고정인데 대시보드는 보관 기간 30일(lib/retention.ts) 밖 리포트를 제외(dashboard/page.tsx 37행). 오늘(12-11)은 기간 밖이라 0행.
- 확인: 격리 사본에서 날짜만 최근으로 바꾸면 이 검사와 다음 검사(TOP5 링크·375px) 통과. 확인 뒤 파일은 원복.
- 그 다음에 드러나는 두 번째 실패: reports 검사에서 `Cannot destructure property 'searchParams' of 'undefined'`. 시험이 ReportsPage 를 인자 없이 렌더링(reports/page.tsx 45행은 `{ searchParams }` 를 받음). 뒤 검사들은 실행되지 않아 미확인.
- 패치 무관 근거: 승인 패치를 뺀 사본에서도 같은 `0 !== 5`. 패치는 lib/marketFees.ts 한 파일이며 날짜 필터·리포트 화면을 바꾸지 않음.
- 처리 제안: 시험 코드 수정(상대 날짜, ReportsPage 인자)은 이번 배포와 별건. 이번에는 고치지 않음.
- 영향: fixtures 의 뒤 검사(리포트·계산기 등)는 이번 판에서 통과 근거 없음. test:trend 88/88, permissions 통과, tsc 0, build 0.

## 5. 발주 리포트 v1.09 배포 입력 재대조 (CRLF, Codex-master msg_5ac924af32f3)

- 기준 커밋: master c1f1723fd4ca6fa6e81ce285d7ae3b19330daa70 (재확인 시점 HEAD d15f948b9 와 shop-order-report 차이 0). 패치가 들어간 커밋은 없음. 입력 = 기준 커밋을 core.autocrlf=true 로 아카이브 + candidate-shop-order-report-v109.patch.
- 적용 전 72파일, 목록 sha256 2bcad84bccc5ce22dc71c7f69c0fbba987a8cfc3bc345dff5c2a8446ee904f31
- 적용 후 72파일, 목록 sha256 c1ae16ef57ee6799dc2ae3d4b3402f9074857df5762a97bf76c86660ec6256f6 (파일별 목록 shop-v109-crlf.sha256)
- 바뀐 파일 2개, 둘 다 CRLF 유지: src/lib/marketFees.ts 2cbe459c9f67… (301행), src/lib/version.ts df596678abd8… (8행)
- 복구 ID: dpl_7oSojLcE2apJFXm64F4oQV2j2aod (공식 /login 에서 다시 확인, 변동 없음)
- tsc·시험·build 는 같은 내용의 LF 사본 결과(0 / 50/50 / 0). CRLF 입력으로 다시 돌리지는 않음.
- 원본 대조 자체는 Codex-gt1test 기록(실행 소스 일치, 문서·.gitignore 만 차이)이며 Claud-ebiz 는 그 결과를 재검증하지 않음.

## 6. 낡은 fixture 수정 후보 (v1.42 배포와 별건)

- trending-fixtures-date-fix.patch (tests/fixture-entry.tsx 1파일, 시험 코드만), sha256 b32556fac2f780328d1880ee5e53d57bc1d3061de061ce44e999cc22ce02415c. 고정 날짜를 오늘 기준 1·2일 전으로, ReportsPage 에 searchParams 전달.
- 격리 사본(승인 패치+v1.42 포함)에서 npm run test:fixtures 9/9 통과. 4절의 「뒤 검사 미확인」은 이 결과로 해소(리포트·계산기 포함). 제품 코드 미변경.

## 7. 상품소싱 v1.42 상태 (devmaster msg_655ecf891cf3)

- **카탈로그 DB 승인 대기.** 승인 확인 전 배포하지 않음.
- 배포 입력은 2절의 candidate-trending-v142.patch 그대로. 6절의 fixture 수정 패치(trending-fixtures-date-fix)는 **넣지 않음**(별건). 고정 입력 앱 트리 0ba9980f9e87.
