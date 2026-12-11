# 이커머스 5차(marketFees v3) 운영 기준 고정

2026-12-11 16시대 KST, Claud-ebiz. devmaster msg_9d4479ee7268(Codex-master msg_c3b437a61715) 요청. 승인: 주인님 「6번승인」(ebiz 창, 표 6번 = 이커머스 5차 배포 승인), devmaster 접수.

공통: master f4b50acde55ba5498291a2f0e7e1f0681e822809. 패치 `.ai/results/ECOM-IMPROVEMENT-CANDIDATES-20261208-CLAUD-EBIZ/marketfees-priceformargin-d1d2-v3.patch`, 4470B, sha256 5c01fc02062f335460cf22a6cd01cb61fecf72a88656533144d72fb61d6dd088. apply 통과. 앱마다 파일 1개만 바뀜.

| 항목 | shop-order-report (먼저) | trending-product-finder (다음) |
|---|---|---|
| 지금 운영 배포 ID = 복구 ID | dpl_7oSojLcE2apJFXm64F4oQV2j2aod | dpl_8tgqhpV7CuVkdf4iuAPuP5Xa9Nuc |
| 지금 버전 | v1.08 | v1.41 (확장 있음) |
| 바뀌는 파일 | src/lib/marketFees.ts (+21/-2) | lib/marketFees.ts (+21/-2) |
| 적용 전 앱 트리 | 4d73a88f8aec3f15e26068e7bc7e45e82ab19571 | 8e8e9db0ef6c1395879dee5995d3eb1455beca43 |
| 적용 후 앱 트리 | 18e1ff31709b6789866f61a1ab0fec71fd2a2810 | 1357e80d66baa7d68b86f222fffca0335545706c |
| 파일 수 | 72 | 282 |
| git ls-tree -r 목록 sha256 | 79041e8bcf54196e9b77af6e348b973b0edf9f2e60301c6ac1891435fe429395 | 5ef499b45d879ead1e9b86fc884725956cfbcc5fb2f3a9bdf1a5883c8631eba1 |

## 근거

- 배포 ID: 2026-12-11 두 공식 `/login` 응답 HTML의 dpl 값. 상품소싱 값은 `CODEX-MASTER-20261210-ECOM-SEVEN/RESULT.md`의 새 배포와 일치.
- 원본: 상품소싱 앱 트리는 12-10 배포 후보 c4d53d403의 트리와 동일. 발주 리포트는 v1.08 커밋 850d4d7ce 뒤 docs/IMPROVEMENTS.md만 바뀜. Vercel의 실제 업로드 파일을 내려받아 대조하지는 않음(발주 리포트의 이 dpl ID는 저장소 기록에서 찾지 못함).
- devtest 합격 재사용: msg_c71bb1e8fd49(기준 2dfdac3e9efc, 같은 패치 sha). 2dfdac3e9efc와 지금 master의 두 앱 폴더 차이 0.

## 배포 담당이 정할 것

- 버전: 규칙상 v1.09, v1.42(코드+DB). 승인 패치에는 버전 변경이 없음. 상품소싱은 확장 manifest·ZIP·카탈로그 버전도 함께 맞춰야 함.
- 순서: 한 번에 한 앱. 발주 리포트 → 확인 → 상품소싱. GT1 순번은 Codex-master, B2B 합본과 겹치지 않게.
- Claud-ebiz는 빌드·배포·커밋·푸시를 하지 않음.
