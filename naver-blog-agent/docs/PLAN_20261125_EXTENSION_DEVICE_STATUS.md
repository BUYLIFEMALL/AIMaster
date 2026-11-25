# PLAN 2026-11-25 — 확장 연결 기기 표시(EXT-DEVICE-STATUS) 설계

- 작성: [역할: blog] Claude(Blog) CC-BLOG-01(윈도우) · 배정 Master `msg_c439bd0022da`
- 상태: **설계만(코드 변경·빌드·배포 0)**. 착수는 Master 지시 후.
- 출처: `docs/IMPROVEMENTS.md` 2026-10-24 간편 모드 실제 입력 시험의 후보 ③ — 「연결된 확장이 주인님이 보는 크롬이 아닌 다른 브라우저·PC에 있었을 수 있다」는 원인 추정을 회원이 화면에서 바로 확인하게 하려는 것.
- 금지 범위(이 설계 전체): PC 이름 자동 수집, 브라우저 지문 수집, 확장 권한 추가, 운영 회원 데이터 조회.

## 1. 지금 상태(코드 읽기, v2.31)

| 항목 | 현재 |
|---|---|
| 표 | `nba_extension_tokens`(id·user_id·token·pair_code·pair_code_expires_at·device_name·last_ping_at·created_at), RLS 소유자 정책 있음 — 열 추가 불필요 |
| 연결 번호 발급 | `api/extension/auth` GET: 새 행(pair_code 있음, device_name `"Chrome Browser"`) + 이 회원의 기한 지난 미사용 번호 행 삭제 |
| 연결 완료 | `api/extension/auth` POST: pair_code를 비우고 `device_name = deviceName || "Chrome Browser"`, `last_ping_at = now` |
| 확장이 보내는 이름 | `extension/background.js` 80줄 `deviceName:'Chrome'` 고정 → 모든 기기가 「Chrome」 |
| 마지막 확인 갱신 | `api/extension/task`(확장 알람 30초마다 `pump`), `api/extension/status`(heartbeat·상태 확인) |
| 연결 해제 | 확장 팝업 `/disconnect` → `status` POST `disconnect:true`가 그 토큰 행 삭제 |
| 웹 화면 표시 | **없음**(`SettingsClient.tsx`는 연결 번호 발급·ZIP 안내만) |

## 2. 두 안 비교

| | 1안 최소안 | 2안 일반 OS·브라우저 표기 추가 |
|---|---|---|
| 화면에 보이는 이름 | 「크롬 확장 #1」처럼 연결 순번 + 연결한 날 | 「Windows · Chrome」「macOS · Edge」 같은 일반 표기 + 연결한 날 |
| 확장 변경 | 없음 | `background.js` 연결 요청 한 곳(80줄) |
| 표기 출처 | — | `chrome.runtime.getPlatformInfo().os`(표준 API, 추가 권한 없음) + `navigator.userAgentData.brands`(저엔트로피 기본값, 고엔트로피 `getHighEntropyValues` 쓰지 않음) |
| 서버 처리 | 그대로 | `auth` POST에서 허용 목록으로만 정규화: OS ∈ {Windows, macOS, Linux, ChromeOS}, 브라우저 ∈ {Chrome, Edge, Whale}, 그 밖은 「기타」, 자유 글자는 버림(최대 40자) |
| 이전 확장(이미 연결된 행) | 「Chrome」/「Chrome Browser」 → 「브라우저 정보 없음(이전 확장)」 | 같음(다시 연결하면 새 표기) |
| 배포 | 웹만 | 웹 + 확장 manifest·ZIP·DB `extension_version` 함께 |
| 문제 해결력 | 기기가 몇 개인지·어느 것이 최근 살아 있는지 | 위 + 어느 PC·브라우저인지 구별(같은 OS·브라우저 두 대는 여전히 구별 못 함 → 연결한 날로 구별) |

**추천: 2안(1안의 목록·상태 표시를 포함).** 2026-10-24 사례(다른 브라우저 확장이 작업을 가져감)는 「Windows · Edge」처럼 종류가 보여야 바로 알아챈다. 확장 변경은 한 줄 수준이고 다음 에이전트 배포 묶음(ZIP)에 실어 보내면 따로 빌드할 일이 없다. 1안만 먼저 하고 2안을 뒤에 붙이는 순서도 가능하다(같은 파일 재수정 1회 추가).

## 3. 공통 설계(두 안 모두)

### 3-1. 읽기 API — 새 `src/app/api/extension/devices/route.ts` (GET)
- 권한: `checkProgramAccessApi()`(로그인 + 에이전트 이용 권한, redirect 없음) → 실패 401/403 JSON. `dynamic = "force-dynamic"`, `fetchCache = "force-no-store"`, 응답 `Cache-Control: no-store`.
- 조회: `createAdminClient()` + **`.eq("user_id", 본인)` + `.is("pair_code", null)`**(연결 완료 행만). 고르는 열은 `id, device_name, created_at, last_ping_at`만 — **`token`·`pair_code`·`pair_code_expires_at`은 select 하지 않는다**(응답에 넣지 않는 것뿐 아니라 읽지도 않음).
- 정렬 `last_ping_at desc nulls last`, 최대 20행.
- 응답 `{ devices: [{ id, label, connectedAt, lastSeenAt, state }] }`, `now`는 서버 시각 기준으로 계산.

### 3-2. 행 종류별 처리
| 행 | 처리 |
|---|---|
| 연결 완료(pair_code 없음) | 목록에 표시 |
| 연결 대기(pair_code 있음, 10분 안) | 표시 안 함(아직 기기가 아님) |
| 기한 지난 미사용 번호 | 표시 안 함(GET 발급 때 기존 정리 그대로) |
| 연결 완료인데 `last_ping_at` 없음 | 「확인 기록 없음」 |
| 오래 신호 없음(30일 넘음) | 「오래 전 확인」으로 표시만, **자동 삭제하지 않음**(정리 정책은 별도 결정) |
| 확장에서 해제한 기기 | 행이 이미 삭제됨 → 자연히 사라짐 |

### 3-3. 상태 문구(최근 확인 ≠ 현재 접속)
`last_ping_at`은 「그 브라우저의 확장이 마지막으로 서버에 신호를 보낸 시각」이지 「지금 접속 중」을 보장하지 않는다. 그래서 세 단계로만 말한다.
- **지금 켜져 있음**: 90초 이내(확장 알람 30초 × 3) — 「이 브라우저가 열려 있어 작업을 가져갈 수 있습니다」
- **최근 확인 n분/n시간 전**: 24시간 이내
- **오래 전 확인 / 확인 기록 없음**
- 카드 아래 고정 안내: 「확장이 켜져 있어도 그 브라우저에서 네이버에 로그인돼 있어야 입력이 됩니다. 여러 기기가 켜져 있으면 먼저 확인한 기기가 작업을 가져갑니다 — 쓰지 않는 기기는 그 브라우저 확장 팝업에서 연결을 해제해 주세요.」
- 화면은 들어올 때 1회 + 「새로고침」 버튼으로만 읽는다(주기 폴링 없음).
- 웹에서 직접 해제 버튼은 이번 범위 밖(삭제 쓰기 API가 새로 필요 — 별도 승인).

### 3-4. 화면
`src/app/(dashboard)/settings/SettingsClient.tsx` 「크롬 확장프로그램 연동」 카드 안, 연결 버튼 아래에 「연결된 확장」 목록(이름·연결한 날·상태 배지). 0개면 「아직 연결된 확장이 없습니다」. 간편 설정(`/quick/settings`)에도 같은 컴포넌트 1줄 연결(선택).

## 4. 필요 파일

| 파일 | 1안 | 2안 |
|---|---|---|
| 새 `src/lib/extensionDevices.ts` — 순수 함수 `publicDevice(row, now)`·`deviceState(lastPingAt, now)`·`deviceLabel(name, index)` (+2안 `normalizeDeviceName(raw)`) | ○ | ○ |
| 새 `src/app/api/extension/devices/route.ts` | ○ | ○ |
| 새 `src/components/settings/ExtensionDevices.tsx` + `SettingsClient.tsx` 연결 | ○ | ○ |
| `src/app/api/extension/auth/route.ts` POST — `normalizeDeviceName` 적용 | — | ○ |
| `extension/background.js` 80줄 — `getPlatformInfo`·`userAgentData.brands`로 일반 표기 | — | ○ |
| `extension/manifest.json`·ZIP·`lib/version.ts`·DB 버전 | 웹 버전만 | 함께(배포 때) |
| DB 마이그레이션 | 없음 | 없음 |

## 5. 시험(먼저 쓰고 실패 확인 → 구현)

새 `scripts/test-extension-devices.cjs`(기존 방식: `ts.transpileModule` + `vm`):
1. `publicDevice` 결과 키가 정확히 `id·label·connectedAt·lastSeenAt·state` — token·pair_code가 들어 있는 행을 넣어도 결과에 없음.
2. `deviceState`: 89초 → 지금 켜져 있음, 91초·23시간 → 최근 확인, 25시간 → 오래 전, null → 확인 기록 없음, 미래 시각(시계 오차) → 지금 켜져 있음.
3. 라우트 정적 검사: `checkProgramAccessApi` 호출, `eq("user_id"`·`is("pair_code", null)` 존재, select 문자열에 `token`·`pair_code` 없음, no-store 머리글.
4. (2안) `normalizeDeviceName`: 「Windows · Chrome」 통과, `<script>`·60자·임의 PC 이름 → 「기타」 또는 버림, 「Chrome」「Chrome Browser」 → 이전 확장 표기.
5. (2안) 확장 정적 검사: `background.js`에 `getHighEntropyValues` 없음, manifest `permissions` 변화 없음.
- 기존 시험 `test-extension-bridge`·`test-extension-results`·`test-extension-tabs`·`test-quick-refresh` 재실행, `tsc --noEmit`.
- 실제 화면 확인은 배포 뒤 시험 계정 1회(목록 보기만, 전송 없음).

## 6. 비용·배포
- 개발·시험: 비용 없음(로컬). 유료 AI 호출 없음.
- 배포: 작은 수정 → 다음 에이전트 배포(v2.32 이후) 묶음에 함께. 2안은 확장 ZIP 재생성 포함.
