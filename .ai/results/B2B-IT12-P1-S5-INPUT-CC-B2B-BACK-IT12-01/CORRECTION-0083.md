# P1 v3 기준 문구 정정 — 0083 운영 적용 이력(방법 1)

- 결정: Master `msg_72a24f9ab38d`(2026-11-30). 방법 1로 확정했습니다. 고정 SHA 원본은 유지하고, 정정은 이 파일에만 둡니다.
- 고치지 않는 원본
  - `.ai/results/B2B-IT12-P1-RLS-DRAFT-CC-B2B-BACK-IT12-01/`(v3)
  - `SHA256SUMS` `b066e9ef06002805f052bb0fffe5c2d7b3e9a57d78b4b7ebbb779736c94f4e50`

## 정정할 곳과 바른 내용

| 원본 위치 | 원본 문구 | 정정 |
|---|---|---|
| `baseline/BASIS.md` 1절 제외 표 0083 행 「운영 상태」 | 미적용. Master 기록: runbook 5/5, 운영 적용 승인 대기 | **운영 적용 완료.** version `20261129065806`(이름 `mall_builder_0083_hq_templates`), 사전 검사 11/11, 읽기 검증 15/15(보고값) |
| `baseline/BASIS.md` 3절 표 「0083·0113·0114 없음」 행의 운영 칸 | 0083 미적용 | 0083 적용 완료, 0113·0114 제외 |
| `baseline/migrations-prereq.json` `exclude[0].reason` | 운영 미적용(…승인 대기)… | 운영 적용 완료(위 version). 그래도 P1 시험 기준에서 빼는 이유는 그대로입니다. 판정 대상 객체를 건드리지 않기 때문입니다(S10·S11). |

## 판정이 바뀌지 않는 이유

- 운영에 적용한 0083의 고정 SHA는 `2cf46661f30aa6624636e543dfc337466c322d6072757327432b1954fdc2945f`입니다. P1 `exclude[0].sha256`과 같습니다. 즉 같은 파일입니다.
- S10·S11(오늘 다시 실행해 12/12)의 결과는 다음과 같습니다.
  - 0083은 등급 표, 직원 표, 판정 대상 함수 10개를 만들거나 바꾸지 않습니다.
  - 0083을 넣은 기준과 뺀 기준에서 판정 대상의 마지막 정의가 같습니다.
- 회수 SQL의 정책 검사는 `tablename = 'mall_builder_customer_grades'`로만 셉니다. 그래서 0083의 hq 정책 2개는 섞이지 않습니다.
- 0083은 `mall_builder_is_store_staff`를 읽기만 합니다. P1은 함수를 바꾸지 않습니다(R1이 확인할 항목).
- 자세한 대조는 `.ai/results/B2B-IT12-0083-STATIC-REVIEW-CC-B2B-BACK-IT12-01.md`를 보십시오.

## 근거 참조

| 근거 | 내용 | 직접 확인 |
|---|---|---|
| `.ai/master-status.json` `B2B-IT12-E12-0083-PRODUCTION-APPLY` | 적용 완료, ref `esgxyikcnnvmlhygjkth`, 사전 11/11, version `20261129065806`, 15/15, 고정 SHA | 읽음 |
| Master 회신 `msg_5def99838044`, `msg_4db41e58f526` | 운영 적용 결과 | **원문 확인 못 함.** Orca 받은편지함은 최근 20개만 보여 주고, IT12 대화 기록에도 없습니다. |
| 커밋 `ccfa561e6`(IT12 프런트, 2026-11-29 17:25) | `msg_4db41e58f526`을 옮겨 적은 표: precheck 11/11, version, verify 15/15 | 읽음(옮겨 적은 2차 기록) |
| `.ai/results/B2B-IT12-E12-0083-APPLY-RUNBOOK-CC-B2B-FRONT-IT12-01/` | runbook 5개. 지문 5/5 OK | 읽음 |
