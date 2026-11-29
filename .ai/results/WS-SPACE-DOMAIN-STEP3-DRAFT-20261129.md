# WS-SPACE-DOMAIN-STEP3-DRAFT-20261129 — 공간 주소 겹침 방지 3단계 코드 초안(적용 0)

- 작성: Claude-workcpace(Sub PC, [역할: workspace]), 2026-11-29. 제품 파일 수정 0(Master `msg_1f461377178c`: `.git/index.lock`·점유 정리 전 제품 수정 금지). 비용: 없음.
- 근거 설계: `ai-work-workspace/docs/PLAN_20261125_SPACE_DOMAIN_UNIQUE.md` §5·§6 3단계·§8. 1단계 `a2f0dc512`(v1.68 운영), 2단계 운영 집계 중복 0건(11-28).
- **주인님 결정(2026-11-29 이 세션 채팅, 질문 4개 모두 권장안 선택)**:
  1. 한글·기본 이름 공간의 새 주소 = **긴 무작위 꼬리**
  2. 고유 색인 = **운영에 먼저 `CONCURRENTLY` 적용** + 부팅 DDL에 같은 줄(`IF NOT EXISTS`)
  3. 예약어 = **앱 고정 경로 13개 + `templates` 같은 묶음**
  - §8의 나머지(1 삭제 공간 점유 유지, 3·6 정리 때 옛 주소 처리)는 2단계에서 중복 0건이라 이번 묶음에 해당 없음.

## 1. 바꿀 곳(정확한 경로·현재 줄, 2026-11-29 공용 폴더 기준)

### 1-1. 새 주소 모양 — `src/litpage/server/seed.ts`

- 현재: `domainBase()`(41행)가 영문·숫자를 못 뽑으면 `'workspace'`, `slugDomain()`(45행)은 바탕 + 4자리(1000~9999, 9,000칸). 한글 이름 공간이 모두 `workspace####` 9,000칸을 나눠 써서 충돌 확률이 큼(§4).
- 초안: 바탕이 비어 `workspace`로 떨어진 경우에만 꼬리를 **base36 10자리**(36^10 ≈ 3.6×10^15칸)로. 영문 이름 공간(`acme1234`)은 지금 모양 그대로.
  ```ts
  const DEFAULT_DOMAIN_BASE = 'workspace';
  function domainBase(name: string): string {
    return name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '').slice(0, 24) || DEFAULT_DOMAIN_BASE;
  }
  function longSuffix(): string { // crypto 무작위(Math.random 대신 — 추측 가능성 낮춤)
    return [...crypto.getRandomValues(new Uint8Array(10))].map((b) => (b % 36).toString(36)).join('');
  }
  export function slugDomain(name: string): string {
    const base = domainBase(name);
    return base === DEFAULT_DOMAIN_BASE ? `${base}-${longSuffix()}` : `${base}${Math.floor(Math.random() * 9000 + 1000)}`;
  }
  ```
  - `workspace-` + 10자 = 20자, `DOMAIN_RE`(`^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$`) 만족(끝이 영숫자).
  - `claimNewSpaceDomain()`(80행)의 마지막 6자리 시도는 그대로 둠(영문 이름 공간용 안전판).
  - 이미 있는 공간의 주소는 바꾸지 않음(새로 만드는 공간만).

### 1-2. 예약어 — 같은 파일에 목록, 회원 경로 두 곳에서 거부

- 목록(`src/app` 고정 경로 13개 + 템플릿): `api` `book` `calendar-sync` `files` `form` `guide` `inbox` `login` `portal` `public` `receipts` `settings` `v1` `templates`
  ```ts
  /** 공간 주소로 쓸 수 없는 이름(앱 고정 경로·템플릿 공간). 시드(템플릿 공간 upsert)는 이 검사를 거치지 않는다. */
  export const RESERVED_SPACE_DOMAINS: ReadonlySet<string> = new Set([...]);
  ```
- `src/litpage/server/api/modules/workspace.ts`
  - `checkSpaceDomain`(222행): `DOMAIN_RE` 다음에 `if (RESERVED_SPACE_DOMAINS.has(d)) return { available: false, reason: 'reserved' };`
  - `setSpaceDomain`(231행): `DOMAIN_RE` 검사 다음에 `throw new ApiError('This domain is reserved. Choose another one.')`
- 화면 `src/litpage/web/features/settings/sections/features.tsx:843`: `reason === 'reserved'` 분기 추가(`t('lp.settings.this_domain_is_reserved', '이 주소는 쓸 수 없습니다. 다른 주소를 골라 주세요.')`). 지금은 `taken`·`invalid`만 처리해 다른 값이면 문구가 비거나 기본 처리.
- 서버 문구 사전 `src/server/errorMessagesKo.json`에 위 영어 → 「이 주소는 쓸 수 없습니다. 다른 주소를 골라 주세요.」 추가(`WS-SERVER-ERROR-KO-GAP-20261129.md`의 범위 시험과 맞물림).
- 생성 경로(`claimNewSpaceDomain`)는 꼬리가 항상 붙어 예약어와 정확히 같을 수 없으므로 검사 불필요.

### 1-3. 고유 색인 — `src/litpage/server/db.ts` 부팅 DDL

- 231행(`idx_records_space`) 다음 줄에 설계 §6 3단계 그대로:
  ```sql
  CREATE UNIQUE INDEX IF NOT EXISTS idx_records_space_domain
    ON records ((json_extract(data, '$.domain'))) WHERE tbl = 'space';
  ```
- **순서 주의(주인님 결정 2)**: 운영에 `CONCURRENTLY` 색인을 먼저 만들고 §6의 「정확 일치」 확인이 6번(완료)으로 나온 뒤에만 이 코드가 배포되어야 함. 그 전에 배포하면 부팅 DDL이 표 잠금을 잡고 색인을 만들기 때문(중복이 생겼으면 서버 부팅 실패).
- 위반 처리: `setSpaceDomain`·공간 생성 거래에서 PG `23505`이면서 제약 이름이 `idx_records_space_domain`일 때 각각 「This domain is already taken.」·한 번 더 고르기. 지금 저장소에는 `23505` 처리 코드가 없음(검색 0). `src/litpage/server/pg/bridge.ts:9`의 `PgError`는 `code`만 있고 제약 이름 칸이 없으므로, PG 원문(`duplicate key value violates unique constraint "idx_records_space_domain"`)으로 판별:
  ```ts
  const isDomainDup = (e: unknown) => e instanceof PgError && e.code === '23505' && e.message.includes('idx_records_space_domain');
  ```
  (`pgworker.mjs`가 PG 원문을 `message`로 넘기는지 통합 시험에서 한 번 단정할 것.)

## 2. 운영 적용 순서(Master 순번·관리 계정, 각 단계 결과 확인 뒤 다음)

1. 읽기 점검: 2단계 중복 점검 재실행 0건 + 예약어 14개 선점 점검(§5의 `templates` 점검을 14개로 넓힘):
   ```sql
   select aww.json_extract(data, '$.domain') as domain, id, aww.json_extract(data, '$.deleted_time') as deleted_time
   from aww.records
   where tbl = 'space'
     and aww.json_extract(data, '$.domain') in ('api','book','calendar-sync','files','form','guide','inbox','login','portal','public','receipts','settings','v1','templates')
     and id <> '00000000-0000-4000-8000-00000000c0de';
   ```
   1행 이상이면 멈추고 주인님께(그 공간 주소 정리 필요).
2. §6 3단계 「이름 점유 확인」 → `CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_records_space_domain ON aww.records ((aww.json_extract(data, '$.domain'))) WHERE tbl = 'space';`(거래 밖) → 「정확 일치」 확인 → 판정표 6번(완료)일 때만 다음.
3. 코드(1-1·1-2·1-3) 배포.

## 3. 시험 초안

- 단위(DB 없음): `slugDomain('한글 이름')`이 `^workspace-[a-z0-9]{10}$`, `slugDomain('Acme')`가 `^acme\d{4}$`, 둘 다 `DOMAIN_RE` 통과. 1,000번 뽑아 한글 쪽 중복 0.
- 통합(Docker PG, GT1): `checkSpaceDomain('login')` → `reserved`, `setSpaceDomain('templates')` → 400·쓰기 0, 템플릿 시드는 계속 성공. 부팅 DDL 뒤 같은 주소 두 번 저장 → 두 번째 23505 → 「already taken」 변환·쓰기 0. 기존 1단계 시험(`a2f0dc512` 묶음) 그대로 통과.
- `tsc --noEmit` 0.

## 4. 막힌 것·남은 확인

- `.git/index.lock`(11-28 14:38) — 커밋 불가, 제품 수정 금지 상태.
- 23505 판별은 1-3의 `PgError` 방식으로 정함(남은 확인: `pgworker.mjs`가 원문 전달하는지 통합 시험에서).
- 운영 색인 적용은 운영 DB 쓰기라 Master 순번 + 관리 계정. Sub에서는 실행하지 않음.
