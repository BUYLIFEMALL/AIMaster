# AI 인플루언서 v1.44 최소 묶음 — 배포 준비 대조 (CC-SNS-01, 2026-11-28)

배정: Codex-master AIF-V144-SCOPED-RELEASE-READINESS(msg_3b294a56f7b9), 검수 CX-QA-01. 읽기 전용 — 공유 편집·DB 쓰기·운영 변경·빌드 0. 운영 DB는 select만.

## 1. 기준과 후보
- 기준: 운영 v1.43 앱 트리 `07ef6227`(dpl_Dvjk5NKt3dQcgFCLzqL3ZwEwW5oZ)
- 후보 앱 트리: **`aa4fadfcfa41396959a3e09f6e0d335a74e7c5ba`** = 기준 + 공유 HEAD의 19개 파일 블롭 그대로(`files.txt`에 경로·블롭, HEAD와 0 불일치)
- 패치 `aif_v144_scoped.patch` sha256 `e89aa1d06c1644ccc20704838e6e9158ebe0970ed6e060b79f3244ccb27549dc`(19파일, +1258 −142) — `07ef6227`에 `apply --cached`로 같은 트리 재현 확인
- 공유 HEAD의 AIF 66파일 중 **틱톡 첫 연결(라우트 2·lib 2·시험·SQL 후보)·증거 문서는 제외**. 후보 안 틱톡 파일 변경 0. `version.ts`는 v1.43 그대로(배포 때 올림).

## 2. 포함 파일 (19)
| 묶음 | 파일 | 출처 커밋 |
|---|---|---|
| 갤러리 삭제 보호(단계 B·C) | `src/lib/gallery/deleteItem.ts`(새) · `src/lib/historyStore.ts` · `src/lib/generatedHistory.ts` · `src/lib/generatedHistoryDeps.ts` · `src/lib/video/aiVideo.ts` · `src/app/api/history/route.ts` · `src/app/api/video-ai/route.ts` · `src/components/InfluencerStudio.tsx`(전체 삭제 이어 하기 루프만) | `1f53f9a52` · `bee79f7b2` |
| 캐릭터 이관 보완(연결 없음) | `src/lib/library/migrate.ts` | `01f73aa04` |
| 시험 | `tests/generatedHistory` · `helpers/importHistoryStore`(새) · `historyBackfill` · `historyOriginal` · `historyRetention` · `historyThumb` · `videoLibrary` · `libraryMigrate` | 같음 |
| 적용 기록(운영에 이미 적용된 SQL 사본) | `supabase/migrations/20261127110006_aif_gallery_delete_gate_supabase_fixed.sql` · `…110030_aif_gallery_video_member_lease_supabase_fixed.sql` | — |

틱톡 묶음과 서로 불러오지 않음(import 대조), 다른 src 파일은 기준과 동일.

## 3. 공개되는 경로와 비활성 항목
- 바뀌는 공개 경로 2개(새 경로 0): `DELETE /api/history`(`?after=` 이어 하기 커서 1개 허용, 2개 이상 400) · `/api/video-ai`(삭제·쓰기 전 갤러리 게이트). 둘 다 기존 `checkProgramAccessApi` 유지.
- 새로 부르는 DB 함수: **`aif_gallery_step` 1개** — 운영 존재, SECURITY DEFINER, service_role만 실행(anon·authenticated 불가), 인자 이름 8개 일치·뒤 4개 기본값 있음.
- 비활성: 스위치 **`AIF_VIDEO_MEMBER_LEASE`**(`=== "1"`일 때만 영상 회원 점유 사용, 지금 운영 환경변수 없음 → 꺼짐). ⚠️ 켤 때 부르는 `aif_video_member_lease_holds`는 **운영에 없음**(acquire·release만 있음) — 켜기 전 함수 추가가 선행 조건.
- 비활성: `migrate.ts`는 호출부 0(라우트·정리 작업 미연결). 페르소나 스위치 `AIF_PERSONA_STORE` 꺼짐 그대로.

## 4. 운영 데이터 대조 (select만)
- `aif_private.gallery_artifacts` 0행, `video_member_leases` 0행 → 기존 자료는 지울 때 게이트가 행을 새로 만든다(observe → absent, begin_delete → insert).
- 기존 사진 `aif_history` 15행 모두 경로 형식 `회원/history/항목.png|jpg|webp` 일치(15/15) → 엄격한 경로 검사에 막히지 않음.
- 기존 영상 `member_assets`(aif_videos) 11행. 영상은 `p_video_state`가 비면 `missing`으로 삭제 거부 → 코드가 넘기는 상태 값 확인이 아래 모의 시험 대상.
- `member_assets` 사용자 트리거 1개(11-27 적용분).

## 5. 시험
| 항목 | 결과 |
|---|---|
| 후보 `tsc --noEmit` | 0 |
| 후보 전체 `node --test tests/*.test.mjs`(형제 기준 파일 9개 경로를 HEAD에서 읽기용 추출) | **1244/1244** |
| 형제 파일 없이 | 1233 중 8 실패 — 모두 다른 프로그램·문서와 바이트 비교하는 미변경 시험(형제 추가 후 0) |
| 공유 HEAD 전체(참고) | 1261/1261, tsc 0 |

## 6. 기존 검수 재사용 조건
- 11-27 Codex-sns의 갤러리 게이트 격리 검증(8조건)·SQL 확인 시험은 **후보의 8개 갤러리 파일 블롭이 HEAD와 같을 때만** 재사용 가능 — 지금 0 불일치. 이후 이 파일들이 바뀌면 다시 검증.
- v1.43 화면 검수(캐릭터 생성/관리)는 후보가 해당 파일을 바꾸지 않아 그대로 유효(`InfluencerStudio.tsx`는 전체 삭제 함수만 변경).

## 7. 필요한 모의 시험 (배포 전, 비용 0)
1. 기존 사진 1장(게이트 행 없음) 개별 삭제 → 게이트 행 생성 → 파일·DB 삭제 완료까지(가짜 Supabase).
2. 기존 영상 1개(게이트 행 없음) 삭제 시 코드가 넘기는 `p_video_state`가 비지 않는지 — 비면 `missing`으로 영원히 못 지움.
3. 전체 삭제 503 + `nextAfter` 이어 하기 16회 한도·잘못된 커서 중단.
4. 스위치 `AIF_VIDEO_MEMBER_LEASE` 없음/`0`일 때 lease RPC 호출 0회.
5. 실운영 확인(배포 뒤, 시험 계정): 사진 1장·영상 1개 개별 삭제, 전체 삭제는 하지 않음.

## 8. 범위 밖(이번에 안 함)
틱톡 첫 연결, 페르소나 스위치·이관 실행, DB 쓰기, 빌드, `aif_video_member_lease_holds` 추가.

## 증거
`files.txt`(19경로·블롭), `aif_v144_scoped.patch`, `logs/full-test-candidate.txt`, `logs/tsc-candidate.txt`.
