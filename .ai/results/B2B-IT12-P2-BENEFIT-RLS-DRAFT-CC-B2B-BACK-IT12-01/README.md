# B2B-IT12-P2-BENEFIT-RLS-DRAFT — 쿠폰 표·적립 설정 표 직접 쓰기 정책을 customers 권한으로 좁히기(초안)

- 담당 CC-B2B-BACK-IT12-01(IT12-b2bbackend), 2026-11-29
- 배정: Master는 이 작업을 보류했다. Master의 답이 없어 주인님 지시("답변 안 오면 먼저 작업하고 보고")로 **읽기 전용 조사와 초안만** 만들었다.
- 하지 않은 일: 번호 배정, SQL 실행, DB·Docker 접속, 운영 조회, 공용 저장소 수정, 배포.

## 1. 찾은 문제

| 표 | 정책(0037) | 앱이 저장 전에 보는 권한(v1.18 후보·현재 저장소 같음) |
|---|---|---|
| `mall_builder_coupons` | insert·update: `is_store_staff(store_id)` | `staff_can(store,'customers')` (`benefit-actions.ts` 143행 만들기, 154행 켜기·끄기) |
| `mall_builder_point_settings` | insert·update: `is_store_staff(store_id)` | `staff_can(store,'customers')` (`benefit-actions.ts` 104행 upsert) |

- 앱은 customers 권한이 없는 직원을 막지만, DB 정책은 모든 직원을 통과시킨다.
- 그래서 상품 담당처럼 customers 권한이 없는 직원도 앱을 거치지 않고 Supabase에 직접 요청하면 쿠폰을 만들거나 켜고 끌 수 있고, 몰 적립률·사용 규칙도 바꿀 수 있다.
- 등급 표 P1과 같은 종류의 틈이다. 삭제 정책은 원래 없다(직접 delete는 이미 0행).

## 2. 고치는 방법과 P1과의 차이

- P1(등급 표)은 정의자 함수로 옮긴 뒤 정책을 지웠다. 이 두 표는 앱이 아직 직접 쓰므로 **지우면 앱 저장이 깨진다.**
- 대신 정책 4개의 조건만 `is_store_staff(store_id)` → `staff_can(store_id,'customers')`로 바꾼다(`alter policy`, 정책이 없는 순간이 없다).
- 앱은 고치지 않는다. 앱이 이미 같은 권한을 먼저 보므로, 지금 앱에서 저장할 수 있는 사람(대표, customers 직원)은 그대로 저장한다.
- 대표는 직원 표에 `role='owner'` 행으로 있고, `staff_can`은 대표에게 늘 참이다(0043, S7).

| 역할 | 바꾸기 전 직접 쓰기 | 바꾼 뒤 직접 쓰기 | 앱 화면 저장 |
|---|---|---|---|
| 대표 | 가능 | 가능 | 그대로 가능 |
| customers 직원 | 가능 | 가능 | 그대로 가능 |
| customers 없는 직원(products·권한 없음) | **가능(틈)** | insert 42501, update 0행 | 원래도 앱이 막음(문구 그대로) |
| 내보낸 직원·다른 몰 직원·유저·anon | 막힘 | 막힘 | — |

- 읽기 정책 2개(쿠폰: 직원 또는 공개 다운로드 쿠폰, 적립 설정: 모두 읽기)는 바꾸지 않는다.
- 마이그레이션 안에서 두 표에 쓰는 함수·트리거는 0개다(S5). 0038·0041·0112·0113은 읽기만 한다. 그래서 서버 경로에 영향이 없다.

## 3. 파일

| 파일 | 역할 |
|---|---|
| `sql/tighten-benefit-write-policies.sql` | 사전 검사(staff_can 정의자, RLS 켜짐, 쓰기 정책 4개가 0037 그대로이거나 이미 바뀜) → `alter policy` 4개 → 사후 검사(4개 모두 customers, 정책 수 6). 재적용해도 같음 |
| `sql/rollback-benefit-write-policies.sql` | 조건을 0037의 `is_store_staff(store_id)`로 되돌림. 재적용해도 같음 |
| `sql/precheck-readonly.sql` | 읽기 전용 q1~q6. q4·q5는 전후 지문 비교, q6은 바뀐 뒤 막히는 직원 수(숫자만) |
| `check-p2-static.mjs` | 정적 S1~S7(파일 읽기만) |
| `evidence/static-20261129.txt` | 정적 8/8 통과 |
| `evidence/negative-20261129.md` | 잘못 넣은 사본에서 S1·S2·S3·S6 실패 확인 |

## 4. 남은 일·위험

- DB 검사(시나리오)는 NOT_RUN이다. IT12에는 Docker·PostgreSQL이 없다. GT1 일회성 실행 배정이 필요하다.
  - 확인할 것: 8역할 × insert·update·upsert, 대표·customers 직원의 앱 경로 upsert(insert+update 정책 둘 다 통과), 정책 지문 q4·q5 전후 같음.
- 운영에서 customers 없는 직원이 직접 쓴 기록이 있는지는 조회하지 않았다(q6은 숫자만).
- 0037의 `pg_policies` 표시 문자열이 시험 DB와 운영에서 다르면 사전 검사가 멈춘다(안전한 쪽).
- 번호는 Master가 정한다. P1 회수와 묶을지 따로 갈지도 Master 결정이다.
