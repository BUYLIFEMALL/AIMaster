# class-workflows — 업무 자동화 패턴 사전 (AI Class)

> 저작권·분석 금지 고지: 루트 `NOTICE`·`class-workflows/NOTICE`·`public/ai.txt`·`public/robots.txt`. 0번 규칙 확인·보완함(2026-12-17).

## 1. 사용목적 및 대상
반복 업무를 적으면 맞는 자동화 사례와 실행 순서를 추천하는 사전. 업무 100가지를 분야 10·문제 묶음 6·자동화 원리 19로 정리. BUYLIFE(주인님) 소유 원본 공개 사전를 AI Class로 원본 그대로 복원. 대상: 반복 업무를 자동화하려는 수강생·일반 회원.

## 2. 개발 도구·기술 스택
Next.js 14(App Router)·TypeScript·Tailwind·Supabase. 화면 본문은 검수된 원본 조각(`lib/workflows/fragments/*.html`)을 그대로 주입하고, 원본 동작 자바스크립트·데이터는 `public/wf/`로 이식(wf.js·search.js·kit.js·wf.css·catalog/prompts/stills.json·demos×100). 서버 기능 2개만 AIMaster 방식으로 재구현.

## 3. 핵심 기능·구조·장단점
- 목록(`/`): 검색·거르기·통합 주문서 담기·AI 추천. 상세(`/w-001`~`/w-100`): 흐름·원리·기본 주문서 복사·동작 체험 데모·관련 사례·문의.
- 서버: `app/api/wf-recommend`(AI 추천 — 회원이 OpenAI·Claude·Gemini 3종 중 최신 모델 선택, 본인 키. 입출력 JSON은 원본과 동일 {status,matches,flow,questions,gaps}, 사례 이름·역할·체험은 사전에서) · `app/api/wf-inquiry`(강의·컨설팅 문의 → `workflow_inquiries` 접수함, 회원 소유 RLS).
- 셸: `components/workflows/workflow-shell.tsx`가 원본 본문을 넣고 body dataset(page/assets/ai/inqmode) 설정 후 wf.js 로드. 상단에 AIMaster 바(다른 프로그램 보기·계정).
- 장점: 원본 화면·100사례·데모를 그대로 복원, AI는 3종 모델 선택. 단점: 서버 추천 프롬프트는 원본 서버 코드가 비공개라 재구성(동작 동일 지향).

## 4. 버전
- v1.00 (2026-12-17) 복원 초판: 뼈대·원본 이식·목록/상세·AI 추천(3종)·문의 접수.
- v1.13 (2026-12-19, Claude-class) AI 분석이 맞는 사례가 있어도 「맞는 사례 없음」을 보이던 문제 수정: 출력 한도 1,500은 생각 분량까지 포함돼 답이 잘리기 쉬웠고, 잘린 답을 「없음」으로 처리했다. 한도 8,000·effort low·json_schema 형식 고정·재시도 0(이중 과금 방지), 잘리거나 깨진 답은 오류로 안내. 화면 대기 28초→58초. 처음 이식 때 빠졌던 강의·컨설팅 문의 창과 단추를 `components/workflows/inquiry.tsx`로 추가(동작은 wf.js initInquiry, id를 바꾸지 말 것).
- v1.14 (2026-12-19, Claude-class) 주인님 지시로 「강의·컨설팅 문의」 화면 삭제(아래 안내 상자, 왼쪽 메뉴, 문의 창). 접수 API와 `workflow_inquiries` 표는 화면에서 쓰지 않고 남겨 둠. 다시 켜지 않는다. 목록·사례 상세의 큰 제목을 가운데로 정렬. 거르기·분야 숫자에 「개」를 붙이고 「숫자는 사례 개수」 안내 추가.
- v1.11 (2026-12-18, Claude-class) 분야·검색을 눌러도 카드가 처음 12개에 머물던 문제 수정: 껍데기가 다시 그려질 때 본문 조각 칸(dangerouslySetInnerHTML)이 처음 HTML로 덮어써져 wf.js가 붙잡은 #wf-grid가 화면에서 떨어져 나갔음 → 본문 칸을 memo 컴포넌트(FragmentHost)로 분리. (v1.04~v1.10 카드 그림·디자인은 AGY-classdesign 작업)
- v1.15 (2026-12-19, Claude-class) 주인님 지시로 제목 주변의 「AIMaster AI Class」·「회원 무료」 문구 삭제.

## 5. 남은 일(배포 전)
로컬 빌드·시험 검증 → 전담 테스터 검수 → Vercel 프로젝트·도메인(class-workflows.buylife.xyz)·DB programs 등록(slug class-workflows)·`workflow_inquiries` 마이그레이션 적용 → AI Class 카드. 배포는 Codex-master 단일 순번.

## 6. 연계·아이디어
기능 사전(class-feature-dict)과 자매 — 둘 다 AI Class 사전형. 추천 결과의 AI 주문서를 프롬프트 사전과 연계 가능.

## 7. UI/UX
원본 디자인(wf.css) 유지 + AIMaster 공용 껍데기(좌측/상단 바·저장공간 위젯). 모바일은 원본 반응형 유지.
- v1.16 (2026-12-19, Claude-class) 본문 조각 101개의 남는 닫는 태그 삭제로 첫 화면 React #418/#423 오류 해소.

- **v1.17 미배포 대기** (2026-12-19, Claude-design, 디자인 1안 「에디토리얼 워크플로우 보드」) 상세 화면 100개의 배치를 바꿈: 흐름 띠 → 체험 → 왼쪽 확인할 것과 원리, 오른쪽 프롬프트 → 내 업무로 바꾸기 → 관련 사례.
  - `lib/workflows/board.ts`의 `boardLayout()`이 조각을 내보낼 때 자리만 옮긴다. 조각 100개 파일은 고치지 않는다. 조각 모양이 달라지면 원래 배치로 나온다.
  - 모양은 `app/globals.css` 맨 아래 「에디토리얼 보드」. 체험의 동그라미 숫자는 `public/wf/kit.js`의 `frame`이 「1.」로 바꿔 보여 준다.
