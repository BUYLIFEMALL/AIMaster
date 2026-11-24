# 공간 도메인 중복 막기 — 읽기 설계 (2026-11-25, [역할: workspace] CC-WORKSPACE-01)

요청: Master `msg_99476b1874e3`·`msg_fbbd083a7e15`(1번 읽기 설계). 근거는 저장소 코드와 합성 예시뿐이다 — **운영 DB 조회·쓰기 0, 마이그레이션 파일·적용 0, 코드 변경 0**. 구현은 이 문서 검토 뒤 별도 배정.

## 1. 결론 요약

- 공간 도메인(`space.domain`, 주소 `/<도메인>/…`·공개 사이트 `<도메인>.litpage.site`)은 **DB 차원의 고유 보장이 없다**. 저장은 `records.data` TEXT 안의 JSON 값이고 이 칸에 색인도 제약도 없다(`db.ts` 218~231).
- 중복이 생기는 길은 셋: 공간 생성의 무작위 도메인(중복 확인 없음), 도메인 변경의 잠금 밖 확인(경합), 데모 공간의 직접 저장.
- **가장 현실적인 위험은 공간 생성**: 기본 이름 `'내 워크스페이스'`(`runtime.ts` 168)와 한글·한자 이름은 모두 `workspace####`(1000~9999)가 된다 → 같은 바탕 공간이 100개면 한 쌍 이상 겹칠 확률 약 42%(합성 계산, §4).
- 권장: 1단계 코드만(생성 때 중복 회피 + 변경 때 도메인 단위 advisory 잠금) → 2단계 기존 중복 점검·정리 → 3단계 부팅 DDL로 고유 색인(최종 보장). 단계마다 되돌리기 가능.

## 2. 도메인을 쓰는 경로(등록·수정·이관)

| 경로 | 위치 | 정규화 | 중복 처리 | 문제 |
|---|---|---|---|---|
| 공간 생성 | `seed.ts` 122 `createWorkspace` → 136 `slugDomain(name)`(41) | 소문자·NFKD·영숫자만 24자 + 난수 1000~9999 | **없음** | 한글·한자·기본 이름은 바탕이 전부 `workspace` → 9,000칸에서 생일 충돌 |
| ↳ 호출: 공간 만들기 RPC | `runtime.ts` 166(기본 이름 `'내 워크스페이스'`), `handlers.ts` 313(원본 `'My Workspace'`) | 위와 같음 | 없음 | 이 앱은 `runtime.ts` 쪽을 씀(OVERRIDES) |
| ↳ 호출: 부트스트랩 | `bootstrap.ts` 22(환경변수 이름 또는 `'Workspace'`) | 위와 같음 | 없음 | 설치 초기 1회 |
| ↳ 호출: 데모 | `demoSandbox.ts` 122 생성 뒤 126~127 `demo-`+hex12로 `saveRecord` 직접 덮어씀 | 소문자 hex | 없음 | 충돌 확률은 무시할 수준(2^48)이지만 확인 경로 밖 |
| 템플릿 공간 | `seed.ts` 291 `'templates'` 고정 | — | 없음 | 회원이 먼저 `templates`를 가지면 겹침(아래 §3 예시 C) |
| 도메인 변경 | `workspace.ts` 229 `setSpaceDomain` | trim·소문자·`DOMAIN_RE`(193) `^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$` | 잠금 **밖**에서 `json_extract` 조회(236) → 다른 공간이면 거부 | 두 공간이 동시에 같은 값 → 둘 다 조회 통과 → `updateSpace`는 자기 space만 잠금 → 둘 다 저장 |
| 사용 가능 확인 | `workspace.ts` 222 `checkSpaceDomain` | 위와 같음 | 조회만 | 화면 안내용(보장 아님) |
| 편집기 거래 | `authz.ts` 393 | — | `domain`은 금지 칸(설정 API만) | 막혀 있음(경로 아님) |
| 공간 삭제 | `workspace.ts` 164·178 `deleteWorkspace` | — | `deleted_time`만 표시, 도메인 유지 | 삭제 공간이 계속 점유(현재 조회도 삭제 제외 안 함 — 일관됨) |
| 이관류 | `move.ts` 164(페이지 이동)·`multiAccount.ts` 165(도메인 가입)·`membership.ts` | — | 도메인 읽기만 | 쓰기 경로 아님 |

## 3. 중복이 생기면 생기는 일(합성 예시)

- **예시 A(생성 충돌)**: 회원 갑·을이 각각 이름을 바꾸지 않고 공간을 만들었고 둘 다 `workspace4821`이 됨. 갑이 을의 공간에 초대받아 두 공간 모두 소속 → 웹 `routeSpace.ts` 12·`Workspace.tsx` 77은 내 공간 목록에서 **첫 일치**로 이동 → `/workspace4821/…` 주소가 어느 공간을 열지 목록 순서에 달림.
- **예시 B(공개 사이트)**: 두 공간 모두 홈페이지를 공개 → `getSiteHome`(`workspace.ts` 540)은 `…WHERE json_extract(data,'$.domain') = ?` `.get`(한 행, 순서 미정) → `workspace4821.litpage.site`가 **다른 공간의 공개 홈**을 보여 줄 수 있음(공개 페이지만이라 권한 밖 노출은 아니지만 엉뚱한 사이트).
- **예시 C(변경 경합)**: 병·정이 동시에 도메인을 `acme`로 바꿈 → 두 요청 모두 236행 조회 시점엔 `acme` 없음 → 둘 다 저장. 이후 `checkSpaceDomain('acme')`는 `.get` 한 행만 보고 판정.
- 알림·메일 링크(`notify.ts` 148~261, `digests.ts`)는 공간 객체의 도메인으로 주소를 만들므로 링크 자체는 같고, 여는 순간 예시 A의 모호성을 탄다.

## 4. 충돌 확률(합성 계산, 같은 바탕 `workspace` 기준, 접미 9,000칸)

| 같은 바탕 공간 수 | 한 쌍 이상 겹칠 확률 |
|---|---|
| 10 | 0.5% |
| 50 | 12.7% |
| 100 | 42.4% |
| 150 | 71.3% |
| 200 | 89.2% |

계산: `1 - Π(1 - (k-1)/9000)`. 운영 실제 공간 수는 조회하지 않음(지시 범위 밖) — 2단계 점검 SQL로 확인.

## 5. 제약 범위 제안

- 대상: `tbl = 'space'` 행의 `data`의 `$.domain` 값. **삭제된 공간 포함**(지금처럼 삭제 공간도 점유 — 되살리기·감사 기록과 일관, 바꾸면 되살릴 때 충돌 처리가 새로 필요).
- 값 형식: 쓰는 경로가 모두 소문자 ASCII(`DOMAIN_RE`·`slugDomain`·hex·`templates`)라 대소문자 접기 불필요. 다만 색인은 `lower()`를 씌워 앞으로의 실수를 막는 안(조회 쪽도 같은 식으로 맞춰야 색인을 씀)과 값 그대로 쓰는 안 중, **값 그대로 + 쓰는 쪽 정규화 유지**를 권장(조회 코드 변경 최소).
- 도메인이 없는 공간(`null`)은 고유 제약에서 빠짐(PG는 NULL끼리 같지 않음) — 현재 생성 경로는 항상 값을 넣음.
- 예약어(범위 밖, 관련 발견): 앱 고정 경로(`src/app`: `api` `book` `calendar-sync` `files` `form` `guide` `inbox` `login` `portal` `public` `receipts` `settings` `v1`)와 같은 도메인은 공간 주소가 막힘 → `DOMAIN_RE` 옆에 예약어 목록을 두는 후속 제안.

## 6. 단계별 구현 초안(코드·SQL 초안, 적용 0)

### 1단계 — 코드만(스키마 변경 없음)
- 도메인 단위 직렬화: `setSpaceDomain`에서 `updateSpace` 거래 안 첫머리에 `select pg_advisory_xact_lock(hashtextextended('aww-space-domain:' || $1, 0))`(새 도메인 기준) → 잠근 뒤 같은 조회(삭제 포함)로 다른 공간이 쓰고 있으면 거부 → 저장. 같은 도메인을 노리는 두 요청이 차례로만 판정됨.
- 생성 중복 회피: `createWorkspace` 거래 안에서 후보 도메인마다 같은 advisory 잠금 → 조회 → 비어 있으면 사용, 차 있으면 새 난수로 최대 N회(예: 8) → 그래도 실패하면 접미를 길게(예: base36 6자리) 한 번 더. 바탕이 `workspace`로 떨어지는 경우(한글 이름 등)는 처음부터 긴 접미를 쓰는 안도 함께 제시(새 공간 주소 모양만 바뀜, 기존 공간 영향 0).
- 데모: `demoSandbox.ts` 127도 같은 확인 함수를 거치게(또는 생성 때 바로 `demo-…`를 넘겨 한 번에).
- 시험(전용 DB): 동시 두 `setSpaceDomain` 같은 값 → 하나만 성공(holdRows 기법), 생성 충돌 강제(난수 고정 주입) → 재시도로 다른 도메인, 삭제 공간 도메인은 여전히 거부.

### 2단계 — 기존 중복 점검·정리(운영 실행은 Master·주인님 승인 뒤)
- 점검(읽기 전용) 초안:
  ```sql
  select aww.json_extract(data, '$.domain') as domain, count(*) as n,
         array_agg(id order by aww.json_num(data, '$.created_time')) as ids
  from aww.records where tbl = 'space'
  group by 1 having count(*) > 1 order by n desc;
  ```
- 정리 원칙: 가장 먼저 만든(살아 있는) 공간이 도메인 유지, 나머지는 `<도메인>-<hex4>`로 변경. **원시 `UPDATE` 금지** — 서버의 `updateSpace` 경로로 바꿔 `version`·`changes` 기록(열린 화면 동기화)과 `workspace_domain_changed` 감사가 남게 한다(일회성 관리 스크립트, 전용 DB에서 먼저 합성 중복으로 시험).
- 부작용: 바뀐 공간의 옛 주소·북마크·공개 사이트 주소가 끊김 → 소유자 알림 문구 또는 옛 도메인 기억(`previous_domains`) 후속 여부를 결정 항목으로.

### 3단계 — 고유 색인(최종 보장)
- 위치: 이 앱은 표·색인을 부팅 DDL(`db.ts` 218 `db.exec`)로 만든다 → 같은 블록에 한 줄 초안:
  ```sql
  CREATE UNIQUE INDEX IF NOT EXISTS idx_records_space_domain
    ON records ((json_extract(data, '$.domain'))) WHERE tbl = 'space';
  ```
  `aww.json_extract`는 `immutable`(init 마이그레이션 41행)이라 식 색인 가능.
- **주의**: 기존 중복이 남아 있으면 부팅 DDL이 실패해 서버 전체가 멈춘다 → 반드시 2단계 점검 결과 0건 확인 뒤, 또는 부팅 DDL 대신 운영에서 `CREATE UNIQUE INDEX CONCURRENTLY`를 먼저 수동 적용하고 부팅 DDL은 `IF NOT EXISTS`로 따라가게.
- 위반 처리: `setSpaceDomain`·`createWorkspace`에서 PG `23505`(이 색인 이름)를 잡아 각각 「이미 사용 중인 도메인」·재시도로 변환(1단계 잠금이 있으면 정상 경로에선 거의 안 남).
- 조회 이득: `getSiteHome`·`checkSpaceDomain`의 `json_extract` 비교가 이 색인을 써서 전체 스캔이 사라짐(식이 같아야 함 — 현재 식과 동일).

## 7. 되돌리기

| 단계 | 되돌리는 법 | 데이터 영향 |
|---|---|---|
| 1 | 코드 커밋 되돌리기 | 없음(새로 만든 공간의 도메인 모양만 남음) |
| 2 | 감사 기록 `workspace_domain_changed`의 `oldValue`로 `setSpaceDomain` 다시(옛 값이 비어 있을 때) | 되돌리면 중복이 다시 생김 — 3단계 전이어야 함 |
| 3 | `DROP INDEX IF EXISTS idx_records_space_domain` + 부팅 DDL 줄 제거 | 없음 |

## 8. 결정 항목(Master·주인님)

1. 삭제 공간이 도메인을 계속 점유할지(권장: 유지).
2. 한글·기본 이름 공간의 새 도메인 모양(권장: 바탕 `workspace` 대신 긴 무작위 접미).
3. 2단계 정리 때 옛 주소 처리(알림만 / 옛 도메인 기억 후속).
4. 3단계 적용 방식(부팅 DDL / 운영 `CONCURRENTLY` 선적용).
5. 예약어 목록 추가를 같은 묶음으로 할지.
