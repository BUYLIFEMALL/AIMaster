# B2B-FRONT-SUB-QUICKBAR-HEAD-RECONCILE — 태블릿 빠른 메뉴 최신 원본 대조와 모바일 메뉴 공존

- 담당: Claude-subb2bfront(CC-B2B-FRONT-SUB-01) · Sub `term_f88ac121-16c0-4d2e-9205-b2ddec196802`
- 배정: Master `msg_28e91e570ea5` · 수락 `msg_763c8293f1aa` · 검수 Master
- 기준: HEAD `9d330ae7d`의 **커밋된 blob만**(작업 트리 미커밋 무시). 이전 사전 점검 `9d330ae7d`(B2B-FRONT-SUB-QUICKBAR-FIXTURE-PREFLIGHT)
- 범위: 읽기와 이 결과 파일 1개만. 격리 사본은 만들지 않았다(4절 이유). 설치·서비스·실시험·빌드·공유 소스/색인·push·운영·비용 0.

## 1. 결론

- **태블릿 빠른 메뉴(`4fb95eaba`)는 HEAD에 전부 그대로 들어 있다.** `quick-bar.tsx`는 후보와 blob이 같고(`5e68eb9a…`), `shop-frame.tsx`의 변경(`4adbe7c47`)은 카테고리 줄을 `ShopMenuRow`로 옮긴 것뿐이다. 빠른 메뉴 관련 클래스·조건은 글자 그대로 넘어갔다.
- **빠른 메뉴 자체의 남은 결함: 0.**
- **공존 결함: 1건(모바일 하위 메뉴 쪽, D1).** HEAD에 있고, 같은 경로의 주인 불명 미커밋 변경이 정확히 이 결함을 고치고 있다. 겹치는 후보 diff는 만들지 않았다.
- 관찰 1건(O1): 짧은 화면에서 두 패널이 같이 열리는 경우. 후보 이전부터 있던 배치이며 결함 판정은 Master 몫.

## 2. 태블릿 동작 항목별 HEAD 구현 여부

| 항목(4fb95eaba 기준) | HEAD 위치 | 판정 |
|---|---|---|
| 경계 `86.25rem`(1380px), 1379px 이하 떠 있는 패널·손잡이·미니 바 숨김 | `quick-bar.tsx` `QUICKBAR_WIDE_QUERY`, 손잡이 `max-[86.25rem]:hidden`, 미니 바 `max-[86.25rem]:hidden`, 패널 `narrowOpen ? "" : " max-[86.25rem]:hidden"` | 있음 |
| 1379px 이하 머리글 40×40 단추(`QuickBarOpener`, `min-[86.25rem]:hidden`) | `quick-bar.tsx` `QuickBarOpener`, `shop-frame.tsx` `quickBar={quickBar && <QuickBarOpener />}` → `ShopMenuRow`의 nav 오른쪽 | 있음(위치는 같은 줄 nav 밖 오른쪽 끝으로 유지) |
| 카테고리·메뉴 없는 상점의 단추만 든 줄(1379px 이하만) | `shop-frame.tsx` else 분기 `min-[86.25rem]:hidden` | 있음(변경 없음) |
| 열면 패널 「닫기」로 포커스, 닫기·Esc 뒤 머리글 단추 복귀 | `quick-bar.tsx` `focusTo`, `closeFromPanel`, aside `onKeyDown` Escape | 있음 |
| 넓은 화면 펼친 패널·20×40 손잡이·접힘 미니 바 | 손잡이 `data-quickbar="toggle"`, `wideCollapsed` | 있음 |
| P3 폭 전환: 모드별 상태 분리, 사라진 컨트롤 포커스만 보이는 단추로 복구 | `narrowOpen`/`wideCollapsed` 분리, `onModeChange` + `visibleOpener()` | 있음 |
| 편집기 미리보기 `quickBar={false}`(단추·빈 줄 없음, 여백 원래대로) | `admin/design/design-editor.tsx:442`, `shop-frame.tsx` `max-md:pr-2` 조건 | 있음 |
| 회귀 시험 | HEAD `tests/quick-bar-narrow.test.mjs`의 서버 첫 화면·머리글·미리보기·흐름·PC·폭 전환 2건·button 시험 유지 | 있음(이번엔 실행 안 함) |

## 3. 모바일 메뉴(48rem)와 공존 판정

두 컴포넌트의 경계가 다르다: 빠른 메뉴 `86.25rem`, 모바일 하위 메뉴 `48rem`(`md:`). 그래서 768~1379px에서는 빠른 메뉴 단추와 PC식 마우스 올림 드롭다운이 함께 보인다.

| 점검 | 판정 | 근거 |
|---|---|---|
| 배치 겹침(머리글 줄) | 문제 없음 | 단추는 nav 밖 오른쪽, nav `min-w-0 flex-1 overflow-x-auto`(767 이하)·`md:overflow-visible`. 767 이하 `max-md:pr-2`도 후보와 같음 |
| 드롭다운과 단추 | 문제 없음 | PC 드롭다운 `absolute top-full z-50`은 nav 안 항목 기준, 단추와 다른 칸 |
| Esc 충돌 | 문제 없음 | `ShopMenuRow`는 하위 메뉴가 열렸고 대상이 하위 메뉴 단추·패널일 때만, 빠른 메뉴는 aside 안에서만 처리 |
| 창 이벤트 충돌 | 문제 없음 | 빠른 메뉴는 `mb_quickbar_toggle/state`만, 하위 메뉴는 React 상태만 사용 |
| 포커스 복구 충돌 | 문제 없음(HEAD) | 빠른 메뉴 복구는 자기 컨트롤과 86.25rem 변화에만 반응 |
| **D1 하위 메뉴 열린 채 768px 이상으로 전환** | **결함** | HEAD `mobile-shop-menu.tsx`에는 48rem 변화 처리가 없다. 패널은 `md:hidden`으로 숨지만 `openIndex`가 남아, 패널 안 링크에 있던 포커스가 BODY로 빠진다. 다시 767px 이하로 줄이면 하위 메뉴가 열린 채 나타난다 |
| O1 두 패널 동시 열림 | 관찰 | 767px 이하에서 하위 메뉴와 빠른 메뉴를 차례로 열면 둘 다 열린다(서로 닫지 않음). 빠른 메뉴 패널은 `fixed top-1/2 right-2.5`, `z-40`이고 문서 뒤쪽이라 머리글 위에 그려진다. 세로가 짧은 화면(예: 가로로 눕힌 휴대폰 667×375)에서는 패널 위쪽이 머리글·하위 메뉴 패널 오른쪽을 덮을 수 있다. 후보 이전부터 있던 배치 |

## 4. D1 처리와 diff를 만들지 않은 이유

> **정정(같은 날, 인수인계 확인 뒤):** 아래에서 「주인 불명 미커밋」이라 적은 두 파일은 주인이 있다. `mall-builder/docs/HANDOFF_20261128_B2B_FRONT_MACMINI.md`의 「공유 작업본에서 보존할 네 파일」에 적힌 모바일 머리글 후보 커밋 `59677aa21`(fix: close mobile submenu at desktop breakpoint)의 작업본이다. 작업 트리 blob `96d72ebc…`·`37801888…`는 `59677aa21`과 같다. 이 커밋은 HEAD 계보에 없다. 그러므로 D1은 **이미 고친 후보가 있으나 master에 반영되지 않은 상태**다. 커밋·반영 순서는 인계 문서대로 Master 확인 항목이다. 보존 네 파일은 `reset`·`checkout`·`restore`·`stash`·`clean`으로 정리하지 않는다.

- 공용 작업 트리의 주인 불명 미커밋 변경(`mobile-shop-menu.tsx` +51/−1, `tests/quick-bar-narrow.test.mjs` +57/−2)이 바로 D1을 고친다. `matchMedia("(min-width: 48rem)")` 변화 때 `openIndex`를 닫고, 포커스를 보이는 상위 링크 → 첫 nav 링크 → 몰 로고 → nav 순으로 옮긴다. 시험 2건도 추가했다.
- 같은 경로에 따로 diff를 만들면 그 작업과 정면으로 겹친다. 그래서 읽기만 했고 격리 사본도 만들지 않았다.
- 그 미커밋 시험은 두 건 다 `quickBar: false`로 마운트한다. **빠른 메뉴가 함께 있을 때의 공존 회귀는 비어 있다.** 아래 입력을 추가하면 된다.

### D1 최소 재현 입력 명세(HEAD 기준, 시험 하네스 `mountBoth` 사용 가정)

1. 상점 머리글: 운영사 메뉴 1개(`{label:"안내", link:"/s/s/faq", children:[{label:"배송", link:"/s/s/delivery"}]}`), 카테고리 1개 이상, `quickBar: true`(기본).
2. 폭 767px(48rem 미만, 86.25rem 미만)에서 「안내 하위 메뉴」 단추를 누른다 → 포커스가 패널 첫 링크로 간다.
3. 폭을 820px로 바꾼다(48rem 이상, 86.25rem 미만).
   - 기대: 하위 메뉴 `aria-expanded=false`, 포커스는 보이는 상위 링크 `/s/s/faq`.
   - 빠른 메뉴 단추는 계속 보이고 `aria-expanded=false`이다.
   - HEAD 실제: 패널만 숨고 포커스는 BODY.
4. 다시 767px로 줄인다. 기대는 하위 메뉴가 닫혀 있는 것이고, HEAD는 다시 열린 채 나타난다.
5. 공존 추가 확인:
   - 2단계 뒤 빠른 메뉴 단추로 빠른 메뉴를 열고 3단계를 반복한다. 기대: 빠른 메뉴 패널은 열린 채이고 포커스는 패널 「닫기」에 그대로 있다. 하위 메뉴 쪽 복구가 이 포커스를 빼앗지 않아야 한다.
   - 이어서 1440px로 넓힌다. 기대: 빠른 메뉴가 손잡이로 포커스를 옮기고 하위 메뉴는 닫혀 있다.

## 5. 수락 조건 대조

| 수락 조건(msg_763c8293f1aa) | 결과 |
|---|---|
| 1) 태블릿 동작 항목별 HEAD 구현 여부 표 | 2절, 전 항목 「있음」 |
| 2) 모바일 메뉴 공존 겹침·포커스·이벤트 충돌 판정 | 3절, 결함 D1 1건·관찰 O1 1건 |
| 3) 남은 결함 0이면 종결, 있으면 최소 재현 입력과 diff | 빠른 메뉴 결함 0. D1은 재현 입력만 4절에 적음. diff는 미커밋 작업과 겹쳐 만들지 않음 |

## 6. Master 판단 요청

1. D1을 고치고 있는 미커밋 두 파일의 주인을 확인하고, 그 작업에 4절 5번 공존 회귀(`quickBar: true`)를 넣게 할지 정해 주십시오. 주인을 못 찾으면, 이 세션에 점유를 주고 그 변경을 이어받게 할지도 정해 주십시오.
2. O1을 결함으로 볼지 정해 주십시오. 결함이면 「한쪽을 열면 다른 쪽을 닫기」 또는 「짧은 화면에서 빠른 메뉴 패널 위치 조정」 중 하나를 고르시면 됩니다.

비침범: 미커밋 두 경로, E12 11경로(IT12), E7·E8·5차(Mac), 백엔드, AGY 범위 0.

0번 규칙 고지: 확인 완료, 이번 범위에서 고친 곳 0개(읽기 전용).

비용: 없습니다
