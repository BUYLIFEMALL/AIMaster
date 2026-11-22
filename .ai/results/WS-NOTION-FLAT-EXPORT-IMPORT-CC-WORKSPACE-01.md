# WS-NOTION-FLAT-EXPORT-IMPORT — 검수 P2 세 건 국소 보완 (CC-WORKSPACE-01)

- 지시: Master `msg_341769542187` (phase p2-corrections), 근거 검수 CX-QA `msg_147676eed4d2`
- 고정 SHA: `57dde57cb` (이전 후보 `d5a730a91` → `0501d5a9f` 위)
- 바뀐 파일(3개): `ai-work-workspace/src/litpage/server/api/modules/import.ts`, `ai-work-workspace/tests/integration/importNotionFlat.test.ts`, `ai-work-workspace/docs/IMPROVEMENTS.md`(노션 항목 한 줄)
- `markdown.ts`: 수정 없음(필요 없었음)
- 시작 전 확인: 대상 파일 다른 세션 미커밋 변경 0, `docs/ACTIVE_WORK.md`에 ai-work-workspace 점유 줄 없음

## 세 건과 수정

| 검수 지적 | 원인 | 수정 |
|---|---|---|
| 저장 뒤 거절 시 고아 파일 행 | ZIP 변환 중 첨부·그림을 `storeFile`로 바로 저장하고, 그 뒤 다른 파일 오류·권한·블록 수 초과(413)·동시 작업(JobTaken)으로 거절돼도 행이 남음 | `ZipCtx.stored`에 이 요청이 저장한 파일 id를 모으고, `importFiles`의 변환 단계·트랜잭션 단계 어느 쪽이 실패해도 `DELETE FROM files WHERE id = ? AND user_id = ?`로 지움(삭제 실패는 원래 오류를 가리지 않음) |
| 첨부 링크가 없는 블록 id를 가리킴 | 같은 첨부의 두 번째 이후 링크는 `resolveLink`가 미리 정한 id(`/<id>`)로 바꾸는데, 첨부 블록은 새 id로 만들어져 그 id의 블록이 없음 | `notionAttachment`가 파일 블록(한도 초과 안내 줄 포함)에 그 파일의 미리 정한 id를 씀 |
| 숫자뿐인 열 id에서 날짜·기간 열 순서 어긋남 | `Object.keys(db.schema)` 순서를 CSV 열 번호로 썼는데, 「1000」 같은 숫자 키는 앞으로 정렬됨 | `csv.ts`는 건드리지 않고, `rowsToDb`에 넘기는 머리글 끝에 보이지 않는 열 번호 표식(U+E000…U+E001)을 붙였다가 결과에서 표식으로 열 번호를 찾고 이름을 원래대로 되돌림 |

## 검증

- 전용 fixture `aww_zip1119_wf`(127.0.0.1:55432), 이 시험 파일만: `importNotionFlat` **16/16 통과**(기존 12 + 새 회귀 4)
- 새 회귀 4개는 수정 전 `import.ts`(HEAD)로 잠시 바꿔 돌렸을 때 **4개 모두 실패** — 실패 지점: 링크 대상 블록 없음(`undefined` ≠ `file`), 남은 파일 행 1개(두 경우), 기간 끝 날짜 손실(`2025-10-03` 없음). 확인 뒤 수정본으로 복원(`cmp` 일치)
- 숫자 id 재현: 시험에서만 `spec.ts`의 `shortPropId`를 줄 세운 id(「9000」「1000」)로 바꿔 끼움(비어 있으면 원래 함수)
- `npx tsc --noEmit` 종료 코드 0
- 전체 스위트·빌드·배포·버전·키/환경변수·DB 스키마·운영·push: 하지 않음

## 남은 한계

- 최상위 docx 직접 가져오기(ZIP 밖)의 본문 그림 저장(`pageFromFile`의 storeImage)은 이번 정리 대상 밖 — 같은 고아 가능성이 있으나 이번 범위(한 층 노션 ZIP) 밖이라 손대지 않음
- 50MB 넘는 첨부의 원본 보관(Storage 직접 올리기) 미구현, 안내 줄만
- 한 층 노션 ZIP 보완은 고정된 v1.65 묶음에서 계속 제외. 배포 묶음 판정은 Master

## 배포·소유 상태

- 미배포(로컬 커밋만, push 없음). ai-work-workspace 담당은 그대로 CC-WORKSPACE-01, 이 작업으로 잡은 점유 없음(ACTIVE_WORK 편집 안 함)
- 다음: CX-QA 재검수 요청
