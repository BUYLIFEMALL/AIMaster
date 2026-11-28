# 쓰레드·인스타 6개 미배포 대기 읽기 점검 (CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_4775dd7624b3` (SNS-SIX-APP-PENDING-READ). 검수 CX-MASTER-01.
읽기만: `pending-check.mjs`(읽기), `git log`/`merge-base`, 운영 DB `programs` SELECT 1회. 프로그램·공용 파일 편집, `--publish`, 빌드·배포·게시, 유료 API 0. Content Ops·AI 인플루언서 기존 보류는 그대로 둠.
기준: 저장소 HEAD `0af9dbe59`, 확인 시각 2026-11-28 21:20 KST(DB `checked_at` 12:21 UTC).

## 판정 방법

- **이미 반영**: 그 커밋이 마지막 버전 커밋(배포 때 올린 커밋)보다 먼저 있고, 운영 DB 버전이 저장소 버전과 같음.
- **운영 미배포**: 마지막 버전 커밋 뒤에 들어온 제품 코드 커밋.
- **미확인**: 근거가 서로 맞지 않거나 저장소만으로 판정할 수 없음.
- 문서만 바꾼 커밋(`docs/`·AGENTS·README·매뉴얼 개편 `1a594b91b` 중 문서 부분)과 고지 파일 커밋은 제품 미배포로 세지 않았습니다. 다만 매뉴얼 개편 `1a594b91b`가 화면 파일(`/guide`)을 바꿨다면 미배포이므로 아래 표에 따로 적었습니다.

## 1. 한눈에 보기

| 프로그램(폴더 / DB slug) | 활성·카테고리 | 저장소 버전 · 마지막 버전 커밋 | 운영 DB 버전 | 운영 미배포 | 0번 고지 | 저장공간 위젯 | 판정 |
|---|---|---|---|---|---|---|---|
| `threads` / `auto-threads-posting` | 활성 · threads(공개) | v1.37 · `2fb899f11`(11-25) | **v1.38**(11-28 03:32 UTC 갱신) | Perplexity 3커밋 `9b8e91c79`·`2f913f6a7`·`31a6f4f14`(11-26, Codex(Blog)) | NOTICE·ai.txt·robots 있음 | 있음 | **미확인** — DB v1.38인데 저장소 version.ts·버전 커밋·결과 문서 근거는 v1.37까지 |
| `threads-affiliate-poster` | 활성 · threads(공개) | v1.89 · `afb76a625`(11-17 운영 기록) | v1.89 | 네이버 수집 칸 안내 `cbee09346`(11-17 01:46, 화면 문구만) + 매뉴얼 화면 `1a594b91b`(`src/app/(dashboard)/guide/page.tsx` +14 −2) | 있음 + `extension/NOTICE` 있음 | 있음 | **운영 미배포 2건**(둘 다 화면 문구) |
| `threads-comment-reply` | 활성 · threads(공개) | v1.29 · `6571daf5d`(11-06) | v1.29 | 매뉴얼 화면 `1a594b91b`(`app/(dashboard)/guide/page.tsx` +4) | 있음 | **없음** | **운영 미배포 1건**(화면 문구) + 공통 정책 3건 |
| `threads-easy-planner` | 활성 · threads(공개) | v1.52 · `e4fc119af`(11-14) | v1.52 | 0건 | 있음 | **없음** | 이미 반영(「이번에 고침(미배포)」 2줄은 `b91c34734`, v1.52 전) |
| `insta_auto_poster` / `auto-instagram-posting` | 활성 · instagram(공개) | v1.77 · `802bba988`(11-28) | v1.77 | 0건 | 있음 | 있음 | 이미 반영 |
| `instagram-comment-reply` | 활성 · instagram(공개) | v1.37 · `ea26cb038`(11-06) | v1.37 | 매뉴얼 화면 `1a594b91b`(`app/(dashboard)/guide/page.tsx` +4) | 있음 | **없음** | **운영 미배포 1건**(화면 문구) + 공통 정책 3건 |

참고: 같은 조회에서 `instagram-dm-reply`는 비활성·백업 카테고리라 대상에서 뺐습니다(백업 규칙).

## 2. pending-check 「대기」 줄 대조

| 프로그램 | pending-check 줄 | 커밋 | 판정 |
|---|---|---|---|
| `threads` | 30일 보관 열외 | `567567979` | 이미 반영(v1.37 전) |
| `threads` | 공용 사본 `photo-keywords`·`member-scheduler` | `93b2aac56` 외 | 이미 반영(PENDING_DEPLOYS 「내보낸 기록」 v1.32) |
| `threads-affiliate-poster` | 네이버 수집 칸 안내 | `cbee09346` | **운영 미배포**(v1.89 운영 기록 `afb76a625` 11-17 01:22보다 뒤) |
| `threads-affiliate-poster` | 12월 모델 교체 | `7f081fd85` | 이미 반영(v1.89 전) |
| `threads-affiliate-poster` | 30일 보관 열외 | `fea3571a8` | 이미 반영(v1.89 전) |
| `threads-comment-reply` | 12월 모델 교체 B | `ac6cc6736` | 이미 반영(v1.29 「ship Dec model migration B」) |
| `threads-comment-reply` | 자동 수집 상태 보기 | `24562d6aa` | 이미 반영(v1.29 전) |
| `instagram-comment-reply` | 12월 모델 교체 B·「다음 확인 예정」 | `3de8c5d73`·`24562d6aa` | 이미 반영(v1.37 전, 개선 문서 49행도 「운영 반영 완료」) |
| `insta_auto_poster` | 공용 사본 `member-scheduler`·`instagram-publish` | — | 이미 반영(v1.68에서 나감, 줄 정리만 남음) |

pending-check는 「대기」 표의 줄을 지우지 않으면 반영된 뒤에도 계속 보여 줍니다. 위의 「이미 반영」 줄들은 표 정리 대상이지 배포 대상이 아닙니다. 표 정리는 공용 문서 `docs/PENDING_DEPLOYS.md` 몫이라 이번에는 고치지 않았습니다.

## 3. 공통 정책 미적용(다음 배포 때 함께, 따로 배포하지 않음)

| 프로그램 | 저장공간 위젯 | `signOut({scope:"local"})` | 서버 User-Agent 전달 |
|---|---|---|---|
| `threads-comment-reply` | 없음 | 미적용(`lib/actions/auth.ts`) | 미적용 |
| `threads-easy-planner` | 없음 | 미적용(`src/lib/actions/auth.ts`) | 미적용 |
| `instagram-comment-reply` | 없음 | 미적용(`lib/actions/auth.ts`) | 미적용 |
| `insta_auto_poster` | 있음 | 적용(v1.75) | 미적용 |

## 4. 짚어 둘 점

1. **`threads` 버전 불일치(미확인):** 운영 DB는 v1.38(11-28 03:32 UTC 갱신), 저장소 `threads/src/lib/version.ts`는 v1.37이고 버전 커밋도 `2fb899f11`(v1.37)뿐입니다. v1.37 뒤에 Perplexity 3커밋(Codex(Blog), BLOG-PPLX-THREADS-MANUAL)이 있습니다. 「v1.38로 배포했는데 버전 커밋이 빠졌다」(INSTA v1.76 때와 같은 모양)인지, 「DB만 먼저 올라갔다」인지는 저장소로 판정할 수 없습니다. Vercel 운영 배포 기록을 읽어 대조해야 하고, 이번 범위(API 0)라 하지 않았습니다.
2. **`insta_auto_poster` 미커밋 표시 11개:** 작업 파일 5개를 확인값으로 비교했더니 HEAD와 같았습니다. 그러니 공용 스테이징이 잠금(14:38~) 때문에 옛 판으로 남은 결과입니다. 남은 실제 작업 파일 변경은 `AGENTS.md`의 Next.js 안내 블록(`next dev`가 자동으로 다시 넣는 것) 하나뿐입니다. 제가 쓴 것이 아니라 그대로 두었습니다.
3. **매뉴얼 개편 `1a594b91b`(11-27, agy-win-design):** `git show --name-only`로 확인했습니다. 이 커밋은 세 프로그램의 `/guide` 화면 파일을 바꿨고(`threads-affiliate-poster` +14 −2, `threads-comment-reply` +4, `instagram-comment-reply` +4), 셋 다 마지막 버전 커밋보다 뒤라 운영 미배포입니다(위 표에 반영). 같은 커밋이 `threads-content-ops/app/threads-content-ops/UsageGuide.tsx`도 바꿨지만, Content Ops는 보류 대상이라 이번 범위에서 뺐습니다.

## 5. 남은 미확인 한 건

- `threads` v1.38 실제 운영 배포 내용(Vercel 운영 배포 기록 대조 필요).

중복 후속 제안은 없습니다. 위 미배포는 각 프로그램의 다음 배포 때 함께 나가면 됩니다(작은 수정 모아 배포 규칙).
