# REALTY-RESEND-QA-PACKET — 매물 알림 받는 곳별 다시 보내기 독립 검수 준비

- 작성: Claude-macrealestate (`CC-REALTY-MAC-01`, MacMini `term_25a63e63-f837-4897-8767-fe0ebe18f150`) · 2026-11-28
- 지시: Codex-master `msg_27d8597a1895` (REALTY-RESEND-QA-PACKET). 이 문서는 **읽기만 해서 정리한 검수 준비 자료**다 — 새 실행·발송·실계정·제품 편집·DB·설치·빌드·배포 0.
- 검수 순번·담당은 Master가 지정한다(이 문서는 배정이 아님).

## 1. 대상

| 항목 | 값 |
|---|---|
| 프로그램 | `realty-listing-alert` (부동산 실시간 매물 알림) |
| 커밋 | `e31249f6e` (2026-11-24, CC-REALTY-01) 「resend undelivered changes per recipient after definite failures」 |
| 운영 | v1.48로 배포됨(2026-11-25 `realty-listing-alert-62btv0fel`, DB·확장·ZIP v1.48 OK — `realty-listing-alert/docs/RELEASE_PREP_V148.md` 14행) |
| 이후 변경 | `e31249f6e..HEAD` 사이 아래 5경로·시험 파일 변경 **0** (2026-11-28 `git log` 확인) — 지금 HEAD 파일 = 배포된 판 |
| 독립 검수 결과 | 없음(`.ai/results`에 이 SHA를 다룬 결과 파일 0) |

### 확장 5경로 (줄 번호는 현재 HEAD 기준)

| 경로 | 바뀐 것 |
|---|---|
| `realty-listing-alert/extension/lib/resend.js` (새 파일, 74줄) | 판정·모으기·합치기 순수 함수: `isRetryable`·`errStatus`·`freshPending`·`mergePending`·`remember`·`nextPending`·`pendingLine`, 상수 `RESEND_KEY="resendPending"`·`RESEND_HOURS=24`·`RESEND_MAX=50`·`CHANNELS` |
| `realty-listing-alert/extension/background.js` | `deliver()`(486행~) 515~573행: 받는 곳별 모아 둔 것 읽기 → 받는 곳별 합쳐 보내기 → 결과로 다음 회차 목록 저장 |
| `realty-listing-alert/extension/lib/telegram.js` | `sendMessage`·`sendDocument` 실패 오류에 `status` 붙임(판정용) |
| `realty-listing-alert/extension/lib/notify.js` | `sendResendMail` 실패 오류에 `status` 붙임(판정용) |
| `realty-listing-alert/extension/lib/ownership.js` | `ACCOUNT_KEYS`에 `"resendPending"` 추가(계정 바꾸면 지워짐) |

함께 바뀐 것: `realty-listing-alert/tests/resend.test.ts`(새 시험 6개), `realty-listing-alert/package.json`의 `test` 목록에 그 파일 추가.

## 2. 앞서 대기 중인 맥미니 요청과 중복 여부

- **`msg_dd598af6ed6f`** (이전 담당 CC-REALTY-01 → 맥미니 테스터, 정적 검수 요청): 대상은 **`e31249f6e` + 상가 `72416228b`(관리자 층 진단 카드)** 두 건. 2026-11-28 Codex-mactest 회신 `msg_0acc056c2775` 「두 건 모두 대기」 — 아직 시작 전.
- **중복**: 이 문서의 대상(`e31249f6e`)은 `msg_dd598af6ed6f`의 앞 절반과 **같은 작업**이다. 새 요청으로 따로 세지 말고, Master가 순번을 정할 때 `msg_dd598af6ed6f`의 `e31249f6e` 부분을 이 자료로 진행하면 된다. `72416228b` 부분은 이 문서 범위 밖으로 그대로 남는다.
- 상가 결과 화면 사용량 줄 `ac31a59ee`(CX-QA-01 독립 검수 대기)도 이 문서와 무관하다.

## 3. 기대 동작과 기존 근거

### 3-1. 실패 응답에 따른 다시 보내기 허용 조건
- 다시 보낼 대상은 **확실한 실패만**: 응답 코드 `429` 또는 `500~599` — `resend.js:13-15 isRetryable`.
- 응답 코드 없음(네트워크·결과 불확실) = `0` → 모으지 않음 — `resend.js:18-20 errStatus`, `resend.js:66-69 nextPending`.
- `400·401·403·404` 등 다시 해도 실패할 오류 → 모으지 않음 — 같은 곳.
- 성공 → 그 받는 곳 목록을 비움 — `nextPending(ok=true)` 또는 `next[ch]` 초기값 `[]`(`background.js:524`)이 그대로 저장됨.
- 받는 곳별 상태 코드의 출처:
  - 텔레그램: `sendMessage` 오류의 `status`(`telegram.js`), `background.js:550-555`.
  - 이메일: `sendResendMail` 오류의 `status`(`notify.js`), `background.js:569`.
  - 카카오: `sendKakao`가 실패 때 `kakaoFailState(e)`로 `kakaoFailed.status`를 **그 자리에서 저장한 뒤** `false`를 돌려주고(`notify.js:103-121`), `background.js:561`이 그 값을 다시 읽어 판정.
- 기존 시험: `tests/resend.test.ts` 10-17행(429·500·503 = 다시 보냄, 0·400·401·403·404 = 안 보냄, `errStatus`).

### 3-2. 결과가 불확실할 때 중복 발송 방지
- 네트워크 오류(코드 0)는 모으지 않으므로 다음 회차에 같은 변동을 **다시 보내지 않는다**(지침 「결과 불확실하면 자동 재실행 금지」) — `resend.js:4`, 시험 32-36행.
- 텔레그램은 **글이 나간 뒤 파일만 실패**하면 모으지 않는다(변동은 이미 전달됨) — `background.js:545-554`(`msgSent`).
- 텔레그램 요약 글을 받지 않는 회원(`deliverTelegram === false`)은 파일만 받으므로 모으지 않는다 — `background.js:545`.
- 카카오 「연결 끊김」(같은 토큰으로 401·403 확인된 상태)이면 `sendKakao`가 보내지 않고 `false`를 돌려주며, 저장된 상태가 401·403이라 모으지 않는다 — `notify.js:87-89 shouldSkipKakao`, `background.js:561`.
- 이번에 보낸 변동과 모아 둔 변동이 겹치면 한 번만 넣는다(키 = 받는 곳 이름|종류|매물 번호) — `resend.js:28-45`, 시험 46-53행.
- 같은 변동이 다시 실패해도 **처음 실패 시각**을 그대로 두어 24시간 뒤에는 버린다(끝없이 다시 보내지 않음) — `resend.js:49-62`(`_at`), 시험 38-44행.

### 3-3. 받는 곳별 분리와 상한
- 저장 모양: `resendPending = { telegram: [...], kakao: [...], email: [...] }` — 받는 곳마다 따로 모으고 따로 합친다(`background.js:517-524`, `mergedFor(ch)`).
- 한 받는 곳의 모아 둔 변동은 그 받는 곳 글에만 붙는다 — `mergePending`은 원본을 복사해 쓰므로 다른 받는 곳에 섞이지 않음(시험 28-29행).
- 상한: **24시간·받는 곳마다 50건**(최근 50건만) — `resend.js:23-26 freshPending`, 시험 46-48행.
- 꺼진 받는 곳(`on[ch]=false`)의 모아 둔 것은 버려진다(`background.js:519`, 572행 조건).
- 변동이 없어 이번에 보내지 않은 받는 곳은 모아 둔 것을 그대로 둔다(24시간 지나면 버림) — `background.js:572`.
- 변동이 없어도 모아 둔 것이 있으면 그 받는 곳만 보낸다 — `background.js:520-522`(`anyPending`·`go`).
- 회원 PC 확장 저장소에만 있고, 계정을 바꾸면 지워진다 — `ownership.js` `ACCOUNT_KEYS`, 시험 55-58행.
- 회원에게 보이는 표시: 요약 맨 위 「⏪ 지난 회차에 이 받는 곳으로 못 보낸 변동 N건을 함께 보내요.」(`resend.js:72-74`), 카톡은 「⏪ 못 보낸 N건 포함 · 」, 메일은 노란 띠.

## 4. 검수 때 볼 점(기존 시험이 다루지 않는 곳)

`tests/resend.test.ts`는 **순수 함수만** 다룬다(외부 호출 0). 아래는 `background.js deliver()` 연결부라 시험이 없다 — 정적 읽기 또는 가짜 저장소·가짜 발송으로 확인할 후보다. **결함이라고 단정한 것이 아니라 확인할 질문**이다.

1. **중간 예외 때 저장 누락**: 받는 곳별 결과는 맨 끝 `set({ [RESEND_KEY]: next })`(573행) 한 번에 저장한다. 그 앞(예: 텔레그램 성공 뒤 카카오·메일 처리 중)에 잡히지 않은 예외가 나면 옛 `resendPending`이 그대로 남아, 이번에 이미 보낸 받는 곳에 다음 회차가 같은 변동을 다시 붙일 수 있는가. 각 발송은 `try/catch`·`.catch`·`false` 반환으로 감싸져 있으나 `tokenFingerprint`·`get`·`set`·`addLog` 실패는 어떻게 되는가.
2. **카카오 상태 값의 신선도**: `sendKakao`가 `false`를 돌려준 두 경우(실패·건너뜀) 모두 `kakaoFailed`를 읽는다. 실패 때는 방금 저장한 값이고, 건너뜀 때는 예전 401·403 값이라 모으지 않는다 — 이 해석이 맞는가.
3. **수동 실행(`trigger === "manual"`)**: 수동 실행은 모든 켜진 받는 곳에 보내므로 모아 둔 것이 그때 함께 나가고 성공하면 비워진다 — 의도와 맞는가.
4. **텔레그램 429의 `Retry-After`**: 다음 회차까지 기다리는 구조라 즉시 재시도는 없다(같은 회차 재전송 0) — 확인만.
5. **기록 크기**: 받는 곳마다 50건 상한이 실제 저장 크기를 묶는가(이벤트 객체 전체를 저장).

## 5. 재현·확인 방법(검수자용, 외부 호출 없이)

- 정적: 위 5경로를 `git show e31249f6e -- <경로>`로 읽고 3절 줄 번호와 대조.
- 기존 시험(실행은 검수 배정 뒤 검수자 판단): `cd realty-listing-alert && node --test tests/resend.test.ts tests/ownership.test.ts tests/kakaoFail.test.ts` — 네트워크·실계정 0. 이 작성 과정에서는 **실행하지 않았다**(지시 「새 실행 없음」).
- 연결부(4절) 확인이 필요하면: 가짜 `get/set`·가짜 `sendMessage/sendKakao/sendResendMail`로 `deliver()`를 부르는 시험이 따로 필요하다(지금 없음) — 만들지 여부는 Master 결정.
- 실기: 운영에서 실제 429·5xx가 나서 다시 보낸 사례는 아직 관측되지 않았다(마스터 플랜 4199행, `ce55871e7`). 실계정·실발송 시험은 이 문서 범위 밖.

## 6. 하지 않은 것

새 실행(시험 포함)·발송·실계정 로그인·제품 파일 편집·공유 문서 편집·DB·설치·빌드·배포·외부 API 모두 0. 비용 없음.
