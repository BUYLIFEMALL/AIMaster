# AI 인플루언서 자동화 (`ai-influencer-studio`) — 개발 플랜·작업 대기 백로그

> **현재 개발 플랜 (2026-11-26 갱신, `CC-SNS-01`, 주인님 「개발 플랜 업데이트하고 남은 작업 확인해」)** — 운영 v1.37. 전체 순번은 Master 총괄 플랜(`docs/MASTER_DEVELOPMENT_PLAN_20261116.md` 10·45행)이 기준이고, 이 문서는 인플루언서 쪽 체크리스트다. 2026-11-26 주인님 공지로 블로그 담당 `CC-BLOG-01`이 SNS를 함께 맡음(인수 확인 회신 `msg_e65037578374`).

## 1. 다음 배포 v1.38 묶음 (코드 완료·미배포, 빌드 1회 주인님 승인 보존)
- [x] 기본 영상 모델 Kling 3.0 + 다른 모델 선택 (`85399ab80`·`86a40619d`)
- [x] 설정에서 등록한 키 지우기 `3dc8aeb2c` · Header.tsx 정리 `aa2655da2` · ControlPanel 분리 `b1e275fb5`
- [x] 플랫폼별 글 저장 코드 `4fd11c42d` (표 없어도 글 결과 영향 0)
- [x] 페르소나·소재 새 저장 방식 — 세 종류·요청 번호·화면 연결 (`1d4e3f510` → Mac 재검수 반영 `38ae35467`·`87036030a`), **스위치 `AIF_PERSONA_STORE` 꺼짐**
- [x] 릴스 영상 앞부분 검사 (`322a1418f` 등), **기본 꺼짐 `AIF_REEL_CHECK`**
- [ ] v1.38 배포 — 아래 2절 순서 뒤. 버전 `lib/version.ts` + DB `programs.version` 함께, 배포 뒤 저장공간 위젯·0번 규칙 고지 확인

## 2. 운영 DB 적용 순서 (Master 순번 + 주인님 확인 창)
- [x] R1 예약 기본값 `aif_r1_scheduler_default` (2026-11-24 적용)
- [x] 0078 xAI 키 칸 (2026-11-24 적용, 다른 담당)
- [ ] 0077 쇼핑몰 용량 귀속 (쇼핑몰 담당·Master 실행, 미적용) — **순서 변경 요청 중**: D2·글 저장 표는 0077 함수와 겹치지 않음(근거 `msg_dbe1064ed55b`), Master 판단 대기
- [ ] D2 저장 한도 판정 수정 (`tests/sql/candidates/aif_quota_state_apply.sql`, `docs/APPLY_PREP_20261124_R1_D2.md`)
- [ ] 플랫폼별 글 저장 표 `aif_platform_texts` (`docs/APPLY_PREP_20261124_PLATFORM_TEXTS.md`)

## 3. 페르소나·소재 새 저장 방식 — 켜기 전 남은 일
- [x] 설계(`docs/DESIGN_20261125_PERSONA_RETENTION.md`), SQL `supabase/migrations/20261125120000_aif_library_items.sql`(격리 28/28), 모의 모듈 예약·이관·회수
- [x] 저장 API·세 종류 조회·화면 요청 번호 연결 (스위치 꺼짐)
- [ ] Lab 확인(저장소 삭제·목록 응답 모양, DB 함수 응답) — **Supabase DEV 연결 권한 문제로 멈춤**, 주인님 연결 확인 필요(요청함 `12f0acec`)
- [ ] 새 저장 표 운영 적용 + 중앙 정리 예외(`library/persona/` 회원이 지울 때까지 보관) — Lab 뒤 별도 승인
- [ ] 예전 페르소나 이관·임시 파일 회수 연결(실행 위치·주기 Master 결정) → 스위치 켜기

## 4. 결정·순번 대기
- [ ] 「포스팅됨」 표식 기록/활성화 (`docs/DESIGN_20261124_MARKPOSTED_RECORD_ACTIVATE_SPLIT.md`) — Master 순번
- [ ] 틱톡 공식 API 초안 보내기 방식 — **주인님 결정**(요청함 `93937f45`, `docs/RESEARCH_20261124_TIKTOK_OFFICIAL_API.md`)
- [ ] 큰 움직임 영상 시험(Kling 3.0·5초, 최대 $0.42) — Master 순번
- [ ] 생성 자료 → 회원 저장공간 집계 연결 · 임시 사진 정리(`docs/DESIGN_20261125_ORPHAN_TEMP_PHOTOS.md`) — Master 순번
- [ ] 원격 저장소 푸시 — Master 순번
- [ ] 원본 저장 운영 ON(선행 조건 15개, `docs/analysis-ai-influencer-20261118/W00_BASELINE.md` §14-B) · 상위 모델 품질 비교(P0, 프로그램 완성 뒤)

## 5. 최근 완료
- [x] 블로그로 보내기 — 네이버 통과(2026-11-24) · 티스토리 두 창 실전송 통과(2026-11-25, 블로그 담당 시험, `f3094bf41`)
- [x] 쓰레드 매일 반복 예약 — 11-24·11-25 자동 게시 확인
- [x] 예전 저장 방식 목록·한도 결함 보완(페이지 끝까지 읽기·이상 항목은 불완전 처리)

---

## 이전 기록 (2026-10 백로그, 보존)

## 인스타 자동 포스팅 (2026-10-19 주인님 지시 — 작업 대기)
- [x] **회원 본인 인스타그램 계정으로 예약·즉시 게시** — 1차 즉시 게시 v1.14 완료(2026-10-20, `docs/PLAN_20261020_INSTA_AUTOPOST.md`), 2차 예약 게시·게시 기록 v1.15 완료(2026-10-20, `docs/PLAN_20261020_INSTA_SCHEDULE.md`, 예약 등록·취소 실검수 / 실제 게시는 첫 회원 사용 때 확인) — 「모든 인스타 자동화 프로그램은 자동 포스팅까지 갖춘다」(주인님 지시). 기준 코드: `insta_auto_poster/src/lib/instagram/client.ts`·`src/lib/posts/publish-core.ts`(회원 본인 Meta 앱·토큰, 캐러셀 게시, 예약 실행·실패 재시도). 공용 기준 코드로 등록한 뒤 사본으로 가져다 쓴다(`docs/SHARED_MODULES.md` 공용화 후보). 결과 이미지는 공개 저장소에 올려 그 주소로 게시(Graph API 요구), 회원 본인 계정 연동은 최상위 규칙대로.
