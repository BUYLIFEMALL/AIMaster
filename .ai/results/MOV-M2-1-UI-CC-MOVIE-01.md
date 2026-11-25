# MOV-M2-1-UI — 원스톱 소리 크기 맞춤 화면 옵션과 결과 표시 (CC-MOVIE-01, 2026-11-25)

- 지시: Master msg_4c16ea7de09c(시도 1, 기준 84bb7de66) + 표시용 순수 함수 승인·재측정 보정 msg_0821ab7186d3. 0번 고지 0, 미커밋 0, 점유 5b7ad8361(+ 추가 경로).
- 경로 밖 사전 보고(msg_e09b554ac7c0): 표시값을 시험하려면 불러오기가 필요 없는 `loudness.ts`에 순수 함수 1개가 필요(이유는 MOV-M2-1-EXPORT와 같음).

## 바꾼 것

| 파일 | 내용 |
|---|---|
| `src/lib/audio/loudness.ts` | `loudnessReport(stage, setting, buffer)` + `LoudnessReport` 타입. 측정·배율·기존 함수 변경 0 |
| `src/lib/render/export.ts` | 선택 콜백 `onLoudness`. `withSfx` 뒤 `const loudStage = applyLoudnessToBuffer(audio, loudSetting)` → `if (o.onLoudness) o.onLoudness(loudnessReport(loudStage, loudSetting, audio))`. 반환 `Promise<Blob>` 그대로 |
| `src/components/views/RenderView.tsx` | ③ 「🔊 완성 영상 소리 크기 맞추기」 체크(기본 끔, `audio.loudness` 대본 저장·복구) + 켜면 목표 -24~-8 LUFS 슬라이더(기본 -14)·안내 / ④ 완성 카드 결과 한 줄 |
| `tests/loudnessExport.test.ts` | 표시값·구조 시험 추가 |

## 표시값 규칙

- 꺼짐·버퍼 없음 → 표시 없음(null). 측정 불가(무음·0.4초 미만·지원 밖) → 「측정 불가(이유) — 소리는 그대로」.
- **배율을 실제로 적용했으면 조정 뒤 버퍼를 다시 잼**(Master 보정): 측정값 + dB는 키운 뒤 -70 LUFS 절대 게이트를 새로 넘는 구간이 생기면 틀림. 사례(시험): 앞 2초 -62 dBFS·뒤 2초 -69 dBFS 모노 → 처음 -65.28 LUFS, +12 dB(최대 상한) → 측정값+dB -53.28 / **다시 잰 값 -55.23**(약 2 LU 차이).
- 배율 1(적용 안 함) → 다시 재지 않고 기존 측정 사용(표본 읽기 추가 0, 시험으로 확인).
- 문구: 「🔊 소리 크기(인코딩 전 최종 혼합 기준): 통합 -14.0 LUFS · 샘플 피크 -x dBFS」 — MP4 실측이 아님을 밝힘. 상한으로 못 미치면 실제 값 + 사유(샘플 피크 -1 dBFS / 최대 +12 dB).
- 표시 시점: `makeMp4` 시작 때 이전 파일 지움 → 이번 내보내기 지역 변수에만 결과 → **Blob 성공 때만** `file`과 함께 저장·표시. 멈춤·실패는 결과 없음(옛 결과와 섞이지 않음).
- 묶음(`PlanView`): 콜백 없이 그대로 → 표시값 계산·추가 측정 0, 설정이 켜져 있으면 맞춤만 적용.

## 시험

- 새 7개: 표시값 null(꺼짐·버퍼 없음) · 측정 불가 이유(무음·짧음·3채널) · 조정 뒤 값 = 다시 잰 값(목표 도달) · 상한 사유와 실제 값(피크·최대) · **절대 게이트 사례 다시 잰 값 ≠ 측정값+dB** · **배율 1이면 다시 안 읽음** · RenderView 구조(켜기·목표 범위·결과 문구에 「인코딩 전 최종 혼합 기준」·MP4 실측처럼 쓰지 않음·이전 파일 지움 → 지역 변수 → 성공 Blob에만 묶음). export.ts 구조 시험은 콜백 있을 때만 계산하도록 갱신.
- 결과: 집중(측정 16 + 연결·표시 18) 34/34, 원스톱 `npm test` 161/161, tsc 0.
- 처음 RenderView 구조 시험 1건이 내 코드 주석의 「MP4 실측 아님」 글자를 잡아 실패 → 회원에게 보이는 `loudnessLine` 함수 안만 검사하도록 시험을 좁힘(화면 코드 변경 없음).

## Admin 기록

- MOV-ONESTOP-AUDIO-ADMIN NOT_RUN(msg_aab161869133): 시험 대본 음성 0/5, 무료 음성 업로드·MP4 사용 기록이 운영 쓰기라 미실행. Master 「재배정 없이 기록」 → `docs/roles/video.md` 최근 완료에 기록.

## 범위 밖(그대로)

`mp4Encoder.ts`, `useAudio.ts`(미리보기), 장면, 측정·배율 알고리즘, AVS, 사본·등록부, 새 로더, 실제 렌더, 운영, 빌드·배포. 비용 없음.
