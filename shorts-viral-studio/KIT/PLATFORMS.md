# 키 발급 안내 — 쇼츠 떡상 분석·대본 자동화

이 프로그램은 **내 키**만 씁니다. 키는 사이트 좌측 메뉴 **「🔑 API키등록·플랫폼연동」** 에 넣습니다(내 DB에만 저장되고 화면에는 가려서 보입니다).

| 키 | 꼭 필요한가 | 어디에 쓰나 |
|---|---|---|
| YouTube Data API v3 | **필수** | 쇼츠 검색·조회수·채널 정보 |
| Gemini | 강력 추천(AI 엔진 셋 중 하나 이상 필수) | **영상을 직접 보고** 훅·전개·연출 분석(Gemini만 가능), 소재·대본·프롬프트 생성 |
| OpenAI | 선택 | 소재·대본·프롬프트 생성(영상은 지표·댓글로 추정) |
| Claude | 선택 | 소재·대본·프롬프트 생성(영상은 지표·댓글로 추정) |

## 1. YouTube Data API v3 키 (필수, 무료)

1. https://console.cloud.google.com 에 구글 계정으로 로그인 → 위쪽 프로젝트 선택 → **[새 프로젝트]** 를 만듭니다.
2. https://console.cloud.google.com/apis/library/youtube.googleapis.com 에서 **[사용(Enable)]** 을 누릅니다.
3. https://console.cloud.google.com/apis/credentials → **[사용자 인증 정보 만들기] → [API 키]** → 생성된 키(`AIza…`)를 복사합니다.
4. (권장) 키 설정의 **API 제한사항** 에서 「YouTube Data API v3」만 허용합니다.
5. 무료 할당량은 하루 10,000단위입니다. 검색 1회가 약 100단위라 하루 수십 번 검색할 수 있습니다.

## 2. Google Gemini API 키 (강력 추천)

1. https://aistudio.google.com/apikey → **[Create API key]** → 키(`AIza…`)를 복사합니다.
2. 영상 직접 분석은 사용량이 커서 **결제(Billing) 설정**을 켜는 것을 권합니다.

## 3. OpenAI API 키 (선택)

1. https://platform.openai.com/api-keys → **[Create new secret key]** → 키(`sk-…`)를 복사합니다.
2. **Billing** 에서 결제 수단을 등록하고 충전합니다.

## 4. Anthropic Claude API 키 (선택)

1. https://console.anthropic.com/settings/keys → **[Create Key]** → 키(`sk-ant-…`)를 복사합니다.
2. **Plans & Billing** 에서 크레딧을 충전합니다.

## 주의

- 키는 비밀번호와 같습니다. 채팅·문서·스크린샷에 남기지 마세요.
- 키가 새어 나갔다면 그 화면에서 키를 **삭제** 하고 새로 만들어 다시 저장하세요.
- 유튜브에서 가져온 데이터(영상 제목·조회수 등)가 담긴 프로젝트는 YouTube 정책에 맞춰 **30일 뒤 자동 삭제**됩니다. 프롬프트 보관함은 지우기 전까지 남습니다.
