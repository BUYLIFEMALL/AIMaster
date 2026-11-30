# 프런트 1·2번 검수 후보 — 모바일 머리글 + 태블릿 빠른 메뉴 (2026-11-30, CC-B2B-FRONT-IT12-01)

- 채택: Master msg_9b2ac524e582 「운영 고정 96513c49에 4경로를 함께 검수 후보로 채택, 독립 검수로. 빌드·배포·버전 변경 없이 고정 패치와 기록만 유지」.
- 근거와 의존 대조: `.ai/results/B2B-FRONT-MOBILE-QUICKBAR-ISOLATION-20261130-CC-B2B-FRONT-IT12-01.md`
- 격리 사본(IT12): `D:/PDS/_tmp/B2B-IT12-FRONT-MOBILE-QUICKBAR/{base,candidate,review}`

| 트리 | 지문 | 파일 |
|---|---|---|
| 기준 = 운영 v1.19 | `96513c49741103e6b89fe26a0f0405c1bf2e5d38` | 750 |
| 후보 | `06d8da3ea8a2c0a200b99af651c63f80b11ca921` | 751 |
| 검수 사본(후보 + 시험 2개) | `070ff8b82edbcbfecbda807731524453e5183077` | 752 |

## 다시 만드는 법

1. 운영 기준 트리 96513c49를 준비한다. E12 핸드오프 `full/e12-base-v118-d35ad4b1.zip`에 E12 11경로와 M12를 더하면 된다(E12 README 참고).
2. `git -c core.autocrlf=false apply -p2 front-4paths.patch`(4 files: +277/−48). autocrlf를 켜면 CRLF로 바뀌어 지문이 달라진다.
3. 트리 지문은 `core.autocrlf=false`로 `add -A -f` 한 뒤 `write-tree`로 계산한다.

## 시험(설치 없음, `NODE_PATH`=공유 `mall-builder/node_modules`, Node v26.13.1)

| 대상 | `tests/quick-bar-narrow.test.mjs` + `tests/quick-bar.test.mjs` | 로그 |
|---|---|---|
| 후보 | 16/16 통과 | `test-run.log` |
| 기준 | 8/16 실패(수정을 잡음) | `test-run-base.log` |

## 독립 검수에서 볼 것(제안)

- 정적: 4경로 외 변경 0, 운영 lib 3개·`(shop)/layout.tsx`와 같은지, 서버·DB 0
- 시험: 위 2개를 다시 돌린다
- 배포 뒤(별도 승인): 운영 샘플몰 `https://aimaster-b2b.buylife.xyz`에서 비로그인으로 본다. 320·375·390·767px에서는 가로 넘침, 하위 메뉴 열기·닫기, 상품 링크 이동을 본다. 1379↔1380px에서는 빠른 메뉴 상태와 포커스를 본다. 편집기 미리보기에 빠른 메뉴 단추가 없는지도 본다

## 독립 검수 결과와 후보 등록 (2026-11-30 추가)

- Codex-it12test(CX-QA-IT12-01) 독립 검수 **통과**(msg_40693df33e4a / msg_38678971cdea). 결과는 `.ai/results/B2B-FRONT-V119-MOBILE-TABLET-RELEASE-SCOPE-CX-QA-IT12-01.md`(sha256 ce48895f…ee09b)다. 패치 지문, 기준 → 4경로 → 후보 06d8da3e, 검수 트리 070ff8b8이 일치한다. 집중 시험 16/16이고, headless Chromium 격리 컴포넌트에서 320·375·390·767px 4/4, 1379↔1380px 상태·포커스, 미리보기 6폭 빠른 메뉴 숨김을 확인했다. 실제 Next 앱·운영 상품·실기기는 보지 않았다.
- 기준 8/16 실패의 성격(검수자 보정): 기준에는 새 메뉴 모듈이 없어서 후보 전용 시험이 **로딩 단계에서** 실패한 것이다. 「동작 차이를 잡았다」기보다 「후보에만 있는 모듈을 시험한다」는 뜻으로 읽는다.
- Master가 이 4파일만 **차기 프런트 후보로 등록**했다(msg_d9ff8c42ad66). 복귀 기준은 운영 v1.19 고정 트리 96513c49이고, 위의 고정 입력은 보존한다.

## 승인될 경우에만 할 일 (지금은 기록만 — 버전 변경·빌드·배포·DB 0)

**버전 파일 한 경로: `src/lib/version.ts`**
- 고정 기준 트리 96513c49의 값은 `export const APP_VERSION = "v1.18";`다. 운영 배포 이름(v1.19)과 다르다. 다음 판 번호는 Master가 정한다.
- **주의:** 저장소 HEAD의 `version.ts`는 `"v1.17"`(05890d1cf)로 기준보다 낮다. HEAD 판을 가져오지 말고 **기준 트리의 줄만 바꾼다.**
- 파일 주석대로 DB `programs.version`도 함께 올린다. 이것은 운영 쓰기라 따로 승인이 필요하다.
- 화면에는 두 곳에 보인다: `src/app/page.tsx`(41행), `src/app/s/[store]/admin/admin-shell.tsx`(150행).

**운영 샘플몰 읽기 시나리오(배포 뒤, 비로그인, Codex-it12test, 저장·게시 0)**

| # | 주소 | 폭 | 확인 | 통과 기준 |
|---|---|---|---|---|
| S1 | `https://aimaster-b2b.buylife.xyz/` | 320·375·390·767 | 가로 넘침 | `scrollWidth` ≤ `clientWidth`, 가로 막대 없음 |
| S2 | 같은 곳, 머리글 메뉴 | 375·767 | 하위 메뉴 열기·닫기, 같은 탭 이동 뒤 닫힘, 키보드 Esc·Tab | 열고 닫히고 포커스가 단추로 돌아옴. 하위 메뉴가 없는 몰이면 「해당 없음」으로 적는다 |
| S3 | 첫 화면 → 상품 카드 하나 | 375·767 | 상품 링크 이동 | 빠른 메뉴가 카드·배지를 가리지 않고 상세로 이동 |
| S4 | 첫 화면 | 1379↔1380 | 빠른 메뉴 열린 상태·포커스 유지, 767 이하는 머리글 단추 | 폭을 바꿔도 상태 유지, 포커스 잃지 않음 |
| S5 | 표시 버전 | — | 첫 화면 바닥·관리 화면 버전 글자 | 승인된 새 번호 |
| S6 | (선택) 편집기 미리보기 | 375·1280 | 빠른 메뉴 단추 없음 | 로그인이 필요하다. 별도 승인이 있을 때만 |

- 기록: 폭마다 스크린샷, 주소, 보인 글자 원문. 계정 값은 적지 않는다.
- 되돌림: 문제가 생기면 Vercel에서 직전 운영 배포(v1.19, `dpl_2FcYM6gC4qzMr4QnQPsRojh5JuGP`)로 되돌린다. DB 변경이 없으므로 앱만 되돌리면 된다.

## 계획표 정정 문구(대기)

`mall-builder/docs/PLAN_20261114_B2B_MASTER.md`의 「현재 진행과 남은 작업」 절은 다른 세션이 2026-11-27에 쓰고 **아직 커밋하지 않은** 내용이다(+35/−1). 그래서 IT12-b2bfront는 그 파일을 고치지 않았다. 그 절이 커밋되면 아래 문구로 1·2·5번 칸을 바꾼다.

- 1 모바일 머리글: 「운영 v1.19 미반영 확인(2026-11-30, `mobile-shop-menu.tsx` 운영에 없음). 2번과 함께 4파일 후보 06d8da3e(기준 96513c49), Codex-it12test 독립 검수 통과(msg_40693df33e4a). 차기 프런트 후보로 등록됐고, 배포 뒤 샘플몰 S1~S3으로 확인한다. [인계](../../.ai/handoffs/B2B-FRONT-MOBILE-QUICKBAR-20261130/README.md)」
- 2 태블릿 빠른 메뉴: 「1번과 같은 4파일 후보(1번이 `QuickBarOpener`를 불러와 함께 내야 함). 독립 검수 통과. 배포 뒤 샘플몰 S4로 확인한다.」
- 5 프런트 묶음 반영: 「1·2번 4파일만 차기 프런트 후보로 등록(Master msg_d9ff8c42ad66). 홈 탭·대비·S70·교환·E11은 분리. 근거는 [미반영 목록](../../.ai/results/B2B-FRONT-UNDEPLOYED-INVENTORY-20261130-CC-B2B-FRONT-IT12-01.md)」

## 버전 표시 세 가지 — 따로 기록(Master msg_d337c8af069d, 승인 전 변경 금지)

| 구분 | 값 | 근거 |
|---|---|---|
| 운영 앱 화면 표시(고정 트리 96513c49의 `src/lib/version.ts`) | `v1.18` | 기준 트리 파일 원문 |
| 운영 배포 이름 | v1.19 | 배포 `dpl_2FcYM6gC4qzMr4QnQPsRojh5JuGP`(mall-builder-aj6vea5ta) 승격 기록 |
| 공유 저장소 HEAD 표시 | `v1.01
v1.17` | HEAD의 `version.ts`(마지막 05890d1cf) |

- 세 값이 서로 다르다. 다음 판 번호와 `programs.version`은 승인 때 Master가 정한다. 그 전에는 어느 것도 바꾸지 않는다.
- 계획표 `PLAN_20261114_B2B_MASTER.md`의 미커밋 변경(+35/−1)은 작성자가 확정되지 않았다. 그래서 파일을 보존하고, 1·2·5번은 위 「계획표 정정 문구(대기)」로 추적한다(Master 결정).
