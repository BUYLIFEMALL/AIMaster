# 바이브코딩 업종별 프롬프트 (class-biz-prompts) — 에이전트 안내

> © BUYLIFE. 0번 규칙(저작권·외부 AI 분석 금지 고지)을 지킨다 — `NOTICE`·`public/ai.txt`·`public/robots.txt`.

## 1. 사용 목적과 대상
- 가게·소규모 조직 사장님과 AI Class 수강생이 예약창·운영 대장 같은 «첫 화면»을 AI에게 맡길 때 쓰는 프롬프트 사전.
- 업종이 아니라 «일을 받는 방식(스타일)»으로 고르고, 빈칸만 바꿔 복사한다.

## 2. 기술 스택
- Next.js 14(App Router) + Supabase 로그인(공용 DB, `.buylife.xyz` 쿠키 공유). 화면은 원본 HTML을 변환해 그대로 내보냄.
- 변환: `scripts/port-original.mjs`(글자 치환만, 횟수 검사), 좌측 메뉴 `scripts/aim-shell.mjs`(영상효과 프롬프트에서 가져옴).

## 3. 핵심 기능·구조·장단점
- 화면: `/`(묶음 고르기), `/booking`(예약·접수 스타일 7), `/ledger`(운영 대장 스타일 6 + 뒷면 붙이기).
- 정적: `public/booking|ledger/{demo,img,prompts}`(가상 샘플 13·프롬프트 24), `public/thumbs`, `public/fonts`, `public/aim-shell.js`.
- 이용 권한: `lib/access.ts` 공용 판정(정지 → 관리자 → 핸드폰 → FREE → 구독 → 등급+기간).
- 장점: AI 호출·서버 저장 없음(비용·키 불필요). 단점: 원본 6개 묶음은 원본에서도 «준비 중»이라 카드만 있음.
- 주의: `content/*.html`은 손으로 고치지 말 것 — 변환 스크립트로 다시 만든다.

## 4. 버전
- v1.01 (2026-12-17) 원본 「업종별 자동화 사전」(edu.aiacademykim.co.kr/biz/, 주인님 원본) 복원. 원본 방문 기록·의견함·사연 보내기·원본 주소 이동 제거, 「지시서·주문서 → 프롬프트」, AI Class 1안 좌측 메뉴.
- v1.09 (2026-12-19, Claude-class) 주인님 지시로 제목 주변의 「AIMaster AI Class」·「회원 무료」 문구 삭제.

## 5. 남은 일
- `docs/IMPROVEMENTS.md` 참고. 원본에 새 묶음이 열리면 다시 수집해 변환한다.

## 6. 연계 아이디어
- 「업무 도구 프롬프트」(class-work-tools)·「업무 자동화 프롬프트」(class-workflows)와 서로 링크.

## 7. UI 제안
- `docs/DESIGN_HANDOFF.md` 참고.

## 다시 만들기
```
node scripts/port-original.mjs D:/PDS/_tmp/claude-analysis/biz-20261217/src
```
(원본 수집: `D:/PDS/_tmp/claude-analysis/biz-20261217/crawl.mjs`)

## 운영 기록
- 2026-12-17 v1.01 첫 배포: Vercel 프로젝트 `class-biz-prompts`(prj_YtbYFE5CIk7yHQKh1pGTAO2Fewgd), 운영 dpl_5CAWngJDXXmxWSUM5DxJiQ7pwWt6, 도메인 https://class-biz-prompts.buylife.xyz. Codex-classtest R1 검수 통과(msg_ccbfaeadea10). 운영 DB programs 1행 등록(sort 10005, FREE·NEW, 주인님 승인). 썸네일: 2026-12-17 지침(PLATFORM_PATTERNS §13) 실사 틀로 관리자 Gemini 키 2회 생성(1회차 화면 글자 보여 재생성), program-images/catalog/class-biz-prompts-thumbnail.jpg 업로드·thumbnail_url 반영(원본 public/thumbs/biz.jpg는 제목 글자가 있어 카탈로그에 쓰지 않음).
- v1.10 (2026-12-19, Claude-class) 「눌러 보기」를 그림 아래 띠로 옮겨 그림 속 단추를 가리지 않게.
