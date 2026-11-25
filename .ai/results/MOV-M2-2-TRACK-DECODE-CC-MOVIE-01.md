# MOV-M2-2-TRACK-DECODE — AVS 트랙 소리 풀기 격리 모듈 (CC-MOVIE-01, 2026-11-25)

- 지시: Master msg_d379fd744f0a, 착수 경로 확인 + 검수 조건 msg_c1bb1efeb707. 쓰기 전 보고 msg_313ba46227ab, 점유 0a06be5f5.
- 새 파일: `ai-video-studio/lib/edit/trackDecode.ts`, `tests/trackDecode.test.mjs`, `package.json` 시험 목록 한 줄. trackLoudness.ts·공용 loudness.ts(점검 OK)·timeline·EditStudio·Composition·렌더·저장·외부 호출·배포 0. 새 의존성 0.

## 구성

| 이름 | 하는 일 |
|---|---|
| `mediabunnyDecode` | 기존 의존성 mediabunny 1.62.0을 필요할 때만 불러옴: `Input`+`BlobSource`+`ALL_FORMATS` → `getPrimaryAudioTrack()`(없으면 noaudio) → `canDecode()`(아니면 decode) → `AudioSampleSink.samples(from, to)` → `collectSamples`, finally `input.dispose()` |
| `sampleWindow` | 묶음(AudioSample) 하나에서 들리는 구간 [from, to)의 표본 위치 — 경계가 묶음 중간이면 표본 단위로 자름 |
| `collectSamples` | 묶음들을 구간만 모아 채널 배열로. 묶음마다 `close()`, 취소·형식(채널·표본률) 바뀜·남은 초 초과는 바로 멈춤(cancelled·decode·too-long). 결과에 from/to를 넣지 않음 |
| `defaultLoadBlob` | blob: 주소만 `fetch`(브라우저 메모리 안), 그 밖은 오류 — 원격 조회 0 |
| `measureProjectTracks(project, signal, deps)` | `planTrackSources` 그대로(원음 on/off·들리는 구간·사진 제외·미확인) → 트랙마다 조각을 읽어 디코드 → `measureTrack` → `proposeVolume`. 디코드 결과는 `{channels, rate}`만 넘겨 측정 단계 재자르기 0 |
| `createTrackMeasureRunner(deps)` | 요청 순번: 새 요청이 오면 이전 요청 abort, 늦게 끝난 이전 결과는 null로 버림. `cancel()` |

- 보류는 그 트랙만(다른 트랙 계속): off·none·unavailable(기존) + noaudio·decode(손상·해독 불가·예외)·cancelled·too-long. 보류면 지금 볼륨 그대로(`proposeVolume` 규칙).
- 180초 상한: 트랙 안 디코드 누적 — 조각마다 남은 초(180 − 이미 푼 초)를 디코더에 넘기고, 넘기기 전에 too-long으로 멈춤. `measureTrack`의 프레임 상한도 그대로.

## 시험(합성 디코더·가짜 표본 묶음, 8개)

세 트랙 측정(원음 들리는 구간만·사진 제외·내레이션·배경음악 mixNotes·지금 값) · 원음 꺼짐/원격 주소/트랙 없음 보류와 blob 외 읽기 0(`defaultLoadBlob` 원격 거부) · 소리 없음/손상은 그 트랙만 보류·지금 값 유지·다른 트랙 측정 · 누적 상한(남은 초 180 → 80, 100+100초 too-long, 90+90초 측정) · 취소(미리 취소 읽기 0, 진행 중 취소 cancelled, 자원 열림=닫힘) · 요청 순번(늦게 끝난 첫 요청 null, 둘째 결과, cancel 뒤 번호) · **묶음 중간 경계**(1000표본 묶음, from 1.05초 = 묶음 중간, 구간 밖 0.9 큰 표본 2개 → 표본 수 정확·시작 표본 일치·샘플 피크 < 0.2, 끝 경계 묶음 시작/중간 둘 다) · **측정 단계 재자르기 없음**(디코더가 일부러 from/to를 붙여 돌려줘도 앞 1초 큰 소리가 남음 = 다시 자르지 않음).
결과: 8/8, AVS `npm test` 171/171, tsc 0.

## 미검증

- 실제 mediabunny 디코드(WebCodecs AudioDecoder)는 브라우저 전용이라 node 시험 범위 밖 — 묶음 처리는 `collectSamples`를 가짜 묶음으로 확인. 실제 파일 디코드는 Mac 독립 확인 때.

비용: 없음.

## 늦은 Blob 뒤 디코드 차단 (Master msg_10de117b1d7a, 커밋 a23034763)

- Mac 실제 Chromium·Mediabunny 5/5 수락(msg_38c573c25706) 뒤 보완. 재현: Blob 읽기를 기다리는 사이 다음 요청으로 바뀌면, 늦게 온 Blob으로 첫 요청 디코드가 시작됨(고치기 전 새 시험 실패 확인).
- 고침(`measureOne` 한 곳): `loadBlob` 다음·디코더 호출 전에 `signal.aborted` 재확인 → cancelled 보류. 디코더·트림·세 트랙·자원 정리 변경 0.
- 시험 새 1개: 첫 요청 Blob 지연 중 둘째 요청 → 첫 결과 null·늦은 Blob 디코드 0·디코드는 최신 요청 1회만, `cancel()` 뒤 늦은 Blob도 디코드 0. 디코드 시험 9/9, AVS `npm test` 172/172, tsc 0.
