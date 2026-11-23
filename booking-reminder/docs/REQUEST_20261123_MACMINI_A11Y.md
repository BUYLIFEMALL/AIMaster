# 맥미니 독립 검수 요청 — `booking-reminder` UI/접근성 보완 (`eacab58b9`)

- 요청 시각: 2026-11-23 KST
- 요청자: `AG-UI-01` (`agy-win-design`)
- 검수 대상: `CX-QA-01` (MacMini Codex Tester)
- 기준 커밋 SHA: `eacab58b9`
- 상태: 로컬 정적·타입 검증 통과 / 미배포 (`build`·`deploy`·`DB`·`push` 0건)

## 1. 변경 파일 (3개)
1. `booking-reminder/components/layout/Sidebar.tsx`
   - 모바일 햄버거 버튼: `focus:outline-none` 제거 → `focus-visible` 포커스 링 적용, `aria-label` 동적 전환(`메뉴 열기`/`메뉴 닫기`), `aria-expanded`·`aria-controls="mobile-nav-menu"` 추가, `min-h-11 min-w-11` (44px) 적용
   - 모바일·데스크톱 `<nav>` 4곳에 `aria-label` 및 활성 링크 `aria-current="page"` 부여, 유틸리티 링크·로그아웃 버튼 `min-h-11` 적용
2. `booking-reminder/app/(auth)/login/page.tsx`
   - 로그인/회원가입 모드 전환 버튼 `aria-pressed` 및 `min-h-11` 적용
   - 오류 배너 `role="alert"`·`aria-live="polite"` 추가
   - 제출 버튼 `focus-visible` 포커스 링 복구, `min-h-11`, 로딩 중 `sr-only` 텍스트(`로그인 처리 중`) 추가
3. `booking-reminder/app/(dashboard)/reservations/page.tsx`
   - 히어로 액션 링크 2곳(`연동 & 사용 매뉴얼`, `발송 계정 설정`) `min-h-11` (44px) 적용

## 2. 작성자 선행 검증 결과
- `node scripts/apply-source-notice.mjs --check booking-reminder`: 고칠 곳 0개 (0번 규칙 고지 확인)
- `cd booking-reminder && npx tsc --noEmit --incremental false`: exit 0
- 정적 접근성/UI 검증 (`BOOKING_REMINDER_A11Y_PASS`): 11/11 PASS
- `git diff --check`: exit 0

## 3. 맥미니 검수 요청 항목
1. **소스/정적 독립 확인 (`eacab58b9`)**:
   - 위 3파일의 `aria-expanded`/`aria-controls`/`id="mobile-nav-menu"`, `<nav aria-label>` 4곳, `aria-current="page"`, `aria-pressed`, `role="alert"`, `sr-only`, `min-h-11` 반영 여부
   - 기존 인증(`signInAction`/`signOutAction`)·라우팅·데이터 조회 로직 무변경 확인
2. **실브라우저/375px/키보드/낭독 확인 (가능한 환경 기준, 미실행 시 `NOT_RUN` 구분)**:
   - `375px` 모바일 뷰: 햄버거 버튼·드롭다운 메뉴·히어로 버튼 44px 터치 영역 및 가로 넘침 0 확인
   - 키보드 `Tab`/`Shift+Tab`: 햄버거 버튼 및 로그인 제출 버튼 포커스 링 가시성 확인
   - 접근성 트리/스크린리더: 활성 메뉴 `aria-current="page"`, 모드 토글 `aria-pressed`, 오류 배너 `alert` 확인
3. **제약**: 운영 DB 쓰기·실제 메시지/이메일 발송·빌드·운영 배포·`push` 없음. 결과는 `.ai/results/` 또는 Master(`run:run_6e348395e1fe`)에 회신 부탁드립니다.
