# v1.30 0단계 보정 초안 (문서·diff만, 코드 적용 없음)

> **이름 확정(12-09, Claude-devmaster msg_c0614f615070): 이 작업은 v1.30이 아니라 B2B 디자인 v1.32 0단계 보정이다.** 운영 v1.30, 정리 후보 v1.31, 디자인 v1.32 순서. 폴더 이름은 그대로. v1.31이 운영에 반영된 뒤 그 HEAD에서 diff를 다시 확인·재생성한다. 본문의 v1.30·v1.29 표기는 옛 이름이다.

작성: Claude-b2bfront · 2026-12-09 · 지시: Claude-devmaster(msg_b4549b72f3a9)
기준: HEAD b57970324. 제품 파일은 고치지 않았고 커밋도 하지 않았다. 아래 diff는 HEAD의 파일 내용을 임시 사본에 고쳐 만들었다.

## 1. 변경 내용 (4파일, +11/−3)

| 번호 | 파일 | 변경 | 줄 |
|---|---|---|---|
| 1 | `src/app/login/page.tsx` | 비밀번호 보기 단추 class에 `w-11` 추가 (`min-h-11 w-11 min-w-11`) | +1/−1 |
| 2 | `.../admin/design/templates/template-gallery.tsx` | 업종 거르기 단추 class 맨 앞에 `min-h-11` | +1/−1 |
| 3 | 같은 파일 | 미리보기 링크 class에 `flex min-h-11 items-center justify-center` | +1/−1 |
| 4 | `tests/gallery-keyboard.test.mjs` | 새 시험 1개(거르기 단추·링크 min-h-11) | +7 |
| 5 | `tests/login-page-122.test.mjs` | `w-11 min-w-11` 확인 1줄 | +1 |

원인(1): `globals.css`의 `button { min-width: max-content }`가 `min-w-11`을 덮어, 아이콘만 있는 단추 폭이 16px가 됨. `w-11`은 폭을 직접 정해 이를 피한다(입력칸 `pr-12`라 44px 들어감).
원인(2): 필터 단추는 `py-1 text-xs`라 높이 26px(devtest v1.29 실측과 같은 건). 링크는 `py-2 text-sm`라 약 38px.
`src`에서 `min-w-11`을 쓰는 다른 곳은 모두 글자와 `px-3`이 있는 단추라 폭 문제 없음(코드 확인, 화면 실측은 안 함).

## 2. 확인한 것 (격리 사본, HEAD의 src·tests를 내려받아 수정본 덮어씀)

- 관련 시험 2개 파일: 수정 뒤 14/14 통과.
- 새 시험 2개는 수정 전 코드에서 실패(`fail 2`), 수정 뒤 통과 → 시험이 실제로 잡음.
- `git apply --check` 통과(HEAD 내용 기준).
- 전체 시험·`tsc`·`next build`는 이 초안에서는 안 돌림(클래스 문자열만 바뀜). 적용 때 전체 시험·tsc를 다시 돌린다.
- 화면 높이 실측(26→44px)은 적용 뒤 devtest 재검수 몫.

diff: `stage0-extra.diff` (sha256 `1f11a1890f5ebf49b8a49aaf53204b043fc5f1fe94b56a022b1d36b720861a0f`)

## 3. template-gallery.tsx 줄끝(CRLF) 판단

- 사실: 작업 트리 파일은 전부 CRLF(182/182, gallery-keyboard.test.mjs 50/50), HEAD는 LF, 내용은 줄끝 빼면 같음. 둘 다 04:55:03에 한 번에 다시 쓰임. 이 PC는 `core.autocrlf=true`, `.gitattributes` 없음.
- 판단: **정리하지 않는다(권고).** `autocrlf=true`라 git이 저장할 때 LF로 바꾸고, 커밋하면 줄끝 차이는 사라진다. 이 diff는 LF 기준이라 CRLF 파일에도 `git apply`로 적용되고(autocrlf), 줄끝만 바뀐 파일은 `commit-paths`가 변경 없음으로 볼 수 있음. 다만 아래 둘만 확인한다.
  1. 적용 직전 `git status`가 두 파일을 여전히 M으로 보이는지 확인. 내용 diff 0이면 `git add`가 정상화하는지 보고, 정상화되지 않으면 그때 devmaster에게 알린다.
  2. 이 파일을 고칠 때 다른 세션(AGY-submalldesign의 checkout 흔적)이 동시에 쓰고 있지 않은지 확인(점유 알림).
- 줄끝만 맞추려고 파일을 따로 고치거나 되돌리지는 않는다(내용이 같아 이득이 없고 쓰기 충돌 위험만 있음).

## 4. 겹침과 적용 순서

- `stage2-login.diff`(로그인 색 변경)에도 같은 `w-11`이 들어 있다. 이 보정을 먼저 넣으면 그 diff의 해당 줄이 겹치므로, 적용 시점에 `stage2-login.diff`를 HEAD 기준으로 다시 만들어 devtest 재검수를 붙인다(devmaster 확정 사항).
- `login-page-122.test.mjs`도 두 diff가 모두 건드린다. 같은 방식으로 다시 만든다.
- 순서: v1.29 배포 확인 → 이 보정(0단계) → stage0·1 → 백엔드 1·2 → 프런트 2(`F2`).

## 5. 주인님 확인 필요한 것

없음. 코드 적용은 devmaster 시작 지시 뒤, 커밋은 devmaster의 커밋 순서 공지 뒤.

## 6. 로그인 색 diff 재생성 초안 (devmaster 결정 msg_f4d743d153c4 반영, 12-09)

- 파일: `stage2-login-rebased.diff` — 기준은 HEAD b57970324 + `stage0-extra.diff` 적용 상태. 2파일(`login/page.tsx`, `login-page-122.test.mjs`), +24/−19. `stage2-login.diff`를 HEAD에 적용하고, 포커스 색 3곳을 더해 0단계 적용본과의 차이로 다시 만든 것.
- 포커스 색: 입력 2곳 `focus:border-emerald-500` → `focus:border-admin-accent`, 비밀번호 보기 단추 `focus-visible:ring-emerald-500` → `focus-visible:ring-admin-accent`(토큰 #059669, 3.77:1). 입력 바깥 옅은 테두리 `ring-emerald-500/25`는 장식이라 그대로. 시험 1개 추가.
- 확인: 격리 사본에서 로그인 시험 9/9 통과(새 시험 포함), `git apply --check` 통과(0단계 적용 상태에서).
- 이 diff를 쓰려면 `stage0-1.diff`(토큰)와 `stage2.diff`(`.btn-3d-admin`, `globals.css`)가 먼저 적용돼 있어야 화면이 맞는다. 로그인 시험은 소스 문자열만 보므로 그 둘 없이도 통과한다. 전체 시험·tsc는 적용 때 돌린다.
- 참고: AGY `CHECKLIST.md`는 입력 포커스를 「일치」로 봤으나, 코드는 emerald-500(#10B981)이었다. devmaster 결정대로 #059669로 맞췄다.
- 이전 `stage2-login.diff`는 대체됨(0단계 선적용 전제). 적용 신호 때 HEAD가 바뀌었으면 다시 확인.
