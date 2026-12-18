# 드림AI 쇼츠 — 30일 보관 예외 + Gemini 실패 상태 코드 기록 (2026-12-18, Claude-dev / CC-REF-01)

> 주인님 직접 지시(채팅): 「30일 예외랑 오류 코드 기록 묶어서 진행해」, 상황표 「1~7 승인」「10 승인」.
> 상태: 격리 사본 수정·로컬 검사 완료 → 배포 1회 + 운영 DB 0002 적용 + 버전 v1.03 (이 문서 아래 「실행 기록」에 결과).

## 1. 바꾼 것 (`retention-and-gemini-log.patch`, 109줄)
- **보관 예외**: `profiles.retention_exempt = true` 회원(관리자·시험 계정·저장 구독)의 쇼츠 탐색 프로젝트는 30일 자동 삭제에서 뺀다.
  - DB `0002_retention_exempt.sql`: INSERT 직전 트리거 `dream_shorts_vault.project_retention()`(주인 권한, profiles 읽기)가 예외 회원이면 `expires_at = 'infinity'`. 제약 `projects_check`를 「30일 또는 infinity」로 넓힘. 이미 있는 예외 회원 프로젝트도 infinity로 바꿈. 설치 대상 확인이 어긋나면 `SHORTS_VAULT_0002_TARGET`으로 멈춤. 되돌리기 SQL은 파일 맨 아래 주석.
  - 앱 코드의 삭제(`expires_at <= now`)·읽기(`> now`)·RLS(`> now`)는 그대로 — infinity는 지워지지 않고 계속 보인다.
  - `pg`는 infinity를 숫자 Infinity로 읽으므로 `shorts-vault-store.ts`가 `expiresAt: null`로 돌려준다. 계약·화면(`shorts-client`·`shorts-tab-store`·`shorts-work`·`shorts-step-vault`)은 null이면 「기간 제한 없이 보관」으로 표시.
  - 앱 역할은 profiles를 못 읽으므로 판정을 DB 트리거에 두었다(앱 코드에서 예외 이메일·ID를 다루지 않음).
- **오류 코드 기록**: `shorts-gemini-json.ts`가 Gemini 응답이 성공이 아니면 `{"event":"shorts_gemini_http_error","status":<숫자>,"model":"<모델>"}` 한 줄만 `console.warn`. 본문·키·입력은 남기지 않음. 5단계 대본 502(9초)의 실제 원인 확인용.
- 시험: 새 `tests/reference-analysis/shorts-retention-gemini-log.test.ts`(3개). 기존 `admin-shorts-script.test.ts`의 「기록 없음」 시험은 「상태 코드 한 줄만 허용·본문 글자 없음」으로 기대값만 좁힘.

## 2. 로컬 검사 (격리 사본 `D:/PDS/_tmp/REF-DREAM-SHORTS-TIMEOUT-20261218/src`)
- tsc 통과. 쇼츠 시험 12파일 306 통과(격리 PG17 12개는 이 PC에 PostgreSQL 17이 없어 건너뜀 — 0002는 격리 PG 미검증).
- 전체 시험의 실패 6파일은 이번 변경과 무관한 기존 상태: `t169`·`t198`(경로 목록에 `shorts-remake-prompt`가 아직 없음 — 운영 판부터 있던 경로), `p2-5b-*`·`storage-*`(로컬 `.tools/ffmpeg` 없음).
- `AIMASTER_DEMO=1 npm run build` 통과.
- 운영 DB 읽기(변경 전): 제약 `projects_check` = 30일, 표 주인 postgres, profiles RLS 켜짐·강제 아님, 트리거·함수 없음, 프로젝트 3개 모두 예외 계정 것.

## 3. 남은 것·주의
- `t169`·`t198` 경로 목록에 `shorts-remake-prompt` 추가는 그 시험 담당 몫(이번 범위 밖).
- 예외가 나중에 켜진 회원의 기존 프로젝트는 30일 그대로(새로 만드는 것부터 무기한). 예외가 꺼져도 이미 무기한인 프로젝트는 남음 — 필요하면 별도 정리.
- 5단계 재실행은 이 배포 뒤 서버 기록의 `shorts_gemini_http_error` 상태 코드를 보고 원인을 정함.

## 4. 실행 기록
- 2026-12-18 09:2x KST 팀 진행·대기 빌드 0 확인 → 배포 `dpl_MxVTd8kt5UH5SHXUT6JVPLDYkhuM` READY, dream-demo.buylife.xyz 가 이 판(올린 파일 2,741, `tmp/` 는 밖으로 옮겼다가 되돌림). 원복점 `dpl_HicBus3PpzsBo5uhuxh2DQKKZuXb`.
- 운영 DB 0002 적용(--yes, 주인님 「10 승인」): 제약 `projects_check` = 30일 OR infinity, 트리거·함수 `project_retention` 생성, 예외 계정 프로젝트 3/3 infinity.
- `programs.version` dream-ai-demo v1.02 → v1.03(`ver-v103.sql`, 주인님 「1~7 승인」의 5번).
- 화면 확인(ego, 시험 계정): 보관함 목록 3줄 모두 「기간 제한 없이 보관」, 저장 알림 「프로젝트에 저장했어요 · 기간 제한 없이 보관」, 서버 목록 응답 expiresAt null 3건.
- 5단계 대본 재시도 1회(30초·친근하고 재치있는·20~30대 사회초년생 1인 가구): 9초 만에 502. 서버 기록 `{"event":"shorts_gemini_http_error","status":400,"model":"gemini-4-neon"}` → Gemini가 요청 형식을 거절(키·권한 403/한도 429 아님). 같은 키·모델로 3·4단계는 성공. 대본 응답 형식 스키마(800자)는 일반 모양이라 비용 없이는 원인 미확정. 다음: Gemini 400 응답의 오류 이유 코드(error.status·필드 위치)만 기록하도록 한 줄 더 넣어 다음 묶음 배포 때 확인하거나, 쇼츠 모델을 바꿔 1회 시도.
- 남은 일: 화면 상단 안내 「처음 저장한 날부터 30일 보관」 문구는 예외 계정에도 그대로 보임(작은 수정, 다음 묶음).
- 비용: 빌드 1회, Gemini 1회(400 거절이라 과금 없거나 극소), DB 쓰기 2건.
