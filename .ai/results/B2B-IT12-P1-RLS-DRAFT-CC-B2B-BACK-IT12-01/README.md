# B2B-IT12-P1-RLS-DRAFT — 등급 표 직접 쓰기 정책 회수(P1 3단계) 초안

- 담당 CC-B2B-BACK-IT12-01(IT12-b2bbackend), 검수 CX-MASTER-01, 배정 Master `msg_d2b94ad9e78b`(2026-11-28)
- 격리 원본 IT12 `D:/PDS/_tmp/B2B-IT12-P1-RLS-DRAFT`, 제출 사본 `.ai/results/B2B-IT12-P1-RLS-DRAFT-CC-B2B-BACK-IT12-01/`(Master `msg_c35e9cd28be2`). 번호 배정·공용 저장소 수정·SQL 실행·DB 접속·설정 변경·실계정 접근은 하지 않았다.
- 쿠폰 표·적립 설정 표 정책은 이 초안에 넣지 않았다(별도 대기).

## 1. 바꾸는 것과 바꾸지 않는 것

| 구분 | 내용 |
|---|---|
| 바꾸는 것 | `public.mall_builder_customer_grades`의 정책 `mall_builder_customer_grades_write` 1개 삭제(0010, `for all using/with check is_store_staff(store_id)`) |
| 그대로 | 표·열·제약·트리거, 읽기 정책 `mall_builder_customer_grades_read`, 다른 표의 모든 정책, 등급 표 grant, 모든 함수 본문과 실행 권한 |
| 읽기 | 그대로다. 지운 정책은 `for all`이라 select에도 걸렸지만 조건이 `is_store_staff` 하나뿐이었다. 남는 읽기 정책은 `is_store_staff` 또는 공개 몰이라, 보이는 행은 늘지도 줄지도 않는다(시나리오 B1·R1: 8역할 × 3몰) |
| 직접 쓰기 | 대표를 포함한 모든 authenticated·anon이 막힌다. insert·upsert는 42501 오류, update·delete는 0행(오류 없음) |

## 2. 그대로 동작하는 서버 경로(모두 정의자 함수)

| 경로 | 함수(마지막 정의) | 권한 검사 |
|---|---|---|
| 등급 만들기·고치기 | `mall_builder_grade_save`(0057c) | `staff_can(store,'customers')` |
| 등급 지우기 | `mall_builder_grade_delete`(0057) | `staff_can(…,'customers')` |
| 유저 등급 바꾸기 | `mall_builder_customer_set_grade`(0057) | `staff_can(…,'customers')`(쓰는 곳은 유저 표) |
| 등급별 적립률 저장 | `mall_builder_grade_point_rates_save`(0118) | `staff_can(…,'customers')` |
| 몰 설정 복사(등급) | `mall_builder_copy_store_setup`(0051) | 두 몰 모두 대표 |
| 몰 생성 기본 등급 | 트리거 `mall_builder_stores_default_grades`(0010, 정의자) → `mall_builder_default_grades`(호출자 권한이지만 정의자 트리거와 마이그레이션 시점에서만 부름) | — |

- 이 경로들이 정책을 거치지 않는 근거: 함수 소유자가 표 소유자(또는 슈퍼유저·RLS 우회)이고, 표에 force RLS가 꺼져 있다.
- 회수 SQL의 사전 검사가 이 조건을 하나라도 어기면 적용 전에 멈춘다.
- 앱 확인 결과, 직접 쓰기는 v1.18 후보 src(a4a40acf)와 현재 저장소 src 모두 0곳이다.
- v1.17 기준 src(f92a3903)에는 `src/lib/benefit-actions.ts:55`의 직접 update가 1곳 있다(적립률). 이것이 아래 4절 복귀 순서의 근거다.

## 3. 선행 조건

### 로컬(시험 DB)
- v2 기준: `baseline/migrations-prereq.json`의 include 114개만 이름·지문으로 고정해 적용한 빈 일회성 DB(`qa_ap_p1rev`)를 쓴다.
  - 0043·0051·0057·0057c·0079·0118이 포함된다.
  - 0083·0113·0114는 제외한다. 이유와 운영과의 차이는 `baseline/BASIS.md`에 있다.
  - v1은 0118 이하를 모두 적용했다.
- 실행: `node <이 폴더>/check-p1-revoke-local.mjs --db [--cand <0118 후보 사본 폴더>]` (IT12 기본 후보 사본 `D:/PDS/_tmp/B2B-IT12-0118-PRODUCTION-APP-CANDIDATE`)
  - 0118 실행기와 같은 안전 장치를 쓴다: 로컬 Docker `aww-pg-test`, 없는 DB만 만들기, 표식이 맞을 때만 지우기.
- 순서
  1. ~0118 적용
  2. 시나리오 1(회수 전 기준값·대조군)
  3. 회수
  4. 회수 재적용
  5. 시나리오 2
  6. 되돌리기
  7. 되돌리기 재적용

### 운영
1. 앱이 v1.18(`dpl_54qyBQfPaG5ZQAs8ShBhPPhXJ6kw`) 이상이어야 한다. **2026-11-28 전환 완료.**
   - 읽기 검수: v1.18 표시 확인. 역할별 등급 화면은 확인용 권한 계정이 없어 미확인이다.
2. `sql/precheck-readonly.sql`을 읽기 전용으로 실행해 p1~p3·p5·p6이 모두 ok인지 본다.
   - 확인 항목: 0043·0057c·0118 운영 적용, RLS 켜짐·force 꺼짐, 쓰는 함수가 정의자이고 RLS 우회.
   - p4는 정책 2개, p7·p8은 지문을 기록해 둔다.
3. 로컬 `--db` 검사 전부 통과, GT1 격리 검수, Master 번호 배정과 순번.
4. 적용 뒤에는 precheck를 다시 실행한다.
   - p4는 읽기 1개만 남아야 한다.
   - p7·p8은 적용 전과 같은 지문이어야 한다.

## 4. 복귀 범위와 순서

- **복귀 SQL:** `sql/rollback-customer-grades-write.sql`
  - 0010 정책을 같은 내용으로 다시 만든다. 이미 있으면 바꾸지 않는다.
  - 되돌리는 범위는 정책 1개뿐이다.
- **앱을 v1.17 이하로 되돌려야 할 때:** 복귀 SQL을 **먼저** 적용하고, 그다음 앱을 되돌린다.
  - 반대로 하면 v1.17의 적립률 저장이 오류 없이 0행이 된다. 저장했다고 나오지만 바뀌지 않는다.
- **v1.18을 유지할 때:** 복귀 SQL만 적용해도 앱은 그대로 동작한다. 직접 쓰기 길이 다시 열릴 뿐이다.
- **데이터:** 회수와 복귀 모두 행을 바꾸지 않는다. 데이터 복구는 필요 없다.

## 5. 0118 시나리오 E1·E1v 개정안

- 현재 `scripts/scenario-0118-grade-point-rates.sql`의 E1은 "3단계 전이라 c1의 직접 update가 동작한다"를 확인한다.
- 회수 뒤 DB에서 이 시나리오를 돌리면 E1이 실패한다. 0행이 되어 0으로 나누기 오류가 나기 때문이다.
- 다만 `check-0118-local.mjs`는 0118까지만 적용하므로, 회수 마이그레이션이 0118 뒤 번호라면 영향이 없다.
- 개정할 때는 E 절을 다음 내용으로 바꾼다. 이 초안의 시나리오 2 E1·E1v와 같고, 공용 파일은 아직 고치지 않았다.

```sql
-- E 3단계(직접 쓰기 정책 회수) 뒤: customers 직원의 직접 적립률 update는 0행, 값 그대로
select pg_temp.as_user('c1'); set role authenticated;
with u as (update mall_builder_customer_grades set point_rate = 2 where id = :'g_vip' returning 1)
select 'E1' t, 1 / ((select count(*) from u) = 0)::int ok;
reset role;
select 'E1v' t, 1 / (pg_temp.rates() = '일반=0.0,사업자=50.0,VIP=12.3')::int ok;
```

- 이 개정판은 회수를 적용한 DB에서만 통과한다. 그래서 0118 실행기가 회수 마이그레이션까지 적용하도록 바뀔 때 같이 바꾼다.

## 6. 파일

| 파일 | 역할 |
|---|---|
| `sql/revoke-customer-grades-write.sql` | 회수. 사전 검사 6개 → `drop policy if exists` 1문장 → 사후 검사 |
| `sql/rollback-customer-grades-write.sql` | 복귀. 0010 정책 재생성(없을 때만)과 내용 검사 |
| `sql/precheck-readonly.sql` | 회수 전후 읽기 전용 점검 p1~p8 |
| `scenario/scenario-p1-1-before.sql` | 준비 데이터, 도우미 스키마 `qa_p1`, 회수 전 기준값(B0·B1), 대조군(B2: 권한 없는 직원 f2도 회수 전엔 직접 update 가능 / B3·B4) |
| `scenario/scenario-p1-2-after.sql` | R0~R1(정책·읽기 그대로), W1~W8·Wv(8역할 직접 쓰기 4종 거부, 표 그대로), E1·E1v, D1~D12(정의자 경로·권한 검사 그대로), Z1 |
| `check-p1-revoke-local.mjs` | 정적 S1~S8. `--db`를 주면 R1~R7 |
| `baseline/migrations-prereq.json` | v2 시험 기준. include 114개, exclude 3개와 이유, 파일별 sha256 |
| `baseline/BASIS.md` | 제외 이유, 기존 0118 격리 기준과의 차이, 시험 DB 가정과 운영의 차이 및 권한 결과 영향 |
| `evidence/` | v1 실행기와 v1·v2 정적 결과(보존) |
| `SHA256SUMS` | 위 파일 지문 |

## 7. 검사 결과(2026-11-29)

- **정적 검사:** 9/9 통과(`node check-p1-revoke-local.mjs`). DB 접속은 없다.
  - S1: 바꾸는 문장은 정책 drop 1개뿐
  - S2: 복귀 정책이 0010과 같음
  - S3: 최상위 트랜잭션 문장 없음
  - S4: 등급 표 정책을 만든 마이그레이션은 0010뿐
  - S5: v1.18 후보·현재 src의 직접 쓰기 0곳
  - S6: 마이그레이션의 등급 표 쓰기 8곳이 모두 정의자 함수 안(허용 예외 1곳)
  - S7: 등급 관리 함수 4개 모두 `staff_can 'customers'` 검사
  - S8: 시나리오 36항목
- **DB 검사(R1~R7)와 시나리오:** NOT_RUN. 배정이 초안까지라 실행하지 않았다.

## 8. 남은 위험·미확인

- 시나리오는 실행 전이다. 준비 데이터의 유저 행 insert와 `copy_store_setup`의 비공개 몰 처리 등은 처음 실행할 때 고칠 수 있다.
- D12(몰 생성 트리거)는 카탈로그만 확인한다. 몰 생성 RPC가 관리자 전용(0058)이라 이 시나리오에서는 실제로 부르지 않는다.
- 운영 함수 소유자와 표 소유자가 같은지는 운영 precheck p5로만 알 수 있다. Supabase 기본은 둘 다 `postgres`다.
- 서비스 역할(service_role)은 RLS를 우회하므로 이 회수와 관계없다. 서버 코드의 service_role 직접 쓰기도 src 검색에서 0곳이었다.
