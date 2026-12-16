# 영상 편집 주문서 — 개선·남은 일 (Claud-analysis, 2026-12-16)

## 대기 (배포·DB, 승인됨 — Codex-classmaster·Master 순번)
- [ ] Vercel 새 프로젝트 `class-video-order` + 도메인 `class-video-order.buylife.xyz` + 공개 키·서버 키 환경변수(UI사전과 같은 이름) + 운영 빌드 1회
- [ ] 운영 DB: `supabase/migrations/20261216210000_register_class_video_order.sql` (programs 1행 FREE·new, 요금제 3행)
- [ ] 메인 `/admin/class`에서 카드 소분류(실전 활용 권장)·순서 지정
- [ ] 배포 뒤 시험 계정 실제 로그인으로 확인(전담 테스터)

## 1. 로직·기능
- [ ] 「자세히」 407개·설치 안내 링크가 원본 공개 사전(edu.aiacademykim.co.kr)으로 열림 → 모션·편집 효과 사전을 우리 쪽으로 옮길지 주인님 결정 필요
- [ ] 정적 자원(catalog.js·견본)은 로그인 없이 받을 수 있음 — 막을 필요가 있으면 middleware에서 처리
- [ ] 카탈로그 썸네일(글자 없는 그림) 만들기 → `programs.thumbnail_url`
- [ ] 상세 페이지 `detail_sections`(핵심 특징 4·사용 순서 4·추천 대상 3) 입력

## 2. UI·사용 편의
- [ ] 견본 영상에 원본 강사 얼굴이 나옴 — 주인님 확인 필요(교체 시 견본 다시 만들기)
- [ ] 첫 방문 둘러보기

## 3. 다른 프로그램 연계
- [ ] 영상 담당 프로그램에서 주문서 받아 실행(영상 담당께 제안)
