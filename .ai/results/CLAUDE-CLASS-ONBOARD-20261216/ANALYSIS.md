# AI Class 프로그램 2종 분석과 다음 작업 준비 — Claude-class, 2026-12-16

역할(주인님 지정 12-16): AI Class(/class)에 등록될 프로그램을 분석·개발·등록·운영한다.
이 문서는 읽기만 해서 정리한 것이다. 코드·DB·배포 변경 없음.

## 1. AI Class 구조
- 공개 화면 `app/(main)/class/page.tsx`: DB `categories.slug='class'`(id 67e5f55d…)에 들어 있고 `is_active=true`인 프로그램을 카드로 보여 준다.
- 카드 순서·소분류(사전·프롬프트 / 분석·설계 / 실전 활용)·숨김·머리글은 관리자 화면 `/admin/class`(`app/admin/class/`)에서 저장, 판정 코드는 `lib/class/catalog.ts`·`settings*.ts`.
- 정렬: 기본순·최신순·좋아요·북마크순(4f98d0034, R3 묶음에 포함, 운영 미반영).
- Class와 레퍼런스(/references)는 메인 카탈로그에서 빠지는 전용 카테고리(`lib/programs/visibleCategories.ts`).
- 지침: 교육용 자체 프로그램은 AI Class에만, 레퍼런스 카탈로그에는 등록하지 않는다(루트 CLAUDE.md 12-16).

## 2. 운영 DB의 Class 프로그램 (12-16 조회)
| 순번 | slug | 이름 | 버전 | 주소 | 배지 |
|---|---|---|---|---|---|
| 1 | screen-word-note | 바이브코딩 디자인/UI사전 | v2.07 | https://screen-word-note.buylife.xyz | new |
| 2 | aimaster-class | 프로그램 기능사전 | v1.00 | https://www.buylife.xyz/references/aimaster-class | 없음 |

## 3. 바이브코딩 디자인/UI사전 (screen-word-note)
- 무엇: 화면 부품(UI 패턴) 321개를 12분류로 모아 이름·쓰임·좋은/나쁜 예·AI 주문서·도면·눌러 보는 견본을 보여 준다. 독립 Next 앱 + 자체 Vercel 프로젝트.
- 만든 사람: Claude-analysis(v1~v2 골격·318개) → Claude-devback(12-16 움직임·즐겨찾기·첫 화면 흐름).
- 문서: `screen-word-note/AGENTS.md`, `docs/HANDOFF.md`(구성·항목 추가 규칙·검사 명령), `docs/IMPROVEMENTS.md`.
- 운영: v2.07 (dpl_DnKPRyhLjJAfycArjtRJXZtcgsQd). 되돌릴 지점 v1.00 dpl_4tXQuBdEXNg4RVneLVRVyPG75Lg2.
- 진행 중:
  - v2.08 즐겨찾기 서버 저장 R4(9f44feaa, ref `refs/claude-devback/ui-dict-v208-r4`) — Codex-test 재검수 대기. 표 `ui_dict_favorites`는 운영 DB에 아직 없음(마이그레이션 20261216160000, 주인님 13 승인).
  - 가운데 창 변경(b70fe7747, 가운데=즐겨찾기, 오른쪽=전체 321) — R4 통과 뒤 v2.09 후보로 얹을 예정(Codex-devmaster msg_c9be69b302ba).
  - 새 그래프 3개(UI-744~746)·첫 화면 흐름·움직임 단추 등은 IMPROVEMENTS에 「독립 검수·배포 대기」로 남아 있음 — 실제로 어느 운영판에 들어갔는지 대조 필요.
- 규칙: 항목 개수 목표 없음, 넣기 전 중복 확인, 견본은 가상 자료만, 고정 후보 폴더 덮어쓰기 금지.

## 4. 프로그램 기능사전 (aimaster-class)
- 무엇: 일상어로 기능 150종(15분류)을 찾고, 적용 전/후 시뮬레이션을 눌러 본 뒤 내 프로그램에 맞는 명령 프롬프트(주문서)를 복사한다. 카드 안 「AI에게 물어보기」는 회원 본인 Anthropic 키로만(claude-sonnet-5-5, 재시도 0).
- 위치: 메인 사이트 안 `app/(main)/references/aimaster-class/`, 자료 `lib/references/aimaster-class/`(features-data.json·scenes-data.json), 질문 API `app/api/references/aimaster-class/ask`.
- 만든 사람: Claude-analysis. 인수인계 `.ai/results/AIMASTER-CLASS-SIM-20261216/HANDOFF.md`.
- 운영: GT1이 R2 포함 메인 운영본 dpl_FhtVd4Ww6vPSch7JbNHkFq6petwS로 www 승격. origin/master 10630e1202c는 운영 기준 아님(추가 푸시 금지).
- 진행 중 R3(주인님 직접 지시): 레퍼런스 목록에서 제거(c84917f16), 이름·문구 변경(7c850652e, f051b5c6d5f), /class 정렬(4f98d0034). 묶음 `\\GT1_MEGA\d\PDS\_tmp\claude-analysis\deploy-aimaster-class-r3-20261216\` → Codex-devmaster msg_4399c4596c5a 대기.
- R3 뒤 남은 DB 일: programs 이름(지금 DB는 「프로그램 기능사전」, 화면 문구는 「프로그램 기능 사전」 — 띄어쓰기 맞춤 필요), 레퍼런스 관리 레이아웃에서 카드 숨김.

## 5. 발견한 점
1. 기능사전 주소가 아직 `/references/aimaster-class`(레퍼런스 아래)다. 지침상 Class 전용인데 주소는 레퍼런스 쪽 — `/class/…`로 옮기고 옛 주소는 전달할지 결정 필요.
2. 기능사전은 버전 표시 코드(`lib/version.ts` 같은 것)가 없고 DB만 v1.00 — 핵심 원칙 5(버전 두 곳 일치)와 어긋남. R3 배포 때 v1.01로 올릴지 결정 필요.
3. 기능사전 150종 시뮬레이션 문구·논리 육안 점검이 남아 있음(충돌 여부만 자동 확인).
4. AI 질문의 실제 회원 키 호출 1회 확인은 아직 안 함(비용·승인 필요).
5. UI사전 IMPROVEMENTS의 체크박스가 운영판 v2.07과 맞지 않을 수 있음 — 정리 필요.
6. 공용 스테이징 `.git/index.lock`이 148분째 남아 있고, 이 폴더들 파일이 스테이징에서 「삭제」로 보임(실제 파일·HEAD는 정상). 지우지 않음 — 주인님·Master 확인 사항.

## 6. 다음 작업 준비안 (우선순위)
| 순번 | 작업 | 상태 | 필요한 것 |
|---|---|---|---|
| 1 | 두 프로그램 담당 넘겨받기 확인 (UI사전=Claude-devback, 기능사전=Claude-analysis) | 확인 필요 | 주인님·Master 지시, 기존 담당에 인계 알림 |
| 2 | 기능사전 R3 배포 결과 확인 → DB 이름·레퍼런스 카드 숨김 정리 | Master 순번 대기 | DB 쓰기 승인 |
| 3 | UI사전 v2.08 R4 검수 결과 → 표 생성·배포 → v2.09 가운데 창 | 검수 대기 | Codex-test 결과, Master 순번 |
| 4 | 기능사전 주소를 /class 아래로 옮기기 + 버전 표시 추가 | 제안 | 주인님 결정 |
| 5 | 기능사전 150종 문구·논리 육안 점검 | 대기 | 없음(무비용) |
| 6 | UI사전 IMPROVEMENTS를 운영판 기준으로 정리 | 대기 | 없음(무비용) |
| 7 | 다음 AI Class 신규 프로그램 기획 | 아이디어 단계 | 주인님 주제 지시 |

## 7. UI사전 제품 담당 읽기 인수 (12-16 저녁)
- 주인님 지정: Claude-class = 디자인/UI사전 제품 담당. Codex-master 접수 msg_b6ee47821a18, 전달 Codex-classmaster msg_3d2d6e134741.
- 역할 나눔: v2.08 R5 구현은 Claude-devback(격리 보완), 재확인은 기존 Dev 검수자. 나는 읽기 인수만, R5 독립 판정 전 운영 DB·배포·v2.09 검수 보류.
- 현재 후보: R4 소스 f5f85995, 트리 2d8f6994, 목록 9f44feaa(55개), ref refs/claude-devback/ui-dict-v208-r4. 마이그레이션 62c94d29…846c5(바뀌지 않음).
- R4 검수 지적(harness/live/CODEX-TEST-UI-DICT-V208-R4.md): 같은 밀리초 같은 at 두 저장이 모두 200, 표식 없는 예전 PUT이 새 목록 덮어씀. R5 인수 조건 = 두 경우 모두 409(또는 안전한 거절)로 바뀌고 기존 통과 시나리오(지연·새로고침·탭·오프라인·계정 분리) 회귀 없음.
- R5 뒤 순서: 독립 PASS → 운영 권한 확인 → 표 ui_dict_favorites 적용(주인님 13 승인) → 단일 배포 → 운영 확인(GET·PUT 200, 다른 회원 줄 안 보임).
- v2.09 범위: R5 + ce365880(전체·즐겨찾기 목록에서 열면 가운데 목록 유지) + b70fe77(전체 보기에서 가운데 창 = 즐겨찾는 UI, 오른쪽 = 전체 321). 옛 v2.09 후보 0e86024d는 폐기. R5 위에 새 경로·새 목록 SHA로 다시 고정.
- 제품 담당 대기 일: 개선 목록·인수인계 문서 정리(R5 끝난 뒤, devback 편집과 겹치지 않게).
- v2.09 범위 추가(12-16, Codex-classmaster msg_4b4227db65e2): AGY-classdesign ce6c475fbd4(app.js 가운데 즐겨찾기 하단 링크 보완·뷰 전환 동기화, b70fe77 위). 검수 범위: 전체 둘러보기에서 하단 링크 → 즐겨찾기 화면, 즐겨찾기에서 → 전체로 복귀. 최종 v2.09 = R5 + ce365880 + b70fe77 + ce6c475f.
