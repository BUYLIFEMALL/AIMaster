# REALTY-SALES-NEXT-RELEASE-PREP — 실거래(`real_estate_sales`) 다음 배포 준비

- 담당: Claude-macrealestate(`CC-REALTY-MAC-01`, 맥미니, 터미널 `term_bf224b27-281a-437f-bc8f-be490c9df25d`)
- 배정: Master `msg_fb62d01771b6`(2026-11-28). 주인님 채팅 「순서대로 진행해」 = 빌드 포함 순서 진행 승인.
- 맥미니에서 한 것: 읽기·로컬 시험·버전 후보 2파일. 빌드·푸시·배포·운영 DB 쓰기·실제 Perplexity 호출 0.

## 1. 운영 기준
- 운영 v1.62: 버전 커밋 `7c0601126`(2026-11-20), 배포 `dpl_A7LLnZzinTziZmws3PHFRepaY6DB`, DB `programs.version` v1.62(`81de5d091` 기록). slug `real-estate-sales`.
- 저작권 고지: 고칠 곳 0. 저장공간 위젯: 레이아웃에 있음.

## 2. 범위 정정 — 앱 변경은 2건이 아니라 5건
v1.62 뒤 `real_estate_sales/` 코드 커밋(문서 커밋 제외):

| 커밋 | 내용 | 파일 | 회원에게 보이는 변화 |
|---|---|---|---|
| `00d3e589b` | Next.js 16.4.2 → 16.4.6 보안 패치 | `package.json`, `package-lock.json` | 없음(GT1_MEGA에서 `npm ci` 필요) |
| `ad601cf5f` | AI 분석 실패 때 OpenAI 응답 원문 대신 상태별 고정 안내 | `src/lib/ai/analyze.ts`, `src/lib/ai/openaiErrors.ts`(새), `tests/openaiErrors.test.mjs` | 실패 문구만 |
| `d4ebff2c9` | **새 거래 알림을 회차·지역당 한 번으로 묶어 발송** | `src/lib/realestate/collect.ts`, `src/lib/realestate/tradeDigest.ts`(새), `tests/tradeDigest.test.mjs` | **알림 모양이 바뀜**(2건 이상이면 목록 한 통) |
| `2af2cfdb8` | 위 묶음 1,000자 동작 규칙 보완 | `collect.ts`, `tradeDigest.ts`, 시험 | 위와 같음 |
| `e5241f33e` | Perplexity 시장 분위기 실패 때 오류 원문 숨김 | `src/lib/ai/sentiment.ts`, `src/lib/ai/perplexityErrors.ts`(새, 공용 사본), `tests/perplexitySentiment.test.mjs` | 실패 문구만 |

배정문은 `00d3e589b`+`e5241f33e` 2개였으나 `ad601cf5f`·`d4ebff2c9`·`2af2cfdb8`도 미배포 대기(`IMPROVEMENTS.md` 91줄 등)로 같은 트리에 있다. 이 3개를 빼려면 되돌리기 커밋이 필요하므로 **5개를 한 묶음으로 내는 것을 권장**. 알림 모양 변화(`d4ebff2c9`)는 회원 체감 변화라 Master 판단 항목.

## 3. 공용 상태·점유
- 미커밋 변경(작업 파일 대 HEAD): 0(`git diff HEAD -- real_estate_sales/` 차이 없음, 버전 후보 2파일 제외).
- 점유표: `real_estate_sales`는 `RE-20261116-02`(CC-REALTY-01, auth local 대상)만 — 이번 경로와 겹치지 않음. ACTIVE_WORK 줄 없음.
- 공용 사본 `src/lib/ai/perplexityErrors.ts`: HEAD 내용이 기준 `ai-auto-blog/utils/ai/perplexityErrors.ts`와 같음(SHA-256 `ba2fe809…5370`, 작업 폴더는 CRLF라 겉으로만 다름). 다만 `scripts/check-shared-modules.mjs` `perplexity-shared-errors` 사본 목록에 `real_estate_sales`가 **없음** → 기준이 바뀌어도 자동 동기화 대상 아님. 등록은 공용 스크립트라 Master 몫.
- `docs/PENDING_DEPLOYS.md`: 이 묶음 줄 없음. `pending-check`가 걸리는 줄은 11-03 모델 교체 묶음 A(실거래 몫 `7b55bd09d`는 v1.42로 이미 나감) — 표시 정리 필요(Master).
- 공용 스테이징: `.git/index.lock`(14:38~) 남음 — CLI 배포에는 무관, 푸시 전 확인.

## 4. 시험(맥미니 로컬, 외부 호출 0)
- `node --test tests/*.test.mjs`: 107개 중 통과 106·실패 0(나머지 1 건너뜀).
- `tsc --noEmit`: 0.
- `tests/runtime.mjs`·`local.mjs`·`fixtures.mjs`는 실계정·로컬 서버·Edge 브라우저가 필요한 별도 점검 스크립트라 실행 대상 아님.
- `npm run build`는 GT1_MEGA에서(맥미니 금지). 16.4.6 빌드 2회 통과 기록은 `00d3e589b` 당시.

## 5. 버전 후보(커밋, 2파일)
- `real_estate_sales/src/lib/version.ts`: v1.62 → v1.63 — SHA-256 `19ee62f1ec04c59ec76afa8b8106bda5f07305d2e0480d528360efd3860c8d7d`
- `real_estate_sales/supabase/migrations/20261128233000_version_v1_63.sql`: `update programs set version='v1.63', updated_at=now() where slug='real-estate-sales' and version='v1.62';` — SHA-256 `04cd2ffe747e489c61a3ffb24cb24e743cb2ba53eeeb3bae303f589bddc96822`
- 확장 없음 → manifest·ZIP·`extension_*` 칸 해당 없음.

## 6. GT1_MEGA Master 실행 순서(제안)
1. `cd real_estate_sales && npm ci`(16.4.6 잠금 파일 반영) → `npm run build`
2. `vercel deploy --prod --yes` → Ready 확인
3. 위 SQL 실행 → 다시 읽어 v1.63
4. 운영 화면 사이드바 v1.63, 로그인 화면 정상
5. `PENDING_DEPLOYS` 「내보낸 기록」으로, `IMPROVEMENTS.md` 미배포 표시 정리

## 7. 예상 부작용
- `d4ebff2c9`: 같은 회차·같은 지역 새 거래 2건 이상이면 한 통으로 옴(최대 10줄 + 외 N건, 알림톡 1,000자). 묶음 중 채널 하나라도 성공하면 모두 보낸 것으로 기록. 전부 실패해도 같은 거래를 자동으로 다시 고르지 않음(기존과 같음). 첫 확인은 배포 뒤 다음 수집 회차의 실제 알림.
- `00d3e589b`: 의존성 판 변경 — 빌드 실패 시 원인 1순위.
- 오류 문구 2건: 실패 때 원문 대신 고정 문구 → 회원 안내만 바뀜.
- 롤백: 웹은 v1.62 배포 `dpl_A7LLnZzinTziZmws3PHFRepaY6DB`로, DB는 `version='v1.63'`일 때 v1.62로. DB 구조 변경 0이라 되돌려도 저장값 호환.

## 8. 남은 일
- Master 판단: 5개 묶음 여부(특히 알림 묶음), PENDING 줄 등록·11-03 줄 정리, 공용 사본 등록.
- 다음(실거래 검증 뒤): 고객관리 3건.
