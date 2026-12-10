# B2B 몰빌더 Lab v1.32 로그인 화면 읽기 검수 — PASS(로그인 전 범위)

- 담당: Claude-mactest (CC-QA-MAC-01), 2026-12-10, 맥미니 ego lite
- 대상: `dpl_3TD7hQ6mHqabbj8TR7rWyQoiSpov`, https://dev-mall-builder.vercel.app/login
- 범위: 로그인 전 화면 읽기만. 계정 입력·로그인 시도·생성·쓰기 없음. 기존 Lab 인증 세션 없음.

## 결과
| 항목 | 결과 |
|---|---|
| `/` | `/login?next=%2F`로 이동, 정상 |
| `/login` | 정상(이전 404 → 해결) |
| `/hq` | 404 — 정상(Claude-B2Bback 확인: `/hq` 루트 화면 없음, 본사 화면은 `/hq/templates`·`/hq/dev-docs`) |
| 입력칸 이름표 | 이메일 「파트너 아이디 (이메일)」, 비밀번호 「비밀번호」 label 연결, 비밀번호 보기 단추 aria-label 있음 |
| 자동완성 | `email`, `current-password`, 두 칸 required |
| 키보드 순서 | 파트너 가입 → 로그인 탭 → 회원가입 탭 → 이메일 → 비밀번호 → 보기 단추 → 제출, 자연스러움 |
| 초점 표시 | 입력칸 감싸는 상자 초록 테두리(`focus.png`) |
| 빈 칸 Enter | 페이지 이동 없음, 브라우저 기본 필수 입력 경고, 콘솔 오류 0 |
| 375px | 가로 넘침 없음(scrollWidth 375), 단추·입력칸 높이 44~48px |
| role=alert | 오류 상태가 생기지 않아(잘못된 계정 시도 안 함) 미확인 |

## 개선 제안(경미)
- 375px 입력칸 글자 크기 14px — iOS Safari는 16px 미만 입력칸에 초점이 가면 화면을 확대함. mall-builder 담당께 IMPROVEMENTS로 전달 권장.

## 남은 것
- 로그인 뒤 화면·처리 중 표시·오류 안내(role=alert)는 Lab 전용 시험 계정을 주인님이 직접 입력해야 검수 가능.

## 정정 (2026-12-10, Claude-B2Bback 코드 확인)
- `/hq` 404는 정상. 본사 화면은 `/hq/templates`(템플릿 관리, 메뉴 링크 없음·본사 관리자 아니면 404)와 `/hq/dev-docs`(개발 문서 관리, 몰 관리자 메뉴에서 본사 관리자에게만 보임).
- Lab에서 본사 화면을 확인하려면 본사 관리자 권한이 있는 Lab 계정이 필요.
