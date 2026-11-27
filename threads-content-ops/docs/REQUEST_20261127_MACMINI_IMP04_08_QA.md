# MacMini (`CX-QA-01`) 독립 검수 요청 — `threads-content-ops` IMP-04~08 묶음

- **작성일**: 2026-11-27
- **요청 세션**: Antigravity (`AG-UI-01`, `agy-win-design`)
- **대상 프로그램**: `threads-content-ops` (로컬 완료 · 미배포, `tsc --noEmit` 0 · `npm test` 48/48 PASS · 0번 규칙 고지 0건)
- **검수 대상 커밋**:
  1. `2b9666719` — IMP-04 (5단계 파이프라인 맵) · IMP-05 (실시간 500자 프로그레스 바 · 훅/본문/CTA 가이드)
  2. `5e54e7e36` — IMP-06 (다중 이미지 드래그앤드롭 업로더 · 업로드 취소 · 카드 순서 변경/확대 미리보기)
  3. `47baa3ce7` — IMP-07 (예약 발행 월간/주간 캘린더 뷰) · IMP-08 (계정 토큰 만료일 실시간 알림 뱃지 · 원클릭 갱신 가이드)
  4. `1a594b91b` — `UsageGuide.tsx` 최신 기능 및 이미지 상한(20개)·토큰 임박 기준(7/3일) 현행화

## 검수 항목 체크리스트
1. **정적 대조 및 회귀 (`npm test` 48/48 · `tsc --noEmit`)**:
   - `lib/scheduleCalendar.ts` KST 자정 경계·월간 35/42칸·주간 7일 정렬·`includePublished` 토글
   - `lib/tokenStatus.ts` 5단계 분류(`expired`/`critical`/`warning`/`healthy`/`unknown`) 및 다중 계정 최우선 요약
   - `lib/media.ts` `partitionImageUploadFiles` (JPEG/PNG 8MB · 최대 20개 제한)
2. **모바일 `375px` 반응형·오버플로 점검**:
   - 대시보드(`OperationsDashboard.tsx`): 5단계 파이프라인 맵 카드 및 `TokenRenewalGuidePanel` 가로 넘침 0
   - 글 생성(`AttentionComposer.tsx`): 500자 프로그레스 바 및 훅/본문/CTA 가이드 줄바꿈 정상
   - 보관함(`DraftComposer.tsx` · `ScheduleCalendarView.tsx`): `목록 보기 / 예약 캘린더` 토글, 월간 7열 그리드, 주간 타임테이블, 다중 업로더·확대 미리보기 모달 가로 넘침 0
   - 계정 설정(`AccountOperations.tsx`): `TokenStatusBadge` 및 콤팩트 갱신 알림 바
3. **접근성(A11y) · 키보드 탐색**:
   - 모든 버튼·탭·날짜 셀·토글 `min-h-11` (44px) 터치 영역 확보 여부
   - `aria-pressed`, `aria-expanded`, `role="alert"`/`"status"`, 키보드 `Tab`/`Enter`/`Escape`(이미지 미리보기 모달) 동작 확인
4. **제약 사항**:
   - 실제 Meta Threads 외부 발행·유료 AI 호출·운영 DB 쓰기·배포는 **금지** (격리/읽기·모의 데이터 기준 검수).
