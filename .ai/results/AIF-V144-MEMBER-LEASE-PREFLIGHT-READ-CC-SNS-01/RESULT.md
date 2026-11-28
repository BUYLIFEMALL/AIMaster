# AIF v1.44 영상 회원 점유(member lease) 사전 읽기 점검 — CC-SNS-01 (2026-11-29)

배정: Codex-master `msg_8beaf02e3d08` AIF-V144-MEMBER-LEASE-PREFLIGHT-READ. **읽기만** — 운영 SQL 쓰기·스위치 설정·재빌드·push·실제 삭제 0. 운영 ref `esgxyikcnnvmlhygjkth`(AIMaster), select 3회.

## 1. 결론

- **함수 세 개(acquire·release·holds)는 운영에 이미 있다.** 11-28 배포 준비 기록(`AIF-V144-SCOPED-RELEASE-READINESS` §3)과 제 11-29 기록(`de2cfc5a9`, Master 보고 `msg_ced7623c02da`)의 「`aif_video_member_lease_holds`는 운영에 없음 — 켜기 전 함수 추가 필요」는 **틀렸다**. 정정한다. 함수 추가는 필요 없다.
- 운영 객체는 저장소 고정판 `supabase/migrations/20261127110030_aif_gallery_video_member_lease_supabase_fixed.sql`과 **본문·권한·소유자까지 같다**.
- 스위치 `AIF_VIDEO_MEMBER_LEASE`를 켜는 데 남은 선행 조건은 DB가 아니라 **오래 남은 점유를 푸는 방법**(아래 §4)과 화면 검수다.

## 2. 저장소 쪽 근거

| 항목 | 값 |
|---|---|
| 고정판 SQL | `20261127110030_…_supabase_fixed.sql` 59줄, sha256 `70b2ef6c515f9b8e702601af12fd0a39bb752cb1a6bf970fc8b81990735caabe`, 기록 커밋 `9424b2f7f` |
| 원 후보 SQL | `tests/sql/candidates/gallery_video_member_lease_candidate.sql` 52줄, sha256 `57e15935aac305b6c7759246d99bef0959ab862d2fe433cd9434e9908418e52a` (차이 = Supabase 비슈퍼유저용 임시 권한 4줄과 begin/commit) |
| 코드 호출 | `src/app/api/video-ai/route.ts` 37~41행 — `AIF_VIDEO_MEMBER_LEASE === "1"`일 때만 acquire·release·holds를 `admin.rpc`로 부름, 인자 `p_member`(로그인 회원)·`p_video`·`p_token`(acquire/release만) |
| 선행 | 갤러리 보호 `20261127110006`(스키마 `aif_private`, 역할 `aif_gallery_gate_owner`) 먼저 |

## 3. 운영 읽기 결과

| 항목 | 운영 | 고정판과 |
|---|---|---|
| 적용 이력 | `20261127110006` `aif_gallery_delete_gate_supabase_fixed_20261127`, `20261127110030` `aif_gallery_video_member_lease_supabase_fixed_20261127` | 같음 |
| `aif_private.video_member_leases` | 열 `member_id uuid`(기본 키)·`video_id uuid`·`holder_token uuid`·`acquired_at timestamptz`, RLS 켬, 0행, anon·authenticated·service_role 표 직접 읽기 없음 | 같음 |
| `aif_video_member_lease_acquire(p_member, p_video, p_token)` | boolean, volatile, SECURITY DEFINER, `search_path=''`, 소유 `aif_gallery_gate_owner` | 본문 같음 |
| `aif_video_member_lease_release(p_member, p_video, p_token)` | 위와 같음 | 본문 같음 |
| `aif_video_member_lease_holds(p_member, p_video)` | boolean, **stable**, 나머지 같음 | 본문 같음 |
| 실행 권한(세 함수) | service_role만 true, anon·authenticated·PUBLIC false | 같음 |

## 4. 켤 때 영향과 위험

- **동작**: 회원당 점유 1개(`on conflict (member_id) do nothing`) → 켜면 회원 한 명이 동시에 AI 영상 하나만 시작한다. 점유 중이면 새 시작은 「대기」(`workPending`), 같은 영상 삭제도 `holds`가 true면 대기(`aiVideo.ts` 474행).
- **풀리는 때**: 시작 직후 실패(busy·stale·closed·deleted·missing)면 바로 풀고(161~163행), 그 밖에는 **조회에서 완료/실패가 확인될 때만** 푼다(188~193행).
- ⚠️ **오래 남은 점유를 푸는 장치가 없다**: `acquired_at`을 쓰는 코드·정리 작업이 0이다. 회원이 결과 확인 전에 떠나거나 작업이 끝나지 않으면 점유가 계속 남아, 그 회원은 새 영상을 시작하지 못하고 그 영상을 지우지도 못한다. 풀려면 운영 SQL로 그 행을 지워야 한다 → **켜기 전에 시간 기준 자동 해제(예: N분 지난 점유는 무시하거나 지움) 결정·구현이 선행 조건**으로 보인다(설계 결정은 Master).
- 풀기 호출이 실패하면 영상은 저장되고 503 「다음 작업을 시작할 수 있는지 확인하지 못했습니다」를 돌려준다(193행) — 같은 위험으로 이어진다.

## 5. 되돌리기와 배포 후보 분리

- **되돌리기**: 스위치를 끄면(환경변수 제거 + 재배포) 코드가 점유 함수를 부르지 않는다. 표에 남은 행은 영향이 없다. DB 객체를 지울 필요는 없다(지우면 다시 켤 때 재적용이 필요).
- **배포 후보에서 분리할 것**: DB는 이미 적용돼 있어 분리할 SQL이 없다. 켜는 일은 **환경변수 등록 + 빌드 1회**이고, 위 §4의 자동 해제가 들어가면 그 코드가 별도 묶음이다. 다음 배포 묶음(`c4fe2fa20`·틱톡 닫힌 경로·User-Agent)과 섞지 않고 따로 판정하는 것이 맞다.
- 운영 Vercel 환경변수 `AIF_VIDEO_MEMBER_LEASE` 없음(꺼짐)은 11-28 준비 기록 §3을 재사용했다 — 이번에 다시 읽지 않음.

## 6. 하지 않은 것

운영 SQL 쓰기, 스위치·환경변수 변경, 빌드·배포, push, 실제 삭제, 유료 호출 — 모두 0.
