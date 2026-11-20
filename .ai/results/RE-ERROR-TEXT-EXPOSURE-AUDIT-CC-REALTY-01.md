# 부동산 4개 프로그램 — 오류 원문 화면·주소 노출 읽기 점검 (2026-11-21)

- 담당: CC-REALTY-01 Claude(RealEstate). 자체 착수(주인님 「다음작업 진행해」, Master 알림 `msg_10dd7dc910f5`). 읽기 전용 — 수정·커밋(이 문서 외)·설치·빌드·운영 0.
- 방법: `error.message`·`e.message`·`err.message`·`${error}`·`error_description` 등 115곳을 검색해 앞뒤 코드를 읽고 실제 클라이언트로 가는지 분류(보조 에이전트 읽기 점검 + 결과 정리).
- 분류: **A** DB 오류 원문 → 화면/응답, **B** 외부 API 오류 원문 → 화면/응답, **C** 사용자가 조작 가능한 입력이 화면 문구로 반사, D 서버 로그만, E 고정·검증 문구만.
- 공통: A·B는 모두 로그인+이용 권한(`requireProgramAccess`)을 거친 서버 액션이거나 확장 토큰 인증 API — **비로그인 노출은 없음**. 크론·관리자 전용 응답은 D.

## 1. 프로그램별 (A·B·C만)

### realty-client-desk (D 약 6 · E 약 5)
| 파일:줄 | 분류 | 노출 경로 | 원문 예 |
|---|---|---|---|
| lib/actions/listings.ts:42,85,104,118 | A | 서버 액션 반환 | `저장하지 못했어요: ${error.message}` |
| lib/actions/desk.ts:66,102 | A | 서버 액션 반환 | `링크를 만들지 못했습니다: ${error.message}` |
| lib/actions/events.ts:56 · aiDraft.ts:27 · cronjobKey.ts:26 · solapiAccount.ts:38 | A | 서버 액션 반환 | `error.message` 그대로 |
| lib/actions/aiDraft.ts:75 (← lib/ai/listingDraft.ts:42) | B | 서버 액션 반환 | `AI 초안을 받지 못했어요: ${e.message}`(AI SDK 원문) |
| lib/actions/solapiAccount.ts:59,75 | B | 서버 액션 반환 | SOLAPI SDK 원문 |
| lib/actions/listings.ts:182 | B | 발송 결과 목록 + DB `error` 칸 | `실패: ${msg}`(SOLAPI 원문 200자) |

### real_estate_sales (D 약 15 · E 약 8)
| 파일:줄 | 분류 | 노출 경로 | 원문 예 |
|---|---|---|---|
| lib/actions/preferences.ts:33,55,73 · settings.ts:47 · news.ts:24 · solapiAccount.ts:49,135,152 | A | 서버 액션 반환 | `{ error: error.message }`(접두 문구 없음) |
| lib/actions/export.ts:24 · telegram.ts:58 · reports.ts:48 · analysis.ts:125 | A | 서버 액션 반환 | `내보내기에 실패했어요: ${error.message}` |
| lib/actions/news.ts:34 (← news/runner.ts:79) | A | 서버 액션 반환 | DB 원문 |
| lib/actions/reports.ts:87,117 | B | 서버 액션 반환 | `AI 총평을 받지 못했습니다: ${e.message}` |
| lib/actions/analysis.ts:109,136,205 (← ai/analyze.ts:150) | B | 서버 액션 반환 | `AI 분석 요청이 실패했습니다. (${status}) ${body}` — OpenAI 응답 본문 전체 |
| lib/actions/solapiAccount.ts:84,113 | B | 서버 액션 반환 | SOLAPI SDK 원문 |
| lib/actions/telegram.ts:34 (← telegram/client.ts:45) | B | 서버 액션 반환 | 텔레그램 `description` 원문 |

### commercial-land-trade-alert (D 약 7 · E 약 5, 카카오 콜백 해결됨 `6200a8680`)
| 파일:줄 | 분류 | 노출 경로 | 원문 예 |
|---|---|---|---|
| app/(dashboard)/settings/page.tsx:48 | **C** | 화면 | `{sp.kakao_error}` 그대로 — 누구나 `?kakao_error=…` 링크로 임의 문구를 띄움, 길이 제한·머리말 없음(React 이스케이프라 XSS 아님) |
| app/api/export/route.ts:29 | A | API JSON | `{ error: error.message }` |
| lib/actions/channels.ts:31,41,49,58,70,79,104 · telegram.ts:68,124 · watch.ts:70 · watchTargets.ts:30,47,78,114 · tokenActions.ts:22,36,45 | A | 서버 액션 반환 | `저장에 실패했습니다: ${error.message}` |
| lib/actions/channels.ts:91,124 (← lib/notifySend.ts:20,43) | B | 서버 액션 반환 | 카카오 `body.msg`, Resend `body.message` |
| lib/actions/telegram.ts:44,110 (← telegram/client.ts:45,77,109) | B | 서버 액션 반환 | `description`, 응답 `body`, `JSON.stringify(data)` |

### realty-listing-alert (D 0 · E 약 5, 카카오 콜백 해결됨 `154477455`)
| 파일:줄 | 분류 | 노출 경로 | 원문 예 |
|---|---|---|---|
| app/settings/page.tsx:28 | **C** | 화면 | `카카오 연결 실패: ${sp.kakao_error.slice(0,200)}` — 같은 반사(200자·머리말 있음) |
| lib/actions/notify.ts:23,37,49,59,105,131,140 · settings.ts:36,71,84,105,123 · targets.ts:43,74,92 · telegram.ts:61,108 · tokenActions.ts:22,36,45 | A | 서버 액션 반환 | `저장에 실패했습니다: ${error.message}` |
| lib/actions/notify.ts:78,90 (← lib/notifySend.ts) | B | 서버 액션 반환 | 카카오 `msg` / Resend `message` |
| lib/actions/telegram.ts:37 (← telegram/client.ts:45) | B | 서버 액션 반환 | 텔레그램 `description` |
| app/api/extension/trades/route.ts:30 | B | API JSON(확장) | `e.message`(네트워크·시간 초과) |

## 2. 회원 영향이 큰 순서
1. **두 설정 화면 `kakao_error` 반사(C)** — 콜백 수정과 별개로 남음. 외부 링크 하나로 로그인한 회원 설정 화면에 가짜 안내를 띄울 수 있음(상가는 길이 제한·머리말도 없음).
2. **real_estate_sales AI 분석(B)** — OpenAI 응답 본문 전체를 화면에(키 오류 때 가려진 키 일부·조직 정보 가능성, 추정).
3. **텔레그램 client(B, 세 프로그램 사본)** — 응답 본문 전체 `JSON.stringify`.
4. **AI 초안·총평·등기부(B)** — SDK 영어 원문(request_id 등), 회원이 이해 어려움.
5. **DB 원문 A 약 50곳** — 정책·제약·칸 이름 노출(비밀값 아님), 범위가 가장 넓음.

## 3. 공통 수정 방향(제안)
- 오류 문구 공용 함수(예: `publicError(kind, err)`): 원문은 `console.error`로 서버 로그, 회원에게는 종류별 고정 한국어 안내(필요하면 상태 코드·짧은 참조 번호). 외부 API 클라이언트(텔레그램·notifySend·AI·SOLAPI)는 상태 코드별 고정 안내(이미 cronJobOrg.ts·naverNews.ts·onsite.ts가 이 방식).
- 설정 화면은 `kakao_error` 값을 그대로 쓰지 않고, 콜백이 내는 고정 문구 목록에 있는 값만 보이거나 짧은 코드만 받아 화면에서 고정 문구로 바꿈.
- 텔레그램 client는 공용 사본이라 기준 코드에서 함께(공용 기준 코드 규칙).

## 4. 확인하지 못한 것
- SOLAPI·Anthropic SDK가 실제로 내는 원문(키 일부 포함 여부) — 코드로 확인 불가(추정).
- realty-client-desk scheduler.ts·cronjobKey.ts:29·events.ts:32는 대부분 고정 문구(E)지만 시간 초과·JSON 해석 실패 때 영어 기술 문구가 나갈 수 있음.
- real_estate_sales CaptureButtons.tsx:113 브라우저 쪽 예외 원문 출처, realty-listing-alert ExtensionConnectButton.tsx `state.message` 출처 미확인.
- D·E 개수는 검색 기준 대략값.
