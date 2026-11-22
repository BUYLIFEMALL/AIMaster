# AI 인플루언서 — 틱톡 자동 포스팅 가능 여부 (2026-11-23)

- 담당: [역할: sns] `CC-SNS-01` · 주인님: 「틱톡도 가능한지 같이 알아봐줘」·「틱톡 자동 포스팅 구현 가능한지 관련문서 찾아서 확인해줘」
- 확인 방법: 공식 문서 읽기만. 앱 등록·업로드·심사 신청은 하지 않았다.

## 결론

API는 있지만 **「회원 각자 본인 앱」으로 완전 자동 공개 게시는 할 수 없다.**

| 사실 | 근거 |
|---|---|
| 바로 게시 API가 있고(`video.publish`) AI 생성 표시(`is_aigc`)도 보낼 수 있다 | [Direct Post](https://developers.tiktok.com/doc/content-posting-api-reference-direct-post) |
| 심사 전 앱은 나만 보기로만, 게시 계정도 비공개, 24시간에 5명까지 | [Content Sharing Guidelines](https://developers.tiktok.com/docs/en/content-sharing-guidelines)(2026-08-04 갱신) |
| 「나·우리 팀이 관리하는 계정에 올리는 도구」는 심사에서 받지 않는다 | 같은 문서 Intended Use |
| 개인·사적 용도 앱은 앱 심사에서 거절 | [App Review Guidelines](https://developers.tiktok.com/doc/app-review-guidelines) |
| 샌드박스는 심사 없이 시험할 수 있지만 공개 영상 게시는 안 된다. 본인 소유 계정 10개까지 | [Add a Sandbox](https://developers.tiktok.com/docs/en/add-a-sandbox) |
| 임시함으로 보내기(`video.upload`)도 권한 승인이 필요하고, 마지막 게시는 사람이 틱톡 앱에서 한다 | [Upload content](https://developers.tiktok.com/doc/content-posting-api-get-started-upload-content) |
| 게시 화면 필수: 공개 범위 기본값 없음, 댓글·듀엣·이어찍기 기본 꺼짐, 음악 사용 동의, 매번 명시 동의 | Content Sharing Guidelines |
| 영상 규격: MP4·H.264, 23~60fps, 360~4096px — 이 앱의 쇼츠 MP4(1080×1920·30fps)가 맞는다 | [Media Transfer Guide](https://developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide) |

## 선택지 (주인님 결정)

| 순번 | 방법 | 자동 정도 | 걸리는 것 |
|---|---|---|---|
| 첫 번째(추천, 구현됨) | MP4 내려받기 → 회원이 틱톡에 올림 | 영상까지 자동 | 없음 |
| 두 번째 | AIMaster 명의 앱 하나로 심사 통과 → 회원은 본인 계정만 연결 | 공개 게시까지 | 최상위 규칙(회원 본인 앱)의 예외 승인, 심사 통과는 보장되지 않음, 매번 동의 화면 필요 |
| 세 번째 | 회원 본인 샌드박스 앱으로 비공개 게시·임시함 | 비공개까지 | 시험용 환경이라 상시 사용 가능 여부 미확인, 회원 설정 부담 큼 |

화면 자동 조작으로 심사를 우회하는 방법은 제안하지 않는다.
