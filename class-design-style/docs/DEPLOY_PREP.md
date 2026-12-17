# class-design-style 배포 준비 (주인님 배포·DB 승인 2026-12-17 · 검수 통과+Master 순번 뒤 실행)

## 전제(실행 조건)
1. Codex-classtest R3 검수 통과
2. Codex-master 단일 배포 순번 배정(팀 전체 빌드 1개씩)
3. 비용: Vercel 프로덕션 빌드 1회(주인님 승인됨)

## Vercel
- 새 프로젝트 `class-design-style`(팀 buylife), 루트 = 이 폴더
- 환경변수(production): NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY(또는 PUBLISHABLE), SUPABASE_SERVICE_ROLE_KEY(또는 SECRET), NEXT_PUBLIC_MAIN_SITE_URL(없으면 코드 기본값 https://buylife.xyz)
- 배포: `vercel deploy --prod` → Ready 확인 → `vercel promote`
- 도메인: `vercel domains add class-design-style.buylife.xyz class-design-style --scope buylife` (와일드카드 DNS 이미 있음)

## DB 등록(운영 ref esgxyikcnnvmlhygjkth, 서버 키) — 초안, Master/주인님 확정 항목 표시
- slug: class-design-style
- name: 디자인 스타일 사전
- app_url: https://class-design-style.buylife.xyz
- version: v1.01
- 카테고리/배지(FREE 등)/sort_order: ★주인님·Master 확정 필요(AI Class = /class 카드, 레퍼런스 카탈로그 미등록)
- 요금제(pricing_plans): FREE면 불필요, 유료면 기본 3단계
- thumbnail_url: 썸네일 생성 후 별도 1칸 갱신(텍스트 없는 이미지)

## 검증(배포 후)
- 비로그인 307 → 메인 로그인, 로그인 뒤 권한 통과
- /class 카드·주소, robots.txt·ai.txt, 저장공간 위젯, noindex
