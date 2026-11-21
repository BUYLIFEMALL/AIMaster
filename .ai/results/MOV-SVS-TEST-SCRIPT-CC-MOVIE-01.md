# MOV-SVS-TEST-SCRIPT — 결과 (CC-MOVIE-01, 2026-11-21)

- 착수: 주인님 직접 지시 「다음 작업 진행해」 + 상시 지시(배정 없으면 플랜에서 골라 보고 후 진행). Master 착수 보고 msg_01206ee6449f. 근거: RECHECK(5211475f5)에서 발견한 SVS 후보.
- 변경 커밋: **`17e5ef557`** (2파일, +7 −1). 운영 동작 변화 없음 — 다음 SVS 배포(v2.02)에 함께.

## 변경
| 파일 | 차이 |
|---|---|
| `shorts-viral-studio/package.json:10` | `node --test tests/access.test.mjs tests/youtubeData.test.mjs` → `node --test "tests/*.test.mjs"` |
| `shorts-viral-studio/docs/IMPROVEMENTS.md` 맨 아래 | 미배포 대기 기록 6줄 |

## 검수
- 착수 전 `git status --porcelain -- shorts-viral-studio` 미커밋 0.
- 변경 전 `node --test tests/*.test.mjs`(6파일) 55/55.
- 변경 뒤 bash `npm test` 55/55, 윈도우 cmd `npm test` 55/55 (node v26.13.0). 이전 `npm test`는 17/17(2파일)이었음.
- `build`는 `next build`만 — Vercel 빌드에 영향 없음. `KIT/debrand.json`에 package.json·test 줄 규칙 없음 → 포장 영향 없음.

## 하지 않은 것
- 앱 코드·의존성·lock·version·regions·tsc·dev·build·운영·DB·env·배포·push 0. 비용 0.

## 2회차 — Node 20.9 호환 보정 (Master 배정 msg_2f8eb9ff30b8)
- 근거: `node --test` 글롭 인자는 Node 20.10부터, 기본 탐색은 Node 20.9에도 있음(Master가 공식 문서로 확인). Next ^16.4.6 최저 Node 20.9, SVS에 engines/.nvmrc 없음.
- 변경: `package.json:10` `node --test "tests/*.test.mjs"` → `node --test`(인자 없음). `docs/IMPROVEMENTS.md` 같은 항목의 수정·검수 두 줄 갱신.
- 정적 목록: `node_modules`·`.next`·`.git` 제외, `*.test.*`·`*-test.*`·`*_test.*`·`test.*`·`test/` 아래 파일 → `tests/` 6개뿐(access·noticeFiles·promptCopy·relevance·speechEstimate·youtubeData). 범위 6파일 유지.
- 실행: bash `npm test` 55/55, 윈도우 cmd `npm test` 55/55 (node v26.13.0). Node 20.9 실측 없음 — 공식 문서 기준 기대 동작으로 기록.
- 하지 않은 것: Node 설치·전환, 앱 코드, lock, version, regions, build, 배포, push, DB 0. 비용 0.
