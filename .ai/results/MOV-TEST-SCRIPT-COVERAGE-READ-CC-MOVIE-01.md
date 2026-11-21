# MOV-TEST-SCRIPT-COVERAGE-READ — 결과 (CC-MOVIE-01, 2026-11-22)

- 배정: Master msg_0f764ea95b1e. 읽기 전용 — 시험 실행·설치·제품/문서 편집·빌드·배포·DB/env/key·push 0. 비용 0.

## 대조 결과
| 항목 | youtube-viral-studio | shots | video-to-gif |
|---|---|---|---|
| `test` 스크립트 | 없음 | 없음 | 없음 |
| 다른 시험성 스크립트 | `test:runtime`·`test:fixtures`·`build:verify` — 실행 중 서버/빌드용, `*.test.mjs`를 부르지 않음 | `test:api-keys` = `scripts/test-api-keys.cjs`(가짜 키로 운영자 키 폴백 회귀 확인, `node:test` 아님) | `typecheck`(tsc) |
| 시험 파일 | `tests/*.test.mjs` 10개 | `tests/*.test.mjs` 16개 | `lib/*.test.ts` 7개 |
| CI workflow | 없음(폴더·루트 `.github/workflows` 모두 언급 없음) | 없음 | 없음 |
| 문서의 실행 명령 | 파일별 `node --test tests/<x>.test.mjs`(IMPROVEMENTS·HANDOFF), PLAN에 인자 없는 `node --test` | AGENTS `node --test tests/*.test.mjs`(172·181·206행), 파일별 | 파일별 `node --test lib/<x>.test.ts`, PLAN에 `node --test` |
| 실제 실행 경로 | 사람이 문서 명령을 직접 실행하는 것뿐 | 같음 | 같음 |
| 네트워크·서버 필요 | 없음(`favorites`는 프로그램 안 `Request` 객체만, 실제 접속 없음) | 확인한 범위 없음 | 없음 |
| 최저 Node | Next 16.4.6 → 20.9, engines 없음 | Next ^16.4.6 → 20.9, engines 없음 | Next 14.2.35 → 18.17, engines 없음 |

## 인자 없는 `node --test`(기본 탐색)로 바꿀 때의 위험 — 정적 목록
- youtube-viral-studio: 시험 파일 외 걸리는 파일 0 → 안전.
- shots: `scripts/test-api-keys.cjs`가 기본 패턴 `test-*.cjs`에 걸림 → `npm test`에 섞임(가짜 키라 비용은 없어 보이나 의도와 다름).
- video-to-gif: `local-renderer/test/` 아래 `host-harness.mjs`·`loop-matrix.mjs`·`video-matrix.mjs`가 기본 패턴 `test/**`에 걸림 → ffmpeg/ffprobe·PowerShell을 실행하고 인자가 필요한 수동 시험이라 섞이면 안 됨.
- video-to-gif `.ts` 시험은 Node 타입 제거(type stripping) 기본 동작이 필요하고, `shopInbox.test.ts`는 `node:module` `registerHooks`를 씀 → 시험만 Next 최저(18.17)보다 높은 Node(22 후반 이상)가 필요. 정확한 최소 버전은 실측 없음 — 공식 문서 확인 필요.

## 가장 좁은 후속 제안(이번 범위 아님, 별도 배정 필요)
1. youtube-viral-studio: `"test": "node --test"` 한 줄 + IMPROVEMENTS 한 줄. 기대 10파일.
2. shots: 기본 탐색은 `scripts/test-api-keys.cjs`를 섞으므로 원스톱처럼 **16개 파일 나열**(`node --test tests/a.test.mjs …`) 한 줄 + IMPROVEMENTS 한 줄. Node 20.9 호환.
3. video-to-gif: 기본 탐색은 `local-renderer/test/*.mjs`를 섞으므로 **`lib/*.test.ts` 7개 나열** 한 줄 + IMPROVEMENTS에 「시험은 타입 제거 지원 Node 필요」 한 줄. 최소 Node 버전 문구는 공식 문서 확인 후.
- 각 항목 검수: 로컬 `npm test`(무비용) + 정적 목록 대조. version·lock·build·배포·push 0.
