# 리믹스 가사 보존 설계 (REMIX-LYRICS-PERSISTENCE-DESIGN A1)

- 작성: 2026-11-20 Claud(Music) `CC-MUSIC-01` (`claude-win-20261024-music`)
- 배정: Codex Master `msg_f975d4e660ca`, 주인님 「진행해」(2026-11-20)
- 범위: **설계 문서만.** 새 유료 호출·실데이터 재조회·SQL 적용·제품 코드 변경 없음. 아래 SQL은 제안이며 파일로 만들지 않았다.
- 계기: `lyric-video-studio/docs/IMPROVEMENTS.md` 2026-11-20 항목 — 운영에서 「보컬 추가」 리믹스를 가사 영상으로 넘기자 Suno 시간 가사가 빈 값이고 가사 글도 0자였다(증거 `lyric-video-studio/docs/evidence/remix-timed-lyrics-live-20261120.png`).

## 0. 통일 계약 (A3, 2026-11-20 Master `msg_503e2239aa81` — **이 절이 아래 본문·부록보다 우선**)

아래 1~10절과 부록 A1·A2는 작업 순서대로 쌓인 기록이다. 서로 다른 말이 있으면 이 절을 따른다(어긋났던 줄은 그 자리에 「→ 0절」로 표시).

### 0-1. 관측 범위(정정)
- 우리 저장소에는 Suno 응답의 **가사 칸이 있는지 없는지 관측한 기록이 없다.** `music/scripts/fix-stuck-track.mjs`는 `record-info` `sunoData[]`에서 `id`·`audioUrl`·`streamAudioUrl`·`imageUrl`·`duration`만 **읽었을** 뿐이라, 다른 칸(가사 포함)의 있고 없음을 보여 주지 않는다. 앞선 「가사 칸이 없는 모양만 관측됨」 표현은 틀렸다.
- 가사 칸은 문서(콜백 `data.data[].prompt`)에만 있다. `record-info`의 가사 칸은 **미관측**.

### 0-2. 가사 상태와 판정
| 상태 | 정하는 조건 |
|---|---|
| `provided_unverified` | 보컬 종류 + 문서 칸 `prompt`가 비어 있지 않음 + 보낸 지시문과 다름(부록 A1 2절 정규화). **실측 전 Suno 가사의 유일한 「있음」 상태** |
| `provided` | 실측 1회로 `record-info` 가사 칸 이름이 확정된 뒤에만 쓰는 상태(그 전 구현은 이 값을 쓰지 않음) — **판단 메모(2026-11-29)**: 칸 이름 `prompt`는 실측으로 확인됐으나 값이 보낸 가사의 되돌림이라(증거 `docs/evidence/remix-recordinfo-probe-20261129.json`) 실제 가창·별도 생성 가사의 출처 근거가 아님 → **Master 판정 `msg_dc3c83cbadad`: `provided`로 올리지 않음, 계속 `provided_unverified`**. 코드 변경 없음 |
| `empty` | 보컬 종류 + `prompt`가 빈 값·공백 또는 보낸 지시문과 **정규화 뒤 전문이 같음**(접두·일부·가사 혼합은 `provided_unverified`, PHASE1-PURE A2) |
| `not_applicable` | `add_instrumental`·연주곡 커버 |
| `unknown` | `prompt` 칸 자체가 없음, 추측 칸(`lyrics`·`lyric` 등)만 있음, 이 변경 전 기존 행, 보충 출처를 검증할 수 없음 |
- 추측 칸의 문자열은 저장하지 않는다(진단 표시만). `prompt` 외 이름을 가사로 쓰지 않는다.
- 정규화(명시): NFC → **허용 구간 표시만** 제거(고정 목록 `SECTION_TAGS`: intro·verse·pre-chorus·chorus·post-chorus·bridge·hook·refrain·interlude·break·instrumental·outro·end, 대소문자 무시·번호 1~2자리 허용) → 문장부호·기호 제거(그 밖 대괄호는 기호만 빠지고 **안의 글은 남음**) → 모든 공백을 하나로 → 앞뒤 공백 제거 → 소문자. 목록 밖 표시([Verse 1: 여자]·[Rap]·[Chorus x2])는 애매하므로 지우지 않아 미검증 후보로 남는다(PHASE1-PURE A3).
- 5,000 상한은 **유니코드 코드 포인트** 기준(서로게이트 쌍을 가르지 않음).
- 같은 오디오 번호가 여러 번 오면 **자르기 전 원문**과 상태가 모두 같을 때만 하나로, 다르면(5,000 뒤에서만 달라도) `unknown` + 충돌.

### 0-3. 생성 동기화(웹훅·수동 공통)
1. **같은 작업·단계**: 처리 시작 때 읽은 `task_id`(= 처리할 taskId)와 `extend_hop_count`(= hop)를 끝까지 들고 다닌다.
2. **잠금 소유권**: 잠금은 지금의 고정 표시(`__syncing__`) 대신 **처리마다 새 토큰**(예: `__syncing__:<무작위>`)으로 잡는다. 잠금 조건 = `id` + `task_id = taskId` + `extend_hop_count = hop` + `status = generating` + (잠금 비어 있음 또는 5분 지남). 5분 지난 잠금을 다른 처리가 **교체**하면, 옛 소유자의 이후 모든 쓰기는 토큰이 달라 **0행**이 된다.
3. **원자적 반영**: 변주 행 넣기와 리믹스 상태 바꾸기(완료·연장 전환·잠금 해제)를 **한 DB 함수(트랜잭션)**로 한다. 조건 = 위 잠금 조건 + 잠금 토큰 일치. 중간 상태(변주는 있는데 리믹스가 `generating`인 채 잠금 없음, 또는 `completed`인데 변주 0개)를 남기지 않는다. 같은 리믹스에 같은 `suno_audio_id`가 이미 있으면 그 항목은 넣지 않는다.
4. **외부 연장 중복 방지**: 연장 요청(유료 외부 호출)을 보내기 **전에** 같은 조건으로 「연장 예약」(예: `extend_hop_count = hop + 1`, `task_id = null`, 상태 `generating`, 예약 시각 기록)을 먼저 원자적으로 걸고, 예약에 성공한 처리만 요청을 보낸다. 요청 성공 → 새 `task_id`를 예약과 같은 조건으로 기록. 
5. **결과 불확실 시 재호출 금지**: 연장 요청이 시간 초과·연결 끊김처럼 **보냈는지 모르는** 상태로 끝나면 자동으로 다시 보내지 않는다(최상위 「결과가 불확실하면 자동 재실행 금지」). 그때까지 저장한 변주로 리믹스를 `completed` 처리하고 「연장 결과 불확실」을 기록한다. ~~분명히 거절된 요청(4xx 응답)만~~ → 0-7: **분명한 거절 근거**가 있을 때만 「연장 실패 → 현재 결과로 완료」, 4xx라도 근거가 없으면 불확실. 재시도는 회원이 직접 누를 때만.
6. **실패 표시**도 같은 조건·토큰. 늦게 온 옛 작업의 실패는 0행.

### 0-4. 보충(생성과 별개)
- 대상: **완료된(`completed`) 리믹스의 본인 변주**이고 상태가 `unknown`인 것만. 회원이 가사 영상에서 그 변주를 고를 때 1회, 회원 본인 Suno 키. 관리자 일괄 보충 없음.
- **검증된 출처**가 있을 때만 조회:
  - 변주에 `suno_task_id`가 있으면 그 작업 번호(저장 때 기록한 출처).
  - `suno_task_id`가 없는 옛 행은 리믹스의 `extend_hop_count = 0`일 때만 `remix.task_id`를 출처로 인정(연장이 없었으니 작업 번호가 바뀐 적 없음).
  - **`suno_task_id`가 없고 `extend_hop_count > 0`인 옛 연장 행은 조회하지 않고 `unknown` 유지** — 응답에 같은 오디오 번호가 있더라도 출처를 검증할 수 없으므로 채우지 않는다.
- 조회 결과에서 **같은 `suno_audio_id`** 항목의 `prompt`만, **그 한 행만** 바꾼다(조건: `id` + `user_id` + `lyrics_status = unknown`). 이미 다른 상태면 0행.
- 조회 안 함(키 없음·출처 미검증·14일 지남 추정·이번 접속에서 이미 시도) → 호출 0, 변경 0행.

### 0-7. 연장 예약 상태 전이 (A4, Master `msg_9de01ca0ee9b`)
리믹스 행에 `extend_gen`(세대, 정수)·`extend_owner`(예약한 처리의 토큰)·`extend_expires_at`(만료, 예: 예약 + 10분)·`extend_state`(`none`·`reserved`·`sent`·`uncertain`·`failed`)를 둔다.

| 지금 상태 | 사건 | 다음 상태 | 쓰기 조건 |
|---|---|---|---|
| `generating`(T0, hop 0, 잠금 tok) | 저장 + 연장 필요 | `reserved`: hop 1, `task_id` null, gen+1, owner tok, 만료 시각, 잠금 해제 | 변주 넣기와 **한 함수**, 잠금 조건(0-3) |
| `reserved` | 전송 전 종료 | 그대로 → 만료 뒤 정리: `completed` + `uncertain` | 정리 조건: `extend_state=reserved and now ≥ 만료 and gen = 읽은 gen` |
| `reserved` | 전송 중 시간 초과·연결 끊김 | `completed` + `uncertain` | gen·owner 일치 |
| `reserved` | 응답에 taskId T1 | `sent`, `task_id` T1 | **확정 조건**: gen·owner 일치 + `task_id is null` + 만료 전. 0행이면(이미 정리·다른 세대) T1은 기록에만 남기고 상태는 건드리지 않음 |
| `reserved` | 분명한 거절(아래) | `completed` + `failed` | gen·owner 일치 |
| `reserved` | 그 밖 응답 | `completed` + `uncertain` | gen·owner 일치 |
| `sent`(T1) | T1 결과(콜백 또는 조회) | 0-3 저장 흐름 | 0-3 잠금 조건(task T1, hop 1) |

- **빠른 콜백**: 확정 전에 T1 콜백이 오면 웹훅은 `task_id=T1` 행을 못 찾아 무시한다. 확정 뒤 수동 동기화·화면 진입의 `record-info(T1)` 조회로 회복한다(콜백만 믿지 않는 v1.37 구조 그대로).
- **작업 번호를 잃음**(전송 뒤 응답 전 종료): 만료 뒤 `completed` + `uncertain`. **자동 재발송 0** — 잃은 T1은 회원 크레딧이 쓰였을 수 있다는 안내만.
- **분명한 거절**: HTTP 응답을 받았고, 본문 JSON을 해석했고, 본문 `code`가 400·401·404·413 중 하나이면서 HTTP 상태와 같고, 본문에 `taskId`가 없을 때만. 405·429·430·455는 문서끼리 뜻이 엇갈려(`SUNOAPI_REFERENCE.md` 59줄 단서) 불확실로 둔다. 본문 해석 불가·5xx·`taskId` 없는 200 성공도 불확실.

### 0-8. 보충 UPDATE 직전 재확인 (A4)
조회가 끝난 뒤 쓰기는 **한 문장의 UPDATE**로 하고, WHERE에 모두 넣는다 — 하나라도 어긋나면 0행:
변주 `id`·`user_id`(본인)·`remix_id` 일치 / `lyrics_status = 'unknown'` / 리믹스 `user_id` 본인·`status = 'completed'`·**회원 원문 `lyrics` 비어 있음** / 출처 = (변주 `suno_task_id` = 조회한 taskId) 또는 (변주 `suno_task_id is null` and 리믹스 `extend_hop_count = 0` and 리믹스 `task_id` = 조회한 taskId) / 변주 `suno_audio_id` = 응답 항목 `id`.
회원 원문이 이미 있으면 조회 자체를 하지 않는다(호출 0). 표본 FILL-09~14.

### 0-9. 두 위험이 필요한 이유와 1차 분리 가능성 (A4 비교)
| 항목 | 왜 막아야 하나 | 가사 보존과의 관계 |
|---|---|---|
| 연장 경합·예약 | 같은 결과 중복 저장, **유료 연장 이중 호출**, 결과 고아(회원 크레딧 손실) | 가사 저장이 없어도 **지금 있는 결함**(코드 관찰). 가사를 넣으면 중복 행에 가사도 중복될 뿐, 결함의 종류는 같다 |
| 보충 | 다른 곡·다른 회원 가사를 잘못 채우거나 회원 원문을 덮을 위험(개인정보·정확성) | 기존 리믹스에만 필요. 14일 보관 때문에 지금 있는 리믹스에는 효과가 거의 없음 |

**1차 후보에서 분리 가능** — 1차 = 「저장 때 가사 넣기만」: `SunoCallbackItem.prompt` 읽기 + `classifyRemixLyrics` + 변주 행에 `suno_task_id`·`lyrics`·`lyrics_status` 3칸을 **지금의 insert에 더하기**, 가사 영상은 회원 원문 우선·`provided_unverified` 안내·`suno_task_id` 우선 사용. 자동 연장 흐름·잠금·보충은 손대지 않는다.
- 장점: 스키마 칸 3개만, 경합 코드 변경 없음, 시험 범위 작음(표본 PAIR·ABSENT·GUESS·ECHO·EMPTY·NA·CASE·LEN·PRIO).
- 남는 위험: 기존 경합으로 중복 행이 생기면 가사도 중복 저장(새로 생기는 위험 아님). 보충이 없으니 옛 리믹스는 지금처럼 붙여 넣기.
- 권장 순서: 1차 저장 때 가사 → 2차 연장 경합·예약(0-3·0-7, DB 함수 필요, 가사와 무관한 기존 결함 수정) → 3차 보충(0-4·0-8, 필요할 때만).

### 0-5. 소비처 계약
회원 원문(`remix.lyrics`) > `provided`/`provided_unverified`(확인 안내) > 빈 가사(붙여 넣기 안내). 시간 가사 작업 번호 = `variant.suno_task_id`, 없으면 0-4와 같은 출처 규칙(옛 연장 행은 `remix.task_id`도 믿지 않고 시간 가사 요청 안 함 — 「이 곡은 시간 가사를 받을 수 없습니다」).

### 0-6. 스키마 보정(제안, 적용 안 함)
6절 제안에 더해 `music_track_remixes`에 `extend_reserved_at timestamptz`, 잠금 토큰은 기존 `error_message` 칸을 그대로 쓰거나 `sync_lock text` 칸 추가 중 구현 때 택1. 원자적 반영용 DB 함수 1개(`save_remix_result(...)`, `security definer`, 위 조건 검사). 모두 승인 뒤.

## 1. 지금 구조(코드 근거)

| 단계 | 위치 | 하는 일 | 가사 처리 |
|---|---|---|---|
| 요청 | `music/lib/actions/remix.ts` 91·254·280~311줄 | 종류 4개(`cover`·`add_vocals`·`add_instrumental`·`mashup`) | 회원이 넣은 가사만 `music_track_remixes.lyrics`에 저장. 안 넣으면 `null` |
| Suno 요청 본문 | `music/lib/ai/suno.ts` 487~523줄 `requestSunoRemixMode`, 커버는 `requestSunoRemix` | `lyrics`가 있으면 그것, 없으면 `prompt`에 영어 지시문(`buildDefaultRemixPrompt`, remix.ts 37줄) | 회원 가사가 없으면 가사는 Suno가 지음 |
| 결과 받기 | `music/app/api/webhooks/suno/route.ts` 102~136줄 | 콜백 본문은 쓰지 않고 `verifiedResult` → `checkSunoGenerationStatus`(`record-info`)로 다시 조회 | — |
| 결과 읽기 | `music/lib/ai/suno.ts` 806~832줄 | `sunoData[]`에서 id·오디오·커버·제목·길이만 꺼냄 | **곡별 가사(`prompt`)를 읽지 않음**(타입 `SunoCallbackItem` 758줄에도 칸 없음) |
| 저장 | `music/lib/remixSync.ts` 70~77줄 | 변주 행에 `suno_audio_id`·`audio_url`·`image_url`·`duration_seconds` | 가사 저장 없음(`music_track_remix_variants`에 칸 없음, 마이그레이션 `0010_track_remix.sql` 30~38줄) |
| 자동 연장 | `remixSync.ts` 95~151줄 | 목표 길이 90% 미만이면 `/generate/extend`, **같은 리믹스 행의 `task_id`를 새 작업 번호로 덮어씀** | 연장 단계 변주는 원래 작업 번호를 잃음 |
| 가사 영상 | `lyric-video-studio/src/lib/suno.ts` 62~80·99~120줄 | 리믹스 변주를 읽어 가사 글 = `remix.lyrics`, 시간 가사 = `remix.task_id` + 변주 `suno_audio_id` | 회원 가사가 없으면 0줄 |

Suno 문서 근거(`music/docs/SUNOAPI_REFERENCE.md`): 51줄 「성공 `data.data[]`: id, audio_url, …, **prompt**, …」, 37줄 「customMode true에서 `prompt`는 그대로 **가사**로 불림」, 90줄 「연장 요청에 영어 지시문을 `prompt`로 보내면 그대로 불릴 위험」.

## 2. 리믹스 종류별 제공값

| 종류 | 회원 가사 | 우리가 보내는 것 | Suno가 돌려줄 수 있는 곡별 가사 | 자동 연장 | 시간 가사 대상 |
|---|---|---|---|---|---|
| `cover` 보컬 | 선택 | 가사 있으면 그 가사(혼성이면 듀엣 지시 한 줄 덧붙임), 없으면 영어 지시문 | 있음(문서상 `prompt`) — 실제 값은 미확인 | **함** (`target_duration_seconds`는 cover만, remix.ts 263줄) | 예 |
| `cover` 연주곡(`instrumental`) | 없음 | 가사·prompt 없음 | 없음 | 함 | 아니오 |
| `add_vocals` | 선택 | 가사 있으면 `lyrics`, 없으면 영어 지시문 `prompt` | 있음(문서상) — 실제 값 미확인 | 안 함 | 예 |
| `add_instrumental` | 없음(254줄에서 강제 `null`) | `tags`만 | 원곡 보컬의 가사일 수 있음 — 미확인 | 안 함 | 아니오(가사 영상이 이미 막음, suno.ts 73줄) |
| `mashup` | 선택 | 가사 있으면 `lyrics`, 없으면 영어 지시문 | 있음(문서상) — 미확인 | 안 함 | 예 |

**미확인 위험 두 가지**(실제 응답으로만 판정 가능):
1. 회원 가사 없이 보낸 영어 지시문(「Sing this song in …」)을 Suno가 가사로 불렀을 수 있다. 그러면 돌려받는 `prompt`가 우리 지시문과 같다 → 아래 3절에서 「가사 아님」으로 분류한다.
2. 연장 결과의 `prompt`가 전체 가사인지 이어 붙인 부분만인지 모른다.

## 3. 가사 상태 구분 — 「없음」과 「미제공」을 나눈다

변주 행마다 상태 하나를 둔다.

| 상태 | 뜻 | 정하는 때 | 가사 영상에서 |
|---|---|---|---|
| ~~`provided`~~ → 0절: 실측 전에는 `provided_unverified` | Suno가 준 곡별 가사를 저장함 | 보컬 종류 + 응답 `prompt`가 비어 있지 않고 우리 지시문과 다름 | 가사 글로 채움(회원 원문이 있으면 회원 원문 — 0-5) |
| `empty` | 보컬 종류인데 Suno가 가사를 안 주거나 빈 값·우리 지시문 그대로 | 저장 시 판정 | 회원 가사(`remix.lyrics`)가 있으면 그것, 없으면 「가사를 붙여 넣어 주세요」 |
| `not_applicable` | 가사가 원래 없는 종류(`add_instrumental`·연주곡 커버) | 저장 시 종류로 판정 | 지금처럼 가사·시간 가사 모두 받지 않음 |
| `unknown` | 이 변경 전 기존 행, `prompt` 칸 없음, 추측 칸만(→ 0-2) | 칸 기본값 | `remix.lyrics`(지금 동작 그대로) + 0-4 조건을 만족할 때만 1회 보충 |

판정 규칙(순수 함수 하나로, 시험 가능하게):
```
classifyRemixLyrics(mode, instrumental, returnedPrompt, sentPrompt) →
  instrumental || mode === "add_instrumental"        → not_applicable
  returnedPrompt 공백 제거 후 빈 값                     → empty
  returnedPrompt === sentPrompt(공백·대소문자 정규화)   → empty   (지시문이 그대로 돌아온 경우)
  prompt 칸 자체가 없음(추측 칸만 있어도)              → unknown  (→ 0-2)
  그 밖                                              → provided_unverified (5000자에서 자름, → 0-2)
```
`sentPrompt`는 요청 때 보낸 영어 지시문이다. 리믹스 행에 따로 저장하지 않아도 `buildDefaultRemixPrompt(lang, vocal_gender)`로 다시 만들 수 있다(두 값 모두 리믹스 행에 있음).

## 4. 기존 행 호환과 복구

- **스키마는 더하기만** 한다(널 허용 칸 + 기본값). 지금 배포된 코드는 새 칸을 모르고 넣지도 않으므로 그대로 동작하고, 그 행은 `unknown`이 된다. 배포 순서는 「DB 칸 추가 → 코드 배포」. 반대로 해도 깨지지 않게, 새 코드는 칸이 없을 때(조회 오류 42703) 예전 방식으로 내려간다.
- **연장 단계 작업 번호 보존**: 변주마다 자기를 만든 Suno 작업 번호(`suno_task_id`)를 저장한다. 시간 가사 요청은 `variant.suno_task_id ?? remix.task_id`. 기존 행은 비어 있으니 지금과 같다.
- **기존 행 가사 보충(선택, 회원 동작 때만)**: 회원이 가사 영상에서 `unknown` 리믹스 변주를 고를 때, 서버가 **그 회원 본인 Suno 키**로 **0-4의 검증된 출처**(변주 `suno_task_id`, 없으면 연장 없던 리믹스의 `remix.task_id`만)를 1회 조회해 같은 `suno_audio_id`의 `prompt`를 찾으면 채운다. 생성이 아니라 상태 조회다.
  - 관리자가 회원 키로 한꺼번에 돌리는 일괄 보충은 하지 않는다(회원 본인 계정·키 최상위 규칙 — 회원이 하지 않은 호출).
  - ~~연장된 cover의 앞 단계 변주는 `remix.task_id`로 조회~~ → 0-4: `suno_task_id` 없는 옛 연장 행은 **조회하지 않고** `unknown` 유지(오디오 번호가 겹쳐도 채우지 않음).
  - Suno 결과 보관은 **14일**로 기록돼 있다(`music/docs/PLAN_20261021_ADD_VOCALS_MASHUP.md` 11줄 「결과 14일 보관」, 원출처 sunoapi.org 문서 요약 — 우리 실측은 아님). 그래서 보충은 만든 지 14일 이내 리믹스에만 의미가 있고, 2026-10-21~22에 만든 기존 리믹스 6+건은 대상이 아니다(부록 A1 1-3). 못 찾는 옛 리믹스는 회원이 가사를 붙여 넣는다.
- **되돌리기**: 코드만 되돌리면 새 칸은 쓰이지 않을 뿐 남아 있어도 해가 없다. 칸 삭제는 필요하지 않다.

## 5. 가사 노출과 소유권

- 가사는 **변주 행 안**에 둔다 → 같은 행의 기존 정책(`music_track_remix_variants_owner_select`, `auth.uid() = user_id`)으로 본인만 읽는다. 새 공개 경로를 만들지 않는다.
- 변주 표에는 본인 `update` 정책이 없다(0010 56~58줄). 저장·보충은 서버 관리자 연결에서 **`user_id`를 직접 조건으로 걸어** 한다(지금 웹훅·가사 영상과 같은 방식). 회원 화면이 가사를 직접 고치는 기능은 이번 범위가 아니다.
- 보관: 리믹스 행이 30일 정리(`music/app/api/cron/cleanup/route.ts` 119~125줄)로 지워지면 변주가 함께 지워져(`on delete cascade`) 가사도 사라진다. 보관 열외 회원(`retention_exempt`) 규칙도 그대로 따라간다. 별도 정리 코드가 필요 없다.
- 기록: 가사 원문을 로그·오류 메시지·요청함에 남기지 않는다(길이·상태만).
- 다른 프로그램: 가사 영상은 자기 회원 행만 읽는다(`ownVariant`의 `.eq("user_id", userId)`). 플레이리스트(`playlist-channel-studio/src/lib/remixTracks.ts`)는 가사를 쓰지 않으므로 바꿀 것 없음. 메인 「내 자료함」 트리거는 리믹스 표를 읽지 않는다(트리거 대상은 `free_music_tracks`·`ams_generations`·`music_track_variants`).

## 6. 필요한 스키마(제안, 적용하지 않음)

```sql
-- 제안: music/supabase/migrations/00xx_remix_variant_lyrics.sql (승인 뒤에만 파일 생성·적용)
alter table public.music_track_remix_variants
  add column suno_task_id text,                 -- 이 변주를 만든 Suno 작업 번호(자동 연장 단계별)
  add column lyrics text,                        -- Suno가 돌려준 곡별 가사(5000자 이내)
  add column lyrics_status text not null default 'unknown'
    check (lyrics_status in ('provided','provided_unverified','empty','not_applicable','unknown'));
-- provided_unverified: 문서상 칸(prompt)에서 받았지만 record-info 칸 이름이 실측으로 확인되기 전(부록 표본 계획 참고)
```
- 새 정책 없음(기존 본인 읽기 정책이 행 전체에 적용). 인덱스 불필요(행 단위 조회만).
- 운영 DB 공용이라 Lab 시험 DB가 없다 → 적용은 승인 뒤 운영에 한 번, 적용 직후 칸 존재·기본값만 읽기 확인.

## 7. 코드 변경 범위(구현 단계 — 승인 뒤)

| 파일 | 변경 | 비고 |
|---|---|---|
| `music/lib/ai/suno.ts` | `SunoCallbackItem`에 `prompt?: string` 추가, `checkSunoGenerationStatus`가 `t.prompt` 읽기 | **공용 기준 코드 `suno-api-client`** → `check-shared-modules.mjs --sync`로 `ai-music-studio`·`shots` 사본 반영. 선택 칸 추가라 사본 쪽 동작 변화 없음 → 급하지 않은 변경, 다음 배포 때 함께 |
| `music/lib/remixSync.ts` | 변주 행에 `suno_task_id`(현재 `remix.task_id`), `lyrics`, `lyrics_status`(`classifyRemixLyrics`) 저장 | 판정 함수는 새 파일 `music/lib/remixLyrics.ts`(순수 함수) |
| `lyric-video-studio/src/lib/suno.ts` | `ownVariant` 리믹스 분기: 가사 글·시간 가사 작업 번호·보충은 **0-4·0-5 계약대로**(회원 원문 우선, `provided_unverified` 확인 안내, 옛 연장 행은 `remix.task_id`도 쓰지 않음) | 가사 영상 버전 +0.01 |
| `music/components/remix/RemixCard.tsx` | (선택) 가사가 있는 변주에 「가사 보기」 접기 | 범위 확대라 별도 판단 |

## 8. 합성 검증 계획(유료 호출 0)

모두 가짜 응답으로 하는 자동 시험이다.
1. `classifyRemixLyrics` 표 시험: 종류 4개 × 연주곡 여부 × 응답 가사(있음·빈 값·공백만·우리 지시문과 같음·5000자 초과) → 기대 상태와 저장 값.
2. `checkSunoGenerationStatus` 파싱 시험: `record-info` 가짜 응답 — 낙타 표기·밑줄 표기, `prompt` 있음·없음 → `tracks[].prompt`.
3. `saveSunoRemixResult` 시험: 가짜 Supabase로 넣는 행 모양 확인(새 칸 3개), 자동 연장 단계에서 단계마다 `suno_task_id`가 그 단계 작업 번호인지.
4. 가사 영상 `ownVariant`·`fetchSunoTimedLines` 시험: 상태별 가사 글 우선순위, 작업 번호 선택(`suno_task_id` 우선), 칸이 없는 옛 DB(오류 42703)에서 예전 동작으로 내려가는지, 다른 회원 행을 못 읽는지.
5. 보충 경로 시험: `unknown` → 조회 결과에 같은 오디오 번호가 있을 때만 채움, 없으면 `unknown` 유지·재호출 없음, 키 없으면 호출 안 함.
6. 기존 시험 회귀: `music` 리믹스·웹훅 시험, `lyric-video-studio` 전체, `playlist-channel-studio` `remix-tracks.test.mjs`(88개), 공용 사본 일치 검사.

**실제 확인(별도 승인 필요, 지금 하지 않음)**: 배포 뒤 시험 계정으로 「보컬 추가」 리믹스 1회(Suno 크레딧) 또는 기존 리믹스 `record-info` 조회 1회(상태 조회)로, 응답 `prompt`가 실제 가사인지·우리 지시문인지 확인. 2절의 미확인 위험 두 가지가 여기서 판정된다.

## 9. 결정 항목(Master·주인님)

1. 6절 스키마 적용(운영 DB, 더하기만) — 승인 필요.
2. 4절 「회원 동작 때 1회 보충」을 넣을지(넣지 않으면 기존 리믹스는 지금처럼 회원이 가사를 붙여 넣음).
3. 2절 위험 1이 사실로 확인되면, 회원 가사 없는 보컬 리믹스에 영어 지시문 대신 무엇을 보낼지(예: `prompt`를 비우고 Suno 자동 가사 모드로) — 별도 플랜.
4. 실제 확인 1회의 방식(새 리믹스 생성 vs 기존 리믹스 상태 조회).

## 10. 비용

- 이 설계: 없음(문서만).
- 구현 단계 예상: 빌드 2회(music, lyric-video-studio; 공용 사본은 다음 배포 합류), 실제 확인 Suno 1회(승인 뒤). 회원 쪽은 보충 조회가 상태 조회라 생성 크레딧이 들지 않을 것으로 보지만 미확인.

## 부록 A1 확인 (REMIX-LYRICS-A1-READBACK, 2026-11-20, Master `msg_94dff54477b5`)

범위: 저장소에 이미 있는 자료만 읽음. 새 API 호출·제품 코드·SQL·운영 변경 없음.

### 1. 곡별 `prompt`의 실제 근거 — 「문서 근거만 있고 실측 원문은 없음」

| 번호 | 자료 | 알 수 있는 것 | 한계 |
|---|---|---|---|
| 1-1 | `music/docs/SUNOAPI_REFERENCE.md` 51줄 | 콜백 성공 `data.data[]`에 `prompt`가 있다고 적힘(sunoapi.org 문서 요약) | 콜백 형식 설명이다. 우리는 콜백 본문을 쓰지 않고(v1.37, `music/AGENTS.md` 372줄~) `record-info`로 재조회한다. **`record-info`의 `sunoData[]`에도 `prompt`가 있는지는 문서에도 우리 기록에도 없음** |
| 1-2 | `music/scripts/fix-stuck-track.mjs` 68~104줄 | 실제 `record-info` 응답을 다룬 스크립트 — `sunoData[]` 항목이 낙타 표기(`audioUrl`·`streamAudioUrl`·`imageUrl`·`id`·`duration`) | `prompt`는 읽지 않아 존재 여부 관찰 없음 |
| 1-3 | `music/docs/PLAN_20261021_ADD_VOCALS_MASHUP.md` 11줄 | 결과 14일 보관 | 실측 아님. 지금(11-20) 남은 시험 계정 리믹스는 모두 10-21~22 생성 → 보관 기간 지남 |
| 1-4 | `music/AGENTS.md` 364줄(10-22 실호출 3회) | 보컬 추가(MR 반주·여성)·반주 추가·매시업 각각 2곡씩 저장됨 | 무엇이 불렸는지(가사·지시문) 기록 없음. 보컬 추가는 회원 가사 없이 영어 지시문 `prompt`로 보냈음(운영 `lyrics` 0자, 11-20 읽기) |
| 1-5 | 타입 `music/lib/ai/suno.ts` 806~817줄 | 우리가 기대하는 `sunoData` 칸 목록 | 우리 코드가 정한 모양일 뿐, Suno가 실제로 주는 칸의 전부가 아님 |

결론: **`prompt`가 `record-info`에 있다는 것은 미확인**이다. ~~구현은 `prompt`·`lyric`·`lyrics` 어느 이름이든 읽고~~ → 0-2: 가사 후보는 `prompt` 하나만, 추측 칸 문자열은 저장하지 않으며, `prompt` 칸이 없으면 `unknown`.

### 2. 영어 생성 지시문 구분의 한계

설계 3절은 「돌려받은 가사 = 보낸 지시문(정규화 비교)」이면 `empty`로 본다. 이 규칙이 놓치는 경우:

| 경우 | 결과 | 대응 |
|---|---|---|
| Suno가 지시문을 그대로 불렀지만 응답 가사에 `[Verse]` 같은 구간 표시를 붙이거나 줄을 나눠 돌려줌 | 같음 비교 실패 → 잘못 `provided` | 비교 전 구간 표시 `[...]`·줄바꿈·문장부호 제거 후 비교. ~~「지시문 첫 문장으로 시작」도 같은 취급~~ → PHASE1-PURE A2: 접두 일치는 지시문으로 보지 않음(미검증 후보 유지) |
| 혼성 듀엣 지시가 붙은 변형(`buildDefaultRemixPrompt` 혼성 분기) | 기본 문장만 비교하면 실패 | `lang`·`vocal_gender`로 두 형태 모두 만들어 비교 |
| 회원이 넣은 가사 + 듀엣 지시 한 줄(`buildRemixPrompt` 49줄) | 가사이므로 `provided`가 맞음 | 회원 가사가 있으면 지시문 비교를 하지 않음 |
| Suno가 지시문을 「주제」로 읽고 새 가사를 지어 줌 | 다르므로 `provided` — 맞음 | — |
| 지시문을 번역·요약해 불렀거나 일부만 섞음 | 구분 불가 | 한계로 인정. `lang`이 한국어인데 가사가 영어뿐이면 「의심」 표시만(상태는 `provided`, 가사 영상에서 「가사를 확인해 주세요」 안내) — 자동 판정하지 않음 |
| `lang`이 영어인 리믹스 | 영어 여부로 의심 판단 불가 | 의심 표시 규칙을 적용하지 않음 |
| 연장 단계 `buildExtendContinuationPrompt`(remixSync 37~43줄, cover만) | 연장 결과의 가사가 그 지시문일 수 있음 | 연장 단계 비교 대상에 연장 지시문도 넣음 |

이 판정은 「가사 영상에 보여 줄지」만 정하고, 회원 곡 자체는 바꾸지 않는다. 근본 해결(지시문을 가사 칸으로 보내지 않기)은 설계 9절 결정 3번.

### 3. 합성 시험 입력표

#### 3-1. 자동 연장 전후 작업 번호(cover만)

| 시험 | 입력 | 기대 |
|---|---|---|
| E1 | 리믹스 `task_id=T0`, hop 0 응답 2곡(id A1·A2, 60초) → 목표 180초 → 연장 요청 성공 `T1` | A1·A2 행 `suno_task_id=T0`, 리믹스 `task_id=T1`·`extend_hop_count=1`·`generating` |
| E2 | E1 다음 hop 1 응답 2곡(B1·B2, 170초) | B1·B2 `suno_task_id=T1`, A1·A2는 그대로 T0, 리믹스 `completed` |
| E3 | 연장 요청 실패(예외) | A1·A2 `T0`, 리믹스 `completed`, 작업 번호 그대로 T0 |
| E4 | hop 3(상한)에서 또 짧음 | 연장 안 함, 상한 도달 행도 자기 hop 작업 번호 |
| E5 | 가사 영상 시간 가사: A1 고름 | 요청 `taskId=T0, audioId=A1`(지금 코드는 T1을 씀 → 시험이 고친 뒤 통과해야 함) |
| E6 | 옛 행(`suno_task_id` 없음) 고름 | `remix.task_id` 사용(지금 동작 유지) |
| E7 | `add_vocals`(연장 없음) | 행 `suno_task_id = remix.task_id` |

#### 3-2. 다곡 응답에서 가사가 섞이지 않음

| 시험 | `sunoData` 입력 | 기대 |
|---|---|---|
| M1 | `[{id:A, prompt:"가사 가"}, {id:B, prompt:"가사 나"}]` | A행 「가사 가」, B행 「가사 나」 |
| M2 | 순서 뒤바뀜 `[{id:B,…나}, {id:A,…가}]` | 위와 같음 — 저장 짝은 배열 순서가 아니라 `id` 기준 |
| M3 | A만 `prompt`, B는 칸 없음 | A `provided_unverified`, B `unknown`(→ 0-2) |
| M4 | B `prompt:""`·공백만 | B `empty` |
| M5 | A 오디오 주소 없음(건너뜀), B 정상 | B행만 저장되고 가사도 B 것 — 건너뛴 A의 가사가 B로 밀리지 않음(지금 코드는 `i` 인덱스로 파일 이름을 만들므로 주의) |
| M6 | 두 항목 `id` 같음(비정상) | 두 번째 저장 거절 또는 경고 기록, 가사 덮어쓰기 없음 |
| M7 | `id` 없음 | `suno_audio_id` null 행, 가사 저장은 하되 보충 조회 대상에서 제외 |
| M8 | 매시업 2곡이 서로 다른 가사 | M1과 같음 |
| M9 | 낙타·밑줄 표기 섞임(`audioUrl`/`audio_url`, `prompt`/`lyrics`) | 둘 다 읽음, 가사 칸 이름 우선순위 `prompt` → `lyrics` → `lyric` |
| M10 | 5,001자 가사 | 5,000자에서 자름, 다른 곡에 영향 없음 |
| M11 | 연장 hop 응답(T1)의 항목이 hop 0 오디오 id(A1)와 같음 | 새 행 추가 안 함 또는 별도 처리 — 같은 오디오의 가사가 두 단계 사이에서 덮어써지지 않음 |
| M12 | 보충 조회: `record-info(T0)` 응답에 A1·A2 있고 B1 고름 | B1 일치 없음 → `unknown` 유지, A1 가사를 B1에 넣지 않음 |

각 시험은 가짜 Supabase(넣은 행 기록)와 가짜 `fetch`(정해진 `record-info` 본문)로 돌리고, 행마다 `(suno_audio_id, suno_task_id, lyrics_status, lyrics 길이)`만 비교한다(가사 원문을 시험 출력에 찍지 않음).

## 부록 표본 계획 (REMIX-LYRICS-FIXTURE-PLAN A1, 2026-11-20, Master `msg_5002f80c1247`)

합성 표본: [`music/docs/fixtures/remix-lyrics-fixtures-20261120.json`](fixtures/remix-lyrics-fixtures-20261120.json) — 사례 22개(P0 15·P1 4·P2 3). 시험 코드·제품에 연결하지 않은 설계 자료이고, 가사 문자열은 모두 지어낸 짧은 표본이다.

### 근거 등급(표본마다 표시)
| 등급 | 뜻 | 예 |
|---|---|---|
| OBS | 저장소에서 실제 응답으로 관찰된 형태 | `record-info` `sunoData[]` 낙타 표기 `id`·`audioUrl`·`imageUrl`·`duration`(`music/scripts/fix-stuck-track.mjs`) |
| CODE | 우리 코드 동작으로 정해지는 기대값 | 웹훅 `task_id` 조회(`route.ts` 107줄)·잠금(117줄)·오디오 없는 항목 건너뜀(`remixSync.ts` 59줄) |
| DOC | 문서에만 있음 | 콜백 `data.data[].prompt` |
| ASSUME | 근거 없는 가정 | `lyrics`·`lyric` 같은 다른 칸 이름, 지시문 변형 형태 |

### 안전 규칙(설계 3절 보정)
1. 가사 후보 칸은 문서에 있는 `prompt` 하나만. 실측으로 칸 이름이 확인되기 전에는 `provided`가 아니라 **`provided_unverified`**로 저장한다(가사 영상은 채우되 「Suno가 준 가사입니다 — 확인해 주세요」 안내).
2. `lyrics`·`lyric` 등 추측 칸의 문자열은 저장하지 않고 `unknown` + 진단 표시만(부록 A1 1절의 「여러 이름 읽기」를 이 규칙으로 좁힘).
3. 가사 칸이 아예 없으면 `unknown`(실측 모양 그대로 — 표본 P0-ABSENT-01).
4. 짝은 배열 순서가 아니라 항목 `id`.
5. 시험 비교는 (오디오 번호, 작업 번호, 상태, 가사 길이)만, 원문 미출력.

### 우선순위
| 순위 | 막아야 할 것 | 표본 |
|---|---|---|
| P0 | ID 짝·순서 변경·건너뛴 항목 뒤 밀림·보충 불일치 | PAIR-01~04 |
| P0 | 미제공(칸 없음)을 empty로 오인 | ABSENT-01 |
| P0 | 추측 칸 문자열을 가사로 확정 | GUESS-01·02 |
| P0 | 지시문 오인(그대로·구간 표시·혼성) / 회원 가사를 지시문으로 오인 | ECHO-01~04 |
| P0 | 연장 경합(단계별 작업 번호, 늦은 이전 단계 콜백, 같은 단계 중복 콜백, 가사 영상 작업 번호) | EXT-01~04 |
| P1 | 빈 값·가사 없는 종류·중복 id·id 없음 | EMPTY-01, NA-01, DUP-01, NOID-01 |
| P2 | 표기 섞임·길이 제한·언어 의심 | CASE-01, LEN-01, SUSPECT-01 |

### 구현 전제(표본이 드러낸 것)
- 웹훅이 리믹스를 읽을 때(`route.ts` 104~106줄) 지금 `mode`·`lyrics`·`task_id`를 가져오지 않는다 → 저장 단계에서 종류·지시문 판정을 하려면 이 세 칸을 함께 읽어야 한다. 수동 동기화 경로(`remix.ts` 400줄 부근)도 같다.
- EXT-04는 현재 가사 영상 코드(`lyric-video-studio/src/lib/suno.ts` 77줄 `remix.task_id`)로는 실패하는 것이 정상이다(고친 뒤 통과해야 하는 시험).

## 부록 A2 보완 (REMIX-LYRICS-FIXTURE-PLAN A2, 2026-11-20, Master `msg_003c577436c1`, 검수 CX-QA-01)

표본 파일을 36개로 늘렸다(P0 29·P1 4·P2 3). 문서·합성 JSON만, 제품·API·DB·키·실호출 없음.

### 1. 경합 — 코드로 확인한 결함(미실측)
`music/lib/syncLock.ts` 14~25줄 `claimSyncLock`은 `id`·`status=generating`·잠금 표시만 조건으로 건다. 작업 번호·연장 단계를 보지 않는다. 그래서:
- **RACE-01(웹훅)·RACE-02(수동)**: T0 기준으로 리믹스를 먼저 읽은 처리가, 그사이 다른 처리가 T0를 저장하고 연장으로 `task_id=T1`·hop 1로 바꾸고 잠금을 푼 뒤에 잠금을 잡을 수 있다 → 같은 변주를 h0로 다시 저장하고, 읽어 둔 hop 0 기준으로 연장을 또 요청해 `task_id`가 T2로 덮이면 T1 결과가 고아가 된다.
- **RACE-03**: `markRemixFailed`(`remixSync.ts` 마지막 함수)도 `id`만 조건이라, 늦은 T0 실패 결과가 진행 중 T1을 실패로 덮는다.
- **RACE-05**: 완료 표시(`remixSync.ts` 87줄)도 `id`만 조건.
- 웹훅 쪽 늦은 T0 콜백이 **조회 단계**에서 들어오면 `route.ts` 107줄 `.eq("task_id", T0)`가 행을 못 찾아 무시된다(EXT-02) — 결함은 「조회 뒤·잠금 전」 사이에 전환이 끼는 경우다.

### 2. 인수 조건(구현이 통과해야 할 것)
| 단계 | 조건 |
|---|---|
| 조회 | 처리할 `taskId`로 행을 찾고 그때의 `extend_hop_count`(= hop)를 함께 기억 |
| 잠금 | `id` + `task_id = taskId` + `extend_hop_count = hop` + `status = generating` + 잠금 비어 있음(또는 5분 지남) — 하나라도 다르면 잠금 실패 → 무시 |
| 저장 | 변주 행마다 `suno_task_id = taskId`, 가사·상태는 `id` 짝으로만. 같은 리믹스에 같은 `suno_audio_id`가 이미 있으면 새 행·가사 덮어쓰기 없음(EXT-07) |
| 완료·실패·연장 갱신 | 잠금과 같은 (`id`, `task_id`, hop, generating) 조건. 바뀐 행이 0이면 아무것도 하지 않고 기록만 |
| 연장 | 새 작업 번호로 바꾸는 갱신도 같은 조건 + `extend_hop_count = hop + 1`을 한 번에 |
| 보충 | → 0-4: 완료 리믹스의 `unknown` 변주만, 출처 = `suno_task_id`, 없으면 연장 없던(hop 0) 리믹스의 `task_id`만, 옛 연장 행은 조회 안 함. 같은 `suno_audio_id`의 `prompt`만, 그 한 행만(`lyrics_status = unknown` 조건) (FILL-01~06) |
| 비교 | 모든 기대값은 (오디오 번호, 작업 번호, hop, 상태, 길이, 가사 해시) — 해시 = NFC 정규화 sha256 앞 16자, 원문 미출력 |

### 3. 가사 계약 — 소비처별 같은 규칙
| 상태 / 소비처 | 가사 영상 본문 | 가사 영상 시간 가사 | 보충 | 음악 리믹스 카드 |
|---|---|---|---|---|
| 회원 원문 있음(`remix.lyrics`) | **회원 원문**(Suno 가사가 있어도 덮지 않음, PRIO-01) | `suno_task_id ?? remix.task_id` + 오디오 번호 | 안 함 | 지금과 같음 |
| `provided_unverified` | 변주 가사 + 「Suno가 준 가사입니다 — 확인해 주세요」(PRIO-02) | 위와 같음 | 안 함 | (선택) 가사 보기 접기 |
| `provided` | 변주 가사(실측으로 칸 이름 확정 뒤에만 쓰는 상태) | 위와 같음 | 안 함 | 같음 |
| `unknown` | 빈 가사 + 「가사를 붙여 넣어 주세요」 | 위와 같음 | **1회**(같은 접속에서 다시 안 함) | 표시 없음 |
| `empty` | 빈 가사 + 같은 안내 | 위와 같음 | 안 함 | 표시 없음 |
| `not_applicable` | 가사 없음(지금처럼) | 받지 않음 | 안 함 | 표시 없음 |

### 4. 관측과 가정의 구분(표본 `basis`)
- 실측(OBS): `record-info` `sunoData[]` 낙타 표기 칸(`id`·`audioUrl`·`streamAudioUrl`·`imageUrl`·`duration`)을 **읽은 기록**만 있음. ~~가사 칸이 없는 모양만 관측됨~~ → 0-1: 가사 칸은 있고 없음 모두 **미관측**.
- 코드(CODE): 경합·조건·건너뜀·우선순위.
- 문서(DOC): 콜백 `prompt`. `record-info`에 있다는 것은 가정 → 그래서 `provided_unverified`.
- 가정(ASSUME)·합성(SYNTH): `lyrics`·`lyric` 칸, 같은 오디오 번호가 다른 hop에 다시 오는 경우 등 — 이 칸의 문자열은 가사로 확정하지 않는다.

## 부록 A3 보완 기록 (2026-11-20, Master `msg_503e2239aa81`, 검수 CX-QA-01)

- 통일 계약은 **0절**로 옮겼다(본문·부록과 다르면 0절 우선). 어긋났던 본문 3·4·7절, 부록 A1 결론·M3, A2 보충·관측 표현 10곳에 「→ 0절」 표시·취소선.
- 관측 표현 정정(0-1): 가사 칸은 있고 없음 모두 **미관측**. 표본 P0-ABSENT-01 근거를 SYNTH로 바꿈.
- 표본 49개(P0 42·P1 4·P2 3). 새 사례: LOCK-01(5분 뒤 잠금 교체 → 옛 소유자 쓰기 0행), LOCK-02(옛 T0 요청의 잠금·저장·완료·실패·연장 예약·외부 호출 모두 0), ATOM-01(원자 반영 중간 실패 → 전부 되돌림), ATOM-02(단계별 리믹스 스냅숏과 금지 상태 점검), EXTDUP-01(연장 예약 하나만 → 외부 호출 1회), EXTUNC-01(결과 불확실 → 재호출 0, 완료+기록), EXTREJ-01(4xx 거절), FILL-04(생성 중은 보충 0), FILL-05(연장 없던 옛 행은 `remix.task_id` 출처 인정), FILL-06(옛 연장 행은 오디오 id가 겹쳐도 조회 0·`unknown`), FILL-07(다른 창이 먼저 채움 → 0행), FILL-08(키 없음·이미 시도 → 0), TIMED-01(옛 연장 행 시간 가사 요청 0). 기존 FILL-01·02·03·PAIR-04는 대상 변주(`variantId`)·hop·리믹스 상태를 명시하는 형식으로 바꿈(FILL-02는 「조회 0회」로 정정).
- 점검(스크립트): `provided_unverified` 기대값 전부 해시 있음, 오디오 번호가 있는 기대 행 전부 hop 있음, 기대값에 `provided` 0개(실측 전 사용 금지), 금지 상태 목록 `_forbiddenStates` 4개.

## 부록 A4 보완 기록 (2026-11-20, Master `msg_9de01ca0ee9b`, 검수 CX-QA-01)
- 0절에 0-7(연장 예약 세대·소유·만료·확정과 전송 전/중/응답 뒤·빠른 콜백·작업 번호 잃음, 자동 재발송 0), 0-8(보충 UPDATE 직전 재확인 WHERE), 0-9(두 위험의 이유와 1차 분리 비교) 추가. 0-3 5번의 「4xx = 거절」을 정정.
- 표본 70개(P0 63). 새 사례: REJ-01~08(분명한 거절 판정 — 401만 분명, 429·본문 해석 불가·본문 code 불일치·taskId 있는 400·taskId 없는 200·502·200+413은 불확실), RES-01~07(예약 정상 확정, 전송 전 종료, 전송 중 시간 초과, 확정 전 만료, 다른 세대 확정, 빠른 콜백, 작업 번호 잃음), FILL-09~14(회원 원문 있으면 호출 0, 조회 뒤 상태·회원 원문·변주 출처 변경, 다른 회원 변주, 응답 id 불일치). EXTREJ-01은 「400·본문 code 400·taskId 없음」으로 구체화.
- 점검(스크립트): 사례 번호 중복 0, 재발송을 기대하는 표본 0.

## 부록 PHASE1-PURE A2 (2026-11-20, Master `msg_c0d595790bfa`, 맥미니 검수 `msg_baee60b9f06e` 경계 4건)
- 구현: `music/lib/remixLyrics.ts`, 시험 `music/tests/remixLyrics.test.mjs`(15개), 증거 `music/docs/evidence/remix-lyrics-phase1-tests-20261120.txt`.
- 정정 3가지: 지시문은 정규화 뒤 **전문 일치만** `empty`(다섯 단어 접두·단어 부분 일치·가사 혼합은 `provided_unverified`), 5,000 상한은 **코드 포인트**(이모지 경계에서 고립 서로게이트 없음), 같은 번호 충돌은 **자르기 전 원문**으로 판정.
- 전후: 옛 `b110a6d34` 함수에 같은 시험 → 15개 중 4개 실패(지시문 2·상한 1·충돌 1), 현재 함수 → 15/15. music 전체 92/92, tsc·eslint 0. 표본 ECHO-02 기대값을 `provided_unverified`로 정정.

## 부록 PHASE1-PURE A3 (2026-11-20, Master `msg_8fec5e88b623`, 맥미니 검수 `msg_89092dac336b`)
- 문제: 정규화가 모든 `[...]`를 지워, 지시문 전문 + 대괄호 안 실제 가사가 지시문으로 오판(가사 손실).
- 정정: 고정 목록 `SECTION_TAGS`의 구간 표시만 제거, 그 밖 대괄호는 안의 글을 비교에 보존. 애매하면 미검증 후보.
- 전후: 직전 `60fb2d390` 함수에 같은 시험 → 16개 중 1개 실패(대괄호 반례), 현재 16/16. A1 네 반례(`b110a6d34` 기준 실패)도 계속 통과. music 전체 93/93, tsc·eslint 0.

## 1차 연결 준비 인계표 (2026-11-20, Master `msg_e425c3cc0c30`, 검수 Master)

읽기·설계만. 제품 연결·DB·실호출·키·스키마 적용 없음. 기준: 저장소 HEAD `fb67e669a`, 순수 모듈 `c0db0c035`(`music/lib/remixLyrics.ts`). 줄 번호는 아래 「파일 기준 커밋」 시점. 규칙은 다시 쓰지 않고 [0-2 상태](#0-2-가사-상태와-판정)·[0-5 소비처 계약](#0-5-소비처-계약)·[6 스키마](#6-필요한-스키마제안-적용하지-않음)·부록 PHASE1-PURE A1~A3를 따른다.

| 번호 | 경로 | 위치(파일:줄 @기준 커밋) | 지금 | 1차 변경 | 본인 확인 | 구형 DB(새 칸 없음) 회귀 | 표본·시험 |
|---|---|---|---|---|---|---|---|
| A1 | 결과 읽기 | `music/lib/ai/suno.ts:758` `SunoCallbackItem`, `:825` `sunoData.map` @`237741cc3` | `prompt`를 읽지 않음 | 선택 칸 `prompt?: string` 추가, 문자열일 때만 전달. **공용 기준 코드** → `check-shared-modules.mjs --sync`로 `ai-music-studio`·`shots` 사본(동작 변화 없음, 급하지 않은 변경) | 해당 없음 | 해당 없음 | ABSENT·GUESS·CASE |
| A2 | 리믹스 조회 | 웹훅 `music/app/api/webhooks/suno/route.ts:105`(select), `:107` `.eq("task_id", taskId)` / 수동 `music/lib/actions/remix.ts:408` @`237741cc3` | 웹훅 select에 `task_id`·`mode`·`lyrics` 없음, 수동은 `mode`·`lyrics` 없음 | 두 select에 `mode`·`lyrics`(·웹훅은 `task_id`) 추가 — 판정 맥락(`RemixLyricsContext`)용 | 웹훅: 관리자 연결 + `task_id` 일치 행의 `user_id` 그대로(현행) / 수동: `requireProgramAccess` + `.eq("user_id", user.id)`(현행) | 기존 칸이라 영향 없음 | ECHO·NA |
| A3 | 새 변주 저장 | `music/lib/remixSync.ts:71~83` `variants.push`·`insert(variants)` @`237741cc3` | 오디오·커버·길이만 | 저장할 항목의 오디오 번호 목록으로 `matchRemixLyricsByAudioId` 1회 → 행마다 `suno_task_id`(= 지금 처리하는 `taskId`), `lyrics`, `lyrics_status` 추가. 오디오 없는 항목은 기존처럼 건너뜀(59줄) | 행의 `user_id: remix.user_id`(현행 72줄) | insert가 「칸 없음」(42703·PGRST204)으로 실패하면 **새 3칸을 뺀 같은 insert를 1회** 다시(외부 호출 아님, 첫 insert는 전부 실패라 중복 없음) → 오늘과 같은 결과 | PAIR·DUP·NOID·LEN·EXT-07 |
| B1 | 가사 영상 변주 읽기 | `lyric-video-studio/src/lib/suno.ts:54~80` `ownVariant` @`fa3799a63` | 변주 `id·remix_id·suno_audio_id·audio_url·image_url`, 리믹스 `task_id·mode·source_title·lyrics·instrumental` | 변주 select에 `suno_task_id·lyrics·lyrics_status`, 리믹스 select에 `extend_hop_count` 추가 | `.eq("user_id", userId)` 두 번(현행 65·70줄) + 라우트 `guard(request)`(`src/app/api/suno/tracks/route.ts:14`, `timed-lyrics/route.ts`) @`237741cc3` | select가 42703이면 **지금 select로 1회 다시** → 오늘과 같은 결과(가사 글 = 회원 원문, 시간 가사 = `remix.task_id`) | PRIO-01~03 |
| B2 | 가사 글·안내 | `lyric-video-studio/src/lib/suno.ts:85~92` `getSunoVariant` | `lyrics = music_tracks.prompt_text`(리믹스는 회원 원문 또는 빈 값) | `pickRemixLyricText(remix.lyrics, variant)` — 회원 원문 > Suno 미검증(「Suno가 준 가사입니다 — 확인해 주세요」) > 붙여 넣기 안내. 응답에 `lyricsNotice` 한 칸 추가, 카드(`SunoImportCard.tsx` 75줄 안내 자리)에 그대로 표시. 순수 모듈은 **공용 기준 코드로 등록**(기준 `music/lib/remixLyrics.ts`, 사본 `lyric-video-studio/src/lib/remixLyrics.ts`) | B1과 같음 | 새 칸이 없으면 `lyrics_status`를 `unknown`으로 보고 회원 원문만(오늘과 같음) | PRIO·SUSPECT |
| B3 | 시간 가사 | `lyric-video-studio/src/lib/suno.ts:45`(목록 `canTime`)·`:91`·`:96~98` `fetchSunoTimedLines` | 작업 번호 = `remix.task_id` | 작업 번호 = `variant.suno_task_id`, 없으면 `extend_hop_count = 0`일 때만 `remix.task_id`, 그 밖(옛 연장 행)은 요청 안 함 + 「이 곡은 시간 가사를 받을 수 없습니다」(0-5) | B1과 같음 | 새 칸이 없으면 지금처럼 `remix.task_id` | EXT-04·TIMED-01 |

**범위 밖(명시)**
- **보충 0**: 1차는 `record-info` 보충 조회를 하지 않는다. 출처를 모르는 옛 행(새 칸이 없거나 `suno_task_id`가 비어 있는 행)은 `unknown` 그대로, 가사 영상은 회원 원문 또는 붙여 넣기 안내(0-4·0-8은 3차).
- **자동 연장은 지금 동작 그대로**: 연장 때 `task_id` 덮어쓰기·잠금 경합(0-3·0-7, 부록 A2 RACE)은 1차에서 고치지 않는다. 1차에서는 저장 시점의 `taskId`를 변주별 `suno_task_id`로 남겨 **앞 단계 변주의 작업 번호를 잃지 않게만** 한다. 경합으로 중복 행이 생기면 가사도 중복 저장될 수 있다(새로 생기는 결함 아님). 연장 예약 경계(맥미니 `msg_75ff01a68199`)는 후속.
- **스키마·순번**: 6절 칸 3개(`suno_task_id`·`lyrics`·`lyrics_status`, `provided`는 실측 전 미사용)만 필요. 마이그레이션 번호와 적용은 별도 확정·승인.
- **배포 영향(실행 아님)**: music·lyric-video-studio 빌드 각 1회 + 공용 사본 2곳(`ai-music-studio`·`shots`)은 다음 배포 때 합류.

## 부록 PHASE1-COMPAT-MOCK A1 (2026-11-20, Master `msg_3981bfcb17a1`, 검수 CX-QA-01)
- 표본: [`music/docs/fixtures/remix-lyrics-compat-mock-20261120.json`](fixtures/remix-lyrics-compat-mock-20261120.json) — 22개(insert 0회 1·1회 14·2회 7, 최대 2회). 인계표 A3 「구형 DB 회귀」의 시험 설계만, 코드·DB 연결 없음.
- 재시도 조건: 응답을 받았고 + `42703`(실측 형식 「column "칸" does not exist」) 또는 `PGRST204`(문서 형식, 저장소 실측 없음) + 문구에서 뽑은 칸 이름이 이번 3칸 중 하나와 **전체 일치** + 표 이름이 있으면 `music_track_remix_variants` → 3칸을 뺀 같은 insert **1회**. 그 밖(다른 칸·부분 문자열·다른 표·권한·RLS·중복·표 없음·코드 없음·응답 없음)과 첫 성공은 재실행 0. 재시도 뒤 실패·응답 없음도 세 번째 없음.
- 응답 없음(시간 초과·연결 끊김)은 이미 저장됐을 수 있어 「불확실」로 끝내고 재실행하지 않는다.
- 새로 찾은 기존 동작: 지금 `remixSync.ts` 83줄은 insert 결과를 확인하지 않아 저장 실패가 조용히 넘어간다. 1차 구현은 오류를 호출부에 돌려주되, 그때 리믹스를 어떻게 표시할지는 별도 확정(표본 `_undecided`).
- 미확정으로 분리: 공용 Suno 클라이언트 사본 동기화 결정, Suno `prompt`의 실제 의미.

## 부록 PHASE1-COMPAT-MOCK A2 (2026-11-20, Master `msg_588297d118e7`, 검수 CX-QA-01)
- 미연결 순수 모듈 `music/lib/remixVariantInsert.ts`(넘겨받은 insert 함수만 사용): `parseMissingColumnError`(형식 3가지만 — 42703 따옴표·따옴표+표·「표.칸」, PGRST204 schema cache; 코드와 형식 불일치·앞뒤 다른 글은 판정 불가), `isMissingLyricsColumnError`(새 3칸 전체 일치 + 표 이름 있으면 변주 표), `stripLyricsColumns`, `insertRemixVariantsWithFallback`(최대 2회, 결과 7종 ok·ok_without_lyrics_columns·error·uncertain·retry_failed·retry_uncertain·skipped, 결과에는 코드·뽑은 칸·표만).
- 시험 `music/tests/remixVariantInsert.test.mjs` 27개(표본 25 + 형식·복사 2), 증거 `music/docs/evidence/remix-lyrics-compat-mock-tests-20261120.txt`. 표본: C19·C20 결과를 `retry_failed`·`retry_uncertain`으로 구분, C23~C25(「표.칸」 형식 2, 자유 문구 1) 추가.

## 부록 PHASE1-COMPAT-MOCK A3 (2026-11-20, Master `msg_cfe322ab3108`, 맥미니 검수 `msg_b57bcee04130`)
- 전송 결과 불확실: SDK(PostgREST 클라이언트)는 연결이 끊기면 예외 대신 `status: 0`과 빈 code를 돌려준다 → `status === 0` 또는 어댑터 `transportLost: true`만 첫·둘째 각각 `uncertain`·`retry_uncertain`. 빈 code만으로는 추정하지 않음(status 500 + 빈 code = `error`).
- 근거 충돌: message·details가 둘 다 형식대로 해석되는데 칸이 다르거나 둘 다 적힌 표가 다르면 판정 불가 → 재시도 0.
- 결과 라벨 제한: `error.code`는 42703·PGRST204·42501·23505·42P01·other·none, `column`은 이번 3칸 또는 null, `table`은 변주 표 또는 null — 밖의 식별자·비정규 코드·SDK 문구는 결과에 남지 않음.
- 표본 34개(C26~C34 추가), 시험 36개. 전후: `9863cca32` 함수 → 15 실패(동작 6·라벨 9), 현재 36/36. music 전체 129/129, tsc·eslint 0. 증거 `music/docs/evidence/remix-lyrics-compat-mock-tests-20261120.txt`.

## 1차 연결 인수 항목 — B1~B3 검수 고정 (2026-11-20, Master `msg_effc05d71532`, 맥미니 검수 `msg_7f1832f718cc`)
1차 구현 승인 전까지 기록만. 구현 때 아래를 시험으로 고정한다(인계표 B1~B3 보정).
| 번호 | 항목 | 내용 | 확인 방법 |
|---|---|---|---|
| K1 | 구형 DB에서도 부모 hop 유지 | 가사 영상 `ownVariant`의 리믹스 조회는 새 칸이 없는 구형 DB로 내려갈 때도 `extend_hop_count`를 계속 읽는다(이 칸은 마이그레이션 `0011_remix_auto_extend.sql` 이후 항상 있음) | 구형 select 모의에서 `extend_hop_count` 포함 단언 |
| K2 | hop 0만 부모 작업 번호 | 시간 가사 작업 번호 = 변주 `suno_task_id`, 없으면 **리믹스 `extend_hop_count = 0`일 때만** `remix.task_id`. 그 밖(연장된 리믹스의 옛 행, 구형 DB 포함)은 Suno 호출 **전에** 차단하고 「이 곡은 시간 가사를 받을 수 없습니다」. 목록의 `canTime`도 같은 규칙 | 연장 리믹스 + 구형 DB 모의에서 외부 호출 0 단언. 지금(`remix.task_id` 사용)과 달라지는 점을 배포 메모에 명시 |
| K3 | 조회 fallback 근거 제한 | 구형 select로 내려가는 것은 **이번 칸(`suno_task_id`·`lyrics`·`lyrics_status`, 리믹스 쪽은 `extend_hop_count` 아님)이 변주 표에 없다는 근거**가 있을 때만 — `parseMissingColumnError`와 같은 형식·칸·표 판정. 그 밖 오류는 그대로 오류. 내려간 조회도 `.eq("user_id", userId)` 두 조건을 그대로 유지 | 다른 칸·다른 표·권한 오류 모의에서 fallback 0, fallback 조회의 소유자 조건 단언 |
| K4 | 미검증 안내는 실제로 채운 경우만 | 「Suno가 준 가사입니다 — 확인해 주세요」는 `pickRemixLyricText`가 `suno_unverified`로 **가사 글을 실제로 채운 일반 텍스트 경로**에서만. 회원 원문·빈 가사·가사 없는 종류·시간 가사만 받은 경우에는 표시 안 함 | 경로별 안내 유무 회귀 시험 |

## 저장 호출부 인수 기준 — 결과 7종 분리와 「불확실」 상태 보존 경로 (2026-11-20, Master `msg_4dd25e54ff9f`, 맥미니 `msg_8d3dcca7c516`)
승인 전 연결 없음. 근거는 `237741cc3` 시점 코드 읽기.

### 지금 코드 근거
| 근거 | 위치 | 뜻 |
|---|---|---|
| 재처리 차단 조건은 「생성 중이 아님」 하나 | 잠금 `music/lib/syncLock.ts:21` `.eq("status","generating")`, 수동 `music/lib/actions/remix.ts:414` | 리믹스가 `completed`·`failed`면 웹훅·수동 모두 다시 저장하지 않음 |
| 저장 중 예외 → 잠금만 풀고 「생성 중」 유지 | 웹훅 `route.ts:134~136`, 수동 `remix.ts:433~436` | Suno 재알림·수동 새로고침이 **같은 결과를 다시 저장**할 수 있음 → 지금은 「불확실 = 재저장 0」이 보장되지 않음 |
| 저장 0개 → 실패 하나로 | 웹훅 `route.ts:130~132`, 수동 `remix.ts:439~443` 「Suno가 오디오 URL을 반환하지 않았습니다」 | 건너뜀·확정 실패·불확실이 「오디오 없음」으로 합쳐짐 |
| 유료 연장은 저장 직후 | `remixSync.ts:85` `maybeAutoExtendRemix` | 저장 결과와 무관하게 연장 판단이 이어짐(지금 insert 결과를 안 봄, 83줄) |
| 상태 값 3개뿐 | `0010_track_remix.sql:19~20` | 새 상태 없이 기존 값으로 처리해야 스키마 변경이 없음 |
| 실패 문구 표시 | `components/remix/RemixCard.tsx:146~150` | `failed`일 때만 `error_message`가 화면에 보임 |

### 결과 7종 → 호출부 전이(두 호출부 같게)
| `insertRemixVariantsWithFallback` 결과 | 리믹스 전이 | 유료 연장 | 자동 재저장 | 화면 문구 |
|---|---|---|---|---|
| `ok`·`ok_without_lyrics_columns` | 지금과 같은 성공 경로(연장 판단 → `completed`) — **성공 전이는 이 둘만** | 지금 규칙대로 | — | — |
| `skipped`(오디오 있는 항목 0) | `failed` | 0 | 0 | 「Suno가 오디오 URL을 반환하지 않았습니다.」(지금 문구) |
| `error`·`retry_failed`(확정 실패, 저장 안 됨) | `failed` | 0 | 0 | 「곡을 저장하지 못했습니다. 다시 만들거나 문의해 주세요.」 |
| `uncertain`·`retry_uncertain` | **미확정**(Master `msg_ae22a1ad9489`: 기존 `failed`로 고정하는 안은 확정 안 함) — 아래 인수 조건 U1~U3 | **0** | **0** | 확정 실패와 **구분되는** 표현(U2) |

- 「불확실」을 끝 상태(`failed`)로 두는 이유: 위 근거대로 「생성 중이 아님」이 유일한 재처리 차단 조건이라, 새 상태·칸 없이 웹훅·수동 재저장과 유료 연장을 모두 0으로 **지속**시킬 수 있다. 곡이 실제로 저장됐다면 카드는 곡 목록을 그대로 보여 준다(목록은 변주 행에서 읽음).
- 전이 갱신 조건: `id` + `task_id = 처리한 taskId` + `status = 'generating'`(0-3의 잠금 토큰은 2차). 0행이면 아무것도 하지 않음.
- **예외 위치 구분**: insert를 **보내기 전** 예외(파일 복사 실패 등)는 아무것도 쓰지 않았으므로 지금처럼 잠금 해제(재처리 허용). insert를 **보낸 뒤** 예외는 「불확실」과 같게 끝 상태. 이를 위해 `saveSunoRemixResult`가 「insert 전/후」를 결과에 담아 호출부에 돌려준다.
- 결과 문자열은 7종을 그대로 호출부까지 전달하고, 호출부는 「저장 0개」 하나로 뭉치지 않는다(지금 `savedCount === 0` 분기 대체).

### 열린 결정(Master)
1. 「불확실」 직후 읽기 확인 1회(같은 `remix_id`·`suno_audio_id`·`user_id`로 변주 select — 쓰기·유료 아님)로 실제 저장 여부를 가려 `completed`로 바꿀지. 바꾸더라도 유료 연장은 0 유지 제안.
2. 「확정 실패」에서 회원이 같은 결과를 다시 받아 저장하는 수동 버튼을 둘지(지금 `failed`는 새로고침 버튼이 없음).

**범위 변화**: 위 전이는 가사 1차 인계표(A3·B1~B3)보다 넓다 — 두 호출부(`route.ts`·`remix.ts`)와 `saveSunoRemixResult` 반환 형식이 바뀐다. 구현을 열기 전에 이 범위로 Master 확인을 받는다.

### 불확실 처리 — 연결 인수 조건 (2026-11-20, Master `msg_ae22a1ad9489`)
| 번호 | 조건 | 비고 |
|---|---|---|
| U1 | 「불확실」 뒤에는 웹훅·수동 어느 경로로도 **자동 재저장 0·유료 연장 0이 영속적으로** 유지된다(잠금이 5분 뒤 풀리거나 Suno가 다시 알려도) | 위 근거상 지금 기존 값으로 가능한 수단은 `failed`뿐 — 다른 수단이 필요하면 별도 승인 |
| U2 | 화면에서 「확정 실패」(저장 안 됨)와 「저장 결과 불확실」을 **구분해** 보여 준다 | 표현 방식(문구·표식)은 구현 플랜에서 제안, 새 상태 칸은 이번 배정 아님 |
| U3 | 「불확실」을 「완료」로 바꾸는 것은 **이미 저장됐음을 보여 주는 조회 근거**가 있을 때만 검토 | 실조회는 이번 배정 아님. 앞 열린 결정 1번은 이 조건으로 대체 |
- 이번 배정에서 하지 않는 것: 수동 재저장 버튼(열린 결정 2번 보류), 새 상태 스키마, 실제 조회.

## 1차 구현 — 공용 사본 필요성과 「불확실」 국소 설계·시험 계획 (2026-11-20, Master `msg_66e3a3384a9e`)
### 공용 사본(`suno-api-client`) 동기화가 연결에 필수인가
- 곡별 가사(`prompt`)는 `checkSunoGenerationStatus`(`music/lib/ai/suno.ts:806~832`, 공용 기준 코드)가 버린다 → 이 함수를 고치면 기준과 사본(`ai-music-studio`·`shots`)이 어긋나 동기화가 필요해진다.
- **대안(공용 파일 무변경)**: 리믹스 경로 전용 조회 함수를 음악 전용 새 파일(`music/lib/remixRecordInfo.ts`)에 둔다 — 같은 `record-info` 요청 **1회**(지금 `verifiedResult`가 하는 요청을 리믹스일 때만 이것으로 바꿈, 추가 호출 아님)로 오디오·커버·길이 + `prompt`를 함께 읽는다. 곡 생성 경로·공용 사본은 그대로.
- 제안: 1차는 대안으로 가고 공용 사본 동기화는 하지 않는다(→ `ai-music-studio`·`shots` 점유 조정 불필요). 공용 함수 통합은 나중에 사본 담당과 조정.

### 「불확실」 국소 설계(기존 `failed` 사용 안 함, 새 상태 칸 없음)
근거: 잠금 `claimSyncLock`(`music/lib/syncLock.ts:15~25`)은 `status = generating` 이고 「`error_message`가 비었거나 `__syncing__`이 아니거나 5분 지남」이면 잡힌다. 즉 `__syncing__`이 아닌 다른 표시는 지금 그대로면 **잠금을 막지 못한다**.
| 항목 | 설계 |
|---|---|
| 표시 | 리믹스 `status`는 `generating` 그대로, `error_message`에 영속 표시 `__save_uncertain__`(기존 잠금도 `error_message` 표시를 쓰는 같은 방식) |
| 재처리 차단(U1) | `claimSyncLock`에 「`error_message`가 `__save_uncertain__`로 시작하면 **5분이 지나도** 잡지 않음」 조건 추가 → 웹훅 재알림·수동 새로고침 모두 저장·연장 0. `releaseSyncLock`은 `__syncing__`만 지우므로 표시가 지워지지 않음(현행 30줄) |
| 기계 판정(U2) | 확정 실패 = `status = failed` / 불확실 = `status = generating` + 표시. 판정 함수 `remixSaveState(row)` → `"saving" · "uncertain" · "failed" · "completed"` |
| 화면(U2) | 리믹스 카드: 불확실이면 「생성 중」 회전·새로고침 버튼 대신 「곡 저장 결과를 확인하지 못했습니다 — 아래에 곡이 보이면 정상 저장된 것입니다」, 확정 실패는 지금 빨간 문구 그대로 |
| 삭제 | `deleteRemixAction`(`remix.ts:469`)은 `generating`을 막는다 → 불확실 표시가 있으면 삭제 허용 |
| 30일 정리 | `cron/cleanup`(119~130줄)은 상태와 무관하게 날짜로 지움 → 변경 없음 |
| 완료 전환(U3) | 이번에 없음 |
| 영향 범위 | `syncLock.ts`는 `music_tracks`·`music_track_mr`·`music_track_media`도 쓴다 → 새 조건은 표시가 있을 때만 작동하므로 다른 표는 동작 같음(시험으로 확인) |

### 시험 계획(국소, 가짜 Supabase)
| 번호 | 시험 | 기대 |
|---|---|---|
| T1 | 불확실 표시 행에 `claimSyncLock` — 방금 / 5분 뒤 | 둘 다 잡지 못함 |
| T2 | `__syncing__` 행 5분 뒤 | 지금처럼 잡힘(회귀) |
| T3 | 불확실 표시 행에 `releaseSyncLock` | 표시 유지 |
| T4 | 웹훅: 불확실 리믹스에 같은 task 재알림 | 저장 함수 호출 0, 연장 0 |
| T5 | 수동 새로고침: 불확실 리믹스 | `record-info` 뒤 잠금 실패 → 저장 0·연장 0, 화면 결과 「불확실」 |
| T6 | 저장 결과 `uncertain`·`retry_uncertain` → 표시 기록, `error`·`retry_failed`·`skipped` → `failed`, `ok` 계열만 성공 경로 | 7종 각각 기대 전이, 연장 함수는 `ok` 계열에서만 |
| T7 | insert **전** 예외 | 잠금 해제(재처리 허용) / insert **후** 예외 → 불확실 표시 |
| T8 | `remixSaveState` 4종 판정, 카드 문구가 확정 실패와 다름 | 문구·판정 구분 |
| T9 | 불확실 리믹스 삭제 | 허용 |
- 이 설계는 `syncLock.ts`·두 호출부·카드·삭제를 건드려 인계표보다 범위가 넓다 → 확인 뒤 구현. 그 사이 독립 부분(가사 영상 B1~B3·K1~K4, 미적용 마이그레이션 후보, 리믹스 전용 조회 함수)은 진행.

## U1 증명 조건 — 표시를 insert **전에** 영속화하는 순서 (2026-11-20, Master `msg_5b192173fc65` 지적 대응, 제안·미구현)
지적: 「응답 유실 → 그 뒤 불확실 표시 저장이 실패·중단」이면 `__syncing__` 잠금이 5분 뒤 만료돼(`syncLock.ts:15~25`) 다시 저장될 수 있다. → 표시를 **결과가 불확실해질 수 있는 단계(insert) 이전에** 써 두어 이 틈을 없앤다.

| 순서 | 동작 | 실패하면 | U1 |
|---|---|---|---|
| 1 | `claimSyncLock` — `error_message = '__syncing__'` | 잡지 못함 → 아무것도 안 함 | 쓰기 없음 |
| 2 | Suno 결과 조회(`record-info`) | 지금처럼 잠금 해제 → 재처리 허용 | insert 전이라 안전 |
| 3 | **insert 직전 표시 전환**: 조건부 갱신 `error_message: '__syncing__' → '__inserting__:<taskId>'` (조건 `id`·`task_id = taskId`·`status = generating`·`error_message = '__syncing__'`) | 0행·오류 → **insert를 보내지 않고** 잠금 해제(재처리 허용) | 아직 아무것도 안 보냈으므로 안전 |
| 4 | insert(`insertRemixVariantsWithFallback`) | — | 이 시점부터는 표시가 이미 영속 |
| 5a | 결과 `ok` 계열 → 지금 성공 경로(연장 판단 → `completed`), 갱신 조건에 `error_message = '__inserting__:<taskId>'` | 갱신 실패·중단 → 표시가 남음 → 아래 6 | 재저장·연장 0 유지 |
| 5b | 확정 실패(`error`·`retry_failed`·`skipped`) → `failed` | 갱신 실패·중단 → 표시가 남음 | 재저장 0 |
| 5c | 불확실(`uncertain`·`retry_uncertain`)·insert 뒤 예외 → **아무것도 더 쓰지 않음**(표시가 이미 영속) | — | 재저장·연장 0 |
| 6 | 잠금: `claimSyncLock`이 `error_message`가 `__inserting__:`로 시작하면 **5분이 지나도** 잡지 않음 | — | 만료로 풀리지 않음 |

- 핵심: 「불확실」이 생길 수 있는 insert는 **영속 표시가 기록된 뒤에만** 보낸다 → 표시 저장 실패는 insert 전(3단계)에만 일어나고, 그때는 insert를 보내지 않으므로 재저장 위험이 없다.
- 기계 판정: `status = generating` + `error_message` `__inserting__:` = 「저장 결과 불확실(또는 진행 중 중단)」, `failed` = 확정 실패. 화면은 둘을 다른 문구로(U2).
- 연장: 5a에서만, 그리고 0-7 예약은 2차. 1차는 5a에서 지금처럼 `maybeAutoExtendRemix` — 단 `ok` 계열에서만.

### 공용 잠금 함수·삭제 변경 범위 대조
| 대상 | 지금 사용처 | 변경 | 다른 표 영향 |
|---|---|---|---|
| `claimSyncLock`(`syncLock.ts:14~26`) | `music_tracks`·`music_track_remixes`·`music_track_mr`·`music_track_media` | `.or(...)` 앞에 「`error_message`가 `__inserting__:`로 시작하지 않음」 조건 추가 | 표시는 리믹스 경로만 쓰므로 나머지 3표는 결과 동일 — 시험으로 고정 |
| `releaseSyncLock`(`syncLock.ts:29~31`) | 같은 4표 | 변경 없음(`__syncing__`만 지움 → 표시 유지) | 없음 |
| 새 함수 `markInsertingLock`(3단계) | 리믹스만 | 신규 | 없음 |
| `deleteRemixAction`(`remix.ts:469`) | 리믹스 | `generating` 삭제 금지에 「`__inserting__:` 표시면 허용」 예외 | 없음(회원이 직접 누를 때만 — 자동 재저장·연장 경로 아님) |
| 웹훅·수동 호출부 | 리믹스 | 3단계 호출, 5a~5c 분기, 결과 7종 전달 | 곡 생성 경로(`music_tracks`)는 그대로 |

### 시험 추가(T1~T9에 더해)
| 번호 | 시험 | 기대 |
|---|---|---|
| T10 | 3단계 전환 0행(다른 처리가 먼저 진행) | insert 0, 잠금 해제 |
| T11 | 3단계 전환 오류 | insert 0, 잠금 해제 |
| T12 | insert 응답 유실 뒤 프로세스 중단(이후 쓰기 없음) → 5분 뒤 웹훅 재알림·수동 새로고침 | claim 실패 → insert 0·연장 0 |
| T13 | 5a 갱신 실패 | 표시 유지 → 이후 재저장 0 |
| T14 | 다른 3표(`music_tracks` 등)의 5분 지난 `__syncing__` | 지금처럼 다시 잡힘 |

## 소유 토큰 잠금 — 리믹스 전용 국소 모의 (2026-11-20, Master `msg_a128960629ac`)
- 지적: 공용 `__syncing__`은 소유자를 구분하지 않아, 만료 뒤 새 요청이 잡은 잠금을 늦게 온 옛 요청이 승격·해제할 수 있다.
- 미연결 순수 모듈 `music/lib/remixSaveLock.ts`(넘겨받은 CAS 함수만 사용, 공용 `syncLock.ts`·다른 3표 무변경): 잡기 `__rsync__:<토큰>`(비었거나 만료된 잡기 잠금·만료된 `__syncing__`만, `__rins__:`는 절대 못 잡음) → 승격 `__rins__:<task>:<토큰>`(내 잡기 잠금일 때만, **ok일 때만 insert**) → 완료/확정 실패(내 영속 표시일 때만) / 해제(승격 전 내 잡기 잠금일 때만). 모든 갱신 조건에 `id`·`task_id`·`extend_hop_count`·`status = generating`.
- 승격 응답 유실: insert 0·해제 0으로 멈춤. 실제로 승격됐으면 영속 표시라 영구 차단, 안 됐으면 잡기 잠금이 5분 뒤 만료돼 **아무것도 보내지 않은 상태에서** 재처리.
- 시험 `music/tests/remixSaveLock.test.mjs` 12개(메모리 가짜 DB): 정상, 승격 응답 유실(승격됨/안 됨), 옛 요청 지연 → 새 소유자(승격·해제·완료 0행), 새 소유자 진행 중 → 지연된 옛 요청(0행), 영속 표시 뒤 종료(1초·5분·하루 뒤 재실행 0), insert 불확실·insert 뒤 예외(추가 쓰기·연장 0), 확정 실패·건너뜀 문구, 완료 갱신 응답 유실(연장 0·재실행 0), 다른 task·hop 못 잡음, 기존 값 `__syncing__` 전환 호환, 완료·실패 상태 못 잡음.
- **삭제 변경 보류**(영속 표시는 실제 진행 중도 포함하므로 표시만으로 삭제를 열지 않음).

## 호출부 연결 범위 제출 (2026-11-20, 주인님 「진행하고 MASTER에게 보고해」 — Master 판정 전 제출, 구현은 판정 뒤)
기준 `237741cc3` 시점 줄 번호. 곡 생성 경로(`music_tracks`, 웹훅 76~95줄)·공용 `syncLock.ts`·공용 `suno.ts`·다른 3표는 바꾸지 않는다.

| 번호 | 파일·위치 | 지금 | 바꿀 것 |
|---|---|---|---|
| W1 | 새 파일 `music/lib/remixSaveLockDb.ts` | — | `remixSaveLock.ts`의 `CasFn` 실제 구현: `update(set).eq(id).eq(task_id).eq(extend_hop_count).eq(status,'generating')` + 조건(정확 일치는 `.eq(error_message)`, 잡기 조건은 `.or(error_message.is.null, and(…not like __%…), and(like __rsync__:*, updated_at.lt.만료), and(eq __syncing__, updated_at.lt.만료))`) + `.select("id")`로 바뀐 행 수, 응답 없음(`status 0`·예외)은 예외로 → 「불확실」. 시험: 조건 문자열 생성 단위 시험 |
| W2 | `music/lib/remixSaveLock.ts` | 잡기·승격·완료·해제 | `failFromLock`(승격 **전** 확정 실패 — Suno가 실패를 알려 온 경우, 내 잡기 잠금일 때만 `failed`)·`extendFromInserting`(insert ok 뒤 연장 요청 성공 시 내 영속 표시일 때만 `task_id`·hop+1·표시 비움) 추가 |
| W3 | `music/lib/remixSync.ts:49~93` `saveSunoRemixResult` | 파일 복사 → insert(결과 미확인, 83) → 연장 판단(85) → 완료(87) | ① 파일 복사(61·68줄)는 **승격 전**에(실패하면 해제, 아무것도 안 보냄) ② 행 만들기 + `matchRemixLyricsByAudioId`로 `suno_task_id`·`lyrics`·`lyrics_status` ③ `promote` ok일 때만 `insertRemixVariantsWithFallback` ④ 결과 7종 분기: `ok` 계열 → 연장 필요 없으면 `finish(completed)`, 필요하면 연장 요청(유료) → 성공 `extendFromInserting` / 요청 실패·불확실 → `finish(completed)` + 「연장 결과 불확실/실패」 기록(재요청 0) · 확정 실패·건너뜀 → `finish(failed, 문구)` · 불확실·insert 뒤 예외 → 추가 쓰기 0 ⑤ 반환 형식: 결과 7종 + 단계 결과 |
| W4 | `music/lib/remixSync.ts:99~151` `maybeAutoExtendRemix` | 저장 직후 무조건 판단, `task_id`·hop 갱신(140줄)은 `id`만 조건 | W3 ④의 `ok` 계열 경로에서만 부르고, 갱신은 `extendFromInserting`(토큰 조건)으로 대체 |
| W5 | 웹훅 `music/app/api/webhooks/suno/route.ts:117~137`(리믹스 부분만) | `claimSyncLock` → `verifiedResult` → 성공 시 저장, 0개면 실패, 예외면 해제 | 잡기(W1 CAS, 토큰 새로 생성, 조회한 `task_id`·`extend_hop_count`로) → `requestRemixRecordInfo`(회원 키, 같은 대기 `waitForSettled`) → 진행 중이면 `release` / Suno 실패면 `failFromLock` / 완료면 W3. 예외는 단계로 구분: 승격 전 → `release`, 승격 뒤 → 추가 쓰기 0. 리믹스 select(104~106)에 `task_id`·`mode`·`lyrics` 추가 |
| W6 | 수동 `music/lib/actions/remix.ts:401~450` `syncRemixStatusAction` | `checkSunoGenerationStatus`(421) → 실패 표시(425) → `claimSyncLock`(431) → 저장(434) → 0개면 실패(441) | W5와 같은 순서(잡기를 조회 **앞**으로 옮김 — 지금은 조회 뒤 잡기라 조회 중 다른 처리와 겹침). 실패 표시(425)도 `failFromLock`. 화면 결과는 `saving`·`uncertain`·`failed`·`completed` 4가지 |
| W7 | `music/components/remix/RemixCard.tsx:146~165` | `failed`면 빨간 문구, `generating`이면 새로고침 버튼 | `generating` + `__rins__:` 표시면 새로고침 버튼 대신 「곡 저장 결과를 확인하지 못했습니다 — 아래에 곡이 보이면 정상 저장된 것입니다」(확정 실패 문구와 다름, U2). 삭제 버튼은 바꾸지 않음(보류) |
| W8 | 시험 | — | 호출부 모의(가짜 Supabase + 가짜 `record-info`): T1~T14, 결과 7종 전이, 웹훅·수동 각각 재알림·5분 뒤·하루 뒤 insert 0·연장 0, 곡 생성 경로 회귀(기존 시험), lyric-video 시험 그대로 |

- 운영 DB: 새 칸 3개(`docs/migration-candidates/20261120_remix_variant_lyrics.sql`). **잠금 토큰은 기존 `error_message` 칸을 그대로 써서 추가 칸 없음.** 칸 추가 전에 배포돼도 `insertRemixVariantsWithFallback`가 3칸을 빼고 저장(구형 호환).
- 배포 순서(승인 필요, 그때 비용 다시 보고): DB 칸 추가 → music 빌드 1회 → lyric-video 빌드 1회. 공용 사본 동기화 없음.
- 범위 밖 유지: 삭제 권한, 불확실 → 완료 전환(U3), 새 상태 칸, 0-7 연장 예약 세대(2차), 보충(3차).

## W1 어댑터 모의·W5/W6 대역과 출시 순서·혼재 방지 근거 (2026-11-20, Master `msg_4c67f242e1aa`)
- 미연결 `music/lib/remixSaveLockDb.ts`(W1): `makeRemixCas(client)` — `update(set).eq(id).eq(task_id).eq(extend_hop_count).eq(status)` + 정확 일치는 `.eq(error_message)`, 잡기는 `.or(acquirableFilter)`(like의 `_`를 `_`로 escape, `__rins__`를 잡는 항목 없음) + `select("id")`. 판정: 1행 ok / 0행 lost(다른 소유자·조건 불일치) / 코드 있는 DB 오류 lost(단일 요청 트랜잭션이라 미적용) / status 0·코드 없는 오류·예외·data 없음·여러 행 = 불확실.
- 대역 `music/tests/helpers/remixDoubles.mjs`: 가짜 PostgREST 클라이언트(체인 기록·응답 재생), 가짜 record-info, insert 기록기(칸 이름·가사 길이만), W5/W6 결과 7종 기대표 `CALLER_OUTCOMES`. 시험 `music/tests/remixSaveLockDb.test.mjs` 8개.
- 한계(가정): `acquirableFilter`의 escape·`and(...)` 문법이 실제 PostgREST에서 그대로 해석되는지는 DB 없이 확인 불가 — 연결 전 Lab/로컬 Postgres로 1회 확인 필요.

### 혼재 위험 근거
| 근거 | 위치 | 뜻 |
|---|---|---|
| 기존 공용 잠금은 「`error_message`가 `__syncing__`이 아니면」 잡는다 | `music/lib/syncLock.ts:22` `.or(error_message.is.null,error_message.neq.__syncing__,updated_at.lt.…)` | 옛 코드는 새 표시 `__rsync__:`·`__rins__:`를 **잡아서 덮어쓴다** → 배포 전환 중 옛 웹훅·옛 수동 동기화가 돌면 영속 표시가 깨져 재삽입 가능 |
| 옛 코드의 자동 연장 갱신은 `id`만 조건 | `music/lib/remixSync.ts:140` | 옛 코드가 새 흐름 행의 `task_id`·hop을 덮어쓸 수 있음(멱등 아님) |
| 옛 코드 저장은 insert 결과를 안 봄 | `music/lib/remixSync.ts:83` | 옛 코드가 겹치면 중복 행 |

### 출시 순서 제안(각 단계 승인·비용 재보고)
1. **선행 1(호환 릴리스)**: 공용 `claimSyncLock`이 `__rsync__:`·`__rins__:`로 시작하는 값을 **잡지 않게** 하는 한 줄 + 자동 연장 갱신(140줄)에 `task_id`·`extend_hop_count` 조건 추가(멱등). 새 표시는 아직 아무도 쓰지 않으므로 이 단계만으로는 동작 변화 0 — 배포 후 옛 코드가 사라질 때까지(진행 중 요청 소진) 기다림.
2. **선행 2**: DB 칸 3개 추가(구형 호환이라 순서 자유, 1 뒤 권장).
3. **본 릴리스**: W1~W8 연결(새 표시 사용 시작). 이 시점에 돌아갈 수 있는 이전 코드는 1단계 코드뿐이라 새 표시를 덮어쓰지 않음.
4. 가사 영상 릴리스(이미 `18cf482cd` 미배포) — 3 뒤.
- 1단계는 공용 잠금 함수(4표 공용) 변경이라 별도 승인 필요. 다른 3표에는 `__r` 표시가 생기지 않으므로 결과 동일(시험 T14로 고정 예정).

## W1 보완 — 응답 판정 세 가지 분리·조건 일치 (2026-11-20, Master `msg_8047d4fd9cfd`, 맥미니 `msg_cbcab40a8a11`)
- `classifyCasResponse`: **성공** = status 2xx + 오류 없음 + data 배열(0·1행) / **확정 거절**(`CasRejectedError` → 단계 결과 `rejected`) = status 4xx + 코드 있는 오류 + data 없음 / 그 밖 모두 **미확정**(5xx·프록시 오류는 코드·배열이 있어도, 2xx인데 오류, 4xx인데 data, 4xx인데 코드 없음, status 없음·0·3xx, 예외, data 형태 이상, 여러 행).
- 잠금 흐름: 승격이 `lost`·`rejected`(분명히 미적용)면 insert 0 + 내 잡기 잠금 해제 시도, `uncertain`이면 insert 0·해제 0. 잡기가 `rejected`·`uncertain`이면 아무것도 더 하지 않음.
- 조건 일치: 메모리 판정 `isAcquirable`이 「`__`로 시작하는 모르는 내부 표시」를 잡던 차이를 없앰(어댑터 필터 `not.like.__*`와 같은 뜻). 두 판정을 같은 메시지 12종 × 만료/신규로 대조하는 시험 추가.
- 시험: 잠금 12 + 어댑터 11 = 23 통과. 전후: 직전 `cfbb2c631` 모듈로 같은 시험 → 4 실패(세 결과 분리·승격 분기·잡기 분기·조건 일치), 현재 통과.
- 미검증 분리: 필터 문자열이 실제 PostgREST에서 같은 뜻으로 해석되는지(escape·`and()`)는 DB 확인 전까지 가정.

## W1 잔여 P2 — 확정 거절 범위 제한 (2026-11-20, Master `msg_79f4977ffcf8`, 맥미니 `msg_8eb13f97c147`)
- 확정 거절은 status 4xx 중 **408·429 제외** + 오류 코드가 DB·검증 형식(`isDbErrorCode`: Postgres SQLSTATE 5자리 `[0-9A-Z]` 또는 PostgREST `PGRST`+숫자 3자리) + data 없음일 때만. 출처를 알 수 없는 4xx(프록시·게이트웨이·요청 한도·형식 다른 코드·숫자 코드)는 미확정 → 잠금 유지·추가 쓰기 0.
- 어댑터 머리 설명 갱신. 시험 2개 추가(미확정 10종·거절 5종, 승격 단계 408·429에서 해제·insert 0). 전후: 직전 `69dad308c` 모듈 → 새 시험 실패, 현재 잠금·어댑터 25 통과, music 전체 154+11, tsc·eslint 0.

## W1 확정 거절 — 근거 있는 조합만 허용 (2026-11-20, Master `msg_2d6fe54020b7`, 맥미니 `msg_a14f320108a3`)
- 문제: 형식만 맞는 임의 코드(400/`EDGE1`, 404/`PGRST999`)가 확정 거절로 분류됨.
- 정정: `CONFIRMED_REJECTIONS` 명시 목록의 (status, code)만 확정 거절 — 403·401/`42501`, 409/`23503`·`23505`, 404/`42P01`·`42883`, 400/`PGRST204`, 400/`42703`. 근거: [PostgREST v12 errors](https://docs.postgrest.org/en/v12/_sources/references/errors.rst.txt)(2026-11-20 원본 확인), `42703`은 문서 「other → 400」+ 저장소 실측(`docs/ERROR_LESSONS.md` 2737줄). 「other → 400」에만 기대는 코드(`22P02`·`23514`)와 단건 응답 `PGRST116`은 넣지 않음, 목록 코드라도 다른 상태면 미확정.
- 시험: 경계 2개·목록 밖 조합·상태 불일치 → 미확정, 목록 8조합 → 거절, 목록을 넓히면 깨지는 고정 시험. 전후: 직전 `fcab35748` → 400/EDGE1·404/PGRST999 오분류(거절), 현재 미확정. 잠금·어댑터 26, music 전체 155+11, tsc·eslint 0.

## 통합 전 검증표와 격리 검증 가능성 (2026-11-20, Master `msg_f9da6af2c535`)
문서만. 실호출·공용 경로 변경·DB 쓰기·이미지 내려받기·컨테이너 실행 없음.

### 1. 미연결 구현 검증표
| 모듈(고정 SHA) | 확인된 것(모의·로컬) | 확인 안 된 것(실제 환경 필요) |
|---|---|---|
| `music/lib/remixLyrics.ts`(`c0db0c035`) + 가사 영상 사본 | 판정·짝짓기·우선순위 16 시험(표본 기반), 코드 포인트·대괄호·충돌 반례 | Suno `prompt`가 실제 가사인지·지시문이 그대로 오는지(실응답) |
| `music/lib/remixVariantInsert.ts`(`5329b77b9`) | 결과 7종·재시도 1회·원문 미출력 36 시험 | 실제 insert에서 칸 없음 오류의 코드·문구·status(PostgREST 버전별) |
| `music/lib/remixRecordInfo.ts`(`c2f407d4f`) | 공용 함수와 요청·오류 계약 동일 11 시험 | `record-info` 응답에 `prompt` 칸이 있는지(실응답) |
| `music/lib/remixSaveLock.ts`(`edc1931f8`→`443caca88`) | 토큰 잡기·승격·완료·해제, 응답 유실·옛/새 소유자 12 시험 | 실제 동시 실행 순서(여러 함수 인스턴스) |
| `music/lib/remixSaveLockDb.ts`(`443caca88`) | 조건 체인·응답 분류(성공/0행/거절/미확정)·허용 목록 14 시험 | **`acquirableFilter`의 `_` escape·`and()` 해석**, supabase-js가 실제 돌려주는 status·code 조합, 0행일 때 data 모양 |
| 가사 영상 `remixVariantView.ts`·`suno.ts` 리믹스 경로(`18cf482cd`) | 판정 12 시험, tsc | 구형 DB에서 select 오류 형식(`column 표.칸 does not exist` 가정), 새 칸 있을 때 실제 조회 |
| 마이그레이션 후보(`18cf482cd`) | 문법 검토만 | 실제 적용·check 제약·기존 행 기본값 |

### 2. 격리 검증 방법(제안, 각각 승인 필요)
| 방법 | 확인할 수 있는 것 | 비용·영향 | 필요한 것 |
|---|---|---|---|
| A. 이 PC Docker: `postgres:17-alpine`(이미 있음) + `postgrest/postgrest` v12 이미지 + 리믹스 두 표 복제(마이그레이션 0010·0011·0019 + 후보 SQL) | 잡기 필터 해석·CAS 행 수·확정 거절 조합(권한 없는 역할로 42501, 없는 칸 42703·PGRST204)·insert 재시도·가사 영상 select 대체 경로를 supabase-js로 실제 실행 | 무료, 운영·Lab 무관. PostgREST 이미지 내려받기(약 수십 MB), 컨테이너 2개를 겹치지 않는 이름·포트로 띄웠다 지움(이미 돌고 있는 6개는 건드리지 않음) | 승인 + Docker 사용 범위 확인. PostgREST 버전을 Supabase 운영과 맞춰야 정확(운영 버전은 미확인) |
| B. Lab DB(`AIMaster_dev`, Supabase 실제 환경)에 임시 표 | A와 같은 항목을 **Supabase가 실제로 쓰는 PostgREST**로 확인 | 무료 요금제, Lab DB 쓰기(임시 표 생성·삭제) | Lab DB 쓰기 승인, 끝나면 표 삭제 |
| C. 운영 DB 읽기 | 현재 표 구조·칸 유무(이미 한 적 있음) | 읽기만 | 기존 읽기 승인 범위 |
| D. 실제 Suno `record-info` 1회(시험 계정 본인 키, 상태 조회) | `prompt` 칸 유무·의미 | 생성 아님(크레딧 미차감 추정), 다만 기존 리믹스는 14일 보관 지나 응답이 없을 수 있음 → 새 보컬 추가 1회(유료)가 필요할 수 있음 | 실호출 승인 |
- 권장 순서: A(무료·격리) → 결과가 운영 Supabase와 다를 수 있는 항목만 B → D는 1차 연결 전 마지막에 1회.
- A·B 어느 쪽도 운영 DB·공용 코드 경로를 바꾸지 않는다. 결과는 이 문서에 표로 남기고 테스트 코드는 `music/tests/integration/`(기본 `npm test`에서 제외)로 분리 제안.

## A 로컬 PostgREST 실측 결과 (2026-11-20, Master `msg_358de7c6a66b`)
환경: 이 PC Docker — `postgres:17-alpine`(기존 이미지) + 공식 `postgrest/postgrest:v12.2.3`(digest `sha256:729bf65c…0a8401`), 전용 네트워크 `ccmusic-remix-net`, 고유 컨테이너 `ccmusic-remix-pg`·`ccmusic-remix-rest`, `127.0.0.1:54399`, 로컬 일회용 JWT 비밀값. 표는 운영 마이그레이션 0010·0011·0019에서 필요한 칸만 복제(`public` = 후보 SQL 적용, `legacy` = 미적용). 기존 컨테이너 6개·운영·Lab 접근 없음. 끝난 뒤 만든 컨테이너 2개·네트워크·받은 이미지·비밀값 파일 삭제(남은 ccmusic 자원 0, 기존 6개 그대로).

| 확인 항목 | 모의(이전) | 실측 | 판정 |
|---|---|---|---|
| 잡기 `or` 필터 | 정상 가정 | **갱신+or → 400/42703 「column music_track_remixes.error_message does not exist」**(같은 필터가 select에서는 200, update에서는 `is.null` 한 항목만으로도 실패) | **불일치 → 수정**: 잡기를 AND 조건 시도 4개(`is null` / `not like __*` / `like __rsync__:* + lt` / `eq __syncing__ + lt`)로. 수정 뒤 메시지 12종×만료/신규 24경우 모두 메모리 판정과 일치 |
| CAS 0행·1행 | 200+[] / 200+[1] 가정 | 200+[] / 200+[1] | 일치 |
| 확정 거절 조합 | 문서 근거 목록 | 403/42501(권한 없는 인증 역할)·401/42501(익명)·400/42703(없는 칸 거르기)·400/PGRST204(없는 칸 쓰기)·409/23505(중복) — 모두 `CasRejectedError` | 일치(목록 8조합 중 5조합 실측) |
| 중복 방지 | 모의 | 같은 행 동시 잡기 5회 모두 정확히 1개 성공, 동시 저장 흐름 5회 모두 insert 1회·행 1개 | 일치 |
| 옛/새 소유자 | 모의 | 만료 뒤 B 잡기 ok, A 승격·해제 0행, 표시는 B 것 | 일치 |
| 구형 DB insert | 형식 가정 | 400/PGRST204 「Could not find the 'lyrics' column of 'music_track_remix_variants' in the schema cache」 → 3칸 뺀 재시도 201·1행 | 일치 |
| 구형 DB select(가사 영상 대체 경로) | `column 표.칸` 가정 | 400/42703 「column music_track_remix_variants.suno_task_id does not exist」 → 판정 true, 다른 칸(`nope`)은 false | 일치 |
- 코드 변경: `music/lib/remixSaveLockDb.ts`(`acquirableFilter` 제거 → `acquireAttempts`·AND 조건, 1행이면 즉시 성공·거절/미확정이면 그 자리에서 멈춤·모두 0행이면 lost), 주석. 단위 시험·대역 갱신(잡기 시도 순서·멈춤 조건·패턴 고정, 메모리 판정 일치 시험을 시도 평가로).
- 실측 시험 `music/tests/integration/remixPostgrest.integration.mjs`(기본 `npm test` 제외, 컨테이너·환경변수 필요) 7/7, 구성 `music/tests/integration/remix-postgrest-setup.sql`, 증거 `music/docs/evidence/remix-postgrest-local-20261120.json`(원본 status·code·문구)·`.txt`.
- 남는 한계: 운영 Supabase의 PostgREST 버전은 미확인 — v12.2.3에서의 결과이며, 갱신+or 실패가 다른 버전에서도 같은지는 B(Lab)에서만 확인 가능. 새 방식(AND 조건)은 버전과 무관하게 쓰는 기본 필터라 위험이 낮다.
- 재현: music 폴더에서 `node scripts/remix-postgrest-local.mjs [--evidence <파일>]` — 고유 이름 자원만 만들고 끝나면(실패해도) 정리, 같은 이름이 있으면 시작하지 않음, postgrest 이미지는 고정 digest 확인·이 실행이 받은 경우에만 삭제, 비밀값은 실행마다 임시 생성. `--keep`(남겨 두고 조사)·`--cleanup`(남은 자원 정리). 2026-11-20 실행 7/7, 컨테이너 수 6→6.

## P2 insert 불확실 판정 정정 (2026-11-20, Master `msg_07df134a4319`)
- 응답 분류 `classifyInsertResponse`: 2xx+오류 없음 = 성공 / 4xx(408·429 제외)+오류 코드 = 확정 거절 / 그 밖(예외·status 0·transportLost·상태 불명·5xx·408·429·2xx+오류·4xx+오류 없음) = 불확실. **503+PGRST204 첫 insert는 uncertain·재시도 0**, 호환 재시도의 504·0·예외·상태 불명은 `retry_uncertain`으로 보존.
- 호환 재시도 `isLegacyRetryEligible`: 확정 거절 **400/PGRST204** + 이번 새 3칸 「칸 없음」(형식·칸·표, message·details 근거 일치) + 행 칸이 구형 계약(`LEGACY_VARIANT_COLUMNS` 0010 칸 ∪ 새 3칸, 필수 remix_id·user_id·audio_url)과 일치할 때만 1회. **42703은 insert 재시도 0**(로컬 실측: 없는 칸 insert는 400/PGRST204, 42703은 거르기·조회에서만).
- 표본 `remix-lyrics-compat-mock-20261120.json` 34→46: 응답마다 실제 상태값을 붙이고 기대값 10개 정정(C02~C04·C21·C23·C32 42703 → error, C19·C27 → error, C18·C29 → uncertain), 새 C35~C46(재시도 확정 거절·status 0·503+PGRST204·재시도 504/500/상태 불명, 계약 밖 칸·필수 칸 없음, 2xx+오류·429·상태 불명·4xx+오류 없음).
- 흐름 대역 시험 `tests/remixSaveUncertain.test.mjs`(실측 실행기와 분리, 기본 npm test): 첫/두 번째 불확실 9경우 모두 insert 수 1/2(세 번째 없음)·완료/실패 덮기 0·잠금 해제 0·승격 뒤 DB 쓰기 0·영속 표시 유지, 대조 3경우(확정 거절은 실패 덮기 1, 호환 성공은 완료 1·연장 허용, 재시도 확정 거절은 retry_failed).
- 검사: music 180+11 종료 0, tsc 0, eslint 0, 로컬 PostgREST 실측 실행기 7/7(구형 insert 실제 400/PGRST204 → 재시도 201), 컨테이너 6→6. 운영·Lab·실호출·배포 0.

## 출처 불명 insert 응답 보완 (2026-11-20, Master `msg_76c84f1c293d`, Mac `msg_3c4b59a30bad`)
- 확정 거절은 근거 있는 (status, code) 조합만: `INSERT_CONFIRMED_REJECTIONS` = 잠금 공용 `CONFIRMED_REJECTIONS`(PostgREST v12 errors.rst 근거)에서 insert와 무관한 404/42883만 뺀 7조합(403·401/42501, 409/23503·23505, 404/42P01, 400/PGRST204·42703). 로컬 실측 근거: insert 400/PGRST204·409/23505, 갱신 403·401/42501, 거르기 400/42703.
- 목록 밖(400/EDGE1·404/PGRST999·400/XX999, 코드와 상태가 어긋난 404/PGRST204·400/42501 등)은 첫 insert = `uncertain`, 두 번째 = `retry_uncertain` → 영속 표시 보존, 실패 덮기·잠금 해제·연장 0. 400/PGRST204 호환 재시도 조건은 그대로.
- 표본 46→56(C33 정정, C47~C56: 출처 불명 첫/두 번째, 404/42883, 조합 불일치, 확정 거절 대조 409/23503·재시도 401/42501·409/23505), 흐름 대역 13→17 + 공용 목록 일치 계약 시험. music 195+11, tsc 0, eslint 0, 로컬 실측 7/7.

## 통합 검증표 갱신 — 남은 경계와 다음 실행 가능한 일 (2026-11-20, Master `msg_d788b8116eb6` — `a27b58c5f` 국소 수락, Mac 독립 102/102+10/10)
증거 수준을 셋으로 나눈다: **모의**(대역·표본) / **작성자 로컬 DB**(이 PC Docker, 공식 PostgREST v12.2.3 + postgres 17, 재현 `node scripts/remix-postgrest-local.mjs`, 7/7) / **운영 미검증**(Supabase 운영·Lab 실제 환경에서 아직 한 번도 확인하지 않음).

| 모듈(고정 SHA) | 모의 | 작성자 로컬 DB(7/7) | 운영 미검증(남은 경계) |
|---|---|---|---|
| `remixSaveLockDb.ts` 잡기·CAS(`a27b58c5f` 기준 `93faca8f0`) | 어댑터·잠금 27 | 잡기 AND 시도 4개 해석이 메모리 판정과 24/24 일치, 1행 200+[1]·0행 200+[], 동시 잡기 5회 모두 1개만 | Supabase 운영 PostgREST 버전에서 같은 결과인지. 여러 함수 인스턴스(서버리스) 동시 실행 순서 |
| 확정 거절 목록 `CONFIRMED_REJECTIONS`·insert용 `INSERT_CONFIRMED_REJECTIONS` | 계약 시험·표본 56 | 403·401/42501, 400/42703, 400/PGRST204, 409/23505 실제 status·code 일치 | 409/23503·404/42P01(문서 근거만), 운영의 프록시·게이트웨이가 보내는 4xx 형태 |
| `remixVariantInsert.ts` 구형 호환 재시도 | 표본 56·흐름 대역 17 | 구형 표 insert 400/PGRST204 → 3칸 뺀 재시도 201·1행 | 운영 PostgREST 버전의 칸 없음 응답(코드·문구) |
| 가사 영상 select 대체 경로(`18cf482cd`, 미배포) | 판정 12 | 구형 표 select 400/42703 「column 표.칸 does not exist」 → 판정 true, 다른 칸 false | 운영 버전 문구 |
| 마이그레이션 후보(새 3칸·check 제약) | 문법 검토 | 복제 표에 적용·기본값 'unknown'·check 동작 | 운영 적용 |
| `remixLyrics.ts`·`remixRecordInfo.ts` | 16·11 | 해당 없음(DB 무관) | Suno `record-info`의 곡별 `prompt`가 실제 가사인지·칸이 있는지(실응답 0회) |
| 연결 코드 W2~W8 | 대역 기대표만 | 없음 | **구현 0**(Master 판정 대기) |

### 새로 드러난 경계 — 갱신+or 필터
- 로컬 v12.2.3: 갱신 요청에 `or`를 붙이면 400/42703 「column … does not exist」(같은 필터 조회는 200). 그래서 리믹스 잡기는 AND 시도로 바꿈.
- 그런데 운영의 공용 `music/lib/syncLock.ts:17~23` `claimSyncLock`은 갱신+`or`를 쓰고, 운영 기록상 리믹스·곡 저장이 잠금을 거쳐 완료돼 왔다(이 문서 앞 기록·AGENTS v1.19·v1.37) → **운영 PostgREST는 갱신+or를 받아들이는 것으로 추정**(운영 기록에서 거꾸로 추론, 직접 측정 아님). 즉 로컬 v12.2.3과 운영의 동작이 다를 수 있어, 로컬 결과를 운영에 그대로 옮길 수 없는 근거다. AND 방식은 두 환경 모두에서 쓰는 기본 필터라 유지한다.
- 호환 릴리스(공용 `claimSyncLock`이 `__rsync__:`·`__rins__:`를 잡지 않게 하는 한 줄)를 만들 때도 이 차이를 알고 운영 버전에서 확인해야 한다.

### 다음 실행 가능한 일
| 순서 | 일 | 승인 | 비용·영향 |
|---|---|---|---|
| 1 | **B. Lab DB(`AIMaster_dev`) 임시 표로 같은 실측 7개** — 운영과 같은 Supabase PostgREST에서 잡기 AND·확정 거절·구형 insert·select 대체·갱신+or 여부를 확인하고 표 삭제 | Lab DB 쓰기 승인 | 무료, 운영 무관. 실측 시험은 연결 대상만 바꿔 재사용 |
| 2 | W2 순수 함수(`failFromLock`·`extendFromInserting`)와 W3 저장 흐름을 **새 미연결 파일**로 만들어 대역 시험(W8 일부) | 판정만(운영 코드 경로 변경 0) | 무료 |
| 3 | D. 시험 계정 `record-info` 1회(곡별 `prompt` 확인), 응답이 없으면 새 보컬 추가 1회 | 실호출 승인 | 조회는 무료 추정, 생성은 유료 |
| 4 | 호환 릴리스(공용 잠금 한 줄 + 자동 연장 갱신 조건) | 공용 잠금 변경·빌드 1회 승인 | 빌드 1회 |
| 5 | DB 칸 3개 → W3~W7 본 연결 → 가사 영상 릴리스 | 각 단계 승인 | 빌드 2회 |
- 승인 없이 지금 할 수 있는 것은 2번(새 파일·대역 시험)뿐이다. 1번이 운영 동작과의 차이를 가장 싸게 줄인다.

## W2·W3 격리 구현 (2026-11-20, Master `msg_480afc5f019f`) — 미연결
- **W2** `music/lib/remixSaveLock.ts`: `failFromLock`(승격 **전** 확정 실패 — 내 잡기 잠금 `__rsync__:<토큰>`일 때만 failed) · `extendFromInserting`(내 영속 표시 `__rins__:<task>:<토큰>`일 때만 task_id 새 번호·hop+1·표시 비움, 옛 task_id·hop 조건이라 같은 연장을 두 번 넘기지 못함). `CasSet`에 선택 칸 `task_id`·`extend_hop_count`.
- **W3** 새 파일 `music/lib/remixSaveFlow.ts` `runRemixSaveFlow(deps, remix, ctx, items)`(잠금은 호출부가 잡았다고 봄): ① 파일 복사(승격 전, 예외면 내 잡기 잠금 해제) ② 곡 0개면 `failFromLock` ③ 곡별 가사(오디오 번호로 짝, `suno_task_id`·`lyrics`·`lyrics_status`) ④ 승격 — 0행·확정 거절이면 해제, 불확실이면 멈춤 ⑤ insert(구형 호환) ⑥ 결과별 허용 쓰기:

| insert 결과 | 허용 쓰기 | 연장 | 끝 상태 |
|---|---|---|---|
| ok·ok_without_lyrics_columns, 연장 불필요/키 없음 | 완료 1 | 0 | completed |
| 같음, 연장 필요 | 유료 연장 요청 1 → 성공이면 연장 넘기기 1 | 1회만 | extending(generating, 새 task_id) |
| 연장 요청 예외 | 완료 1(다시 요청 0) | 1 | completed |
| 연장 넘기기 확정 거절 / 0행 / 불확실 | 완료 1 / 0 / 0 | 1 | completed / 모름 / 모름 |
| error·retry_failed | 실패 덮기 1 | 0 | failed |
| uncertain·retry_uncertain | **0**(완료·실패 덮기·해제·연장 모두 0) | 0 | 영속 표시 유지 |
- 자동 연장 판단 `autoExtendPlan`: `remixSync.ts`와 같은 상수(최대 3·90%·끝 3초 전) — 시험이 두 파일 값을 대조.
- 시험 `music/tests/remixSaveFlow.test.mjs` 19개: 메모리 리믹스 행 대역(실제 조건부 갱신 규칙 — id·task_id·hop·status·error_message)으로 완료·가사 3칸·반주곡 not_applicable·연장 넘기기·**중복**(넘긴 뒤 옛 작업 알림 잡기 0행·옛 토큰 승격/넘기기/완료 0행, 두 토큰 동시 처리 insert 1)·연장 요청 예외·넘기기 거절/0행/불확실(적용 뒤 응답 유실 포함)·insert 확정 실패·불확실 5종(503+PGRST204·400/EDGE1·예외·재시도 504·404/PGRST999)·승격 거절/불확실·복사 예외·곡 0개·W2 토큰 일치·결과 7종 공용 계약(`CALLER_OUTCOMES`) 표와 끝 상태·연장 허용 일치·연장 판단 상수. 일부러 망가뜨린 6종(불확실 덮기·넘기기 거절 뒤 미완료·승격 거절 insert·넘기기 조건·연장 2회·복사 실패 승격) 모두 시험이 잡음.
- 검사: music 214+11, tsc 0, eslint 0. 제품 코드에서 `remixSaveFlow`를 부르는 곳 0(연결 W5·W6은 다음 판정). 운영·Lab·유료·배포 0.

## W2·W3 통합 경계 P2 (2026-11-20, Master `msg_d0e6d0273a39`, Mac `msg_bb469e7c3193`) — 미연결
- **스냅샷 확인**: 넘겨받은 리믹스의 id·task_id·hop이 잠금 조건(ctx)과 다르거나 토큰이 형식(`TOKEN_PATTERN` 8~64자 `[A-Za-z0-9_-]`) 밖이면 `snapshot_mismatch` — 파일 복사·DB 갱신·insert·유료 연장 모두 0.
- **격리 경로**: 저장 경로 `remixAssetPath` = `{user}/remix/{remix}/h{hop}-{토큰}-{i}.{mp3|jpg}`. 같은 리믹스·hop이라도 처리마다 다른 파일이라, 소유가 바뀐 늦은 처리는 다른 처리의 기존·새 파일을 덮지 못한다. persist 계약 = 덮어쓰기 없이 올리기. 늦은 처리가 남긴 자기 토큰 파일은 어디에도 연결되지 않고 리믹스 폴더 30일 정리 대상(지금 정리 코드가 `{user}/remix/{remix}/` 폴더를 지우는지 연결 때 확인).
- **늦은 writer 회귀**: 만료 뒤 B가 넘겨받아 완료한 다음 A가 같은 결과로 이어 달림 / B 승격 직후 A가 끼어듦 — 둘 다 A insert 0, A의 DB 시도는 자기 토큰 조건뿐이고 0행, B 파일 그대로(덮어쓰기 금지 저장소 대역이 같은 경로 두 번 쓰기를 잡음), B 표시·완료 상태 그대로.
- **제공자 연장 응답**: `requestExtend` → `accepted(taskId)` / `rejected`(분명한 거절) / `uncertain`(예외·시간 초과·5xx·번호 없는 accepted·형식 이상). **불확실은 완료로 확정하지 않고 영속 표시(증거) 유지, 재요청·추가 쓰기 0**(`request_uncertain`, 끝 `marker_kept`). 분명한 거절만 완료 1(`request_rejected`). 전에는 예외를 완료로 처리했다.
- 시험 `music/tests/remixSaveFlow.test.mjs` 19→26(스냅샷 5종, 격리 경로, 늦은 writer 2경우, 연장 불확실 4종, 분명한 거절). 일부러 망가뜨린 5종(스냅샷 확인 없음·task 비교 누락·경로 토큰 없음·불확실 연장 완료·거절을 불확실 취급) 모두 잡음.
- 검사: music 221+11, tsc 0, eslint 0(첫 커밋 6d520791a에 시험 파일 미사용 인자 1건 → 다음 커밋에서 정정). 제품 코드 연결 0, 운영·Lab·유료·배포 0.

## W2·W3 제공자 응답 경계 정규화 (2026-11-20, Master `msg_e73e9693c3fb`, Mac `msg_f3a26c8df66d` 129/129로 P2 수락) — 미연결
- `requestExtend`는 이제 형식 모름(`Promise<unknown>`)을 돌려주고, 흐름이 `normalizeExtendResponse`로 셋으로만 바꾼다: **accepted** = 객체 + `status`가 정확히 "accepted" + `taskId`가 문자열·1~128자·공백(앞뒤·중간)·제어 문자 없음 / **rejected** = 객체 + `status`가 정확히 "rejected"(번호가 있어도 거절) / 그 밖 전부 **uncertain**. 예외도 uncertain.
- 불확실 22종(null·undefined·빈 문자열·문자열·숫자·배열·빈 객체·status 없음·대문자 status·번호 없음/null/undefined/빈 문자열/공백/앞 공백/뒤 줄바꿈/중간 공백/제어 문자/숫자/배열/129자·status uncertain) 모두 흐름에서 영속 표시 유지·task_id/hop 그대로·DB 쓰기는 승격 1번뿐·연장 요청 1회(재요청 0).
- 기존 계약 보존: 원본 accepted → 넘기기 1(extending), rejected → 완료 1. 일부러 망가뜨린 변형(거절 판정 뒤집기·문자열 확인 제거) 잡음. `id === id.trim()`은 `s` 검사와 겹쳐 시험으로 구별되지 않아 지움.
- 시험 `music/tests/remixSaveFlow.test.mjs` 26→50, music 245+11, tsc 0, eslint 0, 두 파일에 제어 문자 0(셸 이스케이프로 NUL이 들어갔던 것을 스크립트 파일로 바로잡음). 실제 API·DB·운영·Lab·배포 0.

## W4~W8 — 연결 없이 할 수 있는 단위와 순서 (2026-11-20, Master `msg_7accf414a53d`, Mac `msg_1c7ee0f7ee06` 153/153로 `defcc8de0` 수락)
증거 수준: W1~W3·경계 정규화는 **모의 + 작성자 로컬 DB(7/7)** 까지. **실제 제공자(Suno 연장·record-info)·스토리지 업로드·콜백 도착은 미검증.** 아래는 이미 승인된 범위(새 미연결 파일·대역 시험, 실제 API·DB·유료·배포 0)에서 할 수 있는 것만이다. 이미 있는 시험(잠금·insert·흐름 50)은 다시 만들지 않고 새 단위에만 시험을 붙인다.

| 순서 | 단위(새 미연결 파일) | 하는 일 | 새 시험만 | 연결 때 바꿀 곳(지금 안 함) |
|---|---|---|---|---|
| 1 | W5 핵심 `lib/remixCallbackCore.ts` | 웹훅·수동 공용 순서: 스냅샷 확인 → 잡기(새 토큰) → `requestRemixRecordInfo`(주입) → 진행 중이면 `release` / 제공자 실패면 `failFromLock` / 완료면 `runRemixSaveFlow`. 조회 예외·형식 이상은 해제(승격 전이므로) | 잡기 lost·rejected·uncertain에서 조회 0, 조회 3상태별 단계, 조회 예외 해제 1, 같은 알림 두 번(두 번째 잡기 0행) | 웹훅 `app/api/webhooks/suno/route.ts` 리믹스 부분 |
| 2 | W6 화면 결과 매핑(같은 파일) | 핵심 결과 → 수동 화면 4종(saving·uncertain·failed·completed)과 웹훅 응답 값, `CALLER_OUTCOMES`와 같은 표 | 결과 종류 전수 매핑 1개 시험(표 대조) | `lib/actions/remix.ts` `syncRemixStatusAction` |
| 3 | W4 연장 요청 어댑터 `lib/remixExtendRequest.ts` | 지금 `maybeAutoExtendRemix`의 요청 인자(제목·스타일·지시문·보컬·모델, `continueAt`)를 순수 함수로 + 제공자 응답을 **원본 그대로** 넘겨 경계 정규화가 판정(HTTP·code별 거절 근거는 문서로 확인된 것만, 나머지 불확실) | 인자 동일성(지금 코드와 같은 값), 응답 분류 표 | `remixSync.ts` `maybeAutoExtendRemix` 대체 |
| 4 | 저장소 올리기 어댑터 `lib/remixPersist.ts` | `persist` 계약 구현: 토큰 경로에 **덮어쓰기 없이**(upsert 끔) 올리기, 같은 경로 이미 있으면 예외(흐름은 해제), 실패 시 임시 주소 유지 여부는 지금 `persistSunoAssetToStorage` 동작과 맞춤 | 덮어쓰기 거절·임시 주소 경로(가짜 저장소) | 흐름 `deps.persist` 연결 |
| 5 | W7 표시 판정 `lib/remixDisplayState.ts` | 행 상태 → 카드 표시 종류(생성 중 / **저장 결과 확인 못 함**(`__rins__` 표시) / 실패 / 완료). 문구는 U2 기준 | 표시 종류 표 | `components/remix/RemixCard.tsx` 146~165 |
| 6 | W8 호출부 대역 시험 묶음 | 1~5를 합친 끝단 대역(T1~T14 중 남은 것: 재알림·5분 뒤·하루 뒤 insert 0·연장 0, 곡 생성 경로 회귀는 기존 시험 그대로) | 끝단 시나리오만 | — |

### 연결 없이는 못 하는 것(승인 필요)
| 항목 | 이유 |
|---|---|
| 웹훅·수동 동기화·카드 실제 연결(W5~W7 제품 파일) | 제품 경로 변경 — 본 릴리스 단계 |
| 공용 `claimSyncLock`이 `__rsync__:`·`__rins__:`를 잡지 않게(호환 릴리스) | 4표 공용 잠금 변경 + 빌드 |
| **30일 정리에 리믹스 폴더 지우기 추가** | 확인 결과 `app/api/cron/cleanup/route.ts:119~130`은 결과 행이 가리키는 파일만 지우고 `{user}/remix/{remix}/` 폴더는 지우지 않는다(곡은 v1.33부터 폴더째). 토큰 경로 도입 뒤 늦은 처리가 남긴 파일은 지금 정리로는 사라지지 않음 → 연결 전에 함께 넣어야 함 |
| DB 칸 3개, 실제 Suno 연장·record-info 실응답, 스토리지 실제 업로드, 콜백 도착 | 운영 쓰기·유료·실호출 |

- 제안 순서: 1 → 2 → 3 → 4 → 5 → 6. 1·2가 웹훅·수동 공용 핵심이라 먼저. 각 단위 끝마다 고정 SHA·CX-QA-01 검수.

## W5 핵심 — 웹훅·수동 공용 콜백 순서 (2026-11-20, Master `msg_f156f6c4ecf5`) — 미연결
- 새 파일 `music/lib/remixCallbackCore.ts` `handleRemixCallback(deps, remix, callbackTaskId)`: ⓪ 스냅샷(행 status가 generating 아니면 `not_generating` / 새 토큰 형식·행 task_id 있음·웹훅이면 콜백 작업 번호 = 행 task_id, 아니면 `snapshot_mismatch`) → ① 잡기(새 토큰) — lost·rejected·uncertain이면 조회 0·쓰기 0 → ② 조회 1회(형식 모름으로 받아 `normalizePoll`: processing / failed(문구 문자열 아니거나 공백이면 기본 문구, 500자 상한) / ready(객체 1개 이상) / 그 밖·예외 = uncertain) → 진행 중: 해제 / 제공자 실패: `failFromLock`(문구는 주입 `failMessage`로 화면용) / 조회 불확실: 해제 / 완료: `runRemixSaveFlow`.
- 웹훅은 `callbackTaskId` = 콜백 작업 번호, 수동은 null — 같은 순서(시험이 두 경우 같은 단계로 고정).
- 알려진 표시 보존: 남의 영속 표시(오래돼도)·남의 신규 잡기 잠금·신규 기존 잠금 `__syncing__`·모르는 내부 표시 `__foo`는 잡기 0행 → 그대로, 조회 0. 만료된 잡기 잠금·기존 잠금만 넘겨받음.
- 시험 `music/tests/remixCallbackCore.test.mjs` 25개(저장 흐름 내부는 기존 시험이 맡아 중복 안 함): 웹훅·수동 × 완료/진행 중/제공자 실패, 조회 예외, 형식 이상 10종, 스냅샷 4종, 늦은 콜백(completed·failed), 연장 넘긴 뒤 옛 스냅샷, 표시 보존 4종+만료 넘겨받기, 잡기 거절/불확실/적용 뒤 유실, 해제 응답 유실, 동시 두 알림(조회 1·insert 1)과 끝난 뒤 재알림, 문구 정리. 일부러 망가뜨린 7종 모두 잡음. 시험 도우미 `memoryRemixRow` 추가(`tests/helpers/remixDoubles.mjs`).
- 검사: music 270+11, tsc 0, eslint 0, 제어 문자 0, 제품 코드에서 부르는 곳 0. W6 이후·30일 정리 연결은 별도 계획. 운영·실 API·DB·유료·배포 0.

## W5 제공자 결과 곡 계약 (2026-11-20, Master `msg_7e6fba899bc3`, Mac `msg_d28c597a9e87` 동시 흐름 국소 통과) — 미연결
- `validateTrack`: 필수 = `audio_url` 또는 `stream_audio_url` 중 하나 이상이 https 주소(공백 없음). 선택(없음·null 허용, 있으면 형식) = 음원·`image_url` https 주소, `id` 공백 없는 1~128자, `duration` 0 이상 유한 수, `title`·`prompt` 문자열. 맞으면 아는 칸만 골라 넘기고(모르는 칸 버림) 하나라도 어긋나면 null.
- `normalizePoll`의 ready는 곡 1개 이상 + **모든 곡**이 계약에 맞을 때만. 한 곡이라도 계약 밖(`[{}]`, 숫자 `audio_url`, http 주소, 문자열 duration 등)이면 조회 불확실 → 실패 확정·파일 복사·insert·연장 0, 자기 잡기 잠금만 조건부 해제(`eq __rsync__:<내 토큰>`).
- 회귀 `music/tests/remixCallbackCore.test.mjs` 25→45: 계약 밖 18종(흐름 끝까지), 정상·선택 필드·null·모르는 칸 버림, 분리 회귀(정상 곡 → 저장 완료 / 선택 null → 저장 완료·커버 복사 0 / 빈 배열 → 조회 불확실 / 정상 제공자 실패 → 실패 표시). 일부러 느슨하게 만든 7종(음원 필수·주소 형식·http 허용·duration·id·한 곡만 맞아도 통과·모르는 칸 전달) 모두 잡음.
- 검사: music 290+11, tsc 0, eslint 0, 제어 문자 0. W6 연결 전 W5 미연결 범위, 운영·실 API·DB·유료·배포 0.

## W5 URL 해석·희소 배열 경계 (2026-11-20, Master `msg_07f2e054ed98`, Mac `msg_48fdafa538bd`) — 미연결
- `isHttpsUrl`: 원문이 소문자 `https://`로 시작(해석기가 고쳐 받아들이는 `https:/x`·`https:x`·`HTTPS://` 거절) + 공백·제어 문자 없음 + 2048자 이하 + `new URL` 해석 성공 + 프로토콜 https + 계정 정보 없음 + 포트 지정 없음(:443은 해석기가 지워 허용) + 호스트가 도메인 이름(조각 1~63자 영숫자·하이픈, 2조각 이상, 끝 조각 영문 2자 이상 — 숫자 IP·IPv6·끝 점·빈 조각·밑줄 거절).
- **허용/거절은 형식 판정일 뿐**: 실제 Suno가 결과에 쓰는 호스트 목록은 미검증이라 특정 도메인으로 제한하지 않는다(실응답 확인 뒤 필요하면 허용 목록 추가 — 별도 승인).
- 희소 배열(빈칸이 있는 `tracks`)은 `map`·`every`가 빈칸을 건너뛰어 통과하던 구멍 → 길이만큼 직접 확인해 조회 불확실.
- 시험 45→54: 허용 5·거절 26 단위, 잘못된 URL 7종 × (음원·커버) 흐름 끝까지(파일·insert·연장·실패 표시 0, 자기 잡기 잠금만 해제), 희소 배열 4형태. 기존 시험 주소 `https://suno/…`(점 없는 호스트) 6곳을 `https://cdn1.suno.test/…`로 교체. 일부러 느슨하게 만든 6종(접두어·계정·포트·도메인 조각·끝 조각·희소) 모두 잡음 — 스킴 확인 제거 변형은 접두어 확인과 겹쳐 따로 시험하지 않음.
- 검사: music 299+11, tsc 0, eslint 0, 제어 문자 0. 추가 외부 호출 0, 운영·Lab·유료·배포 0.

## W6 — 수동 화면 4종·웹훅 응답 매핑 (2026-11-20, Master `msg_7f3c20bb9a66`, W5 `7d6ad764d` Mac 207/207+5경계 수락) — 미연결
- 새 파일 `music/lib/remixCallbackView.ts` `mapCallbackResult(result, snapshotStatus)` → `{ manual: {kind, state}, webhook: {ok:true, result, reason?} }`. 수동 `state`는 지금 카드가 그대로 쓰는 형식: completed `{status:"completed"}`·failed `{status:"failed"}`(새로고침) / saving `{status:"generating"}`(「아직 끝나지 않음」) / uncertain `{error: 문구}`. 웹훅은 항상 200 `{ok:true}` + result(saved·failed·uncertain·pending·ignored), reason은 ignored일 때만.
- 저장까지 간 경우 웹훅 result = 결과 7종 공용 계약 `CALLER_OUTCOMES.webhook`(`WEBHOOK_BY_INSERT`), 수동 kind = `CALLER_OUTCOMES.manual`. 단 연장을 넘긴 경우는 행이 generating이라 수동 saving(공용 계약의 completed보다 한 단계 앞), insert는 성공했는데 완료 갱신 응답이 불확실하면 수동은 확정하지 않고 uncertain.
- 문구 2개: 저장 전 단계에서 멈춤 = `UNCERTAIN_RETRY_MESSAGE`(잠시 후 다시 확인), insert를 보냈거나 영속 표시가 적용됐을 수 있음 = `UNCERTAIN_SAVE_MESSAGE`(U2: 곡이 보이면 정상 저장). 둘 다 확정 실패·저장 중 문구와 다르고 내부 정보 없음. 제공자 실패는 실패 표시가 실제로 적용됐을 때만 failed, 아니면 uncertain.
- 시험 `music/tests/remixCallbackView.test.mjs` 14개: 웹훅 결과 표시 = CALLER_OUTCOMES, 결과 7종 끝단(핵심+메모리 행) 웹훅·수동·카드 동작, 연장 넘김·연장 불확실, 저장 전 단계 11경우 표, 저장 흐름 안 4경우(복사 실패·승격 거절·승격 불확실·완료 갱신 불확실), 문구 계약, 웹훅 항상 ok, 지금 카드 분기 소스 대조. 일부러 망가뜨린 7종 모두 잡음.
- 검사: music 313+11, tsc 0, eslint 0, 제어 문자 0, 제품 코드에서 부르는 곳 0. 실제 연결·운영/Lab/API/DB/과금·배포 0.

## W6 진행 상태 오표시 보완 (2026-11-20, Master `msg_35e87790663c`, Mac `msg_3a7b1ae8597e`) — 미연결
- **저장 중(generating)은 실제 진행 입력에만**: 제공자 조회 processing, 연장을 새 작업으로 넘김.
- 반례 1 잡기 0행(`acquire_lost`): 원인 미확정(남의 영속 표시·남의 신규 잠금·작업 번호/연장 횟수 변경·행 상태 변경) → 「처리 중」 단정 대신 중립 재확인 `NEUTRAL_RECHECK_MESSAGE`, 웹훅 reason `lock not acquired`(전 `already processing`).
- 반례 2 승격 0행·거절 뒤 자기 잠금 해제(`promote_not_applied`): insert 0 → 중립 재확인, 웹훅 result uncertain(전 saving·ignored).
- 추가 읽기·쓰기 호출 없음 — 결과 매핑만 바꿈(시험이 조회 0·쓰기 1번뿐 확인). 중립 문구는 다른 두 불확실 문구와 다르고 「처리 중·진행 중·저장 중·생성 중」 단정 표현 없음.
- 시험 `music/tests/remixCallbackView.test.mjs` 14→18: 실제 진행 입력 2, 반례 1(원인 5가지), 반례 2(거절·그 사이 남의 영속 표시로 0행), 공용 계약 결과·진행 입력·반례 화면 구분. 기존 표의 두 기대값 정정. 일부러 되돌린 5종 모두 잡음.
- 검사: music 317+11, tsc 0, eslint 0, 제어 문자 0. 제품 연결·API·DB·운영·배포 0.

## W4 — 연장 요청 어댑터 (2026-11-20, Master `msg_3a5fdb8b53b1`, W6 `e9b09e51e` Mac 225/225 수락) — 미연결
- 새 파일 `music/lib/remixExtendRequest.ts`: 공용 `requestSunoExtend`를 부르지 않고(공용 호출 경로 미사용, 런타임 import 없음) `buildRemixExtendInput`(지금 `maybeAutoExtendRemix` 인자 그대로) → `buildExtendBody`(공용 함수와 같은 본문) → `requestRemixExtend`(주입 fetch 1번, 시간 제한 20초·AbortController) → 원본 `accepted(taskId)` / `rejected` / `uncertain` + 숫자 코드만. 흐름의 `normalizeExtendResponse`가 다시 정규화.
- 확정 거절 근거(문서 요청 응답 코드, 실제 제공자 응답 미검증): 400·401·405·413·429·430·455 — HTTP 상태(2xx 아닐 때)나 본문 code(2xx일 때). 404·408·500·502·503·504·3xx·본문 code 500/501/531·문자열 code·code 없음·data/taskId 이상·본문 null/배열/문자열·JSON 해석 실패·연결 끊김·시간 초과 = uncertain. 키 없으면 요청 0번·rejected.
- 자동 재시도 0(모든 경우 fetch 1번), 로그 0(console 출력 0), 결과에 키·가사·응답 문구 없음.
- 계약 대조: 서버 시험 `music/tests/server/remixExtendRequest.test.mjs`가 전역 fetch를 가짜로 바꿔 공용 `requestSunoExtend`의 실제 주소·메서드·머리글·JSON 본문 문자열(키 순서 포함)을 잡아 어댑터와 비교 — 6가지 입력 + remixSync 실제 입력 모양 3가지 모두 같음. 지시문·제목·필드는 `remixSync.ts` 원문과도 대조.
- 관찰(바꾸지 않음): 지금 리믹스 자동 연장은 보컬판에 영어 지시문(`Continue this remix…`)을 prompt로 넘기고, 공용 함수가 V6에서 이를 `prompt`·`lyrics` 둘 다에 넣는다 — 곡 연장(v1.25·v1.30)은 가사를 넣도록 바뀌었지만 리믹스 연장은 아직 지시문. Suno가 지시문을 가사로 부르거나 「lyrics malformed」로 거절할 수 있음(실호출 미확인). 어댑터는 계약 보존을 위해 그대로 두고, 바꿀지는 별도 판정.
- 시험: 일반 30(분류표·재시도 0·시간 초과·로그 0·인자·원문 대조·저장 흐름 모의 연결 — 끝나지 않는 응답 시험에 제한 시간), 서버 대조 7. 변형 9종 모두 잡음(500 거절·429 불확실·예외 거절·재시도·로그는 일반, defaultParamFlag·줄 끝 정리·콜백 주소는 서버 대조, 시간 초과 제거는 3개 취소로 실행 실패).
- 검사: music 347+18, tsc 0, eslint 0, 제어 문자 0, 제품 코드에서 부르는 곳 0. 실제 API·키·DB·운영/Lab·배포 0.

## W4 HTTP 응답 불확실 보완 (2026-11-20, Master `msg_8695a1a70384`, Mac `msg_9864ecc9c365`) — 미연결
- **HTTP 상태만으로 확정 거절 금지**: 429·430·455·400·401과 다른 4xx 모두 본문 없음·JSON 아님·형식 다름이면 uncertain(표시 유지). 확정 거절은 본문이 문서 응답 형식 `{code, msg, data}`를 따를 때만 — 정수 code가 거절 목록·msg 문자열·data 없음/null — 그리고 HTTP 2xx이거나 HTTP 상태 = 본문 code. 판정은 순수 함수 `classifyExtendResponse(http, data)`.
- **완료 경계**: fetch와 본문 읽기 전체를 제한 시간(기본 20초)과 `Promise.race` — 시간이 먼저면 uncertain으로 끝내고 중단 신호를 보낸다. 대역이 신호를 무시해 늦게 accepted를 보내도(fetch 지연·본문 지연 두 경우) 결과는 처음 정해진 uncertain 그대로. 작업 함수가 안에서 모든 예외를 잡아 늦은 실패도 처리되지 않은 거부 0(시험 고정, 중복이던 `.catch` 줄 제거).
- 보존: 요청 1번·재시도 0·로그 0·결과에 원문 없음, 공용 요청 본문 대조(서버 시험 7) 그대로.
- 시험 30→35: 본문 계약 없는 HTTP 14경우 uncertain, 계약 확인 거절 7코드 × 3형태, 늦은 accepted 2경우(신호 무시), 제한 시간 전 응답 정상, 늦은 예외 처리되지 않은 거부 0. 흐름 연결 모의에 「429 + 문서 형식 본문 → 완료」·「429 빈 본문 → 표시 유지」 분리. 변형 6종(HTTP만 거절·code 불일치·msg 확인·data 확인·경계 없음·늦은 결과 덮어쓰기) 모두 잡음.
- 검사: music 352+18, tsc 0, eslint 0, 제어 문자 0. 실제 API/DB/운영·배포 0.

## W4 경과 시간 확인 (2026-11-20, Master `msg_80de6ad54e84`, Mac `msg_1314f406fa72` 42/42 수락과 별도) — 미연결
- 타이머 콜백은 이벤트 루프가 막히면 늦게 돌 수 있어, 응답을 쓰기 전에 단조 시계(기본 `performance.now`, 주입 `deps.now`)로 실제 경과를 다시 잼. 시작 시각은 fetch 호출 **전**. 확인 지점 1 = fetch 직후(넘겼으면 본문을 읽지 않고 uncertain), 확인 지점 2 = 본문 읽기 직후·판정 전(넘겼으면 성공·거절 모두 채택 안 함). 경계 포함 — 경과 ≥ 제한이면 uncertain.
- 보존: 요청 1번·재시도 0·로그 0, 기존 경주(Promise.race) 경계·본문 계약 거절 그대로.
- 시험 35→42: 정확 경계(fetch 지점 1000=uncertain·999/999.999=정상, 본문 지점 1000=uncertain·999=정상, 거절 본문도 제한 넘기면 채택 안 함), 시작 시각이 0이 아닌 시계, 실제 동기 블로킹 반례(fetch 안·본문 읽기 안에서 80ms 막음, 제한 20ms → uncertain, 요청 1번)와 대조(5ms 막음·제한 500ms → 정상), 제한을 넘긴 응답은 본문 읽기 0번. 변형 5종(지점 1 제거·지점 2 제거·>로 경계 제외·시작 0 고정·주입 시계 무시) 모두 잡음 — 지점 1 제거는 처음엔 지점 2가 같은 경우를 잡아 결과가 같아 안 잡혔고, 「넘긴 뒤 본문 미읽기」 시험을 더해 구별.
- 검사: music 359+18, tsc 0, eslint 0, 제어 문자 0. 운영/API/빌드 0.

## 결과 파일 저장 어댑터 (2026-11-20, Master `msg_9fa61d93ee15`, W4 `90b81ae4a` Mac 49/49 수락) — 미연결
- 새 파일 `music/lib/remixPersist.ts` `persistRemixAsset`·`makeRemixPersist`(흐름 `deps.persist` 모양): 운영 업로더 `persistSunoAssetToStorage`(upsert:true, 실패 시 임시 주소)와 30일 정리 코드에 연결하지 않음.
- 경로 계약 `parseRemixTokenPath`: `{user}/remix/{remix}/h{hop}-{토큰}-{i}.{mp3|jpg}`만(토큰 = TOKEN_PATTERN, 조각 안전 글자) — 옛 토큰 없는 형식·경로 조작 거절. 원본 주소는 `isHttpsUrl`. 둘 다 아니면 예외(원본 받기·업로드 0, 흐름은 승격 전이라 내 잡기 잠금 해제).
- 업로드는 `upsert:false` 1번. 결과: stored(공개 주소) / fallback_source(원본 실패·시간 초과 → 지금처럼 임시 주소) / too_large(50MB 초과 — 프로젝트 한도, 업로드 0) / upload_uncertain(예외·코드 없는 오류·5xx → 그 파일을 가리키지 않고 임시 주소, 재시도 0) / upload_rejected(413·400·403 → 임시 주소). **같은 경로 409 = 예외(exists)** — 덮어쓰지 않고 멈춤. 로그 0, 예외 문구에 경로·주소 없음.
- 시험 `music/tests/remixPersist.test.mjs` 14개(덮어쓰기를 거부하는 가짜 저장소, upsert:false 강제 확인): 경로 계약 12 거절, 형식 거절, 성공, 원본 실패 5종, 50MB 경계, 미확정 5종, 확정 거절 3종, 덮어쓰기 금지, 토큰별 경로, 로그 0, 흐름 연결 4(성공 → 토큰 경로 주소 / 원본 실패·업로드 미확정 → 임시 주소 / 기존 파일 있으면 승격 전 멈춤·잠금 해제·insert 0·기존 파일 그대로 / 늦은 writer B 파일 그대로). 변형 10종 중 9종 잡음(시간 제한 제거는 취소로 실행 실패), 「원본 실패에 예외」는 같은 try의 catch가 임시 주소로 바꿔 동작이 같은 변형.
- 후속(이번 범위 밖): 30일 정리에 리믹스 폴더 지우기(토큰 경로·미확정 업로드가 남긴 파일), 실제 저장소 응답 코드(409·413 등)·실제 Suno 호스트 확인.
- 검사: music 373+18, tsc 0, eslint 0, 제어 문자 0, 제품 코드에서 부르는 곳 0. API·운영·DB·유료·배포 0.

## 파일 저장 응답·시간 경계 보완 (2026-11-20, Master `msg_240499e88c16`, Mac `msg_37a76584c072`) — 미연결
- **성공 증거가 있을 때만 저장 주소 채택**: 업로드 응답에 오류가 없고 `data.path`가 올린 경로와 정확히 같을 때만 stored. `{}`·error null만·data null/{}·다른 경로·경로 숫자·data 문자열 = upload_uncertain(임시 주소, 덮어쓰기·재시도 0). 정상 응답 모양은 Supabase 업로드 성공 응답 `{data:{path,id,fullPath}, error:null}` 기준(실제 저장소 응답은 미검증).
- **W4와 같은 시간 모델**: 원본 받기와 본문 읽기 전체를 타이머와 `Promise.race` + 받기 직후·본문 직후 단조 시계(기본 performance.now, 주입 `deps.now`)로 경과 재확인(경계 포함, 시작은 받기 전). 늦은 결과는 신호를 무시하고 와도 쓰지 않음 → 업로드 0, fallback_source(임시 주소). 받기 직후 늦었으면 본문도 안 읽음.
- 보존: 경로 계약, upsert:false 1번, 409 = 예외(덮어쓰기 금지), 50MB·확정 거절·원본 실패 처리, 로그 0.
- 시험 14→21: 성공 증거 없는 응답 7종, 정상/충돌/확정 거절 회귀, 정확 경계(받기 직후 1000=업로드 0·본문 0번 / 999=정상, 본문 직후 1000=업로드 0 / 999=정상), 늦은 결과 2경우(신호 무시, 늦게 와도 업로드 0), 동기 블로킹 반례 2 + 대조 1, 흐름 연결(업로드 {} → 행은 임시 주소). 가짜 저장소 성공 응답을 실제 모양으로 정정. 변형 7종(증거 확인·경로 일치·받기 직후·본문 직후·경계 제외·경주 없음·주입 시계 무시) 모두 잡음.
- 검사: music 380+18, tsc 0, eslint 0, 제어 문자 0. 네트워크·DB·저장소 운영·배포 0.

## W7 — 카드 표시 판정 (2026-11-20, Master `msg_a8955574456f`, 파일 저장 Mac 71/71+5건 수락) — 미연결
- 새 파일 `music/lib/remixDisplayState.ts` `remixDisplayState({status, error_message, extend_hop_count})` → kind·이름표·새로고침 버튼·문구·보관 배지·연장 중. 실제 카드(`RemixCard.tsx`)는 아직 쓰지 않음.
- 4종: 생성 중("생성 중...", 새로고침 버튼, 문구 없음) / **저장 결과 미확정**(status generating + 영속 표시 `__rins__:` → "저장 확인 필요", 새로고침 버튼 대신 U2 문구 `UNCERTAIN_SAVE_MESSAGE`, 연장 중 아님) / 실패("실패" + error_message, 내부 표시 `__…`가 섞이면 `FAILED_FALLBACK_MESSAGE`로 가림, 공백은 숨김) / 완료("완료", error_message 보지 않음).
- 영속 표시와 잠금 구분: `__rins__:`만 미확정. 잡기 잠금 `__rsync__:`·옛 공용 잠금 `__syncing__`·빈 값·그 밖 문구·모르는 status는 지금 카드와 같은 생성 중(기존 호환). 어떤 경우에도 화면 문구에 `__`·토큰 없음.
- 시험 `music/tests/remixDisplayState.test.mjs` 8개: 4종 표, 영속/잠금 구분(미확정 4·생성 중 9), 연장 중 구분, 내부 표시 비노출(상태 4 × 문구 7), 완료·모르는 status, 기존 호환(카드 원문의 이름표·새로고침·실패 문구·보관 배지·연장 조건 대조 + 옛 행 6경우), 문구 구분, 흐름이 남긴 행(완료·insert 불확실 → 미확정·제공자 실패·진행 중 해제). 변형 8종 모두 잡음.
- 검사: music 388+18, tsc 0, eslint 0, 제어 문자 0, 제품 코드에서 부르는 곳 0. 카드 연결·DB/Storage/API/운영/설치/빌드/배포 0.

## W7 내부 표시 공개 방지 (2026-11-20, Master `msg_b41bd236667e`, Mac `msg_458ce10a055d`) — 미연결
- `containsInternalMarker`: 실패 문구 어디에든(선행 공백·접두 문장 뒤 포함) 내부 표시가 있으면 문구 전체를 `FAILED_FALLBACK_MESSAGE`로(토큰도 함께 사라짐). 비교 전 NFKC(전각 밑줄 등) + 폭 없는 문자 제거. 기준: 밑줄 두 개 연속 · 밑줄 사이 공백 · 표시 이름(rins·rsync·syncing) 뒤 밑줄(대소문자 무시). 밑줄 하나만 쓰는 보통 사유(GENERATE_AUDIO_FAILED·file_name 등)는 그대로.
- 다른 상태 영향 없음: 생성 중·완료는 문구를 보이지 않고, 미확정은 정확한 영속 표시 접두로만(앞에 공백이 붙은 값은 코드가 쓴 표시가 아니라 승격하지 않음). 기존 카드 호환 시험 그대로.
- 시험 8→13: 반례 2(선행 공백 + 영속 표시, 접두 문장 + 잡기 잠금), 공백·혼합 13형태(탭·줄바꿈·NBSP·전각 공백·폭 없는 문자·BOM·전각 밑줄·대문자·밑줄 사이 공백·여러 줄 등), 정상 사유 7종 유지, 다른 상태 영향 없음, 규칙별 단독 반례 4. 변형 7종(맨 앞만·NFKC 없음·폭 없는 문자 제거 없음·밑줄 사이 공백 규칙 없음·표시 이름 규칙 없음·대소문자 구분·밑줄 하나도 내부로) 모두 잡음 — 처음엔 3종이 다른 규칙에 함께 걸려 안 잡혀 단독 반례를 더함.
- 작업 중 발견: 도구로 쓴 글의 유니코드 이스케이프(백슬래시 u + 4자리)가 실제 보이지 않는 문자로 바뀌어 소스·시험에 들어감 → 글자 코드로 만든 스크립트로 이스케이프 글자로 되돌리고, 작업한 20개 파일 전체를 글자 코드로 검사해 보이지 않는 문자 0 확인.
- 검사: music 393+18, tsc 0, eslint 0. 운영·API·DB·빌드·배포 0.

## W7 실패 문구 표식 경계 좁힘 (2026-11-20, Master `msg_cf0cdb769230`, Mac `msg_51bea5006f3e`) — 미연결
- 이름 부분 일치로 가리지 않음: `resyncing_status`·`rsync_daemon`·`syncing_rate` 같은 정상 문구, 알려지지 않은 `__foo`, 밑줄 사이 공백만, `RSYNC_ `처럼 이름 뒤 밑줄 하나는 원문 표시. 앞 버전의 넓은 규칙(밑줄 두 개면 무조건·이름 뒤 밑줄)은 제거.
- 알려진 표시의 구분자 모양만 가림: ① 밑줄 두 개로 둘러싸인 이름 `__rins__`·`__rsync__`·`__syncing__`(밑줄 사이 공백·대소문자 허용) ② 이름 바로 뒤 `__:`(`rins__:`·`rsync__:`), 이름 앞은 영숫자가 아님.
- 비교용 정규화만 넓힘: NFKC + 유니코드 기본 무시 문자 전체(`Default_Ignorable_Code_Point` — U+034F·U+200E 포함) 제거. 화면에는 원문 그대로(기본 무시 문자가 든 정상 문구도 원문 표시).
- 저장 미확정 판정은 정규화 확장 없음: 원문이 정확히 `__rins__:`로 시작할 때만. 앞에 U+200E·중간 U+034F·전각 밑줄·대문자 영속 표시는 미확정으로 승격하지 않음(생성 중).
- 시험 13→16: 세 반례 직접 회귀(이름 부분 일치 3종 원문 / U+034F·U+200E가 낀 알려진 표시 4종 가림), 원문 표시 유지, 미확정 정규화 확장 금지 4종, 경계(가림 5·원문 7). 「규칙별 단독 반례」는 없앤 규칙을 고정하던 시험이라 경계 시험으로 교체. 변형 9종(넓은 규칙·무시 문자 제거 없음·옛 좁은 목록·NFKC 없음·규칙 1/2 없음·왼쪽 경계 없음·대소문자 구분·미확정 판정에 정규화) 모두 잡음 — 대소문자는 규칙 2에 없는 `__SYNCING__` 단독 사례를 더해 구별.
- 보이지 않는 문자 재발 방지: 새 코드·시험·변형 스크립트는 백슬래시 u 이스케이프를 쓰지 않고(`p{...}`·글자 코드) 작성, 두 파일 글자 코드 검사 0.
- 검사: music 396+18, tsc 0, eslint 0. 운영/API/DB/배포 0.

## W7 남은 한계 — 실제 카드 연결 전 확인 (2026-11-20, Master `msg_f738278092fd`)
- 유니코드 인접 단어 한계: 규칙 2(`rins__:`·`rsync__:`)의 왼쪽 경계는 ASCII 영숫자만 본다(`[^a-z0-9]`, 대소문자 무시). 한글·다른 문자 바로 뒤에 붙은 `가rsync__:x`는 경계로 인정돼 가려지고, `é`·숫자 아닌 유니코드 문자 바로 뒤도 마찬가지. 반대로 ASCII 영숫자 뒤(`abcrsync__:`)는 원문. 실제 카드 연결 전에 실패 문구 원문 표본(운영 `music_track_remixes.error_message` 읽기, 승인 필요)으로 오탐·누락을 확인할 것.
- 그 밖: 기본 무시 문자는 비교에서만 지우므로 화면 원문에 남는다(보이지 않을 뿐 내용은 같음).

## W8 — 끝단 대역: 재알림·시간 경과 (2026-11-20, Master `msg_f738278092fd`, W7 Mac 16/16+67/67 수락) — 미연결
- 새 시험 `music/tests/remixW8EndToEnd.test.mjs`: 하나의 메모리 행·움직이는 시계로 W5 핵심 → 저장 흐름 → W6 매핑 → W7 표시를 묶어 조회·insert·연장·파일 복사 횟수와 화면을 끝단에서 확인(잠금 단위 시간 시험 `remixSaveLock.test.mjs`·모듈 단위 시험과 중복 없음).
- 불확실 2종(insert 503·insert 예외) 뒤 웹훅·수동 재알림 × 즉시·5분 1초 뒤·하루 뒤 = 6번 모두 잡기 0행 → 조회·insert·연장·복사 추가 0, 수동 화면 중립 재확인, 카드는 저장 확인 필요 유지, 행은 generating 그대로(자동 확정 없음). 연장 응답 불확실 뒤 하루가 지나도 연장 재요청 0·insert 추가 0.
- 정상 대조 4: 완료 뒤 재알림은 늦은 콜백 무시(조회 0) / 승격 전에 멈춘 잡기 잠금은 5분 안엔 그대로, 지나면 한 번만 저장 / 진행 중 응답은 재알림마다 조회하고 완료 때 한 번 저장 / 연장 넘긴 뒤 옛 작업 재알림 0, 새 작업 알림은 한 번 처리.
- 시험 7개, 여러 모듈에 넣은 변형 6종(영속 표시 5분 뒤 잡힘·불확실 insert에 완료 덮기·연장 불확실 재요청·콜백 번호 비교 없음·미확정 화면을 생성 중으로·잡기 0행을 저장 중으로) 모두 끝단에서 잡음. 작업 중 시험 대역이 「insert 예외」를 실제로 던지지 않던 실수를 고침.
- 검사: music 403+18, tsc 0, eslint 0, 보이지 않는 문자 0. 실제 API/DB/Storage·운영·배포 0.

## 최종 통합 체크리스트 — 선행조건과 재개 순서 (2026-11-20, Master `msg_a0ed65b9f64e`, W8 `937c7aaff` Mac 7/7+11/11 수락)
이 절이 재개 기준이다. 세부 근거는 괄호 안 절 이름을 본다(내용 반복 안 함). 지금까지 제품 연결·운영 읽기/쓰기·유료·빌드·배포 0.

### 0. 준비된 미연결 모듈(고정 SHA·증거 수준)
| 모듈 | 마지막 SHA | 증거 |
|---|---|---|
| `lib/remixLyrics.ts` 곡별 가사 판정·짝짓기 | `c0db0c035` | 모의 |
| `lib/remixRecordInfo.ts` record-info 조회(곡별 prompt) | `c2f407d4f` | 모의 + 공용 함수 대조 |
| `lib/remixVariantInsert.ts` 구형 호환 insert·응답 분류 | `a27b58c5f` | 모의 + 작성자 로컬 DB |
| `lib/remixSaveLock.ts` 토큰 잠금·W2(failFromLock·extendFromInserting) | `d0d8183fe` | 모의 + 작성자 로컬 DB |
| `lib/remixSaveLockDb.ts` CAS 어댑터(AND 시도·허용 목록) | `93faca8f0` | 모의 + 작성자 로컬 DB(v12.2.3) |
| `lib/remixSaveFlow.ts` W3 저장 흐름·연장 응답 정규화 | `defcc8de0` | 모의 |
| `lib/remixCallbackCore.ts` W5 핵심·곡 계약·URL | `7d6ad764d` | 모의 |
| `lib/remixCallbackView.ts` W6 화면·웹훅 매핑 | `e9b09e51e` | 모의 |
| `lib/remixExtendRequest.ts` W4 연장 요청 어댑터 | `90b81ae4a` | 모의 + 공용 요청 본문 대조 |
| `lib/remixPersist.ts` 파일 저장 어댑터 | `dc90866cb` | 모의 |
| `lib/remixDisplayState.ts` W7 카드 표시 | `a780a9b7a` | 모의 |
| W8 끝단 시험 `tests/remixW8EndToEnd.test.mjs` | `937c7aaff` | 모의 |
| 가사 영상 읽기 쪽(`lyric-video-studio`)·마이그레이션 후보 SQL | `18cf482cd` | 모의(미배포) |
| 로컬 재현 실행기 `scripts/remix-postgrest-local.mjs` | `8a1a674d5` | — |

### 1. 실측 선행(연결 전, 각각 승인) — 「통합 검증표 갱신」「W7 남은 한계」
- [x] B. Lab DB 임시 표로 로컬 실측 7개 재현 + 갱신+or 동작 + 운영과 같은 PostgREST 버전 확인(Lab 쓰기 승인, 무료) — (2026-11-29 정정) 11-21 Lab 14.5 실측 완료, 아래 「1단계 실측 결과」 표·증거 `docs/evidence/remix-lab-20261121.json`. 운영 PostgREST 버전 숫자만 미확인(연결 이름에 버전 없음, 운영 동작 기록으로 추정)
- [x] Lab 저장소에서 업로드 응답 실제 모양 확인: 성공 `data.path`, 같은 경로 409, 50MB 초과 413(Lab 쓰기 승인) — (2026-11-29 정정) 11-21 Lab 실측 완료(성공 {path,id,fullPath}·409·413), 같은 절·같은 증거
- [x] D. 시험 계정 record-info 1회로 곡별 `prompt` 칸 유무·뜻 확인(실호출 승인, 없으면 새 보컬 추가 1회 — 유료) — **✅ 관측(2026-11-29, 주인님 승인, 크레딧 0 차감)**: 11-28 새 작사 커버 `4aae9be1…` 조회 1회 → `sunoData[]` 곡 2개 모두 문자열 `prompt`(한 이름, 밑줄판 없음)가 있고, 길이 731·해시가 우리가 보낸 가사·변주 2개의 저장 가사와 완전히 같음. 뜻: **보낸 가사가 그대로 돌아오는 칸**(실제로 불렀다는 증거는 아님 — 11-23 지시문 사례와 같음). 증거 `docs/evidence/remix-recordinfo-probe-20261129.json`. 후속(별도 결정): `provided_unverified` → `provided`로 올릴지는 「보낸 가사 되돌림」 뜻이 확인됐으므로 Master 판정 대기, 코드 변경 없음. 이전 기록: **남음(2026-11-29 대조)**: 실측 4회(11-23 매시업 2회·11-28 커버·11-28 새 작사) 모두 `lyrics_status`가 `provided_unverified` 그대로이고, record-info 응답 원문의 `prompt` 칸을 관측한 기록 없음. 담당 CC-MUSIC-01 · 재개 조건: 주인님 Suno 실호출(상태 조회 1회) 승인 — 최근 리믹스(11-28 `9093f5bd…`)가 14일 보관 안이면 조회만으로 가능할 것으로 추정(Suno 14일 보관 가정, 12-12 전)
- [x] 실제 Suno 결과 파일 호스트 확인(`isHttpsUrl`은 형식만) — D와 같은 응답으로 — **✅ 관측(2026-11-29, 같은 조회)**: 음원 `tempfile.aiquickdraw.com` · 스트림 `audiostream.api.box` · 커버 `musicfile.sunoapi.org` · 원본 커버 `cdn2.suno.ai`(원본 음원 칸은 주소 형식 아님). 4개 모두 도메인 이름이라 지금 `isHttpsUrl`을 통과하는 모양. 허용 목록은 추가하지 않음(별도 승인). 이전 기록: **남음(2026-11-29 대조)**: 11-23 운영 읽기에서 저장 주소 48개가 모두 우리 저장소라 확인 불가, 응답 원문은 남기지 않음. 담당 CC-MUSIC-01 · 재개 조건: D와 같은 조회 1회에서 호스트만 기록(허용 목록 추가는 별도 승인)
- [x] (2026-11-23, 표본 한계 있음) 운영 `music_track_remixes.error_message` 실패 문구 표본으로 W7 가림 규칙 오탐·누락 확인(운영 읽기 승인)

### 2. 결정 대기(Master·주인님)
- [x] 리믹스 자동 연장 지시문이 V6에서 가사 칸으로 가는 문제 — 그대로/가사로 교체(「W4 — 연장 요청 어댑터」 관찰) — (2026-11-29 정정) 결정·구현 끝: v1.63 `a77b9f73b`(`music-9xr1fx4nf`)에서 연장은 `generateExtendLyrics` 새 구간 가사, 못 만들면 연장 요청 0. 연장 실호출은 아래 8단계에 남음
- [x] 기존 결함: 자동 연장 잠금 경합(중복 저장·연장 이중 호출) 수정 순서 — 본 연결로 함께 해소되는지 판정(설계 0-3·0-7) — (2026-11-29 정정) 판정 끝: 본 연결(잡기 잠금+CAS)로 해소(이 문서 「2번 결정」), 구현 `12167a302`(호환·멱등 갱신)·`6d520791a`(토큰·작업 번호 불일치 차단)·`047aad92b`(본 연결), v1.61부터 운영
- 보류 유지: 삭제 권한 변경, 불확실 → 완료 전환(U3), 보충(3차), 0-7 연장 예약 세대(2차)

### 3. 호환 릴리스(본 연결 전, 빌드 1회 승인) — 「출시 순서 제안」「혼재 위험 근거」
- [x] 공용 `lib/syncLock.ts` `claimSyncLock`이 `__rsync__:`·`__rins__:`로 시작하는 값을 잡지 않게(4표 공용 — 다른 3표 회귀 시험 T14)
- [x] `remixSync.ts` 자동 연장 갱신에 `task_id`·`extend_hop_count` 조건 추가(멱등)
- [x] (Lab 14.5 실측 + 운영 v1.60 배포 뒤 웹훅 정상) 1번 B 결과로 운영 PostgREST에서 갱신+or가 되는지 확인한 뒤 변경 방식 확정
- [x] 배포 뒤 진행 중 요청 소진까지 대기(4단계 직전 generating 0건)

### 4. DB 스키마(승인)
- [x] (2026-11-21 운영 적용, Lab은 삭제돼 생략) `music_track_remix_variants`에 칸 3개(`suno_task_id`·`lyrics`·`lyrics_status`, 후보 SQL `docs/migration-candidates/20261120_remix_variant_lyrics.sql`) — 마이그레이션 번호 확정 → Lab 먼저 → 운영. 칸 추가 전 배포돼도 구형 호환 insert가 3칸 빼고 저장

### 5. 30일 정리(본 연결과 같은 릴리스 또는 먼저)
- [x] `app/api/cron/cleanup/route.ts` 리믹스 단계에 `{user}/remix/{remix}/` 폴더 지우기 추가(2026-11-22 구현, 미배포 — 6단계와 함께) — 토큰 경로 도입 뒤 늦은 처리·미확정 업로드가 남긴 파일 정리(「W4~W8 연결 없이 할 단위」 확인 결과)

### 6. 본 연결(music 빌드 1회 승인) — 「호출부 연결 범위 제출」 W3~W7
- [x] 웹훅 `app/api/webhooks/suno/route.ts` 리믹스 부분 → `handleRemixCallback`(콜백 작업 번호) + `mapCallbackResult().webhook`(항상 200)
- [x] 수동 `lib/actions/remix.ts` `syncRemixStatusAction` → 같은 핵심(null) + `mapCallbackResult().manual.state`(지금 카드 형식)
- [x] 주입 연결: `cas` = `makeRemixCas`(관리자/회원 클라이언트) · `poll` = `requestRemixRecordInfo`(회원 본인 Suno 키) · `persist` = `makeRemixPersist`(저장소·fetch) · `insert` = 변주 표 insert(응답 `{error,status}` 그대로) · `requestExtend` = `requestRemixExtend(buildExtendBody(buildRemixExtendInput(...)))` · `failMessage` = `translateSunoErrorMessage` · `newToken` = `crypto.randomUUID()`(TOKEN_PATTERN 충족) · `now`
- [x] 카드 `components/remix/RemixCard.tsx` → `remixDisplayState`(저장 확인 필요 표시, 실패 문구 가림)
- [x] 옛 `saveSunoRemixResult`·`maybeAutoExtendRemix` 대체, 곡 생성 경로(`music_tracks`)·공용 `suno.ts`·다른 표는 그대로
- [x] 연결 뒤 기존 시험 + W8 끝단 시험을 실제 주입 모양으로 한 번 더(모의)
- [x] 웹훅 실제 HTTP 조기 응답과 백그라운드 완료를 따로 검증(2026-11-20 Master `msg_05ba454c7ae9`, Mac `msg_b702cf9e8842`): 라우트가 저장 완료를 기다리지 않고 15초 안에 200 `{ok:true,…}`를 돌려주는지(응답 시점) / `waitUntil` 뒤의 저장·완료·불확실 표시가 끝까지 끝나는지(완료 시점)를 각각 단언 — W6 매핑의 웹훅 결과는 백그라운드 결과이므로 조기 응답 본문과 섞지 않음
- [x] 미확정 재알림은 실제 진입점(웹훅 라우트 함수·`syncRemixStatusAction`) 대역에서 조회·insert·연장·파일 복사 추가 호출 0을 다시 확인 — W8 끝단 시험은 핵심 함수 수준이라 진입점(요청 파싱·행 조회·권한·응답 변환)을 거친 결과로 한 번 더

### 7. 가사 영상 릴리스(6 뒤, 빌드 1회 승인)
- [x] (2026-11-23 v1.18) `lyric-video-studio` `18cf482cd`(+ 미배포 L5·U3 `8f1eae339`) — 리믹스 가사 원문 우선·미검증 안내

### 8. 배포 후 실측(유료 승인)
- [x] 시험 계정 리믹스 1회(보컬 추가): 웹훅 저장·가사 3칸·카드 표시·수동 새로고침·불확실 표시 없음 확인, 가사 영상 시간 가사 확인 — **✅ 보컬 추가 실측 PASS(2026-11-29, 주인님 승인 1회, 재시도 0)**: 반주 원곡 `d274e6a4…`에 보컬 추가 → 리믹스 `d0fe2782…` 웹훅만으로 74초 완료, 변주 2개 각 176초·작업 번호 일치·우리 저장소·연장 0·오류 문구 없음, 보낸 가사 = 원곡 가사 357자(한국어, 지시문 0, 새 작사 호출 0), 변주 가사 같은 값·`provided_unverified`(Master 판정 기대값과 일치), 카드 「저장 확인 필요」·내부 표시 없음. Suno 12크레딧(4828.8→4816.8) + 스타일 OpenAI 1회. 증거 `docs/evidence/remix-addvocals-live-20261129.json`. **실행 안 한 부분**: 수동 새로고침(버튼은 생성 중에만 보이는데 웹훅이 먼저 끝냄 — 다른 실측에서도 같음), 가사 영상 시간 가사(11-23 PASS, 추가 조회 만들지 않음), 귀로 듣기. 이전 기록: **일부 확인(2026-11-29 대조)**: 다른 방식 실측으로 웹훅만의 저장·작업 번호 일치·잠금 해제(11-23 매시업, `remix-step8-live-20261123.json`), 가사 영상 시간 가사 45줄 한국어(11-23 재실측, `remix-v163-retest-20261123.json`), 커버·새 작사 가사 저장(11-28 두 증거) PASS. **남음**: 「보컬 추가」 방식 자체·수동 새로고침 경로. 가사 상태는 11-29 D 조회 근거(`remix-recordinfo-probe-20261129.json`, prompt = 보낸 가사 되돌림)로도 `provided` 확정 대상이 아님(Master `msg_dc3c83cbadad`) — 이 시험의 기대값은 `provided_unverified`. 담당 CC-MUSIC-01 · 재개 조건: 주인님 Suno 유료 1회 승인(약 12크레딧, 시험 계정 본인 키)
- [ ] 자동 연장 경로 1회(대상 길이 설정): 연장 넘기기·새 작업 저장 1번 — **남음(2026-11-29 대조)**: v1.62~v1.66 실측 모두 목표 길이를 채워 연장이 일어나지 않음(NOT_TRIGGERED), 연장 실호출 0회. 담당 CC-MUSIC-01 · 재개 조건: 주인님 Suno 유료 승인(리믹스 1회 + 연장 최대 3회 + 새 구간 가사 OpenAI 1회씩) — 목표 길이를 결과보다 길게 잡을 수 있는 짧은 원곡으로. **보류 사유(2026-11-29 코드·운영 대조)**: 커버 요청(`lib/ai/suno.ts` `requestSunoRemix`)이 목표 길이를 `duration`으로 Suno에 함께 보내고, 운영 커버 3건 결과가 모두 목표를 채움(목표/결과 180/180·175/175·175/183~184초) → 지금 구조로는 연장이 자연 발생하기 어려워 유료 1회가 NOT_TRIGGERED로 끝날 가능성이 큼. 주인님 11-29 승인 받았으나 실행 보류·보고. 재개 조건: 연장을 일으킬 방법(예: 결과 길이 짧게 나오는 원곡 근거, 또는 시험 전용 방식)을 Master·주인님이 정한 뒤. D 조회의 연장 관련 근거 없음(연장 0회). **연장 조건·최대 비용 정리(2026-11-29 Master `msg_8520d9b16093`, 코드 읽기 근거)**: 일어나는 조건은 모두 만족해야 함 — 1. 방식이 스타일 커버(`target_duration_seconds`는 커버만 채움, `lib/actions/remix.ts` 374줄) 2. 저장된 변주 중 가장 긴 곡 길이 < 목표 × 0.9(`lib/remixSaveFlow.ts` `autoExtendPlan`) 3. 연장 횟수 < 3(`MAX_AUTO_EXTEND_HOPS`) 4. 그 곡의 Suno 오디오 번호·길이가 있음 5. 보컬판이면 새 구간 가사를 만들 수 있음(회원 OpenAI 키, `prepareExtendLyrics` — 못 만들면 연장 요청 0으로 완료). 목표는 원곡 길이(10~360초로 자름), 원곡 길이를 모르면 180초. 커버 요청이 같은 목표를 `duration`으로 보내므로 Suno가 목표를 채우면 2번이 거짓 → 실제로는 Suno가 목표보다 짧게 낼 때만 발생(운영 근거 0건). **리믹스 1건 최대 비용**: Suno 생성 1회 + 연장 최대 3회(연장 1회 크레딧은 실측 0회라 미확인 — 생성과 같다고 보면 약 12 × 4 = 약 48크레딧) + OpenAI 스타일 1회 + 새 작사 0~1회 + 새 구간 가사 최대 3회(gpt-6-luna, 회당 1센트 미만). 개수(count, 최대 10)만큼 곱해짐. 연장 실패는 저장된 곡으로 완료(v1.62)라 추가 재호출 없음

- 비용 요약: 빌드 3회(호환·본 연결·가사 영상), Suno 실호출 1~3회(record-info 조회·리믹스·연장), Lab 쓰기·운영 읽기 각 1회 — 모두 실행 전 다시 보고·승인.

## 1단계 실측 결과 — Lab(AIMaster_dev) (2026-11-21, 주인님 승인 「진행해」)
- 환경: Lab `rjjtjakljjxsgjelqgek`, PostgreSQL 17.6, **PostgREST 14.5**(DB 연결 이름으로 확인). Lab 규칙상 표는 등록 이름표로 시작해야 해서 `lab_admin.register_program('ccmusic-remix-lab')` 뒤 `ccmusic_remix_lab_remixes`·`_variants`·`_readonly`로 만들고, 시험은 모듈의 고정 표 이름을 연결할 때만 바꾸고 오류 문구 속 표 이름은 실제 이름으로 되돌려 판정. 서버 키 없이 공개 키(anon) + 임시 표 권한만. 시험 `music/tests/integration/remixLab.integration.mjs`·`remixLabStorage.integration.mjs`(기본 npm test 제외), 증거 `music/docs/evidence/remix-lab-20261121.json`(키·원문 데이터 없음).

| 항목 | 로컬 12.2.3 | Lab 14.5 | 판정 |
|---|---|---|---|
| 구형 표 새 칸 insert | 400/PGRST204 → 3칸 뺀 재시도 201 | 같음 | 일치 |
| 구형 표 새 칸 select | 400/42703 「column 표.칸 does not exist」 | 같음 | 일치 |
| 잡기 AND 시도 해석(12×2) | 메모리 판정과 24/24 | 24/24 | 일치 |
| CAS 1행·0행 | 200+[1]·200+[] | 같음 | 일치 |
| 권한 없음 | 익명 401/42501 | 익명 401/42501 | 일치(403/42501은 인증 토큰이 없어 Lab 미측정) |
| 없는 칸 거르기·쓰기 | 400/42703·400/PGRST204 | 같음 | 일치 |
| 중복 insert | 409/23505 | 같음 | 일치 |
| **갱신 + or 필터** | **400/42703 거절** | **200·1행 받아들임** | **버전 차이 확인** — 운영 공용 `claimSyncLock`이 갱신+or로 정상 동작해 온 기록과 맞음. AND 방식은 두 버전 모두 정상 |
| 동시 잡기 5·동시 저장 5 | 1개만·insert 1 | 같음 | 일치 |
| 옛/새 소유자 | A 승격·해제 0행 | 같음 | 일치 |
| 새 칸 표 insert | 201 | 201 | 일치 |

- 저장소 업로드 실제 응답(Lab 이름표 버킷, 크기 한도 1KB): 성공 `data` = {path, id, fullPath}이고 `path` = 올린 경로 / 같은 경로 `statusCode "409"`·status 400·「The resource already exists」 / 한도 초과 `statusCode "413"`·「The object exceeded the maximum allowed size」. 같은 응답을 `persistRemixAsset`에 넣으면 stored / exists 예외 / upload_rejected — 어댑터 가정과 일치.
- 운영 PostgREST 버전: 운영 DB 읽기가 권한 확인에서 막혀 미확인(우회 안 함). Lab 14.5가 갱신+or를 받아들이고 운영 기록도 그렇다는 점에서 운영도 12.2.3보다 새 버전으로 추정.
- 정리: 업로드 파일 2개는 삭제. 임시 표 3개·저장소 정책 3개·빈 버킷 1개는 남음 — 삭제 SQL이 실행 전 확인 창 대기 시간(10분)을 두 번 넘겨 실행되지 않았고, 버킷은 SQL로 못 지우며(저장소 API 전용) Lab 서버 키가 이 PC에 없음. 주인님 확인 뒤 `drop_program`·정책 삭제 SQL 재실행, 버킷은 Lab 대시보드 Storage에서 삭제 요청.
- 체크리스트 1단계 진행: [x] Lab 실측 7+갱신+or+버전 / [x] Lab 업로드 응답 모양 / [ ] record-info 곡별 prompt / [ ] 실제 Suno 파일 호스트 / [ ] 운영 실패 문구 표본(운영 읽기 권한 필요).

## 3단계 호환 릴리스 — 구현·실측(배포 전) (2026-11-21, 주인님 「진행해」)
- 공용 `music/lib/syncLock.ts`: 잡기 조건을 `syncLockClaimFilter`로 꺼내 `error_message.is.null,and(not like __rsync__:*, not like __rins__:*, or(neq __syncing__, updated_at.lt.만료))` — 옛 조건 「비었거나·__syncing__ 아님·만료」에서 새 표시만 빼고(만료돼도) 나머지는 같음. 다른 3개 표(곡·MR·미디어)에는 새 표시가 생기지 않으므로 결과 동일.
- `music/lib/remixSync.ts` 자동 연장 갱신: `id` + `extend_hop_count`(조회값) + `status=generating` + (알면) `task_id` 조건 — 같은 갱신이 두 번 돌아도 한 번만 적용(멱등). `RemixForSync.task_id` 선택 칸, 웹훅 리믹스 조회에 `task_id` 추가.
- 실측: Lab 주소 접근이 이 환경에서 막혀(DNS 실패, 우회 안 함) 로컬 Docker에 Lab과 같은 **공식 PostgREST v14.5**(digest `sha256:b574528f…`)를 띄워 실제 `claimSyncLock`을 옛 조건과 나란히 실행 — 11경우 중 다른 것은 `__rsync__:`·`__rins__:` 4경우(옛 잡음 → 새 안 잡음, 신규·만료 모두)뿐, 빈 값·다른 문구·`__foo`·밑줄 하나·`x__rins__` 접두 아님·`__syncing__` 신규/만료·완료/실패 행은 옛과 같음. 시험 `music/tests/integration/syncLockClaim.integration.mjs` 14/14, 증거 `music/docs/evidence/synclock-claim-v14.5-20261121.json`. 실행기에 `--postgrest v14.5`·`--tests` 선택 추가(기본은 12.2.3 그대로).
- 자동 연장 조건: 서버 시험 `music/tests/server/remixSyncExtendIdempotent.test.mjs` 2개(조건 체인 확인).
- 검사: music 403+20 종료 0, tsc 0, eslint 0, `npm run build` 통과. **배포 전** — 빌드 1회는 직전 재확인 뒤.
- Lab 상태: Lab DB 도구 권한이 이후 거부되고 Lab 주소도 막혀, 1단계 임시 자원(표 3·정책 3·빈 버킷 1) 정리를 이 세션에서 못 함 — 주인님 SQL 실행·버킷 삭제 요청 유지.

## 3단계 배포·4단계 DB 칸 — 완료 (2026-11-21, 주인님 「진행해」 두 번)
- 3단계: music v1.60 배포 `music-qo2c0b78r` Ready, DB `programs.version` v1.60, 운영 웹훅 무해 시험 요청 200(unknown task_id 무시). 커밋 `12167a302`·`86dcf1fd9`.
- 4단계: 운영 ref `esgxyikcnnvmlhygjkth`에 `music/supabase/migrations/20261120_remix_variant_lyrics.sql` 적용(MCP apply_migration 성공). 적용 전 칸 8개 확인 → 적용 뒤 `suno_task_id` text·`lyrics` text·`lyrics_status` text not null default 'unknown' 확인, 기존 행 6개 모두 unknown, 체크 제약 5값, 정책 3개 그대로, 생성 중 리믹스 0건, 적용 뒤 운영 웹훅 200.
- 다음: 5단계(30일 정리에 리믹스 폴더) → 6단계 본 연결(인수 항목 2개 포함). 2번 결정(연장 지시문·경합 순서)은 Master 판정 대기.

## 5단계 30일 정리 — 구현(미배포) (2026-11-22, Master 지시 없어 주인님 지침대로 자체 착수, msg_54d4ada9b945)
- 새 `music/lib/remixCleanup.ts` `remixCleanupTargets`: 결과 행 파일 주소 + 리믹스 폴더 `{user}/remix/{remix}` (경로 조각 `^[A-Za-z0-9-]{1,64}$`일 때만, 중복 제거). 결과 행이 없는 멈춘 리믹스도 폴더는 지움.
- `music/app/api/cron/cleanup/route.ts` 리믹스 단계: `user_id` 함께 조회 → 파일 지우기 + 기존 `removeFolders`로 폴더 지우기 → 행 삭제. 보관 열외(`retention_exempt`) 회원 제외는 그대로.
- 시험 `music/tests/remixCleanup.test.mjs` 6개(새 저장 경로 `remixAssetPath`·기존 `remixSync` 경로가 모두 폴더 안인지 포함). music 409+20, tsc 0, eslint 0.
- 배포: 미배포 대기 — 6단계 본 연결과 같은 배포로(빌드 승인은 그때).

## 6단계 본 연결 — 구현(미배포) (2026-11-22, 자체 착수 Master msg_0a1a0a69fd77)
- 새 `music/lib/remixEntry.ts`: `remixWebhookEntry`(행 찾기 → 상태·회원 키 확인 → 바로 `{ok:true}` 응답, 핵심은 `schedule`(운영 `waitUntil`) 뒤에서) · `remixManualEntry`(본인 행·키 → 핵심(콜백 번호 null) → `mapCallbackResult().manual.state` 지금 카드 형식) · `REMIX_CALLBACK_SELECT`·`toCallbackRemix`.
- 새 `music/lib/remixCallbackWiring.ts`(server-only): `buildRemixCallbackDeps` — cas=`makeRemixCas`, poll=`requestRemixRecordInfo`(회원 키), persist=`makeRemixPersist`(upsert 끔), insert=변주 표 `{error,status}`, requestExtend=`requestRemixExtend(buildExtendBody(buildRemixExtendInput))`, failMessage=`translateSunoErrorMessage`, newToken=`crypto.randomUUID()`, now.
- 웹훅 라우트·`syncRemixStatusAction`은 위 진입점을 부르는 얇은 껍데기로. 리믹스에는 옛 공용 잠금(`claimSyncLock`)·`saveSunoRemixResult`를 더 쓰지 않음(곡 경로·공용 `suno.ts`·다른 표는 그대로). `remixSync.ts`의 옛 함수는 요청 실패 처리(`markRemixFailed`)만 계속 쓰고 나머지는 남겨 둠(정리는 별도).
- 카드 `RemixCard.tsx`: `remixDisplayState`로 이름표(「저장 확인 필요」)·안내 문구·실패 문구 가림·새로고침·보관 배지·연장 표시. 삭제 버튼은 보류대로 그대로.
- 2번 결정: 연장 지시문은 지금 동작 그대로(`buildRemixExtendInput` 한 곳), 잠금 경합은 본 연결(잡기 잠금+CAS)로 해소.
- 시험: `tests/remixEntry.test.mjs` 15(조기 응답 vs 백그라운드 완료 분리, 무시 경우 핵심 0, 실제 핵심+메모리 행으로 정상·미확정 재알림 즉시/5분/하루 추가 호출 0), `tests/server/remixCallbackWiring.test.mjs` 3(변주 표·회원 키·연장 본문 동일), `remixDisplayState` 카드 원문 대조를 연결 모양으로 갱신. music 424+23, tsc 0, eslint 0, 로컬 빌드 통과.
- 배포: 5단계와 함께 music v1.61 — 빌드 1회 주인님 승인 대기. 배포 뒤 8단계 실측(유료, 별도 승인).

## 7단계 가사 영상 — 배포 완료 / 8단계 실측 — 실행 전 (2026-11-23)
- 7단계: `lyric-video-studio-fz6mmfpdp` Ready·DB v1.18, 운영 화면 1594px·390px 확인. 순수 부분 분리 `73e856a39`(music 동작 변화 없음 — 다음 music 배포 때 함께).
- 8단계: 주인님 「둘다 진행해」(Suno 생성 1회). 실행 전 점검에서 표에 없던 비용 2개 발견 — 스타일 생성 OpenAI `gpt-4o-mini` 1회(`createRemixAction`이 Suno 전에 항상 호출), 가사 영상 `?remix=` 자동 시간 가사 조회 1회 → 실행 직전 재확인. 아직 유료 호출 0.
- 방식: 스타일 커버는 가사를 비우면 우리 지시문이 가사 칸으로 가고(2번 결정) 목표 길이 때문에 연장이 붙을 수 있음. 매시업은 목표 길이가 없어 연장 0이고 지시문이 prompt로 감. 관리자 원곡 4개(138·148·164·177초) 파일 존재 확인.

## 1단계 무료 잔여 확인 — 운영 읽기 (2026-11-23, Master 착수 보고 `msg_89020226ffaf`)
- 실패 문구: 리믹스 0건, 일반 곡 1종 4건(2026-10-21 V6 연장 실패) — 가림 규칙 오탐 0·내부 표시 0. 리믹스 표본이 없어 누락 여부는 이 범위까지만.
- 파일 호스트: 저장된 리믹스 12·일반 곡 36 주소가 모두 우리 저장소라 실제 Suno 호스트는 알 수 없음 → 8단계 실측에서.
- PostgREST 버전: 연결 이름에 버전이 없어 미확인(`postgrest`만).
- 새 가사 상태가 든 변주 0건(본 연결 뒤 실제 생성 없음).

### 발견: 리믹스 자동 연장 지점 — 수정 플랜(미구현, 주인님 확인 대기)
- 문제: `lib/remixSaveFlow.ts` `EXTEND_TAIL_MARGIN_SECONDS = 3`. 일반 곡 연장은 2026-10-21 실제 V6 호출에서 끝 3초 전 4회 실패 → 30초 전 성공으로 고쳤으나(`docs/ERROR_LESSONS.md` 2026-10-21) 리믹스에는 반영되지 않음.
- 영향(코드 확인, 리믹스 실호출 재현은 안 함): 스타일 커버 결과가 목표의 90% 미만이면 연장 → 연장 실패 시 `failFromLock`으로 리믹스 전체 failed. 앞 단계 곡은 카드에 남지만 「실패」로 보이고 플레이리스트 버튼이 사라짐. v1.61 이전 코드도 같은 3초.
- 순서: (1) 실패 재현 시험 — 지점 30초 전·60초 이하 곡은 절반 / 연장(hop 1 이상) 실패인데 저장 곡 있음 → 완료 (2) 일반 곡과 같은 지점 규칙 적용 (3) 연장 실패 시 앞 단계 곡으로 완료 + 안내 (4) 전체 시험·빌드 (5) music v1.62 배포(`73e856a39` 함께).
- 비용: 코드·시험 없음 / Vercel 빌드 1회 / 실제 연장 확인은 별도 유료 승인.
- 「연장 지시문을 가사 칸에」 결정과 별개: 지점을 고쳐도 그 결정은 남음.

## v1.62 배포 + 8단계 실측 결과 (2026-11-23, 주인님 「둘다 진행해」) — 증거 `docs/evidence/remix-step8-live-20261123.json`
- v1.62 `94f40bd11`·`music-c7gm1wkql`·DB v1.62: 연장 지점 30초 전(60초 이하 절반), 연장(hop 1 이상)만 실패하면 저장된 곡으로 완료+안내. 시험 430+23. 연장 실호출은 NOT_RUN.
- 실측(매시업 1회, 시험 계정 — 브라우저 로그인이 시험 계정이었고 두 계정 키 공유 규칙): 웹훅만으로 77초에 완료, 파일 4개·작업 번호 일치·잠금 해제·연장 0 → **저장 본 연결 PASS**. 가사 영상 v1.18로 음악·커버·제목·시간 가사 받기 → **연결 PASS**.
- **가사 내용 FAIL**: 변주 2개 모두 `empty`(지시문 되돌림 판정이 의도대로 걸러냄). 시간 가사 4줄은 전부 우리 지시문 「Sing this song in 한국어, in the new style described above, keeping the same emotional theme and story as the original.」 — 곡의 가사로 쓰였다는 뜻(귀로 듣기는 미확인).
- 원인(2026-11-23 공식 문서 확인: generate-mashup·upload-and-cover-audio·add-vocals): `lyrics`가 없으면 `prompt`가 가사. 우리는 회원 가사가 없으면 `buildDefaultRemixPrompt` 영어 지시문을, 자동 연장에는 `buildExtendContinuationPrompt`를 보낸다.
- **v1.62의 부작용 위험**: 전에는 3초 지점 때문에 실패(환불)했을 자동 연장이 이제 성공할 수 있어, 커버가 짧으면 연장 구간(최대 3회, 유료)에 영어 지시문이 가사로 들어갈 수 있다. 다른 회원 리믹스 사용 기록 0건.

### 수정 플랜 v1.63(✅ 2026-11-23 구현·배포·재실측 — 아래 절)
1. 실패 시험: 어떤 방식이든 Suno에 지시문을 가사로 보내지 않는다.
2. 가사 우선순위: 회원 입력 → 내 곡·MR 원곡의 저장 가사(언어가 같을 때, 매시업은 첫 곡) → 직접 올린 파일·언어가 다를 때는 회원 OpenAI 키로 새 가사(기존 `generateLyrics`). 쓴 가사는 리믹스 행에 저장.
3. 자동 연장: 일반 곡과 같은 `generateExtendLyrics`로 새 구간 가사. 만들 수 없으면 연장하지 않고 완료.
4. 가사 영상: 시간 가사가 우리 지시문뿐이면 가사로 넣지 않고 안내(이미 만든 곡 대비).
5. 시험·빌드 → music v1.63, lyric-video-studio v1.19 → 매시업 1회 재실측.
- 비용: Vercel 빌드 2회 / 재실측 Suno 약 12.5크레딧(시간 가사 포함)+OpenAI 1회 / 회원 부담: 새 가사가 필요할 때 OpenAI gpt-4o-mini 1회, 연장마다 1회.

## v1.63 · 가사 영상 v1.19 — 배포·재실측 통과 (2026-11-23) — 증거 `docs/evidence/remix-v163-retest-20261123.json`
- 구현: `music/lib/remixLyricsSource.ts`(회원 입력 → 같은 언어 원곡 가사 → 새 작사 / 연장은 새 구간 가사, 못 만들면 요청 0), 듀엣 지시는 스타일로, 보낸 가사를 `music_track_remixes.lyrics`에 저장. 커밋 `a77b9f73b`·`music-9xr1fx4nf`. 가사 영상은 옛 곡의 지시문 줄을 뺌 `3245c7e25`·`lyric-video-studio-nlbkbq4t7`.
- 재실측(같은 입력 매시업 1회): 78초 완료, 2곡 모두 원곡 가사 709자 그대로·지시문 0, 시간 가사 45줄 전부 한국어(00:03~02:44) → **가사 내용 PASS**. 12.5크레딧.
- NOT_RUN: 귀로 듣기, 커버·보컬 추가, 새 작사, 자동 연장, 옛 곡 거르기 실호출(단위 시험만).
