# ENGINE-IMAGE-FOLDER-SHOWN-091-REVIEW — 무료이미지 「현재 그림 모델 폴더」 엔진 패치 검토 (CC-MUSIC-01 Claude-music, 2026-11-28)

- 지시: Master `msg_ebd1e67643af`. 검토·모의만 한다. 공유 gateway·version·설치판·운영 변경 0.
- 대상 패치: CC-B2B-BACK-01(`term_8a05745c`) `engine-image-folder-shown.patch`(보고 `msg_360b70acfe43`·`msg_403da8681e40`)
  - sha256 `5f7de370ed66e39c6d86bb0a9db5ba7b585f40351870b3e280f2676d2a426146`, 99줄
  - 바뀌는 파일 2개: `engine/src/gateway.mjs`, `engine/tests/modelRootGateway.test.mjs`
- **판정: 반영 가능.** 막는 문제는 없다. 보강 권고는 2건이다(4절).

## 1. 기준 대조

| 항목 | 값 |
|---|---|
| 검토 기준 HEAD | `b19531e76` (0.9.0 공개판 위, 엔진 코드는 `8c5b17156`과 같음) |
| 패치가 가정한 `gateway.mjs` blob | `373689d55caba9e760dca42afb22a7792029198a` = 지금 HEAD와 같음(`56f50ebdb` 이후 바뀌지 않음) |
| 패치가 가정한 `modelRootGateway.test.mjs` blob | `86a05e131c444ff739e167d40ca9b4cabf439db5` = 지금 HEAD와 같음 |
| 적용 | 저장소 밖 HEAD 사본에서 `git apply --check`가 통과했고, 실제 적용도 충돌 없이 됐다. |

## 2. 동작 확인 (코드 대조)

- **범위**: 새 그림 사이트 범위(free-image-studio)의 `GET /image-models` 분기만 바뀐다.
  - 기존 이미지 자동화(ai-image-studio)·음악 사이트는 공용 `handleImage`(`gateway.mjs` 960행 `imageArt.state()` 원본)로 가므로 그대로다.
- **실제 사용 폴더**: `imageArt.state().dir`(그림 모델이 실제로 쓰는 폴더)만 쓴다.
  - 모델 루트·결과 폴더·후보 경로로 추정하지 않는다.
- **사용자 이름 가림**: 기존 `shownOf` → `shownPath`(사용자 프로필 한 칸만 「…」로 가림)를 그대로 쓴다.
  - 확실하지 않으면 `undefined`를 돌려주고 칸을 뺀다.
  - 원본 `dir` 칸은 여전히 내보내지 않는다(`publicImageModels` 허용 칸 방식 유지).
- **이동 중·불명이면 생략**: 아래 경우에는 `folderShown`을 빼고 응답은 200 그대로다.
  - `pub.moving`(그림 모델 옮기는 중)
  - 모델 루트 보기가 `busy`·`hold`(기동 복구 보류 포함)이거나 읽기 실패
  - 경로 확인 실패(realpath 오류)
- **기존 응답 동작 규칙 유지**
  - `rootCardOf`가 바깥에서 받은 보기를 쓰도록 바뀌었다.
  - 보기 함수가 없거나 예외가 나면 `undefined` → `root` 칸 생략. 예전과 같다.
  - 그림 목록 칸 모양·`root` 카드 조건(세 상태 칸 하나라도 불명이면 생략)은 바뀌지 않는다.
  - 새 칸은 선택 칸이다. 0.9.0 이하 엔진에서는 없으므로 웹은 「칸이 있을 때만 표시」로 처리하면 되고, 기능 표시 이름은 따로 필요 없다.

## 3. 시험 (저장소 밖 사본, 패치 적용 뒤)

- 엔진 시험 전체: 1,094개 중 통과 1,067·실패 0·건너뜀 27
  - 새 시험 1개는 단독 실행에서도 통과한다.
  - 건너뜀이 26 → 27로 는 1개는 git 기록이 없는 사본이라 `scopedImage` V2(0.8.5 코드 비교)가 옛 커밋을 꺼내지 못한 것이다. 맥 검수 때와 같은 이유이고, 패치와 무관하다.
- 새 시험이 확인하는 것
  - 실제 폴더를 가린 표시
  - 사용자 이름이 응답 어디에도 없음
  - `dir` 칸 없음
  - 옮기는 중·보기 `busy`·경로 확인 실패면 생략
  - 폴더를 바꾸면 새 폴더 표시
- 새 시험은 `WIN_ONLY`가 아니다. 맥 경로(`/Users/...`)로도 돌도록 짜여 있다. 실제 맥 통과는 CX-QA-01 독립 검수로 확인할 것.

## 4. 보강 권고 (반영할 때 같은 시험 파일에, 막는 조건은 아님)

1. **기존 출처 회귀 단언**: 같은 엔진에서 기존 이미지 자동화(ai-image-studio)·음악 출처의 `GET /image-models` 응답에 `folderShown`이 **없고** 기존 원본 모양 그대로인지 한 줄씩 확인한다(경계 고정).
2. **보기 예외 단언**: `modelRootView`가 예외를 던지거나 `hold`면 200이고 `root`·`folderShown`이 모두 없는지 확인한다. `readModelRootView`가 오류를 삼키는 새 경로를 고정하기 위해서다.

## 5. 반영 조건 (Master 조정)

- 반영은 0.9.1 엔진 판으로 한다.
  - `gateway.mjs`와 시험 파일 2경로, 그리고 `main.mjs` VERSION·`desktop/package.json` version.
  - 0.9.0에서 엔진 점유(ENGINE-090-GATEWAY)는 해제했다. 반영 담당은 Master가 정한다.
- 설치판·공개는 따로 승인을 받는다. 무료이미지 웹 화면 후보(`free-image-engine-screen.patch`)와의 배포 순서는 Master가 조정한다.
  - 웹은 칸이 없을 때 표시를 생략하므로 엔진보다 먼저 나가도 안전하다.
