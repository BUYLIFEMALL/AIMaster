# MOV-M2-2-TRACK-UI — 영상 합치기 트랙별 소리 크기 제안 화면 (CC-MOVIE-01, 2026-11-25)

- 지시: Master msg_d621a37e7e46. 착수 전 보고 msg_336ea28b4e93, 점유 b412913ec. 고정 커밋 **e4a9cfc3d**(미배포).
- 파일: `lib/edit/trackLoudnessUi.ts`(새), `components/edit/TrackLoudnessPanel.tsx`(새), `components/edit/EditStudio.tsx`(연결 8줄: import·세대 state·불러오기/새로 만들기 때 세대+1·4단계 아래 패널), `tests/trackLoudnessUi.test.mjs`(새), `package.json` 시험 목록 한 줄. trackLoudness·trackDecode·공용·timeline·Composition·렌더·저장·DB·업로드·라이브러리·배포 0.

## 동작

- 4단계(배경음악) 아래 카드 「트랙별 소리 크기 맞추기 (선택)」. **「트랙 소리 재기」를 눌러야만** 측정(createTrackMeasureRunner). 화면 열기·편집·내보내기·불러오기 때 자동 측정·볼륨 변경 0. 측정 중 「취소」.
- 트랙 3줄(원음·내레이션·배경음악): 지금 %·제안 %·상태(바꿀 수 있음/그대로 좋음/보류+한국어 사유), 「트랙 하나씩 잰 값입니다. 최종 영상(섞인 소리)의 소리 크기가 아닙니다」, 볼륨 100% LUFS → 제안 볼륨에서 이 트랙만 LUFS, 피크 상한·100% 위 금지 표시, 배경음악 duck·페이드아웃 안내.
- 체크는 `isApplicable`(change·0~1 유한수·0.01 이상 차이)만 켜짐. 「선택한 트랙 적용」은 고른 것이 있을 때만 켜짐.
- 무효화: `trackSignature`(장면 순서·id·src·사진 여부·들리는 구간·내레이션 src·원음 켜짐·음악 src/duck/fadeOut·세 볼륨) + 세대(불러오기·새로 만들기 +1). 지문이 바뀌는 편집·새 측정 요청·세대 변경·탭 숨김(visibilitychange)·언마운트(취소) 때 제안·진행 중 측정을 버림. 재는 동안 편집이 바뀌면 결과를 버림. 자막 모양 같은 측정 무관 편집은 제안 유지.
- 적용(`applyTrackProposals`): 세대·지문·트랙별 지금 값(current)이 측정 때와 같을 때만, 고른 change 트랙의 `clipVolume`·`voiceVolume`·`music.volume`만 바꿈(장면 배열 등 나머지 그대로). 클릭 때 한 번, setProject 안에서 지금 프로젝트로 한 번 더 확인(다르면 그대로). 저장·복구·내보내기 코드는 그대로라 구형 저장/복구·기존 내보내기 보존.

## 검수

- 시험 `tests/trackLoudnessUi.test.mjs` 6개: 지문(측정 무관 편집은 그대로, 자르기·순서·원음·세 볼륨·duck·음악 제거·내레이션·src는 바뀜) · 적용(고른 change만, 세 볼륨만, 나머지 필드·객체 그대로, 원래 객체 불변, 고르지 않은 트랙 지금 값 보존) · 오래된 적용 0(세대·제안 없음·지문·볼륨 손 변경·current 불일치·고른 것 없음·keep만) · 적용 가능 판정 · 보류 사유 15종·배경음악 문구 한국어 · 정적 렌더(일반 조건 하위 프로세스: 처음엔 재기 버튼만, 트랙 단위 문구, label↔체크박스 연결, change만 체크 가능, 적용 버튼 꺼짐/켜짐). AVS `npm test` 178/178, tsc 0, eslint 경고 0.
- 브라우저(ego lite, 저장소 밖 scratchpad 확인 페이지 — 패널 + 브라우저가 만든 WAV blob, 실제 mediabunny 측정): 누르기 전 볼륨 그대로 → 재기 결과 원음 100→73%·내레이션 100→44%·배경음악 80→34%(모두 이 트랙만 -14.0 LUFS). 자르기 바꾸기 → 제안 지움·안내, 자막 모양 바꾸기 → 제안 유지, 불러오기(세대+1) → 지움, 탭 숨김 → 지움·안내, 측정 중 취소 → 목록 없음·「측정을 멈췄습니다」. 다섯 경우 모두 볼륨 그대로.
- 키보드: Enter로 재기 → Tab 순서 원음·내레이션·배경음악 체크박스(적용 버튼은 고르기 전 꺼져 건너뜀) → 배경음악 Space → Tab으로 「선택한 트랙 적용」 → Enter → music 0.8→0.34, 원음·내레이션·자르기·자막 그대로.
- 375: 처음엔 트랙 이름이 잘리고 배경음악 이름이 사라져, 좁은 화면에서 이름 줄을 꽉 채우고 숫자를 다음 줄로 내리게 고침(`w-full sm:w-auto sm:flex-1`) → 이름 전부 보임, 패널 오른쪽 311px·넘치는 요소 0. 1440: ego 창이 1309보다 넓어지지 않아 같은 페이지에 폭 1440 iframe으로 확인 — innerWidth 1440·scrollWidth 1440(가로 넘침 0), 이름과 숫자 한 줄.

## 미검증·남은 일

- 실제 로그인 화면(영상 합치기 실제 영상·내레이션·자료함 음악)에서의 확인은 Mac 독립 확인 때. 원음·내레이션 볼륨은 지금 화면에 칸이 없어 이 패널로만 바뀜(값은 패널에 지금 %로 표시).
- 배포 대기(미배포): AVS 이용권 안내, M1, 볼륨 칸, 트랙 계획, 디코드 모듈, 이 화면.
- 작업 중 사고 1건(정정 완료): 옛 결과 스크립트 오실행 → 62b49bf39(역할 파일 중복 줄)·점유 두 줄·msg_413260b805e1 오발송, 0fafcce9b·d8564c199·msg_ee50f49b65af로 정정.

비용: 없음.

## 적용 결과 안내·최신 세대 확인 (Master msg_4e4493153eac, 커밋 957bd70fa)

- 문제: 클릭 때 사전검사는 통과했는데 updater의 최신 편집 검사에서 실제 변경 0이 돼도 「바꿨습니다」가 나올 수 있었음. 또 updater가 클릭 때 세대 값을 써서, 같은 지문으로 복구된 새 세대를 놓칠 수 있었음.
- 고침: `makeApplyUpdater(m, selected, getGeneration)` — React가 실행하는 순간의 최신 프로젝트와 `getGeneration()`(EditStudio 세대 ref, 동기)로 applyTrackProposals를 다시 확인, 거절이면 cur 그대로(부작용 없음). 안내는 렌더 뒤 effect에서 `summarizeApply(before, after, m, selected)`로 실제로 제안 값으로 바뀐 트랙만 「…볼륨을 바꿨습니다」, 0개면 「편집이 바뀌어 적용하지 않았습니다(볼륨 변경 0). 다시 재 주세요」. EditStudio는 `loadGenRef` + `bumpLoadGen`(불러오기·새로 만들기)·`getGeneration` 전달.
- 문구: 「볼륨 100%에서 실측 … LUFS → 제안 볼륨에서 이 트랙만 약 … LUFS(계산 추정)」.
- 시험 새 3개 + 정적 렌더 문구 1줄: 같은 지문 + 새 복구 세대 → 거절·그대로·안내 0 / 클릭 뒤 끼어든 편집 → 거절·볼륨 그대로·안내 0, 정상은 keep 빼고 바뀐 트랙만 / 두 번 적용·updater 두 개 쌓임 → 두 번째 변경 0·결과는 한 번 적용과 같음. 집중 9/9, AVS `npm test` 181/181, tsc 0, eslint 0.
- 브라우저(ego lite 확인 페이지, 실제 mediabunny): 「실측 -11.3 LUFS → 약 -14.0 LUFS(계산 추정)」 표시, 원음·배경음악 골라 적용 → clipVolume 0.73·music 0.34·내레이션 그대로, 안내 「원음(넣은 영상 소리) · 배경음악 볼륨을 바꿨습니다」.
- 측정·렌더·저장·배포 0. 비용 없음.

## 적용 요청 연결(msg_608e7208252b, 커밋 797a763a0)

- 재현(Master, 957bd70fa): 복구 세대 1→2·원음이 마침 제안값 0.62인 복구 객체 → updater는 적용 0인데 summarizeApply(before, after)가 값만 비교해 [clip] 성공 안내. 다른 편집이 같은 값을 기록해도 같은 문제.
- 고침: `prepareApply(before, m, gen, selected, getGeneration)` — 클릭 때 next를 순수하게 미리 계산, updater는 `cur === before`(같은 객체)이고 `getGeneration() === m.gen`일 때만 그 next 객체를 돌려줌(아니면 cur, 부작용 0, 두 번 호출도 같은 next). 안내는 `applyOutcome(req, after)` — 렌더 뒤 지금 프로젝트가 이 요청의 next 객체일 때만 summarizeApply(before, next), 아니면 성공 0. makeApplyUpdater 삭제(패널은 prepareApply만 사용).
- 시험: 새 2개(Master 사례 세대 1→2 복구+0.62 → 적용 0·성공 0 / 같은 세대 다른 편집이 0.62 기록 → 성공 0 / 정상 선택은 keep 빼고 clip만 / 엄격 모드 두 번 호출 같은 next / 연속 적용 두 번째 요청은 music만·앞 요청으로 다시 세지 않음 / 적용 뒤 옛 제안은 준비 단계 거절) + 이전 3개를 prepareApply 기준으로 전환(같은 객체라도 세대가 다르면 그대로 추가). 고치기 전 새 시험은 함수 없음으로 실패 확인. 집중 11/11, AVS `npm test` 183/183, tsc 0, eslint 0.
- 측정·저장·렌더·발행·운영 호출·빌드·배포 0. 비용 없음.

## 중복 클릭(msg_0e4bc57f01ec, 커밋 e93564135)

- 재현(고치기 전, ego lite 확인 페이지·실제 mediabunny): 배경음악 고르고 같은 JS 작업에서 「선택한 트랙 적용」 click() 두 번 → music 0.8→0.34 바뀌었는데 안내 「편집이 바뀌어 적용하지 않았습니다(볼륨 변경 0)」. 두 번째 요청이 대기 정보(pending)를 덮어써 첫 요청 결과가 연결되지 않음.
- 고침(TrackLoudnessPanel.tsx 2줄): apply 맨 앞 `if (pending.current) return;` — 앞 요청 결과를 기다리는 동안 들어온 적용은 무시. 적용 로직·순수 함수·EditStudio 변경 0.
- 고친 뒤 같은 절차: music 0.34, 안내 「배경음악 볼륨을 바꿨습니다」. 이어서 다시 재고 원음만 적용(다음 독립 요청) → clipVolume 0.73, 안내 「원음(넣은 영상 소리) 볼륨을 바꿨습니다」. AVS `npm test` 183/183, tsc 0, eslint 0(집중 시험 변경 없음 — 같은 작업 두 번 클릭은 상태를 가진 화면 경로라 브라우저 증거로 확인).
- 운영·실제 미디어·저장·발행·빌드·배포 0. 비용 없음.

## 맥미니 독립 재검수 회수 (2026-11-26, Codex(Video))

- MOV-M2-2-TRACK-UI-DUP 맥미니(`CX-QA-01`) 독립 패널 검수 통과 `msg_bce9a5d06465`, Master 수락은 [총괄 플랜](../../docs/MASTER_DEVELOPMENT_PLAN_20261116.md)에 기록됐다. 제품 고정 SHA `e93564135af3bd4c383f5a58996556dd47c9cda2`(패널 한 파일 2줄), 담당 보고 `msg_21701587ef98`, 제품 점유 해제 `4cc977257`.
- 같은 JS 작업에서 「선택한 트랙 적용」을 두 번 호출했을 때 프로젝트 갱신 1회, 배경음악 0.57→0.31 및 성공 안내 유지. 다시 측정한 뒤 내레이션만 0.48로 바뀌었으며 앞서 적용한 배경음악과 다른 편집값은 유지됐다.
- 실제 로그인 화면에서 영상·내레이션·자료함 음악 측정·적용·저장·복구는 미검수다. 이 후보는 승인된 다음 AVS 배포 묶음에 대기한다.
