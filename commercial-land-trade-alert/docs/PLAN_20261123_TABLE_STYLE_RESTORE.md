# 플랜 — v1.34 리뉴얼에서 빠진 표 스타일·글자색 복원

- [역할: realty] CC-REALTY-01 · 승인: 2026-11-23 주인님 「표도 고쳐」
- 근거: `.ai/results/RE-COMMERCIAL-V135-NOTICE-FAKE-RESULTS-CC-REALTY-01.md`

## 범위(제품 코드 4파일, 스타일만)
| 파일 | 고침 |
|---|---|
| `src/app/globals.css` | `mx-table`·`mx-chip-green`을 v1.33 치수 그대로, 색만 어두운 테마로 복원 |
| `src/components/watch/ResultsClient.tsx` | `blue-700`·`red-600`·`amber-700` → 400 단계 |
| `src/components/watch/StatsDashboard.tsx` | 같음 |
| `src/app/(dashboard)/settings/page.tsx` | 메일 경고 `amber-700` → `amber-400` |

문구·계산·서버·DB·확장·공용 위젯은 바꾸지 않는다.

## 검수
1. `tests/manual/resultsFakeData.ego.mjs`가 결과 화면 표 3개(수집 결과·감시 화면 비교·변동 기록)의 여백과 명암비를 모두 보게 넓힌다.
2. 격리 렌더에서 수정 전 FAIL → 수정 후 PASS, 390·1280px 캡처 육안.
3. 실거래 내역 표·초록 칩은 운영 화면 그 탭에만 새 CSS를 얹어 실제 자료로 확인한다(저장·배포 없음).
4. 단위 시험·tsc·eslint, 맥미니 재현은 배포 뒤 같은 스크립트로.

## 비용·배포
비용 없음. 빌드·배포·push 0, **미배포 대기**로 `docs/PENDING_DEPLOYS.md`·`docs/HANDOFF.md`에 안전 커밋 도우미로 내 줄만 기록.
