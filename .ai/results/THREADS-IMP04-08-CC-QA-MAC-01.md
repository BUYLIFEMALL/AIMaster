# threads-content-ops IMP-04~08 남은 44px·키보드·ARIA 확인 — CC-QA-MAC-01 (Claude-mactest)

- 2026-12-10 KST · Claude-mactest(CC-QA-MAC-01 인수, MacMini `term_9287c31e`) · 배정: Codex-master `msg_f1ed998acaa2`(같은 회귀 재실행 없이 기존 두 결과 + 현재 고정판 차이 + 남은 44px·키보드·ARIA)
- 기준: 저장소 HEAD의 `threads-content-ops`(APP_VERSION v2.31, 운영 v2.31과 맞춘 상태 `a77da8d4d`). 후보 `2b9666719`·`5e54e7e36`·`47baa3ce7`·`1a594b91b`·`edf37150f` 모두 HEAD에 포함(`git merge-base --is-ancestor`).
- 방법: 정적 읽기만. 브라우저 실행·`npm`·빌드·제품 편집·운영·Meta·AI·DB 없음. 비용 없음.

## 읽은 기존 결과
1. `.ai/results/THREADS-IMP04-08-CX-QA-01.md` — 집중 회귀 31/31, 모바일·접근성 NOT_RUN.
2. `.ai/results/THREADS-IMP04-08-FOLLOWUP-CX-QA-01.md` — `edf37150f` 48/48·tsc 0, 44px 미달 48개(create 32·manage 15·accounts 1), 키보드·ARIA 재측정 없음.
3. `.ai/results/THREADS-CONTENT-OPS-3COMMIT-375-QA-CC-SNS-01/RESULT.md`(SNS, 11-28, `feccc9c00`, ego lite 375 실측) — **버튼·탭은 모두 44px 이상**, 남은 미달은 비버튼(글자 링크·입력 칸 38~40px·보관함 「카테고리 변경」 20px·체크박스). 이 결과가 위 48개를 대부분 해소한 근거다.
4. 같은 날 후속 두 건(`CATEGORY-MODAL-FIT`, `CATEGORY-MODAL-FOCUS-RETURN`)은 HEAD에 반영돼 있음: `ViralCategoryManager.tsx` flex-wrap·basis-40·열릴 때 초기 포커스, `ViralCollector.tsx` `manageBtnRef` 포커스 복귀.

## 현재 고정판(HEAD) 정적 확인

| 항목 | 위치 | 결과 |
|---|---|---|
| 보관함 목록/캘린더 전환 | `DraftComposer.tsx:100,110` | `role="group"` + `aria-pressed` + `min-h-11` — 통과 |
| 캘린더 월/주 전환 | `ScheduleCalendarView.tsx:131,141` | `aria-pressed` + `min-h-11` + 초점 테두리 — 통과 |
| 날짜 칸 선택 | `ScheduleCalendarView.tsx:228~235` | `aria-pressed={isSelected}`, `min-h-[76px]` — 통과 |
| 주간 날짜 머리 버튼·「목록에서 보기」 | `:300`, `:376` | `min-h-11` — 통과 |
| 「발행된 글 포함」 체크 | `:180` | 체크 상자 16px이나 감싼 label이 `min-h-11` — 통과 |
| 토큰 만료 알림 | `TokenExpiryAlert.tsx:109,139` | 필요 시 `role="alert"`, 평소 `status`; 갱신 안내 토글 `aria-expanded` + `min-h-11` — 통과 |
| 이미지 미리보기 창(보관함) | `DraftComposer.tsx:187,525` | Escape 닫기, `role="dialog"` `aria-modal="true"` — 통과(정적) |
| 미디어 크게 보기(글 생성) | `AttentionComposer.tsx:633,641` | Escape 닫기, `role="dialog"` `aria-modal` `aria-label` — 통과(정적) |
| **보관함 「카테고리 변경」** | `DraftComposer.tsx:311~313` | **미달 유지** — 투명 `select`가 칩 전체를 덮지만 칩이 `py-0.5 text-xs`라 높이 약 22px. 11-28 SNS 실측 20px과 같은 문제가 v2.31에도 남음 |

## 판정
- IMP-04~08 범위 버튼·탭·토글·날짜 칸: **44px·ARIA 정적 통과**. 11-28 ego lite 실측과 일치.
- **남은 결함 1건**: 보관함 「카테고리 변경」 칩 터치 면적 약 22px(글 카드마다 1개). 제안 — 칩에 `min-h-11`(또는 `py-2.5`)과 `inline-flex items-center` 유지. 투명 select가 칩을 덮으므로 칩 높이만 키우면 해결.
- 남은 비버튼 미달(입력 칸 38~40px, 본문 속 글자 링크): 요청서는 버튼·탭·날짜 셀·토글 대상이라 범위 밖, 개선 제안으로만 남김.
- **남은 결함 2건째(정적 확인)**: 이미지 미리보기 창 두 곳(`DraftComposer.tsx:525`, `AttentionComposer.tsx:641`)은 열릴 때 창 안으로 포커스를 옮기는 코드도, 닫힐 때 여는 버튼으로 돌려주는 코드도 없음(`grep`으로 `.focus(`·`autoFocus`·Tab 처리 0건). 키보드 사용자는 Escape로 닫을 수 있으나 닫은 뒤 포커스가 BODY로 떨어질 가능성이 큼. 제안 — 카테고리 창과 같은 방식(여는 버튼 `ref` + 닫을 때 `requestAnimationFrame(() => ref.current?.focus())`, 열릴 때 닫기 버튼에 초기 포커스).
- **미실행(맥 장비 제한 아님, 실행 조건 부족)**: 열린 창에서 Tab이 창 밖으로 나가는지(포커스 가두기) 브라우저 실측. 미리보기 창 두 곳에 포커스 가두기 코드는 보이지 않음 — 실측 필요 후보. 실측에는 격리 사본 + `next dev`가 필요해 맥미니 작업 수준(npm 실행 요청 대상)을 넘으므로, 11-28 SNS 방식(격리 확인 페이지)으로 담당이 돌리거나 Master가 허용하면 맥에서 실행.
