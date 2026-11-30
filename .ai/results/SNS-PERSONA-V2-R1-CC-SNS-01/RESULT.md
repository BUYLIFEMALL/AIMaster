# 캐릭터 저장 v2 — R0·R1(off/read/v2 모드) 격리 구현 결과 (CC-SNS-01, 2026-11-30)

- 배정: Master `msg_388633d9e980`(R1 = `AIF_PERSONA_STORE` off/read/v2, R0·R1 격리 구현만). 방안 `.ai/results/SNS-PERSONA-V2-PREP-CC-SNS-01/PLAN.md`.
- 지킨 것: 운영 스위치·운영 DB·Lab·회수·이관·중앙 예외·배포·공용 작업본 변경 0. 실제 DB·저장소 호출 0. 비용 0.
- 격리 `D:\PDS\_tmp\sns-persona-r1`(기준 공용 HEAD `4aa7aaa2fd8c`의 `ai-influencer-studio`). 로그 `D:\PDS\_tmp\sns-persona-r1-logs\`.

## 제출물

| 파일 | 내용 | SHA256 |
|---|---|---|
| `sns_persona_v2_r1.patch` | 3파일 +208/-5 | `A53CF7247688129BB4DE7AC8FC43131DC28C16D5F46926E2EDB9435818C64D7D` |

| 경로(`ai-influencer-studio/`) | 기준 → 새 blob | 변경 |
|---|---|---|
| `src/lib/library/versioned.ts` | `03d6989e → 6ab2a343` | R0 머리 주석 현행화. `PersonaStoreMode`·`personaStoreMode`(정확히 `v2`·`read`만, 그 밖 off), `versionedEnabled`=v2일 때만(뜻 그대로), `readModeBlock`(세션 회원+id 새 표 행이 있으면 상태 무관 409, 조회 실패 503) |
| `src/app/api/library/route.ts` | `1ec03c17 → 17ebbd8f` | GET: off가 아니면 새 표+구형 합쳐 읽기. POST·DELETE: v2 경로 그대로, read면 `readModeBlock` 뒤 구형 저장·삭제 |
| `tests/libraryReadMode.test.mjs` | 새 `6d825ad2` | 새 시험 9개 |

## 바뀐 동작

| 모드 | 목록·한 건 보기 | 저장·삭제 |
|---|---|---|
| off(기본·현재 운영) | 구형만(변경 없음) | 구형만(변경 없음) |
| read | 새 표 active 행 + 구형(같은 id는 새 표 우선, 새 표에 행 있는 구형 사본 숨김 — 기존 `listVersioned` 그대로) | 구형. 새 표에 행이 있는 id(지운 상태 포함)는 409, 새 표 조회 실패는 503(구형 사본을 만들지 않음). 요청 번호가 와도 RPC 0 |
| v2 | read와 같음(변경 없음) | 새 방식(변경 없음) |

- 롤백 = `v2 → read`: v2 동안 만든 항목이 목록·상세에 남는다. 수정·삭제는 v2로 다시 켤 때까지 막힌다(안내 문구).

## 검증

| 시험 | 결과 |
|---|---|
| 새 `libraryReadMode.test.mjs` | 9/9(구현 전 1/9 — off 회귀만 통과) |
| 내용 | 모드 판정 · off 회귀(새 표 조회 0·RPC 0) · read 목록(v2 항목+구형, 사본 숨김) · read 상세 · read 저장(새로 만들기·구형 수정은 구형, 새 표 항목 409, RPC 0) · deleted 행도 409 · read 삭제 · 조회 실패 503 · v2→read 롤백 목록·상세 |
| 인플루언서 전체 | 기준 1307/17 → 후보 1316/17, **후보 전용 실패 0** |
| `tsc --noEmit` | 기준·후보 0 |

### 기존 실패 17(기준·후보 동일, 이번 변경 무관)
`tests/sql/*` 7개(격리 Postgres 없음) · `textModel(s)` 2개 · 다른 프로그램 폴더 바이트 비교 6개(격리 사본에 없음) · 저장 시간 초과 422 번호 1개 · 콜백 기준 주소 비교 1개.

## v2 보완 — 실제 화면 요청(itemId) 차단(맥 검수 `msg_67c5a0ded8ae`/`msg_cd0dc514c844`, Master `msg_95894125bb4e`)

- 결함: 화면 `buildSave`(`clientRequest.ts` 16~28행)는 새 표 항목 수정을 `itemId`+`baseRev`로 보내는데(구형 수정은 `id`, 신규는 새 `itemId`), v1의 read POST는 `id`만 검사 → 409 대신 구형 신규 저장 200.
- 보완: read POST가 `id`·`itemId` **둘 다** `readModeBlock`으로 검사 — 하나라도 새 표 행(상태 무관)이면 409, 조회 실패면 503, 그 밖은 구형 저장(기존대로).

| 경로 | v1 → v2 |
|---|---|
| `src/app/api/library/route.ts` | `17ebbd8f → 103de232` |
| `tests/libraryReadMode.test.mjs` | `6d825ad2 → 83fc80ca` |

| 제출물 | 내용 | SHA256 |
|---|---|---|
| `sns_persona_v2_r1_v1_to_v2.patch` | 증분 2파일 +52/-3 | `E2ED86BC8CA430132BDAB43510AEB12ABDED5CBD96898CAB3A6A25F71431FEEA` |
| `sns_persona_v2_r1_v2.patch` | 누적(기준 `4aa7aaa2fd8c`) 3파일 +257/-5 | `50F28833F481F5B0D041CD06F473AA0CDFA97EAAFDB8F4147DB046EBB4684C73` |
| `libraryReadMode-v2.tap.txt` | 모의 저장소 시험 로그(TAP) | `DD08498EF6ECF1422842B88D3404EEFA02BB0E7B9FC8D74769F0716373757D35` |

- 새 시험 2개: 실제 `buildSave` 요청으로 — 새 표 항목 수정(`itemId`·`baseRev`, `id` 없음) 409·구형 저장 0 / 신규(새 `itemId`)·구형 수정(`id`) 구형 저장 / `id`=구형·`itemId`=새 표 불일치도 409 / RPC 0. off·v2 기존 동작: off는 두 요청 모두 구형 저장·새 표 조회 0·RPC 0, v2는 새 표 항목 수정이 구형으로 가지 않음·구형 수정은 구형.
- 재현: 보완 전 새 재현 시험만 실패(9/10), 보완 뒤 11/11.
- 회귀: 인플루언서 전체 1319/16(기준 1307/17 — 시간 초과 시험 1개가 실행에 따라 통과), 후보 전용 실패 0, tsc 0. DELETE 409·조회 실패 503 시험 그대로 통과.

## 남은 한계·다음
- 화면 쪽: read에서 새 표 항목의 수정·삭제 버튼은 그대로 보이고 누르면 409 안내가 뜬다(버튼 숨김은 범위 밖).
- 다음(판정 뒤): 맥 독립 검수 → 공용 반영 → (배포는 별도 순번) → 운영 스위치는 검수 뒤 순번. R2 회수·R3 이관은 Lab 재개·중앙 예외 등 선행 조건 뒤 별도.
