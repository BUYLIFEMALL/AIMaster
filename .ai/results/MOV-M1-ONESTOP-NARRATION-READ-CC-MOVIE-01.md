# MOV-M1-ONESTOP-NARRATION-READ — 원스톱 내레이션 시간 흐름 읽기 검토 (CC-MOVIE-01, 2026-11-25)

- 지시: Master `msg_bcfde2dec84b`(원스톱 M1 사본을 위한 읽기 검토). 구현·사본 반영·M2·배포 범위 밖. 코드 변경 0.
- 대상: `shorts-onestop-studio` v1.61 작업 폴더 코드.

## 0. 플랜 전제 정정

- 플랜(`docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md` §0·§1 M1)에 적은 「원스톱에 올린 내 내레이션 파일(`RenderView.tsx` 188줄)」은 **배경음악 올리기**(`uploadBgm`, `/api/media/bgm`)였다. 원스톱에는 회원이 녹음하거나 올린 내레이션 파일을 쓰는 경로가 없다(`getUserMedia`·`MediaRecorder` 0건). 내레이션은 **장면마다 음성 합성(TTS)으로 만든 조각**뿐이다.
- 따라서 원스톱 M1의 대상은 「장면별 TTS 조각 안의 긴 쉼」이다.

## 1. 내레이션이 전달되는 경로

| 단계 | 파일·위치 | 하는 일 | 기준 시각 |
|---|---|---|---|
| 만들기 | `src/lib/freeVoice.ts` `sceneVoice()` | 무료 음성은 브라우저 합성 → WAV를 `/api/media/voice-upload`로 본인 폴더에, 그 밖은 `/api/ai/tts`(회원 본인 키) | — |
| 저장 | `src/lib/pipeline.ts` 87줄 `withVoice(... { path, dur: await measureAudio(r.src), text, words })` | 장면 음성 = `Voice { path, dur, text, words?, free? }`(`src/lib/script.ts` 41줄). `dur`은 **파일 전체 길이를 잰 값**, `words[i]`는 i번째 낱말이 **음성 파일 안에서** 시작하는 초 | 파일 시각 |
| 장면 길이 | `src/lib/render/scene.ts` 64~74줄 `timeline()` | 장면 길이 = `LEAD(0.25) + dur + 0.5`(최소 길이 보정), 장면 시작은 앞 장면 길이의 합 | 영상 시각 |
| 자막 | `scene.ts` `drawCaption()` · `src/lib/voice.ts` `activeWord()` | 낱말 시각이 있으면 `words`, 없으면 글자 수 비율로 `voiceDur`에 나눔. 화면 시각 → 파일 시각 = `t - seg.start - LEAD` | 파일 시각 |
| 미리보기 | `src/components/ui/useAudio.ts` 42~49줄 | 같은 `timeline()`으로 장면을 찾고 `audio.currentTime = t - seg.start - LEAD`, `target < voice.dur`일 때만 재생 | 파일 시각 |
| 최종 영상 | `src/lib/render/export.ts` 61줄 → `src/lib/render/mp4Encoder.ts` `mixVoiceAndBgm()` | 각 음성 파일을 **통째로 디코드**해 `at = seg.start + LEAD`에 놓고, 배경음악 줄이기는 `at ~ at + dur` | 파일 시각 |
| 사용처 | `RenderView.tsx` 258줄, `PlanView.tsx` 122줄(`exportMp4`), `DesignView`·`ScenesView`(`timeline`) | 모두 위 함수를 공유 | — |

## 2. 동기화가 지켜지는 조건 (불변식)

1. 모든 소비자(장면 길이·자막·미리보기·혼합)는 **「음성 파일 = 그 장면 목소리 전체」, `dur` = 그 파일 길이, `words` = 그 파일 기준 시각**이라고 가정한다.
2. 그러므로 쉼을 줄이려면 **재생 중에 건너뛰는 방식이 아니라, 쉼을 뺀 새 음성 파일을 만들어 `Voice`를 바꿔 끼우는 방식**이어야 한다. 이때 `path`(새 파일), `dur`(새 파일을 다시 잼), `words`(지운 쉼만큼 앞당김)를 함께 바꾸면 장면 길이·자막·미리보기·최종 영상은 **코드 수정 없이** 그대로 맞는다.
3. 바꿔 끼우는 지점은 한 곳이 적당하다: `pipeline.ts` 87줄에서 `withVoice` 직전(새로 만든 음성에만), 또는 렌더·음성 화면의 선택 버튼(이미 만든 음성에 적용). 미리보기·인코더·자막 코드는 건드리지 않는다.

## 3. 선택 적용 시 파일 범위(구현할 때)

| 파일 | 내용 |
|---|---|
| `src/lib/silenceTrim.ts`(사본) | 공용 `browser-silence-trim` 그대로(`check-shared-modules.mjs` copies에 추가, `--sync`) |
| `src/lib/voiceTrim.ts`(새, 순수 함수 위주) | 소리 배열에서 쉼 구간 찾기 → 잘라 붙이기 → 지운 구간 목록으로 `words` 다시 계산(`remapWords`) → WAV 만들기 |
| `src/lib/pipeline.ts` 87줄 근처 | 설정이 켜져 있을 때만 새 음성에 적용(기본 끔) |
| `src/lib/voice.ts` `AudioSettings`·`normalizeAudio` | `trimPauses?: { on, minSilence, keepGap }` 기본 끔 |
| `RenderView.tsx` 음성 설정 칸 | 「목소리 안 긴 쉼 줄이기」 체크(드문 설정은 접기) |
| `/api/media/voice-upload` | 그대로 재사용(WAV 10MB 이하, 본인 폴더 `<user_id>/voice/`, 30일 정리 경로 같음) |
| 시험 `tests/voiceTrim.test.mjs` | 아래 §4 |

## 4. 검수 조건

1. 끄면 기존과 완전히 같음(설정 없음·꺼짐 → `Voice` 값 변화 0, 기존 시험 그대로 통과).
2. `remapWords`: 지운 쉼 앞의 낱말은 그대로, 뒤의 낱말은 지운 길이만큼 앞당김, 결과는 오름차순이고 모두 `0 ≤ start < 새 dur`.
3. 새 `dur` = 잘라 붙인 소리 길이(±10ms), 장면 길이 = `LEAD + 새 dur + 0.5`로 줄어듦.
4. 미리보기 탐색 값 `t - seg.start - LEAD`가 새 `dur` 안에 있고, 자막 낱말 강조가 목소리와 어긋나지 않음(낱말 시각 있는 경우·없는 경우 둘 다).
5. 최종 MP4: 배경음악 줄이기 구간이 새 `dur`에 맞음, 장면 전환 시각이 미리보기와 같음.
6. 무료 음성(브라우저 WAV)·서버 TTS(형식 다름) 둘 다, 음성 없는 장면은 그대로, 「다시 만들기(remake)」 뒤에도 설정대로.
7. 새 파일 크기가 업로드 한도(WAV 10MB) 안.

## 5. 판단 자료 (Master 확정용)

- **효과는 작을 가능성이 크다**: 장면 사이 간격은 소리 쉼이 아니라 `timeline()`의 고정값(`LEAD 0.25 + 0.5`)이 만든다. TTS 조각 안에 1.2초 넘는 쉼은 드물다(문장 끝 쉼 정도). 0.2~0.5초 기준이면 줄어드는 길이가 생기지만 말이 빨라 보일 위험도 있다.
- 그래서 구현 전에 **실제 효과부터 재는 것**을 추천한다: 시험 계정에 이미 있는 원스톱 음성 몇 개(읽기만)를 내 PC에서 `findSilences`로 재서 장면당 줄어드는 초를 표로 확인(비용 0, 운영 쓰기 0).
- 효과가 작으면 원스톱 사본은 보류하고, 실제 녹음이 들어가는 다른 후보(플랜 §3: AI 인플루언서 본인 녹음 등)를 각 담당 몫으로 남기는 편이 낫다. 함께 쓸 만한 대안: 장면 사이 고정 간격(`+0.5`)을 회원이 고르게 하는 것 — 소리를 자르지 않고 `timeline()` 한 곳만 바꾸면 돼 위험이 더 작다(이번 범위 밖, 판단 자료로만).

비용: 없음. 코드·DB·빌드·배포 0.
