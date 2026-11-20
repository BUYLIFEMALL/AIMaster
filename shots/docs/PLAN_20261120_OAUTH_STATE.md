# shots OAuth state — 만료·1회용·요청 묶음 설계(로컬 설계만, 운영 미적용)

> 2026-11-20 [역할: video] CC-MOVIE-01 · Master msg_c2089e128876(맥 msg_7bfadfa95f2b) → A3 msg_0fde6549abd5(맥 msg_e77ef008442e) → A4 msg_960503c99d79(맥 msg_d5d165794852) → **A5 msg_6fd881aa02cc(맥 msg_83b139a719ca)**
> 상태: **설계 문서만 — 구현·SQL 실행·실제 로그인·공격 재현·빌드·배포 없음.** 코드 기준 `f96032e4c`(맥 정적 수락).

## 1. 지금 방식과 문제
- `src/lib/oauthState.ts`: state = `회원 id::돌아갈 경로`. 콜백은 「로그인 회원 id = state의 id」만 확인(인스타·유튜브 공용).
- 인스타 콜백(`src/app/api/instagram/callback/route.ts`)은 A2·A3로 실패 이유·고정 기록·확인 전 취소 고정 `/settings`가 들어감. **유튜브 콜백(`src/app/api/youtube/callback/route.ts`)은 아직 예전 모양** — 확인 전 실패를 `/scripts?error=youtube_connect_failed`로(이유 없음), state의 돌아갈 경로 사용, 교환 직전에 Client ID·Secret을 다시 읽음.
- 공통 문제: 예측 가능, 만료 없음, 여러 번 사용, 세션·앱 설정과 묶이지 않음, 교환 때 설정을 다시 읽어 시작 때와 다를 수 있음.

## 2. 설계 원칙
1. **정확한 묶음** — nonce는 (회원, 로그인 세션, 제공자, 제공자 설정 버전, 만료)와 함께 저장, 콜백에서 모두 같을 때만 사용.
2. **확인 먼저, 확정된 소비, 그다음 효과** — 로그인·접근·설정 확인 → 소비 **커밋** → 그 뒤에만 제공자 호출·계정 저장.
3. **불일치는 소비 없이 거절** — 조건 하나라도 다르면 0행, 행은 그대로(만료되면 정리).
4. **같은 설정 스냅숏** — 콜백이 한 번 읽어 버전을 확인한 설정 객체를 그대로 교환에 쓴다(다시 읽지 않음).
5. **닫힌 쪽으로 실패(fail-closed)** — 세션 정보·설정 버전을 못 구하면 거절, 더 약한 묶음으로 대체하지 않음.
6. **전환 뒤 옛 방식 거절** — 「처음부터 다시 연결」 안내.

## 3. 제공자별 설정 버전(config_rev) — 비밀값은 저장하지 않음
- `config_rev = HMAC-SHA256(서버 비밀값 OAUTH_CONFIG_PEPPER, 정규화한 필드 목록)` 의 base64url. **원문·시크릿 해시는 저장하지 않고 키가 걸린 지문만** 저장(서버 비밀값 없이는 시크릿 추측 확인 불가). 서버 비밀값은 새 환경값(추가는 주인님 승인).
- 정규화: 각 값 앞뒤 공백 제거, 순서 고정, `필드명=값` 을 줄바꿈으로 이어 붙임(값 없음은 빈 문자열).

| 제공자 | 버전에 넣는 OAuth 관련 값 |
|---|---|
| `instagram` | 쓰는 칸 종류(`facebook` 또는 `meta` — `resolveFacebookLoginApp` 결과), 앱 ID, 앱 시크릿, 구성 ID(형식 검사 통과값 또는 빈 값), 요청 방식(`config_id`/`scope`)과 권한 목록, 콜백 주소(`META_INSTAGRAM_REDIRECT_URI`), Graph 버전(`v21.0`) |
| `youtube` | Client ID, Client Secret, 콜백 주소(`GOOGLE_YOUTUBE_REDIRECT_URI`), 요청 권한 목록, `include_granted_scopes` 여부, `access_type`·`prompt` 값 |

- 시크릿 교체·콜백 주소 변경·구성 ID 변경·권한 변경은 모두 버전을 바꾼다(회원 키 표의 `updated_at`은 믿지 않음 — 갱신 장치 없음).

## 4. 저장소(설계 — 이번엔 만들지 않음)
`oauth_requests`(서비스 키만 접근): `nonce_hash`(sha256, 고유) · `user_id` · `session_id` · `provider` · `config_rev` · `return_kind` · `return_ref` · `created_at` · `expires_at`(시작 + 10분).

## 5. 연결 시작(두 제공자 공통)
1. `requireProgramAccess()`.
2. **세션 id 읽기(fail-closed)**: 현재 Supabase 접근 토큰의 `session_id` 클레임. 없거나 uuid 모양이 아니면 연결을 시작하지 않고 「다시 로그인해 주세요」(회원 id만으로 묶는 대체 없음).
3. 설정 스냅숏 읽기 → 형식 검사(인스타 구성 ID 형식 오류면 기존처럼 멈춤) → `config_rev` 계산.
4. nonce 32바이트(base64url 43자) → 행 저장 → state = nonce → 로그인 창(스냅숏 값으로 주소 생성).

## 6. 콜백 분류 순서(두 제공자 공통)
| 단계 | 확인 | 실패 처리(모두 제공자 호출·계정 저장 0) |
|---|---|---|
| 1 | `error` 매개변수 있음 | 로그인 상태면 고정 `/settings?…reason=denied`, 아니면 `/login` |
| 2 | **옛 형식 state 먼저 판별**(`::` 포함, 또는 uuid 모양 = 회원 id) — 일반 형식 검사보다 앞 | 로그인 상태면 고정 `/settings?…reason=state_restart`(「처음부터 다시 연결해 주세요」), 아니면 `/login` |
| 3 | 일반 형식(`code` 있음, state 43자 base64url) | 로그인 상태면 `/settings?…reason=denied`, 아니면 `/login` |
| 4 | 로그인 회원(`requireUser`) | **`/login`**(state·이유 코드를 주소에 싣지 않음) |
| 5 | 세션 id(fail-closed, §5-2와 같은 함수) | `/settings?…reason=state_restart` |
| 6 | `checkProgramAccessApi` | `/settings?…reason=no_access` |
| 7 | 설정 스냅숏 읽기·`config_rev` 계산(시작과 같은 함수) | 앱·키 없음 → `no_app`·`no_secret` |
| 8 | **소비 커밋**(§7) — 0행 | `/settings?…reason=state_invalid`(불일치·만료·사용됨·경쟁 패배 모두) |
| 9 | 여기서부터 단계 7의 **같은 스냅숏**으로 토큰 교환·계정 찾기·저장 | 단계별 이유 코드(`token_exchange`·`no_ig_account`·`save_failed`, 유튜브는 대응 코드) |
| 10 | 돌아갈 곳(§9) | — |

- **로그인한 회원의 실패는 안내 연결이 끝날 때까지 모두 고정 `/settings`**(§9의 다른 화면은 안내가 항상 보이게 고친 뒤에만 사용). 비로그인은 언제나 `/login`.
- 새 이유 코드 `state_restart`·`state_invalid`·`no_access`(유튜브용 코드 포함)는 `connectError.ts` 허용 목록·문구에 함께 추가(구현 때). 유튜브 실패 안내 컴포넌트는 지금 없으므로 설정 화면 유튜브 칸에 같은 방식으로 추가해야 한다.

## 7. 확정된 소비(committed consume)
- 소비는 **자체 트랜잭션 한 문장, 자동 커밋**:
  `delete from oauth_requests where nonce_hash=$1 and user_id=$2 and session_id=$3 and provider=$4 and config_rev=$5 and expires_at > clock_timestamp() returning return_kind, return_ref`
  - `now()`는 트랜잭션 시작 시각이라 **잠금을 기다리는 동안 만료**를 놓친다 → `clock_timestamp()` 사용(잠금 해제 뒤 행을 다시 평가할 때 그 시각으로 만료 판정).
- 응답을 받고 **커밋이 확인된 뒤에만** 단계 9로 간다. 소비 호출이 오류·시간 초과·결과 불명이면 실패로 보고(재시도 없음) — 제공자 호출 0.
- 동시 요청: 같은 행에 대한 두 번째 `delete`는 첫 번째가 커밋될 때까지 기다렸다가 0행(첫 번째가 롤백되면 두 번째가 1행) → 항상 하나만 진행.

## 8. 설정 교체 시점별 동작
| 교체(시크릿·주소·구성 ID 등) 시점 | 결과 |
|---|---|
| 시작 뒤 ~ 콜백 단계 7 전 | 단계 7의 `config_rev`가 달라 단계 8에서 0행 → `state_invalid`, 소비 없음(행 남음, 만료 정리). 회원은 새 설정으로 다시 시작 |
| 단계 7(스냅숏 읽음) ~ 단계 8 커밋 사이 | 스냅숏은 교체 전 값이고 버전이 저장값과 같으므로 소비 성공 → **교체 전 스냅숏으로 교환**. 교체 전 시크릿이 이미 폐기됐으면 제공자가 거절 → `token_exchange` 실패로 안전 종료(저장 0). 재시도 없음, 회원은 다시 시작 |
| 단계 8 커밋 뒤 | 교환은 스냅숏 그대로 진행(교체 영향 없음). 저장되는 계정의 앱 참조는 스냅숏 앱 ID. 이후 게시는 그때의 최신 설정을 쓰는 기존 규칙 그대로 |

## 9. 돌아갈 경로 허용 목록과 실패 안내 표시(코드 확인, `f96032e4c` 기준)
| return_kind | 경로 | 안내 | 지금 표시 조건 | 판정 |
|---|---|---|---|---|
| `settings` | `/settings` | `InstagramConnectNotice`(인스타 칸) | 항상 | ✅ (유튜브 칸 안내는 없음 ⚠️) |
| `script` | `/scripts/{uuid}` (uuid 형식 + 소비 뒤 그 회원 소유 확인, 아니면 `settings`) | `PostingSection` | 인스타 미연결일 때만 | ⚠️ 연결된 상태의 재연결 실패는 안 보임 |
| `videos` | `/videos` | `PostingSection`(영상마다) | 미연결일 때만, 영상 수만큼 반복 | ⚠️ 위와 같음 + 중복 |
- 성공은 `return_kind`의 화면으로, **실패는 §6 규칙대로 고정 `/settings`**(안내가 항상 보이는 곳). 후속 후보: 안내를 연결 분기 밖으로, `/videos`는 한 곳, 유튜브 안내 추가 — 이것들이 끝난 뒤에만 실패도 `return_kind` 화면으로 돌려보낼 수 있다.

## 10. 켜는 방법(운영은 꺼 둠)
- 서버 환경값 `SHOTS_OAUTH_STATE_V2=1`일 때만 새 방식(두 제공자 함께), 기본은 지금 방식. 표 SQL은 별도 번호 예약·Master 공유 DB 신호 뒤, `OAUTH_CONFIG_PEPPER`는 주인님 승인 뒤.
- 전환 뒤 옛 형식은 유예 없이 `state_restart`.

## 11. 시험 계획(무료, 로컬 — 실제 로그인·공격 재현 없음)
- **동시성은 서로 다른 DB 세션 2개**(로컬 Postgres, 한 프로세스 직렬 연결 불인정):
  1. A: `begin; delete … returning`(잠금, 커밋 보류) → B: 같은 문장 → B 대기를 `pg_stat_activity.wait_event_type='Lock'`로 관찰 → A `commit` → B 0행. 10회.
  2. **롤백 갈래**: A `rollback` → B 1행(정확히 하나만 진행) — 그리고 A 쪽 코드 경로에서는 제공자 호출 0회 확인(가짜 제공자 호출 횟수).
  3. **대기 중 만료**: 짧은 만료(예: 2초)로 행 생성 → A가 잠금 보유한 채 3초 대기 → A `rollback` → B는 `clock_timestamp()` 판정으로 0행(`now()`였다면 1행 — 대조로 함께 기록).
- 불일치: 회원·세션·제공자·설정 버전 하나씩 바꿔 0행, 행 유지.
- 설정 버전: 시크릿·주소·구성 ID·권한 각각 바꾸면 버전이 바뀌고, 같은 값이면 같음. 저장소·기록에 시크릿 원문 없음(센티넬 검사).
- 스냅숏: 단계 7 뒤 설정을 바꿔도 교환 함수가 받은 값이 스냅숏 값인지(가짜 교환 함수 인자 확인).
- 분류 순서: 옛 형식 → `state_restart`(일반 형식 오류보다 먼저), 비로그인 → `/login`(주소에 state 없음), 세션 클레임 없음 → `state_restart`, 각 경우 소비·제공자 호출 0회.
- 두 제공자 모두 위 표 적용, 유튜브 안내 표시 포함.
- 기록 경계: 센티넬이 기록에 나가지 않음(`tests/igConnect.test.mjs` 방식).

## 12. 범위 밖
- 이번 작업은 설계 문서만. 구현·표·환경값·배포·다른 프로그램(같은 state 방식을 쓰는 INSTA 등)은 포함하지 않는다.
