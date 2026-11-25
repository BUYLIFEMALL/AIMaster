# 엔진 모델 루트 하나로 — 읽기 설계 (ENGINE-MODEL-ROOT-DESIGN, 2026-11-25)

- 작성: Claud(Music) `CC-MUSIC-01`, Master msg_6526af2d3384. 요청: ECOM 협의 `03eb28a19`(이 폴더 `docs/IMPROVEMENTS.md` 「이미지·음악 저장 폴더 한 루트」).
- 주인님 원문: 「음악 모델과 이미지 모델을 같이 사용한다면 이미지 자동화 쪽을 기본 저장 폴더로 잡고 음악폴더는 이미지 폴더에 있는 엔진을 같이 가져와서 사용하는 구조로」.
- 범위: **설계만**. 엔진·웹 코드, 버전(0.8.9 고정), 설치판, 빌드, 배포, 실제 이동·삭제는 설계 수락과 별도 순번 뒤. 기준 엔진: 공식 0.8.8(`1d0c36e50`).
- 역할: 엔진·무료음악 계약 = Music, 무료 이미지 화면 = ECOM.

## 1. 지금 구조 (0.8.8 코드 기준)

| 무엇 | 설정 칸 | 기본 위치 | 옮기기 | 근거 |
|---|---|---|---|---|
| 음악 모델·실행 환경·uv 보관함(약 15~40GB) | `engine-settings.json` `modelsDir` | 엔진 데이터 폴더(`%LOCALAPPDATA%\FreeMusicEngine`) | `POST /storage/move {path, mode: move/fresh}` — ACE-Step 끄고 복사 → 설정 저장 → 예전 것 지움, 다른 드라이브면 공간(필요+2GB) 검사, 작업 중 409 | `main.mjs` `applyHeavyDir`·`moveModels`, `storage.mjs` `checkTarget`(드라이브 맨 위를 고르면 `\FreeMusicEngine`) |
| 그림 모델(sd.cpp·Z-Image·FLUX) | `imageDir` | 처음 켤 때 한 번: `modelsDir`가 있으면 그 드라이브 `\AIMaster\ImageModels`, 없으면 `%LOCALAPPDATA%\AIMaster\ImageModels` — 고정 | `POST /image-models/folder`(음악 사이트) / 그림 사이트는 `pick-folder` → `{pickId}`만(전체 경로 안 보냄), 같은 파일시스템은 이름 바꾸기·아니면 복사, 작업 중 409 | `imageArt.mjs` `defaultImageDir`·`settleImageDir`·`moveTo` |
| 노래 저장 폴더(회원 곡·앨범 그림) | `library-settings`(`libraryDir`·`knownDirs`) | 따로 | 무료음악 「노래 저장 폴더」 | `library.mjs` |

즉 지금도 그림은 `...\AIMaster\ImageModels`라는 **「AIMaster 루트」 아래 폴더**이고, 음악만 그 루트 밖(엔진 데이터 폴더 또는 사용자가 고른 폴더)에 있다.

## 2. 제안 — 루트 하나 = 그림 폴더의 상위

- **엔진 모델 루트 R** = `imageDir`의 상위 폴더(기본 `...\AIMaster`). 그 아래 `ImageModels\`(지금 그대로)와 `MusicModels\`(새 기본).
- **움직이지 않는 원칙**: 이미 받아 둔 모델·노래 저장 폴더·다운로드는 **엔진이 스스로 옮기지 않는다.** 루트에 맞추는 것은 ① 아직 받은 음악 모델이 없을 때의 기본값 ② 회원이 누르는 명시적 「옮기기」 버튼뿐.
- 노래 저장 폴더(`libraryDir`)는 이번 설계 대상이 아니다 — 모델 루트로 옮기지 않고, 옮기기 대상 경로가 노래 저장 폴더 안쪽·바깥쪽을 감싸면 막는다(지금 그림 이동의 `forbid` 규칙과 같은 방식으로 `libraryDir` 추가).

## 3. 상황별 동작

| # | 상황 | 0.8.9 기본 동작 | 화면 표시 | 회원 버튼 |
|---|---|---|---|---|
| 1 | 새 설치(설정·받은 모델 없음) | `imageDir` = 지금 규칙, 음악은 **처음 음악 모델을 받기 직전** `modelsDir = R\MusicModels`로 저장(옮길 것이 없어 이동 0) | 「엔진 모델 폴더 R (음악·그림 함께)」 | 루트 바꾸기(아래 6) |
| 2 | 음악만 사용(음악 모델 있음, 그림 폴더는 빈 기본) | **그대로**(음악 자리 유지) | 음악·그림 두 줄 + 「따로 있음」 | 「음악 모델을 R\MusicModels로 옮기기」(기존 move 흐름, 크기·시간 안내) |
| 3 | 이미지만 사용(그림 모델 있음, 음악 없음) | 처음 음악을 받기 직전 `modelsDir = R\MusicModels`(R = 지금 그림 상위) — **주인님 원문 그대로** | 루트 한 줄 | 없음 |
| 4 | 둘 다 사용, 둘 다 기본 | 그대로(음악은 `%LOCALAPPDATA%\FreeMusicEngine`, 그림은 `%LOCALAPPDATA%\AIMaster\ImageModels`) | 두 줄 + 「따로 있음」 | 2와 같은 버튼 |
| 5 | 사용자가 두 폴더를 각각 골라 둠 | 그대로(두 선택 존중) | 두 줄 | 2와 같은 버튼(원하면) |
| 6 | 루트 바꾸기(회원이 새 루트 고름) | 그림 → `새R\ImageModels`, 음악 → `새R\MusicModels`를 **한 번에 하나씩**(그림 먼저: 작고 이름 바꾸기 가능) | 단계 진행 「그림 옮기는 중 → 음악 옮기는 중」 | 확인 창 1번 |
| 7 | 사용 중(대기·진행 작업, 설치 중) | 409 그대로(두 이동 모두) | 「끝난 뒤 다시」 | — |
| 8 | 공간 부족 | 지금 음악 검사(다른 드라이브만)를 **같은 드라이브에서 복사로 바뀌는 경우까지** 넓힘. 둘을 함께 옮길 때는 합계로 검사 | 필요·남은 GB | — |
| 9 | 두 볼륨(그림·음악이 다른 드라이브) | 옮기기 전 표시만, 자동 합치기 없음. 6을 누르면 다른 드라이브 쪽은 복사(시간 안내) | 「다른 드라이브」 표시 | 6 |
| 10 | 실패 후 재시도 | 설정은 **복사 완료 후에만** 바꿈(지금과 같음). 실패하면 이번에 새로 만든 대상 폴더만 지움(대상이 원래 비어 있었다는 표시 파일 확인 후) → 같은 요청을 다시 보내면 처음부터 | 「예전 폴더를 그대로 씁니다」 | 다시 하기 |
| 11 | 되돌리기 | 설정에 `previousModelsDir`·`previousImageDir`를 한 번만 기록 → 「이전 폴더로 되돌리기」 = 같은 move 흐름의 반대 방향(예전 폴더가 아직 있으면 설정만 되돌림) | 이전 경로 | 되돌리기 |

## 4. 계약(0.8.8 호환)

- 엔진 0.8.9 기능 표시 `model-root` — 있을 때만 두 사이트가 새 문구·버튼을 씀. 0.8.8 이하에서는 지금 화면 그대로(음악 「모델 저장 폴더」, 그림 「그림 모델 폴더」 따로).
- 무료음악(엔진 소유 사이트): `/status`에 `modelRoot: { root, music, image, together: boolean, previous?: {music, image} }` 전체 경로. 루트 바꾸기는 새 주소 1개 `POST /storage/root {path}`(그림 → 음악 순서, 409·400 규칙은 기존 두 이동과 같음). 기존 `/storage/move`·`/image-models/folder`는 그대로 둠.
- 무료 이미지(격리 출처): **전체 경로를 보내지 않는 PR-C 원칙 유지** — `GET /image-models` 허용 칸에 `root: { name, drive, together }`만 추가(폴더 이름·드라이브 글자). 루트 바꾸기는 지금 `pick-folder` → `pickId` 한 번 쓰기 방식을 루트용으로 하나 더(`POST /image-models/root {pickId}`), 노래 저장 폴더·음악 사이트 전용 동작은 열지 않음. `scopedImageAllows`에 두 주소만 추가.
- 표시 문구(두 사이트 같게): 「엔진 모델 폴더(음악·그림 함께)」, 따로 있을 때 「음악 모델은 다른 곳에 있습니다 · 옮기기」.

## 5. 시험(구현 때)

- 엔진 단위: 상황 1~11 각각(모의 파일시스템·드라이브 2개·공간 부족·복사 중 실패 주입·재시도·되돌리기), 노래 저장 폴더 안쪽·바깥쪽 대상 거절, 격리 출처에 전체 경로가 새지 않는지.
- gateway 모의: 0.8.8 응답 고정본으로 두 사이트가 지금 화면을 유지하는지.
- Admin 실기기: 0.8.8 위 0.8.9 덮어쓰기 — 상황 2 또는 4(음악 모델 있는 PC)에서 **자동 이동이 일어나지 않음**, 표시, 버튼 1회 이동·되돌리기, 노래·다운로드 무변화.

## 6. 주인님 결정이 필요한 것

1. **둘 다 쓰는 PC(상황 2·4·5)는 자동으로 합치지 않고 버튼으로만** 할지 — 추천: 버튼만(음악 모델 15~40GB 복사·ACE-Step 재설치가 회원 모르게 일어나지 않게).
2. **새 설치 기본 루트** — 추천: 지금처럼 `%LOCALAPPDATA%\AIMaster`(C 드라이브). 대안: 남은 공간이 가장 큰 드라이브를 기본으로(설치 직후 C 공간 부족 방지, 단 회원이 위치를 모름).
3. 그림 사이트에도 **「루트 바꾸기」(음악 모델까지 옮기는 버튼)를 둘지** — 추천: 그림 사이트는 표시와 그림 폴더 옮기기까지만, 음악까지 옮기는 버튼은 무료음악(엔진 소유)에만. 그림 사이트가 음악 모델 이동을 일으키면 무료음악 작업과 겹칠 수 있음.

## 7. 순서(수락 뒤, 각 단계 별도 승인)

엔진 0.8.9(탭 순서 `71df25040` 포함) → 무료음악 화면 문구 → ECOM 무료 이미지 화면 → Admin 실기기 → 공개(각 빌드 1회).

## 8. 주인님 결정 반영과 단계 1 구현 (ENGINE-MODEL-ROOT-LOCAL, Master msg_0c6737739132·msg_47fab4d9511b)

- 결정(7412d2521·e0a8f232b·1055bec97, free-image-studio 같은 이름 문서 8~9절): 둘 다 받아 둔 회원은 **버튼으로만** 합침 · 새 설치 기본은 루트(…\AIMaster) 아래 **네 폴더 `ImageModels`·`MusicModels`·`그림`·`노래`** · 원하면 네 폴더를 각각 다른 곳으로(지금 음악 프로그램 방식) · **두 사이트 모두 「루트 통째로(그림·음악 모델 함께)」 옮기기**(6절 3번 추천과 다름 — 주인님 선택) + 무료 이미지는 「그림 모델만 다른 폴더로」도 유지 · 결과물(그림·노래)은 루트 옮기기에 따라가지 않음.
- 단계 1(이번): 계획 헬퍼 `engine/src/modelRoot.mjs`(파일을 읽거나 쓰지 않는 순수 함수, 엔진 어디서도 아직 부르지 않음) + 모의 시험 `engine/tests/modelRoot.test.mjs` 14개. 실제 이동·삭제·쓰기 주소 공개·설치판·버전·빌드·배포 0.
  - `defaultModelRoot`·`defaultLayout`: 루트 = 그림 폴더 상위, 네 폴더 기본.
  - `resolveMusicDir`·`resolveOutputDirs`: 고른 폴더·받아 둔 기본 폴더·곡이 있는 예전 노래 폴더는 그대로(save false), 아무것도 없을 때만 루트 아래를 새 기본으로(save true) — 다시 받기·자동 이동 0.
  - `planRootMove`: 드라이브 맨 위 → `\AIMaster`, 출발·대상 겹침(대소문자·끝 구분자·정션 별칭은 부르는 쪽이 넘긴 `real`로 풂), 노래 저장 폴더·그림 결과 폴더·엔진 데이터 폴더와 겹침 거절, 다른 볼륨은 복사(합계 + 2GB 공간 검사), 같은 볼륨은 이름 바꾸기(공간 0).
  - `rootMoveOps`: 대상 준비(표시 파일) → 복사 → 이름 바꾸기 → 둘 다 확인 → **설정 저장(commit)** → 원본 정리(복사한 원본만, 맨 끝). 두 쪽이 다 준비되기 전에는 설정 저장·원본 삭제 없음.
  - `recoveryOps`: 설정 저장 전 중단·실패면 이름 바꾼 것 되돌리기 + 우리가 만든(표시 파일 있는) 대상만 지우기, 원본·설정 그대로 → 같은 요청을 다시 보내면 같은 계획. 저장 뒤 중단이면 원본 정리만 이어서.
  - `checkOutputTarget`·`uniqueOutputName`·`outputSaveFailure`: 결과 폴더는 모델 폴더와 겹치면 거절, 같은 이름은 「이름 (2).png」(덮어쓰기 0), 저장 실패면 결과는 엔진에 그대로 두고 이유 안내.

## 9. 0.8.9 API 계약(초안 — 단계 2에서 연결, 지금은 공개 안 함)

| 사이트 | 주소·칸 | 내용 |
|---|---|---|
| 공통 | 기능 표시 `model-root`, `image-output` | 있을 때만 새 화면. 0.8.8 이하·칸 없음 → 지금 화면 그대로(무료음악 「모델 저장 폴더」, 무료 이미지 「그림 모델 폴더」) |
| 무료음악(엔진 소유, 전체 경로) | `GET /status` `modelRoot: { root, image, music, imageOut, songs, together, previous? }` | `together` = 네 폴더가 모두 루트 아래 |
| 무료음악 | `POST /storage/root { path }` → 202 `{ ok, plan: { steps: [{kind, method, bytes}], needBytes } }` | 409 작업·설치·옮기는 중, 400 위 거절 문구 그대로 |
| 무료음악 | `POST /storage/output { kind: "image", path }` | 노래는 지금 「노래 저장 폴더」 주소 그대로 |
| 무료 이미지(격리, 전체 경로 미노출) | `GET /image-models` 허용 칸에 `root: { name, drive, together }` | 폴더 이름·드라이브 글자만 |
| 무료 이미지 | `POST /image-models/pick-root` → `{ pickId, name, drive }` / `POST /image-models/root { pickId }` | PC 폴더 창으로 고른 번호 1회·출처·범위·토큰 묶음(PR-C와 같은 방식), 본문 경로 무시 |
| 무료 이미지 | `GET /image-output` `{ name, drive, set, underRoot }` / `POST /image-output { pickId }` / `POST /image-output/open` | 그림 결과 폴더만. 노래·노래 저장 폴더·일반 경로·음악 보관함 주소는 열지 않음(`scopedImageAllows`에 이 주소들만 추가) |
| 그림 작업 결과 | 작업 결과에 `saved: { ok, name }` 또는 `saveError` | 저장 실패해도 결과 파일은 엔진에 남아 지금처럼 받을 수 있음 |

다음 단계(별도 순번·승인): 엔진 연결(설정 칸 `imageOutDir`·`previous*`, 작업 기록 파일로 중단 복구) + gateway 모의 시험 → 0.8.9 후보 빌드(탭 순서 `71df25040` 포함) → Admin 실기기 → 공개.

## 10. 시도 2 경계 보완과 고정 계약 (Master msg_75babba089cf)

- 헬퍼 보완(`engine/src/modelRoot.mjs`): ① 겹침 판정에서 「..data」처럼 이름이 ..로 시작하는 정상 하위 폴더도 안쪽으로 봄(위로 가는 것은 「..」 한 칸이거나 「..\」로 시작할 때만) ② `safeBaseName` — 두 구분자(\ /)·금지 글자·제어 글자 → 「_」, 끝 점·공백 제거, 「.」「..」·빈 이름 → 기본 이름, 윈도우 예약 이름(CON·PRN·AUX·NUL·COM0~9·LPT0~9·CONIN$·CONOUT$, 확장자가 붙어도) 앞에 「_」, 확장자는 영숫자 8자까지 — 후보 경로는 언제나 결과 폴더 바로 아래 한 칸 ③ 받아 둔 것이 없는 쪽(미설치·폴더 없음)은 옮기지 않고 새 자리만 설정에 저장(`method: "set"`, 복사·정리 대상 아님), 둘 다 미설치면 공간·크기 없이 설정만 ④ 복사할 크기·남은 공간을 모르면 0으로 치지 않고 `{ ok:false, status:409, pending:true, reason: "size-unknown" | "free-unknown" }`, 대상 폴더가 있고 비어 있지 않으면 409 거절 — 어느 경우도 실행 단계 0 ⑤ 저장 실패 응답 `{ kept:true, saved:false, reason, message }`에 경로 없음(reason: no-space·no-permission·missing·name-taken·failed).
- **원자적 비덮어쓰기(단계 2 쓰기 규칙)**: 후보(`outputNameCandidates`)마다 `fs.open(경로, "wx")`(O_CREAT|O_EXCL)로 만들고 `EEXIST`면 다음 후보. 임시 파일에 쓴 뒤 옮길 때도 덮어쓰는 rename 대신 `link`(대상이 없을 때만 성공) 후 임시 파일 삭제. `exists()` 미리 보기는 참고용.
- **pickId 종류 분리(격리 그림 사이트)**: `pick-folder`(그림 모델만) · `pick-root`(루트 통째로) · `pick-output`(그림 결과 폴더) 세 종류. 번호는 종류·출처·범위·토큰에 묶여 1회만 쓰이고, 다른 종류 주소에 쓰면 400·이미 쓴 번호는 409. 결과 폴더 번호로 모델을 옮기거나 그 반대는 불가.
- **표시 칸(두 사이트 같은 뜻)**: `modelsTogether`(그림·음악 모델이 같은 루트 아래) · `outputsUnderRoot`(그림·노래 결과가 루트 아래)를 따로 — 「모델만 합쳐짐, 결과는 따로」를 그대로 보여 줌. 무료음악은 `modelRoot: { root, image, music, imageOut, songs, modelsTogether, outputsUnderRoot, move }`(전체 경로), 무료 이미지는 `root: { name, drive, modelsTogether, outputsUnderRoot, move }`·`/image-output { name, drive, set, underRoot }`(경로 없음).
- **이동 상태 칸 `move`**: `{ state, kind?, done, total, reason?, message }`, state = `idle` · `pending`(크기·공간 확인 대기) · `preparing` · `copying` · `renaming` · `verifying` · `committing` · `cleaning` · `recovering` · `failed`. 격리 사이트에도 같은 칸(경로·파일 이름 없이).
- **복구 계약**: 엔진 데이터 폴더의 작업 기록 `model-root-move.json`에 `rootMoveOps` 단계를 하나 끝낼 때마다 덧붙임. 엔진이 켜질 때 기록이 남아 있으면 `recoveryOps(끝난 단계)` → state `recovering` → 끝나면 기록 삭제·`idle`, 실패하면 `failed`(설정·원본 그대로, 회원이 다시 시도). 설정 저장(commit)은 `engine-settings.json`을 임시 파일에 써서 한 번에 바꾸며 그림·음악 두 칸을 함께 바꿈.
- 시험: `engine/tests/modelRoot.test.mjs` 18/18(새 5개는 86f446ec4 코드에서 5개 모두 실패 확인), 엔진 전체 아래 보고. 실제 쓰기·이동·삭제·주소 설치·버전·빌드·배포 0.

## 11. 고정 계약 보강 — 결과 폴더 번호·응답 모양·중단 복구 (ENGINE-MODEL-ROOT-CONTRACT, Master msg_944a93b379f6)

### 11-1. 그림 결과 폴더(격리 그림 사이트, 전체 경로 미노출)

| 주소 | 요청 | 성공 응답 | 실패 응답 |
|---|---|---|---|
| `POST /image-output/pick` | 본문 없음 | `{ ok:true, pickId, name, drive }` · 취소 `{ ok:true, pickId:null }` | 409 `{ ok:false, reason:"busy" }`(폴더 창이 이미 열림·옮기는 중) |
| `POST /image-output` | `{ pickId }` | `{ ok:true, name, drive, set:true, underRoot }` | 400 `wrong-kind`(다른 목적 번호) · 409 `used`/`expired` · 400 `rejected`(모델 폴더 겹침 등, 문구 경로 가림) |
| `GET /image-output` | — | `{ ok:true, name, drive, set, underRoot, exists }` | — |
| `POST /image-output/open` | 본문 없음 | `{ ok:true }`(엔진 PC에서 탐색기로 엶, 경로 안 돌려줌) | 404 `missing` |

- **번호 규칙(목적별 1회)**: `pickId`는 무작위 128비트, `{ purpose: "output" | "root" | "folder", origin, scope, token }`에 묶이고 10분 뒤 만료, 한 번 쓰면 사라짐. 결과 폴더 번호(`/image-output/pick`)는 `/image-output`에만, 루트 번호(`/image-models/pick-root`)는 `/image-models/root`에만, 그림 모델 번호(`/image-models/pick-folder`)는 `/image-models/folder`에만. 다른 목적 주소에 쓰면 400 `wrong-kind`(번호는 소모하지 않음 — 잘못 보낸 것으로 회원 번호를 태우지 않게), 이미 쓴 번호·만료 번호는 409.
- **노래·노래 저장 폴더·일반 경로·음악 보관함 주소는 격리 사이트에 열지 않음**(`scopedImageAllows`에 위 4개와 9절 루트 주소만 추가).

### 11-2. 응답 모양 통일(격리 사이트 모든 쓰기)

- 성공 `{ ok:true, ...값 }`, 실패 `{ ok:false, status, reason, error }`(`normalizeResult`). `reason` = `rejected`·`pending`·`size-unknown`·`free-unknown`·`busy`·`wrong-kind`·`used`·`expired`·`missing`·`no-space`·`no-permission`·`name-taken`·`failed`·`needs-check`.
- 나가기 직전 `redactPaths`로 `error`·`message`의 드라이브 경로·UNC·확장 경로(\?\)·유닉스 절대 경로를 「(폴더)」로 가림. 상태 칸 `move`도 같은 규칙(경로·파일 이름 없음).
- 그림 저장 실패: 작업 결과에 `saveError: { reason, message }`(경로 없음), 결과 파일은 엔진에 남아 지금처럼 받을 수 있음.

### 11-3. 중단 복구 — 작업 전 의도 기록 + 실제 관측

- **기록만으로는 부족한 이유**: 「단계가 끝난 뒤 기록」 방식은 이름 바꾸기·설정 교체가 실제로 일어난 직후 기록 전에 끊기면 기록과 실제가 어긋난다. 그래서 판정은 기록이 아니라 **관측**으로 한다.
- **영속 기록**(엔진 데이터 폴더 `model-root-move.json`, 임시 파일에 쓰고 한 번에 바꾸기): `{ jobId, genBefore, steps, intents: [{ i, op, kind, state: "intent"|"done" }] }`. 각 단계는 **하기 전** `intent`, 끝나면 `done`.
- **설정 세대**: `engine-settings.json`에 `gen`(설정을 바꿀 때마다 +1)과 `lastJob`(마지막으로 바꾼 작업 ID). 설정 저장(commit)은 `{ imageDir, modelsDir, gen: genBefore+1, lastJob: jobId }`를 한 번의 원자적 교체로.
- **대상 표시 파일**: 복사 대상 폴더를 만들 때 `.aimaster-move-<jobId>`(우리가 만든 폴더), 복사·확인을 마치면 완성 표시. 표시 없는 폴더는 우리 것이 아닐 수 있어 절대 지우지 않음.
- **관측 항목**: 설정의 `gen`·`lastJob`·`imageDir`·`modelsDir`, 단계마다 출발·대상 폴더 존재, 대상 표시·완성 표시.
- **판정(`recoverFromObservation`)**:
  - `lastJob === jobId` → 저장된 것. 설정이 두 대상 모두를 가리키고 복사 대상에 완성 표시가 있을 때만 남은 원본 정리. 하나라도 어긋나면 `needs-check`.
  - 저장 전이고 `gen === genBefore` → 원래대로: 대상만 있고 원본이 없는 이름 바꾸기는 되돌림, 표시 있는 복사 대상만 지움.
  - `gen`이 바뀌었는데 우리 작업이 아님, 이름 바꾸기 양쪽 다 있음, 원본·대상 모두 없음, 복사 원본이 사라짐 → `state:"failed", reason:"needs-check"`, **자동 삭제·자동 되돌리기 0**, 회원에게 「폴더 확인 필요」와 다시 시도 버튼.
- **합성 순서(구현 때 그대로)**: 1) 계획(`planRootMove`) 2) 기록 생성(`genBefore` 포함) 3) 단계마다 intent 기록 → 실행 → done 기록(준비 → 복사 → 이름 바꾸기 → 확인·완성 표시 → 설정 교체 → 원본 정리) 4) 끝나면 기록 삭제·`idle`. 켤 때 기록이 있으면 관측 → 판정 → `recovering`으로 할 일 수행 → 기록 삭제, 또는 `failed`(기록 보존).
- 시험: `engine/tests/modelRoot.test.mjs` 22/22 — 준비만·복사 중·이름 바꾸기 직후(기록 전)·설정 교체 직후(기록 전)·정리 끝, 충돌 7가지(모두 할 일 0), 표시 없는 대상 보존, 경로 가리기 6가지.

## 12. 단일 계약(최종) — 9·10·11절을 하나로 (Master msg_a4c6f82e2d9f, Mac msg_0435f742a65c)

> 9·10·11절과 이름·모양이 다르면 **이 절이 기준**이다(9절 `together`는 폐기 → `modelsTogether`·`outputsUnderRoot`).

### 12-1. 상태 칸

| 사이트 | 칸 | 모양 |
|---|---|---|
| 무료음악(엔진 소유, 전체 경로) | `GET /status` → `modelRoot` | `{ root, image, music, imageOut, songs, modelsTogether, outputsUnderRoot, move }` |
| 무료 이미지(격리, 경로 없음) | `GET /image-models` → `root` | `{ name, drive, modelsTogether, outputsUnderRoot, move }` |
| 무료 이미지 | `GET /image-output` | `{ ok:true, name, drive, set, underRoot, exists }` |
| 공통 `move` | — | `{ state, kind?, done, total, reason?, message }`, state = `idle`·`pending`·`preparing`·`copying`·`renaming`·`verifying`·`committing`·`cleaning`·`recovering`·`failed` — 경로·파일 이름 없음(`redactPaths`) |

- `modelsTogether` = 그림·음악 모델이 같은 루트 아래, `outputsUnderRoot` = 그림 결과·노래가 루트 아래. 화면은 「모델은 한 루트로 합쳐짐 · 결과 폴더는 따로」를 두 칸으로 그대로 보여 줌.
- 기능 표시: `model-root`(루트 칸·루트 옮기기), `image-output`(그림 결과 폴더). 없으면(0.8.8 이하) 지금 화면.

### 12-2. 쓰기 주소(정확한 URL)

| 사이트 | 주소 | 요청 → 성공 |
|---|---|---|
| 무료음악 | `POST /storage/root` | `{ path }` → 202 `{ ok:true, plan: { steps: [{ kind, method, bytes }], needBytes } }` |
| 무료음악 | `POST /storage/output` | `{ kind: "image", path }` → `{ ok:true }`(노래는 지금 「노래 저장 폴더」 주소) |
| 무료 이미지 | `POST /image-models/pick-root` | → `{ ok:true, pickId, name, drive }` · 취소 `pickId:null` (목적 `root`) |
| 무료 이미지 | `POST /image-models/root` | `{ pickId }` → 202 `{ ok:true, plan: { steps: [{ kind, method }] } }`(바이트·경로 없음) |
| 무료 이미지 | `POST /image-models/pick-folder` · `POST /image-models/folder` | 0.8.7 그대로(목적 `folder`, 그림 모델만) |
| 무료 이미지 | `POST /image-output/pick` | → `{ ok:true, pickId, name, drive }` · 취소 `pickId:null` (목적 `output`) |
| 무료 이미지 | `POST /image-output` | `{ pickId }` → `{ ok:true, name, drive, set:true, underRoot }` |
| 무료 이미지 | `POST /image-output/open` | → `{ ok:true }` |

- 실패는 모두 `{ ok:false, status, reason, error }`(`normalizeResult` + `redactPaths`). reason: `rejected`·`sources-overlap`·`targets-overlap`·`target-not-empty`·`pending`·`size-unknown`·`free-unknown`·`busy`·`wrong-kind`(번호 소모 안 함)·`used`·`expired`·`missing`·`no-space`·`no-permission`·`name-taken`·`failed`·`needs-check`.
- `pickId`: 목적(`root`·`folder`·`output`)·출처·범위·토큰에 묶임, 10분, 1회. 격리 사이트에 노래·노래 저장 폴더·일반 경로·음악 보관함 주소는 열지 않음.

### 12-3. 계획 규칙 보강(`planRootMove`)

- 그림·음악 **출발 폴더끼리** 같거나 한쪽이 다른 쪽 안 → 400 `sources-overlap`. 두 **대상의 실제 경로**(정션·링크 풀어서)가 같거나 상하위 → 400 `targets-overlap`.
- 설정만 바꾸는 쪽(`set`, 미설치·폴더 없음)도 대상에 내용이 있으면 409 `target-not-empty`, 파일 처리 0. 예외는 `adopt[kind] === true`뿐 — 회원이 「이 폴더에 있는 모델을 그대로 쓰기」를 명시적으로 고르고, 엔진이 그 폴더 내용을 호환 자산(판 기록·체크섬)으로 검사를 마친 경우(검사는 단계 2 엔진 몫). 채택된 폴더에는 표시 파일도 만들지 않고 복사·정리·삭제 대상이 아님. 옮기는 쪽(copy·rename)은 adopt와 상관없이 내용 있는 대상 거절.

### 12-4. 중단 복구(11-3 확정)

- 이름 바꾸기·설정 원자 교체가 실제로 일어난 뒤 완료 기록 전에 끊기는 경우를 따로 다룸 — **완료 기록만으로 되돌리거나 저장된 것으로 보지 않음**. 작업 전 의도(`intent`)·작업 ID·`genBefore`와 실제 관측(출발·대상 존재, 대상 표시·완성 표시, 설정의 `gen`·`lastJob`·두 경로)을 함께 봄.
- 시험: 기록이 모두 done인데 실제 설정은 그대로 → 저장 안 된 것(원래대로), 기록은 intent뿐인데 설정 `lastJob`이 이 작업 → 저장된 것.
- 시험 합계 `engine/tests/modelRoot.test.mjs` 26/26.

## 13. 보강 2 — 격리 응답 고정 문구·정체성 기반 복구 (Master msg_7e4f69e306bf)

- **격리 응답(12절 실패 모양 대체)**: `error`는 `SCOPED_MESSAGES[reason]` 고정 문구뿐 — 내부 오류 글은 가려서라도 내보내지 않음(공백 있는 윈도우 이름·목록에 없는 절대 경로가 정규식을 빠져나간 Master 재현 때문). 모르는 사유는 4xx면 `rejected`, 그 밖은 `failed`. 공간 부족 거절도 `reason: "no-space"`. 성공은 허용 칸만(`name`(한 칸 이름)·`drive`(글자 하나)·`set`·`underRoot`·`exists`·`pickId`·`modelsTogether`·`outputsUnderRoot`·`move`(`scopedMove` — state·kind·done·total, 실패·대기일 때만 고정 reason·message)·`plan`(kind·method만)). `redactPaths`는 엔진 기록·무료음악(엔진 소유)용으로만.
- **정체성 기반 복구(11-3·12-4 보강)**: 계획 때 옮길 출발 폴더의 정체성(`fromId`, 볼륨 번호 + 파일 번호 등)을 기록에 넣고, 관측에서 각 경로의 지금 정체성(`id`)을 함께 봄. 옮기는 단계에 `fromId`가 없으면 `needs-check`.
  - 이름 바꾸기 되돌리기: 그 단계 `rename` 의도 기록이 있고 대상 자리 폴더 정체성 = `fromId`일 때만. 의도 기록이 없으면 대상만 보여도 역 rename 0(대상 자리 폴더는 우리 것이 아님 — 원본 정체성 확인만).
  - 저장 후 원본 정리: 설정 `gen === genBefore + 1`·`lastJob === jobId`·두 경로가 대상, 대상 완성 표시, 원본 정체성 = `fromId`일 때만. 이름 바꾼 쪽은 대상 정체성 = `fromId` 확인.
  - 모름·바뀜·애매 → `failed`·`needs-check`·할 일 0, 회원에게는 「폴더 상태를 확인해야 합니다」 고정 안내(읽기 안내만).
- 시험 `engine/tests/modelRoot.test.mjs` 29/29(격리 응답에 내부 글 섞인 6가지 × 사유 3가지, 성공 허용 칸, 의도 없는 역 rename 0, 정체성 다름, 세대·원본 정체성 바뀜 등).

## 14. 응답 값 검사 (Master msg_c2eae4eb1684, Mac msg_43a0bc82eb4a)

- 허용 칸이라도 값이 계약과 다르면 **고치지 않고 그 칸을 뺀다**(경로 값 출력 0). `ok`는 진짜 `true`일 때만 성공.
  - `pickId`: 소문자 16진수 32자 또는 `null`(폴더 창 취소)만.
  - `set`·`underRoot`·`exists`·`modelsTogether`·`outputsUnderRoot`: 실제 참·거짓 값만.
  - `plan.steps[]`: `kind` ∈ `image`·`music`, `method` ∈ `copy`·`rename`·`set`인 단계만(그 밖 단계는 버림, 다른 칸 없음).
  - `move`: 작업 정보 없음(undefined·null)만 `idle`, 정보가 왔는데 객체가 아니거나 `state`가 10개 열거에 없으면 `failed`·`needs-check` 고정 문구(쓰기 보류, 원문·경로 보존 0 — Master msg_56fe6490f902), 정상 `state`는 그대로, `kind` 열거일 때만, `done`·`total`은 0 이상 정수(아니면 0), `reason`은 문자열 열거일 때만(아니면 `failed`/`pending`).
  - `drive`: 영문자 한 글자만(대문자로). `name`: 구분자·드라이브가 섞이면 마지막 한 칸만(`displayName` → `safeBaseName`), 비거나 「.」「..」면 표시 안 함.
  - 실패 `status`: 400~599 정수만(아니면 500), `reason`: 문자열 열거만(아니면 4xx → `rejected`, 그 밖 `failed`).
- 시험 31/31(불명 이동 상태 11가지·정상 10개 포함) — 잘못된 키·타입 결과 구조, 쓰레기 값 묶음 전체에서 경로 모양 0, 이전 정상 계약 응답 그대로.
