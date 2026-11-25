# MOV-M2-1-EXPORT — 원스톱 공통 출력에 소리 크기 맞춤 연결 (CC-MOVIE-01, 2026-11-25)

- 지시: Master msg_d2610ca20bb0(시도 1, 기준 81bf6cecf) + 경로 밖 1파일 제안 A 승인 msg_3e3d660e1e9c. 0번 고지 고칠 곳 0, 미커밋 0, 점유 95584ad99·21e71a4f8.
- 경로 밖 보고 이유: 원스톱 시험은 로더 없는 `node --test`라 `export.ts`(`@/` 경로)는 시험에서 못 불러오고, `voice.ts`에서 측정 모듈을 런타임 import하면 node(확장자 없음)·tsc(`.ts` 확장자 금지) 중 하나가 실패 → 버퍼 적용 순수 함수를 불러오기가 필요 없는 `loudness.ts`에 둠.

## 바꾼 것

| 파일 | 내용 |
|---|---|
| `src/lib/audio/loudness.ts` | `applyLoudnessToBuffer(buffer, setting)` 1개 추가(+ `LoudnessBuffer`·`LoudnessSetting`·`LoudnessStage` 타입). 기존 측정·배율 함수 변경 0 |
| `src/lib/voice.ts` | `AudioSettings.loudness?: { on, target }`, `LOUDNESS_TARGET`(-24~-8, 기본 -14), `normalizeAudio`가 `on === true`일 때만 켬·목표는 유한한 수만 범위로 자름 |
| `src/lib/render/export.ts` | `withSfx()` 다음·`encodeMp4()` 앞 한 줄 `applyLoudnessToBuffer(audio, normalizeAudio(s.audio).loudness)` + 불러오기 한 줄 |
| `tests/loudnessExport.test.ts`(새), `package.json` 시험 목록 한 줄 | 아래 11개 |

## 동작

- 끔·설정 없음(기존·새 대본)·`on`이 `true`가 아님·버퍼 `null` → 즉시 반환, 측정 0(표본 읽기 0), 버퍼 그대로.
- 켬 → 최종 혼합 버퍼(효과음 포함)를 측정 → `gainForTarget`(목표=설정값, 샘플 피크 -1 dBFS·최대 +12 dB = `LOUDNESS_DEFAULTS`).
- 측정 불가(무음·400ms 미만·지원 밖 채널 등)·배율 1(|dB| < 1e-6) → 표본 쓰기 0.
- 그 밖 → **같은 버퍼를 그 자리에서** 배율만 곱함. 버퍼 소유권: `mixVoiceAndBgm`(`OfflineAudioContext` 렌더 결과)과 `withSfx`(null이면 새로 만든 버퍼)가 `exportMp4` 안에서 만들어 인코더에만 넘기므로 다른 곳과 공유되지 않음 → 전체 복사 안 함. 길이·채널 수·표본률·버퍼 객체·`exportMp4` 반환(Blob) 그대로 → 시간표·자막·장면 전환 불변.
- 진입점: 단일 `RenderView.tsx`·묶음 `PlanView.tsx` 모두 같은 `exportMp4()`. 공용 인코더 `mp4Encoder.ts`·미리보기 `useAudio.ts`·장면·화면 변경 0(미리보기 소리는 그대로, 완성 MP4에만).

## 시험 (`tests/loudnessExport.test.ts` 11개)

설정: 없음/빈 설정 끔·-14 · `true`만 켬(false·"true"·1·null·undefined는 끔) · 목표 -30→-24, 0→-8, NaN·Infinity·문자열·null→-14 · sfx·bgm 그대로.
버퍼: 끔·설정 없음·null 버퍼 → 표본 읽기 0·그대로 · 켜면 같은 채널 배열을 그 자리에서 +12 dB(상한)·길이/채널/rate 그대로 · 목표 -16 ±0.05·샘플 피크 ≤ -1 dBFS · 무음·0.3초·3채널 측정 불가와 이미 목표(배율 1)는 표본 쓰기 0.
구조: `exportMp4` 본문에서 `withSfx` → 적용 → `encodeMp4` 순서·호출 한 곳 · RenderView·PlanView 모두 `exportMp4` · `mp4Encoder.ts`·`useAudio.ts`에 소리 크기 코드 없음.

결과: 집중(측정 16 + 연결 11) 27/27, 원스톱 `npm test` 154/154, tsc 0.

## 범위 밖(그대로)

`mp4Encoder.ts`, `useAudio.ts`, 장면·화면(켜는 체크 상자·측정값 표시 없음 — 지금은 설정값을 직접 넣어야 켜짐), AVS, 사본·등록부, 실제 렌더, 빌드·배포. 비용 없음.
