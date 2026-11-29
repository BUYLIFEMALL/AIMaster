# 워크스페이스 인수인계 — claude-subworkspace(Sub PC), 2026-11-30

- 담당: [역할: workspace] **claude-subworkspace**(Sub PC). 범위 `ai-work-workspace`·`ai-task-planner`. 2026-11-29 주인님 지정(옛 이름 Claude-workcpace, 이전 담당 Claude-macworkspace·Claude-workspace).
- Master: Codex-master GT1_MEGA `term_0bf04631-7ae2-4e0d-809c-9ea7f708ae25`. 보내기: `orca.exe orchestration send --on GT1_MEGA --to term_0bf04631-… --from "$ORCA_TERMINAL_HANDLE"`(옛 `run:run_6e348395e1fe`는 없음). 내 주소는 세션마다 바뀜 → 시작하면 Master에 새 주소를 알림.
- Sub 제약: 빌드·배포·운영 DB·운영 환경변수는 GT1. 이 PC에서는 원격 공유(`\\GT1_MEGA`) 사본으로 vitest를 못 돌림(원격 심볼릭 링크·UNC). 시험은 GT1(맥미니는 Rolldown 바인딩 없음). `dev-requests`는 이 PC에서 ENOBUFS로 접속 안 됨.

## 1. 내일 첫 단계

1. `orca orchestration check --terminal $ORCA_TERMINAL_HANDLE`로 밤사이 Master 메시지를 읽는다.
2. 아래 2장 표의 「담당: Master」 줄 답이 왔는지 본다(시험 전용 Supabase 담당, 강의 키 등록, 공간 주소 GT1 회귀, 플래너 스테이징·빌드).
3. 푸시 여부를 Master께 확인한다(3장).
4. 남은 작업은 표로 보고한다(주인님 지침: 순번·작업·상태·담당·다음 5칸).

## 2. 워크스페이스 남은 작업

| 순번 | 작업 | 상태 | 담당 | 다음 |
|---|---|---|---|---|
| 1 | 플래너 스테이징 동기화 | 잠금 대기 | Master | 잠금 풀리면 두 파일만 HEAD로 |
| 2 | 플래너 v1.16 빌드·배포 | 대기 | Master | GT1 순번 |
| 3 | 공간 주소 3단계 시험 | 범위 수용 | Master | GT1 회귀 순번 |
| 4 | 공간 주소 운영 색인 | 대기 | Master | 코드 배포 전 생성 |
| 5 | 시험 전용 Supabase | 승인됨 | Master | 생성 담당·순번 지정 |
| 6 | v1.70 화면 네 사례 | 대기 | 맥미니 | 5번 뒤 검수 |
| 7 | 강의 일정 서명 키 | 승인됨 | Master | v1.70 배포 전 등록 |
| 8 | v1.70 빌드·배포 | 대기 | Master | 화면 확인 뒤 순번 |
| 9 | 검수 자료 정리 | 일부 완료 | 워크스페이스 | 나머지는 배포 뒤 |

### 2-1. 플래너 v1.16 Next 16.4.6 보안 패치

- 주인님 승인(11-30 「6번 진행해」), 요청함 `3efe8a3c`. 커밋 **`938faa31c`**(두 경로만): `ai-task-planner/package.json` `8b39ea34` · `package-lock.json` `67e6585c`. 패치 SHA `5090eb0a…50fe`. GT1 Master 확인 `msg_2402b02b1173`.
- **주의**: 공용 `.git/index.lock`(다른 PC 원격 핸들)이 남아 공용 index의 두 경로가 옛 blob(`6845e75f`·`de641022`)으로 남음 → `git status`에 `MM`. 다른 세션이 공용 index로 커밋하면 되돌려질 수 있음. Master가 잠금 해제 뒤 두 경로만 HEAD로 맞추기로 함(`msg_825708ece0a7`). **이 두 경로의 스테이징·잠금은 건드리지 않는다.**
- 이전 격리 검수: `ai-task-planner/test-artifacts/WS-NEXT-SECURITY-PATCH-PREFLIGHT/`(tsc 0·단위 29/29·브라우저 32/32·빌드 통과).

### 2-2. v1.70 배포 묶음(고정 후보 `529089ee`)

- 기준 v1.69 운영 트리 `8800298b`(1,184파일) → 후보 앱 트리 **`529089ee01b1847c69553038a75cef7a5fe946ff`**(1,188파일, 제품 16경로). 커밋 7건: `d7a2f92b1` 보기 이름 · `4e4525af7`+`0ed34ccd9`+`57187701c` 최근 본 페이지 · `a41e685ba` 기본 이름 · `40bd4fc8d` 「+」 · `934710277` 조상 잠금.
- 통과: Master GT1 무DB 회귀 45파일 647/647 + 타입 검사, PG 통합 1,503, Gmail 91/91, 조상 잠금 42/42.
- 남음: 화면 네 사례(375×812·1280×800) — 운영과 분리된 시험 인증이 없어 **시험 전용 Supabase**(주인님 선택, 11-30)로 진행 예정. 고지 판정 `node scripts/apply-source-notice.mjs --check ai-work-workspace`, GT1 build.
- 버전 줄(`src/lib/version.ts`)과 `934710277`의 영어 오류 문구 2개(`requests.ts:250`·`:259`)는 검수 입력에 넣지 않음(Master 지시).
- 문서: `.ai/results/WS-V170-CANDIDATE-INPUT-20261129.md`, `.ai/results/WS-V170-QA-HANDOFF-20261129.md`.

### 2-3. 공간 주소 겹침 방지 3단계

- 주인님 결정(11-29): 한글·기본 이름 공간 = `workspace-` + base36 10자리 / 운영에 `CONCURRENTLY` 색인 먼저 / 예약어 = 앱 고정 경로 13 + `templates`.
- 운영 읽기 점검(Master `msg_e688f870a4a7`): 중복 0 · 예약어 0 · 목표 색인 0.
- 격리 구현: `\\GT1_MEGA\d\PDS\_tmp\WS-SPACE-DOMAIN-STEP3\work`(기준 `529089ee`). **후보 트리 `e862091d638c30e4502769ef5f0967e19a9b2177`**, patch `WS-SPACE-DOMAIN-STEP3.patch` SHA-256 `4dabf227…afb17`, 9 files +244/−27. 같은 폴더 `base/`·`cand/`는 11-29 초안(보존).
- Master 수용(`msg_0a98ce091099`): 새 순수 모듈 `spaceDomain.ts` + 한국어 화면 키 1줄 + 시험 2경로. **공용 반영·운영 색인·배포 금지.** 시험 실행 0 → GT1 회귀 6가지 대기.
- 순서: v1.70 배포 → 운영 색인 생성·정확 일치 확인 → 이 코드 공용 반영·배포(`db.ts`가 v1.70과 겹침).
- 문서: `.ai/results/WS-SPACE-DOMAIN-STEP3-IMPLEMENT-20261130.md`, 초안 `.ai/results/WS-SPACE-DOMAIN-STEP3-DRAFT-20261129.md`.

### 2-4. 강의 일정 서명 키 `AWW_IMPORT_PREVIEW_KEY`

- 주인님 승인(11-30 「7번 진행해」) → Master에 등록 요청(`msg_e658bd30d9c4`). 규격: 무작위 32바이트 이상, 패딩 없는 base64url, 값은 어디에도 적지 않음. v1.70 배포 전에 등록하면 빌드 1회. 배포 뒤 미리보기 → 확정 저장(503 아님) 확인을 검수에 넣는다.

### 2-5. 검수 자료 정리

- 주인님 「8번 진행해」 → scratchpad 임시 인덱스만 정리. `529089ee`·결과 문서·PDS `_tmp` 격리본은 Master 보존 지시로 **배포 뒤 정리**.

## 3. 커밋·푸시 상태(11-30 종료 시)

- 이번 세션 커밋: `938faa31c`(플래너), 이 인수인계 문서와 결과 문서 6개(같은 날 커밋).
- `docs/ACTIVE_WORK.md`: 내 줄 2개(공간 주소 격리 점유 · 플래너 점유 해제)를 넣었지만 다른 세션 미커밋이 섞여 있어 **커밋하지 않음**(Master 관리).
- **푸시 보류**: 로컬 master가 원격보다 60여 커밋 앞섬(대부분 다른 세션). Vercel 자동 배포 연결 여부를 몰라 Master 확인 뒤 푸시.

## 4. 관련 문서

- 이전 인수인계: `ai-work-workspace/docs/HANDOFF_20261128_MACMINI.md`, `HANDOFF_20261126_CODEX_WORKSPACE.md`
- 개선 원장: `ai-work-workspace/docs/IMPROVEMENTS.md`, `ai-task-planner/docs/IMPROVEMENTS.md`
- 설계: `ai-work-workspace/docs/PLAN_20261125_SPACE_DOMAIN_UNIQUE.md`, `PLAN_20261120_NOTION_LECTURE_IMPORT.md`
