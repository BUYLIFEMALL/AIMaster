# 인수인계 — 주식 작업 (Claude-devstock, CC-STOCK-01) · 2026-11-30

다음 주식 세션은 이 파일부터 읽는다. 이전 문서 [HANDOFF_20261130_STOCK_CC-STOCK-01.md](HANDOFF_20261130_STOCK_CC-STOCK-01.md)(Claude-substock)는 S1·D10·S4 반영 전 기록이라 「다음 할 일」이 지난 상태다. 주인님 결정 요약(§2)과 작업 방식(§5)은 아래 「작업 방식」의 변경을 빼고 계속 참고한다.

## 1. 세션

| 항목 | 값 |
|---|---|
| 이름 | **Claude-devstock** (Dev PC), 팀 ID `CC-STOCK-01` (주인님 2026-11-30 지정, 주식 관련 작업 담당) |
| 내 단말 | 세션마다 바뀐다. `$ORCA_TERMINAL_HANDLE`로 확인하고 바뀌면 Master에 알린다(11-30: `term_36453cdc-…`) |
| Master | `term_0bf04631-7ae2-4e0d-809c-9ea7f708ae25` (`--on GT1_MEGA`) |
| 맥미니 검수 CX-QA-01 | `term_ab4824dd-7f8e-45f0-a4cc-1496ebef7529` (`--on MacMini`) |
| Dev 보조 테스터 | Codex-devtest `CX-QA-DEV-01` — 주소는 [등록부](../TEAM.md)에서 확인 |

## 2. 반영 상태 (공유 로컬, 운영 배포 없음)

| 단계 | 커밋 | 앱 화면 |
|---|---|---|
| 웹 뼈대 A2 v3 (v1.01) | `c188a6c0b` | `/dashboard`, `/login`, `/setup` |
| S3 업종 트리맵 | `458466940` | `/treemap` |
| S1 조건 화면 → D10 이름 변경 | `0fc1775c1` → `a09b76f9c`·`dc1928fb1` | `/screener` 「조건 검색」 |
| S4 시황 초안 | `fdf1cd4d4` | `/drafts` 「시황 초안」 |

- S4 반영 뒤 앱 트리 `bc82c44f55e0fabfaf63c557fcc14fb14cef728a`. 패치 `ed6cef91…`는 이미 반영됐으므로 **다시 적용하지 않는다**(Master `msg_07a5b8467c4a`).
- 검수: 작성자 S4 11/11·기존 93/93·56조합, 맥미니 93/93·11/11·64조합. 결과 폴더 `.ai/results/STOCK-WEB-PREVIEW-MIGRATION-S4-ISOLATED-CC-STOCK-01/`·`…-S4-MAC-QA-CX-QA-01/`.
- 실제 `npm install`·Next 빌드·라우팅·로그인·권한은 **한 번도 확인하지 않았다.** 실화면 검수는 시험 페이지에서 했다.

## 3. 남은 일

[역할 문서](../../docs/roles/stock.md)의 「대기 중」「남은 알려진 문제」가 기준이다. 모두 Master 배정이나 주인님 승인 뒤 시작한다.

- 맥미니의 S4 송신·수신 기존 근거: 송신 24/24·수신 20/20·합성 미리보기 7장·인스타 운영 v1.77(`msg_c2cabb8ac7ce`). 새 고정 송신 샘플이나 준비 근거가 생기면 Master와 맥에 알린다(본인 계정 정보 제외).
- 관리자 실행요청 `3482b0c9`(STOCK-DATA-D4)는 D6 결정으로 대체됐다고 Master가 기록했다. 다시 요청하지 않는다.

## 4. 문서·정리 상태

- 2026-11-30 갱신: `docs/roles/stock.md`, `stock-market-dashboard/AGENTS.md`·`README.md`, 계획 문서 머리 진행 줄, 이 파일. Master `msg_4374d6120662` 승인으로 이 다섯 경로만 커밋한다(`docs/roles/stock.md`의 Master 인수 문장 포함 확인됨). **push는 보류.**
- `docs/ACTIVE_WORK.md`·`docs/HANDOFF.md`·`.ai/TEAM.md`는 Master 편집 중이라 고치지 않았다. S4 격리 편집 점유는 Master가 해제했다(`msg_4374d6120662`).
- 다음 배정(`msg_4374d6120662`): `fdf1cd4d4` 기준 `TreemapView.tsx` TS2322 한 파일 격리 보완 후보. `/dashboard` 안내 글과 거부 상태 복사는 별도 후보다.
- 미커밋 결과 폴더: `.ai/results/`의 `STOCK-*` 가운데 S1 격리·D10·S4 격리·맥 검수 폴더. 올리기 전에 `git status`로 확인한다.
- 격리 사본: Dev PC `D:/PDS/_tmp/stock-s4-drafts`·`stock-s4-verify`(Master 보존 요청, 반영 뒤 정리 여부는 Master 확인). GT1 `D:/PDS/_tmp/stock-*`는 이전 담당 사본이라 손대지 않았다.

## 5. 작업 방식 (Dev PC에서 달라진 것)

- 격리 사본은 Dev PC 로컬 `D:/PDS/_tmp/<작업명>`(루트 규칙 10.6). 만드는 법은 `git -C //GT1_MEGA/d/AIMaster -c core.autocrlf=false archive <기준> stock-market-dashboard | tar -x -C <사본>` 뒤 사본에서 `git init`, `core.autocrlf=false`.
- 설치 없이 검증: `//GT1_MEGA/d/AIMaster/markdown-studio/node_modules`(esbuild·React·TypeScript, 읽기만). 재사용할 도구는 S4 결과 폴더 `evidence/`의 `s4.test.mjs`·`typecheck.cjs`·`entry.tsx`·`build.cjs`·`serve.cjs`.
- Dev PC에서 `node --test`는 격리 사본에서 실행했다. 독립 검수는 맥미니가 한다.
- 역슬래시가 있는 스크립트는 Bash heredoc 말고 파일 도구로 만든다.
- ego lite의 `page.fill`은 React 날짜 입력의 `onChange`를 부르지 않는다. 원래 값 설정자 + `input` 이벤트나 실제 키 입력으로 바꾼다.
- 표시 원칙: 사실만. 매수·매도 판정·목표가·추천 없음. 개인 시세는 회원 본인 키로 본인 화면에만(D6). OpenDART 키 값은 어디에도 쓰지 않는다.
