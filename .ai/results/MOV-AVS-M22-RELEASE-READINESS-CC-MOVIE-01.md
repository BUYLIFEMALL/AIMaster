# AVS M2-2 배포 전 준비 정리 (읽기 전용)

2026-11-27 · Claude-video `CC-MOVIE-01` · 배정 Master `msg_9d19d799f6d9` · 점유 `b3432053b`.
이번 정리는 읽기만 했다. 공식 배포, 별칭 재연결, 운영 쓰기, 자료 변경은 하지 않았다.

## 1. 배포 후보

| 항목 | 값 |
| --- | --- |
| 기준 | 운영 v1.38 배포 기록 커밋 `2cad0a4e19ce26e71cdd504393ab677cf560ac84`의 `ai-video-studio` 트리 `bc08f93010039cd3c60768952f33f85ecb260de8` |
| 얹은 것 | `e93564135af3bd4c383f5a58996556dd47c9cda2`의 M2-2 8경로 blob(아래 표) |
| 린트 보정 | `lib/audio/loudness.ts` 74줄 `let f0, G, Q` → `let f0, Q` + `const G`(값·동작 동일). blob `baae554b` → `4733b92fb71239063d0dc131d737b60e348ac2e8` |
| 최종 후보 앱 트리 | `ab3fdebdf80e4b8ec4d5ac51cd65010c31d401dc`(Master 수락 `msg_20078bd4b26b`, 이전 `8fec16cc`는 린트 오류로 빌드 실패) |
| 후보 배포 | `dpl_9GFkJmwDUa7gg19eRkVxBAT4KZ1T` · `ai-video-studio-lh0hunx44-buylife.vercel.app` · production 대상·도메인 미연결(`--prod --skip-domain`) · Ready |
| 실패 배포 | `H4ByNSSn8xDo5q8pMSj9svbzNgpM`(트리 `8fec16cc`, `next build` 린트 `prefer-const`) |
| 로컬 확인 | 같은 트리로 로컬 `next build` 통과, `npm test` 122/122 |
| 화면 표시 버전 | 후보의 `lib/version.ts`는 v1.38 그대로. 버전 올리기는 아래 4절 |

| 경로 | 후보 blob |
| --- | --- |
| `components/edit/Composition.tsx` | `5055e4c38c66a7121cdbf4b0d7e45429fe11a994` |
| `components/edit/EditStudio.tsx` | `a99ff26fc19689f66a075e9966d8fd82bd61a703` |
| `components/edit/TrackLoudnessPanel.tsx`(신규) | `f6ed4af3c40fc7bd41f0fe21f265b030fa13f118` |
| `lib/audio/loudness.ts`(신규, 린트 보정) | `4733b92fb71239063d0dc131d737b60e348ac2e8` |
| `lib/edit/timeline.ts` | `19f624eb7038a5b6d555c5fbe7a5463b209f1c60` |
| `lib/edit/trackDecode.ts`(신규) | `f3c1fd3c5049c6e5d42e5cc064e2d4e0bc09d8f8` |
| `lib/edit/trackLoudness.ts`(신규) | `c3d1d13970202a9356f1d4c1d73236e8a0ddf58f` |
| `lib/edit/trackLoudnessUi.ts`(신규) | `a14f933a9fa64ce5d2ea6582340deadc49ab4ba9` |

## 2. 공유 저장소와의 차이(중요)

- **공유 HEAD(`c3f31c01e`)의 `ai-video-studio/lib/audio/loudness.ts`는 아직 린트 오류 blob `baae554b`다.** 공유 HEAD에서 그대로 빌드하면 같은 `prefer-const` 실패가 난다. 공식 배포 전에 공유 코드에도 같은 한 줄 보정이 필요하다(공유 제품 편집, 별도 승인).
- 공유 HEAD와 후보 트리는 17경로가 다르다. 후보에서 일부러 뺀 미배포 범위: 이용권 안내(`app/merge-access/` 2개·`lib/access.ts`·`lib/edit/mergeAccessNotice.ts`), 무음 자르기 M1(`components/clip/ClipStudio.tsx`·`lib/clip/{clipPlan,silenceTrim}.ts`), 안내 화면 `app/(dashboard)/guide/page.tsx`, `package.json`, `docs/IMPROVEMENTS.md`, 시험 7개. 공식 배포를 후보 트리로 할지, 공유 HEAD 전체(다른 미배포 포함)로 할지는 Master·주인님 결정.

## 3. 복귀 지문(되돌릴 곳)

- 현재 공식 별칭 `ai-video-studio.buylife.xyz` → `dpl_DJdn1HC73Uhf5XmcZvugRAb9Go5M`(`ai-video-studio-6okspetxt-buylife.vercel.app`, v1.38, Ready). 운영 원본 185개 지문 묶음 SHA-256 `83bfa430eede2ff38807183a1f2404853c75f5630d5dd0486f98f612a353a053`([운영 원본 대조](MOV-M2-2-AVS-RELEASE-SCOPE-CC-MOVIE-01.md)).
- 문제 시 `vercel promote dpl_DJdn1HC73Uhf5XmcZvugRAb9Go5M` 또는 별칭 재지정으로 되돌린다(그 자체가 운영 변경이라 실행 전 승인).

## 4. 실제 검수 근거(후보 화면, 시험 계정)

임시 별칭 `avs-m22-qa.buylife.xyz`를 두 회차 연결했다가 모두 제거했다(제거 뒤 404, 별칭 목록 0). 미들웨어가 `*.vercel.app` 화면 요청을 공식 도메인으로 308 하므로 후보 주소만으로는 화면 검수가 안 된다.

| 회차 | 자료 | 확인한 것 | 증거 |
| --- | --- | --- | --- |
| 1 | 내 PC 합성 영상 6초(-47.8 LUFS)·배경음악 8초(-30.1 LUFS), 원음 켬 | 측정값이 ffmpeg와 일치, 원음 100%「그대로」, 배경음악 80→100% 적용, 저장 POST 1(새 행 `64ee5c77-2b58-424e-a2de-0e9c6ea6a1b2`, `music.volume` 1), 같은 ID 재열기 GET 1 — 내 PC 파일은 「다시 넣어 주세요」 안내라 화면 음량 재표시는 불가 | `D:/avs-m22-evidence-claudevideo/01~05.png` |
| 2 | 갤러리 클립 `711bc1a6`(Gemini Omni Flash 5초)·자료함 Suno 곡(library), 원음 꺼짐 | 배경음악 -14.5 LUFS 80→100% 제안, DOM 클릭으로 선택 1회(적용 안 됨)·적용 연속 2회(1회만 반영, 안내 1회), 저장 insert 1(새 행 `a2ea6703-436a-448c-973d-294522993ac5`), 새로 시작 → 같은 ID 재열기에서 제목·클립·곡·**음량 100% 화면 복원**, 같은 ID update 1(행 수 유지, updated > created), 편집 폴더 Storage 0 | `D:/avs-m22-evidence-claudevideo/r2-01~05.png` |

공통: 시험 계정 `buylifemall@naver.com`(주인님 직접 로그인), 시작 전 running 0, 업로드 0, 생성·음성·번역 호출 0. 시험 편집 2개는 시험 계정 자료로 보존.

## 5. 남은 조건

1. 미검증: 사람 마우스 실제 더블클릭(이번은 DOM 이벤트 연속 2회), 원음+배경음악 2트랙 동시 적용, 내레이션 트랙.
2. ego 입력 특이점: ego `click`으로 선택 칸을 누르면 적용까지 반영되는 현상 2회(DOM 클릭에서는 재현 안 됨) — 제품 결함으로 보지 않으나 원인 미확정.
3. 공유 코드 린트 한 줄 보정(2절) — 공식 배포 전 필수.
4. 공식 배포 시: 버전 v1.38 → v1.39(`lib/version.ts`·`package.json`·DB `programs.version`), 빌드 1회(비용, 주인님 승인), 배포 범위 결정(후보 트리 / 공유 HEAD 전체), 배포 뒤 공식 도메인 `/edit` 화면 재확인과 복귀 지문 보관.
5. 정리 대상: 후보 배포 `dpl_9GFk…`·실패 배포 `H4ByNSSn…`는 공식 배포가 끝난 뒤 남길지 Master 판단. 격리 폴더 `D:/avs-m22-cand-claudevideo`·`D:/avs-m22-fixcheck-claudevideo`(node_modules 정션 — 지울 때 정션 먼저 해제)·증거 폴더 `D:/avs-m22-evidence-claudevideo`.

## 6. 비용

빌드 누적 2회(실패 1, 성공 1, 주인님 승인 안). 임시 별칭 연결·제거 비용 없음. DB 쓰기는 시험 계정 편집 insert 2·update 1. 외부 유료 호출 0.

## 7. 운영 배포 v1.39와 운영 재검수 (2026-11-28)

- 배포: 주인님 채팅 「AVS M2-2 배포 승인」, Master 순번 `msg_80ba65b33182`. 범위는 공유 HEAD 전체(버전 `c9effb37b`, 트리 `10d7e476`). 격리 폴더 시험 183/183·tsc 0·`next build` 통과 → 빌드 1회 `dpl_6yvnrDTPuBGJPXQ4KWpqoA2hHbdC`(`ai-video-studio-ksk0s3q3r`) Ready·공식 별칭 연결·DB v1.39. 복귀 기준은 v1.38 `dpl_DJdn1HC73Uhf5XmcZvugRAb9Go5M`.
- 두 트랙(무비용, Master `msg_6d7aa476c6d2`): 갤러리 Veo+Omni는 원음 「소리 트랙이 없는 파일」 보류, 립싱크 원음 -18.7 LUFS 그대로 좋음(100% 위로 안 키움). 내 PC `loud-6s.mp4`(ffmpeg -11.8 LUFS)+Suno 곡 → 원음 -11.8 LUFS(일치)→77%, 배경음악 -14.5 LUFS 80→100%, 두 칸 적용 1회 → 다시 재기 77%·100%. 저장 `75d9c029`(clipVolume 0.77·music.volume 1) → 새로 시작 → 불러오기에서 볼륨 복원.
- 내레이션(유료 1회, 주인님 「둘 다 진행」·Master `msg_964e936030ca`): Gemini 3.8 Flash-Lite TTS 20자 3.4초 → 내레이션 트랙 -15.3 LUFS(ffmpeg 일치) 그대로 좋음, 원음 꺼짐·배경음악 없음 보류 표시. 음성은 저장소에 남지 않음(응답으로만 받음), 편집은 저장하지 않음.
- 무음 자르기 M1 실제 렌더(유료 각 1회): 내 PC 합성 `silence-talk.mp4` 44.9초(Windows 음성, 긴 쉼 5곳 2.4~3.1초) → 받아쓰기 Gemini 3.5 Flash Lite(43초, 9문장)·구간 고르기 Claude Haiku 5.5(후보 2) → 화면 「무음 5곳」, 0:01~0:33 구간 22초·장면 6개. 남길 쉼 0.1초로 바꾸면 21.2초, 줄일 쉼은 최대 1.2초로 맞춰짐, 기본값 복귀. 브라우저 렌더 22.0초·720×1280·h264/aac, ffmpeg로 긴 쉼 0곳(남은 0.87초는 원본 0.86초 쉼, 기준 1.2초 아래).
- 정리·자료 변화: 저장소 `ai-video-studio/<시험계정>/clip/` 임시 파일 0, `avs_edits` 4→5(두 트랙 저장 1행), `avs_generations` 27·`member_assets` 220 그대로, 갤러리 저장 0. 사용 기록 `edit_save` 1·`edit_voice` 1·`clip_transcribe` 1·`clip_pick` 1. 증거 `D:/avs-m22-evidence-claudevideo/v139-*.png`·`v139-m1-render.mp4`.
- 아직 안 한 것: 사람 마우스 실제 더블클릭, 내레이션이 목표보다 큰 경우의 내레이션 볼륨 적용, 1080p 렌더.
- 비용: Vercel 빌드 1회, 시험 계정 키 유료 3회(TTS·받아쓰기·구간 고르기, 합계 약 10원 안쪽).

## 8. 보완 검수 (2026-11-28, 주인님 「남은 것도 진행해」, Master `msg_9264df731275`)

- 연속 클릭: 체크 칸을 브라우저 입력(좌표 마우스 클릭)으로 고르면 체크만 되고 적용되지 않음(예전 ego 특이 현상 재현 안 됨). 「선택한 트랙 적용」 단일 클릭 + 더블클릭(합계 3회) → 안내 1회, 다시 재기 원음 77%·배경음악 100%(한 번만 반영).
- 저장 편집 내레이션(무비용 대체): 옛 편집 `4c261ee1`(목소리 2개, 서버 보관) 불러와 내레이션 트랙 -27.3 LUFS 측정 「그대로 좋음」. 같은 편집 배경음악 -10.9 LUFS → 80→69% 줄이기 적용(내레이션 있는 상태). 저장 안 함(updated_at 10-23 그대로).
- 큰 내레이션(유료 1회): OpenAI gpt-4o-mini-tts 24자 3.9초 → -26.6 LUFS로 작아 줄이기 경로는 실제 TTS로 나오지 않음(재시도 0). 지금까지 TTS 3종 모두 -15.3~-27.3 LUFS라 실사용에서 내레이션을 줄일 일은 드묾. 줄이기 계산은 원음·배경음악 경로와 같은 함수이고 단위 시험에서 확인됨.
- 1080p: 같은 편집(Veo 4초 + 내레이션) 브라우저 렌더 1080×1920·4.01초·h264/aac·-23.8 LUFS, 갤러리 저장 안 함.
- 정리: 격리 폴더 5곳(`D:/avs-v139-claudevideo`·`avs-m22-cand`·`avs-m22-fixcheck`·`mvs-del-iso`·`ca-next-1784b2766`)의 node_modules 정션 4개 해제(남은 정션 0, 원본 node_modules 보존). 폴더 삭제는 안전 장치로 막혀 주인님 몫. 자료 변화: avs_edits 5·avs_generations 27·member_assets 220 그대로, clip 임시 0, 사용 기록 `edit_voice` 1 추가.
- 비용: OpenAI TTS 1회(약 1원). 7절과 합쳐 시험 계정 유료 4회, 약 11원 안쪽(승인 총액 약 20원 안).
