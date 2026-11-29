# B2B 0083 정적 검토 — `task_911ee5d35cbb`(읽기 전용)

- 담당: CC-B2B-BACK-IT12-01(IT12-b2bbackend, `term_6929bc40…`, dispatch `ctx_e3384439a606`)
- 배정과 승인: Master `msg_d59c0b9a1dea`, 범위·파일 이름 승인 `msg_f9c692ad9a0d`(2026-11-30). 검수: Master
- 범위는 세 가지입니다.
  - 0083 고정 입력의 RLS 정책과 변경 범위
  - 운영 읽기 결과 15/15의 출처와 지문
  - P1/E12 경계
- 하지 않은 것: SQL 실행, `aww-pg-test`, Docker, DB, 운영 조회·쓰기, 공유 파일 수정
- 증거 폴더: `B2B-IT12-0083-STATIC-REVIEW-CC-B2B-BACK-IT12-01/`
  - `check-0083-static.mjs`: 파일 읽기만 하는 검사
  - `static-0083-20261130.txt`: 결과 9/9 통과
  - `SHA256SUMS`

## 1. 0083 고정 입력 — 지문과 apply 감싸기

| 항목 | 결과 | 근거 |
|---|---|---|
| 0083 원문 sha256(LF) | `2cf46661f30aa6624636e543dfc337466c322d6072757327432b1954fdc2945f`. 고정값, P1 exclude, 운영 기록과 같음 | K1 |
| runbook 5개 지문 | `SHA256SUMS.txt` 5/5 OK | `sha256sum -c` |
| `apply.sql`(`450b911c…`) 구조 | 앞: `begin`, `set local` 2개, 사전 검사 `do $pre$` 1개. 가운데: **0083 원문 그대로**(글자 단위 같음). 뒤: 적용 기록 1줄, `commit`. 사전 검사 블록 안에는 쓰는 문장이 0개 | K2·K2b |

## 2. 변경 범위와 RLS 정책

| 구분 | 0083이 하는 일 | 근거 |
|---|---|---|
| 표 | `mall_builder_hq_templates`, `mall_builder_hq_template_log`를 새로 만듦(`if not exists`) | K3 |
| 색인 | 고유 색인 `mall_builder_hq_templates_one_published` 1개 | K3 |
| RLS | 위 두 표에만 `enable row level security`. force RLS, 일괄 권한(default privileges), drop, alter policy, alter function은 0개 | K3 |
| 정책 | `mall_builder_hq_templates_read`, `mall_builder_hq_template_log_read` 2개. 둘 다 `for select to authenticated using (public.mall_builder_is_hq_admin())`. **쓰기 정책 0개**라서 쓰기는 definer 함수로만 가능 | K4 |
| 함수 | 13개(공개 8, 내부 5). 13개 모두 `search_path ''`. definer는 9개(공개 8과 내부 `hq_template_log`) | K3 |
| 실행 권한 | 공개 8개: PUBLIC·anon에서 회수하고 authenticated에 허용. 내부 5개: PUBLIC·anon·authenticated 모두 회수 | K4b |
| 기존 객체 | 기존 표·함수·정책을 바꾸는 문장 0개. 다른 마이그레이션 116개에 같은 함수·표 이름 0개. 그래서 `create or replace`가 기존 함수를 덮지 않음 | K3·K3b |
| 본사 관리자 판정 | `is_hq_admin()`: `profiles.is_admin` 칸이 있고 참일 때만 참. 칸이 없으면 거짓(fail-closed) | 원문 51~60행 |

`verify.sql` 1~15번은 위 항목과 하나씩 맞습니다. 정책 2개(3번), 공개·내부 함수 수(5·6번), `search_path`(7번), definer(8번), 실행 권한(9~12번)이 그렇습니다.

## 3. 운영 15/15의 출처와 지문

| 출처 | 내용 | 확인 정도 |
|---|---|---|
| `verify.sql`(`42dd11cf…`) | 판정 1~15번, 16번 「전체」, 17번 version 기록. 엄격 판정은 16번이 15/15일 때 | 읽음. 파일 지문 OK |
| `verify.sql` 13번 md5 기준값 `9c4263b8a3714e95be6aa24d4b7f7784` | 0083 원문에서 함수 본문 13개를 꺼내 **C(바이트) 정렬**로 `|`로 이으면 같은 값이 나옴. 기호를 무시하는 정렬에서는 `4ee01f1b…`로 다름 | K5 통과. 기준값이 고정 원문에서 나온 것임을 확인함 |
| `.ai/master-status.json` `B2B-IT12-E12-0083-PRODUCTION-APPLY` | done. ref `esgxyikcnnvmlhygjkth`, 사전 11/11, version `20261129065806`, 15/15, 고정 SHA | 읽음(Master 기록) |
| 커밋 `ccfa561e6`(IT12 프런트) | `msg_4db41e58f526`을 옮겨 적음: precheck 11/11, version과 이름, verify 15/15, 재적용 없음 | 읽음(2차 기록) |
| Master 회신 `msg_5def99838044`, `msg_4db41e58f526` 원문 | — | **미확인.** 받은편지함 조회는 최근 20개만 나오고, IT12 대화 기록에도 없음 |
| 15/15 원래 응답(편집기 결과 표 1~17행) | — | **미확인.** 디스크와 저장소에 결과 표 원본이나 그 지문이 없음 |

## 4. P1/E12 경계

| 경계 | 결과 |
|---|---|
| 0083 → P1 대상 | 등급 표, 직원 표, `staff_can`, `is_store_owner`, 등급 함수들을 언급하는 곳이 0회(K6) |
| 0083 → P2 대상 | `mall_builder_coupons`, `mall_builder_point_settings`를 언급하는 곳이 0회(K6) |
| 0083의 읽기 의존 | `mall_builder_is_store_staff`(템플릿 원본 몰 확인, 316행), `mall_builder_stores`(외래 키), `profiles.is_admin`, `auth.uid()`. 모두 만들거나 바꾸지 않음 |
| P1 → 0083 | P1 회수 SQL의 정책 검사는 등급 표로만 범위를 좁혀 셈. hq 정책은 섞이지 않음. P1은 함수를 바꾸지 않으므로 `is_store_staff` 동작도 그대로(R1에서 확인할 항목) |
| P1 시험 기준 | 0083은 제외. 운영에는 적용됨. 판정 영향 없음(P1 S10·S11). 문구는 `B2B-IT12-P1-S5-INPUT-CC-B2B-BACK-IT12-01/CORRECTION-0083.md`에서 정정 |
| 번호 | 0083은 이미 version `20261129065806`. P1 후보 0119, P2 후보 0120은 그 뒤 순서라 충돌 없음(예약 아님) |
| E12 앱 화면 | 이번 범위 밖. 운영 앱에 E12 화면이 있는지, A/B 화면 인수는 프런트 담당과 Master의 다음 할 일 |

## 5. 미확인 항목

1. 15/15 원래 응답 표와 그 지문. 3절에 적은 대로 2차 기록만 있습니다.
2. `msg_5def99838044`, `msg_4db41e58f526` 원문.
3. 운영 DB의 정렬 규칙. 13번은 `order by sig`이고, 기준값은 C 정렬일 때만 맞습니다. 15/15 보고가 맞다면 운영 정렬이 이 13개 서명을 C 정렬과 같은 순서로 놓았다는 뜻입니다. 이것은 읽기로 추정한 것이고 직접 확인하지 않았습니다.
4. 적용 뒤 변화. 15번 「자료 0줄」과 14번 「기록 1줄」은 적용 직후의 값입니다. 지금 운영 값은 조회하지 않았습니다.
5. `profiles.is_admin=true` 계정 수. 본사 관리자가 몇 명인지는 운영 조회가 필요해서 하지 않았습니다.

## 6. 결론

- 0083 고정 입력은 새 표 2개, 읽기 정책 2개, 함수 13개, 색인 1개만 만듭니다. 기존 객체는 바꾸지 않습니다.
- RLS는 읽기를 본사 관리자로만 열고, 쓰기는 definer 함수 경로로만 엽니다.
- `apply.sql`은 이 원문을 그대로 감쌌습니다.
- P1·P2와 겹치는 곳은 없고, 읽기 의존 `is_store_staff` 하나만 있습니다.
- 15/15는 검증 스크립트와 기준값까지는 원문과 이어지는 것을 확인했습니다. 실행 결과 원본은 미확인입니다.
