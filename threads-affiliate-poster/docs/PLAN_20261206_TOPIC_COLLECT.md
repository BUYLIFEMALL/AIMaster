# 쇼핑제휴 /trends 「게시글 주제 수집」 추가 플랜 (2026-12-06, Claude-sns)

주인님 지시(12-06): 「threads-affiliate-poster /trends 여기에 [Threads 포스팅 /candidates] 게시글 주제 수집 기능 추가해줘」.
상태: **구현 완료·미배포(12-06). 주제 저장소 = 쓰레드 포스팅과 같은 표 함께 씀(주인님 결정). 기록: AGENTS.md 2026-12-06.**

## 1. 무엇을 가져오나 (원본 = Threads 포스팅 `threads/`, 같은 저장소 우리 코드)
| 기능 | 원본 위치 | 쇼핑제휴에 |
|---|---|---|
| HTTP(URL 지정) 수집 — 글 1건 또는 목록에서 최대 5건 | `lib/ai/collector.ts`, `lib/actions/candidates.ts` | 그대로 |
| RSS(NewsBlur 구독 피드) 수집 | 같은 파일 + `lib/actions/newsblurAccount.ts` | 그대로(NewsBlur 계정은 공용 표 `newsblur_accounts` 재사용) |
| Perplexity(트렌드 검색) 수집 | `perplexity*.ts`, `usePerplexityMember.ts` | 그대로(회원 본인 키, `user_api_keys`) |
| 카테고리 추가·수정·삭제, 저장할 카테고리, 필터·일괄 이동 | `components/candidates/*`, `lib/actions/categories.ts` | 그대로 |
| 「이 주제로 글쓰기」 | `CandidateList.tsx` | 쇼핑제휴 `/posts/new?initialContent=` 로 연결(제휴 상품은 그 화면에서 고름) |

## 2. 화면 자리
- /trends 상단 탭 세 번째 「📝 게시글 주제 수집」 추가(기존 두 탭·디자인 그대로, 다크 테마 대비 유지).
- 수집 건수 카드 3개·사용법 상자·수집 목록을 원본과 같은 순서로.

## 3. 결정이 필요한 것
1. **주제 저장소**: (권장) 쓰레드 포스팅과 같은 표(`threads_candidates`·`threads_categories`)를 함께 씀 — DB 변경 0, 한쪽에서 모은 주제가 두 프로그램에 모두 보임(회원 본인 것만). / 쇼핑제휴 전용 분리 — 새 표 또는 `program` 칸 추가(운영 DB 변경, 승인 필요).
2. 코드는 사본으로 가져옴(공용 기준 코드 등록은 하지 않음 — 원본 출처를 파일 머리에 적음).

## 4. 순서와 검수
1. 쇼핑제휴 폴더에 수집 코드·화면 사본, 탭 연결 → tsc·build(무료).
2. ego lite로 시험 계정 화면 확인(HTTP 1건만 실제 수집 — 회원 본인 AI 키 1회, 저가 모델).
3. 문서: AGENTS·IMPROVEMENTS·프로그램 비교표 카드. 버전은 배포 때 +0.01.

## 5. 비용
- 개발: 빌드 0(로컬 검사만). 시험 수집 AI 호출 1~2회(시험 계정 본인 키, 실행 직전 다시 여쭘).
- 배포: Vercel 빌드 1회 — 미배포 대기로 모았다가, 배포 순번·승인 뒤.
- 운영 인프라: 없음. 회원 부담: 수집 때 본인 OpenAI/Perplexity 사용량.
