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
