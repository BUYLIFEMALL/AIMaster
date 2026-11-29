# B2B-FRONT-SUB-RELEASE-BASELINE-READ — v1.18 기준 출처와 24커밋 입력 지도 위치, exact 20경로 차이표

- 담당: Claude-subb2bfront(CC-B2B-FRONT-SUB-01) · 배정 Master `msg_80ebadb5a677` · 검수 CX-MASTER-01
- 기준: HEAD `1e95923a9`(앞 결과 `f8027aef9`와 같은 기준). 앞 결과 `.ai/results/B2B-FRONT-SUB-RELEASE-24-RECONCILE.md`의 v1.17 추정 대조는 그대로 둔다.
- 범위: 읽기만. 후보 조립·제품·공유 인덱스·실계정·빌드·배포 0. Master 확인 반영: `home-blocks` 작업본은 Git 줄바꿈 정규화 뒤 `d1bf1e88`, 네 경로는 Mac 담당 유지, D5+ 5차 `5affff592`는 별도 후보, 4차는 중복 제외.

## 1. 증거 두 가지

| 증거 | 상태 | 위치·지문 |
|---|---|---|
| v1.18 `d35ad4b1` 출처 | **확보** | `//Gt1_mega/d/PDS/_tmp/B2B-IT12-0118-RELEASE-V118/release-manifest.json`(sha256 `f1033a64016bab31c44708a0083179248098b8e2514e74cb3dc4f0df74c6c1aa`) |
| 24커밋 입력 지도 `3efb86b3…` | **누락** | 저장소(`.ai`·`docs`·`mall-builder/docs`)와 `PDS/_tmp`(깊이 4, input·map·replay·front 이름)에서 찾지 못함. 근거는 `.ai/master-status.json` `B2B-FRONT-LOCAL-CANDIDATE-INPUT-RECONCILIATION`의 지문 기록뿐 |

### v1.18 출처 세부

- `releaseTree` `d35ad4b1696902d22902cd4d8f59b6a2afc42fa1`, `source` `4e7a695992fb359188104e012c8e0504d82f3662:mall-builder`(저장소에서 tree 객체), `productTree` `a4a40acf…`, 파일 741개의 경로별 blob 전체.
- `source` 대비 바뀐 경로(`paths`)는 4개다. `src/lib/benefit-actions.ts`·`grade-actions.ts`·`admin/grades/page.tsx`(0118 백엔드)와 `src/lib/version.ts`. **20경로와 겹치지 않는다.**
- 같은 폴더의 `hosted-build-v118.intent`는 `msg_568cf6de565d d35ad4b1… 2026-11-28T23:51`이다. `vercel-deploy.json`은 `dpl_54qyBQfPaG5ZQAs8ShBhPPhXJ6kw`, target production. `PENDING_DEPLOYS.md` 120행의 v1.18 기록과 같다.
- 사본 폴더 `mall-builder/`의 20경로 파일을 LF로 맞춰 해시하면 매니페스트 blob과 모두 일치한다.
- 결론: 20경로에서 **v1.18 = v1.17(`4e7a6959`)** 은 이제 추정이 아니라 확인이다.

## 2. exact 20경로 차이표 (`mall-builder/` 기준)

「목표」는 24커밋 중 그 경로의 마지막 후보 커밋 blob이다(D5+ 5차 제외).

| 구분 | 경로 | v1.18 | 목표(후보 끝) | HEAD | 다음 배포에서 |
|---|---|---|---|---|---|
| A. 반영 필요, HEAD=목표 (10) | `src/app/globals.css` | `61fd208a` | `81b251e8`(`77c50f27c`) | 같음 | v1.18→목표 |
| | `src/lib/theme.ts` | `2330b195` | `34478fd6`(`77c50f27c`) | 같음 | v1.18→목표 |
| | `(shop)/product-card.tsx` | `f2803aee` | `dc26ad88`(`86e5ad1bf`) | 같음 | v1.18→목표 |
| | `(shop)/p/[id]/product-detail.tsx` | `49dabf3e` | `26b840f4`(`86e5ad1bf`) | 같음 | v1.18→목표 |
| | `(shop)/quick-bar.tsx` | `6fae55e5` | `5e68eb9a`(`4fb95eaba`) | 같음 | v1.18→목표 |
| | `(shop)/shop-frame.tsx` | `1187926f` | `6350ebf7`(`4adbe7c47`·`8fc618360` 계열) | 같음 | v1.18→목표 |
| | `tests/block-frame-full.test.mjs` | 없음 | `6d2ce8d1`(`e13f8785b`) | 같음 | 새 시험 |
| | `tests/dark-header.test.mjs` | 없음 | `c6bf4abe`(`86e5ad1bf`) | 같음 | 새 시험 |
| | `tests/gallery-keyboard.test.mjs` | 없음 | `8055e6d2`(`90248e5b1`) | 같음 | 새 시험 |
| | `tests/theme.test.mjs` | `37edda89` | `93647362`(`77c50f27c`) | 같음 | v1.18→목표 |
| B. 반영 필요, 목표가 HEAD 밖(보존 작업본) (4) | `(shop)/mobile-shop-menu.tsx` | 없음 | `96d72ebc`(`59677aa21`) | `9ea63b3c` | 새 파일, 작업본 = 목표 |
| | `home-blocks.tsx` | `8e46fd62` | `d1bf1e88`(`b9d20a1cc`) | `8f299150` | 작업본 = 목표 |
| | `tests/home-tabs.test.mjs` | 없음 | `fc43417c`(`b9d20a1cc`) | `f5e343d0` | 작업본 = 목표 |
| | `tests/quick-bar-narrow.test.mjs` | 없음 | `37801888`(`59677aa21`) | `de38376f` | 작업본 = 목표 |
| C. 반영 필요, HEAD에 후보 밖 변경 (2) | `admin/design/design-editor.tsx` | `1e702547` | v1.18 + `51d4b2207` 한 줄 | `613fd0ec` = v1.18 + 그 한 줄 | **HEAD blob을 그대로 써도 됨**(E7 `edcdfd7c1`은 v1.17 배포됨) |
| | `admin/design/templates/template-gallery.tsx` | `c716aec7` | `3d3f1ff9`(`7c8ee3a81`→`e4ba29947`→`90248e5b1`) | `ec04fb70` = 목표 + 5차 | **목표 blob `3d3f1ff9` 사용**(5차 제외 시) |
| D. 변경 불필요, 목표=v1.18 (4) | `src/lib/builder/templates.ts` | `e7caa251` | `e7caa251`(`13049d0bd`, 배포됨) | `06bef248` = + 5차 | 반영 없음 |
| | `src/lib/builder/templates-extra-4.ts` | `a7c68e88` | 같음 | 같음 | 반영 없음 |
| | `tests/templates-extra-3.test.mjs` | `2b75d545` | 같음 | 같음 | 반영 없음 |
| | `tests/templates-extra-4.test.mjs` | `e5b2f2d2` | 같음 | `258d25ce` = + 5차 | 반영 없음 |

합계: A 10 + B 4 + C 2 + D 4 = 20. 제품만 보면 반영 대상은 10경로(A 6, B 2, C 2)이고 변경 불필요는 2경로다.

### 앞 결과 정정

`B2B-FRONT-SUB-RELEASE-24-RECONCILE.md` 4절 O2는 `templates.ts`·`templates-extra-4.test.mjs`를 겹침으로 적었다. 정확히는 **후보 끝이 이미 v1.18과 같아 반영할 후보 변경이 없고**, HEAD와의 차이는 5차뿐이다. 실제 겹침은 `template-gallery.tsx` 한 경로다.

## 3. 입력 지도 누락 — 확인 담당과 해소 조건

- 만든 쪽: CC-B2B-FRONT-01(기록상 GT1 Codex-b2bfront `term_383c3540-…`, 보고 `msg_90302bc76c34`). 기록상 원자료는 GT1_Mega 임시 폴더에 있고, Sub에서 접근할 수 있는 공용 경로(`\\GT1_MEGA\d\PDS\_tmp`)에는 없다.
- 확인 담당: Master(CX-MASTER-01)가 GT1 로컬 임시 폴더에서 sha256 `3efb86b3ea98ba3ec90e6a34432c5748837ed718cdc073b4c1861a3f40ffb745` 파일을 찾는다. 없으면 CC-B2B-FRONT-01 담당(현 Mac 인계 Claude-macb2bfront)에게 요청한다.
- 해소 조건: 그 파일을 `\\GT1_MEGA\d\PDS\_tmp\<작업명>\`에 복사하거나 경로를 알려 주면, 그 24커밋·20경로를 1절의 재구성 목록과 대조해 「추정」을 확정한다. 그 전까지 2절 표의 커밋 목록은 재구성 기준(앞 결과 1절)이다.
- 영향: 2절의 v1.18 쪽 값은 매니페스트로 확정이다. 목표 쪽은 커밋 blob이라 확정이다. 남는 불확실성은 「24커밋이 정확히 이 목록인가」 하나다.

## 4. 미확인

- 실제 운영 배포 파일 재조회(Vercel 산출물 내부), 후보 조립, 시험, 실몰·실기기: 미실행.
- `baseline.tar`(25MB)는 열지 않았다. 매니페스트와 사본 폴더로 충분했다.

비용: 없습니다
