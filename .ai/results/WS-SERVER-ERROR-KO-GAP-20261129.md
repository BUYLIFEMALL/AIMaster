# WS-SERVER-ERROR-KO-GAP-20261129 — 서버 오류 문구 영어 남은 곳: 인수 조건·경로·검증 준비

- 작성: Claude-workcpace(Sub PC, [역할: workspace]), 2026-11-29. Master `msg_1f461377178c` 지시대로 **코드 편집 없이** 준비만. 비용: 없음.
- 출발점: `ai-work-workspace/docs/IMPROVEMENTS.md`의 「남은 영어(발견): 서버 오류 문구 일부가 영어」 줄.

## 1. 지금 구조(읽어서 확인)

- 서버는 영어로 `throw new ApiError('<영어>')`를 던지고, `/api/rpc` 응답에서 한 번에 한국어로 바꾼다.
  - 바꾸는 곳: `src/app/api/rpc/[name]/route.ts:60`·`:74` → `koErrorBody()` (`src/server/errorKo.ts`)
  - 사전: `src/server/errorMessagesKo.json`(키 227개) → 없으면 `src/litpage/web/features/shell/i18n.literals.ko-KR.json` → 둘 다 없으면 영어 원문 그대로.
- 원장 예시 「We couldn’t find that agent」는 **이미 사전에 있음**(`tests/integration/errorKo.test.ts`가 확인).
- `src/server/booking.ts`의 예약 오류도 rpc 처리기라 같은 경로를 거친다.

## 2. 조사 결과(스크립트로 `src/` 전체의 `new ApiError(` 확인)

- 고정 문구 647곳 중 626곳은 사전에 있음. **사전에 빠진 고정 문구 17개**, 변수가 들어간 **동적 문구 29종**(사전 키가 정확히 일치해야 해서 지금 방식으로는 번역 안 됨).

### 2-1. 빠진 고정 문구 17개(번역 초안)

| 영어 원문 | 위치 | 한국어 초안 |
|---|---|---|
| This page changed while it was being restored. Try again. | `src/litpage/server/api/modules/admin.ts:618` | 되살리는 동안 페이지가 바뀌었습니다. 다시 시도해 주세요. |
| Invalid overrides | `.../modules/dbstruct.ts:267` 외 2 | 바꿀 값이 올바르지 않습니다. |
| Overrides can only change the rows being duplicated | `dbstruct.ts:273` | 복제하는 행만 바꿀 수 있습니다. |
| Only date properties can be changed while duplicating | `dbstruct.ts:278` | 복제할 때는 날짜 속성만 바꿀 수 있습니다. |
| Invalid date | `dbstruct.ts:281` 외 1 | 날짜가 올바르지 않습니다. |
| You can’t edit that property | `dbstruct.ts:285` | 그 속성은 편집할 수 없습니다. |
| Import job not found | `.../modules/import.ts:911` | 가져오기 작업을 찾을 수 없습니다. |
| A large ZIP is imported on its own | `import.ts:1188` 외 1 | 큰 ZIP 파일은 따로 하나씩 가져와 주세요. |
| lecture commit key missing | `import.ts:1396` | 강의 일정 저장 설정이 아직 준비되지 않았습니다. |
| You are already a member of this workspace. | `.../modules/membership.ts:105` | 이미 이 워크스페이스의 멤버입니다. |
| This page is nested too deeply to decide here. Move it higher and try again. | `.../modules/requests.ts:250` (`934710277`, 미배포) | 페이지가 너무 깊이 들어 있어 여기서 결정할 수 없습니다. 위쪽으로 옮긴 뒤 다시 시도해 주세요. |
| This page moved or its sharing changed. Refresh and try again. | `requests.ts:259` (`934710277`, 미배포) | 페이지가 옮겨졌거나 공유 설정이 바뀌었습니다. 새로 고친 뒤 다시 시도해 주세요. |
| Choose a valid role. | `requests.ts:283` | 올바른 권한을 골라 주세요. |
| This request changed. Refresh and try again. | `requests.ts:294` | 요청이 바뀌었습니다. 새로 고친 뒤 다시 시도해 주세요. |
| Invalid request. | `requests.ts:557` | 요청이 올바르지 않습니다. |
| not expired | `.../modules/workspace.ts:845` | 아직 만료되지 않았습니다. |
| Bad request | `src/server/booking.ts:651` | 요청이 올바르지 않습니다. |

(줄 번호는 2026-11-29 공용 폴더 기준. `lecture commit key missing`은 `AWW_IMPORT_PREVIEW_KEY` 미등록 때 나는 문구라 「관리자 설정 필요」 뜻으로 옮김.)

### 2-2. 동적 문구 29종(사전 정확 일치로는 안 됨)

주요 묶음: 가져오기 `import.ts` 16종(`${zipName}: ...`, `${name} is larger than ${n} MB` 등), 계정·이메일 `handlers.ts:334`·`account.ts:282·369`, 관리 `admin.ts:43·44`, 에이전트 권한 `agents.ts:420·423·719`, 자동화 `automations.ts:400`, 공유 한도 `sharing.ts:220`, 사이트 `sites.ts:147`, 도메인·이모지 `workspace.ts:582·585·787`, 받은 업무 `src/server/workInbox.ts:291`. 전체 목록은 아래 스크립트 결과(`missing`·`dynamic`).

## 3. 제안 범위(배정 시)

- **A(작고 안전)**: 2-1의 17개를 `src/server/errorMessagesKo.json`에 추가만. 제품 동작 변화는 오류 문구 글자뿐.
- **B(별도 묶음)**: 2-2 동적 문구는 `errorKo.ts`에 「틀 + 자리」 표(정규식 → 한국어 틀, 예: `^(.+) is larger than (\d+) MB$` → `$1 파일이 $2MB보다 큽니다.`)를 추가. 순서: 정확 일치 → 틀 → 원문. 빈 칸이나 사용자 입력(파일 이름·이메일)은 그대로 끼워 넣기만 하고 해석하지 않음.
- 범위 밖: 서버 원문을 직접 한국어로 바꾸는 것(원본 코드 400여 곳 무변경 원칙, `errorKo.ts` 머리말), 화면 코드의 문구.

## 4. 인수 조건

1. A: 17개 키가 `errorMessagesKo.json`에 있고 값이 한국어(빈 값·영어 없음). JSON 형식 유지(키 정렬 규칙이 있으면 따름).
2. 새 단위 시험(예: `tests/integration/errorKoCoverage.test.ts`, `tests/vitest.unit.config.mjs` 목록에 추가): `src/` 전체의 `new ApiError('<고정 문구>')`를 읽어 **사전에 없는 영어 고정 문구가 0개**인지 확인 → 앞으로 새 문구를 넣고 사전을 빠뜨리면 시험이 실패.
3. 기존 `tests/integration/errorKo.test.ts` 그대로 통과, 대표 2건(`requests.ts:259`, `booking.ts:651`) `koErrorBody` 변환 단정 추가.
4. B를 하는 경우: 틀마다 1건씩 변환 단정 + 사용자 입력에 `$`·정규식 특수문자가 들어가도 깨지지 않는 단정.
5. `tsc --noEmit` 0. DB·빌드·배포·환경변수 0.

## 5. 검증 방법

- 단위 시험은 DB가 필요 없음(`vitest.unit.config.mjs`). 다만 Sub에서는 `node_modules`가 GT1 정션이라 바로 돌지 않으므로 맥미니 또는 GT1에서 `npx vitest run --config tests/vitest.unit.config.mjs tests/integration/errorKo*.test.ts` + `npx tsc --noEmit -p .`.
- 조사 스크립트(읽기만): Sub scratchpad `err_gap.mjs` — `node err_gap.mjs <ai-work-workspace 경로> <결과.json>`. 2번 시험의 검사 규칙(작은따옴표·큰따옴표 고정 문구, 한글 포함·영문 없는 문구 제외)과 같음.

## 6. 막힌 것

- `.git/index.lock`(2026-11-28 14:38) 남음 → 커밋 불가. 해결 전 제품 파일 수정 금지(Master 지시).
- `requests.ts` 2개 문구는 미배포 `934710277`과 같은 묶음으로 나가야 화면에서 의미가 있음.
