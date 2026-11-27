# ENGINE-IMAGE-FOLDER-SHOWN-091-LOCAL — 0.9.1 그림 모델 폴더 표시 격리 후보 (CC-MUSIC-01 Claude-music, 2026-11-28)

- 지시: Master `msg_b4b48e6ed1b4`(검토 `6991c2150` 수용)
- 담당: CC-MUSIC-01 단독. 독립 검수는 CX-QA-01, 최종 판정은 Codex-master.
- 범위: 격리 사본에서 원래 패치 `5f7de370…6146`의 두 경로만 반영하고, 같은 시험 파일에 회귀 시험 2개를 더했다.
- **공유 소스·버전·설치판·배포·실제 모델 이동 0.**

## 기준

| 항목 | 값 |
|---|---|
| 기준 HEAD(0.9.0 공개 엔진) | `b19531e76fba8f997d75210dd30725868cf962ac` |
| 기준 `engine/src/gateway.mjs` blob | `373689d55caba9e760dca42afb22a7792029198a` |
| 기준 `engine/tests/modelRootGateway.test.mjs` blob | `86a05e131c444ff739e167d40ca9b4cabf439db5` |
| 원래 패치 | `engine-image-folder-shown.patch` sha256 `5f7de370ed66e39c6d86bb0a9db5ba7b585f40351870b3e280f2676d2a426146` |

## 확정 패치 (`D:\Tools\fms-engine091-folder-shown\`)

| 파일 | 값 |
|---|---|
| `ENGINE-IMAGE-FOLDER-SHOWN-091.patch` (기준 → 결과, 2경로) | sha256 `ca23a4e736107177761fdeec0323338461d20def6fd8fed04d02d5b1a3cb2964` |
| 결과 `gateway.mjs` blob | `00659a73fb9fd1317c340ae2db9efd764dc4a6b5` (sha256 `654380ea…46aa`) — **원래 패치의 결과 blob과 같다.** 제품 코드는 원래 패치 그대로다. |
| 결과 `modelRootGateway.test.mjs` blob | `c06bb99a6d20a15276d7ed2cfb187c077c2c8a5e` (sha256 `174b5c77…9605`) |
| `focused.log` | `2d830f206d6a764c99592627365f67cbc2295bc49d619c34f3c5f8e6c1131307` |
| `full.log` | `143d63e4b131ea11f988208d2232ca3141f6c2ecf331f6c74fd585102b5fb1a8` |

- 함께 둔 것: `SHA256SUMS`, `base/`(기준 두 파일), `work/`(결과 두 파일)
- 현재 저장소에 대해 `git apply --check`가 통과했다(적용은 하지 않았다).

## 더한 회귀 시험 (같은 파일 끝, `WIN_ONLY` 아님)

1. **기존 출처 경계**
   - 같은 엔진에서 기존 토큰으로 ai-image-studio·free-music-studio 출처의 `GET /image-models`를 부른다.
   - 200이고, `folderShown`·`root`가 없고, 응답이 공용 `imageArt.state()` 원본과 같다.
     - 기존 출처는 원래부터 `dir`을 받던 기존 동작이다. 그대로인지 고정한다.
   - 같은 엔진의 새 범위 응답만 가려진 경로 `…\Documents\CurrentModels`를 받는다. `dir` 칸과 사용자 이름은 없다.
2. **보기 예외·보류**: 아래 세 경우 모두 200이고 `root`·`folderShown`·`dir`이 없다. 사용자 이름·오류 글도 응답에 없고, 그림 모델 목록 칸은 그대로다.
   - `modelRootView`가 예외(사용자 경로·`secret`이 든 메시지)를 던진다.
   - `{busy:true, hold:"boot"}`
   - `{busy:false, hold:"boot"}`
   - **대조**: 같은 준비에서 보기가 정상이면 `folderShown`·`root.shown`이 실제로 나온다. 위 「없음」 확인이 준비 실수 때문이 아님을 보장한다.

## 시험 결과 (Windows, Node v26.13.0, 격리 사본)

| 시험 | 결과 |
|---|---|
| 집중 `현재 그림 모델 폴더` 3건(원래 1 + 새 2) | 3/3 통과 |
| 엔진 전체 | 1,096개 중 통과 1,069·실패 0·건너뜀 27 |

- 건너뜀 27 = `WIN_ONLY` 아닌 플랫폼용 26 + git 기록 없는 사본의 `scopedImage` V2(0.8.5 코드 비교) 1. 패치와 무관하다.
- **시험이 기능을 잡는지 확인**: 패치 전 `gateway.mjs`(기준 blob)에 새 시험 파일을 얹으면 3건이 모두 실패했다.

## 작업 중 정정

- 처음 덧붙인 두 시험은 셸 here-doc을 거치며 `"C:\\Users\\tester-local"`의 역슬래시가 하나로 줄었다. JS가 `\t`를 탭으로 읽어 경로가 깨졌다.
  - 그 결과 새 범위 응답에 `folderShown`이 나오지 않아 실패했다.
  - 보류 시험의 「사용자 이름 없음」 확인도 실제로는 아무것도 검사하지 않은 채 통과할 수 있었다.
- 파일 편집 도구로 경로를 바로잡고, 위 대조 확인을 더했다. 위 결과는 모두 고친 뒤의 것이다.

## 남은 것 (Master 연결)

- Mac CX-QA-01 독립: 새 시험은 맥 경로(`/Users/...`)로도 돌도록 짜여 있다. 확정 패치를 같은 기준(`b19531e76`)에 적용해 집중 3건과 전체를 돌리면 된다.
- 0.9.1 반영(공유 소스 적용·`main.mjs` VERSION·`desktop/package.json`)·설치판·공개는 Master 판정과 주인님 승인 뒤에 한다.
