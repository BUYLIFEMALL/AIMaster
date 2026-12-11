# 인수인계 — Claude-dev(CC-REF-01) 레퍼런스 체험 사이트 3곳 (2026-12-12)

> [역할: CC-REF-01] 보내는 세션: Claude-dev, 오르카 `term_56a89806-151a-4386-8122-8267c8617480`(GT1_MEGA, 12-11 밤부터. 옛 주소 `term_ff8f05e3`).
> 받는 세션은 이 문서 → `docs/REFERENCE_SITE_OPERATING_POLICY.md` → `docs/REFERENCE_DEMO_WORK_BOARD.md` 순서로 읽고 시작합니다.

## 1. 맡은 일과 기준

| 항목 | 내용 |
|---|---|
| 역할 | 레퍼런스 체험 사이트 3곳 복구·운영 전담(CC-REF-01) |
| 보고·순번 | Codex-master `term_067f88ff-6239-48dc-831d-776634e5b0a6` |
| 독립 검수자 | Codex-gt1test `term_91b18999-abea-4c8e-88ed-302e5f26b44f`, Claude-gt1test `term_c85aa8cd` |
| 운영 DB | `esgxyikcnnvmlhygjkth`(Claude 세션의 Supabase 커넥터 `execute_sql`로 실행 — 다른 세션에 넘길 수 없음) |
| Vercel 팀 | `buylife`, 배포는 사본 `app/web`에서 `vercel deploy --prod --yes --scope buylife` |

| 사이트 | 주소 | 격리 사본(Claude-dev만 수정) | 사본 가지·최신 커밋 | 운영 판 |
|---|---|---|---|---|
| 신화AI | https://shinhwa-demo.buylife.xyz | `D:/PDS/_tmp/REF-SHINHWA-RESTORE-20261208` | `aimaster-demo` · `b75cdf6` | `dpl_Hrw6jLY24ZdEXgKoEA8rBrNdPXj3`(12-11 18:43) |
| 에드워드 파츠 | https://edward-demo.buylife.xyz | `D:/PDS/_tmp/REF-EDWARD-RESTORE-20261208` | `6962ce7` | `dpl_DMyApEAdjkPAwzDfHwDJefcaUNiZ`(12-11 18:45) |
| 드림AI | https://dream-demo.buylife.xyz | 드림 사본(분담표 참조) | `5da4a5e`(1단계) | `q9i5prodd`(1단계) |

지킬 것: 운영 DB 쓰기·배포·환경변수는 주인님 승인 + Codex-master에 시작·끝 알림. 배포 전 팀 빌드(BUILDING·QUEUED·INITIALIZING) 0건 확인, 한 번에 하나. `.env*`에 쓰지 않음. 공용 master 직접 푸시 금지(커밋 SHA를 Master에 보내 원격 반영 요청). 체험 빌드는 `AIMASTER_DEMO=1`일 때 실제 정보 파일(`identity.ts`) 대신 가상 값 파일(`identity.demo.ts`)을 씀.

## 2. 12-11~12에 끝낸 일

1. **실제 사업자·강사 정보 제거 재배포**(주인님 승인, 빌드 2회): 신화 `b75cdf6`(강사 직함 직접 표기 2곳을 `INSTRUCTOR.titles[2]`로), 에드워드 `6962ce7`. 독립 검수 PASS(`.ai/results/REF-IDENTITY-REMOVAL-20261211-CC-GT1TEST/RESULT.md`). ego lite 화면 확인: 가상 강사·가상 상호·체험용 번호만 보임.
2. **문서**: 정책 5절에 「체험 사이트 사업자 칸은 비워 둠」 추가, 분담표 갱신 — 커밋 `ded613db5`.
3. **링크 점검**: 에드워드 377개·드림 12개+직접 6개, 문제 1건 — 커밋 `27a7d0607`(`.ai/results/REF-LINK-CHECK-20261211-CC-REF-01/RESULT.md`).
4. **에드워드 시연 설정 v4 운영 적용**(주인님 「적용 진행해」): `ext_edward_v2.site_settings.cs_phone` 한 칸만 가상 번호 `0200000000`. 사후 확인: 나머지 8칸 빈 상태, 백업 표 `ext_edward_v2.aimaster_demo_seed_backup_20261211` 1행(원래 NULL, anon·authenticated 권한 없음), 변경 이력 1행, 수정 시각 트리거 켜짐. 검수 PASS `.ai/results/REF-EDWARD-SEED-V4-20261211-CX-QA-WIN-01.md`. 요청함 `3a55a40f` 처리 완료.
   - SQL: 사본 `db/SEED-20261211_edward_demo_site_settings_v4.sql`(SHA256 `ddcb596c…`), **원복** `db/ROLLBACK-SEED-20261211_edward_demo_site_settings_v4.sql`(`c098d96f…`). v2·v3는 쓰지 않음.
   - **주의**: 백업 표는 원복할 때까지 지우지 않는다(원복이 이 표로 정확히 되돌림).
5. 요청함 레퍼런스 SQL 4건을 운영 DB에서 읽어 대조 — 4건 모두 **미적용**, 닫지 않음.
6. 전체 세션에 이름·역할 공지(38곳).

## 3. 남은 일 (우선순위 순)

| 번호 | 일 | 상태 | 다음 첫 단계 |
|---|---|---|---|
| 1 | 공용 문서 커밋 원격 반영 `ded613db5`·`27a7d0607` | Master에 요청함 | `git branch -r --contains <sha>`로 반영 확인 |
| 2 | 에드워드 `/mypage/profile` 「비밀번호 찾기」 링크(`/forgot-password?next=…`)가 메인 로그인으로 감 | 고칠 후보 | 다음 에드워드 배포 때 체험 빌드에서 숨기거나 AIMaster 계정 안내로 교체(드림 1단계와 같은 방향) |
| 3 | 에드워드 캐시 시험 2건 실패(기존 문제) | 대기 | 다음 에드워드 수정 때 같이 |
| 4 | 신화 `/support`의 `/login` 링크가 메인 로그인으로 감(dev2 점검) | 고칠 후보 | 다음 신화 배포 때 |

## 4. 주인님 결정 대기

| 번호 | 할 일 | 비용 | 근거 |
|---|---|---|---|
| 5 | 요청함 SQL 4건 적용 — `9fbeb75a` 신화 시연 자료, `402346eb` 에드워드 보관함 잠금 정책, `7b147e9c` 드림 기본 모델(칸 추가 + 빌드 1회), `4752f21e` 권한 만료 보완(`is_admin()`) | 없음(드림만 빌드 1회) | 12-11 SELECT로 4건 모두 미적용 확인 |
| 6 | 드림 2단계·3단계 배포 | 빌드 2회 + DB 1건 | `docs/RUNBOOK_20261211_DREAM_DEMO_DEPLOY_SEQUENCE.md` |
| 7 | 신화 서버 키 환경변수 제거 | 없음 | 분담표 |
| 8 | 격리 사본 정리·옛 영역 삭제 여부 | 없음 | `.ai/results/REF-ISOLATED-COPIES-CLEANUP-APPROVAL-1-CC-DEV3-20261211.md` |

## 5. 받는 세션 첫 단계

1. `orca orchestration check --terminal <내 주소>`로 새 메시지 확인, 내 새 주소를 Codex-master와 분담표(`docs/REFERENCE_DEMO_WORK_BOARD.md` 담당 표)에 알린다.
2. `node scripts/dev-requests.mjs asks`로 위 4번 표 항목 상태 확인(주인님이 채팅으로 승인하면 실행 뒤 `done`으로 닫음).
3. 승인 없는 동안은 3번 표 1번(원격 반영 확인)부터.

## 6. 참고 원자료

- 화면 기준 기록: `D:/PDS/_tmp/REF-OPS-BASELINE-DEV2-20261211/`(`DREAM-EDWARD-SUMMARY.md`, `HANDOFF-DEV2-TO-CLAUDE-DEV.md`)
- 오늘 비용: Vercel 빌드 2회(승인 범위), 그 밖 0.
