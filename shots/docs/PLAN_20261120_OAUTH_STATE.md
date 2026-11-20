# shots OAuth state — 만료·1회용·요청 묶음 설계(로컬 설계만, 운영 미적용)

> 2026-11-20 [역할: video] CC-MOVIE-01 · Master msg_c2089e128876(맥 검수 msg_7bfadfa95f2b) · 상태: **설계만, 코드·DB·운영 변경 0**

## 1. 지금 방식과 문제
- `src/lib/oauthState.ts`: state = `회원 id::돌아갈 경로`. 콜백은 「로그인한 회원 id = state의 id」만 확인(`src/app/api/instagram/callback/route.ts`, 유튜브 콜백도 같은 함수).
- 문제: ① 값이 예측 가능(회원 id는 다른 화면에도 쓰임) ② 만료 없음 ③ 여러 번 쓸 수 있음 ④ 이 브라우저가 시작한 연결인지 묶여 있지 않음. 로그인 회원 일치 확인 덕분에 남의 계정에 붙이는 공격은 막히지만, 같은 회원 브라우저에 공격자가 만든 연결 결과를 밀어 넣는 「로그인 CSRF」 유형을 완전히 막지 못한다.

## 2. 설계
| 항목 | 내용 |
|---|---|
| 값 | 연결 시작 때 서버가 무작위 32바이트(`crypto.randomBytes`, base64url) nonce를 만든다. state = `nonce` (경로·회원 id는 싣지 않음) |
| 저장 | httpOnly·Secure·SameSite=Lax 쿠키 `shots_oauth_<provider>` 1개에 `{nonceHash, userId, provider, returnTo, exp}`를 서버 비밀값(기존 서버 환경값 중 하나, 새 값이면 승인 필요)으로 HMAC 서명해 넣는다. DB 표는 만들지 않는다(쓰기 0) |
| 만료 | 10분. 쿠키 Max-Age도 600초 |
| 1회용 | 콜백이 쿠키를 읽은 즉시 삭제(성공·실패 모두). 같은 state로 두 번 오면 쿠키가 없어 거절 |
| 묶음 | 콜백 확인 순서: 쿠키 있음 → 서명 맞음 → 만료 안 됨 → provider 같음 → `hash(state) = nonceHash` → 로그인 회원 = 쿠키 userId → `checkProgramAccessApi` 허용(기존 확인 그대로) |
| 돌아갈 곳 | 쿠키의 returnTo(기존 `isSafeReturnPath` 검사 유지). 확인 실패 시 `/settings?error=instagram_connect_failed&reason=denied` |
| 기록 | `connectFailureLog`와 같은 규칙 — 단계 이름(예: `state_missing`·`state_expired`·`state_mismatch`)만, 값은 남기지 않음 |

## 3. 켜는 방법(운영은 꺼 둠)
- 서버 환경값 `SHOTS_OAUTH_STATE_V2=1`일 때만 새 방식, 기본은 지금 방식. 새 방식 코드는 `src/lib/oauthStateV2.ts`(순수 함수: 만들기·서명·검사)와 연결 시작·콜백의 분기 두 곳.
- 전환 중 안전: 켜기 직전에 시작된 연결은 옛 state로 돌아오므로, 켠 뒤 10분 동안은 옛 형식도 받는다(`::` 포함·쿠키 없음일 때만, 이후 제거).
- 운영에서 켜는 것은 리뷰·승인 뒤 별도 배포(환경값 추가는 주인님 승인).

## 4. 시험 계획(무료, 로컬)
- 순수 함수: 만들기→검사 통과, 서명 변조·만료·다른 provider·다른 nonce·두 번째 사용 거절, returnTo 이상 경로 무시.
- 콜백 분기: 쿠키 없음/있음 × 회원 일치/불일치 × 접근 허용/거절 표 시험(가짜 요청 객체).
- 기록 경계: 센티넬 값이 기록에 나가지 않음(`tests/igConnect.test.mjs`와 같은 방식).
- 유튜브 콜백(`src/app/api/youtube/callback`)도 같은 함수를 쓰므로 함께 적용·시험.

## 5. 범위 밖
- DB 표·운영 환경값·배포·다른 프로그램(INSTA 등 같은 방식 쓰는 곳)은 이번 설계에 포함하지 않는다. 같은 문제가 있는 프로그램 목록은 적용 승인 때 따로 대조한다.
