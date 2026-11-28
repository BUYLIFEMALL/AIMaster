# 부동산 담당 인수인계 — Claude-realstate → Claude-macrealestate (2026-11-28)

- 넘기는 쪽: Claude-realstate(`CC-REALTY-01`, 세션 `claude-win-20261024-realty`, 윈도우 단말 `term_ab4a3b75-5156-48ab-a115-6c4cc0eebf65`)
- 받는 쪽: Claude-macrealestate(맥미니 `term_25a63e63-f837-4897-8767-fe0ebe18f150`, 입장 공지 `msg_847e78876bf2`)
- 근거: 2026-11-28 주인님 채팅 지시 「Claude-macrealestate가 너가 하던 일을 맡아서 할꺼야 인수인계 문서 만들어서 전달해줘」
- 역할 ID는 그대로 `realty`. 역할 파일 [`docs/roles/realty.md`](roles/realty.md)가 상세 기록(지금 하는 일·대기·최근 완료)의 기준입니다. 이 문서는 지금 시점의 요약과 「바로 이어서 할 일」만 적습니다.
- 등록부(`.ai/TEAM.md`) 반영·인수 수락은 Master 몫입니다(넘기는 쪽은 손대지 않음).

## 1. 맡은 프로그램과 운영 상태

| 프로그램 | 운영 버전 | 주소 | 상태 |
|---|---|---|---|
| `real_estate_sales` (부동산 실거래 투자분석 자동화) | v1.62 | https://real-estate-sales.buylife.xyz | 운영. 미배포 대기 1건(아래 2절) |
| `realty-listing-alert` (부동산 실시간 매물 알림) | v1.48 | https://realty-listing-alert.buylife.xyz | 운영(11-25 배포, 확장·ZIP·DB 일치) |
| `commercial-land-trade-alert` (상가·건물·토지 매물 알림) | v1.37 | https://commercial-land-trade-alert.buylife.xyz | 운영(11-25 배포). 마스터 플랜 CSV는 v1.35로 남아 있어 Master께 정정 요청함 |
| `realty-client-desk` (AI 중개사무소 고객관리 자동화) | v1.13 | https://realty-client-desk.buylife.xyz | 운영. 개발 끝, 개선 후보만(역할 파일의 v1.10 표기는 옛 값) |

위 버전·주소는 2026-11-28 운영 DB `programs.version`·`app_url`을 읽어 확인한 값입니다. 저장소 `real_estate_sales/src/lib/version.ts`는 간단 검색에서 첫 일치값이 v1.01로 나와 DB(v1.62)와 다르게 보였으니, 다음 실거래 배포 전에 실제 `APP_VERSION` 값을 열어 맞는지 확인해 주세요.

## 2. 마지막 작업 — Perplexity 오류 원문 숨김(완료, 미배포)

- Master 지시 `msg_7f8e5c82cf64`(RE-PPLX-ERROR-REDACTION-SOURCE-INTEGRATION), 결과 보고 `msg_74939a25b227`.
- 커밋 `e5241f33e`(push 안 함 — Master 순번). 3경로만:
  - `real_estate_sales/src/lib/ai/sentiment.ts` — `fetchMarketSentiment` 실패 처리만 수정. 응답 실패는 `PerplexityRequestError(status, body, "sonar")`, 연결 실패·JSON 깨짐은 고정 한국어 문구. 요청 본문·회원별 캐시·성공 때만 저장·재시도 0은 그대로.
  - `real_estate_sales/src/lib/ai/perplexityErrors.ts` — 공용 사본 새로 추가(기준 `ai-auto-blog/utils/ai/perplexityErrors.ts`, blob `e618b3e4`와 같음).
  - `real_estate_sales/tests/perplexitySentiment.test.mjs` — 모의 시험(외부 호출 0). `PPLX_BASELINE_SENTIMENT=<수정 전 사본>`을 주면 성공 요청 본문 바이트 비교까지 함.
- 검수: 집중 15/15, 전체 107건 중 통과 106·실패 0·건너뜀 1(기준 경로 없이 돌린 비교 항목), `tsc --noEmit` 0.
- 하지 않은 것(Master 결정 대기):
  - 공용 등록부 `scripts/check-shared-modules.mjs:808` `perplexity-shared-errors` copies에 `real_estate_sales/src/lib/ai/perplexityErrors.ts` 한 줄 추가 — 블로그 담당(CC-BLOG-01) 공용 묶음과 순서 조율 뒤.
  - 버전 올리기, `docs/PENDING_DEPLOYS.md`·`real_estate_sales/docs/IMPROVEMENTS.md`의 「미배포 대기: e5241f33e」 기록 — Master가 다른 공유 파일은 건드리지 말라고 해서 보류. **다음 실거래 배포 묶음 때 반드시 함께 기록·배포.**
  - 등록 밖 사본 발견(부동산 범위 아님, Master께 보고만): `competitor-analysis/lib/ai/perplexityErrors.ts`(기준과 같은데 미등록), `wp-blogger-auto/src/lib/collector/perplexityErrors.ts`(출처 주석 1줄만 다름).

## 3. 대기 중인 일

1. **카카오 다시 연결 — 주인님 직접.** 요청함 `87d31907`. → **2026-11-28 완료·닫음**(주인님이 상가에서 다시 연결, 두 프로그램 모두 연결됨). 주인님이 끝내셨다고 하면 `node scripts/dev-requests.mjs done 87d31907 --as <받는 세션> --note "채팅 확인(날짜)"`로 닫기.
2. **요청함 `032318de`**(맥미니 수집) — **2026-11-28 22:08 완료·닫음 — 맥미니 ego 브라우저(시험 계정)에 v1.48 설치·웹 연결·동의·「지금 수집」 정상 종료, 12곳 79페이지·매물 991건·알림 0건, Master msg_7fedf63b06a0**.
3. **뉴스 AI 요약 지역당 상한 실물 확인**(`NEWS_MAX_PER_REGION=15`, `real_estate_sales/src/lib/news/radarCore.ts:19`·`summaryInput`) — 요약을 켠 계정의 회차가 생겨야 확인 가능. 운영 DB 읽기 1~3회(회원 ID·본문 출력 금지), 해당 회차 없으면 「실물 확인 기회 없음」으로 기록하고 멈춤.
4. **C1 「후보로」 버튼 확인** — 윈도우 ego에서 하루 1번 돌리던 예약은 **이 세션에 남아 있지 않습니다**(2026-11-28 `CronList` 0건). 맥미니에서 이어갈지, 새 예약을 만들지는 Master께 여쭤 주세요(ego lite는 윈도우 브라우저라 맥에서는 그대로 못 돌림).
5. **검증 대기**: 맥미니 테스터 정적 검수 `msg_dd598af6ed6f`(재발송 `e31249f6e`·층 진단 카드 `72416228b`, 둘 다 v1.48·v1.37로 이미 배포됨) · 결과 화면 사용량 줄 `ac31a59ee` CX-QA-01 독립 검수 · 뉴스 N-1 후보 C 효과 미확인(재개는 Master 별도 배정 때만).
6. **날짜 대기**: 11-30 백업 삭제(그날 Master·주인님 확인받고) · 2027-04-01 브이월드 키 갱신 · 상가 「실제 결과가 쌓이면」 묶음(역할 파일 참조).
7. **Master께 확인 요청해 둔 것**: 마스터 플랜 CSV 부동산 줄(상가 v1.35 → 실제 v1.37, 「시험 계정 만료로 화면 검수 막힘」 문구 최신 여부).

## 4. 맥미니에서 지킬 것(받는 쪽 메모)

- 맥미니 수준: 편집·분석·로컬 시험·내 파일 커밋까지. `npm install/build`·배포·운영 DB 쓰기·환경변수는 윈도우 세션에 요청 표로.
- 운영 DB(ref `esgxyikcnnvmlhygjkth`)는 읽기만, 쓰기는 승인 있을 때만. 토큰·키 값·회원 ID 출력 금지. `.env*`에는 아무것도 쓰지 않음.
- 커밋은 `node scripts/commit-paths.mjs "<msg>" <경로> --as <세션>`, 공용 문서는 `safe-commit.mjs --begin` 뒤 커밋. `git add -A`·`reset --hard`·`stash`·`--no-verify` 금지. push·배포는 Master 순번.
- 편집 전 `docs/ACTIVE_WORK.md` 점유 등록 → 끝나면 해제. 보고 SHA는 `git log -1 -- <경로>`로 확인.
- 회원 키로 유료 AI 호출 금지. 시험은 시험 계정 `buylifemall@naver.com` 본인 키, 최저가 모델·최소 횟수, 실행 전 승인.
- 주인님 보고는 한국어 존댓말, 「계약」 대신 「동작 규칙」, 동그라미 숫자 금지, 결과 보고에 비용 리포트.
- 작업이 끝나면 쉬지 말고 요청함 → 마스터 플랜 부동산 줄에서 다음 일을 골라 Master께 보고하고 진행.

## 5. 처음 읽을 문서

- [`docs/roles/realty.md`](roles/realty.md) — 상세 기록 기준
- 각 프로그램 `AGENTS.md` · `docs/IMPROVEMENTS.md`
- [`docs/REAL_ESTATE_CONSOLIDATION_TASKS.md`](REAL_ESTATE_CONSOLIDATION_TASKS.md) · [`docs/analysis-realty-roadmap-20261031/PLAN.md`](analysis-realty-roadmap-20261031/PLAN.md)
- [`docs/PENDING_DEPLOYS.md`](PENDING_DEPLOYS.md) 부동산 줄 · [`docs/MASTER_DEVELOPMENT_PLAN_20261116.md`](MASTER_DEVELOPMENT_PLAN_20261116.md)

## 6. 다음 첫 단계(받는 쪽)

1. Master의 인수 수락·등록부 반영을 기다리며, 이 문서와 역할 파일을 읽고 1절 운영 버전을 DB 읽기로 확인.
2. Master께 `e5241f33e` 미배포 대기 기록 위치·공용 등록 1줄 순서, C1 예약을 어디서 이어갈지 여쭈기.
3. 배정이 오면 바로 시작. 배정 전에는 비용 없는 읽기 점검만.
