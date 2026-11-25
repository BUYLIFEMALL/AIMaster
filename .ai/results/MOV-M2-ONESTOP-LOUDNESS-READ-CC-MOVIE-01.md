# MOV-M2-ONESTOP-LOUDNESS-READ — 원스톱 최종 소리 크기 맞춤(M2-1) 읽기 준비 (CC-MOVIE-01, 2026-11-25)

- 지시: Master `msg_1d42695b9324`. 제품 코드·원스톱 M1 사본·실제 렌더·빌드·배포 0. 참조 수치는 재실행하지 않고 기존 값 사용.
- 대상: `shorts-onestop-studio` v1.61 작업 폴더 코드. 근거 플랜 `docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md` §1 M2.

## 1. 최종 소리가 만들어지는 경로

| 순서 | 위치 | 하는 일 | 결과 |
|---|---|---|---|
| 1 | `src/lib/render/export.ts` 61줄 | 장면 음성 → `VoiceClip { src, at = seg.start + LEAD, dur }` | 목록 |
| 2 | `src/lib/render/mp4Encoder.ts` `mixVoiceAndBgm()` (공용 `browser-mp4-encoder`, **기준이 원스톱**) | `OfflineAudioContext(2채널, 48kHz, total초)`에 목소리 파일을 통째로 놓고, 배경음악은 반복·목소리 구간 줄이기(DUCK 0.35, 앞뒤 0.15초)·끝 페이드아웃 | `AudioBuffer`(스테레오) 또는 소리가 없으면 `null` |
| 3 | `export.ts` `withSfx()` (원스톱 전용) | 효과음 켜짐이면 버퍼에 합성 효과음을 **더함**(버퍼가 `null`이면 무음 스테레오 버퍼를 새로 만든 뒤 더함), 배경음악 박자에 ±0.15초 맞춤 | 같은 버퍼(길이·채널·표본률 그대로) |
| 4 | `export.ts` → `encodeMp4({ audio })` | 공용 인코더가 버퍼 표본을 0.1초씩 `AudioData(f32-planar, 2채널)`로 넘겨 AAC(`mp4a.40.2`) 또는 Opus, 160kbps | MP4 소리 트랙 |

- 사용처: `RenderView.tsx` 258줄, `PlanView.tsx` 122줄(묶음 만들기) — 둘 다 `exportMp4()` 한 함수.
- 미리보기(`src/components/ui/useAudio.ts`)는 이 버퍼를 쓰지 않는다. 목소리·배경음악을 HTML `<audio>`로 각각 재생(효과음 없음).
- 인코더는 표본 값을 그대로 넘긴다(1.0 넘는 값 자르기·제한 없음) → 배율을 키우면 찌그러질 수 있어 **피크 제한이 필수**.
- 목소리가 모노 파일이어도 2채널 컨텍스트에서 좌·우에 같은 신호로 놓인다 → 측정은 「같은 신호 스테레오」 기준이 된다(아래 §3 참조값 표 그대로 사용).

## 2. 측정·맞춤 지점 (구현 조건)

1. **지점: `export.ts`에서 `withSfx()` 다음, `encodeMp4()` 바로 앞 한 곳.** 효과음까지 들어간 최종 버퍼를 재고, 배율만 곱한다.
2. **공용 인코더 `mp4Encoder.ts`는 고치지 않는다** — 기준이 원스톱이라 고치면 Shots·가사영상·GIF 변환·인플루언서 사본 4곳으로 퍼진다. 측정 코드는 새 공용 모듈 `browser-loudness`(플랜대로 기준 `ai-video-studio/lib/audio/loudness.ts`, 사본 `shorts-onestop-studio/src/lib/audio/loudness.ts`)로 따로 둔다. (판단 자료: 첫 사용처가 원스톱이므로 기준을 원스톱에 두는 안도 가능 — Master 확정)
3. 버퍼가 `null`(목소리·배경음악·효과음 모두 없음)이면 건너뛴다.
4. 배율 = 목표(제안값 -14 LUFS)까지 필요한 값과 피크 상한(샘플 피크 -1 dBFS ≈ 0.891)을 넘지 않는 값 중 작은 쪽. 소음만 키우는 일을 막기 위해 최대 키움 폭 상한을 둔다(제안 +12 dB, 구현 플랜에서 확정).
5. 측정값을 화면에 보여 주려면 `exportMp4()` 선택 콜백 하나(예: `onAudioInfo({ lufs, samplePeak, gainDb })`)로 넘긴다. 반환값(Blob)은 바꾸지 않는다.
6. 설정: `src/lib/voice.ts` `AudioSettings`에 `loudness?: { on: boolean; target: number }`, `normalizeAudio` 기본값은 플랜대로 「켬·-14」. 기본 켬은 기존 회원의 다음 렌더 결과 소리 크기를 바꾸므로 **Master 확정 항목**(대안: 처음엔 기본 끔으로 내보내고 결과 확인 뒤 켬).

## 3. 기존 미리보기·시간표 보존 조건

| 조건 | 확인 방법 |
|---|---|
| 버퍼 길이·채널 수·표본률 불변 → `total`·`timeline()`·장면 전환·자막 시각 불변 | 순수 함수 시험: 입력과 출력 버퍼 길이·채널·rate 같음 |
| `scene.ts`·`useAudio.ts`·`mp4Encoder.ts`(공용)·`timeline()` 수정 0 | `git diff` 대상 파일 목록으로 확인 |
| 설정 끔 → 측정·배율 함수를 부르지 않음(기존과 같은 경로) | 끔일 때 호출 0 시험 |
| 미리보기 소리 크기는 바뀌지 않음(미리보기는 이 버퍼를 안 씀) | 문서·화면 안내에 「완성 영상에만 적용」 명시 |
| 묶음 만들기(`PlanView`)도 같은 경로로 적용 | 같은 `exportMp4()` 사용 확인 |
| 효과음 포함한 최종 버퍼 기준 | 측정 위치가 `withSfx()` 뒤 |

참조 실측(재실행하지 않음, Master `msg_624821fb43ef`): 997Hz · 48kHz · 4초 · 채널마다 같은 피크 — 0 dBFS 모노 -3.0 / 같은 신호 스테레오 0.0, -20 dBFS 모노 -23.0 / 같은 신호 스테레오 -20.0 LUFS, 통과 ±0.1 LU.

## 4. 확인 입력 (구현 때 시험)

| 입력 | 기대 |
|---|---|
| 참조 사인파 4종(위 표) | ±0.1 LU |
| 전부 0인 버퍼(무음) | 측정 불가(null) → 배율 1, 버퍼 변화 0 |
| 400ms 미만(예: 0.3초 사인파) | 400ms 블록이 없어 측정 불가 → 배율 1 |
| 정확히 400ms | 블록 1개로 측정 |
| -70 LUFS보다 작은 구간이 섞인 소리 | 절대 게이트로 제외되고 나머지로 측정 |
| 조용한 말소리 + 짧은 큰 소리(피크 0 dBFS 근처) | 목표까지 키우면 피크가 넘으므로 배율이 줄어 결과 샘플 피크 ≤ -1 dBFS |
| 이미 -14 근처 | 배율 ≈ 1(±0.1 dB) |
| 아주 작은 소리(-50 LUFS) | 최대 키움 폭 상한에서 멈춤 |
| 모노 1채널 버퍼·스테레오 버퍼 | 둘 다 처리, 채널 수 유지 |
| 목표값 바꿈(-16·-12) | 배율이 그에 맞게 |

## 5. 타깃 경로 (다음 구현 범위 제안)

| 파일 | 내용 |
|---|---|
| `ai-video-studio/lib/audio/loudness.ts`(새 공용 기준) | `measureLufs`·`samplePeak`·`gainForTarget`·`applyGain`(순수 함수) |
| `shorts-onestop-studio/src/lib/audio/loudness.ts`(사본) | 글자 그대로, `check-shared-modules.mjs` 등록 |
| `shorts-onestop-studio/src/lib/render/export.ts` | `withSfx()` 뒤 한 곳에서 측정·배율, 선택 콜백 |
| `shorts-onestop-studio/src/lib/voice.ts` | `AudioSettings.loudness`·기본값 |
| `shorts-onestop-studio/src/components/views/RenderView.tsx` | 「완성 영상 소리 크기 맞추기」 체크(기본값은 Master 확정)와 완성 뒤 측정값 한 줄 |
| 시험 `ai-video-studio/tests/loudness.test.mjs`, 원스톱 시험 1개(끔·`null` 건너뛰기) | §4 |

- 바꾸지 않을 것: `mp4Encoder.ts`(공용), `scene.ts`, `useAudio.ts`, 미리보기, 원스톱 M1 사본, AVS M2-2단계.
- 검수: 순수 함수 시험 → 내 PC 개발 서버에서 시험 계정 기존 대본으로 MP4 1회(유료 호출 없음) 뒤 ffmpeg `ebur128`로 완성 파일 측정 대조(±0.5 LU) → Mac 독립 검수.

비용: 없음. 코드·DB·빌드·배포 0.
