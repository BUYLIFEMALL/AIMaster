# Threads·INSTA 포스팅 자동화 — Perplexity 변경 배포 준비 읽기 대조 (CC-SNS-01, 2026-11-28)

배정: Codex-master SNS-THREADS-INSTA-PERPLEXITY-READINESS(msg_ea9974300111), 검수 CX-MASTER-01. 읽기 전용 — 편집·공용 문서·빌드·배포·실제 API 0. 기존 7개 운영 조회·시험은 반복하지 않음(공용 사본 일치 확인 도구만 읽기 실행).

## 1. 운영 기준 확정 (Vercel 배포 파일 sha1 ↔ git)
| 프로그램 | 운영 배포 | 확정 운영 커밋 | 대조 |
|---|---|---|---|
| Threads 포스팅 자동화 (`threads`, 주소 auto-threads-posting) v1.37 | `dpl_2UpSg6n1wieYU4sWE7ZYQTejMtsa`(11-25, `threads-hokqj3rwm`) | **`2fb899f11`** | 프로그램 파일 125/125 일치, 빌드 부산물 2개(`next-env.d.ts`·`tsconfig.tsbuildinfo`)만 git에 없음 |
| INSTA 포스팅 자동화 (`insta_auto_poster`, 주소 auto-instagram-posting) v1.75 | `dpl_E8PdYZwGYpwexCc2omnGLQEpBx2T`(11-23, `insta-auto-poster-2w6dad2ls`) | **`54f153c13`** | 250/250 일치 |
HEAD와 비교하면 Threads 6개, INSTA 7개 파일이 운영과 다름(아래 변경과 일치). 문서(.md)·KIT 제외.

## 2. 후보 — 두 프로그램 분리
### 2-1. Threads (`2fb899f11..HEAD`, 코드 17파일 +1530 −54)
| 커밋 | 세션 | 내용 |
|---|---|---|
| `9b8e91c79` 11-26 | `[role: sns]` | Perplexity 401(키 인증·재발급)과 403(API 프로젝트 권한) 안내 분리, 구독·잔액 단정 문구 제거 |
| `2f913f6a7` 11-26 | codex-win-20261126-blog | 회원별 수동 Perplexity 선택(설정 화면 `PerplexityPreference`, 새 주소 `/api/perplexity/models`) |
| `31a6f4f14` 11-26 | codex-win-20261126-blog | 회원 확인 뒤에만 글감 후보 표시 |
경로: 수정 `candidates/page.tsx`·`settings/page.tsx`·`CandidateCollector.tsx`·`lib/actions/candidates.ts`·`lib/ai/collector.ts`·`tests/collector-error-guidance.test.mjs` / 새 파일 `api/perplexity/models/route.ts`·`components/settings/PerplexityPreference.tsx`·`lib/{expectedMember,memberScreenGate,perplexityCollectDraft,perplexityErrors,perplexityModels,perplexitySetting,usePerplexityMember}.ts`·`tests/perplexity-manual{,-screen}.test.cjs`.

### 2-2. INSTA (`54f153c13..HEAD`, 코드 20파일 +1880 −141)
| 커밋 | 세션 | 내용 |
|---|---|---|
| `7fdc3bb1e` 11-26 | codex-win-20261126-blog `[role: blog]` | 수동 수집에 Perplexity 모드 적용 |
| `bb951c67a` 11-26 | 같음 | 회원 확인 뒤에 후보 스냅숏(새 주소 `/api/candidates/snapshot`, 새 화면 `CandidatesScreen.tsx`) |
| `6600f3142` 11-27 | agy-win-design `[role: design]` | 사용 안내 문구(`guide/page.tsx`·`cardnews/guide/page.tsx`) — 화면 문구만 |
새 파일: `api/candidates/snapshot/route.ts`·`api/perplexity/models/route.ts`·`components/candidates/CandidatesScreen.tsx`·`components/settings/PerplexityPreference.tsx`·Threads와 같은 lib 7개·`tests/perplexity-manual{,-screen}.test.cjs`.

## 3. 공개되는 경로 · 권한
| 새 주소 | 권한·캐시 | 외부 호출 |
|---|---|---|
| Threads `GET /api/perplexity/models` | `checkProgramAccessApi` + `force-dynamic`·`force-no-store` | 회원 본인 `perplexity` 키(`resolveApiKey`)로 `api.perplexity.ai/orchestrator/v1/models` |
| INSTA `GET /api/perplexity/models` | 같음 | 같음 |
| INSTA `GET /api/candidates/snapshot` | `auth.getUser` + `checkProgramAccessApi` + 동적 2줄 | 없음 |
운영자 키 폴백 없음. DB 표·환경변수 새로 필요 없음(코드 기준).

## 4. 공용 기준 코드 사본
`check-shared-modules`: `perplexity-shared-models`·`-errors`·`-member-gate`·`-expected-member` — Threads·INSTA·threads-content-ops 사본 모두 **OK**. `usePerplexityMember`·`perplexitySetting`·`perplexityCollectDraft`는 프로그램별 파일(블롭 다름, 등록 대상 아님). `photo-keywords` 사본 DIFF(INSTA·tco 등)는 **기존부터** — 운영 `2fb899f11` 이후 변경 0, 이번 후보와 무관.

## 5. 남의 미커밋 · 이미 배포된 항목
- INSTA `AGENTS.md` +5줄 미커밋 — 내용은 `next dev`가 자동으로 넣는 「nextjs-agent-rules」 블록(사람 작업 아님). 배포 입력과 무관, 손대지 않음. Threads 미커밋 0.
- 이미 배포: 12월 모델 교체·30일 보관 열외(`567567979`)는 두 운영 커밋의 조상(앞 점검 msg_48efca61a852).

## 6. 검수·승인 기록
- 5개 커밋 모두 **독립 검수 기록 없음** — `SNS-PORTFOLIO-ROLE-HANDOVER-CC-SNS-01`·`PORT-20261126-01-AG-UI-01`에 미배포로 이름만 있음.
- `package.json`에 `test` 스크립트 없음(두 프로그램) → 새 `tests/perplexity-manual*.test.cjs`는 직접 실행해야 함(이전 threads-content-ops에서 같은 시험 5 통과·1 건너뜀).
- 배포 승인(빌드)·주인님 확인 없음.

## 7. 다음에 필요한 것 (제안)
1. 프로그램별 격리 고정본(Threads·INSTA 각각) → `tsc`·새 시험 2개·기존 시험 → Codex-mactest 독립 검수.
2. 화면 확인: 설정의 Perplexity 선택(키 없음·401·403 안내), 회원 확인 뒤 후보 표시 — 실제 Perplexity 호출은 유료라 모의 응답 우선.
3. 빌드 각 1회(주인님 승인)·Master 순번, 배포 뒤 DB `programs.version` +0.01.
