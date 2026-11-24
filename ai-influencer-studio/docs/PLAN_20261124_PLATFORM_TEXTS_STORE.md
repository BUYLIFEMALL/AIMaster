# 플랜 — 플랫폼별 글 저장 표 (2026-11-24, CC-SNS-01)

- 근거: 주인님 「DB표 새로 만들어」(2026-11-24 채팅). 남은 작업 「플랫폼별 글·게시 기록 저장」 중 게시 기록은 이미 `aif_platform_posts`(2026-11-23)로 있으므로, 남은 **글 저장**만 한다.
- 문제: 「쓰레드·블로그·유튜브 글 만들기」 결과가 화면에만 있어 사진을 바꾸거나 새로고침하면 사라진다 → 같은 글이 필요하면 AI를 다시 불러야 한다(회원 비용).

## 설계
| 항목 | 결정 |
|---|---|
| 표 | `aif_platform_texts`(id, user_id, history_id, texts jsonb, created_at, updated_at) |
| 단위 | 사진(`aif_history` 한 줄)당 한 줄, 다시 만들면 덮어씀(`unique (history_id)`) |
| 보관 | `history_id → aif_history(id) on delete cascade` — 사진 30일 정리·`retention_exempt` 예외를 그대로 따름(별도 정리 코드 없음) |
| 권한 | RLS 본인 읽기만, 쓰기 서버만, anon 차단. 저장 전 사진 주인 확인 |
| 대상 | 갤러리에 저장된 사진(uuid)만. 브라우저에만 있는 옛 사진(`hist_…`)은 저장 안 함 |
| 실패 | 저장·조회 실패(표 미적용 포함)는 글 만들기 결과를 바꾸지 않음 → 코드가 표보다 먼저 배포돼도 지금과 같게 동작 |

## 구현
- SQL `supabase/migrations/20261124120000_aif_platform_texts.sql`(**미적용**)
- 규칙 `src/lib/platformTextsRow.ts`, 저장 `src/lib/platformTextsStore.ts`
- 경로 `src/app/api/platform-texts/route.ts`: POST 성공 뒤 `saveTexts`(응답에 `saved`), 새 GET `?historyId=`
- 화면: `PlatformTexts.tsx`가 사진 번호를 함께 보내고 안내 문구 변경, `PlatformPublishPanel.tsx`가 사진을 고르면 저장된 글을 불러옴

## 검수
- 시험 `tests/platformTextsStore.test.mjs` 5개(먼저 실패 확인) · 전체 735/735 · tsc 0
- 운영 적용 뒤: 확인 조회(`to_regclass`·정책·권한) → 맥미니 실제 화면(글 만들기 1회 → 다른 사진 → 원래 사진에서 글이 다시 나오는지). 유료 AI 1회가 필요하므로 그때 주인님 승인.

## 비용
- 개발: 없음. 운영: 표 한 개(글자만, 용량 미미). 회원: 같은 글을 다시 만들 일이 줄어 AI 비용이 줄어듦.

## 남은 일
- 운영 적용: Master 공유 DB 순번 + 주인님 확인 창(`apply_migration`)
- 배포: 다음 인플루언서 배포 때 함께(미배포 대기)
