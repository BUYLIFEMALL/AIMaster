# R1 — 원본 저장(aif-assets) 운영 메타데이터 대조 (읽기만, CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_04dcf8f59731` (taskId AIF-FINAL-STAGE-R1-READ). 운영 DB(ref `esgxyikcnnvmlhygjkth`) 카탈로그·메타데이터만 조회. 회원 데이터·행 내용·운영 쓰기·업로드·실호출·저장 활성화 0.

## 1. 결론
- **표·함수·버킷은 이미 운영에 있다**(2026-11-18 적용). 계획서가 근거로 쓴 W00 §14-B 1·2행(「미적용」「미생성」)은 낡은 기록이고, 같은 문서 §14-L(2705~2710행)에 적용 기록이 있다 — 제 계획서 R1 전제를 정정.
- 따라서 ON을 막는 것은 「구조 적용」이 아니라 **일반 회원 30일 정리 실행자(예약 0건)·권한 실측·저장소 통합 확인**이다(R2~R4에서 확인).

## 2. 확인한 식별자
| 종류 | 운영 상태 | 저장소 근거 |
|---|---|---|
| 적용 기록 | `20261118151232 aif_assets_a1` · `20261118151316 aif_assets_p2_missing` · `20261118151339 aif_assets_p3_summary` · `20261118153026 aif_assets_grants_fix` · `20261118153054 aif_assets_bucket` | `ai-influencer-studio/supabase/migrations/2026111{8,9}*_aif_assets_*.sql` 5개(a1 HEAD blob = `85eb99ea7`, 커밋 79c222710) |
| 표 | `public.aif_assets`·`public.aif_asset_deletions` — RLS 켜짐(강제 아님), 소유 postgres | a1 |
| 표 권한 | `aif_assets`: service_role 전체, authenticated **SELECT만**(grants_fix 반영) / `aif_asset_deletions`: service_role만 | grants_fix |
| 정책 | `aif_assets_select_own_ready`: SELECT, authenticated, `auth.uid() = user_id and state = 'ready'` | a1 |
| 함수 15개 | 모두 소유 postgres, 실행 권한 postgres·service_role만, `search_path=""`, `meta_size`만 security invoker·나머지 security definer | a1 11개(meta_size·usage_estimate·precheck·reserve·finalize·reconcile·abort_local·claim_delete·delete_mark·expire·delete_verify) + p2 2개(missing_scan·mark_missing) + p3 1개(stuck_summary) + **`aif_asset_quota_snapshot`은 D2 `aif_quota_state_d2`(11-25 적용, 커밋 bd61c43dc)** → 저장소 14 + D2 1 = 15, 출처 불명 0 |
| 버킷 | `aif-assets` 비공개, 20,971,520바이트, MIME png·jpeg·webp·heic·heif, 생성 2026-11-18T15:30:54Z | bucket 마이그레이션 |
| 저장소 정책 | `storage` 스키마에 `aif-assets` 언급 정책 **0건**(회원 직접 접근 없음, 서버 서명 URL 전제) | 설계대로 |
| 예약 작업 | `cron.job`에 `aif_asset` 명령 **0건** — 30일 정리 실행자 미등록 | §14-B 6 차단 그대로 |

## 3. 미확인(이번 범위 밖, 다음 단계)
- 함수 본문이 저장소 blob과 같은지(본문 해시 대조) — R3에서
- 기본 권한(default privileges)·`storage.objects` 실제 RLS 동작·서명 URL 발급 경로 — R3
- 중앙 `member_storage_measure`·`member_storage_policy`·`member_storage_expired_files`가 `aif-assets`를 합산·정리하는지 — R2
- 행·객체 수(회원 데이터라 이번엔 세지 않음; W00 §14-L 기록은 「행 0·객체 0」)

## 4. 이전 보고 정정
- 「`aif_video_member_lease_holds`가 운영에 없어 영상 회원 점유 스위치를 켜기 전 함수 추가 필요」(오늘 앞선 상태 보고·역할 파일) → **틀림.** 운영에 `aif_video_member_lease_acquire`·`_holds`·`_release` 3개가 있고 적용 기록 `20261127110030 aif_gallery_video_member_lease_supabase_fixed_20261127`. 스위치 `AIF_VIDEO_MEMBER_LEASE` 켜기 전 남은 것은 환경변수 변경 승인과 켠 뒤 확인뿐(함수 추가 불필요).
