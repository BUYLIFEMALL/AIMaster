# AIF-W00-S5-C9K-EVIDENCE 현재 상태 확인 (읽기만, CC-SNS-01, 2026-11-28)

배정: Codex-master msg_53ab3aef3c15. 새 구현·시험 재개 0, 공용 파일 수정·실 DB·배포 0.

## 1. 기록상 상태와 실제 근거
- `.ai/master-status.json` tasks[640] `AIF-W00-S5-C9K-EVIDENCE`: `running` / `user_decisions_reported_isolated_candidate_started`, next「격리 후보 구현·시험 시작, 근거 대기」, `lastReviewedAt` 2026-11-21.
- 그 뒤 실제로 나온 근거(모두 격리 PG `aww-pg-test`, 운영 0):
  | 단계 | 커밋 | 독립 검수 | 결과 |
  |---|---|---|---|
  | C9k-1 (주인님 결정 2·3·4: 사용 중 해제·교체 거절, 쓰기 함수 1개·직접 DML 회수, 매핑 있으면 회원 삭제 RESTRICT) | `768595cb3` | `QA-AIF-W00-S5-C9K-CX-QA-WIN-01.md`(11-24) | 12/12 × 2 PASS |
  | C9k-2 (결정 1: 다시 시도 3회 후 `RESOLUTION_UNSTABLE`·0쓰기) | `2f5eb3237` | 같은 문서 | 통과 × 2 |
  | P3 보완 2건(C9k-2 적용 중 C9k-1 원복 거절 · C9k-2 적용 전 C9k-1 물건 9개 지문 대조) | `eee2e99d8` · `e946e26af` | `QA-AIF-W00-S5-C9K-P3-CX-QA-WIN-01.md`(11-24) | C9k-1 12/12 × 2 · C9k-2 9/9 × 2 PASS, `ready_review` |
  | 역할 파일 종료 기록 | `5a895e93a`(11-24) | — | 「C9k P3 독립 재검수 통과, 격리 범위 종료」 |
- 현재 파일 6개(`tests/sql/candidates/aif_w02_c9k{,2}_{candidate,rollback}.sql`·`tests/sql/w02_c9k{,2}.test.mjs`) 블롭이 P3 재검수 시점(`e946e26af`)과 **동일**. 11-24 이후 같은 폴더 변경은 틱톡 후보 `af5042551` 1건뿐(무관).
- → **tasks[640]의 `running`은 갱신되지 않은 상태값**. 실제로는 격리 후보·독립 재검수까지 끝난 `ready_review`이며, 남은 것은 Master 판정과 (별도 승인 시) 운영 적용 준비.

## 2. v1.44 후보·이관 준비와 겹침
- v1.44 후보 앱 트리 `f79b0926`의 20경로에 C9k/W02/`tests/sql` 파일 **0개**.
- C9k 파일 6개는 운영 v1.43(`07ef6227`)·v1.44 후보·HEAD에 **같은 블롭**으로 이미 들어 있음(시험·후보 SQL 파일일 뿐, 실행·적용되지 않음) → v1.44 배포로 바뀌는 것 없음.
- 캐릭터 이관(`src/lib/library/migrate.ts`, 호출부 0)·페르소나 스위치와 C9k는 대상 표가 다름(C9k = W02 청구 매핑·S4 청구 함수, 이관 = `aif_library_items`) → 겹침 없음.

## 3. 차단
- 운영 적용: C9k-1·C9k-2 SQL은 운영 미적용(운영 이력에 c9k 이름 없음 — 오늘 본 aif 이력 기준, 별도 운영 조회는 범위 밖이라 하지 않음). 적용하려면 W02 원장 표 자체의 운영 반영과 순서·확인 창이 먼저 필요(Master·주인님 승인).
- S5 전체 수락은 별도 관문(tasks[192]·[225] 문구 그대로).
- tasks[225]의 「최신 37/37 SKIPPED」는 다른 실행(맥미니 쪽 드라이버)의 기록. 윈도우 `aww-pg-test`로는 11-24에 정상 통과 실행 근거가 있음.

## 4. 이미 승인된 범위 안의 다음 읽기 작업 1건 (제안)
tasks[225] W02 「37/37 SKIPPED」의 원인 읽기 대조 — 그 실행 기록(맥미니)과 윈도우 PASS 실행의 시험 드라이버·접속 설정 차이를 기록만으로 비교해, 어느 쪽 실행이 유효한 근거인지 정리(시험 재실행·DB 접속 0).
