# class-workflows 복원 진행 (Claude-dev, 2026-12-17)

원본 BUYLIFE(주인님) 소유 공개 사전 → AI Class 복원. 승인: 1(폴더·주소)·2(AI 추천 OpenAI/Claude/Gemini 3종 회원 키)·3(문의 접수함).

## 현재 상태 — v1.00 운영 중 (2026-12-17)
- 운영 주소: https://class-workflows.buylife.xyz (Vercel 프로젝트 class-workflows `prj_FOrvDBLzclaLdGampkXXBASnPcaH`, 팀 buylife, Next.js 프리셋)
- 운영 배포: `dpl_ERbZFmCv1hBAkgRa5BYUYJKpPPo4` READY(05:22Z, 서버 키 복구 후 재배포). 첫 배포 `dpl_7JxgMYp9sHJu7FP9gy3jwU2aW55j`(05:00Z).
- 배포 입력: 후보 커밋 282bd7c7(트리 ba6696f6) 244개, 검수 고정 목록 SHA-LIST 90539ee5…(검수본 바이트 — `git archive`는 public/wf/stage.js를 CRLF로 바꾸므로 쓰지 않음).
- DB(ref esgxyikcnnvmlhygjkth): `REGISTER.tx.sql`(340e2246…) 05:04Z 적용 — programs `class-workflows` 1행(AI Class 분류, 일반 등급, v1.00, app_url 위 주소), 표 `workflow_inquiries`(RLS·본인 읽기 정책·(user_id, request_id) 유일 색인, 쓰기는 서버 service role만).
- 확인: 관리자 계정으로 /class 「실행하기」→ 첫 화면·/w-001 상세 정상. 비로그인은 메인 로그인 안내(원래 주소 redirect 보존), /api/wf-recommend·wf-inquiry 401.

## 완료
- 원본 전량 백업: D:/PDS/Program_dev/aiacademy-workflows-20261217/raw (210파일), 백업설명서·지문·FEASIBILITY·PLAN_RESTORE.
- 뼈대·정적 이식(public/wf/ 107파일)·본문 조각(lib/workflows/fragments/ 101개)·배관·화면.
- 서버 라우트 wf-recommend(회원 본인 OpenAI/Claude/Gemini 키)·wf-inquiry(문의 접수함, requestId 중복 방지).
- 독립 재검수 통과(Codex-classtest, D:/PDS/_tmp/CODEX-CLASSTEST-WORKFLOWS-V100-R2/REPORT.md), 메인 로그인 복귀 검수 통과.
- 운영 배포·DB 등록·서버 키 복구(아래 주의 참고).

## 남은 일
1. 일반 시험 계정(buylifemall@naver.com) 로그인 입장·문의 1회 접수 확인 — 주인님 로그인 필요, 로그인 요청 0f4a8261…에 묶어 대기.
2. AI Class 배지 빈칸(05:12Z 이후 5개 모두 []) — Claude-class 조사 중. 이 프로그램 코드·등록 SQL이 바꾼 것 아님.
3. 관리자 전용 문의 조회 화면·알림은 다음 보완(지금은 운영 DB에서 조회).

## 주의
- 화면 본문은 원본 조각을 그대로 주입(dangerouslySetInnerHTML). wf.js 는 body.dataset(page/assets/ai/inqmode)·요소 id 로 동작하므로 셸이 dataset 세팅 뒤 wf.js 를 붙인다.
- **서버 키 사고(12-17)**: 기존 Class 앱에서 `vercel env pull`로 환경변수를 옮겼는데, Sensitive 변수는 실제 값 대신 11자 자리표시값이 내려와 그대로 들어감 → 권한 판정이 profiles를 못 읽어 관리자도 `/settings?need_phone=1`로 튕김. 복구: Supabase CLI `projects api-keys`에서 service_role을 받아 검증(role·ref·관리자 읽기) 후 `vercel env update SUPABASE_SERVICE_ROLE_KEY production --sensitive`에 stdin으로만 전달 → 재배포. 새 프로젝트 환경변수는 pull로 복사하지 말 것.
- 인수인계 상세: D:/PDS/_tmp/CLAUDE-DEV-WF-DEPLOY-PREP-20261217/HANDOFF.md, D:/PDS/_tmp/CLAUDE-DEV-WF-KEYFIX-20261217/README.md
