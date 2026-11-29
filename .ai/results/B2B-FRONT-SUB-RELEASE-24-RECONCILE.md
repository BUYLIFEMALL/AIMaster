# B2B-FRONT-SUB-RELEASE-24-RECONCILE — 다음 프런트 배포 후보 24커밋 읽기 재대조

- 담당: Claude-subb2bfront(CC-B2B-FRONT-SUB-01) · 배정 Master `msg_81760808bd63` · 검수 CX-MASTER-01
- 기준: HEAD `1e95923a9`, 운영 v1.17 분리 후보 트리 `4e7a6959`(`docs/PENDING_DEPLOYS.md` 121행), 기록상 v1.16 `1aea8ec0f`
- 범위: Git 객체 읽기만. 후보 적용·시험·파일 수정·배포 0. 실몰·실기기 결과는 미확인.
- 입력: `.ai/results/FRONT-20261119-RELEASE-SCOPE-CC-B2B-FRONT-01.md`(18커밋 + 태블릿·모바일 4커밋), `mall-builder/docs/HANDOFF_20261128_B2B_FRONT_MACMINI.md`(24커밋·20경로·보존 네 파일), `.ai/master-status.json` `B2B-FRONT-LOCAL-CANDIDATE-INPUT-RECONCILIATION`(24 재생·20경로·입력 지도 `3efb86b3…`)

## 1. 24커밋 목록 재구성

정확한 목록과 입력 지도 원본은 GT1 임시 폴더에 있다고 기록돼 있다. 공유 `PDS/_tmp`에서는 찾지 못했다. 그래서 문서에 적힌 커밋으로 다시 세웠다. 22개는 결과 문서에 직접 있고, 2개는 맥미니 인계 「보존할 네 파일」의 후보다. 경로를 모으면 정확히 **20개(제품 12 · 시험 8)** 로 기록과 맞는다. 다만 원본 목록과의 일치는 **추정**이다.

| 묶음 | 커밋(적용 순) | HEAD 포함 |
|---|---|---|
| v1.16 기준 선행 9 | `e13f8785b` `13049d0bd` `59e7e7843` `7c8ee3a81` `e4ba29947` `acb858a77` `f7120d185` `5b02c3399` `7609748ad` | 9/9 포함 |
| 후보 9 | `77c50f27c` `90248e5b1` `86e5ad1bf` `489c888e6` `9f6b1c131` `794c5fd01` `1766fe92e` `c8a134486` `51d4b2207` | 9/9 포함 |
| 태블릿·모바일 4 | `f79554d95` `4fb95eaba` `4adbe7c47` `8fc618360` | 4/4 포함 |
| 후속 2(보존 작업본) | `b9d20a1cc`(홈 탭 이름) `59677aa21`(모바일 폭 전환) | **0/2 — HEAD 계보 밖** |

## 2. 경로 20개 대조 (`mall-builder/` 기준)

「후보 끝」은 24커밋 중 그 경로를 마지막으로 바꾼 커밋의 blob이다.

| 구분 | 경로 | 후보 끝 | HEAD | 작업 트리 | 운영 v1.17(`4e7a6959`) |
|---|---|---|---|---|---|
| 일치 12 | `src/app/globals.css` | `77c50f27c` `81b251e8` | 같음 | 같음 | v1.16 상태 `61fd208a` |
| | `src/lib/theme.ts` | `77c50f27c` `34478fd6` | 같음 | 같음 | v1.16 상태 `2330b195` |
| | `(shop)/product-card.tsx` | `86e5ad1bf` `dc26ad88` | 같음 | 같음 | v1.16 상태 `f2803aee` |
| | `(shop)/p/[id]/product-detail.tsx` | `86e5ad1bf` `26b840f4` | 같음 | 같음 | v1.16 상태 `49dabf3e` |
| | `(shop)/quick-bar.tsx` | `4fb95eaba` `5e68eb9a` | 같음 | 같음 | v1.16 상태 `6fae55e5` |
| | `(shop)/shop-frame.tsx` | `4adbe7c47` `6350ebf7` | 같음 | 같음 | v1.16 상태 `1187926f` |
| | `src/lib/builder/templates-extra-4.ts` | `13049d0bd` `a7c68e88` | 같음 | 같음 | **같음(배포됨)** |
| | `tests/block-frame-full.test.mjs` 외 시험 5개(`dark-header`·`gallery-keyboard`·`templates-extra-3`·`theme`) | 각 후보 끝 | 같음 | 같음 | 배포 트리에는 시험 경로 일부 없음 |
| 누락 4 | `(shop)/mobile-shop-menu.tsx` | `59677aa21` `96d72ebc` | `9ea63b3c` | **`96d72ebc`(미커밋)** | 경로 없음 |
| | `tests/quick-bar-narrow.test.mjs` | `59677aa21` `37801888` | `de38376f` | **`37801888`(미커밋)** | 경로 없음 |
| | `home-blocks.tsx` | `b9d20a1cc` `d1bf1e88` | `8f299150` | **`d1bf1e88`(미커밋)** | v1.16 상태 `8e46fd62` |
| | `tests/home-tabs.test.mjs` | `b9d20a1cc` `fc43417c` | `f5e343d0` | **`fc43417c`(미커밋)** | 경로 없음 |
| 겹침 4 | `admin/design/design-editor.tsx` | `51d4b2207` `caeeb75a` | `613fd0ec` | 같음 | `1e702547` = v1.16 + E7 |
| | `admin/design/templates/template-gallery.tsx` | `90248e5b1` `3d3f1ff9` | `ec04fb70` | 같음 | `c716aec7` = `13049d0bd` 상태 |
| | `src/lib/builder/templates.ts` | `13049d0bd` `e7caa251` | `06bef248` | 같음 | **`e7caa251`(배포됨)** |
| | `tests/templates-extra-4.test.mjs` | `13049d0bd` `e5b2f2d2` | `258d25ce` | 같음 | `e5b2f2d2` |

일치 12는 제품 7과 시험 5다. 표의 「시험 5개」 행에 다섯 경로를 묶었다.

## 3. 누락

- **N1 보존 후보 2커밋(네 경로)이 master에 없다.** 작업 트리 미커밋으로만 있고 blob은 후보와 같다(맥미니 인계 기록과 일치). 소유는 CC-B2B-FRONT-01. 커밋·반영 순서는 Master 확인 항목이다. HEAD 기준으로 배포 입력을 만들면 이 네 경로는 **후보보다 한 단계 이전 상태**가 들어간다.
- **N2 정확한 24 목록 원본을 찾지 못했다.** 1절 재구성은 추정이다. 입력 지도 `3efb86b3…`와 비교하는 것은 Master 몫이다.

## 4. 겹침

- **O1 `design-editor.tsx` — 안전.** 운영 v1.17과 HEAD의 차이는 `51d4b2207`의 한 줄(`quickBar={false}`)과 정확히 같다. E7(`edcdfd7c1`, Claude-macb2bfront)은 이미 v1.17에 배포됐다. HEAD blob을 그대로 배포 입력으로 써도 된다.
- **O2 갤러리·템플릿 등록표·템플릿 시험 — 다른 담당 미배포분이 섞인다.** 운영(= D5+ 4차 `13049d0bd` 배포) 이후 HEAD에는 두 종류가 함께 있다.
  - 후보 3커밋: `7c8ee3a81`·`e4ba29947`·`90248e5b1`(갤러리 키보드·44px)
  - 후보가 아닌 **D5+ 5차 `5affff592`**(템플릿 145~150, 「Mac front work」 로컬 통합, `templates-extra-5.ts`·`templates-extra-5.test.mjs` 새 경로 포함, v1.17에 없음)

  HEAD blob을 쓰면 5차가 같이 들어가고, 후보 커밋만 쓰면 HEAD와 다른 조합이 된다. 어느 쪽으로 할지(5차를 같이 배포할지)는 Master와 맥미니 프런트 담당이 정한다.
- **O3 선행 집합 일부는 이미 운영에 있다.** RELEASE-SCOPE 문서(11-19)는 v1.16 기준으로 선행 9커밋이 필요하다고 했다. 그 뒤 v1.17에 `13049d0bd`(D5+ 4차)가 배포됐다. 그래서 다음 배포의 기준은 v1.16이 아니라 **v1.17/v1.18**이어야 하고, `13049d0bd`는 다시 적용하지 않는다. 다른 선행 커밋(`e13f8785b`·`59e7e7843`·`acb858a77` 등)이 손댄 프런트 경로(`globals.css`·`theme.ts`·`home-blocks.tsx`·`shop-frame.tsx`)는 운영에서 v1.16 상태 그대로라 **미배포**다.
- E12(IT12) 후보 11경로와 이 20경로는 겹치지 않는다. 같은 폴더(`admin/design/`)이지만 파일이 다르다.

## 5. 미확인

- v1.18 트리 `d35ad4b1`은 이 저장소 객체에 없다. v1.18은 「v1.17 + 0118 앱 3경로 + 버전 한 줄」로 기록돼 있어 위 20경로는 v1.17과 같다고 **추정**했다.
- 배포 트리에 시험 경로가 일부 없는 이유(제외 규칙)는 확인하지 않았다.
- 실제 운영 파일 재조회, 후보 조립, 시험, 실몰·실기기: 미실행.
- 요청 `6ef94bb2`·`c640c509`: Master 조회 기준 열린 상태(`msg_81760808bd63`). 이 세션에서는 Sub `ENOBUFS`로 직접 조회하지 못했다.

## 6. Master 판단 요청

1. N1 보존 두 커밋을 master에 반영할 순서.
2. O2 D5+ 5차를 다음 프런트 배포에 함께 넣을지. 넣지 않으면 갤러리·등록표·시험 세 경로는 후보 커밋만 골라 조립해야 한다.
3. 다음 배포 기준을 v1.18(`d35ad4b1`)로 바꿀지.

비용: 없습니다
