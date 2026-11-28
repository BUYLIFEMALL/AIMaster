# AI 인플루언서 v1.44 최소 묶음 — 운영 기존 자료 호환 합성 시험 (CC-SNS-01, 2026-11-28)

배정: Codex-master msg_94957ae52148. 시험 자료만 작성. 틱톡·Persona·스위치·실제 데이터·삭제·DB·빌드/배포 0. 다음 독립 검수 Codex-mactest.

## 확정 후보
- 기준 v1.43 앱 트리 `07ef6227` → 직전 후보 `aa4fadfc`(19파일) + 새 시험 1개 = **`f79b0926db4b0fc925e3850069b9e1641d4f00c8`**
- 새 파일 `tests/galleryDeleteLegacyCompat.test.mjs` blob `8fd1c29b5336e79666863525e3cae74f7e96ecba`(사본 `galleryDeleteLegacyCompat.test.mjs.txt`)
- 패치 `aif_v144_scoped_v2.patch` sha256 `229a2c68f431bdcc82cf9bc6c9c79df45d6713d88c9bfc8f029a6c0bb3c8e3ad`(20파일), `07ef6227`에 apply --cached로 같은 트리 재현
- 프로그램 코드(src) 변경 0 — 영상 상태 문제는 없어서 최소 수정 제안 없음

## 가짜 DB 게이트
운영 `public.aif_gallery_step` 본문(select로 읽음)을 그대로 옮김: observe(absent → revision −1) · begin_delete(무기록이면 aif_history 경로 엄격 검사 후 행 생성, 영상은 상태 없으면 missing·만드는 중이면 running) · claim_remove · remove_confirmed/uncertain · finish(사진 aif_history 행, 영상 member_assets aif_videos 행 삭제).

## 시험 13개 (모두 통과)
| 묶음 | 확인 |
|---|---|
| 기존 사진 단건 | 게이트 기록 없는 사진 1장 삭제 → 기록 생성·원본+작은 사진·DB 행 삭제, 다른 사진 그대로, 호출 순서 observe→begin_delete→claim_remove→remove_confirmed→finish, 영상 상태 안 넘김 · png/webp · 두 번 지워도 200 · 없는 사진 200·removed 0·기록 0 |
| 기존 영상 단건 | 기록 파일 state=done → begin_delete에 `p_video_state="done"` 전달(비지 않음)·파일 3개·member_assets 행 삭제 · failed/unknown 삭제 · starting/running 409·그대로 · 기록 파일 없음 404 · 깨진 상태 502·게이트 기록 0 |
| 503 이어 하기 | 20장: 1회차 16장·503·nextAfter=16번째 → 2회차 4장·200 · 5장은 한 번에 200 · 잘못된 커서·개별 id+커서 400 · 저장소 실패만 남으면 503에 nextAfter 없음(DB 행 유지) |
| 스위치 꺼짐 | memberLease 없으면 점유 인자 없이 삭제 · 켜진 대조에서는 holds만 호출(운영에 holds 없음 → 켜기 전 함수 추가 필요) · 라우트 소스에서 점유 함수 3개가 `AIF_VIDEO_MEMBER_LEASE === "1"` 분기 안에만 한 번씩 |

## 변형 검증 (시험이 잡는지)
| 변형 | 실패 수 |
|---|---|
| 영상 삭제에서 `p_video_state` 빼기 | 5 |
| 전체 삭제 응답에서 `nextAfter` 빼기 | 1 |
| 점유 연결을 스위치 밖으로(`true ?`) | 1 |
| 사진 삭제 경로에서 원본 빼기 | 2 |
복원 후 4파일 모두 후보 블롭과 같음(디스크는 CRLF, LF 정규화 시 동일).

## 전체 시험
- 후보 v2 + 형제 기준 파일: 1회차 1257 중 1 실패(`assetRetention.test.mjs` 시간 예산 시험 — v1.43과 동일한 미변경 파일, 단독 5회 0 실패) → 재실행 **1257/1257**. tsc 0.

## 증거
`logs/compat-test.txt`, `logs/mut-*.txt`(4), `logs/full-test.txt`(1회차), `logs/full-test-rerun.txt`, `logs/tsc.txt`, 패치·시험 사본. 공유 폴더 변경 0, 정션 해제.
