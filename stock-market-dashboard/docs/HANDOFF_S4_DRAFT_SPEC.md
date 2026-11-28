# S4 인계 명세 — 시황 카드뉴스·블로그 초안 (2026-11-28)

작성: Claude-substock(CC-STOCK-01). Master dispatch `msg_1f1708f45bd8`. 범위: **공용 데이터 구조 + 로컬 미리보기 + 연결 명세까지.** 기존 카드뉴스·블로그 앱은 읽기만 했고 고치지 않았다. 실제 API·로그인·DB·발송·빌드·배포 없음.

## 1. 흐름

```
S3 buildTreemapView(KR) ─┐
S3 buildTreemapView(US) ─┼─► buildFactSheet() ─► 사실 묶음(stock-daily-facts v1)
S1 buildRadarView()     ─┘                         │
                                                   ├─► buildCardNewsDraft() ─► { ok, draft: {title, pages[], caption}, guard }
                                                   └─► buildBlogDraft()     ─► { ok, draft: {title, sections[], markdown, plainText}, guard }
                                                                                  └─► remakeSourceText() (≤12,000자)
```

파일: `src/lib/drafts.mjs`(사실 묶음·초안), `src/lib/draftGuard.mjs`(표현 검사), `public/drafts.html`·`drafts.mjs`(미리보기, 복사만).

## 2. 사실 묶음 `stock-daily-facts` v1 (공용 데이터 구조)

| 칸 | 뜻 |
|---|---|
| `kind` `schemaVersion` | `"stock-daily-facts"`, `1` |
| `baseDate` `baseDateLabel` | 기준일(직전 거래일로 바뀐 경우 바뀐 날) · 「2026년 11월 27일(금)」. 없으면 `null` → 초안 만들지 않음 |
| `source` `sourceLabel` `synthetic` | 출처 코드·표시 문구·합성 여부. 합성이면 「합성 데이터 — 실제 시세가 아닙니다」 |
| `disclaimer` | 「참고 자료이며 투자 권유가 아닙니다. 투자 판단과 책임은 본인에게 있습니다.」 |
| `kr` `us` | `{ available:false, message }` 또는 `{ available:true, baseDate, message, counts:{up,down,flat,total}(문자열), topUp[≤3], topDown[≤3] }` — 각 항목 `{ name, changeText }`(화면 글자 그대로) |
| `radar` | `{ available:false, message }` 또는 `{ available:true, baseDate, stocks, withHits, hits:[{ name, code, conditions:[{ name, observedText }] }] }` — 충족(met) 조건만 |

규칙: 숫자는 모두 **화면 모델 글자를 그대로 옮긴 문자열**이다. 초안은 이 묶음 안의 글자만 쓴다(시험 `drafts.test.mjs` 「사실 묶음에 없는 숫자가 새로 들어가지 않는다」, 날짜 5개).

## 3. 카드뉴스 초안 → `insta_auto_poster` 연결

읽어서 확인한 대상(수정 안 함): `insta_auto_poster/src/lib/cardnews/types.ts`(`ProjectData`·`CardPage`·`caption`), `sanitize.ts`(저장 검사 글자 수), `src/app/api/cardnews/remake/analyze/route.ts`(원문 붙여넣기 입력).

| 우리 초안 | 카드뉴스 앱 칸 | 제한(앱 검사와 같게 맞춤) |
|---|---|---|
| `draft.title` | `ProjectData.title` | 80자 |
| `draft.pages[]` `{id, layout, headline, sub, points?, number?}` | `ProjectData.pages[]`(`CardPage`) | 최대 10장, headline 120·sub 300, 목록 2~4개(1개면 일반 카드로 바꿈, 비교형 안 씀), point title 60·desc 200, number value 16·label 60 |
| `draft.caption` `{headlineHook, body, cta, hashtags, fullCaption}` | `ProjectData.caption` | 해시태그 35개 이하 |
| `remakeSourceText(blog)` | 「떡상 리메이크」 원문 붙여넣기 `text` | 12,000자 |

연결 방법(제안, 구현은 후속 배정):
- **A. 지금 바로(코드 변경 없음)**: 미리보기의 「카드뉴스 원문 붙여넣기용 글 복사」 → 카드뉴스 앱 1단계 「떡상 리메이크」 원문 칸에 붙여넣기. 단 이 경로는 카드뉴스 앱의 AI가 문장을 다시 쓰므로 **숫자·표현이 바뀔 수 있다** → 앱 쪽 표현 검사가 없으면 권하지 않음.
- **B. 권장(후속 작업, 카드뉴스 담당 승인 필요)**: 카드뉴스 앱에 「주식 시황 초안 가져오기」 입구를 추가해 `draft.pages`·`caption`을 AI 재작성 없이 그대로 `ProjectData`에 넣는다. 들어온 값은 앱의 `sanitizeProject`를 그대로 거친다. 배경 이미지·스타일은 앱 기본값. 회원 본인 데이터만(레이더 결과는 개인 데이터 → 본인 계정 안에서만).
- 어느 쪽이든 **`ok=false` 초안은 넘기지 않는다.**

## 4. 블로그 초안 → 블로그 프로그램 연결

읽기 확인: `blog-workroom`·`naver-blog-allinone`·`tistory-auto-blog` 등은 키워드·주제를 받아 AI가 쓰는 구조이고, **완성 원고를 그대로 받는 입구는 찾지 못했다**(`git grep` 「직접 입력·원고 붙여·본문 붙여넣」 결과는 키워드 직접 입력·페르소나 입력뿐).

| 우리 초안 | 쓰는 법 |
|---|---|
| `draft.markdown` | Markdown을 받는 편집기(티스토리 Markdown 모드 등)에 복사 |
| `draft.plainText` | 네이버 블로그 등 일반 편집기에 복사 |
| `draft.sections[]` `{heading, lines[]}` | 후속 연결용 구조 — 블로그 프로그램에 「참고 자료(사실) 넣기」 칸이 생기면 이 배열을 그대로 넘김 |

권장(후속, 블로그 담당 승인 필요): 블로그 프로그램이 AI 글을 쓸 때 이 사실 묶음을 **참고 자료로만** 주고, 결과 글을 `draftGuard.checkDraft`로 다시 검사한다(AI가 권유 표현·새 숫자를 넣을 수 있으므로).

## 5. 표현 검사 `draftGuard`

- 막는 표현(권유·판단·과장): 매수/매도 추천·신호, 강력 매수, 분할매수, 사세요/파세요/사라, 목표가, 손절, 익절, 진입가, 추천 종목, 급등 예정, 오를 종목, 떡상, 대박, 수익·원금 보장, 무조건, 지금이 기회, 놓치면 후회, 확실한 수익 등(`BANNED_PHRASES`). 띄어쓰기 변형도 잡는다.
- 허용(사실 용어): 순매수, 매수세, 「사라지다」.
- 자동으로 고쳐 쓰지 않는다 — `ok=false`와 위치(`$.pages[2].points[0].title`)만 알려 준다.

## 6. 빈 자료 처리

| 상황 | 결과 |
|---|---|
| 기준일 자체가 없음(모든 자료 없음) | `ok=false`, `draft=null`, 「기준일 자료가 없어 초안을 만들지 않았습니다.」 |
| 국내 업종만 없음 | 「국내 업종 자료 없음」 카드 + 이유 문구, 블로그도 같은 문구. 다른 날 자료로 채우지 않음 |
| 상승(또는 하락) 업종 0개 / 1개 | 0개 = 「이날 상승한 국내 업종이 없습니다.」, 1개 = 일반 카드 본문 |
| 관심종목 충족 없음 | 「관심종목 조건 충족 없음」 카드 |

## 7. 아직 안 한 것
- 실제 데이터 연결, 회원 계정·권한, 저장, 발송, 기존 앱 수정.
- 카드 이미지(PNG) 그리기 — 카드뉴스 앱의 렌더러를 쓸 예정.
- 시험 실행 — 맥미니 요청(`node --test tests/`).
