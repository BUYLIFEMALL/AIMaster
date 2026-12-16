# 영상 편집 주문서 (class-video-order) — AIMaster AI Class

© BUYLIFE. 0번 규칙 고지: `NOTICE`, `public/ai.txt`, `public/robots.txt`.
운영 주소(예정): https://class-video-order.buylife.xyz · 노출: 메인 사이트 AI Class(/class)만 · 담당: Claud-analysis(2026-12-16)

## 1. 사용 목적·대상
영상 편집을 AI 도구(클로드 코드·코덱스 등)에 맡기려는 강의·유튜브·납품 영상 제작자. 내 영상·자막에 시간별로 넣을 틀·자막·모션·편집 효과를 골라, AI가 한 건씩 만들 수 있는 **편집 주문서(프롬프트)**를 완성한다.

## 2. 기술
- Next.js 14 독립 앱(UI사전 `screen-word-note` 뼈대). `/`는 로그인·이용 권한(`lib/access.ts`, slug `class-video-order`) 확인 뒤 `content/app.html`을 그대로 내보낸다(`lib/render.ts`).
- 화면은 순수 HTML·JS(원본 공개판을 옮김). 데이터 `public/catalog.js`(`IO_CATALOG`), 방송 틀 그리기 `public/motion/frames/frames-lib*.js`, 색 맞춤 `palette.js`, 견본 `public/samples`·`public/edit/media`·예시 `public/demo`, 폰트 Pretendard(OFL).
- 원본 출처: https://edu.aiacademykim.co.kr/insert/ (12-16 주인님이 BUYLIFE 소유로 보고 그대로 옮기기 승인).
- **원본을 다시 받아 갱신할 때**: 원본 파일을 `D:\PDS\_tmp\…`에 받은 뒤 `node scripts/port-original.mjs <insert.html> <자원 폴더> <스크립트 폴더>` — 바꿀 곳을 못 찾으면 멈춘다. `content/app.html`을 손으로 고치지 말고 이 스크립트에 규칙을 더한다.

## 3. 기능·구조·장단점
- 기능: 영상·SRT 넣기(브라우저 안에서만), 예시 영상, I/O 시간 찍기, 효과 407가지 고르기(방송 틀 67·모션 144·편집 효과 196), 장면 위 미리보기, 자막 읽고 효과 추천, 무음 구간 추천, 장면 색 뽑아 틀 색 맞춤, 전체 설정, 주문서 복사·.json 저장/불러오기, 이 브라우저 자동 저장.
- 원본에서 뺀 것: 원본 Firebase 의견함·방문 기록, 「완성작 자랑하기·사연 보내기」(원본 설문), 원본 주소 이동 스크립트. 바꾼 것: 상단 AIMaster 줄(AI Class 복귀·다른 프로그램·버전·계정·로그아웃), 「로그인 없이 무료」 문구, 검색 제외(noindex).
- 장점: AI 호출·서버 저장이 없어 운영 비용·키가 필요 없음. 단점: 「자세히」·설치 안내 링크가 원본 공개 사전(edu.aiacademykim.co.kr)으로 새 탭에서 열림. 견본 영상에 원본 강사 얼굴이 나옴. 정적 자원(데이터·견본)은 로그인 없이도 주소로 받을 수 있음.

## 4. 버전
| 버전 | 날짜 | 내용 |
|---|---|---|
| v1.01 | 2026-12-16 | 첫 판. 원본 공개판(카탈로그 2026-11-09 빌드) 이식 |

## 5. 남은 일
`docs/IMPROVEMENTS.md`

## 6. 연계 아이디어
- 「AI 영상 편집」 계열 프로그램(영상 담당 범위)에서 이 주문서를 바로 받아 실행하는 연결.
- 프로그램 기능 사전·UI사전처럼 「주문서 복사」 흐름이 같아 AI Class 안에서 함께 묶어 소개.

## 7. UI/UX 제안
- 원본 모션·편집 효과 사전을 우리 화면 안 견본 보기로 옮겨 외부 링크 없애기.
- 첫 방문 때 예시 영상 흐름을 한 번 안내하는 짧은 둘러보기.
