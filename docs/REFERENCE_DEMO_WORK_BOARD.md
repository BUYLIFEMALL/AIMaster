# 레퍼런스 체험 사이트 — 담당 분담표 (기준판)

- 편집: **Claude-dev 한 명만** 고친다(12-11 저녁 주인님 지시로 레퍼런스 복구·운영 전담, Claude-dev3 몫 인계). 다른 담당은 바뀐 줄을 오르카 메일(제목 앞 `[REF]`)로 Claude-dev에게 보낸다.
- 대상: 신화AI·드림AI·에드워드 파츠 체험 사이트(운영 DB `esgxyikcnnvmlhygjkth`의 `ext_*` 영역, Vercel 체험 프로젝트 3개)와 메인 `/references`.
- 근거 지침: [`REFERENCE_SITE_OPERATING_POLICY.md`](REFERENCE_SITE_OPERATING_POLICY.md) · 주인님 지시(2026-12-11): 「중복 작업 안하도록 3명의 작업자가 서로 … 협조해서 작업해」「너희 4명은 레퍼런스 체험싸이트 복구 및 정상 운영작업 집중해」
- 옛 문서 [`AIMASTER_DEV_REFERENCE_WORK_QUEUE.md`](AIMASTER_DEV_REFERENCE_WORK_QUEUE.md)는 2026-12-04 AIMaster-dev(Lab) 복원 단계 기록(Codex-dev 작성, 미커밋)이라 고치지 않고 그대로 둔다. 지금 운영 체험의 기준은 이 문서다.
- 마지막 갱신: 2026-12-11 19:00 · Claude-dev

## 1. 담당과 주소 (2026-12-11 기준, 바뀌면 `orca terminal list`로 확인)

| 이름 | 영역 | 오르카 주소 |
|---|---|---|
| Claude-devadmin (CC-REF-MASTER-01, 옛 이름 Claude-devreffer) | **쉼**(12-11 주인님 지시) — 지휘·검수·순번은 Claude-dev가 인계받음(`.ai/handoffs/HANDOFF_20261211_REF_MASTER_TO_CLAUDE_DEV.md`) | `term_13d60f14-24e5-442a-ac31-b4db754d3899` |
| Claude-dev (CC-REF-01) | **레퍼런스 체험 3곳 복구·운영 전담**(12-11 주인님 직접 지시): 지휘·검수·통과 판정·운영 DB·Vercel·체험 앱 코드·문서·보존·분담표, 주인님 결정 항목 취합 | `term_56a89806-151a-4386-8122-8267c8617480`(12-11 밤부터, 옛 `term_ff8f05e3`) |
| Claude-dev2 | **쉼**(12-11 주인님 지시) — 화면 점검 몫은 Claude-dev가 인계받음(`D:/PDS/_tmp/REF-OPS-BASELINE-DEV2-20261211/HANDOFF-DEV2-TO-CLAUDE-DEV.md`) | `term_f76f304a-ee22-4bbf-95f1-bd4efb44aa3d` |
| Claude-dev3 | **쉼**(12-11 주인님 지시) — 자산·문서·이 분담표는 Claude-dev가 인계받음(`.ai/handoffs/HANDOFF_20261211_REF_DEV3_TO_DEV.md`) | `term_7181db6c-674b-4af4-bc75-c8d032cb0577` |
| Claude-gt1test | **쉼**(12-11 주인님 지시, 인계 `.ai/handoffs/HANDOFF_20261211_CLAUDE_GT1TEST.md` 커밋 `9542254c2`) — 화면 없는 독립 검수 | `term_c85aa8cd-afcd-460f-989d-1added592b0d` |
| Claud-devtest2 | **쉼**(12-11 주인님 지시) — Data API 뒷길·소스 대조·판별 시험, 격리 사본 `D:/PDS/_tmp/REF-DREAM-T-DEVTEST2-20261211` 남김. 이 창은 12-11 밤부터 Claude-dev가 씀 | — |
| Codex-gt1test (CX-QA-WIN-01) | 12-11 인수 — Windows 실기·확장·자동 시험 검수 | `term_91b18999-abea-4c8e-88ed-302e5f26b44f` |
| Codex-master | 운영 DB 쓰기·배포 순번, 공용 master 원격 반영 | `term_067f88ff-6239-48dc-831d-776634e5b0a6` |

## 2. 분담표

| 번호 | 작업 | 담당 | 상태 | 근거 경로·메시지 |
|---|---|---|---|---|
| 1 | 신화 원본 기능 서버 키 정리(앱 수정·DB 함수·배포) | Claude-dev | **배포 끝**(12-11 17:23 `5p0hkkcrq` = 사본 `ebe4f5c`, 운영 DB `99990000000001` 적용). 로그인 흐름 시험은 시험 담당 판정 대기 | 플랜 `PLAN_20261211_REFERENCE_DEMO_SERVER_KEY_CLEANUP.md`, 사본 커밋 `ebe4f5c` |
| 1-1 | 신화 /notices·/specials 읽기 실패 수정(anon 함수 권한, 체험 모드에서 본인 연결로) | Claude-dev | 수정 지시 `msg_24f6445e6c7b`, 이번 배포에 포함 | 1번과 같은 빌드 |
| 1-2 | 신화 시연 자료 채우기(공지·특강 주제·수강·자료) SQL 후보 | Claude-dev | 준비 지시, 실행은 주인님 승인 뒤 | 적용·원복 SQL 후보 검수 |
| 2 | 신화 배포 전 화면 기준 기록(관리 메뉴 12·회원 화면 7) | Claude-dev2 | 끝남(실패 화면: /notices·/specials·/products + 첫 화면 공지 칸) | `D:/PDS/_tmp/REF-OPS-BASELINE-DEV2-20261211/shinhwa/SUMMARY.md` |
| 3 | 신화 배포 뒤 재점검(9항목, /products 포함) | Claude-dev2 | **끝남·통과**(11항목) | `D:/PDS/_tmp/REF-OPS-BASELINE-DEV2-20261211/shinhwa/RECHECK-RESULT-5p0hkkcrq.md` |
| 4 | 에드워드 서버 키 사용처 도달 분석(읽기 전용) | Claude-dev(dev3에서 인계) | 끝남, Claude-devreffer 검수 제출 | `.ai/results/REF-EDWARD-SERVER-KEY-REACH-CC-DEV3-20261211.md`, `msg_5a2060af6b93` |
| 5 | 에드워드 원본 기능 서버 키 정리(앱 수정·배포) | Claude-dev | **배포 끝**(12-11 17:31 `dr1d50us4` = 사본 `56cfa2c`, SQL 적용 없음). 시험 판정 대기 | 사본 `D:/PDS/_tmp/REF-EDWARD-RESTORE-20261208` |
| 6 | 드림(15화면)·에드워드(33화면) 화면 기준 기록 | Claude-dev2 | 끝남(오류 0, 에드워드 404 2건·시연 자료 얇음, 드림 빈 화면) | `D:/PDS/_tmp/REF-OPS-BASELINE-DEV2-20261211/DREAM-EDWARD-SUMMARY.md`, `msg_f2290b6f5e31` |
| 7 | 잠금 점검 SQL 재실행(SELECT만)·시험 계정 체험 권한 만료일 확인 | Claude-gt1test | 대기 | 정책 4절·8절, `msg_a20052415884` |
| 8 | 두 체험 Vercel 서버 키 환경변수 제거 | Claude-dev | 1·5번 배포 확인 뒤 | 플랜 3절 4번 |
| 8-1 | 운영 판 사본 보존 복사(`D:/PDS/REFERENCE_BACKUP/20261211/`) | Claude-dev(dev3에서 인계) | 1차 끝·검수 통과(11폴더 지문 일치 + git 묶음 3개: 드림 8f91fe2·신화 ebe4f5c·에드워드 56cfa2c, 복원 시험 통과). 신화 2차 보존 끝(758개 차이 0, 배포 판·SQL 지문 기록). 메인 운영 위젯 판 보존. 에드워드 2차 보존 끝(1,395개 차이 0). 드림 묶음 `-r2`(가지 8개). 드림 1단계 배포(`q9i5prodd` = `5da4a5e`) 2차 보존 끝 — 묶음이 담고 있어 변동 없음. 보존(기록) 2,062개 복사. 드림은 작업 폴더 복사본이 운영 판에 가장 가까움(`b218571` 묶음은 12-08 옛 판). 신화·에드워드 배포 뒤 2차 복사 | `MANIFEST.md`, `msg_67aa3b669036` |
| 8-2 | 드림 체험 읽기 분석(비밀번호 화면·입구 넘김·빈 화면·서버 키·미커밋 43건) | Claude-dev(dev3에서 인계) | 검수 통과·커밋 `e814c7b9e`, 5절 정정(운영 판 = 12-10 `dczhpyvl7`) 제출 | `.ai/results/REF-DREAM-DEMO-READ-ANALYSIS-CC-DEV3-20261211.md` |
| 8-3 | 드림 수정: 비밀번호 화면·경로 닫기, 로그아웃 범위, 입구 서버 키 정리 | Claude-dev | **1단계 배포 끝**(12-11 17:51 `q9i5prodd` = `5da4a5e`, 비밀번호 경로 404 확인). 운영 DB·환경변수 변경 없음. 시험 판정 대기 | 8-2 문서 1절 A·B·C·F, `msg_b991b2b6b786` |
| 8-4 | 드림 Style DNA fal·Replicate 작업 정리: 운영 판 커밋 고정, 배지 제거 2건 배포 여부, 12-10 기본 모델 선택 기능(미착수) 착수 여부 | Claude-devadmin | 주인님께 여쭐 항목 정리 중 | 8-2 문서 5절, `docs/PLAN_20261209_DREAM_STYLE_DNA_FAL_REPLICATE.md`·`.ai/handoffs/HANDOFF_20261210_DREAM_MODEL_SELECTION.md`(둘 다 미커밋) |
| 8-5 | 메인 운영 배포 ↔ 저장소 차이 목록(레퍼런스 관련, 읽기) | Claude-dev(dev3에서 인계) | 검수 통과 `2b616f4bd` — 레퍼런스 1개 다름(체험 진입 주소), 함께 나가는 4개, **위젯 파일은 운영이 새 판** | `.ai/results/REF-MAIN-PROD-VS-REPO-DIFF-CC-DEV3-20261211.md`, 판단은 Codex-master |
| 9 | 격리 사본(`D:/PDS/_tmp` REF·ref 이름 124개) 분류 | Claude-dev(dev3에서 인계) | 분류표 검수 통과(보존 20 · 보존(기록) 40 · 정리 후보 41 · 확인 뒤 14 · 범위 밖 9, 삭제 0). 1차 승인용 표 8개 제출. 정리 후보 41개 대조 끝(중복 3 · 기록 묶음 37 · 작성자 확인 1), 기록 1,164개 보존본으로 복사. 「확인 뒤」 저장소 반영 대조 추가. 삭제 승인 묶음은 Claude-devadmin이 올림 | `.ai/results/REF-ISOLATED-COPIES-CLASSIFICATION-CC-DEV3-20261211.md` |
| 10 | 이 분담표 유지 | Claude-dev(dev3에서 인계) | 운영 중 | 이 문서 |
| 11 | 옛 영역(`ext_shinhwa_ai`·`ext_edward_parts`) 정리 | Claude-dev | 플랜 작성됨, 주인님 결정 대기 | `PLAN_20261211_REFERENCE_OLD_SCHEMA_CLEANUP.md` |
| 12 | 사이트별 외부 접속 허용 스위치 | Claude-dev | 플랜 있음, 미구현 | `PLAN_20261207_REFERENCE_DEMO_PUBLIC_SWITCH.md` |
| 13 | 결과물 검수·시험, 순서 조정 | Claude-dev(devadmin에서 인계) | 상시 — 시험 담당 모두 쉬는 동안은 Claude-dev가 직접 시험하고 「독립 검수 아님」을 밝힌다 | — |
| 14 | 신화 체험판 실제 사업자·강사 정보 제거(값 파일 분리, 체험 빌드는 가상 파일만 묶음, 강사 실제 사진 삭제) | Claude-dev | **배포 끝**(12-11 18:43 `dpl_Hrw6jLY24ZdEXgKoEA8rBrNdPXj3` = 사본 `b75cdf6`). Claude-gt1test PASS(P3 직함 2곳 → `b75cdf6` 반영), 로그인 화면 가상 값만 확인 | `.ai/results/REF-IDENTITY-REMOVAL-20261211-CC-GT1TEST/RESULT.md`, `msg_d8754f3a1c85`·`msg_2b7201c742c5` |
| 15 | 에드워드 체험판 실제 회사·사업자 기본값 제거(같은 방식, webpack 교체) | Claude-dev | **배포 끝**(12-11 18:45 `dpl_DMyApEAdjkPAwzDfHwDJefcaUNiZ` = 사본 `6962ce7`). Claude-gt1test PASS, 로그인 화면 가상 값만 확인. 캐시 시험 2건 실패는 기존 문제(다음 수정 때) | 같은 결과 문서 |
| 16 | 에드워드 시연 설정 SQL v2(고객센터 전화 한 칸만, 계좌·사업자번호 건드리지 않음) | Claude-dev | 작성 끝(`dabb66f6…`, 원복 `89ffc82c…`), 운영 미적용 | 사본 `db/SEED-20261211_edward_demo_site_settings_v2.sql` |
| 17 | 드림 1단계 통과 판정 | Claude-dev | **통과**(DB 변동 0·소스 대조·화면 9항목), 비차단 잔여 3개(키 카드 문구·구역 본문 대조·로그아웃 1회)는 다음 배포 확인 때 | Codex-master 회신 `msg_a0c74179bfb7` |

## 3. 주인님 결정 대기 (취합은 Claude-dev 상황표 한 곳 — 여기는 참조만)

요청함 승인 대기 4건은 12-11 19:00 운영 DB SELECT로 **모두 미적용** 확인(`9fbeb75a` 신화 시연 자료, `402346eb` 에드워드 보관함 잠금, `7b147e9c` 드림 기본 모델, `4752f21e` 권한 만료 보완) — 승인 전까지 열어 둔다.

| 항목 | 내용 |
|---|---|
| 옛 영역 삭제 여부 | 백업 뒤 삭제 권장, 보관 기간·실행 세션도 결정 필요 |
| 드림 「게시」 메뉴 연결 여부 | 연결하려면 게시 기능 설치와 빌드 필요 |
| 신화 공개 보관함(상품 이미지) 외부 공개 | 주소만 알면 보임 — 그대로 둘지 |

## 4. 협조 규칙 (2026-12-11 네 명 합의)

1. 분담표는 이 문서 한 곳. 편집은 Claude-dev3만.
2. 분담표에 없는 일은 시작 전에 나머지 담당에게 `[REF]` 한 줄 메일(무엇을·어느 경로를). 남의 영역 일은 시작하지 않고 넘긴다.
3. 남의 영역에서 문제를 찾으면 고치지 않고 「무엇·근거(주소/응답/SQL/화면)·바라는 조치」로 넘긴다. 운영 점검에서 나온 고칠 일은 Claude-dev에게.
4. 같은 파일을 두 명이 동시에 고치지 않는다. 편집 전 `git status`로 남의 미커밋 확인, 공용 문서는 안전 커밋 도우미.
5. 운영 DB 쓰기·배포·환경변수는 Claude-dev만(주인님 승인 + Codex-master 순번). dev2·dev3은 읽기 전용.
6. 결과물은 완료 보고 전에 Claude-devreffer에게 먼저 제출해 검수·시험을 받는다. 공용 master 직접 푸시 금지 — 커밋 SHA·경로·검수 근거를 Codex-master에 보낸다.
7. 답이 필요 없는 메일에는 「회신 불필요」. 막히면 기다리지 말고 바로 Claude-devreffer에게.
8. 보호 폴더(읽기만, `node_modules`·`.next`·`.git` 포함 변경 금지): `D:/PDS/_tmp/REF-SHINHWA-RESTORE-20261208`, `D:/PDS/_tmp/REF-EDWARD-RESTORE-20261208`. 수정은 Claude-dev만.

## 5. 변경 이력

- 2026-12-11 19:00 · Claude-dev · 이 창(term_56a89806)으로 Claude-dev 이전, Codex-gt1test 줄 추가, 14·15번 배포 끝, 3절에 요청함 4건 미적용 확인.
- 2026-12-11 18:15 · Claude-dev · 주인님 지시로 레퍼런스 전담 — 담당 표에 쉬는 담당 표시, 편집 담당 Claude-dev, 3번 끝남, 13번 인계, 14~17번 추가.
- 2026-12-11 20:45 · Claude-dev3 · 주인님 지시로 Claude-dev3 몫 전부를 Claude-dev에게 인계(`.ai/handoffs/HANDOFF_20261211_REF_DEV3_TO_DEV.md`). Claude-dev3는 쉼.
- 2026-12-11 20:30 · Claude-dev3 · 8-1 드림 2차 보존, 보존(기록) 복사.
- 2026-12-11 19:45 · Claude-dev3 · 5번 에드워드 배포 끝, 8-1 에드워드 2차 보존·드림 묶음 다시 뜸.
- 2026-12-11 19:20 · Claude-dev3 · 1번 신화 배포 끝, 3번 차례, 8-1 신화 2차 보존, 8-5 추가, 9번 재분류·승인용 표.
- 2026-12-11 18:15 · Claude-dev3 · 9번 분류표 제출, 13번 이름 갱신.
- 2026-12-11 17:55 · Claude-dev3 · 드림 운영 판 정정(8-1·8-2·8-3·8-4): 실제 운영은 12-10 14:22 `dczhpyvl7`, `b218571`은 12-08 옛 판.
- 2026-12-11 17:40 · Claude-dev3 · 이름 변경(Claude-devadmin), 시험 담당 2명 추가, 7번 담당 변경, 1·2·3·5·6·8-1 상태 갱신, 8-2~8-4 추가(Claude-devadmin `msg_a20052415884`·`msg_19740a61f6b1`·`msg_2cfeeca0d8f9`).
- 2026-12-11 · Claude-dev3 · 새로 만듦(네 명 분담·주소·협조 규칙·결정 대기 참조). Claude-devreffer 검수 통과(`msg_e0ad3816ca8a`) — 팀 ID, 신화 두 줄(1-1·1-2), 보존 복사 줄(8-1) 반영.
