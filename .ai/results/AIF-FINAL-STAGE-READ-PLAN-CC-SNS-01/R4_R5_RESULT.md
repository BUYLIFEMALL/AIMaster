# R4(코드 대조) + R5(15항목 실행 순서) — 원본 저장 (읽기만, CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_7675baa4c583` (taskId AIF-FINAL-STAGE-R4-R5-READ). HEAD 코드·운영 함수 정의만. 운영 쓰기·환경변수·실제 URL 서명·회원 자료·모델 호출·활성화 0.

## R4. HEAD 코드 대조
| 대상 | 코드 위치 | 상태 |
|---|---|---|
| 삭제 예약 `claim_delete` | `src/lib/assets/retention.ts:293` | 정리 실행자 안에서만 호출 |
| ready → 만료 전이 | `aif_asset_expire` 호출 `retention.ts:304·458`, 확인 `aif_asset_delete_verify` `:274` | 연결됨(DB 함수 운영 적용·본문 일치, R1·R3) |
| 포스팅 표시 `markPosted` | aif `src`에서 `markPosted`·`member_posted_assets` 0건 | **미연결** |
| 한도 판정 | `src/lib/assets/store.ts:115` `aif_asset_precheck` → `:169` `aif_asset_reserve`; 운영 두 함수 모두 내부에서 `aif_asset_quota_snapshot`(중앙 정책·사용량) 호출 | 연결됨(SQL 측) |
| 화면 표시 | `src/components/InfluencerStudio.tsx:554·649·700` 원본 저장 결과 안내(`assetSaved`), `clientFlow.ts:283` | 있음(W01v) |
| 응답 크기(G5) | `clientFlow.ts:39` `GENERATION_JSON_MAX_BYTES=4_500_000`, 서명 URL로 결과 받기 `:369·406`, 대기 `RESULT_WAIT_MS=60_000` | 저장 ON일 때의 경로 있음 |
| 업로드 중단 신호 | `store.ts`에 `signal`·`AbortSignal` 0건 | **없음**(차단 아님) |
| 참고 이미지 자산 id | `src/lib/assets/generations.ts`(ref.assetId 19곳)·`api/aif/generations/route.ts` | 있음 |
| 히스토리 ↔ 자산 | `src/app/api/history/route.ts`에 asset 연결 0 | **없음**(후속) |
| 30일 일반 회원 정리 실행 | `api/aif/assets/cleanup/route.ts` + `retention.ts` 있음, 모드 off·`vercel.json` crons 미등록 | **비가동** |
| 낡은 주석 | `retention.ts:6` 「DB 함수는 미적용 초안」 — 실제는 운영 적용 | 문서 손질 필요(동작 무관) |

## R5. §14-B 15항목 현재 상태
| # | 항목 | 상태 | 남은 일 | 승인 | 담당 |
|---|---|---|---|---|---|
| 1 | migration 표2·함수 | ✅ 운영 적용(R1), 본문 15/15(R3) | — | — | — |
| 2 | 버킷 `aif-assets` | ✅ 비공개·20MB·MIME 5 | — | — | — |
| 3 | 함수 소유·GRANT·objects 권한 | ✅ 카탈로그(R3) / 실동작 미검증 | 모의·시험 계정 실측 | 모의 무료 | SNS·검수 |
| 4 | 중앙 측정·정책 합산 | ✅ SQL(측정 자동 합산, precheck·reserve→quota_snapshot) / 실측 미검증 | 시험 계정 실측 | ON 뒤 | SNS |
| 5 | 실제 업로드·서명 URL 통합 | ❌ | 시험 계정 한정 ON 실측 | **주인님+Master** | SNS |
| 6 | 일반 회원 30일 정리 실행자 | 🟡 코드 있음·비가동 | crons 등록·`CRON_SECRET` 확인·모드 전환 | **주인님+Master**(배포 1회) | SNS |
| 7 | `retention_exempt` 제외 | ✅ 코드(`loadRetentionExemptIdsStrict`·`listReady` 조건) | 모의 확인 | — | SNS |
| 8 | ready → 만료 전이 | ✅ `aif_asset_expire` 적용·연결 | 모의 확인 | — | SNS |
| 9 | unknown 복구·고아 정리 | 🟡 `missing_scan`·`mark_missing`·`stuck_summary` 적용·연결, 사람 확인 경로 없음 | 운영 중 요약 확인 절차 | — | SNS |
| 10 | 포스팅 표시·추적 버킷 | ❌ 코드 0·추적 등록 0(R2: 연장 회원 미발행 원본에 긴 기간 적용) | `markPosted` 연결 + `storage_posting_tracked_buckets` 등록 | **운영 DB 쓰기** | SNS + 공용 포스팅됨 게이트(Master 순번 대기) |
| 11 | G5 응답 4.5MB | ✅ 저장 ON 경로(서명 URL) 있음 | ON 실측 | ON 뒤 | SNS |
| 12 | 화면 `assetSaved`·안내 | ✅ W01v | 화면 검수 | — | 검수 |
| 13 | 업로드 중단 신호 | ❌(차단 아님) | `store.ts`에 signal 전달 | — | SNS |
| 14 | 원본 PLAN 보완 병합 | 미확인(문서) | Master 등록 | — | Master |
| 15 | 히스토리↔자산 / 참고 자산 id | 🟡 참고 자산 ✅, 히스토리 ❌ | 후속 | — | SNS |

## 의존 순서(제안)
1. **모의 검수(무료)** — #3·#7·#8·타 회원 조회 404·한도: 격리 PG(기존 `tests/sql` D2-IT 방식, 커밋 fec7fe017) + 가짜 저장소로 `store.ts`→precheck/reserve, `read.ts` 타 회원 404, `retention.ts` 일반/연장/관리자 3종 회원 정리 1회전. 범위: 시험 코드만, 제품 코드·운영 0, 윈도우 Docker.
2. **#13 신호 전달 + `retention.ts:6` 주석 정정**(코드, 격리 후보).
3. **#10 포스팅 표시** — 공용 「포스팅됨」 게이트(c4fbe1397·92407f6a3) 순번과 함께 추적 버킷 등록(운영 쓰기 승인).
4. **시험 계정 한정 ON** — 지금 `AIF_ASSETS_MODE`는 서버 상수 `"off"`라 회원 범위 켜기가 불가 → 「시험 계정만 shadow」 스위치 구현(코드) → 배포 1회(승인) → #4·#5·#11 실측.
5. **#6 정리 예약 등록**(같은 배포 또는 다음 배포, `CRON_SECRET` 확인) → 시험 계정 자료로 한 바퀴 관찰.
6. **일반 회원 ON** — 1~5 증거 뒤 주인님 승인.
