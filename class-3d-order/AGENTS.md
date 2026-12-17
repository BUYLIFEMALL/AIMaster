# class-3d-order — 3D 요청 사전 (AIMaster AI Class)

> © BUYLIFE. 0번 규칙 고지: `NOTICE`, `public/ai.txt`, `public/robots.txt`.

## 1. 사용 목적·대상
AI Class 회원(코딩을 모르는 수강생)이 손가락으로 돌려 보는 웹 3D 견본 13개를 보고, 견본마다 붙은 프롬프트를 복사해 AI 에이전트(클로드 코드 등)에게 붙여 넣어 비슷한 3D 화면을 만들게 한다. 「내 상품 3D 프롬프트」 화면은 상품 이름·모양·크기를 적으면 AI에게 줄 프롬프트를 바로 만들어 준다.

## 2. 도구·기술
Next.js 14 App Router(화면은 `content/*.html`을 로그인 뒤 그대로 내보냄) · three.js r147(MIT, `public/vendor`) · 공용 3D 틀 `public/kit/common-v1.*` · Supabase 공용 회원 인증(`lib/access.ts`, slug `class-3d-order`, FREE 배지 운영 전제).

## 3. 기능·구조·장단점
- 주소: `/` 목록, `/order` 내 상품 3D 프롬프트, `/<견본>` 13개(`lib/pages.ts` 목록 밖은 404). 모두 로그인·이용 권한 필요(`middleware.ts` → `/login?redirect=`).
- 원본 변환: `node scripts/port-original.mjs <원본 수집 폴더>` — 글자 치환만, 치환 횟수 어긋나거나 원본 흔적이 남으면 멈춤.
- 장점: 원본과 같은 3D 동작, 외부 서버 호출 없음(원본 의견함·방문 기록·사연 보내기 제거), 내 상품 프롬프트 저장을 회원별 열쇠(`order3d_u:<회원id>`)로 분리.
- 한계: 견본 화면에는 저장공간 위젯을 넣지 않았다(왼쪽 아래 고정 위젯이 조작 단추 띠를 가림). 목록·주문서 화면에는 있음.

## 4. 버전
- v1.01 (2026-12-17) 원본 「3D 주문 사전」 복구, 이름 「3D 요청 사전」, AI Class 용어(주문서→프롬프트, 주문→요청) 적용. 미배포 후보.

## 5. 대기 작업
`docs/IMPROVEMENTS.md`, `docs/HANDOFF_20261217.md`.

## 6. 연계 아이디어
모션그래픽 주문 사전(목록 화면에서 링크) · 영상 편집 사전 · 상세페이지 자동화(텀블러 360도 견본을 상세페이지 3D 블록으로).

## 7. UI 개선안
견본 화면 위쪽 띠에 「AI Class 보기」 링크 추가 검토, 목록 카드 분류 필터(인체·원리·업무).
