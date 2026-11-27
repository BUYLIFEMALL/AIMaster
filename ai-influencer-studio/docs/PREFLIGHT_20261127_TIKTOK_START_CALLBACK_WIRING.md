# 사전 점검 — 틱톡 시작·콜백 Next 경로 서버 조립 (2026-11-27, Claude-sns `CC-SNS-01`)

- 배정: Codex-master `msg_a7fe1fbaf854` — 작업 `AIF-TIKTOK-START-CALLBACK-WIRING-PREFLIGHT`, 검수 Codex-master. **읽기 전용**(제품 코드 편집·경로 등록·패키지·환경 값 쓰기·키 조회·실제 OAuth/운영/Lab/DB 호출 0).
- 기준: 공유 HEAD `0fc30b972`(콜백 안내 `f68f47a50` 반영 뒤). 어댑터 `src/lib/tiktok/firstLinkOAuthHttp.ts` blob `5f1543c62c66`.

## 1. 의존성별 재사용 가능 파일·계약
| 의존성(어댑터 계약) | 재사용 후보 (blob 앞 12자) | 연결 상태 | 빠진 것 |
|---|---|---|---|
| `checkAccess(request) → {allowed:true, memberId} \| {allowed:false} \| null` | `src/lib/access.ts` `checkProgramAccessApi()` `3e7bd53a3d13` — 쿠키 세션 + 핸드폰 + 정지 + 프로그램 이용권, `{allowed:true, user}` 반환 | **재사용 가능** — 인자 없이 같은 요청의 쿠키로 판정, `user.id`를 `memberId`로 바꾸는 얇은 변환만 | 변환 함수(새 코드 몇 줄). 어댑터가 `request`를 넘기지만 세션은 쿠키로 읽으므로 같은 요청 범위에서만 호출 |
| `loadContext(scope) → {binding, clientKey}` (binding = appScope·keyGeneration·approvalGeneration·expectedRevision·subject) | 앱 키: `credentialStore.ts` `ada11d30817d` `loadAppPair()` + `credentials.ts` `377f5a0aa053`(복호화). 승인 세대·리비전·subject: SQL 후보 `aif_tiktok_first_link_candidate.sql`의 `lock_app`·`set_approval` | **조립 코드 없음** | binding 5필드를 한 번에 읽는 서버 함수(새 코드) + 운영/Lab에 해당 SQL 객체 |
| `loadPendingState(lookup) → {state, binding} \| null` | `store.ts` `f7c611b38ae8` `loadState()`(PostgREST RPC `aif_tiktok_get_pending_oauth_state`) | **부분** — 상태는 읽지만 발급 당시 binding(승인 세대 등)은 반환하지 않음 | binding까지 돌려주는 조회(첫 연결 SQL 후보 쪽) |
| `writeState("issue"\|"consumeDenied", …)` → 커밋 ACK 8필드(`data·error·completion·operation·stateHash·statementSessionId·commitSessionId·commitTag`) | `store.ts` `issueState`/`consumeState`는 PostgREST 결과만 / `firstLinkCommitTransport.ts` `363811a64948`가 ACK 형식을 만듦 | **PostgREST로 불가** — ACK의 세션 ID·`COMMIT` 태그는 직접 SQL 커밋에서만 나옴 | 직접 SQL 전송(아래 행) |
| `transport: {kind:"direct-sql", call}` | `firstLinkCommitTransport.ts` `createTikTokFirstLinkCommitTransport(driver, 5000ms)` — `driver.checkout()`로 물리 연결 1개를 잡아 BEGIN→문장→COMMIT, 실패 시 ROLLBACK·`release()`, 늦은 응답 폐기 | **합성(모의)에만 존재** — 실제 driver 없음 | PostgreSQL 클라이언트 패키지(`pg`/`postgres`) **0개**(package.json에 `@supabase/ssr`·`@supabase/supabase-js`만), 연결 문자열 환경 값 0, 풀 크기·대기 시간·연결 끊김 처리 0 |
| `tokenKeys: {keyId, firstLinkTokenKey}` | `firstLinkTokenEnvelopes.ts` `b56e7484390a` — `keyId` 형식 + 32바이트 base64 | **읽는 곳 없음** | 환경 값 이름·읽기 코드(새 코드), 실제 열쇠(주인님) |
| `exchangeCode({code, clientKey, redirectUri, context})` | 없음 — 저장소 전체 `oauth/token` 호출 0 | **미구현** | 틱톡 토큰 엔드포인트 호출·응답 검증(새 코드, 외부 호출), client secret 복호화 사용 |
| `env.AIF_TIKTOK_MODE`·`AIF_TIKTOK_TEST_MEMBER_IDS` | `config.ts` `80ca566aee38` `resolveTikTokMode()` | 읽기 코드 있음 | 실제 값(주인님) |

추가로 확인된 점: 첫 연결 SQL 후보의 함수가 시험 전용 이름의 스키마(`aif_tiktok_first_link_lab`·`aif_tiktok_token_envelope_lab`·`aif_tiktok_connection_lab`)에 있다. 운영·Lab에 올릴 때는 실제 스키마 이름과 권한을 다시 정해야 한다.

## 2. 환경·대상이 없을 때 어디서 막히나 (이미 구현된 fail-closed)
| 빠진 것 | 막히는 단계 | 결과 |
|---|---|---|
| `transport`가 direct-sql이 아님 / `tokenKeys` 형식 틀림 | 어댑터 생성 시 `ready = false` | 시작 403, 콜백 303 `?tiktok=invalid` |
| `AIF_TIKTOK_MODE !== "sandbox"` | `current()` 첫 줄 | 위와 같음 |
| 세션 없음·이용권 없음 (`checkAccess` allowed 아님) | `current()` | 위와 같음 |
| 회원이 시험 허용 목록에 없음 | `resolveTikTokMode()` null | 위와 같음 |
| 앱 키·승인 binding 없음 (`loadContext` null) | `current()` | 위와 같음 |
| 시작 요청이 POST 아님 / 주소 다름 / Origin 다름 | `start()` | 405 / 404 / 403 |
| 상태 발급 ACK 미확인·발급 뒤 재확인 실패 | `start()` | 403(틱톡으로 보내지 않음) |
| 콜백 코드 교환·저장 커밋 미확인 | `callback()` | 303 `?tiktok=failed`(쿠키는 확인된 단계에서만 만료) |

→ **Next 경로 파일이 의존성을 못 갖춘 채(전송 없음·열쇠 없음)로 어댑터를 만들어도 안전하게 닫힌다.** 경로 파일은 환경 값이 없을 때 예외를 던지지 말고 그대로 닫힌 어댑터를 넘기면 된다.

## 3. 시험 범위 (구현 때)
- 기존 가드: 어댑터 단위 시험 `tests/tiktokOAuthFirstLinkRoutes.test.mjs`(15)·`tests/tiktokFirstLinkCommitTransport.test.mjs`(41)·PG 2개(9+9) 그대로 통과.
- 경로 파일 시험(새): 의존성 없음 상태에서 `POST /api/tiktok/start` → 403·no-store·no-referrer·쿠키 없음, `GET /api/tiktok/callback` → 303 `https://ai-influencer.buylife.xyz/?tiktok=invalid`, 다른 메서드 405. 세션 없는 요청도 같은 결과.
- 커밋 확인: 실제 driver가 붙는 단계에서 「ACK 없음 → 쿠키 유지·failed」, 「늦은 ACK 폐기」를 기존 전송 시험 형식으로.

## 4. 새 권한이 필요한 것 (한 묶음)
1. PostgreSQL 클라이언트 패키지 1개 설치(`pg` 또는 `postgres`) — 의존성 추가
2. 서버 환경 값: DB 직접 연결 문자열(세션 모드), `AIF_TIKTOK_MODE`, `AIF_TIKTOK_TEST_MEMBER_IDS`, 앱 키 암호화 열쇠 2개, 첫 연결 토큰 열쇠(`keyId`+32바이트) — 값은 주인님, 문서·로그 금지
3. 운영/Lab DB에 틱톡 SQL 9개를 실제 스키마 이름으로 적용(현재 `*_lab` 이름)
4. 틱톡 토큰 엔드포인트 외부 호출(실계정 Sandbox, 주인님 앱)
5. 틱톡 개발자 앱·Redirect URI 등록(주인님)

## 5. 가장 작은 실제 구현 후보
**「닫힌 채로 경로만 연결」** — `src/app/api/tiktok/start/route.ts`(POST)·`src/app/api/tiktok/callback/route.ts`(GET) 두 파일에서 `createTikTokFirstLinkOAuthHttp`를 `checkAccess`(1절 변환) + 나머지 의존성 없음(transport null·tokenKeys 없음)으로 만들어 그대로 응답만 넘긴다. `dynamic = "force-dynamic"`·`fetchCache = "force-no-store"` 포함.
- 새 패키지·환경 값·DB·외부 호출 0, 회원에게는 늘 403/`?tiktok=invalid`(지금 화면에 틱톡 진입점이 없으므로 영향 0).
- 그다음 단계에서 4절 묶음 승인 뒤 driver·loadContext·exchangeCode를 하나씩 붙인다.
