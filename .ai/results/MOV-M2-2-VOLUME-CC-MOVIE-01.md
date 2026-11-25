# MOV-M2-2-VOLUME — AI 영상 스튜디오 원음·내레이션 볼륨 호환 연결 (CC-MOVIE-01, 2026-11-25)

- 지시: Master msg_f05940c69a35(시도 1) + 복구 한 곳 추가 승인 msg_7c46537a23a3. 0번 고지 0, 미커밋 0, 점유 8ea505b5f(+ 추가 경로).
- 경로 밖 사전 보고(msg_a6ed32845b2d): 저장본 불러오기(`EditStudio.tsx` 517줄)가 칸을 골라 다시 만들어, 두 칸을 넣지 않으면 저장은 되고 복구가 안 됨.

## 바꾼 것

| 파일 | 내용 |
|---|---|
| `lib/edit/timeline.ts` | `EditProject.clipVolume?`·`voiceVolume?`(0~1, 없으면 1), `normalizeVolume()`, `SavedProject` 선택 칸 2개, `toSaved`·`sanitizeSaved`에서 정규화 |
| `components/edit/Composition.tsx` | 원음 `<Video muted={!project.clipAudio} volume={normalizeVolume(project.clipVolume)}>`, 내레이션 `<Audio volume={normalizeVolume(project.voiceVolume)}>`, 불러오기 1개 |
| `components/edit/EditStudio.tsx` | 저장 프로젝트 재구성 `setProject({…, clipVolume: saved.clipVolume, voiceVolume: saved.voiceVolume, …})` 한 곳만 |
| `tests/editVolume.test.mjs`(새), `package.json` 시험 목록 한 줄 | 아래 9개 |

## 규칙

- 유한한 수는 0~1로 자름(명시 0 보존, -3 → 0, 1.7 → 1), 숫자 아님·NaN·Infinity·없음 → 1(옛 프로젝트와 같은 크기). 키우기 없음(1 위 없음).
- 원음 끔(`clipAudio=false`)은 그대로 소리 없음 — 볼륨 값은 저장만 됨. 흐림 배경 영상은 늘 소리 끔.
- 배경음악 `music.volume`·duck·페이드아웃·`musicVolume` 계산은 변경 0.
- 미리보기 `Player`(EditStudio 1026줄)와 렌더 `renderMediaOnWeb`(595줄)가 같은 `EditComposition`·같은 `project` → 같은 볼륨.
- 볼륨은 장면 길이·자르기·자막 시각·duck 구간 계산에 쓰이지 않음 → 시간표 불변.

## 시험(새 9개)

정규화(0~1·명시 0·범위 밖·숫자 아님 8가지) · 저장(두 칸, 없으면 1) · 서버 정리 왕복(옛 저장본·잘못된 값 1, 명시 0 보존) · 원음 끔·배경음악 설정 유지 · 시간표 불변(layout·totalSeconds·duckRanges 같음) · Composition 연결(원음 muted+volume, 내레이션 volume, 배경음악 기존 식, 흐림 영상 소리 끔) · EditStudio 불러오기 한 곳(clipVolume 등장 2번 = 그 줄만) · 불러오기·저장 교차(명시 0 유지, 옛 값·잘못된 값 1, -3 → 0, 두 번 왕복 0.45·0.8 그대로) · 미리보기·렌더 같은 구성.
결과: 집중(editVolume 9 + timeline 21) 30/30, 영상 스튜디오 `npm test` 149/149, tsc 0.

## 범위 밖(그대로)

소리 측정, 볼륨 조절 화면(UI), 공용 `browser-loudness` 사본 등록, 실제 렌더, 빌드·배포. 회원에게 바뀌는 것은 아직 없음(조절 화면이 없어 값은 기본 1). 비용 없음.
