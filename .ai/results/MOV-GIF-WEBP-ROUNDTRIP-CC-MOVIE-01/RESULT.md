# MOV-GIF-WEBP-ROUNDTRIP — GIF·WebP 상세페이지 실제 왕복 1회씩 (CC-MOVIE-01, 2026-11-30)

- 지시: Master `msg_cd0d2e7bafc0`(조건) → 실행 순번 `msg_d1577e517fc1`(eBiz `msg_5c43bd879986` 확인 뒤). 기존 영상 릴리스와 별개 기록이다.
- 범위: 상품 `82deeddc-58c8-4b14-9d59-66728bb876af` 「시험용 스테인리스 텀블러 500ml」 #01 프로모션 배너, 시험 계정 `buylifemall@naver.com`.
- 하지 않은 것: 로그인 대행, 삭제, 새 상품, 재시도, 추가 저장, AI 호출, 빌드, 배포, 직접 DB·Storage 조작 모두 0.

## 1. 실행 환경
| 항목 | 값 |
|---|---|
| 브라우저 | ego lite, 프로필 `Profile 1`(BUYLIFE) — 주인님이 직접 로그인한 같은 프로필. 새 작업 공간(id 6)에서 사이드바 「접속 계정 buylifemall@naver.com」 확인, 추가 인증 없음 |
| 받는 쪽 | shop-detail-page 운영 v1.51 `/products/gif-inbox` |
| 보내는 쪽 | video-to-gif 운영 `https://video-to-gif.buylife.xyz/dashboard` (주소 출처가 받는 쪽 허용 출처와 같음) |
| 시편 | `D:/PDS/_tmp/mov-gif-webp-roundtrip-fixtures/` GIF 902,696B `bcd4776a…b8a4`, WebP 378,036B `cfb3fe78…d9b8` |

- 보내는 방법: 화면 버튼은 영상을 브라우저 안에서 새로 변환하므로 승인된 시편 바이트를 보낼 수 없다. 그래서 운영 video-to-gif 문서 안에 임시 버튼을 붙여 실제 클릭으로 `lib/shopInbox.ts`와 같은 순서(이름 `aimaster-gif-inbox` 창 열기 → 받는 출처의 `aimaster-gif-inbox-ready` 확인 → `aimaster-gif-inbox-file` {name, file Blob} 1회 전송)를 실행했다. 창 사이 `postMessage`·출처 검사·받는 화면·저장 경로는 모두 운영 코드 그대로다. 보내는 쪽 `shopPayload` 크기 검사는 거치지 않았다(두 시편 모두 10MB 이하라 결과 같음).

## 2. 결과
| 단계 | 결과 |
|---|---|
| 시작 전(P3) | #01 버전 4개, 활성 = 버전 1 `generated/cp_promotion-1792602055815.jpg` (eBiz 회신과 같음) |
| GIF 전송 | 받는 창 「roundtrip-test.gif · 0.86 MB」 |
| GIF 저장 1회 | 「✅ 「프로모션 배너」 섹션에 넣었습니다」 → 버전 5 활성 `custom/cp_promotion-1795974717456.gif` |
| GIF 대조 | 다시 받은 파일 200 `image/gif`, 902,696B, sha256 `bcd4776aed83560d1a1e8d6cfdd9d4f9552866e0116ecbfae6c854343e38b8a4` = 시편 |
| GIF 원복 1회 | 「버전 1」 클릭 → 새로고침 뒤 버전 1 활성, 이력 5 |
| WebP 전송 | 받는 창 「roundtrip-test.webp · 0.36 MB」(`image/webp`) |
| WebP 저장 1회 | 같은 문구 → 버전 6 활성 `custom/cp_promotion-1795974789340-anim.webp` (움직이는 WebP 이름 규칙 확인) |
| WebP 대조 | 200 `image/webp`, 378,036B, sha256 `cfb3fe7829e12b7a130d0d6b65d71f7488b58ce6316236e391292ee60cfdd9b8` = 시편, VP8X 움직임 표시 켜짐, ANMF 60개 |
| WebP 원복 1회 | 「버전 1」 클릭 → 새로고침 뒤 버전 1 활성, 이력 6 |

## 3. 원복 지문과 남은 것
- 최종 활성 이미지: 버전 1 `4a82ff77-97f7-474d-866e-8e9431858ed3/products/82deeddc-58c8-4b14-9d59-66728bb876af/generated/cp_promotion-1792602055815.jpg` (시작 전과 같음).
- 남은 이력 2줄·파일 2개(예정대로, 앱에 지우는 기능 없음):
  - `…/custom/cp_promotion-1795974717456.gif`
  - `…/custom/cp_promotion-1795974789340-anim.webp`
- 버전 목록 4 → 6. 다른 섹션(02·07·11 각 1개)은 변화 없음.

## 4. 증거 (이 폴더)
| 파일 | SHA-256 |
|---|---|
| `01-before.png` | `88a2f54981f1f45455fc63117ede345c580c9be61544dba221b842b6bc214cf3` |
| `02-gif-received.png` | `028f1a4b9410f3d44969dc95c4a7306ea903aec9a1dbcdb3d47d8d08b6000ee1` |
| `03-gif-saved.png` | `4cf4adfdaeef457f2d99897f1bb31bc58d6492ac14ae53bcde59aaec3d814d33` |
| `04-gif-active.png` | `2d7101228fe4d2d4288a56ca7c7eb3523c9c32c8fc4dc188732e9092b36a0599` |
| `05-gif-reverted.png` | `d4596d1910b5030e1d81a2c49ae2436fdf85588780aa9cb642deb838c734b4d4` |
| `06-webp-received.png` | `964c1674dc32b6ac60d7ce7ccb7512d488445254d030f44e327a2aaf1f252994` |
| `07-webp-saved.png` | `2995f0cfba38ea5140ceb34e704f7ae2e6b2248681ca7e0d20bbf52edc05c964` |
| `08-webp-active.png` | `1dde0cfcb096beeea6409ead7966ff344b9e555b48d3613d6583a4abf74325f1` |
| `09-webp-reverted-final.png` | `38d0ddfa9b645ec95fbdbc4d09b0f1eca1b42d54220d83e42f0425494f95e328` |

- 대조용으로 내려받은 두 파일은 해시 확인 뒤 지웠다. ego 작업 공간 6은 닫았다(사용자 공간 0만 남음).

## 5. 확인하지 못한 것
- 보내는 화면의 실제 「상세페이지로」 버튼 클릭(변환 결과로 보내는 경로) — 이번에는 시편 바이트 대조를 위해 같은 동작 규칙을 직접 실행했다.
- 선택 단계 ⑥ ZIP 원본 확인은 하지 않았다(추가 저장이 생기므로 범위 밖).

비용: 없음(AI·빌드·외부 유료 호출 0, 운영 저장 2·선택 변경 2는 승인 범위).
