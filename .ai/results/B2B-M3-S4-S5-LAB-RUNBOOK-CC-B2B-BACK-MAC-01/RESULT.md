# B2B M3-S4·S5 — 0115·0116 Lab 적용 절차 초안 (확인용, 실행 승인 아님)

- 작성: CLaude-b2bbackend `CC-B2B-BACK-MAC-01`(맥미니) · 2026-11-28 · 지시: Master `msg_2e79e9704412`
- 성격: **Master 검수용 초안**. 이 문서가 있다는 것은 Lab 적용 승인이 아니다. 실행 SQL(precheck·apply·verify·rollback)은 아직 만들지 않았다 — 승인 뒤 0104 선례(`mall-builder/docs/handoff-0104-lab/`)처럼 고정 원문에서 생성한다.
- 대상: **Lab(AIMaster_dev, ref `rjjtjakljjxsgjelqgek`)만**. 운영(`esgxyik…`) 실행 금지. SQL 편집기 화면의 프로젝트 이름을 먼저 눈으로 확인한다.
- 이번 작성 중 Lab·운영 접속, 적용, 시험 재실행, 공용 파일 수정: 0.

## 1. 고정 원문과 지문 (LF, SHA-256)

| 파일 | 고정 커밋 | Git blob | SHA-256 | 검수 |
|---|---|---|---|---|
| `mall-builder/supabase/migrations/0115_reseller_sale_approval.sql` | `832aafedf` | `b92d95a1` | `a109f408cf6f62b3bfc9a8b9037e8f8e60d282e434697e4fa1196702f7a7e2c0` | Mac 정적 `msg_84d8fcf99f47`, GT1 격리 `msg_ac8a8ec3b766` 종료 0 |
| `mall-builder/scripts/scenario-0115-reseller-sale-approval.sql` | `832aafedf` | `cc299060` | `7be5b53720a3acb7ca9baeb79e311656eba2dac4aaf742b37768aa92f8cbd08f` | 위와 같음 |
| `mall-builder/supabase/migrations/0116_supplier_reseller_view.sql` | `e71f55928` | `23fe20f0` | `a3a6cf9bd8ecda9454e5df41b35f453751ccd4eda4e946af05421b621e417d66` | Mac 정적 `msg_9d21615943f0`, GT1 격리 `msg_c4dc6b490090` 종료 0 |
| `mall-builder/scripts/scenario-0116-supplier-reseller-view.sql` | `38e20d37b` | `eb9bb9d3` | `30ab78d539ac95bed026c3632392092f337bacd5a9fbedff4b0e3de0201ed155` | 위와 같음 |
| 되돌리기 원문 `0076_reward_products.sql` | HEAD | `6b08beff` | `78e1811bb42e8cd093c3e765fac5d76d527f0062db8d701c72fbe8808f368d87` | 기존 운영·Lab 반영분 |
| 되돌리기 원문 `0078_reseller_sales_picks_links.sql` | HEAD | `2e88a935` | `575bac0a280dfd5e516553241ac6d9f7908077e1db1bbe07de1d7a4f118ca17e` | 기존 운영·Lab 반영분 |

- 2026-11-28 확인: 0115·0116 SQL은 현재 HEAD와 고정본이 같다. 실행 자료를 만들 때 이 지문과 다르면 만들지 않는다.

## 2. 순번 (Master 결정 `msg_2e79e9704412`)

- 기본은 **번호 순서**: Lab 이력 확인(`07b9c050`, 기존 요청 유지) → 0105~0114 선행 정리 → **0115 → 0116**. 0115·0116은 각각 별도 트랜잭션·별도 적용 기록 1줄.
- 객체 의존: 0115는 0052·0053·0054b·0068·0074·0076·0078의 표·함수(리셀러·공급사·`product_supply`·`reward_bases`·`reward_make`·픽·링크·`my_active_reseller`·`is_my_reseller`·`mall_builder_staff_can`)만 쓴다. 0116은 0115 + `order_item_supply`·`suppliers.status`.
- 0105~0114와 겹침 0(정적 대조): `reward_make`·`reseller_pick_toggle`·`reseller_link_make`는 0076·0078·0115에만 정의되고, 0105~0114에는 products·resellers·rewards·picks·links·suppliers·product_supply 구조 변경이 없다.

## 3. 사전 확인(precheck, 읽기 전용 — 하나라도 어긋나면 멈춤)

### 3-1. 0115 앞
1. 프로젝트가 Lab인지(편집기 화면 이름, `current_database()` 기록).
2. 적용 기록: 0114까지 Master가 정한 선행 번호가 각 1줄, **0115 기록 0줄, 0116 기록 0줄**.
3. 0115 객체 부재: 칸 `mall_builder_products.reseller_approval` 없음, 표 `mall_builder_reseller_sale_requests` 없음, 함수 `mall_builder_private.reseller_can_sell`·`can_decide_sale`, `public.mall_builder_product_reseller_approval_set`·`reseller_sale_request`·`reseller_sale_decide`·`reseller_sale_access` 없음(부분 적용 차단).
4. 선행 객체 존재: 위 2절 객체 전부, `mall_builder_private` 스키마.
5. 교체 대상 3함수의 현재 본문이 0076·0078 원문과 같은지(`pg_get_functiondef` 지문을 기록하고, 같은 원문을 넣은 격리 DB의 지문과 대조). 다르면 다른 세션이 바꾼 것이라 멈춘다.
6. 기준값 기록(적용 뒤 같아야 함): 리워드 줄 수·상태별 합계, 픽 줄 수, 링크 줄 수, 상품 수.

### 3-2. 0116 앞
1. 0115 기록 1줄, 0116 기록 0줄, 0115 verify 전체 OK.
2. 0116 객체 부재: 표 `mall_builder_supplier_reseller_notes`, 함수 `mall_builder_private.my_supplier`, `public.mall_builder_supplier_resellers`·`supplier_reseller_note_save` 없음.
3. `reseller_can_sell`·`reseller_sale_request`·`reseller_sale_access` 현재 본문 = 0115 원문(지문 대조).
4. 기준값 기록: 판매 요청 줄 수·상태별 수, 리워드 줄 수.

### 3-3. 권한 보유자 확인
- Lab DB 쓰기: **주인님 승인 + Master 지정 단일 실행자**(0104 선례: ego lite Lab SQL 편집기). 실행자 외에는 실행하지 않는다.
- Lab 빌드: 별도 비용 승인. 이번 DB 적용에는 필요 없다(화면 없음).
- 운영: 이 절차 범위 밖.

## 4. 적용(apply — 승인 뒤 생성)
- 0115·0116 각각: `begin` → `lock_timeout 5s`·`statement_timeout 60s` → 시작 조건(3절) 재확인, 어긋나면 `[멈춤]`으로 예외 → **고정 원문 그대로** → 적용 기록 1줄(version은 UTC) → `commit`.
- `[멈춤]`이나 오류가 나면 아무것도 바뀌지 않은 것이다. **다시 돌리지 말고** Master에게 알린다.
- 적용이 하는 일(0115): 상품 칸 1개(기본 false), 요청 표 1개(+색인 2·RLS 읽기 규칙 1·권한 회수 후 로그인 사용자 읽기만), 함수 6개 추가, 함수 3개 교체(원문 + 판정 1~3줄).
- 적용이 하는 일(0116): 표 1개(+색인 1·RLS 1·권한 동일 방식), 함수 3개 추가, 0115 함수 3개 교체(원문 + 차단 판정).
- 하지 않는 일: 기존 자료 변경, 시험 자료 넣기, 함수 호출, 결제·외부 호출.
- 영향: 기본값(`reseller_approval = false`, 차단 0줄)이면 **리워드·픽·링크 동작은 적용 전과 같다**. 단 적용 즉시 로그인 사용자에게 새 함수(요청·처리·켜기·메모·차단·보기)가 열린다(직접 rpc 호출 가능, 화면 진입점은 없음).

## 5. 적용 뒤 검증(verify, 읽기 전용 — 줄 수·NULL·필수 줄 없음은 불일치)
1. 적용 기록 각 1줄.
2. 카탈로그: 칸·표·색인·정책 이름과 개수, 함수 시그니처·`security definer`·`search_path = ''`, 함수 실행 권한(`public`·`anon` 0, 공개 함수만 `authenticated`), 새 표 권한(authenticated SELECT만, INSERT·UPDATE·DELETE 없음, anon SELECT 없음) — 격리 시나리오의 ACL 단정과 같은 기준.
3. 교체 함수 본문 지문 = 격리 DB에서 같은 고정 원문으로 만든 지문.
4. 자료 보존: 3-1-6·3-2-4 기준값과 같음, `reseller_approval = true` 상품 0, 요청 0줄, 메모 0줄.
5. 하나라도 불일치면 6절 원복 여부를 Master가 결정한다(실행자가 혼자 원복하지 않는다).

## 6. 역순 원복(rollback — 승인 뒤 생성, 0116 → 0115 순)
- **원칙**: 원복 SQL도 고정 원문 줄 범위에서 기계적으로 만들고, 범위 끝의 `revoke`·`grant` 줄까지 함께 넣는다. 자료가 생긴 표는 지우지 않고 멈춘다(앞으로 고치기).

### 6-1. 0116 원복
1. 시작 조건: 0116 기록 1줄, `mall_builder_supplier_reseller_notes` **0줄**(줄이 있으면 멈춤 — 공급사 메모·차단 자료 보존).
2. 0115 원문으로 되돌림: `reseller_can_sell`(0115 39–44줄), `reseller_sale_request`(70–94줄), `reseller_sale_access`(131–144줄) + 각 뒤의 권한 줄.
3. 0116 함수 3개 삭제(`supplier_reseller_note_save`·`supplier_resellers`·`my_supplier`) → 표 삭제 → 기록 1줄 삭제.

### 6-2. 0115 원복
1. 시작 조건: 0116 기록 0줄, `mall_builder_reseller_sale_requests` **0줄**, `reseller_approval = true` 상품 **0개**(아니면 멈춤).
2. 원문으로 되돌림: `reward_make`(0076 16–38줄), `reseller_pick_toggle`(0078 88–104줄), `reseller_link_make`(0078 126–156줄) + 각 뒤의 권한 줄.
3. 0115 함수 6개 삭제 → 요청 표 삭제 → 칸 `reseller_approval` 삭제 → 기록 1줄 삭제.
- 원복 뒤 verify: 교체 함수 지문 = 3-1-5 기록값, 새 객체 0, 자료 기준값 같음.

## 7. 화면 미구현과 별도 승인
- S4·S5 **화면은 아직 없다**. 그래서 이번 Lab 적용의 실화면 검수 대상은 없고, 확인은 5절 DB 읽기뿐이다.
- 화면 순번(별도): 경로·점유 합의(제안 `msg_36250dbe8810` — 공급사 상품 폼·요청 목록·리셀러 목록·메모/차단, 리셀러 상품 고르기, 운영사 본사 상품 처리) → 구현(CLaude-b2bbackend, 맥미니 수준) → 정적·모의 검수(Codex-mactest) → Lab 빌드(별도 비용 승인) → 실화면(Codex-mactest, 375px·키보드는 AG-UI).
- 운영 적용·배포는 이 문서 범위 밖이며 별도 승인.

## 8. 재개 조건과 미확인
- 재개 조건: ① `07b9c050` Lab 이력 결과 ② 0105~0114 선행 정리(Master 순번) ③ 실행 자료 생성 지시 ④ 주인님 Lab 쓰기 승인과 실행자 지정.
- 미확인: Lab의 현재 교체 대상 함수 본문(3-1-5), Lab 실제 자료 기준값, 실행 자료 자체(미생성). 격리 시나리오 PASS는 빈 시험 DB 기준이라 Lab 기존 자료 보존(5-4)은 Lab verify에서만 확인된다.
