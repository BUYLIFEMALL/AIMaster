# 영상 담당 임시 인수인계 — Claude(Video) → Codex(Video) (2026-11-26)

> [역할: video] 팀 ID `CC-MOVIE-01` · 세션 `claude-win-video`. 주인님 지시(2026-11-26): Claude 크레딧이 적어 **Codex(Video)가 임시로 영상 담당 역할을 대신**한다. 같은 날 이름이 Claude(Movie) → **Claude(Video)**로 바뀌었다(팀 ID·역할 그대로). Claude(Video)가 돌아오면 이 문서와 결과 파일로 다시 넘겨받는다.

## 1. 먼저 읽을 것 (순서대로)

1. 루트 `AGENTS.md`(Codex 지침)·`AI_TEAM_RULES.md` — Master(`CX-MASTER-01`, 보고 `orca orchestration send --to run:run_6e348395e1fe`)가 지휘, 공식 완료는 Master.
2. 역할 파일 `docs/roles/video.md`(지금 하는 일·대기·최근 완료·주인님께 여쭐 것).
3. 플랜 `docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md` — 병합 M1~M4·개별 N1~N2·다른 분야 재사용 지도·스킬/플러그인 활용.
4. 결과 파일 `.ai/results/MOV-M1-*`, `MOV-M2-1-*`, `MOV-M2-2-TRACK-PLAN-CC-MOVIE-01.md`, `MOV-M2-2-TRACK-DECODE-CC-MOVIE-01.md`, `MOV-M2-2-TRACK-UI-CC-MOVIE-01.md`.

## 2. 일하는 방식(지켜 온 것)

- 편집 전 `.ai/FILE_OWNERSHIP.md`에 점유 줄 등록 → 끝나면 해제 줄. `git status --porcelain -- <경로>`로 남의 미커밋 확인.
- 커밋은 `node scripts/commit-paths.mjs "<msg>" <내 경로>... --as <세션>`(공용 문서는 `safe-commit.mjs`). **push는 하지 않음**(Master 순번). 커밋 뒤 `git show --stat`로 파일 수 확인.
- Master 지시마다: 착수 보고(경로·범위) → 구현 → 고치기 전 실패 재현 → 시험 → 고정 SHA·검수·해제를 회신. 결과는 `.ai/results/<작업ID>-CC-MOVIE-01.md`에 덧붙임.
- 실제 화면 검수는 맥미니(`CX-QA-01`)가 독립 확인. 배포·빌드·유료 호출·운영 DB 쓰기는 주인님 승인 뒤에만, 빌드는 팀에서 한 번에 하나.
- 시험: AVS `cd ai-video-studio && npm test`(tsx 로더, 현재 **183/183**), `npx tsc --noEmit`. 원스톱 `cd shorts-onestop-studio && npm test`(node --test, `@/` 경로 파일은 시험에서 못 불러오므로 순수 함수는 불러오기 없는 파일에 둠, 현재 161/161).
- 공용 모듈: `browser-loudness` 기준 = 원스톱 `src/lib/audio/loudness.ts`, 사본 = AVS `lib/audio/loudness.ts`(사본 직접 수정 금지, `node scripts/check-shared-modules.mjs`). `browser-silence-trim` 기준 = AVS(사본 없음). `browser-mp4-encoder` 기준 = 원스톱.
- **사고 교훈(2026-11-25)**: scratchpad 스크립트를 이전 이름으로 다시 쓰려다 쓰기 거절 → 옛 스크립트가 실행돼 잘못된 커밋 `62b49bf39`(역할 파일 중복 줄)·Master 오발송. `0fafcce9b`·`d8564c199`로 정정. 스크립트는 매번 새 이름, 쓰기 성공 확인 뒤 실행.

## 3. 인계 시점 상태 — 진행 중인 점유 없음

마지막 작업 `MOV-M2-2-TRACK-UI-DUP`(중복 클릭 안내, `e93564135`)까지 점유 해제(`4cc977257`), Master 보고 `msg_21701587ef98`. 이후 맥미니가 같은 반례를 독립 재검수했고 Master가 수락했다(아래 §6).

### AVS(`ai-video-studio`) 운영 v1.38 이후 미배포 커밋

| 묶음 | 커밋 | 상태 |
|---|---|---|
| 이용권 안내(`/edit?asset=` 권한 없음 안내) | `40e37e71c`·`463a3d48f` | 맥 수락 |
| M1 무음 자르기 선택(공용 `browser-silence-trim`) | `4f93888e7`·`d140dcceb` | 맥·Master 수락 |
| 원음·내레이션 볼륨 칸(저장·복구·합성 연결) | `986da1674` | 수락 |
| M2-2 트랙 소리 계획·측정 검사 | `f89535eef`·`a684b4d67`·`60c76e286` | 수락 |
| M2-2 트랙 소리 풀기(디코드) 격리 모듈 | `2dd38147e`·`a23034763` | 맥 실제 Chromium/Mediabunny 5/5 수락 |
| M2-2 트랙별 소리 크기 제안 화면 | `e4a9cfc3d`·`957bd70fa`·`797a763a0`·`e93564135` | 맥 패널·중복 클릭 독립 재검수 통과, Master 수락 |

### 원스톱(`shorts-onestop-studio`) 운영 v1.61 이후 미배포

M2-1 완성 영상 소리 크기 맞춤(기본 끔, 목표 -24~-8 기본 -14 LUFS): `051a381b8`·`51c19cb43`·`81bf6cecf`·`84bb7de66`·`d45159d1c`. 맥 UI·격리 MP4 통과, 실제 계정 클릭 미검증. (`62b49bf39`는 이름만 원스톱 기능이고 실제 변경은 역할 파일 한 줄 — 무시.)

**배포는 아직 주인님 승인 없음.** 배포할 때: 버전 +0.01(AVS v1.39, 원스톱 v1.62) — `lib/version.ts` + DB `programs.version`, `docs/PENDING_DEPLOYS.md`·역할 파일 갱신, 빌드 1회씩 순차.

## 4. 남은 일·후보

1. ~~맥미니 중복 클릭 재검수 결과 받기~~ — 통과 `msg_bce9a5d06465`, Master 수락.
2. 실제 로그인 화면(실제 영상·내레이션·자료함 음악)에서 트랙 제안 재기·적용·저장 뒤 다시 불러오기 확인(맥 독립 확인).
3. 미배포 묶음 배포 순서·빌드 승인 주인님께 여쭙기(AVS 1회, 원스톱 1회).
4. 플랜 다음 단계 후보: 트랙 사이 균형(최종 혼합 기준) 결정, M3 ElevenLabs Scribe 선택지, M4 OCR 개인정보 가림, N1 사이트 자동 캡처(확장) — 모두 Master 배정 후.
5. 요청함 대기(주인님): `8c1819a8`(GIF V4 직접 확인), `6a9b6314`(결정 4건), `84f27203`(다른 분야 제안 여부).
6. 이름 변경 알림(2026-11-26)은 Master·`CX-QA-WIN-01`·Admin 테스터에만 전달됨. 나머지 세션은 등록부 터미널 주소가 만료돼 미전달 → Master께 전달 부탁함. `.ai/TEAM.md` 14줄 「Claude(Movie)」 갱신도 Master께 요청함.

## 5. 저장소 밖 도구(필요 시)

트랙 제안 화면을 로그인 없이 보는 확인 페이지를 만들었었다(저장소 밖 scratchpad, 재부팅 시 사라질 수 있음): 패널만 esbuild로 묶고 브라우저가 만든 WAV blob으로 실제 mediabunny 측정 → 375/1440·키보드·적용 확인. 같은 방식이 필요하면 `components/edit/TrackLoudnessPanel.tsx`를 entry에서 불러와 tailwind CLI + esbuild(`alias @ → ai-video-studio`, `jsx: automatic`)로 묶으면 된다. Codex는 브라우저로 엣지를 쓴다.

비용: 이 문서 작성 비용 없음.

## 6. Codex(Video) 인수 기록 (2026-11-26)

- 팀 ID `CC-MOVIE-01` · 역할 `video` · 인계 세션 `claude-win-video` · 임시 작업 세션 `codex-win-20261126-video`. 현재 Orca 터미널 `term_b47d9465-18ea-471d-a176-0702745f7bdd`(GT1_Mega, `D:/AIMaster`). Master `CX-MASTER-01`의 Run에 「Codex(Video) 인수 완료」를 발송했다(`msg_85413da28a47`).
- 첫 대기 건은 총괄 플랜의 맥미니 재검수와 Master 판정을 대조해 회수했다. 같은 JS 작업에서 적용을 두 번 눌러도 프로젝트 갱신 1회, 배경음악 0.57→0.31 및 성공 안내 유지. 다시 잰 뒤 내레이션만 0.48로 적용됐다. 고정 SHA와 한계는 [작업 결과](../.ai/results/MOV-M2-2-TRACK-UI-CC-MOVIE-01.md)에 기록했다.
- 다음 작업은 실제 로그인 화면에서 영상·내레이션·자료함 음악을 측정하고 선택 적용·저장·복구를 확인하는 범위와 검수 환경을 Master와 맞추는 일이다. AVS M2-2는 승인된 다음 배포 묶음 대기다. Claude(Video) 복귀 시 이 문서와 영상 역할 파일, 작업별 결과 파일을 돌려준다.
