# MUSIC-V168-RUN-LIVE-QA-FOLLOWUP — 메뉴 이동 뒤 다음 곡 회귀 (CC-MUSIC-01)

- 지시: Master `msg_7c7e2e6c4b52` · 근거 QA `msg_4a64b7633820`, `.ai/results/QA-20261130-ORDERED-RECHECK-CX-QA-01.md` 음악 절
- 고정 출시 입력: 운영 v1.69 버전 커밋 `8a53ec0ce`, `music` 트리 `0a8bbc6b8cb306ea9c6bb420905abd6a172bbe28` (그 뒤 master의 `music/` 변경 0건)
- 격리 위치: `D:/PDS/_tmp/music-v169-nextqa/music` (node_modules는 정션). 공유 제품·공용 스테이징 변경 0, 유료 API·새 음원·운영 변경·배포 0. 02fa56c47(연장 가사)과 무관.

## 원인 (확정)

1. `components/WaveformAudio.tsx` 136~139행: 카드가 화면에 있을 때 `register()`로 곡을 올리고, 카드가 빠질 때(언마운트) 효과 정리로 그 해제 함수가 돌아 `tracks.current`에서 곡을 지운다.
2. `components/player/PlayerProvider.tsx` `step()`(수정 전 91~104행)은 다음·이전 곡을 **지금 화면에 등록된 목록 `tracks.current`만** 보고 고른다.
3. 리믹스 상세 → `/guide` 이동: 카드가 모두 해제돼 목록이 비고 → `pickNext([], "c1")`가 `null` → `step`이 `pause()`. 자연 종료(`ended` → `step(1,true)`)와 수동 다음(`next` → `step(1)`)이 같은 길이라 둘 다 실패. 현재 곡은 문서에 붙지 않은 공용 `Audio`라 계속 재생됨 — QA 관찰(63.5→68초 유지, 174.5초 정지, 수동 다음 무반응)과 일치.
4. 추가로 발견: 다른 곡 목록 화면으로 옮기면 그 화면 카드가 등록돼 목록이 `[t1,t2,t3]`가 되고, 현재 곡이 없으니 `indexOf = -1` → **새 화면의 첫 곡 t1이 엉뚱하게 재생**된다(수정 전 시험에서 실제 확인).

## 최소 수정 후보 (제품 파일 1개, +7/-2)

`PlayerProvider.tsx`에 `queue` 하나를 둔다.
- `start()`: 시작하는 곡이 지금 화면 목록에 있으면 그 목록을 `queue`로 기억(곡을 고른 화면의 목록).
- `step()`: 지금 곡이 화면 목록에 있으면(또는 곡 없음) 지금처럼 화면 목록, 없으면(다른 메뉴로 옮김) `queue`로 다음·이전을 고른다.
- 동작 규칙: 다른 메뉴로 옮겨도 지금 곡의 목록을 이어 가고, 새 화면에서 곡을 직접 고르면 그 화면 목록으로 바뀌며, 원래 화면으로 돌아오면 최신 화면 순서를 따른다. `WaveformAudio`·`playerOrder`·화면은 그대로.

## 제출물과 지문

| 파일 | 내용 | 지문 |
|---|---|---|
| `nav-next-queue.patch` | `music/components/player/PlayerProvider.tsx` + 새 시험 `music/tests/playerQueueAfterNav.test.mjs` | sha256 `a1391486a08bc3befa6113e1ede5fb262df630c956154bb1d3fd1e4d2be29757` |
| PlayerProvider 기준 | v1.69 `8a53ec0ce` | blob `41b098bcc881b6ecc098c5528b30cb36ba533af4` · sha256 `7ddba822…9c75cf` |
| PlayerProvider 수정 뒤 | 패치 적용 결과 | blob `df079ba2ff34791d806eaa85763b754c31fac99c` · sha256 `d234efe7310c81ecca4144bdef1a57dd6ec0ea9214ab2c483fa20fd6129f73b7` |
| 새 시험 | 6건 | blob `1d426268f19a563af4ed5bcd3bd03984fee47143` (sha256은 줄바꿈 변환에 따라 다름: LF `d327728a…`) |
| `before.tap` / `after.tap` | 수정 전·뒤 시험 출력 원문 | — |

적용 확인: `8a53ec0ce`의 `music`를 새 빈 폴더에 꺼내 `git apply --check` 통과 → 적용 뒤 PlayerProvider sha256 `d234efe7…` 일치.

## 검증 (격리, 합성 입력만)

새 시험은 실제 `PlayerProvider`를 react-dom으로 돌리고 가짜 Audio(기존 `tests/playerProvider.test.mjs`와 같은 틀)로 `ended`를 일으키며, 메뉴 이동은 `WaveformAudio` 정리와 같은 해제 함수 호출로 흉내 낸다.

| 시험 | 수정 전 | 수정 뒤 |
|---|---|---|
| 이동 없음: #1 종료 → #2 자동 재생 | 통과 | 통과 |
| 이동 뒤 현재 곡 유지(멈춤·주소 교체·재요청 없음) | 통과 | 통과 |
| 이동 뒤 #1 자연 종료 → #2 자동, 목록 끝은 멈춤 | **실패**(c1 그대로) | 통과 |
| 이동 뒤 수동 다음·이전 | **실패**(c1 그대로) | 통과 |
| 목록 교체: 새 화면 등록돼도 원래 다음 곡, 새 화면에서 고르면 그 목록 | **실패**(t1 재생) | 통과 |
| 원래 화면 복귀 뒤 최신 화면 순서 | 통과 | 통과 |

- 새 시험 수정 전 3/6 → 수정 뒤 6/6
- 기존 `playerProvider`·`playerOrder`·`waveformHandoff` 20/20, 전체 `npm test` 511/511 + 서버 39/39
- `tsc --noEmit` 오류 0, `eslint`(두 파일) 경고 0

## 한계

- 실제 브라우저·실제 음원으로는 확인하지 않았다(Master 지시대로 기존 맥 검수에서 재검증).
- 기억한 목록의 곡 주소는 시작 때의 서명 주소다. 오래 머문 뒤 넘어갈 때 주소가 만료되면 기존 재생 실패 처리(멈춤 표시)로 끝난다.
- 반복(`all`)·무작위는 기존 `pickNext`/`pickPrev` 그대로 기억한 목록에 적용된다(별도 시험 없음, 기존 순서 시험 통과).
