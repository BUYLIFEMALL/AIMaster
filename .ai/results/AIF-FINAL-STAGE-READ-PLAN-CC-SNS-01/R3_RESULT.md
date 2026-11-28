# R3 — 권한·정의 대조 (읽기만, CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_fd935a12c571` (taskId AIF-FINAL-STAGE-R3-READ). 운영 카탈로그(함수 본문 지문·소유자·ACL·default privileges·`storage.objects` 정책)와 Git 정의·코드만. 서명 URL 생성·회원 행/객체·키·로그인·운영 변경·예약·빌드·활성화 0.

## 1. 함수 정의 = Git
- 운영 함수 15개 본문 md5(줄바꿈 LF 기준)를 `ai-influencer-studio/supabase/migrations/*.sql`(HEAD)의 **파일 순서상 마지막 정의**와 대조 → **15/15 같음**(스크립트: 각 `create or replace function public.aif_asset_*`의 달러 인용 본문).
  - a1(`20261118120000`, blob `85eb99ea7`): abort_local·claim_delete·delete_mark·delete_verify·expire·finalize·meta_size·reconcile
  - p2(`20261118130000`): mark_missing·missing_scan / p3(`20261118140000`): stuck_summary
  - D2(`20261125175534_aif_quota_state_d2`)가 다시 정의: precheck·reserve·usage_estimate·quota_snapshot
- 소유 postgres, EXECUTE는 postgres·service_role만, `search_path=""`(meta_size만 invoker·immutable).

## 2. 기본 권한(default privileges) — 주의 1건
- `public`·`storage` 스키마의 postgres·supabase_admin 기본 권한은 **새로 만드는 함수에 anon·authenticated EXECUTE, 새 표에 anon·authenticated 전체 권한**을 준다(Supabase 기본값).
- 지금 aif 함수·표는 마이그레이션의 명시적 revoke/grant로 막혀 있음(R1 확인). **위험은 앞으로의 변경**: `drop function` 후 재생성하거나 새 함수·표를 추가하면서 revoke를 빠뜨리면 기본값이 그대로 열린다. `create or replace`는 기존 ACL 유지.
- 검수 환경에서만 입증 가능: 새 함수 생성 → ACL에 anon/authenticated가 붙는지(격리 PG). 운영 영향 없음.

## 3. storage.objects 정책
- `aif-assets`를 조건으로 쓰는 정책 0 → anon·authenticated는 이 버킷 객체를 읽기·쓰기 불가, service_role(서버)만 접근.
- 전체 버킷에 걸린 정책은 `nba_private_photos_server_only` 하나뿐이고 **RESTRICTIVE**(`bucket_id <> 'nba-private-photos'`) → 다른 버킷을 열지 않음. aif에 영향 없음.

## 4. 서명 URL 코드 경계(HEAD)
- 발급처: `src/lib/assets/read.ts`(조회, `GET /api/aif/assets/[id]`)·`src/lib/assets/generations.ts`(생성 결과) — 둘 다 관리자 클라이언트 `admin.storage.from(ASSET_BUCKET).createSignedUrl(path, SIGNED_URL_TTL_SECONDS)`.
- 순서: `checkProgramAccessApi` → 모드 off면 404(자산 DB·저장소 호출 0, `AIF_ASSETS_MODE = "off"` `src/lib/assets/generation.ts:10`) → 본인 행(id + user_id 둘 다 조건) → 경로 파싱으로 userId·assetId·kind 재확인 → `validSignedUrl`로 같은 버킷·경로인지 검증 → `Cache-Control: no-store`, path·user_id·오류 원문 비노출.
- 버킷 사용 파일 9개: `api/aif/assets/[id]`·`assets`·`cleanup`, `api/aif/generations`, `api/generate-image`, `lib/assets/{generations,paths,read,retention}.ts`.

## 5. 불일치·승인 필요
| 구분 | 내용 | 필요 |
|---|---|---|
| 불일치 | 없음(본문 15/15, 권한·정책 설계대로) | — |
| 검수 환경에서만 입증 | 기본 권한이 새 객체에 anon/authenticated를 붙이는지 / 서명 URL 실제 형식·만료(SDK 응답 모양) / 회원 B가 회원 A 자산 id로 조회 시 404 | 격리 PG + 모의 저장소(무료) 또는 시험 계정 ON 뒤 실측(ON 승인) |
| 승인 필요 | 실제 서명 URL·업로드 확인은 모드 ON 필요 → 시험 계정 한정 ON부터(운영 환경변수/상수 변경 + 배포 1회) | 주인님 승인 + Master 순번 |
| 운영 방침 제안 | 이후 aif 마이그레이션은 함수·표마다 `revoke all … from public, anon, authenticated` 명시를 점검 항목에 추가 | Master 판단 |
