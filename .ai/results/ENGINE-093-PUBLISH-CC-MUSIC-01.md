# 엔진 0.9.3 공개 · free-music-studio v1.78 (CC-MUSIC-01, 2026-12-03)

- 근거: 주인님 「1번 진행」(12-02)과 남은 작업 표 「진행해」(12-03). A1·덮어 설치 검수를 기다리지 않는 공개로 받음. Master 순번 `msg_202fadca8804`(운영 1회, `--prod --skip-domain` 후 같은 배포 승격, 재시도 0, 푸시 없음).
- 고정 입력: `.ai/results/ENGINE-093-PUBLISH-INPUT-CC-MUSIC-01/RESULT.md`.

## 입력
- 버전 커밋 `55c89d2ba`: `public/downloads/engine-latest.json` 0.9.2에서 0.9.3, `src/lib/version.ts` v1.77에서 v1.78(2경로). `HEAD:free-music-studio` 315764ef.
- 0.9.2 공개(33170fdb0) 이후 배포 대상 웹 코드 차이는 위 2경로뿐. 나머지(engine/src 등)는 0.9.3 설치판 안에 들어감.
- 격리 사본 `D:\PDS\_tmp\music-v178-input`(`git archive 55c89d2ba`, `desktop/` 제외, 설치판 0.8.5~0.9.3 8개 복사, `.vercel/project.json`). 고지 `NOTICE`·`public/ai.txt`·`public/robots.txt` 있음.
- 설치판 112,169,397바이트, sha256 `2e48b9275d7fdb9ea8b579601fa63df7d01d3dc44c8a286063615f37ca22a3d0`.
- 배포 직전 팀 빌드 대기 0.

## 배포
- `vercel deploy --prod --skip-domain` 1회: `dpl_GmxHLt9prtP1xQg38KUQsvosKUoN`(`free-music-studio-322s0kcf8-buylife.vercel.app`) Ready, 빌드 35초.
- 승격 전(`vercel curl`, 팀 인증): `engine-latest.json` 0.9.3, 0.9.3 설치판 크기·sha256 일치, 0.9.2 설치판 200.
- `vercel promote` 같은 배포 승격 성공(재빌드 없음).
- 공식 `https://free-music-studio.buylife.xyz`: `engine-latest.json` 0.9.3, 0.9.3 설치판 200·112,169,397바이트·sha256 일치, `/` 307, `/login` 200, `/robots.txt`·`/ai.txt` 200, 0.9.2 설치판 200.
- DB `programs` free-music-studio v1.77에서 v1.78(조건부 update 1행).
- 되돌리기: `vercel promote dpl_3oXjvXdRiY4Gww6HejNwVPuXTTb4 --scope buylife` + DB v1.77.

## 남은 일
- Admin PC 0.9.2 A1 실기와 0.9.3 덮어 설치 실기는 미완료(공개 결과와 별도).
- 격리 사본 `music-v178-input`은 Master 확인 뒤 정리. 옛 사본 `music-expiry-p12`·`music-v174-input`·`music-v175-input`은 정션을 먼저 떼고 삭제(원본 `music/node_modules` 335개 그대로).
- 푸시는 Master 순번.

## 비용
- Vercel 빌드 1회(승인 범위 안). AI·외부 유료 호출 0.

## 준비 근거 (12-03, 요청 msg_3f2d007aa7d2)

### 격리 사본 대조
- `D:\PDS\_tmp\music-v178-input` 482개 파일(설치판·`.vercel` 제외)의 git 지문이 `55c89d2ba:free-music-studio`(desktop 제외) 482개와 모두 같다(목록 지문 ac0adfbe27f4348…).
- 운영 배포 `dpl_GmxHLt9prtP1xQg38KUQsvosKUoN`의 원본 파일 목록(`/v6/deployments/…/files`) 489개와 사본을 sha1로 대조: 일치 489, 다름 0, 운영에만 0. 사본에만 있는 `.gitignore` 1개는 CLI가 올리지 않는 파일. 489개에는 설치판 0.8.5~0.9.3 8개가 포함된다.

### 푸시 대기 3건 (대상 master, 원격 포함 0, origin/master..HEAD 438)
- `04b0418ae` `.ai/handoffs/HANDOFF_20261202_CLAUDE_MUSIC_SESSION_SWITCH.md`
- `55c89d2ba` `free-music-studio/public/downloads/engine-latest.json`, `free-music-studio/src/lib/version.ts`
- `cb48eaec2` `.ai/results/ENGINE-093-PUBLISH-CC-MUSIC-01.md`(이 문서, 이번 보강 커밋 포함)
- 세 커밋은 메인 사이트 판정 경로 밖이고 free-music-studio는 CLI 배포라 푸시로 빌드되지 않는다. 다만 같은 구간에 남의 메인 사이트 미배포 변경(예: d41b91cc3)이 있어 푸시는 Master 순번에서만.

### Admin 0.9.3 덮어 설치 준비
- 후보: 공식 `https://free-music-studio.buylife.xyz/downloads/AI-Free-Music-Engine-Setup-0.9.3.exe`, 112,169,397바이트, sha256 `2e48b9275d7fdb9ea8b579601fa63df7d01d3dc44c8a286063615f37ca22a3d0`. blockmap sha256 19dc9db8ded6fe28…. 빌드 기록 `desktop/release/0.9.3-bfec1f9f/build.log`(electron-builder 26.18.0, electron 44.9.2, 서명 없음).
- 되돌리기용: 같은 사이트 `AI-Free-Music-Engine-Setup-0.9.2.exe`(200 확인), sha256 `5e03c7fdce063b706684a6e2d4a66256a5f6ea5abf824a64f4c0f60fb8bfd90b`.
- 0.9.2 대비 엔진 변경 파일: `engine/src/gateway.mjs`, `imageArt.mjs`, `main.mjs`, `security.mjs`, 새 시험 `engine/tests/imageInstalledSize.test.mjs`.
- 검수 항목은 0.9.2 덮어 설치 검수(`.ai/results/ENGINE-092-ADMIN-UPGRADE-QA-CX-QA-ADMIN-01.md`)와 같은 틀: 설치 전 큐 0·단일 엔진 프로세스, 등록 키·바로가기·프로토콜 일치, 설치 EXE 0.9.3.0, 사용자 데이터 유지, 47821 ready·paired·cuda, 기능 목록 누락 0, 유료 호출 0.
- 순서: FIS v1.22 운영 배포 → Admin 0.9.2 A1 → 0.9.3 덮어 설치. 결과가 오면 이 문서를 갱신한다.

## Admin 0.9.3 설치 후 대조와 A1 (12-04)

- 근거: Codex-admintest 결과 `.ai/results/FIS-A1-REAL-ENGINE-READINESS-ADMIN-52b3969a-CX-QA-ADMIN-01.md`(sha256 a043a33a…96ca0), 보고 `msg_21636d0a7c2b`·`msg_97f512d02e92`, Master 판정 `msg_4f87ef70960c`(0.9.3 위 v1.22 A1 한 회, 0.9.2 실기 미실시로 남김, 재설치·복귀 없음).
- 설치 경위: Master 알림 `msg_8144556eb285` 기준 주인님 업데이트. 설치·재기동 과정은 테스터가 목격하지 않았다(Master `msg_ca3940c102a2`). 「0.9.2 위 덮어 설치」 실기는 미실시.
- 공용 엔진 항목 대조(Claude-music):
  - 실행 파일 `FreeMusicEngine.exe` 제품 버전 0.9.3.0, sha256 `e999a9039e8db5fb8458ebe9dbb6b512ff99c052cf7d327f9c543993b765e98d` = 빌드 기록 `desktop/release/0.9.3-bfec1f9f/win-unpacked.sha256.txt`의 같은 파일 지문과 **일치** → 공개판 그대로.
  - 47821 상태 0.9.3·준비·연결·CUDA, `queue-pause` 지원 — 일치.
  - 사용자 데이터 유지: 설치 전후 비교를 하지 않아 판정하지 않음(A1 시작 때 대기열에 기존 완료 9건이 보였다는 관측만 있음).
  - 설치 등록(12-04 읽기 점검 통과, Codex-admintest `msg_006fc5a45aa2`, 근거 `.ai/results/ENGINE-093-ADMIN-REGISTRATION-CX-QA-ADMIN-01.md` sha256 eac5cd32…e00f): 제거 등록 1개·표시 버전 0.9.3·제거 경로, Run 1개(`--hidden`), `freemusic-engine` 등록과 열기 명령, 바탕 화면·시작 메뉴 바로가기 2개의 위치·대상·인자가 0.9.2 기준과 일치. InstallLocation은 기준과 같이 공란, 실제 설치 경로 일치. 쓰기·재설치·복귀·재시작 0.
- A1(무료 이미지 v1.22, 0.9.3 위) **통과**: 멈춤, 정상 접수 1(설치된 Animagine, 대기 유지), 재개 경고에서 멈춤 유지, 그 행만 취소, 빈 대기열 재개. 새 완료 0·재시도 0·유료 0.
- 확인된 범위: Admin에서 실행 중인 0.9.3(공개판과 같은 실행 파일)의 준비·연결·CUDA, 설치 등록(제거 키·Run·프로토콜·바로가기) 일치, 그 위의 A1 단회 통과. 설치 과정과 사용자 데이터 유지는 미확인.
