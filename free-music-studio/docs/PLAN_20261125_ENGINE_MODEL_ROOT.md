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

### 13-1. 0.8.9 폴더 이름·사용자별 위치·사전 존재 빈 대상 (Master msg_3a17ff40c4c2, ECOM msg_4c2bf51b6990·msg_7ead95921df6, 주인님 결정 원문 `free-image-studio/docs/PLAN_20261125_ENGINE_MODEL_ROOT.md` §10 — 4a34ffc4c·30d211c10)

> 이 절은 1~13절의 폴더 **이름**과 「대상 폴더가 이미 있을 때」 규칙을 갱신한다. 이름·대상 규칙이 앞 절과 다르면 이 절이 기준이다. 코드(`modelRoot.mjs`의 `IMAGE_SUB`·`MUSIC_SUB`, `imageArt.mjs`의 `IMAGE_DIR_NAME` 등)는 아직 옛 이름이며 바꾸는 것은 후속 구현(아래 「후속 구현 후보」).

**이름(새 기본만 바뀜)**

| 항목 | 옛 이름(0.8.8까지·1~9절) | 0.8.9 새 기본 |
|---|---|---|
| 그림 모델 | `ImageModels` | `Image_Model` |
| 음악 모델 | `MusicModels` | `Music_Model` |
| 완성 그림 | `그림` | `Image_Output` |
| 완성 노래 | `노래` | `Music_Output` |
| 엔진 프로그램 | 설치판 기본 위치(C) | **그대로** — 설치 경로는 바꾸지 않음, 모델·결과만 루트(예: `E:\Free_AI_Model`) |

**사용자별 위치(PC마다 따로)**

- 루트·`imageDir`·`modelsDir`·그림 결과·노래 결과 다섯 값은 그 PC의 엔진 설정에만 둔다(서버 저장·전송 0, 격리 사이트에는 이름·드라이브만 — 13절·14절 그대로).
- 각 값은 「루트에서 나온 기본값」인지 「회원이 따로 고른 값」인지 구분해 저장한다(설정 칸 예: `custom: { image, music, imageOut, songs }` 참·거짓). **루트를 바꾸면 기본값인 것만 새 루트 아래로 옮기고, 따로 고른 것은 그대로 둔다**(옮기기 계획 `planRootMove`의 단계에서 빠짐). 따로 고른 것을 기본값으로 되돌리는 것도 회원 버튼으로만.
- 결과 폴더는 지금처럼 루트 옮기기에 따라가지 않는다(8절 결정 그대로). 루트 아래에 있으면 `outputsUnderRoot` 표시만.

**옛 이름·새 이름 — 단일 규칙(기존 회원 보호, 자동 이름 바꾸기·이동·합치기·지우기 0, Master msg_b64eb5b9e185로 하나로 정리)**

종류(그림·음악)마다 따로, 위에서부터 처음 맞는 줄 하나만 적용한다.

| 순서 | 조건 | 쓰는 폴더 |
|---|---|---|
| 1 | 설정 칸(`imageDir`·`modelsDir`)이 비어 있지 않은 문자열 | **그 경로**(옛 이름·새 이름·다른 곳 상관없이). 다른 후보 폴더에 내용이 있어도 고르지 않고 화면에 「다른 자리에도 모델이 있음」 안내만 |
| 2 | 설정 칸이 없음·빈 문자열이고, 후보 O(옛 기본: 그림 `…\AIMaster\ImageModels`, 음악 엔진 데이터 폴더)·N(새 기본: `루트\Image_Model`·`루트\Music_Model`) 중 **내용 판정을 못 한 것이 있음**(읽기 오류·링크·정션) | `needs-check`(고르지 않음) |
| 3 | 설정 칸 없음, O만 내용 있음 | O(계속 사용, 이름 바꾸기 0) |
| 4 | 설정 칸 없음, N만 내용 있음 | N |
| 5 | 설정 칸 없음, 둘 다 내용 있음 | `needs-check` — 두 폴더를 보여 주고 회원이 고름 |
| 6 | 설정 칸 없음, 둘 다 비었거나 없음 | N(처음 받기 직전에 설정에 적음) |

- 설정 칸이 문자열이 아닌 값(null·숫자 등)이면 1이 아니라 `needs-check`(13절 P3의 null 규칙과 같음).
- 옛 이름 폴더는 회원이 「루트 옮기기」를 눌렀을 때만 새 루트의 새 이름으로 들어간다.

모의 예(그림 기준, 루트 `E:\Free_AI_Model`, 옛 기본 `C:\…\AIMaster\ImageModels`):

| 설정 `imageDir` | 옛 기본 O | 새 기본 N | 결과 |
|---|---|---|---|
| `D:\Mine\Pics` | 내용 있음 | 내용 있음 | `D:\Mine\Pics`(1, 안내만) |
| 없음 | 내용 있음 | 없음 | O(3) |
| 없음 | 없음 | 내용 있음 | N(4) |
| 없음 | 내용 있음 | 내용 있음 | `needs-check`(5) |
| 없음 | 빈 폴더 | 빈 폴더(주인님 사례) | N(6) |
| 없음 | 읽기 권한 없음 | 없음 | `needs-check`(2) |
| `null` | — | — | `needs-check` |

**사전 존재 빈 대상(주인님 사례 `E:\Free_AI_Model\Image_Model`·`Music_Model`)과 새 생성 대상 구분**

| 구분 | 판정 | 소유 표시 | 쓰기 | 실패·중단 복구 |
|---|---|---|---|---|
| 새 생성 대상 | 계획 때 없음 → 우리가 배타 생성(`mkdirOwned`, 13절·P6 계약) | `.aimaster-move-<jobId>`(우리가 만든 폴더) | 복사·이름 바꾸기 모두 가능 | 표시와 생성 정체성이 맞을 때만 폴더째 지움(`remove-marked`) |
| 사전 존재 빈 대상 | 계획 때 **진짜 빈 폴더**(링크·정션 아님, 실제 경로 = 그 경로)이고 정체성 `toId`를 기록 | **고정 이름 공유 잠금** `.aimaster-adopt.lock`(대상마다 하나, 이름에 작업 번호 없음) — 내용 = 작업 번호(소유 증거). 아래 「채택 잠금」 | **복사만**(이름 바꾸기로 폴더를 갈아 끼우지 않음 — POSIX는 빈 폴더를 덮어쓰고 윈도우는 거절해 동작이 다름) | **폴더는 절대 지우지 않음**(회원 소유). 아래 「채택 대상 되돌리기」 — 이름이 아니라 정체성으로 확인된 항목만 |
| 내용 있는 기존 대상 | 비어 있지 않음 | — | 거절 409 `target-not-empty`(12-3 `adopt` 예외만) | 해당 없음 |

- 사전 존재 빈 대상의 정체성(`toId`)이 계획 뒤 바뀌었으면(바꿔치기) 쓰기 0·`needs-check`. 빈 폴더였는데 쓰기 직전에 무언가 들어 있으면 409 `target-not-empty`(쓰기 0).

**채택 잠금(사전 존재 빈 대상의 배타 점유 — Master msg_b64eb5b9e185)**

- 작업별 이름(`.aimaster-adopt-<jobId>`)은 두 작업이 서로 다른 이름으로 둘 다 만들 수 있어 배타가 아니다 → 쓰지 않는다. 대상마다 **이름이 고정된** `.aimaster-adopt.lock` 하나를 경합 키로 쓴다.
- **원자적 거절 지점**: `open(대상\.aimaster-adopt.lock, "wx")`(없을 때만 생성) 한 번. 성공한 작업만 소유자이고, `EEXIST`를 받은 둘째 작업은 그 자리에서 409 `busy`(대상에 쓰기·지우기 0, 남의 잠금 읽기·바꾸기 0).
- 소유자는 잠금에 자기 작업 번호를 끝까지 쓰고(부분 쓰기면 보류·잠금 그대로), 다시 읽어 내용 = 자기 작업 번호·대상 정체성 = `toId`·대상 안에 잠금 말고 아무것도 없음을 확인한 뒤에만 복사를 시작한다. 하나라도 어긋나면 `needs-check`(잠금은 증거로 남김).
- 잠금 해제: 작업이 끝까지 성공했거나 되돌리기가 전부 확인돼 끝났을 때만, 잠금 내용 = 자기 작업 번호·대상 정체성 = `toId`를 확인한 뒤 맨 마지막에 지운다. 그 밖(실패·확인 불가)은 잠금을 남겨 다음 작업도 `busy`로 멈추게 한다(회원 확인 대상).
- 새 생성 대상은 배타 `mkdir`가 경합 지점이므로 잠금이 필요 없다(13절·P6).

**채택 대상 되돌리기(이름이 아니라 정체성으로)**

- 작업 기록에 채택 대상 안에 만든 항목마다 **만들기 전** 의도(이름)와 **만든 뒤** 정체성(`dev:ino`)을 남긴다.
- 되돌리기는 먼저 **전부 확인**하고, 하나라도 어긋나면 효과 0으로 `needs-check`:
  - 대상 정체성 = `toId`, 잠금 내용 = 이 작업 번호.
  - 대상 안 항목 목록 = 잠금 + 기록에 정체성까지 남은 항목뿐(모르는 항목 있으면 멈춤).
  - 항목마다 링크·정션 아님, 지금 정체성 = 기록한 정체성(이름이 같아도 정체성이 다르면 멈춤).
  - 의도만 있고 정체성 기록이 없는 항목(만드는 중 끊김)이 실제로 있으면 그 정체성을 확인할 근거가 없으므로 멈춤.
  - 대상·항목 정체성을 못 읽으면(권한·불명) 멈춤.
- 전부 확인됐을 때만 기록된 항목을 지우고, 마지막에 잠금을 지운다(폴더 자체는 남김 — 빈 폴더로 원래대로).
- 완성 표시는 두 경우 모두 `.aimaster-complete-<jobId>`(읽기 계약 P6과 같음).
- 실패할 때 회원 폴더·파일은 그대로 둔다: 출발 폴더는 설정 교체 뒤 완성 표시·정체성 확인 전까지 손대지 않고, 사전 존재 대상은 폴더 자체를 지우지 않으며, 확인 안 되는 것은 남긴다.

**동시 쓰기·교체**

- 엔진 프로세스 하나만 쓴다(15절 P1 연결 문 소유). 같은 엔진 안의 경쟁은 새 생성은 배타 `mkdir`, 사전 존재 빈 대상은 고정 이름 잠금 `.aimaster-adopt.lock`의 배타 생성으로 하나만 성공(둘째는 409 `busy`).
- 대상 폴더 바꿔치기는 생성 정체성(새 생성) / 기록한 `toId`(사전 존재)와 지금 정체성을 쓰기 직전마다 비교해 다르면 멈춤. 운영에서 이 비교를 경로가 아니라 핸들 기준으로 보장하려면 P6의 신뢰 소유자 어댑터(네이티브 핸들 기준 생성·열기)가 필요하며, 그 전까지 실제 쓰기는 보류.

**모의 시험 경계**

- 모든 시험은 `mkdtemp` 시험 폴더의 합성 파일·주입 오류·시험 폴더 안에서만 믿는 시험용 소유자로만. 실제 `E:\Free_AI_Model`·사용자 폴더·운영 엔진·설치판은 건드리지 않음.
- 확인할 것: 새 생성 대상 정상·바꿔치기, 사전 존재 빈 대상 채택(잠금 하나·폴더 보존), 서로 다른 작업 번호 두 개가 같은 빈 대상(고정 잠금으로 하나만·둘째 busy·남의 잠금 그대로), 채택 뒤 실패 되돌리기(정체성이 맞는 기록 항목만 지움·폴더 남음, 모르는 항목·이름 같고 정체성 다른 항목·정체성 기록 없는 항목·읽기 불가면 효과 0), 단일 규칙 모의 예 7줄, 따로 고른 폴더는 루트 바꿔도 단계에서 빠짐.

**후속 구현 후보(범위는 Master가 정함)**

| 후보 | 파일 | 내용 |
|---|---|---|
| N1 | `modelRoot.mjs`·`imageArt.mjs`·시험 | 이름 상수 `Image_Model`·`Music_Model`·`Image_Output`·`Music_Output`(새 기본에만), 옛 이름 읽기 호환·우선순위 1~5 |
| N2 | `modelRoot.mjs`(`planRootMove`)·시험 | 사전 존재 빈 대상 판정(`toId`·`preexisting`), 그쪽은 `copy`만, 따로 고른 값은 단계 제외 |
| N3 | 새 모듈(P6 계열)·시험 | 고정 이름 잠금 `.aimaster-adopt.lock`(내용 = 작업 번호) 배타 생성·해제, 항목별 의도·정체성 기록, 채택 대상 되돌리기(전부 확인 뒤 정체성이 맞는 기록 항목만) |
| N4 | `persist.mjs`/설정 | `custom` 칸 저장·기본값 되돌리기 |
| N5 | `main.mjs`·게이트웨이 | 위를 0.8.9 화면 주소에 연결(실제 쓰기는 신뢰 소유자 어댑터 전까지 보류) |

## 14. 응답 값 검사 (Master msg_c2eae4eb1684, Mac msg_43a0bc82eb4a)

- 허용 칸이라도 값이 계약과 다르면 **고치지 않고 그 칸을 뺀다**(경로 값 출력 0). `ok`는 진짜 `true`일 때만 성공.
  - `pickId`: 소문자 16진수 32자 또는 `null`(폴더 창 취소)만.
  - `set`·`underRoot`·`exists`·`modelsTogether`·`outputsUnderRoot`: 실제 참·거짓 값만.
  - `plan.steps[]`: `kind` ∈ `image`·`music`, `method` ∈ `copy`·`rename`·`set`인 단계만(그 밖 단계는 버림, 다른 칸 없음).
  - `move`: 작업 정보 없음(undefined·null)만 `idle`, 정보가 왔는데 객체가 아니거나 `state`가 10개 열거에 없으면 `failed`·`needs-check` 고정 문구(쓰기 보류, 원문·경로 보존 0 — Master msg_56fe6490f902), 정상 `state`는 그대로, `kind` 열거일 때만, `done`·`total`은 0 이상 정수(아니면 0), `reason`은 문자열 열거일 때만(아니면 `failed`/`pending`).
  - `drive`: 영문자 한 글자만(대문자로). `name`: 구분자·드라이브가 섞이면 마지막 한 칸만(`displayName` → `safeBaseName`), 비거나 「.」「..」면 표시 안 함.
  - 실패 `status`: 400~599 정수만(아니면 500), `reason`: 문자열 열거만(아니면 4xx → `rejected`, 그 밖 `failed`).
- 시험 31/31(불명 이동 상태 11가지·정상 10개 포함) — 잘못된 키·타입 결과 구조, 쓰레기 값 묶음 전체에서 경로 모양 0, 이전 정상 계약 응답 그대로.

## 15. 프로세스 간 작업 기록 소유권 (ENGINE-PERSIST-PROCESS-OWNERSHIP-PLAN, Master msg_c077fcc886aa)

설계만 한다. 제품 코드·실제 파일 시험·설치·빌드·배포는 0이고, 구현 범위는 Master가 검토한 뒤 정한다. 기준 코드: `engine/src/main.mjs`·`gateway.mjs`·`library.mjs`·`security.mjs`·`acestep.mjs`·`modelRoot.mjs`·`persist.mjs`(99c212cd7)·`dispatch.mjs`(668bf16d4), `desktop/main.cjs`(0.8.8).

### 15-1. 지금 코드에서 확인한 사실(근거 줄)

| 번호 | 사실 | 근거 |
|---|---|---|
| F1 | 연결 문은 고정 루프백 포트 하나(`127.0.0.1:47821`)이고, 데스크톱도 같은 번호로 상태를 확인한다 | `gateway.mjs:69` `GATEWAY_PORT = 47821`, `main.mjs:527` `gateway.listen(GATEWAY_PORT, "127.0.0.1")`, `desktop/main.cjs:18` |
| F2 | 데이터 폴더는 `FMS_DATA_DIR` 또는 `%LOCALAPPDATA%\FreeMusicEngine`(맥 `~/Library/Application Support/FreeMusicEngine`). 데스크톱도 같은 식으로 계산하고, 엔진에는 자기 환경변수를 그대로 물려준다 | `main.mjs:35-39`, `desktop/main.cjs:20-22·132-136` |
| F3 | **`listen` 전에 데이터 폴더를 쓰는 동작이 있다**: `mkdir(dataDir)`, 보관함 `library.init()`가 `library-index.json`·`settings.json`을 통째로 다시 씀(원자 쓰기 아님) | `main.mjs:125·137`, `library.mjs:162-179` |
| F4 | **`listen` 결과를 기다리지 않는다**: `listen()` 호출 뒤 바로 다음 줄로 넘어가고, 포트 충돌(`EADDRINUSE`)은 다음 차례(nextTick)에 `error`로 알려져 `process.exit(1)`. uv·ffmpeg가 이미 있으면 그 사이 첫 `await` 전까지 동기로 `startMusicEngineInner`가 실행돼 `acestep-log.txt`를 비우고(`createWriteStream(..., "w")`), `killStaleAcestep()`로 **살아 있는 다른 엔진의 음악 엔진(python)까지 끌 수 있다**(코드 읽기 추정, 실측 전) | `main.mjs:519-534·684-716·581-589`, `acestep.mjs:237-250` |
| F5 | 엔진 설정 `engine-settings.json`을 쓰는 방식이 둘이다. 첫째 `saveEngineSettings`(읽고 합쳐 통째로 쓰기, 원자 아님, 직렬화 없음) — 모델 폴더(332·337)·그림 폴더(405·414)·음질(654). 둘째 설계상 `createSettingsStore.commit`(원자·직렬). 같은 프로세스 안에서도 둘이 겹치면 한쪽 변경이 사라질 수 있다 | `main.mjs:57·332·337·405·414·654`, `persist.mjs` |
| F6 | 종료는 항상 강제다: 데스크톱 `before-quit`·「엔진 다시 켜기」·「예전 엔진 끄기」 모두 `taskkill /T /F`(맥 `SIGTERM`). 엔진의 신호 처리(`SIGINT` 등 → `exit`)는 `/F`에서는 돌지 않는다. 갑자기 꺼지면 데스크톱이 5초 뒤 다시 켠다(3번까지) | `desktop/main.cjs:117-121·141-150·157-162·248-252·271-274`, `main.mjs:684-685` |
| F7 | 데스크톱은 `requestSingleInstanceLock`으로 **데스크톱 창만** 하나로 묶는다. PowerShell로 직접 켠 엔진(`node main.mjs`)은 이 잠금 밖이며, 데스크톱은 상태 응답이 오면 그 엔진을 끄고 자기 엔진을 띄운다 | `desktop/main.cjs:27-30·124-131` |
| F8 | 확정 전 복구는 설정 **세대(gen)만** 비교하고, 설정 경로(`modelsDir`·`imageDir`)가 각 단계의 출발 경로와 같은지는 보지 않는다. 0.8.8은 세대를 올리지 않고 경로만 바꾼다 | `modelRoot.mjs:385`, `main.mjs:332·414` |
| F9 | 음악 엔진은 시작 때 읽은 `modelsDir`로 바로 켜진다(옮기기 중단 뒤에도 반쯤 옮긴 폴더로 켜질 수 있음) | `main.mjs:70-71·709` |

### 15-2. 권한 소유자 — 기존 시작 경계(고정 포트) 재사용

- **결론: 고정 포트 `127.0.0.1:47821`을 잡고 `listening`이 확인된 프로세스 하나를 「데이터 폴더 쓰기 권한 소유자」로 정한다.** 작업 기록(`start`·`intent`·`done`·`clearIfSame`), 엔진 설정 쓰기, 시작 복구, 보관함·대기열·토큰·기록 파일 쓰기는 모두 이 소유자만, 그리고 `listening` 확인 **뒤에만** 한다.
- **재사용할 수 있는 이유**: 포트는 프로세스가 살아 있는 동안만 잡히고, 강제 종료(F6)여도 운영체제가 바로 놓아 준다. 그래서 남은 잠금 파일·PID 재사용 같은 「죽은 소유자」 판정 문제가 없다. 데스크톱 실행·PowerShell 실행·자동 재시작이 모두 같은 번호를 쓰므로(F1·F7) 같은 PC에서 엔진 둘이 동시에 `listening`일 수 없다.
- **제한(구현 전에 풀어야 할 것)**:
  1. F3·F4 — 지금은 소유자가 되기 전에 쓴다. `listen` 전·`listening` 확인 전의 모든 쓰기·프로세스 끄기를 뒤로 옮겨야 소유권이 성립한다.
  2. 포트는 데이터 폴더와 묶여 있지 않다. 지금은 번호가 하나라 「포트 하나 = 엔진 하나 = 모든 데이터 폴더」가 성립하지만, 포트 번호를 바꾸거나 시험용 번호를 쓰면 깨진다. 그래서 시험용 번호는 `FMS_DATA_DIR`이 기본 데이터 폴더와 **다를 때만** 허용한다(15-6).
  3. 다른 프로그램이 그 포트를 잡고 있으면 우리 엔진은 켜지지 않는다(쓰기 0이므로 안전, 지금과 같은 안내).
  4. 같은 주소·포트의 배타성은 운영체제 소켓 옵션에 달려 있다(윈도우 `SO_EXCLUSIVEADDRUSE`·`SO_REUSEADDR`, 맥 `SO_REUSEADDR`). Node 기본값에서 다른 프로세스가 같은 `127.0.0.1:47821`을 다시 잡지 못하는지는 **실측 전**이다 → 합격 기준 6.
  5. 다른 윈도우 사용자는 데이터 폴더가 다르지만(F2) 포트는 PC 전체에서 하나라 두 번째 사용자의 엔진은 켜지지 않는다(지금과 같음, 데이터 경쟁 없음). `FMS_DATA_DIR`로 두 사용자가 같은 폴더를 가리키는 경우는 지원하지 않는다(문서로 명시).
- **다른 안을 고르지 않은 이유**: 데이터 폴더 잠금 파일(`wx` 배타 생성 + PID·시작 시각)은 강제 종료 뒤 남은 잠금을 판정해야 하고, PID 재사용·시각 차이로 애매하면 쓰기 0이 되어 회원이 계속 막힌다. Node에는 윈도우 공유 거부 열기가 없어 파일 핸들 잠금도 쓰기 어렵다. 포트 소유권은 이미 있는 경계이고, 프로세스가 죽으면 저절로 풀린다.

### 15-3. 시작 순서(제안)

1. 설정·토큰·기록은 **읽기만** 한다(지금처럼). 데이터 폴더·보관함 쓰기, 기록 파일 비우기, 남은 음악 엔진 끄기는 하지 않는다.
2. `listen`을 Promise로 감싸 `listening`을 **기다린다**. `error`(EADDRINUSE·EACCES 등)면 쓰기 0으로 안내한 뒤 종료한다.
3. 소유자가 된 뒤: `mkdir`·`library.init` 쓰기·`acestep-log.txt` 열기 → `createSettingsStore`·`createMoveJournal`을 **한 인스턴스씩** 만든다. F5의 `saveEngineSettings`도 이 저장소의 `update`로 바꿔 쓰는 곳을 하나로 모은다.
4. 시작 복구: `createRecoveryDispatcher({ plan: planRecovery(...), fx, journal })`를 **음악 엔진 시작·그림 엔진·모델 루트 주소보다 먼저** 한 번 돌린다.
   - `idle`·`settled` → 설정을 다시 읽어 `applyHeavyDir` 후 음악 엔진을 켜고, 그 뒤 게이트웨이에 `ctx.modelRoot`를 넣는다(넣기 전에는 6개 주소 404, 12절 그대로).
   - `recovering`(정리 확인 남음)·`failed`/`needs-check` → 음악 엔진을 기록 속 경로로 켜지 않는다(F9). 모델 루트 상태는 「확인 필요」, 쓰기 0. 음악 생성은 `modelsDir`가 기록의 어느 단계와도 관련 없을 때만 켠다.
5. 그 뒤 기존 순서(도구 받기 → 남은 음악 엔진 끄기 → 음악 엔진 켜기)로 간다.

### 15-4. 두 실행 경쟁·비정상 종료·종료 순서

- **두 실행 경쟁**: 동시에 켜면 `listening`은 하나만 성공한다. 진 쪽은 15-3의 1~2단계만 했으므로 데이터 폴더 쓰기 0·다른 엔진의 python 끄기 0·기록 파일 비우기 0으로 끝난다. 데스크톱 자동 재시작(F6)이 앞 엔진이 포트를 놓기 전에 켜도 같다(진 쪽은 5초 뒤 다시 시도).
- **비정상 저장·종료 뒤 재개**: 작업 기록·엔진 설정은 같은 폴더 임시 파일 → 이름 바꾸기(원자)라 반쯤 쓴 파일은 남지 않는다. 어느 단계에서 강제 종료돼도 다음 소유자가 15-3의 4단계에서 「의도 기록 + 관측 + 정체성」으로 판단한다(11-3·13절). `clearIfSame` 도중에 꺼지면 다음 시작에 기록이 있으면 같은 판단을 다시 하고, 없으면 `idle`. 남은 `.<이름>.tmp-*` 파일은 판단에 쓰지 않고, 소유자가 된 뒤 자기 파일 이름 모양만 지운다.
- **종료 순서**: 지금처럼 강제 종료를 유지한다(0.8.8 데스크톱과 같음 — 새 종료 주소를 만들지 않음). 옮기기 중 종료는 위 재개로 처리한다. 엔진이 먼저 꺼지고 python이 남아도 포트는 이미 풀리며, 다음 소유자가 `listening` 뒤에 남은 python을 끈다(지금의 `killStaleAcestep`을 뒤로 옮긴 것).
- **기존 0.8.8**:
  - 업그레이드: 0.8.8에는 작업 기록이 없으므로 새 판 첫 시작은 `idle`. 설정은 모르는 칸까지 보존하고(`createSettingsStore` 시험 그대로), `gen` 칸이 없으면 0으로 본다.
  - 다운그레이드(새 판 옮기기 중단 → 0.8.8 재설치): 0.8.8은 작업 기록 파일을 모르고 건드리지 않으며, `saveEngineSettings`의 합쳐 쓰기라 `gen`·`lastJob` 칸은 남는다. 그런데 **세대를 올리지 않고 경로만 바꿀 수 있다(F8)**. 그러면 다시 새 판이 켜졌을 때 확정 전 판단이 세대만 보고 되돌리기를 시도할 수 있다. 보완: 확정 전에는 설정의 해당 칸이 각 단계 `from`과 같아야 하고, 아니면 `settings-changed`·`needs-check`(현재 `modelRoot.mjs:385` 근처 확인 추가 범위).

### 15-5. 잠금·권한 불명이면 쓰기 0

- `listen` 실패(이유와 상관없이) → 종료, 데이터 폴더 쓰기 0.
- 작업 기록·설정 읽기 거절(EACCES 등)·손상 → `needs-check`, 기록 보존(이미 구현: `planRecovery`·`classifyJournalRead`·`clearIfSame`).
- 데이터 폴더가 읽기 전용이거나 임시 파일 쓰기가 실패하면 → 원래 파일 그대로, 오류 보고(`writeAtomic`).
- 소유권 상태를 알 수 없는 경우(시험용 번호 규칙 위반 등) → 시작 거절.

### 15-6. 형식·사용자 경로 보존

- 작업 기록 형식(`jobId`·`genBefore`·`steps`·`ops`·`intents`)과 파일 이름 `model-root-move.json`은 그대로, 변환 0.
- 엔진 설정은 모르는 칸을 보존하고, 바뀌는 칸은 옮기기 확정(`commit`)과 회원이 고른 값뿐이다. 회원이 고른 저장 폴더·노래 폴더·그림 결과 폴더는 옮기기 계획 밖에서 바꾸지 않는다(결과물은 따라가지 않음 — 결정 사항 그대로).
- 시험용 포트 `FMS_GATEWAY_PORT`(가칭)는 `FMS_DATA_DIR`이 있고 기본 데이터 폴더와 다를 때만 받고, 아니면 시작을 거절한다. 시험 모드에서는 `killStaleAcestep`·도구 받기·음악 엔진 실행을 가짜로 바꾼다(회원 PC의 실제 엔진을 끄지 않게).

### 15-7. 합격 기준(지정 임시 폴더에서만)

모든 시험은 `FMS_DATA_DIR=<시험 임시 폴더>`·시험용 포트·가짜 음악 엔진으로 하며, 실제 데이터 폴더·47821번·회원 python은 건드리지 않는다.

1. **두 실행 경쟁**: 같은 임시 폴더로 엔진 둘을 동시에 20번 켠다 → 매번 `listening` 1개, 진 쪽 종료 코드 1, 진 쪽이 만든 쓰기 0(시작 전후 폴더 전체 파일 목록·크기·해시 같음, 기록 파일 비우기 0, 가짜 python 끄기 호출 0).
2. **강제 종료 재개**: 작업 기록 각 지점(시작 직후·각 `intent` 뒤·각 동작 뒤·`done` 전·설정 확정 중 임시 파일만 있을 때·이름 바꾸기 직후·`clearIfSame` 삭제 직후)에서 프로세스를 강제 종료 → 다시 켜면 13절 표대로 `idle`/원래대로/저장 후 정리/`needs-check`, 회원 폴더 내용 해시 보존, 같은 동작 두 번 0.
3. **종료 순서**: 옮기기 중 데스크톱식 강제 종료 → 재개 2와 같은 결과. 0.8.8 설정 파일(작업 기록 없음)로 새 판 시작 → `idle`, 설정 바이트 그대로(읽기만). 다운그레이드 흉내(확정 전 기록 + 경로만 바뀐 설정, 세대 그대로) → `needs-check`, 할 일 0.
4. **잠금·권한 불명**: 시험용 포트를 다른 프로그램이 먼저 잡음 → 엔진 종료, 쓰기 0. 기록 파일 읽기 거절·데이터 폴더 읽기 전용 → `needs-check`·기록 보존·쓰기 0.
5. **형식 보존**: 99c212cd7 형식 기록을 그대로 읽어 복구하고, 설정의 모르는 칸을 보존한다.
6. **포트 배타성 실측**: 윈도우·맥에서 같은 `127.0.0.1:<시험 포트>`를 두 번째 프로세스가 기본 옵션·`SO_REUSEADDR`로 잡으려 하면 실패해야 합격.
7. **설정 쓰는 곳 하나**: 음질 저장과 옮기기 확정을 동시에 100번 → 두 변경 모두 남음(F5 해소 확인).

### 15-8. 구현 범위 후보(Master 결정용, 순서대로 한 범위씩)

| 범위 | 파일 | 내용 | 실제 OS |
|---|---|---|---|
| P1 | `main.mjs` | `listening` 기다리기, F3·F4의 쓰기·끄기를 그 뒤로 | 0(시작 순서 시험은 주입 서버로) |
| P2 | `main.mjs`·`persist.mjs` | `saveEngineSettings` → 한 `createSettingsStore` 인스턴스의 `update` | 0 |
| P3 | `modelRoot.mjs` | 확정 전 설정 경로 = 단계 `from` 확인(F8) | 0 |
| P4 | `main.mjs` | 시작 복구 연결(15-3의 4단계), 결과에 따라 음악 엔진·`ctx.modelRoot` 넣기 | 0(주입) |
| P5 | 시험 도구 | 시험용 포트·데이터 폴더 규칙, 가짜 음악 엔진, 15-7을 임시 폴더 프로세스 시험으로 | 임시 폴더만 |
| P6 | 실제 파일 어댑터 | `stat({bigint})`·`realpath`·표시 파일 — 별도 승인 | 임시 폴더만 |

P1 전에는 어떤 범위도 실제 데이터 폴더에 연결하지 않는다. 같은 인스턴스 직렬화(99c212cd7)는 P2·P4에서 인스턴스를 하나로 모을 때만 의미가 있고, 프로세스 사이 배타는 P1의 포트 소유권이 맡는다.
