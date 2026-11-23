# 플랜 — 쓰레드·인스타 릴스 예약 게시 (2026-11-23, SNS 담당 `CC-SNS-01`)

> 상태: **승인 대기**(운영 DB 칸 추가 · 실제 예약 게시 시험). 코드 변경 전. Master 지시가 없어 개선 제안(v1.28 보고)에서 직접 골라 진행 보고.

## 목적
주인님 목표 「캐릭터로 꾸준히 쓰레드·인스타·틱톡·유튜브에 올리기」. 지금 예약은 인스타 피드만 되고, 쓰레드·릴스는 「바로 올리기」뿐이다. 회원이 한 번에 며칠 치를 예약해 두면 사람 손 없이 올라가게 한다.

## 범위
| 포함 | 제외(이유) |
|---|---|
| 쓰레드 예약(사진 1~10장 + 글) | 유튜브 예약 — 영상을 화면에서 직접 올리는 구조라 서버 업로드로 바꿔야 함(다음 단계, 별도 플랜) |
| 인스타 릴스 예약(만든 영상 + 글) | 틱톡 — 공식 자동 공개 불가(기존 결정: 내려받기) |
| 예약 목록·취소, 게시 기록·주간 그래프에 반영 | 반복 예약(매일 같은 시각) — 다음 단계 |

## 설계
- **표**: 기존 `aif_platform_posts`에 칸 추가 — `scheduled_at`, `media_paths text[]`(예약 시각까지 보관할 사진·영상 경로), `updated_at`, 상태에 `scheduled`·`publishing`·`canceled` 추가. 새 표 없음.
- **실행**: 인스타 예약과 같은 회원 cron-job.org(1분)·Vercel 실행 주소를 그대로 쓴다. 공용 기준 실행 주소(기준 `ai-webtoon-studio`, SNS 담당)에 「프로그램 추가 실행」 연결 한 줄을 넣고, 프로그램별 값 파일 `schedulerConfig.ts`가 실행 함수를 내보낸다(웹툰·4컷은 아무것도 안 함). `countRemainingWork`에 쓰레드·릴스 예약 수를 더해, 남은 예약이 있으면 작업이 꺼지지 않게 한다.
- **이중 게시 방지**(인스타 예약과 같은 규칙): 실행 전에 상태를 `publishing`으로 먼저 가져가고(다른 실행과 겹치면 건너뜀), 결과가 불확실하면 다시 올리지 않고 `failed`로 남겨 확인을 안내한다. 24시간 넘게 밀린 예약은 올리지 않는다. 실행 시각에 이용 권한·연결 상태를 다시 확인한다.
- **보관**: 사진·영상은 예약 시각까지만 두고 게시 뒤 지운다. 기록 30일 정리는 관리자·시험 계정 제외(이미 적용된 규칙).

## SQL 초안(적용 전, 승인 필요)
```sql
alter table public.aif_platform_posts
  add column if not exists scheduled_at timestamptz,
  add column if not exists media_paths text[] not null default '{}',
  add column if not exists updated_at timestamptz not null default now();
alter table public.aif_platform_posts drop constraint if exists aif_platform_posts_status_check;
alter table public.aif_platform_posts add constraint aif_platform_posts_status_check
  check (status in ('scheduled', 'publishing', 'published', 'failed', 'canceled'));
create index if not exists aif_platform_posts_due_idx on public.aif_platform_posts (scheduled_at) where status = 'scheduled';
```
(RLS·권한은 그대로: 회원 본인 읽기만, 쓰기는 서버만)

## 순서
1. 시험 먼저: 예약 시각 검사·이중 실행 방지·불확실 처리·24시간 초과·남은 예약 수(가짜 DB).
2. 승인 뒤 SQL 적용 → 서버 예약 등록·취소 API → 실행 함수 → 공용 실행 주소 연결(웹툰·4컷 사본 동기화, 그 두 곳은 동작 변화 없음).
3. 화면: 쓰레드·릴스 칸에 「예약」 시각 선택, 갤러리 기록에 예약·취소.
4. 검수: 시험·tsc·로컬 빌드, 화면 확인, **실제 예약 게시 쓰레드 1회·릴스 1회**(공개 게시라 글 확인 뒤).
5. 배포 v1.29(빌드 1회, 승인).

## 비용
| 항목 | 내용 |
|---|---|
| 유료 AI | 없음 |
| 운영 DB | 칸 추가 1회(승인 필요) |
| 실제 시험 | 쓰레드·릴스 예약 게시 각 1회(무료, 공개 게시) |
| Vercel 빌드 | 1회(승인 필요) |

## 자동화 기준
처음 설정 0단계(이미 쓰는 예약 방식 재사용) · 매일 조작 0번(예약해 두면 자동) · 동의 0번 추가.
