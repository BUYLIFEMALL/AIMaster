# [역할: blog] 블로그 미배포 대조표 (2026-11-28, Claude-subblog CC-BLOG-01)

- 범위: 운영 중 블로그 7개. 「백업」 카테고리 5개는 제외.
- 근거: 운영 DB 버전(Master 읽기 `msg_a724ca3a8be4`), 저장소 버전 파일, 마지막 배포 기록 커밋, 공유 HEAD 트리와 운영 트리 비교.
- 읽기 전용: 제품 편집 0, 빌드·배포·DB 쓰기 0, 비용 0.
- 비교 도구: 줄바꿈을 맞춘 뒤 파일 지문(blob)을 비교했다. 격리 저장소 git과의 blob 직접 비교는 줄바꿈 저장 방식이 달라 쓰지 않았다.

## 1. 결과 표

| 프로그램 | 운영 DB | 마지막 배포 기록 | 공유 HEAD와 운영의 차이 | 남은 미배포 |
|---|---|---|---|---|
| `ai-auto-blog` | v1.93 | `12f7f4e5f` (HEAD에서 배포, `cdc437ce9` 포함) | 기록 뒤 코드 커밋 0 | **없음** |
| `blog-keyword` | v1.14 | `b8d282ea2` (운영 트리 `42582176` = HEAD 트리) | 같음 | **없음**. `c5ccbd79f` 로그인 정책은 HEAD에 있고 트리가 같으므로 운영에 포함 |
| `naver-blog-seo-studio` | v2.31 | `105dd74eb` (운영 트리 `650a47b8` = HEAD 트리) | 같음 | **없음**. `69a95fb5f`·`50dfcb2e2` 포함 |
| `naver-blog-agent` | v2.32 | `b79893490` (앱 트리 `541e97c9` = HEAD 트리) | 같음 | 공유 HEAD 기준 **없음**. `bb377fb32`·`50dfcb2e2`·`a724b8d57`·`e56d6d2e1`·`2a9eecb02`·`c71b60668` 모두 v2.32에 포함. 격리 후보 비용 상한(v2.33 예정)만 남음 |
| `blog-neighbor-care` | v1.22 | `a3fe11b2e` | `src/app/guide/page.tsx` 1줄 (`1a594b91b`, design 매뉴얼 개편) | 매뉴얼 1줄만. 다음 배포 때 함께 |
| `wp-blogger-auto` | v1.06 | `6030e2885` (격리 후보에서 배포) | 앱: `posts/[id]/page.tsx`·`lib/readFailCopy.ts`·시험 1개 (`50dfcb2e2`), `guide/page.tsx` (`6b7e69ed2`, agy 11-28 매뉴얼 STEP 3) | 읽기 실패 문구 `50dfcb2e2` + 매뉴얼 `6b7e69ed2` |
| `tistory-auto-blog` | v2.03 | `a59117c89` (고정 후보 `345bc333` 사본) | 코드 14파일이 다르고 16파일이 HEAD에만 있음 | 아래 2절 |

## 2. 티스토리 — v2.03 운영과 공유 HEAD의 차이를 v2.04 후보(17경로)와 대조

**v2.04 후보에 들어가는 것** (경로 기준)
- `app/api/auto-post/route.ts`, `app/posts/[id]/page.tsx`, `app/write/ai-form/page.tsx`, `utils/news/generator.ts`
- `utils/news/narrativeStructure.ts`·`sourceReaders.ts`·`sourceUrl.ts`, `utils/brokenImageWatch.ts`
- 시험: broken-image-watch 2개, narrative-structure, source-reading, generator-response
- `package.json`, ZIP 스크립트, 공개 ZIP 2개
- 내용: F2 구조 `96b346907`, F4 1안, 이미지 재감시 `090b4650b`·`ecd3c6e4a`, ZIP 보존

**v2.04 뒤에도 남는 것**

| 커밋 | 내용 | 파일 | 비고 |
|---|---|---|---|
| `11e936834` | 30일 정리 P3 (쓰는 이미지 보존) | `app/api/cron/cleanup-images/route.ts`, `tests/cleanup-referenced-images.test.cjs` | Master 지시로 제외·코드 보존 |
| `130565111` | OpenAI Responses 판정 엄격화 | `utils/ai/contentJson.ts`, `tests/openai-request.test.cjs` | 독립 검수 여부 확인 필요 |
| `d1cc4e8c5` | 옛 원고 `##` 정리 | `utils/extensionContent.ts`, `tests/extension-content.test.cjs` | 확장 전송 내용 변경 |
| `f0de0c99b`·`a724b8d57` | safe-fetch 주소 대역 | `utils/safeFetch.ts`, `tests/safe-fetch-ip.test.cjs` | 공용 사본 동기화 |
| `4f4fb42fd`·`50dfcb2e2` | 읽기 실패 시 붙여넣기 안내·문구 통일 | `utils/news/sourceWarning.ts`·`readFailCopy.ts`, 시험 2개 | — |
| `d359aec0c` | F4 PDF 읽기 (`unpdf` 1.8.1) | `package-lock.json`, `tests/source-pdf.test.cjs` | 후보는 F4 1안이라 PDF 갈래(`f4` `7b562e1`)와 lock은 빠짐 |
| `1a594b91b` | 매뉴얼 개편 (design) | `app/guide/page.tsx` | — |

- 주의: 같은 경로라도 후보 내용과 HEAD 내용이 같은지는 이번에 확인하지 않았다(격리 저장소와 줄바꿈 저장 방식이 다름). 공유 반영 때 트리 대조로 확인한다.

## 3. `docs/PENDING_DEPLOYS.md` 수정안 (Master 승인 뒤 반영)

1. `blog-keyword` 줄(`c5ccbd79f`): ✅ v1.14 운영에 포함 (트리 `42582176` = HEAD).
2. `naver-blog-agent` 줄: ✅ 모두 v2.32 운영에 포함 (앱 트리 `541e97c9` = HEAD). 「v2.31 묶음도 아직 미배포」 문구는 낡은 문구라 삭제.
3. `naver-blog-seo-studio` 줄(`69a95fb5f`·`50dfcb2e2`): ✅ v2.31 운영에 포함 (트리 `650a47b8`).
4. `wp-blogger-auto` 줄: `50dfcb2e2` 대기는 유지하고, 매뉴얼 `6b7e69ed2` 추가.
5. `tistory-auto-blog` 줄: 2절 「v2.04 뒤에도 남는 것」으로 줄인다 (v2.04 배포 뒤 반영).
6. `blog-neighbor-care`: 매뉴얼 1줄 `1a594b91b` 대기 줄 추가.

## 3-1. 반영 결과 (Master `msg_ecc364264bbc`)

- 수정안 1~4·6은 `docs/PENDING_DEPLOYS.md`에 반영했다. 이 파일과 같은 커밋이다.
- 5번(티스토리)은 Master의 v2.04 운영 결과와 ZIP 검증 뒤에 반영한다. 버전 파일·ZIP 공유 변경도 그때까지 대기한다.

## 3-2. 경쟁사 분석 정정 (인수 목록 5번)

- 이미 배포됐다: v1.15, 2026-11-27, `competitor-analysis-21zg55btx`, DB `version`·`extension_version` v1.15, 버전 커밋 `3fe53df50`.
- 포함된 커밋: `00679423e`(원문 차단), `1784b2766`(부분 실패 안내). 근거는 `PENDING_DEPLOYS.md` 내보낸 기록 122행과 Master 운영 카탈로그 읽기.
- 앞서 「승인 필요」로 적은 것은 11-27 인수 문서 기준의 낡은 상태였다. 추가 빌드는 하지 않는다.

## 4. 인수 목록 7번 정정

- AI 자동 블로그 `e9eca638` 후보는 이미 v1.93으로 배포됐다 (11-27, `12f7f4e5f`, `cdc437ce9` 포함).
- 남은 것은 실계정 미검수 항목(네 등급 실제 수집·운영 저장·로그인 뒤 화면)뿐이다.
