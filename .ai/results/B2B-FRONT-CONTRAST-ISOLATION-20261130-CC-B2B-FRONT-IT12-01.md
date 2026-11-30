# 대비·어두운 모드 묶음 격리 대조 (2026-11-30, CC-B2B-FRONT-IT12-01)

- 범위: Master msg_eddc5e2c2728 「theme.ts와 globals.css만 격리 대조, 취소선 색 1건은 영향과 시험 조건을 별도 표시」.
- 기준: 운영 v1.19 고정 트리 96513c49(750파일). 원본은 저장소 HEAD의 두 파일 blob(`theme.ts` 34478fd61249, `globals.css` 81b251e8d1ce).
- 범위 밖 소스·공유 제품·빌드·버전·운영·DB 변경은 0건이다. 인계 묶음: `.ai/handoffs/B2B-FRONT-CONTRAST-20261130/`.

## 1. 후보(2파일)

| 항목 | 값 |
|---|---|
| 후보 트리 | 1bb12beca5b3ea37874c25628fce0992cb4519a9 (750파일, 새 파일 없음) |
| 패치 | `front-contrast-2paths.patch` sha256 17ae5d97b2ec5a0aab826de7f6a4e58cc2290fcdf0bbaef80da38e9638bf19a4 |
| `src/lib/theme.ts` | +93/−0. 새 export `whiteContrast`, `navHoverColor`, `buttonColor`, `buttonHoverColor`와 내부 계산 함수. `themeStyle`이 **흰 글자 대비 4.5 미달 색일 때만** `--mall-primary-btn`·`--mall-primary-btn-hover`·`--mall-nav-hover` 변수를 더 낸다. 나머지 색은 변수가 없어 화면이 그대로다 |
| `src/app/globals.css` | +20/−1. 어둡게 테마의 `bg-white/95`, 파란 단추 바탕, utilities 층의 단추·탭 올림 색 규칙. 모두 위 변수가 있는 상점 상자 안에서만 걸린다 |
| 기존 export | 운영에서 `@/lib/theme`를 쓰는 4곳(`(shop)/layout.tsx`, `admin/design/design-editor.tsx`, `admin/design/page.tsx`, `lib/builder/design-actions.ts`)은 운영과 HEAD가 같다. 지워지거나 바뀐 export는 없다(삭제 줄 0) |
| 함께 내야 하는 파일 | 없음. 새 import 없음 |

## 2. 시험(HEAD 시험 3파일, 설치 없이)

| 판 | 결과 | 비고 |
|---|---|---|
| 기준 96513c49 | 17/27 | 새 함수 없음(`buttonColor is not a function` 등), CSS 규칙 없음 |
| **2파일 후보** | **26/27** | 실패 1개 = 아래 취소선 시험 |
| 4파일 참고판(+취소선) | 27/27 | |
| 4파일 참고판 + 모바일·태블릿 4파일 | 43/43 | 두 후보의 경로 겹침 0. 함께 얹어도 서로 깨지지 않음 |

- 처음 실행 때 `react`·`sanitize-html`을 찾지 못해 6개가 실패했다. 격리 사본에 `node_modules`가 없어서 생긴 환경 문제다. `nm-fallback.mjs`(공유 node_modules로 다시 찾는 훅)를 붙인 뒤의 결과가 위 표다.

## 3. 취소선 색 1건(따로 표시)

| 항목 | 내용 |
|---|---|
| 커밋 | 86e5ad1bf (11-19) |
| 파일 | `src/app/s/[store]/(shop)/product-card.tsx`, `src/app/s/[store]/(shop)/p/[id]/product-detail.tsx`. 각 1줄 |
| 바뀌는 것 | 줄 그은 원래 가격 글자색 `text-slate-400` → `text-slate-600` |
| 영향 | 흰 바탕 대비 2.56 → 7.58(4.5 기준 미달 → 통과). 어둡게 테마에서는 slate 단계가 뒤집혀 밝은 글자가 된다. 상품 카드와 상세 화면의 원래 가격 한 줄만 바뀐다. 로직·데이터 변화 0 |
| 시험 조건 | `dark-header.test.mjs`의 「줄 그은 원래 가격(상품 카드·상세)은 text-slate-600 — 밝게·어둡게 모두 4.5 이상」 1개. 소스 글자를 읽어 클래스를 보고 대비를 계산한다. 2파일 후보만 내면 이 시험 하나가 실패한다. 이는 대비 묶음의 결함이 아니라 시험 파일이 두 커밋을 함께 가정한 결과다 |
| 선택지 | (가) 2파일만 내고 이 시험 1개는 「후속 묶음 몫」으로 기록, (나) 2줄을 함께 내서 4파일 27/27. 결정은 Master |

## 4. 남는 것

- 실제 Next 앱 화면(12색 × 밝게·어둡게)은 보지 않았다. 독립 검수가 필요하면 Codex-it12test에 2파일 패치 지문과 기준 트리를 넘긴다.
- 버전 표시는 바꾸지 않았다(앱 v1.18 / 배포 v1.19 / HEAD v1.17 구분은 모바일 인계 README 참조).
