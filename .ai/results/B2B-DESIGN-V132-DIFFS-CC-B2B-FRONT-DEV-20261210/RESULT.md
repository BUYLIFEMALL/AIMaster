# B2B 디자인 v1.32 diff 묶음 (v1.31 기준, 초안·문서만)

작성: Claude-b2bfront · 2026-12-10 · 지시: Claude-devmaster(msg_adab6e910346)
기준: HEAD `3a3686ed5`(v1.31 소스 `2eb730fe4` + 문서). 제품 파일 수정·커밋·배포 없음.
작업 위치(격리 사본, 끝나면 지움): `D:\PDS\_tmp\claude-b2bfront\v132\` — `git archive`로 내려받은 `mall-builder`에서 LF 줄끝으로 만들고(이 PC의 autocrlf가 CRLF로 바꾸면 패치가 안 들어가므로 `-c core.autocrlf=false`) 아래 순서로 적용·커밋하며 확인.

## 1. 적용 순서와 지문

모두 `git apply --index`로 v1.31 위에 순서대로 문제없이 들어감.

| 번호 | 순서 | diff | 파일 | 지문 앞 12자 | 위치 |
|---|---|---|---|---|---|
| 1 | 0·1단계 토큰·템플릿 151 | `stage0-1.diff` | 5 | `6b0e25717d09` | `B2B-DESIGN-STAGE0-1-DRAFT-…` |
| 2 | 2단계 첫 화면·본사 템플릿 | `stage2.diff` | 7 | `df096ffb1fd7` | `B2B-DESIGN-STAGE2-DRAFT-…` |
| 3 | 0단계 보정(로그인 보기 단추 w-11, 갤러리 44px) | `stage0-extra.diff` | 4 | `1f11a1890f5e` | `B2B-DESIGN-V130-STAGE0-EXTRA-DRAFT-…` |
| 4 | 로그인 색(포커스 #059669, 배경 #F1F5F9 유지) | `stage2-login-rebased.diff` | 2 | `bb438389312b` | 같은 폴더 |
| 5 | **3단계 1안 정제 카탈로그형(신규)** | `stage3.diff` | 5 | `92f657d1fe91` | 이 폴더 |
| 6 | 백엔드 관리자 1단계 | `stage1.diff` | 3 | `7298c16008c0` | `B2B-ADMIN-DESIGN-STAGE1-DRAFT-CC-B2B-BACK-…` |
| 7 | 백엔드 관리자 2단계 | `stage2.diff` | 1 | `d3b81ce65cea` | `B2B-ADMIN-DESIGN-STAGE2-DRAFT-CC-B2B-BACK-…` |
| 8 | 백엔드 관리자 3-1단계(표 공통) | `stage3-1.diff` | 5 | `d79234a60b1e` | `B2B-ADMIN-DESIGN-STAGE3-1-DRAFT-CC-B2B-BACK-…` |
| 9 | **관리자 비차단 4건 + 공급사 입력칸 44px(신규)** | `polish-suppliers44.diff` | 7 | `fa4afb555ba8` | 이 폴더 |

(1~4번은 지난 번 초안과 같은 파일이고 v1.31에서도 그대로 들어간다. 6~8번은 b2bbackend 초안. 9번은 6·8번이 먼저 들어가 있어야 한다: `admin-icons.tsx`(6), `admin-table.tsx`(8)가 거기서 생긴다.)

## 2. 신규 diff 내용

### 5번 `stage3.diff` (AGY 1안, 몰 포인트색 `blue-*`·`--mall-*` 변경 0)
- 새 `(shop)/shop-icons.tsx`: SearchIcon·BriefcaseIcon·PackageIcon, 선 굵기 1.75, `aria-hidden`, `currentColor`, 외부 패키지 없음.
- `shop-frame.tsx`: 머리말 `py-2.5 sm:py-3`, 검색창 `h-10 rounded-lg`, 안내 글자 `slate-500`, 🔍 2곳을 SVG로, 모바일 검색 단추 `h-11 w-11`(44px).
- `product-card.tsx`: 카드 `rounded-xl p-2.5 sm:p-3`, 이미지 `rounded-lg`, 호버 이동 제거(`hover:shadow-sm`), 배지 3종 `h-5 rounded px-1.5 text-[11px] font-bold`, 가격 `tabular-nums`, 💼·📦를 SVG로.
- 시험: 새 `design-stage3.test.mjs`(8개), `quick-bar-narrow.test.mjs`에 `shop-icons` 변환 3줄(새 import를 풀지 못하면 그 시험이 깨짐).

### 9번 `polish-suppliers44.diff`
- AGY 1: 통계 카드 보조 줄 `break-keep`(`stats/page.tsx`).
- AGY 2: 마진 점검 요약 카드 제목 3개 `break-keep`.
- AGY 3: `admin-table.tsx` `STICKY_FIRST`에 `z-10 pr-3` + 옅은 그림자, 새 `STICKY_HEAD`(`z-20`)를 만들어 두 표(마진 점검·월별 합계)의 머리줄 첫 칸이 쓰게 함(몸통만 고정이고 머리줄 첫 칸은 직접 클래스였음).
- AGY 4: 제목 `⚠`·`💰`를 `AdminIcon`으로(마진 점검 `/products`, 공급사 정산 `/supplier-settlements`).
- `admin/suppliers/page.tsx`: 텍스트·숫자 입력칸과 선택칸 10개에 `min-h-11`.
- 시험: 새 `design-v132-polish.test.mjs`(4), `design-v132-suppliers-44.test.mjs`(1).
- 범위 밖으로 남긴 것: `⚠`·`✅`는 `messages/page.tsx`(상태 줄)·`products/page.tsx`(링크 글자)·`ai-form.tsx`(안내문)에도 있으나 제목이 아니라 표 목록에 없어서 안 바꿈. 필요하면 다음 묶음.

## 3. 확인 결과 (격리 사본, 1~9번 모두 적용한 상태)

- 전체 시험: 1069개 중 1068 통과. 1개(`devDocs-stage2`)는 사본에 저장소 루트 `supabase/migrations`가 없어 생긴 것이라 그 파일을 넣고 다시 돌리니 16/16 통과 → 사실상 전부 통과. 기존 시험 `quick-bar-narrow`·`dark-header`(손님 머리말·카드 클래스 시험)도 통과.
- `tsc --noEmit`: 오류 0.
- 안 한 것: `next build`, 화면 캡처(375/1280, 포인트색 3종), 접근성 실측. devtest 재현과 AGY 캡처 검수(`STAGE3_CAPTURE_QA_CHECKLIST.md`) 몫.
- 알려진 위험: (1) `shop-icons` 새 import를 읽는 다른 시험이 이후 생기면 `quick-bar-narrow`처럼 풀어 줘야 함. (2) 5번의 `placeholder:text-slate-500`은 어두운 테마에서 `dark-header` 시험이 정한 슬레이트 규칙과 충돌하지 않음(시험 통과), 캡처 C5·C6에서 확인 필요. (3) 5·9번은 CRLF 작업 트리에 `git apply`로 들어가며 줄끝은 autocrlf가 맞춤.

## 4. 다음

- devtest 재현 요청, 이어서 AGY 캡처 검수, devmaster 적용·커밋 신호.
- 적용 직전 HEAD가 바뀌었으면 1~9번 `git apply --check` 다시.
- 격리 사본(`D:\PDS\_tmp\claude-b2bfront\`)은 검수가 끝날 때까지 두고, 끝나면 내 폴더만 지운다.
