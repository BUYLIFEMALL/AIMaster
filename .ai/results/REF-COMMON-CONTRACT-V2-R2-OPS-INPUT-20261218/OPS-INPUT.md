# 공통 판정 계약 v2 R2 — 운영 반영 승인 판단 입력 (2026-12-18)

Claude-dev `CC-REF-01`. Master msg_fd74af501cef 요청. **정리만 했다. 운영 실행·푸시·배포·DB 쓰기 0.**

## 1. 고정 입력과 검수
- 후보: `D:/PDS/_tmp/CLAUDE-DEV-REF-CONTRACT-IMPL-R2-20261217`, `SHA256SUMS.txt` = `1b5911cd7d1361251e130e5908635076b79bbe3e6403aea63d7bc8dda6b4fc37`, 35개 sha256 -c OK(12-18 재확인).
- 독립 검수: Codex-classtest `D:/PDS/_tmp/CODEX-CLASSTEST-REFERENCE-CONTRACT-V2-R2-20261217/REPORT.md`(PG17.11 + PostgREST 16.5, 통과).
- 설계: `D:/PDS/_tmp/CLAUDE-DEV-REF-CONTRACT-20261217/DESIGN.md`(d7a50a8d…)·`DESIGN-V2.md`.

## 2. 고정 경로
| 구분 | 경로(후보 안) | 운영 대상 |
|---|---|---|
| SQL 1단계 | `sql/SQL1-CONTRACT.sql` (431239eb…) | ref esgxyikcnnvmlhygjkth — 표 `reference_catalog_verdict`·`reference_catalog_controls`, 함수 snapshot·save·attest |
| attest | SQL1 뒤 서비스 함수 호출 1회(운영 원본 revision·지문 기록 뒤) | 같은 ref |
| SQL 2단계 | `sql/SQL2-GATES.sql` (bb21dd64…) | 같은 ref — `reference_demo_catalog_allows`, 신화·에드워드 판정 한 줄 |
| SQL 3단계 | `sql/SQL3-ENABLE-CONTROLS.sql` (d11e28d9…) | 같은 ref — 숨김·등급 잠금 해제(세 앱 검증 뒤 **별도 승인**) |
| 메인 | `cand/` 13개 파일(`CANDIDATE.patch` cd2364d0…) + `package.json`에 `"whatwg-url": "14.2.0"`·lock(DEPENDENCIES.txt) | www.buylife.xyz (`aimaster`) |
| 드림 | `DREAM.patch` (50d208f4…, `lib/auth/aimaster-access.ts`·시험 1개) | dream-demo.buylife.xyz |
| 원복 | `sql/RB3-CONTROLS.sql`(208fe0be…) → `RB2-GATES.sql`(92d0d1f6…) → `RB1-CONTRACT.sql`(51340dd0…) | 같은 ref |

## 3. 선행 조건 (지금 막힌 것 2건)
1. **드림 패치 재기준화 필요.** 패치 기준은 92047f4 계열인데, 운영 드림은 12-18 쇼츠 보관 판(`dpl_MxVTd8kt…`, 소스 `D:/PDS/_tmp/REF-DREAM-SHORTS-TIMEOUT-20261218/src`)이다. LF로 맞춘 사본에서도 `aimaster-access.ts`·시험 파일 둘 다 `git apply --check` 실패. → 현재 운영 소스 위로 다시 만든 패치 + 그 범위 재검수가 필요하다.
2. **메인 후보 한 파일 재기준화 필요.** `app/admin/references/reference-manager.tsx` 기준 76d2174f → 저장소 현재 335dfb63(12-17 17:07 a3c7da48686, 18:41 f4741eee03d에서 변경). `catalog.ts`(2ffd8b25)·`settings.ts`(07b1d763)·`actions.ts`(2daec4fa)·`page.tsx`(4947267a)는 후보 기준과 같다. 메인 운영 판 `dpl_A9vmwUEL…`이 저장소 HEAD 위의 판인지도 배포 직전에 대조해야 한다.
3. 그 밖의 순서 조건(설계): SQL2는 SQL1·attest 뒤, 새 메인은 SQL1·attest 뒤(없으면 메인 레퍼런스 503), RB2는 드림 원복 뒤, RB1은 RB2·메인 원복 뒤. 운영 설정(12-03)에 href·숨김·등급 없음을 적용 직전 읽기로 다시 확인.

## 4. 적용 순서와 복구점
적용: SQL1 → 운영 원본 형식·지문 읽기 기록 → attest → 새 메인 배포(직전 snapshot ok) → SQL2 → 드림 배포 → 세 앱 입장·RLS 검증 → SQL3(별도 승인).
원복: 숨김·등급 해제 저장 → RB3 → 드림 이전 판 복원 → RB2 → 메인 이전 판 → RB1(판정·잠금 표는 이름 바꿔 보존, site_settings 불변).

| 복구점(12-18 현재 운영) | 값 |
|---|---|
| 메인 | `dpl_A9vmwUELCQTXwg8fyS5Y2N72XxXF` |
| 드림 | `dpl_MxVTd8kt5UH5SHXUT6JVPLDYkhuM` |
| 신화 | `dpl_4DAMgkpVAYaEket4phigTMvTsty1`(앱 변경 없음) |
| 에드워드 | `dpl_26j6ibqfZQ1BuVwm1Msc9HpapJbg`(앱 변경 없음) |
| DB 판정 함수 원문 | `sql/orig-bodies.json`(12-13 원문 md5, RB2가 복귀) |

## 5. 예상 비용
- 빌드 2회: 메인 1회(의존성 1개 추가로 설치 포함), 드림 1회. 재기준화·재검수는 빌드 없음.
- 운영 DB 쓰기 4회: SQL1, attest, SQL2, SQL3(SQL3는 별도 승인). 원복 시 최대 3회.
- 유료 AI 호출 없음.
