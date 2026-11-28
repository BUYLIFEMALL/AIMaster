# 주식 웹·확장 동작 규칙 사전 점검 (읽기만, CC-STOCK-01, 2026-11-28)

배정: Codex-master `msg_4b76bd1bedb8` (STOCK-D7-EXTENSION-CONTRACT-PREFLIGHT). 웹 뼈대·확장 코드·도메인·DB 쓰기·키 등록/발급·실제 API 호출 0. 다른 담당 경로 수정 0.
근거 결정: 주인님 D2(회원 본인 키)·D6(부분 공용: 공시 목록만 운영자 키)·D7(키 가져다 쓰기·서버 대행 없음·무료 등급·초안 파일 가져오기) — `docs/analysis-stock-20261128/PLAN_20261128_STOCK_PROGRAM.md` §0·§8(커밋 `55bc2f021`·`62c98cdb8`·`2faef34d0`).
읽은 기준 코드(수정 0): `commercial-land-trade-alert/src/lib/extensionAuth.ts`(26줄 전체), `src/app/api/extension/ai-key/route.ts`, `extension/background.js`(427행 근처), `extension/web-bridge.js`(1~45행), `extension/manifest.json`, `docs/EXTENSION_RELEASE_RULES.md` §1·§1-1·§1-2, 주식 `stock-market-dashboard/src/lib/dataConnectionContract.mjs`.

## 1. 구성

```
[주식 웹 앱(아직 없음)]                       [주식 크롬 확장 stock-market-dashboard/extension/(아직 없음)]
 로그인·권한(requireProgramAccess)              연결 코드(extToken)만 chrome.storage.local에 보관
 관심종목 코드·조건 설정 저장(RLS)  ◄── 설정 읽기 ── /api/extension/settings
 공용 공시 목록(운영자 키, 서버만)              회원 키 받기 ── /api/extension/member-key?source=… (그 회원 본인 키, 호출마다)
                                                   │ 받은 키로 공공데이터포털·KRX·증권사를 확장이 직접 호출
 화면 ◄── web-bridge(같은 주소·같은 계정만) ──── 결과는 회원 PC(chrome.storage.local/IndexedDB)에만
                                                 서버로는 시세·조건 결과를 보내지 않음(상태 숫자만)
```

기준 선례: 상가·토지 실거래 알림 확장 — `ai-key` 라우트가 `verifyExtensionToken`으로 회원을 확인한 뒤 **그 회원 본인 키만** 건네고(「다른 키로 대신하지 않는다」), 확장은 「저장하지 않고 이번 호출에만 쓴다」(`background.js:427`).

## 2. 입력 (확장이 받는 것)

| 입력 | 어디서 | 규칙 |
|---|---|---|
| 연결 코드 | 회원이 웹에서 발급해 팝업에 붙여 넣음 | 서버는 SHA-256 해시만 저장(`personal_access_tokens.token_hash`, `program_slug` 한정, 폐기 가능) |
| 관심종목 코드·조건 설정 | `GET /api/extension/settings` | 동작 규칙 `buildServerSettingsPayload` 모양(코드·조건 id·숫자 설정)만. 키·시세 칸 없음 |
| 회원 본인 키 | `GET /api/extension/member-key?source=fsc-stock\|fsc-index\|krx\|broker` | 그 회원의 `user_api_keys` 해당 항목만. 없으면 「본인 키를 등록해 주세요」(401/404 성격), **다른 키로 대체 없음** |
| 날짜 | 확장 안 계산(거래일·휴장 `marketDate.mjs` 규칙, KRX 공식 휴장일) | 금융위 반영 시각(다음 영업일 13시 이후) 전이면 「아직 반영 전」 |
| 웹 화면 요청 | `window.postMessage`(web-bridge) | 주식 사이트 주소에서만, 정해진 요청 종류만. 화면은 **요청만** 하고 내용(키·자료)을 넘기지 못함 |
| 공용 공시 | 확장 입력 아님 | 웹 서버가 운영자 키로 따로 다룸(§4) |

## 3. 저장

| 자료 | 서버 | 회원 PC(확장) | 웹 화면 |
|---|---|---|---|
| 연결 코드 | 해시만 | 원문 1개(`chrome.storage.local`) | 없음 |
| 회원 키 | 공용 `user_api_keys`(기존, D7 「가져다 쓰기」로 서버에도 남음) | **저장 안 함** — 호출마다 받아 그 호출에만 | 절대 없음 |
| 관심종목 코드·조건 설정 | 저장(소유자 RLS, 계정 설정이라 30일 정리 제외) | 캐시 가능 | 표시 |
| 시세 원자료·지수 | **없음** | `chrome.storage.local`/IndexedDB, 「회원 PC 보관 통계」 예외로 최대 1년(조건 계산 60거래일 필요) | 같은 계정일 때 web-bridge로 받아 그림 |
| 조건 충족 기록·발생일 | 없음 | 위와 같음 | 같음 |
| 상태 숫자(마지막 수집 시각·오늘 호출 수·확장 버전) | 저장 가능(선례 `/api/extension/status`) | 있음 | 표시 |
| 카드뉴스 초안 파일 | 없음 | 회원 PC 내려받기(D7) | 만듦 |
| 공용 공시 목록 | 공용 표(운영자 키 수집, 목록·제목·링크만) | 없음 | 표시(공개 전에는 관리자만) |

## 4. 키 경계 (가장 중요한 규칙)

1. **운영자 키는 확장에 절대 넘기지 않는다.** `member-key` 라우트는 운영자 환경변수(`DATA_GO_KR_SERVICE_KEY` 등)를 읽지 않는다. 운영자 OpenDART 키는 서버의 공용 공시 수집에서만 쓴다.
2. 회원 키는 **그 회원 본인 것만**. 연결 코드로 확인한 `user_id`의 행만 읽고, 없으면 거부(다른 회원·운영자 키 폴백 0).
3. 확장은 키를 **저장하지 않는다**(선례와 같음). 로그·오류 문구·상태 보고·web-bridge 응답에 키를 싣지 않는다.
4. 웹 화면은 키를 볼 수 없다. web-bridge는 키를 돌려주는 요청 종류를 두지 않는다.
5. 연결 계정 = 로그인 계정일 때만 결과를 화면에 돌려준다(선례 `connectedEmail` 대조). 다르면 「확장을 연결한 계정으로 로그인해 주세요」.
6. 인증 순서는 웹과 같게: 정지 → 관리자 → 핸드폰 → 이용 권한(`programAccessUserIds`) → 마지막 사용 시각 기록(선례 `extensionAuth.ts`).
7. KRX·증권사 키: 아직 공용 항목이 없다 → **처음 한 번 공용 `user_api_keys`에 새 항목으로 등록**(회원 연동값 재사용 규칙)하고 같은 `member-key` 경로로 건네는 안(권장, 일관성). 증권사는 OAuth·계좌 정보라 공용 `member_platform_accounts` 구조 검토 필요 — 결정 전.
8. 서버 대행 호출 없음(D7): 서버는 시세 API를 회원 키로 부르지 않는다.

## 5. 확장 기본 사항 (규칙 문서 기준)

- 위치 `stock-market-dashboard/extension/`(EXTENSION_RELEASE_RULES 「프로그램 서브폴더 안 extension」), manifest `name` = 운영 등록 공식명(§1-1), 팝업 4단 표준(헤더·연결 계정·옵션·실행 버튼, §1-2), 배포 때 extension·ZIP·DB 버전 동시 맞춤(§1).
- `host_permissions` 후보: `https://apis.data.go.kr/*`(금융위), KRX OPEN API 서비스 주소(**미확인** — 약관 페이지 도메인과 실제 호출 도메인이 다를 수 있음), 증권사 API 주소(결정 뒤), 주식 웹 주소(content script는 이 주소에만). 쓰지 않는 권한(`debugger`·`tabs` 등)은 넣지 않는다(판단).
- 교차 출처(CORS): 확장 백그라운드에서 호출하므로 웹 화면 CORS 제한을 받지 않는다(선례). 각 기관 응답이 확장 호출을 막는지는 **미확인**.

## 6. 검수안 (구현 뒤 Mac 담당)

| 구분 | 확인 |
|---|---|
| 인증 | 연결 코드 없음·폐기·다른 프로그램 코드 → 401. 정지·핸드폰 없음·이용 권한 없음 → 401. 관리자 통과 |
| 회원 키 | A 회원 코드로 B 회원 키 요청 불가(`user_id` 고정). 키 없는 회원 → 안내, 응답 본문에 다른 키 0. **응답·로그 어디에도 운영자 환경변수 값 0**(합성 운영자 값을 심어 검사) |
| 키 비저장 | 수집 후 `chrome.storage.local`·IndexedDB 전체를 덤프해 합성 회원 키 문자열 0 |
| 서버 전송 | 확장 → 우리 서버 요청 목록에 시세·조건 결과·키 0(상태 숫자·설정 읽기만). 동작 규칙 `checkServerPayload` 재사용 |
| web-bridge | 다른 주소(origin)에서 보낸 메시지 무시, 정해지지 않은 요청 종류 무시, 연결 계정 ≠ 로그인 계정 → 자료 0, 화면이 넣은 값으로 확장 자료가 바뀌지 않음 |
| 빈·오류 상태 | 확장 미설치·키 없음·키 오류/만료·한도 초과·반영 전·휴장·빈 응답·형식 오류 → `MEMBER_STATUS` 문구, 다른 날·다른 키 대체 0(`normalizeMemberResponse` 재사용) |
| 회원 격리 | 같은 PC에서 계정 바꿔 연결 → 이전 계정 자료가 새 계정 화면에 안 보임(`assertSingleOwner`) |
| 공용 공시 | 확장 경로와 무관, 공개 플래그 꺼짐 = 관리자만, 본문·첨부 칸 0, 출처·권리 안내 문구(`2faef34d0` 기준) |
| 표시 | 출처 문구(공공누리 제4유형·「KRX 통계정보」·DART 제1유형), 「실시간 아님」, 매수·매도 판단 표현 0 |
| 규칙 문서 | manifest 이름 = 공식명, 팝업 4단, 버전 동기화, 배포 후 검증 스크립트 |

## 7. 미확인·결정 필요

1. KRX OPEN API 실제 호출 도메인과 확장 호출 허용 여부(미확인).
2. KRX·증권사 회원 키 저장 위치: 공용 `user_api_keys` 새 항목(권장) vs 확장 로컬 — 결정.
3. 회원 PC 보관 기간(최대 1년 범위 안에서 몇 일) — 주인님 결정.
4. 웹 앱 뼈대(Next.js·권한·도메인·`programs` 등록)가 먼저 필요 — 순번은 Master.
5. 운영자 OpenDART 키 종류(개인용 vs 기업용+고정 IP)·Vercel 고정 송신 IP 설정·비용 — Master 정정대로 미확정.
