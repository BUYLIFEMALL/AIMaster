# WS-V170-QA-HANDOFF-20261129 — v1.70 후보 검수 인수 자료(읽기 전용)

- 작성: claude-subworkspace(Sub PC, [역할: workspace]), 2026-11-29. Master 지시 `msg_be74ee8e7379`.
- 앞 문서: `.ai/results/WS-V170-CANDIDATE-INPUT-20261129.md`(Master 수용, 16경로·blob 16/16).
- 읽기만 했습니다. 제품 수정·DB 초기화·빌드·배포·시험 실행 0. 비용: 없습니다.
- 검수자: Master / 맥미니. **버전 줄(`src/lib/version.ts`)과 영어 오류 문구 2개는 이 검수 입력에 넣지 않습니다.**

## 0. 고정 입력(모든 검수 공통)

| 항목 | 값 |
|---|---|
| 기준(v1.69 운영) 앱 트리 | `8800298baca7f919dfc6b68390c11e4fdc41ed3b`(1,184파일) |
| **검수 입력 앱 트리** | **`529089ee01b1847c69553038a75cef7a5fe946ff`(1,188파일)** |
| `package.json` / `package-lock.json` | `782dd4aa` / `0f5081f5`(v1.69와 같음, 의존성 변경 없음) |
| 사본 만들기(Windows) | `git archive 529089ee01b1847c69553038a75cef7a5fe946ff \| tar -x -C //GT1_MEGA/d/PDS/_tmp/WS-V170-QA` → 그 폴더에서 `npm ci` |
| 사본 만들기(맥미니) | 같은 `git archive` 를 맥 작업 폴더에 풉니다. **`npm ci`는 하지 않고 이미 설치된 의존성만 씁니다**(다운로드·설치 금지, Master `msg_ff6aedb8ff96`) |

작업 폴더(`ai-work-workspace/`)를 그대로 쓰면 다른 세션 미커밋(`docs/IMPROVEMENTS.md` 1줄 등)이 섞일 수 있습니다. 위 사본으로만 검수해 주십시오.

## 1. 최근 본 페이지 독립 검수(WS-MAC-RECENT-PAGES-SPACE-GUARD)

### 1-1. 고정 4경로(검수 입력 트리 안의 blob)

| 경로(`ai-work-workspace/` 기준) | blob | 출처 커밋 |
|---|---|---|
| `src/litpage/web/features/home/library/data.ts` | `b6b4679e0fa9d59619a05e2cfe2b9c6f12e8eac8` | `4e4525af7` + `0ed34ccd9` |
| `src/litpage/web/features/shell/sidebar/Sections.tsx` | `e12299aefc9473f9032eeb537b92f272c48d228d` | `4e4525af7` |
| `tests/integration/recentPagesSpaceGuardDom.test.ts`(새) | `a9e63506ef1ee357a11d955bac09f855d022576d` | `4e4525af7` + `57187701c` |
| `tests/vitest.unit.config.mjs` | `bbca043c571b708595eafbd46897a67451db0c54` | `4e4525af7`(DB 없는 목록에 시험 1줄 추가) |

- 시험이 불러오는 나머지 파일은 v1.69와 같습니다(`web/lib/store/session.ts` `d1252b62`, `web/lib/api.ts` `6f5b8243`, api는 시험 안에서 모의).

### 1-2. 최소 환경

- Node(GT1 v26.13.0 확인) + 이미 설치된 의존성(vitest ^5.0.5, jsdom ^30.1.3 포함). 맥미니에서는 `npm ci` 하지 않습니다.
- **DB·Docker·네트워크·환경변수 필요 없음.** `@vitest-environment jsdom`, 서버 응답(`lib/api.ts`)만 모의하고 응답 순서를 시험이 정합니다. 맥미니에서 돌릴 수 있습니다.
- 실행(사본 폴더에서): `npx vitest run -c tests/vitest.unit.config.mjs integration/recentPagesSpaceGuardDom.test.ts`
- 기대: 7건 통과(맥 작성자 7/7과 같아야 함).
  1. A→B 전환 즉시 A 목록이 사라지고, 늦게 온 A 응답이 B 목록을 덮지 않음
  2. 빠른 A→B→A: 마지막 A 응답만 남음
  3. B 요청이 실패해도 A 목록이 다시 보이지 않음
  4. 같은 워크스페이스 안 새로고침은 기존대로 목록을 바꿈
  5. 저장소에 다른 공간 목록이 남아도 `useCurrentRecents`는 빈 목록
  6. (홈 `useRecentVisits`) A→B 첫 화면부터 A 목록 없음, 늦은 A 응답·B 실패에도 안 보임
  7. (홈) 빠른 A→B→A에서 B 응답이 늦어도 A 목록만 보임
- 독립 검수에서 볼 것(코드 읽기): 전환 직후 첫 그리기에서 이전 공간 목록을 그리는 경로가 남았는지, 응답을 버릴 때 공간 ID 비교 기준이 요청 시점 값인지. 서버 거르기(`handlers.ts` `listRecentPages`)는 범위 밖(바뀌지 않음).

### 1-3. 실행 결과(2026-11-29, Master `msg_d93a5d476439`)

- GT1(Master): 고정 `529089ee`에서 DB 없는 전체 회귀 45파일 **647/647 통과**(이 시험 7건 포함), 타입 검사(레지스트리 생성 후 tsc) 통과. 같은 회귀는 반복하지 않습니다.
- 맥미니: 설치된 의존성에 맞는 Rolldown 네이티브 바인딩(vitest 5가 쓰는 플랫폼별 실행 파일)이 없어 **독립 실행 0**. 설치 금지 조건이라 다시 설치하지 않았습니다. 맥에서 돌리려면 맥용 바인딩 설치 허락이 필요합니다.

## 2. 전체 회귀(무비용 실행 명령)

모두 검수 입력 사본 폴더에서 실행합니다. 유료 API 호출·운영 DB·네트워크 배포는 없습니다.

| 순서 | 명령 | 필요 환경 | 기대(v1.69 기준 + 이번 추가) |
|---|---|---|---|
| 1 | `npm run typecheck` | Node만 | 오류 0 |
| 2 | `npm test` | Node만(DB 없음) | v1.69 634건 + 새 `tests/unit/viewName.test.ts` + 새 `recentPagesSpaceGuardDom` 7건, 실패 0, 처리 안 된 오류(Unhandled) 0 |
| 3 | `npm run test:integration:check` | 아래 DB 가드 | 「[시험 DB 통과] … 판정만 했습니다」, 초기화 0 |
| 4 | `npm run test:integration` | 아래 DB 가드(Windows) | v1.69 1,574 통과/9 건너뜀 + 새 `ancestorDecisionLock.test.ts`, 실패 0 |
| 5 | `npm run build` | **GT1 순번**(로컬, 배포 아님) | 통과 |
| 6 | (저장소 루트에서) `node scripts/apply-source-notice.mjs --check ai-work-workspace` | Node만 | 고지 0 |

- 「고지 0」은 6번으로 따로 판정합니다(Master `msg_ff6aedb8ff96` 정정).
- `ancestorDecisionLock.test.ts`는 Master가 이미 42/42로 수용했습니다. 4번에서는 **전체 회귀의 일부로 함께 돌 뿐 따로 반복하지 않습니다.**
- 맥미니 몫: 1·2·6(DB 없음, 설치된 의존성만). GT1/Windows 몫: 3·4(PostgreSQL, 격리 DB 준비 확인 뒤 배정)·5(build 순번). 두 화면 크기 실제 확인은 브라우저 환경 준비 확인 뒤 배정(Master).
- 후보 트리 `529089ee`는 참조 없는 트리 객체라 오래 두면 `git gc`가 지울 수 있습니다. 지워져도 0장의 방법(`8800298b` + 16경로 HEAD blob)으로 같은 값이 다시 나옵니다.

## 3. 전용 DB 가드(통합 시험 3·4번)

`scripts/test-integration.mjs` + `tests/testDbGuard.mjs`가 시험 전에 막습니다. 통합 시험은 대상 DB의 `aww` 스키마를 지우고 다시 만들기 때문입니다.

- DB: Docker `postgres:17-alpine`, 컨테이너 `aww-pg-test`, `127.0.0.1:55432`(설명: `tests/setup-local-db.mjs` 머리말). **전용 DB를 따로 하나 만듭니다**: `create database aww_<검수자>_v170;`
- 환경변수 세 개가 다 있어야 합니다.
  - `AWW_LOCAL_ADMIN_URL=postgres://<관리계정>:<비번>@127.0.0.1:55432/aww_<검수자>_v170`
  - `AWW_LOCAL_APP_URL=postgres://aww_app:<비번>@127.0.0.1:55432/aww_<검수자>_v170`
  - `AWW_TEST_DB_CLAIM=aww_<검수자>_v170`
- 가드가 거부하는 경우: 주소 둘 중 하나라도 없음, 내 PC(127.0.0.1·localhost·::1)가 아님, 관리·앱 주소의 host·port·DB가 다름, 공용 `aww`·`postgres`·`template*`, 이름이 `aww_` 규칙에 맞지 않음(40자 이하), CLAIM 불일치, 주소에 `?`·`#`, `PGHOST`·`PGPORT`·`PGDATABASE` 같은 `PG*` 환경변수가 남아 있음, 같은 DB를 다른 작업자가 쓰는 중(advisory lock), 이전 실행이 남긴 보조 DB `awwaux_…__*`.
- 직접 `npx vitest`로 통합 시험을 돌리면 실행 토큰이 없어 실패합니다. 반드시 `npm run test:integration`으로만 실행합니다.
- 출력에는 DB 이름과 host:port만 나오고 비밀번호는 나오지 않습니다.

## 4. 375px / 데스크톱 화면 네 사례

- 환경: 검수 입력 사본에서 `npm run dev`(또는 5번 `build` 뒤 `npm start`), **로컬 시험 계정 + 로컬 시험 DB**. 운영 주소·운영 계정은 쓰지 않습니다. 화면 크기 375×812와 1280×800 두 가지.
- 준비 자료: 워크스페이스 2개(A·B), A에 페이지 몇 개를 열어 최근 본 페이지 만들기, 영어 기본 이름(「Table」·「Board」 등)으로 저장된 보기가 있는 데이터베이스 1개(노션 ZIP·CSV 가져오기로 만들거나 시험 자료), 읽기 전용 권한 보기 1개.

| 사례 | 확인 | 375px | 데스크톱 | 관련 커밋 |
|---|---|---|---|---|
| 1. 보기 이름 | 보기 탭·연결 원본 선택·대시보드·자동화 만들기·에이전트 트리거에서 「Table」→「표」, 「Board」→「보드」 등으로 보임. 저장값은 영어 그대로(이름 바꾸기 창의 원래 값 확인) | 탭 줄 넘침·잘림 없음 | 다섯 곳 모두 | `d7a2f92b1` |
| 2. 보기 추가 「+」 | 편집 가능한 보기에서 마우스를 올리지 않아도 보임, 읽기 전용 보기에서는 안 보임, 「N more…」 목록과 새 보기 추가가 됨 | 터치로 「+」 보임·누를 수 있음 | 평시·마우스 올림 | `40bd4fc8d` |
| 3. 새 워크스페이스 기본 이름 | 「워크스페이스 만들기」 창의 기본 이름이 「<이름>의 워크스페이스」처럼 한국어 | 창 잘림 없음 | 창 표시 | `a41e685ba` |
| 4. 최근 본 페이지 전환 | A에서 B로 바꾸면 사이드바와 홈 「최근」에 A 페이지가 한 번도 보이지 않음, B로 바꾼 뒤 다시 A로 오면 A 목록이 돌아옴 | 서랍 메뉴를 열고 전환 | 좌측 사이드바 + 홈 라이브러리 | `4e4525af7`·`0ed34ccd9` |

- 사례 4의 늦은 응답·실패 경우는 화면에서 재현하기 어려우므로 1장 jsdom 시험으로 대신합니다. 화면에서는 한 번도 깜빡이지 않는지만 봅니다(필요하면 개발자 도구 네트워크 속도 늦추기).
- 스크린샷: 사례마다 375·데스크톱 각 1장, 결과 문서 폴더(`.ai/results/<검수ID>/`)에.

## 5. 범위 밖

- 제품 수정, DB 초기화(시험 전용 DB의 시험 실행기 초기화 제외), 운영 빌드·배포, `programs.version` 쓰기.
- `934710277` 영어 오류 문구 2개(`requests.ts:250`·`:259`)와 v1.70 버전 줄.
- 맥미니가 이미 맡은 `4fed66466`.
