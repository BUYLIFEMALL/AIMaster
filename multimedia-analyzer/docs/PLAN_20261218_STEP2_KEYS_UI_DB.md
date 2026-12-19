# 멀티미디어 분석 자동화 — 2단계 개발 플랜: 키 공용화 · 화면 틀 · DB (2026-12-18)

Claude-dev `CC-REF-01`. 1단계(뼈대·권한) 인계: `docs/HANDOFF_20261218_STEP1.md`. **플랜 — 승인 전 코드 수정 없음.**

## 1. 키 저장을 AIMaster 공용 키로
| 지금(드림) | 바꾼 뒤 |
|---|---|
| 자체 암호화 표 `dream_gemini_credentials`(키 + 모델 + 시험 결과 + 버전) | **키 값 = 공용 `user_api_keys`**(회원 본인 줄만). 한 번 등록하면 다른 AIMaster 프로그램도 같은 키 사용 |
| 키 없으면 운영자 환경변수 키로 대체(`DREAM_REFERENCE_GEMINI_API_KEY` 등) | **대체 없음**(최상위 규칙). 키 없으면 「API키등록·플랫폼연동에서 본인 키를 등록해 주세요」 안내 |
| 공급자: Gemini·YouTube·OpenAI·Anthropic·fal·Replicate·BFL·BytePlus | Gemini(`gemini`)·YouTube(`youtube_api_key`)·OpenAI(`openai`)·Anthropic(`anthropic`)·fal(`fal`)·Replicate(`replicate`) — 공용 표에 이미 있는 이름. **BFL·BytePlus는 뺌**(공용 표에 없음, 기본 생성 모델 3종은 fal·Replicate·OpenAI) |
| 버전 = 저장 횟수 | 버전 = 공용 키 줄의 `updated_at`(실행 중 키가 바뀌면 결과를 버리는 기존 안전장치 유지) |
- 모델 선택·마지막 연결 시험 결과·기본 생성 모델처럼 **키가 아닌 설정**은 새 표 `multimedia_settings.member_settings`(회원별 1줄)에 둔다.
- 기존 저장소 함수 모양(`open`·`metadata`·`write`·`whileCurrent`)은 그대로 두고 안쪽만 바꿔, 세 기능 코드는 거의 손대지 않는다.

## 2. 새 화면 틀
- 주소: `/`(첫 화면 = 세 기능 소개 카드) · `/image` · `/audio` · `/shorts` · `/settings`(API키등록·플랫폼연동) · `/guide`(사용매뉴얼). API 주소는 지금 그대로(`/api/admin/...`).
- 상단: 로고·이름「멀티미디어 분석 자동화」·버전, 탭 5개(스크린샷 빨간 상자와 같은 순서), 오른쪽 로그인 메일·로그아웃, 「← 다른 프로그램 보기」(→ www.buylife.xyz/programs). 767px 이하는 ☰ 접는 메뉴.
- 테마: 드림의 진한 보라 다크 그대로(세 기능 화면과 같은 배경 — 한 프로그램 안 단일 테마 규칙).
- 사용매뉴얼: 매뉴얼 지침의 4단계 시각 카드(키 등록 → 이미지 → 오디오 → 영상) + 팁·주의 배너 + 자주 묻는 질문.
- 저장공간 위젯 한 줄(`storage-widget.js`).
- 뺄 것: 작업실 연결(이미지 장면 후보 등록, 오디오 「작업실로 돌아가기」), 공개 게시 관련 모듈(필요한 함수 2개만 떼어 옮김), 드림 관리 허브에 기대는 옛 시험 6개(새 화면 기준 시험으로 교체).

## 3. DB (운영 공용 DB — SQL 파일만 쓰고, 적용은 실행 직전 승인)
| 새 스키마 | 표 | 출처 |
|---|---|---|
| `multimedia_style` | records · media · requests · originals | 드림 style-dna 0001~0007을 하나로 |
| `multimedia_audio` | uploads · chunks | 드림 admin-audio-uploads 0001 |
| `multimedia_shorts` | projects · prompt_sets · requests | 드림 admin-shorts-vault 0001~0002(보관 예외 트리거 포함) |
| `multimedia_settings` | member_settings | 새로(위 1번) |
- 접속: 앱 전용 DB 계정 1개(`multimedia_app`)가 이 4개 스키마만 읽고 쓰게 권한을 묶는다. 기능별 DB 주소 5개 → 하나(`MULTIMEDIA_DB_URL`).
- 30일 정리: 생성일 기준 30일 자동 삭제, `profiles.retention_exempt` 회원(관리자·시험·저장 구독)은 제외.
- 검수: Codex-classtest 격리 PG17에서 설치·되돌리기·권한 확인.

## 4. 순서와 검증
1. 키 공용화(1번) → 저장소 시험 새로(합성 값) → tsc·전체 시험
2. 화면 틀(2번) → 이 PC 개발 서버 + ego로 화면·모바일 폭 확인
3. DB SQL(3번) → 격리 검수
4. AGENTS.md·README.md·프로그램 비교표 카드
5. 승인 묶음 요청: DB 적용 1회 · DB 계정 비밀번호를 Vercel 환경변수에 넣기 · Vercel 새 프로젝트·도메인 · 첫 배포 · `programs` 등록(v1.01·요금제 3단계·설명)

## 5. 비용
- 1~4단계: 없음(이 PC에서 시험).
- 5단계: Vercel 빌드 1~2회, 운영 DB 쓰기(설치 SQL 1회 + programs 등록 1회). 실제 분석 확인은 시험 계정 본인 키로 가장 저렴한 Gemini 모델 기능당 1회(실행 직전 승인).

## 6. 결정 받을 것
- BFL·BytePlus 이미지 생성 공급자를 빼는 것(공용 키 표에 없음).
- DB 접속 방식: 앱 전용 DB 계정 1개 + 비밀번호를 Vercel 환경변수로(비밀번호 입력은 주인님 또는 지정 세션).
- 페이지 주소를 `/image`·`/audio`·`/shorts`·`/settings`·`/guide`로 바꾸는 것(드림은 `/admin/...`).

## 7. 주인님 결정 (2026-12-18)
- BFL·BytePlus 이미지 생성 공급자: **뺌**(「빼」). 생성 공급자는 fal·Replicate·OpenAI 3곳.
- DB: **AIMaster 통합 DB 안**에 새 스키마 4개, 접속은 이 프로그램 **전용 DB 계정 1개**(질문 창 + 「db는 통합db에서 진행해」). 별도 DB 프로젝트 없음.
- 페이지 주소: **짧은 주소**(/image·/audio·/shorts·/settings·/guide).
- 회원별 계정·키·데이터(「각각의 사용자는 본인 계정과 api를 등록해서 사용하는것이고 생성된 데이터는 계정별로 각각 관리」): 키는 회원 본인 `user_api_keys` 줄만(운영자·다른 회원 키 대체 없음), 모든 저장 표에 `owner_id`(로그인 확인된 회원 id)를 두고 모든 읽기·쓰기·삭제를 owner 조건으로, 보관함 목록은 본인 것만, 30일 정리는 회원별(보관 예외 회원 제외). DB 쪽에도 RLS 소유자 정책을 둔다.
