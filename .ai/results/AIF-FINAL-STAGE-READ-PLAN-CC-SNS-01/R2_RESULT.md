# R2 — 중앙 보관량 합산·정리와 aif-assets (읽기만, CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_5067117801d7` (taskId AIF-FINAL-STAGE-R2-READ). 운영 DB 정의·스키마·예약 목록과 저장소 코드만. 회원 행·객체·비밀값 조회 0(설정 표 `storage_posting_tracked_buckets`의 aif 버킷 등록 여부만 조회), 운영 쓰기·예약·저장 ON·환경변수·모델 호출 0.

## 1. 회원 종류별 누가 지우나
| 회원 | 규칙 | aif-assets 원본을 지우는 주체 | 지금 상태 |
|---|---|---|---|
| 일반 회원(`retention_exempt=false`) | 500MB·30일·발행 무관 | **인플루언서 앱 정리 경로** `ai-influencer-studio/src/app/api/aif/assets/cleanup/route.ts` → `src/lib/assets/retention.ts`(`runRetentionCleanup`) → 기간 판정은 DB `aif_asset_expire`(내부에서 `member_storage_policy` 사용, 앱은 날짜 계산 안 함) | **멈춤**: `AIF_ASSETS_MODE` 서버 상수 off → 인증 뒤 `{skipped:true}`만, `ai-influencer-studio/vercel.json` crons에 미등록(지금은 `/api/instagram/dispatch`만) |
| 보관 연장 회원(`retention_exempt and not retention_exempt_manual`) | 구독 요금제 기간 | **중앙** `app/api/cron/storage-retention/route.ts`(루트 `vercel.json` `30 19 * * *`) → `member_storage_expired_files(500)` | 동작 중. 경로에 회원 id가 든 모든 버킷 객체가 대상 → aif-assets 포함(제외 목록은 workspace-files·mall-builder-private·aif-history 페르소나뿐) |
| 관리자 지정(관리자·시험 계정, `retention_exempt_manual`) | 무기한 | 없음(양쪽 모두 제외) | 규칙대로 |

## 2. 용량 합산
- `member_storage_measure`: `storage.objects` 전체에서 객체 이름의 회원 UUID로 주인을 정해 합산 → aif-assets 경로 `{userId}/{kind}/{assetId}.{ext}`(`src/lib/assets/paths.ts:54`)는 **자동 합산됨**. 예약 `member-storage-daily`(`10 19 * * *`: refresh_exempt → measure).
- 500MB 한도 판정: `aif_asset_quota_snapshot`(D2, `member_storage_policy`·`member_storage_usage` 사용). `aif_asset_precheck`·`reserve`는 정책 함수를 직접 쓰지 않음 — 한도 연결은 앱 쪽 순서에 달림(R4에서 코드 확인).

## 3. 발견한 차이(ON 전에 해소 필요)
1. **일반 회원 정리 실행자 미가동** — 코드는 있으나 모드 off·예약 미등록. 해소 주체: SNS(코드 확인 R4) → 운영 ON 승인 때 `vercel.json` crons 등록 + `CRON_SECRET` 확인(주인님 승인·Master 순번, 배포 1회 필요).
2. **aif-assets가 「포스팅 추적 버킷」에 없음**(`storage_posting_tracked_buckets` aif 0건) — 중앙 `member_storage_expired_files`는 추적 안 된 버킷 객체를 「포스팅된 것」으로 보고 **포스팅 보관 기간**(예: 라이트 90일)을 적용 → 연장 회원의 미발행 원본이 생성 보관 기간(30일)보다 오래 남음. 해소: 추적 버킷 등록 + 게시 원본 `markPosted` 연결(§14-B 10). 등록은 운영 DB 쓰기라 승인 필요. 해소 주체: SNS 설계 + 공용 「포스팅됨」 게이트(c4fbe1397·92407f6a3, Master 순번 대기 중)와 함께.
3. 중앙 만료 함수는 객체 이름에 회원 id가 **포함**(`like '%id%'`)되면 대상 — 경로 규칙상 문제없으나 aif 표(`aif_assets`)와 객체를 따로 지우므로, 중앙이 객체를 먼저 지우면 표 행이 남는다 → 앱의 `aif_asset_missing_scan`(객체 없는 ready 정리)이 그 행을 처리하는 설계. 앱 정리가 멈춰 있으면 연장 회원 행이 쌓임(용량 영향 없음, 표 정리 문제).

## 4. 차단과 해소 주체 요약
| 차단 | 해소 주체 | 필요한 승인 |
|---|---|---|
| 일반 회원 정리 미가동 | SNS(코드) → 배포 | ON 승인·예약 등록·빌드 1회 |
| 추적 버킷 미등록·markPosted 미연결 | SNS + 공용 포스팅됨 게이트 | 운영 DB 쓰기 |
| 한도 연결 순서 | SNS(R4 코드 확인) | 없음(읽기) |
