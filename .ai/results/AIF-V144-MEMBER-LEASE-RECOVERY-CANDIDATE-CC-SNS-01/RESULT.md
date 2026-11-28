# AIF 영상 회원 점유 해제 복구 — 격리 후보 (CC-SNS-01, 2026-11-29)

배정: Codex-master `msg_fadb396e8b35` AIF-V144-MEMBER-LEASE-RECOVERY-CANDIDATE, 독립 검수 CX-QA-01. 설계 근거 `AIF-V144-MEMBER-LEASE-RECOVERY-DESIGN-CC-SNS-01`(21b7f1b8c).
**격리 후보만** — 공유 작업 폴더 반영·SQL·운영·빌드·환경설정·스위치 변경 0. 스위치 `AIF_VIDEO_MEMBER_LEASE` 꺼짐 유지.

## 1. 기준과 후보

| 항목 | 값 |
|---|---|
| 기준 HEAD | `634f6b76eb43613b7cedeebca825d5806c27458b` |
| 격리 위치 | `D:\PDS\_tmp\aif-lease-recovery`(git archive, `node_modules` 정션) — 제출 뒤 정리 |
| `src/lib/video/aiVideo.ts` | 기준 blob `d3f91810e82172965e7f6b7254e76ea9aff7725c` → 후보 blob **`b0b7a0418063bfc9837d7f5965ddd747d61a83cf`**(LF, sha256 `fa50cffda4ac62e1e8a7d058858fa4f33b6664a4f7fdd3927f042500f4407025`), +9 −1 |
| `tests/aiVideo.test.mjs` | 기준 blob `5c9c10e3e071fae3a344974b63549b611872b6f0` → 후보 blob **`ad303b2b266a06fb641e9a1ecb9697166f159493`**(sha256 `b9ab60cec87eab0d3e13d3d8f44af82ddf84bfc1258892c619abfb108b6b8bfc`), +164 −0 |
| `src/app/api/video-ai/route.ts` | **변경 없음**(blob `8c320d80f211b075aa2a9819a59212a3b607aab5` 그대로) — 기존 `check` 동작과 lease 연결로 충분 |
| 패치 | `aif_member_lease_recovery.patch` 194줄, sha256 `e7d2b41f2eb80667bd345fa721420e6f766ea8f5e6e654931a3ac371664f5078` — 기준 blob 두 개에 `git apply -p1`하면 후보와 바이트까지 같음(확인함) |

주의: 이 PC는 `core.autocrlf=true`라 `git archive`가 CRLF로 풀었다. 후보 `aiVideo.ts`는 LF로 되돌려 지문을 냈다(blob은 같음).

## 2. 바뀐 동작 (`checkVideoRecord`만, 회원 점유 켜짐일 때만)

1. **끝난 기록의 해제 재시도**: 기록이 `done`/`failed`이고 `memberLeaseToken`이 있으면, 명시 조회(`action: "check"`) 때 같은 토큰으로 다시 해제를 요청한다(`releaseAfterConfirmation` → 기존 `withVideoWrite` 끝의 게이트 확인 + `release`). 이미 풀렸거나 다른 토큰이면 `release`가 false → 정상 200(멱등).
2. **확인 불가(`unknown`) + 업체 작업 번호(job) 있음**: 명시 조회에서 업체에 요금 없는 조회(`check`)를 한다. 완성 → 기존 `saveMp4`·`finish(done)`로 해제 / 못 만듦(`input`·`empty`) → `finish(failed)`로 해제 / 아직 만드는 중·조회 오류 → `unknown` 그대로, 점유 유지.
3. **바뀌지 않음**: job 없는 `unknown`은 업체 조회 0·점유 유지. `submit` 재호출 0. 목록(`listVideos`)은 자동 조회·쓰기 없음(손대지 않음). 회원 해제 버튼·시간 기준 해제 없음. 스위치 꺼짐이면 `unknown` 조회 안 함(기존 그대로).

## 3. 합성 검증 (요금 0)

가짜 게이트(`aif_gallery_step` 영상 단계: observe·claim_write·write_confirmed/uncertain, 토큰·revision 검사)와 가짜 점유(acquire는 회원당 1개, release는 영상·토큰이 모두 같을 때만, holds)를 운영 SQL 동작대로 만들어 9개 시험을 더했다. **먼저 실패 확인**: 새 동작 4개가 기대대로 실패(unknown 유지·조회 0회·해제 안 됨), 보호 시험 5개는 기존 동작이라 통과 → 구현 뒤 전부 통과.

| 시험 | 결과 |
|---|---|
| unknown+job, 업체 완성 → done·mp4 저장·해제, submit 1회 | 통과 |
| unknown+job, 업체 만드는 중 → unknown·점유 유지, 조회 1회 | 통과 |
| unknown+job, 업체 못 만듦 → failed·해제 | 통과 |
| job 없는 unknown → 조회 0·unknown·점유 유지 | 통과 |
| 해제 실패(503) 뒤 다음 조회 재시도 → 해제, 세 번째는 false·200(멱등), release 3회 | 통과 |
| 늦은 조회(예전 영상 토큰) → 다음 영상(ID2) 점유 그대로 | 통과 |
| 다른 회원 조회 → 404, 점유·업체 조회 0 | 통과 |
| 점유 중 삭제 409 / 해제 뒤 점유 가드 통과 | 통과 |
| 스위치 꺼짐: unknown 조회 안 함(기존 동작) | 통과 |

| 검사 | 결과 |
|---|---|
| `node --test tests/aiVideo.test.mjs`(격리) | **42/42**(기존 33 + 새 9) |
| `tsc --noEmit`(격리) | **0** |
| 전체 `node --test tests/*.test.mjs`(격리) | 1272 중 1264 통과, **8 실패 = 격리 사본에 없는 다른 프로그램 기준 파일과 바이트 비교하는 기존 시험**(블로그 규약·콜백 주소·nanoBanana·영상 기준 사본·모델 선택표·textModel(s)). 11-28 준비 기록에 적힌 같은 8건이며 영상·점유 시험이 아님 |

## 4. 남은 판단 (Master)

- 독립 검수 CX-QA-01: 패치를 기준 HEAD blob에 적용 → 위 시험 재현.
- 운영 영향: 스위치가 꺼져 있으면 동작 변화 0(새 분기는 모두 `d.memberLease` 조건). 켤 때는 이 후보 반영 + 빌드 1회 + 환경변수 — 다음 배포 묶음과 분리.
- 범위 밖으로 남긴 것: job 없는 unknown의 회원 확인 해제, 실패한 해제를 목록에서 자동 재시도, 화면 안내 문구.

## 5. 하지 않은 것

공유 작업 폴더 코드 변경, SQL, 운영 조회·쓰기, 스위치·환경변수, 빌드·배포, push, 실제 삭제, 유료 호출 — 모두 0.
