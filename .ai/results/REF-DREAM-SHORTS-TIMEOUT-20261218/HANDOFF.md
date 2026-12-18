# 드림AI 체험 쇼츠 3~6단계 시간 한도 수정 — 결과·인수인계 (2026-12-18)

> [역할: CC-REF-01] Claude-dev. 플랜 `docs/PLAN_20261218_DREAM_SHORTS_TIMEOUT.md`(9b7bb2e41ca). 주인님 채팅 승인 「쇼츠 시간 한도 코드 수정 진행해」.
> 대상: 프로젝트 ① AIMaster 운영, Vercel `dream-ai-demo`(prj_JGh7eQS7No8bd8b7KFGstYv9jQaY, 팀 buylife), https://dream-demo.buylife.xyz/admin#admin-shorts-analysis
> 상태: **로컬 수정·검사 완료, 미배포(Codex-master 순번 대기).**

## 1. 기준 판

- 운영 `dpl_GFH839cEVbHPGjJTwTw5dvPajCmF`(2026-12-17 13:14 KST). 운영 배포 파일 2,737개 sha1 과 `D:/PDS/_tmp/CODEX-CLASSMASTER-DREAM-EXACT-20261217-2s5_8jql/upload` 가 전부 일치(다름 0, 없음 0). 이 판 = 커밋 `92047f44` + `lib/auth/aimaster-access.ts`·그 시험 2파일(같은 폴더 `verification.json`).
- 그 업로드를 `D:/PDS/_tmp/REF-DREAM-SHORTS-TIMEOUT-20261218/src` 로 복사(복사 후 2,737개 일치 재확인). Codex-classmaster 폴더는 건드리지 않음.

## 2. 바꾼 것(13파일, 48줄 — `shorts-timeout.patch`)

| 파일 | 전 | 후 |
|---|---|---|
| `app/api/admin/shorts-{ideas,script,scene-prompt,bgm-prompt,remake-prompt,metadata-analysis}/route.ts` | `maxDuration = 40` | `120` |
| `lib/reference-analysis/shorts-creative-http.ts` | `shortsCreativeTimeoutMs = 28_000` | `100_000` |
| `lib/reference-analysis/shorts-ideas-http.ts` | `AbortSignal.timeout(28_000)` | `100_000` |
| `lib/reference-analysis/shorts-metadata-http.ts` | `AbortSignal.timeout(28_000)` | `100_000` |
| `components/admin/shorts-original/shorts-client.ts` | `generationTimeout = 40_000` | `115_000` |
| 시험 3개(bgm·scene·script) | 28초 기대값 | 100초 기대값. 대본 시험의 경과 시간 모의값은 같은 뜻 유지(24→96초, 20→92초) |

하지 않은 것: 모델 기본값·생각 단계 설정 변경, DB 변경. 쇼츠 화면의 `v2.01` 은 옮겨 온 원본 프로그램 버전 표기라 바꾸지 않음(한때 v2.02 로 바꿨다가 되돌림 — 원본과 바이트 일치 확인).
보류: 처음 열 때 「YouTube 검색 키가 없어요」가 뜬 일은 서버가 첫 응답에서 `configured:false` 를 준 것으로, 원인 근거가 없어 고치지 않음(재현되면 서버 기록으로 조사).

## 3. 검사(로컬, 비용 없음)

- `npx tsc --noEmit -p tsconfig.typecheck.json` 통과(수정 전후).
- `npx vitest run tests/reference-analysis/admin-shorts tests/admin/admin-shorts` — 16파일 338개 통과(최초 대본 시험 4개가 28초 고정값으로 실패 → 기대값 갱신 후 통과).
- `AIMASTER_DEMO=1 npm run build` 통과(격리 사본에 `npm ci` — 정션 node_modules 는 Turbopack 이 읽지 않아 실제 설치).
- 바뀐 파일 sha256: `changed-files.sha256`.

## 4. 배포 순서(Codex-master 순번 받은 뒤)

1. 직전 점검: 팀 buylife BUILDING·QUEUED·INITIALIZING 0건, 운영 판이 아직 `dpl_GFH839…` 인지(다르면 멈추고 다시 대조).
2. 배포 폴더 `D:/PDS/_tmp/REF-DREAM-SHORTS-TIMEOUT-20261218/src` 에서 `tmp/`·`.next/` 확인 후 `VERCEL_ORG_ID=team_orq6xPe9P3c1uMQdKlJsQ6k9 VERCEL_PROJECT_ID=prj_JGh7eQS7No8bd8b7KFGstYv9jQaY vercel deploy --prod --yes --scope buylife` (빌드 1회).
3. DB 버전(별도 순번): `ver-v103.sql` — `dream-ai-demo` v1.02 → v1.03.
4. 배포 후 ego 브라우저로 시험 계정 1~6단계 끝까지 실행(Gemini 4~6회, 시험 계정 키).
5. 원복점: `dpl_GFH839cEVbHPGjJTwTw5dvPajCmF`.

## 5. 12-18 시험·조사 기록

- 1단계 검색 정상, 2단계 정상(gemini-4-neon 약 55초), 3단계 실패 3회(neon 2·3.8-flash 1, 모두 약 33~36초 `timed_out`). 시험 중 바꾼 쇼츠 분석 모델은 원래 값 gemini-4-neon 으로 되돌림.
- 비용: Gemini 4회(시험 계정 키, 수백 원 안쪽), YouTube 검색 1회(무료). 빌드·배포 없음.
