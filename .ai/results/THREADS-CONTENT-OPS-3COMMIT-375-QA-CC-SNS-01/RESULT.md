# threads-content-ops 미검수 3커밋 375px·터치·Escape/포커스·이름표 격리 모의 실측 (CC-SNS-01, 2026-11-28)

배정: Master msg_7538f47e8ffc. 대상: `4cb4b6f86`·`460dc0068`·`feccc9c00`(edf37150f 이후 순수 델타). 로그인·Meta·AI·DB·운영·원격 빌드 0, 디자인 변경 수정 0.

## 환경
- `git archive feccc9c00:threads-content-ops`(앱 트리 `e1f249a7ea41ec577d3e40abb1b2ea06f3324d0a`) → 저장소 밖 `D:/_tmp_aif_char_qa/threads-content-ops`(시험이 폴더 이름을 경로에 적어 둬 같은 이름 필요), 기존 node_modules 정션(설치 0, 끝난 뒤 해제).
- 격리 사본에만: `middleware.ts`를 통과용으로 교체(환경 값 없이 화면만), 확인 페이지 `app/qa-tco/page.tsx`(가짜 props — 글 생성·보관함·계정·예약 실행·업무 보내기, 서버 동작 미호출). 사본: `qa-tco-page.tsx.txt`.
- 브라우저 ego lite, CDP 375×812(모바일). ego는 실행마다 화면 설정이 풀려, 설정·측정·클릭·Escape를 한 실행 안에서 수행.

## 결과
| 항목 | 결과 |
|---|---|
| 회귀 `npm test` | **48/48 통과**, `tsc --noEmit` 0 |
| 누락 Perplexity 시험(별도) | `perplexity-manual.test.cjs`·`perplexity-manual-screen.test.cjs` **5 통과·1 건너뜀·0 실패** (package.json `test` 미포함 그대로) |
| 375px 가로 넘침 | 0 (innerWidth 375 = scrollWidth 375, 5개 구역 넘침 요소 0) |
| 버튼 44px | **버튼·탭은 모두 44px 이상**(3커밋 대상 통과). 남은 미달은 버튼이 아닌 요소뿐 — 아래 |
| 남은 44px 미달(비버튼) | 글 생성 13(본문 속 글자 링크 4: 16~32px, 입력·선택 칸 9: 38~39px) · **보관함 「카테고리 변경」 선택 칸 3개 높이 20px** + 입력 1(32px) · 계정 입력 6(38~40px)·체크박스 1(13×16) — `measure-375.json` |
| 이름표 | 5구역 이름 없는 요소 0. 글 생성 입력 2개는 안내 문구(placeholder)만 있고 label 없음 |
| 카테고리 탭 칩 | 4개 모두 44px 높이, `aria-selected` 정상 |
| 카테고리 관리 창(375px) | `role=dialog`·`aria-modal=true`, 창 0..375(넘침 0), 닫기 44×44, 창 안 컨트롤 44px 미달 0, 버튼 가운데 가림 없음(elementFromPoint) |
| **Escape** | **창 닫힘 + 포커스 「카테고리 관리」 버튼 복귀 — 통과** |

## 발견(새 문제)
1. **375px 카테고리 관리 창에서 카테고리 이름이 안 보임** — 실측 이름 너비 0px(「일상:0」「제품 리뷰:0」, 번호 20px·「1건」 18px만 남음), 캡처 `shots/375-category-manager-open.png`. 원인: `feccc9c00`이 위로·아래로 버튼을 세로 쌓기(`flex flex-col`, 작은 아이콘)에서 **가로 배치(`flex gap-1`) + 각 44×44**로, 수정·삭제를 `px-3 py-2 min-h-11`로 키워 한 줄 폭이 약 100px 늘어남. 데스크톱에선 「일상 1건」 보임. **3커밋이 만든 회귀**(직전 edf37150f 375px 실측은 하지 않음 — diff 근거).
2. 창이 열릴 때 포커스가 창 안으로 들어가지 않음(DOM 클릭 열기 후 `document.activeElement`=BODY) — 키보드 사용자가 Tab으로 찾아 들어가야 함. 3커밋 범위(Escape 닫기·복귀) 밖, 참고.
3. 개발 서버 화면에 「1 error」 배지 — 내용 읽기 실패(오버레이 꾸밈 CSS만 잡힘), 가짜 데이터·서버 동작 미연결 영향 추정, **미확인**.

## Mac 검수 범위 제안(결과 기반)
- 375px 카테고리 관리 창 이름 표시(수정 뒤) 재실측, 창 열 때 초기 포커스.
- 보관함 「카테고리 변경」 선택 칸 20px — 3커밋이 못 고친 남은 터치 문제.
- 실제 터치(좌표) 클릭 — 이번엔 ego 좌표 문제로 DOM 클릭+가림 검사로 대신함.

## 증거
`measure-375.json`(구역별 실측), `a11y-375.json`(이름표·창·Escape·탭), `shots/375-create.png`·`375-manage.png`·`375-accounts.png`·`375-category-manager-open.png`·`375-category-manager-after-escape.png`, `qa-tco-page.tsx.txt`. 공유 `threads-content-ops` 변경 0.
