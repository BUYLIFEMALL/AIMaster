# MOV-M2-2-AVS-RELEASE-SCOPE · 운영 v1.38 대비 배포 범위

2026-11-27 · Codex(Video) `CC-MOVIE-01` · Codex-master `msg_c7b23842e323` · 착수 `msg_a24c96b30140` · 결과 문서 점유 `2b8beb635`.

## 운영 포함 여부

- 공식 도메인은 Vercel `dpl_DJdn1HC73Uhf5XmcZvugRAb9Go5M`(`ai-video-studio-6okspetxt-buylife.vercel.app`)에 연결돼 있고 `READY`, `production`이다. 프로그램 표시 버전과 운영 DB는 v1.38이다. 이번 `vercel inspect` 응답에는 Git SHA가 없어 배포 기록의 소스 `2cad0a4e19ce26e71cdd504393ab677cf560ac84`를 기준으로 삼았다. 그 앱 트리는 `bc08f93010039cd3c60768952f33f85ecb260de8`이다. [v1.38 배포 기록](MOV-AVS-V138-DEPLOY-CC-MOVIE-01.md)
- 이 운영 소스에는 M2-2 패널, 원음·내레이션 개별 볼륨 저장·복원이 없다. 운영본은 배경음악 볼륨을 이미 저장하며, 다음 후보는 그 동작을 유지한다. 이번에는 운영 로그인 화면에 들어가지 않았다.

## 다음 승인 후보의 최소 제품 경로

아래 경로는 `ai-video-studio/` 기준이다. 고정 검수 커밋 `e93564135af3bd4c383f5a58996556dd47c9cda2`의 앱 트리는 `81cdba9aa4732f8f3b4e24aaf89ed4ed9c68b595`다. 표의 8개 blob은 현재 공유 트리와도 일치했다.

| 경로 | 운영 기록 blob | 검수 고정 blob |
| --- | --- | --- |
| `components/edit/Composition.tsx` | `0aa991329649ffb5ae5710c4c5f16ba8f62a407c` | `5055e4c38c66a7121cdbf4b0d7e45429fe11a994` |
| `components/edit/EditStudio.tsx` | `47c4cd4b9757fb05070ae6ed6843db2c9ad5135c` | `a99ff26fc19689f66a075e9966d8fd82bd61a703` |
| `components/edit/TrackLoudnessPanel.tsx` | 신규 | `f6ed4af3c40fc7bd41f0fe21f265b030fa13f118` |
| `lib/audio/loudness.ts` | 신규 | `baae554b8328c1dbdba4f500da5a860d92d83892` |
| `lib/edit/timeline.ts` | `7f29169481bb7964b1ea98589bc4b5482bb8676b` | `19f624eb7038a5b6d555c5fbe7a5463b209f1c60` |
| `lib/edit/trackDecode.ts` | 신규 | `f3c1fd3c5049c6e5d42e5cc064e2d4e0bc09d8f8` |
| `lib/edit/trackLoudness.ts` | 신규 | `c3d1d13970202a9356f1d4c1d73236e8a0ddf58f` |
| `lib/edit/trackLoudnessUi.ts` | 신규 | `a14f933a9fa64ce5d2ea6582340deadc49ab4ba9` |

- 편집 화면은 패널을 연결하고, 불러오기 및 새 편집에서 제안 세대를 바꾼다. `timeline.ts`의 `toSaved`가 볼륨을 직렬화하며, 기존 `lib/edit/edits.ts`는 저장과 읽기 양쪽에서 같은 `sanitizeSaved`를 호출한다. 새 볼륨 필드가 없는 저장본은 100%로 해석하고 명시한 0은 보존한다. `Composition.tsx`가 원음·내레이션 설정을 Remotion 미리보기와 렌더에 적용한다. 편집 API 라우트, `edits.ts`, SQL 및 의존성 잠금은 고정 후보와 운영 소스가 같다.
- 8개 파일의 직접 로컬 import를 대조한 결과, 운영 기준과 다른 외부 경로는 `EditStudio.tsx`가 컷 목록을 만들 때 가져오는 `lib/clip/clipPlan.ts` 한 곳이다. `toEdl` 구현은 동일하며 다른 변경은 M1 무음 잘라내기 범위에 있다. 운영 앱 트리에 8개 고정 blob만 넣은 트리 지문을 메모리에서 **`8fec16ccefda65917db4313bca1cc535dea48b7c`**로 계산했다. 계산은 원본 두 트리의 Git 지문과 대조했으며 새 Git 객체와 배포 후보를 저장하지 않았다. 기존 Edge 검수는 전체 고정 트리에서 수행했다.

## 함께 들어올 수 있는 파일

- 운영에서 전체 `e93564135` 앱 트리로 바꾸면 23개 경로가 달라진다. 8개 외에는 무음 자르기 M1의 `components/clip/ClipStudio.tsx`, `lib/clip/{clipPlan,silenceTrim}.ts` 및 시험, 이용권 안내의 `app/merge-access/` 2개·`lib/access.ts`·`lib/edit/mergeAccessNotice.ts` 및 시험, `docs/IMPROVEMENTS.md`, 공용 `package.json`의 시험 명령과 M2-2 시험 4개다. 현재 공유 트리에서 내보내면 `app/(dashboard)/guide/page.tsx`도 추가된다.
- `package.json`은 M2-2·M1·이용권 안내 시험을 한 명령에 함께 추가했다. 다음 배포 입력에 M2-2 런타임만 넣을 때는 기존 운영 시험 명령으로 두거나, M2-2의 `tests/{editVolume,trackDecode,trackLoudness,trackLoudnessUi}.test.mjs` 네 개와 그것만 가리키는 검수 명령을 함께 사용한다. 의존성과 잠금 파일 변경은 필요하지 않다. 정식 버전 표기와 배포는 승인 범위에서 별도로 고정한다.

## 검수 재현 근거

- 실제 Edge 전체 편집 화면의 측정·중복 클릭·후속 표시 `cb294cd52405620fb6a73714784504433eef9b69`. ZIP `MOV-AVS-M22-ISOLATED-e93564135.zip`, SHA-256 `9763f51d4dbf825acdc11cf4def148a499e69f38efe5ae6ccdd0a5260b977d22`.
- 실제 Edge의 로컬 저장·재열기 `43087ac09ce0858203bf2aba79124b88525c4d70`. ZIP `MOV-AVS-M22-SAVE-REOPEN-e93564135.zip`, SHA-256 `33abd07a6f07d353244c189ccf6eb882be3bc3b4a27df0e999f3eb7dcea501cf`. 두 ZIP은 `D:/VideoQA/20261127`에 있으며 이번에 지문을 재확인했다. [기존 검수 기록](MOV-M2-2-TRACK-LIVE-QA-PREP-CC-MOVIE-01.md)
- 이번 범위는 읽기·파일 지문 대조다. 기존 Edge와 다른 기능 시험은 실행하지 않았고 제품·운영·빌드·배포를 변경하지 않았다.

## 실제 운영 원본과 8경로 임시 후보

2026-11-27 · Master `msg_c95054b6986d` · 착수 `msg_4e9eec9fb55b` · 문서 점유 `4dde56181`.

- 운영 배포 `dpl_DJdn1HC73Uhf5XmcZvugRAb9Go5M`의 전체 목록 251개 가운데 업로드 소스 `src/` 185개의 원본 지문을 확인했다. 배포 기록 `2cad0a4e19ce26e71cdd504393ab677cf560ac84`와 164개는 바이트가 같고 20개는 줄바꿈만 달랐다. 나머지 한 개는 Git에 없는 `tsconfig.tsbuildinfo`다. 세부 검증을 위해 편집 화면·타임라인·편집 프로젝트 API·저장 로직·컷 계획·내레이션·패키지 파일 등 기준 파일 10개를 Vercel 원본 API에서 받아 바이트 일치를 별도로 확인했다. 위 표의 신규 5경로는 운영 업로드 목록에 없었다. [Vercel 배포 파일 목록](https://vercel.com/docs/rest-api/deployments/list-deployment-files) · [Vercel 원본 파일 조회](https://vercel.com/docs/rest-api/deployments/get-deployment-file-contents)
- 운영 업로드 바이트에 맞춘 임시 사본에 `e93564135af3bd4c383f5a58996556dd47c9cda2`의 고정 blob 8개를 적용했다. 경로별 SHA-256 대조에서 기존 3개 수정·신규 5개 추가·삭제 0개로 확인했다. 실제 운영의 줄바꿈과 `tsconfig.tsbuildinfo`를 사본에 유지했다. 앞 절의 `8fec16ccefda65917db4313bca1cc535dea48b7c`는 Git 기록을 기준으로 조립한 비교용 트리 지문이다.
- 임시 후보에서 대시보드 편집 화면·저장/불러오기 API·고정 8개 경로가 참조하는 모듈 48개와 파일별 import 참조 110개를 TypeScript 구문 분석으로 따라갔다. 누락 경로 0개다. 외부 패키지 12개는 운영 `package.json`과 잠금 파일에 선언돼 있다. 운영 `clipPlan.ts`의 `toEdl`·`edlTc`는 검수 고정본과 일치했다. 패널 연결, 원음·내레이션 볼륨 저장·정규화·재열기·미리보기 적용 경로를 확인했다. 기본 볼륨은 100%이고 명시한 0%는 유지된다.
- 경로와 파일 SHA-256을 정렬한 JSON 배열의 SHA-256은 운영 소스 185개 `83bfa430eede2ff38807183a1f2404853c75f5630d5dd0486f98f612a353a053`, 임시 후보 190개 `8649a52661e13265299d1353a1a1f5dacef1f2509bb094c8487bf381c4fbe206`이다. 이번 임시 후보는 정적으로 검증했다. 실제 Edge는 앞 절의 전체 고정판에서 검수했다. 이번에 실행한 빌드·렌더·배포·운영 쓰기는 없다.

## 맥미니 독립 검수 묶음

2026-11-27 · Master `msg_9c5c34e747c4` · 착수 `msg_e228505b460f` · 점유 `604982123`.

- 읽기 전용 ZIP `smb://GT1_MEGA/D/VideoQA/20261127/MOV-AVS-M22-V138-STATIC-e93564135.zip` · SHA-256 `5ddf4bfe1860ffa83180c33d6f6c6cbe1f5951e2710c6be81dca9d1ed4ef2565` · 33,926바이트. Windows 로컬 파일과 UNC에서 같은 지문을 확인했다.
- ZIP 구성은 `AVS-M2-2.patch`, `paths-and-sha256.json`, `README.md`다. 패치 SHA-256은 `fd44bf2240665c012bf2008f784bf33e628286db47aa65c84439211519f069c0`이다. 운영과 동일한 기존 3개 파일로 임시 패치 적용을 재현해 결과 8개 SHA-256이 후보와 일치했다. 전체 운영 원본은 경로와 파일 지문만 들어 있다.
- 맥미니에 SMB 주소·지문·독립 대조 절차 전달 `msg_748ecd6b60c2`. Windows Edge의 전체 고정판 합성 검수와 이번 8경로 정적 근거를 구분했다. 역할 파일과 개발 플랜 갱신 `de177a821`, 그 작업 점유 해제 `38ea9a3a3`.

## 맥미니 독립 검수 수신

2026-11-27 · `CX-QA-01` 회신 `msg_c5a8647c2763` · 수신 기록 점유 `8b172a385`.

맥미니가 기준 `2cad0a4e1`의 기존 3개 파일에 고정 패치를 재현했다. `git apply --check`를 통과했고, 기존 3개 수정·신규 5개 추가·삭제 0개 및 모든 후보 SHA-256·Git blob 일치(8/8)를 보고했다. 이 결과의 범위는 정적 패치 재현이다. 후보의 실화면·빌드·실제 영상 처리는 미실행이다.

공유 수신 시점의 QA 원본 SHA-256은 `20e89149ce75ca8da4cd1bf54183e62d090bf2237cf6ee6dbe7c881f50eb9b2b`이다. [맥미니 검수 보고](MOV-AVS-M22-STATIC-CX-QA-01.md)
