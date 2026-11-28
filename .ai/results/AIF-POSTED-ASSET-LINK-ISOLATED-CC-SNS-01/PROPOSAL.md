# 단계 A — 발행 원본 연결: 영향 경로와 표 구조 변경 제안 (코드 전 제안, CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_d38e49f55589` (taskId AIF-POSTED-ASSET-LINK-ISOLATED). 지시 「SQL·기존 표 구조 변경이 필요하면 코드보다 먼저 제안만」에 따라 **제품 코드 편집 0·SQL 실행 0**. 운영은 스키마 메타데이터(칸 이름·형식) 읽기 1회만. 앞선 증거는 보존 커밋 `698418047`(9파일, 추가만).

## 1. 왜 표 구조 변경이 필요한가
| 표(운영 칸, 오늘 읽기) | 원본 번호 칸 | 문제 |
|---|---|---|
| `aif_history` (id·user_id·image_path·captions jsonb·config jsonb·summary·created_at) | 없음 | 생성 응답의 `assetId`는 화면 메모리(`GenerationResult.assetId`, `src/types/influencer.ts` 「저장하지 않는다」)에만 있고 히스토리에 안 남음 → 갤러리에서 발행할 때 원본을 알 수 없음 |
| `aif_insta_posts` (… image_paths text[] …) | 없음 | 인스타 예약은 나중에 예약 작업(`/api/instagram/dispatch`·`dispatch-member`)이 게시 → 그 순간까지 원본 번호를 보관할 곳이 없음 |
| `aif_platform_posts` (… media_paths text[] …) | 없음 | 블로그·쓰레드 예약도 같음 |
- `config jsonb`에 끼워 넣는 우회는 회원 설정과 섞여 다른 화면이 읽을 수 있어 권장하지 않음.

## 2. 영향 경로(HEAD, 정확 경로)
| 구분 | 화면 → 서버 | 지금 보내는 사진 |
|---|---|---|
| 생성 → 히스토리 | `src/components/InfluencerStudio.tsx:650-666`(`done.assetId` → `saveHistoryJpeg` :670) → `POST /api/history`(`src/app/api/history/route.ts`, 저장 `src/lib/generatedHistory.ts:88` → `src/lib/historyStore.ts` `saveHistoryRecord`) | 축소 JPEG |
| 인스타 지금 게시·예약 | `src/components/InstagramPublishPanel.tsx:138`(`/api/instagram/upload`) → `:148`(`/api/instagram/publish` 또는 `/api/instagram/posts`) → 예약은 `src/app/api/instagram/dispatch*/route.ts` | `insta-post-images/{uid}/influencer-insta/…` 사본 |
| 인스타 매일 루틴 | `src/components/RoutineSchedulePanel.tsx:62·69` | 같은 사본 |
| 쓰레드 매일 예약 | `src/components/DailyThreadsSchedule.tsx:88` | 같은 사본 |
| 블로그 보내기 | `src/app/api/blog-publish/route.ts` → `src/lib/blog/blogPublish.ts:133·151` | `insta-post-images/{uid}/aif-blog/{rowId}.{ext}` |
| 쓰레드 게시·플랫폼 예약 | `src/app/api/threads/publish/route.ts`, `src/app/api/platform-posts/route.ts` | `media_paths` 사본 |
| 유튜브 | `src/app/api/shorts/youtube/route.ts` | 영상 — aif-assets는 이미지 MIME 5종만이라 **범위 밖** |

## 3. 제안 SQL (실행 안 함, 승인 뒤 별도 migration)
```sql
-- 모두 추가·빈 값 허용 → 기존 행·기존 코드 무영향
alter table public.aif_history add column if not exists source_asset_id uuid;
alter table public.aif_insta_posts add column if not exists source_asset_ids uuid[] not null default '{}';
alter table public.aif_platform_posts add column if not exists source_asset_ids uuid[] not null default '{}';
-- 외래 키는 걸지 않음: aif_assets 행이 만료·삭제돼도 게시 기록은 남아야 하고, 정리 순서에 묶이지 않게(검증은 서버 코드에서)
```
- 기존 RLS·권한 변경 0(칸 추가만). 되돌리기: 세 칸 `drop column`.

## 4. 코드 설계(승인 뒤 격리 구현할 내용)
- **서버만 검증**: 받은 번호마다 관리자 클라이언트로 `aif_assets`를 `id = 번호 and user_id = 세션 회원`으로 조회 → `state = 'ready'`일 때만 저장. 다른 회원 번호·없는 번호·`missing`·`expired`·`reserved`는 **조용히 버리고 발행은 그대로 진행**(원본 연결 없음 = 기존 경로).
- 클라이언트가 보낸 경로(path)는 받지 않음 — 번호만 받고 경로는 DB 행에서 읽음.
- 저장 모드 off(`AIF_ASSETS_MODE="off"`)면 번호를 아예 읽지 않음(자산 DB 호출 0, 기존과 완전히 같음).
- 예전 히스토리(번호 없음)·예전 예약 행(빈 배열)은 그대로 발행.
- 이번 범위 밖: 발행 표시 RPC 호출, 추적 등록, 30일 실행, 모드 ON, 공용 제품 적용, 운영 접근, 배포.

## 5. 모의 시험 계획(구현 때)
| 시험 | 기대 |
|---|---|
| 기존 호환: 번호 없는 요청·예전 행 | 지금과 같은 응답·저장, 자산 조회 0 |
| 모드 off + 번호 있음 | 번호 무시, 자산 조회 0 |
| 본인 ready 번호 | 저장됨(히스토리 1·게시 배열) |
| 다른 회원 번호 | 버림, 발행 성공, 응답에 그 번호·경로 없음 |
| missing·expired·reserved·없는 번호·UUID 아님 | 버림, 발행 성공 |
| 각 발행 입력(인스타 지금·예약·루틴, 쓰레드 매일·게시, 블로그, 플랫폼 예약) | 번호가 해당 표 칸까지 전달 |
| 정적 | aif `src`에 `member_mark_posted` 호출 0 유지 |

## 6. 결정 요청
1. 위 칸 3개 추가를 이 방향으로 해도 될지(이름·외래 키 없음 포함) — Master 판단, 운영 적용은 주인님 승인.
2. 승인 전에도 **격리 사본에서 코드·모의 시험을 먼저 만들지**(칸은 시험 대역에만) — 지시 주시면 진행.
