# 엔진 모델 루트 하나로 — 읽기 설계 (ENGINE-MODEL-ROOT-DESIGN, 2026-11-25)

- 작성: Claud(Music) `CC-MUSIC-01`, Master msg_6526af2d3384. 요청: ECOM 협의 `03eb28a19`(이 폴더 `docs/IMPROVEMENTS.md` 「이미지·음악 저장 폴더 한 루트」).
- 주인님 원문: 「음악 모델과 이미지 모델을 같이 사용한다면 이미지 자동화 쪽을 기본 저장 폴더로 잡고 음악폴더는 이미지 폴더에 있는 엔진을 같이 가져와서 사용하는 구조로」.
- 범위: **설계만**. 엔진·웹 코드, 버전(0.8.9 고정), 설치판, 빌드, 배포, 실제 이동·삭제는 설계 수락과 별도 순번 뒤. 기준 엔진: 공식 0.8.8(`1d0c36e50`).
- 역할: 엔진·무료음악 계약 = Music, 무료 이미지 화면 = ECOM.

## 현재 작업 점유 — ENGINE-089 Phase 2

2026-11-27 Codex-master 등록. 공용 점유표와 작업표에 기존 미커밋 변경이 있어 이 엔진 플랜에서 아래 범위를 고정한다. 착수 전에도 공용 표와 대상 파일 상태를 재확인한다.

| 작성자 | 정확한 경로 | 기준 및 다음 조치 |
| --- | --- | --- |
| Codex(Music) `CC-MUSIC-01` | `engine/src/main.mjs`, `engine/src/startup.mjs`, `engine/src/bootRecovery.mjs`, `engine/tests/startup.test.mjs`, `engine/tests/bootRecovery.test.mjs`, `engine/tests/startupPort.test.mjs` | 엔진 트리 `836490f41f5f0170c30e1764126d6d2ab9726850`, helper 트리 `0ecc0e330f5ed500fe724999159fd2371c79b8ad`. 먼저 공유 작업공간 밖에서 고정 패치와 메모리 대역 검증 근거를 제출한다. Codex-master가 근거와 현재 여섯 경로를 대조한 뒤 공유 반영을 배정한다. |

0.8.9 정식 설치 후보의 순서는 Phase 2와 쓰기 프로세스 종료 검증, helper 포함 설치물 및 플랫폼별 SHA-256 고정, 동일 후보의 무료음악·무료이미지 설치 검수, 승인 후 공개 manifest 전환이다. Mac 설치물은 APFS 실기 검증 후 포함한다. 공개 manifest의 현재 Git 기준은 0.8.8이다.

**격리 결과와 다음 작업.** Music 보고 `msg_8e6d587162c4`의 5경로 패치와 메모리 대역 검증 55/55를 확인했다. 패치 SHA-256은 `a77e064b212797b7263a327e60dbf8a23f1110bafdd562d3bd1038bcaa36f463`이다. 이 패치는 실제 소유권 및 복구 어댑터가 연결되지 않은 시작 진입점을 보류하므로 단독 적용하면 정상 기동도 보류된다. Codex-master가 재사용할 helper·복구 코드와 결선 대상 파일, 정상·실패 인수 조건, writer 종료·APFS 시험 범위 정리를 Music에 요청했다(`msg_abaa700e25ac`). 결선 후보를 검토할 때 앞서 등록한 범위를 다시 대조한다.

**결선 선행조건.** Music 문서 `msg_08558566f70d`의 SHA-256 `fe371765719b6c9a0a42188dcbb8555ab1bbad968664f086bc0f6ee1f200c3c0`과 현재 Windows 제품 helper 미결선 보고를 확인했다. Phase1 후보 `1576ca8b`의 고정 7경로를 현재 기준과 대조하는 일만 배정했다(`msg_134b505981a3`). helper 반영과 Node 9경로는 후보·검수 근거를 회수한 뒤 범위를 등록한다.

**Windows helper 7경로 반영 점유.** 후보 `1576ca8b`의 패치 SHA-256 `87478d9c776a96042b8147bfcc40085e42f3e61390ee7b18c8f5f553b455a334`, 대상 helper 트리 `bea2678194288af9c151358e0a4ce6ddeaab522d`. 현재 기준 helper 트리 `0ecc0e330f5ed500fe724999159fd2371c79b8ad`. 첨부와 현재 기준 적용 검사 확인. 등록 담당은 Codex(Music) `CC-MUSIC-01` 한 명이다. AIF 공유 작업의 점유 해제와 다른 공유 작성자가 없음을 확인한 뒤 아래 경로만 반영한다. 독립 검수 기록은 기존 실행 근거이며 Mac APFS 확인은 별도다. 완료 후 커밋과 결과 helper 트리를 제출하고 이 점유 해제를 기록한다.

- `engine/owner-helper/data_owner_windows.go`
- `engine/owner-helper/main.go`
- `engine/owner-helper/owner_lease_other.go`
- `engine/owner-helper/owner_lease_windows.go`
- `engine/owner-helper/owner_lease_windows_test.go`
- `engine/owner-helper/protocol.go`
- `engine/owner-helper/protocol_test.go`

**Windows helper 점유 해제.** `3e8dfab476657dbc9e8f960eca65b806731f1bb0`의 정확한 7경로와 helper 트리 `bea2678194288af9c151358e0a4ce6ddeaab522d`를 확인했다. Music이 점유를 반환했다(`msg_567605bc93a7`).

**후속 격리 검증.** `ownerLeaseTransport.mjs` 및 대응 시험은 메모리 stdio 5/5, `ownerLeaseOpener.mjs` 및 대응 시험은 NTFS 파일과 대역 프로세스 6/6을 담당이 보고했다. 패치와 로그의 SHA-256을 확인했다(`msg_13186cd3a19a`, `msg_5ea2c9615ae3`). Music은 격리 신규 `engine/owner-helper/owner_lease_executable_guard_windows.go`와 `engine/owner-helper/owner_lease_executable_guard_windows_test.go`만 사용해 바이너리·상위 경로 고정과 실패 시 실행 차단을 검증 중이다(`msg_a21c8d8e0b3c`). 실제 helper 실행, 공유 경로 적용과 기동 연결은 이후 단계다.

**실행 경로 고정 결과.** 담당 NTFS 합성 2/2, 패치 SHA-256 `4324c09cc64f635281886898e808e8368b66145f83b14dbeb3fb471f98cf58ec`, helper 결과 트리 `442460d2da33ecb48f812c46135223db4f3851cf`. MacMini가 SMB 패치·기준 ZIP·로그와 두 경로의 코드를 독립 대조했다. Windows 재실행과 APFS는 미검증이다. launcher 설계에 따라 Windows 실행·종료 수명과 설치 경로 보호를 검증한다(`msg_dbe29a0c9010`, `msg_9a0d9914e3dc`).

**Windows Job·stdio 후보.** 기존 두 Go launcher 경로의 격리 결과 트리 `f2cfe2dee218825f16b2f06608d3a3328363b058`, NTFS 합성 12/12와 고정 패치·로그를 확인했다(`msg_304484185d50`). 임시 controller가 broker 종료 후 자식·손자 종료를 확인할 때까지 보호 핸들을 유지하는 범위를 Music이 수락했다(`msg_0c91856f22a9`). 제품의 보호 주체와 실제 helper·Node·설치 연결은 후속이다.

**강제 종료 보호 수명.** 담당 합성 3/3, helper 결과 `41790024ad3a005c363c0343f0af5e888a8a88a3`, 패치 `3632b7f242d279b45e69487b30ec64681028356d9ab357d04e879c60727fd8f8`와 로그 지문을 확인했다. 시험 controller는 강제 종료 뒤 정확한 자식·손자 종료 및 Job 잔여 0까지 디렉터리와 바이너리를 보호했다. 제품 보호 주체·동시 종료·서명과 실제 실행 연결을 위해 정확한 구현 범위와 검수 묶음을 Music에 요청했다(`msg_73245f7dda03`, `msg_4bd737bee88d`).

**제품 연결 착수.** `D:/Tools/fms-owner-qa/engine089-windows-integration-41790024/`의 고정 계획과 SHA-256 35개를 확인했다. 공유 기준 `3e8dfab47`, 재구성 engine `f04d70c42d81bf98aac1a92ffef8108ce9540770`, helper `41790024ad3a005c363c0343f0af5e888a8a88a3`. MacMini는 Tistory 검수 뒤 고정 묶음을 대조한다. Music은 재구성 helper 위에 신규 `engine/owner-helper/owner_guardian_windows.go`와 `engine/owner-helper/owner_guardian_windows_test.go`만 임시 사본에서 작업한다. 공유 편집은 별도 등록한다(`msg_1bb5fcd8a487`, `msg_856b260b36b6`, `msg_8dd1a53ecba2`).

**Windows 배치 신뢰.** `ENGINE-089-WINDOWS-PLACEMENT-TRUST.md` SHA-256 `582260de295d3bd183dfb8cd8d49de4e3233e054ac5cf6457e01e89542ec5724`를 확인했다. 담당 읽기 대조에서 현재 사용자별 설치·상위 폴더가 사용자에게 쓰기를 허용하며, SHA가 맞는 보관 0.8.8 설치 파일은 무서명이다. 임시 후보로만 `owner_guardian_trust_windows.go`와 대응 시험을 배정했고, 승인된 서명자·보호 위치 및 설치 방식은 별도다(`msg_013f6e2417ad`, `msg_6539e1f0fe52`).

**Windows OS 신뢰 검증기.** 담당 합성 9/9, helper `1a387ec51de116e36adbc04961320641d50f9aa7`, 패치 `fe06f1225e40fdacf68c1c5438157e9bea58a8f84b5d1e591075b66934d5465b`와 로그 지문을 확인했다. 쓰기 가능한 ACL과 무서명을 거절했으며 실제 승인된 signer·설치 보호 위치·부트스트랩은 미검증이다. 다음은 동시 종료 후 `armed` 상태 보존의 격리 검수다(`msg_f12a3e09e571`, `msg_e1971036b65b`).

**Windows 재시작 비교.** 신규 `owner_guardian_restart_windows_test.go` 한 파일, helper `ab4758f4d640af8d98d4bcc3b70585e486879ade`, NTFS 합성 12/12의 패치·로그 지문을 확인했다. 비정상 종료 뒤 기존 `armed` 자료와 파일 ID를 보존했고 정상 종료가 증명된 경우에만 시험 writer를 허용했다. 보호 설치 방식 결정과 병행해 합성 Go helper 통합 검수를 진행한다(`msg_f7daf0106256`, `msg_45c0bd5058e4`).

**Windows 합본 회귀.** 14패치 engine `5264fa5e5971887dfa1780419fe91b4962ff410b`, helper `ab4758f4d640af8d98d4bcc3b70585e486879ade`의 담당 NTFS 합성 Go 회귀에서 상위 127건·하위 188건 통과, 예상 건너뜀 11, 실패 0이었다. 로그 SHA-256 `7d501e0e69cd0862e9ded5e6523dfb7ead929b3ec9d8a1b1c0008685651c6976`과 재구성 기록을 확인했다. 같은 합본의 Node 시작·복구 초점 검수를 배정했다. 보호 설치 방식과 제품 서명자는 결정 대기다(`msg_79aae48b64d5`, `msg_2a9593c697f4`).

**Node 합본과 저널 읽기.** 고정 엔진의 Node 합성 77/77, 로그 SHA-256 `aad55376245bd1aa46a333eb1266cb833d1294d0ab68fc8f5a77ad8a2b473a03`을 확인했다. 새 v3의 같은 lease·nonce 저널 읽기를 Go와 대응 Node 어댑터에서 격리 검증하고 v1/v2를 유지한다. 실제 제품 시작·writer·패키징은 후속이다(`msg_4fbf74ce427a`, `msg_f01a90cacaf2`, `msg_d2ea1f39e7ab`).

**고정 v3 저널 후보.** 13경로의 격리 결과 engine `42b336f1ea26b5cc4bfc693f46887d0be74fd161`, helper `ccb3bb8667a1cb3c70f82dfcc91f1fe9f76c09fb`의 패치·Go·Node 로그와 Windows 독립 검수 ZIP 지문을 확인했다. 담당 Go 상위 5/하위 4, Node 83/83이다. 등록 Windows Tester의 연결을 확인한 뒤 독립 NTFS 검수를 진행한다. 대기 중 Music은 gateway·queue의 쓰기 시작 차단과 작업 종료 경계를 읽기 대조한다(`msg_eb9d457c4e1f`, `msg_75d18a3423fd`, `msg_215da98d8e3d`).

**gateway·queue 종료 격리 후보.** 동일 lease에서 작업 시작과 승인된 작업 종료를 추적하는 다섯 파일의 결과 engine `401a376f4ace24eced2b2a0992c094171212efad`, 패치 `082ac3ec2a39cda5e249b6a8ecca596856f6e3bc0c58bb478b246704de076165`와 Node 30/30 로그 지문을 확인했다. 가상 공급자의 종료 조건을 시험했고 실제 OS 프로세스 및 제품 `clean` 연결은 후속이다. Music이 고정 인계와 다음 writer 경로를 준비한다(`msg_34d0b13776a8`, `msg_41d6f3032bfa`).

**다운로드 종료와 YuE2 다음 범위.** Music의 다운로드 합성 검수 17/17과 패치·로그 지문, 파형과 분리된 독립 검수 ZIP SHA-256 `127bfdd5e65f3141569575ea3410b97fbfbdff3775604f64fd97e0fe1df83132`를 확인했다. 후보 engine `4fd7ac55ee096a8acb38523f9d7864b338834d62` 기준 다음 격리 단위는 `download.mjs`, `yue2.mjs`, `yue2RuntimeDrain.test.mjs`다. 가짜 tar에서 같은 lease의 종료 증거와 후보 표식을 검수하고 기존 런타임·ZIP을 보존한다. 실제 tar, 제품 결선, Windows 독립 시험과 APFS 검수는 후속이다(`msg_069adbace317`, `msg_4b0fd030e085`).

**YuE2 압축 종료 격리 결과.** 담당 Node 합성 22/22, 패치·로그 지문과 3경로를 확인했다. 결과 engine `4a5435158e4d05d40da9e4dc76b71648d1e75b60`. 가짜 tar 종료, 구조 확인과 정리 뒤에만 후보 `.version`을 기록하고 기존 런타임·ZIP을 보존했다. Music은 별도 독립 인계와 보호된 실제 tar·입출력·Job 연결 조건을 정리한다(`msg_b87b8ed903eb`, `msg_fc64c0e27eed`).

**보호된 제품 입력과 YuE2 독립 인계.** 별도 YuE2 ZIP `6e10f7506ea386716e9574d73ab7d08548bb76ca4a58ee2490eaa63500be0ca1`과 내부 4항목 대조 완료. MacMini는 기존 순번 뒤 정적 대조를 수락했다. 두 Windows 배치안 모두 제품 helper·launcher·guardian, 보호 `owner-pins.json`, 실제 private 채널·Job 결선이 선행한다. 텍스트 스테이징 검수 11/11과 보고 지문을 확인했으며 실제 패키지 입력은 미확정이다(`msg_d0f8c806f942`, `msg_512af3f84c93`, `msg_7bf42340375d`, `msg_05d6c902162d`).

**YuE2 정확한 기준 독립 확인.** 초기 Mac 임시 적용은 다운로드 변경 전 기준의 부분 대조였다. 고정 Git 객체 인계와 다운로드 ZIP으로 순서대로 재구성한 결과 최종 root/engine/helper 및 변경 blob 3개 일치를 확인했다. 실제 tar·Windows Job·보호된 입출력·제품 결선, Windows 설치·서명 및 Mac APFS 실기는 남아 있다(`msg_c034c74baf95`, `msg_2b66cdb16bf6`, `msg_93683fb2788c`).

**0.8.9 전환 전 공개 다운로드 기준.** 기존 이미지·이커머스 인계 세션에서 무료음악·무료이미지 0.8.8 목록 HTTP 200, 무료이미지 다운로드 302, 0.8.5·0.8.6·0.8.8 직접 링크 HEAD 200과 첫 16바이트 206을 보고했다. 현재 저장소 0.8.8 목록과 표시 SHA가 일치한다. 공개 설치물 전체 해시와 새 설치본 검수는 정식 승인 후보 뒤 확인한다(`msg_7728d4327b55`).

**영상 세션 쓰기·종료 격리 범위.** 고정 engine `4a5435158e4d05d40da9e4dc76b71648d1e75b60`의 영상 세션 읽기 대조를 확인했다. `engine/src/video.mjs`와 신규 `engine/tests/videoDrain.test.mjs`에서 합성 스트림의 입장·조각·닫힘을 검수한다. 기존 실제 ffmpeg·게이트웨이·제품 호출 및 운영 설치는 별도다(`msg_b7307908a888`).

**영상 입력 종료 결과와 공개 기준 보강.** 합성 13/13, 반복 130/130, 결과 engine `41f281cf488187a8567f84cd630be9583d28c13b` 및 패치·로그 지문을 확인했다. 실제 ffmpeg의 후손·전용 채널·제한된 stderr와 제품 연결은 후속이다. 공개 Windows 0.8.5·0.8.6·0.8.8 EXE 전체 SHA 3/3 일치 보고를 반영했다. 0.8.9 정식 설치 및 배포는 별도다(`msg_317e19c6bc0e`, `msg_e0b415fdcca5`, `msg_8ecc61d769f5`).

**공개 전환 오프라인 12/12.** 무료음악·무료이미지·데스크톱 대응을 대역으로 확인했다. 이미지 호환은 공개 목록의 상대 Windows EXE 주소를 전제로 하고, 리다이렉트 성공과 설치물 SHA-256은 각각 확인한다. 0.8.8 트레이의 다운로드 클릭은 실제 기기에서 확인하고 목록 복구와 설치 버전 복귀는 각각 검수한다(`msg_135b6fc4aca7`).

**0.8.8 기존 폴더 업그레이드.** Windows 통합안 `msg_04940f2655df`에서 기존 무표식 폴더는 현재 신규 등록과 기존 clean 잠금 획득 모두를 통과하지 못함을 확인했다. 정상 신규 설치 검증 외에 기존 사용자 폴더의 보존형 등록과 실패 시 복귀를 검증해야 정식 0.8.9 업그레이드로 출고할 수 있다. 읽기 전용 사전 판정 및 등록 설계는 `msg_3669ddeeadb3`으로 배정했다.

설계 `msg_5af1f50e1164`의 파일 지문을 확인했다. 다음은 임시 사본에 신규 `engine/src/legacyDataPreflight.mjs`와 `engine/tests/legacyDataPreflight.test.mjs`만 작성해 이전 writer 종료·재실행 차단, 동일 폴더, 저널 부재를 읽기 증거로 판정하는 단계다(`msg_cb012dc5e8a3`). 실제 등록과 설치기는 이후 통합 범위다.

읽기 사전 판정 수정안과 로그의 지문을 확인했다(`msg_acaec2263457`, 담당 메모리 시험 4/4). 실제 쓰기 프로세스 종료와 기존 폴더 등록은 미검증이다.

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
| 2 | 설정 칸이 없음·빈 문자열이고, 후보 O(옛 기본: 그림 `…\AIMaster\ImageModels`, 음악 엔진 데이터 폴더)·N(새 기본: `루트\Image_Model`·`루트\Music_Model`) 중 **내용 판정을 못 한 것이 있음**(읽기 오류·링크·정션·정체성 불명, 있다고 확인한 뒤 읽는 도중 사라짐·교체·실제 경로 바뀜 — N1 `505cac898`) | `needs-check`(고르지 않음, 경로·저장 힌트 없음) |
| 3 | 설정 칸 없음, O만 내용 있음 | O(계속 사용, 이름 바꾸기 0) |
| 4 | 설정 칸 없음, N만 내용 있음 | N |
| 5 | 설정 칸 없음, 둘 다 내용 있음 | `needs-check` — 두 폴더를 보여 주고 회원이 고름 |
| 6 | 설정 칸 없음, 둘 다 비었거나 없음 | N(처음 받기 직전에 설정에 적음) |

- 「설정 칸 없음」은 칸이 기록되지 않음(undefined)과 빈 문자열 `""` 둘뿐이다. 문자열이 아닌 값(null·숫자 등)이면 1도 「없음」도 아니라 `needs-check`(13절 P3의 null 규칙과 같음).
- 「없음」(missing)은 첫 관측에서 바로 없다고 확인된 것만이다. 있다고 확인한 뒤의 사라짐·오류는 2번(판정 못 함)이다.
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

**채택 잠금(사전 존재 빈 대상의 배타 점유 — Master msg_b64eb5b9e185, 잠금 정체성·세대·조건부 해제 Mac msg_9b01bcc00c09·Master msg_108dcbd74bc6)**

- 작업별 이름(`.aimaster-adopt-<jobId>`)은 두 작업이 서로 다른 이름으로 둘 다 만들 수 있어 배타가 아니다 → 쓰지 않는다. 대상마다 **이름이 고정된** `.aimaster-adopt.lock` 하나를 경합 키로 쓴다.
- **원자적 거절 지점**: `open(대상\.aimaster-adopt.lock, "wx")`(없을 때만 생성) 한 번. 이것은 **경합 자리**일 뿐이다 — `wx`에 성공한 시도도 아래 5단계에서 `lockId`를 저널에 영속 기록하기 전까지는 소유자가 아니다. `EEXIST`를 받은 시도는 그 자리에서 409 `busy`(대상에 쓰기·지우기 0, 그 잠금 파일 읽기·바꾸기·지우기 0).
- **획득 순서(각 단계 뒤에 끊겨도 아래 「중단·부분·교체」로 판정 가능하게)**:
  1. 작업 기록(저널)에 잠금 의도 `{ toId, attemptId }`를 먼저 남긴다(`attemptId` = 이번 획득 시도마다 새로 만드는 고유 값 — 「이번 시도의 의도」를 다른 시도의 의도와 구분하는 유일한 근거). 저널에는 이미 `jobId`와 `genBefore`가 있다 — `genBefore`는 작업 시작 때 찍은 **설정 세대의 스냅숏**(P0 `persist.mjs`)이고 저널의 의도·완료 기록이 늘어나도 **바뀌지 않는다**.
  2. `wx`로 잠금 생성. **`wx`는 경합 자리(누가 먼저 만드는가)일 뿐이고, 소유는 5단계에서 `lockId`가 저널에 영속 기록돼야 성립한다** — 둘을 섞지 않는다. 새 획득 중 `EEXIST`면 409 `busy`: 지금 있는 잠금 파일은 **읽지도 바꾸지도 지우지도 않는다**(누구 것인지 판단하지 않음). 그것이 이전 시도의 흔적인지는 새 획득이 아니라 재시작 확인(아래 「재시작에서 새 획득으로 다시 들어가지 않는다」, L3·W3·W5)에서만 다루며 결과는 `needs-check`다. 정리하는 것은 **이번 시도의 미완료 의도 기록**(저널에 `lockId` 없이 남은, 같은 `attemptId`의 의도)뿐이고, 그것도 직렬 구간 안에서 「지금 저널 최신본 = 방금 내가 쓴 의도 그대로(`attemptId` 포함)」(`clearIfSame` 방식 조건 비교)일 때만 지운다. 어긋나면 정리 0·보류.
     - **소유의 두 층을 구분**: `wx` 승자(파일을 먼저 만든 시도)는 아직 소유자가 아니다. 5단계에서 `lockId`까지 저널에 영속 기록한 시도만 소유자다. `wx`에 이겼지만 `lockId` 기록 전에 끊긴 시도는 소유를 주장할 근거가 없다(L3·W3).
     - **재시작에서 새 획득으로 다시 들어가지 않는다**: 엔진을 다시 켰을 때 저널에 이전 시도의 의도가 남아 있거나(`lockId` 없음) `lockId`가 빠져 있으면, 그 의도·잠금 파일을 증거로 그대로 두고 `needs-check` — 새 `attemptId`로 다시 `wx`를 시도하지 않고, 이전 시도의 의도를 「이번 시도의 의도」로 보고 지우지도 않는다.
  3. **연 핸들 그대로** 작업 번호를 끝까지 쓰고 디스크에 확정(fsync)한다. 짧게 써지면 부분 잠금이다.
  4. 같은 핸들로 잠금 **자체의 정체성** `lockId`(`dev:ino`, 확정 식별자 — N2와 같은 규칙: inode 1 이상)를 읽는다.
  5. 저널에 `lockId`를 기록한다. 이 기록이 끝나야 「잠금 소유」가 성립한다.
- **작업 식별(바뀌지 않는 넷)**: `jobId` + `genBefore` + `toId` + `lockId`. 이 넷은 작업 내내 그대로이고, 저널이 정상적으로 갱신돼도(의도·완료·해제 기록 추가) 바뀌지 않는다.
- **소유 확인(4조건, 해제·되돌리기 직전마다 다시)**: 잠금 내용 = 자기 `jobId`(완전 일치, 앞뒤 덧붙음 없음) · 잠금 정체성 = 기록한 `lockId` · 대상 정체성 = `toId` · **저널 최신본**(직렬 구간 안에서 지금 다시 읽은 것)의 `jobId`·`genBefore`·`toId`·`lockId`가 위 작업 식별과 같음. 하나라도 어긋나거나 읽지 못하면 **소유 아님**으로 보고 효과 0.
- **세 가지 검사를 섞지 않는다**(정상 갱신으로 소유를 잃지 않게):
  - 작업 식별: 위 넷 비교 — 저널 갱신과 무관.
  - 저널 최신본 확인: 기록 지문 `fp`(JSON 그대로)는 저널이 갱신될 때마다 바뀌므로 **소유 판정에 쓰지 않는다**. `fp`는 한 직렬 구간 안에서 「읽은 뒤 행동하기 전까지 기록이 그대로인가」만 확인한다(예: `clearIfSame`). 예전에 읽은 `fp`와 지금 `fp`가 다르다는 이유만으로 소유를 잃지 않는다.
  - 설정 세대·`lastJob`(설정 파일 쪽): 확정 전에는 설정 `gen` = `genBefore`이고 `lastJob` ≠ `jobId`, 확정 뒤에는 `lastJob` = `jobId`이고 `gen` = `genBefore + 1`(P0 `commit`이 한 번의 교체로 올림). 둘 다 아니면(다른 작업이 설정을 바꿈) `needs-check`. 이 검사는 설정 교체 여부를 정할 때만 쓰고, 잠금 소유 판정에는 넣지 않는다.
- **중단·부분·교체된 잠금은 자동 해제 0**: 저널에 의도만 있고 `lockId`가 없음(2~5단계 사이 중단) · 잠금 내용이 비었거나 작업 번호 일부만 있음(부분) · 잠금 정체성이 기록과 다름(교체) · 잠금 내용이 다른 작업 번호 — 모두 `needs-check`, 잠금·저널을 증거로 그대로 둔다(회원 확인 대상). 「아마 내 것」이라는 추정으로 지우지 않는다.
- 소유자는 복사 시작 전에 대상 안에 잠금 말고 아무것도 없음을 다시 확인한다. 어긋나면 `needs-check`(잠금은 증거로 남김).
- **조건부 해제(영속 해제 증거를 남긴 뒤에만 정리)**: 작업이 끝까지 성공(아래 판단표 「완료」)했거나 되돌리기가 전부 확인돼 끝났을 때만, 다음 순서로 한다.
  1. 저널에 「해제 의도」`{ lockId, reason, settingsCheck }`를 기록(디스크 확정) — `reason`은 종료 이유(`completed` 정상 확정 / `reverted` 되돌리기 끝), `settingsCheck`는 그 이유에 필요한 설정 검증 결과(확정 뒤: `lastJob` = `jobId`·`gen` = `genBefore + 1`·설정 경로 = 대상 / 되돌리기: 확정 전 `gen` = `genBefore`·설정 경로 = 출발). 「해제 완료」도 같은 `reason`·`settingsCheck`를 담는다.
  2. **지우기 직전에** 소유 확인 4조건을 다시 통과하면 잠금을 지운다(조건부 삭제).
  3. 지운 뒤 없음을 확인한다.
  4. 저널에 같은 작업의 「해제 완료」`{ jobId, toId, lockId, reason, settingsCheck }`를 기록(디스크 확정) — 이것이 영속 해제 증거다(값은 1단계 「해제 의도」와 같아야 한다).
  5. 그다음에만 최종 저널 정리(조건부 삭제 `clearIfSame`).
  - 3~4 사이에 끊김(잠금 없음 + 해제 의도는 있고 해제 완료는 없음): **없음만 보고 성공 처리하지 않고, 다시 지우지도 않는다** — `needs-check`(누가 지웠는지 「없음」만으로는 구분 못 함). 1~2 사이에 끊김(잠금 그대로, U3)은 소유 확인부터 다시 하고, 기록된 `reason`별 검증도 다시 한다 — `completed`면 설정 확정 뒤 상태(`lastJob` = `jobId`·`gen` = `genBefore + 1`·설정 경로 = 대상)와 완료 표식 유효, `reverted`면 설정 확정 전 상태(`gen` = `genBefore`·설정 경로 = 출발)와 대상 안 = 잠금 하나뿐. 하나라도 어긋나면 삭제 0·`needs-check`.
  - 4~5 사이에 끊김(해제 완료 기록 있음 + 잠금 없음): 완료로 보고 저널 정리만 이어서 한다.
  - 그 밖(실패·확인 불가)은 잠금을 남겨 다음 작업도 `busy`로 멈추게 한다.
- 새 생성 대상은 배타 `mkdir`가 경합 지점이므로 잠금이 필요 없다(13절·P6).

**복구 판정 순서(위에서부터, 먼저 맞는 단계에서 끝 — Master msg_72bbfc77ab68·Mac msg_4107cbe3a079)**

1. 저널 최신본을 직렬 구간 안에서 읽는다. 읽기 불가·형식 틀림이면 효과 0·`needs-check`.
2. **영속 해제 증거가 먼저 — 단, `lockId` 하나로는 끝내지 않는다**: 아래가 **모두** 맞을 때만 완료 표식 판단표를 보지 않고 기록된 `reason`대로 **저널 정리만** 한다(완료 표식이 없는 `reverted`도 같음 — U2).
   - 저널에 「해제 의도」와 「해제 완료」가 둘 다 있고, 두 기록의 `jobId`·`toId`·`lockId`·`reason`·`settingsCheck`가 서로 같으며 저널의 작업 식별(`jobId`·`genBefore`·`toId`·`lockId`)과도 같다.
   - **원래 잠금이 없음을 확인**: 잠금 자리에 파일이 없거나(처음 관측에서 바로 없음), 있더라도 정체성이 기록한 `lockId`와 다르다(그것은 새 잠금 — **보존**하고 손대지 않는다).
   - 하나라도 빠지거나(해제 의도 없음·칸 누락) 어긋나거나, 같은 `lockId`의 잠금이 아직 있거나, 읽기 불명이면 이 단계로 끝내지 않는다 — 성공 처리 0·재삭제 0·새 잠금 보존, `needs-check`.
3. **설정 사전검증**(그 종류의 설정 칸·`gen`·`lastJob`을 한 번 읽어 굳힌 값으로):
   - 확정 전(`gen` = `genBefore`·`lastJob` ≠ `jobId`)이고 설정 경로 = 출발 경로 → 되돌리기 허용 상태. 아래 판단표로.
   - 확정 전 세대인데 설정 경로 ≠ 출발 경로(P3의 같은 세대 경로 불일치) → `needs-check`·정리 0.
   - 확정 뒤(`lastJob` = `jobId`·`gen` = `genBefore + 1`)이고 설정 경로 = 대상 → 완료 표식이 유효할 때만 완료 진행. 표식이 없거나 불명이면 **되돌리기 0·정리 0**·`needs-check`(설정이 이미 대상을 가리키므로 대상 안 항목을 지우면 안 됨).
   - 그 밖(다른 작업이 설정을 바꿈·설정 읽기 불가·값 불명) → 효과 0·`needs-check`.
4. 3을 통과한 상태에서만 아래 판단표(완료 표식 × 잠금)를 적용한다.

**완료 표식과 잠금 — 무엇을 믿는가**

- 완료 표식 `.aimaster-complete-<jobId>`(P6 읽기 계약 통과분)만 「복사가 끝까지 확인됨」의 증거다. 잠금은 「이 작업이 점유 중」의 증거일 뿐 완료 증거가 아니다. 완료 표식을 읽지 못했거나 형식이 틀리면 「없음」이 아니라 「불명」이다.

| 완료 표식 | 잠금(소유 확인 4조건) | 처리 |
|---|---|---|
| 유효 | 소유 확인 통과 | 완료 — 설정 확인: 확정 전(`gen` = `genBefore`·`lastJob` ≠ `jobId`)이면 교체, 확정 뒤(`lastJob` = `jobId`·`gen` = `genBefore + 1`)면 건너뜀, 그 밖 `needs-check` → 잠금 조건부 해제 |
| 유효 | 없음 + 저널에 같은 작업의 「해제 완료」 | 완료 — 다시 해제 0, 저널 정리만 |
| 유효 | 없음 + 「해제 완료」 없음(해제 의도만 있거나 둘 다 없음) | `needs-check` — 없음만으로 성공 처리·재삭제 0, 설정 교체 0 |
| 유효 | 남의 것·교체·부분·읽기 불가 | `needs-check` — 표식은 믿되 잠금 해제 0·잠금 그대로 |
| 없음 | 소유 확인 통과 | 미완료 → 「채택 대상 되돌리기」(판정 순서 3에서 확정 전·설정 경로 = 출발일 때만) |
| 없음·불명 | 소유 아님·불명 | 효과 0·`needs-check` |
| 불명 | 무엇이든 | 효과 0·`needs-check`(완료로도 미완료로도 처리하지 않음) |

**채택 대상 되돌리기(이름이 아니라 정체성으로)**

- 작업 기록에 채택 대상 안에 만든 항목마다 **만들기 전** 의도(이름)와 **만든 뒤** 정체성(`dev:ino`)을 남긴다.
- **선검사 — 먼저 전부 확인**하고, 하나라도 어긋나면 **효과 0**(잠금·저널·항목 전부 그대로)으로 `needs-check`:
  - 잠금 소유 확인 4조건(위)·완료 표식 「없음」 확정(불명이면 멈춤).
  - 대상 안 항목 목록 = 잠금 + 기록에 정체성까지 남은 항목뿐(모르는 항목 있으면 멈춤). 기록된 항목이 폴더면 **그 안까지** 모두 기록된 항목이어야 한다 — 기록 없는 하위 파일이 하나라도 있으면 멈춤(미기록 하위 파일 보존).
  - 항목마다 링크·정션 아님, 지금 정체성 = 기록한 정체성(이름이 같아도 정체성이 다르면 멈춤).
  - 의도만 있고 정체성 기록이 없는 항목(만드는 중 끊김)이 실제로 있으면 그 정체성을 확인할 근거가 없으므로 멈춤.
  - 대상·항목 정체성을 못 읽으면(권한·불명) 멈춤.
- **항목별 삭제 — 지우는 순간마다 다시 확인**: 한 항목을 지우기 직전에 대상 정체성 = `toId`·잠금 소유 확인·그 항목의 지금 정체성 = 기록(링크 아님)을 다시 본다. 폴더째(재귀) 지우기는 쓰지 않는다 — 파일은 하나씩, 폴더는 안이 비었을 때만(`rmdir`, 비어 있지 않으면 실패 → 그 폴더와 그 안은 남김).
- **부분 진행 기록**: 항목마다 저널에 「삭제 의도」 → 삭제 → 없음 확인 → 「삭제 완료」 순서로 남긴다. 다시 시도할 때 이미 지운 항목은 「지금 없음 + 저널에 삭제 완료」일 때만 건너뛴다. 저널에 완료 기록이 없는데 사라진 항목은 멈춤(누가 지웠는지 모름).
- **실패의 두 경우를 구분**:
  - 선검사 실패 → 효과 0. 잠금·저널·항목 전부 그대로.
  - 일부 지운 뒤 실패(재확인 어긋남·삭제 오류·`rmdir` 실패) → **그 순간부터 효과 0**(남은 항목은 손대지 않음), 저널(부분 진행 기록 포함)과 잠금을 그대로 두고 `needs-check`. 잠금을 남기므로 다른 작업은 `busy`.
- 전부 「삭제 완료」가 기록됐을 때만 잠금을 조건부 해제하고(위), 마지막에 저널을 지운다. **폴더 자체는 남긴다**(빈 폴더로 원래대로).
- **마지막 해제 직전 빈 확인**: 잠금을 지우기 직전, 잠금 소유 확인과 **같은 보호 경계**(같은 직렬 구간·신뢰 소유자 핸들 기준) 안에서 대상 안 항목이 잠금 하나뿐인지 다시 본다. 그사이 늦게 나타난 항목이 있으면 잠금·저널·그 항목을 모두 보존하고 완료 0·`needs-check`(「해제 의도」만 남고 「해제 완료」는 없음).
- 완료 표식은 두 경우 모두 `.aimaster-complete-<jobId>`(읽기 계약 P6과 같음).
- 실패할 때 회원 폴더·파일은 그대로 둔다: 출발 폴더는 설정 교체 뒤 완성 표시·정체성 확인 전까지 손대지 않고, 사전 존재 대상은 폴더 자체를 지우지 않으며, 확인 안 되는 것은 남긴다.

**실행 경계(어댑터 없으면 보류)**

- 잠금 생성·내용 쓰기·정체성 읽기·항목 삭제를 운영에서 실제로 하려면 P6의 **신뢰 소유자 어댑터**(핸들 기준 생성·열기·정체성 확인·삭제)가 있어야 한다. 경로 기준 `lstat` 비교만으로는 확인과 쓰기 사이 바꿔치기를 막지 못하므로 실행하지 않는다.
- 어댑터가 없으면 `ownership-unprovable` — 계획·관측만 하고 잠금 생성·복사·삭제는 0, 화면은 「확인 필요」.
- N3 모의 구현은 `mkdtemp` 안 합성 파일과 그 폴더 안에서만 믿는 **시험용 소유자**로만 한다(실제 `E:\Free_AI_Model`·사용자 폴더·운영 엔진 0).

**합성 확인표(N3 모의 시험이 고정할 것)**

| 번호 | 상황 | 기대 |
|---|---|---|
| L1 | 빈 대상, 잠금 없음 → 획득 | 잠금 내용 = jobId, `lockId` 기록, 대상 안 = 잠금뿐 |
| L2 | 서로 다른 두 작업이 같은 대상 | 하나만 획득, 둘째 409 `busy`, 남의 잠금 내용·정체성 그대로 |
| L3 | 의도 기록 뒤·`lockId` 기록 전 중단 | 재시작 시 자동 해제 0, `needs-check`, 잠금·저널 그대로 |
| L4 | 잠금이 빈 파일·작업 번호 일부 | 자동 해제 0, `needs-check` |
| L5 | 잠금이 같은 이름의 다른 파일로 교체(정체성 다름) | 해제 0·되돌리기 0, `needs-check` |
| L6 | 잠금 내용이 다른 작업 번호 | 해제 0, `needs-check` |
| L7 | 저널 최신본의 `genBefore`·`toId`·`lockId` 중 하나가 작업 식별과 다름 | 소유 아님 → 효과 0 |
| L8 | 정상 저널 갱신(의도·완료 기록 추가로 `fp`가 바뀜) 뒤 소유 확인 | 소유 유지(`fp` 차이로 소유를 잃지 않음) |
| S1 | 설정 확정 뒤(`lastJob` = `jobId`·`gen` = `genBefore + 1`) 재시작 | 설정 다시 쓰기 0, 소유 유지 → 해제로 진행 |
| S2 | 설정 `gen`이 바뀌었는데 `lastJob`이 다른 작업 | `needs-check`, 설정·잠금 그대로 |
| U1 | 잠금 삭제 뒤·「해제 완료」 기록 전 끊김 | 성공 처리 0·재삭제 0, `needs-check`, 저널 그대로 |
| U2 | 「해제 완료」 기록 뒤·최종 저널 정리 전 끊김 | 재시작 시 완료로 보고 저널 정리만 |
| U3 | 「해제 의도」 기록 뒤·잠금 삭제 전 끊김 | 잠금 그대로 → 소유 확인부터 다시 |
| C1 | 완료 표식 유효 + 소유 확인 | 완료·잠금 해제·저널 지움 |
| C2 | 완료 표식 불명(형식 틀림·읽기 실패) | 효과 0·`needs-check` |
| C3 | 완료 표식 유효 + 잠금 교체 | 잠금 해제 0, `needs-check` |
| R1 | 미완료 + 기록 항목만 있음 | 기록 항목 삭제·폴더 남음·잠금 해제 |
| R2 | 기록에 없는 항목(최상위 또는 기록된 폴더 안) | 선검사 실패 → 효과 0 |
| R3 | 이름 같고 정체성 다른 항목 | 선검사 실패 → 효과 0 |
| R4 | 의도만 있고 정체성 없는 항목이 실제로 있음 | 선검사 실패 → 효과 0 |
| R5 | 둘째 항목 삭제 직전 재확인에서 정체성 바뀜 | 첫 항목만 지워짐, 이후 효과 0, 저널에 첫 항목 「삭제 완료」, 잠금 남음 |
| R6 | 선검사 뒤 기록된 폴더 안에 새 파일 생김 | 그 폴더 `rmdir` 실패 → 폴더·새 파일 남음, 이후 효과 0, 잠금 남음 |
| R7 | R5 뒤 다시 시도 | 「없음 + 삭제 완료」 항목만 건너뜀, 나머지는 선검사부터 |
| R8 | 저널 완료 기록 없이 사라진 항목 | 멈춤·`needs-check` |
| P1 | 확정 전 세대인데 설정 경로 ≠ 출발 경로 | 되돌리기·정리 0, `needs-check` |
| P2 | 확정 뒤(`lastJob` = `jobId`·설정 경로 = 대상) + 완료 표식 없음 | 되돌리기 0·정리 0, `needs-check` |
| P3 | 설정 읽기 불가·`gen`이 바뀌었는데 `lastJob`이 다른 작업 | 효과 0, `needs-check` |
| Q1 | 같은 `jobId`·`lockId`의 「해제 완료」(`reason` = `reverted`) + 잠금 없음 + 완료 표식 없음 | 판단표 보지 않고 저널 정리만 |
| Q2 | 「해제 완료」 + 그 자리에 정체성이 다른 잠금 | 그 잠금 보존, 내 저널만 정리 |
| Q3 | 「해제 완료」의 `lockId`가 저널과 다름 | 우선 단계 적용 0 → 일반 판정 |
| V1 | 되돌리기 마지막 해제 직전 대상에 새 항목 | 잠금·저널·새 항목 보존, 완료 0, `needs-check` |
| W1 | `EEXIST` + 저널엔 이번 시도의 미완료 의도만, 잠금은 남의 것 | 남의 잠금 무접촉, 내 의도 기록만 조건 비교 뒤 정리, `busy` |
| W2 | `EEXIST` + 그사이 저널 최신본이 바뀜 | 정리 0·보류 |
| W3 | `EEXIST` + 잠금 내용이 내 `jobId`인데 `lockId` 기록 없음 | 재사용·삭제 0, `needs-check` |
| W4 | `EEXIST` + 저널의 미완료 의도가 다른 `attemptId`(이전 시도) | 그 의도·잠금 보존, 정리 0, `needs-check` |
| W5 | 재시작 때 저널에 이전 시도 의도만(`lockId` 없음) | 새 `wx` 시도 0, 의도·잠금 증거 보존, `needs-check` |
| Q4 | 「해제 완료」만 있고 「해제 의도」 없음 | 종결 0·성공 처리 0·재삭제 0, `needs-check` |
| Q5 | 「해제 완료」의 `reason`·`settingsCheck`·`toId` 중 하나가 「해제 의도」와 다름 | 종결 0, `needs-check` |
| Q6 | 「해제 완료」·「해제 의도」 모두 맞는데 같은 `lockId`의 잠금이 아직 있음 | 종결 0·재삭제 0, `needs-check` |
| U4 | U3 재시도인데 `reverted`이고 대상 안에 잠금 외 항목이 생김 | 삭제 0·잠금·저널·항목 보존, `needs-check` |
| U5 | U3 재시도인데 `completed`이고 설정이 확정 뒤 상태가 아님 | 삭제 0, `needs-check` |
| X1 | 신뢰 소유자 어댑터 없음 | `ownership-unprovable`, 잠금 생성·쓰기·삭제 0 |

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
| N3 | 새 모듈(P6 계열)·시험 | 고정 이름 잠금 `.aimaster-adopt.lock` 획득(의도→`wx`→작업 번호 확정→`lockId`→기록)·소유 확인 4조건·조건부 해제, 완료 표식/잠금 판단표, 항목별 의도·정체성·부분 진행 기록, 되돌리기(선검사 실패는 효과 0 / 일부 뒤 실패는 이후 효과 0·잠금 유지), 합성 확인표 L1~X1 — 모의(시험용 소유자)만, 운영 실행은 신뢰 소유자 어댑터 전까지 보류 |
| N4 | `persist.mjs`/설정 | `custom` 칸 저장·기본값 되돌리기 |
| N5 | `main.mjs`·게이트웨이 | 위를 0.8.9 화면 주소에 연결(실제 쓰기는 신뢰 소유자 어댑터 전까지 보류) |

### 13-2. 폴더 위치 표시 `shown` — 사용자 이름만 가린 전체 경로 (주인님 결정 2026-11-26 「전체 경로, 사용자 이름만 가림」, ECOM msg_d3493f5538f7, Master msg_eb5bb18362b5)

- 목적: 격리 사이트(무료 이미지 등)가 「E: … \ Image_Model」 대신 폴더가 어디에 있는지 전체 경로로 보이게 한다. 사용자 이름은 사이트로 나가지 않는다.
- 새 선택 칸 `shown`(문자열) — N5에서 GET `/image-models`의 root·GET `/image-output`·POST `/image-models/pick-root`·`/image-output/pick`·`/image-models/pick-folder` 응답에만 붙인다. 기존 `name`·`drive`는 그대로(옛 화면 호환), 이동 상태(`move`)·오류 문장은 지금처럼 경로 없음(`redactPaths`·고정 문구 그대로). `shown`이 없으면 사이트는 지금처럼 「드라이브 … \ 이름」.
- 만드는 곳: 엔진 `modelRoot.mjs` `shownPath({ path, profileDir, fs })`(순수 함수, fs 주입, 미연결 — `ENGINE-089-SHOWN`). 가리기는 엔진 안에서만 한다.
- 규칙(위에서부터, 하나라도 걸리면 `null` = `shown` 칸을 붙이지 않음):
  1. 경로·프로필이 문자열·절대·정규화(`resolve` 결과와 같음)·제어 글자 없음이어야 한다.
  2. UNC·장치 경로(`\\서버\공유`, `\\?\`, `\\.\`)는 첫 범위에서 기존 표시.
  3. 경로와 프로필을 둘 다 실제 경로(`realpath` — 대소문자·8.3 짧은 이름·정션·링크를 푼 값)로 바꾼다. 실패하면 기존 표시. 풀린 결과가 UNC이거나 8.3 모양(`~숫자`)이 남아 있어도 기존 표시.
  4. 프로필이 드라이브 뿌리면 가릴 한 칸이 없으므로 기존 표시.
  5. 실제 경로가 실제 프로필과 같거나 그 안쪽이면(대소문자 무시 — 가리는 쪽으로 기울게) 프로필 마지막 한 칸만 `…`로 바꾼다. 앞부분은 실제 프로필 표기, 뒷부분은 실제 경로 표기. 예: `C:\Users\홍길동\Documents\AI` → `C:\Users\…\Documents\AI`, 맥 `/Users/hong/Music` → `/Users/…/Music`.
  6. 그 밖은 실제 전체 경로 그대로(예: `E:\Free_AI_Model\Image_Model`). 프로필 안 링크가 밖을 가리키면 실제 위치를 보인다(이름 없음).
  7. 결과가 260자를 넘거나 제어 글자가 있으면 기존 표시.
- 가리는 범위는 프로필 한 칸뿐이다. 프로필 밖 경로에 우연히 이름과 같은 글자가 있어도(예: `D:\홍길동`) 가리지 않는다 — 주인님 결정 「사용자 이름만 가림」은 프로필 칸을 뜻한다.
- 원본 경로를 로그·저장·오류에 새로 남기지 않는다. 판정 실패 이유도 바깥으로 보내지 않는다(`null`만).
- 시험: `engine/tests/modelRootShown.test.mjs`(주입 `realpath`만) — 프로필 밖 그대로, 프로필 자체·하위 가림, 이름이 프로필로 시작하는 형제 폴더 안 가림, 대소문자, 8.3·정션 풀기(경로 쪽·프로필 쪽), 링크가 밖을 가리킴, 남은 8.3 모양·realpath 실패·잘못된 입력·뿌리 프로필 → null, UNC·장치·UNC로 풀림 → null, 길이 초과 → null, 맥 경로.
- 다음: N5에서 위 응답에 `shown` 연결(프로필 = 엔진의 `os.homedir()`, realpath = `fs.promises.realpath`), 그 고정 SHA 뒤 ECOM이 무료 이미지 화면에 연결.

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

## 16. 신뢰 소유자 어댑터 설계 초안 (ENGINE-089-ADAPTER-DESIGN — 결정 전 초안, 코드 0)

지금까지의 모의 모듈(P6 `modelPrepare`·N3a `adoptLock`·N3c `adoptRevert`·N3d `adoptRelease`·N3e `adoptFinish`)은 실제 파일 작업을 모두 「신뢰 소유자 어댑터」(owner)와 「상호 배제 저널」(guarded journal)에 맡기고, 그것이 없으면 아무것도 하지 않는다(`ownership-unprovable`). 실제 폴더 옮기기·채택을 켜려면 이 둘을 운영용으로 만들어야 한다. 이 절은 그 요구 사항과 구현 선택지를 모은 초안이며, 아래 「결정 항목」을 Master·주인님이 정하기 전에는 구현하지 않는다.

### 16-1. 어댑터가 지켜야 할 공통 원칙

- **경로가 아니라 핸들(열어 둔 폴더) 기준**: 확인한 폴더와 쓰는 폴더가 같은 대상이어야 한다. 「경로로 확인 → 경로로 쓰기」 사이의 바꿔치기(정션·링크 교체)를 막는 유일한 방법이다.
- **링크를 따라가지 않기**: 대상 안에서 만들고·열고·지우는 모든 이름은 링크·정션이면 거절한다.
- **정체성 확정**: 만든 직후·열어 둔 핸들에서 정체성(볼륨 번호 + 파일 번호)을 읽어 돌려준다. 0 또는 모르는 값이면 실패로 본다.
- **결과는 정해진 모양만**: 성공은 정해진 단일 표시(`{ removed: true }` 등, 자체 데이터 속성 하나)로만 돌려주고, 실패는 정해진 코드(`EEXIST`·`OWNER_MISMATCH`·`NOT_ONLY`·`TARGET_MISMATCH`·`ENOTEMPTY`·`ENOENT`)만 쓴다. 원문 오류·경로는 엔진 밖으로 나가지 않는다.

### 16-2. 필요한 함수 목록(모의 모듈이 이미 쓰는 계약)

| 함수 | 쓰는 곳 | 보장 |
|---|---|---|
| `mkdirOwned(target)` | P6 | 부모 핸들 기준 배타 생성, 만든 그 폴더의 정체성 |
| `openOwned(target, id, name)` | P6 | 폴더가 정체성 id일 때만 그 안에 새 파일 배타 생성 |
| `createExclusive(target, toId, name)` | N3a | 대상이 toId일 때만 잠금 파일 배타 생성, 같은 핸들로 쓰기·확정·정체성 |
| `dirId(target)` · `readLock(target, toId, name)` | N3a~N3e | 대상 정체성, 대상이 toId일 때만 잠금 내용·정체성 읽기 |
| `list(target, toId)` · `statEntry(...)` | N3c·N3d | 대상 핸들 기준 전체 항목(하위 포함)과 각 정체성 |
| `removeEntry(target, toId, rel, id, kind)` | N3c | 지금 정체성이 id일 때만 지움(파일 하나·빈 폴더만) |
| `removeLockGuarded({ … onlyLock })` + `atomicRemove` | N3d | 대상·잠금 정체성·내용·(되돌리기면) 「잠금 단독」을 한 원자 경계에서 확인하고 지움 |
| 저널 `update(async mutator)` + `guarded: true` · `clearIfSame` | N3c~N3e | 같은 엔진 안 상호 배제 직렬 구간, 조건부 삭제 |

### 16-3. 운영체제별 구현 후보

- **Windows**: 폴더를 `CreateFileW`(디렉터리 열기 플래그, 재분석 지점 따라가지 않기)로 열어 두고, 그 핸들 기준 상대 열기·만들기(`NtCreateFile`의 루트 디렉터리 지정)를 쓴다. 정체성은 `GetFileInformationByHandleEx`(파일 ID 정보). 지우기는 열어 둔 핸들에 `SetFileInformationByHandle`(삭제 표시)을 걸어, 확인한 그 파일만 지운다.
- **macOS·POSIX**: `open(O_DIRECTORY | O_NOFOLLOW)`로 폴더를 열고 `openat`·`mkdirat`·`fstatat(AT_SYMLINK_NOFOLLOW)`·`unlinkat`을 그 핸들 기준으로 쓴다. 정체성은 `fstat`의 장치·아이노드 번호.
- **Node만으로는 부족**: Node 표준 `fs`에는 핸들 기준 상대 열기·지우기(`openat`·`unlinkat` 계열)가 없다. 그래서 다음 둘 중 하나가 필요하다.
  1. **작은 보조 실행 파일**(엔진 설치판에 함께 넣음): 엔진이 표준 입력·출력으로 명령을 보내고, 보조 파일이 위 OS 호출로 실행한다. 엔진과 언어가 분리돼 시험이 쉽고 Node 버전과 무관하다.
  2. **네이티브 모듈**(N-API): 엔진 프로세스 안에서 바로 호출한다. 빠르지만 Electron·Node 버전마다 다시 빌드해야 한다.

### 16-4. 아직 풀지 못한 문제

- **「잠금 단독」 원자 보장(N3d 되돌리기)**: 「폴더 안에 잠금 하나뿐」을 확인하고 지우는 사이에 다른 프로그램이 새 파일을 만들 수 있다. Windows·POSIX 모두 폴더 안 새 파일 생성을 막는 일반적인 잠금이 없다. 후보: (가) 확인→지우기→다시 목록 확인으로 늦은 항목을 잡아 「확인 필요」로 남기기(완전한 원자성은 아님), (나) 되돌리기 쪽 잠금 해제는 하지 않고 잠금을 남겨 회원 확인으로 넘기기. 지금 모의는 `atomicRemove` 선언이 없으면 지우지 않으므로, 운영 어댑터가 (가)·(나) 중 무엇을 택하든 그 선언 여부로 동작이 갈린다.
- **다른 프로세스와의 상호 배제**: 저널 직렬 구간은 엔진 한 프로세스 안에서만 보장된다(15절 P1 연결 문 소유로 엔진은 하나). 다른 프로그램이 같은 폴더를 건드리는 것은 정체성 재확인으로만 잡는다.
- **네트워크 드라이브·클라우드 동기화 폴더**: 파일 번호가 바뀌거나 지원되지 않을 수 있다 → 정체성을 확정할 수 없으면 그 대상은 처음부터 거절(채택·옮기기 0).

### 16-5. 결정 항목(Master·주인님)

1. 보조 실행 파일 방식과 네이티브 모듈 방식 중 무엇으로 할지(초안 추천: 보조 실행 파일 — 시험·버전 독립).
2. 보조 실행 파일의 언어·서명·설치판 포함 방법(Windows·macOS 각각).
3. 「잠금 단독」 문제를 (가) 재확인 방식과 (나) 잠금 남기기 방식 중 무엇으로 할지(초안 추천: (나) — 회원 폴더를 지우는 쪽보다 남기는 쪽이 안전).
4. 네트워크·동기화 폴더를 처음부터 거절할지.
5. 시험 범위: 임시 폴더 실제 파일 시험(15절 P5 도구 재사용)과 Mac·Windows 각각의 실기 확인 순서.

### 16-6. 결정 반영 (Master msg_b79f193da5e5)

- **되돌리기의 「잠금 단독」**: 원자적으로 입증할 수 없으면 잠금을 지우지 않고 남기며 `needs-check`(회원 확인)로 처리한다. 운영 어댑터는 이 입증을 할 수 없는 한 `atomicRemove`를 선언하지 않는다(N3d는 그 경우 처음부터 삭제 0 — 지금 모의 동작 그대로).
- **구현 방식**: 보조 실행 파일을 우선 비교 후보로 한다(16-10 비교표).
- **정체성을 확정할 수 없는 대상**(파일 번호가 없거나 바뀌는 네트워크·동기화 폴더 등)에는 쓰기 0 — 채택·옮기기·지우기를 시작하지 않는다.

### 16-7. 생성 뒤 처음 열기·확인 뒤 지우기 — 대상이 바뀌지 않았음을 어떻게 보장하나

| 동작 | Windows | POSIX(macOS) | 남는 틈과 보완 |
|---|---|---|---|
| 새 파일 만들기 | 폴더 핸들 기준 상대 생성(새로 만들 때만 성공) → 만든 핸들 그대로 | `openat(폴더 핸들, 이름, O_CREAT·O_EXCL·O_NOFOLLOW)` → 만든 핸들 그대로 | 틈 없음 — 핸들 자체가 만든 그 파일, 그 핸들로 쓰고 `fstat`으로 정체성 |
| 새 폴더 만들기 | 상대 생성이 바로 핸들을 줌 | `mkdirat`은 핸들을 주지 않음 → 만든 뒤 `openat(O_DIRECTORY·O_NOFOLLOW)`로 열기 전에 바꿔치기 가능 | **보완**: 추측하기 어려운 임시 이름으로 만들고(권한 0700) → 열어서 `fstat` 정체성 ↔ 이름으로 `fstatat(AT_SYMLINK_NOFOLLOW)` 정체성이 같은지 확인 → 같으면 그 핸들로 작업, 마지막에 `renameat`(덮어쓰기 금지: macOS `renameatx_np` RENAME_EXCL)로 최종 이름. 다르면 무변경 응답(16-8), 만든 것도 지우지 않음 |
| 확인 뒤 지우기 | 핸들을 열어(다른 프로그램의 이름 바꾸기·지우기를 막는 공유 모드) 정체성 확인 → 같은 핸들에 삭제 표시 → 그 파일만 지워짐 | 「핸들로 지우기」가 없음 → `fstatat` 확인과 `unlinkat` 사이 바꿔치기 가능 | **보완(POSIX)**: 바로 지우지 않고 `renameat`으로 엔진 전용 격리 폴더(같은 볼륨, 0700)로 옮긴 뒤 → 옮겨진 것을 열어 정체성이 기록과 같으면 격리 폴더에서 지우고, 다르면 원래 자리로 덮어쓰기 금지 이름 바꾸기로 되돌린 뒤 `needs-check`. 엉뚱한 파일을 영구 삭제하는 일은 막는다(되돌리기 실패 시 격리 폴더에 그대로 남김 — 지우지 않음) |
| 빈 폴더 지우기 | 핸들 삭제 표시(비어 있지 않으면 실패) | 위와 같은 격리 폴더 방식 + `unlinkat(AT_REMOVEDIR)`(비어 있지 않으면 실패) | 늦게 생긴 항목은 지우기 실패로 남음 → `needs-check` |

### 16-8. 입증할 수 없을 때의 응답 — 무변경

- 어댑터는 입증이 안 되면 **쓰기 전에** 정해진 코드로 거절한다: `OWNER_MISMATCH`(정체성 다름) · `UNPROVABLE`(이 OS·이 폴더에서 입증 수단 없음) · `NOT_ONLY` · `TARGET_MISMATCH`.
- 이미 일부를 했다면(예: 격리 폴더로 옮김) 그 사실을 정해진 모양으로 돌려준다(`{ quarantined: true }` 등) — 엔진은 그대로 저널에 남겨 다음 판정(N3b)이 「확인 필요」로 멈추게 한다. 원문 오류·경로는 돌려주지 않는다.
- 모의 모듈은 이미 「정해진 결과 모양이 아니면 성공으로 보지 않음」(N3c·N3d·N3e `exactFlag`·성공 근거 동일성)을 지키므로, 운영 어댑터가 모르는 값을 돌려줘도 쓰기는 진행되지 않는다.

### 16-9. 작업 기록(저널)의 프로세스 간 배제

- **엔진은 한 PC에 하나**(15절 P1 — 연결 문 47821을 잡은 엔진만 쓰기)가 1차 보장이다.
- 2차로 저널 파일 자체를 잠근다: Windows는 저널 잠금 파일을 「다른 프로그램은 쓰기 불가」 공유 모드로 열어 엔진이 켜져 있는 동안 쥐고 있고, POSIX는 같은 잠금 파일에 `flock(배타·비차단)`을 건다(같은 엔진 계열만 지키는 권고형 잠금).
- 잠금을 쥐지 못하면 어댑터는 `guarded: true`를 선언하지 않는다 → N3c~N3e는 처음부터 쓰기 0(지금 모의 규칙 그대로).
- 다른 프로그램이 잠금을 무시하고 저널을 고치는 경우는 막지 못하므로, 지금처럼 매 구간 시작 때 최신본 지문·작업 식별을 다시 확인해 어긋나면 멈춘다.

### 16-10. 네이티브 모듈(N-API) vs 보조 실행 파일 — 설치판 포장 비교

| 항목 | 네이티브 모듈(N-API) | 보조 실행 파일 |
|---|---|---|
| 호환성 | N-API는 Node·Electron 버전이 바뀌어도 대부분 다시 빌드하지 않아도 되지만, OS·CPU(Windows x64, macOS arm64·x64)별로 미리 빌드한 파일을 넣어야 함 | OS·CPU별 실행 파일 하나씩(언어는 Rust·Go·C 등), 엔진의 Node·Electron 버전과 완전히 무관 |
| 설치판 포함 | Electron 앱 묶음 안의 `.node` 파일 — 압축(asar) 밖으로 풀어 둬야 함 | 엔진 실행 파일 옆에 함께 설치 |
| 서명 | Windows 코드 서명·macOS 서명·공증이 앱과 함께 | 같은 서명 절차를 별도 파일에도 적용(macOS는 하드닝·공증 대상에 포함) |
| 장애 격리 | 모듈 오류가 엔진 프로세스 전체를 멈출 수 있음 | 보조 파일이 죽어도 엔진은 살아 있고 「입증 불가 → 쓰기 0」으로 처리 가능 |
| 시험 | Node 시험 안에서 바로 부를 수 있음 | 명령줄로 따로 시험 가능(Mac·Windows 실기 확인이 쉬움), 엔진 쪽은 표준 입력·출력 모의로 시험 |
| 속도 | 가장 빠름 | 명령마다 왕복(옮기기 한 번에 수십~수백 번 — 체감 차이 작음) |
| 추천 | — | **보조 실행 파일**(장애 격리·버전 독립·실기 시험 쉬움). 결정되면 언어·서명·설치판 포함 방법을 다음 절에서 정한다 |

### 16-11. 채택 결정과 실행 조건 (Master msg_3e94d15d0185)

- **설계 기준 채택**: 보조 실행 파일. 네이티브 모듈은 채택하지 않는다(16-10).
- **첫 실기 검증 순서**: Windows 메인 PC의 NTFS에서, 엔진 데이터와 분리한 격리 임시 데이터로 먼저 → 이어서 Mac APFS 격리 임시 데이터. 회원 실제 폴더·실사용 엔진 데이터는 쓰지 않는다.
- **POSIX 보류 조건**: 16-7의 「최종 이름으로 바꾸기」와 「격리 폴더로 옮기기」는, 그 연산이 **확인한 바로 그 원래 항목에 묶인다는 증거**가 생기기 전까지 회원 경로에서 쓰지 않는다. 덮어쓰기 금지 이름 바꾸기(RENAME_EXCL·RENAME_NOREPLACE)는 「목적지를 덮어쓰지 않음」만 보장할 뿐, 「옮겨진 원본이 내가 확인한 그것」을 보장하지 않는다 — 확인과 연산 사이에 같은 이름의 다른 항목으로 바뀌면 그것이 옮겨진다. 따라서 macOS에서는 그 증거(예: 열어 둔 핸들 기준으로 대상을 지정하는 연산)를 찾을 때까지 해당 단계는 `UNPROVABLE`(무변경)로 응답한다.
- **잠금 단독**: 입증 못 하면 잠금을 남긴다(16-6 그대로).

### 16-12. 공식 근거(구현 전 실기 단계에서 다시 확인)

| 항목 | 근거 | 이 설계에 주는 뜻 |
|---|---|---|
| Node-API ABI 안정성 | Node.js 문서 「Node-API」(https://nodejs.org/api/n-api.html) — Node-API는 Node.js 버전 사이에 ABI가 안정적이라고 명시 | 네이티브 모듈을 고르더라도 Node 버전마다 다시 빌드할 필요는 줄지만, OS·CPU별 빌드 파일은 여전히 필요 — 보조 실행 파일과 차이가 크지 않음 |
| Electron에서 네이티브 모듈 | Electron 문서 「Using Native Node Modules」(https://www.electronjs.org/docs/latest/tutorial/using-native-node-modules) — Electron 버전에 맞춘 빌드·재빌드 절차 안내 | 엔진이 Electron 앱 안에서 돌므로 버전 업 때마다 재확인 부담 → 보조 실행 파일이 유리 |
| Windows 파일 정체성 | Microsoft 문서 `GetFileInformationByHandle`·`BY_HANDLE_FILE_INFORMATION`(https://learn.microsoft.com/windows/win32/api/fileapi/ns-fileapi-by_handle_file_information) — FAT 계열에서는 파일 번호가 디렉터리 위치에서 만들어져 조각 모음 등으로 바뀔 수 있다고 설명, ReFS 등 128비트 번호는 `FILE_ID_INFO`(`GetFileInformationByHandleEx`) | **NTFS·ReFS만 정체성 확정 대상**, FAT·exFAT(USB 메모리 등)·네트워크 공유는 처음부터 거절 |
| Windows 핸들 삭제 | Microsoft 문서 `SetFileInformationByHandle`(https://learn.microsoft.com/windows/win32/api/fileapi/nf-fileapi-setfileinformationbyhandle) — 열어 둔 핸들에 삭제 정보 지정 | 확인한 그 파일만 지우기 가능(16-7) |
| POSIX 상대 연산 | POSIX `openat`·`unlinkat`·`renameat` 명세(https://pubs.opengroup.org/onlinepubs/9799919799/functions/openat.html 등), macOS `renameatx_np` 매뉴얼(RENAME_EXCL) | 폴더 핸들 기준 상대 연산은 있으나 「핸들로 지정한 항목을 옮기거나 지우는」 연산은 없음 → 16-11 보류 조건 |
| APFS 정체성 | macOS `stat`의 장치·아이노드 번호(APFS 지원) | APFS 로컬 볼륨만 정체성 확정 대상, SMB·클라우드 동기화 폴더는 거절 |

### 16-13. 최소 포장 후보(기존 설치판 경로에 맞춤 — 구현 안 함)

- **현재 설치판 구조**: `free-music-studio/desktop/package.json`(electron-builder) — 엔진 소스는 `extraResources`로 `engine/src`에 복사, Windows는 NSIS x64(코드 서명 설정 없음), macOS는 x64 dmg(`identity: null`, `afterPack` 스크립트로 자체 서명).
- **보조 실행 파일 위치(후보)**: 저장소 `free-music-studio/engine/owner-helper/`(소스) → 빌드 결과를 `extraResources`에 한 줄 추가해 `engine/bin/fms-owner`(Windows는 `.exe`)로 넣기. 엔진은 실행 파일 옆 `engine/bin`에서만 찾고, 없거나 응답이 정해진 모양이 아니면 어댑터 미선언(쓰기 0).
- **언어 후보**: (가) Go — 한 파일 실행 파일, `golang.org/x/sys`에 Windows `NtCreateFile`·`SetFileInformationByHandle`과 POSIX `*at` 호출이 있고 한 PC에서 OS별 빌드가 쉬움 (나) Rust — `windows-sys`·`rustix`로 같은 호출, 메모리 안전·작은 결과물, macOS 빌드는 Mac에서. **최소 후보 추천: Go**(설정·빌드가 가장 단순).
- **서명**: 지금 설치판과 같은 수준으로 시작 — Windows 무서명(엔진 exe와 같음), macOS `afterPack`의 자체 서명에 보조 실행 파일도 포함. 정식 서명(Windows 인증서·Apple 공증)은 엔진 설치판 전체와 함께 정할 때 같이 적용.
- **결정 항목**: 언어(Go/Rust), `extraResources` 경로 이름, 첫 실기 검증의 격리 임시 데이터 위치(Windows NTFS 드라이브·폴더). 결정 전 구현·빌드 0.

### 16-14. 확정 결정 (Master msg_dde40a188aa3)

- 언어: **Go 우선**, Rust는 비교용 대안.
- 위치: 소스 `free-music-studio/engine/owner-helper`, 설치판 안 배치 `engine/bin/fms-owner`(Windows `fms-owner.exe`). 설치판 배치 변경(`extraResources` 추가) 자체는 이후 단계.
- 첫 실기 검증: 메인 PC D: 드라이브(NTFS)의 **고유 임시 폴더**에서 합성 자료만 → 다음 Mac APFS. 실제 회원 경로에서 증거 없는 POSIX 이름 반영·격리 이동은 `UNPROVABLE` 유지.
- 메인 PC 도구 상태(2026-11-26 확인, 읽기만): PATH·흔한 설치 위치(Program Files·C:\Go 계열·사용자 go·sdk·scoop·choco·LOCALAPPDATA Programs)에 **Go 컴파일러 없음**. 설치는 별도 승인 항목.

### 16-15. 보조 실행 파일 입출력 규칙(초안)

- **통로**: 엔진이 보조 실행 파일을 자식 프로세스로 띄우고 표준 입력·출력으로 **한 줄에 JSON 하나**씩 주고받는다. 표준 오류는 엔진이 버리고(원문 오류 노출 0), 응답이 아닌 줄·모르는 줄은 무시하지 않고 그 요청을 실패로 본다.
- **요청**: `{ "id": 정수, "op": "이름", "args": { … } }` — op는 16-2 표의 함수 이름만(그 밖은 `BAD_OP`). 경로는 엔진이 이미 검증한 절대 경로만 넘기고, 정체성은 `"dev:ino"` 문자열(N2·N3 규칙: 확정 식별자).
- **응답**: 성공 `{ "id": 같은 정수, "ok": true, "result": { … } }`, 실패 `{ "id": 같은 정수, "ok": false, "code": "정해진 코드" }`. 정해진 코드: `EEXIST`·`ENOENT`·`ENOTEMPTY`·`OWNER_MISMATCH`·`TARGET_MISMATCH`·`NOT_ONLY`·`UNPROVABLE`·`UNSUPPORTED_VOLUME`·`BAD_OP`·`BAD_ARGS`·`IO`. 결과 칸도 함수별로 고정(예: `removeEntry`는 `{ "removed": true }`) — 엔진 쪽은 이미 모의 모듈의 `exactFlag`·정해진 모양 검사로 모르는 응답을 성공으로 보지 않는다.
- **시간 제한·고장**: 요청마다 시간 제한(예: 30초, 복사는 별도 진행 보고), 시간 초과·보조 파일 종료·응답 id 불일치 → 그 요청은 `IO`(불명)로 보고 저널은 그대로 둬 다음 판정이 「확인 필요」로 멈추게 한다. 엔진은 같은 요청을 자동으로 다시 보내지 않는다(이중 실행 방지).
- **핸들 수명**: 보조 파일이 연 폴더·파일 핸들은 그 요청 안에서만 쓰고 닫는다(요청 사이에 핸들을 들고 있지 않음). 같은 대상에 여러 단계가 필요하면 한 op 안에서 끝낸다(예: `removeLockGuarded`).

### 16-16. 지원 볼륨 판정

- 모든 op는 대상 폴더 핸들을 연 직후 볼륨을 판정하고, 지원 밖이면 쓰기 전에 `UNSUPPORTED_VOLUME`:
  - **Windows**: `GetVolumeInformationByHandleW`의 파일 시스템 이름이 `NTFS` 또는 `ReFS`이고, 드라이브 종류가 로컬 고정 디스크(`GetDriveTypeW` = 고정)일 때만. FAT·exFAT·이동식·네트워크·RAM 디스크 거절.
  - **macOS**: `fstatfs`의 파일 시스템 종류가 `apfs`이고 로컬 마운트(로컬 표시)일 때만. HFS+·SMB·AFP·NFS·FUSE·클라우드 동기화 제공자(파일 제공자) 경로 거절.
- 판정 결과는 엔진에 「지원/미지원」만 돌려주고, 볼륨 이름·라벨·서버 이름은 돌려주지 않는다.

### 16-17. 중단 뒤 남는 것과 다시 실행 검수 기준

| 중단 시점 | 남는 것 | 다시 켰을 때 기대 |
|---|---|---|
| 새 폴더 임시 이름 생성 뒤·최종 이름 전 | 무작위 임시 이름 폴더(0700) + 저널 의도 | N3b가 「확인 필요」, 임시 폴더는 정체성 기록이 있을 때만 지우고 없으면 그대로 |
| 잠금 생성 뒤·`lockId` 기록 전 | 잠금 파일 + 의도(L3) | 새 획득 0, 증거 보존(N3a) |
| 항목 삭제 의도 기록 뒤·삭제 전 | 항목 그대로 + `deleting` | 정체성 그대로면 이어서(N3c), 아니면 멈춤 |
| (POSIX) 격리 폴더로 옮긴 뒤·정체성 확인 전 | 격리 폴더 안 항목 | 회원 경로에서는 이 단계 자체를 쓰지 않음(16-11) — 합성 실기에서만 확인 |
| 잠금 삭제 뒤·해제 완료 기록 전 | 잠금 없음 + 해제 의도(U1) | 성공 처리·재삭제 0, 「확인 필요」(N3d) |
| 보조 파일이 요청 중 죽음 | 요청이 어디까지 됐는지 모름 | `IO` → 자동 재요청 0, 저널 그대로, 다음 판정 「확인 필요」 |

- **실기 검수 기준**: 각 줄을 합성 자료에서 일부러 끊어(보조 파일 강제 종료·시간 초과 주입) 재현하고, 다시 실행해 (1) 회원 자료로 가정한 파일이 하나도 지워지지 않았는지 (2) 저널·잠금이 증거로 남았는지 (3) 같은 요청이 두 번 실행되지 않았는지 (4) 「확인 필요」 판정이 나오는지 확인한다. 검증 폴더는 매번 새 고유 이름, 끝나면 그 폴더만 지운다.

### 16-18. R0 시제품 기록 (ENGINE-089-OWNER-HELPER-R0, Master msg_3bde99403249)

- **도구**: Go 1.27.4 windows/amd64 공식 zip(sha256 `178ab989…de1e7e` 공식 값과 일치)을 `D:\Tools\go`에만 풀었다(PATH·레지스트리·관리자 설치 0, 주인님 승인 msg_3a4825f422a6). 실행은 절대 경로 + `GOTOOLCHAIN=local`·`GOENV=off`·`GOPROXY=off`·`GOTELEMETRY=off`, 캐시는 `D:\Tools\go-cache`·`D:\Tools\gopath`(공용 캐시 쓰기 0). 외부 모듈 0(표준 라이브러리만).
- **소스**: `free-music-studio/engine/owner-helper/` — `protocol.go`(줄 JSON 입출력), `volume.go`(판정표), `volume_windows.go`(실제 조회), `volume_other.go`(Windows 밖은 `UNPROVABLE`), `main.go`(줄 읽기·길이 한도), 시험 3개. 설치판 배치·엔진 연결은 아직 없음(`extraResources`는 `engine/src`만 포함 — 이 폴더는 설치판에 안 들어감).
- **op 두 개만**: `version` → `{version:"r0", protocol:1, ops:["version","volumeInfo"]}`, `volumeInfo{path}` → 지원이면 `{supported:true}`, 아니면 `ENOENT`·`UNSUPPORTED_VOLUME`·`UNPROVABLE`·`IO`. 모르는 op `BAD_OP`.
- **요청 검사**: 객체 하나·허용 키만·같은 키 두 번 금지·뒤에 다른 값 금지, id는 0~2^53-1 정수(문자열·소수·지수·음수 금지, 못 읽으면 응답 id null), 경로는 절대 경로만(장치 경로 `\?\`·`\.\`, 드라이브 상대 `D:x`, 드라이브 없는 `\x`, NUL, UTF-16 32767단위 초과 거절), 줄 한도 65536바이트(넘으면 그 줄만 버리고 `BAD_ARGS` 한 줄, 다음 줄 정상 처리), 빈 줄·BOM 붙은 줄 거절.
- **Windows 조회(읽기 전용)**: 접근 권한 0 + 링크 따라가지 않기로 열어 그 핸들로 파일 시스템 이름(`GetVolumeInformationByHandleW`)과 볼륨 GUID 뿌리(`GetFinalPathNameByHandleW` VOLUME_NAME_GUID) → `GetDriveTypeW`. 고정 디스크의 NTFS·ReFS만 지원, 이동식·네트워크·광학·RAM·FAT·exFAT는 `UNSUPPORTED_VOLUME`, 종류 불명·GUID 경로 실패(네트워크 공유 포함)는 `IO`. 응답에 경로·볼륨 이름·라벨·오류 원문 0.
- **검증(2026-11-26)**: `go vet`(Windows·darwin/arm64) 통과, `gofmt` 차이 0, `go test` 7/7(실제 D: 시험은 `FMS_OWNER_TESTROOT=D:\Tools\fms-owner-r0\20261126-024319-606e9325`일 때만 — 합성 폴더·파일 조회 지원, 없는 이름·없는 상위 `ENOENT`, 파일 아래 경로 지원 판정 0, 조회 전후 목록·크기·수정 시각 동일, 시험 폴더 정리 후 남은 항목 0). 시제품 단독 실행(같은 고유 폴더, `fms-owner.exe` sha256 `7fa5bb63…c9b458` 4,120,576B): Node로 BOM 없이 보낸 version·합성 폴더·한글 이름 폴더·없는 이름 → 정해진 응답, 종료 0·표준 오류 0·파일 상태 동일·경로 노출 0. PowerShell 5.1 표준 입력은 첫 줄 앞에 BOM을 붙여 그 줄이 `BAD_ARGS`가 됨을 실측(보수적 거절 유지, 시험 고정).
- **범위 밖 1건(기록)**: 단독 실행 중 `C:\Windows` 한 경로를 읽기 전용으로 조회했다(접근 권한 0, 변경 0) — 「합성 입력은 D: 고유 임시 폴더만」 지시를 벗어난 것이라 이후 재발 0.

### 16-19. R0-MAC 기록 (ENGINE-089-OWNER-HELPER-R0-MAC, Master msg_ec504e1b9922)

- **다윈 구현**(`volume_darwin.go`, 표준 라이브러리만): 경로가 정리된 모양(`filepath.Clean`과 같음)이 아니면 `UNPROVABLE` → 클라우드 동기화 폴더(`/Library/CloudStorage/`·`/Library/Mobile Documents/`, 대소문자 무시) `UNSUPPORTED_VOLUME` → `O_EVTONLY|O_NOFOLLOW|O_CLOEXEC`(내용 읽기 권한 없는 이벤트 전용 열기·링크 안 따라가기)로 열기: `ENOENT` → `ENOENT`, `ELOOP`(마지막 이름이 링크) → `UNPROVABLE`, 그 밖(파일 아래 경로 `ENOTDIR`·권한 등) → `IO` → 같은 핸들 `fstat`이 폴더·일반 파일이 아니면 `UNPROVABLE` → 뿌리부터 바로 위 상위까지 `lstat`이 모두 실제 폴더(링크 0)이고 이름으로 다시 본 장치·파일 번호가 연 핸들과 같아야 함(아니면 `UNPROVABLE`) → **같은 핸들의 `fstatfs`**로 파일 시스템 종류·플래그 판정.
- **판정표**(`classifyDarwin`, 모든 OS에서 시험): `apfs` + `MNT_LOCAL`(0x1000) + 읽기 전용(`MNT_RDONLY` 0x1) 아님만 지원. HFS+·SMB·AFP·NFS·FUSE·msdos·exFAT·대문자 `APFS`·빈 이름·로컬 표시 없음·읽기 전용 → `UNSUPPORTED_VOLUME`. 두 플래그 값은 표준 `syscall`에 없어 macOS `<sys/mount.h>` 값으로 정의.
- **한계(기록)**: `F_GETPATH`로 연 핸들의 실제 경로를 직접 읽는 방법은 표준 라이브러리에서 공개 함수가 없어 쓰지 않았다(외부 모듈 0 유지). 대신 상위 링크 검사 + 장치·파일 번호 대조로 「이름 ↔ 핸들」을 맞추고, 볼륨 판정 자체는 핸들 기준이다. 엔진은 realpath를 넘겨야 하며 `/tmp`·`/var` 같은 링크 경로는 `UNPROVABLE`이 정상이다.
- **비 Windows·비 다윈**: `volume_other.go` 태그를 `!windows && !darwin`으로 좁혀 기존처럼 `UNPROVABLE`. op 두 개·응답 모양·경로/라벨/원문 비공개는 그대로.
- **메인 PC 검증(2026-11-26)**: `gofmt` 0, darwin/arm64·darwin/amd64·linux/amd64·windows/amd64 각각 `go vet`·`go build`·`go test -c` 통과(실행 파일은 scratchpad에만 만들고 삭제), Windows `go test` 8/8(기존 7 + 다윈 판정표 1, 실제 D: 시험은 새 고유 폴더, 남은 항목 0). 메인에서는 macOS 실제 조회를 하지 않았다.
- **Mac 실기(CX-QA-01 예정)**: 고정 소스에서 `FMS_OWNER_TESTROOT`를 로컬 APFS의 고유 임시 폴더(realpath, 이름에 `fms-owner` 포함, 시스템 경로 거절)로 지정하고 `go test -count=1 -v ./...` — `TestRealVolumeOnAPFS`가 그 안에서만 합성 폴더·파일·한글 폴더(지원), 없는 이름·없는 상위(`ENOENT`), 파일 링크·폴더 링크·중간 링크·FIFO·끝 `/`·`..` 포함 경로(`UNPROVABLE`), 파일 아래 경로(성공 금지)와 조회 전후 상태 동일, 요청 줄 응답 모양을 확인한다.

### 16-20. R0-MAC FIFO 비차단 보완 (Master msg_d338ef5e6846, Mac msg_7e0affb072e3)

- **문제**: 고정 `1f47c7e69`와 같은 방식의 Mac 실측에서, 쓰는 프로세스가 없는 합성 FIFO를 `O_EVTONLY|O_NOFOLLOW|O_CLOEXEC`로 열면 4초 넘게 대기했다(Apple open(2): FIFO를 읽기 쪽으로 열면 쓰는 쪽이 생길 때까지 막힘, `O_NONBLOCK`이면 바로 돌아옴). 보조 파일은 한 줄씩 순서대로 처리하므로 뒤 요청까지 멈춘다.
- **보완**(`volume_darwin.go`): 열기 플래그에 `O_NONBLOCK`(멈춤 없음)과 `O_NOCTTY`(단말 장치가 제어 단말이 되지 않음)를 더했다. 열린 뒤 기존 종류 검사(폴더·일반 파일 밖 → `UNPROVABLE`)가 FIFO·장치를 그대로 거절한다. 링크 안 따라가기·inode 대조·APFS 판정·정해진 JSON·변경 0은 그대로.
- **회귀 시험**(`TestFIFONonBlocking`, Mac 실기용): 고유 임시 폴더 안 합성 FIFO 조회 다음 줄에 합성 폴더 조회를 이어 보내 `Serve`가 3초 제한 안에(기대 1초 이내) `{"id":1,"ok":false,"code":"UNPROVABLE"}` · `{"id":2,"ok":true,"result":{"supported":true}}` 두 줄을 내고, 전후 파일 상태가 같아야 한다.
- **메인 검증**: `gofmt` 0, darwin/amd64·darwin/arm64·linux/amd64·windows/amd64 `go vet` 0, Windows `go test` 8/8(실제 D: 고유 폴더 잔여 0). Mac에는 Go가 없어 메인에서 고정 SHA로 교차 빌드한 시험 실행 파일·보조 파일을 저장소 밖 `D:\Tools\fms-owner-qa\<SHA>\`에 두고 해시를 보고한다(외부 게시 0).

### 16-21. R1-READ 엔진 읽기 호출부 (ENGINE-089-OWNER-HELPER-R1-READ, Master msg_afadafc2557c)

- **모듈**: `engine/src/ownerHelper.mjs` — `createOwnerHelper({ exePath, spawn?, platform?, timeoutMs=10000, exitGraceMs=3000, maxReplyBytes=4096 })` → `{ version(), volumeInfo(path) }`. main·gateway에는 아직 연결하지 않았다.
- **실행**: 호출마다 보조 파일을 새로 띄움(호출끼리 상태 공유 0). 실행 파일은 정리된 고정 절대 경로만(아니면 띄우지 않고 `UNPROVABLE`), `shell:false`·`windowsHide:true`·인자 0·환경은 Windows `SystemRoot` 하나만. 요청은 UTF-8 한 줄 `{id, op[, args]}`를 쓰고 표준 입력을 닫는다. id는 호출부 안 증가 정수.
- **응답 검사**: 표준 출력 4096바이트 상한(넘으면 즉시 종료 요청·`IO`), UTF-8 엄격 해석(BOM도 거절), 끝 줄바꿈 하나뿐인 정확히 한 줄·CR 없음, 같은 id, 키 집합 정확히 일치. 실패 응답은 정해진 코드(`ENOENT`·`UNSUPPORTED_VOLUME`·`UNPROVABLE`·`IO`·`BAD_ARGS`·`BAD_OP`)만 그대로, 모르는 코드 `IO`. 성공은 `version` `{version:/^r\d+$/, protocol:1, ops에 version·volumeInfo}` → `{ok:true, version, protocol:1}`, `volumeInfo` `{supported:true}` → `{ok:true, supported:true}`. 결과는 모두 동결.
- **종료 확인**: 성공은 종료 코드 0·신호 없음일 때만. 시간 초과 → Windows `taskkill /PID <pid> /T /F`(그 밖 `SIGKILL`) 후 종료가 확인되면 바로, 확인되지 않아도 유예 뒤 `IO`. 띄우기 실패(`ENOENT`·`EACCES`·`ENOEXEC`·`UNKNOWN`·spawn 예외) `UNPROVABLE`, 그 밖 오류·비정상 종료·중도 종료 `IO`. 자동 재요청 0. 표준 오류는 버리고 결과에 원문·경로 0.
- **입력 검사**: `volumeInfo` 경로는 문자열·절대·NUL 없음·32767자 이하가 아니면 띄우지 않고 `BAD_ARGS`.
- **시험**(`tests/ownerHelper.test.mjs` 12): 가짜 자식으로 실행 옵션·요청 한 줄, 성공·코드 통과·모르는 코드/모양 IO, id 불일치·두 줄·줄바꿈 없음·CRLF·빈 출력·JSON 아님·깨진 UTF-8·BOM·종료 코드 1·신호·중도 종료 IO, 크기 초과 종료 요청, version 모양 엄격, 표준 오류 비공개, 띄우기 실패 UNPROVABLE/IO, 실행 파일 경로 거절, 입력 거절, 시간 초과 묶음 종료·재요청 0·다음 호출 독립·늦은 출력 무시, 종료 확인 시 즉시 반환·동시 호출 분리. 실제 짝: R0 고정 `dbf311962`를 같은 방식(커밋 zip 사본)으로 Windows 빌드한 `D:\Tools\fms-owner-qa\dbf311962\fms-owner-windows-amd64.exe`(sha256 `ecc80022…a10c6`, 4,120,576B, SHA256SUMS에 추가)와 `D:\Tools\fms-owner-r0\r1-fms-owner-…` 고유 합성 폴더만으로 version·지원·없는 이름·없는 상위·동시 두 호출 확인, 전후 상태 동일, 잔여 0.
- **검증 중 찾은 결함(고침)**: `TextDecoder`의 `ignoreBOM:false`는 BOM을 조용히 지워 BOM 붙은 응답이 성공으로 통과했다 — `ignoreBOM:true`로 남겨 JSON 해석에서 거절(시험 고정).
- **엔진 전체**: 446개 중 445 통과·1 건너뜀(실제 짝 시험, 환경변수 없을 때).

### 16-22. W1 설계 — Windows 새 폴더 생성 소유 입증 (ENGINE-089-OWNER-HELPER-W1-DESIGN, Master msg_88b16664a592, 문서만)

**범위**: `modelPrepare`의 `owner.mkdirOwned(target)` 한 가지를 보조 실행 파일의 쓰기 op 하나로 바꾸는 설계. 표식 파일(`openOwned`)·삭제·옮기기·엔진 배선은 다음 단계.

#### 16-22-1. 입증과 복구가 필요한 경계(좁힌 결과)

| 경계 | 입증해야 할 것 | 어떻게 | 복구가 필요한가 |
|---|---|---|---|
| 부모 | 엔진이 검증한 바로 그 폴더 | 부모를 링크 안 따라가기로 열고, 그 핸들의 정체성 = 엔진이 준 `parentId`, 그 핸들의 최종 경로 = 준 경로, 그 핸들 볼륨 지원(16-16) | 아니오 — 실패하면 아무것도 만들기 전 |
| 생성 | 「이 요청이」 그 이름을 새로 만들었다 | 부모 핸들 기준 상대 생성, 「없을 때만 만들기」(있으면 무엇이든 `EEXIST`) | 아니오 — 생성 실패면 남는 것 0 |
| 정체성 | 만든 그 폴더의 정체성 | 생성이 돌려준 **같은 핸들**에서 읽음(경로로 다시 찾지 않음 → 생성과 정체성 사이 틈 0) | — |
| 응답 전 중단 | — | 보조 파일이 생성 뒤 응답 전에 죽음 | **예 — 유일한 복구 경계**: 빈 폴더가 남았는데 엔진은 정체성을 모름 |

→ 윈도우는 「없을 때만 만들기」가 핸들과 함께 원자적으로 끝나므로, POSIX처럼 임시 이름 + 이름 바꾸기(16-7)가 필요 없다. 최종 이름으로 바로 만든다.

#### 16-22-2. op 모양(초안)

- 요청: `{"id":N,"op":"mkdirOwned","args":{"parent":"<절대 경로>","parentId":"<dev>:<ino>","name":"<한 칸 이름>"}}`
- 성공: `{"id":N,"ok":true,"result":{"id":"<dev>:<ino>"}}` — 결과 칸은 `id` 하나.
- 실패 코드: `BAD_ARGS`(입력) · `ENOENT`(부모 없음) · `OWNER_MISMATCH`(부모 정체성·최종 경로 다름) · `UNSUPPORTED_VOLUME` · `UNPROVABLE`(부모가 링크·정션, 정체성을 엔진 형식으로 못 나타냄) · `EEXIST`(이름이 이미 있음 — 폴더·파일·대소문자만 다른 이름 모두) · `IO`(그 밖). 생성 성공 뒤 정체성 읽기가 실패하면 `IO` — 이때만 빈 폴더가 남을 수 있음(16-22-4).
- 이름 검사(쓰기 전, 위반은 `BAD_ARGS`): 빈 값·`.`·`..` 거절, `\ / : * ? " < > |`·제어 문자 거절(`:`로 대체 데이터 흐름 차단), 끝 점·끝 공백 거절, 예약 장치 이름(`CON`·`PRN`·`AUX`·`NUL`·`COM1~9`·`LPT1~9`, 확장자 붙어도) 거절, UTF-16 255단위 이하. 엔진은 고정 이름(`Image_Models` 등)만 넘긴다.

#### 16-22-3. Windows 구현 순서(표준 라이브러리 + `ntdll` 지연 로드, 외부 모듈 0)

1. **부모 열기**: `CreateFileW(parent, FILE_LIST_DIRECTORY|FILE_ADD_SUBDIRECTORY|FILE_READ_ATTRIBUTES|SYNCHRONIZE, 공유 READ|WRITE(삭제 공유 없음), OPEN_EXISTING, BACKUP_SEMANTICS|OPEN_REPARSE_POINT)`. 삭제 공유를 주지 않으므로 핸들을 쥔 동안 다른 프로세스가 부모를 지우거나 이름을 바꿀 수 없다(동시 교체 방어).
2. **부모 확인(같은 핸들)**: 특성에 재분석 지점(링크·정션) 있으면 `UNPROVABLE`, 폴더가 아니면 `IO` · 볼륨 판정(16-16) · `GetFinalPathNameByHandleW(VOLUME_NAME_DOS)` 결과에서 `\?\` 접두를 뗀 값이 준 경로와 대소문자 무시로 같아야 함(중간 정션·바꿔치기 차단, 다르면 `OWNER_MISMATCH`) · 정체성 = `parentId`(다르면 `OWNER_MISMATCH`).
3. **상대 생성**: `NtCreateFile(RootDirectory=부모 핸들, ObjectName=name, FILE_CREATE, FILE_DIRECTORY_FILE|FILE_OPEN_REPARSE_POINT|FILE_SYNCHRONOUS_IO_NONALERT, 접근 FILE_LIST_DIRECTORY|FILE_READ_ATTRIBUTES|SYNCHRONIZE, 공유 READ|WRITE)`. `STATUS_OBJECT_NAME_COLLISION` → `EEXIST`, 그 밖 실패 → `IO`. 돌아온 핸들이 곧 만든 그 폴더.
4. **정체성(같은 핸들)**: 엔진(Node `lstat({bigint:true})`)과 같은 형식이어야 비교가 된다 — Node(libuv)는 Windows에서 `dev` = 32비트 볼륨 일련번호, `ino` = 64비트 파일 번호. 보조 파일은 `GetFileInformationByHandleEx(FileIdInfo)`로 128비트 번호를 읽어 **위 64비트가 0일 때만** `"<32비트 일련번호>:<아래 64비트>"`를 돌려주고, 아니면(ReFS 큰 번호 등) `UNPROVABLE`. 일련번호는 `BY_HANDLE_FILE_INFORMATION.dwVolumeSerialNumber`(같은 핸들). **형식 일치는 구현 첫 실기에서 Node lstat 값과 직접 대조해 확정**(16-22-6 1번).
5. 두 핸들을 닫고 응답. 핸들은 요청 밖으로 들고 있지 않음(16-15).

#### 16-22-4. 판정 — 이미 있음·확인 불가·중단

| 상황 | 파일 시스템 변화 | 엔진 판정 |
|---|---|---|
| 입력·부모 확인 실패(`BAD_ARGS`·`ENOENT`·`OWNER_MISMATCH`·`UNSUPPORTED_VOLUME`·`UNPROVABLE`) | 0 | 보류(기존 `parent-unknown` 등) |
| `EEXIST` | 0(기존 항목 손대지 않음) | `target-exists`, 표식·덮어쓰기 0 |
| 생성 실패 `IO` | 0 | `mkdir-failed` |
| 생성 성공 뒤 정체성 읽기 실패 `IO` | 빈 폴더 1개 | `ownership-unprovable`(created:true) — 지우지 않고 「확인 필요」 |
| 응답 전 보조 파일 사망·시간 초과(R1이 `IO`) | 빈 폴더 0 또는 1개(알 수 없음) | 「확인 필요」. 엔진은 호출 **전에** 작업 기록에 `{ 단계:"mkdir", parent, parentId, name }` 의도를 남겨, 다시 켰을 때 그 이름에 빈 폴더가 있어도 정체성을 모르므로 **자동 삭제·자동 채택 0**, 회원 확인으로 넘긴다 |
| 성공 응답 뒤 엔진이 경로로 다시 확인(기존 3단계) 다름 | 만든 폴더 그대로 | 기존 `target-replaced`·`target-changed`(지우지 않음 — 증거) |

#### 16-22-5. 이 단계에서 하지 않는 것

삭제·정리 op, 남은 빈 폴더 자동 처리, 표식 파일 쓰기(`openOwned` — 다음 단계: 대상 폴더를 링크 안 따라가기·삭제 공유 없이 열어 정체성 일치 시 그 핸들 기준으로 표식을 `FILE_CREATE`), 엔진 배선, 설치판 포함, 회원 경로.

#### 16-22-6. 시험 표(D: 고유 임시 폴더의 합성 자료만)

| # | 준비 | 기대 |
|---|---|---|
| 1 | 합성 부모 + 새 이름 | 성공, 돌려준 `id` = Node `lstat(bigint)`의 `dev:ino`, 새 폴더 비어 있음, 부모의 다른 항목 변화 0 |
| 2 | 같은 이름 폴더 있음 | `EEXIST`, 전후 상태 동일 |
| 3 | 같은 이름 파일 있음 | `EEXIST`, 파일 내용·시각 동일 |
| 4 | 대소문자만 다른 이름 있음 | `EEXIST` |
| 5 | 부모 없음 | `ENOENT`, 생성 0 |
| 6 | 다른 합성 폴더의 정체성을 `parentId`로 | `OWNER_MISMATCH`, 생성 0 |
| 7 | 부모가 정션(같은 임시 폴더 안 `mklink /J`) | `UNPROVABLE`, 정션 안·대상 쪽 모두 생성 0 |
| 8 | 부모 경로 중간에 정션 | `OWNER_MISMATCH`(최종 경로 다름), 생성 0 |
| 9 | 잘못된 이름(구분자·`..`·`:`·`CON`·`nul.txt`·끝 점/공백·빈 값·256단위) | `BAD_ARGS`, 생성 0 |
| 10 | 시험 전용 빌드 태그로 「생성 직후 대기」를 넣은 시험 실행 파일 + 대기 중 다른 프로세스가 부모 이름 바꾸기 시도 | 이름 바꾸기가 공유 위반으로 실패, 요청은 정상 완료(제품 실행 파일에는 대기 코드 0) |
| 11 | 같은 시험 빌드로 생성 직후 보조 파일 강제 종료 | R1 호출부 `IO`, 빈 폴더 0 또는 1개만 남고 다른 변화 0 — 남은 폴더는 시험이 직접 지움 |
| 12 | 쓰기 권한 없는 합성 부모(icacls로 그 시험 폴더만 거부) | `IO`, 생성 0, 시험 뒤 권한 복원 |
| 13 | 지원 밖 볼륨 | 판정표 단위 시험만(메인 PC에 FAT 볼륨을 만들지 않음) |

시험이 끝나면 고유 임시 폴더만 지우고 남은 항목 0을 확인한다.

#### 16-22-7. 다음 별도 구현이 가능한 조건

1. Master가 op 모양(16-22-2)·이름 규칙·코드 목록을 승인.
2. 구현 범위는 `owner-helper`의 Windows op 하나 + Go 시험 + R1 호출부에 `mkdirOwned` 메서드 하나(같은 엄격 응답 검사) — 엔진 main·`modelPrepare` 배선은 그 다음.
3. 첫 실기에서 16-22-6 1번(정체성 형식이 Node lstat와 일치)을 먼저 확인하고, 다르면 형식을 바꾸기 전에 멈춰 보고.
4. 시험 전용 대기 코드는 빌드 태그로만 들어가고 제품 빌드에 없음을 바이너리 비교(태그 없는 빌드 해시 고정)로 확인.
5. 작업 기록 의도 기록(16-22-4)은 엔진 배선 단계의 일로 남긴다.

### 16-23. W1 Windows 격리 파일럿 기록 (ENGINE-089-OWNER-HELPER-W1, Master msg_ed287f2582cc)

- **1단계 정체성 형식 대조(구현 전, 일치)**: Windows NT 10.0.26300, D: NTFS 고정. 일회성 탐침(scratchpad, 접근 권한 0·링크 안 따라가기)으로 `D:\Tools\fms-owner-w1\probe-fms-owner-20261126-032804-78d7f12d` 안 합성 폴더 3개·파일 1개를 대조 — `GetFileInformationByHandle`의 `dwVolumeSerialNumber:((nFileIndexHigh<<32)|nFileIndexLow)` = 시스템 Node 26.13.0(libuv 1.52.1) `lstat(bigint)` `dev:ino` = 설치 엔진 Electron 44.9.2(Node 24.22.0, libuv 1.52.1, `ELECTRON_RUN_AS_NODE`, 앱 미기동) 같은 값, 4/4. `FileIdInfo` 128비트 상위 64비트 0, 하위 64비트 = 같은 번호, 64비트 일련번호 하위 32비트 = 같은 일련번호.
- **구현(`f11e2026a`)**: `mkdir_windows.go` — 부모를 삭제 공유 없이·링크 안 따라가기로 열고 같은 핸들에서 정체성(위 형식, `FileIdInfo` 상위 64비트 0·하위·일련번호 교차 일치일 때만)·재분석 지점(`UNPROVABLE`)·폴더 여부(`IO`)·볼륨(16-16)·최종 DOS 경로(`OWNER_MISMATCH`)·`parentId`(`OWNER_MISMATCH`)·대소문자 구분 폴더(`FileCaseSensitiveInfo`, 켜졌거나 조회 실패면 `UNPROVABLE`) → `NtCreateFile`(부모 핸들 기준, `FILE_CREATE`, 디렉터리·재분석 지점 열기·동기, `OBJ_CASE_INSENSITIVE|OBJ_DONT_REPARSE`, 삭제 공유 없음; 충돌 `EEXIST`, 그 밖 `IO`) → `Information = FILE_CREATED`·만든 핸들 정체성(폴더·재분석 아님) 아니면 `IO`. 이름은 `Image_Model`·`Music_Model`만(대소문자 정확히). 비 Windows `UNPROVABLE`. 보조 파일 버전 `r1`, ops에 `mkdirOwned` 추가. 시험 전용 `testhook_fmsownertest.go`(태그 `fmsownertest`)는 실행 파일 옆 `.delay-ms`만큼 생성 직후 대기 — 제품 빌드에는 없음(문자열 검사·재빌드 해시 동일).
- **R1 호출부**: `mkdirOwned(parent, parentId, name)` → `{ok:true,id}` | 정해진 코드(`BAD_ARGS`·`ENOENT`·`OWNER_MISMATCH`·`UNSUPPORTED_VOLUME`·`UNPROVABLE`·`EEXIST`·`BAD_OP`) `{ok:false,code,created:false}` | `IO`(생성 뒤 식별 실패·응답 누락·시간 초과·모양/정체성 형식 틀림·비정상 종료) `{ok:false,code:"IO",created:"unknown",needsCheck:true}`. 재시도·채택·삭제 0. 다른 op에서는 `OWNER_MISMATCH`·`EEXIST`를 정해진 코드로 받지 않음. 입력(고정 두 이름·정체성 형식·절대 경로) 틀리면 띄우지 않음.
- **검증(고정 `f11e2026a`를 커밋 zip 사본에서 빌드)**: 제품 `D:\Tools\fms-owner-qa\f11e2026a\fms-owner-windows-amd64.exe` sha256 `283f141f…2303c`(4,139,008B), 시험 태그 `…-fmsownertest.exe` `cf80b8e8…1eac4`(4,170,752B), 같은 폴더 SHA256SUMS. Go 14/14(새 6: 요청 모양·잘못된 인자 22종 생성 호출 0, 실제 D: 정상·같은 이름 폴더·대소문자만 다른 파일 `EEXIST`·변화 0·부모 없음·다른 정체성·부모가 파일, 정션 부모 `UNPROVABLE`·중간 정션 `OWNER_MISMATCH`·생성 0, 같은 이름 8중 경합 성공 1·`EEXIST` 7, 생성 직후 핸들 보유 중 부모·새 폴더 이름 바꾸기 실패·요청 성공, `icacls` 추가 거부 부모 `IO`·생성 0, `fsutil` 대소문자 구분 부모 `UNPROVABLE`·생성 0), darwin/amd64·arm64 vet 0. JS 집중 17/17(새 4: 성공·코드·불명 매핑·입력 거절 15종·시간 초과/중도 종료 불명 + 실제 짝: 생성 정체성 = Node lstat, 빈 폴더, `EEXIST`·`ENOENT`·`OWNER_MISMATCH`, 보조 파일 6개 동시 경합 성공 1·`EEXIST` 5, 시험 빌드 1.5초 대기 중 부모 이름 바꾸기 예외·요청 성공, 5초 대기·0.5초 시간 초과 → 불명·needsCheck·남은 것 그 이름 0~1개). 엔진 전체 451 중 449 통과·2 건너뜀(실제 짝 두 개, 환경변수 없을 때). 고유 폴더 `D:\Tools\fms-owner-w1\w1-fms-owner-…` 잔여 0, `.delay-ms` 잔여 0.
- **범위 밖(그대로)**: 엔진 main·`modelPrepare`·작업 기록 배선, 표식 파일(`openOwned`), 삭제·정리, 설치판 포함, 회원 폴더, POSIX 쓰기.

### 16-24. W2 Windows 소유 표식 격리 구현 (ENGINE-089-OWNER-HELPER-W2, Master `msg_85cfc8d7147c`)

- **고정 코드** `f80d9fc3e`, W1 기준 `f11e2026a`. 보조 파일 `r2`, 프로토콜 1. 요청 한 줄 `{"id":N,"op":"openOwned","args":{"target":"<절대 경로>","targetId":"<dev>:<ino>","jobId":"<작업 ID>"}}`. 파일 번호는 0보다 커야 한다. Go와 Node 모두 `modelProbe` 작업 ID 문법 `[A-Za-z0-9][A-Za-z0-9_-]{0,63}`을 적용한다. 보조 파일이 이름 `.aimaster-move-<jobId>`와 내용 UTF-8 `jobId`(개행 없음)를 만든다.
- **같은 핸들에서 검증·생성·기록**: 대상 디렉터리는 링크를 따라가지 않고 삭제 공유 없이 연다. 같은 핸들에서 디렉터리 여부·재분석 지점·볼륨·최종 DOS 경로·정체성·대소문자 구분을 확인한다. 그 디렉터리 핸들 기준 `NtCreateFile(FILE_CREATE)`로 새 일반 파일을 배타 생성하고, 돌아온 표식 핸들에 전체 기록·`FlushFileBuffers`·닫기를 확인한다. 같은 이름인 기존 디렉터리는 Windows의 `STATUS_FILE_IS_A_DIRECTORY`도 `EEXIST`로 분류한다.
- **실패와 재개**: 응답에 대상 경로·작업 ID·내용·핸들·원문 오류를 싣지 않는다. 확정 응답이 없는 경우 증거를 남기고 자동 삭제·채택·재시도는 하지 않는다. POSIX에서는 `UNPROVABLE`을 반환한다.

| 상황 | 보조 파일 응답 | Node 호출부 |
|---|---|---|
| 전체 바이트 기록·동기화·표식 핸들 닫기 성공 | `{"id":N,"ok":true,"result":{"written":true}}` | `{ok:true,written:true}` |
| 입력 불일치·대상 부재·대상 교체·정션·지원 밖 볼륨·기존 항목·미지원 op | `{"id":N,"ok":false,"code":"<고정 코드>"}`. `BAD_ARGS`, `ENOENT`, `OWNER_MISMATCH`, `UNPROVABLE`, `UNSUPPORTED_VOLUME`, `EEXIST`, `BAD_OP` | `{ok:false,code,created:false}`. 표식 쓰기 0 |
| IO·짧은 쓰기·동기화 또는 닫기 실패·종료·시간 초과·응답 형식 오류 | `{"id":N,"ok":false,"code":"IO"}` 또는 유효한 응답 없음 | `{ok:false,code:"IO",created:"unknown",needsCheck:true}`. 저널 연결은 후속 단계 |

**검증**: 커밋 사본에서 Windows Go 19/19(실패 주입 하위 시험 3/3)·Node 엔진 455/455(실제 짝 포함), vet Windows·Darwin amd64/arm64·Linux amd64 통과. D: NTFS 합성 폴더에서 정확한 바이트, 잘못된 ID, 대상 교체·정션·대소문자 구분 거절, 기존 파일·폴더 보존, 동시 생성 1회, 핸들 보유 중 이름 변경 거절, 짧은 쓰기·동기화·닫기 실패·중단 후 표식 보존을 확인했다. 같은 Node 실제 짝 시험은 W1에서 실패했고, W1 직접 응답은 `BAD_OP`였다. 고정 사본은 LF로 아카이브하고 구버전 호환 시험은 원본 Git 객체를 읽도록 실행했다. 시험 폴더·지연 파일 잔여 0.

검수용 파일 `D:/Tools/fms-owner-qa/f80d9fc3e/`:

| 파일 | SHA-256 |
|---|---|
| `fms-owner-windows-amd64.exe` | `7dd69efe1c1c3f056ff96762a1f34b91c6ecc2d367db7b599b112783892bd2aa` |
| `fms-owner-windows-amd64-fmsownertest.exe` | `c4bcca8551e09a0a4d6dfaa7126af3e0136f13e271c334b771956b2bb75829fb` |

CX-QA-WIN-01 독립 검수 대기. `main`·`modelPrepare`·작업 기록 연결, 설치판 포함, 회원 폴더와 배포는 후속 배정 대상이다.

### 16-25. 무료음악·무료이미지 공용 0.8.9 후보 및 출시 순서 (Master `msg_4323f15dcf8b`)

**대조 기준**. 엔진 본체·패키지·무료음악 웹은 `83568a9ad`, 무료이미지 웹은 `4d2a63be5`. 공개 기록은 무료음악 v1.71·공용 엔진 0.8.8(`6206fc24a`, 설치 빌드 기준 `1d0c36e50`), 무료이미지 v1.10(`50aca63b1`). 무료이미지 `/api/engine-latest`는 무료음악의 공개 매니페스트를 읽으므로 엔진 설치 파일은 한 곳에서 발행한다. 메인 PC `0.8.9 test.1`은 인수 시점의 로컬 검수판이며 이 후보의 설치 근거로 쓰지 않는다. W1 `f11e2026a`는 독립 검수 4/4 수락, W2 `f80d9fc3e`는 독립 Windows 검수 4/4(`msg_f3842e698d86`)와 Master 수락(`msg_3173d7928d59`)을 받았다. 둘 다 보조 파일 단독 증거다.

| 범위 | 고정본에서 실제로 되는 일 | 공용 후보의 통과 조건 |
|---|---|---|
| 루트·모델·결과 위치 표시 | 엔진 `main.mjs`의 `modelRootView`가 설정·작업 기록을 읽어 `gateway.mjs`의 그림 사이트 `GET /image-models`에 확인된 루트 표시를 붙인다. 설정·기록이 불명이면 추정 표시를 내보내지 않는다. | 양쪽 화면에서 실제 사용 위치와 후보 위치를 구분한다. 루트 및 `Image_Model`·`Music_Model`·`Image_Output`·`Music_Output`의 실제 위치, 별도 선택 여부, 나뉜 경우와 확인 필요를 서버 쓰기 없이 확인한다. 회원이 고른 값·기존 폴더 우선(13-1), 결과 폴더가 모델 루트 이동에 따라가지 않음. 무료이미지에는 사용자 이름만 가린 `shown`·드라이브/이름 대체 표시·고정 상태 문구만 허용한다. |
| 두 사이트 화면 | 무료음악 `engine/page.tsx`는 `FolderPanel`·`StoragePanel`을 쓰며, 그림 모델은 연결된 `albums/page.tsx`의 `ImageModelPanel`에서 관리한다. 공용 루트 카드는 별도 구현·검수가 필요하다. 무료이미지 `EngineScreen.tsx`의 신규 카드/버튼과 결과 위치 조회는 연결 상태·`model-root`·`image-output` 기능 표시를 확인한다. | 조회 화면을 먼저 준비할 경우 기존 읽기 응답이나 따로 승인된 읽기 기능 표시를 사용한다. 0.8.8·연결 전·지원 불가 판에서 새 쓰기 버튼·선택 창·신규 변경 요청 0, 기존 개별 폴더 흐름 유지. 연결이 바뀌거나 조회가 불명인 동안 이전 경로를 현재 위치로 표시하지 않는다. |
| 루트·결과 설정과 실제 이동 | `main.mjs`는 `ctx.modelRoot` 실행기를 만들지 않고, `bootRecovery` 실 실행기도 연결하지 않는다. 게이트웨이는 실행기의 `pick/status/applyRoot/applyOutput/openOutput`가 없으면 신규 6주소를 404로 돌려준다. 기능 표시도 현재 목록에 없다. | 읽기 성공이나 버전 숫자만으로 `model-root`·`image-output`을 켜지 않는다. 각 기능은 연결된 실제 동작과 권한이 입증된 범위에서만 광고한다. 현재 전체 실행기 게이트를 유지하거나, 읽기부터 열 필요가 있으면 별도 설계에서 권한과 읽기/쓰기 게이트를 분리해 검수한다. 출처·회원 연결 범위, 목적별 선택 번호(1회), 잘못된 번호/경로·대기열과 동시 작업·손상 기록 거절을 확인한다. |
| 새 대상 및 실제 복구 | W1은 새 대상 정체성, W2는 그 대상 안에서 같은 핸들로 끝낸 표식 쓰기만 증명한다. `modelPrepare`는 주입형 소유자에 연결된 모의 동작이며, W2의 한 번 실행과 결과 모양을 받는 실 연결은 없다. | **첫 쓰기 시험은 Windows NTFS 합성 폴더의 새 대상 + 표식으로 제한**한다. 설정 세대·출발/부모 정체성·대상 부재를 재확인하고, 보조 파일 경로·프로토콜·필요 op·볼륨과 작업 상호 배제를 확인한다. 만들기·표식 전 각각 의도를 지속 저장하고, 정확한 성공을 받은 뒤에만 해당 단계의 완료를 기록한다. W1만 성공·표식 직전/쓰기/동기화 중 중단, 응답 누락, 대상 교체, 동시 요청과 재기동을 시험한다. 애매하면 남은 폴더와 표식·작업 기록 보존, `needs-check`, 추가 쓰기·자동 재시도·채택·삭제 0. |
| 기존 빈 대상 채택, 복사/이동, 원본 정리 | N3a~N3e와 `persist`·`observe`는 검증 규칙과 주입 시험이 있다. 실제 잠금 생성·읽기, 안전한 목록/항목 정체성, 조건부 삭제, 결과 확인과 기동 복구가 미연결이다. | 먼저 같은 대상 핸들로 잠금을 만들고 잠금의 정체성을 돌려준다. 이후 잠금·목록·항목 정체성 관측, 같은 볼륨 이동/다른 볼륨 복사와 완성 표식, 설정 `gen`·`lastJob` 확인과 조건을 건 해제·원본 정리를 별도 입증한다. 작업 기록의 잠금/최신본 비교와 기동 보류를 연동한다. 원자적으로 「잠금만 남음」을 증명할 수 없으면 되돌리기 잠금을 남긴다. 확인된 그 항목에 작업을 묶을 수 없는 Mac APFS 쓰기·이동·조건부 삭제는 `UNPROVABLE`. 실제 시험 근거가 없는 파일시스템·볼륨 조합은 그 쓰기 기능을 열지 않는다. |

**다음 첫 단계 후보 — Windows 채택 잠금 배타 생성 1개**. W2 독립 검수와 Master 수락을 확인했다. 후속 범위가 배정되면 W2를 기준으로 고정 이름 `.aimaster-adopt.lock`만 처리하는 `createAdoptLock(target,targetId,jobId)`를 배정한다. 계획 대상은 `engine/owner-helper/marker_windows.go`의 동일 핸들 쓰기 재사용과 새 `adopt_lock_windows.go`·`adopt_lock_windows_test.go`·`adopt_lock_protocol_test.go`, 비 Windows 보류·`protocol.go`, `engine/src/ownerHelper.mjs`와 `engine/tests/ownerHelper.test.mjs`에 한정한다. 파일명·본문 입력을 따로 받지 않고, 같은 잠금 핸들로 전체 본문·동기화·잠금 ID 확인·닫기까지 성공해야 잠금 ID를 돌려준다. D: NTFS 고유 합성 폴더에서 Node/Electron ID 일치, 기존 잠금과 대소문자 변형 보존, 경합 한 건 성공, 대상 교체·정션·권한, 부분 쓰기/시간 초과/ID 불명과 잔류를 확인한다. 생성 뒤 확정 못 하면 잠금 보존·`needs-check`. W2 독립 검수 결함, ID 불일치, 다른 파일 변경, 응답 불확실 상태를 성공으로 판정하는 경우에 멈춘다. 잠금 읽기·목록·삭제, `adoptLock`/기록 연결, 설치판·배포는 이 후보의 뒤 단계다.

**설치와 짝 검수**

1. Master가 엔진·두 웹의 허용 경로와 고정 SHA를 확정한다. `desktop/package.json`은 현재 `engine/src`·패키지·`NOTICE`만 복사한다. 후속 패키지 작업에서 플랫폼별 제품 보조 파일을 `extraResources`의 `engine/bin/fms-owner(.exe)`로 넣고 시험 태그 파일은 제외한다. 실행 위치는 패키지의 `process.resourcesPath/engine/bin`으로 고정한다. 누락·버전/응답 불일치·지원 판정 실패 시 새 쓰기 광고 0. 엔진·보조 파일 각각의 버전/해시, 패키지·서명 검증(Windows 기존 서명 상태 및 Mac 실행 권한/서명·공증 여부)을 기록한다.
2. Windows는 별도 합성 데이터로 0.8.8 위 후보 덮어쓰기·재시작·중단 복구를 확인한다. 앱 ID·프로토콜·설치/데이터 위치를 보존하고 음악·이미지 모델, 음원·그림, 연결과 대기열이 자동 이동/삭제되지 않는지 확인한다. Mac은 지원 기기의 로컬 APFS에서 동일 버전 조회와 읽기 전용 경계·기존 기능을 확인한다. 실제 서명·아키텍처·장비 확인 범위만 공개하고, 쓰기 증거가 없는 Mac에는 이동/채택 버튼을 열지 않는다.
3. 같은 엔진 후보로 무료음악의 공용 루트·기존 개별 폴더와 무료이미지 ECOM `4d2a63be5`를 짝 검수한다. 무료이미지 배포 후보는 v1.10 이후 네 제품 커밋 `83212de64`, `5163f5b66`, `0f2d042ea`, `4d2a63be5`를 기준으로 고정한다. 두 사이트에서 0.8.8 호환, 무료이미지 출처의 음악 데이터 차단, 사용자 이름 가림, 불명·대기·복구 문구, 새 쓰기 미지원 시 호출 0을 확인한다. 승인된 합성 자료에서만 실제 이동 후 모델 인식과 두 사이트의 결과 경로를 확인한다.

**버전·공개 순서와 원복**. 고정 설치 후보 및 두 사이트 짝 검수 수락 → Master 순번·빌드 승인 확인 → 무료음악 0.8.9 설치 파일+매니페스트·웹 버전을 한 릴리스로 발행 → 엔진 설치 파일과 기존 0.8.5/0.8.6/0.8.8 직접 링크, 공개 해시, 무료이미지 `/api/engine-latest`의 같은 버전 확인 → ECOM 웹 버전 배포 → 두 운영 화면·등록 버전 확인. 웹 버전 숫자는 이전 운영판과 고정 변경 범위를 대조한 배포 시점에 결정한다. 문제 발생 시 새 배포를 멈추고 Master가 해당 웹 별칭·매니페스트를 마지막 정상판으로 되돌릴 범위를 결정한다. 설치된 엔진을 되돌리는 결정은 별도다. 작업 기록·진행 중 작업을 먼저 확인하고 삭제·자동 원복 없이 복구 판정 후 처리한다. 현재 메인 PC `test.1`의 0.8.8 복귀는 주인님 결정 대기이며 이번 계획 작업은 검수판을 변경하지 않는다.

### 16-26. W3 Windows 채택 잠금 격리 구현 (ENGINE-089-OWNER-HELPER-W3-ADOPT-LOCK, Master `msg_e3bdddb17100`)

- 고정 코드 `ad998e8c4`, W2 기준 `f80d9fc3e`, 출시 계획 `305451e3a`. 보조 파일 `r3`, 프로토콜 1. 요청 한 줄 `{"id":N,"op":"createAdoptLock","args":{"target":"<절대 경로>","targetId":"<dev>:<ino>","jobId":"<작업 ID>"}}`. W2와 같은 대상 ID·작업 ID 검사를 사용한다. 보조 파일이 고정 이름 `.aimaster-adopt.lock`과 UTF-8 `jobId`(개행 없음)를 만든다.
- W2의 Windows 대상 디렉터리 검증과 같은 핸들 기준 쓰기를 재사용한다. 잠금을 `FILE_CREATE`로 배타 생성한 뒤 반환된 같은 핸들에서 전체 바이트 기록, 동기화, 디스크 일반 파일·재분석 여부, 0이 아닌 파일 식별자 및 닫기를 확인한다. 성공 결과에는 잠금 식별자 하나만 담는다.

| 상황 | 보조 파일 응답 | Node 호출부 |
|---|---|---|
| 같은 잠금 핸들의 기록·동기화·파일 종류·ID·닫기 확인 | `{"id":N,"ok":true,"result":{"lockId":"<dev>:<ino>"}}` | `{ok:true,lockId}` |
| 입력 오류·대상 부재·교체·링크/정션·미지원 볼륨/명령·이미 존재 | `{"id":N,"ok":false,"code":"<고정 코드>"}` | `{ok:false,code,created:false}`. 기존 항목 보존 |
| IO, 짧은 쓰기, 동기화·파일 종류/ID·닫기 실패, 손상 응답·시간 초과 | IO 또는 유효한 응답 없음 | `{ok:false,code:"IO",created:"unknown",needsCheck:true}`. 남아 있는 잠금 보존 |

기존 잠금의 존재만으로 소유를 판정하지 않는다. 자동 재요청·삭제·채택은 없다. 비 Windows에서는 `UNPROVABLE`. 잠금 조회·목록·삭제와 `adoptLock`·저널·엔진 배선은 별도다.

**검증**. 고정 SHA 사본에서 Windows Go 24/24(실패 주입 등 하위 10/10), 시스템 Node 전체 459/459, 설치 Electron의 Node 24.22.0/libuv 1.52.1에서 W3 실제 짝 2/2. vet Windows·Darwin amd64/arm64·Linux amd64 통과. D: NTFS 합성 폴더에서 잠금명·바이트·Node/Electron `lstat` 식별자, 기존 잠금·대소문자 변형 디렉터리 보존, 8중/6중 경합 각 한 건 성공, 대상 교체·정션·추가 권한 거절과 쓰기 0을 확인했다. 짧은 쓰기·동기화·형식/정체성·닫기 실패는 잠금을 남겼고, 중단 뒤 0바이트 잠금·이름 변경 차단·재시도 0을 확인했다. W2의 고정 제품에서 새 짝 시험 실패와 `BAD_OP`를 재현했다. 새 시험 폴더와 지연 파일 잔여 0.

검수 파일은 `D:/Tools/fms-owner-qa/ad998e8c4/`에 둔다.

| 파일 | SHA-256 |
|---|---|
| `fms-owner-windows-amd64.exe` | `3a8127973415894860a800858c30aaf08e67c6346999d869ef86734c1a17b21b` |
| `fms-owner-windows-amd64-fmsownertest.exe` | `2b87db0e03e1ae260b65def9f9371a32d65b03a31538713c7f57f6c477b8700d` |

CX-QA-WIN-01 독립 검수 대기. 다음 후보는 같은 대상과 잠금의 정체성·정해진 내용을 확인하는 Windows 읽기 한 op이며, W3 판정 뒤 Master가 범위를 정한다.

### 16-27. W4 Windows 채택 잠금 읽기 격리 구현 (ENGINE-089-OWNER-HELPER-W4-READ-ADOPT-LOCK, Master `msg_f4a1e7ede2c1`)

- 고정 코드 `befb320db`, W3 기준 `ad998e8c4`(독립 검수 6/6 `msg_29839a3d3da2`, Master 수락). 보조 파일 `r4`, 프로토콜 1. 요청 한 줄 `{"id":N,"op":"readAdoptLock","args":{"target":"<절대 경로>","targetId":"<dev>:<ino>"}}`. 이름은 내부 고정 `.aimaster-adopt.lock`.
- Windows 대상은 읽기 권한으로 열어 W3와 같은 폴더 정체성·최종 DOS 경로·볼륨·대소문자 구분을 확인한다. 같은 폴더 핸들 기준 상대 `FILE_OPEN`으로 기존 파일을 연다. 잠금 핸들은 읽기만 공유한다. 같은 핸들에서 정규화된 최종 경로의 부모와 정확한 파일명, 디스크 일반 파일·재분석 여부, 0이 아닌 식별자와 내용을 확인한다.
- 읽기는 65바이트 내에서만 수행한다. 최대 64바이트 작업 ID만 허용하며, EOF와 같은 핸들의 파일 길이가 일치해야 한다. 빈 값·개행·초과·잘림·비정상 바이트·작업 ID 문법 위반은 `IO`. 확인한 결과는 읽은 시점의 관측으로 사용하고 후속 쓰기에선 다시 소유 증거를 확인한다.

| 상황 | 보조 파일 응답 | Node 호출부 |
|---|---|---|
| 잠금 ID·이름·바이트 확인 및 닫기 성공 | `{"id":N,"ok":true,"result":{"lockId":"<dev>:<ino>","jobId":"<작업 ID>"}}` | `{ok:true,lockId,jobId}` |
| 검증된 대상의 상대 열기에서 파일 이름 부재를 확인 | `{"id":N,"ok":false,"code":"ENOENT"}` | `{ok:false,code:"ENOENT"}` |
| 대상 부재/교체, 볼륨·정션·지원 판정 실패, 잘못된 입력 | `OWNER_MISMATCH`, `UNPROVABLE`, `UNSUPPORTED_VOLUME`, `BAD_ARGS` 등 정해진 코드 | `{ok:false,code}`. 잠금 부재 판정 없음 |
| 기존 파일의 대소문자 변형·다른 유형·권한·공유·읽기/닫기 실패·응답 이상·시간 초과 | `IO` 또는 유효한 응답 없음 | `{ok:false,code:"IO"}` |

기존 항목 쓰기·삭제·자동 재시도 0. 비 Windows는 `UNPROVABLE`. `adoptLock`·저널·엔진 배선과 항목 목록·설치는 별도다.

**검증**. 고정 SHA Windows Go 31/31(하위 20/20), 엔진 Node 462/462, 설치 Electron(Node 24.22.0/libuv 1.52.1) W4 실제 짝 1/1. vet Windows·Darwin amd64/arm64·Linux amd64 통과. D: NTFS 합성 자료로 W3 잠금 ID/내용과 W2 표식 보존, 64·65·8192바이트 및 빈 값·개행·비정상 바이트, 실제 부재와 틀린/없는 대상, 표준 이름의 디렉터리·정션·심볼릭 링크와 대소문자 변형, 권한·공유 거부를 검증했다. 읽기 핸들 보유 중 쓰기 핸들 열기·부모 및 파일 이름 변경·파일 교체가 실패했다. 여러 조각으로 나뉜 정상 읽기와 파일 크기보다 짧은 EOF를 구분했다. W3 고정 제품으로 신규 짝 시험 실패 및 `BAD_OP`를 재현했다. 새 시험 폴더와 지연 파일 잔여 0.

검수 파일은 `D:/Tools/fms-owner-qa/befb320db/`에 둔다.

| 파일 | SHA-256 |
|---|---|
| `fms-owner-windows-amd64.exe` | `6d620efbb22b4b599cc9be320b2acf868704b85f20530483084e6a9ac8c89f9a` |
| `fms-owner-windows-amd64-fmsownertest.exe` | `4f5e2d35b9d116794c835f75f18006b1db94b7183462f22b6519dfa3e38caac7` |

CX-QA-WIN-01 독립 검수 대기. 다음 후보는 검증한 Windows 대상 핸들 기준의 목록 관측이며, W4 판정 뒤 Master가 범위를 정한다.

### 16-28. W5 Windows 직계 항목 관측 (ENGINE-089-OWNER-HELPER-W5-WINDOWS-DIRECT-OBSERVE, Master `msg_0852791be127`·`msg_364015bdceec`)

- 고정 코드 `a26f9c6ba`, W4 기준 `befb320db`(독립 5/5 `msg_df72718bece0`, Master 수락). 보조 파일 `r5`, 프로토콜 1. 요청 한 줄 `{"id":N,"op":"listTargetChildren","args":{"target":"<절대 경로>","targetId":"<dev>:<ino>"}}`.
- 검증된 Windows 대상 핸들에서 `GetFileInformationByHandleEx`의 확장 ID 열거를 두 차례 읽는다. 첫 열거 항목을 같은 폴더 핸들 기준으로 각각 열어 정확한 이름·파일 종류·ID를 비교한다. 열어 둔 항목은 두 번째 열거와 대상 재검증이 끝날 때까지 읽기만 공유한다. 실제 관측값 하나라도 달라지거나 확인할 수 없으면 목록을 반환하지 않는다. [Microsoft FILE_ID_EXTD_DIR_INFO](https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_id_extd_dir_info)
- 직계 24개, 한 이름 UTF-8 128바이트, 응답 줄바꿈 포함 4096바이트. 절대/다중 경로, 제어·형식 문자, 장치 이름, 끝 점·공백, 중복 이름/ID, 다른 볼륨 ID, 정션·심볼릭 링크·재분석/기타 유형은 보류한다. 허용 항목은 직계 이름·종류(`file` 또는 `directory`)·정체성만 반환한다. 파일 본문과 하위 항목을 읽지 않는다.

| 상황 | 보조 파일 응답 | Node 호출부 |
|---|---|---|
| 두 차례 직계 관측과 보유한 항목 핸들 확인 성공 | `{"id":N,"ok":true,"result":{"entries":[{"name":"<직계 이름>","kind":"file","id":"<dev>:<ino>"}]}}` | `{ok:true,entries}`. 검증된 빈 폴더는 `entries:[]` |
| 관측 중 누락·교체·새 항목, 링크/중복/범위 밖 항목, 상한 초과 | `{"id":N,"ok":false,"code":"UNPROVABLE"}` | `{ok:false,code:"UNPROVABLE"}`, 부분 목록 없음 |
| 잘못된 입력·대상 부재/교체·볼륨 미지원·권한/조회 실패 | `BAD_ARGS`, `OWNER_MISMATCH`, `UNSUPPORTED_VOLUME`, `IO` 등 | `{ok:false,code}`. 검증된 빈 결과와 구분 |
| 응답 크기·형식·항목 ID·이름 오류, 시간 초과 | 유효한 응답 없음 | `{ok:false,code:"IO"}` |

두 차례 확인은 관측 중 드러난 변경을 검출한다. Windows 목록을 원자적 스냅숏으로 사용하거나 `adoptRevert.list`의 재귀 관측, 삭제·채택 증거로 연결하지 않는다. 비 Windows `UNPROVABLE`. 파일 본문·하위 조회·쓰기·삭제·재시도 0.

**검증**. 고정 SHA Windows Go 36/36(하위 28/28), Node 엔진 465/465, 설치 Electron(Node 24.22.0/libuv 1.52.1) W5 실제 짝 1/1. vet Windows·Darwin amd64/arm64·Linux amd64 통과. D: NTFS 합성 자료에서 검증된 빈 폴더와 권한 거부, 한글과 직계 이름/종류·ID, 하위 이름 비관측, 링크/정션/하드링크 중복, 누락·교체·새 항목 경합, 24/25개·128바이트 이름·4096/4097바이트 응답 경계와 W2 표식·W3 잠금·W4 읽기 회귀를 확인했다. W4 고정 제품에서 새 짝 시험 실패 및 `BAD_OP` 재현. 고유 폴더·지연 파일 잔여 0.

검수 파일 `D:/Tools/fms-owner-qa/a26f9c6ba/`:

| 파일 | SHA-256 |
|---|---|
| `fms-owner-windows-amd64.exe` | `03a31a09f330cb60af8ecd2d57ff46e20a4033baae07d7819b52dbd959e9c90e` |
| `fms-owner-windows-amd64-fmsownertest.exe` | `89c6d9a747ddec7d95d159655fe6b02cc97b69d487cc95e7b69de8743b66ccbd` |

CX-QA-WIN-01 독립 검수 대기. 엔진·저널 연결, 조건부 삭제 및 설치·공개는 후속 배정 대상이다.

### 16-29. W1/W2 합성 연결과 의도 기록 (ENGINE-089-NATIVE-PREPARE-LAB, Master `msg_1a315f38f36e`)

- 기존 `modelPrepare.mjs`는 `mkdirOwned(target)`에서 bigint 정체성을 받고 `openOwned(target,id,name)`에서 `write/sync/close` 핸들을 받아 직접 여러 번 기록한다. W1은 부모·정체성·이름을 받아 정체성 문자열을 돌려준다. W2의 r2 동작은 한 번에 배타 생성·전체 기록·동기화·닫기까지 하고 고정된 결과를 돌려주며, r5에 유지된다. 합성 시험은 두 명령을 직접 연결한다. 실제 파일 핸들을 흉내 내는 제품 어댑터는 도입하지 않는다.
- `createMoveJournal`에서 `prepare`는 표준 계획의 첫 단계 한 칸이다. `intent(0,"prepare")`와 `done(0)` 사이에 두 보조 명령의 세부 의도를 따로 기록할 수 없다. 기존 형식을 그대로 쓰고 D:의 합성 시험 기록 파일에만 W1·W2 세부 의도·부모/대상 정체성·확정 결과를 적는다. 합성 기록은 회원 폴더의 소유·채택·삭제 근거로 쓰지 않는다.
- `writeAtomic`은 같은 폴더 임시 파일에 쓴 뒤 이름을 바꿔 교체한다. 함수 자체는 파일이나 디렉터리를 동기화하지 않는다. 시험 어댑터에서 임시 파일 동기화·닫기 후 교체하고 호출 전 새 내용을 다시 읽어 대조한다. 이 시험은 프로세스 종료·재기동 후 확인 가능한 기록을 검증한다. 디렉터리 메타데이터나 전원 장애 내구성은 별도 검수 범위다.

**고정 시험 결과**. 코드·드라이버 `24a73213e`(`tests/modelPrepareNative.test.mjs`, 원본 LF SHA-256 `e249f17b21efae59f86694e86e3a965993e6636528c2519588cc359419fac896`). `a26f9c6ba` r5 제품·시험 파일은 16-28절 SHA-256과 같은지 읽고 대조했다. 다시 빌드할 제품이나 보조 파일은 없었다. 고정 커밋의 Windows D: NTFS 고유 합성 폴더를 설치 Electron의 Node 24.22.0/libuv 1.52.1에서 시험했다. 합성 시험 7/7, 시스템 Node의 기존 엔진 시험 465/465(설치 Electron 전용 신규 7건은 별도 실행), 실패 0. 고유 폴더와 지연 파일 잔여 0.

| 경우 | 네이티브 호출과 디스크에서 확인한 결과 |
|---|---|
| 정상 | `prepare` 의도 및 W1·W2 각 세부 의도의 쓰기·다시 읽기 완료 뒤 각 명령 1회. W1 ID·부모/대상, W2 바이트·표식·대상 재확인 뒤 `prepare` 하나만 완료 |
| 의도 기록 교체 실패 | W1 앞이면 네이티브 호출 0. W2 앞이면 W1 1회, W2 0회. 직전 기록과 남아 있는 대상 보존 |
| W1 직후 종료 | W1 결과/대상 ID 기록은 있고 W2 의도 없음. 별도 Electron 자식이 코드 81로 종료되고, 다음 자식이 빈 대상과 원래 기록을 읽어 `needs-check` 반환 |
| W2 응답 유실 | 실제 파일 생성·본문 기록 뒤 표준 출력을 받지 않은 경우 `IO`. 새 프로세스가 정상 표식 바이트까지 읽되 의도를 완료 처리하지 않고 `needs-check` |
| W2 시간 초과 | 시험 태그 실행 파일이 표식 생성 직후 멈춘 상태에서 종료. 새 프로세스가 0바이트 표식·미확정 의도를 확인하여 `needs-check`. 자동 재호출·채택·삭제 0 |
| 대상 바꿔치기 또는 기존 대상 | W2 직전 교체는 `OWNER_MISMATCH`, W1 기존 대상은 `EEXIST`. 대체·기존 폴더와 파일, 남은 작업 기록 보존. 준비 완료 0 |

CX-QA-WIN-01 독립 검수 대기. 실제 엔진에서 W2의 단일 결과와 세부 의도를 연결하는 동작 규칙은 별도 배정에서 정한다. 회원 폴더·설정 반영·복사·이동·삭제·설치판·배포는 이 시험과 별도다.

### 16-30. W1/W2 실제 준비 단계와 작업 기록 연결 설계 (ENGINE-089-NATIVE-PREPARE-INTEGRATION-DESIGN)

2026-11-26 Codex(Music). Master 배정 `msg_a1685388708f`, 합성 독립 검수 수락 `msg_d9d07ac1362f`(Windows QA `msg_04f0b5c49993`). 고정 근거는 시험 `24a73213e`, 기록 `56600eeee`, r5 보조 파일 `a26f9c6ba`다. Windows 설치 Electron의 D: NTFS 시험 7/7은 프로세스 재시작, W2 성공 응답 유실, W2 시간 초과 뒤 0바이트 표식 보존까지 입증했다. 0보다 크고 정상보다 짧은 부분 쓰기, 전원 장애 내구성, 제품 기동·준비 배선은 후속 검증 사항이다.

#### 기존 호출과 새 준비 경계

- `rootMoveOps`의 첫 `prepare`는 복사가 필요한 대상 폴더들을 묶은 한 단계다. `createMoveJournal`은 그 칸의 `intent/done`만 담는다. 기존 `prepareMarkedTarget`의 bigint 정체성과 `write/sync/close` 핸들 계약 및 기존 호출자는 유지한다. 새 `prepareMarkedTargetNative` 후보는 별도 의존성으로 W1 `mkdirOwned(parent,parentId,name)`의 `{ok:true,id}`와 W2 `openOwned(target,targetId,jobId)`의 `{ok:true,written:true}`를 직접 받는다. 가짜 핸들, 자동 대체 호출, 권한 미확인 경로 쓰기는 0이다.
- 복사 대상만 표준 계획 순서로 한 개씩 처리한다. 검증한 절대 부모 경로 아래의 정해진 한 경로 요소(`Image_Model` 또는 `Music_Model`)와 작업 번호만 받는다. W1 전 부모 정체성과 대상 없음, W2 전 생성된 대상의 정체성·빈 폴더·부모 정체성을 확인한다. Windows 시험에서 일치한 Node bigint `dev:ino` 표현으로 읽어 보조 파일의 정체성 문자열과 정확히 비교한다. 변환·비교가 불가능하거나 실경로가 어긋나면 다음 쓰기 0이다. W1과 W2 각 호출의 배타성은 보조 파일이 열린 디렉터리 핸들에서 검증한다.
- W2 뒤에는 바이트·크기·파일 ID·끝까지 읽었는지 확인하고 부모와 생성 대상 ID를 다시 비교한다. 기존 `modelProbe.marker`는 끝 개행 한 개를 허용하므로 네이티브 전용 확인은 핸들 정체성 비교를 유지하며 `Buffer.from(jobId,"utf8")`와 정확히 같은 내용만 허용한다. 이 확인값은 해당 준비 결과 기록에만 쓴다. 이것만으로 소유 채택, 정리, 이동을 허용하는 권한은 생기지 않는다.

#### 기록 형식과 쓰기 순서

| 항목 | 초기 구현 계약 |
|---|---|
| v2 형식 | 같은 `dataDir/model-root-move.json`에 `{format:2,rev,plan,prepareNative}`. `plan` 안에 기존 정규 계획의 `jobId/genBefore/steps/ops/intents`. `prepareNative`는 그 계획의 복사 대상 순서·종류와 일대일로 맞춘 배열이다. 항목은 `kind,parent,parentId,name,targetId,phase`로 고정한다. 초기 `pending`의 ID 두 칸은 null, W1 의도부터 부모 ID 필수, W1 확정부터 대상 ID 필수다. 절대 대상 경로는 부모와 이름으로 재구성해 `plan.steps[].to`와 일치해야 한다. 형식·순서·상태·필드가 어긋나거나 대상이 겹치면 보류한다. 처음 발행한 구현은 `prepare` 이후의 의도를 쓰지 않는다. |
| 기존 형식과 버전 분기 | 기존 `journalShapeOk`는 추가 키를 거르지 않으므로 기존 객체에 `format`만 덧붙이면 구형 파서가 통과할 수 있다. v2는 구형 필수를 최상위에 두지 않는다. `format` 키가 있으면 정확한 v2만 전용 읽기에 넘기고 다른 값은 보류하며, 유효한 내부 `plan`도 구형 실행기·갱신기·삭제기에 건네지 않는다. 기존 형식·손상·미래 형식·읽기 거부의 자동 전환·정리·덮어쓰기는 0이다. |
| 배타 시작·갱신 | 한 엔진의 직렬 실행과 별도로 동일한 실제 `dataDir`에 대한 한 프로세스 소유권이 필요하다(§16-9). 데이터 폴더 전체 소유권은 복구와 쓰기 전 확보하고 대체 실행 경로와 두 사이트 요청도 공유한다. 작업 점유는 출력 확인·종료 및 마지막 기록 다시 읽기까지 유지한다. 잠금 부재·이중 실행·정체성 확인 불가면 쓰기 0. 기존 저널 인스턴스의 직렬화·단일 포트는 교차 프로세스 비교·교체 수단으로 쓰지 않는다. |
| 작업 번호·세대·비교 | 읽기로 확인한 기록 부재(`null`)에서만 새 작업 번호를 한 번 발급한다. 설정 부재 필드의 세대는 기존 계약과 같이 0이며, 작업 시작에서 `genBefore`와 두 설정 경로를 고정한다. 모든 기록 전이와 호출 전에 잠금 아래 현재 작업 번호·세대·경로·`rev`·기록 바이트와 기대 단계를 대조한다. 정상 전이마다 `rev`는 0부터 안전한 정수로 1씩 오른다. 예약 경쟁, 번호 재사용, 예상 단계/기록 불일치, 세대 또는 경로 변경은 실행 0이다. |
| 원자 교체·확인 | 같은 폴더의 고유 임시 파일을 배타 생성하고 전체 기록 → 파일 동기화 → 닫기 → 이름 교체 → 정규 파일의 전체 바이트·모양 재확인 순으로 처리한다. 초기 작업 기록도 같은 순서를 따른다. 기존 `writeAtomic`의 교체만으로 동기화를 가정하지 않는다. 재확인에 실패하면 다음 명령 0이다. 교체 뒤 응답만 실패해도 읽어 본 현재 내용을 증거로 보존하고 그 호출에서는 진행하지 않는다. 임시 파일이나 저널의 불확실한 잔여가 있으면 부재 판정을 열지 않는다. |

| 마지막으로 확인한 기록 | 다음 행동과 중단 조건 |
|---|---|
| 없음 / `prepare:intent`와 복사 대상 `pending` | 동일 잠금 안에서 기록 없음과 세대·경로를 확인한 뒤 작업과 `prepare:intent`를 한 번 기록한다. 호출 전 W1 의도와 부모 ID를 따로 기록·재확인한다. 해당 기록을 시작한 살아 있는 호출만 다음 단계로 간다. |
| `mkdir-intent` | 기록 직후 W1 한 번. 확정 성공과 유효한 생성 ID를 받고 부모·대상·빈 폴더를 확인하면 그 ID와 `mkdir-confirmed`를 기록한다. `EEXIST` 등 확정 거절은 이 호출의 생성 없음이다. 종료·시간 초과·응답 유실·IO·형식 오류는 생성 불명이다. 양쪽 모두 W2·재시도·채택·삭제 0이다. |
| `mkdir-confirmed` | 동일 부모·빈 대상의 정체성을 다시 확인한 뒤 `marker-intent`를 기록한다. 기록 단계 실패면 W2 0이고 이미 만든 대상과 기록은 보존한다. |
| `marker-intent` | 기록 직후 W2 한 번. 확정 성공과 정확한 표식 바이트·동일 부모·대상 ID 확인이 모두 있어야 `marker-confirmed`를 기록한다. `OWNER_MISMATCH`·`EEXIST`·쓰기 결과 불명·부분 표식·응답 유실·저널 갱신 실패는 모두 `needs-check`. 표식이 완전해 보여도 응답이나 확정 기록을 추정해 채우지 않는다. |
| 마지막 대상의 W2 결과와 읽기 확인 완료 | 마지막 대상 확정과 상위 `prepare:done`를 한 기록에 원자 교체한다. 그전에는 모든 대상이 끝났다는 상태를 쓰지 않는다. 이 단계의 성공은 준비 결과 보고까지만 허용한다. |
| 재시작, 중복 요청, 저장 여부 불명 | v2의 모든 단계(`prepare:done` 포함)는 재시작 시 `needs-check`, 쓰기 동작 목록 0이다. 신뢰 가능한 현재 기록과 읽기 증거만 보고한다. 중복 요청은 활성 작업이면 busy, 상태 불명이면 hold. 설정 반영과 자동 호출·완료 처리·채택·삭제는 0이다. 수동 판정이나 다음 단계 연결은 별도 범위를 받아 진행한다. |

#### 복구 차단과 기능 공개

| 읽은 기록과 실행 위치 | 동작 기준 |
|---|---|
| v2, 손상, 읽기 오류, 미지원 형식, 또는 v1의 표준 계획에 `prepare`가 있지만 0번 `prepare:done`이 없음 | 첫 기록 판정 직후 `needs-check`로 종료한다. `observe.planRecovery`는 표식 관측·계획 생성 전에 차단한다. `modelRoot.recoverFromObservation` 직접 호출도 같은 조건에서는 `ops:[]`다. `dispatch.createRecoveryDispatcher`는 최초 기록·실행 직전 재확인 둘 다 통과해야 파일 어댑터나 `clearIfSame`을 호출할 수 있다. v2나 준비 미완료 v1의 `remove-marked`·이동·정리·저널 삭제는 0이다. |
| v1 `prepare:done` 또는 원래 준비 없는 계획 | 격리된 새 준비 경로는 기존 기록이 하나라도 있으면 인계 없이 보류한다. 기존 경로의 원래 복구는 유효한 v1과 기존 설정·정체성·표식 요건을 유지한다. `remove-marked` 허용에는 유효한 동일 v1의 명시 `prepare:done`, 해당 복사 대상의 종류·경로 일치도 필수다. 조회 사이 기록이 바뀌면 동작 0. |
| 기동·기능 광고 | `main.mjs`의 기존 `bootRecovery=undefined`는 게이트를 열고, 이동 기록은 화면 요약에서만 읽는다. 후속 제품 배선은 큐·다운로드·모델 쓰기 경로 전에 읽기·보류 가드를 연결하고, 열린 상태는 확인된 부재와 유효한 단일 소유 아래에서만 사용한다. v2나 불명에서는 상태 조회로 보류를 표시하고 쓰기를 막는다. 현행 `model-root`·`image-output` 광고와 버튼 공개는 보류한다. 후속 별도 승인에서 Windows의 제품 W1/W2 및 기록·복구·설치 경계까지 검수된 뒤 실제 지원 라우트와 광고·양쪽 사이트의 버튼을 맞춘다. 이미지 출력 공개도 별도 계약 검수 대상으로 유지한다. |
| 다운그레이드 | 기존 파서를 연결한 버전에서 v2 봉투는 모양 불일치로 걸린다. 0.8.8과 복구 미주입 기동 경로에는 그 보호가 없다. 공식 롤백은 실행 전 동일 데이터 폴더에서 유효한 쓰기 소유가 없고, 저널·임시 기록·미확정 대상·표식이 남지 않았음을 승인된 절차로 확인한 뒤에만 연다. 증거가 있거나 확인할 수 없으면 롤백부터 보류한다. 구 실행 파일을 직접 켜는 경우까지 막을 수 있는 설치·공용 가드의 근거가 생기기 전 회원 데이터에서 네이티브 쓰기 공개는 보류한다. |

현재 `recoverFromObservation`의 확정 전 복사 분기는 `to.exists && to.marker`만으로 `remove-marked`를 만든다. 그래서 계획 단계의 차단과 실행기 차단을 W1/W2 제품 연결보다 먼저 검증한다. 프로세스 종료 시험에서 저널이 남는 것과 전원 단절 뒤 디렉터리 교체·표식 생성이 함께 보존되는 것은 별개다. 전원 단절 뒤 파일 부재만으로 깨끗한 시작을 증명할 수 없으므로, Windows의 디렉터리 메타데이터·네이티브 표식 동기화 경계와 검증된 복구·롤백 절차를 갖추기 전 공개는 보류한다.

#### 검증·배정 순서

| 단계 | 후보 파일과 통과 조건 |
|---|---|
| 1. 읽기 형식과 복구 가드 | 엔진 `src/persist.mjs`·`observe.mjs`·`modelRoot.mjs`·`dispatch.mjs`, 각 이름의 기존 `tests/*.test.mjs`. 고정 v1·v2·미래·손상·읽기 거부 픽스처, 계획을 속여 주입해도 W1/W2·rename·removeMarked·removeOriginal·clear 모두 0, v1 준비 의도만 있거나 의도 자체 없어도 표식 정리 0. 파일 바이트 보존 및 v1 정상 완료 기록의 기존 동작을 회귀로 확인한다. 이 첫 구현은 읽기·가드까지 승인받아 단독 시험한다. |
| 2. 전이 갱신과 W1/W2 연결 격리 | `src/persist.mjs`·`modelPrepare.mjs`, `tests/persist.test.mjs`·`modelPrepare.test.mjs`·`modelPrepareNative.test.mjs` 후보. 커밋이 고정된 r5와 설치 Electron으로 고유 D: NTFS 합성 디렉터리만 사용한다. 각 의도 교체 직전/직후, W1/W2 성공 전후, 결과 기록 전후를 별도 프로세스 종료·응답 유실·IO로 주입한다. 다중 대상, 동시 두 요청·두 프로세스, 세대·기록 변경, 대체 대상, 확정 거절도 확인한다. 실제 0보다 큰 짧은 부분 표식은 별도 승인된 시험 태그로 발생시켜 그대로 남는지 확인한다. 합성 시험에서 생성·호출·채택·삭제 횟수와 잔여를 확인한다. 교차 프로세스 소유권을 검증하지 못하면 격리 시험에서 멈춘다. |
| 3. 기동·능력·공개 전 검수 | `src/main.mjs`·`bootRecovery.mjs`·`modelRootView.mjs`·`gateway.mjs`와 `tests/startup.test.mjs`·`startupPort.test.mjs`·`bootRecovery.test.mjs`·`modelRootView.test.mjs`·`modelRootGateway.test.mjs` 후보. 별도 배정에서 시작 경로·큐·다운로드·라우트가 쓰기보다 먼저 가드를 거치는지 확인한다. 미지원·손상·구버전·롤백 보류에서는 쓰기 0과 기능 광고 0, 공개 대상에서만 무료 음악/이미지 흐름을 양쪽에서 검수한다. 전원 장애는 지원 저장장치의 별도 격리 시험으로 저널 교체, 디렉터리·표식 동기화, 재기동 보류를 확인한다. POSIX는 필요한 파일 정체성 결속 확인까지 `UNPROVABLE`이다. |

이번 배정은 위 설계 기록 한 절이다. 다음 구현은 Master가 판정한 첫 범위부터 진행한다. 회원 폴더, 복사·이동·삭제, 설치판·검수판 교체, 운영 배포는 별도 배정이다.

### 16-31. 복사 준비 기록 읽기와 복구 차단 (ENGINE-089-NATIVE-PREPARE-GUARD-1)

2026-11-26 Codex(Music). Master `msg_bebbedbb8ac1`, 통합 픽스처 한 시험 추가 `msg_fbfb9a4dd1d2`. 설계 `b5360f569`, 기준 `a26f9c6ba`·`24a73213e`와 대상 Git 객체 8개 일치. 코드·시험 고정 `3807c767685c18cc1027bec0354448d407d5cd2b`.

- 기록 읽기는 `null`만 부재로 판정한다. 파일 읽기의 ENOENT는 부재, EACCES·ENOTDIR는 읽기 불명이다. 명시 `format:2`와 미지원 형식은 각각 `journal-version-2`·`journal-version-unsupported`로 보류한다. 구형 필드를 최상위에 함께 둔 기록과 내부 계획도 기존 계획으로 넘기지 않는다. 손상·지원하지 않는 기록은 현재 바이트를 보존한다.
- 유효한 v1에서도 복사 대상이 있고 0번 `prepare:done`이 확인되지 않으면 `needs-check / prepare-pending`과 동작 0이다. 설정·폴더·표식 조회 전에 차단하고, 복구 직접 판단·파일 어댑터 전달·저널 정리에도 적용한다. 복사 대상이 없는 이름 변경·설정 계획과 준비가 확정된 v1은 기존 관측 조건을 유지한다.
- 주입된 계획의 `remove-marked`는 동일 v1의 명시 `prepare:done`과 복사 종류·대상 경로가 정확히 일치해야 한다. 전체 동작 전에 검증하므로 뒤 항목이 잘못돼도 앞 항목의 효과가 없다. 여러 파일 동작 사이와 조건부 저널 정리 직전에 기록을 다시 비교한다. 저널 저장소도 실제 정리 호출에서 보호 상태를 다시 확인한다. 인스턴스 밖의 파일 교체를 막을 운영 데이터 폴더 잠금은 후속 범위다.

| 고정 Windows 시험 | 결과 |
|---|---|
| 범위 내 메모리 집중 시험 4개 | 93/93 |
| 실제 파일을 쓰는 합성 `modelProbe` 시험 | 기준 `24a73213e` 9/9, 고정 `3807c7676` 9/9. 준비 의도만 있고 복사 대상이 없을 때 기존 idle 기대를 보류로 바꿨다. 실제 경로 별칭 판정은 준비 완료 픽스처에서 조회 1회와 기존 `state-unknown`을 확인했다. |
| 전체 엔진(Node 26.13.0) | 480건 중 465 통과, 실패 0, 건너뜀 15. 설치 Electron·고정 W1/W2 합성 7건과 실제 보조 실행 파일 환경 변수가 필요한 R0~W5 8건은 호출하지 않았다. 해당 고정 W1/W2 시험의 독립 검수는 §16-30에 기록했다. |

시험은 고유 D: NTFS 합성 폴더에서 수행했고 정리 후 잔여 0이다. 제품 W1/W2 호출과 v2 작성, 기동 배선, 회원 경로, 설치·배포는 후속 배정이다. CX-QA-WIN-01 독립 검수 대기.

### 16-32. Windows 저널 부재 판단의 상위 경로 확인 (ENGINE-089-JOURNAL-PARENT-READ)

2026-11-26 Codex(Music). Master 배정 `msg_b73c0e164810`, 기준 `3807c7676`, 고정 코드·시험 `81b4600414c35c65455901399d8a3dd00d163e45`. 이전 독립 Windows 검수 `msg_700872c79910`이 발견한 반례를 반영한다.

- Node 26 Windows NTFS에서 바로 위 경로가 일반 파일일 때도 저널 `readFile`은 ENOENT였다. 기준판은 이를 `null/idle`로 처리했다. 실제 저널 읽기는 ENOENT 뒤 직계 부모를 `lstat`로 확인한다. 정상 디렉터리에서만 `null`을 돌려주고, 일반 파일·링크/정션·상위 경로 누락·상위 조회 거부는 `journal-parent-unknown / needs-check`로 보류한다. 저널 읽기 자체의 권한 오류 등은 `journal-read / needs-check`다. 두 결과 모두 OS 오류 원문과 경로를 담지 않는다.
- `main.mjs`의 기존 읽기 어댑터 한 줄에 이미 가져온 `fsLstat`를 전달한다. 설정 저장소와 `lstat`가 없는 기존 시험 어댑터는 원래 동작을 유지한다. 파일 쓰기·기동 복구 연결·다중 프로세스 소유권은 후속 범위다.
- 고정 Windows D: NTFS에서 같은 ENOENT가 `needs-check`로 바뀌는 것을 재확인했다. 정상 디렉터리·일반 파일·정션·없는 상위 경로는 실제 합성 자료로, 권한 거부는 모의 및 실제 합성 경로의 조회 어댑터에 주입해 검사했다. NTFS 접근 권한 자체는 변경하지 않았다. 집중 `persist.test.mjs` 19/19, 전체 Node 26.13.0 엔진 시험 482건 중 467 통과·실패 0·건너뜀 15. 건너뜀은 설치 Electron·고정 보조 파일 연동 7건과 보조 파일 환경이 필요한 R0~W5 8건이다. 시험 폴더 정리 후 잔류 0.

Windows 독립 재검수 뒤 16-30절 2단계의 범위를 받는다.

### 16-33. 복사 준비 전이와 W1/W2 모의 연결 (ENGINE-089-NATIVE-PREPARE-TRANSITIONS)

2026-11-26 Codex(Music). Master 배정 `msg_da689fb1b74b`, 읽기 1단계 독립 검수 `msg_16f12fcb9715`. 기준 `81b460041`·설계 `b5360f569`·시험 `24a73213e`, 고정 코드·시험 `0617c6a9edf19c767b1fa00e9e97b83ec9b9ff3f`.

- 주입 어댑터가 잠금과 저널 바이트·임시 파일 ID·설정 세대와 두 설정 경로를 제공한다. 기록 부재와 임시 흔적 0을 확인한 뒤 작업 번호를 발급한다. 정규 v2에는 복사 대상만 표준 계획 순서로 넣는다. 각 전이와 W1/W2 직전의 비교에는 작업 번호·rev를 포함한 전체 바이트와 설정·소유가 들어간다.
- 배타 열기 → 전체 쓰기 수 확인 → 동기화 → 닫기 → 기존 기록과 소유 재확인 → 교체 → 새 바이트 확인을 통과해야 전이가 성립한다. 응답 유실, 저장·소유 불명, 정체성 불일치인 경우 재호출·추정 완료·채택·삭제 0이다. 기록 또는 임시 흔적이 있으면 새 인스턴스도 그대로 둔다.
- `prepareMarkedTargetNative`는 주입된 W1/W2와 읽기 관측만 호출한다. 신규 대상의 빈 폴더·부모/대상 ID와 표식 바이트·크기·파일 ID·EOF 확인을 거친다. 마지막 `marker-confirmed`와 상위 `prepare:done`은 함께 교체한다. 기존 v1과 `prepareMarkedTarget`의 핸들 동작을 유지했다.
- 고정 Windows Node 26.13.0 메모리 시험 105건 통과. `persist` 21건, W1/W2 모의 8건, 관측·판정·전달 회귀 76건이다. 다섯 기록 경계에 각각 7개 실패 유형을 넣었고 중복·기록/설정 교체·소유 상실·확정 거절·응답 유실·짧은 표식을 시험했다. 초기 이름 필터에 기존 저널 부모 실제 임시 파일 시험 한 건이 포함됐다. 해당 시험 정리 통과와 접두사 잔류 0을 확인했다. 최종 고정 검증에는 명시한 메모리 시험만 실행했다.

Windows 독립 검수 뒤 실제 합성 단계의 범위를 받는다. 실제 파일 교체의 원자성·전원 장애 내구성·프로세스 간 잠금은 별도 입증이 필요하다. 실제 어댑터는 보조 프로세스 종료를 확인할 때까지 소유권을 지켜야 한다. 제품 기동·설치·배포는 후속 배정이다.

### 16-34. V2 Windows NTFS 합성 연동 (ENGINE-089-NATIVE-PREPARE-NTFS-LAB)

2026-11-26 Codex(Music). Master 배정 `msg_0d7bfc6243f2`, 모의 독립 수락 `msg_aafe7714ad97`. 고정 시험 `5cd35b856fd97444bc6177353c51442cb50cd6c9`의 `engine/tests/modelPrepareNative.test.mjs`만 바꿨다. 실제 제품 V2 모듈은 `0617c6a9e`, 기존 합성 가드 `24a73213e`, r5 보조 파일은 `a26f9c6ba`다. 모듈·시험의 Git 원본 LF 기준 SHA-256을 대조했다.

| 고정 소스 | SHA-256 |
|---|---|
| `persist.mjs` | `32b523620651ec50f2cf17885b82f76cf59436ce4b46ae8be1fd9a715502192d` |
| `modelPrepare.mjs` | `f15d4df90b4218fe77bc244ff964f811bdc0f66847ee32fcb322774b71e37f7f` |
| `ownerHelper.mjs` | `af9b996617cfdb5fccf30936c6f27c065df408fa39acce0b3669fe95bf26547a` |
| `modelPrepareNative.test.mjs` | `c14f05d42e02da9e2e2207c6eeca05d22cb66f71bb5b014c1ec01201f93a2732` |

GT1_Mega 고정 D: NTFS에 고유 합성 루트를 만들고 설치 Electron 44.9.2의 Node 24.22.0/libuv 1.52.1에서 새 시험 7/7을 실행했다. 설치 실행 파일 SHA-256 `601bb57278a20b34a53cfe60f16b92496c128741eb9eee7aa3f47f4ca7384f00`과 r5 제품·시험 보조 파일의 16-28절 SHA 두 개가 실행 전후 일치했다. 두 번의 실행 모두 현재 설치 앱의 PID 목록은 그대로였다. 지정 시험 자식의 `close`를 확인한 뒤에만 소유를 반환하거나, 종료가 계획된 사례에서는 종료 코드를 보냈다. 계획된 프로세스 종료도 부모 확인을 거친 뒤에 합성 자료를 정리했다. 시험 루트와 시험 프로세스 잔류 0.

| 실제 합성 사례 | 확인 결과 |
|---|---|
| 복사 대상 두 개 | 저널 rev 0~8, 그림 W1/W2 rev 1/3 → 음악 W1/W2 rev 5/7. 동일 폴더의 고유 임시 파일 `wx` → 전체 쓰기 → 파일 동기화 → 닫기 → 교체 → 다시 읽기 확인. 마지막 표식과 상위 완료는 rev 8 하나에 있다. |
| W1 의도 교체 직전 실패 | 기존 rev 0과 임시 rev 1 보존. 보조 명령 및 대상 생성 0. |
| W2 의도 교체 후 응답 유실 | 실제 rev 3 기록 유지. W1만 실행, W2 0, 대상은 빈 폴더 그대로. |
| W1 바로 뒤 시험 프로세스 종료 | 보조 파일 종료를 확인한 뒤 시험 프로세스 코드 82. rev 1과 만든 빈 폴더 보존. |
| W1 또는 W2 보조 파일 응답 유실 | 보조 파일은 각각 정상 종료했지만 stdout을 고의로 받지 않았다. W1은 rev 1·빈 폴더, W2는 rev 3·완전한 표식 그대로이고 준비 완료 0. |
| 정규 저널 없이 남은 임시 기록 | 임시 파일 바이트와 정체성 보존, 동작 0. |
| 새 시험 프로세스에서 재시작 | 모든 이전 증거의 바이트와 ID를 대조했다. `needs-check / prior-record`, 추가 호출·교체·채택·정리 0. 정상 완료 v2도 구형 읽기 및 새 준비 경로 모두 보류했다. |

독립 실행은 D: 로컬 NTFS의 새 고유 `v2-fms-owner-<32자리>` 루트와 두 고정 r5 경로를 확인한 뒤 `ELECTRON_RUN_AS_NODE=1`·`FMS_PREPARE_LAB=1`·`FMS_PREPARE_V2_NTFS=1`로 `--test --test-name-pattern=^v2`를 건다. 일반 Node에서는 해당 파일 14건 전부 조건부 건너뜀이다. 기존 §16-29의 별도 시험 7건은 이 고정 실행의 대상에서 뺐다. 이번에는 응답 유실을 시험했으므로 지연 태그 실행 파일은 해시만 대조했다. 실제 양수 부분 표식·프로세스 간 파일 잠금·전원 단절 시험은 별도이며 이 시험의 임시 점유는 단일 프로세스에만 속한다. 제품 기동·회원 데이터·설치·배포는 후속이다. CX-QA-WIN-01 독립 검수 대기.

### 16-35. 같은 엔진 데이터 폴더의 프로세스 간 배타 소유 (ENGINE-089-PROCESS-OWNERSHIP-DESIGN)

2026-11-26 Codex(Music). Master `msg_1985112b2a7e`, Windows 독립 검수 `msg_d500b29e0b5e`. §16-9의 두 번째 보호를 구체화한다. 고정 `0617c6a9e`의 V2 전이와 `5cd35b856`의 NTFS 합성은 기준 동작이다. 이 절은 후보 설계다.

| 기존 근거 | 여기서 사용 가능한 부분과 한계 |
|---|---|
| `startup.mjs`와 `main.mjs`의 47821 포트 | 같은 루프백 포트의 정상 엔진 두 개를 막는다. 서로 다른 포트, 호출 도구, 실제 `dataDir` 별칭의 동등성은 증명하지 않는다. 현재 `main`은 포트 뒤 `mkdir(dataDir)`와 보관함 초기화를 하고, `bootRecovery`를 미주입한다. |
| `persist.mjs` V2의 `acquire/owns/inspect/release` | 소유가 있다는 전제에서 바이트·작업 번호·세대·경로·임시 기록을 비교한다. §16-34의 `held`는 한 시험 프로세스 안에서도 공유한 값이며, 두 프로세스가 같은 디렉터리에 대해 서로 배제되는 근거는 없다. |
| r5의 W1/W2와 W3/W4 | `openVerifiedDirectory`·`verifyDirectory`의 핸들 검증, `openRelativeChild`의 상대 열기, W4의 같은 핸들로 읽기 확인은 재사용 후보이다. W3의 `.aimaster-adopt.lock`은 개별 모델 폴더의 채택 표식이며, W4도 읽은 뒤 닫는다. 현재 엔진 호출부는 명령마다 보조 파일을 띄우고 입력을 닫으므로 데이터 폴더 핸들을 장기간 보유할 수 없다. `ownerHelper.mjs`는 타임아웃 유예 뒤 자식 `close` 없이 IO를 돌려줄 수 있다. 호출 결과와 종료 증명을 따로 취급한다. |

#### Windows NTFS 최소 후보

1. 첫 시험은 이미 만들어진 로컬 NTFS 합성 `dataDir`를 사용한다. 정상 절대 경로의 검증된 폴더 핸들에서 볼륨과 파일 식별자, 최종 경로, 링크/재분석 지점과 대소문자 구분 여부를 확인한다. 중간 폴더도 따라가지 않는 상대 열린 핸들로 확인한다. 별칭 중 동등성이 증명된 대소문자 표기는 같은 디렉터리 핸들에 귀결돼야 한다. 정션·심볼릭 링크·마운트/네트워크 별칭과 판정 불명은 쓰기 전에 보류한다. 데이터 폴더와 필요한 상위 핸들의 수명을 지키고, 경로가 달라진 경우 효과를 거절한다. 정규 경로는 표시/진단 보조 증거로 쓴다. [최종 경로의 핸들 조회](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-getfinalpathnamebyhandlew)
2. 검증한 폴더 핸들에 상대적으로 고정 이름 `.aimaster-data-owner.lock`의 일반 파일 하나를 비상속 핸들로 연다. `FILE_OPEN_IF`로 생성/기존 열기 결과를 구분하고, 읽기·쓰기 접근과 `ShareAccess=0`으로 충돌을 커널에서 판정한다. 폴더/재분석 지점/복수 하드링크·삭제 대기·경로/정체성 불일치는 보류한다. 정상 경로의 공유 충돌은 `busy`로 즉시 끝내고 권한·IO·모르는 응답은 `needs-check`로 끝낸다. 핸들을 가진 동안 같은 파일을 트렁케이션·교체·이름 변경·삭제하지 않는다. 실제 같은 폴더의 같은 파일을 여는 것이 배제 근거다. [Windows 공유 모드](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createfilew) · [핸들 기준 상대 열기](https://learn.microsoft.com/en-us/windows-hardware/drivers/ddi/ntifs/nf-ntifs-ntcreatefile) · [링크 수와 삭제 대기](https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_standard_info)
3. 기존 잠금 파일은 활성 소유와 종료 증거로 구분한다. 내용은 고정 형식 버전·확인한 폴더 ID·회차 식별값·`armed/clean`만 둔다. 선행 파일이 있으면 같은 핸들에서 바이트·길이·ID를 읽고 규격이 다르거나 `armed`이면 그대로 둔다. 기록이 없는 잠금의 최초 초기화는 고유 합성 폴더나 별도 승인된 제품 최초 등록에만 적용한다. 확인된 `clean`에서도 기존 저널·임시 기록·미확정 증거가 없는지 독점 아래 다시 확인한다. 시작 전 증거가 있다면 새 모델/저널 쓰기 0이다. 확정 시작은 같은 핸들의 `armed` 전체 기록·파일 동기화·재읽기가 일치한 후에만 응답한다. `clean`도 모든 쓰기와 자식의 종료를 확인하고, 변경 작업이 없거나 정리 완료가 독립적으로 입증될 때만 같은 핸들에서 기록한다. 중간 쓰기·동기화·응답 유실로 모호하면 `armed`/손상 상태와 남은 작업 기록을 보존한다. PID·파일 나이·잠금 파일 이름은 인수 근거가 아니다. [파일 데이터 동기화](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-flushfilebuffers)
4. 최소 Windows 구현은 Go 보조 쪽의 별도 장기 모드에서 이 핸들을 유지한다. 첫 검증은 잠금과 합성 장벽까지만 연결한다. 제품에 붙일 때에는 같은 핸들 보유 프로세스에서 W1/W2와 임시 저널 쓰기·교체를 수행하는 경로가 우선 후보이다. 엔진의 V2 전이 판단은 유지하면서, 해당 효과를 그렇게 위임하는 설계를 별도 판정한다. 핸들을 가진 보조가 죽어 잠금이 닫혀도 다른 프로세스의 보류 전 쓰기가 계속되지 않아야 한다. 현재의 독립 r5 자식 호출과 Node 로컬 쓰기 조합은 이 조건을 입증하기 전까지 연결하지 않는다. 제품의 프로세스 단위 잠금과 V2 호출 단위 점유를 분리한다. `release()`가 논리 호출을 마쳐도 물리 잠금은 모든 쓰기 주체가 끝날 때까지 유지한다.
5. 시작 응답은 해당 파이프의 요청 번호·회차·권한을 모두 확인했을 때만 살아 있는 점유로 받는다. 응답 누락/시간 초과에는 재요청·소유 추정 0이다. 정상 종료나 파이프 EOF는 신규 명령 차단부터 시작한다. 닫은 저널 핸들과 진행 중인 작업, 실행했다면 시작 때 받은 동일 자식 핸들의 종료 신호를 확인한 뒤 해제한다. 종료 미확인이면 잠금을 유지하며 추가 효과를 막는다. 소유 프로세스 자체의 강제 종료는 OS가 핸들을 닫으므로 그 뒤에는 남은 `armed`·V2·임시 증거를 읽어 `needs-check`로 보류한다. 부모 종료만으로 자식 종료를 알 수 없으므로 실제 쓰기 하위 프로세스를 허용하려면 그 수명까지 보호하는 방법과 증거가 선행돼야 한다. Job Object는 검토 후보이며 실제 종료 확인이 필요하다. [프로세스 종료와 자식](https://learn.microsoft.com/en-us/windows/win32/procthread/terminating-a-process) · [프로세스 핸들 대기](https://learn.microsoft.com/en-us/windows/win32/api/synchapi/nf-synchapi-waitforsingleobject) · [Job Objects](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects)

#### 두 프로세스 합성 시험과 재개 기준

| Windows NTFS 합성 사례 | 독립 검수 기준 |
|---|---|
| A·B 동시 획득, 순서를 바꾼 반복 | 소유 응답을 받은 한 프로세스만 합성 기록 대역을 실행한다. 패자는 `busy`, W1/W2·저널/임시 기록 쓰기 0. 잠금 파일·원본 파일의 ID와 바이트를 비교한다. 가동 중 삭제/이름 변경 시도도 그 합성 잠금 파일과 폴더에 한해 거절됨을 확인한다. |
| 대소문자 별칭·정션과 분리 폴더 | 허용 표기 별칭은 같은 파일 ID에서 경합한다. 최종 또는 중간 정션을 통한 진입은 쓰기 전에 멈춘다. 두 실제 폴더는 독립 획득한다. 이 시험에는 47821 포트를 사용하지 않는다. 서로 다른 `dataDir`가 같은 모델 경로를 고른 제품 사례의 추가 차단은 별도다. |
| 기존 알려진/모르는 잠금과 불명 자료 | 활성 잠금, 이전 보유자 종료 후 남은 `armed`, 다른 폴더 ID·미등록·손상·미래 버전·폴더/링크/복수 하드링크·권한 오류에서 W1/W2와 저널 쓰기 0. 안전하게 종료한 `clean` 및 저널/임시 기록 부재에서만 새 프로세스가 권한을 받는다. |
| 응답 유실·컨트롤러/보유 프로세스 종료 | 획득 뒤 응답을 버리고 A가 핸들을 보유하면 B는 `busy`. A 종료를 확인하고 B를 다시 시작해도 미확정 증거가 있으면 `needs-check`. 강제 종료는 시험이 만든 보유 프로세스의 핸들에만 지정한다. 남은 저널·임시 파일·합성 자료의 ID/바이트 동일, 자동 완료·재호출·채택·삭제 0. |
| 자식 종료 경계 | 합성 지연 자식을 둔 별도 경우에 응답/EOF/종료 요청과 실제 자식 핸들 종료를 분리한다. 자식이 살아 있는 동안 물리 핸들이 열려 B는 `busy`. 같은 자식 핸들에서 종료가 확인되고 작업 상태도 재확인한 뒤에만 해제한다. 종료 불명에서는 다른 작업과 정리를 보류한다. |

첫 배정 후보는 `engine/owner-helper/data_owner_windows.go`와 `data_owner_windows_test.go`다. 두 독립 실행은 고정 Go 시험 실행 파일의 별도 모드로 하고, 고유 D: NTFS 루트에서만 실행한다. 합성 장벽과 모의 W1/W2·저널 동작 횟수로 패자의 0을 증명한다. 실제 보조/저널 연결 이후 후보는 `owner-helper/main.go`·`protocol.go`의 분리된 장기 모드, 엔진 `src/dataOwner.mjs`와 `tests/dataOwner.test.mjs`·`tests/modelPrepareNative.test.mjs`다. 실제 W1/W2와 V2로 패자의 0을 다시 확인한다. 다음 구현 배정은 Master가 경로와 단계부터 확정한다.

고정 소스·바이너리 해시·시험 경로·프로세스 종료·잔류 0을 Windows 독립 검수자가 다시 확인하고 위 경합·재기동 표를 통과해야 연결 후보를 검토한다. 제품 연결 때는 `main.mjs`·`startup.mjs`·`bootRecovery.mjs`와 해당 시험에서 포트와 실제 데이터 폴더의 잠금을 모델/설정 쓰기보다 앞에 둔다. 새 `dataDir`는 안전한 부모에서 한 번 만드는 기동 규칙부터 별도로 검수한다. 복구·다른 쓰기 경로·0.8.8 롤백·설치·무료음악/무료이미지 공개는 각각 선행 가드 검수가 필요하다. 초기 후보에서 잠금을 무시하는 구버전/다른 프로그램의 쓰기는 커널이 보호할 수 없으므로 기존 파일 바이트와 정체성 확인은 유지한다.

macOS는 로컬 APFS에서 고정 파일을 상대 열기로 확인하고 같은 inode에 `flock(LOCK_EX|LOCK_NB)`를 보유하는 별도 실기가 필요하다. POSIX 대상 쓰기 보류 조건(§16-11)은 유지한다. 파일 동기화와 프로세스 종료를 검증해도 전원 단절 뒤 저널 교체·디렉터리 메타데이터·표식 내구성까지 판정할 수 없으므로 별도 단계에서 검증한다. [Apple flock(2)](https://developer.apple.com/library/archive/documentation/System/Conceptual/ManPages_iPhoneOS/man2/flock.2.html)

### 16-36. Windows 데이터 폴더 배타 잠금과 두 프로세스 합성 시험 (ENGINE-089-PROCESS-OWNERSHIP-LOCK-LAB)

2026-11-26 Codex(Music), Master `msg_accc6f2f6a65`. 구현 고정 `8a1e10df7a2c9fd8640fbe1fe04738a781d83995`. `owner-helper/data_owner_windows.go`와 `data_owner_windows_test.go`만 추가했다. Windows 로컬 고정 NTFS에서 절대 경로의 각 요소를 상대 핸들로 열고, 최종 폴더 ID를 대조한다. 해당 폴더 핸들에서 `.aimaster-data-owner.lock`을 공유 0으로 연다. 최초 생성에는 명시적 허용과 선행 기록 부재가 필요하다. 잠금 파일은 같은 볼륨의 일반 파일, 링크 1개, 삭제 대기 없음, 경로·파일 ID 일치를 확인한다. 형식·폴더 ID·난수·상태를 같은 핸들에 기록하고 파일 동기화와 재읽기까지 성공한 뒤에만 소유를 반환한다.

| 고정 Windows 합성 결과 | 관찰 |
|---|---|
| 동시 시작, 같은 경로, 대소문자 별칭 양방향 | 승자 1, 패자 `busy`. 패자의 모의 W1·W2·작업 기록 호출 각각 0. 보유 중 잠금 파일 이름 변경·삭제와 데이터 폴더 이름 변경이 거절되고 잠금 ID·바이트가 보존됐다. 정리 뒤 기존 파일 ID에서 새 난수로 재획득했다. |
| 다른 경로, 최종·중간 정션, 불일치 ID | 서로 다른 두 폴더는 동시에 보유했다. 정션·불일치 ID의 반환은 `needs-check`이고 모의 쓰기 0이었다. |
| 선행 잠금이나 작업 증거 | 기존 `armed`, 손상·미지원 형식, 다른 폴더 ID, 복수 하드링크, 읽기 전용, 잠금 이름의 디렉터리, 작업 기록·임시 기록, 미등록 부재를 보류했다. 잠금 파일이 없어도 임시 기록이 있으면 생성 0이었다. 보유 후 임시 증거가 생기면 `clean` 기록도 보류하고 파일 바이트·ID를 보존했다. |
| 응답 유실과 보유 프로세스 종료 | 시작 응답을 받기 전 모의 호출 0. 보유자가 살아 있으면 다른 프로세스는 `busy`, 시험이 만든 보유 프로세스가 종료된 뒤에는 `needs-check`. 기존 `armed`·파일 ID·바이트는 보존됐다. |
| 실제 지연 자식 종료 | 생성한 프로세스에서 동기화 전용 비상속 핸들을 복제했다. 자식이 살아 있는 동안 해제가 보류됐고 경쟁자는 `busy`였다. 자식 종료를 확인하고 `clean` 동기화를 마친 뒤 재획득했다. 잠금 및 폴더 핸들의 비상속 플래그도 확인했다. |

실행은 메인 Windows `GT1_Mega`, Go `go1.27.4 windows/amd64`, D: 로컬 고정 NTFS에서 했다. 고정 재실행 루트는 `D:\Tools\fms-owner-w1\lock-fms-owner-07ef99ea73f04faba5768140057b19ce`였다. `go test -c -trimpath`로 만든 시험 실행 파일로 전체 Go 시험 42건(하위 43건) 통과, 실패 0. 시험 자식의 진입 함수는 상위 실행에서 의도대로 1건 건너뛰고 실제 자식에서 실행했다. 시험 프로세스와 루트 잔여는 0이고 설치 앱의 PID는 전후 동일했다.

| 고정 자료 | SHA-256 |
|---|---|
| `data_owner_windows.go` Git 내용 | `90b87f5299481b4f25ae6b5170c72381fddd6236e991ff99bb9a7509c30405e5` |
| `data_owner_windows_test.go` Git 내용 | `3835b602262f155497691b670627805eeba77f37044cff74c13f056f73a471b7` |
| Go 시험 실행 파일 | `f7b779d8e2c1b29bfa6d640c154731a18a60b1f96f12fca4f4f12fc6c4618779` |

실제 W1/W2·V2 작업 기록·엔진 시작과 잠금의 연결, 제품 폴더의 증거 검색 범위, 전원 단절은 후속 검증 대상이다. 특히 보유자 강제 종료와 동시에 실제 쓰기 자식이 남는 상황의 수명 보호는 별도로 입증해야 한다. 이번 성공 조건은 잠금과 합성 대역으로 한정했다. 기존 r5 두 실행 파일의 해시는 고정값과 같았다. Windows 독립 검수 후 Master가 연결 범위를 결정한다.
