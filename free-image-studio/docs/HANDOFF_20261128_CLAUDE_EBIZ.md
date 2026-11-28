# 인수인계 — 2026-11-28 Claude-ebiz(CC-ECOM-01, 역할 `ecommerce-image`)

> 다음 세션이 이 문서만 읽고 바로 이어 갈 수 있게 정리했습니다. 새 세션은 시작할 때 이 문서 → `docs/roles/ecommerce-image.md` → `node scripts/dev-requests.mjs list --role ecommerce-image` → `orca orchestration check --terminal <내 단말> --unread --full` 순으로 읽습니다.

## 1. 역할과 연락처

- **담당**: 이커머스·이미지 전체 + (2026-11-28부터) 공용 내 PC 엔진(`free-music-studio/engine`)의 그림 모델 계열·그림 전용 동작 규칙. 설치판 빌드·버전·데스크톱은 음악 담당 Claude-music이 묶습니다.
- **보고**: 작업이 끝날 때마다 Master(Codex-master) `run:run_6e348395e1fe`로 보냅니다(내 메시지에 reply하면 나에게 돌아오므로 `send --to run:...`).
  - 보내기: `orca orchestration send --to run:run_6e348395e1fe --from <내 단말> --subject "..." --body "..."`(옵션은 `--message`가 아니라 `--subject`·`--body`)
  - 확인: `orca orchestration check --terminal <내 단말> --unread --full`
- **이전 단말**: `term_2a3feeef-0e3d-49e5-820e-41e646d4ff7c`(새 세션은 단말이 바뀌므로 Master에게 새 주소를 알립니다).
- **관련 연락처**: Claude-music `term_2018ec48`(엔진·설치판), Codex-Test(윈도우 테스터) `term_13a58427`, Codex-mactest(맥미니 검수) `term_2fdeb224`, Codex-b2bfront `term_383c3540`(무료 이미지 엔진 화면 속도 표를 고친 적 있음).
- **무료 이미지 목적**: 무료 엔진으로 최상의 품질, 가능한 모든 무료 모델 사용. 비교 생성은 내 PC 무료 모델끼리만(외부 유료·회원 키 사용 안 함). 실제 품질·속도 시험은 Admin PC, 간단한 시험은 이 GT1 PC.

## 2. 무료 이미지(`free-image-studio`) 현재 상태

| 항목 | 값 |
|---|---|
| 운영 버전 | **v1.15** — 배포 `dpl_3w8ALogcvLGKaQDkQAYSBF7jjFqP`, 버전 커밋 `e194317ae`, 배포 입력 앱 트리 `48033838` |
| 운영 주소 | https://free-image-studio.buylife.xyz |
| 배포 입력 방식 | **A1 제외 고정본** — `src/lib/engine.ts`·`tests/engine.test.mjs`는 v1.11 blob 위에 보호·새 계열 줄만 얹은 고정본(`e46019e1`·`d5f6d37f`). `docs/patches`는 배포 입력에서 뺌. 임시 인덱스(`GIT_INDEX_FILE`)로 트리를 계산해 그 트리만 올립니다 |
| 엔진 화면 속도 표 | Codex-b2bfront `23b32dca4`는 v1.15보다 먼저 커밋돼 **이미 운영 반영**(다음 후보 아님) |

### 미배포 대기(다음 배포 후보)

| 커밋 | 내용 | 검수 |
|---|---|---|
| `4175c1af0` | 새 모델 정보 — 엔진 license·description 먼저(없으면 웹 표), 새 계열 버튼 앞 강점 한마디(⚡ 4단계로 빠름 / 📷 사실적 인물·풍경 / 🎨 애니·일러스트) | 맥미니 재검수 기준 `124fa9d38`에 포함 |
| `65cda427d` | 카드·버튼 표시 일치 — `newFamilyMeta()` 하나로 판정(엔진의 유효한 use가 둘 다 먼저), use·license·description 항목별로 빠지면 웹 값 | 맥미니 17/17+3/3, GT1 LF 사본 29/29, 패치 `98f3eb9b…`(`0f322c8dd`) |

- **후보 앱 트리 `25b13a71dbd815e05e5f12765142713267008c30`** = 배포 트리 `48033838` + 위 두 커밋이 고친 5경로(`engineView.ts`·`modelFamilies.ts`·`presets.ts`·`tests/familyInfo.test.mjs`·`tests/modelFamilies.test.mjs`)의 HEAD blob. HEAD와의 차이는 A1 두 파일뿐(다른 역할 변경 섞임 0).
- 새 코드는 `engine.ts`를 불러오지 않음. 고정본 `engine.ts`에 `families=all`·`installedOnly`가 이미 있음.
- **배포 전에 남은 것**: 후보 트리 `25b13a71` 그대로 LF 사본에서 시험 1회, 배포 뒤 0.9.1·0.9.2 엔진 화면 확인. 엔진 0.9.2가 나오기 전에는 회원 화면 변화 없음.
- 버전은 실제 배포 때 v1.16으로 한 번만 올립니다(`lib/version.ts` + DB `programs.version`).
- 미커밋 문서 2개(`docs/PLAN_20261119_P1_WEB.md`, `docs/REQUEST_20261124_ADMIN_PC_REALTEST.md`)는 11-24 Admin 테스터 실기 기록으로 **내 것이 아님** — 건드리지 않고, 배포 입력에 넣을지는 Master에게 확인.

## 3. 내 PC 엔진 0.9.2(공용 `free-music-studio/engine`)

- 음악 담당이 제 패치 사슬(RealVisXL·Animagine 데이터 / 계열 license·description / installedOnly `44964f47`) + 음악 패치 2개를 **`f642f448f`로 공용 반영**, 엔진 트리 `4c0e6750`, 버전 0.9.2 `31ad47e25`.
- 제가 읽기 대조함: installedOnly 결과 4파일(`gateway.mjs 0f82210`·`imageArt.mjs ba6b176`·`main.mjs 145a54d`·`tests/imageInstalledOnly.test.mjs 83a166c`)이 반영본과 동일. 그 뒤 변경은 버전 한 줄뿐.
- 설치판: 음악 담당 로컬 빌드(sha256 `5e03c7fd…d90b`), **아직 공개 전**. 윈도우 덮어 설치 검수 뒤 음악 담당이 공개(설치판은 `free-music-studio/public/downloads`라 무료 음악 사이트 배포 필요).
- 엔진 시험: 이전 대조 때 1,128개 중 1,098개 통과·실패 0. 실기는 SDXL·RealVisXL만 통과, **Animagine 실기 미실시**.
- 웹이 쓰는 기능 표시: `image-families`(GET `/image-models?families=all`), `image-installed-only`(작업에 `task.installedOnly:true` — 옛 엔진 보호를 위해 V2 칸에 담음).

## 4. 남은 일(순서대로)

1. **0.9.2 공개 알림 대기**(음악 담당) → Master 순번 받기 → 후보 트리 `25b13a71` 시험 1회 → 버전 v1.16 커밋 → 배포 직전 Vercel 대기열(BUILDING·QUEUED·INITIALIZING) 재확인 → `npx vercel deploy --prod --yes --scope buylife`(A1 제외 트리로) → `node scripts/deploy.mjs free-image-studio --version-only --set-version` → 0.9.1·0.9.2 화면 확인. **빌드 1회는 주인님 비용 승인 필요.**
2. **Animagine Admin PC 실기**: 공개 설치판 기준, Admin PC 가용·순번을 Master에게 확인한 뒤(`.ai/RESOURCE_QUEUE.md`에는 11-16 이후 Admin PC 줄이 없음).
3. **알리 건 v1.40**: 운영 v1.39(`dpl_9A6BdtPi`). 미배포 9파일 = `8b8b6fd0a`·`0dd672865`·`a6bffe1ab`·`3d788f473`·`06645156a`. 맥미니 12/12 재사용 가능. 배포 때 확장 ZIP을 v1.40으로 다시 만들어야 함. 공장 견적 문구·안내서 배지를 함께 낼지 결정 필요. Master 순번·빌드 승인 대기.
4. **쿠팡 할인 기준가 안내**: 다음 별도 순번.

## 5. 작업 방식에서 꼭 지킬 것(오늘 겪은 것)

- **CRLF 주의**: `core.autocrlf=true`라 작업 폴더 파일은 CRLF. 패치는 저장소 밖 LF 사본에서 적용·시험한다 — `git -c core.autocrlf=false archive <기준> free-image-studio | tar -x -C <새 빈 폴더>` → `git -c core.autocrlf=false apply` → `node_modules`는 Junction으로 연결. 결과를 작업 폴더로 옮길 때는 CRLF로 바꾸고 `git hash-object`로 사본 blob과 같은지 대조.
- **임시 폴더는 지우지 말고 새 이름으로** 만든다(`rm -rf "$S"`는 안전 검사에 막힘).
- **커밋**: 일반 파일은 `node scripts/commit-paths.mjs "<메시지>" <경로>... --as claude-ebiz`, 공용 문서(`.ai/FILE_OWNERSHIP.md`·`docs/HANDOFF.md` 등)는 `node scripts/safe-commit.mjs --begin <파일> --as claude-ebiz` 후 같은 도우미로 커밋.
- **점유**: 편집 전 `.ai/FILE_OWNERSHIP.md`에 「작업 ID / CC-ECOM-01 등록: 경로」 줄을 추가·커밋하고, 끝나면 「해제」 줄. `.git/index.lock`이 있으면 기다린다.
- **격리 후보**는 master에 커밋하지 않고 `docs/patches/`에 패치로 제출 → 맥미니 검수 → 지시(또는 주인님 「진행」) 뒤 반영.
- **배포는 Master 순번 뒤**, 비용은 사전 승인·종료 보고.
- **한국어**: 진행 안내는 「~하겠습니다./~했습니다.」만. 오늘도 영어 명령 결과 직후 영어 한 줄이 나가 종료 검사에 걸렸음.

## 6. 오늘 커밋(이 역할)

| 커밋 | 내용 |
|---|---|
| `65cda427d` | 새 모델 표시 일치 보완(3경로) |
| `e80d3b284` | IMPROVEMENTS 미배포 대기 줄 |
| 점유 등록 → `b5afdd610` | FIS-META-CONSISTENCY-APPLY 등록·해제 |
| `0f322c8dd` | 메타 보완 격리 패치 |
| `4175c1af0`·`a546f551b` | 새 모델 화면 보완·대기 줄 |
| `e194317ae`·`351473a0d` | v1.15 버전·출시 표시 |

푸시는 하지 않았습니다(푸시는 작업 묶음 끝에, 남의 미푸시 커밋이 있으면 Master 순번).

## 7. 최근 Master 메시지

- `msg_7907fea04f5d`(FIS-NEXT-RELEASE-SCOPE-READ) → 회신 `msg_bfd719abae49`
- 음악 담당 `msg_23522d260a90`(0.9.2 반영) → 회신 `msg_0260af704a42`, Master 보고 `msg_9f03f072623f`
- 메타 보완 반영 보고 `msg_c537d8a1b693`

비용: 오늘 이 인수인계 시점까지 추가 비용 없음(v1.15 빌드 1회는 주인님 승인분으로 앞서 사용).
