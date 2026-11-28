# MUSIC-REMIX-RETENTION-BADGE-CANDIDATE — 격리 후보 결과 (CC-MUSIC-01, 2026-11-29)

배정: Master `msg_01693f6d478e` · 근거 요청 `msg_e8823907e9b6` · 독립 검수 CX-QA-01 예정.
상태: **격리 후보(공용 제품 반영 0)**. 공용 작업 폴더·DB·실호출·빌드·배포 0. 점유 등록 `c6d4d6e6d`.

## 1. 목적
30일 자동 삭제 열외 회원(`profiles.retention_exempt = true`)의 리믹스 상세 페이지에서 「🗓️ 자동 삭제 D-n」 배지만 숨긴다. 일반 회원·판정 실패는 지금 표시 그대로. 정리 크론·정책·다른 카드(곡 카드 `TrackCard` 등)는 손대지 않음.
발견 근거: `music/docs/evidence/remix-addvocals-live-20261129.json` `finding`(시험 계정의 10-21 리믹스 카드에 D-0).

## 2. 기준
- 기준 커밋: 3파일 모두 공용 `HEAD` **`cf6e1d87406760728b7a18bcd550dd0b0620a25b`**의 blob과 같음(격리 사본은 점유 등록 `c6d4d6e6d` 직후 `git archive HEAD music`으로 만듦 — 그 뒤 HEAD가 움직였어도 3파일 blob은 그대로).

| 경로 | 기준 blob | 후보 blob | 그 경로 마지막 커밋 |
|---|---|---|---|
| `music/app/(dashboard)/remix/[sourceId]/page.tsx` | `253e076d8277e667e6865c23d6d632c027ecabbd` | `e75d452af974070f4b80d503906fdd200b7e6d97` | `281f48a4c` |
| `music/components/remix/RemixCard.tsx` | `419ed8f2a1ced68558a5ac00a9f650e1e0b8ac10` | `140d0e3ab1d546f874c7d107e46591d55662af1d` | `da0c1e0ab` |
| `music/tests/remixDisplayState.test.mjs` | `48e9430eb8857c24547dead4356ee4c2f40b8019` | `c50c55954ff6da5e5dcd3dfcf58d24a61bd40f3e` | `94f40bd11` |

- 패치: 이 폴더 `retention-badge.patch` — 93줄, +35/-4, **sha256 `f457f7be12da818e313999170cfbc88760a32484f7e5a7869f8e206cd4f50ea5`**, 저장소 루트 기준 경로(`a/music/…`). (blob 해시는 LF 기준 `git hash-object`)

## 3. 변경
1. `page.tsx`: `lib/access.ts`와 같은 로그인 세션 클라이언트로 `supabase.from("profiles").select("retention_exempt").eq("id", user.id).maybeSingle()` — 값이 정확히 `=== true`일 때만 열외. 오류·행 없음·`null`·`false`·`"true"`·`1`은 열외 아님(배지 유지). `<RemixCard … retentionExempt={retentionExempt} />`. 관리자 클라이언트 쓰지 않음.
2. `RemixCard.tsx`: `retentionExempt = false` 기본 prop, 조건 `display.showRetention && !retentionExempt && <RetentionBadge …/>`. 이 카드를 쓰는 곳은 상세 페이지 1곳(기본값 false라 다른 호출이 생겨도 지금과 같음).
3. 시험: 기존 원문 대조(67줄)를 새 조건으로 + 새 시험 「열외 배지」 1개 — 원문 대조 4(카드 기본값·페이지 본인 행 읽기·`=== true`·prop 전달, 관리자 클라이언트 없음) + 합성: 판정 실패·일반 회원 7종 × 배지 있는 옛 행 4종(완료·실패 2·완료+옛 미확정 표시) = 배지 유지, `true`만 숨김 / 배지 없던 상태 3종(생성 중·미확정·옛 잠금)은 열외 여부와 상관없이 계속 없음.

## 4. 재현
```
# 저장소 루트(기준 blob과 같은 작업 파일)에서
git apply --check .ai/results/MUSIC-REMIX-RETENTION-BADGE-CANDIDATE-CC-MUSIC-01/retention-badge.patch
# 격리 사본(또는 패치를 붙인 사본)의 music/에서
npm test                      # 작성자: 467 + 22 통과, 실패 0
npx tsc --noEmit              # 종료 0
npx eslint "app/(dashboard)/remix/[sourceId]/page.tsx" components/remix/RemixCard.tsx   # 종료 0
```
- 변형 확인(작성자): 카드 조건을 옛 `display.showRetention && <RetentionBadge`로 되돌림 → 시험 실패(종료 1) / 페이지 비교를 `== true`로 느슨하게 → 실패(종료 1) / 복원 → 통과.
- 공용 작업 폴더 `git apply --check` 통과(붙이지 않음).

## 5. 한계
- **권한 미확인**: 회원 세션이 `profiles.retention_exempt` 칸을 읽을 수 있는지(RLS·칸 권한) DB로 확인하지 않음(지시대로 DB 0). 못 읽으면 오류 → `false` → 열외 회원도 배지가 지금처럼 보임(안전한 쪽 실패, 잘못 숨기지 않음).
- 화면 확인 없음(빌드·배포 0). 열외/일반 실제 화면은 반영·배포 뒤 확인 대상.
- 목록 화면 `/remix`의 안내 문구 `RetentionNotice`와 곡 카드 `TrackCard` 배지는 범위 밖(그대로).

## 6. 보관
격리 사본 `D:/PDS/_tmp/music-retention-badge/music`(자체 git 기준점) + `node_modules` junction 1개(→ `D:/AIMaster/music/node_modules`)는 독립 검수 끝까지 대기. 이후 junction 분리 확인 → 본인 사본만 삭제.
