# AIF-CHARACTER-PREVIEW-ERROR-VISIBILITY-LOCAL — 격리 후보 (CC-SNS-01, 2026-11-28)

배정: Master msg_16d1d08c8df1. 공유 파일 편집·제품 커밋·실 API/키·DB·배포 없음. 비용 없음.

## 무엇을 바꿨나 (LibraryView 한 곳)
- `errorAt` 상태(`"preview" | "autopick" | null`)를 두고, `run()`에 세 번째 인자 `place`(기본 null)를 받아 시작할 때 기록한다. `makePreview`는 `"preview"`, `autoPick`은 `"autopick"`으로 부른다.
- 미리보기 오류 안내와 `○○ API 키 설정 열기` 버튼은 「미리보기 생성」 버튼 묶음 바로 아래에 그린다(두 모드 공통).
- 자동 선택 오류 안내와 「글 모델 API 키 설정 열기」 버튼은 「✨ 적은 글로 외형 옵션 자동 선택」 묶음 바로 아래에 그린다.
- 그 버튼이 화면에 없거나 다른 동작(저장·삭제·불러오기·목록) 오류이면 지금처럼 맨 위에 한 번만 그린다(`inlineAt` 계산). `role="alert"`는 언제나 1개, `role="status"`(진행 중) 위치는 그대로.
- 자동 선택을 다시 누르면 이전 「글 모델 API 키 설정 열기」 버튼을 먼저 지운다(성공·422 뒤 버튼이 남던 문제).

## 검증
- 시험 먼저(빨간 단계): 새 시험 5개 중 위치 시험 4개 실패(안내는 1개지만 버튼 묶음 밖), 「저장 오류는 맨 위」 1개 통과.
- 구현 뒤: characterCreation·characterOptions·library 59개 중 58개 통과. 남은 1개는 기존 실패(library 「연결」이 Sidebar 라벨 「👤 캐릭터 관리」를 기대 — f6e51154a 라벨 변경, 이번 범위 밖).
- 변형 검증(characterCreation 기준 실패 수): 맨 위 중복 표시 4 · 미리보기 옆 표시 제거 2 · 자동 선택 옆 표시 제거 2 · 미리보기 위치 기록 제거 2 — 모두 시험이 잡음.
- `tsc --noEmit` 종료 코드 0. 저작권 고지 점검 「고칠 곳 0개」.
- 모의 상황: 미리보기 키 없음(OpenAI, 설명 모드)·미리보기 모형 오류 502(레퍼런스 모드)·자동 선택 422·자동 선택 키 없음 → 다음 동작(미리보기 성공) 시 안내 지워짐·저장하고 적용 실패 시 맨 위 1개.

## 파일
- `aif_character_error_visibility.patch` (2 files, +107 −9), 지문은 `FINGERPRINTS.txt`.
- 기준 HEAD a97b4fedc에서 `git apply --check` 통과. 대상 blob: LibraryView efb190c1279c → fe77e4733931, characterCreation.test 674f947c5c71 → 9b35eeb5b2da (LF 기준).

## 남은 것
- Mac 화면 검수(데스크톱 아래쪽·390px에서 버튼 옆 안내가 바로 보이는지) — Master 배정 대기.
- 공유 반영은 Master 승인 뒤: 점유 → `git apply` → blob 대조 → commit-paths → 해제.

## v2 — 초안 전환 시 이전 키 안내 지우기 (Master msg_3e23e9bb7476, AIF-CHARACTER-PREVIEW-ERROR-VISIBILITY-DRAFT-RESET)
- 재현 시험 먼저: 초안 A에서 자동 선택 키 없음 → 취소 → 새 생성 초안, 그리고 → 저장 캐릭터 B 수정. 고치기 전 「새 초안에는 이전 키 버튼 없음」에서 실패(버튼 「글 모델 API 키 설정 열기」가 남음) — Mac 관찰 재현.
- 보정: 초안 전환이 모두 거치는 `edit()`에 `setTextKeyMissing(false)` 한 줄 추가(`setNeedsKey(false)`·`setError("")`는 기존).
- 결과: 60개 중 59 통과(남은 1개는 기존 Sidebar 라벨 시험), tsc 0, 저작권 고지 0건.
- 고정 v2 전체 패치 `aif_character_error_visibility_v2.patch` (2 files +141 −9, sha256 1485619d96d2bce740838c02b8083692560294386064f9477830d1bb0d5d5eb7), 지문 `FINGERPRINTS_v2.txt`. HEAD f3ab229a0에서 apply --check 통과. LibraryView efb190c1279c → 4a2467aebf89, characterCreation.test 674f947c5c71 → 28c8bd25e78e. v1 패치는 v2로 대체.
