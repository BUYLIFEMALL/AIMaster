# shots OAuth state — 만료·1회용·요청 묶음 설계(로컬 설계만, 운영 미적용)

> 2026-11-20 [역할: video] CC-MOVIE-01 · Master msg_c2089e128876(맥 msg_7bfadfa95f2b) → A3 보강 Master msg_0fde6549abd5(맥 msg_e77ef008442e)
> 상태: **설계만 — 코드·DB·운영 변경 0.** 공격 재현은 하지 않는다.

## 1. 지금 방식과 문제
- `src/lib/oauthState.ts`: state = `회원 id::돌아갈 경로`. 콜백은 「로그인한 회원 id = state의 id」만 확인(인스타·유튜브 콜백 공용).
- 문제: 예측 가능, 만료 없음, 여러 번 사용 가능, 이 브라우저가 시작한 연결인지 묶이지 않음, 돌아갈 경로를 확인 전 값에서 읽음.
- 이미 넣은 방어(A2·A3, `695eab7b4` 이후): 확인 전 취소는 고정 `/settings`로만, 기록은 고정 코드만.

## 2. 설계 원칙
1. **서버가 단 한 번만 소비하는 nonce** — 값의 진위는 서버 저장소의 원자적 소비로만 판단한다(브라우저 쿠키 서명만으로 판단하지 않음).
2. **확인 전에는 아무 효과 없음** — state 소비·검증이 끝나기 전에는 페이스북·구글 토큰 교환, 계정 조회, DB 쓰기를 하지 않는다.
3. **돌아갈 경로는 허용 목록** — 사용자가 보낸 문자열이 아니라 저장된 「경로 종류」로만 정한다.
4. **동시 요청은 하나만 통과** — 같은 state로 여러 콜백이 와도 소비에 성공한 하나만 진행하고 나머지는 거절한다.

## 3. 저장소와 원자적 소비
| 항목 | 내용 |
|---|---|
| 표(설계) | `oauth_requests(id uuid pk, nonce_hash text unique, user_id uuid, provider text, return_kind text, return_ref uuid null, created_at, expires_at)` — 서비스 키만 접근(RLS: 회원 직접 접근 없음). **이번엔 만들지 않음(DB 변경 0)** |
| 만들기 | 연결 시작(`connectInstagramAction` 등, 기존 `requireProgramAccess` 뒤): 무작위 32바이트 nonce(base64url) → `sha256(nonce)`만 저장, `expires_at = now() + 10분`, state = nonce |
| 소비(원자적) | 콜백 첫 단계: `delete from oauth_requests where nonce_hash = $1 and provider = $2 and expires_at > now() returning user_id, return_kind, return_ref` **한 문장**. 행 잠금으로 동시 요청 중 한 문장만 행을 받고(나머지는 0행) → 한 번만 통과. 만료·없음·provider 다름도 0행 |
| 정리 | 만료 행은 기존 30일 정리 작업에서 함께 삭제(`expires_at < now()`) |

## 4. 콜백 순서(효과 전 거절)
1. `error`·`code`·`state` 형식 확인 — 실패면 고정 `/settings?…reason=denied`(state 값 사용 안 함).
2. **원자적 소비** — 0행이면 `state_invalid`로 고정 `/settings` 안내, 토큰 교환 없음.
3. 소비한 행의 `user_id` = 지금 로그인 회원(`requireUser`) — 다르면 거절(효과 없음).
4. `checkProgramAccessApi` 허용 — 아니면 거절(효과 없음).
5. 여기서부터 토큰 교환·계정 찾기·저장(지금 단계 이름 그대로, 기록은 `connectFailureLog`).
6. 돌아갈 곳 = 허용 목록에서 `return_kind`로 고름.

## 5. 돌아갈 경로 허용 목록
| return_kind | 경로 | return_ref |
|---|---|---|
| `settings` | `/settings` | 없음 |
| `script` | `/scripts/{uuid}` | 영상 id(uuid 형식 검사 + 소비 뒤 그 회원 소유인지 확인, 아니면 `settings`) |
| `videos` | `/videos` | 없음 |
- 그 밖의 값은 만들 때 거절(`settings`로 바꿈). 실패 안내는 위 세 화면 모두 `InstagramConnectNotice`가 그림.

## 6. 켜는 방법(운영은 꺼 둠)
- 서버 환경값 `SHOTS_OAUTH_STATE_V2=1`일 때만 새 방식, 기본은 지금 방식. 표 생성 SQL은 별도 번호 예약·Master 공유 DB 신호 뒤.
- 전환 중: 켠 직후 10분은 옛 형식 state도 받되(이미 시작된 연결), 옛 형식은 돌아갈 경로를 무시하고 `/settings`로.
- 운영 적용·환경값 추가는 리뷰·주인님 승인 뒤 별도 배포.

## 7. 시험 계획(무료, 로컬 — 공격 재현 없음)
- pglite 격리: 만들기→소비 1회 성공, 두 번째 0행, 만료 0행, provider 다름 0행, **동시 소비 N개 중 정확히 1개 성공**(Promise.all로 같은 해시 delete…returning).
- 콜백 분기(가짜 요청·가짜 저장소): 소비 실패/회원 불일치/접근 거절 각각에서 토큰 교환 함수가 **호출되지 않음**(호출 횟수 0 확인).
- 돌아갈 경로: 허용 목록 밖·남의 영상 id → `/settings`.
- 기록 경계: 센티넬 값이 기록에 나가지 않음(`tests/igConnect.test.mjs` 방식).
- 유튜브 콜백(`src/app/api/youtube/callback`)도 같은 함수로 적용·시험.

## 8. 범위 밖
- 이번 작업은 설계 문서만. 표·운영 환경값·배포·다른 프로그램(같은 state 방식을 쓰는 INSTA 등)은 포함하지 않는다.
