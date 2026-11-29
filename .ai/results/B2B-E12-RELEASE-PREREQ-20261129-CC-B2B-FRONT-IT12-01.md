# B2B E12 — 운영 배포 전제 보고: v1.18 배포 트리와 E12 최소 경로 (CC-B2B-FRONT-IT12-01, Claude-IT12-b2bfront)

- 배정: Master msg_d7922f77ea85 (수락 msg_da6fc078d745). 앞 작업은 msg_268f66af7797(호환 대조)이고 Master가 수락했다.
- 방법: 읽기와 해시 계산만 했다. 트리 계산은 내 scratchpad의 별도 bare 저장소(`…/scratchpad/treechk/t.git`)에서만 했다. 공유 저장소에는 객체·색인·작업본 쓰기를 하지 않았다.
- 다른 세션의 격리 사본(`D:/PDS/_tmp/B2B-IT12-0118-PRODUCTION-APP-CANDIDATE`, IT12-b2bbackend 소유)은 읽기만 했다.
- 계정·브라우저·DB/API/네트워크·권한·공유 소스 편집·stage/commit·build·push·배포는 0건이다.

## 1. 운영 v1.18 배포 트리 — 찾음, 지문 재현 일치

| 단계 | 근거 | 트리 지문 |
|---|---|---|
| 운영 v1.17 기준 | 사본 `evidence/RECIPE.md`. 루트 `4e7a6959…:mall-builder` + v1.17 version.ts(60384be4) | `f92a3903c8d7ec49130dbbbcafbd6481231fb1b1`(기록) |
| v1.18 후보 | 기준 + 제품 3경로(benefit-actions·grade-actions·grades/page) = 사본 `candidate/` | `a4a40acfb0ead22c3f2b682cfe317d9c20ed952c` — **이번에 다시 계산해 기록과 같음**(741파일) |
| **운영 v1.18** | 후보 + `src/lib/version.ts`의 `APP_VERSION = "v1.17"` → `"v1.18"` 한 줄(blob `2f45d2719ae100dacbf0cc345e8d9e352cbf150b`) | **`d35ad4b1696902d22902cd4d8f59b6a2afc42fa1`** — PENDING_DEPLOYS v1.18 줄의 「제품 트리 `d35ad4b1`」과 앞자리가 같음 |

- 결론: 운영 v1.18(`dpl_54qyBQfPaG5ZQAs8ShBhPPhXJ6kw`)의 소스 트리를 정확히 다시 만들었다. 공유 저장소에 이 트리 객체가 없었던 이유는 Master가 격리 사본에서 만든 트리라 저장소에 쓰지 않았기 때문이다.
- 판 표시 확인: 저장소 HEAD의 `mall-builder/src/lib/version.ts`는 아직 `v1.17`(60384be4)이다. v1.18 한 줄 blob(2f45d271)은 저장소에 없다.
- 남은 미확인: Vercel이 실제로 올린 파일 목록과 이 트리가 같은지는 네트워크 금지라 대조하지 않았다. 대조하려면 Master가 배포 때 남긴 업로드 목록이나 지문이 필요하다(배포 담당 Master).

## 2. v1.18 트리와 E12 커밋 비교

- v1.18 트리 741파일과 HEAD `mall-builder` 916파일을 비교했다. 추가 175, 변경 61, 삭제 0이고, 그중 `src`는 추가 45, 변경 49다.
- **E12 파일은 v1.18에 하나도 없다.** `src/app/hq/**`, `src/lib/builder/hq-*.ts`, `hq-recommended.tsx`, `0083_*.sql`, `tests/hq-*.test.mjs`가 모두 0개다. 운영 앱은 0083 함수를 부르지 않는다. 0083 적용(20261129065806)은 지금 운영 화면에 영향이 없다.

E12 커밋 6개(모두 origin/master 미반영)

| 커밋 | 경로 | v1.18 기준 |
|---|---|---|
| 98418bf86, 0274a08cc | `src/lib/builder/hq-templates.ts`(+ tests/hq-templates, 0274a08cc는 플랜 문서도) | 없음 |
| 1dc2faf28, 62ca122b6 | `src/lib/builder/hq-gallery.ts`(+ tests/hq-gallery) | 없음 |
| 01edc0636 | hq/templates 3, hq-recommended, hq-admin-rules, hq-store, 0083 SQL, 시험 2 | 없음 |
| 76a89ffaa | design/page.tsx·design/templates/page.tsx 변경, hq-open.ts, tests/hq-open | 두 화면의 76a89ffaa 직전 판(7cae1971·bbd79017)이 **v1.18 판과 바이트까지 같다** |

## 3. 운영 반영 최소 앱 경로 — 11경로(+ 버전 한 줄)

import를 끝까지 따라가면 다른 파일이 23개 나온다. 여기에는 staff.ts, shop-frame, quick-bar, mobile-shop-menu, templates-extra-5 같은 E12와 관계없는 변경이 섞인다. 그래서 「E12 파일이 v1.18 판 의존 모듈에서 가져다 쓰는 이름이 v1.18 판에도 있는가」를 이름 단위로 다시 대조했다.

- E12 9파일과 화면 2개가 쓰는 의존: `templates.ts`, `theme.ts`, `admin-shell.tsx`, `design-editor.tsx`, `template-gallery.tsx`. 쓰는 이름이 **v1.18 판에 모두 있다**(없는 이름 0).
- 따라서 의존 모듈은 v1.18 판 그대로 두고, 아래 11경로만 얹으면 된다. 5차 템플릿(5affff592)과 다른 팀 변경은 필요 없다.

| # | 경로 | HEAD blob | 구분 |
|---|---|---|---|
| 1 | `src/app/hq/templates/actions.ts` | 50f87f7d1704de7331a5a4bf7224ba16df0cb217 | 추가 |
| 2 | `src/app/hq/templates/hq-templates-admin.tsx` | 0c1a8f7cc42f1531b94a5e2260468b3ec238cc80 | 추가 |
| 3 | `src/app/hq/templates/page.tsx` | e6f36554a3861b34c725eba95b5c3b1b79252933 | 추가 |
| 4 | `src/app/s/[store]/admin/design/templates/hq-recommended.tsx` | 602d7541680177309a26190cbf8262becc5f57fe | 추가 |
| 5 | `src/lib/builder/hq-admin-rules.ts` | 1e1116b2f827d800173b1ea57002c292aa5e4d0e | 추가 |
| 6 | `src/lib/builder/hq-store.ts` | 2f7d4253cddbb6060f1db8f1085ab81e87a99924 | 추가 |
| 7 | `src/lib/builder/hq-open.ts` | 78435834fe8205186fc264ef1d6d5468455ce388 | 추가 |
| 8 | `src/lib/builder/hq-templates.ts` | d528dab6918fc605582df83801b9b8237f2e5a2a | 추가 |
| 9 | `src/lib/builder/hq-gallery.ts` | 7c855edc31382fc0b7eec1c6cd681cb7d93b2f47 | 추가 |
| 10 | `src/app/s/[store]/admin/design/page.tsx` | a67166b5766f6be5ed50ff91fd05902b2de4836c | 변경(= v1.18 판 + 76a89ffaa 변경분만, +31/−4) |
| 11 | `src/app/s/[store]/admin/design/templates/page.tsx` | 8384eb7aa3b391f41be2caf2aa19532e5ec732a1 | 변경(= v1.18 판 + 76a89ffaa 변경분만, +19) |
| (판) | `src/lib/version.ts` | — | 버전 한 줄. 값은 Master 배포 규칙에 따른다 |

- 후보 트리(v1.18 + 위 11경로, 버전 줄은 v1.18 그대로): **`1feb64ee62b782bd4660321197646c0771a365b5`**. v1.18과 비교하면 11파일, +1624/−4다. 버전 줄을 올리면 지문이 바뀐다.
- 기록용으로 함께 넣기를 권하는 것(앱 실행에는 필요 없음): `supabase/migrations/0083_mall_builder_hq_templates.sql`(blob 02edab45…, 이미 운영 적용). 아래 시험 2개가 이 파일을 직접 읽는다.
- 검수용(제품 아님): `tests/hq-templates.test.mjs`, `hq-gallery.test.mjs`, `hq-admin-rules.test.mjs`, `hq-templates-sql.test.mjs`, `hq-open.test.mjs`. 시험은 레이아웃 개수에 기대지 않는다(`LAYOUTS.length >= 33`, 합성 등록표). 대신 v1.18 판 `LAYOUTS` 전부를 돌며 앱·DB 구조 검사를 한다(hq-admin-rules 451~455행).

배포했을 때의 동작(정적 판단)
- 운영에 `profiles.is_admin = true` 계정이 없으면 `mall_builder_is_hq_admin()`이 모두 false다. 그러면 `/hq/templates`는 404다.
- 공개 판이 0개이므로 갤러리에 본사 칸이 없다. `?template=hq-…`는 노란 「찾을 수 없습니다」 안내만 띄운다.
- 즉 배포 직후 화면은 READINESS A 상태이고, 기존 갤러리·편집기 경로는 76a89ffaa 변경분 말고는 v1.18과 같다.

## 4. A·B 전에 필요한 기존 QA와 빈칸

이미 있는 것(모두 HEAD 계열 기준이고, v1.18 기준 후보로는 돌리지 않았다)

| 범위 | 기록 | 결과 |
|---|---|---|
| hq-templates(98418bf86 → 0274a08cc) | B2B-IT12-E12-LOCAL-SANITIZER, msg_0196609fa1f2 | 독립 8/8, 회귀 31/31, 타입 |
| hq-gallery(1dc2faf28 → 62ca122b6) | B2B-IT12-E12-GALLERY-MERGE, msg_044fcc43b366 | 맥미니 49/49, 타입 |
| 01edc0636 9경로 | B2B-IT12-E12-FULL(running), msg_1e9664d0e44f | **작성자 78/78·타입만. 독립 QA 기록을 찾지 못함** |
| 76a89ffaa 화면 연결 4경로 | B2B-IT12-E12-SCREEN-CONNECTION-QA·QA-R2, msg_6cab1d35212d | CX-QA-01 LF 4/4, 관련 68/68, 합성 7/7, tsc 0 |
| 0083 SQL | 런북 리허설(PGlite) + 운영 verify | 15/15 |

A·B 전에 필요한 최소 QA(제안. 실행은 Master 배정)
1. **01edc0636 관리 화면·서버 동작의 독립 QA:** `/hq/templates`, actions, 규칙, 저장소. 지금은 작성자 시험뿐이다.
2. **v1.18 기준 후보(1feb64ee + 버전 줄)로 한 번 더:** 격리 사본에서 tsc 0, 위 시험 5개, 그리고 v1.18에 있던 기존 관련 시험(templates·template-gallery·design 화면 관련)이 v1.18 판 의존 모듈과 함께 통과하는지 본다. HEAD 기준 QA는 5차 템플릿과 다른 변경이 섞인 의존 위에서 돌았으므로, 운영 의존 위에서는 아직 확인하지 않았다.
3. 승인된 빌드 1회(next build). 빌드는 금지 범위라 이번에는 하지 않았다.
4. 배포 뒤 READINESS 4절 A(공개본 없음) 화면 읽기. 수치 문구는 「39종」이 아니라 v1.18 `LAYOUTS` 수를 기준으로 본다.
5. B는 운영 쓰기 2건(시험 계정 is_admin 지정, 시험 공개)을 주인님이 따로 승인한 뒤에만 한다. 되돌리기 방침(철회·is_admin 원복)도 먼저 정한다.

## 5. 필요한 자료와 담당

| 필요 | 이유 | 담당 |
|---|---|---|
| v1.18 Vercel 업로드 목록 또는 배포 지문 | 재현한 d35ad4b1과 실제 배포의 동일성 확인 | Master(배포 기록) |
| v1.18 격리 사본 유지 | 이번 재현의 출처. 지우면 다시 만들어야 함(레시피는 RECIPE.md) | IT12-b2bbackend(사본 주인) |
| 다음 판 번호와 배포 범위 결정 | E12 11경로만 낼지, 다른 대기 묶음과 합칠지 | Master 결정, 주인님 승인 |
| 운영 시험 계정(직원·일반·관리자) | A5·A6·A7과 B | 주인님 또는 Master |

## 6. 재현 방법(IT12 scratchpad)

1. `GIT_DIR=t.git GIT_WORK_TREE=<사본>/candidate GIT_INDEX_FILE=idx git -c core.autocrlf=false add -A -f . && git write-tree` → a4a40acf
2. v1.17 version.ts(60384be4)의 `"v1.17"` → `"v1.18"`을 `hash-object -w` → 2f45d271. `update-index --cacheinfo`로 바꾸고 `write-tree` → d35ad4b1696902d2…
3. 위 색인을 복사한 뒤 HEAD blob 11개를 `hash-object -w --no-filters`로 넣는다(지문이 HEAD blob과 같은지 확인, 불일치 0). `update-index --add --cacheinfo`, `write-tree` → 1feb64ee62b782bd…
