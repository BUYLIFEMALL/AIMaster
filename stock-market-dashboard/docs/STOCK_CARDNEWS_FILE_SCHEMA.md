# 주식 카드뉴스 초안 파일 구조 `stock-cardnews-draft` v1 (2026-11-28)

보내는 쪽: `stock-market-dashboard`(CC-STOCK-01) `src/lib/drafts.mjs` `buildCardNewsExport`. 받는 쪽: INSTA 카드뉴스 「주식 초안 파일 가져오기」(CC-SNS-01, 별도 구현).
근거: 주인님 D7 「파일로 저장 후 가져오기」(계획 문서 `62c98cdb8`), Master `STOCK-S4-EXPORT-FILE`, 연결 명세 [`HANDOFF_S4_DRAFT_SPEC.md`](HANDOFF_S4_DRAFT_SPEC.md) §3.
견본(합성): [`samples/stock-cardnews-2026-11-27-synthetic.json`](samples/stock-cardnews-2026-11-27-synthetic.json) — 7장, 4,447바이트, SHA-256 `fe33da2cdf76cf20736219ef2f7c6b72961d9cb1793ae19a03818bbcbc1947e0`.

## 1. 파일

| 항목 | 값 |
|---|---|
| 인코딩 | UTF-8(BOM 없음), 끝에 줄바꿈 1개 |
| 형식 | JSON, 들여쓰기 2칸 |
| 이름 | `stock-cardnews-<기준일>.json`, 합성이면 `stock-cardnews-<기준일>-synthetic.json`. **회원 이름·이메일·id 없음** |
| MIME | `application/json;charset=utf-8` |
| 만드는 조건 | 초안 `ok=true`(권유 표현 검사·카드뉴스 규칙 검사 통과)일 때만. 아니면 파일을 만들지 않음 |
| 전송 | 회원 PC에 내려받기만. 서버 전송 0 |

## 2. 최상위 칸 (모두 필수)

| 칸 | 형식 | 뜻 |
|---|---|---|
| `kind` | 문자열 `"stock-cardnews-draft"` | 파일 종류. 다르면 받는 쪽이 거부 |
| `schemaVersion` | 숫자 `1` | 구조 버전. 다르면 거부(모양이 바뀌면 올림) |
| `generator` | `"stock-market-dashboard"` | 만든 프로그램 |
| `baseDate` | `YYYY-MM-DD` | 기준일(주말·휴장이면 직전 거래일로 바뀐 날) |
| `baseDateLabel` | 문자열 | 「2026년 11월 27일(금)」 |
| `source` | 문자열 | 출처 코드(`synthetic` 등) |
| `sourceLabel` | 문자열 | 화면에 보일 출처 문구 |
| `synthetic` | 참/거짓 | 합성 데이터 여부. 참이면 받는 쪽은 「합성」 표시를 유지 |
| `disclaimer` | 문자열 | 면책 문구. 마지막 장과 캡션에 그대로 들어 있음 |
| `draft` | 객체 | 아래 |

## 3. `draft` (모두 필수, 받는 쪽 `ProjectData`의 `title`·`pages`·`caption`에 그대로)

| 칸 | 형식·제한(넘치면 받는 쪽도 **거부**, 자르지 않음) |
|---|---|
| `title` | 문자열 ≤ 80자 |
| `pages` | 배열 **4~10장** |
| `pages[].layout` | `"background"` · `"list"` · `"number"` 중 하나(`"vs"` 쓰지 않음) |
| `pages[].headline` | 문자열 ≤ 120자 |
| `pages[].sub` | 문자열 ≤ 300자(빈 문자열 가능) |
| `pages[].points` | `layout="list"`일 때만, **2~4개**, 각 `{ title ≤ 60자, desc ≤ 200자 }` |
| `pages[].number` | `layout="number"`일 때만, `{ value ≤ 16자, label ≤ 60자 }` |
| `caption.headlineHook` | ≤ 200자 |
| `caption.body` | ≤ 1,500자 |
| `caption.cta` | ≤ 300자 |
| `caption.hashtags` | 문자열 배열 ≤ 35개, 각 `#`로 시작·공백 없음 |
| `caption.fullCaption` | ≤ 2,500자 |

장 `id`·이미지·스타일은 파일에 없다. 받는 쪽이 앱 기본값(`defaultProject()`)으로 채운다.

## 4. 받는 쪽이 지킬 것 (명세 §3-2 요약)
1. `kind`·`schemaVersion`·필수 칸·위 제한을 검사하고, 하나라도 어긋나면 **거부**(보충·자르기 없음).
2. 문구·숫자를 고치지 않는다(새 숫자·잘린 숫자 0). AI 호출 0.
3. 권유 표현 목록(`draftGuard` `BANNED_PHRASES`)으로 한 번 더 검사해 걸리면 거부.
4. 저장은 기존 `POST /api/projects`(로그인·이용권, 세션 회원 `user_id`)로만.
5. 파일은 회원이 직접 고른 것만 읽는다. 다 쓰면 「파일을 지워도 됩니다」 안내.

## 5. 바뀌면
칸 이름·제한·뜻이 바뀌면 `schemaVersion`을 올리고 이 문서·견본·받는 쪽 검사를 함께 바꾼다.
