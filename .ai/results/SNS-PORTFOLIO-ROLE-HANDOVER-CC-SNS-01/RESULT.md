# SNS-PORTFOLIO-ROLE-HANDOVER — 읽기 결과 (CC-SNS-01, 2026-11-28 04:0x)

배정: Master msg_50449b56557b. 읽기만 함 — 코드·운영·실 API·발송·배포 0. 근거: 운영 DB `programs`/`categories` 조회, `git log`/`git status`, `docs/ACTIVE_WORK.md`, `.ai/FILE_OWNERSHIP.md`, `docs/PENDING_DEPLOYS.md`.

## 1. 9개 폴더 현황

| 폴더 → slug | 운영/백업 | 카탈로그 = 코드 버전 | 마지막 버전 올림 이후 코드 커밋(미배포 후보) | 미커밋 | 현재 점유 |
|---|---|---|---|---|---|
| `ai-influencer-studio` → ai-influencer-studio | 운영(instagram) | v1.43 = v1.43 | 0 (공유 HEAD의 갤러리 보호 A~D·TikTok 경로는 v1.43 격리 배포에서 제외 — 공유본에만 있음) | 0 | ACTIVE_WORK 57행 SNS(문서만) |
| `threads` → auto-threads-posting | 운영(threads) | v1.37 = v1.37 | 3 — `9b8e91c79`·`2f913f6a7`·`31a6f4f14` (11-26, codex-win-20261126-blog: Perplexity 401/403 안내·회원별 수동 선택·확인 뒤 표시) | 0 | `threads/KIT/`·`src/lib/deployment.ts` = Support(CC-SUPPORT-01) |
| `threads-content-ops` | 운영(threads, premium) | v2.25 = v2.25 | **12** — 11-27 [role: design] agy: 375px 넘침·44px 터치·IMP-04 5단계 지도·IMP-05 500자 막대·IMP-06 다중 이미지·IMP-07 예약 달력·IMP-08 토큰 만료 안내 등 | 0 | 없음(design 작업 보존 대상) |
| `threads-affiliate-poster` | 운영(threads) | v1.89 = v1.89 | 1 — `cbee09346`(11-17 ecommerce-image, 네이버 수집 안내 문구, PENDING 75행) | 0 | 없음 (Codex-backend 제휴 API 경계 보존) |
| `threads-comment-reply` | 운영(threads) | v1.29 = v1.29 | 0 실질(11-11 고지·robots, 11-27 매뉴얼 문서) | 0 | 없음 |
| `threads-easy-planner` | 운영(threads, free) | v1.52 = v1.52 | 0 | 0 | 없음 |
| `insta_auto_poster` → auto-instagram-posting | 운영(instagram) | v1.75 = v1.75 | 2 — `7fdc3bb1e`·`bb951c67a` (11-26 codex blog: Perplexity 모드 수동 수집·회원 확인 뒤 표시) | **1 — `AGENTS.md` +5줄(다른 세션, 손대지 않음)** | `KIT/schema.sql` = Support(SUP-20261116-04) |
| `instagram-comment-reply` | 운영(instagram) | v1.37 = v1.37 | 0 실질(고지·매뉴얼) | 0 | 없음 |
| `instagram-dm-reply` | **백업(is_active=false)** | v1.17(카탈로그) | — 백업 규칙상 개선·배포 대상 아님 | 0 | 없음 |

## 2. 겹침·인계 조건
- Support: `threads/KIT`·독립 모드·`insta_auto_poster/KIT` 유지 — SNS는 KIT 밖만.
- agy-design: `threads-content-ops` 11-27 미배포 12커밋 — 배포·검수 순서는 design과 Master 조정 후, SNS가 이어받을지 결정 필요.
- Codex-sns/codex blog: `threads`·`insta_auto_poster` 11-26 Perplexity 커밋(미배포) — 작성 세션 인계 확인 후 SNS 검수·배포 묶음에 포함 여부.
- Codex-backend: `threads-affiliate-poster` 제휴 API·권한·SQL 경계 보존.
- `insta_auto_poster/AGENTS.md` 미커밋 +5줄 — 주인 세션 확인 전 손대지 않음.
- 문서 정리: `PENDING_DEPLOYS.md` 78·81행 「12월 모델 교체」의 `threads-affiliate-poster 0caadc5ee`·`threads-comment-reply ac6cc6736`·`instagram-comment-reply 3de8c5d73`는 각 버전 올림 커밋의 조상(이미 배포 버전에 포함) — 「대기」 표시가 낡음.

## 3. 다음 검수 후보(최대 3)
1. **threads-content-ops 미배포 12커밋 독립 검수**(375px·44px·IMP-04~08) — 가장 큰 미배포 묶음, 회원 화면 영향 큼.
2. **threads + insta_auto_poster 11-26 Perplexity 커밋(3+2) 검수** — 같은 작성 세션·같은 주제, 한 묶음으로 검수 가능.
3. **AI 인플루언서 작업 갤러리 개별 삭제 연결**(A~D 공유본, 운영 DB 준비 완료) — v1.43 이후 SNS 본업 다음 순서.
