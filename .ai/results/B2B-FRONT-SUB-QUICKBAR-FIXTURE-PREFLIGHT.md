# B2B-FRONT-SUB-QUICKBAR-FIXTURE-PREFLIGHT — 태블릿 빠른 메뉴 실화면 검수 사전 점검

- 담당: Claude-subb2bfront(CC-B2B-FRONT-SUB-01) · Sub `term_f88ac121-16c0-4d2e-9205-b2ddec196802`
- 배정: Master `msg_086021beb234` · 수락 `msg_b6a8c28cfe8f` · 검수 Master
- 작업공간: `//Gt1_mega/d/AIMaster` · 브랜치 `master` · HEAD `35ccd74e9` (2026-11-29)
- 범위: 읽기와 이 결과 파일 1개만. 시험·서비스 시작·Lab/로그인·설치/빌드·공유 파일/색인·운영·push·비용 0.

## 1. 읽은 근거

- `AI_TEAM_RULES.md`, `.ai/TEAM.md`, `docs/roles/mall-design-builder.md`(14·20·25·26·32행)
- `.ai/results/FRONT-20261119-QUICKBAR-TABLET-CX-B2B-FRONT-01.md`(고정 후보 표, 12개 폭 표, P3 30/30)
- `.ai/results/FRONT-20261119-QUICKBAR.md`, `.ai/results/FRONT-20261119-QUICKBAR-CX-QA-01.md`(Mac 독립 28/28 → 4fb95eaba 재검수 30/30)
- `.ai/results/FRONT-20261123-MOBILE-NAV-BOUNDARY-CC-B2B-FRONT-01.md`(합성 화면 방식 참고)
- `.ai/FILE_OWNERSHIP.md` 17·19행, 커밋 `4fb95eaba`·`d9471e8c0`·`4adbe7c47`·`8fc618360`

## 2. 고정 후보 세 경로 대조 (blob, `mall-builder/` 기준)

| 경로 | 후보 blob(4fb95eaba) | HEAD blob | 작업 트리 | 후보 뒤 커밋 | 판정 |
|---|---|---|---|---|---|
| `src/app/s/[store]/(shop)/quick-bar.tsx` | `5e68eb9a…` | `5e68eb9a…` | 같음 | 없음 | **일치** |
| `src/app/s/[store]/(shop)/shop-frame.tsx` | `6e1675a3…` | `6350ebf7…` | HEAD와 같음 | `4adbe7c47`(모바일 커스텀 하위 메뉴) | **어긋남** — HEAD는 후보 + 모바일 메뉴 행 |
| `tests/quick-bar-narrow.test.mjs` | `af267a79…` | `de38376f…` | `37801888…`(미커밋 +57/−2) | `4adbe7c47`, `8fc618360` | **어긋남** — 커밋 2건 + 주인 없는 미커밋 |

- 같은 폴더 `mobile-shop-menu.tsx`에도 미커밋 +51/−1이 있다. 시험 파일의 미커밋 추가 시험(「데스크톱 전환에 닫히고 보이는 상위 링크로 이동」)과 짝으로 보인다.
- 점유: 위 경로의 등록(FRONT-MOBILE-CUSTOM-NAV 및 후속, CC-B2B-FRONT-01)은 모두 **해제** 상태다. 미커밋 변경의 주인이 점유표에 없다. 건드리지 않았다.
- 운영 v1.18 트리 `d35ad4b1…`는 이 저장소 객체에 없다(IT12 격리 사본에만 있음). 후보가 운영에 들어갔는지는 **미확인**이다. 역할 문서 36행 기준으로 QUICKBAR는 「다음 배포 묶음」 미배포다.

## 3. fixture와 기존 실행 경로

| 항목 | 있는가 | 위치·근거 | 비고 |
|---|---|---|---|
| 저장소 안 단위 시험 | 있음 | `mall-builder/tests/quick-bar-narrow.test.mjs`·`quick-bar.test.mjs`·`dark-header.test.mjs`·`my-sections.test.mjs`(happy-dom) | 후보 당시 30/30. HEAD 시험 파일은 후보와 다르다 |
| 로컬·합성 화면 fixture(React 렌더 HTML + Tailwind) | **저장소에 없음** | 결과 문서는 「격리 Chrome에서 로컬 HTML 렌더」라고만 적었고 파일을 커밋하지 않았다. `//Gt1_mega/d/PDS/_tmp`에도 퀵바 사본 없음 | 재현하려면 새로 만들어야 한다 |
| 편집기 미리보기 분기 | 코드 있음 | `admin/design/design-editor.tsx:442` `quickBar={false}`, `shop-frame.tsx:123` | 실제 편집기 화면은 Lab 로그인 필요(QA037 대기) |
| 승인된 후보 서버·URL 실행 경로 | **없음** | 역할 문서 25행: 「격리 서버 실행이 도구 정책으로 차단되어 후보 URL 확인은 대기」 | Master가 경로를 확보해야 함 |
| 공개 기준 | 있음(읽기 전용) | 공개 샘플몰 v1.16 `dpl_64nEf2KbmKTWspA6fx8RtVLSo5kj` | 후보가 아니라 비교 기준 |

## 4. 실제 화면 검수의 최소 실행 조건

1. **후보 기준 확정** — 둘 중 하나를 Master가 정한다.
   - 가. 원래 후보 고정: `4fb95eaba`의 세 blob 그대로(모바일 커스텀 메뉴 제외).
   - 나. 현재 HEAD로 갱신: `quick-bar.tsx` 같음 + `shop-frame.tsx` `6350ebf7…` + 시험 `de38376f…`. 모바일 커스텀 메뉴 후보(`59677aa21` 계열)와 묶여 검수 범위가 넓어진다.
2. **미커밋 변경 정리** — `mobile-shop-menu.tsx`·`quick-bar-narrow.test.mjs` 미커밋의 주인 확인과 처리(커밋 또는 보류). 정리 전에는 공용 작업본에서 시험을 돌리면 후보와 다른 결과가 나온다. 격리 사본은 HEAD 커밋 blob에서 만들어야 한다.
3. **실행 경로** — 다음 중 승인된 하나.
   - 격리 후보 빌드·서버(GT1 실행, `//Gt1_mega/d/PDS/_tmp/<작업명>`) 또는 후보 미리보기 배포 URL.
   - 최소안: 서버 없이 합성 화면 fixture(실제 `ShopHeader`·`QuickBar` 렌더 + 제품 Tailwind 컴파일 CSS)를 격리 사본에서 다시 만들어 ego-lite로 측정. 단 이 방식은 기존 12개 폭 근거와 같은 수준이고 「실제 후보 URL」 조건은 충족하지 못한다.
4. **검수 담당·장비** — CX-QA-01(맥미니) 또는 Master 지정. 브라우저 ego-lite.
5. **편집기 확인** — Lab 로그인과 제어권(QA037)이 풀려야 미리보기 버튼·빈 줄 미표시를 실화면으로 볼 수 있다.

## 5. 검수 항목(기존 권장 범위 그대로)

768·820·1024·1280·1366px 첫 상품 클릭 가로챔 0, 1379/1380px 경계, 1440↔820px 포커스 전환, 390px Esc·포커스 복귀, 편집기 미리보기 버튼·빈 줄 미표시. 기준 숫자는 TABLET 결과 문서의 12개 폭 표.

## 6. 정확 파일 범위와 재개 조건

| 구분 | 경로 | 이번 작업 |
|---|---|---|
| 제품 | `mall-builder/src/app/s/[store]/(shop)/quick-bar.tsx`, `shop-frame.tsx` | 읽기만 |
| 시험 | `mall-builder/tests/quick-bar-narrow.test.mjs` | 읽기만(남의 미커밋 있음) |
| 관련 | `mobile-shop-menu.tsx`, `admin/design/design-editor.tsx` | 읽기만 |
| 쓴 파일 | `.ai/results/B2B-FRONT-SUB-QUICKBAR-FIXTURE-PREFLIGHT.md`(이 파일) | 새로 씀 |
| 비침범 | E7·E8·5차(Mac), E12 후보 11경로(IT12, 트리 `1feb64ee`), 백엔드, AGY 범위 | 0 |

재개 조건: (1) Master의 후보 기준 결정(가/나), (2) 미커밋 두 파일 정리, (3) 실행 경로 승인(후보 URL 또는 합성 fixture 격리 사본), (4) 검수 담당 지정. 넷이 갖춰지면 fixture 재작성은 이 세션이, 실화면 검수는 지정 담당이 할 수 있다.

## 7. 함께 받은 인계

IT12-b2bfront에게서 E12 현황 인계(`msg_b982dbea60c1`, `.ai/handoffs/HANDOFF_20261129_IT12_B2BFRONT_TO_SUBB2BFRONT.md`, 커밋 `e72bcdea4`, 원격 미반영)를 받아 읽었다. 배정이 아니므로 E12 작업은 시작하지 않았다. 후보 11경로 비침범.

0번 규칙 고지: 확인 완료, 이번 범위에서 보완한 곳 0개(읽기 전용).

비용: 없습니다
