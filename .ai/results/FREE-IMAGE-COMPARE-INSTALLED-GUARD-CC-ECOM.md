# FREE-IMAGE-COMPARE-INSTALLED-GUARD — 비교 생성 「받아 둔 구성만」 웹·엔진 보호 (CC-ECOM-01 Claude-ebiz, 2026-11-28)

- 지시: Master `msg_4f6cd88a45d4`(엔진 그림 모델 일 인수 + 첫 작업). 근거: Mac 한계 지적 `msg_e37375e8844a`, 인수인계 `846e6dffb`.
- **격리 후보 — 공용 작업 폴더의 웹·엔진 코드는 바꾸지 않았다.** 다운로드·실렌더·공유 적용·버전·패키징·운영·외부 호출 0, 비용 0. 기존 세 엔진 후보(375efda5·495269a3·8454fcc4)와 Admin 실기 사본은 그대로.

## 문제

- 공개 0.9.1 `imageArt.run`은 맡은 구성이 받아 둔 상태가 아니면 `install()`(다운로드)을 부른다.
- 웹 비교 v2는 「받아 둔 구성만」을 읽어 둔 목록 기준으로만 지켰다 → 목록이 오래됐거나, 대기 중 파일이 지워졌거나, 옛 엔진으로 되돌리면 수 GB 다운로드가 시작될 수 있었다.

## 동작 규칙(엔진 ↔ 웹)

| 항목 | 규칙 |
|---|---|
| 기능 표시 | 엔진 `/status` features에 **`image-installed-only`** |
| 작업 칸 | `task.installedOnly: true`(true만 허용, 다른 값 400). `variantId` 필수(엔진이 아는 구성, 없으면 400) |
| 엔진 저장 | 옛 엔진 보호용 V2 칸 그대로: `{ prompt: 안내문(ASCII 0자), promptV2: 영어 설명, variantKey: 구성, installedOnly: true }` + 요약(digest)에 표시 포함 |
| 엔진 그릴 때 | `installedOnly`이고 그 구성이 **그 순간** 받아 둔 상태가 아니면(상태는 그릴 때마다 파일 크기까지 새로 확인 → 대기 중 지운 파일도 걸림) **받지 않고 그 작업만 실패**: 「비교 생성은 이 PC에 받아 둔 모델로만 그립니다 …(받지 않음) 「💻 내 PC 엔진」에서 받은 뒤 다시 맡겨 주세요」. 다른 작업·표시 없는 단일 작업의 받기 경로는 그대로 |
| 메모리 부족 재시도 | 기존대로 받아 둔 한 단계 작은 판만(받기 없음) |
| 0.9.1로 되돌림 | 대기열은 닫히지 않고(형식 통과), 그 작업만 「영어 3단어」로 실패, **네트워크 0** — 실제 0.9.1 코드(`20e54be85`)로 확인 |
| 웹 접수 | 비교 장마다 `installedOnly: true`. 엔진이 표시를 알리지 않으면 비교 계획을 비움(0장) + 「엔진을 최신으로 업데이트」 안내 |
| 웹 시작 직전 | 「일괄 시작」 순간 `/image-models`(캐시 우회 no-store)와 `/status`를 다시 읽어 계획을 다시 계산 — 구성·장수가 하나라도 달라지거나 표시가 없으면 **0장** + 「다시 확인해 주세요」 |
| 웹 남은 장·다시 보내기 | `submitRemaining`·다시 그리기(again)·다시 시작(restart)·바꿔 맡기기(replace) 모두: 비교 장이면 엔진 표시를 다시 확인하고, 없으면 보내지 않음(남은 장은 남겨 둠 — 엔진을 올린 뒤 이어 맡김). 접수 기록·다시 보내기 입력에 표시를 실음 |
| 단일 모드 | 변경 없음(표시 없음, 기존 받기 경로) |

## 산출물

| 패치 | sha256 | 기준 → 결과 tree | 파일 |
|---|---|---|---|
| 웹 `free-image-studio/docs/patches/20261128-multi-model-compare-guard-isolated-v3.patch`(비교 v2 + 보호, HEAD apply OK) | `1b0a93c637123662a8956cdc4451350ffecb742df42db2d708b8fbc4d696c934` | `328f874e0`(앱은 HEAD와 같음) → 앱 tree `23ead5113423e8baed9edb0799152ac0debd222d` | 14파일 +509/−21 |
| 엔진 `free-image-studio/docs/patches/20261128-engine-image-installed-only-isolated.patch` | `44964f477732098d64e9b0c442a6347006feac1ba63b6572fef7821fcd9fd162` | 엔진 tree `8454fcc4ae1630d878e6151de71fa4bb67d29fab` → `402c5bb1919e314445e30fe93ee4f82b7f4ee73d` | imageArt·gateway·main + 새 시험, 4파일 +286/−3 |
| 되돌리기 확인 스크립트 `free-image-studio/docs/patches/20261128-engine-rollback-091-check.mjs` | — | 공개 0.9.1(`20e54be85`) 엔진 폴더를 인자로 | — |

- 둘 다 CR 0. 웹 `engine.ts` 변경은 A1이 건드리지 않은 줄만(작업 형·저장 기록 검사·입력 검사·작업 내용 두 곳) → **A1 제외 고정 사본(v1.11 blob)에도 그대로 붙음**(A1 제외 앱 `engine.ts` blob `c5f5288416c663c1b6fd391202f48c3bf812ca54`, queue-queued-flag 0).
- 새 웹 파일 `src/lib/studio/installedOnly.ts`(아무것도 불러오지 않음 — `batch.ts`↔`compare.ts` 순환 방지).

## 시험

| 조합 | 결과 |
|---|---|
| 웹 HEAD + v3 | 314개 중 312 통과, 실패 0, 건너뜀 2 · tsc 0 · eslint 오류 0(경고 12개는 수정 전과 같음, 새 파일 0) |
| 웹 **A1 제외 사본** + v3 | 304개 중 302 통과, 실패 0, 건너뜀 2 · tsc 0 |
| 엔진 8454fcc4 + 엔진 패치 | 1,128개 중 1,098 통과, **실패 0**, 건너뜀 30 |
| 공개 0.9.1로 되돌림 모의 | 형식 통과(대기열 유지) · 그 건만 실패 · 네트워크 0 |

- 새 웹 시험 7개(`tests/installedGuard.test.mjs`): 지원 표시 없음(undefined·false)이면 0장, 표시 판정(읽기 실패 포함), 시작 직전 대조(사라짐·구성 바뀜), 입력 검사, 남은 장 보내기(모르는 엔진 0장·`stopped.kind="unsupported"`·남은 장 유지 / 아는 엔진은 표시 실어 2장), 다시 그리기·다시 시작(표시 실음, 엔진이 표시를 잃으면 보내지 않음), 화면 연결.
- 새 엔진 시험(`tests/imageInstalledOnly.test.mjs`): 접수 저장 모양·구성 필수·true만, **그릴 때 받지 않은 구성이면 네트워크 0으로 그 작업만 실패 / 표시 없는 작업은 예전처럼 받기 시작**, 저장 검사, 기능 표시.
- 기존 시험 보정(기대값만): 비교 시험에 `supported: true`, 접수 잠금 시험 문자열(`async () => client.submit(await sendable(`), 모의 엔진 기능 표시를 시험에서 바꿀 수 있게(`st.features ?? 기본값`).
- 참고: 엔진 `tests/startupProductRead.test.mjs`는 엔진 옆 `desktop/main.cjs`를 읽으므로 격리 사본에 그 폴더를 함께 두어야 통과(제 변경과 무관, 21/21).

## 분담·남은 일

| 담당 | 일 |
|---|---|
| CC-ECOM-01 | 위 두 패치, 반영 때 엔진 그림 파일(imageArt.mjs·그림 부분 gateway) |
| Claude-music(협조) | 공용 엔진 합칠 때 음악 쪽 겹침·회귀 확인, 설치판 빌드(버전·exe·engine-latest) 묶기 |
| Master | 반영 순서: 엔진 0.9.2 후보 사슬(375efda5 → 495269a3 → 8454fcc4 → 이 패치) 채택 → 설치판 → 웹 v3 배포. **웹 v3는 표시를 아는 엔진이 나오기 전에 배포돼도 비교 생성이 「업데이트 필요」로 잠겨 있어 안전**(단일 모드 영향 0) |
| 새 계열 웹(v4) | 별도 출시 경로 — 웹 v3 위에 다시 얹을 때 `CreateScreen.tsx` 충돌 해결 필요(지금은 만들지 않음) |
