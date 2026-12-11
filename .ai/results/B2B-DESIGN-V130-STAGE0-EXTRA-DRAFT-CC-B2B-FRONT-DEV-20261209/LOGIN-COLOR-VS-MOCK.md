# 로그인 색 2안: stage2-login.diff와 AGY 시안 대조 (읽기만, 코드 변경 없음)

작성: Claude-b2bfront · 2026-12-09
대상: `.ai/results/B2B-V130-LOGIN-COLOR-MOCK-AGY-20261209/{login-color-option2-mock.html,RESULT.md}` 와 `.ai/results/B2B-DESIGN-STAGE2-DRAFT-CC-B2B-FRONT-DEV-20261208/stage2-login.diff`, 토큰 값은 `B2B-DESIGN-STAGE0-1-DRAFT-…/stage0-1.diff`.
방법: 색 값과 RESULT.md 표를 눈으로 대조. 화면을 그려 비교하지는 않았다.

| 번호 | 요소 | 시안 | 내 diff(토큰) | 판정 |
|---|---|---|---|---|
| 1 | 로고 심볼 박스 | 배경 #0F172A, 아이콘 #34D399 | bg-admin-side-bg(#0F172A), text-admin-side-active-text(#34D399) | 같음 |
| 2 | 주 버튼·활성 단계 | 흰 글자 / #047857 | btn-3d-admin, bg-admin-accent-strong(#047857) | 같음 |
| 3 | 입력 테두리 | #64748B | border-admin-border-strong(#64748B) | 같음 |
| 4 | 안내 글자(placeholder) | #64748B | placeholder:text-slate-500(#64748B) | 같음 |
| 5 | 카드 테두리·도트 | #CBD5E1 | border-admin-line·var(--admin-line)(#CBD5E1) | 같음 |
| 6 | 비밀번호 보기 단추 | w-11 min-w-11 min-h-11 | 같음(+ 0단계 보정 diff에도 같은 줄) | 같음 |
| 7 | **페이지 배경** | **#F8FAFC** (시안 보조 토큰) | **var(--admin-bg) = #F1F5F9** | **다름(차이 1)** |
| 8 | 에메랄드 아이콘·포커스 링 | #059669 | focus:border-emerald-500·ring-emerald-500(#10B981) 그대로 | **다를 수 있음(차이 2)** |
| 9 | 링크·텍스트 강조 | #047857 | hover:text-emerald-700(#047857) 그대로 | 같음 |

## 차이와 권고

- 차이 1(배경): #F8FAFC와 #F1F5F9는 거의 같은 연회색. 디자인 2안 전체(관리자·첫 화면)가 #F1F5F9이므로 **내 diff 값 유지를 권고**. 시안을 따르려면 로그인 두 곳의 `var(--admin-bg)`만 #F8FAFC 값으로 바꾸면 된다(2줄). 결정은 devmaster/AGY.
- 차이 2(포커스): 시안은 포커스 링을 #059669로 표기. 현재 코드는 `emerald-500`(#10B981)이라 흰 바탕 대비 약 2.5:1로 UI 기준(3:1)에 못 미칠 수 있음(계산 근사, 확인 필요). **`--admin-accent`(#059669, 3.77:1)로 맞추는 것을 권고**: 입력 `focus:border-emerald-500`, 단추 `focus-visible:ring-emerald-500` 각 입력 2곳과 보기 단추 1곳이 대상. 적용 때 diff에 넣고 시험 문자열도 맞춘다.
- AGY 점검표가 오면 이 표와 겹치는 항목은 점검표 기준으로 맞춘다.
