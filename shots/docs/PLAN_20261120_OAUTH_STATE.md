# shots OAuth state — 만료·1회용·요청 묶음 설계(로컬 설계만, 운영 미적용)

> 2026-11-20 [역할: video] CC-MOVIE-01 · Master msg_c2089e128876 → A3 msg_0fde6549abd5 → A4 msg_960503c99d79 → A5 msg_6fd881aa02cc → **A6 msg_e21fe6fb296c(맥 msg_8963f323c8fd)**
> 상태: **설계 문서만 — 구현·SQL 실행·실제 로그인·공격 재현·빌드·배포 없음.** 코드 기준 `f96032e4c`(맥 정적 수락).

## 1. 지금 방식과 문제
- `src/lib/oauthState.ts`: state = `회원 id::돌아갈 경로`. 콜백은 「로그인 회원 id = state의 id」만 확인(인스타·유튜브 공용).
- 인스타 콜백은 A2·A3로 실패 이유·고정 기록·확인 전 취소 고정 `/settings`. **유튜브 콜백은 예전 모양**(이유 없음, state의 경로 사용, 교환 직전에 키 재조회).
- 공통 문제: 예측 가능, 만료 없음, 여러 번 사용, 세션·설정과 묶이지 않음, 설정을 여러 번 따로 읽음.

## 2. 설계 원칙
1. **검증된 하나의 인증 정보** — 회원 id와 세션 id는 서버가 서명을 검증한 같은 인증 결과 하나에서 꺼낸다. 검증이 안 되면 닫힌 쪽(fail-closed).
2. **잠금 → 명시 확인 → 삭제 → 커밋 → 효과** — 대상 행만 잠그고, 현재 시각·묶음 조건을 명시적으로 확인한 뒤에만 지우고 커밋, 그 뒤에만 제공자 호출.
3. **불일치·만료는 지우지 않고 거절** — 롤백(행 유지, 만료 행은 정리 작업이 삭제).
4. **한 번 읽은 설정 스냅숏** — 회원 키는 한 번의 질의로, 서버 환경값도 한 번에 읽어 고정 객체로 만들고, 지문 계산·로그인 창·교환·저장에 모두 그 객체만 쓴다.
5. **모호함 없는 지문** — 구조화 직렬화(JSON 배열)로 계산.
6. **우선순위 명시** — 제공자 오류 > 옛 형식 > 일반 형식.

## 3. 설정 지문(config_rev) — 비밀값 저장 없음
- `config_rev = base64url(HMAC-SHA256(OAUTH_CONFIG_PEPPER, canonical))` (서버 비밀값, 추가는 주인님 승인).
- `canonical = JSON.stringify(["shots-oauth-config", 1, provider, [[필드명, 값|null], …]])` — 필드 순서 고정 배열, 값은 공백 제거한 문자열 또는 `null`(없음과 빈 문자열을 구분), JSON 이스케이프로 구분자·줄바꿈 충돌 없음. 형식 버전 `1`을 함께 넣어 이후 필드가 바뀌면 지문이 반드시 달라짐.
- 필드: 인스타 = 칸 종류(`facebook`/`meta`)·앱 ID·앱 시크릿·구성 ID·요청 방식·권한 목록·콜백 주소·Graph 버전 / 유튜브 = Client ID·Client Secret·콜백 주소·권한 목록·`include_granted_scopes`·`access_type`·`prompt`.
- 저장소·기록에는 지문만(원문·평문 해시 없음).

## 4. 일관된 설정 스냅숏
- 회원 키: `select provider, api_key from user_api_keys where user_id=$1 and provider = any($2)` **한 질의**(지금처럼 `resolveApiKey`를 칸마다 따로 부르지 않음 — 그사이 교체가 끼면 칸끼리 섞일 수 있음). 한 문장은 같은 시점의 데이터를 읽는다.
- 서버 환경값(콜백 주소 등)은 같은 함수에서 함께 읽어 넣는다.
- 결과를 동결한 객체(`Object.freeze`) = 스냅숏. 지문 계산, 로그인 창 주소, 토큰 교환, 계정 저장이 모두 이 객체만 받는다(재조회 함수 호출 금지 — 시험으로 고정).

## 5. 저장소(설계 — 이번엔 만들지 않음)
`oauth_requests`(서비스 키만 접근): `id` · `nonce_hash`(sha256, 고유) · `user_id` · `session_id` · `provider` · `config_rev` · `return_kind` · `return_ref` · `created_at` · `expires_at`(시작 + 10분).

## 6. 검증된 인증 정보
- 서버에서 Supabase `auth.getClaims()`로 접근 토큰 서명을 검증하고, **그 한 결과**에서 `sub`(회원 id)와 `session_id`를 함께 꺼낸다. 둘 중 하나라도 없거나 uuid 모양이 아니거나 검증이 실패하면 「인증 안 됨」.
- 쿠키가 있다는 사실, 디코딩만 한 토큰, 회원 id와 세션 id를 서로 다른 호출에서 얻는 방식은 쓰지 않는다.
- 접근 확인(`checkProgramAccessApi`)은 이 검증된 회원 id 기준.

## 7. 연결 시작(두 제공자 공통)
1. 검증된 인증 정보(§6) — 없으면 `/login`.
2. 접근 확인 — 없으면 기존 안내.
3. 스냅숏(§4) → 형식 검사(인스타 구성 ID 형식 오류면 기존처럼 멈춤) → 지문(§3).
4. nonce 32바이트(base64url 43자) → 행 저장 → state = nonce → 스냅숏 값으로 로그인 창.

## 8. 콜백 분류 순서(두 제공자 공통)
| 순서 | 판정 | 처리(모두 제공자 호출·계정 저장 0) |
|---|---|---|
| 0 | 검증된 인증 정보(§6) 구하기 — 이후 화면 분류는 이 결과로만 | — |
| 1 | **제공자 오류**(`error` 매개변수 있음) — 옛 형식보다 우선 | 인증됨 → `/settings?…reason=denied` / 인증 안 됨 → `/login` |
| 2 | **옛 형식 state**(`::` 포함 또는 uuid 모양) — 일반 형식보다 우선 | 인증됨 → `/settings?…reason=state_restart` / 아니면 `/login` |
| 3 | 일반 형식(`code` 있음, state 43자 base64url) | 인증됨 → `/settings?…reason=denied` / 아니면 `/login` |
| 4 | 인증 안 됨 | `/login`(주소에 state·이유 코드 싣지 않음) |
| 5 | 접근 확인 | `/settings?…reason=no_access` |
| 6 | 스냅숏(§4)·지문(§3) | 앱·키 없음 → `no_app`·`no_secret` |
| 7 | **확정 소비(§9)** 결과가 `ok`가 아님 | `/settings?…reason=state_invalid`(없음·만료·불일치·경쟁 패배) |
| 8 | 같은 스냅숏으로 교환·계정 찾기·저장 | 단계별 이유 코드 |
| 9 | 성공 → `return_kind` 화면, 실패 → 안내 연결이 끝날 때까지 고정 `/settings` | — |

## 9. 확정 소비 — 잠금 → 명시 확인 → 삭제 → 커밋
서비스 키 전용 DB 함수 `consume_oauth_request(nonce_hash, user_id, session_id, provider, config_rev)` (한 트랜잭션):
1. `select * from oauth_requests where nonce_hash = $1 for update` — **대상 행만 잠금**(없으면 `not_found` 반환).
2. 잠금을 얻은 뒤 **명시 확인**: `clock_timestamp() < expires_at`(아니면 `expired`), `user_id`·`session_id`·`provider`·`config_rev` 모두 같음(아니면 `mismatch`). 실패면 아무것도 지우지 않고 그 상태 코드만 반환(트랜잭션은 변경 없이 끝남).
3. 모두 통과하면 `delete from oauth_requests where id = 잠근 행 id returning return_kind, return_ref` → `ok`.
4. 함수 호출이 커밋되어 `ok`를 **받은 뒤에만** 단계 8(제공자 효과). 오류·시간 초과·응답 불명 → 실패(재시도 없음, 제공자 호출 0).
- 동시 요청: 두 번째 호출은 1단계 잠금에서 대기 → 첫 번째가 커밋(삭제)하면 `not_found`, 롤백하면 잠금을 얻어 2단계를 **그 시각 기준**으로 다시 확인.

## 10. 설정 교체 시점별 동작
| 교체 시점 | 결과 |
|---|---|
| 시작 뒤 ~ 콜백 스냅숏 전 | 지문 불일치 → `mismatch`, 삭제 없음 → `state_invalid` |
| 스냅숏 뒤 ~ 소비 커밋 | 스냅숏(교체 전)으로 교환. 폐기된 시크릿이면 `token_exchange` 안전 실패(재시도 없음) |
| 소비 커밋 뒤 | 영향 없음 — 교환·저장 모두 스냅숏 값 |

## 11. 저장 때 앱 참조 고정
- 계정 저장(`instagram_accounts`·공용 `member_platform_accounts` `app_ref`, 유튜브 `youtube_accounts`·공용 `app_ref`)은 **스냅숏의 앱 ID(유튜브는 Client ID)** 를 그대로 기록. 저장 시점에 설정을 다시 읽지 않는다.
- 공용 표에는 지문 `config_rev`도 함께 남겨(extra) 이후 「어떤 설정으로 연결된 토큰인지」를 비밀값 없이 대조할 수 있게 한다.

## 12. 돌아갈 경로와 실패 안내 표시(코드 확인, `f96032e4c` 기준)
| return_kind | 경로 | 안내 | 지금 표시 | 판정 |
|---|---|---|---|---|
| `settings` | `/settings` | `InstagramConnectNotice` | 항상(인스타 칸) | ✅ / 유튜브 칸 안내 없음 ⚠️ |
| `script` | `/scripts/{uuid}`(형식 + 소유 확인, 아니면 `settings`) | `PostingSection` | 인스타 미연결일 때만 | ⚠️ |
| `videos` | `/videos` | `PostingSection`(영상마다) | 미연결일 때만, 반복 | ⚠️ |
- 실패는 고정 `/settings`. 후속 후보(안내를 연결 분기 밖으로, `/videos` 한 곳, 유튜브 안내)가 끝난 뒤에만 실패도 `return_kind`로.

## 13. 켜는 방법(운영은 꺼 둠)
- `SHOTS_OAUTH_STATE_V2=1`일 때만 새 방식(두 제공자 함께). 표·DB 함수 SQL은 별도 번호 예약·Master 공유 DB 신호 뒤, `OAUTH_CONFIG_PEPPER`는 주인님 승인 뒤. 전환 뒤 옛 형식은 유예 없이 `state_restart`.

## 14. 시험 계획(무료, 로컬 — 실제 로그인·공격 재현 없음)
- **서로 다른 DB 세션 2개**(로컬 Postgres):
  1. 커밋 갈래: A `begin; select … for update`(유지) → B `consume_oauth_request` 대기를 `pg_stat_activity.wait_event_type='Lock'`로 관찰 → A가 같은 함수 본문대로 삭제·`commit` → B `not_found`. 10회.
  2. 롤백 갈래 + 대기 중 만료: 만료 2초 행 → A가 잠금 보유한 채 3초 대기 → A `rollback` → B는 잠금 획득 뒤 `clock_timestamp()` 확인으로 `expired`, **행 삭제 없음**. 이 동안 A·B 어느 경로에서도 가짜 제공자 호출 0회.
  3. 불일치: 회원·세션·제공자·지문 하나씩 다르게 → `mismatch`, 행 유지.
- 인증: 서명 검증 실패·`session_id` 없음·`sub` 없음 → 인증 안 됨 → `/login`, 소비 0회.
- 우선순위: `error`+옛 형식 동시 → `denied`(제공자 오류 우선), 옛 형식+일반 형식 오류 → `state_restart`.
- 지문: 값에 줄바꿈·구분자·따옴표를 넣은 서로 다른 설정이 같은 지문을 만들지 않음, 없음(null)과 빈 문자열이 다름, 형식 버전 변경 시 달라짐. 저장·기록에 시크릿 원문 없음(센티넬).
- 스냅숏: 키 읽기 질의 1회, 교환·저장 함수가 받은 앱 ID·시크릿이 스냅숏 값(가짜 함수 인자), 재조회 호출 0회.
- 두 제공자 모두 적용, 유튜브 안내 표시 포함. 기록 경계 센티넬(`tests/igConnect.test.mjs` 방식).

## 15. 범위 밖
- 설계 문서만. 구현·표·DB 함수·환경값·배포·다른 프로그램(같은 state 방식의 INSTA 등)은 포함하지 않는다.
