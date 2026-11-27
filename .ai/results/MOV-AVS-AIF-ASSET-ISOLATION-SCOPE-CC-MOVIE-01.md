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

## 실제 호출자와 응답 호환 범위

2026-11-27 · 배정 `msg_4ed28ebbd5f0` · 착수 `msg_e9dfff9500e4` · 점유 `9808d39cf`.

AVS 운영 기록 `2cad0a4e19ce26e71cdd504393ab677cf560ac84`와 현재 HEAD에서 아래 호출 경로를 읽었다. 운영 `EditStudio.tsx` blob은 `47c4cd4b9757fb05070ae6ed6843db2c9ad5135c`, HEAD는 `a99ff26fc19689f66a075e9966d8fd82bd61a703`이다. 두 버전의 `asset` 받기 분기는 같다. 응답 표시 helper `assetIntakeError.ts`는 두 버전에서 `857c0108390ae6897bc68d3d9c12abe5ef6bd530`으로 일치했다.

| 실제 호출 경로 | 현재 영향과 호환 범위 |
| --- | --- |
| AIF `src/components/ShortsPublishPanel.tsx` → `src/lib/video/videoLibrary.ts` → AVS `/edit?asset=` | AIF는 원본 다운로드 링크와 AVS 탭 열기를 제공한다. 링크는 `sourceRef`만 전달하고 HTTP 상태나 캐시 헤더를 읽는 곳은 AVS 편집 화면이다. |
| AVS `components/edit/EditStudio.tsx` → `app/api/library/asset/route.ts` → `lib/edit/assetIntakeError.ts` | 저장소 조회 오류 반환도 404가 되어 「내 영상이 아니거나 지워졌을 수 있습니다」가 표시된다. 이 경우 클립은 추가되지 않고 마운트당 한 번인 자동 가져오기가 끝난다. 이미 지원하는 5xx는 서버의 재시도 안내에 MP4 직접 넣기 문구를 한 번 붙인다. 조회 오류를 기존 500 응답으로 보내면 현재 UI에서 삭제 안내 대신 그 문구가 표시된다. 200의 `url`·`title`·`source`와 실제 404의 메시지 형식은 그대로 사용한다. [기존 500 화면 처리](MOV-AVS-ASSET-500-FALLBACK-CC-MOVIE-01.md) |
| AVS `app/api/edit/projects/[id]/route.ts` → `lib/edit/edits.ts`의 `loadEdit` → `components/edit/EditStudio.tsx`의 `loadEdit` | 자료함 배경음악 조회 실패에 기본 helper가 `null`을 반환하면 편집 자체는 200으로 열린다. 음악은 빠지고 화면에는 「내 PC에서 넣은 파일은 서버에 저장하지 않아 다시 넣어 주세요」와 함께 곡명이 나온다. 모든 helper 호출에서 조회 오류를 던지게 바꾸면 이 경우 편집 불러오기 요청 전체가 500으로 실패한다. AVS에 가져온 AIF 영상은 `source.kind = "local"`로 추가된다. |
| 원스톱 `src/lib/amsSongs.ts`·`src/app/api/media/sign/route.ts` 및 뮤직비디오 `src/lib/music/amsSongs.ts`·`src/app/api/music/ams/route.ts` | 현재 helper의 기본 `null` 동작을 사용한다. 원스톱의 일괄 서명은 해당 참조만 비우고 결과를 반환하고, 뮤직비디오 곡 조회는 주소가 없으면 404 안내를 반환한다. 기본 오류 동작을 바꾸면 일괄 요청 전체나 곡 조회의 실패 분기에도 영향을 준다. |

`app/api/library/asset/route.ts`는 `dynamic="force-dynamic"`, `fetchCache="force-no-store"`를 선언하고 브라우저 호출은 `cache:"no-store"`를 사용한다. 라우트가 만든 200·404 응답에는 `Cache-Control: private, no-store`가 있다. 현재 `catch`의 500에는 명시 헤더가 없다. 같은 헤더를 라우트 자체 500에 추가하면 브라우저·중간 캐시에 반환하는 정책이 200·404와 일치한다. 인증 게이트가 반환하는 401·403 응답과 원본 서명 TTL은 기존 정책을 사용한다.

## 최소 수정 후보

자동 가져오기 화면에서 조회 오류가 삭제 가능성으로 표시된다. `lib/library/memberAssets.ts`의 `signMemberAssetByRef`에 호출자 선택 옵션을 두고, `.maybeSingle()`이 반환한 `error`를 AVS 자산 GET만 기존 500 분기로 보낸다. 정상 0행, 자료 회원 불일치, 영상 종류·주소 확인 실패는 기존 404를 사용한다. 기본 호출은 현재 `null` 동작을 유지해 저장 편집의 부분 복원과 다른 프로그램을 보호한다. 500 응답에도 `private, no-store`를 지정한다.

직접 수정 후보는 `lib/library/memberAssets.ts`와 `ai-video-studio/app/api/library/asset/route.ts`다. 공용 모듈 등록부를 통해 `ai-video-studio/lib/memberAssets.ts`, `shorts-onestop-studio/src/lib/memberAssets.ts`, `music-video-studio/src/lib/memberAssets.ts` 세 사본을 맞추면 총 5경로다. AVS 화면은 기존 5xx 안내를 사용한다. 후속 검수에서 실제 0행·다른 회원의 404, 조회 실패와 예외의 500 및 no-store, 배경음악의 기본 실패 동작을 구분해서 대조한다. [공용 모듈 등록부](../../docs/SHARED_MODULES.md)

이번 검토는 소스 읽기와 제안 기록까지다. 기존 시험·SNS writer를 재실행하지 않았고 공유 제품·운영·배포 변경도 없었다.

## 조회 오류 분리의 격리 후보

2026-11-27 · 배정 `msg_7dde4b6eb809` · 착수 `msg_2117a5f36ef6` · 점유 `992958e62`.

기준 `934f2189f6a2353df9e8b92969a036d9f3e0edcb`에서 지정된 다섯 경로만 임시 후보로 옮겼다. AVS 자산 GET이 `throwOnLookupError`를 사용해 반환된 조회 오류를 기존 재시도 안내 500으로 보낸다. 200·404·500은 `Cache-Control: private, no-store`를 사용한다. 공용 함수의 기본 호출에서 반환 조회 오류는 `null`로 처리한다.

- `ai-video-studio/app/api/library/asset/route.ts` 후보 Git blob `0bbf2486ee857c88b0400326d7e2c6dcc5f806de`.
- `lib/library/memberAssets.ts`, `ai-video-studio/lib/memberAssets.ts`, `shorts-onestop-studio/src/lib/memberAssets.ts`, `music-video-studio/src/lib/memberAssets.ts` 후보 Git blob은 모두 `7c9d71e254c35d0b7361e96c96531f5be80aef1f`다. 임시 기준 사본에 패치를 적용해 다섯 경로의 후보 SHA-256과 일치함을 확인했다.

| 기존 대역을 재사용한 집중 회귀 조건 | 결과 |
| --- | --- |
| 정상 조회에서 0행 | 404 · `private, no-store` |
| 타인 행이 회원 필터에서 제외됨 | 404 · `private, no-store` |
| 조회 대역이 타인 행을 반환함 | 회원 ID 재확인으로 404 · `private, no-store` |
| AVS GET의 조회 오류 반환 | 기존 재시도 안내 500 · `private, no-store` |
| AVS GET의 조회 예외 | 기존 재시도 안내 500 · `private, no-store` |
| 공용 함수 기본 호출의 조회 오류 반환 | `null` |

집중 회귀 6/6 통과. 모두 서명 호출 0회였고 HTTP 실패 응답에 URL은 없었다. 조회 오류 상세는 500 응답에 포함되지 않았다. 기존 Next `14.2.35`의 `NextResponse`와 두 후보 원문을 실행했다. 합성 입력을 정리했고 외부 호출·SNS writer·공유 동기화·빌드·운영·배포 변경은 없었다. 0번 규칙 고지는 세 프로그램에서 확인했다.

로컬 증거 `%TEMP%/avs-asset-error-candidate-8g2Xvb/`.

- `avs-asset-lookup-error.patch` SHA-256 `7b4d6452c8e5bd4e84ca9f07f0076781c7cad8ded6388168cd2b9ba5bd5322e9`.
- `focused.log` SHA-256 `321b5bd51f39d6a1aa62ecf45835e9225d07042ea80ffe19ff2178dd02079476`.
- `run-focused.mjs` SHA-256 `d0eb2c1b75a4901168933df1cd794802738b74c21536eb19bfbfe74d15bd44d0`, `manifest.json` SHA-256 `c8a1b61cc9e1a878557b724194c86fef298f18725c13fc0bb601fb459b4043b7`.

## 공용 5경로 독립 검수 인계

2026-11-27 · 배정 `msg_edf68a9267ed` · 착수 `msg_23cf485d9cc1` · 점유 `f12ae2008`.

- 공유 HEAD `edf37150f591f1a7f4de52a67fa7304b706f22fd`의 기준 원본·세 사본은 모두 `82202884e42fe51fe7b82f9dbcf5aef1e4ad31d6`, AVS 라우트는 `b15e1bc02bcb947d295cdea9f09497ce9fd0e725`로 고정 패치의 기준과 일치했다. 다섯 경로 모두 인덱스와 일치했고 미커밋 변경이 없었다.
- 점유표와 실제 작업표에서 다섯 경로에 겹친 다른 담당의 열린 작업을 찾지 못했다. 음악 담당의 뮤직비디오 `src/proxy.ts`·관련 시험은 다른 경로다. 공용 기준 호출의 `null` 동작과 현재 사본을 음악 담당에게 공유했다(`msg_8f87fd5b7b0d`).
- 읽기 전용 ZIP `smb://GT1_MEGA/D/VideoQA/20261127/MOV-AVS-ASSET-LOOKUP-ERROR-5PATH-934f2189.zip`, SHA-256 `ce424900e02903f8ae1e14f606c272355664199b70e15a39453c44815c072a9a`, 3,957바이트. 로컬/UNC 지문 일치 및 ZIP 내부 세 파일을 확인했다. 고정 패치, 기존 집중 결과 로그, 공용 기본 `null`과 대조 순서를 적은 README를 담았다.
- 맥미니 검수의 기존 순서를 유지한 읽기 대조 자료로 전달했다(`msg_6ce68bae982d`). 시험 재실행·공유 소스 반영·사본 동기화·운영·배포는 별도다.
