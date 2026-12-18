# 드림AI 체험 쇼츠 분석 3~6단계 시간 초과 수정 플랜 (2026-12-18)

> [역할: CC-REF-01] Claude-dev 작성. 대상: 프로젝트 ① AIMaster 운영, Vercel 프로젝트 `dream-ai-demo`(팀 `buylife`), 주소 https://dream-demo.buylife.xyz/admin#admin-shorts-analysis . DB 쓰기 없음.
> 상태: **플랜 — 주인님 승인 전, 코드 수정 없음.**

## 1. 문제

주인님 지시(12-18)로 쇼츠 분석 6단계를 시험 계정(buylifemall@naver.com)으로 처음부터 끝까지 돌렸다.

| 단계 | 결과 |
|---|---|
| 1. 쇼츠 떡상 검색 | 정상(「다이어트」 50개 수신, 45개 표시) |
| 2. 바이럴 구조 해체 | 정상(gemini-4-neon, 약 55초) |
| 3. 킬러 소재 발굴 | **실패** — 「응답이 늦어 멈췄어요」(`timed_out`, 504). gemini-4-neon 2회, gemini-3.8-flash 1회 모두 약 33~36초에 실패 |
| 4~6 | 앞 단계 결과가 없어 시험 불가 |

부수 문제: 쇼츠 화면을 처음 열 때 YouTube 키 확인이 한 번 실패하면 키가 있는데도 「YouTube 검색 키가 없어요」로 보이고 검색이 잠긴다(다시 열면 정상).

## 2. 원인

- `lib/reference-analysis/shorts-ideas-http.ts` — Gemini 대기 `AbortSignal.timeout(28_000)`.
- `app/api/admin/shorts-ideas/route.ts` — `maxDuration = 40`.
- 공용 호출 `lib/reference-analysis/shorts-gemini-json.ts` 는 `thinkingConfig` 를 넣지 않는다. 최신 Gemini 는 기본으로 생각 단계를 길게 써서, 소재 6개를 정해진 JSON 형식(최대 6,500토큰)으로 만드는 데 28초를 넘긴다. 빠른 모델(3.8-flash)로도 실패했으므로 모델 문제만은 아니다.
- 성공한 2단계(`shorts-analysis`)는 `maxDuration = 120`. 같은 40초 한도인 5단계 대본(`shorts-script`), 6단계 장면·BGM 프롬프트(`shorts-scene-prompt`, `shorts-bgm-prompt`), 메타데이터 추정(`shorts-metadata-analysis`, 28초)도 같은 위험이 있다.
- 운영 배포 `dpl_GFH839cEVbHPGjJTwTw5dvPajCmF`(12-17) 의 두 파일 sha1 이 로컬 원본 `D:/PDS/_tmp/REF-DREAM-RESTORE-20261207`·`REF-DREAM-FIX-20261211` 과 같다(route.ts `b70ccf99…`, shorts-ideas-http.ts `237a97ee…`).

## 3. 수정 범위(안)

1. 창작 단계 시간 한도를 2단계 수준으로 올린다: `shorts-ideas`·`shorts-script`·`shorts-scene-prompt`·`shorts-bgm-prompt`·`shorts-metadata-analysis` 의 `maxDuration` 40 → 120, 각 Gemini 대기 28초 → 100초(서버 한도보다 20초 짧게). 대본 단계의 남은 시간 계산(`shortsCreativeTimeoutMs`)도 같은 값으로 맞춘다.
2. 화면 쪽 대기 시간이 서버보다 짧으면 함께 늘린다(`components/admin/shorts-original/shorts-client.ts` 확인).
3. 처음 열 때의 키 확인 실패를 「키 없음」이 아니라 「확인 실패 — 다시 확인」으로 보이게 하고, 한 번 자동 재확인한다.
4. 하지 않는 것: 모델 기본값 변경, 생각 단계 끄기(품질 영향 — 필요하면 별도 결정), DB 변경.

## 4. 순서와 검수

1. 운영 판(12-17 `dpl_GFH839…`) 원본이 어느 폴더·커밋인지 먼저 확정한다(12-17 배포는 다른 Claude Code 세션). 운영 배포 파일 목록 sha1 과 로컬 사본을 전체 대조해 같은 판 위에서만 고친다.
2. 격리 사본에서 수정 → `npx tsc --noEmit -p tsconfig.typecheck.json`, 쇼츠 시험(`tests/admin/admin-shorts-steps.test.ts` 등) 기대값 갱신, `AIMASTER_DEMO=1 npm run build`(로컬, 무료).
3. Codex-master 순번을 받아 `dream-ai-demo` 운영 배포 1회.
4. 배포 후 ego 브라우저로 1~6단계를 시험 계정으로 다시 끝까지 실행해 확인. 버전 +0.01.

## 5. 비용

| 항목 | 횟수 | 계정 | 대략 |
|---|---|---|---|
| Vercel 운영 빌드 | 1회 | 팀 buylife | 빌드 1회분 |
| Gemini 시험(3~6단계) | 4~6회 | 시험 계정 본인 키 | 수백 원 |
| 로컬 검사 | — | — | 없음 |

## 6. 12-18 시험에서 이미 쓴 비용

Gemini 호출 4회(2단계 성공 1, 3단계 실패 3: neon 2·3.8-flash 1), 시험 계정 키, 합계 수백 원 안쪽. YouTube 검색 1회(무료 한도). 시험 중 바꾼 쇼츠 분석 모델은 원래 값 gemini-4-neon 으로 되돌렸다.
