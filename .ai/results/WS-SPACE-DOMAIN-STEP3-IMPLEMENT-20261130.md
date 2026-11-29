# WS-SPACE-DOMAIN-STEP3-IMPLEMENT-20261130 — 공간 주소 겹침 방지 3단계 격리 구현

- 작성: claude-subworkspace(Sub PC, [역할: workspace]), 2026-11-30. Master `msg_9fdeca9c0239`·`msg_598efa140481`.
- 공용 작업본·공용 인덱스 수정 0, 운영 DB·색인 생성 0, 빌드·배포 0. 비용: 없습니다.
- 운영 읽기 점검(Master `msg_e688f870a4a7`): 도메인 중복 0 · 예약어 14개 선점 0 · 목표 색인 0.

## 1. 입력과 결과

| 항목 | 값 |
|---|---|
| 기준 | v1.70 후보 앱 트리 `529089ee01b1847c69553038a75cef7a5fe946ff`(1,188파일) |
| 격리 사본 | `\\GT1_MEGA\d\PDS\_tmp\WS-SPACE-DOMAIN-STEP3\work`(`git archive 529089ee`) |
| **후보 트리** | **`e862091d638c30e4502769ef5f0967e19a9b2177`(1,190파일)**, 9 files +244/−27 |
| patch | `\\GT1_MEGA\d\PDS\_tmp\WS-SPACE-DOMAIN-STEP3\WS-SPACE-DOMAIN-STEP3.patch`, SHA-256 `4dabf227cfc8efd1ace36da9ac31635ef95a2eb5b010c819ff7d59e265aafb17`(`git diff 529089ee e862091d`) |
| 기존 초안 재사용 | 같은 폴더 `base/`(11-29, 현재 HEAD와 8파일 모두 동일 확인)·`cand/` 수정본을 그대로 쓰고, 아래 2가지만 보탬 |

## 2. 바뀐 경로(blob)

| 경로(`ai-work-workspace/` 기준) | 후보 blob | 비고 |
|---|---|---|
| src/litpage/server/seed.ts | `bc5d9c72` | 도메인 모양을 순수 모듈로 옮김, 생성 거래의 색인 위반만 「다시 시도」 오류로 |
| src/litpage/server/api/modules/workspace.ts | `deea3ae2` | `checkSpaceDomain` reserved, `setSpaceDomain` 예약어 거부 + 색인 위반 → 「이미 사용 중」 |
| src/litpage/server/db.ts | `b3ab6758` | 부팅 DDL `CREATE UNIQUE INDEX IF NOT EXISTS idx_records_space_domain … WHERE tbl='space'` 1줄 |
| src/litpage/server/spaceDomain.ts(새) | `3151f419` | **승인 5경로 밖** — 순수 함수(모양·예약어 14개·23505+색인 이름 판별). DB 없이 단위 시험하려고 분리 |
| src/litpage/web/features/settings/sections/features.tsx | `f4eaa1c1` | `reason === 'reserved'` 문구 분기 |
| src/litpage/web/features/shell/i18n.ko-KR.json | `76981228` | **승인 5경로 밖** — 화면 키 `lp.settings.this_domain_is_reserved` 한국어 1줄(없으면 한국어 화면에 영어 표시) |
| src/server/errorMessagesKo.json | `5183696c` | 서버 문구 2줄: 예약어 + `Could not pick a free workspace domain. Please try again.`(기존부터 빠져 있던 문구, 이번에 새 경로도 던짐) |
| tests/integration/spaceDomainLock.test.ts | `4c57044d` | S1 모양 갱신, S2~S4 영문 이름으로, S7 실제 고유 색인 23505 + 앱 연결 오류 판별, S10 예약어 |
| tests/unit/spaceDomain.test.ts(새) | `49012689` | 예약어 = `src/app` 폴더 13개 + templates(파일 시스템 대조), 모양, base36 치우침 제거, 판별 참/거짓, 사전 2문구 |

승인 범위는 5경로였는데, 실제 후보는 제품 7경로입니다(새 순수 모듈 1개와 한국어 화면 사전 1줄 추가). → **Master 수용(`msg_0a98ce091099`)**: 두 제품 경로와 시험 2경로를 이 격리 후보 범위에 포함. 공용 반영·운영 색인·배포 금지 유지, 회귀는 GT1 고정 로컬 순번.

## 3. 검증 상태

- **실행한 시험: 0.** Sub PC에서는 원격 공유(`\\GT1_MEGA`)에 있는 사본의 `node_modules` 심볼릭 링크를 Node가 따라가지 못합니다(Windows 원격 링크 평가 꺼짐). vitest·rolldown도 UNC 경로를 풀지 못했습니다. 시스템 설정은 바꾸지 않았고, 시험용으로 만든 링크는 지웠습니다(원본 의존성 그대로).
- 필요한 회귀(GT1 권장 — 맥미니는 Rolldown 바인딩 없음):
  1. `npm run typecheck`
  2. `npx vitest run -c tests/vitest.unit.config.mjs unit/spaceDomain.test.ts` → 새 단위 시험
  3. `npm test`(DB 없는 전체, v1.70 기준 647 + 새 단위)
  4. `npm run test:integration -- spaceDomainLock` → S1~S10(격리 PG, 전용 DB 가드). 특히 S7에서 PG 원문 메시지에 `"idx_records_space_domain"`이 실려 오는지 단정.
  5. `npm run test:integration` 전체(v1.70 PG 1,503 기준)
  6. 저장소 루트 `node scripts/apply-source-notice.mjs --check ai-work-workspace`

## 4. 확인한 요구

- 기존 주소 보존: 이미 있는 공간의 주소는 바꾸지 않음(새로 만드는 공간만 새 모양). 영문 이름 공간은 예전 모양 그대로.
- 중복·예약 경로: 예약어 14개(앱 고정 경로 13 + templates)는 회원 경로 두 곳에서만 거부, 템플릿 시드는 검사 안 거침.
- 동시성: 1단계 advisory lock은 그대로, 최종 보장은 고유 색인. 색인 위반은 정확한 색인 이름으로만 판별(다른 고유 제약은 그대로 던짐).
- 순서: 운영 `CONCURRENTLY` 색인 생성과 「정확 일치」 확인이 이 코드 배포보다 먼저(주인님 결정 2). 부팅 DDL은 `IF NOT EXISTS`라 그때는 건너뜀.
- v1.70과 겹침: `db.ts`는 v1.70 후보(`934710277`) 위에 쌓았으므로 v1.70 배포 뒤 반영해야 합니다.
