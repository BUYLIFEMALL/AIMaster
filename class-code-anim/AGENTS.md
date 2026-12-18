# class-code-anim — 바이브코딩 애니메이션 프롬프트 (AIMaster AI Class)

> © BUYLIFE. 0번 규칙 고지: `NOTICE`, `public/ai.txt`, `public/robots.txt`.

## 1. 사용 목적·대상
AI Class 회원(코딩을 모르는 수강생·마케터·강사)이 보고서 그래프·광고·SNS 홍보·직무 교육·드라마 장면을 «그림 한 장을 코드로 움직이는» 방식으로 만들 수 있게, 움직이는 미리보기와 AI에게 줄 요청 문장을 모은 사전.

## 2. 도구·기술
Next.js 14 App Router(화면은 `content/index.html`을 로그인 뒤 그대로 내보냄) · 원본 화면 스크립트 `public/*.js`(ES 모듈, 캔버스로 실시간 계산) · 모션 사전과 같은 요청 문장 조립 `public/motion/compose.js` · three.js r147(MIT, `public/vendor`, 3D 견본 «켜기» 때만 불러옴) · Supabase 공용 회원 인증 · Pretendard 글꼴.

## 3. 기능·구조·장단점
- 주소: 왼쪽 메뉴 1개 = 페이지 1개, `/`(차이 한 장)·`/extreme`·`/clock`·`/layers`·`/all`·`/cards`·`/recipes`·`/start`·`/tools`(로그인·이용 권한 필요, `middleware.ts` → `/login?redirect=`). 구성: 극단 견본 5개(셰이더 골목·3D 운전·틀 하나로 100편·입 모양 캐릭터·물리 구슬), 표현법 7겹(조명·깊이·카메라·탄력·걷기·시선·박자), 카드 56장(보고·광고·SNS·교육·공지·드라마·글자 효과), 영상 레시피 7개.
- 원본 변환: `node scripts/port-original.mjs <원본 수집 폴더>` — 글자 치환만, 횟수가 어긋나거나 원본 흔적이 남으면 멈춤.
- 장점: 그림·영상 파일 없이 코드로 그려 가볍고, 외부 서버 호출·영구 저장 없음(카드에 채운 칸만 레시피로 넘기려고 탭 안 sessionStorage 사용)(원본 의견함·방문 기록·사연 보내기 제거).
- 용어: AI 요청 뜻의 「주문서→프롬프트」「주문→요청」. 실제 주문인 드라마 대사 「혹시 아직 주문 되나요?」, 예시 값 「전체 중 배달 주문」은 그대로.

## 4. 버전
- v1.01 (2026-12-17) 원본 「코드로 만드는 애니메이션」 복원, 이름 「바이브코딩 애니메이션 프롬프트」, AI Class 「영상 편집」 칸. 미배포 후보 R1(Claude-class).
- v1.06 (2026-12-19, Claude-class) 주인님 지시로 한 장짜리 화면과 앵커 메뉴를 없애고 메뉴 9개를 실제 페이지 9개로 나눔. `content/shell.html`(틀) + `content/pages/*.html`, 주소 목록 `lib/pages.ts`, 화면마다 필요한 스크립트만 싣는다. 예전 `/#cards`·`/#R01` 주소는 새 페이지로 이동. `port-original.mjs`를 다시 돌리면 `scripts/split-pages.py`도 다시 실행한다.
- v1.07 (2026-12-19, Claude-class) 주인님 지시로 제목 주변의 「AIMaster AI Class」·「회원 무료」 문구 삭제.

## 5. 대기 작업
`docs/HANDOFF_20261217.md`.

## 6. 연계 아이디어
모션그래픽 프롬프트(같은 칸, 같은 compose.js 계열) · 영상효과 프롬프트 · 3D 프롬프트(3D 견본).

## 7. UI 개선안
카드 묶음 칩이 많아 모바일에서 가로 스크롤 — 묶음 접기 검토.
