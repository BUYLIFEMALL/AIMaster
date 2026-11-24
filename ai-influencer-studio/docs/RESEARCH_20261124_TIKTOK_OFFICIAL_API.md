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
