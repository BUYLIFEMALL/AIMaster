# 공간 도메인 중복 막기 — 읽기 설계 (2026-11-25, [역할: workspace] CC-WORKSPACE-01)

요청: Master `msg_99476b1874e3`·`msg_fbbd083a7e15`(1번 읽기 설계). 근거는 저장소 코드와 격리 PostgreSQL의 합성 시험이다. 제품 구현과 운영 중복 점검·마이그레이션 적용은 별도 결정 항목이다.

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
- **`templates` 예약(검수 반영 ②-1)**: 템플릿 공간은 시드(`seed.ts` 291)가 고정 id로 `upsert`하며 도메인 `templates`를 쓴다. 지금은 회원이 `setSpaceDomain('templates')`를 시도하면 템플릿 공간이 이미 있을 때만 거부된다 — **새로 설치해 템플릿 시드가 아직 돌지 않은 순간**에는 회원 공간이 먼저 `templates`를 가질 수 있고, 그 뒤 시드가 같은 도메인으로 저장된다(현재는 조용히 중복, 고유 색인 뒤에는 **시드 저장이 23505로 실패**). 대책: `templates`를 예약어로 두어 회원 경로(`setSpaceDomain`·`checkSpaceDomain`)에서 항상 거부, 시드는 예약어 검사 밖(고정 id 공간만 그 값 사용). 서버 여러 대가 동시에 시드를 돌려도 같은 id `upsert`라 도메인 충돌은 없음(행 하나). 2단계 점검에서 `templates`를 가진 회원 공간이 나오면 그 공간을 정리 대상(이름 변경)으로 둔다.
- **고정 ID 외 `templates` 단독 선점 점검(검수 반영 A2)**: 중복 점검(`having count(*) > 1`)은 회원 공간 **하나만** `templates`를 가진 경우(템플릿 공간 시드가 아직 없거나 다른 도메인인 경우)를 잡지 못한다. 별도 읽기 점검을 둔다:
  ```sql
  select id, aww.json_extract(data, '$.deleted_time') as deleted_time
  from aww.records
  where tbl = 'space' and aww.json_extract(data, '$.domain') = 'templates'
    and id <> '00000000-0000-4000-8000-00000000c0de';  -- seed.ts 249 TEMPLATE_SPACE_ID
  ```
  결과가 1행 이상이면(삭제 공간 포함) 고유 색인 전에 그 공간을 정리 대상으로 넣는다 — 색인 뒤 시드가 고정 ID로 `templates`를 저장하려다 23505로 실패하는 것을 막기 위함. 다른 예약어를 추가하면 같은 형식으로 점검한다.

## 6. 단계별 구현 초안(코드·SQL 초안, 적용 0)

### 1단계 — 코드만(스키마 변경 없음)
- 도메인 단위 직렬화: `setSpaceDomain`에서 `updateSpace` 거래 안 첫머리(어떤 행 잠금보다 먼저)에 `select pg_advisory_xact_lock(hashtextextended('aww-space-domain:' || $1, 0))`(새 도메인 기준) → 잠근 뒤 같은 조회(삭제 포함)로 다른 공간이 쓰고 있으면 거부 → 저장. 같은 도메인을 노리는 두 요청이 차례로만 판정됨.
- 생성 중복 회피: `createWorkspace` 거래 안에서 후보 도메인마다 **기다리지 않는** `pg_try_advisory_xact_lock(같은 키)` → 못 잡으면(다른 거래가 같은 후보를 판정 중) 그 후보는 버리고 다음 난수 → 잡았으면 조회 → 비어 있으면 사용, 차 있으면 다음 후보. 최대 N회(예: 8) → 그래도 실패하면 접미를 길게(예: base36 6자리) 한 번 더, 그것도 실패하면 거래 전체 오류(재시도 안내). 바탕이 `workspace`로 떨어지는 경우(한글 이름 등)는 처음부터 긴 접미를 쓰는 안도 함께 제시(새 공간 주소 모양만 바뀜, 기존 공간 영향 0).
- **교착 회피 규칙(검수 반영 ①)**: 한 거래가 **기다리는** advisory 잠금은 최대 하나(`setSpaceDomain`의 새 도메인 키)이고, 그것도 행 잠금보다 먼저 잡는다. 생성은 후보 키를 여러 개 시도하되 모두 비대기(`try`)라 남의 키를 기다리는 일이 없다. 따라서 「A가 후보1 보유→후보2 대기, B가 후보2 보유→후보1 대기」 같은 교차 순서 순환이 생기지 않는다. 생성은 새 space 행만 만들고 `user_root` 등은 기존 정렬 잠금 규칙을 따르며, 도메인 키를 쥔 채 그 행들을 기다리는 쪽(`setSpaceDomain`)은 `user_root`를 잡지 않으므로 둘 사이 순환도 없다. 잠금 해제는 거래 끝(xact 잠금)이라 실패 경로에서도 남지 않는다.
- 교차 순서 검증(전용 일회성 DB): (가) 생성 두 거래에 난수 순서를 반대로 고정 주입(A: x1→x2, B: x2→x1)하고 첫 후보 판정 뒤 멈추게 해 겹침 → 둘 다 교착 오류 없이 끝나고 서로 다른 도메인 (나) `setSpaceDomain('x')`가 키를 쥔 채 멈춘 동안 생성이 후보 `x`를 시도 → 생성은 `x`를 건너뛰고 다른 도메인 (다) `setSpaceDomain` 두 개가 같은 값 → 하나만 성공, 다른 하나 「이미 사용 중」 (라) `pg_locks`에 거래 끝 뒤 advisory 잔여 0.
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
- **한계(검수 반영 ②-2): 옛 주소가 다른 보유자에게 남는다.** 정리 뒤 옛 도메인 `d`는 유지된 공간 K의 것이므로, 이름이 바뀐 공간 R의 회원이 가진 옛 링크 `/d/<페이지>`·`d.litpage.site`는 「끊김」이 아니라 **K로 연결**된다. 페이지 주소는 페이지 id를 담아 권한 판정이 R의 내용을 K 쪽에 보여 주지는 않지만(권한 밖 노출 없음), 공개 사이트 주소는 K의 공개 홈을 보여 주고 R 회원에게는 「다른 워크스페이스」로 이동한 것처럼 보인다. `previous_domains`로 돌려보내기는 `d`의 현재 주인 K와 겹치므로 불가 — 그래서 **어느 공간이 `d`를 유지할지가 곧 제품 결정**이다(기본안: 가장 오래된 살아 있는 공간, 대안: 공개 사이트를 켠 공간 우선). 정리 대상 두 소유자 모두에게 알림을 보내는 안을 결정 항목에 둔다.

### 3단계 — 고유 색인(최종 보장)
- 위치: 이 앱은 표·색인을 부팅 DDL(`db.ts` 218 `db.exec`)로 만든다 → 같은 블록에 한 줄 초안:
  ```sql
  CREATE UNIQUE INDEX IF NOT EXISTS idx_records_space_domain
    ON records ((json_extract(data, '$.domain'))) WHERE tbl = 'space';
  ```
  `aww.json_extract`는 `immutable`(init 마이그레이션 41행)이라 식 색인 가능.
- **스키마·대상 표·식·조건 명시(검수 반영 A2)**
  - 대상: 스키마 `aww`(init 마이그레이션 25행 `create schema aww authorization aww_app`)의 표 `aww.records`. 부팅 DDL은 앱 계정(`aww_app`)으로 실행되고 그 계정의 `search_path = aww, extensions`(init 35행)라 위 한 줄의 `records`·`json_extract`는 `aww.records`·`aww.json_extract`로 해석된다.
  - **관리 계정 수동 실행(운영 `CONCURRENTLY` 선적용)은 경로가 다르므로 반드시 스키마를 적는다**:
    ```sql
    CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_records_space_domain
      ON aww.records ((aww.json_extract(data, '$.domain'))) WHERE tbl = 'space';
    ```
  - 고유 식: `aww.json_extract(data, '$.domain')`(문자 값, 없는 경로는 NULL → 고유 대상 아님). 조건: `tbl = 'space'`(같은 표의 다른 종류 행은 대상 밖).
  - 조회 일치: 서버 조회(`workspace.ts` 226·236·540)의 `json_extract(data, '$.domain') = ?`는 같은 함수·같은 상수로 해석되므로 플래너가 이 부분 색인을 쓸 수 있다(조건 `tbl = 'space'`도 조회에 있음). 함수 이름을 바꾸거나 `lower()`를 씌우면 일치가 깨지므로 둘을 함께 바꾼다.
  - 색인 소유(A3 정정, Master `msg_3db0f29c171c`): PostgreSQL 17의 `ALTER INDEX`는 `OWNER TO`를 지원하지 않고, 색인은 만들 때 **표의 소유자(`relowner`)를 그대로 물려받는다**(관리 계정이 만들어도 표 `aww.records`의 소유자). 그래서 소유권 변경 지시는 두지 않고, 아래 확인 SQL에서 **표와 색인의 `relowner`가 같은지**만 확인한다(다르면 예상 밖 상태 → 판정 단계로).
- **주의**: 기존 중복이 남아 있으면 부팅 DDL이 실패해 서버 전체가 멈춘다 → 반드시 2단계 점검 결과 0건 확인 뒤, 또는 부팅 DDL 대신 운영에서 `CREATE UNIQUE INDEX CONCURRENTLY`를 먼저 수동 적용하고 부팅 DDL은 `IF NOT EXISTS`로 따라가게. 부팅 DDL의 일반 `CREATE INDEX`는 만드는 동안 `records` 쓰기를 막으므로(큰 표) 운영 첫 생성은 `CONCURRENTLY`가 원칙.
- **INVALID 잔여(검수 반영 ③)**
  - 정의: `CREATE UNIQUE INDEX CONCURRENTLY`가 도중에 실패(그사이 새 중복 발생·취소·교착·연결 끊김)하면 색인이 지워지지 않고 `pg_index.indisvalid = false`로 남는다. 조회에는 쓰이지 않지만 이후 쓰기 때 계속 갱신 비용이 들고, 고유 색인은 남은 상태에서도 새 쓰기에 고유 검사를 걸 수 있다(어느 쪽이든 「제약이 있다」고 믿으면 안 되는 상태).
  - 함정: 부팅 DDL의 `CREATE UNIQUE INDEX IF NOT EXISTS`는 **이름만 보고** 건너뛰므로, INVALID 색인이 남아 있으면 부팅은 성공하고 보장은 없는 상태가 된다.
  - 유효·준비 확인(읽기, 스키마 지정 — 다른 스키마의 같은 이름 색인을 잘못 보지 않게):
    ```sql
    select n.nspname, c.relname, i.indisunique, i.indisvalid, i.indisready,
           c.relowner = t.relowner as owner_same,
           pg_get_indexdef(i.indexrelid) as def
    from pg_index i
    join pg_class c on c.oid = i.indexrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_class t on t.oid = i.indrelid
    where i.indrelid = 'aww.records'::regclass          -- 대상 표 OID 고정(A3)
      and n.nspname = 'aww' and c.relname = 'idx_records_space_domain';
    ```
    적용 완료 = 아래 「정확 일치」 조건이 모두 참.
  - **이름 점유 확인(A4, Mac `msg_e48ecd005b52`)** — 색인 이름은 스키마 안에서 표·시퀀스·뷰와 **같은 이름 공간**을 쓴다. `aww` 안에 같은 이름의 **다른 종류 relation**이 있으면 `CREATE … IF NOT EXISTS`는 알림만 내고 건너뛰어 「있다」고 착각하게 된다:
    ```sql
    select c.oid, c.relkind, c.relowner, n.nspname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relname = 'idx_records_space_domain';     -- 모든 스키마
    ```
    `aww`에 행이 있고 `relkind <> 'i'`(표·뷰·시퀀스 등) → 중단. **다른 스키마에만** 같은 이름이 있으면 허용(이름 공간이 스키마마다 따로라 충돌 없음, 대상 판정은 항상 `nspname = 'aww'`).
  - **정확 일치 조건(A4, 2026-11-27 보완)**. `pg_get_expr`는 현재 `search_path`에서 함수 이름이 보이면 스키마를 생략한다. 검사 결과를 같은 문자열로 비교하도록 이 확인을 `search_path = pg_catalog`인 읽기 전용 거래 안에서 실행한다.
    ```sql
    begin read only;
    set local search_path = pg_catalog;

    select i.indisunique, i.indisvalid, i.indisready, i.indnatts, i.indnkeyatts, i.indkey::text,
           c.relowner = t.relowner as owner_same,
           pg_get_expr(i.indexprs, i.indrelid) as expr,
           pg_get_expr(i.indpred, i.indrelid) as pred,
           am.amname
    from pg_index i
    join pg_class c on c.oid = i.indexrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_class t on t.oid = i.indrelid
    join pg_am am on am.oid = c.relam
    where i.indrelid = 'aww.records'::regclass and n.nspname = 'aww' and c.relname = 'idx_records_space_domain';

    commit;
    ```
    `indisunique`·`indisvalid`·`indisready`·`owner_same`가 모두 참이고 `amname = 'btree'`여야 한다. 키 하나(`indnatts = 1`, `indnkeyatts = 1`, `indkey = '0'`, 0은 식 키), 식 `aww.json_extract(data, '$.domain'::text)`, 조건 `(tbl = 'space'::text)`을 대조한다. 하나라도 다르면 아래 판정으로 진행한다.
  - **판정 단계(A3·A4: 정의 불일치를 곧바로 지우지 않음, 위에서부터 첫 일치로 분류)**

    | 순서 | 분류 | 조건 | 처리 |
    |---|---|---|---|
    | 1 | 이름 점유(다른 종류) | `aww`에 같은 이름, `relkind <> 'i'` | 중단 — 그 relation은 건드리지 않음, 색인 이름 변경 여부 판단 |
    | 2 | **예상 밖 소유** | 색인 행 있음, `owner_same = false` | **가장 먼저 중단**(소유 상태 조사, 다른 판정·복구 진행 안 함) |
    | 3 | 예상 밖 정의 | 같은 이름·같은 표, 고유·키 수·식·조건·방식 중 하나라도 다름 | 중단 — 만든 주체·시각 확인(감사·배포 기록), Master·주인님 판단 뒤 이름을 바꿔 보존하거나 지움 |
    | 4 | 다른 표에 같은 이름 색인 | `aww`에 `relkind = 'i'`인데 `indrelid`가 `aww.records`가 아님 | 그 색인은 건드리지 않음, 우리 색인 이름 변경 판단 |
    | 5 | 우리 색인·미완료 | 정의 정확 일치, `indisvalid` 또는 `indisready`가 거짓 | 복구 기준으로 |
    | 6 | 완료 | 정확 일치 조건 모두 참 | 없음 |
    | — | 다른 스키마에만 같은 이름 | `aww`에 0행 | 허용(아직 없음 → 새로 만듦) |

  - 복구 기준(「우리 색인·미완료」 분류일 때만, 스키마 지정): (1) `DROP INDEX CONCURRENTLY IF EXISTS aww.idx_records_space_domain` (2) 2단계 중복 점검을 다시 돌려 0건 확인(실패 원인이 새 중복이면 그 공간도 정리) (3) 위 스키마 지정 `CREATE UNIQUE INDEX CONCURRENTLY` 재시도 (4) 다시 확인해 「완료」 분류 (5) 그 뒤에만 부팅 DDL 줄을 코드에 넣어 배포. 부팅 시 같은 유효성 확인을 읽기로 한 번 돌려 `false`면 오류 기록(서버는 계속 동작 — 1단계 잠금이 여전히 중복을 막음)하는 안을 함께 둔다.
  - `CONCURRENTLY`는 거래 블록 안에서 실행할 수 없으므로(PG 규칙) 운영 적용은 서버 코드가 아니라 별도 관리 실행으로 한다.
- 위반 처리: `setSpaceDomain`·`createWorkspace`에서 PG `23505`(이 색인 이름)를 잡아 각각 「이미 사용 중인 도메인」·재시도로 변환(1단계 잠금이 있으면 정상 경로에선 거의 안 남).
- 조회 이득: `getSiteHome`·`checkSpaceDomain`의 `json_extract` 비교가 이 색인을 써서 전체 스캔이 사라짐(식이 같아야 함 — 현재 식과 동일).

## 7. 되돌리기

| 단계 | 되돌리는 법 | 데이터 영향 |
|---|---|---|
| 1 | 코드 커밋 되돌리기 | 없음(새로 만든 공간의 도메인 모양만 남음) |
| 2 | 감사 기록 `workspace_domain_changed`의 `oldValue`로 `setSpaceDomain` 다시(옛 값이 비어 있을 때) | 되돌리면 중복이 다시 생김 — 3단계 전이어야 함 |
| 3 | `DROP INDEX CONCURRENTLY IF EXISTS aww.idx_records_space_domain` + 부팅 DDL 줄 제거(INVALID 잔여도 같은 명령, 스키마 지정) | 없음 |

## 8. 결정 항목(Master·주인님)

1. 삭제 공간이 도메인을 계속 점유할지(권장: 유지).
2. 한글·기본 이름 공간의 새 도메인 모양(권장: 바탕 `workspace` 대신 긴 무작위 접미).
3. 2단계 정리 때 옛 주소 처리(알림만 / 옛 도메인 기억 후속).
4. 3단계 적용 방식(부팅 DDL / 운영 `CONCURRENTLY` 선적용).
5. 예약어 목록 추가를 같은 묶음으로 할지(`templates`는 예약 권장).
6. 정리 때 옛 도메인을 유지할 공간 기준(가장 오래된 / 공개 사이트를 켠 공간)과 두 소유자 알림 여부.

## 9. 보완 이력

- 2026-11-28 **2단계 운영 집계 1회 완료**(Claude-workspace, 주인님 채팅 승인 「진행해」·요청함 `d674e597`, Master `msg_3b2d894aae8d`). v2(`d4761ce0…`)는 실행 도구(`execute_sql`)가 결과를 내는 마지막 문장 하나만 돌려줘 조회 1이 사라지는 문제를 실행 전에 찾아 멈췄고(운영 실행 0), 두 조회를 결과 한 줄로 합친 v3(`c3c514a1…3e54`, 로컬 PG17 혼합·빈 자료에서 v2와 14칸 일치)로 바꿔 1회 실행했다. 결과: 공간 6개, 빈 주소 0, 중복 묶음 0·쌍 0, 회원 `templates` 선점 0(오류 0, 재시도 0, ROLLBACK). **2단계 정리 대상이 없다** — §8 결정 항목 3·6(정리 방식·유지 기준)은 지금은 필요 없고, 3단계 고유 규칙은 정리 없이 걸 수 있는 상태다(결정 항목 2·4·5는 주인님 결정 대기). 근거 `test-artifacts/WS-SPACE-DOMAIN-STEP2-AGGREGATE/v3/`(gitignore).
- 2026-11-27 **1단계 구현·로컬 반영** `a2f0dc512`(Claude-workspace). §6 1단계 그대로 — 잠금 키 함수는 회원 첫 생성(`runtime.ts`)과 맞춰 `hashtext`(초안의 `hashtextextended` 대신, 해시 겹침은 줄 세움만 늘 뿐 정확성에 영향 없음). 도우미는 `seed.ts`(`spaceUsingDomain`·`lockSpaceDomain`, `api/modules` 밖). 교차 순서 검증 (나)·(다)·(라)는 시험 S2·S3·S9로 확인, (가) 생성끼리 교차는 모두 비대기라 S3·S5(판정 중 후보 건너뜀·전부 막히면 긴 접미)로 대신함. 데모 공간 경로는 이번 범위 밖. 2·3단계와 §8 결정 항목 2~6은 그대로 대기.
- 2026-11-27 격리 PostgreSQL 17 검증. 같은 주소 키에서 대기 잠금은 앞 거래의 커밋 뒤 저장된 행을 읽었고 비대기 잠금은 보유 중 건너뛰었다. 중복 행으로 동시 고유 인덱스 생성이 실패하면 무효 인덱스가 남았고 `IF NOT EXISTS`는 건너뛰었다. 합성 중복 정리 및 재생성 뒤에는 같은 타입의 중복 공간만 23505로 거부했다. 같은 유효 인덱스의 `pg_get_expr`가 `aww, extensions`에서는 `json_extract(...)`, `pg_catalog`에서는 `aww.json_extract(...)`를 돌려줘 정확 일치 확인 경로를 고정했다. 제품 파일과 운영 DB는 그대로이며 일회성 컨테이너를 정리했다.
- 2026-11-25 A4(Master `msg_8222a8bee580`·Mac `msg_e48ecd005b52`): `aww` 안 같은 이름 relation 종류(`relkind`) 확인, 다른 스키마에만 같은 이름은 허용, 키 하나(`indnatts`·`indnkeyatts`·`indkey`)·식(`pg_get_expr(indexprs)`)·부분 조건(`pg_get_expr(indpred)`)·방식(btree) 정확 일치, 판정 순서에서 예상 밖 소유를 우선 중단으로.
- 2026-11-25 A3 정정(Master `msg_3db0f29c171c`): PG17 `ALTER INDEX`에 `OWNER TO` 없음·색인은 표 `relowner`를 복사 → 소유권 변경 지시 삭제, 표·색인 `relowner` 동일 확인으로 교체. 확인 SQL을 `indrelid = 'aww.records'::regclass`로 고정. 정의 불일치는 곧바로 DROP하지 않고 판정 표(완료/우리 색인·미완료/예상 밖 정의/예상 밖 소유/다른 표 같은 이름)를 거쳐 「우리 색인·미완료」만 복구로.
- 2026-11-25 A2 Mac 독립 결과 반영(Master `msg_38fdd32b2546`·Mac `msg_5e5467f802e2`): 스키마 `aww`·대상 표 `aww.records`·고유 식·조건 명시, 관리 계정 수동 실행은 스키마 지정·소유자 맞춤, 유효·준비 확인 SQL을 스키마·식·조건까지 대조, 스키마 지정 복구 6단계, 고정 ID 외 `templates` 단독 선점 읽기 점검.
- 2026-11-25 Mac 독립 검수 3건 반영(Master `msg_80c475d0ef65`): ① 후보 재시도는 비대기 `try` 잠금·기다리는 잠금은 거래당 하나·교차 순서 검증안 ② `templates` 예약·시드 동시 실행·옛 주소가 남은 보유자에게 연결되는 한계 ③ `CONCURRENTLY` 실패 뒤 INVALID 잔여 정의·`IF NOT EXISTS` 함정·유효성 확인 SQL·복구 순서.
