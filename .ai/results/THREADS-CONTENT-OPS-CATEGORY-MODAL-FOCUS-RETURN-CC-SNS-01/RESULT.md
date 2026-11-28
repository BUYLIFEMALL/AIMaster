# threads-content-ops 카테고리 관리 창 — 글감 수집(ViralCollector) 닫은 뒤 포커스 복귀 (CC-SNS-01, 2026-11-28)

배정: Master msg_6ba82ff63921 (Mac 독립 검수 msg_36da93b08177 / msg_19732ceb2d3b 근거). 기준 `feccc9c00` + 직전 후보(da53cc06). 검수 CX-QA-01. 공유·운영·API·보관함 select·전역 스타일 변경 0. **공유 반영은 Master 승인 뒤.**

## 원인
보관함(DraftComposer)은 관리 버튼에 `ref`를 두고 `onClose`에서 `requestAnimationFrame(() => manageBtnRef.current?.focus())`로 돌려줌. 글감 수집(ViralCollector)은 `onClose={() => setManaging(false)}`만 있어 창이 사라지면 포커스가 BODY로 떨어짐(Mac 375/390 재현과 일치).

## 바꾼 것 (직전 후보 위에 ViralCollector 3줄)
- `ViralCollector.tsx`: `const manageBtnRef = useRef<HTMLButtonElement>(null);`, 관리 버튼 `ref={manageBtnRef}`, `onClose={() => { setManaging(false); requestAnimationFrame(() => manageBtnRef.current?.focus()); }}` — DraftComposer와 같은 방식. 버튼 모양·크기 변경 없음.
- `tests/viral-category-manager.test.cjs`: 두 진입점 시험 2개 추가(관리 버튼 ref와 onClose의 `setManaging(false)` + 같은 ref `.focus()` 확인). Escape와 닫기 버튼은 모두 같은 `onClose`를 부름.
- `ViralCategoryManager.tsx`: 직전 후보 그대로(blob `b968f4105927`).

## 시험
| 항목 | 결과 |
|---|---|
| 추가 시험 수정 전 | ViralCollector 1개 실패(DraftComposer 통과) — 빨강 확인 |
| 수정 후 집중 시험 | **6/6** |
| 변형(포커스 복귀 제거) | 1 실패(시험이 잡음), 원본 복구 cmp |
| `npm test` | **48/48** |
| `tsc --noEmit` | 0 |

## 모의 화면 실측 (ego lite, 고정 시각 mock, 두 진입점 × Escape·닫기 버튼 × 375·390)
- 고정 시각(`Date.parse("2026-11-28T03:00:00Z")`)으로 hydration 오류 표시 **없음**.
- 글감 수집 화면은 로그인 확인 훅 때문에 막혀, **격리 사본 전용** 대체를 씀: `usePerplexityMember` → `app/qa-tco/mockMember.ts`(next.config `NormalModuleReplacementPlugin`), Supabase 주소는 서버 실행 명령에만 연결되지 않는 `http://127.0.0.1:9`(.env 파일 0, 실제 DB 0). 패치에는 포함하지 않음.

| 폭 | 글감 Escape | 글감 닫기 버튼 | 보관함 Escape | 보관함 닫기 버튼 |
|---|---|---|---|---|
| 375 | 복귀 ✅ | 복귀 ✅ | 복귀 ✅ | 복귀 ✅ |
| 390 | 복귀 ✅ | 복귀 ✅ | 복귀 ✅ | 복귀 ✅ |

- 모든 경우 창 열림 시 초기 포커스 `#viral-cat-new`, 이름 너비 26·55·215(375)/230(390) 두 줄, 창 안 44px 미달 0, 콘솔 0(`focus-measure-run2.json`).
- **1회차(닫은 뒤 500ms 대기)** 에서 글감 닫기 버튼 375·보관함 닫기 버튼 390 두 경우가 BODY였고 보관함 375 초기 포커스가 한 번 BUTTON — 변경하지 않은 보관함 쪽도 같이 흔들려 측정 대기 시간(rAF 지연) 문제로 판단, 1500ms 대기 2회차에서 8/8 통과(`focus-measure.json`에 1회차 그대로 보존). 실기기 확인 필요.

## 지문
- 패치 `threads_content_ops_category_modal_focus_return.patch` sha256 `5094fe4a4748200d77997931dec8b9c6abac9eb368ac89887319444f00f7058f` (3개 파일, +129 −11, 직전 후보 내용 포함 — feccc9c00 기준)
- `feccc9c00` 임시 인덱스에 `git apply --cached` 통과 → 후보 앱 트리 **`d1606b8e23d4215c049ca633f35ad7a7f755197a`**
- 블롭: ViralCategoryManager `bd0e6c08`→`b968f410`(직전과 같음), ViralCollector `97b6fe06`→`9f5d31cc`, 시험(새) `0c47406b`
- 공유 `threads-content-ops` 변경 0

## Mac/CX-QA-01 범위 제안
실기기 375/390에서 두 진입점 Escape·닫기 버튼 뒤 포커스 표시(외장 키보드), rAF 지연이 실제로 없는지.

## 증거
`focus-measure.json`(1회차), `focus-measure-run2.json`(2회차), `shots/`(375 보관함·390 글감 Escape 뒤), `logs/`(npm test·집중·변형·tsc), 확인 페이지·mock 사본(`qa-*.txt`), 패치.
