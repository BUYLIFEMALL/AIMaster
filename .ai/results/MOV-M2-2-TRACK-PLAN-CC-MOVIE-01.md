# MOV-M2-2-TRACK-PLAN — AVS 트랙별 소리 크기 제안 순수 단계 (CC-MOVIE-01, 2026-11-25)

- 지시: Master msg_0475eb887319(시도 1). 0번 고지 0, 미커밋 0, 점유 eaec89ead. 합성 자료만 — 브라우저 디코드·UI·저장 적용·실제 렌더·배포 0.

## 공용 사본

- 기준 `shorts-onestop-studio/src/lib/audio/loudness.ts` — 마지막 커밋 **d45159d1c**, git blob **baae554b8328c1dbdba4f500da5a860d92d83892**.
- 사본 `ai-video-studio/lib/audio/loudness.ts` — 글자 그대로 복사, blob 동일(baae554b…).
- 공유 검사 규약: `scripts/check-shared-modules.mjs` MODULES에 `browser-loudness`(source 원스톱, copies AVS) 등록 → 점검 `OK browser-loudness: ai-video-studio/lib/audio/loudness.ts`. `docs/SHARED_MODULES.md` 한 줄. 공용 커밋 b1a160605(safe-commit).

## 새 순수 계산 `ai-video-studio/lib/edit/trackLoudness.ts`

| 함수 | 하는 일 |
|---|---|
| `audibleRange(clip)` | 원음에서 실제로 들리는 원본 구간 [trimStart, 길이 − trimEnd] — `clipSeconds`와 같은 경계(MIN_CLIP_S 0.5) |
| `planTrackSources(project)` | 원음(장면별 구간, 사진 장면 제외)·내레이션(장면별 파일 전체)·배경음악(파일 전체) 조각 목록. 보류: off(원음 꺼짐)·none(트랙 없음)·unavailable(한 조각이라도 blob: 아님 → 트랙 전체 보류) |
| `sliceRange` | 구간만 subarray(복사 없음), 범위는 0~길이 |
| `measureTrack(parts)` | 한 트랙의 장면 조각을 이어 붙여 공용 `measureLoudness`로 한 번에. 표본률·채널 수가 장면끼리 다르면 mismatch 보류 |
| `currentVolume(kind, project)` | 기존 상태 재사용: 원음 clipVolume·내레이션 voiceVolume·배경음악 music.volume(`normalizeVolume`) |
| `proposeVolume(kind, measured, current, target, music)` | 0~1·0.01 단위(내림)·키우기 없음(no-amplify)·샘플 피크 -1 dBFS 상한(peak)·목표(기본 -14 LUFS = 공용 기본값). 측정 불가·보류면 지금 값 그대로. 결과에 `scope: "track"`, 배경음악은 `mixNotes`(duck·fadeOut — 최종 혼합에서는 더 작아짐) |

## 가정·제한(시험 또는 명시)

- 수치는 **트랙 단위**(각 트랙을 볼륨 1로 잰 값)이며 최종 혼합(트랙 겹침·duck·페이드)과 다름 — 결과 객체에 scope·mixNotes로 구분.
- 트랙별 목표는 모두 같은 목표값(기본 -14). 배경음악을 내레이션보다 얼마나 낮출지 같은 트랙 간 균형은 다음 단계 결정 사항.
- 볼륨은 전체 트랙에 하나 → 장면 조각 하나라도 미확인이면 트랙 전체 보류(일부만 잰 제안 금지).
- 여러 장면·표본률: 한 트랙 안 장면은 같은 표본률·채널 수만(다르면 mismatch, 시험). 다른 트랙끼리는 각자 표본률(44.1k 시험).
- 긴 원음: 들리는 구간만 이어 붙임 → 입력 길이 ≤ 장면 초 합(시간표 총 길이 상한 MAX_TOTAL_S 180초). 반복(loop·hold) 장면은 한 번 구간만 잼(같은 소리 반복이라 통합 값 동일 — 근사).
- 제안 뒤 트랙 값 `trackLufsAtProposed` = 측정값 + 20·log10(볼륨) 근사(트랙 단위 표시용). 최종 혼합 실측은 렌더 뒤 별도.

## 시험 `tests/trackLoudness.test.mjs` 10개(합성 자료)

들리는 구간 = clipSeconds(5가지 경계) · 조각 목록(사진 제외·장면별 구간·파일 전체) · 보류 7가지(off·none·unavailable 원음/내레이션/배경음악) · 구간 자르기(복사 없음·범위) · 여러 장면 들리는 구간만(-3 dBFS 앞뒤 무시, -20 구간 값과 ±0.2) · mismatch(표본률·채널)·none·44.1k 트랙 · 측정 불가 보류(무음·짧음·3채널, 지금 볼륨 유지) · 줄임(target, 트랙 -14 ±0.1, 0.01 단위)·키우기 없음(no-amplify) · 피크 상한(볼륨 적용 피크 ≤ -1 dBFS)·keep · 배경음악 현재 볼륨·mixNotes·scope.
결과: 10/10, 영상 스튜디오 `npm test` 159/159, tsc 0. 처음 0.01 단위 비교가 소수 오차(28 대 28.000000000000004)로 1건 실패 → 시험 비교만 허용 오차로(계산 변경 없음).

비용: 없음.

## 입력·길이 경계 보완 (Master msg_28e00624bbd5, 커밋 a684b4d67)

- 재현(고치기 전 새 시험 2개 실패 확인): 빈 채널 칸 → TypeError, 조각 안 채널 길이가 다른데 조용히 계산, 180초 상한 검사 없음.
- 고침(`measureTrack`만, 할당 전): 조각마다 객체·채널 배열, 표본률 유한 8000~192000, 채널 1~2개, 채널 칸마다 인덱스로 Float32Array 확인(빈 칸), 조각 안 채널 길이 같음, 구간 from/to 유한 또는 없음 → 실패 시 `{ hold: "invalid" }`. 조각끼리 표본률·채널 수 다름은 기존대로 mismatch. 자른 뒤 이어 붙일 프레임 수 > round(180초 × 표본률)이면 `{ hold: "too-long" }`(`MAX_TRACK_MEASURE_S` = 시간표 `MAX_TOTAL_S`).
- 보존: 멀쩡한 모노 -23·스테레오 -20·재생 구간 -23(±0.1), 보류면 지금 볼륨 그대로, 공용 측정 코드(lib/audio/loudness.ts) 변경 0 — 점검 OK.
- 시험: 새 3개(입력 경계 12가지 예외 없이 invalid·지금 값 유지 / 180초까지 측정·180.5초 too-long·긴 원음 들리는 구간만 / 1·2채널·구간 회귀) + 기존 3채널 기대값 channels → invalid(할당 전 검사로 먼저 걸러짐). 집중 13/13, AVS npm test 162/162, tsc 0.

## 볼륨 한 눈금 변경 판정 (Master msg_64e6b6d143b1, 커밋 60c76e286)

- 재현: 0.28-0.27 = 0.010000000000000009(change), 0.29-0.28 = 0.009999999999999953(keep으로 잘못) — 고치기 전 새 시험 실패 확인.
- 고침: `isVolumeChange(current, proposed)` = |round(proposed×1e6) − round(current×1e6)| ≥ 1e4(백만분의 1 정수 비교). 제안 계산·0.01 내림·피크·공용 코드 변경 0.
- 시험 새 1개: 제안 0.28에 지금 0.27·0.29 모두 change, 같은 값·0.005·0.0099 차이 keep, 제안 0·지금 0 keep·지금 0.01 change, 0.02~0.98 모든 눈금의 위·아래 한 눈금 change. 집중 14/14, AVS npm test 163/163, tsc 0, 공용 점검 OK.
