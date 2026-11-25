# 조사 — 틱톡 올리기를 공식 API로 (2026-11-24, CC-SNS-01)

- 근거: 주인님 「가급적 공식 API쪽에서 방법을 찾아봐」(2026-11-24). 문서 조사만, 코드·비용 0.
- 출처: TikTok for Developers — Content Posting API 시작 안내·Direct Post·Get Post Status·Content Sharing Guidelines·Scopes·App Review FAQ (developers.tiktok.com). 일부 수치는 외부 블로그라 실제 연결 때 다시 확인.

## 공식 API의 두 가지 방식
| 방식 | 권한(scope) | 결과 | 심사 전 제한 |
|---|---|---|---|
| 바로 올리기(Direct Post) | `video.publish` | 앱이 바로 게시 | **비공개(SELF_ONLY)로만**, 계정도 비공개 상태여야 함, 하루 최대 5명. 공개 게시는 **TikTok 감사(audit) 통과** 뒤에만 |
| 초안 보내기(Upload) | `video.upload` | 회원 틱톡 앱 받은편지함에 초안 → 회원이 앱에서 눌러 게시 | 문서상 비공개 제한은 바로 올리기에 적혀 있음. **초안에도 적용되는지는 공식 문서에 명확하지 않음 → 실제 시험 필요** |

## 우리 규칙과 맞춰 보기
- 최상위 규칙: OAuth 앱도 **회원 본인 것**(쓰레드와 같음). 회원 각자 만든 앱은 심사 전 상태라, 바로 올리기는 사실상 「비공개 게시」만 됨 → 회원에게 쓸모가 적음.
- 공개 바로 올리기는 TikTok 감사를 통과한 앱이 필요 — 회원 한 명 한 명이 감사를 받기는 어렵고, 운영자 공용 앱은 최상위 규칙 예외가 필요(주인님 결정 사항).

## 추천
1. **1순위 — 초안 보내기(Upload) + 회원 본인 앱**: 영상·글은 우리 프로그램에서 완성 → 틱톡 받은편지함으로 보냄 → 회원이 앱에서 한 번 눌러 공개 게시. 블로그의 「발행 전까지」 방식과 같은 흐름이라 자동화 규칙에도 맞음. 확장 프로그램 불필요.
2. 2순위 — 운영자 공용 앱으로 감사 통과 뒤 공개 바로 올리기: 완전 자동이지만 최상위 규칙 예외(공용 OAuth 앱) 결정 + 회사 단위 앱 심사가 필요.
3. 확장 프로그램 방식은 공식 API가 막힐 때만 검토(주인님 지시대로 뒤로 미룸).

## 확인할 것(시험, 비용 0)
- 시험 계정이 틱톡 개발자 앱을 만들고(주인님 로그인 필요) 초안 보내기 1회 → 비공개 제한이 초안에도 걸리는지, 받은편지함 알림이 오는지, 회원이 공개로 게시할 수 있는지 확인. AI 호출 없음(이미 만든 영상 사용).

## 남은 결정(주인님)
- 1순위로 진행할지(초안 보내기), 아니면 공용 앱 감사(2순위)까지 볼지.
- 시험용 틱톡 개발자 앱 만들기·로그인(주인님 직접).

## 주인님 결정과 함께 할 단계 (2026-11-25, CC-SNS-01)
- 결정: **1순위 초안 보내기(`video.upload`) + 회원 본인 앱**(주인님 「진행해」·「같이 해보는 것으로 하자」). Master `msg_091fc2e1f7d6`: 이번엔 단계 정리만 — **앱 생성·키 저장·업로드는 아직 시작하지 않음**(시작 시점은 별도 승인).
- 공식 문서 재확인(2026-11-25): Content Posting API 시작 안내·앱 만들기·Sandbox·Login Kit Web(developers.tiktok.com).

| 단계 | 누가 | 할 일 | 넣는 값·주의 |
|---|---|---|---|
| 1 | 주인님 | developers.tiktok.com 로그인(시험용 틱톡 계정) | 비밀번호는 주인님 직접 |
| 2 | 주인님(SNS 안내) | Manage apps → Connect an app | 앱 이름 예: AI 인플루언서 자동화 |
| 3 | 주인님(SNS 안내) | 기본 정보 | 아이콘 1024×1024 PNG/JPG 5MB 이하 · Web · 웹사이트 `https://ai-influencer.buylife.xyz` · 약관 `https://www.buylife.xyz/terms` · 개인정보 `https://www.buylife.xyz/privacy`(둘 다 11-25 응답 200) |
| 4 | 주인님(Cloudflare) | URL properties → Domain `buylife.xyz` 소유 확인 TXT 등록 | Content Posting API는 Sandbox에서도 URL 확인 필요 |
| 5 | 주인님(SNS 안내) | Add products: Login Kit · Content Posting API / 권한 `user.info.basic`·`video.upload` | 바로 게시(`video.publish`)는 고르지 않음 |
| 6 | 주인님(SNS 안내) | Login Kit Redirect URI | `https://ai-influencer.buylife.xyz/api/tiktok/callback` — https·쿼리/# 없음·최대 10개. **이 주소는 아직 구현 전**(구현·빌드는 별도 승인) |
| 7 | 주인님 | Sandbox 만들기 → Target users에 시험 계정 추가(최대 10명) | Sandbox는 공개 게시 불가, 받은편지함 초안만 시험 |
| 8 | 주인님 | Credentials의 Client key·secret을 시험 계정 API 설정에 저장 | 채팅·문서·로그에 값 남기지 않음. 저장 화면은 구현 단계에서 만듦 |
| 9 | SNS(승인 뒤) | 콜백·연결·초안 보내기 구현 → Mac 검수 → 빌드 1회 → 시험 계정 초안 1회 | AI 호출 0, 이미 만든 영상 사용. 확인: 받은편지함 도착·비공개 제한 여부·공개 게시 가능 |
| 10 | 주인님 | 정식 공개 전 TikTok 앱 심사 제출 | 시연 영상 1~5개(각 50MB 이하) |

## 회원 본인 TikTok 앱의 샌드박스 연동 설계 (2026-11-26, Codex(SNS))

Master `msg_bcf57a0dbcd2` 범위는 이 설계 절 작성이다. 소스 대조 기준 `7548b6bb5`. Production에서 `buylife.xyz` 도메인이 `Verified`로 표시됐고, 사용자가 샌드박스 `AIMaster`의 설정 저장을 확인했다. Production 초안은 시연 영상이 없어 저장이 막힌다고 보고됐다. 샌드박스 `Target users` 등록, 실제 OAuth, 초안 알림, 심사용 영상은 아직 확인되지 않았다. 위의 초기 조사에 나온 공개 게시 가능 여부는 이번 시험의 합격 조건에서 제외한다. TikTok은 샌드박스에서 공개 영상 게시를 지원하지 않는다고 명시한다. [TikTok 샌드박스](https://developers.tiktok.com/docs/en/add-a-sandbox)

### 재사용할 경로

| 기존 경로 (`ai-influencer-studio/` 기준) | 채택할 부분 |
|---|---|
| `src/lib/access.ts` · `src/lib/auth.ts` | `checkProgramAccessApi()`로 매번 현재 로그인 회원과 프로그램 이용권을 확인한다. 서버 조회·갱신 조건의 회원 번호는 이 결과에서 얻는다. |
| `src/components/SettingsView.tsx` · `src/components/ConnectionsPanel.tsx` · `src/components/ConnectForm.tsx` | 기존 「API키등록·플랫폼연동」 화면에 틱톡 카드 한 곳을 붙인다. 앱 등록 여부, 연결·권한 추가·다시 연결 상태와 연결 해제만 표시한다. |
| `src/app/api/connect/route.ts` · `src/lib/apiKeys.ts` | 공용 `user_api_keys`의 회원·제공자 제한 조회와 두 키 동시 등록 방식을 재사용한다. 틱톡은 전용 서버 경로에서 암호화해 등록한다. 기존 `src/lib/connectApps.ts`는 회원 번호를 `state`에 직접 쓰므로 틱톡 연결 시작은 전용 경로를 둔다. |
| `src/app/api/connections/route.ts` · `src/lib/memberIntegrations.ts` | 토큰을 제외한 연결 상태 응답과 실제 받은 권한 판정을 참고한다. 공용 계정 표는 일반 회원에게 본인 행 삭제 권한이 있어 해제 시 서버 취소 호출을 거치게 하는 틱톡 시험 연결은 앱 전용 연결 표에서 관리한다. [공용 연결 DB 정의](../../supabase/migrations/0039_member_integrations.sql) |
| `src/components/ShortsPublishPanel.tsx` · `src/lib/shorts/makeVideo.ts` · `src/app/api/shorts/youtube/route.ts` | 파일 미리보기와 전송 중 버튼 잠금, 서버에서 토큰을 읽는 흐름을 재사용한다. 틱톡 버튼은 별도 「초안 보내기」로 두며 기존 유튜브 업로드 주소의 브라우저 반환 방식은 사용하지 않는다. |
| `src/lib/video/videoLibrary.ts` · `src/lib/platformPostsStore.ts` | 기존 영상은 회원별 비공개 경로로 구분된다. 서비스 키로 읽게 될 경우에도 회원 번호와 영상 번호로 본인 행·경로를 확인한다. 게시 표는 허용 플랫폼에 틱톡이 없고 기록 실패가 외부 전송 결과에 영향을 주지 않는 용도다. 초안 시도의 중복 방지와 상태 기록은 전용 표가 맡는다. |

### 연결·해제와 서버 보관

1. `AIF_TIKTOK_MODE` 미설정·알 수 없는 값은 **꺼짐**이다. 첫 시험에서는 `sandbox`와 지정한 시험 회원 목록을 둘 다 충족할 때만 카드와 라우트를 연다. 브라우저 입력으로 환경을 바꿀 수 없다. 로그인과 이용권을 검사한 뒤 요청 환경·현재 회원·키 종류를 고정한다. 운영자나 다른 회원의 앱 키를 가져오는 경로는 두지 않는다.
2. 시험 회원이 자기 샌드박스의 Client key와 Client secret을 HTTPS 설정 화면에 직접 넣는다. 공용 `user_api_keys`의 제공자 후보는 `tiktok_sandbox_client_key`, `tiktok_sandbox_client_secret`이다. 앱 쌍의 암호문과 연결 세대를 한 트랜잭션에서 바꾸며, 실제로 바뀌면 이전 연결의 전송을 잠그고 미사용 OAuth 요청을 무효화한다. 연결 표는 `(user_id, environment)`당 한 행으로 제한하고, 다른 틱톡 계정으로 교체하려면 먼저 현재 연결을 해제한다.
3. 전용 `POST /api/tiktok/start`에서 같은 출처 요청만 받고, 충분히 긴 무작위 `state`와 브라우저 nonce를 만든다. DB에는 각각의 해시, 현재 회원, 환경, 키 세대, 고정 콜백 URI, 만료 시각을 저장한다. 기본 만료는 10분이며 새 연결 요청은 앞선 미사용 요청을 대체한다. 브라우저 nonce는 이 호스트에만 유효한 `Secure`·`HttpOnly`·`SameSite=Lax` 쿠키로 반환한다. 등록 콜백은 `https://ai-influencer.buylife.xyz/api/tiktok/callback`이고, `Host` 헤더나 `returnTo` 입력으로 조합하지 않는다. 연결 URL에는 `client_key`, `response_type=code`, `scope=user.info.basic,video.upload`, 고정 콜백, `state`만 넣는다. `client_key`는 TikTok OAuth가 요구하는 공개 앱 식별자다. [Login Kit Web](https://developers.tiktok.com/docs/en/login-kit-web)
4. `GET /api/tiktok/callback`에서 세션 회원과 브라우저 nonce, `state`, 만료, 환경, 키 세대, 콜백 설정을 모두 대조한 뒤 DB에서 한 번만 소비한다. 조건에 맞는 미사용 행을 원자적으로 갱신한 요청 하나만 교환할 수 있다. 다른 회원·쿠키 불일치·만료·재사용은 토큰 호출 없이 종료한다. 거절 응답도 검증을 거쳐 소비하며, 성공 시 서버가 같은 콜백 URI로 `/v2/oauth/token/`에 코드를 한 번 교환한다. 실제 `scope`에 두 권한이 있고 연결 세대가 유효할 때 `open_id`와 양쪽 만료를 기록한다. 부분 동의 또는 기존 연결과 다른 `open_id`는 기존 연결을 덮지 않는다. 발급받은 권한 취소는 같은 계정의 유효한 기존 연결에 영향을 주지 않는 경우에만 시도한다. 결과 화면으로는 정해진 경로와 상태 코드만 돌려보낸다. 콜백은 `no-store`·`no-referrer`를 쓰고 OAuth 쿼리·원격 오류 원문을 앱·호스팅 로그에 남기지 않는지 실제 시험 전에 확인한다. [Login Kit Web](https://developers.tiktok.com/docs/en/login-kit-web), [토큰 발급](https://developers.tiktok.com/docs/en/oauth-get-a-user-access-token)
5. 서버 전용 모듈에서만 앱 값과 토큰을 복호화한다. 인증된 암호화와 레코드별 nonce를 사용하고 `user_id`·환경·제공자 또는 연결 식별자에 묶는다. 암호화 키는 서버 비밀 설정으로 관리하며 누락되면 연결과 전송을 닫는다. 새 표는 RLS를 켜고 `anon`·`authenticated`의 직접 접근을 막는다. 서비스 역할 조회도 회원·환경·키 세대로 제한한다. 브라우저 응답은 등록 여부·연결 상태만 준다. 로그·문서·채팅·스토리지 객체 키에 secret, token, code, state, 업로드 URL을 남기지 않는다. [TikTok 토큰 관리](https://developers.tiktok.com/docs/en/oauth-user-access-token-management)
6. 갱신은 활성 연결에 실제로 필요한 호출 직전에만 한다. 최신 본문과 일부 예시의 수명이 다르므로 응답의 `expires_in`, `refresh_expires_in`을 저장한다. 같은 회원·앱·연결 세대에 갱신 하나만 허용하고, 회전된 토큰 쌍·만료·실제 권한을 원자적으로 교체한다. 갱신 응답을 잃었거나 새 값을 저장할 수 없으면 기존 갱신 토큰을 다시 보내지 않고 재연결 상태로 표시한다. 만료된 갱신 토큰·`invalid_grant`·권한 제거·앱 변경 시 전송을 멈춘다. [TikTok 토큰 관리](https://developers.tiktok.com/docs/en/oauth-user-access-token-management), [토큰 갱신](https://developers.tiktok.com/docs/en/oauth-refresh-a-user-access-token)
7. `POST /api/tiktok/disconnect`는 같은 출처 요청과 현재 회원을 확인하고 활성 연결을 먼저 잠근다. 진행 중인 갱신이나 콜백은 연결 세대를 대조해 결과를 반영하지 못하게 한다. 같은 앱으로 `/v2/oauth/revoke/`를 한 번 호출해 성공하면 로컬 토큰을 지운다. 응답이 불명확하면 로컬 전송 차단을 유지하고 TikTok 앱의 연결 관리에서 해제 여부를 확인하도록 안내한다. 외부 해제의 성공 여부와 로컬 전송 중단을 화면에서 구분한다. 앱 키를 삭제·교체하기 전에 기존 연결의 해제 상태를 확인한다. [TikTok 권한 취소](https://developers.tiktok.com/docs/en/oauth-revoke-a-user-access-token)

### 초안 전송과 결과 확인

- 첫 샌드박스 시험은 회원이 기기의 파일 선택으로 직접 고른 짧은 H.264 MP4 한 개로 한다. 미리보기와 대상 계정을 보여 주고 회원이 「초안 보내기」를 눌렀을 때만 바이트를 받는다. 로컬 파일의 원래 권리 소유자를 서버가 판정할 수 없으므로 회원이 전송 권한이 있는 파일을 선택한다. 제3자 URL, 임의 Storage 참조나 다른 회원 자료는 입력으로 받지 않는다. 서버에 이미 저장된 갤러리 영상은 이후 별도 범위에서 회원 소유를 확인하고 해당 미디어의 접근 URL을 검증한 뒤 연결한다. Production의 도메인 인증으로 외부 Storage 호스트까지 인증되지는 않는다. [TikTok 공유 지침](https://developers.tiktok.com/docs/en/content-sharing-guidelines), [미디어 전송](https://developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide)
- 첫 시험의 앱 제한은 **최대 4 MiB, 단일 MP4 전송**이다. Vercel 기본 요청 몸체는 4.5 MB 제한이 있어, JSON/base64 없이 원본 바이트를 읽고 정해진 최대 크기를 넘으면 TikTok 연결 전에 중단한다. 파일 형식·코덱과 메타데이터를 서버에서 확인해 TikTok 규격(각 변 360–4096px·23–60fps 등)과 맞지 않으면 전송하지 않는다. 개별 시험은 이미 있는 5–10초 영상 또는 브라우저에서 만든 MP4를 사용한다. 토큰과 업로드 URL이 서버에만 있도록, 같은 요청에서 TikTok의 `FILE_UPLOAD`를 시작하고 서버가 응답 URL로 한 번 PUT한다. HTTPS와 허용한 TikTok 업로드 호스트를 확인하고 리디렉션은 따라가지 않는다. `video_size=chunk_size=실제 바이트`, `total_chunk_count=1`, 정해진 `Content-Type`·`Content-Length`·`Content-Range`를 보낸다. `201`은 파일 전송 완료이며 초안 도착은 별도로 확인한다. [TikTok 영상 초안 API](https://developers.tiktok.com/docs/en/content-posting-api-reference-upload-video), [미디어 전송](https://developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide), [Vercel 요청 제한](https://vercel.com/docs/errors/function_payload_too_large)
- 서버는 `/v2/post/publish/inbox/video/init/` 호출 전에 회원·연결 세대·요청 번호·파일 지문으로 시도 행을 확보한다. 같은 요청 번호는 기존 결과를 반환하고, 해당 회원의 진행 중이거나 미확인인 시도가 있으면 새 번호로도 시작하지 않는다. 행을 확보하지 못했으면 외부 호출을 하지 않는다. 앱의 시작 간격은 회원당 최소 60초이고 한 시험 회차는 초안 한 번을 승인한다. TikTok 문서의 한도는 init이 접근 토큰당 분당 6회, 24시간에 대기 공유 최대 5건이다. `publish_id`를 받으면 회원·연결 세대의 행에 기록한 뒤 PUT한다. 업로드 주소는 1시간 유효하며 저장소나 브라우저에 반환하지 않는다. [TikTok 영상 초안 API](https://developers.tiktok.com/docs/en/content-posting-api-reference-upload-video)
- init·PUT의 타임아웃이나 불명확한 응답, 원격 호출 후 기록 실패는 「결과 미확인」으로 보존한다. `publish_id`가 있으면 기존 시도만 조회하고, 없으면 회원이 TikTok 받은편지함을 확인한다. 오류·새 탭·새로고침을 근거로 새 init, 같은 PUT, 자동 재전송을 하지 않는다. 명시적 `FAILED` 또는 실제 미전송이 확인된 뒤의 새 요청은 사용자 확인과 해당 시험 회차의 별도 승인을 거친다. 권한을 취소한 경우 진행 중 시도를 임의로 발행 완료나 취소 완료로 바꾸지 않는다.
- `/v2/post/publish/status/fetch/`에는 자기 시도의 저장된 `publish_id`만 사용한다. 토큰당 분당 30회 한도 아래에서 화면이 열려 있을 때 10초 간격 최대 6회 조회하며, 이후에는 회원의 「상태 확인」으로 같은 ID만 본다. `PROCESSING_UPLOAD`는 처리 중, `SEND_TO_USER_INBOX`는 **초안 알림 도착**, `PUBLISH_COMPLETE`는 사용자가 TikTok에서 게시 완료, `FAILED`는 명시적 실패다. 응답의 `error.code`와 `data.status`를 따로 확인한다. 처리 시간은 보장되지 않으며 알 수 없는 응답·상태 조회 오류는 직전 상태를 보존한다. 게시물 공개 여부·공개 URL은 제공자가 반환한 근거가 있을 때만 판단하고 초안 알림을 게시 건수에 넣지 않는다. [TikTok 게시 상태 API](https://developers.tiktok.com/docs/en/content-posting-api-reference-get-video-status)

### 첫 구현 범위와 시험 순서 (별도 배정 뒤)

| 단계 | 구현 경로와 검증 |
|---|---|
| 1. 서버 연결 | `src/lib/tiktok/{config,oauth,store}.ts`, `src/app/api/tiktok/route.ts`(본인 등록·상태), `src/app/api/tiktok/{start,callback,disconnect}/route.ts`, `src/components/TikTokConnectCard.tsx`와 기존 `src/components/ConnectionsPanel.tsx` 연결. `tests/tiktokOAuth.test.mjs`에 스위치 꺼짐, 세션·키 세대·환경 불일치, 위조·만료·동시 콜백 중 1건 소비, 거절·부분 동의, 갱신 회전·해제 및 토큰 비노출을 넣는다. |
| 2. 초안 시험 경로 | 1단계 확인 뒤 `src/lib/tiktok/upload.ts`, `src/app/api/tiktok/drafts/route.ts`(시작), `src/app/api/tiktok/drafts/[id]/route.ts`(상태), `src/components/ShortsPublishPanel.tsx`를 범위로 잡는다. `tests/tiktokDrafts.test.mjs`에 잘못된 파일과 용량 경계, 자기 시도의 상태만 조회, 두 번 클릭·동시 호출·응답 유실, 실패 후 자동 전송 0, 초안과 게시 상태 구분을 넣는다. |
| DB 선행 | 공용 키 제공자 제약에 샌드박스 두 이름만 기존 허용값을 보존하며 추가한다. 앱 후보에는 회원·환경별 연결 `aif_tiktok_connections`, 일회용 `aif_tiktok_oauth_states`, 전송 전에 남기는 `aif_tiktok_draft_attempts`와 소비·갱신·시도 확보용 원자적 쓰기를 잡는다. 회원 삭제 및 상태 만료와 기존 회원 보관 정책에 맞춰 정리하고 영상 파일은 별도 복제·보관하지 않는다. `tests/sql/tiktok_sandbox.test.mjs`에서 `_fixtureGuard.mjs`의 격리 DB를 이용해 ACL·회원 경계·동시 요청과 실패 시 반영 여부를 검증한다. 실제 스키마·제약 변경은 Master의 공용 DB 순번으로 별도 처리한다. |

1. 로컬 모의 OAuth·전송과 격리 DB 시험을 먼저 한다. 빌드·운영 DB·실제 계정 호출·유료 생성 호출 0회다. 전체 확인에 필요한 빌드나 배포는 별도 승인한다.
2. 통과한 고정 커밋을 스위치가 꺼진 상태에서 검수한다. 실계정 콜백은 TikTok에 등록된 **정확한 HTTPS 주소**에서만 시험한다. 검수 주소가 운영 주소와 다르면 사용자 승인으로 샌드박스에 검수 주소를 별도 등록하고 서버 설정도 동일하게 고정한다. 운영 호스트를 쓸 경우 콜백이 있는 버전의 배포와 시험 회원만 켜는 창을 각각 승인받는다.
3. 주인님이 **Sandbox settings → Target users → Add account**에서 본인 테스트 계정을 로그인·동의해 등록하고 목록 표시를 확인한다. 구현 뒤 같은 회원이 앱 설정에 샌드박스 자격정보를 직접 넣는다. 별도 승인된 화면 검수에서 한 번 연결하고 기존 영상 한 개를 초안으로 전송해 `SEND_TO_USER_INBOX`와 해당 계정의 알림을 함께 확인한다. 회원의 실제 공개 게시와 심사 제출은 이 시험 범위에 없다. 기존 영상 사용으로 유료 생성 호출은 0이며, 승인된 검수 빌드·호스팅 전송 사용량은 생성 비용과 별도다. [TikTok 샌드박스](https://developers.tiktok.com/docs/en/add-a-sandbox)
4. 실제 도착 확인 뒤 주인님이 로그인 동의부터 받은편지함까지 시연 영상으로 녹화한다. Production 초안에서 필요 시 샌드박스 설정을 가져오고 도메인·콜백·권한을 재확인한 후 영상으로 심사를 준비한다. 정식 전환은 리뷰와 권한 확인 후 별도 결정한다. 샌드박스 키·토큰을 Production에 재사용하지 않는다. 장애나 사용자 중단 지시가 있으면 시험 스위치를 끄고 새 외부 호출을 중단한다. 미확인 시도는 보존해 상태를 확인하고, 명시적으로 해제할 계정과 운영 DB 원복은 Master의 별도 순번으로 처리한다. [TikTok 앱 심사](https://developers.tiktok.com/docs/en/getting-started-create-an-app#submit-your-app-for-review)

시험 앱 준비를 마친 회원 기준으로 처음 설정은 **앱 값 한 쌍 저장 → 틱톡 연결 → 동의**, 3단계·동의 1번이다. 영상별 조작은 **파일 고르기 → 초안 보내기**, 2번이다. 초안 전송을 위한 예약·자동 게시·자동 재전송은 두지 않는다.

- **2026-11-26 로컬 1단계 (`msg_05343902ae15`)** — 기본 차단·샌드박스 시험 회원 판정, 고정 OAuth 주소·권한, 10분 요청 지문과 회원·앱 세대·브라우저 결합 검증을 `src/lib/tiktok/config.ts`와 `oauth.ts`에 추가했다. 집중 모의 9/9, 앱 회귀 987/987, 타입 검사 통과. 다음 단계는 승인된 DB 원자 소비와 API 연결이며 실계정 연결·초안 전송·빌드·배포는 미실행이다.

### 2026-11-26 격리 DB 후보 — OAuth 요청 일회성 소비 (`msg_edb4f6420058`)

- [후보 SQL](../tests/sql/candidates/aif_tiktok_oauth_state_candidate.sql)은 합성 앱 세대 `aif_tiktok_oauth_app_generations`, 지문 상태 `aif_tiktok_oauth_states`, 서버 전용 `aif_tiktok_consume_oauth_state`만 정의한다. 상태는 회원·환경·앱 세대에 묶인다. 입력은 검증한 AIMaster 세션의 회원 번호와 `oauth.ts`가 검증한 조건이며, 서버가 결정한 `sandbox`·고정 콜백·state/nonce 지문·정확한 `expiresAt`(epoch 밀리초)을 비교한다. 호출자는 만료 시각의 일치 여부를 제출하고, 만료 판정 자체는 두 행 잠금 뒤 DB의 `clock_timestamp()`로 한다. 취소·소비·만료된 행은 0건 갱신된다. [PostgreSQL 행 잠금](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS), [DB 시계](https://www.postgresql.org/docs/17/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT)
- **잠금 순서**는 `(user_id, environment)` 앱 세대 행부터, 그다음 해당 상태 행이다. 동시 콜백은 독립 연결에서 같은 행에 `FOR UPDATE`로 경합하며 커밋된 승자는 한 건뿐이다. 세대 교체가 먼저 커밋되면 구세대 요청은 거절된다. 소비가 먼저 커밋되면 그 뒤에 세대 교체가 진행된다. `true`를 반환하더라도 트랜잭션이 롤백되면 승자로 처리하지 않는다. 교환은 소비 커밋이 확인된 후 트랜잭션 밖에서 하며, 차후 연결 저장에서도 사용한 앱 세대가 현재 세대인지 다시 대조한다. [PostgreSQL Read Committed](https://www.postgresql.org/docs/17/transaction-iso.html#XACT-READ-COMMITTED)
- **후속 앱 설정의 조건**은 회원 본인 앱 등재·교체·해제의 권위 세대를 한 행에서 관리하고, 앱 값 쌍이 실제로 바뀌거나 연결이 해제되면 같은 트랜잭션에서 세대를 증가시키는 것이다. 비활성화 뒤에도 세대를 되감거나 행을 재생성해 이전 값을 재사용하지 않는다. 새 요청을 발급하거나 이전 요청을 취소할 때도 앱 세대 → 상태 순으로 잠근다. 발급은 DB 기준 10분 범위와 정확히 저장된 만료값을 사용하며, 사용자·환경마다 미소비·미취소 요청은 한 건이므로 기존 요청을 취소하고 대체 요청을 같은 트랜잭션에 기록한다. 이번 후보의 권위 행은 이 동작을 입증하는 대역이다. 실제 앱 키 저장·발급 RPC·연결 저장은 다음 경계에서 검토한다.
- 두 표에 RLS를 켰으며, `PUBLIC`·`anon`·`authenticated`·`service_role`의 표 직접 권한을 회수한다. 상태 소비 함수는 빈 `search_path`를 지정하고 `service_role`에 실행 권한만 준다. 설치는 한 트랜잭션에서 함수 정의와 권한 회수까지 마친다. 공용 `user_api_keys`와 운영 마이그레이션은 이 후보의 범위 밖이다. [PostgreSQL SECURITY DEFINER 권한](https://www.postgresql.org/docs/17/sql-createfunction.html#SQL-CREATEFUNCTION-SECURITY)
- [실제 격리 시험](../tests/sql/tiktok_oauth_state.test.mjs) 최종 **11/11**, 기존 OAuth 모의 **9/9**. 두 독립 연결 중 한 건 소비·다른 회원의 독립 처리, 틀린 회원/nonce/환경/세대/만료/콜백·재사용 0건, 세대 교체 양방향·교체 롤백, 소비 롤백과 대기 쿼리 취소, 잠금 중 만료, 직접 접근 차단을 확인했다. `_fixtureGuard`로 확인한 로컬 PostgreSQL 17에 `qa_aif_tiktok_oauth_state_20261126` 하나를 새로 만들었다. 전후 이름 조회와 생성 OID를 대조하고, 종료 시 열린 연결 0과 삭제 뒤 잔류 0을 확인했다. 운영 DB·실계정·실 OAuth·빌드·배포 미실행. 후보 SHA-256 `6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7`.

### 2026-11-26 격리 DB 후보 — OAuth 요청 발급 (`msg_60898dc4f198`)

- [발급 SQL](../tests/sql/candidates/aif_tiktok_oauth_issue_candidate.sql)은 수락된 소비 후보 `073823da9`를 변경 없이 먼저 적용하고 `aif_tiktok_issue_oauth_state`와 상태 지문 고유 인덱스를 추가한다. 지문은 회원 간에도 중복 발급할 수 없다. 인증된 서버가 검증 세션의 회원 번호와 활성 본인 앱의 현재 세대를 전달한다. 함수는 `sandbox`, 두 가지 서로 다른 소문자 SHA-256 지문, 고정 콜백 주소, 현재 앱 세대를 대조한다. 앱 세대 → 미소비·미취소 상태 순으로 잠근 뒤 DB 시계로 만료가 지금보다 늦고 10분 이내인지 검사한다. [PostgreSQL 행 잠금](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS), [DB 시계](https://www.postgresql.org/docs/17/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT)
- 발급은 기존 미소비 요청을 만료 여부와 관계없이 무효화하고 새 요청을 같은 트랜잭션에서 기록한다. 새 지문이 이미 저장됐거나 다른 연결의 지문 잠금을 기다리다 만료되면, 무효화도 되돌리고 `false`를 돌려준다. 예상 밖 삽입 오류나 호출자의 롤백에도 이전 행 전체가 보존된다. 발급이 먼저 커밋되면 이전 콜백은 거절되고, 소비가 먼저 커밋되면 그 기록을 유지한 채 새 요청을 연다. 활성 앱 세대의 교체와도 같은 순서로 경합한다. [PostgreSQL Read Committed](https://www.postgresql.org/docs/17/transaction-iso.html#XACT-READ-COMMITTED)
- 실제 서버 연결 시에는 발급 커밋 확인 뒤에만 쿠키와 인증 주소를 내보낸다. 발급과 소비에 동일한 저장 만료값(epoch 밀리초)을 쓰며, 실패·불명확한 응답에서는 해당 주소로 진행하지 않는다. 대상 회원과 앱 세대는 브라우저 입력이 아닌 서버가 조회한 현재 값으로 결정한다. 발급 함수에는 `service_role` 실행 권한만 있고, 두 표의 직접 접근 권한은 기존 소비 후보와 같이 회수된 상태다. [PostgreSQL SECURITY DEFINER 권한](https://www.postgresql.org/docs/17/sql-createfunction.html#SQL-CREATEFUNCTION-SECURITY)
- [실제 격리 시험](../tests/sql/tiktok_oauth_issue.test.mjs) **13/13**. 잘못된 회원·세대·환경·콜백·지문·만료 및 권한 거절, 만료된 이전 요청의 정상 교체, 기존·동시 지문 중복, 삽입 오류와 트랜잭션 롤백에서 이전 행 보존을 확인했다. 발급/소비·발급/교체 각 양방향 경합, 같은 회원의 대기 요청 한 건·다른 회원의 독립 발급, 지문 충돌 대기 중 만료도 확인했다. `_fixtureGuard`로 고정한 로컬 PostgreSQL 17에서 새 `qa_aif_tiktok_oauth_issue_20261126`만 사용했다. 시작 전 이름 없음, 종료 시 생성 OID와 열린 연결 0 대조, 삭제 뒤 이름·OID 잔류 0을 확인했다. 후보 SHA-256 `5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff`. 공용 키 저장소·운영 마이그레이션·실제 OAuth·배포는 후속 범위다.

### 2026-11-26 설계 — 회원 앱 등록·세대 관리와 상태 조회 (`msg_2cd515749770`)

기준은 OAuth 검증 `6fc5b0d89`, 소비 `073823da9`, 발급 `574358841`이다. 이번에는 저장 위치와 후속 경로를 제안한다. 운영 DB·회원 키·공급자 호출과 코드·SQL 변경은 확인 범위 밖이다.

#### 앱 쌍의 저장 위치

| 방안 | 근거와 영향 |
|---|---|
| **권고 · 틱톡 샌드박스 권위 행에 서버 암호문 보관** | `aif_tiktok_oauth_app_generations`의 회원·환경별 한 행에 앱 쌍 암호문과 비교 지문을 둔다. 두 값과 세대, 대기 요청 취소를 한 트랜잭션으로 보장할 수 있다. 기존 AI 인플루언서 「API키등록·플랫폼연동」 화면과 `checkProgramAccessApi()`·서버 DB 클라이언트를 재사용한다. 앞서 제안한 공용 표 저장 경로 대신 틱톡 OAuth 앱 자격정보에 한해 전용 저장을 선택하는 안이며, Master의 정책 판정이 선행된다. 적용 영향은 이 앱의 DB 후보와 서버 암호화 비밀에 한정한다. 읽은 코드에는 틱톡 키 저장 경로가 없어 기존 값 이관 계획은 잡지 않는다. 추후 승인된 운영 읽기에서 기존 값이 확인되면 먼저 보고한다. |
| 공용 `user_api_keys`에 새 제공자 추가 | 기존 공용 키 재사용 방식을 따른다. 메인 `app/(dashboard)/api-settings/page.tsx`는 로그인 회원의 `provider, api_key`를 브라우저에서 직접 조회하고 같은 표에 추가·삭제한다. 이 앱의 `src/app/api/connect/route.ts`도 회원 범위 내 공용 값을 저장하며 앱 세대·상태 취소와 결합하지 않는다. 이 방안을 택하면 새 제공자 DB 제약에 더해 틱톡 행의 브라우저 `SELECT`·`INSERT`·`UPDATE`·`DELETE`를 모두 막아야 한다. DB에서 일반 서버 쓰기 경로도 차단하고 전용 RPC 한 곳만 앱 쌍·세대·대기 상태를 함께 바꾸게 한다. 배정 전에 공용 DB/메인 앱 담당과 범위를 조정하며, 기존 제공자의 조회·쓰기·회원 삭제를 회귀 시험한다. |

AES-256-GCM과 회원별 추가 인증 데이터(AAD)는 기존 쇼핑몰 서버 구현의 방식을 참고한다. 틱톡 전용 서버 코드와 별도 관리 키를 사용한다. Client key·secret을 고정 순서의 한 묶음으로 암호화하고, 회원·`sandbox`·용도·앱 세대를 AAD로 묶는다. 암호문 형식 버전과 무작위 nonce를 기록한다. 동일 값 비교에는 임의 nonce 때문에 매번 달라지는 암호문 대신, 암호화와 분리된 서버 비밀로 만든 회원·환경별 HMAC 지문을 쓴다. 지문·암호문·secret은 브라우저 상태 응답에 포함하지 않는다. 비교 키나 저장 암호화 키가 없거나 풀 수 없으면 연동을 멈춘다. 저장 암호화 키 교체는 회원이 자기 앱 값을 교체하는 절차와 분리해 후속 검토한다. [쇼핑몰 서버 암호화 구현](../../mall-builder/src/lib/secretBox.ts), [회원 본인 앱 규칙](../../docs/TOP_RULE_PERSONAL_ACCOUNT_API.md)

설정 화면은 등록·교체·해제 전후에 등록 여부와 연결 상태만 읽는다. Client key와 Client secret은 회원이 저장 요청에 직접 넣으며, 그 뒤 화면에서 두 값을 다시 읽거나 입력칸에 되채우지 않는다. 인증 주소에 들어가는 Client key는 TikTok 규격의 공개 앱 식별자다. 서버는 검증 세션과 해당 회원 앱 행으로만 조회하고, 본인 값이 없거나 비활성·오류일 때에는 운영자·다른 회원 값으로 대신 연결하지 않는다.

#### 등록·교체·비활성 처리

1. 같은 출처의 등록 요청에서 AIMaster 세션과 프로그램 권한, 지정 시험 회원·샌드박스 설정을 확인한다. 브라우저는 본인 앱 값 두 개와 요청 동작만 제출한다. 서버가 회원 번호·환경·예상 현재 세대를 얻고 앱 쌍을 검사해 암호화한다. 값 하나만 유효하거나 비어 있으면 저장하지 않는다. `expected_generation`은 서버 조회에서만 얻는다.
2. 서버 전용 저장 RPC가 `(user_id, environment)` 권위 행을 잠근다. 행이 없는 경우에 한해 세대 1을 생성한다. 동시 첫 등록은 고유 키로 한 건만 생성하고, 나머지는 먼저 저장된 행을 덮지 않는다. 기존 행의 세대가 서버가 읽은 예상 값과 다르면 변경을 거부한다. 활성 상태에서 같은 지문을 다시 저장하면 **세대·취소 시각·대기 상태 모두 그대로** 둔다. 암호문이 달라진 것만으로 교체를 판단하지 않는다. 저장 응답이 불명확하면 서버에서 현재 상태를 읽어 확인하고 자동 재요청을 하지 않는다.
3. 실제 교체·재활성·첫 비활성의 잠금 순서는 **앱 세대 → 대기 상태 → 이후 연결 기록**이다. 활성 앱 쌍·세대 증가·기존 미사용 상태 취소를 같은 트랜잭션으로 처리한다. 비활성은 세대를 한 번 증가시키고 활성 앱 쌍을 지운 뒤 대기 상태를 취소한다. 이미 비활성인 행의 재요청은 효과가 없다. 권위 행은 비활성화한 뒤에도 보존하고, 같은 앱 쌍을 다시 등록할 때 새 세대를 쓴다. 세대 최댓값에 닿으면 중단한다. 회원 삭제의 외래 키 정리 외에 행을 지웠다가 세대 1을 다시 쓰는 길은 두지 않는다. 실패나 롤백에서는 암호문·세대·활성 상태·이전 요청을 모두 보존한다.
4. 비활성은 즉시 로컬 교환·저장·전송을 차단한다. 외부 권한 취소의 성공을 의미하지 않는다. 기존 틱톡 연결이 생긴 이후 앱 쌍을 교체하거나 지우는 흐름에서는 기존 앱으로 권한을 취소할 방법을 마련하고, 원격 해제의 결과가 불명확하면 상태를 따로 표시한다. 권위 행에 저장하는 값만으로 샌드박스 자격정보의 공급자 유효성까지 확인했다고 표시하지 않는다.

#### 상태 조회와 콜백 순서

| 동작 | 후속 서버 규칙 |
|---|---|
| **최소 조회 방식** | `aif_tiktok_get_pending_oauth_state(p_user_id, p_environment, p_state_hash)`를 제안한다. 기존 두 표의 직접 `SELECT` 회수는 유지한다. 빈 `search_path`를 지정한 함수에 `service_role` 실행권만 준다. 정확한 회원·`sandbox`·지문 및 활성 권위 행의 현재 세대에 해당하는 미소비·미취소·미만료 행 0/1건만 읽는다. 반환은 `app_generation`, `callback_uri`, `browser_nonce_hash`, `expires_at_ms`로 충분하다. 어댑터가 검증된 조회 조건으로 `memberId`, `mode`, `stateHash`를 채우고 `consumedAt: null`로 변환해 기존 `loadState`에 전달한다. 앱 쌍·토큰·다른 회원 상태 목록은 이 함수에서 읽지 않는다. `app_generation`과 `expires_at_ms`는 변환 뒤 JS 안전 정수인지 확인한다. |
| 조회 대안 | 조회 없이 SQL에서 `state`와 브라우저 nonce 지문을 검증하며 소비하는 단일 함수도 가능하다. 다만 이 선택은 현재 `loadState`와 검증 로직, 정확한 저장 만료값을 확인하는 소비 후보를 함께 바꿔야 한다. 우선 최소 조회 함수를 써서 수락된 소비를 재사용한다. 읽기 결과만으로 소비 성공을 판단할 수 없으므로 소비 RPC에서 동일 조건과 DB 시계를 다시 검사한다. |
| 연결 시작 | 서버가 읽은 활성 앱 설정에서 현재 세대와 DB 시각을 가져와 `prepareTikTokOAuth()`의 만료 입력에 사용한다. 수락된 발급 RPC가 같은 세대와 만료를 확인한다. **발급 커밋이 확인된 뒤에만** 고정 TikTok 인증 주소와 브라우저 nonce 쿠키를 내보낸다. 쿠키는 호스트 전용·`Secure`·`HttpOnly`·`SameSite=Lax`로 남은 유효기간에만 둔다. 콜백 처리가 뒤늦게 와도 새 요청의 쿠키를 지우지 않도록 상태별 쿠키 이름을 후속 시험에 포함한다. 발급 응답이 불명확하면 주소나 쿠키를 내보내지 않고, 다음 발급은 사용자가 새로 요청할 때만 진행한다. |
| 콜백과 교환 | 세션 회원·서버 모드·DB의 활성 앱 세대로 검증을 시작한다. 브라우저 입력은 콜백 URL의 공급자 응답과 해당 nonce 쿠키로 제한한다. 상태가 일치하면 소비 RPC의 동일 조건을 호출한다. 유효한 동의 거절·권한 부족 응답도 상태는 소비하며 코드 교환은 하지 않는다. 불일치·만료·옛 세대는 외부 호출 없이 끝낸다. **소비 커밋이 이 요청에 성공으로 확인된 경우에만** 교환 자격이 생긴다. 불명확한 응답 후 DB에서 소비된 행을 읽더라도 그 콜백이 승자였다는 근거가 되지 않는다. 같은 코드의 자동 재호출은 하지 않는다. |
| 회전과 다음 쓰기 | 교환 바로 전에 같은 회원·환경·세대의 활성 앱 쌍과 연결 수정 번호를 서버에서 다시 읽고, 달라졌으면 중단한다. HTTP 교환 동안 DB 잠금을 유지하지 않으므로 그 사이 앱이 바뀌면 이전 앱으로 요청이 이미 나갈 수 있다. 이후 저장은 한 트랜잭션에서 권위 행을 다시 잠그고 **활성·같은 세대·같은 회원/환경·같은 상태 지문의 소비 행·아직 저장에 사용되지 않은 소비 기록·예상 연결 수정 번호**를 다시 확인한다. 토큰 응답의 정확한 권한·유효한 `open_id`·만료를 검사하고 이미 연결된 다른 틱톡 계정을 덮어쓰지 않는다. 모든 조건이 맞으면 암호화한 토큰과 소비 행의 저장 완료 표시를 함께 기록하고 연결 수정 번호를 증가시킨다. 이렇게 하면 이전 세대와 늦게 도착한 응답이 새로운 연결을 덮어쓰지 못한다. 저장 또는 교환 응답이 불명확하면 토큰을 내보내지 않고 연결 상태를 대조하며 같은 코드를 다시 교환하지 않는다. |

#### 다음 구현 경로와 검증 범위

| 순서 | 예상 경로 | 시험과 영향 범위 |
|---|---|---|
| 1. 전용 저장과 조회 후보 | `tests/sql/candidates/aif_tiktok_oauth_app_state_candidate.sql` 및 `tests/sql/tiktok_oauth_app_state.test.mjs`. 기존 발급·소비 후보를 고정 SHA로 먼저 불러온다. | `_fixtureGuard` 격리 PostgreSQL에서 최초/동시 등록, 같은 값 무변경, 교체·비활성·재활성 세대 단조 증가, 잘못된 기대 세대·삽입 실패·롤백 시 상태 보존, 발급/소비와 교체 양방향, 최소 조회의 회원·만료·취소 경계, 브라우저 역할과 `service_role` 직접 표 접근 차단을 확인한다. 운영 마이그레이션 등록은 후속 승인이다. |
| 2. 서버 보관 모듈과 모의 연결 | `src/lib/tiktok/credentials.ts`·`src/lib/tiktok/store.ts`, `tests/tiktokOAuthStore.test.mjs`. `oauth.ts`의 기존 `loadState` 검증을 재사용한다. | 합성 설정으로 암복호화·AAD 바꿔치기·서버 비밀 누락·동일 지문·읽기 응답 숫자 검사·유효기간을 확인한다. 주입한 모의 DB로 회원·환경·세대 전달, 거절과 응답 불명확에서 다음 호출 차단, 브라우저 응답 비노출을 시험한다. 공용 제공자 제약·다른 프로그램·P3에는 쓰지 않는다. |
| 3. 라우트와 후속 저장 | `src/app/api/tiktok/route.ts`, `src/app/api/tiktok/start/route.ts`, `src/app/api/tiktok/callback/route.ts`, `tests/tiktokOAuthRoutes.test.mjs`. 토큰 저장과 해제는 연결 표·저장 승인 조건을 먼저 격리 검증한 뒤 붙인다. | 스위치 기본 꺼짐, 이용권·같은 출처, 발급 이전 쿠키/주소 0, 소비 이전 교환 0, 두 탭의 쿠키 충돌, 거절·알 수 없는 응답·회전 시 차단, 수정 번호와 소비 증거 재사용 방지를 모의 확인한다. 실제 앱 설정 화면·Vercel 비밀 등록·운영 호스트 콜백·빌드·배포·실계정 OAuth는 별도 범위와 승인으로 진행한다. |

이번 결론은 전용 저장 위치 승인을 전제로 한 설계다. 공용 저장 방식이 필요하다고 결정되면 그 변경 경로와 권한을 Master에게 먼저 제출하고 해당 역할과 조정한다. 기존 `user_api_keys`를 통한 다른 제공자 등록·읽기 규칙은 이 제안의 테스트와 구현 범위 밖이다.

### 2026-11-26 격리 DB 후보 — OAuth 상태 최소 조회 (`msg_a7aa29f87f53`)

- Master는 공용 회원 키 원칙을 유지하고 전용 자격정보 저장 채택을 보류했다. [조회 후보](../tests/sql/candidates/aif_tiktok_oauth_state_lookup_candidate.sql)는 수락된 소비 `073823da9`와 발급 `574358841`을 고정 SHA로 먼저 불러온다. 이번 변경은 조회 함수 `aif_tiktok_get_pending_oauth_state`만 추가한다.
- 서버가 검증한 회원·`sandbox`·정확한 상태 지문으로 활성 앱의 현재 세대에 해당하는 미소비·미취소 상태를 찾는다. DB의 `clock_timestamp()` 기준으로 만료됐으면 0행이다. 일치하는 경우 `app_generation`, `callback_uri`, `browser_nonce_hash`, `expires_at_ms`만 한 행으로 돌려준다. 함수의 `search_path`는 비워 두고 `service_role`에 실행 권한만 부여한다. 기존 표의 RLS와 직접 접근 권한은 유지한다.
- **조회 성공은 코드 교환 허용이 아니다.** 서버의 `loadState`에서 네 값을 기존 검증에 연결하고, 같은 요청에서 원자 소비의 커밋이 성공으로 확인돼야 교환할 수 있다. 그 사이 이전 요청 취소·소비·만료나 앱 비활성·세대 변경이 생기면 기존 소비 함수가 거절한다. 조회 값이나 소비 응답이 불명확하면 교환을 시작하지 않는다.
- [격리 시험](../tests/sql/tiktok_oauth_state_lookup.test.mjs) Windows PostgreSQL 17 **7/7**. 읽기 전용 트랜잭션에서 정확히 네 값 반환과 표 변경 0건, 다른 회원·환경·지문 0행, 브라우저 역할 거절 및 `service_role` 직접 표 조회 거절을 확인했다. 정상 조회 뒤 새 요청 발급·소비·세대 변경·비활성·만료를 적용했을 때 기존 상태 소비가 모두 거절됐다. `_fixtureGuard`로 고정한 새 `qa_aif_tiktok_state_lookup_20261126`에서만 실행하고, 시작 전 이름 없음과 종료 시 OID·열린 연결 0을 대조한 뒤 삭제 및 잔류 0을 확인했다. 후보 SHA-256 `b101ccff04b3ffaf2a0e05af31827be3b5adc4b6b298ced84cd6d97f01a0eb5f`. 회원 자격정보·운영 DB·라우트·실 OAuth·빌드·배포·P3는 이 회차에 다루지 않았다.

### 2026-11-26 서버 어댑터 모의 — 발급·조회·소비 (`msg_006a7baca4b1`)

- [`store.ts`](../src/lib/tiktok/store.ts)는 주입된 서버 RPC 함수만 받아 `574358841` 발급, `f9166bfaf` 최소 조회, `073823da9` 소비 함수로 연결한다. 검증 서버에서 정한 회원·샌드박스에 묶고 상태 지문이 정확할 때만 호출한다. 발급의 `p_expires_at_ms`와 소비의 `p_expected_expiry_ms`에 같은 저장 만료값을 전달한다. 원문 state·nonce·OAuth 코드·앱 키·토큰을 인자로 넘기지 않는다.
- 조회는 네 열만 담긴 한 행에서만 `loadState`용 결과를 만든다. `bigint`는 안전한 양의 정수나 같은 값의 10진 문자열만 허용한다. 회원·환경·상태 지문은 서버 조회 조건에서, 콜백·브라우저 nonce 지문은 검증한 반환값에서 얻는다. 0행·`null`·복수행·잘못된 열이나 값·RPC 오류·예외는 `null`로 반환한다. 조회만으로 상태가 소비되거나 다음 교환이 자동으로 시작되지 않는다.
- 쓰기는 `error: null`과 boolean `true`가 명확할 때만 `ok: true`를 반환한다. HTTP 상태가 함께 오면 2xx도 확인한다. 명확한 `false`는 거절, 나머지 응답은 미확인, 예외는 별도 실패로 전달한다. 입력 불일치는 호출 전에 차단한다. 오류 원문은 응답·로그에 내보내지 않으며 어떠한 경우도 어댑터에서 자동 재호출하지 않는다. 실제 라우트는 확인된 `ok: true`로만 발급 뒤 리디렉션 또는 소비 뒤 교환을 진행해야 한다.
- [어댑터 모의](../tests/tiktokOAuthStore.test.mjs) **8/8**, 기존 OAuth 집중 **9/9**, TypeScript 검사(`--noEmit --incremental false`) 통과. 모든 RPC를 모의로 호출했다. DB 접속·SQL 변경·공용 키 저장·라우트·실 OAuth·빌드·배포·P3는 이 회차 범위 밖이다.

### 2026-11-26 공용 `user_api_keys`의 TikTok 샌드박스 앱 자격정보 보호 (`msg_483a9edfba56`)

Master 결정에 따라 회원 본인의 공용 `public.user_api_keys`를 쓴다. 앞 절의 별도 저장 제안(`c7b42f8dc`)에서 세대 잠금과 암호화 원칙을 가져오고, 수락된 상태 어댑터(`ebd6d652d`)의 성공 판정 기준을 이어간다. 아래는 저장소 소스 대조 결과와 후속 설계다. 실제 DB의 역할, 정책, 함수, 외래 키는 이번에 조회하지 않았다.

#### 현재 경로와 적용 조건

| 경로 | 소스에서 확인한 동작과 필요한 조치 |
|---|---|
| [공용 API 설정 화면](../../app/(dashboard)/api-settings/page.tsx) | 브라우저가 자기 회원의 `provider, api_key`를 읽고 `(user_id, provider)`로 직접 등록·삭제한다. 기존 공급자는 유지하고, TikTok 두 행은 DB의 브라우저 역할 정책에서 조회와 변경을 막는다. 화면 목록에서만 숨기면 직접 요청에 대응할 수 없다. |
| [스튜디오 공용 연결 API](../src/app/api/connect/route.ts) · [공용 키 조회 도우미](../../lib/apiKeys.ts) · [Cloudflare 전용 API](../../app/api/user/cloudflare-keys/route.ts) | 스튜디오의 서비스 권한 조회는 `CONNECT_APPS`로 제한하고, 쓰기는 이 목록의 공급자를 회원별로 올린다. 공용 도우미는 단일 공급자로 조회하고, Cloudflare는 자기 공급자 목록으로 조회·등록·삭제한다. 각 목록과 타입은 그대로 두고 TikTok 두 공급자는 전용 경로에서만 받는다. DB에서도 범용 쓰기를 차단한다. |
| [관리자 사용량 조회](../../app/api/admin/system-usage/route.ts) · [관리자 회원 삭제](../../app/api/admin/members/route.ts) | 사용량은 회원·공급자 목록과 테이블 집계를 읽으므로 새 공급자 표기가 집계에 미치는 영향을 메인 담당과 확인한다. 회원 삭제는 `auth.admin.deleteUser`를 호출한다. 공용 키 삭제에서 실제로 작동하는 FK·트리거와 실행 역할을 확인한 뒤 정상적인 계정 삭제를 동일한 트랜잭션에서 보존해야 한다. |
| [공급자 제약](../../supabase/migrations/0078_user_api_keys_xai.sql) · [Threads 분리 선례](../../supabase/migrations/0017_split_threads_app_credentials.sql) | 추적된 변경은 공급자만 대상으로 하는 CHECK와 회원·공급자 키 조합의 사용을 보여 준다. 후속 변경은 전용 공급자 두 값만 추가하고 기존 값 및 제약은 보존한다. 승인된 메타데이터 확인에서 정의, 제약이 붙은 열, 고유 인덱스 또는 기존 값이 예상과 다르면 수정 전에 멈춘다. |

#### 저장과 역할

- 예약 공급자는 `tiktok_sandbox_client_key`, `tiktok_sandbox_client_secret`이다. 서버는 각 `api_key` 값을 버전 있는 AES-256-GCM 암호문으로 저장한다. 무작위 nonce를 행마다 새로 만들고, 인증 부가 데이터에 회원 UUID, 고정 `sandbox`, 정확한 공급자, 앱 세대를 묶는다. 버전이나 이 값이 어긋나면 복호화를 중단한다. 같은 쌍인지 비교할 때는 암호화 키와 분리한 서버 비밀로 HMAC을 계산한다. 회원·환경·버전과 순서 및 길이를 명시한 두 값을 입력으로 쓰고 지문은 `aif_tiktok_oauth_app_generations`에만 둔다. 키 교체 기간에는 비교 키 버전을 구분하고, 모르는 버전을 동일한 쌍으로 판단하지 않는다. 키 누락 시 기능을 닫고, 다른 회원·운영자 값으로 대체하지 않는다.
- 브라우저의 `anon`과 `authenticated`에는 기존 회원별 RLS에 더해 예약 공급자를 제외하는 `AS RESTRICTIVE` 정책을 둔다. `USING`은 조회와 기존 행의 변경·삭제를, `WITH CHECK`는 삽입과 변경 후 값을 제한한다. 이전 값이 일반 공급자여도 새 값이 예약 공급자면 차단된다. 유효한 기존 정책과 GRANT는 보존하고 실제 Data API 역할로 검사한다. 테이블·열 GRANT의 범위에는 공급자 값에 따른 행 구분이 없다. [PostgreSQL RLS 정책](https://www.postgresql.org/docs/17/sql-createpolicy.html)
- `service_role`처럼 RLS를 우회하는 역할의 쓰기는 예약 공급자의 `OLD`·`NEW`를 확인하는 행 트리거로 막는다. 트리거는 호출자 권한으로 실행하고 전용 함수의 NOLOGIN 소유자가 `current_user`인 경우에만 해당 행을 바꿀 수 있게 한다. 일반 역할, 테이블 소유자 이름, 요청에서 설정 가능한 값에 예외를 주지 않는다. 기존 `SECURITY DEFINER` 함수, 범용 쓰기, `TRUNCATE` 권한, 역할 상속과 `SET ROLE`, 트리거 비활성화 및 DDL 경로도 확인한다. 허용된 일반 공급자 동작을 보존할 수 있을 때만 공유 권한을 조정한다. 관리자 권한 자체는 별도의 신뢰 경계다. [PostgreSQL 행 보안](https://www.postgresql.org/docs/17/ddl-rowsecurity.html) · [트리거 실행](https://www.postgresql.org/docs/17/trigger-definition.html)
- 전용 서버 연결은 별도 `LOGIN` 역할로 제한한다. 할당된 상태 확인·앱 쌍 읽기·등록·비활성화 함수의 `EXECUTE`와 필요한 스키마 사용 권한만 준다. `NOINHERIT`, `NOBYPASSRLS`로 시작하고 테이블 직접 권한 및 우회 가능한 멤버십을 주지 않는다. `SECURITY DEFINER` 함수는 테이블 소유권이나 `BYPASSRLS`가 없는 전용 NOLOGIN 역할로 만들고, 필요한 열·테이블과 예약 행의 권한만 부여한다. `search_path`를 비우고 모든 객체를 완전 수식한다. 생성과 같은 트랜잭션에서 기본 `PUBLIC EXECUTE`를 회수하고 `anon`, `authenticated`, `service_role`, `authenticator`의 실행·간접 호출·역할 승격 경로가 없는지 확인한다. 현재 수락된 상태 RPC 3개와 그 권한은 이 설계에서 그대로 쓴다. [PostgreSQL 함수 권한](https://www.postgresql.org/docs/17/sql-createfunction.html)
- 전용 HTTP 경로는 검증된 회원 세션의 `checkProgramAccessApi()`, 샌드박스 시험 대상 조건, 쓰기의 동일 출처를 모두 통과한 뒤 회원 UUID를 정한다. DB는 전용 연결이 보낸 회원 값을 신뢰하므로 브라우저에서 회원 UUID·세대·공급자·환경을 받지 않는다. 브라우저는 두 값을 한 번에 보내고 등록 여부와 연결 상태만 받는다. Client key는 TikTok 인증 요청에 필요한 공개 식별자로만 사용한다. Client secret·암호문·지문·공급자 오류 원문은 브라우저나 로그에 반환하지 않는다.
- 공용 서비스 역할이 기존 테이블 전체 SELECT와 RLS 우회 권한을 함께 갖고 있으면 예약 행의 암호문을 읽을 수 있다. 일반 API·내보내기·로그에서도 이 행을 배제하는지 검사하며, 복호화 키는 전용 서버 실행 경로에만 둔다. 공용 서비스의 암호문 조회까지 차단해야 하면 일반 공급자만 제공하는 뷰 또는 전용 RPC로 기존 호출부를 먼저 이관한 뒤 테이블 직접 권한을 회수해야 한다. 이관 때문에 기존 동작을 보존할 수 없거나 역할을 분리할 수 없으면 기능을 비활성 상태로 두고, 공용 저장소에는 참조만 유지하고 암호문은 별도 보호 저장소에 두는 안을 Master에게 제안한다.

#### 한 트랜잭션의 변경과 성공 판정

1. 등록·교체·비활성화는 회원·환경의 권위 행을 먼저 만들거나 잠근다. 서버는 기존 세대를 읽어 예상 세대에 붙인 암호문을 보내고, DB는 잠금 아래 현재 세대가 일치하는지 검증한다. 두 RPC의 잠금 순서에 맞춰 권위 행 다음에 상태 행을 잠근다. 최초 동시 저장과 이미 바뀐 세대는 각각 한 승자만 허용한다. 활성 상태의 같은 쌍은 지문과 두 행이 모두 맞을 때만 변경 없이 끝낸다.
2. 실제 교체는 다음 세대에 묶인 두 행과 지문을 함께 저장하고 미사용 OAuth 상태를 취소한다. 비활성화는 두 공급자 행과 지문을 제거하고 대기 상태를 취소한 뒤 비활성 플래그를 기록한다. 세대는 한 번만 늘리고 비활성 권위 행을 남겨 번호 재사용을 막는다. 한 행만 저장됐거나 예상 세대가 틀리거나 안전한 정수 범위를 넘으면 전체를 롤백한다. 조회는 같은 스냅샷에서 활성 세대와 두 행이 일치할 때만 쌍을 반환한다. 뒤늦은 콜백의 저장은 기존 설계대로 세대와 소비 증거를 다시 확인해야 한다.
3. 회원 삭제에서는 FK 연쇄 삭제도 행 트리거를 실행할 수 있으므로 실행 문맥을 격리 환경에서 확인한다. 기존 경로에서 예약 행을 안전하게 지울 수 없으면, 기존 승인된 삭제가 호출하는 부모 행의 좁은 삭제 훅을 검토한다. 실제 회원 삭제 트랜잭션에서 해당 회원의 대기 상태·앱 쌍을 정리하도록 하고, 다른 회원이나 평소 공용 쓰기에 삭제 권한을 주지 않는다. 등록과 회원 삭제가 겹칠 때 FK 잠금 순서, 고아 행 방지, 실패 시 부모 삭제까지 롤백됨을 확인한 뒤 채택한다. [PostgreSQL 트리거와 참조 동작](https://www.postgresql.org/docs/17/trigger-definition.html)
4. 실제 PostgREST 연결은 원래의 `data`, `error`, `status`를 그대로 전달한다. `error`가 명시적으로 `null`이고 원본 HTTP 상태가 2xx이며 응답 데이터가 해당 함수의 성공 형태일 때만 성공으로 처리한다. 중간 래퍼가 누락된 오류나 상태를 `null` 또는 `200`으로 채우거나 실패를 성공으로 정규화하면 안 된다. 직접 PostgreSQL 연결에는 HTTP 상태가 없으므로 그 경우 별도 계약으로 기대한 결과와 실제 COMMIT 확인을 모두 요구한다. 결과를 잃었거나 불확실하면 같은 쓰기나 OAuth 교환을 자동 재시도하지 않고 현재 등록 상태를 다시 확인한다. [수락된 상태 어댑터](../src/lib/tiktok/store.ts)

#### 승인과 검증 순서

| 단계 | 범위 |
|---|---|
| 1. 공동 검토 | Master와 공유 DB 담당이 신규 `supabase/migrations/<승인 번호>_tiktok_shared_app_credentials.sql` 범위를 검토한다. 별도 승인 뒤에만 `pg_constraint`, `pg_index`, `pg_class`, `pg_policy`, `pg_proc`, `pg_trigger`, `pg_auth_members`, 유효한 ACL로 정의·소유자·역할 경로를 확인한다. `public.user_api_keys`, 기존 키 함수·뷰와 `auth.users` 삭제 관련 권한을 포함한다. 기존 마이그레이션은 보존하며 회원 키 값은 조회 대상에서 제외한다. 기존 설정과 관리자 경로의 수정이 필요한 경우 메인 담당과 위 경로별로 조정한다. |
| 2. 격리 시험 | `tests/sql/candidates/aif_tiktok_shared_credentials_candidate.sql`, `tests/sql/tiktok_shared_credentials.test.mjs`에 확인된 RLS·권한과 삭제 동작을 재현한다. 브라우저 직접 조회와 모든 변경, 일반↔예약 공급자 변경, 범용 서버 및 기존 definer 경로, 권한 상속·직접 함수 실행·트리거 우회, 기존 공급자 자기 키 등록·조회·삭제를 검사한다. 동시 최초 저장·교체·비활성화, 두 번째 행 실패 시 롤백, 이전 대기 상태 소비 거절, 회원 삭제와 등록 경합 및 다른 회원 보존을 확인한다. 합성 자격정보만 쓴다. |
| 3. 서버 검증 | 후속 `src/lib/tiktok/credentials.ts`, `src/app/api/tiktok/route.ts`, `tests/tiktokOAuthCredentials.test.mjs`에서 권한·회원 경계, 암호문 바꿔치기·검증 실패, 상태만 반환하는 응답, 원본 비정상 상태·오류·커밋 응답 유실, 재시도 0을 모의 검증한다. 실제 연동과 배포는 검증 결과를 보고한 뒤 별도로 승인받는다. |
| 4. 되돌리기 | 먼저 샌드박스 진입을 끄고 전용 쓰기·연결 권한을 회수한다. 이후 실패 요청과 대기 상태를 확인한다. 예약 행이 남아 있는 동안 브라우저 RLS와 서버 쓰기 차단은 유지한다. 승인된 이동 또는 삭제 후 예약 행이 없음을 확인했을 때만 새 공급자 값과 추가 권한을 되돌리고, 기존 공급자 목록·제약·설정·회원 삭제 동작을 다시 대조한다. |

이번 작업은 설계 문서에 한 절을 추가하는 범위다. 공용 DB의 실제 권한을 검증하거나 운영에 적용하는 절차는 후속 승인 항목이다.

### 2026-11-26 합성 PostgreSQL에서 공용 TikTok 앱 자격정보 보호 시험 (`msg_066e9226fd0e`)

- [SQL 후보](../tests/sql/candidates/aif_tiktok_shared_credentials_candidate.sql)와 [시험](../tests/sql/tiktok_shared_credentials.test.mjs). `node --test ai-influencer-studio/tests/sql/tiktok_shared_credentials.test.mjs`로 Windows PostgreSQL 17.11에서 **12/12 통과**. 소비 `073823da9` → 발급 `574358841` → 최소 조회 `f9166bfaf`의 SQL SHA-256을 대조한 뒤 같은 시험 DB에 순서대로 올렸다. 신규 SQL의 LF 기준 SHA-256은 `3cae3dbf421766cbe51914f8b6a783a40bee52fc72cc4b1af6163557938b43f4`다.
- 기존 공급자 소유 회원의 조회·등록·갱신·삭제가 통과했다. 브라우저에서 예약 행은 조회 0건이며 직접 삽입·변경·삭제로 바뀌지 않았다. `service_role`과 범용 definer 대역의 예약 행 쓰기, 일반↔예약 공급자 변경, 서비스의 전체 비우기·트리거 비활성화가 차단됐다. **`service_role`은 전체 SELECT와 RLS 우회 권한으로 합성 암호문 대역 두 행을 실제로 읽었다.** 전용 접속 역할 대역은 앱 세대·쌍 조회와 변경 함수만 실행했고 테이블 직접 조회·변경, 내부 잠금 함수 실행, 소유자 역할 전환은 거절됐다. 실제 LOGIN 발급과 암호화·복호화는 시험 범위 밖이며 복호화 키를 사용하지 않았다.
- 같은 지문의 재등록은 저장값·세대·대기 상태를 보존했다. 두 번째 행 제약 위반 시 최초 저장과 교체가 각각 전부 원복됐다. 교체·비활성화 때 세대와 두 키 행 및 대기 취소가 함께 반영됐고, 이미 소비된 기록은 유지됐다. 두 최초 등록이 겹치면 하나만 성공했다. 교체 미커밋 중 다른 연결은 이전 스냅샷을 읽었고 기존 콜백의 소비는 잠금에서 대기하다가 교체 커밋 뒤 거절됐다.
- 삭제 훅을 끈 대조 시험에서는 `auth.users`의 기존 연쇄 삭제가 예약 행 트리거의 거절을 받았고 부모 삭제까지 원복됐다. 채택 후보는 실제 부모 행의 `BEFORE DELETE`에서 그 회원의 예약 두 행만 먼저 삭제한다. 나머지 키·세대·상태는 FK가 정리했다. 등록은 권위 행을 잠그기 전에 부모 행의 `FOR KEY SHARE`를 얻었다. 양쪽 순서에서 실제 DB 잠금 대기를 관측했고 회원 삭제 뒤 고아 행은 0건, 다른 회원의 쌍과 상태는 그대로였다. 공용 역할 예외나 자격정보 소유자의 `auth.users` 변경 권한은 두지 않았다.
- 기존 `_fixtureGuard`가 고정한 로컬 Docker 소켓과 컨테이너에서 전용 `qa_aif_tiktok_shared_creds_20261126`만 사용했다. PostgreSQL 역할은 클러스터 객체라 이 DB에만 권한을 부여한 고유 NOLOGIN 대역 3개를 사용했다. 시작 전 이름 없음, 종료 전 DB·역할 OID 일치와 열린 연결 0, 삭제 뒤 이름·OID 잔류 0을 확인했다. 조회 가능한 합성 대역만 썼으며 운영 ACL·운영 기존 함수 및 회원 삭제 경로는 미검증이다. 실제 키·외부 호출·운영 DB·공용 마이그레이션·제품 코드·빌드·배포·P3 변경은 없었다. 다음 검수에서는 합성 시험을 재실행하고 운영 적용을 논의하기 전에 `auth.users` 훅 권한과 공용 서비스 SELECT 범위를 공유 DB 담당과 확인한다.

### 2026-11-26 서버에서 TikTok 앱 키 쌍 암호화·검증 (`msg_2c2e326909b9`)

- [서버 모듈](../src/lib/tiktok/credentials.ts)은 두 개의 독립적인 32바이트 키를 표준 Base64로 주입받는다. `sealPair`는 공용 저장소용 두 공급자의 암호문과 비교 지문을 반환한다. `openPair`는 검증된 서버 회원 범위에서 두 행을 모두 인증한 뒤에만 원래 값을 서버 호출부에 돌려준다. 키 누락·비표준 인코딩·같은 키 재사용, 잘못된 회원·환경·세대·입력, 누락·변조된 행은 `null`이다. 실패 원문이나 키를 로그에 남기지 않는다.
- 각 `box:v1:` 뒤에는 Base64url로 인코딩한 무작위 쌍 ID 16바이트, 행별 nonce 12바이트, AES-256-GCM 인증 태그 16바이트, 암호문이 온다. AAD에는 형식 버전, 회원 UUID, `sandbox`, 정확한 공급자, 세대, 쌍 ID를 묶는다. 두 행에 인증된 공통 쌍 ID가 있어 같은 회원·세대의 다른 저장에서 한 행만 섞어도 거절된다. 비교 지문은 별도 키로 길이와 순서를 고정한 회원·환경·두 값의 HMAC-SHA-256을 계산한다. 동일 쌍은 다시 암호화하거나 세대가 달라져도 같은 지문을 얻고 회원이나 값이 다르면 달라진다.
- [합성 키 시험](../tests/tiktokOAuthCredentials.test.mjs) **10/10**, 기존 상태 처리 **8/8**, OAuth 검증 **9/9**, TypeScript `--noEmit --incremental false` 통과. 별도 AES-GCM 복호화와 HMAC 재계산, nonce, 회원·환경·공급자·세대 교환, 한 행 누락·교체, 헤더·태그·암호문 변조, 폭이나 버전이 다른 봉투, 잘못된 키와 오류 출력 0을 확인했다. 이번 실행은 주입형 모의로 진행했다. 이전 합성 SQL의 `box:v1:` 대역과 실제 Base64url 봉투의 저장 규칙은 후속 연결에서 대조해야 한다. 실제 자격정보·환경 설정·라우트·DB/SQL·외부 OAuth·빌드·배포·P3 변경은 없었다.

### 2026-11-26 격리 DB에서 실제 v1 암호문 저장·조회 (`msg_bfb37f09f165`)

- [SQL 후보](../tests/sql/candidates/aif_tiktok_shared_credentials_candidate.sql)의 입력 검사를 실제 `box:v1:` 형식에 맞췄다. DB는 패딩 없는 Base64url 문자·길이(60~1424자)와 마지막 문자의 미사용 비트만 확인한다. `638d04f37` 서버 모듈의 SHA-256을 고정해 불러온 [시험](../tests/sql/tiktok_shared_credentials.test.mjs)에서 합성 키를 주입했다. 예상 다음 세대로 만든 짧고 긴 봉투를 전용 함수로 저장·조회한 뒤 바이트 일치와 서버 복호화를 확인했다. SQL 후보의 LF 기준 SHA-256은 `009887700471b370ee9791d3ea02a44cdd71a0902272309e9c4bff39e80a02a8`다.
- 문법을 만족하는 변조 봉투, 다른 회원·세대의 봉투, 개별 행을 섞은 쌍은 DB에 저장됐고 서버 인증에서 모두 거절됐다. 잘못된 버전·문자·길이·끝자리 인코딩은 두 행을 넣기 전에 거절됐다. 공용 서비스 역할은 합성 암호문을 조회할 수 있었고 예약 행 쓰기는 차단됐다. 기존 회원 키, 브라우저·전용 실행 권한, 동일 지문의 변화 없음, 교체·비활성·롤백, 콜백 경합, 회원 삭제 양쪽 경합도 계속 통과했다.
- `_fixtureGuard`가 고정한 Windows PostgreSQL 17.11에서 **격리 DB 15/15**, 기존 TikTok 모의 27/27. `qa_aif_tiktok_envelope_20261126` 및 전용 NOLOGIN 대역 3개는 시작 전 이름 없음, 종료 전 OID 일치·연결 0, 삭제 뒤 이름·OID 잔류 0을 확인했다. 시험 연결의 SQL 기록을 제한하고 진단은 상태 코드와 비교 결과만 남겼다. 서버 암호화 모듈 자체, 공용 마이그레이션, 운영 ACL·DB, 라우트, 실 API·키, 빌드·배포·P3에는 변경이 없다.

### 2026-11-26 TikTok 샌드박스 앱 키 저장 어댑터 모의 검증 (`msg_e992eab8c6ca`)

- [서버 어댑터](../src/lib/tiktok/credentialStore.ts)는 검증 서버가 정한 회원·`sandbox`로 `119256fe5`의 `get_app_generation`, `get_app_pair`, `set_app_pair`를 주입 연결에 매핑한다. 설정 화면용 응답은 등록 여부만 준다. 서버 내부 조회는 활성 세대가 일치하고 정확히 한 쌍이 돌아왔을 때 `638d04f37` 모듈로 두 행을 인증한다. 행 누락·세대 불일치·불확실한 조회에서는 값을 반환하지 않으며, OAuth 호출부는 자신이 검증한 세대를 고정해 요청할 수 있다.
- 등록은 신뢰한 조회에서 확인된 예상 세대로 변경을 요청하고 두 암호문은 다음 세대에 묶는다. 정상적인 빈 조회만 초기 세대 `0`으로 처리한다. 안전한 정수 상한에서는 변경 호출이 없다. 비활성 요청만 암호문 두 값과 지문 자리에 정확히 `null` 3개를 보내며, 앱 키를 풀 수 없는 상태에서도 허용된다. 모호한 결과에 대해 어댑터는 다시 읽거나 쓰지 않는다.
- PostgREST 대역은 원본 HTTP 상태·`error: null` 및 해당 결과 형태를 검증한다. 처리만 접수한 202와 본문이 없는 204·205는 승인하지 않는다. 직접 SQL 대역은 조회에 `completion: "read"`, 변경에 실제 COMMIT 확인 뒤의 `completion: "committed"`를 요구한다. 형태를 혼합하거나 누락된 응답을 채워 성공으로 바꾸지 않는다. 변경이 확정된 경우에만 정확한 boolean 결과를 인정한다. 실제 연결 모듈도 DB 또는 HTTP에서 확인한 응답을 그대로 보존해야 한다.
- [주입형 모의 시험](../tests/tiktokOAuthCredentialStore.test.mjs) **14/14**, 기존 TikTok 모의 **27/27**, TypeScript `--noEmit --incremental false` 통과. 회원 고정, 0→1·상한 직전·상한, 두 행 인증, 누락·교체와 오류, 비활성 인자, 응답 유실과 재시도 0을 검사했다. 시험 키와 값·암호문·오류 원문은 출력하지 않았다. 실제 연결, 자격 발급, 라우트, 공용 DB·운영, 환경·비밀 설정, 설치·빌드·배포·P3 변경은 없다.

### 2026-11-26 TikTok 연결 시작·콜백 서버 흐름 모의 검증 (`msg_bf14b99f1eac`)

- [서버 흐름](../src/lib/tiktok/flow.ts)은 검증된 세션과 프로그램 이용권, 샌드박스 허용 목록, 시작 요청의 정확한 Origin을 확인한다. 승인된 OAuth 준비·검증과 상태·자격 저장 타입을 재사용한다. 발급 커밋 확인 후 같은 앱 세대를 재확인한 경우에만 고정 TikTok 인증 주소와 상태별 `__Host-` nonce 쿠키를 전용 응답 함수에 함께 넘긴다. 쿠키는 `Secure`, `HttpOnly`, `SameSite=Lax`, 경로 `/`, 도메인 없음이며 남은 상태 유효기간만 적용한다. TikTok 인증 주소에는 프로토콜에 필요한 공개 앱 식별자와 불투명 상태가 포함된다.
- 콜백은 고정 URI에서 해당 상태의 쿠키 하나만 골라 세션·회원·앱 세대·만료·nonce를 확인한다. 동의 거절·부족한 권한은 검증된 상태를 소비하고 끝난다. 이 요청의 소비 커밋이 명확하고 고정 세대의 앱 쌍이 유효할 때만 교환 대역을 한 번 호출한다. 교환 응답의 두 권한과 앱 세대를 다시 확인한다. 발급·소비 응답이 유실되면 저장된 상태를 다시 읽어 성공으로 처리하지 않는다.
- 콜백의 공개 결과는 고정 복귀 경로 `/`, 상태 코드, `no-store`와 `no-referrer` 헤더로 제한한다. 코드와 앱 비밀은 교환 대역에만 전달하고 시험 결과와 로그에는 키·토큰·오류 원문을 출력하지 않았다. 교환 도중 회전한 경우 결과는 실패다. 실제 연결 저장의 원자적 검증은 후속 범위다.
- [주입형 모의 시험](../tests/tiktokOAuthFlow.test.mjs) **14/14**, 기존 틱톡 시험 **41/41**, TypeScript `--noEmit --incremental false` 통과. 두 탭·동시 콜백과 확정 응답 유실, 거절·권한·회전, 세션·nonce·만료를 모의 확인했다. 실제 라우트·UI·DB·키 설정·OAuth·토큰 저장·운영·설치·빌드·배포·P3 변경은 없다.
