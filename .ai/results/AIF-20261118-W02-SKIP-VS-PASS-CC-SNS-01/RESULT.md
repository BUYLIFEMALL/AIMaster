# W02 「37/37 SKIPPED」 vs 윈도우 C9k PASS 실행 기록 대조 (읽기만, CC-SNS-01, 2026-11-28)

배정: Codex-master msg_387e9793f23d (taskId AIF-20261118-W02). 시험 재실행·DB 접속·설치·공유 파일 수정·운영 적용·배포 0.

## 1. 비교표
| 항목 | 「37/37 SKIPPED」 실행 | 윈도우 C9k PASS 실행 |
|---|---|---|
| 출처 | `.ai/master-status.json` tasks[225] `next`(「Latest aww-pg-test run had 37/37 SKIPPED」) · `docs/MASTER_DEVELOPMENT_PLAN_20261116.md` 140·156·185행(파일 자체가 글자 깨짐, 숫자·`msg_36e54719dd49`만 판독) | `.ai/results/QA-AIF-W00-S5-C9K-CX-QA-WIN-01.md`(11-24) · `QA-AIF-W00-S5-C9K-P3-CX-QA-WIN-01.md`(11-24) + 원본 로그 8개 |
| 원본 로그 | **저장소에 없음**(.ai/results·handoffs·inbox·outbox·decisions·roles·AIF 문서 963개 검색 0건) — 오케스트레이션 메시지로만 전달된 것으로 보임 | 있음: C9k-1 `w02_c9k-run{1,2}.log` 12/12 ×2(첫 검수)·×2(P3) · C9k-2 `w02_c9k2-run{1,2}.log` 7/7 ×2(첫 검수, P3 전)·9/9 ×2(P3), 모두 skipped 0 |
| 대상 시험 | 미확인. 단 37 = `w02_c9k`(12) + `w02_c9k2`(9) + `w02_s5`(16)와 숫자가 일치 — **추정일 뿐** | `tests/sql/w02_c9k.test.mjs`·`w02_c9k2.test.mjs` |
| 대상 버전 | 미확인 | 첫 검수 HEAD `2fa167efe`(후보 `768595cb3`·`2f5eb3237`), P3 HEAD `b62cb6bd7`(후보 `e946e26af`) — 현재 파일 블롭과 동일 |
| 장비·환경 | 미확인(직전 보고에서 「맥미니 쪽」이라 쓴 것은 근거 없는 추정 → **정정**) | 윈도우 GT1, Node v26.13.0, Docker 29.9.3, 컨텍스트 `desktop-linux`, `DOCKER_HOST`·`DOCKER_CONTEXT` 없음, 컨테이너 `aww-pg-test`(postgres 17.11, 포트 127.0.0.1만) |
| 실행 방식 | 미확인 | `node --test tests/sql/w02_c9k.test.mjs`, `…w02_c9k2.test.mjs` 각 2회, 시험마다 전용 DB 생성·oid 확인 후 삭제 |

## 2. SKIPPED 원인 — 기존 로그로 확인되는 범위
- 확인됨(코드): W02 시험은 `_fixtureGuard.mjs`의 `requireLocalFixtureTarget()`가 실패하면 `{ skip: TARGET.reason }`으로 **건너뜀 처리**(실패 아님). 보호 장치가 거르는 조건: `DOCKER_HOST`·`DOCKER_CONTEXT` 동시 설정, 이 PC 밖 접속 지점, 컨텍스트 접속 지점 불명, 컨테이너 이름·postgres 17 이미지·실행 중 여부, 네트워크 모드, 포트가 PC 밖으로 열림 등.
- 따라서 37/37 SKIPPED는 「그 실행 환경에서 격리 DB 조건이 성립하지 않아 시험이 한 건도 실행되지 않았다」는 뜻이며, **통과·실패 어느 쪽의 근거도 아니다**(tasks[225] 문구와 같은 결론).
- 구체 사유: **미확인** — 그 실행의 로그가 없어 어떤 조건에 걸렸는지 알 수 없다. 참고 사례: `AIF-TIKTOK-SUPABASE-LOCAL-QA-CX-QA-01.md`(맥미니)에서 111개가 「Docker CLI 부재」로 전부 건너뜀 — 같은 원인일 가능성은 있으나 W02 실행과의 연결은 미확인.

## 3. 지지하는 결론
- 유효한 실행 근거는 윈도우 4회(C9k-1 12/12×2, C9k-2 9/9×2, P3 고정본 `e946e26af`) — Master가 이미 수락한 격리 후보 범위와 일치.
- 37/37 SKIPPED는 새 근거가 아니며 위 PASS를 부정하지도 않는다. 원인·대상은 미확인으로 둔다.
- S5 전체 인수 조건(tasks[192]·[225])과 W02 운영 관문(운영 미적용, 순번·주인님 확인 창)은 **그대로 유지**. 이번 대조로 바뀌는 판정 없음.
- 별도 메모: 마스터 플랜 문서 140·156·185행 등이 저장 인코딩 문제로 글자가 깨져 있음(읽기 불가) — 공용 문서라 수정하지 않음, Master 판단.
