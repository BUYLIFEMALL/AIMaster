# 네이버 카페 v1.32 가독성 최소 변경 후보 (Claude-blog, 2026-12-11 18:16)

지시: Codex-submaster msg_419cbfed755e. 근거: `.ai/results/BLOG-KAKAO-CAFE-LIVE-READ-CC-QA-MAC-01/`(Claude-mactest), AGY-subdesign 감사 msg_5d300a31f7f2. 격리 사본에서 패치만 만들었다. 공용 제품 파일, `naver-cafe-poster/docs/IMPROVEMENTS.md`(다른 작업 중)는 바꾸지 않았다. 빌드·배포·계정 쓰기는 하지 않았다.

## 1. 파일·점유 대조

- 점유: `docs/ACTIVE_WORK.md`에 naver-cafe-poster 줄 없음. `git status`에서 앱 폴더에 미커밋 변경 없음.
- 기준: 운영 v1.32 입력 `PDS/_tmp/BLOG-DEPLOY-INPUT-20261209/naver-cafe-poster__with-SUBM75/rel`(배포 `dpl_GruyfagUL578BT4daEPQcrX3jFUV`).
- 대상 7파일 중 5개는 HEAD와 운영 입력이 같다. `settings/page.tsx`·`dashboard/page.tsx`는 다르다. 원인은 운영에 아직 없는 `c5bac16e5`(12-09 메뉴 이름 통일)이다. 그래서 패치를 HEAD가 아니라 **운영 입력 기준**으로 만들었다.

## 2. 후보 패치

- 파일: `PDS/_tmp/BLOG-CAFE-READABILITY-1211/cafe-readability.patch`
- sha256: `9804ad3d86cd92dd5557771c960d2a8a33a6c0e748eda54b335f5dd60a25cef1`
- 범위: 7파일, 13줄 교체(+13/−13). 클래스 이름만 바꿨고 글자·동작·데이터는 그대로다.
- 적용 점검: 운영 입력 `rel`에서 `git apply --check` 7/7 통과. 현재 HEAD(인덱스)에서도 통과. 무변경 점검이다.
- 시험: `naver-cafe-poster/tests`에 바뀐 클래스를 참조하는 시험이 없다. 클래스 문자열만 바뀌어 타입 영향도 없다.

| 화면 | 줄 | 바꿈 | 재사용 근거 |
|---|---|---|---|
| `/candidates` | 74 h1, 75 링크, 79 설명 | `text-neutral-900`→`text-slate-100`, `text-neutral-600 hover:text-neutral-900`→`text-slate-400 hover:text-slate-100`, `text-neutral-600`→`text-slate-400` | `dashboard/page.tsx` 68행 h1 `text-slate-100`, 71행 설명 `text-slate-400` |
| `/drafts` | 42 h1, 43 설명, 65 「검수 대기 중인 초안」 h2 | 위와 같음 | 같음 |
| `/posts` | 54 h1 | 위와 같음 | 같음 |
| `/posts/[id]` | 36 h1 | 위와 같음 | 같음 |
| `/settings` | 69 h1, 70 설명 | 위와 같음 | 같음 |
| `/write` | 18 h1, 19 설명 | 위와 같음 | 같음 |
| `/drafts` 작성 카드 | `DraftComposer.tsx` 280 | `bg-neutral-50/50`→`bg-white` | 같은 카드 안의 하위 카드들과 `/candidates`의 카드가 이미 불투명 `bg-white` |

넣지 않은 것과 이유:
- 흰 카드 안의 h2·글자(`candidates` 96·167, `settings` 95 등): 불투명 흰/회색 카드 위라 문제가 없다.
- `Input.tsx`·`Textarea.tsx` 배경 명시: 공용 입력 부품이라 모든 화면에 영향을 준다. 작성 카드가 불투명해지면 그 안의 입력창도 흰색이 된다 → 이번 최소 범위에서 뺐다. 필요하면 별도 후보로 둔다.
- 작은 안내문 `text-neutral-500`: 흰 바탕 기준 대비 약 4.8:1로 4.5:1 기준을 넘는다.

## 3. 카테고리 모달 판정 (따로)

`CategoryManagementModal.tsx` 57·155행 `bg-neutral-50/50`은 56행 모달 본체 `bg-white` 안의 머리·바닥 띠다. 어두운 배경이 비치지 않으므로 **같은 문제는 실재하지 않는다**(AGY-subdesign 감사와 같은 판정). 이번 후보에는 넣지 않았다. 일관성 정리(`bg-neutral-50`)는 선택 사항이다.

## 4. 375·1280 검수 기준

| 번호 | 확인 | 기대값 |
|---|---|---|
| 1 | 6화면 h1·설명, `/drafts` 「검수 대기」 h2, `/candidates` 상단 링크 | 어두운 배경 `#070a12` 위 대비 4.5:1 이상(slate-100 약 18:1, slate-400 약 7.7:1) |
| 2 | `/drafts` 작성 카드 | 배경 불투명 `#ffffff`(알파 없음), 카드 제목·설명·「제목」「본문」 안내·입력창이 또렷함 |
| 3 | 카테고리 모달(`/candidates`) | 머리·바닥·입력 대비가 지금과 같음(변경 없음 확인) |
| 4 | 375·1280 공통 | 가로 넘침 0(`scrollWidth <= clientWidth`), 저장공간 위젯 겹침 없음, 콘솔·페이지 오류 0, 판 표시 v1.32 그대로 |
| 5 | 대시보드 | 변경 없음(이미 어두운 배경용 색) |

검수는 로그인한 운영 화면을 읽기만 한다. 글 생성·게시·저장은 누르지 않는다.

## 5. 상태 (18:46)

- Claude-mactest 독립 읽기 대조 PASS(msg_e141ee9eca79): 명암 목표 충족, 7경로 13줄, `c5bac16e5`와 겹치지 않음. Codex-master가 운영 기준 패치와 색 대비 대조를 수락했다(msg_0b88320e17f7, 전달 msg_cb4009fbbf8b).
- **지금: 브라우저 미검수 · 공용 미반영.** 승인된 격리 환경이 아직 없다. 후보 지문 `9804ad3d…5cef1`을 그대로 유지한다.
- 적용 순서: 1. 기존 승인 격리 환경 확인 2. 같은 Claude-mactest가 375·1280 브라우저 검수(4절 기준) 3. 공용 7경로 반영. 카테고리 모달은 이번 결함 범위 밖.

## 6. 후속 후보 — 선택 상자·눈금 저명암 원인 (12-12 01:24)

Claude-mactest 합성 화면 보고(msg_1e8d8032c9a0, 6화면 375·1280 정적 범위 통과)에서 나온 저명암 2건을 운영 입력 `naver-cafe-poster__with-SUBM75/rel`로 대조했다. **둘 다 v1.32 운영 입력에 원래 있던 문제이고 이번 패치(7경로)와 무관하다.** 해당 파일 `AIWriteForm.tsx`·`globals.css`·`DraftComposer.tsx`·`DraftItem.tsx`·`PostEditForm.tsx`는 운영=HEAD(blob 일치)이며, `AIWriteForm.tsx`·`DraftItem.tsx`·`PostEditForm.tsx`는 패치 대상이 아니다. 지금 패치와 공용 파일은 편집하지 않는다(별도 후보로만 기록).

| 번호 | 증상 | 원인(정적 근거) | 대비 |
|---|---|---|---|
| 1 | 글 분위기·이미지 모델 선택 표시가 거의 안 보임 | `globals.css` 26–28행 `body { color: var(--foreground) }` = `#f8fafc`(어두운 콘솔 테마). `<select>`에 글자색이 없어 이 밝은 색을 물려받는다(Tailwind 기본 `color: inherit`). 그런데 상자는 흰 카드 안에 있다: 분위기 `AIWriteForm.tsx:251`(배경 없음, 부모 166행 `bg-white`), 이미지 모델 `:374`(`bg-white`, 부모 351행 `bg-amber-50/60`). `color-scheme` 지정도 없어 펼친 목록도 흰 바탕에 밝은 글자다. | `#f8fafc`/`#ffffff` 약 1.04:1 |
| 2 | 흰 카드 안 눈금·「최대 3개」 안내가 흐림 | `AIWriteForm.tsx:284` 분량 눈금 `text-[11px] text-neutral-400`, `:323` 「최대 3개」 `text-neutral-400`, 흰 카드(166행) 위 | `#a3a3a3`/`#ffffff` 약 2.5:1(4.5:1 미달) |

같은 원인이 있는 다른 곳(운영=HEAD): 선택 상자 글자색 없음 `DraftComposer.tsx:412`(분위기)·`:536`(이미지 모델)·`DraftItem.tsx:277`·`PostEditForm.tsx:492`, 연회색 눈금·안내 `DraftComposer.tsx:445`·`:484`. 문제없음: `CandidateCollector`·`CandidateList`·`ScheduledSourceManager`·`DraftComposer.tsx:322` 선택 상자는 `text-neutral-900`, `PerplexityPreference.tsx:97` `selectClass`는 `text-neutral-800`(공용 사본이라 어차피 범위 밖).

수정 제안(후속 후보, 미작성): 글자색 없는 선택 상자 6곳에 기존 앱 관례 `text-neutral-900`을 더하고(배경 없는 `AIWriteForm.tsx:251`·`DraftComposer.tsx:412`은 `bg-white`도 함께), 눈금·「최대 3개」 4곳은 `text-neutral-400` → `text-neutral-500`(`#737373`, 흰 바탕 약 4.7:1). 4파일 약 10줄, 이번 패치(`9804ad3d…`)와 겹치는 줄은 `DraftComposer.tsx` 같은 파일만 공유하고 줄은 다르다. 착수는 Codex-submaster 배정 뒤, 최종 동적 검수·배포와 별개 순번.
