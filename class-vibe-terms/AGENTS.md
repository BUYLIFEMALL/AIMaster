# class-vibe-terms — 바이브코딩 용어 프롬프트 (AIMaster AI Class)

> © BUYLIFE (buylife.xyz). 저작권·분석 금지 고지는 `NOTICE`.
> 주소: https://class-vibe-terms.buylife.xyz · 버전 `lib/version.ts` = DB `programs.version` · 담당 Claude-dev(AI Class)

## 1. 사용 목적과 대상
- AI가 쓰는 개발 용어를 몰라 막히는 비개발자가, 용어 뜻을 쉬운 우리말로 이해하고 AI에게 무엇을 어떻게 말할지 바로 알 수 있게 하는 사전.
- 대상: 바이브코딩 입문자, AI 수업 강사, AI로 사이트를 만드는 1인 사업자. 로그인한 AIMaster 회원만 사용(`lib/access.ts`).

## 2. 기술·도구
- Next.js 14 App Router + Supabase 로그인(`@supabase/ssr`). 화면은 순수 HTML·JS 한 파일 `content/index.html`을 `app/route.ts`가 로그인·권한 확인 뒤 내보낸다(`lib/render.ts`).
- 데이터 `content/dict.b3a2fd4a.js`(window.DICT: meta · sections 13 · entries 193) — `app/dict.b3a2fd4a.js/route.ts`가 로그인·권한 확인 뒤에만 내보낸다(비로그인 401), 글꼴 `public/fonts/PretendardVariable.woff2`(SIL OFL 1.1).
- 원본(edu.aiacademykim.co.kr/dictionary/, 주인님 저작, 2026-12-17 확인)을 `scripts/port-original.mjs`로 글자만 바꿔 옮긴다. 원본 스크립트는 실행하지 않는다.

## 3. 기능·구조·장단점
- AIMaster 왼쪽 메뉴 틀(이름·버전, ← 다른 프로그램 보기, ← AI Class 목록, 분류 14줄, 메뉴 바로 아래 계정·로그아웃). 767px 이하는 위쪽 ☰ 메뉴 + 서랍.
- 왼쪽 분류를 누르면 원본 분류 칩(`#pills button[data-sec]`)을 대신 눌러 원본 동작을 그대로 쓰고, 그 분류의 첫 용어를 연다. 768px 이상에서는 원본 분류 칩 줄을 숨긴다(메뉴와 중복).
- 원본에서 뺀 것: 원본 주소 이동·의견함/방문 기록(Firestore)·사연 보내기·구글 분석·검색엔진용 숨은 용어 목록·구조화 정보·공유 정보·용어별 정적 페이지 193개(로그인 뒤 화면이라 색인 안 함).
- 원본 「주문」「주문서」는 모두 식당 비유(API·서버·props)나 실제 쇼핑 주문이라 그대로 둠(AI 요청 뜻 0곳).
- 단점: 용어별 주소(딥 링크)가 없다 — 원본 `#분류키`만 지원.

## 4. 버전
- v1.01 (2026-12-17) 원본 복원·AIMaster 왼쪽 메뉴 틀·AI Class 등록.
- v1.02 (2026-12-18) 짧거나 옛 형식인 미리보기 20개를 표준 그림(단계 카드·화살표·설명 한 줄, 칸 폭에 맞춰 줄어듦)으로 보강 — `scripts/preview-upgrades.mjs`.

## 5. 남은 일
- `docs/IMPROVEMENTS.md` 참고.

## 6. 연계 아이디어
- 다른 AI Class 프롬프트(프로그램·디자인/UI·영상편집)의 용어를 이 사전 용어로 연결.

## 7. UI 제안
- 용어별 주소(`#term=…`) 지원, 최근 본 용어 표시.
