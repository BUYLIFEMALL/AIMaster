# 자동 연장 새 가사 언어 확인 격리 후보 — CC-MUSIC-01 (2026-11-30)

- 배정: Master `msg_a8f5d1932ac4`(합성 검수 관찰 후속). 운영·공유 제품 변경·실제 API·빌드·배포·비용 0. **v1.69 묶음과 분리**(경로 겹침 0).
- 기준: 운영 v1.68 고정본(`8c173a959`, 트리 `4e4ca1278b6ebf87b9cb42ecf429c9c35a6215a5`). 후보 사본 `D:/PDS/_tmp/music-v168-extlang`(격리 git, `node_modules` 정션), 후보 트리 `686dd266887a93b018c7bf1c7dc557496d4d81d0`.
- 제출: `extend-lyrics-lang.patch` SHA-256 `e3ed4215890954eecd73be0a05b9dcfafab629e7c2a77ab6522c499361026ff1` — 고정본 새 사본에 `git apply --check` 통과.

## 바뀐 경로(4개)

| 경로 | 기준 → 후보 blob | 변경 |
|---|---|---|
| `music/lib/remixLyrics.ts` | `59250959…` → `d60e3f7feea1f9b3e80d4bdc8741f3e1faaddb08` | 기존 판정(한국어 선택·한글 0·영문 있음)을 `isSuspectLanguage`로 꺼내 내보냄, `classifyWithRaw`는 같은 함수 사용(동작 같음) |
| `music/lib/remixLyricsSource.ts` | `79f04d9b…` → `a7bfc345f4a7500059bdb92b3068001daaba84ef` | `prepareExtendLyrics`: **새로 생성된 가사(`made`)에만** `isSuspectLanguage`면 null → 호출부(`remixCallbackWiring`)가 rejected로 돌려 유료 연장 없이 저장 곡으로 완료 |
| `music/tests/remixExtendLyricsLanguage.test.mjs`(새) | 없음 → `9c4729f2f56cf0e96bf2d02028fc17258da77833` | 단위 7 |
| `music/tests/server/remixExtendChainLanguage.test.mjs`(새) | 없음 → `16e758d007ac12c8d57ddf70757b5937489014eb` | 실제 연결 연쇄 17(합성 검수 15 기반 + 후보 3) |

## 대조

| 경우 | 결과 |
|---|---|
| 한국어 선택 + 새 가사 한국어 | 그대로 연장 |
| 한국어 선택 + 한국어·영어 혼용 | 그대로 연장(단위·연쇄 모두) |
| 한국어 선택 + 새 가사 전부 영어(지시 문장·영어 가사 2종) | null → `request_rejected`, **Suno 연장 0·작사 1회(재시도 0)·조회 1**, completed·hop 0, 웹훅·수동 재알림 `not_generating`·추가 호출 0 |
| 다른 언어 선택(English·Japanese·Chinese) | 걸러지지 않음 |
| 회원 입력·원곡 가사 보존 | 한국어 선택에 영어 회원 가사도 작사 입력으로 원문 그대로, 생성 단계 `planRemixLyrics` 회원 입력 그대로 |
| 기존 `classifyRemixLyrics.suspectLanguage` | 값 그대로 |

수정 전 고정본에 같은 시험: 연쇄 15 통과·**2 실패**(전부 영어 2종에서 연장 발생), 단위는 판정 함수가 없어 불러오기 실패 — 재현 확인.

## 검증(후보 사본)

| 명령 | 결과 |
|---|---|
| `npm test` | 497/497 + 39/39 |
| `npx tsc --noEmit -p .` | 0 |
| `npx eslint`(바뀐 4경로) | 0 |
| `npm run build` | 0 |
| 실제 API | 0(전역 fetch 차단 대역, 차단된 호출 0 단언) |

## 한계

- 실제 OpenAI가 한국어 요청에 영어만 돌려주는 빈도는 모름. 판정은 「한글 0 + 영문 있음」만(로마자 한국어 표기 등은 막힘 — 한국어 선택에서 의도적 로마자 가사는 드물다고 봄).
- 실제 웹훅 라우트·DB·화면 미실행. 차단 시 화면 안내 문구는 바꾸지 않음(저장 곡으로 완료 표시 그대로).

비용: 없음.
