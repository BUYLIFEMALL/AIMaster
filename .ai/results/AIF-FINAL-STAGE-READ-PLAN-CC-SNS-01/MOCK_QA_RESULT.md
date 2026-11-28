# 원본 저장 남은 경계 — 기존 모의 검수 대조 (CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_0298d18b3b7f` (taskId AIF-FINAL-STAGE-REMAINING-MOCK-QA). 운영·실회원·실 서명·업로드·예약·공용 제품 변경·빌드·모델 호출 0. 새 파일은 이 결과 문서뿐(시험 파일 추가 0).

## 1. 격리 DB 실행 가능 여부
- 이 PC Docker에 시험 보호 장치(`tests/sql/_fixtureGuard.mjs`)가 요구하는 격리 PostgreSQL 컨테이너 `aww-pg-test`가 **떠 있지 않음**(실행 중: n8n·cloudflared 관련 4개뿐) → 지시대로 SQL 통합 시험은 **실행하지 않음**.

## 2. 세 경계별 기존 증거
| 경계 | 기존 시험 | 증거 | 판정 |
|---|---|---|---|
| store precheck → reserve 중앙 한도 | `tests/sql/a1_it_runtime.test.mjs`(2): 무제한 허용·507 정확 경계(남은 용량=예상 크기 허용, 1바이트 부족 차단)·한도 늘리면 복귀·4K·503 장애 / `tests/sql/a1_it_policy.test.mjs`(다): 실제 중앙 `member_storage_policy`(루트 0068에서 글자 그대로) + D2 후보로 「모르면 503·생성 0, 모자라면 507」, 예약(참고 사진)도 같은 판정, 사전 검사 뒤 unknown 전환 | W00 3982·4041·4087행: 윈도우 로컬 `a1_it_runtime` 15/15 · `a1_it_policy` 8/8 · guard 11/11, `qa_aif_` DB 잔존 0. **D2 후보 SQL 4개 함수 본문 = 운영 본문(md5 4/4 일치, 오늘 대조)** | 증거 있음 |
| read.ts 다른 회원 id → 404·서명 0 | `tests/assetReadRoute.test.mjs`: 「본인 행이 없거나(타 회원 포함) 응답 행의 소유·id가 다르면 같은 404, 서명 0」, READ-F01 서명 URL 버킷·경로·타 회원 불일치 503 | **오늘 HEAD로 재실행 통과**(아래) | 증거 있음 |
| retention 일반·연장·관리자 분기 | `tests/assetRetention.test.mjs`: 「보호 회원(연장·무기한·관리자 지정)의 원본은 대상이 아니다」·보호 목록 못 읽으면 회차 전체 중단·삭제 직전 등급 변경 복원 / `a1_it_runtime`(1): 실제 SQL로 「기간 지난 일반 회원 원본만 지운다」·보호 목록 실패 시 DB 그대로 | 오늘 HEAD 재실행 통과 + 위 SQL 기록 | 증거 있음(앱 실행자 범위) |

- 오늘 재실행(DB 불필요 단위 시험, HEAD, 공용 파일 변경 0): `node --test tests/assetReadRoute.test.mjs tests/assetRetention.test.mjs tests/assetsStore.test.mjs` → **94/94 통과, skip 0**.

## 3. 아직 증거가 없는 경계(앱 밖)
1. **중앙 `member_storage_expired_files` × aif-assets(연장 회원)** — R2 발견 #2: aif-assets가 포스팅 추적 버킷에 없어 미발행 원본에도 포스팅 보관 기간이 적용되는지. 앱 실행자는 연장 회원을 아예 다루지 않으므로 기존 시험 범위 밖.
   - 제안 시험(격리 PG 필요): 고유 경로 `ai-influencer-studio/tests/sql/aif_central_expired_aif_assets.test.mjs`(새 파일, 공유 소스와 분리) — 루트 `0068_storage_posted_retention.sql`의 `member_storage_policy`·현재 운영 `member_storage_expired_files` 정의를 글자 그대로 + 합성 회원 3명(일반·연장·관리자 지정) + `storage.objects` 대역에 aif-assets 객체(생성 30일+1일·90일+1일) → 연장 회원 객체가 「추적 미등록이면 90일+1에만」·「등록 + 미발행이면 30일+1에」 나오는지. 비용 0, 운영 0.
2. `a1_it_runtime`(2)는 D2 이전 함수로 돌았음 — 같은 경계를 D2 본문으로 `a1_it_policy`(다)가 다뤘으므로 논리상 덮임. 격리 PG가 다시 뜨면 두 파일을 HEAD 그대로 한 번 재실행 권장(새 파일 0).

## 4. 필요한 것
- 격리 PG(`aww-pg-test`) 기동 — 윈도우 GT1 Docker 또는 윈도우 테스터 담당(Codex-Test) 몫. 기동되면 위 1번 새 시험 작성·실행과 2번 재실행.
