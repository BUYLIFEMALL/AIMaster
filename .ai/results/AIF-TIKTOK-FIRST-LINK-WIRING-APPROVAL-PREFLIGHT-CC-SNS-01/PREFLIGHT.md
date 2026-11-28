# 사전 점검 — 틱톡 첫 연결 실제 샌드박스 연결 준비 항목 (2026-11-27, Claude-sns `CC-SNS-01`)

- 배정: Master `msg_1a5a243a588b` — `AIF-TIKTOK-FIRST-LINK-WIRING-APPROVAL-PREFLIGHT`. **읽기 전용**: 설치·DB·키·환경 값·외부 호출·공유 제품 변경 0, 값·비밀 요청 0.
- 기준: 공유 HEAD `8498e369d`. 근거 파일(blob 앞 12자): `config.ts` 80ca566aee38 · `firstLinkOAuthHttp.ts` 5f1543c62c66 · `firstLinkContext.ts` 06de35517854 · `credentialStore.ts` ada11d30817d · `credentials.ts` 377f5a0aa053 · 닫힌 경로 `start/route.ts` 0cb1f23f4f9f · `callback/route.ts` c214cd8699ef · 이전 사전점검 `docs/PREFLIGHT_20261127_TIKTOK_START_CALLBACK_WIRING.md`.

## 0. 먼저 정해야 할 결정 — 시험 대상(주인님·Master)
**사실**: 시작 출처와 콜백 주소가 코드 상수로 운영 도메인에 고정돼 있다(`TIKTOK_SANDBOX_ORIGIN = https://ai-influencer.buylife.xyz`, `TIKTOK_CALLBACK_URI = …/api/tiktok/callback`). SQL 후보 2개(state·issue)도 `callback_uri`를 이 값으로만 허용하는 CHECK가 있다. Lab 프로젝트(`dev-ai-influencer`)·`labs/` 폴더는 없다(검색 0). Lab DB(`AIMaster_dev`)는 이 세션 MCP 권한이 없다(-32600, 이전 확인).

| 안 | 실제 경로 | 장점 | 비용·위험 | 필요한 제품 변경 |
|---|---|---|---|---|
| **A. 운영 도메인에서 시험 계정만**(권장) | `https://ai-influencer.buylife.xyz/api/tiktok/{start,callback}` + 운영 DB(AIMaster `esgxyikcnnvmlhygjkth`) | 실제 경로·실제 `checkAccess`(메인 이용권)·고정 상수 그대로. 환경 값이 없으면 지금처럼 닫힘(403/`?tiktok=invalid`) | 운영 배포 1회(빌드 1, 승인)와 운영 DB에 SQL 적용(승인). 회원 노출은 `AIF_TIKTOK_MODE=sandbox` + `AIF_TIKTOK_TEST_MEMBER_IDS`에 든 회원만 | 없음(경로 배선만) |
| B. Lab 전용 프로젝트 | `dev-ai-influencer.vercel.app` + `AIMaster_dev` DB | 운영과 완전 분리 | Lab은 메인 회원 권한 연결이 없어 `checkAccess` 수락 기준을 그대로 시험 못 함. Lab 프로젝트 새로 만들기·DB 권한 필요 | 출처·콜백 상수를 환경별로 바꾸고 SQL CHECK 2개 수정(고정 후보 재검수) |

→ Master 원칙 「운영 배포와 Lab 시험은 묶지 않는다」에 맞춰 **A는 「닫힌 배선 배포」와 「시험 계정 활성화」를 서로 다른 승인 단계로 나눈다**(아래 6절 순서 5·8).

## 1. 대상 앱·등록 콜백 (주인님 직접)
- 경로: 틱톡 개발자 포털의 주인님 앱(Sandbox) → Login Kit Redirect URI, 범위, 샌드박스 시험 사용자.
- 할 일: Redirect URI를 **정확히** `https://ai-influencer.buylife.xyz/api/tiktok/callback`로 등록(끝 `/`·쿼리 없음). 범위는 코드 고정값 `user.info.basic`·`video.upload`. 샌드박스 시험 사용자로 연결할 틱톡 계정 1개 추가.
- 완료 조건: 포털에서 Redirect URI가 위 값과 글자 단위로 같고, 범위 2개 켜짐, 시험 사용자 1명 등록. 앱 키(Client Key/Secret)는 채팅·문서에 적지 않고 6절 순서 7의 등록 화면으로만 넣는다.

## 2. 실제 전용 직접 SQL 드라이버 (기술 선택 + 설치 승인)
- 현재: PostgreSQL 클라이언트 패키지 0개(의존성은 `@supabase/ssr`·`@supabase/supabase-js`·`undici` 등). `firstLinkCommitTransport.ts`는 `driver.checkout()`로 물리 연결 1개를 잡아 BEGIN→문장→COMMIT, 세션 ID와 `COMMIT` 태그로 ACK를 만든다 — PostgREST로는 불가.
- 기술 선택(제안): `pg`(node-postgres) 1개. 이유: `Pool.connect()`가 checkout/release 계약과 그대로 맞고, 명령 태그·`pg_backend_pid()`로 세션 ID를 얻을 수 있음. 연결은 **세션 모드**(Supabase 직접 5432 또는 풀러 세션 모드)만 — 트랜잭션 모드(6543)는 세션 ID가 문장마다 바뀔 수 있어 ACK 계약 위반. 풀 크기 1~2, `statement_timeout`·기존 5000ms 대기 상한 유지.
- 완료 조건: (1) 기존 전송 시험 41/41 그대로 (2) 새 드라이버 어댑터 시험을 로컬 격리 PG(aww-pg-test)에서 실제 COMMIT ACK·ROLLBACK·늦은 응답 폐기로 통과 (3) 패키지 1개만 추가된 `package.json`/lock 차이.

## 3. 새 패키지·환경 값·최소 권한 역할
| 종류 | 이름(제안 — 코드에 아직 없음 표시) | 값 주체 | 완료 조건 |
|---|---|---|---|
| 기존 | `AIF_TIKTOK_MODE`=`sandbox`, `AIF_TIKTOK_TEST_MEMBER_IDS`=시험 회원 UUID | 주인님 | 활성화 단계에서만 운영 Production에 추가 |
| 새(코드 필요) | `AIF_TIKTOK_DB_URL` — 세션 모드, 전용 LOGIN 역할 | 주인님 | 이름만 `vercel env ls`로 확인, 값 비출력 |
| 새 | `AIF_TIKTOK_CREDENTIAL_ENCRYPTION_KEY`·`AIF_TIKTOK_CREDENTIAL_FINGERPRINT_KEY` — 32바이트 base64, 서로 달라야 함(`credentials.ts` 검사) | 주인님 생성 | 위와 같음 |
| 새 | `AIF_TIKTOK_FIRST_LINK_TOKEN_KEY_ID`·`AIF_TIKTOK_FIRST_LINK_TOKEN_KEY` — `firstLinkTokenEnvelopes` 형식 | 주인님 생성 | 위와 같음 |
- 모두 Production 전용·Sensitive, Preview/Development에는 넣지 않는다. `.env*` 파일에는 쓰지 않는다.
- 최소 권한: 시험 역할(NOLOGIN) `aif_tt_first_link_runner`(issue·consume·save·조회 3종)와 자격 증명 쪽 connector를 **서버 LOGIN 역할 1개가 구성원으로만** 가진다. 표 직접 권한 0, `approver`는 서버 LOGIN에 주지 않는다(승인 기록 경로는 별도 — 6절 순서 7).
- 완료 조건: `pg_auth_members`로 LOGIN 역할의 구성원이 정확히 위 2개, `has_table_privilege` 전부 false, 일반 역할(anon·authenticated·service_role)의 새 함수 실행 false.

## 4. 고정 SQL 후보 적용 순서·되돌리기
- 이 경로에 필요한 8개(의존 순): `oauth_state`(851e3912) → `oauth_issue`(ebe1413a) → `oauth_state_lookup`(053cd649) → `shared_credentials` A안(f9a820c3) → `first_link`(be42c0de) → `first_link_pending_denied`(f5543541) → `pending_state_binding`(e3ddf057) → `first_link_context`(82a37a86).
- 이번에 필요 없음: `token_envelope`·`oauth_connection`(이전 대안 경로), `outbound_attempt`(게시 단계).
- 적용 전 필요한 제품 변경(별도 배정): 시험용 스키마 이름(`aif_tiktok_first_link_lab`)을 실제 이름으로 정하고, 갤러리 게이트 때처럼 Supabase 비superuser용 보정(임시 구성원·CREATE 권한 부여 후 회수)을 넣은 **적용용 마이그레이션 8개**를 `supabase/migrations/`에 만든다. 후보 원본은 고정본으로 남긴다.
- 적용 방식: 파일마다 한 트랜잭션, 사전 확인(대상 이름 부재)·사후 스냅숏(권한·RLS·함수 ACL)을 fixture 시험과 같은 쿼리로.
- 되돌리기: 데이터가 없을 때는 역순 DROP(함수→인덱스→표→스키마→역할) 스크립트. **데이터가 생긴 뒤에는 DROP하지 않고 환경 값 제거로 닫는다**(어댑터 fail-closed). 되돌리기 스크립트도 함께 리허설.
- 완료 조건: 로컬 Supabase(Docker)에서 8개 순서 적용 + 되돌리기 + 재적용 리허설 통과 → 대상 DB 적용 후 스냅숏이 리허설과 같음.

## 5. 한 계정 외부 OAuth 1회
- 아직 없는 것(모두 새 코드·별도 배정): `exchangeCode`(틱톡 `oauth/token` 호출·응답 검증 — 저장소 호출 0), 앱 키 등록 화면/경로(`credentialStore.register` 호출처 0), 승인 기록 경로(`set_approval` 호출처 0), 화면의 연결 버튼(틱톡 UI 0).
- 실행: 시험 회원이 로그인 → 연결 버튼 → 틱톡 샌드박스 동의(1절 시험 사용자) → 콜백 → 저장.
- 완료 조건: 결과 주소 `?tiktok=connected`, 대상 DB에 그 회원의 연결 1행(revision 1·subject 있음), 상태 1개 소비, 토큰·키·코드가 로그·응답에 없음, 같은 상태 재사용 시 `?tiktok=invalid`. 비용: 틱톡 API 무료, AI 호출 0.

## 6. 실제 경로에서 지켜야 할 수락 기준 (이미 조립한 checkAccess·scope·generation)
1. 경로가 어댑터를 만들 때 `checkAccess` = `checkProgramAccessApi()` 결과의 `user.id`만 `memberId`로 넘긴다. 쿼리·본문·헤더·쿠키의 회원/세대 값은 읽지 않는다 → 위조 값 섞은 요청이 같은 결과인지 시험.
2. `loadContext` = `createTikTokFirstLinkContextLoader`(실제 전송 주입). 앱 키 읽기와 승인 조회가 같은 `memberId`·`sandbox`·같은 세대로 실행됨을 드라이버 기록으로 확인.
3. 발급 뒤 `recheck`가 `checkAccess`+`loadContext`를 다시 실행하고, 그 사이 앱 재등록 시 403(합성 시험 12번을 실제 PG로 재현).
4. 시험 목록 밖 회원·`AIF_TIKTOK_MODE` 없음·전송/열쇠 없음 → 지금 닫힌 경로(`7c5fb6fc0`)와 같은 응답(403·`?tiktok=invalid`·no-store·no-referrer·쿠키 없음).
5. 배선만 배포하고 환경 값이 없을 때 운영 응답이 닫힌 경로와 바이트 단위로 같음을 확인한 뒤에만 활성화 단계로 간다.

## 7. 권장 순서와 담당
| 순서 | 내용 | 담당 | 승인·비용 |
|---|---|---|---|
| 1 | 0절 대상 결정(A/B) | 주인님·Master | 결정 |
| 2 | 적용용 마이그레이션 8개 + 되돌리기 작성, 로컬 Supabase 리허설 | Claude-sns(기술) | 비용 0 |
| 3 | `pg` 설치 + 드라이버 어댑터 + 로컬 PG 시험 | Claude-sns | 패키지 설치 승인 |
| 4 | `exchangeCode`·앱 키 등록·승인 기록·연결 버튼(모의 시험) | Claude-sns | 비용 0 |
| 5 | 경로 배선(환경 값 없으면 닫힘) 배포 → 닫힘 확인 | Claude-sns | 운영 배포 승인(빌드 1) |
| 6 | 틱톡 앱 Redirect URI·시험 사용자, 열쇠·DB URL 생성, LOGIN 역할 비밀번호 | **주인님 직접** | — |
| 7 | 대상 DB에 SQL 8개 적용 + 스냅숏 | Claude-sns | 운영 DB 쓰기 승인 |
| 8 | 시험 회원만 활성화(환경 값 2개) → OAuth 1회 → 5절 완료 조건 | 주인님 로그인·동의, Claude-sns 확인 | 환경 값 변경 승인 |
