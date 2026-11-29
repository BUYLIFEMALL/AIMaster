# 인수인계 — 주식 작업 (Claude-substock, CC-STOCK-01) · 2026-11-30

주인님 지시: 「내일 작업 이어나갈꺼야 커밋,푸시해 그리고 인수인계 파일로 만들어놔」. 다음 세션은 이 파일부터 읽는다.

## 1. 나는 누구인가

| 항목 | 값 |
|---|---|
| 세션 이름 | **Claude-substock** (Sub PC), 팀 ID `CC-STOCK-01`, 커밋 표식 `--as claude-substock-20261128`, `AIMaster-Session: claude-substock-20261128` |
| 담당 | 주식 프로그램만(주인님 「넌 주식 관련 작업만 집중해」) |
| 프로그램 | 폴더 `stock-market-dashboard/`, 공식 이름 **「AI 주식분석 자동화」**, slug `ai-stock-analysis`(D9) |
| Master | `term_0bf04631-7ae2-4e0d-809c-9ea7f708ae25` (GT1_MEGA) |
| 맥미니 검수 CX-QA-01 | `term_e43e1710-f58d-4c97-95d3-eb5ffc11dc68` (MacMini) |
| 내 단말 | 세션마다 바뀐다(최근 `term_626079da-…`). 새 세션이면 `$ORCA_TERMINAL_HANDLE`로 확인하고 Master에 새 주소를 알린다 |

메시지 확인은 `orca orchestration check --terminal "$ORCA_TERMINAL_HANDLE"`로 한다. 보내기는 `orca orchestration send --on GT1_MEGA --to <term> --from "$ORCA_TERMINAL_HANDLE" --type status --subject … --body-file`, 회신은 `orca orchestration reply --id <msg> …`.

## 2. 주인님 결정 (계획 문서 `docs/analysis-stock-20261128/PLAN_20261128_STOCK_PROGRAM.md` §0·§8-8)

- **D1** 순서 S3 → S1 → S4
- **D2** 회원 본인 키만 쓴다
- **D3** 개인 자료는 본인만, 공용 자료는 모두에게
- **D5** 출처 4개 활용
- **D6 부분 공용** — 공용은 OpenDART 공시 목록 하나뿐(운영자 키). 시세·KRX·증권사 자료는 회원 본인 키로 본인 화면에만
- **D7**
  - 카드뉴스 초안은 파일로 저장해 가져오기
  - 개인 시세 기능은 무료 등급
  - 공공데이터 키는 가져다 쓰기
  - 서버가 회원 키로 대신 부르는 방식은 쓰지 않음
- **D8** 「공개해」 — 공용 공시 목록 공개 승인(목록·제목·링크만, 본문·첨부 제외, 출처 「금융감독원 전자공시시스템(DART), 공공누리 제1유형(출처표시)」). 실제 공개는 웹 앱과 서버 키가 생긴 뒤
- **D9**
  - 크롬 확장은 상가·토지 확장 구조를 복사
  - 증권사 보유종목 가져오기는 뺌
  - 회원 PC 보관 기간 1년
  - 이름은 「AI 주식분석 자동화」
- S1 외국인·기관 순매수 조건 제외(`38e1b20fd`). 점수는 「n/4 충족(계산 가능 k개)」
- **OpenDART 키**
  - 주인님 명의로 발급(개인용으로 추정)
  - 캡처에 노출됐지만 주인님이 「그냥 진행해」 — 재발급 없이 그대로 쓴다
  - **키 값은 어디에도 쓰지 않는다**
  - 서버 변수 이름은 `OPENDART_API_KEY`로 예약(Production·Sensitive). 등록은 주식 Vercel 프로젝트가 생긴 뒤
- 표시 원칙: 사실만. 매수·매도 판정·목표가·추천 없음

## 3. 오늘까지 반영된 것 (공용 커밋)

| 커밋 | 내용 |
|---|---|
| `38e1b20fd` | S1 순매수 조건 제외(Mac 93/93) |
| `c188a6c0b` | **웹 앱 뼈대 A2 v3** — 최소 Next 틀(30경로, v1.01). 권한 경계 `src/lib/access.ts`·`programAccess.ts`, 합성 안내 `/dashboard`, 고지 `public/ai.txt`·`robots.txt`. 기존 미리보기·계산·시험은 그대로 |
| `458466940` | **S3 업종 트리맵 화면 `/treemap`** (v4 패치 `49a6639d…`, 4경로 +247, 맥미니 독립 검수 통과, Master `msg_7b76be90a1b2`) |
| `6121f265c` | 위 S3 반영 점유 등록. **해제 커밋은 이 인수인계 커밋과 같이 한다**(§6 참고) |

- 웹 앱은 **아직 설치·빌드·실행한 적이 없다**. `npm install` 승인 전이다.
- 맥미니와 제 검수는 격리 시험 페이지에서 했다.

## 4. 다음 할 일 (순서대로)

1. **S3 반영 결과를 Master에 회신하고 S1 배정을 받는다.**
   - Master 지시는 「v4 반영 결과를 확인한 뒤 S1 기존 순서로」이다.
   - 회신할 것: S3 커밋 `458466940`, blob 4/4(`page.tsx 3a7f9eca9f`·`TreemapView.tsx bcb259ba66`·`treemap.css 1e50516314`·`Sidebar.tsx 0afbd8e374`), `show --check` 통과, 점유 해제 커밋.
2. **S1 조건 레이더 격리 구현**(Master가 대기열에 등록함)
   - 기준은 `458466940`(S3 반영 뒤) 클린 사본이다.
   - 허용 4경로: `src/app/(workspace)/radar/page.tsx` · `src/components/stock/RadarView.tsx` · `src/components/stock/radar.css` · `src/components/layout/Sidebar.tsx`(메뉴 한 줄)
   - 기대값(합성 2026-11-27): SYN-A·B·D `2/4`, SYN-E·C `0/4`, 계산 가능 `4·4·3·4·0`, 조건 5줄(순매수 없음)
   - 설계: `.ai/results/STOCK-WEB-PREVIEW-MIGRATION-DESIGN-CC-STOCK-01/RESULT.md` §1 S1 열
   - 제출할 것: 합성 사례, 빈 상태, 4경로 지문. 검수는 맥미니와 Master
3. **S4 시황 초안 이전** — S1 반영 뒤에 한다.
   - 계약 대조는 끝났다(`.ai/results/STOCK-S4-NEXT-DRAFT-CONTRACT-READ-CC-STOCK-01/RESULT.md`). 초안 파일은 4,447바이트, SHA `fe33da2c…`, 인스타 v1.77과 일치한다.
   - 후속 기록 항목: 인스타에만 있는 네 칸 길이 제한(`baseDateLabel`·`source` 100, `sourceLabel` 200, `disclaimer` 500)을 실제 데이터 단계에서 내보내기에도 맞춘다.
4. 그 뒤(승인 필요)
   - `npm install` → 빌드·실화면 검수
   - `programs` 등록(DB) — 없으면 관리자도 `not_found`로 막힘
   - Vercel 프로젝트 `ai-stock-analysis` 생성 + `OPENDART_API_KEY` 등록(주인님 직접 입력)
   - 공용 공시 공개, D9 크롬 확장

## 5. 작업 방식 (꼭 지킬 것)

- **격리 사본은 기준 blob 그대로 만든다.**
  - `git -c core.autocrlf=false archive <기준> stock-market-dashboard | tar -x -C \\GT1_MEGA\d\PDS\_tmp\<작업명>`
  - 사본에서 `git init`, `core.autocrlf=false`를 설정하고, 후보 파일은 LF로 쓴다.
  - Sub 작업 파일(autocrlf=true, CRLF 섞임)을 바이트 복사해 만든 패치는 맥미니·Master 클린 기준에서 실패했다(A2 v2 교훈).
- **엄격 적용 확인**: 같은 기준에서 새로 꺼낸 별도 사본에 `git apply --check` → `git apply` → blob 대조 → `git diff --cached --check`. 끝나면 그 사본은 지운다.
- **공용 반영 순서**
  1. `safe-commit.mjs --begin docs/ACTIVE_WORK.md`로 내 줄만 「지금 점유」로 바꿔 커밋한다.
  2. `git apply` 후 LF blob을 대조한다.
  3. `node scripts/commit-paths.mjs "<msg>" <경로들> --as claude-substock-20261128`로 커밋한다.
  4. 「지금 점유: 없음」으로 해제한다.
- **공용 Git 잠금**(`.git/index.lock`)은 절대 건드리지 않는다. Master가 「잠금이 보이면 시작하지 말라」고 하면 준비만 한다.
- 공용 `git diff`는 낡은 스테이징과 비교하므로 `git diff HEAD`로 본다.
- **설치 없는 실화면 재현**
  - `markdown-studio/node_modules`의 esbuild 0.25.12·React 19.3.0을 읽기만 해서, 컴포넌트 + `globals.css` + 앱 틀을 묶은 시험 페이지를 만든다.
  - 빌드 스크립트는 로컬 scratchpad에서 실행하고, 경로는 `path.resolve`로 준다. `//`로 시작하는 경로는 esbuild가 외부로 오해한다.
  - ego lite에서 연다. **`Emulation.setFocusEmulationEnabled`를 켜야** focus 이벤트가 온다.
  - 화면 높이를 여러 개(700~1100)로 돌려야 스크롤바 경계 회귀가 보인다.
  - 예시: `\\GT1_MEGA\d\PDS\_tmp\stock-s3-treemap-harness`, `.ai/results/STOCK-WEB-PREVIEW-MIGRATION-S3-ISOLATED-CC-STOCK-01/v4-browser-evidence/probe.mjs`
- 시험(`node --test`) 실행은 맥미니 몫이다. 화면에 보이는 문장은 모두 한국어로 쓰고, 끝에 「비용: 없습니다」를 붙인다.

## 6. 남아 있는 격리 사본·결과 (`\\GT1_MEGA\d\PDS\_tmp`)

| 사본 | 상태 |
|---|---|
| `stock-web-scaffold`, `stock-web-scaffold-v3` | A2 v1~v3 격리본. A2 반영 끝 → 정리해도 됨(내 사본) |
| `stock-s3-treemap` | S3 v1~v4 격리본(`82e27d5` = 반영본). 정리해도 됨 |
| `stock-s3-treemap-harness` | 시험 페이지(v3·v4). S1 재현에 다시 쓸 수 있음 |

결과 폴더 `.ai/results/STOCK-*-CC-STOCK-01/`(WEB-SCAFFOLD-PREFLIGHT·WEB-SCAFFOLD-LOCAL-CANDIDATE·WEB-PREVIEW-MIGRATION-DESIGN·S4-NEXT-DRAFT-CONTRACT-READ·WEB-PREVIEW-MIGRATION-S3-ISOLATED)는 이 인수인계와 함께 커밋한다.
