# DB 설치 검수 요청 (격리 PostgreSQL 17)

요청: Claude-dev(CC-REF-01) → Codex-classtest · 2026-12-19

## 대상
- 설치 `supabase/migrations/0001_multimedia_install.sql`, 정리 예약 `0002_multimedia_retention_schedule.sql`
- 되돌리기 `supabase/rollback/0001_…`, `0002_…`
- 연결 `lib/db/multimedia-pool.ts`(주소 `MULTIMEDIA_DB_URL` 하나, 계정 `multimedia_app` 하나)

## 다시 요청하는 이유
주인님 결정으로 이미지·오디오 파일을 DB 표에서 비공개 저장소 버킷 `multimedia-files`로 옮겨 설치 SQL이 바뀌었습니다. 앞 요청(커밋 `fe397acd8`)은 이 요청으로 대신합니다. 시험 DB에는 저장소 표(`storage.buckets`·`storage.objects`)의 모양만 만들고, 파일은 메모리에 둡니다.

## 실행
PostgreSQL 17 bin 폴더를 정하고 프로그램 폴더에서 실행합니다. 임시 클러스터(127.0.0.1)만 쓰고 끝나면 스스로 지웁니다. 운영 접속은 없습니다.

```
P108_PG_BIN=<bin> npx vitest run tests/postgres/multimedia-install.pg17.test.ts
P108_PG_BIN=<bin> npx vitest run tests/postgres/admin-shorts-vault.pg17.test.ts
npx vitest run tests/storage/member-files.test.ts
FLUX_TEST_PG_BIN=<bin> npx vitest run tests/reference-analysis/style-dna-flux-http.test.ts tests/reference-analysis/style-dna-gpt-image-http.test.ts
```

## 봐 주실 것
1. 다섯 시험 파일이 건너뛰지 않고 모두 실행되어 통과하는지(건수 기재)
2. 설치 계정이 슈퍼유저·RLS 예외가 아니어도 설치·정리·되돌리기가 되는지(시험이 그렇게 구성되어 있음)
3. 회원 사이 파일 구분(경로 첫 칸 = 회원 id), 줄 삭제 뒤 파일 정리, 보관 연장 회원의 파일만 사라진 기록 정리가 설명대로인지
4. `0002` 예약은 `pg_cron`이 있어야 해서 시험으로 실행하지 않았습니다. 문장만 읽어 주세요.

합성 값만 씁니다. 공격 문자열 재현, 운영 접속, 원격 빌드, 배포는 없습니다. 설치가 필요한데 제한이 있으면 멈추고 알려 주세요.

## 개발자 자체 확인(독립 검수 아님)
- PGlite(PG16.4)에서 `tests/postgres/multimedia-db-checks.ts` 모든 항목 통과: 슈퍼유저 설치 계정, 낮은 권한 설치 계정 각각
- PG17 실행 파일이 이 PC에 없어 실제 PG17과 동시 접속 시험은 하지 못했습니다.

## r3에서 고친 것(r2 검수 5건 실패)
- 제품 1건: Replicate 응답 본문이 전송 중 끊기면 `invalid_model_response`(502) 대신 `generation_result_lost`(504)로 알림. 예약 잠금과 재전송 없음은 전과 같음(`style-dna-replicate.ts`, `style-dna-flux-provider.ts`).
- 시험 4건: 모델이 늘어난 뒤의 목록, 참조 이미지 칸 이름(`input_images`), 공급자 호출 횟수를 지금 동작에 맞춤.
- 개발자 자체 확인(독립 검수 아님): 네트워크 없는 PG17.11 컨테이너에서 다섯 시험 파일을 실행.
