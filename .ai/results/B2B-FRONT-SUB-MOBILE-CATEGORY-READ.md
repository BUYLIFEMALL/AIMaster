# B2B-FRONT-SUB-MOBILE-CATEGORY-READ — 휴대폰 폭 하위 카테고리 경로 소스 확인

- 담당: Claude-subb2bfront(CC-B2B-FRONT-SUB-01) · 배정 Master `msg_881c6cab8823` · 검수 CX-MASTER-01
- 대상: 인계 `mall-builder/docs/HANDOFF_20261119_MALL_DESIGN_FRONT_SUBPC.md` 4-4 「휴대폰 폭에서 하위 카테고리 드롭다운이 숨겨져 하위 카테고리 경로 없음 — 상위 카테고리 화면 안 경로는 미확인」
- 범위: 소스 읽기만. 소스·실브라우저·배포 변경 0. 현 후보 점유(`59677aa21` 보존 두 경로 등)는 건드리지 않았다.

## 1. 근거 SHA (HEAD `2f29c2905`)

| 경로(`mall-builder/`) | blob | 본 내용 |
|---|---|---|
| `src/app/s/[store]/(shop)/c/[category]/page.tsx` | `f7350179…` | 카테고리 화면. 빵 부스러기, 직속 하위 카테고리 링크 목록 |
| `src/app/s/[store]/(shop)/layout.tsx` | `92acc09d…` | 58행 `buildCategoryTree(categoryRows, false)`, 107행 머리글에 **최상위만** 전달 |
| `src/lib/categories.ts` | `c889bc12…` | 유저 화면 트리는 숨긴 카테고리와 그 아래를 전부 뺌 |
| `src/app/s/[store]/(shop)/shop-frame.tsx` | `6350ebf7…` | 머리글 카테고리 줄: 767px 이하 `overflow-x-auto` 가로 스크롤 |

## 2. 결론: 상위 카테고리 화면 안에 하위 링크가 있다

- **경로:** 머리글 카테고리 줄의 최상위 카테고리(`/s/<몰>/c/<id>`) → 카테고리 화면 → 제목 아래 직속 하위 카테고리 링크 목록 → 하위 화면에서 같은 방식으로 다음 단계. 빵 부스러기(`홈 › 상위 › 현재`)로 위로 돌아갈 수 있다.
- **소스 위치:** `c/[category]/page.tsx`의 `node.children.length > 0`일 때 `<ul className="mt-4 flex flex-wrap gap-2">`, 각 항목은 `<Link href={`${base}/c/${child.id}`}>` 둥근 칩(`px-3.5 py-2 text-xs`).
- **노출 폭:** 목록에도 링크에도 `hidden`·`md:`·`max-md:` 같은 반응형 숨김이 없다. **모든 폭에서 보이고**, `flex-wrap`이라 휴대폰에서는 여러 줄로 감싼다.
- **4-4 원래 지적의 정체:** 머리글의 `max-md:hidden` 드롭다운은 **운영사 커스텀 메뉴의 하위 링크**였다. 카테고리 하위가 아니었다. 머리글은 처음부터 최상위 카테고리만 받는다. 운영사 메뉴의 휴대폰 경로는 모바일 하위 메뉴 후보(`4adbe7c47` → `8fc618360` → 보존 `59677aa21`)가 따로 다룬다.
- **상품 범위:** 상위 카테고리 화면은 자기와 모든 하위의 상품을 함께 보인다(`flattenTree([node])`의 id 전부). 하위로 들어가지 않아도 상품은 보인다.
- **숨김:** 숨긴 카테고리와 그 아래는 링크 목록에서 빠지고, 주소로 직접 들어와도 `notFound()`다.

판정: 「휴대폰 폭에서 하위 카테고리로 갈 길이 없음」은 **해당 없음**. 4-4의 이 항목은 닫아도 된다는 것이 소스 기준 판단이다.

## 3. 미확인

- 실제 화면: 칩 터치 크기는 대략 높이 32px(`py-2` + `text-xs`)로 추정한다. WCAG 2.5.8 최소 24px은 넘지만 44px 권장보다 작다. 칩 간격은 `gap-2`(8px). 실측하지 않았다.
- 테마 CSS가 이 목록을 숨기거나 바꾸는지 확인하지 않았다(`mall-html`·테마 덮어쓰기).
- 깊이 제한: 소스에서 최대 단계 상수를 찾지 못했다. 관리 화면 제한은 확인하지 않았다.
- 하위 카테고리가 많을 때의 줄 수와 첫 상품까지의 스크롤 거리.
- 홈 `category_icons` 블록 같은 다른 진입 경로는 이번 범위 밖이다.
- 실제 몰·실기기: NOT_RUN.

## 4. 개발 문서 관리 운영 지침 적용 (Master `msg_881c6cab8823`)

- `docs/guidelines/DEVELOPMENT.md` 「개발 문서 관리 운영」(2026-11-29)을 읽었다. 작업 시작은 `list --role`, 주인님 요청은 `asks`로 확인하고, 보고 때 역할 문서·작업 중 표·인수인계를 갱신한다. 읽기에 실패하면 미확인으로 기록한다.
- `node scripts/dev-requests.mjs list --role mall-design-builder`와 `asks`: Sub PC에서 `fetch failed`(`ENOBUFS`, 104.18.38.10:443)로 **두 번 모두 읽기 실패**했다. 지침대로 **미확인**으로 기록한다. 인계에 적힌 기존 요청 `6ef94bb2`(휴대폰 실기기 터치)와 `c640c509`(운영 상점 화면 확인)의 현재 상태는 대조하지 못했다. 두 건 모두 이전 세션 이름 `claude-win-20261114-mall-design` 명의다.
- 역할 기록: `docs/roles/mall-design-builder.md`에 다른 세션의 미커밋 변경(+4줄)이 있어 직접 고치지 않았다. Master께 아래 한 줄 반영을 요청한다.
  > Sub 프런트·웹페이지 `Claude-subb2bfront`(`CC-B2B-FRONT-SUB-01`): 2026-11-29 빠른 메뉴 사전 점검 `9d330ae7d`, HEAD 대조 `df7181b33`·정정 `371400e1f`, 공존 기준 `00de306f2`, C1 시험 초안 `8c838fc49`(격리 `PDS/_tmp/B2B-FRONT-SUB-QUICKBAR-C1-FIXTURE`), 768px 겹침 읽기 `1b918ad8e`, 하위 카테고리 경로 읽기(이 파일). 4-4 두 항목 중 하위 카테고리는 해당 없음, 768px은 경계 주변 R1~R4만 남음. 요청 목록 읽기는 Sub `ENOBUFS`로 미확인.

비용: 없습니다
