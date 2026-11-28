# AI 웹툰 외부 대체 동의 v2 — 대기 중 철회·세션 미확인·계정 전환 (격리 후보, CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_c14f3ed45a35` (taskId WEBTOON-EXTERNAL-FALLBACK-CONSENT-V2), 근거 독립 검수 Codex-mactest `msg_e6fadd8fb5ac` 미통과 2건. 실제 외부 호출·빌드·배포·공용 반영·운영 설정·제공자 변경 0. 점유: `docs/ACTIVE_WORK.md`에 `src/app/page.tsx`·`src/components/StudioWorkspace.tsx` 추가(제 줄만 커밋).

## 1. 고정본
- 기준 `ai-webtoon-studio` 트리 `9b0b037efb494f89843c3f20685657e67b05a07a` → v1 `36bbd5085bac5ce97ab4e15902f4341a04747da1` → **v2 `49e1fe0398eb8b73c774d5e132549f75816d1a57`**
- 패치(기준 → v2 전체) `webtoon_external_fallback_v2.patch` sha256 `3b53dc1781cb3afb04b6ea7b1d8f7b7d02dc30816033dd017b47dd0b481d1e77`, 12파일 +451 −44, 기준 트리에 `apply --cached` 재현 일치
- v1 → v2 차이 8파일 +225 −13: `src/app/page.tsx`·`src/components/StudioWorkspace.tsx`·`src/lib/{aiModels,imageGen,storage,types}.ts`·`tests/externalFallback.test.mjs`(연결 기대값 1줄)·`tests/externalFallbackConsentV2.test.mjs`(새 10개)

## 2. 보완 내용
| 지적 | 원인 | 보완 |
|---|---|---|
| 대기 중 동의 철회에도 외부 1회 | 유료 호출 전에 읽은 동의값을 외부 직전에 다시 읽지 않음 | `runImageRoute`에 `externalAllowed(kind)` — 외부 전송 **바로 직전**(직접 선택·대체 둘 다)에 호출, 거짓·예외면 외부 0 + 안전 문구 실패 |
| 같은 브라우저 계정 교체 시 동의 승계 | 설정 키가 계정 구분 없음 | 저장 시 `settingsOwner = 현재 계정`, 읽을 때 소유 계정 ≠ 현재 계정(미확인·예전 저장값 포함)이면 대체 동의 꺼짐 + 「무료 렌더러 직접 선택」은 기본 유료 모델로 |
- 현재 계정: 서버 `src/app/page.tsx`가 `requireProgramAccess()`로 확보한 `user.id`를 `StudioWorkspace`에 넘기고, 작업 화면이 렌더 시점에 메모리로 등록(`setCurrentAccountId`), 화면을 떠나면 null. 브라우저 저장소에는 계정 ID를 따로 두지 않음(설정의 소유 표시만).
- 외부 직전 판정 `externalStillAllowed(kind, 시작 계정, 지금 계정, 지금 설정)`: 시작 계정이 있고 지금 계정과 같아야 하며, direct는 지금도 무료 렌더러 선택, fallback은 지금도 동의 `=== true`.
- 로그: 외부 실패 시 오류 객체(주소·컷 설명 포함 가능)를 남기지 않도록 `console.warn` 고정 문구로.
- 로그인·권한 동작 규칙 변경 0(`requireProgramAccess` 그대로), 설정 창 UI 변경 0(계정 구분된 값으로 표시·저장).

## 3. 검수
- 전체 시험 **56/56**(기존 46 + 새 10), `tsc --noEmit` 0.
- 새 10개: 계정 구분 저장(A만 켜짐, B·미확인 꺼짐, A 복귀 유지) / 계정 표시 없는 예전 true(불리언·문자열) 꺼짐 / 다른 계정의 무료 렌더러 선택 비승계(B는 유료 1·외부 0) / 현재 계정 직접 선택 외부 1·유료 0 / **대기 중 철회 외부 0** / **대기 중 로그아웃(계정 사라짐) 외부 0** / **A→B 전환(둘 다 동의) A 요청 외부 0** / 직접 선택 뒤 계정 전환 외부 0 / 판정 함수 표 / 연결(page→StudioWorkspace→imageGen 외부 직전 재확인·로그 원문 없음).
- 변형: 판정에서 계정 비교 제거 → 2 실패 / imageGen이 처음 읽은 설정 스냅숏을 쓰게 → 연결 검사 1 실패(이 경로는 정적 검사로 잡힘 — 동작 시험은 같은 연결을 시험 안에서 재현) → 원복 56/56.
- 실제 브라우저 화면(Happy DOM 포함)은 이번에 안 함 — 독립 검수 몫.
