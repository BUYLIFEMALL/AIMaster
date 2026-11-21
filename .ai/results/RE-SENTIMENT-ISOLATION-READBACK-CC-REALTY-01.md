# RE-SENTIMENT-ISOLATION-READBACK — 실거래 AI 조사 캐시 회원 격리 운영 읽기 확인

- CAT realty · ROLE CC-REALTY-01 · WORKSPACE D:\AIMaster · 2026-11-21
- 착수 알림: Master `msg_737e2120e261`(지시 없음 → 마스터 플랜 부동산 줄의 무비용 후보)
- 허용 경로: `real_estate_sales/docs/IMPROVEMENTS.md`, 이 파일
- 쓰기 0 · AI 호출 0 · 공공 API 호출 0 · 빌드/배포 0 · 비용 없음

## 왜 했나
`real_estate_sales/docs/IMPROVEMENTS.md` #10(AI 조사 캐시 회원 격리)이 「높음·미해결」로 남아 있었다. 같은 문서의 10-23 「정정」은 v1.12 마이그레이션(`supabase/migrations/20261017_district_sentiment_per_user_v1_12.sql`)과 코드(`src/lib/ai/sentiment.ts`) 기준으로 해결이라고 적었지만, 「운영 표가 0행이라 칸을 직접 확인하지 못했다」고 했다. 그래서 운영 표를 읽기 전용으로 확인했다.

## 확인 방법
운영 DB `esgxyikcnnvmlhygjkth`에 PostgREST GET만 사용(서버 키·공개 키, 값 출력 없음). 표 내용(`content`)은 읽지 않음.

## 결과
| 항목 | 결과 | 판정 |
|---|---|---|
| `user_id` 칸 | 있음(칸: id, sgg_nm, sentiment_date, content, created_at, user_id) | PASS |
| 전체 행 / `user_id` 빈 행 | 17 / 0 | PASS |
| 가장 오래된 `created_at` | 2026-11-03 10:27 UTC(30일 안 — 30일 정리와 모순 없음) | PASS |
| 공개(anon) 키 읽기 | 0행 | 참고(간접) |
| `user_id` 필수 여부 | 빈 값 허용 — 마이그레이션이 예전 무소유 행에 소유자를 붙이지 않으려고 의도한 설계 | 설계대로 |
| 코드 | 조회·upsert 모두 `user_id` 조건, `onConflict: user_id,sgg_nm,sentiment_date` | PASS(정적) |
| RLS 정책·고유 제약(`pg_policies`·`pg_constraint`) | 읽기 경로 없음 | NOT_RUN |

공개 키 0행만으로는 예전 「로그인 회원 누구나 SELECT」 정책이 지워졌다고 증명되지 않는다(anon은 그 정책에도 해당하지 않음). 정책 확인은 SQL 편집기 읽기 1회(`select policyname, cmd, qual from pg_policies where tablename='real_estate_district_sentiment';`) 또는 시험 계정 로그인 세션으로 남의 행 0행 대조가 필요하다.

## 함께 고친 문서
- #3 「페이지 나눔은 미해결」 → RE-B1(`ae0e35ce5`)로 이미 구현(`src/app/(dashboard)/listings/page.tsx` `PAGE_SIZE=50`·`?page=`). 표기만 정리.
- #10 머리에 「v1.12에서 해결 + 오늘 운영 읽기 결과 + 정책 미확인」을 덧붙임(원문 유지).

## 남은 것(선택)
- 정책 읽기 1회(위 SQL, 쓰기 아님) — 주인님 또는 SQL 권한 세션.
- `user_id NOT NULL` 강화는 운영 DB 변경이라 별도 승인 필요(지금 빈 행 0이라 급하지 않음).
