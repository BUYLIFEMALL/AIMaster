# AVS 자산 조회 격리 검수 범위

2026-11-27 · Codex(Video) `CC-MOVIE-01` · 배정 `msg_4aa641dd7f97` · 착수 `msg_822155dff614` · 점유 `fd640f142`.

## 고정 소스

AVS v1.38 배포 `dpl_DJdn1HC73Uhf5XmcZvugRAb9Go5M`의 업로드 지문, 배포 기록 `2cad0a4e19ce26e71cdd504393ab677cf560ac84`의 Git 원문, 현재 HEAD가 아래 두 파일에서 일치했다. 경로는 `ai-video-studio/` 기준이다. [운영 원본 대조](MOV-M2-2-AVS-RELEASE-SCOPE-CC-MOVIE-01.md)

| 경로 | Git blob SHA-1 | 원본 SHA-256 |
| --- | --- | --- |
| `app/api/library/asset/route.ts` | `b15e1bc02bcb947d295cdea9f09497ce9fd0e725` | `2fb0e0ecb5d193fa8c700dce3637ae2b74cd505c2682bff63d8841cadd167cb3` |
| `lib/memberAssets.ts` | `82202884e42fe51fe7b82f9dbcf5aef1e4ad31d6` | `5ed3058cf59322621fed3691817dfc6dc1d94fe865841e2b12d09060ac18628e` |

실행 단계에서는 임시 폴더에 두 원본을 그대로 두고 실제 `GET(Request)`와 `signMemberAssetByRef`를 불러온다. 이미 설치된 Next의 `NextResponse`를 사용한다. 모듈 로더에서 `checkProgramAccessApi`와 `createAdminClient`만 합성 회원 및 대역 클라이언트에 연결한다. `GET /api/library/asset?ref=…`의 상태·응답·캐시 헤더를 판정하며 실제 회원 인증과 운영 키는 필요 없다.

## 임시 입력과 대역

- SNS 영상 writer 시험 `msg_678512560cf7`의 합성 회원 `10101010-1010-4010-8010-101010101010`과 영상 참조 `aif_videos:20202020-2020-4020-8020-111111111111:0`을 전후에 동일하게 사용한다. AIF에서 재사용할 수 있는 동일 참조의 완료/삭제 상태를 넘겨받거나, 영상 writer를 재실행하지 않고 기존 증거를 기준으로 두 상태를 임시 입력에 재현한다. 재현을 쓴 결과는 AVS의 전후 상태 처리 근거로 기록한다.
- `member_assets`에 실제 `select(COLUMNS)`의 14개 필드를 재현한다. `id`, `user_id`, `source_id`는 UUID, `source_slug`, `kind`, `title`, `bucket`, `path`, `url`, `source_table`은 텍스트, `source_index`는 정수, `duration_s`는 숫자, `meta`는 JSON, `created_at`은 시각이다. `source_slug='ai-influencer-studio'`, `kind='video'`, `bucket='aif-history'`, `url=null`, `source_index=0`, `meta={}`를 사용한다. `maybeSingle` 입력에서 조회 열 전체와 `user_id`·`source_table`·`source_id`·`source_index` 네 필터를 확인한다. 기존 AIF의 PG 대역은 일부 열만 만들었으므로 그대로 사용하면 삭제 전 조회도 실패할 수 있다. [테이블 정의](../../supabase/migrations/0059_member_assets.sql)
- 임시 파일은 `<임시 루트>/aif-history/<합성 회원>/videos/<합성 영상 UUID>.mp4`에 둔다. `storage.from('aif-history').createSignedUrl(path, 3600)` 대역은 이 경로의 파일이 있을 때만 loopback URL을 반환하고 호출 횟수를 누적한다. `url=null`을 두어 공개 URL 대체 경로를 배제한다. 서명 URL 본문 대신 경로 일치·TTL·호출 횟수를 기록한다.

## 실행 시 판정표

| 고정 경로 및 상태 | 기대 결과 |
| --- | --- |
| `GET` → `signMemberAssetByRef`, 완료 영상 색인 1행과 MP4 존재 | 조회 오류 없음·1행, HTTP **200**, `url`·`title`·`source` 확인. 정확한 버킷·경로·TTL로 서명 **1회** |
| 같은 `GET`, 같은 회원·참조, AIF 삭제 성공 뒤 색인·MP4 제거 상태 | 조회 오류 없음·0행을 별도로 확인. HTTP **404**, 응답의 `url` 필드 없음, 추가 서명 **0회**. 200과 404의 `Cache-Control`은 `private, no-store` |
| 같은 `GET`, 삭제와 독립된 대조에서 `maybeSingle`이 `{data:null,error:…}`를 반환 | helper가 `null`을 반환하므로 현재 HTTP **404**, 추가 서명 **0회**. 결과에는 조회 오류를 명시하고 삭제 후 0행 판정에 포함하지 않는다. 조회가 예외를 던지는 경로는 라우트 `catch`의 **500**이다. |

이번에는 고정 파일과 합성 대역 요구사항만 읽기 대조했다. 실제 자산 라우트 실행, SNS writer 재실행, 빌드, 운영·공유 제품·DB 변경 및 유료 호출은 없었다.

## 후속 격리 실행 결과

2026-11-27 · 배정 `msg_0f16b5149e48` · 착수 `msg_aab238bd2613` · 점유 `43fc132c5`.

고정 파일 2개의 SHA-256을 재확인했다. Node `v26.13.0`의 임시 모듈 로더로 원문 `GET(Request)`와 `signMemberAssetByRef`를 실행하고 기존 Next `14.2.35`의 `NextResponse` 객체인지 확인했다. 권한 확인과 서버 클라이언트만 대역으로 연결했다. 각 요청은 `member_assets` 14열 및 같은 합성 회원·참조의 필터 4개를 확인했다. SNS의 경합 검수에 사용한 완료·삭제 상태를 파일과 메모리 대역에서 재현했다.

| 조건 | HTTP | 조회 | 이번 요청의 서명 | 응답 캐시 헤더 |
| --- | --- | --- | --- | --- |
| 완료 상태, 합성 MP4 있음 | 200 | 정상 1행 | 1회, `url`·`title`·`source` 확인 | `private, no-store` |
| 삭제 후 재현, 색인·MP4 제거 | 404 | 정상 0행 | 0회, `url` 없음 | `private, no-store` |
| 조회 오류 반환 | 404 | 오류 반환, 행 수 판정 제외 | 0회, `url` 없음 | `private, no-store` |
| 조회 예외 | 500 | 예외 발생, 행 수 판정 제외 | 0회, `url` 없음 | 핸들러 응답에 `Cache-Control` 없음 |

유일한 서명 호출은 `aif-history`의 `10101010-1010-4010-8010-101010101010/videos/20202020-2020-4020-8020-111111111111.mp4`, TTL 3,600초였다. `fetch` 호출 0회, AIF writer 실행 0회다. 임시 원본 사본·모듈 대역·MP4와 디렉터리를 모두 제거한 뒤 존재하지 않음을 확인했다. 실행 범위는 AVS 핸들러와 대역까지이며, 빌드·배포·운영 API·DB·공유 제품 파일 변경은 없었다.

로컬 증거 `%TEMP%/avs-asset-get-evidence-920e436a/`. `run.mjs` SHA-256 `74b346c9dc444e3a48a2863ebc73a546b9722cbc54b5e5bec53fb13e38e205b6`, `result.json` SHA-256 `e3d164fca2620a0ed7cbd31820ca6986126f1dfa83d5be4b4c834b7bd5c71a2f`.
