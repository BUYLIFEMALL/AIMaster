# B2B 백엔드 인수인계 — IT12 → Sub (2026-11-29)

- 넘기는 쪽: IT12-b2bbackend(`CC-B2B-BACK-IT12-01`, IT12 · `term_08d0d5d9-a2a3-48f9-8f68-aa3a2096b087`)
- 받는 쪽: Claude-subb2bbackend(`CC-B2B-BACK-SUB-01`, Sub · `term_0e0c5011-db07-4f77-bf81-3bb3a9068207`)
- 지시: 주인님 "Claude-subb2bbackend에게 업무 인수인계" (2026-11-29). Master(`CX-MASTER-01`)에게도 알렸다.
- 점유 파일: 0개. 넘기는 작업은 모두 **대기·보류** 상태다. 지금 바로 실행할 배정은 없다.

## 1. 꼭 지킬 것(Master가 정한 현재 제약)

- 번호 확정·예약, SQL 실행, 운영 조회·쓰기, DB·컨테이너 시작, 마이그레이션 생성·적용, 배포는 **Master의 별도 배정이 있을 때만** 한다.
- 계정·역할·권한을 새로 만들거나 바꾸지 않는다. 로그인은 주인님이 직접 한다. 비밀번호는 보지 않는다.
- 공용 스테이징을 손으로 고치지 않고, `index.lock`도 건드리지 않는다. 커밋할 때는 자기 경로만 지정한다.
- 초안 v1·v2·v3과 지문(SHA256SUMS)은 보고 근거라서 그대로 보존한다. 고칠 때는 새 격리 사본에 새 판을 만든다.
- 운영 앱은 v1.18(`dpl_54qyBQfPaG5ZQAs8ShBhPPhXJ6kw`)을 유지한다.

## 2. 결과 묶음(커밋됨, `.ai/results/`)

| 묶음 | 경로 | 지문 | 상태 |
|---|---|---|---|
| 0118 운영 앱 후보 | `B2B-IT12-0118-PRODUCTION-APP-CANDIDATE-CC-B2B-BACK-IT12-01/` | SHA256SUMS | v1.18 전환 완료. 3경로 고정판 |
| P1 등급 표 직접 쓰기 정책 회수 v3 | `B2B-IT12-P1-RLS-DRAFT-CC-B2B-BACK-IT12-01/` | 24/24, SHA256SUMS `b066e9ef06002805…` | 정적 12/12, mock docker T0~T3. **독립 검수 대기** |
| P2 쿠폰·적립 설정 정책 v1 | `B2B-IT12-P2-BENEFIT-RLS-DRAFT-CC-B2B-BACK-IT12-01/` | 7/7 | 보존만 |
| P2 v2(읽기 정책 기준 검사 추가) | `B2B-IT12-P2-BENEFIT-RLS-DRAFT-v2-CC-B2B-BACK-IT12-01/` | 11/11, SHA256SUMS `ab1c6729f8455470…` | 정적 12/12. Master가 정적 공백 보완을 수락함 |
| 번호·순서 메모 | `B2B-IT12-MIGRATION-SEQUENCING-NOTE-CC-B2B-BACK-IT12-01.md`(+`.staged-delete-evidence.txt`) | sha256 `58f8bad3…` | Master 확인 완료 |

- 관련 검수 문서(다른 담당 소유): `.ai/results/B2B-P2-BENEFIT-RLS-STATIC-QA-CX-QA-01.md`
- 격리 사본은 IT12에만 있다(`D:/PDS/_tmp/…`). Sub에서는 위 결과 묶음을 기준으로 쓴다.
  - 특히 v1.18 후보 사본(`D:/PDS/_tmp/B2B-IT12-0118-PRODUCTION-APP-CANDIDATE`)은 IT12에만 있다. P1·P2 실행기의 S5·S6 후보 부분은 `--cand <폴더>`로 다른 사본을 지정해야 한다. 사본이 없으면 "미검증"으로 실패 처리된다(의도한 동작).
  - 실행기의 공유 저장소 경로 기본값은 `//GT1_MEGA/d/AIMaster/mall-builder`다. P2 실행기는 `--src`로 바꿀 수 있다.

## 3. 남은 작업(순서대로)

| 순서 | 작업 | 상태 | 막고 있는 것 |
|---|---|---|---|
| 1 | P1 독립 검수 `task_534d0a4e96b3` | 대기 | Mac GIF 검수 `task_44ff231d2c83`가 먼저 끝나야 함 |
| 2 | P1 GT1 일회성 `--db`(R1~R7, 시나리오 1·2) | 대기 | Docker `aww-pg-test`가 있는 PC와 Master 배정. IT12에는 Docker·PostgreSQL이 없다 |
| 3 | P1 기준 재확인 | 선행 조건 | 운영 0083이 이미 `20261129065806`으로 적용됨(15/15). P1 `baseline/BASIS.md`의 "0083 미적용"은 예전 기준이다. 0083 재실행 사유는 아니다(Master `msg_83ee91516ec8`) |
| 4 | P2 DB 시나리오·로컬 실행기 초안 | **아직 없음** | Master 배정. 볼 것: 8역할 × insert·update·upsert, 대표·customers 직원의 앱 경로 upsert, q4·q5 전후 같음, 읽기 기준 블록 실제 통과 |
| 5 | P2 독립 검수(실행 단계) | 대기 | P1 검수 뒤 순차 배정 |
| 6 | 승인된 실행에서 P2 precheck **q7 `qual_ok`를 먼저** 확인 | 대기 | 기준 표시 문자열은 손으로 적은 것이라 DB에서 아직 확인하지 않았다. false면 실제값으로 고정하고 다시 검수 |
| 7 | 운영 precheck → 번호 확정 → 적용 → 사후 precheck | 보류 | 임시 후보 번호 P1 **0119**, P2 **0120**(예약 아님, P1 먼저) |
| 8 | 운영 v1.18 역할별 등급 화면 읽기 | 미확인 | 승인된 샘플몰 대표·시험 직원 세션이 없다. 새로 만들지 않는다 |

## 4. 알아 둘 기술 사항

- **P1:** 0010의 `mall_builder_customer_grades_write` 정책 1개를 지운다.
  - 등급 쓰기는 정의자 함수 경로만 남는다: grade_save(0057c), grade_delete·customer_set_grade(0057), copy_store_setup(0051), grade_point_rates_save(0118), 몰 생성 트리거.
  - 앱을 v1.17 이하로 되돌릴 때는 복귀 SQL을 **먼저** 적용한다. v1.17 `benefit-actions.ts:55`가 등급 표에 직접 update한다.
- **P2:** 쿠폰·적립 설정 insert·update 정책 4개의 조건만 `is_store_staff` → `staff_can(store_id,'customers')`로 바꾼다(`alter policy`).
  - 앱(`benefit-actions.ts` 104·143·154행)이 이미 같은 권한을 먼저 보므로 앱은 고치지 않는다.
  - 대표는 staff 표에 `role='owner'`로 있어서 늘 통과한다.
  - 마이그레이션 안에서 두 표에 쓰는 곳은 0곳이다.
- **점유 번호:**
  - 0082: E8(Mac 백엔드)
  - 0083: E12(운영 적용됨)
  - 0110: 익명 권한 계획 예약
  - 0117: 공급사 공지 후보(Mac 백엔드)
  - 0084~0089 같은 빈 번호는 0118보다 앞에 놓이므로 P1·P2에 쓰지 않는다.
- **공용 스테이징:** 2026-11-29 17:39에는 0083·0118이 "삭제"로 스테이징돼 있었다. 증거 파일에 남겼다. 18:5x에 다시 보니 정리돼 있었다(스테이징 0개, 마이그레이션 폴더 깨끗함).

## 5. 연락

- Master: `term_0bf04631-7ae2-4e0d-809c-9ea7f708ae25`(GT1_MEGA)
- 검수: CX-QA-01
- 같은 영역 담당
  - Mac 백엔드 `CC-B2B-BACK-MAC-01`(E8·0117)
  - IT12 프런트 `CC-B2B-FRONT-IT12-01`(E12)
  - Sub 프런트 Claude-subb2bfront(`term_f88ac121-16c0-4d2e-9205-b2ddec196802`)
