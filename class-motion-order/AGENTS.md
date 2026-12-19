# 모션그래픽 주문 사전 (class-motion-order) — AIMaster AI Class

© BUYLIFE. 0번 규칙 고지: `NOTICE`, `public/ai.txt`, `public/robots.txt`.
운영 주소(예정): https://class-motion-order.buylife.xyz · 노출: 메인 사이트 AI Class(/class) 「영상 편집」 분류 · 담당: Claude-class(2026-12-17)

## 1. 사용 목적·대상
보고·광고·홍보·교육 영상에 넣을 모션그래픽을 이름을 몰라도 견본으로 보고 고른 뒤, 칸만 채워 클로드 코드·코덱스 + HyperFrames(HeyGen 공개 도구, Apache-2.0)에 보낼 요청 문장을 만들려는 회원.

## 2. 기술
- Next.js 14 독립 앱(디자인 스타일 사전 `class-design-style` 뼈대). `/`는 로그인·이용 권한(`lib/access.ts`, slug `class-motion-order`) 확인 뒤 `content/app.html`을 내보낸다(`lib/render.ts`, 회원 id를 `{{uid_json}}`에 넣음).
- 화면은 순수 HTML·JS(원본 공개판을 `scripts/port-original.mjs`로 옮김 — 바꿀 곳 횟수가 다르면 멈춤). 미리보기 `public/previews.js` + `prev-*.js`, 요청 문장 규칙 `compose.js`, 자세히 자료 `dx.json`, 방송 틀 `public/frames/*`, 3D `public/vendor/three.*.min.js`(MIT, 라이선스 머리글 유지).
- 원본: BUYLIFE(주인님) 소유 원본 공개 사전(2026-12-17 주인님 채팅 승인).

## 3. 기능·구조·장단점
- 기능: 16개 분류·카드 152개 움직이는 미리보기(2D·SVG·캔버스·3D·방송 틀), 요청 문장 「간단 / 🔍 자세히」, ✏️ 내 내용 넣기, 🧾 주문서(여러 카드 한 번에 복사), ⚙️ 공통 설정(AI 도구·비율·색·영상 파일), 내 사진으로 미리보기(브라우저 안에서만), 목적·업종·방식·3D 필터, 미리보기 멈춤.
- 원본에서 뺀 것: 원본 주소 이동, Firebase 방문 기록·별점 의견함·구글 분석, 사연 보내기, 인기 순위(원본 외부 DB), 소개·설치 영상 2개, 인물이 나오는 사진(강사·강연장·가방 작업자), 검색·공유 정보(로그인 뒤 화면이라 noindex).
- 바꾼 것: 상단 AIMaster 줄(AI Class 복귀·다른 프로그램·버전·계정·POST 로그아웃), 원본 회사·강사 표기 → BUYLIFE·AIMaster, 「모두의 AI」 → AIMaster, 예시 사람 이름 → BUYLIFE, 브라우저 저장을 회원별 이름(`nd_motion_u:<회원 id>`)으로 분리, 공용 저장공간 위젯.
- 장점: AI 호출·서버 저장이 없어 운영 비용·키가 필요 없음. 단점: 인물 사진을 뺀 방송 틀 일부(배경이 사람 장면인 틀)는 배경 없이 보임.

## 4. 버전
| 버전 | 날짜 | 내용 |
|---|---|---|
| v1.01 | 2026-12-17 | 첫 판(격리 후보 R1, 미배포) |
- v1.11 (2026-12-19, Claude-class) 주인님 지시로 왼쪽 상자에 두 번 있던 「AI Class 전체 목록」을 하나로, 제목 위 「AIMaster 교실 · 회원 무료 자료」 문구 삭제. 새 미리보기 판은 v1.12로 낸다.
- v1.12 (2026-12-19) 미리보기 그림 152장을 모두 AIMaster 그림으로 새로 제작(AGY-classdesign: public/prev-studio-b1·b2·b2-visual·b3a·b3b.js, public/frames/*.svg). 하단 저작권 줄·「AIMaster 교실」 링크 삭제, 동그라미 숫자를 일반 숫자로. 마지막 보완 4건(F58 판단 나무, F40, F38·F66, F63)과 검수는 Claude-class.
- **미배포 대기** (2026-12-19, Claude-class) T19 화면 줌: 실제 주문 화면에서 누를 곳을 밝은 원으로 짚고 2배 확대하게 새로 그림(확대 뒤 흰 화면만 남던 문제). B15 분할 화면: 주방·홀·배달·계산대 그림으로 2분할 뒤 4분할. 파일 public/prev-studio-b1.js. 다음 배포 때 v1.13으로 함께 올림.

## 5. 남은 일
`docs/IMPROVEMENTS.md`

## 6. 연계 아이디어
- 영상 편집 사전(`class-video-order`)의 「자세히」 링크(지금 외부 원본으로 나감)를 이 사전으로 돌리기 — 그 담당께 요청.
- 주문서 흐름이 같은 UI 사전·기능 사전·디자인 사전과 AI Class 안에서 함께 소개.
