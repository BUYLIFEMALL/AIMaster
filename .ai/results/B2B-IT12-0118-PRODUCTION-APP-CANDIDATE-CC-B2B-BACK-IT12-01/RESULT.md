# B2B-IT12-0118-PRODUCTION-APP-CANDIDATE — 재현 묶음 (CC-B2B-BACK-IT12-01)

- 작성: IT12-b2bbackend `CC-B2B-BACK-IT12-01`, 2026-11-28. 배정: Master `msg_641a7790ea2a`, 묶음 고정 `msg_fa3af822e433`.
- 범위: 운영 v1.17 기준에 제품 3경로만 바꾼 0118 앱 후보를 맥에서 그대로 재현하기 위한 소형 묶음이다.
  - 넣지 않은 것: 키·환경 변수, 전체 작업본, 운영 자료.
  - 하지 않은 것: 공용 제품 코드 편집·커밋·빌드·DB·배포.
- 원 격리 사본: IT12 로컬 `D:/PDS/_tmp/B2B-IT12-0118-PRODUCTION-APP-CANDIDATE`(참고용. 이 묶음만으로 재현 가능).

## 1. 두 트리 값(mall-builder 폴더 트리)
| 이름 | 트리 | 내용 |
|---|---|---|
| 운영 재구성 기준 | `f92a3903c8d7ec49130dbbbcafbd6481231fb1b1` | 운영 v1.17 |
| **후보(제품)** | **`a4a40acfb0ead22c3f2b682cfe317d9c20ed952c`** | 기준 + 제품 3경로(+154/−32, 다른 차이 0) |
| 검증용(제품 아님) | `586de06e52ac415a71769766cad4f3f8760dd95b` | 후보 + 시험 3개 |

## 2. 운영 기준 복원 레시피
- 운영 v1.17 = `dpl_89qoayAUDuPJBRz6jspnjrXjnuoU`. 기록된 분리 후보는 루트 트리 `4e7a695992fb359188104e012c8e0504d82f3662`이다.
  - 그 `mall-builder` 하위 트리 = `44c18ef1c508e114bc750796f68b27552e19e950`(741파일, 모두 100644).
  - 이 트리의 `src/lib/version.ts`는 **v1.15**(`0f11aa79`)이다. 운영은 "버전 한 줄"을 더한 판이다.
- 운영 바로 전판: v1.16 `dpl_64nEf2KbmKTWspA6fx8RtVLSo5kj`. 소스 분리 기준은 `1aea8ec0f`, 그 mall-builder 트리는 `52ee82116a46b2ee7a5d3ebe2448f324a963e2d4`이다(프런트 결과 기록 근거).

```sh
# AIMaster 저장소에서. 줄 끝 변환을 반드시 끈다(켜면 653파일이 CRLF로 풀려 지문 불일치)
git -c core.autocrlf=false -c core.eol=lf archive --format=tar 4e7a695992fb359188104e012c8e0504d82f3662:mall-builder | tar -x -C base
(cd base && git -c core.autocrlf=false apply <묶음>/patches/00-base-version-v1.17.patch)   # version.ts 0f11aa79 → 60384be4(05890d1cf, 2행만)
cp -r base candidate
(cd candidate && git -c core.autocrlf=false apply <묶음>/patches/01-benefit-actions.patch <묶음>/patches/02-grade-actions.patch <묶음>/patches/03-grades-page.patch)
# 트리 지문(별도 bare 저장소에서 계산해도 같은 값)
git init -q --bare /tmp/tg && GIT_DIR=/tmp/tg GIT_WORK_TREE=candidate GIT_INDEX_FILE=/tmp/tg.idx git -c core.autocrlf=false -c core.filemode=false add -A -f . && GIT_DIR=/tmp/tg GIT_INDEX_FILE=/tmp/tg.idx git write-tree
```
IT12에서 실제로 해 봤다: 기준 그대로 `44c18ef1…` 재현, version 적용 뒤 `f92a3903…`, 세 patch 적용(`--check` 통과) 뒤 세 파일 지문 일치.

## 3. 제품 3경로(patch·지문)
| patch | 경로 | 기준 blob → 후보 blob | 출처 커밋 |
|---|---|---|---|
| `01-benefit-actions.patch` | `src/lib/benefit-actions.ts` | `a2060cd5a5e3…` → `fc67bdba195b3aef520f016823d5e170d88e90cb` | bf2801902 → cb5ffe74e → 69b1a1fa8 → 968cdf4b3 → 0ed57654c(모두 IT12 백엔드, 사이 다른 커밋 0) |
| `02-grade-actions.patch` | `src/lib/grade-actions.ts` | `83eb82ed3fb1…` → `118bf497d7f2f736c350cf7063b65be201040be1` | 0daea1528(선행, 수락) → 0af9dbe59 |
| `03-grades-page.patch` | `src/app/s/[store]/admin/grades/page.tsx` | `c9b95404914f…` → `27e2af2ad9a829618196b5f5d0728a31c383b64b` | 운영 판 + a86f52684의 변경만 |

- **grades merge 결과**: `patches/03-grades-page.merged.tsx` = 후보 파일 전체(blob `27e2af2a…`).
  - 만든 방법: `git merge-file <운영 판 c9b95404> <a86f52684^ 판 66bc5608> <a86f52684 판 aaa49881>`, 충돌 0.
  - 디자인 커밋 3daccb1f9·1d35a2fa3은 넣지 않았다. 그래서 공유 HEAD(`aaa49881`)와는 grades 화면의 터치 영역 className(`min-h-11` 등)만 다르다.
- 바꾼 파일의 export 함수와 인자는 운영 판과 같다. 따라서 호출 화면(coupons·customers/[id]·grades)은 운영 판 그대로다.

## 4. 시험 목록·지문(검증용, 제품 트리에 넣지 않음)
| 시험 | blob | 비고 |
|---|---|---|
| `tests/benefit-point-rates.test.mjs` | `47a4a0b8c509743bed8ecbb233b400138fa820a0` | 새로 넣음(운영 트리에 없음) |
| `tests/benefit-coupon-points-preflight.test.mjs` | `4699906ff12a83141d9ad7674ccb00ae2279c97b` | 새로 넣음 |
| `tests/grade-actions-validation.test.mjs` | `f3b1ffa6b795d69adfc4cd6f7dff90bdd29d33cc` | 새로 넣음 |
| `tests/benefits.test.mjs`·`platform-gate.test.mjs`·`staff.test.mjs` | 운영 트리 판 그대로 | 회귀 |

- 시험 실행 방법: 시험의 `import ts from "typescript"` 한 줄만 `createRequire(<mall-builder/package.json>)("typescript")`로 바꾼 실행용 사본을 썼다. 격리 사본에 node_modules가 없기 때문이다. 시험 본문은 그대로다.
- 결과
  - 위 6개 파일 **80/80** 통과
  - grades 화면 역할 합성 시험(후보 page + 운영 판 `staff.ts`, IT12 임시 도구) **9/9** 통과

## 5. 공용 의존 경계
- **import**
  - 바뀐 3경로가 불러오는 모듈 가운데 benefits·supabase/server·categories·store는 운영 판과 HEAD가 같다.
  - staff.ts·admin-shell.tsx는 운영 판이 HEAD와 다르지만, 쓰는 이름(canSeeMenu·MyStaff·AdminShell·NoPermission)이 운영 판에 있다.
  - `canSeeMenu('/products')`=products, owner는 항상 참으로, 뜻이 같다. 후보는 이 두 파일을 운영 판 그대로 둔다.
- **DB 함수**(바뀐 3경로가 부르는 RPC, 마지막 정의)
  - 0038: coupon_download·coupon_issue·coupon_redeem·points_adjust(0043d 변환 포함)
  - 0043: is_store_staff·my_staff·staff_can
  - 0057: customer_set_grade·grade_delete·supplier_set_auto
  - 0057·0057c: grade_save
  - 0118: grade_point_rates_save
  - **새 DB 의존은 0118뿐이다**(Master가 운영에 적용 완료).
- **0113/0114 의존 없음**
  - 후보 src 전체에서 `admin_cancel_order_items_v1`·`admin_partial_cancel_snapshot`·`card_partial_cancel_legacy_calc`·`partial_cancel_requests`는 0곳이다.
  - `order-actions.ts`는 운영 판 그대로다.
- **빠진 것**: 공유 HEAD의 나머지 전부.
  - 0113/0114 관련 앱 코드
  - admin/staff/page.tsx 디자인 변경
  - admin-shell.tsx·staff.ts의 HEAD 변경(메시징 0101 등)
  - 설계 문서
  - 0118 시나리오·check 스크립트
  - 0118 migration 파일(운영 DB에 이미 적용, 앱 빌드에는 불필요)

## 6. 실행하지 않은 것
- **타입 검사(tsc)는 실행하지 않았다.** 격리 사본에 node_modules가 없고, 빌드가 금지되어 있다. 공유 HEAD에서의 tsc 0은 이 후보 트리의 결과가 아니다.
- next build·배포·DB 조회·버전 올리기(v1.18 등)도 하지 않았다. 맥 독립 검수에서 tsc와 빌드를 돌려야 한다.

## 7. 묶음 파일
- `RESULT.md`(이 문서)
- `patches/00-base-version-v1.17.patch`
- `patches/01-benefit-actions.patch`
- `patches/02-grade-actions.patch`
- `patches/03-grades-page.patch`
- `patches/03-grades-page.merged.tsx`
- `SHA256SUMS`
