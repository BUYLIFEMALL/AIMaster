# STOCK-S4-NEXT-DRAFT-CONTRACT-READ — S4 앱 이전 전 초안 계약 읽기 대조 (CC-STOCK-01, 2026-11-30)

- 배정: Master `msg_7618cd533c03`. 검수는 CX-MASTER-01이 한다. 순서는 S3 → S1 → S4 그대로다(이 문서는 S4 제품 이전이 아님).
- **읽기만 했다.** 제품 편집, 시험 재실행, 설치, 실제 데이터, 키, 발행, 배포는 하지 않았다.
- 대조에 쓴 것
  - 파일 해시(`sha256sum`)와 git 기록
  - 견본 JSON을 `JSON.parse`해서 칸 목록과 길이 확인
  - 권유 표현 목록 비교: 주식 `BANNED_PHRASES`(import)와 인스타 코드 안의 배열(글자 추출)
- 대조한 자료
  - A3 설계 `.ai/results/STOCK-WEB-PREVIEW-MIGRATION-DESIGN-CC-STOCK-01/RESULT.md` §1 S4 열
  - 주식 `src/lib/drafts.mjs`(`CARD_LIMITS`·`buildCardNewsExport`), `src/lib/draftGuard.mjs`, `docs/STOCK_CARDNEWS_FILE_SCHEMA.md`, `docs/samples/stock-cardnews-2026-11-27-synthetic.json`, `public/drafts.html`·`drafts.mjs`
  - 인스타 v1.77 `insta_auto_poster/src/lib/cardnews/stockDraftImport.ts`(커밋 `26879ba29`), `tests/fixtures/stock-cardnews-2026-11-27-synthetic.json`, `src/lib/version.ts`(`APP_VERSION = "v1.77"`)

## 한 장 표

| 항목 | 현재 계약 (확인한 값) | 판정 |
|---|---|---|
| **예상 4경로** (S4 앱 이전 때, `stock-market-dashboard/` 아래) | 새: `src/app/(workspace)/drafts/page.tsx` · `src/components/stock/DraftsView.tsx` · `src/components/stock/drafts.css` / 고침: `src/components/layout/Sidebar.tsx`(메뉴 「시황 초안」 `/drafts` 한 줄) | 변동 없음(A3 §1과 같음). S1이 먼저 `/radar` 줄을 더하므로, S4 때 `Sidebar.tsx` 기준 blob은 S1 반영 뒤 값이 된다 |
| **합성 고지** | 화면 배너 「⚠ 합성 데이터로 만든 초안입니다. 실제 시세가 아니며 투자 권유가 아닙니다. 이 화면은 어디에도 보내거나 올리지 않습니다(복사만).」 · 아래 안내 「초안의 모든 숫자는 S3 트리맵·S1 레이더 결과 글자를 그대로 옮긴 것입니다…권유 표현이 발견되면 초안을 내보내지 않습니다.」 · 파일 안 `synthetic: true`, `sourceLabel` 「합성 데이터 — 실제 시세가 아닙니다」, `disclaimer` 「이 내용은 계산 결과를 정리한 참고 자료이며 투자 권유가 아닙니다. 투자 판단과 책임은 본인에게 있습니다.」 · 파일 이름 `-synthetic` 붙음, 인스타 주제 「주식 초안(합성) {기준일}」 | 변동 없음. 앱 이전 때 배너·안내를 글자 그대로 옮긴다 |
| **복사·파일 저장 경계** | 화면은 보내기·올리기 0. 버튼은 「카드뉴스 초안 파일 저장(.json)」(Blob 내려받기), 캡션·Markdown·일반 글 복사 3개. 저장 안내 「저장했습니다: {파일명} · 다 쓰면 이 파일은 지워도 됩니다.」 · 파일 이름에 회원 식별자 없음 · 내보내기 직전 재검사(권유 표현·규칙), `ok=false`면 파일 없음 · 인스타는 파일을 받아 **어긋나면 거부**(자르기·고쳐 쓰기 0), 저장 전 서버(`POST /api/projects`)가 같은 함수로 다시 검사, 자동 발행 없음 | 변동 없음. **미검증:** 앱(Next) 안에서 클립보드·Blob 내려받기 동작(같은 함수라 파일 바이트는 같을 것으로 판단), 실계정 가져오기·게시(`STOCK-S4-IMPORT-PUBLISH-QA` 보류 중) |
| **고정 합성 JSON** | `docs/samples/stock-cardnews-2026-11-27-synthetic.json` **4,447바이트, SHA-256 `fe33da2cdf76cf20736219ef2f7c6b72961d9cb1793ae19a03818bbcbc1947e0`**. 인스타 시험 견본 `tests/fixtures/…`도 같은 SHA. 11-27 합성 내보내기 결과(A3에서 계산)도 같은 값 | 일치 |
| **스키마** | `kind: "stock-cardnews-draft"`, `schemaVersion: 1`, `generator: "stock-market-dashboard"`. 맨 위 칸 10개 `kind, schemaVersion, generator, baseDate, baseDateLabel, source, sourceLabel, synthetic, disclaimer, draft`(견본·인스타 `TOP_KEYS` 같음). `draft = { title, pages[], caption{ headlineHook, body, cta, hashtags[], fullCaption } }`. 장 4~10, layout `background·list·number`, list points 2~4. 글자 한도 title 80 · headline 120 · sub 300 · point 60/200 · number 16/60 · 캡션 200/1500/300/2500 · 해시태그 35개 `^#\S+$`. 권유 표현 32개 목록 같음(인스타 고정 사본 blob `6999ddf537` = 주식 `draftGuard.mjs` 현재 blob). 견본: 장 7, layout 3종 모두, 해시태그 4 | 일치. 인스타가 고정한 계약 커밋 `70e4c0bbd` 이후 주식 `drafts.mjs`·`draftGuard.mjs`·스키마 문서·견본 변경 커밋 **0** |
| **인스타 쪽에만 있는 제한** | `baseDateLabel` ≤100 · `source` ≤100 · `sourceLabel` ≤200 · `disclaimer` ≤500자, 파일 ≤300,000바이트, `baseDate` 날짜 형식 검사, 정해지지 않은 칸 거부. 현재 견본은 16 · 9 · 20 · 59자, 4,447바이트로 안에 듦 | **미검증(주의):** 주식 쪽 `buildCardNewsExport`는 이 네 칸의 길이를 검사하지 않는다. 실제 데이터로 출처 문구(공공누리·「KRX 통계정보」·DART)를 합쳐 `sourceLabel`이 200자를 넘으면, 인스타가 파일 전체를 거부한다. 실제 데이터 단계에서 주식 쪽에 같은 한도를 넣을지 정해야 한다 |
| **S3·S1 선행** | S4는 S3(`buildTreemapView` KR·US)와 S1(`buildRadarView`) **계산 결과**를 `buildFactSheet`에 넣는다. 화면 컴포넌트가 아니라 계산을 쓴다. 크기 `{800, 480}` 고정 | 순서상 S3 반영 → S1 반영 → S4. S3 맥미니 검수(`task_c08a5a4946a0`) 진행 중, S1은 대기열 |

## 정리

- **변동:** 없음. 계약을 고정한 뒤(`70e4c0bbd`, 인스타 반영 `26879ba29`)로 보내는 쪽과 받는 쪽 모두 바뀌지 않았다. 견본 SHA는 두 쪽이 같다.
- **아직 검증 안 된 것**
  1. 앱 이전 뒤 클립보드·Blob 내려받기 동작(실화면)
  2. 실계정 가져오기·게시(보류 중인 검수)
  3. 주식 쪽에 `sourceLabel` 등 네 칸 길이 검사가 없다(실제 데이터 때 위험)
  4. `Sidebar.tsx` 기준 blob이 S1 반영 뒤에 정해진다
