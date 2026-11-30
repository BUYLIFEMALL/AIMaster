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

---

# 2차 보완 — 목록 이름으로 원래 목록 구분 (Master msg_74fbbd5d6817, Mac msg_3d66b5f01271)

1차 후보 `23c1fc36e`(공유 반영 보류)는 「지금 곡이 화면에 있는가」로만 원래 목록을 판정했다. 같은 매시업 변주가 두 원곡 상세(`source_id`·`second_source_id`)에 같은 `variant.id`로 나오면, `[c1,c2]`에서 `[x0,c1,x2]`로 옮기기만 해도 다음이 `x2`가 됐다(Mac 독립 검수 실패 경우).

## 보완 (제품 파일 2개)

- `WaveformAudio.tsx`: 카드가 있는 화면 주소 `usePathname()`을 목록 이름 `list`로 `register`와 `toggle`에 함께 넘긴다.
- `PlayerProvider.tsx`:
  - `Track.list`를 추가하고, 등록·해제는 `key+list` 기준으로 한다.
  - `queue = { list, tracks }`에 재생을 시작한 목록의 이름과 그때 순서를 기억한다(`adopt`).
  - `step()`은 세 단계로 고른다. 기억한 목록 이름의 현재 화면 항목에 지금 곡이 있으면 그 최신 순서를 쓰고(복귀 갱신), 없으면 기억한 순서를 쓰고(이동·겹침 유지), 둘 다 아니면 예전처럼 화면 전체를 쓴다.
  - 다른 화면에서 다른 곡을 고르면 `start`→`adopt`로 그 목록으로 바뀐다. 지금 곡을 다른 화면에서 누르면 기존처럼 재생·멈춤만 바뀌고, 목록은 그 화면 목록으로 바뀐다.
- `list`를 넘기지 않는 호출은 모두 같은 목록(`undefined`)으로 묶여 예전 동작과 같다.

## 지문 (LF, 저장소 형식)

| 파일 | 기준 v1.69 blob | 수정 뒤 blob | 수정 뒤 sha256 |
|---|---|---|---|
| `music/components/player/PlayerProvider.tsx` | `41b098bc…` | `63db8f103b0434f007bbbd38261a3a5fc5117108` | `2cf8ad37e4dfac394d371596a63aab38eeb882e1a627d6c08228a9a44ca78709` |
| `music/components/WaveformAudio.tsx` | `4d6975dc9ddace7b82a8877dc9c2d61b13326256` | `0fea90c24a9a6ea60a6c2e0689584e04fe121127` | `ba94f1714b1dde19facab9a8eb461c1f43ad2b88e0ea3e59c5335802ba2f330e` |
| `music/tests/playerQueueAfterNav.test.mjs`(새 파일, 12건) | — | `675e18669252c93030a7eec8e7f5e8b7825e3b92` | `56da79bc1c040ce94c86efae481716fa7005f8b732ed648ff7e61b8c6f4e6e9f` |
| `nav-next-list-id-v2.patch`(3파일, +262/−10) | 기준 `8a53ec0ce` | — | `f50d45f12f5e2b94746eab9f249334eb54ca6d231bc4055ea461f6afbe303419` |

적용 확인: `8a53ec0ce` 원본 두 파일에 `git apply --check`가 통과했고, 적용 뒤 blob 3개가 위 표와 같다. `8a53ec0ce` 이후 master의 `music/` 변경은 0건이다.

## 같은 시험(11건)을 세 판에 돌린 결과

| 시험 | v1.69 원본 | 1차 후보 | 2차 후보 |
|---|---|---|---|
| 이동 없음 #1→#2 | 통과 | 통과 | 통과 |
| /guide 이동 뒤 현재 곡 유지 | 통과 | 통과 | 통과 |
| /guide 이동 뒤 자연 종료 → #2, 끝은 멈춤 | 실패 | 통과 | 통과 |
| /guide 이동 뒤 수동 다음·이전 | 실패 | 통과 | 통과 |
| 다른 곡 목록: 원래 유지, 직접 고르면 교체 | 실패 | 통과 | 통과 |
| 원래 화면 복귀 → 갱신된 순서 | 통과 | 통과 | 통과 |
| **겹침: 이동만 → 자연 종료 c2** | 실패 | **실패(x2)** | 통과 |
| **겹침: 수동 다음 c2·이전 c1** | 실패 | **실패** | 통과 |
| 겹침: 새 목록에서 x0 직접 선택 → x0→c1→x2 | 통과 | 통과 | 통과 |
| 겹침: 새 목록에서 지금 곡 c1 누름 → 멈춤, 다음 x2 | 통과 | 통과 | 통과 |
| 겹침 뒤 원래 화면 복귀 → c0 | 통과 | 통과 | 통과 |
| 합계 | 6/11 | 9/11 | 11/11 |

- 원본 출력은 `v2-on-base.tap`·`v2-on-cand1.tap`·`v2-on-cand2.tap`에 있다.
- 위 11건에 「`WaveformAudio`가 `list`를 올리기·누르기에 모두 붙이는지」 원본 검사 1건을 더해 12/12다(`v2-final.tap`).
- 전체 `npm test`는 517/517, 서버 시험은 39/39가 통과했다. `tsc --noEmit` 오류 0, `eslint`(세 파일) 경고 0.
- 격리 위치는 `D:/PDS/_tmp/music-v169-nextqa`이고, 가짜 Audio와 합성 키만 썼다. 공유 제품·공용 스테이징·운영·유료 호출·배포는 모두 0이다.

## 한계

- 목록 이름은 화면 주소(검색어 제외)다. 같은 주소 안에서 검색어(`?`)만 바꿔 다른 목록을 보여 주는 화면은 같은 목록으로 본다. 지금 음악에서 카드 목록을 그렇게 바꾸는 화면은 확인하지 못했다.
- `next build`와 실제 브라우저는 돌리지 않았다. 브라우저 확인은 Mac 검수에서 재검증한다.

---

# 3차 보완 — 카드 선택과 미니 플레이어 재생·일시정지 분리 (Master msg_1990418630ce, Mac msg_ecba4aea22a6)

2차 후보 `1e4d3380c`(공유 반영 보류)의 문제와 원인은 다음과 같다.
- 실패 흐름: A에서 c1 시작 → B에서 같은 c1 직접 선택·재개 → A 방문 → 미니 플레이어 일시정지·재생 → 다음. 기대는 B의 x2인데 A의 c2가 재생됐다.
- 원인: `MiniPlayer.tsx` 33행은 `toggle(p.current)`를 부르고, `p.current`는 처음 시작한 A의 객체(list=A)다. 2차는 같은 곡 `toggle` 분기에서 무조건 `adopt(t)`를 해서, 미니 조작만으로 A 목록을 다시 골랐다.

## 보완 (제품 파일 2개, 2차 위에 +4/−3)

- `PlayerProvider.tsx`: `toggle(t, pick = false)`로 바꾸고, 같은 곡 분기에서 `if (pick) adopt(t)`일 때만 목록을 고른다. 미니 플레이어 호출은 그대로라 목록을 바꾸지 않는다.
- `WaveformAudio.tsx`: 카드의 「이어 듣기」 버튼만 `player.toggle({...list}, true)`로 부른다.
- `MiniPlayer.tsx`는 바꾸지 않는다. 다른 곡 분기(`start`→`adopt`), 다음·이전, 자동 다음은 2차와 같다.

## 지문 (LF, 기준 `8a53ec0ce`)

| 파일 | 기준 blob | 수정 뒤 blob | sha256 |
|---|---|---|---|
| `music/components/player/PlayerProvider.tsx` | `41b098bc…` | `ce20f4015e469827a574bea73f5e21e133c75792` | `ac1b2573e0416add48be8ee7c3ad882975c3fed09d8bebc363c1bc59e27a888c` |
| `music/components/WaveformAudio.tsx` | `4d6975dc…` | `5cc3ff42b469be1e0a22311543d5875fd240eaa9` | `f59715de47f34bb0a394b1feb1b005be5c7ab3c898dd6df7b152159e8b42b4af` |
| `music/tests/playerQueueAfterNav.test.mjs`(16건) | 새 파일 | `6acb5bddb7cc32139bba789796f48fd12a68e5fd` | `b96f038ac3e180db0cea9722f5b363c10ddbccb83294f70433667ebda5e769e1` |
| `nav-next-pick-v3.patch`(3파일, +332/−12) | — | — | `28eb262cadaaef2d47bd54b8c14d68618d29febd8c21bb1fb744c31c8be76c93` |

적용 확인: `8a53ec0ce` 원본 두 파일에 `git apply --check`가 통과했고, 적용 뒤 blob 3개가 위 표와 같다. 그 뒤 master의 `music/` 변경은 0건이다.

## 같은 16건을 네 판에 돌린 결과 (`v3-on-*.tap`)

| 시험 묶음 | 원본 | 1차 | 2차 | 3차 |
|---|---|---|---|---|
| 기존 12건(이동 없음·/guide 유지·자동·수동 다음/이전·다른 목록·복귀·겹침 5건·연결 검사) | 7/12 | 10/12 | 12/12 | 12/12 |
| **v3 미니: A→B에서 c1 선택·재개→A 방문→미니 일시정지·재생→다음 = x2** | 실패 | 실패 | **실패** | 통과 |
| **v3 미니: 같은 흐름 자연 종료 = x2** | 실패 | 실패 | **실패** | 통과 |
| v3 미니: 선택 없이 B 이동 + 미니 조작 → 다음 c2·이전 c1(원래 A 유지) | 실패 | 실패 | 통과 | 통과 |
| v3 미니: /guide에서 미니 조작 뒤 위치·주소 유지, 자동 다음 c2 | 실패 | 통과 | 통과 | 통과 |
| 합계 | 7/16 | 11/16 | 14/16 | **16/16** |

- 연결 검사(`WaveformAudio`가 `list`와 `true`를 붙이는지)는 작업 사본의 3차 `WaveformAudio`를 읽으므로 네 판 모두에서 통과로 센다. 기존 12건 표의 원본 7은 이것을 포함한 값이다.
- 전체 `npm test`는 521/521, 서버 시험은 39/39가 통과했다. `tsc --noEmit` 오류 0, `eslint`(`PlayerProvider`·`MiniPlayer`·`WaveformAudio`·시험) 경고 0.
- 격리 위치 `D:/PDS/_tmp/music-v169-nextqa`에서 합성 입력만 썼다. 공유 제품·공용 스테이징·운영·유료 호출·배포는 0이다.

## 한계

2차와 같다. 화면 주소의 검색어는 목록 이름에 넣지 않았고, `next build`와 실제 브라우저는 돌리지 않았다(Mac에서 재검증).
