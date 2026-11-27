# ENGINE-QUEUE-PUMP-SAVE-FAILURE-ANALYSIS — 대기열 실행 중 저장 실패 분석 (CC-MUSIC-01 Claude-music, 2026-11-27)

- 지시: Master `msg_030d1df9627c`. 읽기 전용이다. 제품·시험 파일 수정 0, 모델·운영·GPU·설치·외부 호출 0.
- 결론
  - 0.8.9와 0.9.0이 **똑같이** 실패한다. 0.9.0은 `pump`를 바꾸지 않았다.
  - 실패는 세 갈래다.
    - **가.** 시작 저장이 실패하면 작업이 「만드는 중」으로 굳는다. 그러면 상대 대기열이 영원히 멈춘다.
    - **나.** 완료 저장이 실패하면 상대 대기열을 깨우지 못한다. 엔진이 다시 켜지면 같은 결과를 한 번 더 만들 수 있다.
    - **다.** 운영은 `void pump()`로 부르므로, 위 두 경우 모두 처리 안 된 거부가 된다. 그러면 엔진 프로세스가 종료 코드 1로 꺼진다.

## 1. 기준

| 항목 | 값 |
|---|---|
| 0.8.9 `queue.mjs` (`43d3b93cc`) | sha256 `dd417fc29efe1f4270d624b9d603b7c6afe08f613ccf64994f3c5ea245abd070` |
| 0.9.0 `queue.mjs` (`98be94133`) | sha256 `30917bbdd9f0aa89a7bf29615a5c517478b25081d8a4662a942f5be93309a7b8` |
| 재현 시험 `pumpfail-repro-c1.test.mjs` (저장소 밖) | sha256 `6a871412f9444778b085dbe9df410ed714011f3cab217e046230c73023402548` |
| 0.8.9 실행 기록 | 6/6 통과, `dd29d2d0b0adad8a3c994dd3f624aa7ad93fbe137259acd8b1454de3f9f82854` |
| 0.9.0 실행 기록 | 6/6 통과, `cd5ecba90a0c675a48e2b9a06947ce8b5398eb56573549903878180e5401a10c` |
| Node | v26.13.0 (Windows, D: NTFS가 아닌 사용자 임시 폴더) |

- 실패 주입: 대기열 파일의 임시 파일 자리(`<file>.tmp`)에 폴더를 만든다. 그러면 `writeFile`이 `EISDIR`로 실패한다. 제품 코드를 바꿀 필요가 없다.
- 실제로 일어날 수 있는가: 오늘 `engine090` 시험을 정리하는 중에, Windows에서 `rename`이 `EPERM`으로 거부되는 일이 실제로 났다. 원인은 파일 잠금(백신·색인 프로그램 등이 잠깐 파일을 잡는 경우)이다. 이것이 `pump` 완료 저장 실패와 처리 안 된 거부로 이어졌다. 즉 디스크가 꽉 차지 않아도 Windows에서 일어날 수 있다.

## 2. 코드 경로 (`queue.mjs` `pump`, 두 판 동일)

```
working = true
try {
  for (job = 맨 앞 대기 && canRun(job)) {
    controller = new AbortController(); executing = true
    job.status = "running"; job.startedAt = …
    await save()                      // (S1) 시작 저장
    try { result = await run(…) … } catch { … } finally { controller = null }
    trim(now())
    try { await save() } finally { executing = false }   // (S2) 완료 저장
    try { await onFinished(job) } catch (e) { log(e) }
  }
} finally { executing = false; working = false }
```

- 호출자는 모두 `void q.pump()`다.
  - `add`·`rerun` 끝
  - `main.mjs` 544·549·561·565·566·693행(상대 대기열의 onFinished·onQueuedCancel, 엔진 준비)
  - 0.9.0 `setPaused` 재개
- 그래서 거절이 나도 받는 곳이 없다.
- 엔진의 처리 안 된 오류 받기(`startup.mjs` 133~138행)는 켜지는 동안만 걸려 있고, 그 뒤에는 해제된다.
- 데스크톱은 엔진이 꺼지면 5초 뒤 다시 켠다. 최대 3번이다(`desktop/main.cjs` 178~190행).

## 3. 갈래별 결과 (재현 시험 기준)

| | 가. S1 시작 저장 실패 | 나. S2 완료 저장 실패 |
|---|---|---|
| pump 결과 | 거부(`EISDIR`) — 운영은 처리 안 된 거부(다) | 거부 — 운영은 처리 안 된 거부(다) |
| 실행 함수 | **불리지 않음**(0회) | 이미 끝남(곡은 `aceRun`·`masterRun` 안에서 보관함에 저장됨, `main.mjs` 217·448행) |
| 메모리 작업 | `running` 그대로, `startedAt` 있음 | `done`(또는 failed·cancelled) |
| 디스크 작업 | `queued`(이전 저장 그대로) | `running`(S1 저장 그대로) |
| `executing`/`working` | 바깥 finally에서 false | 안쪽 finally에서 `executing` false, 바깥 finally에서 `working` false |
| `running()` | **계속 true**(jobs에 running 있음) | false |
| 상대 대기열 | `sharedTurn(·, q)`가 계속 false → **영구 대기** | onFinished가 건너뛰어져 깨우기가 빠짐 → 다른 계기가 올 때까지 대기 |
| 같은 대기열 다음 작업 | 진행됨(pump는 running()을 보지 않음) | 루프가 끝나 다음 계기까지 대기 |
| onFinished 부수 작업 | — | 건너뜀. 로그, 상대 pump, 취소한 커버 원곡 사본 지우기 |
| 엔진이 계속 살아 있으면 | 회원이 그 작업을 취소해야만 풀림 | 다음 아무 저장 때 `done`이 디스크에 반영(나-3), 결과 중복 없음 |
| 엔진이 꺼졌다 켜지면(다) | 디스크 `queued`로 다시 실행 1회, **중복 없음**(가-2) | 디스크 `running` → `interrupted`. 회원이 [다시 하기]를 누르면 새 곡 번호로 **한 번 더 생성**(나-2, 결과 2개) |

- 새 그림 사이트 범위에는 `rerun` 주소가 없다. 하지만 웹이 「중단됨」을 보고 새 접수 번호로 다시 넣으면, 마찬가지로 그림을 두 번 그리게 된다. 첫 PNG는 `results-scoped`에 남는다.

## 4. 복구안 (제품 수정은 Master 판정 뒤, 수정자 한 명)

**A. pump가 거부하지 않게 한다.** 1순위다.
- 루프 전체를 `try/catch`로 감싸 `log(e)`만 남긴다.
- 이것만 해도 「다」(엔진 꺼짐)는 막힌다.
- 다만 A만 넣으면 「가」의 굳은 작업이 꺼짐 없이 영구히 남는다. 그래서 B와 같이 넣어야 한다.

**B. 시작 저장이 실패하면 시작하지 않은 것으로 되돌린다.**
- 작업을 `queued`로 되돌리고 `stage`·`startedAt`을 지운다. `executing=false`, `controller=null`로 하고 루프를 멈춘다.
- 실행 함수가 불리지 않았으므로 결과 중복이 없다.
- 다시 시도는 타이머로 한다. 예: 5초, 30초, 이후 1분 간격. 계속 실패하면 엔진 창에 안내한다. 바로 다시 돌면 같은 실패를 반복한다.

**C. 완료 저장이 실패해도 메모리 결과를 기준으로 진행한다.**
- `executing=false`로 하고, onFinished를 그대로 부른다. 그래야 상대 대기열이 깨어나고 커버 원곡도 정리된다.
- 「저장 밀림」 표시를 두고 타이머로 다시 저장한다. 성공하면 표시를 지운다.
- A가 있으면 엔진이 꺼지지 않으므로 나-2(중복) 경로는 대부분 사라진다.

**D. (선택) 다시 켤 때 이미 만든 결과를 알아본다.**
- 정전이나 강제 종료처럼 C로도 못 막는 경우를 위한 것이다.
- 디스크에 `running`으로 남은 작업을 `interrupted`로 바꾸기 전에 결과가 있는지 확인한다.
  - 곡·마스터링: 보관함에 `track.id`가 있는가
  - 그림: `results*/<id>.png`가 있는가
- 결과가 있으면 `done`(복구됨)으로 둔다.
- 대기열은 결과 위치를 모르므로 `main.mjs`가 `recoverRunning(job)` 같은 함수를 넘겨줘야 한다. 반쯤 쓴 파일도 구별해야 하므로 별도 설계가 필요하다.

**E. (선택) [다시 하기] 방어.** 다시 하려는 원 작업의 `track.id`가 이미 보관함에 있으면 「이미 저장된 곡이 있습니다」를 먼저 알린다.

- 권고 범위: 0.9.0 설치판에 함께 넣는다면 A+B+C로 한다. `queue.mjs` 한 파일이고, `main.mjs`는 바꾸지 않는다. D·E는 0.9.x 이후로 미룬다.
- 기존 동작은 바뀌지 않는다. 기존 시험은 모두 정상 저장 경로이고, 바뀌는 것은 저장이 실패했을 때뿐이다.

## 5. 수정 시 필요한 시험 (제안)

1. S1 실패
   - pump가 거부하지 않는다.
   - 작업이 `queued`로 돌아온다. 실행 0, `running()` false, 상대 대기열이 진행한다.
   - 타이머로 다시 시도하면 실행 1회다.
2. S2 실패
   - pump가 거부하지 않는다.
   - 메모리 `done`, onFinished 1회, 상대 대기열이 진행한다.
   - 다시 저장이 성공한 뒤 디스크가 `done`이다. 실행 1회다.
3. 자식 프로세스 시험: 운영처럼 `void pump()`일 때 종료 코드 0이고, 1.5초 뒤 「살아 있음」이 나온다(지금은 1).
4. 저장이 계속 실패할 때 다시 시도 간격이 늘어나고, 바쁜 반복(CPU 100%)이 없다.
5. 기존 `engine090`·`scopedImage`·`queue`·`bootRecovery` 시험이 그대로 통과한다.

## 6. 한계

- 실제 엔진·설치판·Windows 화면·GPU 실행은 하지 않았다. 대기열 모듈을 직접 불러 쓰고, 가짜 실행 함수를 넣었다.
- 실제 백신·색인 프로그램 잠금은 재현하지 않았다. `EPERM`은 시험을 정리하는 중에 우연히 한 번 관찰했다.
- 데스크톱 다시 켜기는 코드를 읽어 확인했고, 실제로 실행하지는 않았다.

## 부록 — 재현 시험 요약 (`pumpfail-repro-c1.test.mjs`)

| # | 시험 | 0.8.9 | 0.9.0 |
|---|---|---|---|
| 가 | S1 실패 → 거부, 메모리 running·디스크 queued, 실행 0, running() true, 상대 sharedTurn false, 같은 대기열 다음 작업은 진행, 취소로만 풀림 | 통과 | 통과 |
| 가-2 | S1 실패 뒤 다시 켬 → queued → 실행 1회 | 통과 | 통과 |
| 나 | S2 실패 → 거부, 메모리 done, running() false, onFinished 0회, 디스크 running | 통과 | 통과 |
| 나-2 | S2 실패 → 다시 켬 → interrupted → rerun → 결과 2개 | 통과 | 통과 |
| 나-3 | S2 실패 뒤 살아 있으면 다음 저장에 done 반영 | 통과 | 통과 |
| 다 | `void pump()` 자식 프로세스 → 종료 코드 1, stderr `EISDIR` | 통과 | 통과 |

- 시험 원문은 Master가 요청하면 그대로 넘긴다. 위치는 `scratchpad/pumpfail/`이다.
