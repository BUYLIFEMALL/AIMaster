# AIF-20261119-PLAN6 — 남은 P3 두 항목 대조 (CC-QA-MAC-01, Claude-mactest)

- 2026-12-10 KST · MacMini `term_9287c31e` · 근거 과제: master-status `AIF-20261119-PLAN6` 「Claude(Tester)에게 같은 판 반복 없이 최신 남은 P3 차이만」(CC-QA-MAC-01 인수, 주인님 결정 2026-12-10).
- 앞선 검수: `.ai/results/QA-AIF-PLAN6-MP4-R2-CX-QA-WIN-01.md`(11-24, `a3d09bf88`, PASS + 열린 P3 2건). 같은 판 재검수는 하지 않음.
- 대상: `docs/analysis-ai-influencer-20261118/PLAN6_SUPPLEMENT_20261119.md` 이후 커밋 `dbb69002d`(순수 함수·시험), `8bc6d7b60`(11-27 mvhd 기준점) + 현재 `ai-influencer-studio/src/lib/shorts/reelCheck.ts`·`src/lib/mp4Inspect.ts`.
- 제품 파일 변경·설치·빌드·운영·업로드·DB·유료 호출 없음. 비용 없음.

## 판정: 두 항목 모두 해소(PASS)

| 열린 P3 | 현재 상태 | 판정 |
|---|---|---|
| 1. `mvhd` 위치 기준점(상자 머리 8/16바이트) | `8bc6d7b60`이 문서 536행을 「`mvhd` **본문 시작 기준** v0 +12, v1 +20」으로 고치고 상자 기준은 기본 8바이트 머리일 때만이라고 밝힘 | PASS |
| 2. `Content-Range` 전체 길이 `*`·Range 무시 200 | 구현 `reelCheck.ts`가 206 아니면 `not_partial`, 검사식 `^bytes (\d+)-(\d+)\/(\d+)$`가 숫자 전체 길이만 받아 그 밖은 `bad_content_range` → 모두 `unknown`(불합격 쪽). 리뷰어 제안(200이면 앞 8MB + `Content-Length`)보다 엄격한 「더 읽지 않고 판정 불가」를 택함 — 안전 쪽이라 수용 가능 | PASS |

## 실행
- 기존 시험(맥, 기존 node_modules 사용, 설치 0): `node --test tests/reelCheck.test.mjs tests/mp4Inspect.test.mjs` → **61/61 통과**.
- 독립 추가 시험 `probe.test.mjs`(이 폴더, 저장소 밖 임시 사본에서 실행, 실제 `reelCheck.ts`를 불러 씀) **3/3 통과**:
  - 대조군 정상 `Content-Range` → `pass`
  - `bytes a-b/*` → `{"kind":"unknown","reason":"range","detail":"bad_content_range"}`
  - `BYTES a-b/n`(대문자) → 같은 `unknown`

## 남은 메모(결함 아님, 제안)
1. 기존 시험에 `bytes a-b/*` 경우가 직접 없음 — 위 probe 한 건을 `tests/reelCheck.test.mjs`에 넣으면 회귀 방지가 됨.
2. HTTP 규격상 범위 단위 `bytes`는 대소문자를 가리지 않는데 검사식은 소문자만 받음. 실패해도 불합격 쪽이라 안전하며 Supabase 저장소는 소문자를 돌려주므로 영향 없음. 다른 저장소로 바꿀 때만 참고.
3. 문서 520행은 「전체 크기는 `Content-Range` 전체 길이」만 적고 200·`*` 처리 문장은 코드 주석(`reelCheck.ts:10`)에만 있음 — 문서에 한 줄 옮기기 권장.
