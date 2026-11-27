# 플랜 — 네이버 에이전트 「글 수집」을 워드프레스·구글 블로그 자동화로 옮기기 (2026-11-27)

> [역할: blog] Claude-blog(`claude-win-sdp`) · 주인님 지시: 「https://naver-blog-agent.buylife.xyz/collector 글 수집 기능을 그대로 가져와서 기능 구현 해줘」(대상: https://wp-blogger-auto.buylife.xyz/dashboard)
> 상태: **주인님 결정 완료(2026-11-27 질문 창) — 구현 중.** 1 DB 적용 「적용해」 · 2 정리 AI 「Claude만」 · 3 랭킹 대체 「구글 뉴스로 바꿈」 · 4 「배포까지 진행」(빌드 1회).

## 1. 원본 기능 전부 (naver-blog-agent `/collector`, v2.31)

| 기능 | 원본 위치 | 옮김 |
|---|---|---|
| 웹 주소 수집(목록 페이지면 기사 5개, 아니면 본문) | `lib/collector.ts`·`lib/ai/sourceGrounding.ts` | ✅ 그대로(네이버 뉴스 주소 바꾸기 분기만 뺌) |
| RSS/Atom 피드 수집(최대 5개) | `lib/rss.ts` | ✅ 그대로 |
| Perplexity 실시간 화제 검색(모드·모델) | `searchPerplexityTrending`·`perplexity*.ts` | ✅ 그대로(회원 본인 Perplexity 키) |
| 유튜브 쇼츠 검색·분석으로 글감 | `searchYoutubeShorts`·`analyzeShortForBlog`·`youtubeData.ts` | ✅ 그대로(회원 본인 YouTube 키) |
| 메모·텍스트 파일(.txt·.md) | `lib/memoSource.ts` | ✅ 그대로 |
| 네이버 랭킹(연예·스포츠·경제)·상태 점 | `lib/naverRanking.ts`·`ranking-health` | ❌ 네이버 전용 → **구글 뉴스 RSS 화제**로 바꿈(원본 `topicNews.ts` 방식, 결정 3) |
| 글감 보관함(상태 필터·분류 탭·사용 완료·보관·제목/요약 수정·삭제·선택 삭제·분류 이동·출처 근거·30일 안내) | `api/collector/materials`·DB 함수 | ✅ 그대로 |
| 분류 관리(추가·이름·삭제·순서, 서버 동기화) | `CategoryManagementModal`·`useContentCategories`·`api/content-categories` | ✅ 그대로(기본 분류는 워드프레스·구글 블로그용으로) |
| 글쓰기로 넘기기 | `/?viralId=` | ✅ `/write?source=<id>`로, 「홈피드 형식」 버튼은 네이버 전용이라 뺌 |
| 생성 때 원문 근거 넣기·출처 고정·사용 완료 처리 | `api/generate`·`postSaveHandler` | ✅ `wba` 원고 만들기에 연결(4절) |

## 2. 원본 / AIMaster(wba) 비교와 채택

| 항목 | 원본(nba) | wba 지금 | 채택·이유 |
|---|---|---|---|
| 글감 정리 AI | OpenAI → Gemini → Claude 자동 전환 | 본인 Claude 키 1회, 재시도·다른 제공자 대신 없음 | **wba 방식**(결정 2). 기본 AI = Claude, 회원 키 이중 과금 방지 |
| 웹 안전 읽기 | `safeFetch.ts` | 같은 파일(내용 동일) | wba 것 그대로 |
| 권한 | `checkProgramAccessApi` → `{userId, scope}` | `{user:{id}}` + `sameOrigin` | wba 방식으로 바꿔 씀 |
| 키 읽기 | `resolveApiKey` | `getMemberKey(admin,…)` | wba 방식 |
| 저장 표 | `nba_collected_materials`·`nba_content_categories` | 없음 | **새 `wba_` 표**(같은 표를 쓰면 네이버 글감과 섞임) |
| 30일 정리 | 크론 + `retention_exempt` 열외 | `wba_cleanup` 매일 | `wba_cleanup`에 글감 정리 추가, 열외 유지 |

## 3. 구현 순서

1. DB 마이그레이션(주인님 승인 뒤 운영 적용): `wba_collected_materials`(nba와 같은 구조 — 30일 check·본인 읽기만 RLS·쓰기 service_role), `wba_edit_collected_materials()`, `wba_content_categories`(본인 관리 RLS), `wba_posts.source_bundle jsonb`(출처 고정), `wba_cleanup`에 만료 글감 삭제(`retention_exempt` 제외).
2. 라이브러리 옮기기: `src/lib/collector/*`(collector·collectedMaterials·sourceBundle·rss·memoSource·sourceGrounding·youtube·perplexity·googleNews·contentCategories), 패키지 `cheerio` 추가.
3. API: `api/collector`(url·rss·news·perplexity·shorts_search·shorts_analyze·memo), `api/collector/materials`, `api/content-categories` — 모두 `sameOrigin` + `checkProgramAccessApi` + `dynamic`/`fetchCache` 두 줄.
4. 화면: `(dashboard)/collector`를 탭별 컴포넌트로 나눠 옮김(원본 1,699줄 한 파일), 좌측 메뉴 「단계 0: 글 수집」을 「원고 만들기」 앞에, 디자인은 wba 현재 테마.
5. 연결: `WriteForm`이 `?source=` 글감을 불러와 주제·키워드를 채움 → `/api/posts/generate`에 `source_id` → 서버가 다시 읽어 소유자·만료 확인 후 원문 근거(최대 2,800자)를 프롬프트에 → `wba_posts.source_bundle` 저장 → 성공하면 글감 「사용 완료」.
6. 설정 화면에 Perplexity·YouTube 키 칸과 발급 매뉴얼 버튼(공용 `user_api_keys` 이름 그대로 — 다른 프로그램에 등록한 키 재사용).
7. 매뉴얼 `/guide`에 글 수집 단계·FAQ, 상세 소개(`programs.description`) 기능 단락 보강.
8. 시험: 소스별 수집 모의 시험(외부 호출 모의)·다른 회원 글감 차단·만료 410·출처 고정·30일 정리, `tsc`·로컬 빌드, 실제 브라우저(ego) 화면 확인.
9. 배포 v1.06(빌드 1회) → 시험 계정으로 무료 소스(RSS·URL·메모) 실제 수집 1회씩.

블로그 핵심 흐름(웹에서 완성 → 회원이 고른 방식으로 발행 → 결과 기록)은 바뀌지 않습니다. 글 수집은 그 앞 단계에 글감을 더할 뿐입니다.

## 4. 비용

| 구분 | 항목 | 비용 |
|---|---|---|
| 개발·시험 | 로컬 시험·빌드 | 없음 |
| 개발·시험 | 실제 수집 시험 — RSS·URL·메모 | 없음(외부 AI 호출 시 시험 계정 본인 Claude 키, 저가 모델 1회씩) |
| 개발·시험 | Perplexity·유튜브 실제 시험 | 시험 계정에 키가 있으면 1회씩(유료, 실행 직전 승인) |
| 운영자 | Vercel 빌드 | 1회(필요하면 2회) — 승인 필요 |
| 운영자 | DB 표 3개 추가 | 공용 DB 안, 추가 요금 없음 — 운영 적용 승인 필요 |
| 회원 | 본인 Claude(글감 정리)·Perplexity·YouTube 키 사용량 | 회원 부담(본인 키) |

## 5. 위험·주의

- 외부 사이트 구조에 따라 URL·RSS 수집이 실패할 수 있음 → 실패는 그 소스만, 글감 저장 안 함.
- 함수 시간 `maxDuration` 300초 안(쇼츠 분석·목록 5개 읽기).
- 네이버 전용 코드(랭킹·주소 바꾸기·홈피드·네이버 말투 프롬프트)를 남기지 않음.
- 다른 세션(맥미니) 미커밋 문서 3개(`docs/IMPROVEMENTS.md`·`REQUEST_*`)는 건드리지 않음.

## 6. 주인님 결정 항목

1. **DB 변경 승인** — 새 표 3개 + `wba_posts.source_bundle` 칸 + 정리 함수 보강을 운영 DB에 적용해도 될까요? (추천: 예. 없으면 글감 저장 자체가 안 됩니다)
2. **글감 정리 AI** — 원본의 「OpenAI·Gemini·Claude 자동 전환」 대신 **회원 본인 Claude 키 1회만** 쓸까요? (추천: Claude만 — wba 규칙·기본 AI 규칙과 같고 이중 과금이 없음)
3. **네이버 랭킹 대신** — 구글 뉴스 RSS 「분야별 화제」(국내·해외, 무료)로 바꿀까요, 아니면 빼고 나머지 5개 소스만 할까요? (추천: 구글 뉴스로 바꿈)
4. **배포** — 구현·시험이 끝나면 v1.06 빌드 1회 배포까지 진행할까요?
