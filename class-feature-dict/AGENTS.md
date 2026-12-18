# class-feature-dict — 프로그램 기능 사전 (AIMaster AI Class)

> 0번 규칙: 이 폴더의 소스·데이터는 BUYLIFE 저작물이다(`NOTICE`). 운영 주소 https://class-feature-dict.buylife.xyz , DB slug `aimaster-class`(이관 전 주소 /references/aimaster-class).

1. **목적·대상**: 바이브코딩 수강생·초보 개발 의뢰자가 「원하는 기능을 AI에게 어떻게 요청할지」를 150개 기능 카드로 찾고, 체험해 보고, 명령프롬프트를 복사한다. AI Class(/class)에만 노출(레퍼런스 카탈로그 등록 금지).
2. **기술**: Next 14.2.35 App Router · React 18 · Tailwind 3.4 · Supabase SSR(쿠키 `.buylife.xyz` 공유) · `@anthropic-ai/sdk`(회원 본인 키) · lucide-react.
3. **구조·로직**: `app/page.tsx`(로그인+권한) → `components/feature-dict/dictionary.tsx`(2단 라이트, AGY 1안) + 체험 `simulations*.tsx`·`demo-stage`·`order-customizer`·`ask-ai`. 데이터 `lib/feature-dict/{features,scenes}-data.json`. 권한 순서 `lib/accessRule.ts`(시험 `accessRule.test.mjs`). 질문 `app/api/ask`. 체험 컴포넌트는 옛 어두운 화면의 색 이름을 쓰고 `tailwind.config.ts` 가 밝은 값으로 연결한다 — **본체 화면은 `bg-white`·`text-white` 대신 `#값`을 직접 쓴다**(연결 때문에 white=#0f172a). 장점: 메인과 같은 판이라 빌드가 단순. 단점: 색 연결이 표준 이름과 반대라 새 코드에서 착각하기 쉬움.
4. **버전**: v1.01(2026-12-16 독립 앱 이관, Claude-dev). 이전 v1.00 = 메인 /references/aimaster-class. · v1.11(2026-12-18 Claude-class): 첫 화면 큰 제목 「…기능 구현 요청하기」→「…기능 구현 바이블」(components/feature-dict/dictionary.tsx, 주인님 지시).
5. **남은 일**: 이관 순서·검수·되돌리기는 `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/MIGRATION-BUNDLE-20261216/README.md`(저장소 반영 시 `docs/` 로 옮김). 버전 표기·로그인 필수는 주인님 결정 대기.
6. **연계 아이디어**: UI 사전(`class-ui-dict`)과 같은 2단 라이트 토큰 공유, 명령프롬프트를 레퍼런스 사이트 주문서로 넘기기.
7. **UI 메모**: 명세 `D:/PDS/_tmp/AGY-CLASSDESIGN-FEATDICT-LIGHT-1OPT-SPEC-20261216/SPEC.md`. 모바일 767px 이하 위쪽 바 + ☰ 서랍.

- v1.12 (2026-12-19, Claude-class) 주인님 지시로 제목 주변의 「AIMaster AI Class」·「회원 무료」 문구 삭제.
- [x] 2026-12-19 v1.13 주인님 지시로 화면 맨 아래 저작권 줄 삭제(Claude-class). NOTICE 등 고지 파일은 그대로.
