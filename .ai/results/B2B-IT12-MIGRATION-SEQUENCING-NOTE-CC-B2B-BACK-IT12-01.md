# B2B P1·P2 순서 메모(읽기 전용) — CC-B2B-BACK-IT12-01, 2026-11-29

- 배정: Master `msg_8caa7ec0e1b4`(접수 `msg_d225f02bd0cb`)
- 읽은 것: `mall-builder/supabase/migrations/` 목록, `git status`(명령 한 번에만 `-c safe.directory=*`, 설정 변경 없음), `.ai/master-status.json`, `.ai/FILE_OWNERSHIP.md`, `.ai/tasks`·`.ai/results`·`.ai/handoffs`의 번호 언급, IT12 격리 사본 `D:/PDS/_tmp/*`
- 하지 않은 일: 운영·DB 조회, SQL 실행, 초안 수정, 마이그레이션 생성·번호 예약, 계정 변경, 커밋, 적용, 배포
- 이 메모는 **로컬 근거**와 **나중에 승인받아 할 운영 작업**을 나누려고 쓴다. 번호는 제안일 뿐이고 예약하지 않는다.

## 1. 현재 번호 상태(저장소 HEAD `ccfa561e6`, 2026-11-29 17:25)

- 파일 117개. 같은 번호를 쓰는 파일은 없다.
- 접미사 번호 8개: 0045b, 0052b, 0053b, 0054b, 0054c, 0054d, 0056b, 0057c
- 마지막 번호: `0118_grade_point_rates_rpc.sql`

| 번호 | 저장소 파일 | 점유·예약 | 근거 |
|---|---|---|---|
| 0082 | 없음 | **E8 예약 게시**(CC-B2B-BACK-MAC-01) 번호로 보존 | master-status "E8 0082 별도", E12 상태 문서 7행 |
| 0083 | 있음(커밋 `01edc0636`, 잠정 번호) | E12 본사 템플릿. 운영 미적용, 승인 대기 | master-status·E12 runbook |
| 0084~0089 | 없음 | 점유 기록 없음 | 검색 0건 |
| 0110 | 없음 | **익명 권한 작업의 계획용 예약**(파일·SQL 없음) | `handoffs/B2B-BACKEND-MACMINI-20261128/HANDOFF.md:19`, master-status, `MASTER-20261122-ORCA-QA-RECONCILIATION.md:108` |
| 0113·0114 | 있음 | 운영 제외(v1.18 앱 호출 0곳) | P1 `baseline/BASIS.md` |
| 0117 | 없음 | **공급사 공지·리셀러 문의 후보**(CC-B2B-BACK-MAC-01, queued, "C6 뒤") | master-status task |
| 0119 이후 | 없음 | 점유·예약 기록 없음 | `.ai/FILE_OWNERSHIP.md`·tasks·results·handoffs, `mall-builder` 문서, IT12 격리 사본 모두 0건 |

### 공용 스테이징에서 본 것(손대지 않음)

```
D  mall-builder/supabase/migrations/0083_mall_builder_hq_templates.sql
D  mall-builder/supabase/migrations/0118_grade_point_rates_rpc.sql
?? mall-builder/supabase/migrations/0083_mall_builder_hq_templates.sql
?? mall-builder/supabase/migrations/0118_grade_point_rates_rpc.sql
```

- 두 파일이 인덱스에서는 "삭제"로 스테이징되어 있고, 작업 폴더에는 추적되지 않는 파일로 그대로 있다. 누가 `git rm --cached`를 한 것처럼 보인다.
- 이 상태로 누군가 커밋하면 저장소에서 0083·0118이 지워진다.
- P1·P2 실행기는 작업 폴더 파일을 읽으므로 지금 검사 결과에는 영향이 없다.
- 공용 스테이징 수동 수정은 금지 사항이라 그대로 두었다. Master 확인이 필요하다.

## 2. 번호 제안(예약 아님)

| 대상 | 제안 | 이유 |
|---|---|---|
| P1 등급 표 직접 쓰기 정책 회수 | **0119** | 0118(적립률 RPC) 뒤여야 한다. 앱 v1.18이 0118 함수를 쓰고, 회수 SQL 사전 검사도 0118 함수를 요구한다. 0084~0089나 0110처럼 빈 곳을 메우면 이름순으로 0118보다 앞에 놓여 순서 가정이 깨진다 |
| P2 쿠폰·적립 설정 쓰기 정책 좁히기 | **0120** | P1 다음 검수 순서(Master 결정: P1 → P2)와 맞춘다. P2는 0043(`staff_can`)·0037만 있으면 되므로, 번호로 P1에 의존하지는 않는다 |
| 하나로 묶을 때 | 0119 하나 | Master가 묶기로 하면 회수 SQL 두 개를 한 파일에 순서대로 넣는다. 사전·사후 검사는 각각 그대로 둔다 |

- 피하는 번호: 0082(E8), 0110(익명 권한 계획), 0117(공급사 공지 후보)
- 0119 이후를 쓰면 `scripts/check-0118-local.mjs`(0118 이하만 적용)의 결과가 바뀌지 않는다. P1 README 5절의 E1·E1v 개정은 0118 실행기가 0119까지 적용하도록 바뀔 때 같이 한다.
- Mac 쪽에서 0119·0120을 먼저 쓰게 되면 다음 빈 번호로 밀면 된다. 두 초안 모두 번호를 파일 안에 적지 않았다.

## 3. 남은 선행 조건(별도 승인 실행에서 할 것)

### 3-1. 이미 끝난 로컬 근거

| 묶음 | 위치 | 지문 | 로컬 근거 |
|---|---|---|---|
| P1 v3 | `.ai/results/B2B-IT12-P1-RLS-DRAFT-CC-B2B-BACK-IT12-01/` | 24/24, SHA256SUMS `b066e9ef06002805…` | 정적 S1~S11 12/12, mock docker T0~T3(정적 실패 시 docker 호출 0회) |
| P2 v2 | `.ai/results/B2B-IT12-P2-BENEFIT-RLS-DRAFT-v2-CC-B2B-BACK-IT12-01/` | 11/11, SHA256SUMS `ab1c6729f8455470…` | 정적 S1~S11 12/12, 모의 자료 9건, 변조 반례 N1~N5. Master가 정적 공백 보완을 수락(`msg_8caa7ec0e1b4`) |
| P2 v1 | `.ai/results/B2B-IT12-P2-BENEFIT-RLS-DRAFT-CC-B2B-BACK-IT12-01/` | 7/7 | 보존만 |

### 3-2. P1(등급 표) 남은 것

| # | 남은 것 | 종류 | 막고 있는 것 |
|---|---|---|---|
| P1-a | 독립 검수 `task_534d0a4e96b3` | 검수 | Mac GIF 검수 `task_44ff231d2c83`가 먼저 끝나야 함 |
| P1-b | GT1 일회성 `--db`(R1~R7, 시나리오 1·2) | 로컬 DB 실행 | Docker `aww-pg-test`가 있는 PC 필요. IT12에는 Docker·PostgreSQL이 없음. Master 배정 필요 |
| P1-c | 운영 `precheck-readonly.sql` p1~p8 | 운영 읽기 | 별도 승인. p1~p3·p5·p6 ok, p4 정책 2개, p7·p8 지문 기록 |
| P1-d | 번호 확정과 마이그레이션 파일 생성 | 저장소 쓰기 | Master 번호 배정(제안 0119) |
| P1-e | 운영 적용 → precheck 재실행(p4 읽기 1개, p7·p8 전과 같음) | 운영 쓰기 | 별도 승인 |
| P1-f | 0118 시나리오 E1·E1v 개정 | 공용 파일 | 0118 실행기가 회수 번호까지 적용하도록 바뀔 때만 |
| P1-g | 앱을 v1.17 이하로 되돌릴 일이 생기면 복귀 SQL을 **먼저** 적용 | 운영 절차 | 해당 시 |
| P1-h | 0083이 P1보다 먼저 운영에 적용되면 `baseline/BASIS.md`의 "0083 미적용" 가정을 다시 확인 | 문서 | 0083 승인 결과 |

### 3-3. P2(쿠폰·적립 설정) 남은 것

| # | 남은 것 | 종류 | 막고 있는 것 |
|---|---|---|---|
| P2-a | 독립 검수(실행 단계) | 검수 | P1 검수 뒤 순차 배정(Master 결정) |
| P2-b | **DB 시나리오와 로컬 실행기 초안** — 아직 없음 | 로컬 초안 | 별도 배정 필요. 확인할 것: 8역할 × insert·update·upsert, 대표·customers 직원의 앱 경로 upsert, q4·q5 전후 같음, 읽기 기준 블록 실제 통과 |
| P2-c | 기준 표시 문자열 실제 확인: 승인된 실행에서 precheck **q7 `qual_ok`를 먼저** 본다 | 로컬 DB 또는 운영 읽기 | false면 실제값으로 기준을 고정하고 다시 검수 |
| P2-d | 운영 precheck q1~q7(q6은 숫자만) | 운영 읽기 | 별도 승인 |
| P2-e | 번호 확정과 파일 생성(제안 0120), P1과 묶을지 결정 | 저장소 쓰기 | Master |
| P2-f | 운영 적용 → precheck 재실행 | 운영 쓰기 | 별도 승인 |

### 3-4. v1.18 앱 쪽 남은 것

| # | 남은 것 | 상태 |
|---|---|---|
| A-a | 운영 앱 v1.18(`dpl_54qyBQfPaG5ZQAs8ShBhPPhXJ6kw`) 유지 | 전환 완료. P1의 전제(앱이 등급 표에 직접 쓰지 않음)를 만족 |
| A-b | 운영 0118 함수 적용 여부 | P1 precheck p1에서 다시 확인 |
| A-c | 역할별 등급 화면 읽기(대표·customers 직원·products 직원·권한 없는 직원) | **미확인.** 아래 4절 |
| A-d | v1.18 후보 사본 | IT12 `D:/PDS/_tmp/B2B-IT12-0118-PRODUCTION-APP-CANDIDATE`에만 있음. CX-QA-01은 이 사본이 없어 P2 S6 후보 부분을 다시 돌리지 못했다. 다른 PC에서 검수하려면 사본 전달이나 `--cand` 지정이 필요 |

## 4. v1.18 등급 화면용 승인 시험 계정

- **찾지 못했다.** 상태판 task와 humanActions, 결과 문서에 승인된 샘플몰 대표나 시험 직원의 세션 기록이 없다.
- 2026-11-29에 확인한 ego-lite 계정은 샘플몰 운영사가 아니었다. "관리 권한 없음"이 떴다(`msg_cccc14e55d04`, 정상 거부).
- Master 지시(`msg_e7df86190bd6`)대로 미확인으로 두고, 계정이나 권한은 새로 만들지 않는다.

## 5. 한 줄 정리

- 로컬 근거: P1 v3 정적, P2 v2 정적 — 완료
- 나중 작업: P1 검수 → GT1 `--db` → (P2 시나리오 초안 → P2 검수) → 운영 precheck → 번호(제안 0119·0120) → 적용 → 사후 precheck
- 확인이 필요한 일:
  - 공용 스테이징에서 0083·0118이 "삭제"로 스테이징된 상태
  - 등급 화면용 시험 계정이 없음
