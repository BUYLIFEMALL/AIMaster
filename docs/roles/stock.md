# 주식 프로그램

작업 시작·보고·인수인계 때 [개발 문서 관리 운영](../guidelines/DEVELOPMENT.md#개발-문서-관리-운영)을 따른다.

- 담당은 Dev PC Claude-devstock(`CC-STOCK-01`)이다. 주식 분석 프로그램과 `docs/analysis-stock-20261128/`를 Claude-substock에서 인수했다. [팀 등록부](../../.ai/TEAM.md).
- 맡은 폴더: [stock-market-dashboard](../../stock-market-dashboard/AGENTS.md)
- 최신 인수인계: [2026-11-30 Claude-devstock](../../.ai/handoffs/HANDOFF_20261130_STOCK_CLAUDE_DEVSTOCK.md)
- 카테고리: 주식
- 마지막 갱신 2026-11-30.

## 지금 하는 일

| 프로그램 | 작업 | 시작 | 상태 |
|---|---|---|---|
| — | 배정된 작업 없음 | — | 합성 화면 S3·S1(조건 검색)·S4 공유 로컬 반영 완료. 운영 배포 없음 |

## 대기 중

| 프로그램 | 작업 | 기다리는 것 | 근거 문서 |
|---|---|---|---|
| 주식 분석 | 설치·Next 빌드·로그인·권한 실화면 확인 | `npm install` 승인, 실행 장비 순번 | [인수인계](../../.ai/handoffs/HANDOFF_20261130_STOCK_CLAUDE_DEVSTOCK.md) |
| 주식 분석 | S4 실제 가져오기·발행(`STOCK-S4-IMPORT-PUBLISH-QA`, 맥미니) | 지정 앱 시험 계정·Instagram 시험 계정·게시 공개 범위 확인 | [S4 인계](../../stock-market-dashboard/docs/HANDOFF_S4_DRAFT_SPEC.md) |
| 주식 분석 | `programs` 등록, Vercel `ai-stock-analysis`, `OPENDART_API_KEY` 등록(주인님 직접 입력) | Master 순번·주인님 승인 | [README](../../stock-market-dashboard/README.md#배포) |
| 주식 분석 | 공용 공시 목록 공개(D8), 회원 본인 키 연결, 크롬 확장(D9) | 웹 앱·서버 키 준비 | [계획](../analysis-stock-20261128/PLAN_20261128_STOCK_PROGRAM.md) |

## 최근 완료

| 날짜 | 프로그램·버전 | 한 일 | 배포 |
|---|---|---|---|
| 2026-11-30 | 주식 분석 S4 | `/drafts` 시황 초안 합성 화면 4경로 `fdf1cd4d4`(맥미니 93/93·S4 11/11·64조합). 검수·반영 기록은 [마스터 플랜](../MASTER_DEVELOPMENT_PLAN_20261116.md)의 2026-11-30 주식 항목 | 미배포 |
| 2026-11-30 | 주식 분석 D10 | 「레이더」→「조건 검색」, `/screener` `a09b76f9c`(문서 `dc1928fb1`) | 미배포 |
| 2026-11-30 | 주식 분석 S1 | 조건 화면 앱 이전 `0fc1775c1` | 미배포 |
| 2026-11-30 | 주식 분석 S3 | `/treemap` 업종 트리맵 앱 이전 `458466940` | 미배포 |
| 2026-11-29 | 주식 분석 A2 | 웹 앱 뼈대 고정 30경로 `c188a6c0` | 미배포 |

## 남은 알려진 문제

- (해결) `TreemapView.tsx` 타입 오류 TS2322는 `f3fae0c76`에서 타입 가드로 고쳤다(설치 없는 임시 설정 `tsc --noEmit` 앱 소스 38개 오류 0, 기존 93/93). 고정 커밋 `f3fae0c76`, 검수·반영 기록은 [마스터 플랜](../MASTER_DEVELOPMENT_PLAN_20261116.md)의 2026-11-30 주식 항목. 실제 Next 빌드의 타입 검사는 확인 전이다.
- `/drafts`에서 초안이 거부된 상태로 복사 버튼을 누르면 빈 글을 복사하고 「복사했습니다」가 뜬다(옛 미리보기와 같은 동작). 거부 때 복사 버튼을 끄는 보완을 제안한다.
- `/dashboard` 안내 글이 아직 「화면을 이곳으로 옮기고 있습니다 … 화면 틀만 있고 자료를 불러오지 않습니다」다. 세 화면 이전 뒤의 상태와 맞지 않는다.
- 주식 `buildCardNewsExport`는 `baseDateLabel`·`source`·`sourceLabel`·`disclaimer` 길이를 검사하지 않는다(인스타는 100·100·200·500자 제한). 실제 데이터 단계에서 맞춘다.

## 다음 첫 단계

- Master의 새 배정을 확인한다. 최신 상태는 [마스터 플랜](../MASTER_DEVELOPMENT_PLAN_20261116.md)과 [작업 중 표](../ACTIVE_WORK.md)에서 확인한다.
