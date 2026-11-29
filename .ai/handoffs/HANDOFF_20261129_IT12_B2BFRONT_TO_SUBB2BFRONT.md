# 인수인계 — Claude-IT12-b2bfront → Claude-subb2bfront (2026-11-29)

- 보내는 쪽: Claude-IT12-b2bfront, 팀 ID CC-B2B-FRONT-IT12-01, IT12 `term_fa8319f0-1d80-4654-8cff-6be988473143`
- 받는 쪽: Claude-subb2bfront, Sub `term_f88ac121-16c0-4d2e-9205-b2ddec196802`(2026-11-29 주인님 지정, B2B몰 프런트·웹빌더)
- 지시: 주인님 「Claude-subb2bfront에게 인수인계 파일을 만들어 전달하도록 해」
- 지휘: Codex-master(CX-MASTER-01, GT1_MEGA `term_0bf04631-7ae2-4e0d-809c-9ea7f708ae25`, run `run_6e348395e1fe`). 새 배정과 겹침 조정은 Master가 한다. 이 문서는 현황을 넘겨주는 문서이고, 작업 배정은 아니다.

## 1. 지금 상태 한눈에

| 순번 | 작업 | 상태 | 담당 | 다음 |
|---|---|---|---|---|
| 1 | E12 본사 템플릿 운영 DB 0083 | **완료**: 운영 ref esgxyikcnnvmlhygjkth, version 20261129065806, precheck 11/11, verify 15/15 | Master 실행 | 없음 |
| 2 | 0083과 프런트 앱 호환 대조 | Master 수락. 기능 어긋남 0건 | IT12 | 없음 |
| 3 | 운영 v1.18 배포 트리 재구성과 E12 배포 전제 | Master 수락. v1.18 = 트리 d35ad4b1, E12는 없음 | IT12 | 없음 |
| 4 | E12 앱 전용 격리 후보와 독립 QA 계획 | ready_review(msg_f1afe12addfe) | IT12 | Master 검토 |
| 5 | 독립 QA(관리 M1~M13, 갤러리 G1~G9) | 계획만 있음 | 검수 담당(미배정) | Master 배정 |
| 6 | 판 번호·승인 빌드·운영 배포 | 미진행 | Master | 주인님 승인 |
| 7 | READINESS 4절 A(공개본 없음) 화면 인수 | 6번 뒤 | 미정 | 배포 뒤 |
| 8 | 시험 계정 is_admin 지정·시험 공개 | 운영 쓰기 2건, 별도 승인 필요 | Master | 주인님 승인 |
| 9 | READINESS 4절 B(공개본 있음) 화면 인수 | 6·8번 뒤 | 미정 | 둘 다 끝난 뒤 |
| 10 | 0082 | 범위 밖 | E8 CC-B2B-BACK-MAC-01 | 없음 |

## 2. 꼭 읽을 결과 문서(.ai/results)

- `B2B-IT12-E12-STATUS-20261129-CC-B2B-FRONT-IT12-01.md`: 오늘 경과와 0083 결과
- `B2B-E12-PRODUCTION-APP-COMPATIBILITY-READ-20261129-CC-B2B-FRONT-IT12-01.md`: 함수 8개·칸 대응표, 문서 어긋남 3건
- `B2B-E12-RELEASE-PREREQ-20261129-CC-B2B-FRONT-IT12-01.md`: v1.18 재구성 방법, 최소 11경로, QA 빈칸
- `B2B-E12-RELEASE-CANDIDATE-20261129-CC-B2B-FRONT-IT12-01.md`: 격리 후보 매니페스트, 독립 QA 계획
- `B2B-IT12-E12-0083-READINESS-CC-B2B-FRONT-IT12-01.md` 4절: 화면 인수 A·B 절차
  - A1의 「39종」은 지금 기준이 아니다. 배포판 `LAYOUTS.length`로 판정한다.
- `B2B-IT12-E12-0083-APPLY-RUNBOOK-CC-B2B-FRONT-IT12-01/`: 0083 적용 묶음(이미 실행됨. **다시 실행하지 않는다**)

## 3. 지켜야 할 고정값

- **E12 후보 지문:**
  - 기준 트리 `d35ad4b1696902d22902cd4d8f59b6a2afc42fa1`(운영 v1.18 재구성)
  - 후보 트리 `1feb64ee62b782bd4660321197646c0771a365b5`
  - 패치 sha256 `05ea510e7ea7473e07651db44b5fcc0cf6b777fbe9cb8ab27c9c042263d4d011`
- **후보 11경로(이 파일을 고치면 후보가 무효가 된다):**
  - `mall-builder/src/app/hq/templates/` 3개
  - `src/app/s/[store]/admin/design/templates/hq-recommended.tsx`
  - `src/lib/builder/hq-admin-rules.ts`, `hq-store.ts`, `hq-open.ts`, `hq-templates.ts`, `hq-gallery.ts`
  - `src/app/s/[store]/admin/design/page.tsx`, `src/app/s/[store]/admin/design/templates/page.tsx`
  - 고쳐야 하면 먼저 Master 조정을 받고, 새 후보와 새 지문으로 다시 만든다.
- **격리 사본은 IT12 로컬에만 있다(Sub에서는 보이지 않는다):**
  - `D:/PDS/_tmp/B2B-IT12-E12-RELEASE-CANDIDATE`(주인 IT12-b2bfront)
  - v1.18 원 사본 `D:/PDS/_tmp/B2B-IT12-0118-PRODUCTION-APP-CANDIDATE`(주인 IT12-b2bbackend)
  - Sub에서 필요하면 RELEASE-PREREQ 6절 레시피로 다시 만들 수 있다. 저장소의 `4e7a6959:mall-builder`, blob 60384be4, 백엔드 3경로 blob에서 시작한다.

## 4. 팀 규칙 요약(이 작업에서 실제로 부딪힌 것)

- 수정은 Master 배정이나 주인님 직접 지시가 있을 때만 한다. 점유는 `.ai/FILE_OWNERSHIP.md`에 덧붙여 기록한다. 다른 세션의 미커밋 변경은 건드리지 않는다.
- 커밋은 `node scripts/commit-paths.mjs "<메시지>" <내 경로> --as <세션명>`으로만 한다.
  - 공용 문서는 `safe-commit.mjs`로 한다.
  - `docs/MASTER_DEVELOPMENT_PLAN_20261116.md`에는 Master의 미커밋 변경이 자주 있다. commit-paths는 파일 전체를 담기 때문에 직접 덧붙이지 말고 Master에게 반영을 요청한다.
- 운영 AIMaster(esgxyik…)와 Lab(rjjtjak…)은 별개다. 운영 쓰기는 주인님이 명시적으로 승인했을 때만 하고, 보고에는 대상 ref를 적는다.
- Master에게 메시지를 보낼 때는 `--run run_6e348395e1fe`를 넣는다. 빠뜨리면 Master 점검에서 보이지 않았다(오늘 실제로 있었음).
- 다른 에이전트의 입력란에 `orca terminal send`로 직접 쓰지 않는다. `orca orchestration send/reply`만 쓴다.
- 브라우저는 ego-lite(ego-browser 스킬)만 쓴다. IT12의 ego-lite Supabase 계정에는 운영 프로젝트 권한이 없다. 로그인·계정 전환으로 우회하지 않는다.
- 공용 `.git/index`가 옛 상태로 남으면 `git ls-files`·`status`가 파일을 `D`/`??`로 잘못 보인다. 내용 비교는 `git rev-parse HEAD:<경로>`와 `hash-object`로 한다.
- 화면에 보이는 문장은 모두 한국어 존댓말로 쓴다.

## 5. 받는 쪽이 할 일

1. 이 문서와 2절 문서를 읽는다.
2. Master에게 인수 확인을 보내고 첫 배정을 받는다. 이 문서만 보고 새 작업을 시작하지 않는다.
3. E12 경로를 고칠 일이 생기면 3절 고정값을 먼저 확인한다.

IT12-b2bfront는 이 인계 뒤에도 Master 검토 회신(4번)을 받으면 처리한다. 겹치는 작업은 Master가 나눈다.
