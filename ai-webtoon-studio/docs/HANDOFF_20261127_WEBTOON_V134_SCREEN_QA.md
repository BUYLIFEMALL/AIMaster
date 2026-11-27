# 인수인계 — 웹툰 미배포 3건 격리 화면 검수 (2026-11-27, Claude-sns `CC-SNS-01`)

- 배정: Codex-master `msg_47608e14981d`(등록 `2b3893c9b`). 범위는 고정 트리 `ai-webtoon-studio` = `7dea86d5004313661ec9d9abb106788926e3a7fc`의 **세 건만** 격리 로컬 화면 검수.
- 금지(범위 밖): 외부 생성·인스타 API/게시·운영 로그인·공용 스크립트/사본 변경·제품 코드·빌드·배포. 문서는 이 폴더 `docs/IMPROVEMENTS.md`·이 문서·증거 폴더만.
- 중단 사유: 주인님 지시 「지금까지 작업 커밋하고 인수인계 문서 만들어놔」(2026-11-27 18:4x). **화면 검수는 아직 시작 전**이며, 검수 환경 준비 단계에서 멈춤.
- 현재 상태: 제품 코드 변경 0 · 개발 서버·가짜 서버 모두 꺼짐 · 외부 요청 0(가짜 서버 요청 기록도 0건 — 앱이 그 전에 멈춤) · 비용 0.

## 1. 검수 대상 세 건 (모두 v1.34 뒤 미배포, 시험만 통과·화면 미확인)
| 커밋 | 내용 | 화면에서 볼 것 | 외부로 나가지 않게 하는 방법 |
|---|---|---|---|
| `0a4a5b12b` | 설정 창 모델 선택 실제 적용 | ① 글 생성 시 `/api/ai/text` 요청 본문에 고른 `model`이 실림 ② 「무료 대체 렌더러」 선택 시 안내 문구(pollinations.ai 전달) 표시 | 가짜 서버의 `user_api_keys`가 빈 값 → 서버가 키 없음(400)으로 끝나 Gemini 호출 없음. **무료 렌더러로 실제 그림 생성은 하지 않음**(외부 서비스 호출이라 범위 밖 — 시험 `tests/aiModels.test.mjs`로만) |
| `37d862dc6` | 브라우저 저장 실패 안내 띠 | 저장 실패 시 맨 위 `role="alert"`·`data-save-failed` 띠와 「지금 내려받기」, 다음 저장 성공 시 사라짐 | 페이지 안에서 `localStorage.setItem`을 일부러 실패하게 바꿔 흉내(가득 찬 실제 저장소는 만들지 않음) |
| `da94db490` | 설정 창 인스타 연결 상태 한 줄 | `data-insta-status` = ok(「연결됨 · @…」) / warn(만료·미연결 + 「INSTA에서 연결하기」) | 가짜 서버 `insta_accounts` 상태를 `/__qa/state?insta=ok|expired|none`으로 바꿈. 인스타 API는 부르지 않음(연결 상태 읽기만) |

## 2. 준비해 둔 것
- **가짜 Supabase 서버**: `docs/evidence/qa-20261127/mock-supabase-qa1127.mjs`(sha256 앞 16자 `21bffd4cd6a9655b`). `127.0.0.1:54399` 전용. `auth/v1/user`·`rest/v1/<표>`에 고정 응답, 받은 요청을 `QA_MOCK_LOG`(기본 `./mock-requests.jsonl`, **저장소 밖 경로 권장**)에 한 줄씩 기록.
  - 응답: profiles(일반 회원·핸드폰 있음), programs(FREE 배지 → 권한 통과), subscriptions·user_program_access·notices·user_api_keys·member_platform_accounts·integration_catalog = 빈 값, insta_accounts = 상태별 1행/없음.
  - 가짜 회원 id `00000000-0000-4000-8000-0000000000aa`, 메일 `qa-mock@example.invalid`, 토큰 값 `mock-token-not-real` — 모두 실제 값 아님.
- **격리 앱 사본**(저장소 밖, 재부팅·정리로 지워질 수 있음): `C:\Users\Administrator\AppData\Local\Temp\claude\79d92c8f8cffe9a2\8d227894-aa30-4e71-b343-0493fbae22d8\scratchpad\webtoon-qa-20261127\app` — `git archive 7dea86d5…`로 푼 것(`.env*` 없음 확인) + `node_modules`를 원본에서 **복사**(460MB, 연결 아님). 사라졌으면 아래 3절 1~2로 다시 만든다.

## 3. 이어서 할 순서 (다음 담당)
1. 사본 만들기: `git archive --format=tar 7dea86d5004313661ec9d9abb106788926e3a7fc | tar -x -C <저장소 밖 빈 폴더>/app` → `robocopy D:\AIMaster\ai-webtoon-studio\node_modules <…>\app\node_modules /E /MT:16`.
   - **연결 폴더(junction)는 쓰지 않는다** — Turbopack은 「작업 폴더 밖 파일」로 거부, webpack은 C:→D: 드라이브 차이로 `./D:/…/app-next-dev.js` 경로 오류(500)가 났다(2026-11-27 실측).
2. 가짜 서버: `QA_MOCK_LOG=<저장소 밖>/mock-requests.jsonl node docs/evidence/qa-20261127/mock-supabase-qa1127.mjs`(백그라운드).
3. 개발 서버(접속값은 **명령에만**, `.env*` 파일에 쓰지 않음): `NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=mock-publishable-not-real SUPABASE_SECRET_KEY=mock-secret-not-real NEXT_PUBLIC_MAIN_SITE_URL=http://127.0.0.1:54399/main node node_modules/next/dist/bin/next dev -p 3917 -H 127.0.0.1`
   - Next 16.4.2가 「보안 취약점 — 업그레이드 권고」를 띄우고 **첫 실행은 종료 코드 1로 멈춘다. 같은 명령을 한 번 더 실행하면 계속된다.** 업그레이드(`next upgrade --agent=security`)는 의존성 변경이라 이번 범위 밖 — 실행하지 않고 Master에 보고만(아래 5절).
   - 사본 node_modules를 복사로 바꾼 뒤에는 Turbopack(기본)으로 다시 시도. 안 되면 `--webpack`.
4. ego lite 작업 공간 하나에서: `page.cdp("Network.enable")` → `Network.setBlockedURLs`로 `*buylife.xyz*`(레이아웃의 저장공간 위젯 스크립트)·`*pollinations.ai*`·`*googleapis.com*`·`*facebook.com*`·`*instagram.com*` 차단 → `Network.setCookie`로 `127.0.0.1`에 `sb-127-auth-token` = `base64-` + base64url(세션 JSON: access_token·refresh_token 가짜, `expires_at` 하루 뒤, user = 위 가짜 회원) → `http://127.0.0.1:3917/` 열기.
5. 세 건 확인 → 캡처를 저장소 밖에 저장하고 sha256 기록 → 가짜 서버 요청 기록에서 외부 호출 0·`/api/ai/text` 본문의 model 확인.
6. `docs/IMPROVEMENTS.md` 맨 위 세 「미배포 대기」 줄에 「화면 확인(격리·가짜 서버): 됨/안 됨·증거」 덧붙이기 → `node scripts/commit-paths.mjs` → 점유 해제 줄 → Codex-master `msg_47608e14981d`에 답장.
7. 끝나면 `task.finish({ keep: [] })`, 개발 서버·가짜 서버 종료.

## 4. 미검수로 남을 항목 (이 방식으로는 확인 불가)
- 실제 Gemini 글 생성 결과(서버의 허용 목록은 시험 `aiModels.test.mjs`로만), 무료 렌더러 실제 그림, 실제 인스타 계정 연결·만료, 브라우저의 실제 가득 찬 저장소, 운영 로그인·권한.

## 5. 보고할 것
- Next 16.4.2 보안 업그레이드 권고가 떴다(안내 주소 `registry.npmjs.org/-/npm/v1/security/advisories/bulk`). 운영 빌드에도 같은 판이면 배포 묶음 전에 Master·주인님 판단 필요 — 이번엔 실행 안 함.
- 근거: 배정 `msg_47608e14981d`, 앞선 읽기 확인 회신 `msg_e1a864be8e7f`.
