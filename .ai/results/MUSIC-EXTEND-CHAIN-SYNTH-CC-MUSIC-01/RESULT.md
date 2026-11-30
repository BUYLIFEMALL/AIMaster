# 리믹스 자동 연장 3 hop 연쇄 합성 검수 — CC-MUSIC-01 (2026-11-30)

- 배정: Master `msg_8af98777224e`(⑥ 3번 자동 연장 실호출 대체). 운영·공유 제품 수정·설치·빌드·유료 호출 0.
- 대상: 운영 v1.68 고정본 별도 사본 `D:/PDS/_tmp/music-v168-extend-synth/music` — `lib/remixSaveFlow.ts` 6ce31803·`lib/remixCallbackWiring.ts` 1ae34969·`lib/remixCallbackCore.ts` 64ed74d6·`lib/actions/remix.ts` e688be25가 `8c173a959`와 같음.
- 시험 파일: 사본의 `tests/server/zzExtendChainSynth20261130.test.mjs`(이 폴더에 같은 사본, SHA-256 a5f5034c…aac3a7). 공용 `music/`에는 넣지 않음.

## 방법

- 실제 연결 `buildRemixCallbackDeps`(상태 조회 `requestRemixRecordInfo`·연장 가사 `prepareExtendLyrics`+`generateExtendLyrics`·연장 요청 `requestRemixExtend`)를 그대로 쓰고, 핵심 `handleRemixCallback`을 웹훅 알림으로 hop마다 연쇄.
- 대역: DB 잠금 = `memoryRemixRow`(실제 조건부 갱신 규칙), 파일 복사 = 고정 주소, 키 조회 = 가짜 클라이언트(시험용 문자열, 실제 키 아님).
- 차단: 전역 `fetch`가 `https://api.openai.com/`·`https://api.sunoapi.org/api/v1/generate/extend`·`…/record-info`만 대역으로 답하고 그 밖 주소는 즉시 예외 — 모든 시험 끝에 차단 목록이 빈 배열인지 단언.

## 재현

```
cd D:/PDS/_tmp/music-v168-extend-synth/music
node --conditions=react-server --import tsx --test tests/server/zzExtendChainSynth20261130.test.mjs
```

## 결과 — 15/15 통과(차단된 실제 호출 0)

| 항목 | 입력 | 결과(Suno 연장 / OpenAI / 조회) |
|---|---|---|
| 상수 | — | 상한 3 · 비율 0.9 · 끝 30초 |
| (가)(다) 보컬 커버 연쇄 | 목표 200, 매번 120초 | handed_off ×3 → not_needed, 3 / 3 / 4, 끝 상태 completed·hop 3·T3, insert 4 |
| (나) 이을 지점 | 120·61·60초 | continueAt 90·31·30, 가장 긴 곡(A)에서 |
| (다) 연주곡 커버 | 매번 120초 | 3 / 0, 본문에 가사 칸 없음 |
| (라) 한국어 연장 가사 | 한국어 대역 | 1회, 가사 그대로·한글 없는 줄 0 |
| (라) 우리 지시문 원문 4종 | OpenAI가 지시문 원문 반환 | 각각 request_rejected, 연장 0 / OpenAI 1, completed |
| 90% 경계 | 목표 200 | 180초 → 0 / 0, 179초 → 1 / 1 |
| 일반 보컬 추가 | add_vocals, 목표 null(액션 규칙 정적 확인), 30초 | 0 / 0, completed |
| (마) 연장 불확실 500 | — | request_uncertain·marker_kept, 웹훅·수동 4번 재알림 모두 acquire_lost, 1 / 1 / 1 그대로 |
| (마) 연장 거절 code 429 | — | request_rejected·completed, 재알림 뒤 1 / 1 |
| (바) 웹훅·수동 동시 | Promise.all | saved_flow + acquire_lost, 1 / 1, hop 1 |

## 관찰(판정 아님 — 후속 후보)

- OpenAI가 **우리 지시문 원문이 아닌 임의 영어 문장**을 돌려주면 `singable`(언어 검사 없음, 지시문 원문 대조만)을 통과해 그 문장이 연장 가사로 실린다 — 연쇄 시 3회 모두(상한 안). 실제 모델이 한국어 요청에 영어만 돌려줄 가능성은 낮지만 막는 장치는 없다. 고친다면 `prepareExtendLyrics`에서 lang이 한국어일 때 한글 비율 확인 → null(유료 연장 안 함).

## 검증 한계

- 실제 Suno·OpenAI 응답 형식·길이·지연, 실제 DB의 조건부 갱신(`makeRemixCas`), 실제 저장소 복사, 생성 액션(`lib/actions/remix.ts`) 실행(인증·DB 필요 — 목표 길이 규칙은 정적 확인만), 실제 웹훅 경로(`app/api/webhooks/suno`)·수동 확인 화면은 실행하지 않음.
- 대역 응답은 2곡(A 길이 d, B 길이 d−5) 고정.

비용: 없음.
