# B2B-IT12-P2-BENEFIT-RLS-DRAFT v2 — 쿠폰 표·적립 설정 표 직접 쓰기 정책을 customers 권한으로 좁히기(초안)

- 담당 CC-B2B-BACK-IT12-01(IT12-b2bbackend), 2026-11-29
- v2 배정: Master `msg_962de7533c1d`(B2B-P2-RLS-READ-BASELINE-CORRECTION). 근거 검수 `.ai/results/B2B-P2-BENEFIT-RLS-STATIC-QA-CX-QA-01.md`의 "읽기 정책 기준선 보존 검사 FAIL — 검증 공백". v1(`D:/PDS/_tmp/B2B-IT12-P2-BENEFIT-RLS-DRAFT`, 제출 `.ai/results/B2B-IT12-P2-BENEFIT-RLS-DRAFT-CC-B2B-BACK-IT12-01/`)은 그대로 보존했다.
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
| `sql/precheck-readonly.sql` | 읽기 전용 q1~q7. q4·q5는 전후 지문 비교, q6은 바뀐 뒤 막히는 직원 수(숫자만), q7은 읽기 정책 기준 비교(v2) |
| `check-p2-static.mjs` | 정적 S1~S11(파일 읽기만) |
| `evidence/v1/static-20261129.txt` | v1 정적 8/8 통과(보존) |
| `evidence/v1/negative-20261129.md`·`evidence/v1/SHA256SUMS` | v1 반례와 v1 지문(보존) |
| `evidence/static-v2-20261129.txt`·`evidence/negative-v2-20261129.md`·`evidence/v1-to-v2.diff` | v2 정적 12/12, 반례 N1~N5, v1→v2 차이 |

## 4. 남은 일·위험

- DB 검사(시나리오)는 NOT_RUN이다. IT12에는 Docker·PostgreSQL이 없다. GT1 일회성 실행 배정이 필요하다.
  - 확인할 것: 8역할 × insert·update·upsert, 대표·customers 직원의 앱 경로 upsert(insert+update 정책 둘 다 통과), 정책 지문 q4·q5 전후 같음.
- 운영에서 customers 없는 직원이 직접 쓴 기록이 있는지는 조회하지 않았다(q6은 숫자만).
- 0037의 `pg_policies` 표시 문자열이 시험 DB와 운영에서 다르면 사전 검사가 멈춘다(안전한 쪽).
- 번호는 Master가 정한다. P1 회수와 묶을지 따로 갈지도 Master 결정이다.

## 5. v2 변경(읽기 정책 기준 검사)

- **고친 공백:** v1은 쓰기 정책 4개와 정책 총수 6만 확인했다. 읽기 정책 2개가 0037 기준 그대로인지는 자동으로 확인하지 않았다.
- **바꾸지 않은 것:** 쓰기 정책을 바꾸는 `alter policy` 4문장, 복귀 4문장, 읽기 정책 2개 자체. `evidence/v1-to-v2.diff`에서 `alter policy`·`using`·`with check` 줄의 변경은 0줄이다.

| 파일 | v2 변경 |
|---|---|
| `sql/tighten-benefit-write-policies.sql` | 읽기 기준 블록 `do $rb_pre$`(첫 alter 앞), `do $rb_post$`(끝) 추가 |
| `sql/rollback-benefit-write-policies.sql` | 같은 블록 `do $rb_pre$`·`do $rb_post$` 추가 |
| `sql/precheck-readonly.sql` | q7 추가: 읽기 정책마다 항목별 결과와 `ok` |
| `check-p2-static.mjs` | S8~S11 추가, `--src` 추가 |
| `README.md` | 이 절과 머리말 |

### 읽기 기준 블록이 보는 것(0037 기준)

| 정책 | 명령 | 종류 | 역할 | with_check | 조건(공백·`public.` 제거, 소문자) |
|---|---|---|---|---|---|
| `mall_builder_coupons_read` | SELECT | PERMISSIVE | `{public}` | 없음 | `(mall_builder_is_store_staff(store_id)or(is_activeand(issue_mode='download'::text)and((ends_atisnull)or(ends_at>now()))and(exists(select1frommall_builder_storesswhere((s.id=mall_builder_coupons.store_id)and(s.status='active'::text))))))` |
| `mall_builder_point_settings_read` | SELECT | PERMISSIVE | `{public}` | 없음 | `true` |

- 두 표의 SELECT 정책은 정확히 2개여야 하고, 두 표의 제한형(RESTRICTIVE) 정책은 0개여야 한다.
- 하나라도 다르면 `P2 읽기 정책 기준(0037) 불일치 — <회수 사전|회수 사후|복귀 사전|복귀 사후>: [정책] 항목=실제값;`으로 멈춘다. 그래서 어느 단계에서 어느 정책의 어느 항목이 기준과 다른지 바로 보인다.
- 괄호만 다르면 "괄호만 다름(표시 형식 차이일 수 있음, 검수 필요)"으로 따로 알리고, 그래도 멈춘다.
- 네 곳의 블록은 글자 하나까지 같다(S8). 기준 문자열은 0037 원문과 같은 조건임을 S9가 확인한다(괄호·형 변환·공백 무시).

### 정적 검사(v2)

- `node check-p2-static.mjs [--src <mall-builder>] [--cand <후보 사본>]` → **12/12 통과**(`evidence/static-v2-20261129.txt`)
  - S8: 기준 블록 4곳이 같고, 사전 블록은 첫 alter 앞, 사후 블록은 마지막 alter 뒤
  - S9: 기준 문자열과 0037 원문의 조건이 같고, 0037 읽기 정책이 for select·역할 지정 없음·허용형
  - S10: precheck q7이 같은 기준 문자열과 같은 정규화 식을 씀
  - S11: 판정 논리를 JS로 옮긴 모의 자료 9건 → 정상 1 통과, 어긋남 8 모두 멈춤(F1~F8)
- **반례(파일 변조 사본):** `evidence/negative-v2-20261129.md` N1~N5가 모두 실패(exit 1)
  - N1: 블록 하나만 다름
  - N2: 네 블록과 q7을 0037과 다른 기준으로 맞춤 → S9가 잡음
  - N3: 블록 삭제
  - N4: q7만 다름
  - N5: 사전 블록을 alter 뒤로 옮김

### v2 남은 위험

- **기준 표시 문자열은 DB에서 확인하지 않았다.** 기준 문자열은 PostgreSQL의 `pg_get_expr` 표시 규칙(괄호·`::text`·`EXISTS ( SELECT …`)을 따라 손으로 적은 것이다.
  - 실제 표시가 다르면 사전 검사가 멈춘다. 안전한 쪽이고, 실제값이 메시지에 나온다.
  - 적용 전 승인된 실행에서 precheck q7의 `qual_ok`를 먼저 보고, false면 실제값으로 기준을 고정한 뒤 다시 검수받는다.
- S11은 판정 논리를 JS로 옮겨 본 것이다. SQL 블록 자체를 실행한 것은 아니다.
