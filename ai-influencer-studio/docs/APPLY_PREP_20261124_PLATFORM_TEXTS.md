> **✅ 운영 적용 완료(2026-11-26 02:58 KST, 마이그레이션 버전 20261125175849 `aif_platform_texts`)** — Master 단독 회차 `msg_9723c5cf2077`, 주인님 확인 창 승인 1회, `supabase/migrations/20261124120000_aif_platform_texts.sql`(4fd11c42d, SHA-256 a30fec24…a61c7b34) 글자 그대로. 직전 17:58:19Z: 다른 실행 0·표/인덱스/제약/정책/이력 충돌 0·FK 대상 존재. 사후 17:59:04Z: 이력 1, RLS 켜짐·정책 1(select_own SELECT authenticated), anon 권한 0, authenticated SELECT만, service_role 쓰기 전부, FK history_id→aif_history·user_id→auth.users 둘 다 cascade, 새 표 0행·aif_history 8행 그대로.

# 적용 준비 — aif_platform_texts (2026-11-24, CC-SNS-01, Master msg_951de1819573 ③)

- 대상: `supabase/migrations/20261124120000_aif_platform_texts.sql` · 커밋 `4fd11c42d` · **SHA-256 `A30FEC24ADD077FED377BC8E8F0544270B6374C73C1A2BCC6962EE88A61C7B34`**(파일·커밋본 모두 일치 확인)
- 순번: **D2 뒤 별도 회차**(D2와 섞지 않음). 이전 순번 종료·독립 확인·주인님 확인 창 전에는 apply하지 않는다.

## 1. 운영 사전 읽기(2026-11-24, 읽기 전용)
| 항목 | 값 |
|---|---|
| `public.aif_platform_texts` | 없음(null) — 새로 만듦 |
| 이름 충돌(인덱스·pkey·unique·정책·제약 `aif_platform_texts%`) | 0 |
| 의존 객체 | `public.aif_history` 있음(8줄, `user_id → auth.users ON DELETE CASCADE`), `auth.users` 있음, `gen_random_uuid` 있음 |
| public 표 기본 권한 | postgres·supabase_admin 소유 모두 anon·authenticated·service_role = `arwdDxtm`(전부) → SQL의 `revoke all … from anon/authenticated` + `grant select … to authenticated`가 필요한 이유 |

## 2. 격리 시험(`tests/sql/platform_texts.test.mjs`, 로컬 도커 aww-pg-test, 5/5 통과)
- 고정 SHA가 다르면 시작하지 않음. 운영 기본 권한·운영 `aif_history` 모양 재현.
| 시험 | 결과 |
|---|---|
| 적용·재실행 | 두 번 실행해도 오류 없음, 정책 1개, RLS 켜짐 |
| 권한 | authenticated = SELECT만(INSERT·UPDATE·DELETE·TRUNCATE·REFERENCES·TRIGGER 없음), anon = 0, service_role = 전부 |
| 서버 쓰기 | 사진당 한 줄(중복 insert 거절), `on conflict (history_id)` 덮어쓰기, 없는 사진 번호 거절(외래 키) |
| 회원 A/B | A는 A 줄만·B는 B 줄만 읽음, 로그인 정보 없으면 0줄, insert·update·delete·주인 바꾸기 모두 `permission denied`, anon 읽기 거절 |
| 함께 지우기 | 사진 삭제 → 그 사진 글 삭제(다른 사진 글은 남음), 회원 삭제 → 사진·글 모두 삭제, 다른 회원은 그대로 |

- 한계: 대역 위 통과(PostgREST·실제 Supabase auth 미재현). DB는 「사진 주인 = 글 주인」을 강제하지 않는다 → 코드가 저장 전 `aif_history`에서 사진 주인을 확인한다(`platformTextsStore.saveTexts`).

## 3. 실패 때 코드 폴백 근거
- 저장·조회는 `try/catch`로 감싸고 오류를 던지지 않는다(`src/lib/platformTextsStore.ts`). 표가 없거나 권한 오류면 `saveTexts → false`, `loadTexts → null` → 글 만들기 응답은 그대로(`saved: false` 안내), 사진 선택 때 불러오기만 건너뜀.
- 그래서 **코드 배포와 표 적용의 순서가 바뀌어도 회원 화면은 지금과 같다**(시험 `tests/platformTextsStore.test.mjs`가 「catch」·본인 사진 확인을 고정).

## 4. 적용 절차(순번이 오면)
1. 이전 순번 종료·독립 확인을 Master 메시지로 확인 → 2. 파일 SHA 재확인 → 3. 주인님 확인 창 → `apply_migration`(이 파일 그대로) → 4. 확인 조회: `to_regclass`·정책 1개·`has_table_privilege`(authenticated SELECT만, anon 0)·`aif_history` 8줄 그대로 → 5. Master 보고.
- 되돌리기(필요할 때만, 별도 승인): `drop table public.aif_platform_texts;` — 다른 객체가 이 표에 의존하지 않음.
