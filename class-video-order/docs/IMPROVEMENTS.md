# 영상 편집 주문서 — 개선·남은 일 (Claud-analysis, 2026-12-16)

## 2026-12-18 v1.10 (Claude-class, 주인님 지시 「팝업페이지는 띄우지마」「상단에 즐겨찾기 기능 추가」)
- [x] 남은 팝업 3개(효과 추천·장면에 얹어 보기·다음 할 일)를 오른쪽 본문 안에 펼침. 효과 추천은 효과 목록처럼 작업실을 가리고 본문 페이지로, 얹어 보기·다음 할 일은 본문 맨 위에 펼치고 그 자리로 이동. /effects 공개 목록 화면은 그대로
- [x] ⭐ 즐겨찾기: 좌측 분류 맨 위와 효과 목록 상단 묶음 맨 앞, 카드 이름 옆 ☆/★. 브라우저 저장(localStorage io1:fav). 회원별 서버 저장은 새 DB 표가 필요해 미구현(결정 대기)
- [x] 검수 지적 접근성 2건: 본문 안 영역의 role=dialog·aria-modal 제거(region), 좌측 「효과 고르기」 제목을 실제 button으로
- [x] 효과 목록 실시간 카드 감시 기준을 본문 안에서는 화면 기준(root:null)으로

## 미배포 대기 (다음 배포 때 함께, 2026-12-17 주인님 승인)
- [ ] F05 틀 캡션 「그릇을 닦는 손」→「설거지를 기다리는 접시」(그림이 사람 없는 접시로 바뀐 데 맞춤): `public/motion/frames/frames-lib.js`, `public/catalog.js`, 견본 `public/samples/frames/F05.jpg`(ego 실제 창, 배율 보정 960×540 재촬영). 버전은 실제 배포 때 한 번만 올림.
- [ ] 원본 회사명·사람 이름 정리(2026-12-17 주인님 「다른데도 있나 보고 삭제해」「원본 회사명·라이선스 주장 삭제, BUYLIFE·AIMaster로」「홍길동 >>> BUYLIFE 로 전부 바꿔」「대표는 빼」, Claude-dev 규칙 map.mjs와 통일): 내부판 문구 「연구소 기본색」·「채널 버그·연구소·사이트 홍보」·「(대표 선택)」을 공개판 문구로 통일(`content/app.html` 5곳), 견본 입력값 「© 한국경영교육연구소」「AI ACADEMY」「한국경영교육연구소」→「© BUYLIFE AIMaster」「AIMaster」「BUYLIFE」(`public/catalog.js` E08·E09), 사람 이름 예시 「홍길동」→「BUYLIFE」, 직함 예시 「○○카페 대표」「○○센터장」→「AIMaster」(`public/catalog.js`·`public/motion/frames/frames-lib.js`·`frames-lib-2.js`, 예시 메일 주소 포함), 색 설명 「연구소 기본색」→「기본색」(`palette.js`), 주석의 옛 사이트 이름 정리(`frames-lib.js`), 문서의 원본 주소는 「BUYLIFE(주인님) 소유 원본」 표기로. 이름이 박힌 견본 다시 만듦: 틀 F11·F20·F52·F60(`public/samples/frames/`, 촬영 도구로 재촬영·이름 부분만 달라짐 확인), 모션 T16(`public/samples/motion/T16.mp4`·`T16.jpg`, 원래 띠 움직임을 장면마다 재서 「BUYLIFE / AIMaster」로 다시 그림, 제작 도구 `D:/PDS/_tmp/claude-analysis/f05-fix-20261217/t16/remake_t16.py`).

## 대기 (배포·DB, 승인됨 — Codex-classmaster·Master 순번)
- [ ] Vercel 새 프로젝트 `class-video-order` + 도메인 `class-video-order.buylife.xyz` + 공개 키·서버 키 환경변수(UI사전과 같은 이름) + 운영 빌드 1회
- [ ] 운영 DB: `supabase/migrations/20261216210000_register_class_video_order.sql` (programs 1행 FREE·new, 요금제 3행)
- [ ] 메인 `/admin/class`에서 카드 소분류(실전 활용 권장)·순서 지정
- [ ] 배포 뒤 시험 계정 실제 로그인으로 확인(전담 테스터)

## 1. 로직·기능
- [ ] 「자세히」 407개·설치 안내 링크가 BUYLIFE(주인님) 소유 원본 공개 사전으로 열림 → 모션·편집 효과 사전을 우리 쪽으로 옮길지 주인님 결정 필요
- [ ] 정적 자원(catalog.js·견본)은 로그인 없이 받을 수 있음 — 막을 필요가 있으면 middleware에서 처리
- [ ] 카탈로그 썸네일(글자 없는 그림) 만들기 → `programs.thumbnail_url`
- [ ] 상세 페이지 `detail_sections`(핵심 특징 4·사용 순서 4·추천 대상 3) 입력

## 2. UI·사용 편의
- [ ] 견본 영상에 원본 강사 얼굴이 나옴 — 주인님 확인 필요(교체 시 견본 다시 만들기)
- [ ] 첫 방문 둘러보기

## 3. 다른 프로그램 연계
- [ ] 영상 담당 프로그램에서 주문서 받아 실행(영상 담당께 제안)
