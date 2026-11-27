# 읽기 점검 — 틱톡 연결 콜백·화면 준비 상태 (2026-11-27, Claude-sns `CC-SNS-01`)

- 배정: Codex-master `msg_16a950a9cf61` — 작업 `AIF-TIKTOK-CALLBACK-UI-READINESS`, 검수 Codex-master. **읽기 전용**(운영 변경·외부 OAuth 연결/호출·키 접근·제품/공유 파일 수정·빌드 0). 구현 범위는 Master가 판정.
- 기준: 공유 HEAD `eb668d4a6`. A안 확정 `02fac1094`(두 경로) 반영 상태.

## 1. 이미 있는 것 (파일 · 기준 blob 앞 12자)
| 파일 | blob | 하는 일 |
|---|---|---|
| `src/lib/tiktok/config.ts` | `80ca566aee` | 콜백 주소 `https://ai-influencer.buylife.xyz/api/tiktok/callback`, 권한 `user.info.basic`·`video.upload` 고정. `resolveTikTokMode()` — 환경 변수 `AIF_TIKTOK_MODE=sandbox` **그리고** 회원 ID가 `AIF_TIKTOK_TEST_MEMBER_IDS` 허용 목록에 있을 때만 `sandbox`, 그 외 `null`(기본 차단) |
| `src/lib/tiktok/oauth.ts` | `bffe634286d7` | `prepareTikTokOAuth()`(10분 요청 지문·브라우저 결합) · `validateTikTokOAuthCallback()` · `hasExactTikTokScopes()` |
| `src/lib/tiktok/flow.ts` | `fddfaddd4c38` | `createTikTokOAuthFlow()` — `start(Origin)`: 검증된 세션·이용권·샌드박스 허용·정확한 Origin·회원 앱 키 쌍 확인 → 상태 발급 → `__Host-aif-tiktok-<상태해시>` 쿠키(Secure·HttpOnly·SameSite=Lax·만료까지 초). `callback()`: 결과 종류 **`invalid`·`failed`·`denied`·`scope_rejected`·`exchanged`** 5개, 돌아갈 곳은 항상 `/` |
| `src/lib/tiktok/http.ts` | `eec3c5d9ff1e` | HTTP 어댑터 ①: `POST /api/tiktok/start` → 303(틱톡 인증 화면) 또는 403 / `GET /api/tiktok/callback` → **항상 303 `/`**, 사용한 쿠키 만료. 응답 헤더 `Cache-Control: no-store`·`Referrer-Policy: no-referrer` |
| `src/lib/tiktok/firstLinkOAuthHttp.ts` | `6cd623edc00f` | HTTP 어댑터 ②(첫 연결·direct-sql 전송): 같은 두 주소, 돌아갈 곳 `https://ai-influencer.buylife.xyz/` |
| `store.ts`·`credentialStore.ts`·`credentials.ts`·`tokenConnectionStore.ts`·`tokenEnvelopes.ts`·`connectionStore.ts`·`firstLink*.ts`·`outboundFlow.ts` | (17개 모듈) | 상태 발급·소비 RPC, 앱 키 암호화(`box:v1:`)·저장, 토큰 봉투, 첫 연결 커밋, 초안 업로드 시도 기록 — 모의·격리 DB 시험만 |
| SQL 후보 9개 | — | 비superuser Supabase 시험 8개 원본 통과 + `shared_credentials` A안 확정(`02fac1094`). **운영·Lab 미적용** |
| 기존 연결 화면 | `ConnectionsPanel.tsx` `e561bad345a7` · `ConnectForm.tsx` `077e996e6adb` · `api/connections/route.ts` `405dce5ee8ec` · `api/connect/route.ts` `6555282e5435` | 쓰레드·인스타·유튜브·워드프레스·블로그스팟 연결 상태 표시와 「본인 앱 값 저장」(공용 `user_api_keys`). 틱톡 없음(`CONNECTION_PLATFORMS`에 없음) |

## 2. 빠진 것 (구현 판정 대상)
1. **Next 경로 파일 0개** — `src/app/api/tiktok/start/route.ts`·`callback/route.ts`가 없다. 어댑터 ①·② 중 무엇을 붙일지 결정 필요(②가 더 새것이고 첫 연결 커밋을 다룸 → ② 추천, ①과 중복 유지 여부도 판정).
2. **결과가 화면에 안 보임** — 콜백이 결과 종류를 버리고 항상 `/`로 보낸다. 회원은 연결됐는지·취소됐는지 알 수 없다. 민감하지 않은 결과 종류 하나만 넘기는 방법이 필요(예: 돌아갈 주소에 `?tiktok=connected|cancelled|scope|expired|failed`, 또는 짧은 수명 HttpOnly 아닌 결과 쿠키). 원문 오류·코드·토큰은 넘기지 않는다.
3. **연결 상태 읽기 없음** — `/api/connections`는 틱톡을 모른다. 토큰 없이 「연결됨/연결 안 됨/다시 연결 필요/시험 대상 아님/앱 키 없음」만 돌려주는 읽기 경로가 필요.
4. **앱 키 저장 화면 없음** — 기존 `ConnectForm`→`/api/connect`는 공용 표에 평문 저장이라 **틱톡 예약 행에는 쓰면 안 된다**(A안 보호 트리거가 막음). 서버에서 암호화해 `set_app_pair`로만 저장하는 전용 입력 칸·경로 필요.
5. **연결 해제·키 지우기** — `set_app_pair(…, null, null, null)` 비활성 경로는 SQL에 있으나 화면·API 없음.
6. **환경 값** — `AIF_TIKTOK_MODE`, `AIF_TIKTOK_TEST_MEMBER_IDS`, 앱 키 암호화 열쇠(`encryptionKey`·`fingerprintKey`)를 서버 환경에 둬야 함(주인님 설정, 값은 문서·로그 금지).
7. **초안 보내기 화면** — `outboundFlow.ts`는 있으나 `ShortsPublishPanel`은 지금 「MP4 내려받아 직접 올리기」 안내만 있음.

## 3. 상태별 최소 문구 (안)
| 상태 | 언제 | 화면 문구 |
|---|---|---|
| 시험 대상 아님 | `resolveTikTokMode` = null | 틱톡 연결은 지금 시험 계정에서만 열려 있습니다. |
| 앱 키 없음 | 회원 앱 키 쌍 없음 | 먼저 내 틱톡 앱의 Client key와 Client secret을 저장해 주세요. |
| 시작 실패 | start 403 | 연결을 시작하지 못했습니다. 잠시 뒤 다시 눌러 주세요. |
| 정상 연결 | callback `exchanged` | 틱톡 계정이 연결되었습니다. |
| 취소 | callback `denied` | 틱톡에서 연결을 취소했습니다. 언제든 다시 연결할 수 있습니다. |
| 권한 부족 | callback `scope_rejected` | 기본 정보와 영상 업로드 권한을 모두 허용해야 연결됩니다. |
| 만료·잘못된 요청 | callback `invalid`(쿠키 없음·만료 10분·상태 불일치) | 연결 요청이 만료되었거나 올바르지 않습니다. 처음부터 다시 연결해 주세요. |
| 실패 | callback `failed` | 연결을 마치지 못했습니다. 잠시 뒤 다시 시도해 주세요. |
| 다시 연결 필요 | 저장된 토큰 만료·폐기 | 틱톡 연결이 끊어졌습니다. 다시 연결해 주세요. |

## 4. OAuth·권한·개인정보 기준 (구현 때 지킬 것)
- 최상위 규칙: **회원 본인 틱톡 앱**(공용 앱 금지), 키가 없으면 다른 키로 대체하지 않고 안내만.
- 권한은 정확히 두 개(`hasExactTikTokScopes`), 바로 게시(`video.publish`) 없음.
- 브라우저로 가는 것은 결과 종류 하나뿐. 토큰·앱 키·오류 원문·틱톡 응답은 브라우저·로그·주소에 남기지 않음(`no-store`·`no-referrer` 유지).
- 상태 쿠키는 `__Host-` 접두사·Secure·HttpOnly·SameSite=Lax·한 번 쓰고 만료(이미 구현).
- 앱 키는 서버 암호화 봉투로만 저장(A안 보호 트리거·제한 정책), 회원 삭제 시 연쇄 정리(A안, origin 모드).
- 틱톡 계정 정보는 화면 표시에 필요한 최소(표시 이름 정도)만, 저장 범위는 별도 판정.

## 5. Lab 인수 조건
- **실제 OAuth는 Lab에서 끝까지 못 돈다**: 틱톡은 등록된 정확한 Redirect URI(`https://ai-influencer.buylife.xyz/api/tiktok/callback`)로만 돌려준다. Lab 주소(`dev-…vercel.app`)를 쓰려면 주인님이 틱톡 앱에 Lab 콜백을 추가 등록해야 하고, `config.ts`의 고정 주소도 환경별로 바뀌어야 함(지금은 운영 주소 고정).
- Lab 선행: SQL 후보 9개 Lab DB 적용(현재 Supabase DEV 연결 권한 없음 — 주인님), Lab 환경 값(모드·허용 목록·암호화 열쇠), 시험 회원 허용 목록.
- 그 전 단계 인수: 모의 시험(가짜 틱톡 응답)으로 시작·콜백 5종·상태 읽기·키 저장·해제를 확인하고, 실제 연결은 운영 주소의 시험 계정 Sandbox에서 주인님과 1회(조사 문서 표 9단계).

## 6. Master 판정 요청
1. HTTP 어댑터 ②(`firstLinkOAuthHttp`) 채택·①과 중복 정리 여부
2. 결과 전달 방식(주소 쿼리 vs 짧은 결과 쿠키)
3. 첫 구현 범위(경로 2개 + 상태 읽기 + 키 저장·해제 + 연결 화면 카드) — 초안 보내기 화면은 다음 단계로
4. Lab에서 실제 OAuth를 할지(콜백 주소 환경별 분리) 또는 운영 주소 Sandbox만 쓸지
