# MOV-M2-2-AVS-READ — AI 영상 스튜디오 「영상 합치기」 트랙별 소리 크기 읽기 준비 (CC-MOVIE-01, 2026-11-25)

- 지시: Master msg_3b2f9337ae7c. 읽기만 — 제품 편집·공용 등록·사본·실제 렌더·빌드·운영·배포 0.
- 대상: `ai-video-studio` v1.38 작업 폴더(`lib/edit/timeline.ts`, `components/edit/Composition.tsx`, `components/edit/EditStudio.tsx`).

## 1. 세 트랙이 지금 어떻게 섞이나

| 트랙 | 주소(상태) | 지금 있는 볼륨 상태 | 렌더(`Composition.tsx`) |
|---|---|---|---|
| 영상 원음 | 장면 `clip.src` — 회원이 넣은 파일·갤러리 영상을 내려받아 만든 `blob:` 주소 | **켜기·끄기 하나**(`project.clipAudio`, 모든 장면 공통), 볼륨 값 없음 | 85줄 `<Video … muted={!project.clipAudio}>` |
| 내레이션 | 장면 `clip.voice.src`(해설 받아쓰기·「해설 넣기」 결과) | **없음**(항상 원래 크기) | 88줄 `<Audio src={seg.clip.voice.src} />` |
| 배경음악 | `project.music.src` — 「내 자료함」(`library`)·AI 음악 스튜디오(`ams`)·내 PC(`local`) 모두 내려받아 만든 `blob:` 주소 | **볼륨 0~1**(`music.volume`, 기본 0.8) + 끝 페이드아웃 + 내레이션 구간 자동 줄이기(`duck`) | 110줄 `<Audio volume={(f) => musicVolume(f, …, music.volume, …, ducks)}>` |

- 세 트랙은 Remotion `renderMediaOnWeb`이 안에서 섞는다 → 최종 혼합 버퍼에 손댈 수 없음(플랜 §0 정정 2와 같음). 그래서 M2-2는 **트랙마다 따로 재고, 볼륨 값만 바꾸는 방식**이다.
- 저장 형식: `SavedClip`·`SavedProject.music`(`timeline.ts` 335~400줄). 원음·내레이션 볼륨 칸은 지금 저장 형식에 없다.

## 2. 안전하게 재는 지점

- **어디서**: 「영상 합치기」 화면(`EditStudio.tsx`)에서 회원이 「소리 크기 맞추기 제안」 버튼을 누를 때만. 렌더·미리보기(`Player`)·시간표 코드는 건드리지 않는다.
- **무엇을**: 각 트랙 주소가 이미 브라우저 안 `blob:`이므로 `fetch(blob:)` → `OfflineAudioContext.decodeAudioData`로 소리만 풀어 원스톱 기준 공용 `browser-loudness`의 `measureLoudness`로 잰다. 네트워크·서버 호출 0. 긴 영상 원음은 `mediabunny`(AVS가 이미 씀, 스킬 `remotion-multimedia`)로 오디오 트랙만 꺼내는 쪽이 메모리에 낫다 — 구현 플랜에서 둘 중 확정.
- **범위**: 원음은 장면마다 `trimStart~trimEnd` 구간만(실제로 들리는 부분), 내레이션·배경음악은 파일 전체.
- **건너뛰기(권한 없음·미다운로드)**: `src`가 없거나 `blob:`이 아님, `fetch` 실패(만료된 서명 주소·403), 디코드 실패(소리 트랙 없는 영상), 측정 불가(`unmeasurable`)면 그 트랙은 「측정 못 함」으로 표시하고 볼륨을 바꾸지 않는다. 원음이 꺼져 있으면(`clipAudio=false`) 원음은 재지 않는다.

## 3. 회원이 명시적으로 적용

- 측정 결과는 **제안만** 보여 주고(트랙별 통합 LUFS·샘플 피크·제안 볼륨), 회원이 「적용」을 눌러야 바뀐다. 자동 적용 없음. 「되돌리기」는 적용 전 값으로.
- 적용 대상:
  - 배경음악: 기존 `music.volume` 슬라이더 값을 그대로 바꿈(새 상태 0). duck·페이드아웃은 그대로라 실제 혼합 크기는 내레이션 구간에서 더 작다 — 제안 문구에 밝힘.
  - 내레이션·원음: 지금 볼륨 상태가 없어 **새 값이 필요**(예: `project.voiceVolume`, `project.clipVolume`, 0~1, 기본 1 — 저장 형식에 선택 칸으로 추가, 없으면 1이라 기존 프로젝트 그대로). 렌더에는 `<Audio volume={voiceVolume}>`·`<Video volume={clipVolume}>` 한 줄씩. → **기존 상태 재사용만으로는 배경음악만 가능**하므로, 두 칸을 추가할지 Master 확정 필요(대안: 1단계는 배경음악 하나만, 원음·내레이션은 측정값 표시만).
- 볼륨 값은 0~1(키우기 없음, Remotion 볼륨은 1 위로 키울 수 없음) → 목표보다 작은 트랙은 키우지 못하고 「다른 트랙을 줄여 맞춤」 또는 「작음」 표시. 피크 상한은 각 트랙 샘플 피크 기준.

## 4. 보존 조건

| 조건 | 방법 |
|---|---|
| 미리보기·렌더가 같은 값 | 미리보기 `Player`와 렌더가 같은 `Composition` + 같은 `project` 상태를 씀 → 볼륨 값만 바뀌면 둘 다 같이 바뀜 |
| 시간표 불변 | 볼륨 값만 바꿈(장면 길이·자르기·자막 시각·duck 구간 계산 불변) |
| 렌더러 불변 | `renderMediaOnWeb`·인코더 설정 0 변경 |
| 기존 프로젝트 | 새 칸이 없으면 1(지금과 같음), 측정 버튼을 안 누르면 아무것도 안 바뀜 |
| 측정은 읽기만 | 트랙 파일을 바꾸지 않음(사본·재인코딩 없음), 서버·DB 0 |

## 5. 다음 구현 조건(제안)

- 파일: 공용 `browser-loudness` 사본 `ai-video-studio/lib/audio/loudness.ts`(원스톱 기준, `check-shared-modules.mjs` 등록) · 새 `lib/edit/trackLoudness.ts`(순수: 트랙 목록·건너뛰기 판정·제안 볼륨 계산) · `EditStudio.tsx`(버튼·제안 표·적용/되돌리기) · (확정 시) `timeline.ts` 저장 칸 2개·`Composition.tsx` 볼륨 두 줄.
- 시험: 건너뛰기 6가지(없음·blob 아님·fetch 실패·디코드 실패·측정 불가·원음 꺼짐), 제안 볼륨(0~1 범위·키우기 없음·피크), 저장 칸 없는 옛 프로젝트 = 1, 적용/되돌리기.
- Master 확정 필요: 원음·내레이션 볼륨 칸 2개 추가 여부(또는 1단계 배경음악만).

비용: 없음.
