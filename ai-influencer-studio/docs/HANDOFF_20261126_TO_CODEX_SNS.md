# 인수인계 — Claude(SNS) `CC-SNS-01` → 임시 담당 Codex(SNS) (2026-11-26)

## 2026-11-27 캐릭터 생성 모드 작업 범위

- 후속 배정 `task_4354929a0b96`, 기준 `8523c110d`. 이전과 같은 격리 브랜치에서 `InfluencerStudio.tsx` → `LibraryView.tsx` 모델 선택 전달, 캐릭터 미리보기 API, 기존 이미지 생성 함수의 인물 프롬프트 연결, 해당 회귀 및 인수인계·개선 기록만 작업한다.
- 두 모드는 작업 화면과 같은 모델 선택 규칙으로 Gemini·OpenAI·Replicate·fal의 회원 키를 확인한다. 기준 사진 1MiB 용량이 부족하거나 판정이 불명확하면 생성 전에 종료한다. 미리보기 모의 20/20, 관련 회귀 248/248, TypeScript `noEmit` 진단 0. 0번 규칙 고지 확인 완료. 미배포 상태이며 다음 단계는 Master의 검토를 기다린다.
- Orca `task_b1ceb3ca67d7`, 격리 브랜치 `BUYLIFEMALL/ai-influencer-character-terms`, 기준 `5755cb0a9`. 작업 범위는 `src/components/LibraryView.tsx`, `src/app/api/character-preview/route.ts`, `tests/characterCreation.test.mjs`, 개선 기록과 이 인수인계 항목이다.
- 설명 생성과 참고 이미지 생성은 대상 입력을 각각 확인한 뒤 `POST /api/character-preview`로 한 장을 요청한다. 사용자가 미리보기에서 저장을 누르면 기존 `/api/library`의 `persona` 항목으로 저장하고, 「저장하고 적용」은 저장한 항목을 다시 읽어 기존 적용 흐름으로 넘긴다. 적용만 실패하면 목록에 남은 캐릭터를 다시 고를 수 있다.
- 기존 형식·버전 저장, 202 재확인, 입력 변경 뒤 미리보기 재생성, 적용 실패, 직접 등록을 포함해 국소 회귀 139/139. 기존 프로그램 의존성을 참조한 TypeScript `noEmit` 검사 진단 0. 실제 화면·Gemini 호출은 검수하지 않았다. 격리 폴더에 요청함 연결 설정이 없어 관리자 요청 목록은 조회되지 않았다.
- 0번 규칙 고지 확인 완료. 작업 범위 편집 완료, 미배포. 통합 판단은 Master에게 넘긴다.

- 사유: 주인님 지시 「Claude(sns) 크레딧이 다 되어 Codex(sns)가 임시로 업무를 이어받는다」.
- 담당 프로그램: **AI 인플루언서 자동화** `ai-influencer-studio/` — https://ai-influencer.buylife.xyz (운영 **v1.38**).
- 인계 시점 상태: **미커밋 0 · 진행 중 실행 0 · 열린 점유 0**(이 문서 점유만 등록 후 해제). 운영 쓰기·배포·푸시 진행 중 없음.
- 지휘: Master = Codex `CX-MASTER-01`(보고는 `orca orchestration send --to run:run_6e348395e1fe`, 받은 메시지 답장은 `orca orchestration reply --id <msg>`). 주인님 공지로 블로그 담당 `CC-BLOG-01`도 SNS를 겸임 중(인수 확인 `msg_e65037578374`) — 같은 파일을 동시에 고치지 않도록 시작 전 점유표 확인.

## 0. 먼저 읽을 것 (순서)
1. 루트 `CLAUDE.md`·`AGENTS.md` 최상위 규칙(회원 본인 키·운영/Lab 분리·비용 사전 승인·한글 보고·협업 규칙).
2. `AI_TEAM_RULES.md`, `.ai/FILE_OWNERSHIP.md`(편집 전 점유 등록 → 끝나면 「해제: SHA」 줄 추가), `docs/ACTIVE_WORK.md`.
3. `docs/roles/sns.md`(역할 파일 — 지금 하는 일·대기·주인님께 여쭐 것).
4. `ai-influencer-studio/docs/IMPROVEMENT_BACKLOG.md` 맨 위 「현재 개발 플랜」(2026-11-26, `cd610942e`) · `ai-influencer-studio/docs/IMPROVEMENTS.md` 맨 위 기록들.
5. 페르소나 저장: `docs/DESIGN_20261125_PERSONA_RETENTION.md`, P3: `docs/PLAN_20261126_PERSONA_KEEP_P3.md`.

## 1. 오늘(2026-11-25~26) 끝난 것
| 항목 | 결과 | 근거 |
|---|---|---|
| 운영 DB D2 저장 한도 판정 수정 | 적용 `20261125175534 aif_quota_state_d2`, postcheck candidate | `bd61c43dc`, `docs/APPLY_PREP_20261124_R1_D2.md` 맨 위 |
| 운영 DB 플랫폼별 글 저장 표 | 적용 `20261125175849 aif_platform_texts`, RLS·본인 SELECT·cascade | `325b285b3`, `docs/APPLY_PREP_20261124_PLATFORM_TEXTS.md` |
| **v1.38 배포** | `dpl_CdUB7MjEpUa5wW1Pkwg2an63PHiF`(이전 v1.37 `dpl_GzUpFp5VXnQ76bf28UL31kVTJBGz`), DB `programs.version` v1.38 | `49adfb41f`, IMPROVEMENTS 맨 위 |
| v1.38 내용 | Kling 3.0 기본 영상 모델 · 등록 키 지우기 · 글 저장 코드 · 릴스 관찰(꺼짐 `AIF_REEL_CHECK` 미등록). **페르소나 저장 코드는 미포함** | 격리 git archive `64858cc58` + Kling 2파일(`86a40619d`) + version |
| 운영 DB 페르소나 표 P1 | 적용 `20261125181347 aif_library_items`(표 2·함수 8·인덱스 6, RLS·service_role만) | `60e83b472` |
| 페르소나 P2 응답 모양 | 운영 DB 함수 시험(전부 ROLLBACK, 잔류 0) + Storage 임시 객체 1개(삭제·잔류 0) | Master `msg_c4d2f71fcc2c` 회신 |
| P3 보관 예외 준비 | 후보·원복·확인 SQL + 격리 실제 함수 시험 7/7(경계 보완판) — **운영 미적용** | `cbbe5e45f`, `docs/PLAN_20261126_PERSONA_KEEP_P3.md` §6·§6-1 |
| 티스토리 두 창 실전송 | 블로그 담당 시험 통과 → 네이버·티스토리 둘 다 통과 | `f3094bf41` |
| 개발 플랜 갱신 | 백로그 맨 위 현재 플랜 | `cd610942e` |

## 2. 남은 일 (우선순위 순) — 모두 Master 순번/주인님 결정 대기
1. **P3 운영 적용**(공용 중앙 정리 함수 `member_storage_expired_files`) — Master가 범위 점유·순번 결정. 절차: `tests/sql/candidates/aif_persona_keep_postcheck.sql`로 `state=original` → 확인 창 1회 → `aif_persona_keep_candidate.sql` 그대로 `apply_migration` → postcheck `candidate` → 문제 시 `aif_persona_keep_rollback.sql`. 지문: 원문 본문 md5 `9c16f51c…`, 후보 `b74bac32…`.
2. **페르소나 코드 배포**(스위치 꺼진 채) — 저장소 HEAD의 `src/lib/library/*`·`src/app/api/library/route.ts`·`src/components/LibraryView.tsx`(커밋 `1d4e3f510`→`38ae35467`→`87036030a` 등). v1.38에는 빠져 있음. 다음 배포 때 버전 v1.39.
3. 예전 페르소나 이관(`src/lib/library/migrate.ts`)·임시 파일 회수(`src/lib/library/reclaim.ts`) 라우트/정리 작업 연결 — 실행 위치·주기 Master 결정. 이관 커서 저장 위치 미결정.
4. **스위치 `AIF_PERSONA_STORE=v2` 켜기** — 위 1~3 뒤 별도 승인. 지금 운영 환경변수에 없음(꺼짐).
5. 「포스팅됨」 표식 활성화(`docs/DESIGN_20261124_MARKPOSTED_RECORD_ACTIVATE_SPLIT.md`), 큰 움직임 영상 시험(Kling 3.0·5초, 최대 $0.42, 유료 — 실행 직전 주인님 승인), 생성 자료→회원 저장공간 집계 연결·임시 사진 정리(`docs/DESIGN_20261125_ORPHAN_TEMP_PHOTOS.md`), 원격 푸시(미푸시 SNS 커밋 400여 개) — 모두 Master 순번.
6. 공용 0077(쇼핑몰 담당) — **SNS 몫 아님**. D2는 0077과 함수 충돌 없음을 근거로 먼저 적용됨(영향 회원 2명 모두 무제한).

## 3. 주인님과 진행 중인 것 — 틱톡 올리기(초안 보내기 + 회원 본인 앱)
- 결정: 2026-11-25 「1순위 초안 보내기(`video.upload`) + 회원 본인 앱」, 2026-11-26 「지금 함께 앱 만들기」(요청함 `93937f45` 닫음). 코드·빌드는 아직 없음(별도 승인).
- 현재 위치: 주인님이 TikTok for Developers에서 앱 `AIMaster` 기본 정보를 채우는 중. 아이콘 `D:\PDS\tiktok-app-icon-1024.jpg`(임시, 정식 심사 전 로고로 교체 권장). 설명 문장·약관/개인정보 주소 입력됨.
- **다음에 안내할 것**: ① 웹사이트 주소 칸에 `https://ai-influencer.buylife.xyz` ② 오른쪽 위 URL properties → Domain `buylife.xyz` → TXT 값을 Cloudflare DNS(TXT, 이름 `@`)에 추가 → Verify → Save ③ Products: Login Kit·Content Posting API ④ Scopes: `user.info.basic`·`video.upload`만(`video.publish` 고르지 않음) ⑤ Login Kit Redirect URI `https://ai-influencer.buylife.xyz/api/tiktok/callback`(아직 구현 전) ⑥ Sandbox 만들고 시험 계정 추가 ⑦ Client key·secret은 주인님이 직접 저장(채팅·문서·로그 금지). **「Submit for review」는 시험 끝날 때까지 누르지 않음.**
- 단계 표 원본: `docs/RESEARCH_20261124_TIKTOK_OFFICIAL_API.md` 「주인님 결정과 함께 할 단계」.

## 4. 기타 메모
- 쓰레드 Perplexity 403: 읽기 검토만 회신(`msg_ae8c1cae51b5`) — 코드·점유 0, 수정 배정은 새 담당 범위로 넘겨도 됨.
- 개발용 DB(Supabase DEV) 연결은 권한 문제로 쓰지 않기로 함 — 주인님 결정 「메인 db에서 그냥 작업해」(요청함 `12f0acec` 닫음). 페르소나 확인은 운영 DB에서 Master 순번·확인 창으로.
- 격리 SQL 시험: 로컬 Docker `aww-pg-test` + `tests/sql/_fixtureGuard.mjs`. 예: `node --test tests/sql/persona_keep_p3.test.mjs`, `node --test tests/sql/library_items.test.mjs` — 각자 전용 새 DB를 만들고 끝나면 oid 확인 뒤 그 DB만 지움.
- 단위 시험: `cd ai-influencer-studio && node --test tests/*.test.mjs`(전체 약 976개), `npx tsc --noEmit`. 외부 기준 파일과 비교하는 시험이 있어 격리 폴더에서 돌리면 형제 기준 파일이 필요함(v1.38 배포 때 경험).
- 운영 DB 적용 관례: 직전 확인(대상·다른 실행 0·원래 상태) → Master에 확인 창 연 시각 보고 → `apply_migration` 1회 → 사후 확인 → `supabase/migrations/` 또는 APPLY_PREP 문서 맨 위 기록 커밋. 실패·만료면 조회만, 재시도 0.
- 배포 관례: 격리 git archive로 입력 고정 → tsc·시험 → 0번 고지·저장공간 위젯 확인 → 팀 빌드 0 확인 → `vercel deploy --prod --yes --scope buylife` 1회 → Ready·별칭·화면 버전 → DB `programs.version` → 기록 커밋. 빌드는 매번 주인님 승인.
- 커밋: `node scripts/commit-paths.mjs "<msg>" <경로…> --as <세션>`, 공용 문서는 `safe-commit.mjs --begin` 후. 푸시는 Master 순번.

## 5. 주인님께 여쭐 것 (현재)
- 틱톡 앱 설정 계속(위 3절) — 주인님 조작 단계.
- P3에 장소·프롬프트도 보관 예외로 넣을지(현재 결정 「페르소나만」).
- 정식 심사 전 틱톡 앱 아이콘을 로고로 바꿀지.
