# INSTA 「주식 초안 파일 가져오기」 격리 후보 (CC-SNS-01, 2026-11-28)

배정: Codex-master `STOCK-S4-IMPORT-FILE` (`msg_96aacf0b494d` → 범위 `msg_4296ea427258` → 5경로 승인 `msg_c74bba6e6c2d`). 점유 `eb4ebeb05`. 실제 회원·게시·DB·빌드·배포 0, AI 0.
보내는 쪽 입력: stock-market-dashboard 구조 v1(`8952d4812`, `70e4c0bbd` 동일) · 견본 7장 4,447바이트 SHA-256 `fe33da2cdf76cf20736219ef2f7c6b72961d9cb1793ae19a03818bbcbc1947e0` · draftGuard blob `6999ddf537edd29698c5a51549a6725795e903d5`.

## 1. 고정본
- 기준 `HEAD:insta_auto_poster` = `5df6cba5285e14064c98b6c33c4ea250cd8b2bbf` → 후보 **`5a9f5c019b47cad325ad1ba3a686eea31b011977`**
- 패치 `insta_stock_draft_import.patch` sha256 `3771263359cf778a72f5ca2a20ee8758198197adea1c436d99e2c4df8b934373`, 5파일 +734 −2, 빈 인덱스 `read-tree --prefix` + `apply --cached` 재현 일치
- 경로(승인 5개와 동일): M `src/app/(dashboard)/cardnews/page.tsx` · M `src/app/api/projects/route.ts` · A `src/lib/cardnews/stockDraftImport.ts` · A `tests/cardnews/stockDraftImport.test.mjs` · A `tests/fixtures/stock-cardnews-2026-11-27-synthetic.json`

## 2. 동작
- `parseStockDraftFile`: kind·schemaVersion=1·최상위 10칸(모르는 칸 거부)·generator·baseDate 실제 날짜(2026-02-30 등 거부)·draft 제한(제목 80·빈 제목 거부, 4~10장, layout background/list/number만, headline 120, sub 300, list는 points 2~4개{60/200}·number 칸 금지, number는 {16/60}·points 금지, 장·점·숫자 객체의 모르는 칸 거부, 캡션 200/1,500/300/2,500, 해시태그 ≤35·`#\S+`). 위치·실제 글자 수를 밝혀 거부(자르기·보충 0).
- 권유 표현: draftGuard 고정 사본(출처·커밋·blob 주석), 같은 판정(공백 0개 이상, 「사라」 뒤 한글 제외). 걸린 문구·경로·앞뒤 발췌를 오류에 표시.
- `buildStockProject`: `defaultProject()` + 제목·장(id `stock-N`, 이미지 없음)·캡션 원문, `plan.pageCount`=장 수, `plan.topic`=「주식 초안(합성) 기준일」(내부 메타, 장·캡션에는 넣지 않음).
- `prepareStockDraftImport`: UTF-8 바이트 ≤300,000 → 엄격 검사 → 프로젝트 → 기존 `sanitizeProject` → 제목·장(headline/sub/layout/points/number/이미지)·캡션이 원문과 한 글자라도 다르면 「바뀌어 저장하지 않았습니다」 거부.
- 서버 `POST /api/projects`: `authorize()`·본문 크기·100개 한도는 그대로, `kind="stock-cardnews-draft"`면 같은 `prepareStockDraftImport`(바이트 = `TextEncoder`)를 다시 돌려 실패 400·insert 0, 통과한 `data`만 기존 insert(`user_id`=세션 회원).
- 화면: 첫 화면 「주식 초안 파일 가져오기」(숨은 파일 칸 `accept=application/json,.json`, 1개). 크기 먼저 확인 → JSON 파싱 → 같은 검사(오류 즉시 표시) → 파일 원문을 기존 저장 API로 → 목록 갱신·프로젝트 열기 → 「원문 그대로 가져왔습니다. 내려받은 파일은 지워도 됩니다. 발행은 자동으로 하지 않습니다」 + 「가져온 카드뉴스 열기」 링크. 발행 호출 0.

## 3. 검수
- 새 시험 20/20(`node --import tsx --experimental-test-module-mocks --test tests/cardnews/stockDraftImport.test.mjs`): 견본 해시·바이트 / draftGuard blob·목록 일치 / 견본 원문 보존(유니코드 −, 10/14 포함)·pageCount / 합성 메타는 장·캡션에 없음 / 종류·버전·형태 / 필수 칸·형식·모르는 칸 / 날짜 5종(윤년 통과) / 3장·11장 / 글자 수 11칸(위치·글자 수 표시) / vs·points 개수·모양 섞임·모르는 칸 / 해시태그 / 권유 표현(「사라진」 통과) / UTF-8 바이트 상한·한글 10만 자 / sanitize 뒤 차이(앞 공백 제목)·빈 제목 / 서버 연결 정규식·순서 / 화면 연결 정규식·발행 호출 없음 / **실제 POST 처리 함수를 가짜 로그인·가짜 DB로**: 견본 insert 1건·user_id=세션·제목·장·캡션 원문 일치, 위반 6종 400·insert 0, 과대 UTF-8 insert 0, 로그인 없음 401·insert 0.
- 변형 3종(원문 대조 제거·권유 표현 검사 제거·서버 재검사 분기 제거) 각 2 실패 → 원복 20/20.
- INSTA 전체 시험 111/111, `tsc --noEmit` 0.
- 미실시: 실제 브라우저 화면(버튼 배치·파일 선택)과 내보내기 미리보기 화면 확인 — 독립 검수 몫. 실제 저장·발행 0.
- 참고: 새 시험은 모듈 대역 때문에 `--experimental-test-module-mocks`가 필요(package.json `test:cardnews` 목록에는 넣지 않음 — 범위 밖).
