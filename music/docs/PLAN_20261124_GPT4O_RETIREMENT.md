# 플랜: 음악 프로그램 `gpt-4o`·`gpt-4o-mini` 종료 대비 교체 (2026-11-24, Claud(Music) `CC-MUSIC-01`)

> 상태: **✅ 구현·검수 완료(2026-11-24 주인님 「진행해」: gpt-6-luna·시험 호출 3회 승인)** — 커밋 `6cbab7a4f`. music은 v1.65로 배포(`music-4lo8qtc7t`), ai-music-studio·ai-mastering-studio·playlist-channel-studio는 미배포 대기(`docs/PENDING_DEPLOYS.md`). 결과는 맨 아래 7절. 대상 ① AIMaster 운영 코드. 종료일 2027-01-14(공식, [`docs/AI_MODEL_CATALOG.md`](../../docs/AI_MODEL_CATALOG.md) 4절).

## 1. 문제
- 음악 프로그램 무비용 점검(2026-11-24)에서 종료 예정 모델이 **실제 호출에 쓰이는 곳**을 찾았다. 옛 저장값 변환표(Gemini 2.5·옛 TTS·`gpt-image-1`)는 정상이라 대상이 아니다.
- 종료일이 지나면 아래 기능이 회원 화면에서 바로 실패한다(회원 본인 OpenAI 키로 호출하는 기능).

| 프로그램 | 위치 | 쓰는 방식 | 영향 기능 |
|---|---|---|---|
| 음악(SUNO)자동화 `music` | `lib/ai/musicPrompts.ts` 8곳, `lib/ai/openai.ts` 기본값 2곳 | **코드에 고정** | 스타일·제외 스타일, 가사, 연주곡 설명, 앨범 커버 문구, 연장 가사 등 |
| 음악(SUNO)자동화 `music` | `lib/studio/config.ts` | 회원 선택지 「이전 모델」 `gpt-4.1`·`gpt-4.1-mini`(같은 2027-01-14 종료, 11-24 추가 발견) | 그 모델을 고른 회원만 |
| AI 음악 스튜디오 `ai-music-studio` | `app/api/lyrics/route.ts` `OPENAI_MODEL` | **코드에 고정**(Gemini 키가 없을 때) | AI 가사 쓰기 |
| AI 마스터링 스튜디오 `ai-mastering-studio` | `src/lib/mastering/models.ts` | 회원 선택지 「이전 모델」 2개 | 그 모델을 고른 회원만 |
| YOUTUBE 플레이리스트 `playlist-channel-studio` | `src/lib/playlist/types.ts` | 회원 선택지 「이전 모델」 2개 | 그 모델을 고른 회원만 |

## 2. 바꿀 것 (권장안)
1. 고정값(`music`·`ai-music-studio`): `gpt-4o-mini` → **`gpt-6-luna`**(모델 선택표의 공식 대체, 저가 가성비 — 지금보다 싸다: 입력 $0.15→$0.10, 출력 $0.60→$0.50 /100만 토큰).
2. 선택지(마스터링·플레이리스트, 음악 자동화 `gpt-4.1` 계열 포함 — `gpt-4.1`→`gpt-6.1-terra`, `gpt-4.1-mini`→`gpt-6-luna`): 「이전 모델」 줄을 목록에서 빼고, 이미 저장된 값은 기존 변환표(`LEGACY_TEXT_MODEL`)에 `gpt-4o-mini`→`gpt-6-luna`, `gpt-4o`→`gpt-6.1-terra`를 더해 새 모델로 호출되게 한다(회원이 다시 고를 필요 없음).
3. **호출 매개변수 확인 필요**: `music/lib/ai/openai.ts`는 `max_tokens`·`temperature`를 보낸다. 새 모델이 이것을 받는지 공식 문서와 실제 호출 1회로 확인하고, 안 받으면 `max_completion_tokens` 등으로 같은 파일 안에서만 맞춘다.

## 3. 하지 않는 것
- 지시문(프롬프트) 내용은 바꾸지 않는다. Gemini·Claude 경로, 다른 담당 프로그램(타로 등 32곳 중 음악 외)은 손대지 않는다 — 다른 담당께는 모델 선택표가 이미 목록을 갖고 있다.

## 4. 검수
- 단위 시험·`tsc`·`eslint` 종료 0, 변환표 시험(옛 값 → 새 모델) 추가.
- **실제 호출 시험(유료, 승인 필요)**: 시험 계정 본인 OpenAI 키로 `gpt-6-luna` 짧은 호출 — 음악 자동화 스타일 1회 + 가사 1회, AI 음악 스튜디오 가사 1회. 합계 3회, 예상 1센트 미만. 결과가 JSON 형식·가사 형식을 지키는지 눈으로 확인.

## 5. 비용·버전·배포
- 개발 비용: 위 시험 호출 3회(1센트 미만).
- 배포: 종료일 전이라 급하지 않음 — 미배포 대기로 모았다가 각 프로그램 다음 배포 때 함께(4개 프로그램, 버전 각 +0.01). 단 2026-12 말까지 배포가 없으면 종료 전에 묶어서 배포 요청(빌드 최대 4회, 별도 승인).

## 6. 결정 항목
1. 대체 모델을 `gpt-6-luna`(저가)로 할지, 품질을 위해 `gpt-6.1-terra`(중가, 비용 약 10배)로 할지.
2. 시험 호출 3회 승인.

## 7. 결과 (2026-11-24)
- **새로 알게 된 것**: GPT-6 계열은 생각 단계가 있는 모델이라 `temperature`·`max_tokens`를 보내면 400으로 거절한다(공용 기준 `openai-request-params` 기록). 이름만 바꿨으면 music의 모든 AI 호출이 실패했을 것 → `music/lib/ai/openaiParams.ts`(같은 규칙: `max_completion_tokens` 최소 4000, temperature 뺌)로 맞춤. ai-music-studio는 이미 `max_completion_tokens`만 보내 이름만 바꿈.
- **선택지**: music 스튜디오 `gpt-4.1`·`gpt-4.1-mini` 제거 + `LEGACY_MODEL`(검사 직전 새 모델로 바꿈, 직접 입력 모델은 그대로). 마스터링·플레이리스트 `gpt-4o`·`gpt-4o-mini` 제거 + 기존 `LEGACY_TEXT_MODEL`에 추가.
- **검수**: music 시험 447(새 `tests/gptRetirement.test.mjs` 3개)·ai-music-studio 54·마스터링 22·플레이리스트 92, tsc 4개 0, eslint 0, music 로컬 build.
- **실제 호출 3회(시험 계정 본인 OpenAI 키, 값 출력 없음)**: music 스타일(JSON) 4.4초 · music 가사 9.7초(구간 표시 있는 한국어 83줄) · ai-music-studio 같은 요청 형태(JSON·50초 제한) 4.7초 365토큰. 모두 200·형식 정상. 비용 1센트 미만.
- **알려진 변화**: GPT-6은 온도 지정을 받지 않아 예전 `temperature 1.1`(다양하게) 같은 조절은 모델 기본값으로 대신된다. 결과 다양성은 회원 사용 중에 지켜본다.
