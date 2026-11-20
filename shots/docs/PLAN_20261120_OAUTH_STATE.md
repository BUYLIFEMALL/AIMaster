# shots OAuth state — 만료·1회용·요청 묶음 설계(로컬 설계만, 운영 미적용)

> 2026-11-20 [역할: video] CC-MOVIE-01 · Master msg_c2089e128876(맥 msg_7bfadfa95f2b) → A3 msg_0fde6549abd5(맥 msg_e77ef008442e) → **A4 msg_960503c99d79(맥 msg_d5d165794852)**
> 상태: **설계 문서만 — 구현·DB 변경·실제 로그인 시험·공격 재현 없음.** 코드 기준 `f96032e4c`(맥 정적 수락).

## 1. 지금 방식과 문제
- `src/lib/oauthState.ts`: state = `회원 id::돌아갈 경로`. 콜백은 「로그인한 회원 id = state의 id」만 확인(인스타·유튜브 콜백 공용).
- 문제: 예측 가능, 만료 없음, 여러 번 사용 가능, 시작한 로그인 세션·앱 구성과 묶이지 않음.
- 이미 들어간 방어(`695eab7b4`·`f96032e4c`): 확인 전 취소는 고정 `/settings`, 기록은 고정 코드만.

## 2. 설계 원칙
1. **정확한 묶음** — nonce는 (회원, 로그인 세션, 제공자, 앱 구성, 만료) 다섯 가지와 함께 저장하고, 콜백에서 다섯 가지가 모두 같을 때만 쓸 수 있다.
2. **확인 먼저, 소비는 나중** — 로그인 회원 확인과 프로그램 접근 확인(`requireUser`·`checkProgramAccessApi`)을 **소비 전에** 한다. 실패하면 소비하지 않고 거절(제공자 호출·DB 쓰기 0).
3. **불일치는 소비 없이 거절** — 소비 문장의 조건에 다섯 가지를 모두 넣어, 하나라도 다르면 0행(행은 그대로 남아 진짜 주인이 이어서 쓸 수 있음, 만료되면 정리).
4. **원자적 1회 소비** — 조건이 맞는 행을 한 문장으로 지우며 읽는다. 동시 요청은 하나만 행을 얻는다.
5. **효과 전 거절** — 소비 성공 전에는 토큰 교환·계정 조회·저장을 하지 않는다.
6. **전환 뒤 옛 방식 거절** — 새 방식을 켠 뒤 옛 형식 state는 받지 않고 「처음부터 다시 연결」 안내.

## 3. 저장소(설계 — 이번엔 만들지 않음)
`oauth_requests`(서비스 키만 접근, 회원 직접 접근 없음)

| 칸 | 내용 |
|---|---|
| `nonce_hash` | `sha256(nonce)` (고유). nonce 원문은 저장하지 않음 |
| `user_id` | 연결을 시작한 로그인 회원 |
| `session_id` | 시작 때 Supabase 로그인 토큰의 세션 식별자(`session_id` 클레임). 다른 브라우저·로그아웃 뒤 재로그인이면 달라짐 |
| `provider` | `instagram` / `youtube` |
| `app_ref_hash` | `sha256(앱 ID + ":" + 구성 ID 또는 "-" )` — 시작 때 쓴 앱 구성. 그사이 회원이 앱 ID·구성 ID를 바꾸면 불일치 |
| `return_kind`, `return_ref` | 아래 §6 허용 목록 |
| `expires_at` | 시작 + 10분 |

## 4. 연결 시작
1. `requireProgramAccess()`(기존).
2. 앱 구성 확인(기존 `resolveFacebookLoginApp`, 형식 오류면 기존처럼 멈춤).
3. nonce 32바이트(base64url) 생성 → 행 저장(위 칸 전부) → state = nonce → 로그인 창.

## 5. 콜백 순서
| 단계 | 확인 | 실패 시(모두 제공자 호출·DB 쓰기 0) |
|---|---|---|
| 1 | `error`·`code`·`state` 형식(state는 43자 base64url) | 고정 `/settings?…reason=denied` |
| 2 | 옛 형식(`::` 포함 또는 회원 id 모양) | 고정 `/settings?…reason=state_restart` — 「연결을 처음부터 다시 시작해 주세요」(새 이유 코드, 전환 뒤에만) |
| 3 | 로그인 회원(`requireUser`) + 현재 세션 id 읽기 | 로그인 화면 |
| 4 | `checkProgramAccessApi` 허용 | 고정 `/settings?…reason=no_access`(새 이유 코드) |
| 5 | 현재 앱 구성으로 `app_ref_hash` 계산(시작과 같은 함수) | 앱 없음 → `no_app` |
| 6 | **원자적 소비**: `delete from oauth_requests where nonce_hash=$1 and user_id=$2 and session_id=$3 and provider=$4 and app_ref_hash=$5 and expires_at>now() returning return_kind, return_ref` | 0행 → 고정 `/settings?…reason=state_invalid`(새 이유 코드). **불일치·만료·이미 사용·동시 경쟁에서 짐**이 모두 여기 — 소비 없음(불일치 행은 그대로) |
| 7 | 여기서부터 토큰 교환·계정 찾기·저장(지금 단계 이름·`connectFailureLog` 그대로) | 지금처럼 단계별 이유 코드 |
| 8 | 돌아갈 곳 = §6 허용 목록 | — |

- 새 이유 코드 `state_restart`·`state_invalid`·`no_access`는 `connectError.ts` 허용 목록·안내 문구에 함께 추가(구현 때).

## 6. 돌아갈 경로 허용 목록과 실패 안내 표시(코드 확인, `f96032e4c` 기준)
| return_kind | 경로 | 안내 컴포넌트 | 지금 표시 조건 | 판정 |
|---|---|---|---|---|
| `settings` | `/settings` | `InstagramConnectNotice`(설정 화면 인스타 칸 맨 위, `settings/page.tsx` 186줄) | 항상 | ✅ 보임 |
| `script` | `/scripts/{uuid}` (uuid 형식 + 소비 뒤 그 회원 소유 확인, 아니면 `settings`) | `PostingSection` 343줄 | **인스타 미연결일 때만**(`!instagramAccount` 안) | ⚠️ 이미 연결된 상태에서 다시 연결이 실패하면 안 보임 |
| `videos` | `/videos` | `PostingSection`(영상마다) | 미연결일 때만, **영상 수만큼 반복** | ⚠️ 위와 같음 + 중복 표시 |

- 후속 후보(구현 승인 필요, 이번엔 코드 변경 없음): ① `PostingSection`의 안내를 연결 여부 분기 **밖**(인스타 칸 제목 바로 아래)으로 옮김 ② `/videos`는 영상별 칸이 아니라 화면 맨 위 한 곳에서만 그림(`showConnectCard={false}`일 때 숨기고 페이지에 한 번). 그 전까지는 §5의 모든 실패를 고정 `/settings`로 보내면 항상 보인다 — 구현 때 기본값으로 둘 수 있음.

## 7. 켜는 방법(운영은 꺼 둠)
- 서버 환경값 `SHOTS_OAUTH_STATE_V2=1`일 때만 새 방식, 기본은 지금 방식. 표 생성 SQL은 별도 번호 예약·Master 공유 DB 신호 뒤.
- **전환 뒤 옛 형식은 받지 않는다**(유예 없음) — 켜기 직전 시작된 연결은 `state_restart` 안내로 다시 시작하게 한다.
- 운영 적용·환경값 추가는 리뷰·주인님 승인 뒤 별도 배포.

## 8. 시험 계획(무료, 로컬 — 실제 로그인·공격 재현 없음)
- **동시성은 서로 다른 DB 세션으로**(한 프로세스 안 한 연결로 순서대로 실행하는 방식은 인정하지 않음): 로컬 Postgres(예: Supabase CLI 로컬 또는 포터블 Postgres) 연결 2개 A·B.
  1. 같은 행을 만든 뒤 A: `begin; delete … returning`(행 잠금 획득, 커밋 보류)
  2. B: 같은 `delete … returning` → 대기 상태를 `pg_locks`/`pg_stat_activity`(B의 `wait_event_type = 'Lock'`)로 **관찰**
  3. A `commit` → B는 0행으로 끝남 / 반대로 A `rollback`이면 B가 1행 — 두 경우 모두 결과가 정해짐(결정적 관찰)
  4. 같은 절차를 10회 반복해 매번 정확히 한 세션만 행을 얻는지 확인
- 불일치: 회원·세션·제공자·앱 구성 하나씩 바꿔 소비 → 0행, 행은 남음(소비 없음) 확인.
- 순서: 가짜 요청·가짜 저장소로 단계 2~6 실패 각각에서 토큰 교환 함수 호출 0회, 소비 함수 호출 0회(단계 2~5 실패 시).
- 전환: 옛 형식 state → `state_restart`, 소비·제공자 호출 0회.
- 표시: 세 경로 각각 이유 코드별 안내 문구 렌더 확인(§6 후속 후보 적용 뒤 연결된 상태 포함).
- 기록 경계: 센티넬이 기록에 나가지 않음(`tests/igConnect.test.mjs` 방식).
- 유튜브 콜백(`src/app/api/youtube/callback`)도 같은 함수로 적용·시험.

## 9. 범위 밖
- 이번 작업은 설계 문서만. 구현·표·운영 환경값·배포·다른 프로그램(같은 state 방식을 쓰는 INSTA 등)은 포함하지 않는다.
