# AI 웹툰 외부 대체 동의 v3 — 설정 표시·저장 보존 · 외부 직전 인증 확인 (격리 후보, CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_17220537c65d` (taskId WEBTOON-EXTERNAL-FALLBACK-CONSENT-V3), 근거 독립 검수 Codex-mactest `msg_a14f5479673d` 보류 2건. 기존 점유 안 파일만(추가 경로 0). 인증·외부 모두 가짜 응답, 실 세션·실 전송·공용·운영·빌드·배포 0.
참조: Supabase 공식 문서 `auth.getUser`(인증 서버에 직접 요청해 권한 판단에 쓸 수 있는 값), `auth.onAuthStateChange`(SIGNED_OUT 등 이벤트, 구독 해제 `data.subscription.unsubscribe()`).

## 1. 고정본
- 기준 `9b0b037e` → v1 `36bbd508` → v2 `49e1fe03` → **v3 `3aaae07f796f6824b68c1a4e4393b4325b5a3216`**
- 패치(기준 → v3 전체) `webtoon_external_fallback_v3.patch` sha256 `0aea4146dfa1c345fdc62076522eda8ca5bb2b1980fa925fb2a9962a46b7ff6d`, 13파일 +678 −46, `apply --cached` 재현 일치
- v2 → v3 차이 8파일 +241 −16: `src/components/{SettingsModal,StudioWorkspace}.tsx`·`src/lib/{aiModels,imageGen,storage}.ts`·`tests/externalFallback.test.mjs`·`tests/externalFallbackConsentV2.test.mjs`(연결 기대값 각 1줄)·`tests/externalFallbackConsentV3.test.mjs`(새 10개)

## 2. 보완
| 결함 | 보완 |
|---|---|
| ① 설정 창이 부모의 늦은 불러오기 전 기본 false로 마운트, props 미반영 → 같은 계정 true가 꺼짐 표시·다른 설정 저장 때 덮어쓸 위험 | 창을 열 때마다(`isOpen` true) 그 순간 `getStoredSettings()`(계정 구분 값)로 칸을 다시 채움. 저장은 `settingsForSave(지금 저장값, 화면 값, { consentTouched })` — 동의 칸을 이번에 직접 건드리지 않았으면 지금 저장값 동의 유지(숨은 칸 포함) |
| ② 다른 탭 로그아웃·도중 유료 401에도 외부 1회(페이지 메모리 계정만으로 허용) | 외부 직전 `verifyExternalNow`: 유료 401·403 → 즉시 거부 / 동기 사전 판정 → 브라우저 클라이언트 `auth.getUser()`(시간 제한 5초)가 시작 계정과 같은 사용자여야 함 → 기다린 뒤 지금 계정·최신 선택 다시 판정. 실패·예외·시간 초과·없음·다른 사용자 = 거부. 인증 이벤트(`SIGNED_OUT`·다른 사용자 세션)·탭 복귀(`getUser` 불일치)는 `revokeCurrentAccount`로 **무효화만**(같은 화면이 다시 렌더돼도 되살리지 않음), 허용·등록에는 쓰지 않음 |
- 같은 계정 정상 동의 + 기존 허용 오류(429·5xx·네트워크)는 그대로 외부 대체.

## 3. 검수
- 전체 시험 **66/66**(기존 56 + 새 10), `tsc --noEmit` 0.
- 새 10개: 같은 계정·인증 일치 + 429/502 허용 / 401·403 인증 확인 없이 거부(verifyUser 호출 0) / 인증 null·다른 사용자·예외·시간 초과 거부 / 인증 대기 중 로그아웃·계정 전환·동의 철회 거부 / 메모리만 같고 인증 서버가 다른 사용자면 거부 / 무효화된 계정 재렌더 비복원(다른 계정 등록은 가능) / runImageRoute가 유료 실패 상태(401)를 판정에 전달·거짓이면 외부 0 / 저장 합치기(늦은 표시 false·숨은 칸에서 동의 유지, 직접 끄기·켜기 반영) / 설정 창 연결(열 때 재읽기·settingsForSave·건드림 표시) / 작업 화면 연결(onAuthStateChange·SIGNED_OUT·무효화·구독 해제·visibilitychange, 이벤트로 계정 등록 없음, imageGen auth.getUser·verifyExternalNow).
- 변형 3종: 인증 사용자 일치 검사 제거 → 1 실패 / 401·403 거부 제거 → 1 실패 / 동의 보존 제거 → 1 실패 → 원복 66/66.
- 실제 브라우저(Happy DOM)·실 다른 탭 세션은 이번에 안 함 — 독립 검수와 배포 뒤 시험 계정 확인 몫.
