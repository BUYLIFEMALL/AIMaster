# 블로그 담당 인수인계 — Claude-subblog (CC-BLOG-01) · 2026-11-30

주인님 지시(「내일 작업 이어나갈꺼야 커밋, 푸시해 그리고 인수인계 파일로 만들어놔」)로 쓴 이어받기 문서입니다. 다음 세션은 이 문서를 먼저 읽고 시작합니다.

## 0. 나는 누구인가

- 이름: **Claude-subblog**, 팀 ID `CC-BLOG-01`. Sub PC에서 블로그 관련 작업 전체를 맡습니다(주인님 지정, 2026-11-30 전체 공지 완료).
- 담당 앱: `ai-auto-blog`, `tistory-auto-blog`, `naver-blog-agent`, `naver-blog-seo-studio`, `blog-keyword`, `wp-blogger-auto`, `naver-cafe-poster`, `naver-blog-allinone`, `blog-workroom`, `blog-content-maker`, `blog-neighbor-care` 등
- 마지막 터미널 주소: `term_8b74fe52-c29e-488b-a436-6cafa54a4669`
  - 세션을 다시 시작할 때마다 바뀝니다. 시작하면 `$env:ORCA_TERMINAL_HANDLE`를 확인하고, 바뀌었으면 Master에게 새 주소를 알립니다. 역할 문서 `docs/roles/blog.md`의 현재 담당 줄도 고칩니다.
- Master: Codex-master `term_0bf04631-7ae2-4e0d-809c-9ea7f708ae25` (GT1_MEGA)
- 맥미니 검수 담당 Codex-mactest(CX-QA-01)의 예전 주소 `term_e43e1710…`는 꺼져 있습니다. 맥미니 검수는 Master에게 배정을 부탁합니다.
- 작업 시작 때: `orca orchestration check --terminal $env:ORCA_TERMINAL_HANDLE`, `node scripts/dev-requests.mjs list --role blog`, `asks`(개발 문서 관리 운영 지침, `docs/guidelines/DEVELOPMENT.md`)

## 1. 오늘 한 일 (2026-11-29~30)

| 일 | 결과 | 근거 |
|---|---|---|
| 티스토리 Perplexity 기본 수집 Agent 전환 + 완료 상태만 통과 | **공유 반영 완료·미배포** `d5c465b71`(5경로, 앱 트리 605eae03). 맥 반례 3/3·ZIP 302/302, 공유 사본 65/65·347/347 | `.ai/results/BLOG-PPLX-DEFAULT-AGENT-TISTORY-ISOLATED-CC-BLOG-01/`, 개선 기록 `dc83a4ddc` |
| 블로그 에이전트 v2.33 완료 상태만 통과 격리 후보 | **제출함** `9246597`(2경로 +36/−1, 앱 트리 6e24ffd3). 초점 17/17, 기준판이면 새 시험만 실패 | `.ai/results/BLOG-AGENT-V233-COMPLETED-ONLY-CC-BLOG-01/` `0d16496a6`(맥 재현 ZIP 포함) |
| wp-blogger-auto Agent 전환 격리 후보 | 제출함 `81c8dbd`, 97/97. **완료 상태 검사 없음(보완 필요)** | `.ai/results/BLOG-PPLX-DEFAULT-AGENT-WP-ISOLATED-CC-BLOG-01/` |
| naver-cafe-poster 수동 수집 Agent 전환 격리 후보 | 제출함 `ba8e25e`, 14/14. 예약 수집은 주인님 결정으로 Sonar 유지. **완료 상태 검사 없음(보완 필요)** | `.ai/results/BLOG-PPLX-DEFAULT-AGENT-CAFE-ISOLATED-CC-BLOG-01/` |
| 같은 결함 6곳 영향표 | 에이전트(운영 v2.33)·키워드(운영 v1.14)·SEO(운영 v2.31)는 운영 영향 가능. 키워드·SEO는 **끊긴 답변(incomplete)도 통과** | 티스토리 결과 폴더 RESULT.md 8~9절 |
| 누락 이미지 안내 합성 검수 자료 | 결과 유지(Master) | `cf6e1d874` |
| 역할 문서·전체 공지 | `docs/roles/blog.md` 갱신(`38f63e675`·`a5d997f4c`), 전체 공지 6곳 전달 | — |

## 2. 남은 작업 (내일 이어서)

| 순번 | 작업 | 상태 | 담당 | 다음 첫 단계 |
|---|---|---|---|---|
| 1 | 블로그 에이전트 v2.33 보완 후보 맥 검수 | Master에게 배정 요청함(`msg_4f7d9682d30b`, Master 터미널 입력 대기로 큐에 있음) | Master·맥미니 | 메시지 확인 → 검수 결과 오면 공유 반영 지시 대기 |
| 2 | 키워드·SEO 보완(같은 collector blob `61abf69a`) | Master에게 작업 지시 요청함 | Master | 배정 오면 격리 후보(incomplete + completed만 통과, 두 앱 같은 변경) |
| 3 | ai-auto-blog(공유 `488a40dda` 미배포)·wp·카페 보완 | Master에게 작업 지시 요청함 | Master | 배정 오면 각 격리 보완(티스토리 `e4687f6` 방식) |
| 4 | 공용 배포 대기표 티스토리 줄 갱신 | 보류. `docs/PENDING_DEPLOYS.md` 작업 파일에 다른 세션의 미커밋 변경(mall-builder 줄 추가·music 2줄 삭제)이 있음 | 블로그 | 그 변경이 커밋되면 기존 티스토리 행(83줄 부근)에 `d5c465b71`과 검수 근거 한 줄만 갱신. Master 승인됨(`msg_95f429919bfe`) |
| 5 | v2.33 실계정 검수 C안(3회, 최대 약 $0.05 승인) | 멈춤. 실행요청 `4cd75b2d-8271-4476-81f6-129b130786f8` 「OpenAI 단독 시험 설정 준비」 | 주인님 → 맥미니 | 주인님이 시험 계정 API 설정에서 정리 키를 OpenAI만 남겼다고 하시면 Master에게 알림 → 맥미니가 비용 0 준비 확인 → 충족 시 3회. 키 삭제·Opus·실발행은 범위 밖 |
| 6 | 회원 Perplexity 키 재확인 | 401(키 무효) | 회원 | 재등록 알림 뒤 모델 목록 조회 1회만(다른 키 삭제·원문 공유·대체 호출 금지) |
| 7 | ai-auto-blog·티스토리 배포 | 미배포 | Master | 다음 배포 때 버전 +0.01, 배포 뒤 실계정 기본 수집 1회 |
| 8 | 블로그 앱 미배포 묶음 | 11개 앱 대기 | Master | 배포 순서 결정 |
| 9 | 공용 설정 이름 「현재 방식(Sonar Pro, 기본)」 변경 | 보류(공용 사본 7곳) | 블로그 | 모든 앱 Agent 전환·보완 뒤 함께 |
| 10 | 격리·검수 폴더 정리 | 보존 중 | 블로그 | 검수 끝난 뒤 내 것만 삭제(아래 4절) |

## 3. 주인님께 남은 조치

1. 시험 계정 API 설정(`https://www.buylife.xyz/api-settings`, Sub ego lite에 시험 계정으로 열어 두고 제어를 넘김, task space 18)에서 정리용 AI 키를 **OpenAI만** 남기고, 뺀 키는 보관해 주세요. 끝나면 알려 주세요(5번).
2. 회원 Perplexity 키 재등록 여부를 알려 주세요(6번).

## 4. 격리 사본 (모두 본인 것, `\\GT1_MEGA\d\PDS\_tmp\`)

| 폴더 | 내용 | 정리 조건 |
|---|---|---|
| `BLOG-PPLX-DEFAULT-AGENT-TISTORY-ISOLATED` | 티스토리 후보 `3298038`·v2 `e4687f6`(갈래 `v2-completed-only`), 참고용 `naver-blog-seo-studio/`·`scripts/`, `typescript` 복사본 | 공유 반영 끝, Master 확인 뒤 삭제 가능 |
| `BLOG-PPLX-DEFAULT-AGENT-WP-ISOLATED` | wp 후보 `81c8dbd`, QA 해석 도우미 `_qa/shared-resolve.mjs` | 보완·검수 끝난 뒤 |
| `BLOG-PPLX-DEFAULT-AGENT-CAFE-ISOLATED` | 카페 후보 `ba8e25e` | 보완·검수 끝난 뒤 |
| `BLOG-AGENT-V233-COMPLETED-ONLY` | 에이전트 후보 `9246597` | 맥 검수·반영 끝난 뒤 |
| `blog-auto-image-missing-notice-qa-20261129` | 누락 이미지 합성 검수 자료 | 맥 확인 끝난 뒤 |

다른 사본 `agent-pplx-cap`·`tistory-img`(예전 인수인계가 보존 지정)은 건드리지 않습니다.

## 5. 작업 방법 메모 (이번에 배운 것)

- **격리 사본은 줄바꿈을 바꾸지 않고 꺼냅니다**: `git -c core.autocrlf=false archive <커밋> <앱>`. 그냥 꺼내면 CRLF로 바뀌어 앱 트리가 달라집니다.
- **시험 실행**: `NODE_PATH='//GT1_MEGA/d/AIMaster/<앱>/node_modules'`(슬래시로), jsdom은 `AIMASTER_JSDOM_PATH='//GT1_MEGA/d/AIMaster/ai-work-workspace/node_modules/jsdom'`.
  - ESM/tsx 시험(wp-blogger-auto)은 `module.registerHooks` 해석 도우미 + `NODE_PATH`를 씁니다(4절 wp 폴더 `_qa`).
  - 격리 사본에 옆 폴더가 없어 실패하는 시험은 기준판에서도 같은지 먼저 비교합니다.
- **Git Bash는 `/`로 시작하는 인자를 Windows 경로로 바꿉니다**. `git grep "/v1/agent"`처럼 쓰지 말고 앞의 `/`를 빼세요.
- **맥 검수용 자료는 처음부터 정확 소스 ZIP + 조립 지침**을 함께 냅니다. 맥미니 저장소에는 격리 커밋이 없습니다. 빈 폴더에서 앱 트리가 재현되는지 확인하고 제출합니다.
- **safe-commit 안전 장치**: 최근 커밋이 넣은 줄을 지우면 막습니다(본인 줄이어도). `SHA256SUMS` 같은 목록은 기존 줄을 두고 새 줄을 덧붙입니다.
- **공유 문서에 다른 세션의 미커밋 변경이 있으면 손대지 않고** Master에게 알립니다(`git diff HEAD -- <파일>`로 확인. 스테이징 정보가 옛 판으로 남아 있어 `git diff`만으로는 판단하면 안 됩니다).
- `.git/index.lock`이 오래 남아 있습니다. 지우지 않습니다(루트 CLAUDE.md).
- 커밋: 제품 경로는 `node scripts/commit-paths.mjs "<msg>" <경로들> --as claude-subblog`, 공용 문서는 `node scripts/safe-commit.mjs --begin <파일> --as claude-subblog` 뒤 `node scripts/safe-commit.mjs "<msg>" <파일들> --mine --as claude-subblog`. 작성자 환경변수는 `Claude Code <noreply@anthropic.com>`이고, 메시지 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`를 붙입니다.
- 점유 기록 `.ai/FILE_OWNERSHIP.md`에 이번 작업 등록·해제 줄을 덧붙였습니다(`BLOG-AGENT-V233-COMPLETED-ONLY`·`BLOG-PPLX-DEFAULT-AGENT-TISTORY-APPLY` 등). 이 파일은 여러 세션이 같이 쓰는 공용 파일이고 다른 세션의 미커밋 줄이 섞여 있어서 따로 커밋하지 않았습니다. Master가 함께 커밋합니다.

## 6. 하지 않은 것 (범위 밖 유지)

실제 API 호출, 빌드, 배포, 운영 DB 쓰기, 회원 키 접근, 키 삭제는 모두 0입니다. 비용은 0입니다.

## 7. 최신 갱신 (2026-11-30 03시, 위 2절 표보다 우선)

Master 답 `msg_72589d479e3a`:

- **1번(에이전트 v2.33 후보 `9246597`)**: Master가 고정본을 확인한 뒤 맥미니 기존 담당에게 넘깁니다. 검수 결과가 오면 공유 반영 지시를 기다립니다.
- **2번(키워드·SEO 보완) — 내일 첫 작업으로 배정됨.** 1차는 이 두 앱만 합니다.
  1. 지금 배포된 판과 파일 기준부터 읽기로 대조합니다. 근거는 `PENDING_DEPLOYS` 77·84줄, 맞추기 커밋 `b8d282ea2`·`105dd74eb`, collector blob `61abf69a`입니다.
  2. 두 앱의 격리 후보를 만듭니다. `incomplete` 끊김 안내와 `completed`만 통과를 넣고, 두 앱에 같은 변경을 합니다.
  3. 합성 반례(진행 중·상태 누락·미지원·끊김)에서 저장·재호출 0을 확인합니다.
  4. 맥 재현용 정확 소스 ZIP과 조립 지침을 함께 제출합니다.
  5. 실호출·빌드·운영·공용 소스 반영은 하지 않습니다.
- **3번(ai-auto-blog·wp·카페)**: 2번 제출 뒤 각 앱의 기존 기준과 차이를 먼저 보고합니다. 수정은 그 뒤 지시를 받고 합니다.
