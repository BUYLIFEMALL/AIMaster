# AIMaster 바이브코딩 디자인/UI사전 (class-ui-dict, 옛 이름 screen-word-note)

> 2026-12-16 AI Class 이관 후보: 폴더 `class-ui-dict`, 새 주소 https://class-ui-dict.buylife.xyz . 옛 주소 screen-word-note.buylife.xyz 는 화면만 새 주소로 308 이동(middleware). DB slug `screen-word-note`·즐겨찾기 표는 그대로. 아래 설치 기록은 옛 이름 기준 원문.

화면 부품을 눌러 보며 이름을 익히고, 바이브코딩에 쓰는 AI 요청문을 만듭니다. 출처·소유권: BUYLIFE.

- 대상: 바이브코딩 수강생, 화면을 말로 설명해야 하는 회원
- 카테고리: Class / 주소(예정): https://screen-word-note.buylife.xyz
- 구성: Next.js 14 라우트 핸들러가 로그인·이용 권한을 확인한 뒤 `content/`의 HTML·CSS·JS를 합쳐 보냅니다. 회원 데이터 저장과 AI 호출은 없습니다.
- 환경변수: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- 디자인: 흰색 기본 테마, 좌측 표준 메뉴(767px 이하 ☰), 표준 로그인 5단 구성

## 배포 (배포 담당)
1. Vercel 팀 `buylife`에 프로젝트 `screen-word-note`(Next.js) 생성, 환경변수 2개 등록
2. `vercel deploy --prod --scope buylife`
3. 도메인 `screen-word-note.buylife.xyz` 연결 (`*.vercel.app` 접속은 이 주소로 넘깁니다)
4. 로그인·화면·로그아웃 확인 뒤 `programs.is_active`를 true로 변경 (slug `screen-word-note`)

## 남은 일
- 로그인한 계정으로 실제 화면 검수, 끌어 옮기기·무한 스크롤 직접 조작
- 카테고리 지침 지도와 프로그램 비교표에 Class 줄·카드 추가
