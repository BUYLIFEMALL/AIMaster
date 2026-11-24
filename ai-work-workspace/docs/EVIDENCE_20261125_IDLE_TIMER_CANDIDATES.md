# 유휴 스냅숏·타이머 후보 — 현재 재현 근거 목록(보존용, 2026-11-25, [역할: workspace] CC-WORKSPACE-01)

요청: Master `msg_99476b1874e3` 3번 「중복 검수 없이 현재 재현 근거 목록만 보존」. 새 실행·새 판정 0 — 기존 기록·커밋·시험 파일을 한곳에 모은 목록이다. v1.67 비교안(`PLAN_20261125_V167_SCOPE.md`)의 미검수 표기 A·C의 근거 색인으로 쓴다.

## 1. 후보와 상태

| 묶음 | 커밋 | 설계·지시 | 상태(기록 기준) |
|---|---|---|---|
| C-정확성: 주기마다 새 요청 캐시·늦은 커밋 건너뛰기 철회(A3) | `81a4192b9`·`886c9bd59`·`345c34d40` | Master `msg_cde5e1b27420`, Mac `msg_56241a072991`, 수락 `msg_aab67d70fd8d`·`msg_c2ff535bf615`, 반복 설계 `docs/PLAN_20261120_IDLE_SNAPSHOT_REPEAT.md` | 정확성 국소 수락, 반복 부담 개선은 미확정 |
| C-1단계: 대기열 컴포넌트·계측 | `b8d2ffed1`·`efcda5742` | 설계 `0cac35452`, Master `msg_47825920016e`·`msg_988285f639ef` | CX-QA-01 검수 대기 |
| C-편집 우선 차선 | `0707160f8`·`50cb7eddd` | 설계 `86ca4fa6d` §3-4, Master `msg_efb016252f9f` | CX-QA-01 검수 대기 |
| C-빌드 수정 | `951d651e4`(보조 파일을 `api/modules/` 밖으로) | 2026-11-25 로컬 build 실패(TS2559) 발견 | 작성자 확인(빌드 성공) |
| A 타이머 오류 분류 | `53add833c` | Master `msg_f768111041fc` | 독립 검수 대기 |

## 2. 재현에 쓰는 시험·명령(현재 `ai-work-workspace/`)

| 시험 파일 | it 수 | 다루는 것 | 실행 |
|---|---|---|---|
| `tests/integration/idleSnapshotQueue.test.ts` | 39 | 대기열·편집 우선 차선·경계(199/201 등) | `npm run test:integration -- integration/idleSnapshotQueue` |
| `tests/integration/idleSnapshotSkip.test.ts` | 5 | 건너뛰기 철회 뒤 동작 | 같은 방식 |
| `tests/integration/idleSnapshotLateCommit.test.ts` | 15 | 실제 PG 두 연결 늦은 커밋(작성자 실행 근거) | 같은 방식 |
| `tests/integration/startupBoundary.test.ts` | 21 | 타이머 오류 분류 낱말 7개(`timerErrorBucket`) | 같은 방식 |
| `tests/integration/collabPollPerfDiag.test.ts` | 13 | 반복 부담 성능 진단(기본 건너뜀) | `COLLAB_PERF=1`(선택: `COLLAB_PERF_PAGES`·`COLLAB_PERF_ROWS`·`COLLAB_PERF_ROLE=importer`·`COLLAB_PERF_OUT`)을 붙여 실행기 사용 |

- 실행 조건: `README.md` 「개발」 절 — 전용 `aww_<이름>` DB와 세 값(`AWW_LOCAL_ADMIN_URL`·`AWW_LOCAL_APP_URL`·`AWW_TEST_DB_CLAIM`), 시험 도구 `107edf902` 이후.
- 최근 전체 결과(작성자): 2026-11-25 일회성 DB `aww_ws1125_once`에서 101파일 1,546 통과·3 건너뜀(성능 진단 등)·실패 0(Master 수락 `msg_14c1dca9362d`).

## 3. 성능·운영 근거

- 격리 비교 `6c9f11280`: 운영 v1.65 대 후보(A1 `b8d2ffed1` + A3 `345c34d40`)의 가져오기 뒤 유휴 스냅숏 지연 비교(배포판 매 주기 1,169쪽 판정·주기 7.2~9.9초 대 후보 주기 28~50쪽·196~223ms, 수치는 마스터 플랜 기록).
- 재현 기록 `938219939`: v1.65 노션 가져오기 뒤 유휴 스냅숏 막힘 재현(기존 단일 경로).
- 타이머 운영 사실(2026-11-19, v1.63): `[pages] idle snapshot failed db` 3건·`[agents] schedule sync failed db` 1건, 같은 시각 DB 서버 오류 0·새 연결·소켓 닫힘 기록(상세 `docs/IMPROVEMENTS.md` WS-TIMER-ERROR-BUCKETS 줄).

## 4. 남은 검수(새 실행은 배정 뒤에만)

- C-1단계·편집 우선·A 타이머: CX-QA-01 독립 검수.
- C 반복 부담: `collabPollPerfDiag` 수치로 개선 확정 여부 판정(설계 문서 기준).
- 운영 반영 뒤: 운영 로그에서 `idle snapshot failed`·`schedule sync failed` 줄의 분류 낱말 확인.
