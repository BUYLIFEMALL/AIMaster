# AIMaster Class(프로그램 기능 주문 사전) 시뮬레이션 인수인계 — 2026-12-16 [역할: Claude-analysis]

## 구조
- 데이터: `lib/references/aimaster-class/features-data.json`(150개·15분류), `scenes-data.json`(150 대본)
- 화면: `app/(main)/references/aimaster-class/` — page, dictionary, demo-stage(범용), order-customizer, simulations(+REGISTRY), simulations-approval(결재 묶음)
- 전용 시뮬레이션이 없는 기능은 범용 DemoStage 로 자동 대체. 새 시뮬은 컴포넌트를 만들어 `simulations.tsx` 의 REGISTRY 에 `"F-xxx": Comp` 로 등록.
- 원본 참고: https://edu.aiacademykim.co.kr/features/ (BUYLIFE 소유로 편입 결정은 12-15 주인님 확인)

## 이번에 한 일
- 결재 묶음 전용 시뮬 8종 추가: F-091, 092, 093, 094, 096, 097, 098, 100 (F-099 는 기존).
- 알림 묶음 전용 시뮬 8종 추가(`simulations-notify.tsx`): F-052, 053, 054, 055, 056, 057, 058, 061. (F-051·059·060은 미구현)
- 예약·일정 전용 시뮬 8종 추가(`simulations-booking.tsx`): F-051, 060, 063, 064, 065, 066, 068, 069. F-069는 타이머 사용(체험용 10초).
- 파일·문서·잔여 예약 전용 시뮬 8종 추가(`simulations-files.tsx`): F-031, 032, 035, 037, 040, 059, 067, 070.
- 업로드·가져오기·내보내기 전용 시뮬 8종 추가(`simulations-import.tsx`): F-033, 034, 036, 043, 044, 045, 046, 048.
- 기록·백업·보관 전용 시뮬 8종 추가(`simulations-records.tsx`): F-072, 073, 074, 075, 084, 087, 088, 090.
- 협업·주문 전용 시뮬 10종 추가(`simulations-collab.tsx`): F-104~108, F-111~115. F-104는 타이머 사용.
- 주문·다국어 전용 시뮬 11종 추가(`simulations-global.tsx`): F-116, 117, 118, 120~126, 130.
- 작업·운영·편의 전용 시뮬 13종 추가(`simulations-ops.tsx`): F-133~137, 139, 140, 141, 143, 144, 145, 147, 150. F-134·140·141 은 타이머 사용(체험 시간 축소).
- 회원·계정·권한 16종(`simulations-account.tsx`: F-001, 003~010, 013, 015~020) + 입력·데이터·문서 12종(`simulations-data.tsx`: F-022~025, 027~030, 038, 039, 047, 049) 추가. F-006 은 타이머(체험 6초).
- 마지막 묶음 21종(`simulations-final.tsx`) 추가 → **150개 기능 전부 전용 시뮬레이션 보유**. F-132·142 타이머 사용. Shell·Btn·row·chip 공용 UI는 simulations-approval.tsx 에서 export.
- 검증: tsc 에서 aimaster-class 관련 오류 0(UNC에선 next dev 불가 — 브라우저 확인 못 함, 화면 확인 필요).

## 남은 일 (다음 작업자)
1. 각 시뮬 문구·논리를 항목별로 눈으로 점검(자동 확인은 충돌 여부만 했음).
2. 시뮬이 많아져 번들이 커졌을 수 있음 — 필요 시 dynamic import 로 분리.
3. relatedIds 연결, AI 질문(기존 메모 항목), 범용 DemoStage 는 이제 예비용.
4. 새 기능 추가 시 기존과 겹치지 않게 확인. 개수는 목표가 아님.

## 브라우저 확인 결과 (2026-12-16, Claude-analysis)
- 방법: UNC에선 next dev 불가라 `D:/PDS/_tmp/claude-analysis/classview` 에 최소 Next 14 하네스(파일 복사본 + tailwind 설정)를 만들어 포트 3917 로 띄우고 ego browser 로 확인. 확인 뒤 서버 중지(PID 11964, 포트 닫힘 확인). 하네스 폴더는 임시이므로 필요하면 삭제 가능.
- 결과: 150개 카드 전부 펼쳐 150개 체험 상자 표시, 모든 버튼·체크박스를 2회씩 811번 눌러 오류·런타임 에러 화면 0건, 모바일 폭 390px 에서 가로 넘침 없음. 결재(F-091~093)·모바일(F-110) 화면 캡처 육안 확인 정상.
- 한계: 클릭 시 충돌 여부만 자동 확인했고, 각 시뮬의 문구·논리 정확성은 일부만 눈으로 봄. 타이머형은 동작만 확인.

## 2026-12-16 추가 (주인님 승인: 점검·연관 항목)
- 점검 결과 수정: F-023 번호 세기 조건 정리, F-032 합계 한도가 실제 저장분만 세도록 수정, F-100 샘플을 주말 제외해도 기한 초과가 남도록 조정.
- 연관 항목 연결(relatedIds): scenes-data.json 에 150개 모두 2개씩 이미 있었고 화면에 안 쓰이고 있었음. dictionary.tsx 에 "함께 쓰면 좋은 기능" 바로가기 추가 — 누르면 필터를 풀고 그 카드를 펼쳐 이동(카드 id="feat-F-xxx"). 로컬 브라우저에서 필터 상태 포함 동작·에러 0건 확인.
- 남은 점검: 150종 문구·논리의 나머지 항목별 육안 점검은 계속 필요.

## 2026-12-16 번들 점검(3번 승인) · AI 질문(4번 승인) 착수 메모
- 측정: 로컬 하네스 next build 결과 /references/aimaster-class 페이지 71.3 kB, 첫 로딩 159 kB(공용 87.2 kB 포함). 데이터 JSON은 서버 props 라 JS에 거의 안 들어감.
- 적용 완료: 묶음 파일 시뮬 131종을 next/dynamic(ssr:false)로 지연 불러오기. 페이지 71.3→46.5 kB, 첫 로딩 159→134 kB. 주의: next/dynamic 옵션은 객체를 그 자리에 직접 적어야 빌드됨(변수로 넘기면 tsc 는 통과해도 next build 실패). 운영 빌드로 150개 모두 불러와지고 811번 클릭 에러 0건 확인.
- AI 질문 구현 완료: 카드 펼침 안 「AI에게 물어보기」(ask-ai.tsx) → POST /api/references/aimaster-class/ask(route.ts) → lib/references/aimaster-class/ask.ts. 로그인 회원만, 회원 본인 Anthropic 키만(resolveApiKey, 폴백 없음), 키 없으면 /api-settings 안내, 비로그인은 /login 안내. 모델 claude-sonnet-5-5, max_tokens 1200, 재시도 0(이중 과금 방지), 질문 500자 제한, 기능 정보만 맥락으로 넣음. 비용 안내 문구 표시. 하네스 가짜 라우트로 비로그인·키 없음·정상 3경우 화면 확인. 실제 키 호출·운영 DB 시험은 하지 않음(배포 뒤 본인 키로 1회 확인 필요). 첫 로딩 134→143 kB.
- 주인님 "6승인": 표의 6번은 이미 완료 행이라 무엇을 뜻하는지 확인 필요.

## 주의
- CLAUDE.md 에 "작업 끝나면 인수인계 문서 필수" 한 줄을 추가했으나 다른 세션 미커밋 수정과 섞여 있어 커밋하지 않음.
- 배포는 BUYLIFE/Codex-master 순번.

## 12-16 배포 요청 (주인님 「6배포해」)
- 점검 수정 2건 커밋 0f193d347 (F-120 시작 날짜 15일, F-061 겹침 아이콘 X). CLAUDE.md 인수인계 규칙 한 줄만 커밋 0130648f3 (safe-commit 기준 사본 방식, 다른 세션 미커밋 줄은 안 섞음).
- 기능 사전 전체가 origin/master(2f557b3b5a6)에 아직 없음 → 25개 경로 combined diff 로 격리 입력 작성: D:/PDS/_tmp/claude-analysis/deploy-aimaster-class-20261216/ (README·diff·changed-paths·SHA256SUMS). 임시 인덱스로 git apply --check 통과.
- Codex-devmaster(term_ef04268b…)에 배포 요청 msg_fc3c90ecbc50. 세션은 origin 푸시 불가(GCM·분기) → promote·배포는 Master 몫. 답 오면 결과·배포 뒤 실제 키 AI 질문 1회 확인을 이어서 할 것.
- 내 창 주소: term_27384f96-2731-4f28-b488-36043229e1fb (orca terminal list 로 찾음).

## 12-16 R1 푸시 사고와 R2
- 주인님 직접 지시로 10630e1202c 를 origin/master 에 푸시 → Vercel 자동 배포가 /class·/signup 에 영향. GT1이 검증본 dpl_G9w7Xq9LMEaVzaTU7kYr9P6kYuNv 로 복구, 10630e1202c 는 origin 에 기록으로 남김. 기능 사전 공개는 GT1 통합 대기.
- 다음부터 origin 직접 푸시 금지, 격리 입력만 제출.
- R2: 질문 API 요청 본문 검증(9dc0ca4c3). 묶음 \\GT1_MEGA\d\PDS\_tmp\claude-analysis\deploy-aimaster-class-r2-20261216\ (부모 R1, diff SHA 423023fe…e306, 합성 시험 16건 실패 0). Codex-devmaster 에 msg_473dbce59cbc 로 제출.

## 12-16 운영 반영 완료
- GT1: IT12 독립 검수 통과 뒤 R2 포함 검증 메인 운영본 dpl_FhtVd4Ww6vPSch7JbNHkFq6petwS 로 www 승격(msg_8da2ee7447dc). www /references/aimaster-class·/class·/signup·/references 모두 200 확인.
- origin/master 10630e1202c 는 운영 기준 아님 — 추가 푸시·빌드 금지. 실제 회원 키 질문 실행은 별도 승인 범위.

## 12-16 R3 (주인님 직접 지시)
- 레퍼런스 목록에서 기능 사전 제거(c84917f16) — 지침: 레퍼런스는 수강생·외주 제작 사이트·자동화 프로그램만, 교육 프로그램은 AI Class(/class)에만. CLAUDE.md·메모리에 기록.
- 이름 「프로그램 기능 사전」, 「명령프롬프트 복사」, 「기능확인」(7c850652e). 제목 「내가 원하는 프로그램 기능 구현 어떻게 요청해야 할까?」, 설명 「필요한 프로그램 기능을 실행해보고 원하는 것을 골라 명령프롬프트를 복사해가세요.」, 브랜드 「AIMaster AI Class」(f051b5c6d5f).
- /class 정렬 기본순·최신순·좋아요·북마크순(4f98d0034, class-catalog.tsx). DB 필요해 화면 확인은 못 함.
- 묶음: \\GT1_MEGA\d\PDS\_tmp\claude-analysis\deploy-aimaster-class-r3-20261216\ → Codex-devmaster msg_4399c4596c5a. 남은 DB 일: /class 카드 이름(programs), 레퍼런스 관리 DB 레이아웃의 카드 숨김.
