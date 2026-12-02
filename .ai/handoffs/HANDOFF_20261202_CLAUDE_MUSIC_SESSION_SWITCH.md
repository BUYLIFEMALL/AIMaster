# Claude-music 새 세션 인수인계 (2026-12-02)

- 이전 세션: `claude-win-20261024-music`, 단말 `term_2018ec48-cd2c-4fff-b74f-e6d84c26198d`, 역할 CC-MUSIC-01(음악 프로그램과 free-music-studio 데스크톱 엔진).
- 전환 이유: 한국어 종료 검사 훅 11회 걸림(지침 ⓔⓔ, 5회 초과 시 새 세션 제안). 주인님 「6그냥 해」(2026-12-02)로 전환 확정.
- 새 세션 첫 단계: 이 문서 → `docs/roles/music.md` → `orca orchestration check` → `node scripts/dev-requests.mjs list --role music`.

## 지켜 온 규칙

- 화면 문장은 모두 한국어, 진행 안내는 「~하겠습니다.」「~했습니다.」 두 문형만. 동그라미 숫자 금지.
- 상황표 세 개는 주인님이 요청할 때만 출력(5칸 상자형 text 블록, 폭 6/14/12/12/14, 번호는 세 표를 이어서, 첫 표 제목 `남은 작업(Claude-music/음악)`, 첫 표 마지막 줄 요청함 확인). 평소 보고는 결과와 비용만.
- Master 보고: `orca orchestration send --to run:run_6e348395e1fe …`, 받은 메시지 답장은 `reply --id <msg>`. Master 지연 시 Codex-submaster term_1fe8371d.
- 커밋은 `scripts/commit-paths.mjs`(공용 문서는 `safe-commit.mjs --begin`), 메시지 끝 Co-Authored-By. 푸시는 Master 순번.
- `.env*` 쓰기, stash, 키 출력, `.git/index.lock` 삭제, 공유 스테이징 조작, 남의 미커밋 변경 손대기 금지. 격리 사본은 `D:\PDS\_tmp\`.
- 배포는 Master 순번 뒤에만, 비용은 미리 승인.

## 남은 일

### 엔진 0.9.3 공개 (대기)

- 순서(Master msg_cf325c46e58a 확정): IT12 무료 이미지 v1.22 독립 검수 → v1.22 운영 배포 → Admin PC 0.9.2 A1 실기(`.ai/results/ECOM-IT12-FIS-V122-A1-OFFICIAL-CHECKLIST-CC-ECOM-IT12-01.md`) → Admin PC 0.9.3 덮어 설치 검수 → Master 순번 → 공개.
- 2026-12-02 확인: v1.22는 아직 운영 배포 전(배포 입력 `ECOM-IT12-FIS-V122-DEPLOY-INPUT-CC-ECOM-IT12-01.md`, IT12 독립 검수 두 건 대기). 주인님이 「1번 진행」을 지시했으나 앞 단계 미완료로 공개하지 않고 여쭘.
- 고정 입력: `.ai/results/ENGINE-093-PUBLISH-INPUT-CC-MUSIC-01/RESULT.md`(ecffbc0be).
  - 설치판 `free-music-studio/desktop/release/0.9.3-bfec1f9f/AI-Free-Music-Engine-Setup-0.9.3.exe`, 112,169,397바이트, sha256 `2e48b9275d7fdb9ea8b579601fa63df7d01d3dc44c8a286063615f37ca22a3d0`(12-02 재확인 일치).
  - 트리(HEAD 12-02 재확인 일치): free-music-studio c2e371b3, desktop b570cd27, engine b3d3f066.
  - 미커밋 `free-music-studio/desktop/build/icon.png` 하나(다른 작업, `.vercelignore`로 배포 제외).
  - 현재 공개본 `public/downloads/engine-latest.json`은 0.9.2.
- 공개 방법(0.9.2 공개 커밋 33170fdb0과 같음): exe를 `public/downloads/`에 복사(git 제외) → `engine-latest.json` 갱신(sizeMb 107.0) → `src/lib/version.ts` v1.77에서 v1.78 → DB `programs.version` v1.78 → 격리 사본에서 `vercel deploy --prod` 1회.

### 격리 사본

- 남아 있음: `D:\PDS\_tmp\music-expiry-p12`, `music-v174-input`, `music-v175-input`. 공개 뒤 정리.
- `D:\PDS\_tmp\engine093`(0.9.3 빌드 위치)은 12-02 확인 때 이미 없음. 설치판은 저장소 release 폴더에 그대로 있고 공개용 격리 사본은 HEAD 트리에서 새로 만들면 되므로 공개에는 지장 없음.

### 그 밖

- 아이폰 시험: 주인님 「7아이폰 없어 패스」(12-02)로 남은 작업에서 뺌. 다시 지시가 있을 때만 진행.
- ego lite 버전: Mac·Admin·메인 PC 모두 0.6.4.23으로 해결.
- 음악 v1.75 운영 배포 완료(`.ai/results/MUSIC-V175-RELEASE-CC-MUSIC-01/RESULT.md`).
